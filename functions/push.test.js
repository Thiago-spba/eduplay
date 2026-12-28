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
    /fez 2 missões nesta semana\. O resumo completo chega na sexta, às 16h\./)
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

const { HORARIOS_PUSH, ADIAR_PUSH_HORAS, validarPedidoAdiar } = require('./push')

test('horarios: quarta 20h, sexta 16h (resumo escrito segue 20h)', () => {
  assert.equal(HORARIOS_PUSH['lembrete-quarta'], '0 20 * * 3')
  assert.equal(HORARIOS_PUSH['resumo-sexta'], '0 16 * * 5')
  const quarta = montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 2, diasSemana: 2 })
  assert.match(quarta.body, /sexta, às 16h/)
})

test('veracidade: numero vem do dado, sem inventar nem inflar', () => {
  const zero = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 0, diasSemana: 0 })
  assert.match(zero.body, /não fez missões/)
  const real = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 4, diasSemana: 3 })
  assert.match(real.body, /fez 4 missões em 3 dias/)
  const quebrado = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: NaN, diasSemana: -2 })
  assert.match(quebrado.body, /não fez missões/)
})

test('receber depois: pedido valido uma vez, 2 horas', () => {
  assert.equal(ADIAR_PUSH_HORAS, 2)
  assert.deepEqual(validarPedidoAdiar({ token: 'x'.repeat(30), tipo: 'resumo-sexta' }),
    { token: 'x'.repeat(30), tipo: 'resumo-sexta' })
  assert.equal(validarPedidoAdiar({ token: 'curto', tipo: 'resumo-sexta' }), null)
  assert.equal(validarPedidoAdiar({ token: 'x'.repeat(30), tipo: 'outro' }), null)
  assert.equal(validarPedidoAdiar({}), null)
})

const { montarMensagemRepeticao, ajustarForaDoSono } = require('./push')

test('repeticoes: importancia sem culpa, numero real, maximo 2', () => {
  const r1 = montarMensagemRepeticao({ tipo: 'resumo-sexta', etapa: 1, nome: 'Onze', missoesSemana: 0 })
  assert.match(r1.body, /ainda não fez missão/)
  assert.match(r1.body, /desenvolvimento do seu filho/)
  const r2 = montarMensagemRepeticao({ tipo: 'resumo-sexta', etapa: 2, nome: 'Onze', missoesSemana: 4 })
  assert.match(r2.title, /Último lembrete/)
  assert.match(r2.body, /fez 4 missões/)
})

test('repeticao nunca cai de madrugada', () => {
  const noite = ajustarForaDoSono(new Date('2026-12-29T01:00:00-03:00'))
  assert.equal(noite.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false }), '08')
  const tarde = ajustarForaDoSono(new Date('2026-12-28T18:00:00-03:00'))
  assert.equal(tarde.getTime(), new Date('2026-12-28T18:00:00-03:00').getTime())
})
