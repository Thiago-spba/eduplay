// Lógica pura do webhook do Mercado Pago (auditoria pós-publicação
// 22/12/2026): assinatura x-signature, vínculo pagamento/preapproval ↔
// criança e idempotência/anti-replay. Sem Firestore aqui — o index.js
// busca os documentos, chama estas funções dentro de uma transação e
// grava o resultado junto com o registro em `pagamentosProcessados`.
const crypto = require('crypto')
const { cartaoAtivo, cartaoAgendado, pixValido, expiracaoPix, inicioCartao, paraData } = require('./plano')

const VALOR_PLANO = 20
const VALOR_ANUAL = 180
const MOEDA_PLANO = 'BRL'
// Plano família (decisão do Thiago): 1 filho R$ 20/mês, 2 filhos
// R$ 35/mês, 3 filhos R$ 50/mês. Anual = 9x o mensal (180/315/450,
// o mesmo desconto de 25% do anual de 1 filho). Acima de 3 filhos,
// +R$ 15/mês por filho extra (cadastro oferece até 3; a fórmula evita
// família grande pagando preço de 3 se criar filhos pela API).
function precoFamilia(qtdFilhos, periodo = 'mensal') {
  const qtd = Math.max(1, Math.floor(Number(qtdFilhos)) || 1)
  const mensal = qtd === 1 ? 20 : qtd === 2 ? 35 : 50 + (qtd - 3) * 15
  return periodo === 'anual' ? mensal * 9 : mensal
}
// Valor -> plano, para o webhook conferir: mensal 30 dias, anual 365.
const PLANOS = {}
for (let qtd = 1; qtd <= 10; qtd++) {
  PLANOS[precoFamilia(qtd, 'mensal')] = { periodo: 'mensal', dias: 30, qtdFilhos: qtd }
  PLANOS[precoFamilia(qtd, 'anual')] = { periodo: 'anual', dias: 365, qtdFilhos: qtd }
}

// Referência irreversível para logs: o código da criança é credencial
// de acesso e nunca pode aparecer em console.* (só este hash curto).
function refMascarada(valor) {
  return '#' + crypto.createHash('sha256').update(String(valor || '')).digest('hex').slice(0, 8)
}
const hashCodigo = (codigo) =>
  crypto.createHash('sha256').update(String(codigo || '').trim()).digest('hex')

// ── Assinatura do webhook (documentação MP) ───────────────────────────
// Header x-signature: "ts=<timestamp>,v1=<hmac hex>"
// Manifest assinado:  id:<data.id>;request-id:<x-request-id>;ts:<ts>;
// HMAC-SHA256 com a chave secreta do webhook (painel MP → Webhooks).
// Se o data.id for alfanumérico, o MP assina em minúsculas.
function montarManifestMP({ dataId, xRequestId, ts }) {
  return `id:${String(dataId).toLowerCase()};request-id:${xRequestId};ts:${ts};`
}

