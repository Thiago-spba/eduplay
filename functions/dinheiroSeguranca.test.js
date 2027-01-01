// Estágio 1 — dinheiro/segurança backend: idempotência canônica da
// cobrança de cartão, financeiro Admin, Pix/checkout, TTS privado,
// exclusão LGPD, código da criança e garantia/progresso.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const {
  decidirCobrancaCartao, idsCobrancaCartao, chaveProcessadoMP,
  chavesAliasProcessadoMP, coletarPreapprovalIds,
  chaveIdempotenciaCheckout, jaProcessado, chaveEventoMP,
} = require('./pagamentos')
const { avaliarGarantia, diasUteisEntre } = require('./garantia')

const ler = (rel) => fs.readFileSync(path.join(__dirname, rel), 'utf8')
const index = ler('index.js')
const rules = ler('../firestore.rules')
const storageRules = ler('../storage.rules')

// ── Mesma transação, dois tópicos ────────────────────────────────────
const viaPayment = {
  id: 9001, status: 'approved', status_detail: 'accredited',
  transaction_amount: 35, currency_id: 'BRL',
  payment_method_id: 'master', payment_type_id: 'credit_card',
  date_approved: '2027-01-10T15:00:00Z', preapproval_id: 'pre-1',
}
const viaAutorizado = {
  id: 7001, preapproval_id: 'pre-1', transaction_amount: 35,
  currency_id: 'BRL', debit_date: '2027-01-10T03:00:00Z',
  payment: { id: 9001, status: 'approved', status_detail: 'accredited' },
}

test('cobrança: payment e subscription_authorized_payment têm a mesma chave canônica', () => {
  assert.equal(chaveProcessadoMP('cobranca', viaPayment), 'cobranca_9001')
  assert.equal(chaveProcessadoMP('cobranca', viaAutorizado), 'cobranca_9001')
  assert.deepEqual(chavesAliasProcessadoMP('cobranca', viaAutorizado),
    ['cobranca_7001'])
  assert.deepEqual(idsCobrancaCartao({ ...viaPayment, autorizadoId: 7001 }).aliases.sort(),
    ['7001', '9001'])
  assert.deepEqual(chavesAliasProcessadoMP('cobranca',
    { ...viaPayment, autorizadoId: 7001 }), ['cobranca_7001'])
  // Outros tipos não mudam de chave.
  assert.equal(chaveProcessadoMP('pix', { id: 111 }), 'pix_111')
  assert.equal(chaveProcessadoMP('preapproval', { id: 'pre-1' }), 'preapproval_pre-1')
})

test('cobrança: segundo tópico da mesma transação não credita outro período', () => {
  const agora = new Date('2027-01-10T16:00:00Z')
  const primeira = decidirCobrancaCartao({
    cobranca: viaAutorizado, dadosCrianca: {}, vinculado: true, agora,
  })
  assert.equal(primeira.acao, 'ativar_cartao')
  const dadosApos = {
    assinaturaStatus: 'ativa', cartaoCobrancaStatus: 'paga',
    cartaoPeriodoPagoAte: primeira.camposCrianca.cartaoPeriodoPagoAte,
    cartaoUltimaCobrancaEm: primeira.camposCrianca.cartaoUltimaCobrancaEm,
  }
  // Mesmo estado já registrado no alias: replay pela chave canônica.
  const chave = chaveEventoMP({ status: 'approved', status_detail: 'accredited' })
  assert.equal(jaProcessado(chave, { status: 'approved', status_detail: 'accredited' }), true)
  const segunda = decidirCobrancaCartao({
    cobranca: viaPayment, dadosCrianca: dadosApos, vinculado: true,
    statusProcessado: chave, agora,
  })
  assert.equal(segunda.acao, 'ignorar')
  // E mesmo sem registro (defesa em profundidade), débito a horas da
  // última cobrança paga não empilha outro mês.
  const semRegistro = decidirCobrancaCartao({
    cobranca: viaPayment, dadosCrianca: dadosApos, vinculado: true, agora,
  })
  assert.equal(semRegistro.acao, 'ignorar')
  assert.equal(semRegistro.motivo, 'ja_processado')
})

test('cobrança: renovação do mês seguinte credita; retry após recusa credita', () => {
  const dados = {
    assinaturaStatus: 'ativa', cartaoCobrancaStatus: 'paga',
    cartaoPeriodoPagoAte: new Date('2027-02-10T03:00:00Z'),
    cartaoUltimaCobrancaEm: new Date('2027-01-10T03:00:00Z'),
  }
  const renovacao = decidirCobrancaCartao({
    cobranca: { ...viaAutorizado, id: 7002, debit_date: '2027-02-10T03:00:00Z',
      payment: { id: 9002, status: 'approved', status_detail: 'accredited' } },
    dadosCrianca: dados, vinculado: true, agora: new Date('2027-02-10T04:00:00Z'),
  })
  assert.equal(renovacao.acao, 'ativar_cartao')
  const retry = decidirCobrancaCartao({
    cobranca: viaPayment,
    dadosCrianca: { ...dados, cartaoCobrancaStatus: 'recusada',
      cartaoUltimaCobrancaEm: new Date('2027-01-10T03:00:00Z') },
    vinculado: true, agora: new Date('2027-01-10T16:00:00Z'),
  })
  assert.equal(retry.acao, 'ativar_cartao')
})

