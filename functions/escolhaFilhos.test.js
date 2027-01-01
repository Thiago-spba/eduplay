const test = require('node:test')
const assert = require('node:assert/strict')
const {
  hashId,
  normalizarSelecaoPrimeiroPagamento,
  validarSelecaoNoWebhook,
  camposInativacaoGuardado,
  validarReativacaoGuardado,
} = require('./escolhaFilhos')
const { planoValido } = require('./plano')

const filhos3 = [
  { id: 'aaa111', nome: 'A', status: 'ativo' },
  { id: 'bbb222', nome: 'B', status: 'ativo' },
  { id: 'ccc333', nome: 'C', status: 'ativo' },
]

function checkout(selecao, extra = {}) {
  return {
    estado: 'aguardando_pagamento',
    periodo: selecao.periodo,
    valorEsperado: selecao.valor,
    qtdFilhos: selecao.qtdFilhos,
    selecaoPrimeiroPagamento: {
      mantidosHashes: selecao.mantidosHashes,
      naoMantidosHashes: selecao.naoMantidosHashes,
      qtdFilhos: selecao.qtdFilhos,
      valorEsperado: selecao.valor,
      periodo: selecao.periodo,
      estado: 'aguardando_pagamento',
    },
    ...extra,
  }
}

test('3 -> 1, 3 -> 2, 2 -> 1 e manter todos precificam no servidor', () => {
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: ['aaa111'],
  }).valor, 20)
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: ['aaa111', 'ccc333'],
  }).valor, 35)
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3.slice(0, 2), selecionadosIds: ['bbb222'],
  }).valor, 20)
  const todos = normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3,
    selecionadosIds: filhos3.map((f) => f.id),
    periodo: 'anual',
  })
  assert.equal(todos.valor, 450)
  assert.deepEqual(todos.naoMantidosIds, [])
})

test('sem seleção com 2/3 filhos antes do primeiro pagamento não cobra por todos', () => {
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: null,
  }).codigo, 'SELECAO_OBRIGATORIA')
})

test('seleção vazia, duplicada, de outra família ou após primeiro pagamento é recusada', () => {
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: [],
  }).ok, false)
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: ['aaa111', 'aaa111'],
  }).ok, false)
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: ['zzz999'],
  }).codigo, 'FILHO_FORA_DA_FAMILIA')
  assert.equal(normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3,
    selecionadosIds: ['aaa111'],
    primeiroPagamentoEm: new Date(),
  }).codigo, 'SELECAO_APOS_PRIMEIRO_PAGAMENTO')
})

test('webhook valida partição exata por hashes, sem guardar códigos', () => {
  const selecao = normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: ['aaa111', 'ccc333'],
  })
  const c = checkout(selecao)
  assert.equal(JSON.stringify(c).includes('aaa111'), false)
  const v = validarSelecaoNoWebhook({
    checkout: c, filhos: filhos3, valor: 35, periodo: 'mensal',
  })
  assert.equal(v.ok, true)
  assert.deepEqual(v.mantidosIds, ['aaa111', 'ccc333'])
  assert.deepEqual(v.naoMantidosIds, ['bbb222'])
  assert.equal(selecao.mantidosHashes[0], hashId('aaa111'))
})

test('checkout antigo substituído, valor divergente e filho adicionado falham fechado', () => {
  const selecao = normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: ['aaa111'],
  })
  assert.equal(validarSelecaoNoWebhook({
    checkout: checkout(selecao, { estado: 'substituido' }),
    filhos: filhos3, valor: 20, periodo: 'mensal',
  }).codigo, 'checkout_substituido')
  assert.equal(validarSelecaoNoWebhook({
    checkout: checkout(selecao), filhos: filhos3, valor: 35, periodo: 'mensal',
  }).codigo, 'selecao_valor_divergente')
  const selecao2 = normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3.slice(0, 2), selecionadosIds: ['aaa111'],
  })
  assert.equal(validarSelecaoNoWebhook({
    checkout: checkout(selecao2), filhos: filhos3, valor: 20, periodo: 'mensal',
  }).codigo, 'selecao_familia_mudou')
})

