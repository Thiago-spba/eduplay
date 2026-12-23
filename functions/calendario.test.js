const { test } = require('node:test')
const assert = require('node:assert')
const {
  ehFeriadoNacionalISO, estadoDescanso, proximaSegundaISO, segundaDaSemanaISO,
} = require('./calendario')

// Horários em UTC; São Paulo = UTC-3 (sem horário de verão).
const sp = (iso, hora) => new Date(`${iso}T${String(hora + 3).padStart(2, '0')}:00:00Z`)

test('feriados fixos e móveis (Carnaval, Sexta Santa, Corpus Christi)', () => {
  assert.equal(ehFeriadoNacionalISO('2026-12-25'), true)  // Natal
  assert.equal(ehFeriadoNacionalISO('2026-11-20'), true)  // Consciência Negra
  // Páscoa 2026 = 5 de abril
  assert.equal(ehFeriadoNacionalISO('2026-02-16'), true)  // segunda de Carnaval
  assert.equal(ehFeriadoNacionalISO('2026-02-17'), true)  // terça de Carnaval
  assert.equal(ehFeriadoNacionalISO('2026-04-03'), true)  // Sexta-feira Santa
  assert.equal(ehFeriadoNacionalISO('2026-06-04'), true)  // Corpus Christi
  assert.equal(ehFeriadoNacionalISO('2026-12-23'), false) // quarta comum
})

test('sexta 18h trava e volta segunda 6h', () => {
  // 2026-12-25 é sexta (e Natal); usa a sexta anterior, 18/12/2026
  assert.equal(estadoDescanso(sp('2026-12-18', 17)).bloqueado, false)
  const sex = estadoDescanso(sp('2026-12-18', 18))
  assert.equal(sex.bloqueado, true)
  assert.equal(sex.voltaISO, '2026-12-21')
  assert.match(sex.voltaLabel, /segunda-feira às 6h/)
  assert.equal(estadoDescanso(sp('2026-12-19', 10)).bloqueado, true) // sábado
  assert.equal(estadoDescanso(sp('2026-12-20', 10)).bloqueado, true) // domingo
  assert.equal(estadoDescanso(sp('2026-12-21', 5)).bloqueado, true)  // segunda antes das 6h
  assert.equal(estadoDescanso(sp('2026-12-21', 6)).bloqueado, false) // segunda 6h libera
})

test('feriado em dia de semana trava o dia todo e volta no próximo dia letivo às 6h', () => {
  // 25/12/2026 é sexta e Natal: volta segunda 28/12
  const natal = estadoDescanso(sp('2026-12-25', 10))
  assert.equal(natal.bloqueado, true)
  assert.equal(natal.motivo, 'feriado')
  assert.equal(natal.voltaISO, '2026-12-28')
  // 21/04/2026 é terça (Tiradentes): volta quarta 22/04 às 6h
  const tiradentes = estadoDescanso(sp('2026-04-21', 10))
  assert.equal(tiradentes.voltaISO, '2026-04-22')
  assert.equal(estadoDescanso(sp('2026-04-22', 5)).bloqueado, true)
  assert.equal(estadoDescanso(sp('2026-04-22', 6)).bloqueado, false)
  // Carnaval 2026: segunda e terça travadas, volta quarta
  assert.equal(estadoDescanso(sp('2026-02-16', 10)).voltaISO, '2026-02-18')
})

test('dia letivo comum não trava (inclusive à noite, fora a sexta)', () => {
  assert.equal(estadoDescanso(sp('2026-12-23', 21)).bloqueado, false) // quarta 21h
  assert.equal(estadoDescanso(sp('2026-12-22', 5)).bloqueado, false)  // terça 5h
})

test('próxima segunda e segunda da semana', () => {
  assert.equal(proximaSegundaISO(sp('2026-12-18', 15)), '2026-12-21') // sexta -> segunda
  assert.equal(proximaSegundaISO(sp('2026-12-21', 15)), '2026-12-28') // segunda -> próxima
  assert.equal(segundaDaSemanaISO('2026-12-18'), '2026-12-14')
})
