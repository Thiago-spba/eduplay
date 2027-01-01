// Lógica pura do webhook do Mercado Pago (auditoria pós-publicação
// 22/12/2026): assinatura x-signature, vínculo pagamento/preapproval ↔
// criança e idempotência/anti-replay. Sem Firestore aqui — o index.js
// busca os documentos, chama estas funções dentro de uma transação e
// grava o resultado junto com o registro em `pagamentosProcessados`.
const crypto = require('crypto')
const { cartaoAtivo, cartaoAgendado, pixValido, expiracaoPix, inicioCartao, paraData, fimTrialDaCrianca } = require('./plano')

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
function emailCheckoutCartao({ emailToken, emailInformado } = {}) {
  const informado = emailInformado == null ? '' : String(emailInformado).trim().toLowerCase()
  const email = informado || String(emailToken || '').trim().toLowerCase()
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const erro = new Error('Informe um e-mail válido da sua conta Mercado Pago.')
    erro.codigo = 'email_cartao_invalido'
    throw erro
  }
  return email
}
function contarFilhosAtivos(criancas = []) {
  return (Array.isArray(criancas) ? criancas : [])
    .filter((c) => c && c.status !== 'inativo').length
}
// Cancelar no MP é final: PUT repetido responde 400 "You can not modify
// a cancelled preapproval." Isso é sucesso para nós, não trava checkout.
function cancelamentoMPConcluido({ statusHttp, corpo } = {}) {
  if (statusHttp >= 200 && statusHttp < 300) return true
  if (statusHttp === 404) return true
  const texto = JSON.stringify(corpo || {}).toLowerCase()
  return texto.includes('cannot modify a cancelled') ||
    texto.includes('can not modify a cancelled') ||
    texto.includes('already cancelled') ||
    texto.includes('already canceled') ||
    corpo?.status === 'cancelled'
}
function avaliarDivergenciaPreapproval({ assinatura, dadosCrianca, primeiraCobrancaEsperada = null, agora = new Date() } = {}) {
  const inicioReal = paraData(assinatura?.auto_recurring?.start_date)
  const candidatos = [
    paraData(primeiraCobrancaEsperada),
    pixValido(dadosCrianca, agora) ? expiracaoPix(dadosCrianca) : null,
    paraData(dadosCrianca?.acessoAte),
    fimTrialDaCrianca(dadosCrianca, agora),
  ].filter((d) => d && d.getTime() > agora.getTime())
  const necessario = candidatos.length
    ? new Date(Math.max(...candidatos.map((d) => d.getTime()))) : null
  if (!necessario) return { divergente: false, inicioReal, inicioNecessario: null }
  const tolerancia = 36 * 60 * 60 * 1000
  if (!inicioReal) {
    return { divergente: true, motivo: 'start_date_ausente', inicioReal, inicioNecessario: necessario }
  }
  if (inicioReal.getTime() < necessario.getTime() - tolerancia) {
    return { divergente: true, motivo: 'start_date_antecipada', inicioReal, inicioNecessario: necessario }
  }
  if (inicioReal.getTime() > necessario.getTime() + tolerancia) {
    return { divergente: true, motivo: 'start_date_atrasada', inicioReal, inicioNecessario: necessario }
  }
  return { divergente: false, inicioReal, inicioNecessario: necessario }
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
  // Documentação oficial: par ausente é omitido do manifest, não
  // substituído pelo corpo da notificação.
  const partes = []
  if (dataId !== undefined && dataId !== null && String(dataId) !== '') {
    partes.push(`id:${String(dataId).toLowerCase()};`)
  }
  if (xRequestId) partes.push(`request-id:${xRequestId};`)
  partes.push(`ts:${ts};`)
  return partes.join('')
}

