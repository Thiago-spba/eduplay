// Escolha de filhos antes do primeiro pagamento aprovado.
// O código de acesso da criança é credencial: checkout e responsável
// guardam somente hashes SHA-256 dos IDs selecionados. O webhook
// reconstrói a seleção comparando os hashes dos irmãos atuais.
const crypto = require('crypto')
const { precoFamilia } = require('./pagamentos')
const { paraData } = require('./plano')

const hashId = (id) =>
  crypto.createHash('sha256').update(String(id || '').trim()).digest('hex')

const idsUnicos = (ids) => [...new Set((Array.isArray(ids) ? ids : [])
  .filter((id) => typeof id === 'string' && id.trim() && !id.includes('/'))
  .map((id) => id.trim()))]

function normalizarSelecaoPrimeiroPagamento({
  filhosAtivos = [],
  selecionadosIds = null,
  primeiroPagamentoEm = null,
  periodo = 'mensal',
} = {}) {
  const ativos = (Array.isArray(filhosAtivos) ? filhosAtivos : [])
    .filter((f) => f && f.id && f.status !== 'inativo')
  const ativosIds = ativos.map((f) => String(f.id))
  if (!ativosIds.length) return { ok: false, codigo: 'SEM_FILHO_ATIVO' }
  if (ativosIds.length > 3) return { ok: false, codigo: 'MAIS_DE_3_FILHOS' }

  const jaPagou = !!paraData(primeiroPagamentoEm)
  const aplicavel = !jaPagou && ativosIds.length > 1
  let mantidosIds
  if (selecionadosIds == null) {
    // Cliente antigo sem seleção só é aceito quando a escolha não se
    // aplica. Com 2/3 filhos antes do primeiro pagamento, cobrar por
    // todos sem a pessoa escolher seria justamente a enganação que
    // esta regra elimina.
    if (aplicavel) return { ok: false, codigo: 'SELECAO_OBRIGATORIA' }
    mantidosIds = [...ativosIds]
  } else {
    if (!Array.isArray(selecionadosIds)) {
      return { ok: false, codigo: 'SELECAO_INVALIDA' }
    }
    mantidosIds = idsUnicos(selecionadosIds)
    if (mantidosIds.length !== selecionadosIds.length) {
      return { ok: false, codigo: 'SELECAO_INVALIDA' }
    }
    if (jaPagou && mantidosIds.length !== ativosIds.length) {
      // Depois do primeiro pagamento, sair do plano segue a trava de
      // 1 mês da remoção definitiva; checkout não vira atalho.
      return { ok: false, codigo: 'SELECAO_APOS_PRIMEIRO_PAGAMENTO' }
    }
  }
  if (mantidosIds.length < 1 || mantidosIds.length > 3) {
    return { ok: false, codigo: 'SELECAO_INVALIDA' }
  }
  if (mantidosIds.some((id) => !ativosIds.includes(id))) {
    return { ok: false, codigo: 'FILHO_FORA_DA_FAMILIA' }
  }
  const naoMantidosIds = ativosIds.filter((id) => !mantidosIds.includes(id))
  const qtdFilhos = mantidosIds.length
  return {
    ok: true,
    aplicavel,
    mantidosIds,
    naoMantidosIds,
    mantidosHashes: mantidosIds.map(hashId),
    naoMantidosHashes: naoMantidosIds.map(hashId),
    qtdFilhos,
    valor: precoFamilia(qtdFilhos, periodo),
    periodo,
  }
}

function selecaoDoCheckout(checkout) {
  const s = checkout?.selecaoPrimeiroPagamento || checkout?.selecao || null
  if (!s || typeof s !== 'object') return null
  const mantidosHashes = idsUnicos(s.mantidosHashes)
  const naoMantidosHashes = idsUnicos(s.naoMantidosHashes)
  if (!mantidosHashes.length) return null
  return {
    ...s,
    mantidosHashes,
    naoMantidosHashes,
    qtdFilhos: Number(s.qtdFilhos || checkout.qtdFilhos || mantidosHashes.length),
    valorEsperado: Number(s.valorEsperado ?? checkout.valorEsperado),
    periodo: s.periodo || checkout.periodo || 'mensal',
    estado: s.estado || checkout.estado || 'aguardando_pagamento',
  }
}