test('webhook grava/lê processado canônico + alias na mesma transação', () => {
  assert.match(index, /chaveProcessadoMP\(tipo, recurso\)/)
  assert.match(index, /chavesAliasProcessadoMP\(tipo, recurso\)/)
  assert.match(index, /processadoAliasRefs\.map\(ref => tx\.get\(ref\)\)/)
  assert.match(index, /for \(const aliasRef of processadoAliasRefs\)/)
  assert.match(index, /autorizadoId: achada\.id/)
})

// ── Cancelamento inclui legado ───────────────────────────────────────
test('coletarPreapprovalIds junta atual, pendente e legados sem repetir', () => {
  assert.deepEqual(coletarPreapprovalIds(
    { mpPreapprovalAtualId: 'a', mpPreapprovalPendenteId: 'b', mpPreapprovalId: 'a' },
    [{ mpPreapprovalId: 'legado-filho' }, { mpPreapprovalId: 'b' }, {}],
  ), ['a', 'b', 'legado-filho'])
  assert.deepEqual(coletarPreapprovalIds({}, []), [])
  assert.deepEqual(coletarPreapprovalIds(null, null), [])
})

test('cancelamentos usam coletarPreapprovalIds (desativar, admin, financeiro)', () => {
  const usos = index.match(/coletarPreapprovalIds\(/g) || []
  assert.ok(usos.length >= 3, `esperava >=3 usos, achei ${usos.length}`)
})

// ── Financeiro Admin: claim atômico e falha não silenciosa ───────────
test('financeiro: executar/recusar disputam claim transacional', () => {
  assert.match(index, /claimToken = crypto\.randomBytes/)
  assert.match(index, /fecharClaim/)
  assert.match(index, /snap\.data\(\)\.claimToken !== claimToken/)
  // Recusa também é transacional.
  const trechoRecusa = index.slice(
    index.indexOf('exports.recusarSolicitacaoFinanceiraAdmin'),
    index.indexOf('async function buscarPagamentoMP'))
  assert.match(trechoRecusa, /runTransaction/)
})

test('financeiro: estorno não engole falha de sincronização/cancelamento', () => {
  const trecho = index.slice(
    index.indexOf('exports.executarSolicitacaoFinanceiraAdmin'),
    index.indexOf('// Painel do responsável chama ao abrir'))
  assert.ok(!trecho.includes('.catch(() => {})'),
    'executar financeiro não pode ter catch silencioso')
  assert.ok(!trecho.includes('.catch(() => false)'))
  assert.ok(!trecho.includes('.catch(() => null)'))
  assert.match(trecho, /ehPixPagamento \? 'pix' : 'cobranca'/)
  assert.match(trecho, /eduplay-admin-\$\{id\}/)
})

test('pedido financeiro duplicado é barrado dentro da transação', () => {
  const trecho = index.slice(
    index.indexOf('exports.solicitarCancelamentoReembolso'),
    index.indexOf('exports.listarMeusPedidosFinanceiros'))
  assert.match(trecho, /tx\.create\(ref/)
  assert.match(trecho, /existenteTx/)
})

// ── Pix/checkout: idempotência estável ───────────────────────────────
test('chave de checkout: mesma tentativa repete, parâmetro novo muda', () => {
  const base = {
    tipo: 'pix', parentId: 'uid1', codigoHash: 'h1', periodo: 'mensal',
    valor: 35, selecaoHashes: ['b', 'a'], tentativa: 'tentativa-123',
  }
  assert.equal(chaveIdempotenciaCheckout(base),
    chaveIdempotenciaCheckout({ ...base, selecaoHashes: ['a', 'b'] }))
  assert.notEqual(chaveIdempotenciaCheckout(base),
    chaveIdempotenciaCheckout({ ...base, valor: 20 }))
  assert.notEqual(chaveIdempotenciaCheckout(base),
    chaveIdempotenciaCheckout({ ...base, tentativa: 'tentativa-456' }))
  assert.notEqual(chaveIdempotenciaCheckout(base),
    chaveIdempotenciaCheckout({ ...base, tipo: 'preapproval' }))
  // Sem token: janela curta estável, depois muda.
  const t0 = new Date('2027-01-10T12:00:30Z')
  const semToken = { ...base, tentativa: null }
  assert.equal(chaveIdempotenciaCheckout({ ...semToken, agora: t0 }),
    chaveIdempotenciaCheckout({ ...semToken, agora: new Date(t0.getTime() + 60000) }))
  assert.notEqual(chaveIdempotenciaCheckout({ ...semToken, agora: t0 }),
    chaveIdempotenciaCheckout({ ...semToken, agora: new Date(t0.getTime() + 10 * 60000) }))
  // A chave nunca carrega o código da criança.
  assert.ok(!chaveIdempotenciaCheckout(base).includes('ENZO'))
})

test('Pix não usa mais Date.now() na chave; cliente mantém token da tentativa', () => {
  assert.ok(!index.includes("hashCodigo(codigoAcesso.trim()).slice(0, 24)}-${Date.now()}"))
  assert.match(index, /chaveIdempotenciaCheckout\(\{\s*\n?\s*tipo: 'pix'/)
  assert.match(index, /chaveIdempotenciaCheckout\(\{\s*\n?\s*tipo: 'preapproval'/)
  const pais = ler('../src/pages/PaisPage.jsx')
  assert.match(pais, /tentativaCheckoutRef/)
  assert.match(pais, /tentativaId: tokenTentativaCheckout\(\)/)
})

// ── TTS nunca público ────────────────────────────────────────────────
test('TTS: sem makePublic nem URL pública; áudio vai na resposta autenticada', () => {
  assert.ok(!/\.makePublic\(\)/.test(index))
  assert.ok(!index.includes('storage.googleapis.com/${bucket.name}'))
  assert.match(index, /makePrivate\(\)/)
  assert.match(index, /cacheControl: 'private/)
  assert.match(storageRules, /match \/audios\/\{arquivo\}/)
  const audio = ler('../src/components/AudioLesson.jsx')
  assert.match(audio, /audioBase64/)
})

// ── Exclusão LGPD ────────────────────────────────────────────────────
test('LGPD: pin/diagnóstico apagados pelo hash e resíduos limpos', () => {
  assert.match(index, /pinCriancas'\)\.doc\(hashCodigo\(crianca\.id\)\)/)
  assert.match(index, /diagnosticos'\)\.doc\(hashCodigo\(crianca\.id\)\)/)
  for (const colecao of ['revisaoFila', 'referenciasCheckout',
    'checkoutPendentes', 'checkoutCriacao', 'demos']) {
    assert.ok(index.includes(`'${colecao}'`), colecao)
  }
  assert.match(index, /pseudonimizadoEm/)
  assert.match(index, /premios\/\$\{familiaId\}_/)
})

// ── Código da criança: exposição mínima ──────────────────────────────
test('referência de checkout guarda só hash do código', () => {
  const trecho = index.slice(
    index.indexOf('async function criarReferenciaCheckout'),
    index.indexOf('async function resolverCodigoDaReferencia'))
  assert.match(trecho, /codigoHash: hashCodigo/)
  assert.ok(!/^\s*codigoAcesso,/m.test(trecho))
  assert.match(index, /resolverCodigoDaReferencia/)
})

// ── Garantia/progresso server-side ───────────────────────────────────
test('garantia: feitaEm em texto/número (forjado) não conta', () => {
  const primeiro = new Date('2026-03-02T12:00:00-03:00')
  const dias = diasUteisEntre(primeiro, new Date(primeiro.getTime() + 30 * 86400000))
  const forjadas = dias.flatMap(d => [1, 2, 3].map(() => ({
    criancaId: 'a', feita: true, feitaEm: `${d}T15:00:00-03:00`,
  })))
  const aval = avaliarGarantia({
    primeiroPagamentoEm: primeiro,
    agora: new Date(primeiro.getTime() + 36 * 86400000),
    missoes: forjadas, criancaIds: ['a'],
  })
  assert.equal(aval.elegivel, false)
  const reais = dias.flatMap(d => [1, 2, 3].map(() => ({
    criancaId: 'a', feita: true,
    feitaEm: { toDate: () => new Date(`${d}T15:00:00-03:00`) },
  })))
  assert.equal(avaliarGarantia({
    primeiroPagamentoEm: primeiro,
    agora: new Date(primeiro.getTime() + 36 * 86400000),
    missoes: reais, criancaIds: ['a'],
  }).elegivel, true)
})

test('rules: conclusão só com feitaEm do servidor; contadores não saltam', () => {
  assert.match(rules, /request\.resource\.data\.feitaEm == request\.time/)
  assert.match(rules, /progressoTransicaoValida/)
  assert.match(rules, /progressoCriacaoValida/)
  assert.match(rules, /depois\.missoesFeitas == antes\.get\('missoesFeitas', 0\) \+ 1/)
  assert.match(rules, /depois\.xpBonusTotal <= antes\.get\('xpBonusTotal', 0\) \+ 10/)
})
