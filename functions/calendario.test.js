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
  // Sexta comum fora das férias: 11/12/2026
  assert.equal(estadoDescanso(sp('2026-12-11', 17)).bloqueado, false)
  const sex = estadoDescanso(sp('2026-12-11', 18))
  assert.equal(sex.bloqueado, true)
  assert.equal(sex.voltaISO, '2026-12-14')
  assert.match(sex.voltaLabel, /segunda-feira às 6h/)
  assert.equal(estadoDescanso(sp('2026-12-12', 10)).bloqueado, true) // sábado
  assert.equal(estadoDescanso(sp('2026-12-13', 10)).bloqueado, true) // domingo
  assert.equal(estadoDescanso(sp('2026-12-14', 5)).bloqueado, true)  // segunda antes das 6h
  assert.equal(estadoDescanso(sp('2026-12-14', 6)).bloqueado, false) // segunda 6h libera
})

test('feriado em dia de semana trava o dia todo e volta no próximo dia letivo às 6h', () => {
  // 25/12/2026 é Natal dentro das férias: motivo férias, volta 11/02/2027
  const natal = estadoDescanso(sp('2026-12-25', 10))
  assert.equal(natal.bloqueado, true)
  assert.equal(natal.motivo, 'ferias')
  assert.equal(natal.voltaISO, '2027-02-11')
  // 21/04/2026 é terça (Tiradentes): volta quarta 22/04 às 6h
  const tiradentes = estadoDescanso(sp('2026-04-21', 10))
  assert.equal(tiradentes.voltaISO, '2026-04-22')
  assert.equal(estadoDescanso(sp('2026-04-22', 5)).bloqueado, true)
  assert.equal(estadoDescanso(sp('2026-04-22', 6)).bloqueado, false)
  // Carnaval 2026: segunda e terça travadas, volta quarta
  assert.equal(estadoDescanso(sp('2026-02-16', 10)).voltaISO, '2026-02-18')
})

test('dia letivo comum não trava (inclusive à noite, fora a sexta)', () => {
  assert.equal(estadoDescanso(sp('2026-12-16', 21)).bloqueado, false) // quarta 21h
  assert.equal(estadoDescanso(sp('2026-12-15', 5)).bloqueado, false)  // terça 5h
})

test('próxima segunda e segunda da semana', () => {
  assert.equal(proximaSegundaISO(sp('2026-12-18', 15)), '2026-12-21') // sexta -> segunda
  assert.equal(proximaSegundaISO(sp('2026-12-21', 15)), '2026-12-28') // segunda -> próxima
  assert.equal(segundaDaSemanaISO('2026-12-18'), '2026-12-14')
})

const { ehFeriasEscolaresISO, ehDiaLetivoISO, bimestreAutomaticoISO, bimestreEfetivo } = require('./calendario')

test('ferias escolares SP: fim de ano 2026/2027 e julho', () => {
  assert.equal(ehFeriasEscolaresISO('2026-12-18'), false) // ultimo dia de aula
  assert.equal(ehFeriasEscolaresISO('2026-12-19'), true)
  assert.equal(ehFeriasEscolaresISO('2026-12-28'), true)
  assert.equal(ehFeriasEscolaresISO('2027-02-10'), true)
  assert.equal(ehFeriasEscolaresISO('2027-02-11'), false) // volta as aulas
  assert.equal(ehFeriasEscolaresISO('2027-07-07'), true)
  assert.equal(ehFeriasEscolaresISO('2027-07-25'), true)
  assert.equal(ehFeriasEscolaresISO('2027-07-26'), false)
  assert.equal(ehDiaLetivoISO('2026-12-28'), false) // segunda, mas ferias
  assert.equal(ehDiaLetivoISO('2027-02-11'), true)  // quinta, volta
})

test('descanso nas ferias: bloqueado, volta no primeiro dia de aula as 6h', () => {
  const ferias = estadoDescanso(sp('2026-12-28', 10))
  assert.equal(ferias.bloqueado, true)
  assert.equal(ferias.motivo, 'ferias')
  assert.equal(ferias.voltaISO, '2027-02-11')
  assert.match(ferias.voltaLabel, /11\/02/)
  assert.equal(estadoDescanso(sp('2027-02-11', 6)).bloqueado, false)
})

test('virada automatica de bimestre/ano e escolha manual prevalecendo', () => {
  assert.equal(bimestreAutomaticoISO('2026-12-18'), '4bimestre')
  assert.equal(bimestreAutomaticoISO('2026-12-28'), '4bimestre')
  assert.equal(bimestreAutomaticoISO('2026-12-31'), '4bimestre') // dezembro ainda e ano corrente
  assert.equal(bimestreAutomaticoISO('2027-01-01'), '1bimestre')
  assert.equal(bimestreAutomaticoISO('2027-02-11'), '1bimestre')
  assert.equal(bimestreAutomaticoISO('2027-04-30'), '1bimestre')
  assert.equal(bimestreAutomaticoISO('2027-05-01'), '2bimestre')
  // Manual vale em qualquer data/serie; invalido cai no automatico.
  assert.equal(bimestreEfetivo('1bimestre', sp('2026-12-28', 10)), '1bimestre')
  assert.equal(bimestreEfetivo(null, sp('2026-12-28', 10)), '4bimestre')
  assert.equal(bimestreEfetivo(null, sp('2027-08-10', 10)), '3bimestre') // cadastro em agosto
  assert.equal(bimestreEfetivo('4bimestre', sp('2027-02-11', 10)), '4bimestre')
  assert.equal(bimestreEfetivo(null, sp('2026-12-18', 10)), '4bimestre')
  assert.equal(bimestreEfetivo('9bimestre', sp('2027-01-15', 10)), '1bimestre')
})

