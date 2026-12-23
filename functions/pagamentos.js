// Lógica pura do webhook do Mercado Pago (auditoria pós-publicação
// 22/12/2026): assinatura x-signature, vínculo pagamento/preapproval ↔
// criança e idempotência/anti-replay. Sem Firestore aqui — o index.js
// busca os documentos, chama estas funções dentro de uma transação e
// grava o resultado junto com o registro em `pagamentosProcessados`.
const crypto = require('crypto')
const { cartaoAtivo, pixValido } = require('./plano')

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
  const inicioBruto = dadosCrianca?.assinaturaCartaoInicio ||
    (dadosCrianca?.plano === 'assinatura' ? dadosCrianca?.assinaturaInicio : null)
  const inicio = inicioBruto?.toDate ? inicioBruto.toDate()
    : inicioBruto ? new Date(inicioBruto) : null
  if (!inicio || Number.isNaN(inicio.getTime())) return agora
  const meses = dadosCrianca?.planoPeriodo === 'anual' ? 12 : 1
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
        assinaturaInicio: agora,
        pixDuracaoDias: planoPix.dias,
        pixDiasRestantes: planoPix.dias,
        pixExpiraEm: new Date(agora.getTime() + planoPix.dias * 24 * 60 * 60 * 1000),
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
    const temCartao = cartaoAtivo(dadosCrianca)
    return {
      acao: 'derrubar_pix',
      motivo: `pix_${status}`,
      idAtualPix: null,
      camposCrianca: {
        pixStatus: status,
        pixDiasRestantes: 0,
        // Reembolso do Pix não derruba assinatura de cartão ativa.
        assinaturaAtiva: temCartao,
        plano: temCartao ? 'assinatura' : 'expirado',
      },
    }
  }

  // pending/in_process/rejected/expired de checkout que não ativou:
  // só registra. Em especial, NUNCA sobrescrever pixStatus 'pago' de
  // um plano vigente por causa de um checkout novo abandonado.
  return { acao: 'registrar', motivo: `status_${status || 'desconhecido'}` }
}

// ── Decisão: assinatura recorrente (preapproval / cartão) ─────────────
function decidirPreapproval({ assinatura, dadosCrianca, idAtualPreapproval, vinculado, statusProcessado, valorEsperado = null, agora = new Date() }) {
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
    // Já há outro cartão ativo: checkout duplicado autorizado depois
    // não troca a assinatura vigente (nem reinicia datas).
    if (cartaoAtivo(dadosCrianca) && idAtualPreapproval && !mesmoId(id, idAtualPreapproval)) {
      return { acao: 'registrar', motivo: 'cartao_ja_ativo' }
    }
    const temPix = pixValido(dadosCrianca, agora)
    const camposCrianca = {
      assinaturaAtiva: true,
      assinaturaStatus: 'ativa',
      // Reativou/assinou de novo: some qualquer cancelamento anterior.
      acessoAte: null,
      assinaturaCanceladaEm: null,
      assinaturaCartaoInicio: agora,
      planoPeriodo: planoCartao.periodo,
      planoQtdFilhos: planoCartao.qtdFilhos,
      // Pix vigente mantém plano/início próprios (expiração do Pix é
      // contada de assinaturaInicio); sem Pix, marca plano de cartão.
      plano: temPix ? 'pix' : 'assinatura',
    }
    if (!temPix) camposCrianca.assinaturaInicio = agora
    return { acao: 'ativar_cartao', motivo: 'preapproval_authorized', idAtualPreapproval: id, camposCrianca }
  }

  if (status === 'cancelled' || status === 'paused') {
    // Replay de assinatura antiga cancelada não derruba a atual:
    // só derruba se este preapproval é o vigente da criança.
    if (!mesmoId(id, idAtualPreapproval)) {
      return { acao: 'registrar', motivo: 'preapproval_nao_atual' }
    }
    const temPix = pixValido(dadosCrianca, agora)
    // Cancelar não bloqueia na hora: sem nova cobrança, mas o acesso
    // continua até o fim do período já pago (acessoAte) e só então
    // bloqueia (planoValido/planoCliente conferem a data).
    const acessoAte = fimPeriodoPagoCartao({ assinatura, dadosCrianca, agora })
    const dentroDoPago = acessoAte.getTime() > agora.getTime()
    return {
      acao: 'derrubar_cartao',
      motivo: `preapproval_${status}`,
      idAtualPreapproval: status === 'cancelled' ? null : id,
      camposCrianca: {
        assinaturaStatus: status,
        assinaturaCanceladaEm: agora,
        acessoAte,
        // Cancelar o cartão não derruba Pix ainda dentro dos 30 dias,
        // nem o período de cartão já pago.
        assinaturaAtiva: temPix || dentroDoPago,
        plano: temPix ? 'pix' : dentroDoPago ? 'assinatura' : 'expirado',
      },
    }
  }

  // pending etc.: checkout aberto não mexe no plano ativo.
  return { acao: 'registrar', motivo: `status_${status || 'desconhecido'}` }
}

module.exports = {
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