test('seleção paga depois de outro primeiro pagamento vai para revisão', () => {
  const selecao = normalizarSelecaoPrimeiroPagamento({
    filhosAtivos: filhos3, selecionadosIds: ['aaa111'],
  })
  assert.equal(validarSelecaoNoWebhook({
    checkout: checkout(selecao),
    filhos: filhos3,
    valor: 20,
    periodo: 'mensal',
    primeiroPagamentoEm: new Date(),
  }).codigo, 'selecao_apos_primeiro_pagamento')
})

test('inativado guardado não acessa nem pelo trial restante', () => {
  const agora = new Date('2027-01-04T15:00:00Z')
  const dados = {
    ...camposInativacaoGuardado(agora),
    trialInicioResponsavel: new Date('2027-01-04T12:00:00Z'),
    fotoUrl: 'data:image/jpeg;base64,x',
  }
  assert.equal(dados.status, 'inativo')
  assert.equal(dados.inativadoMotivo, 'escolha_primeiro_pagamento')
  assert.equal(planoValido(dados, agora), false)
})

test('reativação exige pagante e limite de 3 ativos', () => {
  const inativo = { id: 'ccc333', status: 'inativo' }
  assert.equal(validarReativacaoGuardado({
    filho: inativo, filhos: filhos3, primeiroPagamentoEm: new Date(), familiaPagante: true,
  }).codigo, 'LIMITE_3_FILHOS_ATIVOS')
  assert.equal(validarReativacaoGuardado({
    filho: inativo,
    filhos: [filhos3[0], inativo],
    primeiroPagamentoEm: null,
    familiaPagante: false,
  }).codigo, 'SOMENTE_PAGANTE')
  assert.deepEqual(validarReativacaoGuardado({
    filho: inativo,
    filhos: [filhos3[0], filhos3[1], inativo],
    primeiroPagamentoEm: new Date(),
    familiaPagante: true,
  }), { ok: true, qtdFilhos: 3 })
})

const fs = require('node:fs')
const path = require('node:path')
const { planoPagoValido } = require('./plano')
const { validarPrazoExclusao } = require('./excluirFilho')

test('plano pago vigente não conta trial nem cartão apenas agendado', () => {
  const agora = new Date('2027-01-04T15:00:00Z')
  assert.equal(planoPagoValido({
    status: 'ativo', trialInicioResponsavel: agora,
  }, agora), false)
  assert.equal(planoPagoValido({
    status: 'ativo', assinaturaStatus: 'agendada',
    primeiraCobrancaCartaoEm: new Date('2027-01-10T15:00:00Z'),
    trialInicioResponsavel: agora,
  }, agora), false)
  assert.equal(planoPagoValido({
    status: 'ativo', plano: 'pix', pixStatus: 'pago',
    assinaturaInicio: new Date('2027-01-01T15:00:00Z'),
    pixExpiraEm: new Date('2027-01-31T15:00:00Z'),
  }, agora), true)
})

test('trava de remoção começa só depois de 1 mês do primeiro pagamento', () => {
  const primeiro = new Date('2027-01-31T15:00:00Z')
  assert.equal(validarPrazoExclusao({
    primeiroPagamentoEm: primeiro,
    agora: new Date('2027-02-27T15:00:00Z'),
  }).ok, false)
  assert.equal(validarPrazoExclusao({
    primeiroPagamentoEm: primeiro,
    agora: new Date('2027-03-01T15:00:00Z'),
  }).ok, true)
  assert.equal(validarPrazoExclusao({ primeiroPagamentoEm: null }).ok, false)
})

test('webhook só aplica seleção em pagamento aprovado e registra revisão', () => {
  const index = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8')
  assert.match(index, /pagamentoAprovadoAplicavel/)
  assert.match(index, /decisao\.motivo === 'cobranca_cartao_aprovada'/)
  assert.match(index, /autorizacaoCartao/)
  assert.match(index, /selecao_divergente/)
  assert.match(index, /camposInativacaoGuardado\(agora\)/)
  assert.match(index, /selecaoPrimeiroPagamentoAplicada/)
  assert.match(index, /docsGarantia/)
  assert.match(index, /selecaoAgendadaValendo/)
})

test('reembolso/chargeback não reativa guardado automaticamente', () => {
  const index = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8')
  const trechoWebhook = index.slice(index.indexOf('async function aplicarEventoMP'))
  assert.doesNotMatch(trechoWebhook, /inativadoMotivo:\s*null/)
  assert.match(index, /reativarFilhoGuardado/)
})