const { anoLetivoISO, serieEfetiva, dadosVoltarAutomatico } = require('./calendario')

test('virada de ano da serie: automatico em 01/01, manual prevalece', () => {
  const emDez = sp('2026-12-28', 10)
  assert.equal(anoLetivoISO('2026-12-18'), 2026)
  assert.equal(anoLetivoISO('2026-12-28'), 2026) // ferias nao antecipam o ano
  assert.equal(anoLetivoISO('2026-12-31'), 2026)
  assert.equal(anoLetivoISO('2027-01-01'), 2027)
  // 6o em 2026 ate 31/12; 7o/1o bim a partir de 01/01/2027.
  assert.equal(serieEfetiva({ serie: '6ano', serieAno: 2026 }, emDez), '6ano')
  assert.equal(serieEfetiva({ serie: '6ano', serieAno: 2026 }, new Date('2027-01-01T02:59:00Z')), '6ano')
  assert.equal(serieEfetiva({ serie: '6ano', serieAno: 2026 }, sp('2027-01-01', 0)), '7ano')
  assert.equal(bimestreAutomaticoISO('2027-01-01'), '1bimestre')
  // Registro antigo promovido ja em dezembro nao oscila.
  assert.equal(serieEfetiva({ serie: '7ano', serieAno: 2027 }, emDez), '6ano')
  assert.equal(serieEfetiva({ serie: '7ano', serieAno: 2027 }, sp('2027-01-01', 10)), '7ano')
  // Cadastro antigo sem serieAno: infere do ano de criacao.
  assert.equal(serieEfetiva({ serie: '6ano', criadoEm: new Date('2026-06-01T12:00:00Z') }, emDez), '6ano')
  assert.equal(serieEfetiva({ serie: '6ano', criadoEm: new Date('2026-06-01T12:00:00Z') }, sp('2027-01-01', 10)), '7ano')
  // Manual 6o em janeiro prevalece; voltar ao automatico (sem manual) vira 7o.
  const manual = { serie: '6ano', serieAno: 2027, serieManual: '6ano', serieAutomaticaBase: '7ano', serieAutomaticaAno: 2027 }
  assert.equal(serieEfetiva(manual, sp('2027-01-15', 10)), '6ano')
  assert.equal(serieEfetiva({ ...manual, serieManual: null, serie: '7ano' }, sp('2027-01-15', 10)), '7ano')
  // Cadastro no meio do ano: serie informada respeitada, bimestre automatico.
  assert.equal(serieEfetiva({ serie: '8ano', serieAno: 2027, serieManual: null }, sp('2027-08-10', 10)), '8ano')
  assert.equal(bimestreEfetivo(null, sp('2027-08-10', 10)), '3bimestre')
  // Teto no 9o ano.
  assert.equal(serieEfetiva({ serie: '9ano', serieAno: 2026 }, sp('2027-01-01', 10)), '9ano')
})

test('voltar ao automatico: limpa manual/ancora/bimestre e recalcula pela ancora', () => {
  // Caso de producao 28/12/2026: manual 6o/4o bim, automatico ainda 6o.
  assert.deepEqual(
    dadosVoltarAutomatico({ serie: '6ano', serieAno: 2026, serieManual: '6ano', serieAutomaticaBase: '6ano', serieAutomaticaAno: 2026, bimestreManual: '4bimestre' }, sp('2026-12-28', 21)),
    { serie: '6ano', serieAno: 2026, serieManual: null, serieAutomaticaBase: null, serieAutomaticaAno: null, bimestreManual: null },
  )
  // Manual segurado em janeiro: voltar usa a ancora e vira 7o.
  assert.deepEqual(
    dadosVoltarAutomatico({ serie: '6ano', serieAno: 2027, serieManual: '6ano', serieAutomaticaBase: '7ano', serieAutomaticaAno: 2027, bimestreManual: '1bimestre' }, sp('2027-01-15', 10)),
    { serie: '7ano', serieAno: 2027, serieManual: null, serieAutomaticaBase: null, serieAutomaticaAno: null, bimestreManual: null },
  )
  // Escolha antiga so de bimestre, sem ancora: serie sai do cadastro.
  assert.equal(
    dadosVoltarAutomatico({ serie: '6ano', serieAno: 2026, bimestreManual: '4bimestre' }, sp('2027-01-02', 10)).serie,
    '7ano',
  )
})

const { continuarNasFerias, feriasValemISO } = require('./calendario')

test('ferias opcionais no servidor: padrao descansa, opcao do pai continua', () => {
  const ligado = { continuarNasFerias: true }
  assert.equal(continuarNasFerias({}), false)
  assert.equal(continuarNasFerias({ feriasContinuarMissoes: true }), true)
  assert.equal(feriasValemISO('2026-12-28'), true)
  assert.equal(feriasValemISO('2026-12-28', ligado), false)
  assert.equal(ehDiaLetivoISO('2026-12-28'), false)
  assert.equal(ehDiaLetivoISO('2026-12-28', ligado), true)
  const descanso = estadoDescanso(sp('2026-12-28', 10))
  assert.equal(descanso.bloqueado, true)
  assert.equal(descanso.motivo, 'ferias')
  assert.equal(estadoDescanso(sp('2026-12-28', 10), ligado).bloqueado, false)
  // Fim de semana e feriado continuam descanso com a opcao ligada.
  assert.equal(estadoDescanso(sp('2027-01-02', 10), ligado).motivo, 'fim-de-semana')
  assert.equal(estadoDescanso(sp('2026-12-25', 10), ligado).motivo, 'feriado')
})