// Confere a seleção travada contra a família ATUAL no webhook.
// Filho adicionado/removido/inativado entre checkout e pagamento,
// valor ou período divergente: falha fechado para revisão, nunca
// inativa filho que não estava na escolha mostrada ao responsável.
function validarSelecaoNoWebhook({
  checkout,
  filhos = [],
  valor = null,
  periodo = null,
  primeiroPagamentoEm = null,
} = {}) {
  const selecao = selecaoDoCheckout(checkout)
  if (!selecao) return { ok: true, semSelecao: true }
  if (['substituido', 'invalidado', 'cancelado'].includes(selecao.estado) ||
      ['substituido', 'invalidado', 'cancelado'].includes(checkout?.estado)) {
    return { ok: false, codigo: 'checkout_substituido', selecao }
  }
  const ativos = (Array.isArray(filhos) ? filhos : [])
    .filter((f) => f && f.id && f.status !== 'inativo')
  const porHash = new Map(ativos.map((f) => [hashId(f.id), String(f.id)]))
  const mantidosIds = selecao.mantidosHashes.map((h) => porHash.get(h))
  const naoMantidosIds = selecao.naoMantidosHashes.map((h) => porHash.get(h))
  if (mantidosIds.some((id) => !id) || naoMantidosIds.some((id) => !id)) {
    return { ok: false, codigo: 'selecao_filho_ausente', selecao }
  }
  const cobertos = new Set([...mantidosIds, ...naoMantidosIds])
  if (cobertos.size !== mantidosIds.length + naoMantidosIds.length ||
      ativos.some((f) => !cobertos.has(String(f.id)))) {
    return { ok: false, codigo: 'selecao_familia_mudou', selecao }
  }
  if (selecao.qtdFilhos !== mantidosIds.length ||
      selecao.valorEsperado !== precoFamilia(mantidosIds.length, selecao.periodo)) {
    return { ok: false, codigo: 'selecao_valor_incoerente', selecao }
  }
  if (valor != null && Number(valor) !== selecao.valorEsperado) {
    return { ok: false, codigo: 'selecao_valor_divergente', selecao }
  }
  if (periodo && periodo !== selecao.periodo) {
    return { ok: false, codigo: 'selecao_periodo_divergente', selecao }
  }
  if (paraData(primeiroPagamentoEm) && naoMantidosIds.length) {
    // Outro pagamento já foi o primeiro: aplicar esta seleção agora
    // inativaria depois do início da trava de 1 mês. Revisão manual.
    return { ok: false, codigo: 'selecao_apos_primeiro_pagamento', selecao }
  }
  return { ok: true, selecao, mantidosIds, naoMantidosIds }
}

function camposInativacaoGuardado(agora = new Date()) {
  return {
    status: 'inativo',
    inativadoMotivo: 'escolha_primeiro_pagamento',
    inativadoEm: agora,
    assinaturaAtiva: false,
    assinaturaStatus: 'inativo_guardado',
    plano: 'inativo_guardado',
    primeiraCobrancaCartaoEm: null,
    cartaoCobrancaStatus: null,
    acessoAte: null,
  }
}

function validarReativacaoGuardado({
  filho,
  filhos = [],
  primeiroPagamentoEm = null,
  familiaPagante = false,
} = {}) {
  if (!filho || filho.status !== 'inativo') {
    return { ok: false, codigo: 'FILHO_NAO_INATIVO' }
  }
  if (!paraData(primeiroPagamentoEm) || !familiaPagante) {
    return { ok: false, codigo: 'SOMENTE_PAGANTE' }
  }
  const ativos = (Array.isArray(filhos) ? filhos : [])
    .filter((f) => f && f.status !== 'inativo').length
  if (ativos >= 3) return { ok: false, codigo: 'LIMITE_3_FILHOS_ATIVOS' }
  return { ok: true, qtdFilhos: ativos + 1 }
}

module.exports = {
  hashId,
  normalizarSelecaoPrimeiroPagamento,
  selecaoDoCheckout,
  validarSelecaoNoWebhook,
  camposInativacaoGuardado,
  validarReativacaoGuardado,
}