function validarAssinaturaWebhookMP({ secret, xSignature, xRequestId, dataId }) {
  // Fail-closed: sem secret configurado, nenhum webhook é aceito.
  if (!secret || typeof secret !== 'string' || !secret.trim()) return false
  if (!xSignature || typeof xSignature !== 'string') return false
  if (!xRequestId || typeof xRequestId !== 'string') return false
  if (dataId === undefined || dataId === null || String(dataId) === '') return false

  let ts = null
  let v1 = null
  for (const parte of xSignature.split(',')) {
    const [chave, ...resto] = parte.split('=')
    const valor = resto.join('=').trim()
    if (chave.trim() === 'ts') ts = valor
    if (chave.trim() === 'v1') v1 = valor
  }
  if (!ts || !v1 || !/^[0-9a-fA-F]+$/.test(v1)) return false

  const esperado = crypto
    .createHmac('sha256', secret.trim())
    .update(montarManifestMP({ dataId, xRequestId, ts }))
    .digest('hex')
  const a = Buffer.from(esperado, 'hex')
  const b = Buffer.from(v1.toLowerCase(), 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// Fim do período já pago do cartão, para o cancelamento não bloquear
// na hora: vale a próxima cobrança que o Mercado Pago informa
// (next_payment_date); sem ela (ou já vencida), projeta os ciclos a
// partir do início da assinatura (mensal = 1 mês, anual = 12 meses)
// até passar de agora. Sem início conhecido, não inventa período:
// acesso encerra agora.
function fimPeriodoPagoCartao({ assinatura, dadosCrianca, agora = new Date() }) {
  const proxima = assinatura?.next_payment_date
    ? new Date(assinatura.next_payment_date) : null
  if (proxima && !Number.isNaN(proxima.getTime()) && proxima.getTime() > agora.getTime()) {
    return proxima
  }
  const inicio = inicioCartao(dadosCrianca) ||
    (dadosCrianca?.plano === 'assinatura' ? paraData(dadosCrianca?.assinaturaInicio) : null)
  if (!inicio || Number.isNaN(inicio.getTime())) return agora
  const periodoCartao = dadosCrianca?.assinaturaCartaoPeriodo || dadosCrianca?.planoPeriodo
  const meses = periodoCartao === 'anual' ? 12 : 1
  const fim = new Date(inicio)
  for (let i = 0; i < 600 && fim.getTime() <= agora.getTime(); i++) {
    fim.setMonth(fim.getMonth() + meses)
  }
  return fim
}

const mesmoId = (a, b) =>
  a !== undefined && a !== null && b !== undefined && b !== null && String(a) === String(b)

const planoDoValor = (valor, moeda) =>
  moeda === MOEDA_PLANO ? PLANOS[Number(valor)] || null : null
const valorMoedaOk = (valor, moeda) => !!planoDoValor(valor, moeda)

// ── Decisão: pagamento avulso (Pix) ───────────────────────────────────
// Entradas já conferidas na API do MP pelo index.js (nunca confiar no
// corpo da notificação). `vinculado` = o ID consta como checkout
// pendente criado por nós para esta criança, ou como ID atual/legado
// gravado (criança legada ou doc do responsável). `statusProcessado`
// é o último status já aplicado deste payment id (idempotência).
// Retorna { acao, motivo, camposCrianca?, idAtualPix? }.
function decidirPagamento({ pagamento, dadosCrianca, idAtualPix, vinculado, statusProcessado, valorEsperado = null, agora = new Date() }) {
  const status = pagamento?.status
  const id = pagamento?.id

  // Anti-replay: o mesmo payment id com o mesmo status já foi aplicado.
  // Reenviar a confirmação de um Pix aprovado antigo NÃO reinicia os
  // 30 dias; reenviar um reembolso antigo NÃO derruba plano novo.
  if (statusProcessado && statusProcessado === status) {
    return { acao: 'ignorar', motivo: 'ja_processado' }
  }
  if (!vinculado) return { acao: 'ignorar', motivo: 'sem_vinculo' }

  const ehPix = pagamento.payment_method_id === 'pix' ||
    pagamento.payment_type_id === 'bank_transfer'

  if (status === 'approved') {
    // Cobrança recorrente de cartão também gera "payment": não é Pix
    // e não pode virar plano Pix (quem ativa cartão é o preapproval).
    if (!ehPix) return { acao: 'ignorar', motivo: 'nao_e_pix' }
    const planoPix = planoDoValor(pagamento.transaction_amount, pagamento.currency_id)
    // Checkout da família: o valor pago tem que ser o do checkout criado
    // (quantidade de filhos na hora da compra), não qualquer valor válido.
    if (!planoPix || (valorEsperado != null && Number(pagamento.transaction_amount) !== Number(valorEsperado))) {
      return { acao: 'ignorar', motivo: 'valor_moeda_divergente' }
    }
    // Renovação antecipada EMPILHA (28/12/2026): quem renova com
    // 5 dias restantes e compra 30 fica com 35 — a nova expiração é
    // a expiração atual + período comprado, nunca agora + período
    // apagando o que já estava pago. Vencido/inexistente: agora + período.
    const pixAtualValido = pixValido(dadosCrianca, agora)
    const expiraAtual = pixAtualValido ? expiracaoPix(dadosCrianca) : null
    const base = expiraAtual && expiraAtual.getTime() > agora.getTime()
      ? expiraAtual : agora
    const novaExpiracao = new Date(
      base.getTime() + planoPix.dias * 24 * 60 * 60 * 1000)
    const inicioPix = pixAtualValido
      ? (paraData(dadosCrianca?.assinaturaInicio) || agora) : agora
    return {
      acao: 'ativar_pix',
      motivo: `pix_aprovado_${planoPix.periodo}`,
      idAtualPix: id,
      camposCrianca: {
        assinaturaAtiva: true,
        plano: 'pix',
        pixStatus: 'pago',
        planoPeriodo: planoPix.periodo,
        planoQtdFilhos: planoPix.qtdFilhos,
        assinaturaInicio: inicioPix,
        // Duração total do período vigente (início -> expiração),
        // para qualquer cálculo derivado bater com pixExpiraEm.
        pixDuracaoDias: Math.max(planoPix.dias,
          Math.ceil((novaExpiracao.getTime() - inicioPix.getTime()) /
            (24 * 60 * 60 * 1000))),
        pixUltimaDuracaoDias: planoPix.dias,
        pixDiasRestantes: Math.ceil(
          (novaExpiracao.getTime() - agora.getTime()) /
            (24 * 60 * 60 * 1000)),
        pixExpiraEm: novaExpiracao,
        // Para reembolso da última compra devolver só o período dela,
        // sem apagar os dias que já estavam pagos antes.
        pixExpiraAntesUltimoPagamento: expiraAtual || null,
      },
    }
  }

  if (['refunded', 'charged_back', 'cancelled'].includes(status)) {
    // Só derruba se este pagamento é o Pix ATUAL da criança. Reembolso/
    // cancelamento de Pix antigo (já substituído) ou de checkout que
    // nunca ativou não toca no plano vigente (ex.: cartão ativo).
    if (!mesmoId(id, idAtualPix)) {
      return { acao: 'registrar', motivo: 'pagamento_nao_atual' }
    }
    const temCartao = cartaoAtivo(dadosCrianca, agora)
    const temCartaoAgendado = cartaoAgendado(dadosCrianca, agora)
    // Reembolso da renovação empilhada: volta para a expiração que
    // existia antes dela, se ainda estiver no futuro.
    const expiraAnterior = paraData(dadosCrianca?.pixExpiraAntesUltimoPagamento)
    if (expiraAnterior && expiraAnterior.getTime() > agora.getTime()) {
      const inicioPix = paraData(dadosCrianca?.assinaturaInicio) || agora
      return {
        acao: 'derrubar_pix',
        motivo: `pix_${status}_restaura_anterior`,
        idAtualPix: null,
        camposCrianca: {
          pixStatus: 'pago',
          pixExpiraEm: expiraAnterior,
          pixExpiraAntesUltimoPagamento: null,
          pixDuracaoDias: Math.ceil(
            (expiraAnterior.getTime() - inicioPix.getTime()) /
              (24 * 60 * 60 * 1000)),
          pixDiasRestantes: Math.ceil(
            (expiraAnterior.getTime() - agora.getTime()) /
              (24 * 60 * 60 * 1000)),
          assinaturaAtiva: true,
          plano: 'pix',
        },
      }
    }
    return {
      acao: 'derrubar_pix',
      motivo: `pix_${status}`,
      idAtualPix: null,
      camposCrianca: {
        pixStatus: status,
        pixDiasRestantes: 0,
        pixExpiraAntesUltimoPagamento: null,
        // Reembolso do Pix não derruba cartão ativo; cartão agendado
        // continua agendado e passa a valer na data dele.
        assinaturaAtiva: temCartao,
        plano: temCartao ? 'assinatura' : 'expirado',
        ...(temCartaoAgendado ? { assinaturaStatus: 'agendada' } : {}),
      },
    }
  }

  // pending/in_process/rejected/expired de checkout que não ativou:
  // só registra. Em especial, NUNCA sobrescrever pixStatus 'pago' de
  // um plano vigente por causa de um checkout novo abandonado.
  return { acao: 'registrar', motivo: `status_${status || 'desconhecido'}` }
}

// ── Decisão: assinatura recorrente (preapproval / cartão) ─────────────
function decidirPreapproval({ assinatura, dadosCrianca, idAtualPreapproval, vinculado, statusProcessado, valorEsperado = null, primeiraCobrancaEsperada = null, agora = new Date() }) {
  const status = assinatura?.status
  const id = assinatura?.id

  if (statusProcessado && statusProcessado === status) {
    return { acao: 'ignorar', motivo: 'ja_processado' }
  }
  if (!vinculado) return { acao: 'ignorar', motivo: 'sem_vinculo' }

  if (status === 'authorized') {
    // Só ativa com valor/moeda exatos do plano, presentes na resposta.
    const valor = assinatura.auto_recurring?.transaction_amount
    const moeda = assinatura.auto_recurring?.currency_id
    const planoCartao = planoDoValor(valor, moeda)
    // Valor e frequência têm que bater: 20 = mensal (1 mês),
    // 180 = anual (12 meses). Frequência ausente = legado mensal.
    const freq = assinatura.auto_recurring?.frequency
    const freqTipo = assinatura.auto_recurring?.frequency_type
    const freqOk = planoCartao && (freq == null ||
      (freqTipo === 'months' && Number(freq) === (planoCartao.periodo === 'anual' ? 12 : 1)))
    if (!planoCartao || !freqOk ||
        (valorEsperado != null && Number(valor) !== Number(valorEsperado))) {
      return { acao: 'ignorar', motivo: 'valor_moeda_divergente' }
    }
    // Já há outro cartão ativo OU agendado: checkout duplicado
    // autorizado depois não troca a assinatura vigente.
    if ((cartaoAtivo(dadosCrianca, agora) || cartaoAgendado(dadosCrianca, agora)) &&
        !mesmoId(id, idAtualPreapproval)) {
      return { acao: 'registrar', motivo: 'cartao_ja_ativo' }
    }
    const temPix = pixValido(dadosCrianca, agora)
    const expiraPix = temPix ? expiracaoPix(dadosCrianca) : null
    // Anti-cobrança dupla: a primeira cobrança é a maior data entre
    // o start_date do Mercado Pago, a data calculada no servidor ao
    // criar o checkout e o fim do Pix vigente. Checkout legado sem
    // start_date, autorizado durante o Pix, fica agendado até o Pix
    // acabar para o acesso nunca contar o mesmo período duas vezes.
    const datasInicio = [
      paraData(assinatura.auto_recurring?.start_date),
      paraData(primeiraCobrancaEsperada),
      expiraPix,
    ].filter(Boolean)
    const inicioCartaoEfetivo = datasInicio.length
      ? new Date(Math.max(...datasInicio.map(d => d.getTime()))) : agora
    const agendada = inicioCartaoEfetivo.getTime() > agora.getTime()
    const camposCrianca = {
      // Agendada: quem libera até a primeira cobrança é o Pix pago.
      // Sem Pix e início futuro, não libera antes de cobrar.
      assinaturaAtiva: temPix || !agendada,
      assinaturaStatus: agendada ? 'agendada' : 'ativa',
      acessoAte: null,
      assinaturaCanceladaEm: null,
      assinaturaCartaoInicio: agendada ? inicioCartaoEfetivo : agora,
      primeiraCobrancaCartaoEm: agendada ? inicioCartaoEfetivo : null,
      assinaturaCartaoPeriodo: planoCartao.periodo,
      assinaturaCartaoQtdFilhos: planoCartao.qtdFilhos,
      plano: temPix ? 'pix' : agendada ? 'assinatura_agendada' : 'assinatura',
    }
    if (!agendada) {
      camposCrianca.planoPeriodo = planoCartao.periodo
      camposCrianca.planoQtdFilhos = planoCartao.qtdFilhos
      if (!temPix) camposCrianca.assinaturaInicio = agora
    }
    return {
      acao: agendada ? 'agendar_cartao' : 'ativar_cartao',
      motivo: agendada ? 'preapproval_agendado_apos_pix' : 'preapproval_authorized',
      idAtualPreapproval: id, camposCrianca,
    }
  }

  if (status === 'cancelled' || status === 'paused') {
    // Replay de assinatura antiga cancelada não derruba a atual:
    // só derruba se este preapproval é o vigente da criança.
    if (!mesmoId(id, idAtualPreapproval)) {
      return { acao: 'registrar', motivo: 'preapproval_nao_atual' }
    }
    const temPix = pixValido(dadosCrianca, agora)
    const expiraPix = temPix ? expiracaoPix(dadosCrianca) : null
    const eraAgendada = cartaoAgendado(dadosCrianca, agora) ||
      dadosCrianca?.assinaturaStatus === 'agendada'
    // Cancelar ANTES da primeira cobrança: nada foi pago no cartão,
    // então nenhum período extra nasce daí — vale só o Pix até o fim
    // dele. Cancelar cartão já cobrado mantém o período pago.
    const fimPagoCartao = eraAgendada
      ? agora : fimPeriodoPagoCartao({ assinatura, dadosCrianca, agora })
    const acessoAte = new Date(Math.max(
      fimPagoCartao.getTime(), expiraPix ? expiraPix.getTime() : 0))
    const dentroDoPago = acessoAte.getTime() > agora.getTime()
    return {
      acao: 'derrubar_cartao',
      motivo: eraAgendada ? `preapproval_${status}_antes_do_inicio` : `preapproval_${status}`,
      idAtualPreapproval: status === 'cancelled' ? null : id,
      camposCrianca: {
        assinaturaStatus: status,
        assinaturaCanceladaEm: agora,
        acessoAte,
        primeiraCobrancaCartaoEm: null,
        assinaturaAtiva: temPix || dentroDoPago,
        plano: temPix ? 'pix' : dentroDoPago ? 'assinatura' : 'expirado',
      },
    }
  }

  // pending etc.: checkout aberto não mexe no plano ativo.
  return { acao: 'registrar', motivo: `status_${status || 'desconhecido'}` }
}

// Primeira cobrança do cartão ao criar o checkout: se há Pix válido
// (ou período de cartão cancelado ainda pago), o start_date do
// Mercado Pago é o fim desse período — nunca cobrança duplicada.
function primeiraCobrancaCartao({ criancas = [], agora = new Date() } = {}) {
  let maior = null
  for (const dados of criancas) {
    if (!dados || dados.status === 'inativo') continue
    const candidatos = []
    if (pixValido(dados, agora)) candidatos.push(expiracaoPix(dados))
    if (['cancelled', 'paused'].includes(dados.assinaturaStatus)) {
      candidatos.push(paraData(dados.acessoAte))
    }
    for (const d of candidatos) {
      if (d && d.getTime() > agora.getTime() &&
          (!maior || d.getTime() > maior.getTime())) maior = d
    }
  }
  return maior
}

module.exports = {
  primeiraCobrancaCartao,
  VALOR_PLANO,
  VALOR_ANUAL,
  precoFamilia,
  PLANOS,
  MOEDA_PLANO,
  refMascarada,
  hashCodigo,
  montarManifestMP,
  validarAssinaturaWebhookMP,
  decidirPagamento,
  decidirPreapproval,
  fimPeriodoPagoCartao,
}
