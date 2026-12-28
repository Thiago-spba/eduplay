const { test } = require('node:test')
const assert = require('node:assert')
const { decidirPush, montarMensagemPush, tokenMorto } = require('./push')

test('sexta só com resumo semanal ligado; quarta com diário ou semanal', () => {
  assert.deepEqual(
    decidirPush({ diaSemana: 5, frequencias: { semanal: true }, hojeISO: '2027-01-01' }),
    { tipo: 'resumo-sexta', chave: 'push-resumo-sexta-2027-01-01' })
  assert.equal(decidirPush({ diaSemana: 5, frequencias: { diario: true }, hojeISO: '2027-01-01' }), null)
  assert.equal(
    decidirPush({ diaSemana: 3, frequencias: { diario: true }, hojeISO: '2026-12-30' }).tipo,
    'lembrete-quarta')
  assert.equal(
    decidirPush({ diaSemana: 3, frequencias: { semanal: true }, hojeISO: '2026-12-30' }).tipo,
    'lembrete-quarta')
})

test('resumos todos desligados: nenhum push; outros dias: nenhum', () => {
  for (const dia of [0, 1, 2, 3, 4, 5, 6]) {
    assert.equal(decidirPush({ diaSemana: dia, frequencias: {}, hojeISO: '2026-12-30' }), null)
  }
  assert.equal(decidirPush({ diaSemana: 1, frequencias: { diario: true, semanal: true }, hojeISO: '2026-12-28' }), null)
  assert.equal(decidirPush({ diaSemana: 4, frequencias: { diario: true, semanal: true }, hojeISO: '2026-12-31' }), null)
})

test('não repete o push do mesmo dia', () => {
  assert.equal(decidirPush({
    diaSemana: 5, frequencias: { semanal: true },
    ultimoPushChave: 'push-resumo-sexta-2027-01-01', hojeISO: '2027-01-01',
  }), null)
})

test('modelos com dado real, singular e plural', () => {
  assert.deepEqual(
    montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 4, diasSemana: 3 }),
    {
      title: 'Resumo da semana de Onze 🌱',
      body: 'Onze fez 4 missões em 3 dias de estudo nesta semana. Toque para ver onde foi bem e onde precisa de atenção.',
    })
  assert.match(
    montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 1, diasSemana: 1 }).body,
    /fez 1 missão em 1 dia/)
  assert.match(
    montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 2, diasSemana: 2 }).body,
    /fez 2 missões nesta semana\. O resumo completo chega na sexta, às 20h\./)
})

test('sem missão feita, a mensagem diz isso — sem número inventado', () => {
  assert.match(
    montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 0, diasSemana: 0 }).body,
    /não fez missões/)
  assert.match(
    montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 0, diasSemana: 0 }).body,
    /ainda não fez missão nesta semana/)
})

test('token morto é reconhecido para remoção', () => {
  assert.equal(tokenMorto('messaging/registration-token-not-registered'), true)
  assert.equal(tokenMorto('messaging/invalid-registration-token'), true)
  assert.equal(tokenMorto('messaging/internal-error'), false)
  assert.equal(tokenMorto(undefined), false)
})