function validarAssinaturaWebhookMP({ secret, xSignature, xRequestId, dataId }) {
  // Fail-closed: sem secret configurado, nenhum webhook é aceito.
  if (!secret || typeof secret !== 'string' || !secret.trim()) return false
  if (!xSignature || typeof xSignature !== 'string') return false
  // Pelo menos um identificador assinado precisa existir; só ts
  // permitiria reaproveitar a assinatura para outro recurso.
  const temDataId = dataId !== undefined && dataId !== null && String(dataId) !== ''
  if (!temDataId && !xRequestId) return false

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

// Chave de idempotência financeira: status sozinho escondia transição
// importante (approved -> approved/partially_refunded). Inclui detalhe
// e valor estornado quando o Mercado Pago os informa.
function chaveEventoMP(recurso) {
  const status = recurso?.status || ''
  const detalhe = recurso?.status_detail || recurso?.payment?.status_detail || ''
  const estornado = recurso?.transaction_amount_refunded ??
    recurso?.payment?.transaction_amount_refunded ?? ''
  return `${status}|${detalhe}|${estornado}`
}
function jaProcessado(statusProcessado, recurso) {
  if (!statusProcessado) return false
  if (statusProcessado === chaveEventoMP(recurso)) return true
  // Legado: registros antigos guardavam só o status. Eles só valem
  // como replay se não houver detalhe/estorno novo para aplicar.
  if (!String(statusProcessado).includes('|') &&
      statusProcessado === recurso?.status) {
    const detalhe = recurso?.status_detail || recurso?.payment?.status_detail || ''
    const estornado = Number(recurso?.transaction_amount_refunded ||
      recurso?.payment?.transaction_amount_refunded || 0)
    return !detalhe || (detalhe === 'accredited' && !(estornado > 0))
  }
  return false
}
// ── Identidade canônica da cobrança de cartão ────────────────────────
// A MESMA transação chega por dois tópicos do MP com IDs diferentes:
// `payment` (id = payment id) e `subscription_authorized_payment`
// (id = authorized_payment id, payment.id = payment id). Chavear a
// idempotência pelo id do tópico creditava o período duas vezes.
// Canônico = payment id (o doc `cobranca_<paymentId>` que o caminho
// `payment` já gravava); o id autorizado vira alias legado conferido
// e gravado junto, para registro antigo de qualquer caminho bloquear
// o outro.
function idsCobrancaCartao(recurso) {
  const pagamentoId = recurso?.payment?.id ?? null
  // No caminho `payment`, o id autorizado pode vir da busca em
  // authorized_payments (autorizadoId anexado pelo servidor).
  const autorizadoId = recurso?.payment
    ? (recurso?.id ?? null)
    : (recurso?.autorizadoId ?? null)
  const canonicoId = pagamentoId ?? recurso?.id ?? null
  const aliases = [...new Set([canonicoId, autorizadoId, recurso?.id]
    .filter((v) => v !== undefined && v !== null && String(v) !== '')
    .map(String))]
  return { pagamentoId, autorizadoId, canonicoId, aliases }
}
// Doc de pagamentosProcessados de um evento: cobrança sempre pelo id
// canônico; demais tipos pelo próprio id (comportamento anterior).
function chaveProcessadoMP(tipo, recurso) {
  const id = tipo === 'cobranca'
    ? idsCobrancaCartao(recurso).canonicoId : recurso?.id
  return `${tipo}_${id}`
}
// Docs alias (legado) da cobrança: todos os ids conhecidos menos o
// canônico. Conferidos na transação antes de aplicar.
function chavesAliasProcessadoMP(tipo, recurso) {
  if (tipo !== 'cobranca') return []
  const { canonicoId, aliases } = idsCobrancaCartao(recurso)
  return aliases.filter((a) => a !== String(canonicoId))
    .map((a) => `cobranca_${a}`)
}
// Todos os preapprovals conhecidos da família, de qualquer geração do
// esquema: atual/pendente/legado do responsável e legado gravado nas
// crianças. Cancelamento (admin, desativação, financeiro) precisa
// alcançar todos — cancelar só o atual deixava assinatura legada
// cobrando família desativada/excluída.
function coletarPreapprovalIds(responsavel = {}, criancas = []) {
  const candidatos = [
    responsavel?.mpPreapprovalAtualId,
    responsavel?.mpPreapprovalPendenteId,
    responsavel?.mpPreapprovalId,
    ...(Array.isArray(criancas) ? criancas : [])
      .map((c) => c?.mpPreapprovalId),
  ]
  return [...new Set(candidatos
    .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
    .map(String))]
}
// Chave de idempotência de criação de checkout (Pix/cartão): estável
// para a MESMA tentativa (retry de rede/clique repetido devolve o
// mesmo pagamento no MP em vez de criar outro QR/assinatura) e
// diferente quando valor/período/seleção mudam. O cliente manda um
// token por tentativa e o mantém até o sucesso; sem token (cliente
// antigo), janela curta de 2 min cobre o retry imediato sem prender
// uma renovação legítima minutos depois no QR já pago/expirado.
function chaveIdempotenciaCheckout({
  tipo = 'pix', parentId = '', codigoHash = '', periodo = 'mensal',
  valor = null, selecaoHashes = [], tentativa = null, agora = new Date(),
} = {}) {
  const token = typeof tentativa === 'string' &&
    /^[A-Za-z0-9_-]{8,80}$/.test(tentativa.trim())
    ? tentativa.trim()
    : `janela-${Math.floor((paraData(agora) || new Date()).getTime() / 120000)}`
  const base = [
    tipo, parentId, codigoHash, periodo, valor,
    [...(Array.isArray(selecaoHashes) ? selecaoHashes : [])].sort().join(','),
    token,
  ].join('|')
  return `${tipo}-${crypto.createHash('sha256').update(base).digest('hex').slice(0, 40)}`
}
function somarMesesClamp(data, meses) {
  const d = new Date(data)
  const dia = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + meses)
  const ultimoDia = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(dia, ultimoDia))
  return d
}

// Fim do período já pago do cartão, para o cancelamento não bloquear
// na hora: vale a próxima cobrança que o Mercado Pago informa
// (next_payment_date); sem ela (ou já vencida), projeta os ciclos a
// partir do início da assinatura (mensal = 1 mês, anual = 12 meses)
// até passar de agora. Sem início conhecido, não inventa período:
// acesso encerra agora.
function fimPeriodoPagoCartao({ assinatura, dadosCrianca, agora = new Date() }) {
  // Período pago confirmado por cobrança aprovada manda. next_payment_date
  // é só a próxima tentativa de débito, não prova de pagamento.
  const pagoAte = paraData(dadosCrianca?.cartaoPeriodoPagoAte)
  if (pagoAte) return pagoAte
  if (['recusada', 'reembolsada', 'chargeback', 'mediacao']
      .includes(dadosCrianca?.cartaoCobrancaStatus)) return agora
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
  let fim = new Date(inicio)
  for (let i = 0; i < 600 && fim.getTime() <= agora.getTime(); i++) {
    fim = somarMesesClamp(fim, meses)
  }
  return fim
}

const mesmoId = (a, b) =>
  a !== undefined && a !== null && b !== undefined && b !== null && String(a) === String(b)

const planoDoValor = (valor, moeda) =>
  moeda === MOEDA_PLANO ? PLANOS[Number(valor)] || null : null
const valorMoedaOk = (valor, moeda) => !!planoDoValor(valor, moeda)

// Ajuste do valor recorrente quando a família muda de tamanho.
// Quantidade contratada ausente/zero NÃO pode significar "já está
// certo": nesse caso o servidor faz um PUT idempotente com o valor
// alvo e só grava a quantidade como contratada depois do sucesso.
// Se houver valores divergentes entre irmãos, também ajusta.
function decidirAjusteValorCartao({
  qtdFilhosAtivos,
  periodo = 'mensal',
  qtdsContratadas = [],
  valorContratado = null,
  moedaContratada = MOEDA_PLANO,
} = {}) {
  const qtd = Math.max(1, Math.floor(Number(qtdFilhosAtivos)) || 1)
  const periodoEfetivo = periodo === 'anual' ? 'anual' : 'mensal'
  const qtds = [...new Set((Array.isArray(qtdsContratadas)
    ? qtdsContratadas : [qtdsContratadas])
    .map((valor) => Math.floor(Number(valor)))
    .filter((valor) => Number.isFinite(valor) && valor > 0))]
  const planoContratado = planoDoValor(valorContratado, moedaContratada)
  const qtdContratada = qtds.length === 1
    ? qtds[0]
    : qtds.length === 0 && planoContratado
      ? planoContratado.qtdFilhos
      : null
  const valorAlvo = precoFamilia(qtd, periodoEfetivo)
  const valorContratadoNumero = Number(valorContratado)
  const valorDivergente = valorContratado != null &&
    (!Number.isFinite(valorContratadoNumero) ||
      valorContratadoNumero !== valorAlvo || moedaContratada !== MOEDA_PLANO)
  const precisaAjuste = qtdContratada === null || qtdContratada !== qtd ||
    qtds.some((valor) => valor !== qtd) || valorDivergente
  return {
    qtdFilhos: qtd,
    periodo: periodoEfetivo,
    valorAlvo,
    qtdContratada,
    qtdsContratadas: qtds,
    precisaAjuste,
    motivo: !precisaAjuste
      ? 'ja_ajustado'
      : qtdContratada === null
        ? 'quantidade_contratada_desconhecida'
        : valorDivergente && qtdContratada === qtd
          ? 'valor_contratado_divergente'
          : 'quantidade_familia_mudou',
  }
}


