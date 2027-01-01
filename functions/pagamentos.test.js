const { test } = require('node:test')
const assert = require('node:assert')
const crypto = require('crypto')
const {
  validarAssinaturaWebhookMP,
  montarManifestMP,
  decidirPagamento,
  decidirPreapproval,
  refMascarada,
  precoFamilia,
} = require('./pagamentos')

const AGORA = new Date('2026-12-22T15:00:00Z')
const ts = (d) => ({ toDate: () => d })

function assinar(secret, dataId, xRequestId, tsValor) {
  const manifest = montarManifestMP({ dataId, xRequestId, ts: tsValor })
  const v1 = crypto.createHmac('sha256', secret).update(manifest).digest('hex')
  return `ts=${tsValor},v1=${v1}`
}

test('manifest segue o formato do Mercado Pago', () => {
  assert.equal(
    montarManifestMP({ dataId: '123', xRequestId: 'req-1', ts: '1700000000000' }),
    'id:123;request-id:req-1;ts:1700000000000;'
  )
})

test('x-signature válida é aceita; adulterada/sem secret é recusada (fail-closed)', () => {
  const secret = 'segredo-de-teste'
  const xSignature = assinar(secret, '999', 'req-1', '1700000000000')
  const base = { secret, xSignature, xRequestId: 'req-1', dataId: '999' }
  assert.equal(validarAssinaturaWebhookMP(base), true)
  // outro payment id com a mesma assinatura (replay trocando o alvo)
  assert.equal(validarAssinaturaWebhookMP({ ...base, dataId: '1000' }), false)
  assert.equal(validarAssinaturaWebhookMP({ ...base, xRequestId: 'outro' }), false)
  assert.equal(validarAssinaturaWebhookMP({ ...base, secret: '' }), false)
  assert.equal(validarAssinaturaWebhookMP({ ...base, secret: undefined }), false)
  assert.equal(validarAssinaturaWebhookMP({ ...base, xSignature: '' }), false)
  assert.equal(validarAssinaturaWebhookMP({ ...base, xSignature: 'ts=1,v1=zz' }), false)
})

test('refMascarada não contém o código da criança', () => {
  const codigo = 'ENZO-ESTRELA-AB12'
  assert.ok(!refMascarada(codigo).includes('ENZO'))
  assert.equal(refMascarada(codigo), refMascarada(codigo))
})

const pixAprovado = {
  id: 111, status: 'approved', payment_method_id: 'pix',
  transaction_amount: 20, currency_id: 'BRL',
}

