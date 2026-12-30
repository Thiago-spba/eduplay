const test = require('node:test')
const assert = require('node:assert/strict')
const { avaliarGarantia, primeiroPagamentoDe, diasUteisEntre } = require('./garantia')
const { validarPrazoExclusao } = require('./excluirFilho')

test('prazo exclusão: só depois de 1 mês pagante', () => {
  const primeiro = new Date('2026-01-31T12:00:00Z')
  assert.equal(validarPrazoExclusao({ primeiroPagamentoEm: primeiro, agora: new Date('2026-02-27T12:00:00Z') }).ok, false)
  assert.equal(validarPrazoExclusao({ primeiroPagamentoEm: primeiro, agora: new Date('2026-02-28T12:00:00Z') }).ok, true)
  assert.equal(validarPrazoExclusao({ agora: new Date() }).codigo, 'SEM_PAGAMENTO_1_MES')
})
test('garantia: janela 37 dias e missões por dia útil', () => {
  const primeiro = new Date('2026-03-02T12:00:00-03:00') // segunda
  const dias = diasUteisEntre(primeiro, new Date(primeiro.getTime() + 30 * 86400000))
  const missoes = dias.flatMap(d => [1, 2, 3].map(() => ({ criancaId: 'a', feita: true, feitaEm: new Date(`${d}T15:00:00-03:00`) })))
  const ok = avaliarGarantia({ primeiroPagamentoEm: primeiro, agora: new Date(primeiro.getTime() + 36 * 86400000), missoes, criancaIds: ['a'] })
  assert.equal(ok.elegivel, true)
  const fora = avaliarGarantia({ primeiroPagamentoEm: primeiro, agora: new Date(primeiro.getTime() + 38 * 86400000), missoes, criancaIds: ['a'] })
  assert.equal(fora.motivo, 'fora_da_janela')
  const poucas = avaliarGarantia({ primeiroPagamentoEm: primeiro, agora: new Date(primeiro.getTime() + 36 * 86400000), missoes: missoes.slice(1), criancaIds: ['a'] })
  assert.equal(poucas.elegivel, false)
  const arrependimento = avaliarGarantia({ primeiroPagamentoEm: primeiro, agora: new Date(primeiro.getTime() + 3 * 86400000), missoes: [], criancaIds: ['a'] })
  assert.equal(arrependimento.arrependimento7Dias, true)
})
test('primeiro pagamento: carimbo e legado Pix', () => {
  assert.equal(primeiroPagamentoDe({ responsavel: { pixHistorico: [{ base: new Date('2026-02-01T12:00:00Z') }] } }).toISOString(), '2026-02-01T12:00:00.000Z')
})