// Contas antigas podem ter o preapproval atual só no campo legado
// mpPreapprovalId do responsável ou da criança. O sincronizador não
// pode ignorar esse vínculo e ficar pendente para sempre; também não
// usa o pendente como atual, porque pendente ainda não é cobrança.
function resolverPreapprovalAtualFamilia({ responsavel = {}, criancas = [] } = {}) {
  const candidatos = [
    responsavel?.mpPreapprovalAtualId,
    responsavel?.mpPreapprovalId,
    ...(Array.isArray(criancas) ? criancas : [])
      .filter((c) => c && c.status !== 'inativo')
      .map((c) => c.mpPreapprovalId),
  ]
  const id = candidatos.find((v) => v !== undefined && v !== null && String(v).trim() !== '')
  return id == null ? null : String(id)
}

const TEXTOS_DIAGNOSTICO_AJUSTE_CARTAO = {
  sem_cartao: 'Sem cartão ativo/agendado nos campos da família.',
  sem_preapproval_atual: 'Cartão aparece ativo/agendado, mas não há preapproval atual registrado para conferir no Mercado Pago.',
  preapproval_status_invalido: 'Preapproval encontrado, mas o status no Mercado Pago não permite confirmar a próxima cobrança.',
  valor_moeda_divergente: 'Valor ou moeda da preapproval diverge do plano da família; ajuste ainda não confirmado.',
  aguardando_confirmacao_mp: 'Aguardando conferência/ajuste da preapproval no Mercado Pago.',
  erro_mp: 'Mercado Pago recusou ou não respondeu à conferência/ajuste do valor.',
  confirmado: 'Próxima cobrança confirmada no Mercado Pago.',
}
// Divergência tolerada entre a próxima cobrança que o Mercado Pago
// guarda (next_payment_date) e o período já pago no EduPlay. O MP pode
// deslocar o débito alguns dias (fim de semana/feriado); acima disso,
// ou com a data do MP já vencida, o Admin precisa revisar — foi assim
// que um e-mail do MP saiu com data de meses atrás (assinatura legada
// com next_payment_date velha). O diagnóstico só avisa: nunca altera
// a assinatura nem tenta "corrigir" a data no MP.
const LIMITE_DIVERGENCIA_DATA_CARTAO_DIAS = 7
const dataCurtaAdmin = (d) => d
  ? d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : null

function diagnosticarAjusteCartao({
  temCartao = false, preapprovalId = null, statusPreapproval = null,
  valorContratado = null, moedaContratada = MOEDA_PLANO,
  qtdFilhosAtivos = 1, periodo = 'mensal', erroMP = false,
  // undefined = data não conferida nesta chamada (sem alerta);
  // null = conferida e o MP não informou; string/Date/Timestamp = valor do MP.
  proximaCobrancaMP = undefined,
  periodoPagoAte = null,
  agora = new Date(),
} = {}) {
  const qtd = Math.max(1, Math.floor(Number(qtdFilhosAtivos)) || 1)
  const periodoEfetivo = periodo === 'anual' ? 'anual' : 'mensal'
  const valorAlvo = precoFamilia(qtd, periodoEfetivo)
  let motivo = 'aguardando_confirmacao_mp'
  if (!temCartao) motivo = 'sem_cartao'
  else if (!preapprovalId) motivo = 'sem_preapproval_atual'
  else if (erroMP) motivo = 'erro_mp'
  else if (statusPreapproval &&
      !['authorized', 'pending', 'paused'].includes(statusPreapproval)) {
    motivo = 'preapproval_status_invalido'
  } else if (statusPreapproval && valorContratado != null &&
      (Number(valorContratado) !== valorAlvo || moedaContratada !== MOEDA_PLANO)) {
    motivo = 'valor_moeda_divergente'
  } else if (statusPreapproval && Number(valorContratado) === valorAlvo &&
      moedaContratada === MOEDA_PLANO) {
    motivo = 'confirmado'
  }
  // ── Conferência da data ──────────────────────────────────────────
  // Compara a próxima cobrança guardada no MP com o período já pago
  // confirmado por débito aprovado no EduPlay (cartaoPeriodoPagoAte).
  const agoraData = paraData(agora) || new Date()
  const dataConferida = proximaCobrancaMP !== undefined
  const dataMP = dataConferida ? paraData(proximaCobrancaMP) : null
  const dataMPInvalida = dataConferida && proximaCobrancaMP != null && !dataMP
  const pagoAte = paraData(periodoPagoAte)
  const divergenciaDias = dataMP && pagoAte
    ? Math.round((dataMP.getTime() - pagoAte.getTime()) / 86400000) : null
  const dataMPVencida = !!dataMP && dataMP.getTime() <= agoraData.getTime()
  const statusComCobranca = ['authorized', 'pending'].includes(statusPreapproval)
  const revisarData = temCartao && !!preapprovalId && dataConferida &&
    statusComCobranca && !erroMP && (
      dataMPInvalida || !dataMP || dataMPVencida ||
      (divergenciaDias !== null &&
        Math.abs(divergenciaDias) > LIMITE_DIVERGENCIA_DATA_CARTAO_DIAS))
  let textoDataAdmin = null
  if (dataConferida && temCartao && preapprovalId && statusPreapproval) {
    const partes = []
    if (dataMP) {
      partes.push(`Data da próxima cobrança no Mercado Pago: ${dataCurtaAdmin(dataMP)}${dataMPVencida ? ' (já vencida)' : ''}.`)
    } else if (dataMPInvalida) {
      partes.push('O Mercado Pago informou uma data de próxima cobrança inválida.')
    } else {
      partes.push('O Mercado Pago não informou a data da próxima cobrança.')
    }
    if (pagoAte) {
      partes.push(`Período pago no EduPlay até ${dataCurtaAdmin(pagoAte)}.`)
    }
    if (divergenciaDias !== null && divergenciaDias !== 0) {
      partes.push(`Diferença de ${Math.abs(divergenciaDias)} dia(s) entre as duas datas.`)
    }
    if (revisarData) {
      partes.push('Revisar: a data do Mercado Pago pode estar antiga e sair errada em e-mail para a família. Não alteramos a assinatura automaticamente.')
    }
    textoDataAdmin = partes.join(' ')
  }
  return {
    confirmado: motivo === 'confirmado',
    pendente: temCartao && (motivo !== 'confirmado' || revisarData),
    motivo,
    textoAdmin: textoDataAdmin
      ? `${TEXTOS_DIAGNOSTICO_AJUSTE_CARTAO[motivo]} ${textoDataAdmin}`
      : TEXTOS_DIAGNOSTICO_AJUSTE_CARTAO[motivo],
    textoDataAdmin,
    qtdFilhosAtivos: qtd,
    periodo: periodoEfetivo,
    valorAlvo,
    temPreapprovalAtualRegistrado: !!preapprovalId,
    statusPreapproval: statusPreapproval || null,
    valorContratado: valorContratado == null ? null : Number(valorContratado),
    moedaContratada: moedaContratada || null,
    proximaCobrancaMP: dataMP ? dataMP.toISOString() : null,
    proximaCobrancaMPInformada: dataConferida ? proximaCobrancaMP != null : null,
    periodoPagoAte: pagoAte ? pagoAte.toISOString() : null,
    divergenciaDias,
    dataMPVencida,
    revisarData,
  }
}