test('Pix aprovado vinculado, R$ 20/BRL, ativa 30 dias', () => {
  const d = decidirPagamento({
    pagamento: pixAprovado, dadosCrianca: {}, idAtualPix: null,
    vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'ativar_pix')
  assert.equal(d.camposCrianca.plano, 'pix')
  assert.equal(d.camposCrianca.pixStatus, 'pago')
  assert.equal(d.idAtualPix, 111)
})

test('anti-replay: Pix aprovado já processado NÃO reinicia o período', () => {
  const d = decidirPagamento({
    pagamento: pixAprovado, dadosCrianca: { plano: 'pix', pixStatus: 'pago' },
    idAtualPix: 111, vinculado: true, statusProcessado: 'approved', agora: AGORA,
  })
  assert.equal(d.acao, 'ignorar')
  assert.equal(d.motivo, 'ja_processado')
  assert.equal(d.camposCrianca, undefined)
})

test('Pix sem vínculo, valor errado ou cartão não ativa', () => {
  const base = { dadosCrianca: {}, idAtualPix: null, statusProcessado: null, agora: AGORA }
  assert.equal(decidirPagamento({ ...base, pagamento: pixAprovado, vinculado: false }).motivo, 'sem_vinculo')
  assert.equal(decidirPagamento({
    ...base, vinculado: true,
    pagamento: { ...pixAprovado, transaction_amount: 1 },
  }).motivo, 'valor_moeda_divergente')
  assert.equal(decidirPagamento({
    ...base, vinculado: true,
    pagamento: { ...pixAprovado, currency_id: 'USD' },
  }).motivo, 'valor_moeda_divergente')
  assert.equal(decidirPagamento({
    ...base, vinculado: true,
    pagamento: { ...pixAprovado, payment_method_id: 'visa', payment_type_id: 'credit_card' },
  }).motivo, 'nao_e_pix')
})

test('reembolso/chargeback do Pix atual derruba; de Pix antigo não derruba cartão', () => {
  const criancaPix = { plano: 'pix', pixStatus: 'pago', assinaturaAtiva: true, assinaturaInicio: ts(AGORA) }
  for (const status of ['refunded', 'charged_back', 'cancelled']) {
    const d = decidirPagamento({
      pagamento: { ...pixAprovado, status }, dadosCrianca: criancaPix,
      idAtualPix: 111, vinculado: true, statusProcessado: 'approved', agora: AGORA,
    })
    assert.equal(d.acao, 'derrubar_pix', status)
    assert.equal(d.camposCrianca.assinaturaAtiva, false)
    assert.equal(d.camposCrianca.plano, 'expirado')
  }
  // Pix antigo reembolsado com cartão ativo: não toca no plano
  const criancaCartao = { assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura' }
  const antigo = decidirPagamento({
    pagamento: { ...pixAprovado, id: 55, status: 'refunded' }, dadosCrianca: criancaCartao,
    idAtualPix: null, vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(antigo.acao, 'registrar')
  assert.equal(antigo.camposCrianca, undefined)
  // Reembolso do Pix atual com cartão também ativo: cartão sobrevive
  const ambos = decidirPagamento({
    pagamento: { ...pixAprovado, status: 'refunded' },
    dadosCrianca: { ...criancaPix, assinaturaStatus: 'ativa' },
    idAtualPix: 111, vinculado: true, statusProcessado: 'approved', agora: AGORA,
  })
  assert.equal(ambos.camposCrianca.assinaturaAtiva, true)
  assert.equal(ambos.camposCrianca.plano, 'assinatura')
})

test('checkout Pix abandonado (rejected/expired) não sobrescreve plano pago', () => {
  const d = decidirPagamento({
    pagamento: { ...pixAprovado, id: 222, status: 'expired' },
    dadosCrianca: { plano: 'pix', pixStatus: 'pago', assinaturaAtiva: true, assinaturaInicio: ts(AGORA) },
    idAtualPix: 111, vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'registrar')
  assert.equal(d.camposCrianca, undefined)
})

const preapprovalOk = {
  id: 'pre-1', status: 'authorized',
  auto_recurring: { transaction_amount: 20, currency_id: 'BRL' },
}

test('preapproval authorized vinculado R$ 20/BRL ativa cartão (sem ID na criança)', () => {
  const d = decidirPreapproval({
    assinatura: preapprovalOk, dadosCrianca: {}, idAtualPreapproval: null,
    vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'ativar_cartao')
  assert.equal(d.camposCrianca.assinaturaStatus, 'ativa')
  assert.equal(d.camposCrianca.mpPreapprovalId, undefined)
  // replay do mesmo authorized: idempotente
  const replay = decidirPreapproval({
    assinatura: preapprovalOk, dadosCrianca: { assinaturaAtiva: true, assinaturaStatus: 'ativa' },
    idAtualPreapproval: 'pre-1', vinculado: true, statusProcessado: 'authorized', agora: AGORA,
  })
  assert.equal(replay.acao, 'ignorar')
  // sem valor/moeda ou divergente: não ativa
  assert.equal(decidirPreapproval({
    assinatura: { id: 'pre-1', status: 'authorized' }, dadosCrianca: {},
    idAtualPreapproval: null, vinculado: true, statusProcessado: null, agora: AGORA,
  }).motivo, 'valor_moeda_divergente')
  assert.equal(decidirPreapproval({
    assinatura: preapprovalOk, dadosCrianca: {}, idAtualPreapproval: null,
    vinculado: false, statusProcessado: null, agora: AGORA,
  }).motivo, 'sem_vinculo')
})

test('cancelamento do preapproval atual derruba; replay antigo não derruba o novo', () => {
  const crianca = { assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura' }
  const atual = decidirPreapproval({
    assinatura: { id: 'pre-1', status: 'cancelled' }, dadosCrianca: crianca,
    idAtualPreapproval: 'pre-1', vinculado: true, statusProcessado: 'authorized', agora: AGORA,
  })
  assert.equal(atual.acao, 'derrubar_cartao')
  assert.equal(atual.camposCrianca.assinaturaAtiva, false)

  const antigo = decidirPreapproval({
    assinatura: { id: 'pre-velha', status: 'cancelled' }, dadosCrianca: crianca,
    idAtualPreapproval: 'pre-1', vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(antigo.acao, 'registrar')
  assert.equal(antigo.camposCrianca, undefined)

  // cancelar cartão com Pix vigente mantém acesso pelo Pix
  const comPix = decidirPreapproval({
    assinatura: { id: 'pre-1', status: 'cancelled' },
    dadosCrianca: { ...crianca, plano: 'pix', pixStatus: 'pago', assinaturaInicio: ts(AGORA) },
    idAtualPreapproval: 'pre-1', vinculado: true, statusProcessado: 'authorized', agora: AGORA,
  })
  assert.equal(comPix.camposCrianca.assinaturaAtiva, true)
  assert.equal(comPix.camposCrianca.plano, 'pix')
})

test('segundo preapproval autorizado não troca cartão já ativo', () => {
  const d = decidirPreapproval({
    assinatura: { ...preapprovalOk, id: 'pre-2' },
    dadosCrianca: { assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura' },
    idAtualPreapproval: 'pre-1', vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'registrar')
  assert.equal(d.motivo, 'cartao_ja_excedente')
  assert.equal(d.cancelarAssinatura, true)
  assert.equal(d.camposCrianca, undefined)
})

test('pix anual R$180 libera 365 dias; valor divergente não ativa', () => {
  const d = decidirPagamento({
    pagamento: { ...pixAprovado, transaction_amount: 180 },
    dadosCrianca: {}, idAtualPix: null, vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'ativar_pix')
  assert.equal(d.camposCrianca.pixDuracaoDias, 365)
  assert.equal(d.camposCrianca.planoPeriodo, 'anual')
  const errado = decidirPagamento({
    pagamento: { ...pixAprovado, transaction_amount: 99.9 },
    dadosCrianca: {}, idAtualPix: null, vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(errado.motivo, 'valor_moeda_divergente')
})

test('cartão anual: 180 com frequência 12 meses ativa; frequência errada não', () => {
  const anual = { ...preapprovalOk, auto_recurring: { frequency: 12, frequency_type: 'months', transaction_amount: 180, currency_id: 'BRL' } }
  const d = decidirPreapproval({
    assinatura: anual, dadosCrianca: {}, idAtualPreapproval: null,
    vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'ativar_cartao')
  assert.equal(d.camposCrianca.planoPeriodo, 'anual')
  const errado = decidirPreapproval({
    assinatura: { ...anual, auto_recurring: { ...anual.auto_recurring, frequency: 1 } },
    dadosCrianca: {}, idAtualPreapproval: null, vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(errado.motivo, 'valor_moeda_divergente')
})

test('preço família: 1 filho 20, 2 filhos 35, 3 filhos 50; anual 180/315/450', () => {
  assert.equal(precoFamilia(1), 20)
  assert.equal(precoFamilia(2), 35)
  assert.equal(precoFamilia(3), 50)
  assert.equal(precoFamilia(1, 'anual'), 180)
  assert.equal(precoFamilia(2, 'anual'), 315)
  assert.equal(precoFamilia(3, 'anual'), 450)
  assert.equal(precoFamilia(4), 65) // extra além de 3: +15
})

test('pix família R$35 ativa com planoQtdFilhos 2; valor diferente do checkout não ativa', () => {
  const d = decidirPagamento({
    pagamento: { ...pixAprovado, transaction_amount: 35 },
    dadosCrianca: {}, idAtualPix: null, vinculado: true, statusProcessado: null,
    valorEsperado: 35, agora: AGORA,
  })
  assert.equal(d.acao, 'ativar_pix')
  assert.equal(d.camposCrianca.planoQtdFilhos, 2)
  assert.equal(d.camposCrianca.pixDuracaoDias, 30)
  // Pagou preço de 1 filho num checkout de 2: não libera a família.
  const errado = decidirPagamento({
    pagamento: { ...pixAprovado, transaction_amount: 20 },
    dadosCrianca: {}, idAtualPix: null, vinculado: true, statusProcessado: null,
    valorEsperado: 35, agora: AGORA,
  })
  assert.equal(errado.acao, 'ignorar')
  assert.equal(errado.motivo, 'valor_moeda_divergente')
})

test('cartão família anual R$450 ativa; valor divergente do checkout não', () => {
  const anual3 = { ...preapprovalOk, auto_recurring: { frequency: 12, frequency_type: 'months', transaction_amount: 450, currency_id: 'BRL' } }
  const d = decidirPreapproval({
    assinatura: anual3, dadosCrianca: {}, idAtualPreapproval: null,
    vinculado: true, statusProcessado: null, valorEsperado: 450, agora: AGORA,
  })
  assert.equal(d.acao, 'ativar_cartao')
  assert.equal(d.camposCrianca.planoQtdFilhos, 3)
  const errado = decidirPreapproval({
    assinatura: anual3, dadosCrianca: {}, idAtualPreapproval: null,
    vinculado: true, statusProcessado: null, valorEsperado: 180, agora: AGORA,
  })
  assert.equal(errado.motivo, 'valor_moeda_divergente')
})

test('cancelar cartão mantém acesso até a próxima cobrança informada pelo MP', () => {
  const crianca = {
    assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura',
    planoPeriodo: 'mensal', assinaturaCartaoInicio: AGORA,
  }
  const proxima = new Date(AGORA.getTime() + 12 * 24 * 60 * 60 * 1000)
  const d = decidirPreapproval({
    assinatura: { id: 'pre-1', status: 'cancelled', next_payment_date: proxima.toISOString() },
    dadosCrianca: crianca, idAtualPreapproval: 'pre-1',
    vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'derrubar_cartao')
  assert.equal(d.camposCrianca.acessoAte.getTime(), proxima.getTime())
  assert.equal(d.camposCrianca.assinaturaAtiva, true)
  assert.equal(d.camposCrianca.plano, 'assinatura')
})

test('cancelar sem next_payment_date projeta o ciclo a partir do início', () => {
  const inicio = new Date(AGORA.getTime() - 40 * 24 * 60 * 60 * 1000)
  const crianca = {
    assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura',
    planoPeriodo: 'mensal', assinaturaCartaoInicio: inicio,
  }
  const d = decidirPreapproval({
    assinatura: { id: 'pre-1', status: 'cancelled' },
    dadosCrianca: crianca, idAtualPreapproval: 'pre-1',
    vinculado: true, statusProcessado: null, agora: AGORA,
  })
  // Início há 40 dias: já renovou uma vez; fim do ciclo atual é futuro
  // e menor que um mês à frente.
  assert.ok(d.camposCrianca.acessoAte.getTime() > AGORA.getTime())
  assert.ok(d.camposCrianca.acessoAte.getTime() < AGORA.getTime() + 31 * 24 * 60 * 60 * 1000)
})

const { primeiraCobrancaCartao } = require('./pagamentos')
const DIA_MS = 24 * 60 * 60 * 1000
const pixVigente = (diasRestantes, extra = {}) => ({
  plano: 'pix', pixStatus: 'pago', assinaturaAtiva: true,
  assinaturaInicio: ts(new Date(AGORA.getTime() - (30 - diasRestantes) * DIA_MS)),
  pixDuracaoDias: 30,
  pixExpiraEm: ts(new Date(AGORA.getTime() + diasRestantes * DIA_MS)),
  ...extra,
})

test('renovação Pix antecipada empilha: faltam 5 + compra 30 = 35 dias', () => {
  const d = decidirPagamento({
    pagamento: { ...pixAprovado, id: 222 }, dadosCrianca: pixVigente(5),
    idAtualPix: 111, vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'ativar_pix')
  assert.equal(d.camposCrianca.pixDiasRestantes, 35)
  assert.equal(d.camposCrianca.pixExpiraEm.getTime(), AGORA.getTime() + 35 * DIA_MS)
  assert.equal(d.camposCrianca.pixExpiraAntesUltimoPagamento.getTime(),
    AGORA.getTime() + 5 * DIA_MS)
  // Replay do mesmo pagamento não empilha de novo.
  const replay = decidirPagamento({
    pagamento: { ...pixAprovado, id: 222 }, dadosCrianca: pixVigente(35),
    idAtualPix: 222, vinculado: true, statusProcessado: 'approved', agora: AGORA,
  })
  assert.equal(replay.acao, 'ignorar')
  assert.equal(replay.camposCrianca, undefined)
})

test('renovação Pix anual empilha 365; Pix vencido recomeça de agora', () => {
  const anual = decidirPagamento({
    pagamento: { ...pixAprovado, id: 223, transaction_amount: 180 },
    dadosCrianca: pixVigente(5), idAtualPix: 111,
    vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(anual.camposCrianca.pixDiasRestantes, 370)
  assert.equal(anual.camposCrianca.pixExpiraEm.getTime(), AGORA.getTime() + 370 * DIA_MS)

  const vencido = decidirPagamento({
    pagamento: { ...pixAprovado, id: 224 },
    dadosCrianca: pixVigente(-2), idAtualPix: 111,
    vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(vencido.camposCrianca.pixDiasRestantes, 30)
  assert.equal(vencido.camposCrianca.assinaturaInicio.getTime(), AGORA.getTime())
})

test('Pix empilha mesmo com cartão ativo coexistindo, sem derrubar o cartão', () => {
  const d = decidirPagamento({
    pagamento: { ...pixAprovado, id: 225 },
    dadosCrianca: pixVigente(5, { assinaturaStatus: 'ativa' }),
    idAtualPix: 111, vinculado: true, statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.camposCrianca.pixDiasRestantes, 35)
  assert.equal(d.camposCrianca.assinaturaStatus, undefined)
})

test('reembolso da renovação empilhada restaura só o período anterior', () => {
  const dados = pixVigente(35, {
    pixExpiraAntesUltimoPagamento: ts(new Date(AGORA.getTime() + 5 * DIA_MS)),
  })
  const d = decidirPagamento({
    pagamento: { ...pixAprovado, id: 222, status: 'refunded' },
    dadosCrianca: dados, idAtualPix: 222,
    vinculado: true, statusProcessado: 'approved', agora: AGORA,
  })
  assert.equal(d.camposCrianca.pixStatus, 'pago')
  assert.equal(d.camposCrianca.pixDiasRestantes, 5)
  assert.equal(d.camposCrianca.pixExpiraEm.getTime(), AGORA.getTime() + 5 * DIA_MS)
})

test('primeira cobrança do cartão é o fim do Pix vigente da família', () => {
  const inicio = primeiraCobrancaCartao({
    criancas: [pixVigente(5), pixVigente(7), { status: 'inativo', ...pixVigente(20) }],
    agora: AGORA,
  })
  assert.equal(inicio.getTime(), AGORA.getTime() + 7 * DIA_MS)
  assert.equal(primeiraCobrancaCartao({ criancas: [{}], agora: AGORA }), null)
})

test('preapproval com start_date futura fica agendado até o Pix acabar', () => {
  const inicio = new Date(AGORA.getTime() + 5 * DIA_MS)
  const d = decidirPreapproval({
    assinatura: {
      ...preapprovalOk,
      auto_recurring: {
        frequency: 1, frequency_type: 'months',
        transaction_amount: 20, currency_id: 'BRL',
        start_date: inicio.toISOString(),
      },
    },
    dadosCrianca: pixVigente(5), idAtualPreapproval: null,
    vinculado: true, statusProcessado: null,
    primeiraCobrancaEsperada: inicio, agora: AGORA,
  })
  assert.equal(d.acao, 'agendar_cartao')
  assert.equal(d.camposCrianca.assinaturaStatus, 'agendada')
  assert.equal(d.camposCrianca.plano, 'pix')
  assert.equal(d.camposCrianca.primeiraCobrancaCartaoEm.getTime(), inicio.getTime())
  assert.equal(d.camposCrianca.assinaturaInicio, undefined)
})

test('preapproval sem start_date durante o Pix é divergente e deve cancelar', () => {
  const d = decidirPreapproval({
    assinatura: preapprovalOk, dadosCrianca: pixVigente(5),
    idAtualPreapproval: null, vinculado: true,
    statusProcessado: null, agora: AGORA,
  })
  assert.equal(d.acao, 'registrar')
  assert.equal(d.motivo, 'preapproval_start_date_ausente')
  assert.equal(d.cancelarAssinatura, true)
})
test('cancelar cartão agendado antes do início mantém só o Pix', () => {
  const inicio = new Date(AGORA.getTime() + 5 * DIA_MS)
  const dados = pixVigente(5, {
    assinaturaStatus: 'agendada',
    assinaturaCartaoInicio: ts(inicio),
    primeiraCobrancaCartaoEm: ts(inicio),
  })
  const d = decidirPreapproval({
    assinatura: { id: 'pre-1', status: 'cancelled', next_payment_date: inicio.toISOString() },
    dadosCrianca: dados, idAtualPreapproval: 'pre-1',
    vinculado: true, statusProcessado: 'authorized', agora: AGORA,
  })
  assert.equal(d.motivo, 'preapproval_cancelled_antes_do_inicio')
  assert.equal(d.camposCrianca.acessoAte.getTime(), inicio.getTime())
  assert.equal(d.camposCrianca.assinaturaAtiva, true)
  assert.equal(d.camposCrianca.plano, 'pix')
  assert.equal(d.camposCrianca.primeiraCobrancaCartaoEm, null)
})

// ── Auditoria profunda 28/12: adversariais ──
const { decidirCobrancaCartao, chaveEventoMP, camposPlanoFamilia, somarMesesClamp } = require('./pagamentos')
test('assinatura webhook: par ausente omitido; só ts recusado', () => {
  const secret = 'segredo-teste'
  const manifest = montarManifestMP({ ts: '123' })
  assert.equal(manifest, 'ts:123;')
  const crypto = require('crypto')
  const v1 = crypto.createHmac('sha256', secret).update('id:abc;ts:123;').digest('hex')
  assert.equal(validarAssinaturaWebhookMP({ secret, xSignature: `ts=123,v1=${v1}`, dataId: 'ABC' }), true)
  const v1Ts = crypto.createHmac('sha256', secret).update('ts:123;').digest('hex')
  assert.equal(validarAssinaturaWebhookMP({ secret, xSignature: `ts=123,v1=${v1Ts}` }), false)
})
test('Pix parcial/mediação/chargeback reembolsado não são engolidos pelo anti-replay', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const historico = [{ id: 1, base: new Date('2026-12-20T12:00:00Z'), expiraDepois: new Date('2027-01-19T12:00:00Z'), dias: 30 }]
  const dados = { plano: 'pix', pixStatus: 'pago', assinaturaInicio: historico[0].base, pixExpiraEm: historico[0].expiraDepois }
  const parcial = decidirPagamento({ pagamento: { id: 1, status: 'approved', status_detail: 'partially_refunded', transaction_amount: 20, transaction_amount_refunded: 10, currency_id: 'BRL', payment_method_id: 'pix' }, dadosCrianca: dados, idAtualPix: 1, vinculado: true, statusProcessado: 'approved', historicoPix: historico, agora })
  assert.equal(parcial.motivo, 'pix_estorno_parcial_proporcional')
  assert.ok(parcial.camposCrianca.pixExpiraEm < historico[0].expiraDepois)
  const mediacao = decidirPagamento({ pagamento: { id: 1, status: 'in_mediation', payment_method_id: 'pix' }, dadosCrianca: dados, idAtualPix: 1, vinculado: true, historicoPix: historico, agora })
  assert.equal(mediacao.camposCrianca.pixStatus, 'in_mediation')
  const restaurado = decidirPagamento({ pagamento: { id: 1, status: 'approved', status_detail: 'accredited', transaction_amount: 20, currency_id: 'BRL', payment_method_id: 'pix' }, dadosCrianca: { ...dados, pixStatus: 'in_mediation' }, idAtualPix: 1, vinculado: true, historicoPix: historico, agora })
  assert.equal(restaurado.motivo, 'pix_restaurado_apos_contestacao')
  assert.equal(restaurado.camposCrianca.pixExpiraEm.getTime(), historico[0].expiraDepois.getTime())
  const reimbursed = decidirPagamento({ pagamento: { id: 1, status: 'charged_back', status_detail: 'reimbursed', payment_method_id: 'pix' }, dadosCrianca: { ...dados, pixStatus: 'charged_back' }, idAtualPix: 1, vinculado: true, historicoPix: historico, agora })
  assert.equal(reimbursed.camposCrianca.pixStatus, 'pago')
})
test('histórico Pix: estorno de compra antiga preserva a mais nova', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const historico = [
    { id: 1, base: new Date('2026-12-01T12:00:00Z'), expiraDepois: new Date('2026-12-31T12:00:00Z'), dias: 30 },
    { id: 2, base: new Date('2026-12-31T12:00:00Z'), expiraDepois: new Date('2027-01-30T12:00:00Z'), dias: 30 },
  ]
  const d = decidirPagamento({ pagamento: { id: 1, status: 'refunded', payment_method_id: 'pix' }, dadosCrianca: { plano: 'pix', pixStatus: 'pago', pixExpiraEm: historico[1].expiraDepois }, idAtualPix: 2, vinculado: true, historicoPix: historico, agora })
  assert.equal(d.camposCrianca.pixStatus, 'pago')
  assert.ok(d.camposCrianca.pixDiasRestantes >= 29)
})
test('cobrança cartão aprovada grava período; recusada só carência; clamp de mês', () => {
  const agora = new Date('2026-01-31T12:00:00Z')
  assert.equal(somarMesesClamp(agora, 1).toISOString().slice(0, 10), '2026-02-28')
  const ok = decidirCobrancaCartao({ cobranca: { transaction_amount: 20, currency_id: 'BRL', debit_date: agora.toISOString(), payment: { status: 'approved', status_detail: 'accredited' } }, dadosCrianca: {}, vinculado: true, agora })
  assert.equal(ok.camposCrianca.cartaoCobrancaStatus, 'paga')
  assert.equal(ok.camposCrianca.cartaoPeriodoPagoAte.toISOString().slice(0, 10), '2026-02-28')
  const recusada = decidirCobrancaCartao({ cobranca: { transaction_amount: 20, currency_id: 'BRL', debit_date: agora.toISOString(), payment: { status: 'rejected' } }, dadosCrianca: {}, vinculado: true, agora })
  assert.equal(recusada.camposCrianca.cartaoCobrancaStatus, 'recusada')
  assert.ok(recusada.camposCrianca.cartaoPeriodoPagoAte.getTime() - agora.getTime() <= 3 * 86400000)
})
test('plano família espelha para criança nova e ignora inativa como fonte', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const campos = camposPlanoFamilia([
    { status: 'inativo', assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura' },
    { status: 'ativo', plano: 'pix', pixStatus: 'pago', assinaturaInicio: agora, pixExpiraEm: new Date('2027-01-27T12:00:00Z') },
    { status: 'ativo' },
  ], agora)
  assert.equal(campos.plano, 'pix')
  assert.equal(chaveEventoMP({ status: 'approved', status_detail: 'partially_refunded', transaction_amount_refunded: 5 }), 'approved|partially_refunded|5')
})

const { emailCheckoutCartao, contarFilhosAtivos, cancelamentoMPConcluido, avaliarDivergenciaPreapproval } = require('./pagamentos')
test('e-mail do cartão: informado vence token; inválido não cai para token', () => {
  assert.equal(emailCheckoutCartao({ emailToken: 'login@x.com', emailInformado: ' MP@X.com ' }), 'mp@x.com')
  assert.equal(emailCheckoutCartao({ emailToken: 'login@x.com' }), 'login@x.com')
  assert.throws(() => emailCheckoutCartao({ emailToken: 'login@x.com', emailInformado: 'errado' }), /Mercado Pago/)
})
test('filhos ativos: legado sem status conta; inativo não', () => {
  assert.equal(contarFilhosAtivos([{ status: 'ativo' }, {}, { status: 'inativo' }]), 2)
})
test('cancelamento MP já cancelado é sucesso', () => {
  assert.equal(cancelamentoMPConcluido({ statusHttp: 400, corpo: { message: 'You can not modify a cancelled preapproval.' } }), true)
  assert.equal(cancelamentoMPConcluido({ statusHttp: 500, corpo: { message: 'erro' } }), false)
})
test('Pix empilha depois de período futuro já pago fora do Pix', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const d = decidirPagamento({
    pagamento: { id: 9, status: 'approved', status_detail: 'accredited', transaction_amount: 20, currency_id: 'BRL', payment_method_id: 'pix' },
    dadosCrianca: {
      assinaturaStatus: 'ativa', cartaoCobrancaStatus: 'paga',
      cartaoPeriodoPagoAte: new Date('2027-01-27T12:00:00Z'),
    },
    vinculado: true, agora,
  })
  assert.equal(d.camposCrianca.assinaturaInicio.toISOString(), '2027-01-27T12:00:00.000Z')
  assert.equal(d.camposCrianca.pixExpiraEm.toISOString(), '2027-02-26T12:00:00.000Z')
})
test('estorno parcial Pix em etapas usa total acumulado sem descontar duas vezes', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const historico = [{ id: 1, base: agora, expiraDepois: new Date(agora.getTime() + 30 * DIA_MS), dias: 30, diasOriginais: 30 }]
  const dados = { plano: 'pix', pixStatus: 'pago', assinaturaInicio: agora, pixExpiraEm: historico[0].expiraDepois }
  const etapa1 = decidirPagamento({ pagamento: { id: 1, status: 'approved', status_detail: 'partially_refunded', transaction_amount: 20, transaction_amount_refunded: 5, currency_id: 'BRL', payment_method_id: 'pix' }, dadosCrianca: dados, idAtualPix: 1, vinculado: true, historicoPix: historico, agora })
  assert.equal(etapa1.historicoPix[0].dias, 22)
  const etapa2 = decidirPagamento({ pagamento: { id: 1, status: 'approved', status_detail: 'partially_refunded', transaction_amount: 20, transaction_amount_refunded: 10, currency_id: 'BRL', payment_method_id: 'pix' }, dadosCrianca: dados, idAtualPix: 1, vinculado: true, historicoPix: etapa1.historicoPix, agora })
  assert.equal(etapa2.historicoPix[0].dias, 15)
})
test('cobrança fora de ordem não sobrescreve; reembolso cancela assinatura', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const dados = { assinaturaStatus: 'ativa', cartaoCobrancaStatus: 'paga', cartaoUltimaCobrancaEm: agora, cartaoPeriodoPagoAte: new Date('2027-01-28T12:00:00Z') }
  const antiga = decidirCobrancaCartao({ cobranca: { transaction_amount: 20, currency_id: 'BRL', debit_date: '2026-11-28T12:00:00Z', payment: { status: 'rejected' } }, dadosCrianca: dados, vinculado: true, agora })
  assert.equal(antiga.motivo, 'cobranca_fora_de_ordem')
  assert.equal(antiga.camposCrianca, undefined)
  const reembolso = decidirCobrancaCartao({ cobranca: { transaction_amount: 20, currency_id: 'BRL', debit_date: agora.toISOString(), payment: { status: 'refunded' } }, dadosCrianca: dados, vinculado: true, agora })
  assert.equal(reembolso.cancelarAssinatura, true)
})
test('divergência de start_date antecipada é detectada', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const d = avaliarDivergenciaPreapproval({
    assinatura: { auto_recurring: { start_date: '2026-12-29T12:00:00Z' } },
    dadosCrianca: { plano: 'pix', pixStatus: 'pago', assinaturaInicio: agora, pixExpiraEm: new Date('2027-01-27T12:00:00Z') },
    agora,
  })
  assert.equal(d.divergente, true)
  assert.equal(d.motivo, 'start_date_antecipada')
})

test('reconciliação: cartão atual já ativo não cancela por Pix posterior', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const d = decidirPreapproval({
    assinatura: {
      id: 'pre-atual', status: 'authorized',
      auto_recurring: {
        transaction_amount: 20, currency_id: 'BRL', frequency: 1,
        frequency_type: 'months', start_date: '2026-12-01T12:00:00Z',
      },
    },
    dadosCrianca: {
      assinaturaStatus: 'ativa', assinaturaAtiva: true, plano: 'pix',
      pixStatus: 'pago', pixExpiraEm: new Date('2027-01-27T12:00:00Z'),
      cartaoCobrancaStatus: 'paga',
      cartaoPeriodoPagoAte: new Date('2027-01-01T12:00:00Z'),
    },
    idAtualPreapproval: 'pre-atual', vinculado: true,
    statusProcessado: null, agora,
  })
  assert.notEqual(d.cancelarAssinatura, true)
  assert.equal(d.acao, 'ativar_cartao')
})

const { decidirAjusteValorCartao } = require('./pagamentos')

test('ajuste cartão: segundo filho R$20→R$35 e terceiro R$35→R$50', () => {
  assert.deepEqual(
    decidirAjusteValorCartao({
      qtdFilhosAtivos: 2, periodo: 'mensal', qtdsContratadas: [1],
    }),
    {
      qtdFilhos: 2, periodo: 'mensal', valorAlvo: 35,
      qtdContratada: 1, qtdsContratadas: [1], precisaAjuste: true,
      motivo: 'quantidade_familia_mudou',
    },
  )
  const terceiro = decidirAjusteValorCartao({
    qtdFilhosAtivos: 3, periodo: 'anual', qtdsContratadas: [2, 2],
  })
  assert.equal(terceiro.valorAlvo, 450)
  assert.equal(terceiro.precisaAjuste, true)
})

test('ajuste cartão: quantidade contratada ausente exige PUT idempotente', () => {
  const ausente = decidirAjusteValorCartao({
    qtdFilhosAtivos: 2, periodo: 'mensal', qtdsContratadas: [0, null],
  })
  assert.equal(ausente.qtdContratada, null)
  assert.equal(ausente.valorAlvo, 35)
  assert.equal(ausente.precisaAjuste, true)
  assert.equal(ausente.motivo, 'quantidade_contratada_desconhecida')

  const divergente = decidirAjusteValorCartao({
    qtdFilhosAtivos: 2, periodo: 'mensal', qtdsContratadas: [1, 2],
  })
  assert.equal(divergente.qtdContratada, null)
  assert.equal(divergente.precisaAjuste, true)

  const jaCerto = decidirAjusteValorCartao({
    qtdFilhosAtivos: 2, periodo: 'mensal', qtdsContratadas: [2, 2],
  })
  assert.equal(jaCerto.precisaAjuste, false)
  assert.equal(jaCerto.motivo, 'ja_ajustado')
})

test('ajuste cartão: valor MP divergente exige ajuste mesmo com qtd gravada certa', () => {
  const d = decidirAjusteValorCartao({
    qtdFilhosAtivos: 2, periodo: 'mensal', qtdsContratadas: [2, 2],
    valorContratado: 20, moedaContratada: 'BRL',
  })
  assert.equal(d.precisaAjuste, true)
  assert.equal(d.motivo, 'valor_contratado_divergente')
  assert.equal(d.valorAlvo, 35)
})


const { resolverPreapprovalAtualFamilia, diagnosticarAjusteCartao } = require('./pagamentos')

test('ajuste cartão: preapproval legado do responsável/filho é reconhecido', () => {
  assert.equal(resolverPreapprovalAtualFamilia({
    responsavel: { mpPreapprovalId: 'legado-resp' }, criancas: [],
  }), 'legado-resp')
  assert.equal(resolverPreapprovalAtualFamilia({
    responsavel: {}, criancas: [{ status: 'ativo', mpPreapprovalId: 'legado-filho' }],
  }), 'legado-filho')
  assert.equal(resolverPreapprovalAtualFamilia({
    responsavel: { mpPreapprovalAtualId: 'atual', mpPreapprovalId: 'legado' },
    criancas: [{ mpPreapprovalId: 'filho' }],
  }), 'atual')
  assert.equal(resolverPreapprovalAtualFamilia({
    responsavel: { mpPreapprovalPendenteId: 'pendente' }, criancas: [],
  }), null)
})

test('ajuste cartão: diagnóstico não confirma sem preapproval/status/valor certos', () => {
  assert.equal(diagnosticarAjusteCartao({
    temCartao: true, preapprovalId: null, qtdFilhosAtivos: 2,
  }).motivo, 'sem_preapproval_atual')
  assert.equal(diagnosticarAjusteCartao({
    temCartao: true, preapprovalId: 'x', statusPreapproval: 'cancelled',
    valorContratado: 35, qtdFilhosAtivos: 2,
  }).motivo, 'preapproval_status_invalido')
  assert.equal(diagnosticarAjusteCartao({
    temCartao: true, preapprovalId: 'x', statusPreapproval: 'authorized',
    valorContratado: 20, qtdFilhosAtivos: 2,
  }).motivo, 'valor_moeda_divergente')
  const ok = diagnosticarAjusteCartao({
    temCartao: true, preapprovalId: 'x', statusPreapproval: 'authorized',
    valorContratado: 35, moedaContratada: 'BRL', qtdFilhosAtivos: 2,
  })
  assert.equal(ok.confirmado, true)
  assert.equal(ok.valorAlvo, 35)
  // Sem conferir a data, nenhum alerta de data é inventado.
  assert.equal(ok.revisarData, false)
  assert.equal(ok.textoDataAdmin, null)
})

test('ajuste cartão: data do MP vencida/divergente gera revisão sem expor ID', () => {
  // Caso real: assinatura legada, MP guardava 26/out/2026 e o período
  // pago no EduPlay ia até 29/01/2027; valor R$ 35 já confirmado.
  const d = diagnosticarAjusteCartao({
    temCartao: true, preapprovalId: 'legado-secreto', statusPreapproval: 'authorized',
    valorContratado: 35, moedaContratada: 'BRL', qtdFilhosAtivos: 2,
    proximaCobrancaMP: '2026-10-26T12:00:00-03:00',
    periodoPagoAte: '2027-01-29T12:00:00-03:00',
    agora: new Date('2027-01-01T10:00:00-03:00'),
  })
  assert.equal(d.confirmado, true)
  assert.equal(d.revisarData, true)
  assert.equal(d.pendente, true)
  assert.equal(d.dataMPVencida, true)
  assert.equal(d.divergenciaDias, -95)
  assert.equal(d.proximaCobrancaMP, '2026-10-26T15:00:00.000Z')
  assert.equal(d.periodoPagoAte, '2027-01-29T15:00:00.000Z')
  assert.match(d.textoAdmin, /26\/10\/2026 \(já vencida\)/)
  assert.match(d.textoAdmin, /Período pago no EduPlay até 29\/01\/2027/)
  assert.match(d.textoAdmin, /Diferença de 95 dia\(s\)/)
  assert.match(d.textoAdmin, /Revisar/)
  assert.equal(JSON.stringify(d).includes('legado-secreto'), false)
})

test('ajuste cartão: data do MP alinhada não gera revisão', () => {
  const base = {
    temCartao: true, preapprovalId: 'x', statusPreapproval: 'authorized',
    valorContratado: 35, moedaContratada: 'BRL', qtdFilhosAtivos: 2,
    periodoPagoAte: '2027-01-29T12:00:00-03:00',
    agora: new Date('2027-01-01T10:00:00-03:00'),
  }
  const igual = diagnosticarAjusteCartao({
    ...base, proximaCobrancaMP: '2027-01-29T12:00:00-03:00',
  })
  assert.equal(igual.revisarData, false)
  assert.equal(igual.pendente, false)
  assert.equal(igual.divergenciaDias, 0)
  // Deslocamento pequeno (fim de semana) é tolerado.
  const perto = diagnosticarAjusteCartao({
    ...base, proximaCobrancaMP: '2027-02-01T12:00:00-03:00',
  })
  assert.equal(perto.revisarData, false)
  assert.equal(perto.divergenciaDias, 3)
  // Acima do limite, revisa mesmo sem estar vencida.
  const longe = diagnosticarAjusteCartao({
    ...base, proximaCobrancaMP: '2027-02-20T12:00:00-03:00',
  })
  assert.equal(longe.revisarData, true)
  assert.equal(longe.dataMPVencida, false)
})

test('ajuste cartão: data do MP ausente ou inválida gera revisão', () => {
  const base = {
    temCartao: true, preapprovalId: 'x', statusPreapproval: 'authorized',
    valorContratado: 35, moedaContratada: 'BRL', qtdFilhosAtivos: 2,
    periodoPagoAte: '2027-01-29T12:00:00-03:00',
    agora: new Date('2027-01-01T10:00:00-03:00'),
  }
  const ausente = diagnosticarAjusteCartao({ ...base, proximaCobrancaMP: null })
  assert.equal(ausente.revisarData, true)
  assert.equal(ausente.proximaCobrancaMP, null)
  assert.equal(ausente.proximaCobrancaMPInformada, false)
  assert.match(ausente.textoAdmin, /não informou a data/)
  const invalida = diagnosticarAjusteCartao({ ...base, proximaCobrancaMP: 'nao-e-data' })
  assert.equal(invalida.revisarData, true)
  assert.equal(invalida.proximaCobrancaMPInformada, true)
  assert.match(invalida.textoAdmin, /data de próxima cobrança inválida/)
  // Pausada não cobra: sem alerta de data.
  const pausada = diagnosticarAjusteCartao({
    ...base, statusPreapproval: 'paused', proximaCobrancaMP: null,
  })
  assert.equal(pausada.revisarData, false)
})