// ── Histórico de Pix empilhado ───────────────────────────────────────
// Fica no documento do responsável (servidor), nunca no da criança.
// Cada segmento guarda base/fim/dias para estorno de qualquer compra
// recalcular o restante sem apagar período de outra compra.
function normalizarHistoricoPix(historico) {
  if (!Array.isArray(historico)) return []
  return historico.map((e) => ({
    id: e?.id,
    base: paraData(e?.base),
    expiraDepois: paraData(e?.expiraDepois),
    dias: Number(e?.dias) || 0,
    diasOriginais: Number(e?.diasOriginais) || Number(e?.dias) || 0,
  })).filter((e) => e.id != null && e.base && e.expiraDepois && e.dias > 0)
}
function restanteHistoricoPix(historico, agora) {
  return normalizarHistoricoPix(historico).reduce((total, e) => {
    const inicioRestante = Math.max(agora.getTime(), e.base.getTime())
    const restante = Math.max(0, e.expiraDepois.getTime() - inicioRestante)
    return total + Math.min(e.dias * 86400000, restante)
  }, 0)
}

// ── Decisão: pagamento avulso (Pix) ───────────────────────────────────
function decidirPagamento({ pagamento, dadosCrianca, idAtualPix, vinculado, statusProcessado, valorEsperado = null, historicoPix = [], agora = new Date() }) {
  const status = pagamento?.status
  const detalhe = pagamento?.status_detail || ''
  const id = pagamento?.id
  const historico = normalizarHistoricoPix(historicoPix)

  if (jaProcessado(statusProcessado, pagamento)) {
    return { acao: 'ignorar', motivo: 'ja_processado' }
  }
  if (!vinculado) return { acao: 'ignorar', motivo: 'sem_vinculo' }

  const ehPix = pagamento.payment_method_id === 'pix' ||
    pagamento.payment_type_id === 'bank_transfer'
  const temCartao = cartaoAtivo(dadosCrianca, agora)
  const temCartaoAgendado = cartaoAgendado(dadosCrianca, agora)
  const entradaAtual = historico.find((e) => mesmoId(e.id, id))
  const ehAtual = mesmoId(id, idAtualPix) || !!entradaAtual

  // Chargeback devolvido ao vendedor: o dinheiro voltou, restaura o
  // período que estava suspenso, sem comprar dias novos.
  if (status === 'charged_back' && detalhe === 'reimbursed' && ehAtual) {
    const expira = expiracaoPix(dadosCrianca)
    if (expira && expira.getTime() > agora.getTime()) {
      return {
        acao: 'ativar_pix', motivo: 'pix_chargeback_reembolsado_ao_vendedor',
        idAtualPix: id, historicoPix: historico,
        camposCrianca: {
          assinaturaAtiva: true, plano: 'pix', pixStatus: 'pago',
          pixExpiraEm: expira,
          pixDiasRestantes: Math.ceil((expira.getTime() - agora.getTime()) / 86400000),
        },
      }
    }
    return { acao: 'registrar', motivo: 'pix_chargeback_reimbursed_vencido' }
  }

  // Mediação/contestação: suspende só o Pix contestado. Se voltar a
  // approved, restaura a expiração original (não empilha de novo).
  if (status === 'in_mediation' && ehPix && ehAtual) {
    return {
      acao: 'derrubar_pix', motivo: 'pix_in_mediation', idAtualPix: id,
      historicoPix: historico,
      camposCrianca: {
        pixStatus: 'in_mediation', pixDiasRestantes: 0,
        assinaturaAtiva: temCartao,
        plano: temCartao ? 'assinatura' : 'expirado',
        ...(temCartaoAgendado ? { assinaturaStatus: 'agendada' } : {}),
      },
    }
  }

  if (status === 'approved') {
    if (!ehPix) return { acao: 'ignorar', motivo: 'nao_e_pix' }
    const planoPix = planoDoValor(pagamento.transaction_amount, pagamento.currency_id)
    if (!planoPix || (valorEsperado != null && Number(pagamento.transaction_amount) !== Number(valorEsperado))) {
      return { acao: 'ignorar', motivo: 'valor_moeda_divergente' }
    }
    const estornado = Number(pagamento.transaction_amount_refunded || 0)
    const total = Number(pagamento.transaction_amount || 0)
    const parcial = detalhe === 'partially_refunded' || estornado > 0

    // Voltou de mediação/chargeback: restaura, não empilha.
    if (ehAtual && ['in_mediation', 'charged_back'].includes(dadosCrianca?.pixStatus)) {
      const expira = expiracaoPix(dadosCrianca)
      if (expira && expira.getTime() > agora.getTime() && !parcial) {
        return {
          acao: 'ativar_pix', motivo: 'pix_restaurado_apos_contestacao',
          idAtualPix: id, historicoPix: historico,
          camposCrianca: {
            assinaturaAtiva: true, plano: 'pix', pixStatus: 'pago',
            pixExpiraEm: expira,
            pixDiasRestantes: Math.ceil((expira.getTime() - agora.getTime()) / 86400000),
          },
        }
      }
    }

    // Estorno parcial de compra já ativa: encurta proporcionalmente
    // o segmento dela, sem derrubar dias de outras compras.
    if (parcial && entradaAtual) {
      const fracaoRestante = total > 0 ? Math.max(0, 1 - estornado / total) : 0
      // transaction_amount_refunded é acumulado: a conta parte dos dias
      // originais, senão estorno em duas etapas desconta duas vezes.
      const diasOriginais = entradaAtual.diasOriginais || entradaAtual.dias
      const diasRestantesSegmento = Math.floor(diasOriginais * fracaoRestante)
      const novoHistorico = historico.map((e) => mesmoId(e.id, id)
        ? { ...e, dias: diasRestantesSegmento, diasOriginais,
            expiraDepois: new Date(e.base.getTime() + diasRestantesSegmento * 86400000) }
        : e).filter((e) => e.dias > 0)
      const restanteMs = restanteHistoricoPix(novoHistorico, agora)
      if (restanteMs <= 0) {
        return {
          acao: 'derrubar_pix', motivo: 'pix_estorno_parcial_total',
          idAtualPix: novoHistorico.length ? novoHistorico[novoHistorico.length - 1].id : null,
          historicoPix: novoHistorico,
          camposCrianca: {
            pixStatus: 'refunded', pixDiasRestantes: 0,
            pixExpiraAntesUltimoPagamento: null,
            assinaturaAtiva: temCartao,
            plano: temCartao ? 'assinatura' : 'expirado',
            ...(temCartaoAgendado ? { assinaturaStatus: 'agendada' } : {}),
          },
        }
      }
      const novaExpiracao = new Date(agora.getTime() + restanteMs)
      return {
        acao: 'ativar_pix', motivo: 'pix_estorno_parcial_proporcional',
        idAtualPix: novoHistorico[novoHistorico.length - 1].id,
        historicoPix: novoHistorico,
        camposCrianca: {
          assinaturaAtiva: true, plano: 'pix', pixStatus: 'pago',
          pixExpiraEm: novaExpiracao,
          pixDiasRestantes: Math.ceil(restanteMs / 86400000),
        },
      }
    }

    const diasEfetivos = parcial && total > 0
      ? Math.floor(planoPix.dias * Math.max(0, 1 - estornado / total))
      : planoPix.dias
    if (diasEfetivos <= 0) return { acao: 'ignorar', motivo: 'pix_totalmente_estornado' }

    // Empilha sobre Pix vigente e também sobre o trial: pagar durante
    // o teste não faz o período pago correr junto com os dias grátis.
    const pixAtualValido = pixValido(dadosCrianca, agora)
    const expiraPixGravada = dadosCrianca?.plano === 'pix' &&
      dadosCrianca?.pixStatus === 'pago' ? expiracaoPix(dadosCrianca) : null
    const expiraAtual = expiraPixGravada &&
      expiraPixGravada.getTime() > agora.getTime() ? expiraPixGravada : null
    const fimTrial = fimTrialDaCrianca(dadosCrianca, agora)
    const ponte = paraData(dadosCrianca?.acessoAte)
    const pagoCartao = paraData(dadosCrianca?.cartaoPeriodoPagoAte)
    const pagoCartaoVale = pagoCartao && pagoCartao.getTime() > agora.getTime() &&
      (dadosCrianca?.cartaoCobrancaStatus === 'paga' ||
       dadosCrianca?.cartaoCobrancaStatus === 'recusada' ||
       (dadosCrianca?.assinaturaStatus === 'ativa' && !dadosCrianca?.cartaoCobrancaStatus))
      ? pagoCartao : null
    const base = [agora, expiraAtual, fimTrial,
      ponte && ponte.getTime() > agora.getTime() ? ponte : null,
      pagoCartaoVale].filter(Boolean)
      .sort((a, b) => b.getTime() - a.getTime())[0]
    const novaExpiracao = new Date(base.getTime() + diasEfetivos * 86400000)
    const inicioPix = pixAtualValido
      ? (paraData(dadosCrianca?.assinaturaInicio) || base) : base
    const novoHistorico = [...historico.filter((e) => !mesmoId(e.id, id)), {
      id, base, expiraDepois: novaExpiracao, dias: diasEfetivos,
      diasOriginais: planoPix.dias,
    }]
    return {
      acao: 'ativar_pix',
      motivo: `pix_aprovado_${planoPix.periodo}`,
      idAtualPix: id,
      historicoPix: novoHistorico,
      camposCrianca: {
        assinaturaAtiva: true,
        plano: 'pix',
        pixStatus: 'pago',
        planoPeriodo: planoPix.periodo,
        planoQtdFilhos: planoPix.qtdFilhos,
        assinaturaInicio: inicioPix,
        primeiroPagamentoEm: paraData(dadosCrianca?.primeiroPagamentoEm) || agora,
        pixDuracaoDias: Math.max(diasEfetivos,
          Math.ceil((novaExpiracao.getTime() - inicioPix.getTime()) / 86400000)),
        pixUltimaDuracaoDias: diasEfetivos,
        pixDiasRestantes: Math.ceil((novaExpiracao.getTime() - agora.getTime()) / 86400000),
        pixExpiraEm: novaExpiracao,
        pixExpiraAntesUltimoPagamento: expiraAtual || null,
      },
    }
  }

  if (['refunded', 'charged_back', 'cancelled'].includes(status)) {
    if (!ehAtual) return { acao: 'registrar', motivo: 'pagamento_nao_atual' }
    // Com histórico, remove só o segmento estornado e recalcula.
    if (entradaAtual) {
      const novoHistorico = historico.filter((e) => !mesmoId(e.id, id))
      const restanteMs = restanteHistoricoPix(novoHistorico, agora)
      if (restanteMs > 0) {
        const novaExpiracao = new Date(agora.getTime() + restanteMs)
        const inicioPix = paraData(dadosCrianca?.assinaturaInicio) || agora
        return {
          acao: 'derrubar_pix', motivo: `pix_${status}_restaura_restante`,
          idAtualPix: novoHistorico[novoHistorico.length - 1].id,
          historicoPix: novoHistorico,
          camposCrianca: {
            pixStatus: 'pago', pixExpiraEm: novaExpiracao,
            pixExpiraAntesUltimoPagamento: novoHistorico.length > 1
              ? novoHistorico[novoHistorico.length - 2].expiraDepois : null,
            pixDuracaoDias: Math.ceil((novaExpiracao.getTime() - inicioPix.getTime()) / 86400000),
            pixDiasRestantes: Math.ceil(restanteMs / 86400000),
            assinaturaAtiva: true, plano: 'pix',
          },
        }
      }
      return {
        acao: 'derrubar_pix', motivo: `pix_${status}`,
        // Chargeback pode ser revertido (reimbursed): mantém o ID
        // atual suspenso para conseguir restaurar depois.
        idAtualPix: status === 'charged_back' ? id : null,
        historicoPix: status === 'charged_back' ? historico : novoHistorico,
        camposCrianca: {
          pixStatus: status, pixDiasRestantes: 0,
          pixExpiraAntesUltimoPagamento: null,
          assinaturaAtiva: temCartao,
          plano: temCartao ? 'assinatura' : 'expirado',
          ...(temCartaoAgendado ? { assinaturaStatus: 'agendada' } : {}),
        },
      }
    }
    // Legado sem histórico: restaura expiração anterior conhecida.
    const expiraAnterior = paraData(dadosCrianca?.pixExpiraAntesUltimoPagamento)
    if (expiraAnterior && expiraAnterior.getTime() > agora.getTime()) {
      const inicioPix = paraData(dadosCrianca?.assinaturaInicio) || agora
      return {
        acao: 'derrubar_pix', motivo: `pix_${status}_restaura_anterior`,
        idAtualPix: null, historicoPix: historico,
        camposCrianca: {
          pixStatus: 'pago', pixExpiraEm: expiraAnterior,
          pixExpiraAntesUltimoPagamento: null,
          pixDuracaoDias: Math.ceil((expiraAnterior.getTime() - inicioPix.getTime()) / 86400000),
          pixDiasRestantes: Math.ceil((expiraAnterior.getTime() - agora.getTime()) / 86400000),
          assinaturaAtiva: true, plano: 'pix',
        },
      }
    }
    return {
      acao: 'derrubar_pix', motivo: `pix_${status}`,
      idAtualPix: status === 'charged_back' ? id : null,
      historicoPix: historico,
      camposCrianca: {
        pixStatus: status, pixDiasRestantes: 0,
        pixExpiraAntesUltimoPagamento: null,
        assinaturaAtiva: temCartao,
        plano: temCartao ? 'assinatura' : 'expirado',
        ...(temCartaoAgendado ? { assinaturaStatus: 'agendada' } : {}),
      },
    }
  }

  return { acao: 'registrar', motivo: `status_${status || 'desconhecido'}` }
}

// ── Decisão: cobrança recorrente do cartão ────────────────────────────
// authorized do preapproval só prova meio de pagamento válido. Quem
// prova período pago é a cobrança (subscription_authorized_payment /
// payment da assinatura): aprovada grava período; recusada/reembolsada/
// chargeback encerra depois da carência/período já pago.
function decidirCobrancaCartao({ cobranca, dadosCrianca, vinculado, statusProcessado, agora = new Date() }) {
  const pagamento = cobranca?.payment || cobranca || {}
  const status = pagamento.status || cobranca?.status
  const detalhe = pagamento.status_detail || cobranca?.status_detail || ''
  const recursoChave = { status, status_detail: detalhe,
    transaction_amount_refunded: pagamento.transaction_amount_refunded }
  if (jaProcessado(statusProcessado, recursoChave)) {
    return { acao: 'ignorar', motivo: 'ja_processado' }
  }
  if (!vinculado) return { acao: 'ignorar', motivo: 'sem_vinculo' }
  const valor = cobranca?.transaction_amount ?? pagamento.transaction_amount
  const moeda = cobranca?.currency_id ?? pagamento.currency_id
  const planoCartao = planoDoValor(valor, moeda)
  if (!planoCartao) return { acao: 'ignorar', motivo: 'valor_moeda_divergente' }
  const debito = paraData(cobranca?.debit_date) || paraData(pagamento.date_approved) ||
    paraData(pagamento.date_created) || agora
  const temPix = pixValido(dadosCrianca, agora)
  const expiraPix = temPix ? expiracaoPix(dadosCrianca) : null
  const pagoAteAtual = paraData(dadosCrianca?.cartaoPeriodoPagoAte)
  const cancelada = ['cancelled', 'paused'].includes(dadosCrianca?.assinaturaStatus)
  const ultimaCobranca = paraData(dadosCrianca?.cartaoUltimaCobrancaEm)
  const foraDeOrdem = ultimaCobranca && debito.getTime() < ultimaCobranca.getTime() - 60000
  if (foraDeOrdem && !['refunded', 'charged_back', 'in_mediation'].includes(status)) {
    return { acao: 'registrar', motivo: 'cobranca_fora_de_ordem' }
  }

  if (status === 'approved' && detalhe !== 'partially_refunded' &&
      !(Number(pagamento.transaction_amount_refunded || 0) > 0)) {
    // Defesa em profundidade contra a mesma transação chegando pelos
    // dois tópicos (payment x subscription_authorized_payment) com
    // debit_date/date_approved desencontrados por horas: cobrança já
    // paga com débito a até 36h da última não credita outro período.
    // Recorrência legítima é mensal/anual; retry após recusa tem
    // status 'recusada', não 'paga', e continua passando.
    if (dadosCrianca?.cartaoCobrancaStatus === 'paga' && ultimaCobranca &&
        Math.abs(debito.getTime() - ultimaCobranca.getTime()) <= 36 * 3600000) {
      return { acao: 'ignorar', motivo: 'ja_processado' }
    }
    const meses = planoCartao.periodo === 'anual' ? 12 : 1
    // Cobrança antecipada ou Pix futuro: período comprado empilha depois
    // do que já está pago, sem sobrepor dias. Carência (recusada) não é
    // período pago: a nova tentativa aprovada conta do débito.
    const bases = [debito]
    if (expiraPix && expiraPix.getTime() > debito.getTime()) bases.push(expiraPix)
    const ponte = paraData(dadosCrianca?.acessoAte)
    if (ponte && ponte.getTime() > debito.getTime()) bases.push(ponte)
    if (pagoAteAtual && pagoAteAtual.getTime() > debito.getTime() &&
        dadosCrianca?.cartaoCobrancaStatus === 'paga') bases.push(pagoAteAtual)
    const baseCobranca = new Date(Math.max(...bases.map((d) => d.getTime())))
    const fim = somarMesesClamp(baseCobranca, meses)
    const pagoAte = pagoAteAtual && pagoAteAtual.getTime() > fim.getTime()
      ? pagoAteAtual : fim
    return {
      acao: 'ativar_cartao', motivo: 'cobranca_cartao_aprovada',
      camposCrianca: {
        assinaturaAtiva: true,
        assinaturaStatus: cancelada ? dadosCrianca.assinaturaStatus : 'ativa',
        plano: temPix && expiraPix.getTime() > agora.getTime() ? 'pix' : 'assinatura',
        planoPeriodo: planoCartao.periodo,
        planoQtdFilhos: planoCartao.qtdFilhos,
        assinaturaCartaoPeriodo: planoCartao.periodo,
        assinaturaCartaoQtdFilhos: planoCartao.qtdFilhos,
        cartaoCobrancaStatus: 'paga',
        cartaoPeriodoPagoAte: pagoAte,
        cartaoUltimaCobrancaEm: debito,
        primeiroPagamentoEm: paraData(dadosCrianca?.primeiroPagamentoEm) || debito,
        acessoAte: cancelada ? pagoAte : null,
        primeiraCobrancaCartaoEm: null,
      },
    }
  }

  const parcial = status === 'approved' &&
    (detalhe === 'partially_refunded' || Number(pagamento.transaction_amount_refunded || 0) > 0)
  if (parcial || ['refunded', 'charged_back', 'in_mediation', 'rejected', 'cancelled'].includes(status)) {
    if (status === 'charged_back' && detalhe === 'reimbursed') {
      const meses = planoCartao.periodo === 'anual' ? 12 : 1
      const pagoAte = pagoAteAtual || somarMesesClamp(debito, meses)
      return {
        acao: 'ativar_cartao', motivo: 'cobranca_chargeback_reembolsado_ao_vendedor',
        camposCrianca: {
          assinaturaAtiva: pagoAte.getTime() > agora.getTime(),
          assinaturaStatus: cancelada ? dadosCrianca.assinaturaStatus : 'ativa',
          plano: temPix ? 'pix' : 'assinatura',
          cartaoCobrancaStatus: 'paga', cartaoPeriodoPagoAte: pagoAte,
          cartaoUltimaCobrancaEm: debito,
        },
      }
    }
    if (foraDeOrdem) {
      return {
        acao: 'registrar', motivo: `cobranca_antiga_${status}`,
        cancelarAssinatura: status !== 'in_mediation',
      }
    }
    let pagoAte = pagoAteAtual
    let cobrancaStatus = 'recusada'
    if (parcial) {
      const total = Number(valor || 0)
      const estornado = Number(pagamento.transaction_amount_refunded || 0)
      const meses = planoCartao.periodo === 'anual' ? 12 : 1
      const fimCheio = somarMesesClamp(debito, meses)
      const duracao = fimCheio.getTime() - debito.getTime()
      pagoAte = new Date(debito.getTime() +
        Math.floor(duracao * Math.max(0, 1 - (total ? estornado / total : 1))))
      cobrancaStatus = 'reembolsada'
    } else if (status === 'refunded') {
      pagoAte = agora; cobrancaStatus = 'reembolsada'
    } else if (status === 'charged_back') {
      pagoAte = agora; cobrancaStatus = 'chargeback'
    } else if (status === 'in_mediation') {
      pagoAte = agora; cobrancaStatus = 'mediacao'
    } else {
      // Recusa: carência curta para nova tentativa do MP/atualizar
      // cartão, sem transformar authorized em acesso eterno.
      const carencia = new Date(debito.getTime() + 3 * 86400000)
      pagoAte = pagoAteAtual && pagoAteAtual.getTime() > carencia.getTime()
        ? pagoAteAtual : carencia
    }
    const dentro = pagoAte && pagoAte.getTime() > agora.getTime()
    return {
      acao: 'derrubar_cartao', motivo: `cobranca_cartao_${status}`,
      cancelarAssinatura: status === 'refunded' ||
        (status === 'charged_back' && detalhe !== 'reimbursed'),
      camposCrianca: {
        assinaturaAtiva: temPix || dentro,
        assinaturaStatus: cancelada ? dadosCrianca.assinaturaStatus : 'ativa',
        plano: temPix ? 'pix' : dentro ? 'assinatura' : 'expirado',
        cartaoCobrancaStatus: cobrancaStatus,
        cartaoPeriodoPagoAte: pagoAte,
        cartaoUltimaCobrancaEm: debito,
        acessoAte: cancelada ? pagoAte : dadosCrianca?.acessoAte || null,
      },
    }
  }
  return { acao: 'registrar', motivo: `cobranca_status_${status || 'desconhecido'}` }
}

// ── Decisão: assinatura recorrente (preapproval / cartão) ─────────────
function decidirPreapproval({ assinatura, dadosCrianca, idAtualPreapproval, vinculado, statusProcessado, valorEsperado = null, primeiraCobrancaEsperada = null, agora = new Date() }) {
  const status = assinatura?.status
  const id = assinatura?.id

  if (jaProcessado(statusProcessado, assinatura)) {
    return { acao: 'ignorar', motivo: 'ja_processado' }
  }
  if (!vinculado) return { acao: 'ignorar', motivo: 'sem_vinculo' }

  if (status === 'authorized') {
    const valor = assinatura.auto_recurring?.transaction_amount
    const moeda = assinatura.auto_recurring?.currency_id
    const planoCartao = planoDoValor(valor, moeda)
    const freq = assinatura.auto_recurring?.frequency
    const freqTipo = assinatura.auto_recurring?.frequency_type
    const freqOk = planoCartao && (freq == null ||
      (freqTipo === 'months' && Number(freq) === (planoCartao.periodo === 'anual' ? 12 : 1)))
    if (!planoCartao || !freqOk ||
        (valorEsperado != null && Number(valor) !== Number(valorEsperado))) {
      return { acao: 'ignorar', motivo: 'valor_moeda_divergente' }
    }
    if ((cartaoAtivo(dadosCrianca, agora) || cartaoAgendado(dadosCrianca, agora)) &&
        !mesmoId(id, idAtualPreapproval)) {
      return { acao: 'registrar', motivo: 'cartao_ja_excedente', cancelarAssinatura: true }
    }
    const jaAtivaAtual = mesmoId(id, idAtualPreapproval) &&
      dadosCrianca?.assinaturaStatus === 'ativa'
    const divergencia = jaAtivaAtual
      ? { divergente: false }
      : avaliarDivergenciaPreapproval({
          assinatura, dadosCrianca, primeiraCobrancaEsperada, agora,
        })
    if (divergencia.divergente) {
      return {
        acao: 'registrar', motivo: `preapproval_${divergencia.motivo}`,
        cancelarAssinatura: true, divergencia,
      }
    }
    const temPix = pixValido(dadosCrianca, agora)
    const expiraPix = temPix ? expiracaoPix(dadosCrianca) : null
    const ponte = paraData(dadosCrianca?.acessoAte)
    const ponteValida = ponte && ponte.getTime() > agora.getTime() ? ponte : null
    const fimTrial = fimTrialDaCrianca(dadosCrianca, agora)
    const datasInicio = [
      paraData(assinatura.auto_recurring?.start_date),
      paraData(primeiraCobrancaEsperada),
      expiraPix, ponteValida, fimTrial,
    ].filter(Boolean)
    const inicioCartaoEfetivo = datasInicio.length
      ? new Date(Math.max(...datasInicio.map(d => d.getTime()))) : agora
    const agendada = inicioCartaoEfetivo.getTime() > agora.getTime()
    const pagoAteAtual = paraData(dadosCrianca?.cartaoPeriodoPagoAte)
    const carencia = new Date((agendada ? inicioCartaoEfetivo : agora).getTime() + 3 * 86400000)
    const camposCrianca = {
      assinaturaAtiva: temPix || !!ponteValida || !!fimTrial || !agendada,
      assinaturaStatus: agendada ? 'agendada' : 'ativa',
      // Não apagar período anterior já pago ao agendar cartão novo.
      acessoAte: agendada ? ponteValida : null,
      assinaturaCanceladaEm: null,
      assinaturaCartaoInicio: agendada ? inicioCartaoEfetivo : agora,
      primeiraCobrancaCartaoEm: agendada ? inicioCartaoEfetivo : null,
      assinaturaCartaoPeriodo: planoCartao.periodo,
      assinaturaCartaoQtdFilhos: planoCartao.qtdFilhos,
      cartaoCobrancaStatus: 'aguardando',
      cartaoPeriodoPagoAte: pagoAteAtual && pagoAteAtual.getTime() > carencia.getTime()
        ? pagoAteAtual : carencia,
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
    if (!mesmoId(id, idAtualPreapproval)) {
      return { acao: 'registrar', motivo: 'preapproval_nao_atual' }
    }
    const temPix = pixValido(dadosCrianca, agora)
    const expiraPix = temPix ? expiracaoPix(dadosCrianca) : null
    const eraAgendada = cartaoAgendado(dadosCrianca, agora) ||
      dadosCrianca?.assinaturaStatus === 'agendada'
    const ponte = paraData(dadosCrianca?.acessoAte)
    // Cancelar agendada não apaga ponte de período anterior já pago.
    const fimPagoCartao = eraAgendada
      ? (ponte && ponte.getTime() > agora.getTime() ? ponte : agora)
      : fimPeriodoPagoCartao({ assinatura, dadosCrianca, agora })
    const fimTrial = eraAgendada ? fimTrialDaCrianca(dadosCrianca, agora) : null
    const acessoAte = new Date(Math.max(
      fimPagoCartao.getTime(), expiraPix ? expiraPix.getTime() : 0,
      fimTrial ? fimTrial.getTime() : 0))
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
    candidatos.push(paraData(dados.acessoAte))
    candidatos.push(fimTrialDaCrianca(dados, agora))
    for (const d of candidatos) {
      if (d && d.getTime() > agora.getTime() &&
          (!maior || d.getTime() > maior.getTime())) maior = d
    }
  }
  return maior
}

const CAMPOS_PLANO_FAMILIA = [
  'assinaturaAtiva', 'assinaturaStatus', 'assinaturaInicio',
  'assinaturaCanceladaEm', 'acessoAte', 'plano', 'planoPeriodo',
  'planoQtdFilhos', 'pixStatus', 'pixDuracaoDias', 'pixUltimaDuracaoDias',
  'pixDiasRestantes', 'pixExpiraEm', 'pixExpiraAntesUltimoPagamento',
  'assinaturaCartaoInicio', 'primeiraCobrancaCartaoEm',
  'assinaturaCartaoPeriodo', 'assinaturaCartaoQtdFilhos',
  'cartaoCobrancaStatus', 'cartaoPeriodoPagoAte', 'cartaoUltimaCobrancaEm',
]
// Fonte de verdade para espelhar plano em criança nova/reativada:
// escolhe o irmão ativo com plano válido/agendado mais forte.
function camposPlanoFamilia(criancas = [], agora = new Date()) {
  const ativos = criancas.filter((c) => c && c.status !== 'inativo')
  const pontuar = (c) => {
    if (cartaoAtivo(c, agora)) return 400
    if (pixValido(c, agora)) return 300 + Math.min(60,
      Math.ceil((expiracaoPix(c).getTime() - agora.getTime()) / 86400000))
    if (cartaoAgendado(c, agora)) return 200
    const ponte = paraData(c.acessoAte)
    if (ponte && ponte.getTime() > agora.getTime()) return 100
    return 0
  }
  const fonte = ativos.map((c) => ({ c, pontos: pontuar(c) }))
    .sort((a, b) => b.pontos - a.pontos)[0]
  if (!fonte || fonte.pontos <= 0) return null
  const campos = {}
  for (const campo of CAMPOS_PLANO_FAMILIA) {
    if (fonte.c[campo] !== undefined) campos[campo] = fonte.c[campo]
  }
  return campos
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
  decidirCobrancaCartao,
  chaveEventoMP,
  jaProcessado,
  idsCobrancaCartao,
  chaveProcessadoMP,
  chavesAliasProcessadoMP,
  coletarPreapprovalIds,
  chaveIdempotenciaCheckout,
  somarMesesClamp,
  camposPlanoFamilia,
  CAMPOS_PLANO_FAMILIA,
  fimPeriodoPagoCartao,
  emailCheckoutCartao,
  contarFilhosAtivos,
  cancelamentoMPConcluido,
  avaliarDivergenciaPreapproval,
  decidirAjusteValorCartao,
  resolverPreapprovalAtualFamilia,
  diagnosticarAjusteCartao,
  TEXTOS_DIAGNOSTICO_AJUSTE_CARTAO,
  LIMITE_DIVERGENCIA_DATA_CARTAO_DIAS,
}
