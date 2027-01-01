const { test } = require('node:test')
const assert = require('node:assert')
const {
  periodoBimestre, progressoConstancia, diaConclusaoMissao,
  configLegadaPremiacao, validarConfigPremiacao, avaliarPremiacao,
  historicoDaAvaliacao, chaveCelebracao,
} = require('./premiacao')
const { ehDiaLetivoISO } = require('./calendario')

const elegivel = (filho) => (dia) => ehDiaLetivoISO(dia, {
  continuarNasFerias: filho?.feriasContinuarMissoes === true,
})
const missaoFeita = (dia, extra = {}) => ({
  data: dia, feita: true, feitaEm: new Date(`${dia}T15:00:00-03:00`), ...extra,
})
const diasUteis = (inicio, fim, filho = {}) => {
  const dias = []
  for (let d = new Date(`${inicio}T12:00:00Z`); d.toISOString().slice(0, 10) <= fim; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10)
    if (elegivel(filho)(iso)) dias.push(iso)
  }
  return dias
}

test('bimestre calendário e virada de ano', () => {
  assert.deepEqual(periodoBimestre('2026-12-31'), {
    chave: 'bimestral-2026-11', inicio: '2026-11-01', fimCalendario: '2026-12-31', rotulo: '11/2026 a 12/2026',
  })
  assert.equal(periodoBimestre('2027-01-01').chave, 'bimestral-2027-01')
  assert.equal(periodoBimestre('2027-02-28').fimCalendario, '2027-02-28')
})

test('constância: várias missões no mesmo dia contam um dia; nota não entra', () => {
  const periodo = periodoBimestre('2026-09-30')
  const missoes = [
    missaoFeita('2026-09-01'), missaoFeita('2026-09-01'), missaoFeita('2026-09-02'),
    { data: '2026-09-03', feita: false },
  ]
  const p = progressoConstancia({
    hojeISO: '2026-09-30', periodo, missoes, metaDias: 24,
    ehDiaElegivel: elegivel({}),
  })
  assert.equal(p.diasEstudo, 2)
  assert.equal(p.atingiu, false)
})

test('conclusão manda: missão gerada antes e feita no bimestre conta; manual antiga usa evidência', () => {
  assert.equal(diaConclusaoMissao({ data: '2026-08-31', feita: true, feitaEm: new Date('2026-09-01T15:00:00-03:00') }), '2026-09-01')
  assert.equal(diaConclusaoMissao({ feita: true, criadoEm: new Date('2026-09-02T15:00:00-03:00') }), '2026-09-02')
  assert.equal(diaConclusaoMissao({ feita: true }), null)
})

test('metas 24/32/40 e celebração só no fim/tolerância de 7 dias', () => {
  const periodo = periodoBimestre('2026-09-01') // set-out
  const dias = diasUteis(periodo.inicio, periodo.fimCalendario)
  for (const meta of [24, 32, 40]) {
    const missoes = dias.slice(0, meta).map((d) => missaoFeita(d))
    const antes = progressoConstancia({ hojeISO: dias[meta - 1], periodo, missoes, metaDias: meta, ehDiaElegivel: elegivel({}) })
    assert.equal(antes.atingiu, true, `meta ${meta}`)
    assert.equal(antes.celebracaoLiberada, false, `meta ${meta} não celebra antes do fim`)
    const fim = progressoConstancia({ hojeISO: antes.periodo.fimUtil, periodo, missoes, metaDias: meta, ehDiaElegivel: elegivel({}) })
    assert.equal(fim.celebracaoLiberada, true)
    const tolerancia = progressoConstancia({ hojeISO: '2026-11-07', periodo, missoes, metaDias: meta, ehDiaElegivel: elegivel({}) })
    assert.equal(tolerancia.celebracaoLiberada, true)
    const fora = progressoConstancia({ hojeISO: '2026-11-08', periodo, missoes, metaDias: meta, ehDiaElegivel: elegivel({}) })
    assert.equal(fora.celebracaoLiberada, false)
  }
})

test('férias/fim de semana/falha de oportunidade ajustam meta sem inventar dia', () => {
  const periodo = periodoBimestre('2027-01-15') // jan-fev, férias até 10/02
  const dias = diasUteis(periodo.inicio, periodo.fimCalendario)
  const missoes = dias.map((d) => missaoFeita(d))
  const p = progressoConstancia({
    hojeISO: '2027-02-26', periodo, missoes, metaDias: 32, ehDiaElegivel: elegivel({}),
  })
  assert.equal(dias.length, 12) // aulas voltam 11/02/2027; 12 dias letivos até 28/02
  assert.equal(p.maximoPossivel, 12)
  assert.equal(p.metaEscolhida, 32)
  assert.equal(p.metaEfetiva, 12)
  assert.equal(p.metaAjustada, true)
  assert.equal(p.atingiu, true)

  // Falha do sistema registrada pelo servidor sai da oportunidade.
  const periodoFalha = periodoBimestre('2026-09-01')
  const elegiveisFalha = diasUteis(periodoFalha.inicio, periodoFalha.fimCalendario)
  const falha = progressoConstancia({
    hojeISO: '2026-10-30', periodo: periodoFalha,
    missoes: elegiveisFalha.slice(0, 3).map((d) => missaoFeita(d)),
    diasSemOportunidade: elegiveisFalha.slice(3),
    metaDias: 24, ehDiaElegivel: elegivel({}),
  })
  assert.equal(falha.metaEfetiva, 3)
  assert.equal(falha.diasEstudo, 3)
  assert.equal(falha.atingiu, true)
  // Sem registro de falha, ausência de missão gerada não reduz a meta.
  const semRegistro = progressoConstancia({
    hojeISO: '2026-10-30', periodo: periodoFalha,
    missoes: elegiveisFalha.slice(0, 3).map((d) => missaoFeita(d)),
    metaDias: 24, ehDiaElegivel: elegivel({}),
  })
  assert.equal(semRegistro.metaEfetiva, 24)
  assert.equal(semRegistro.atingiu, false)
})

test('migração legada preserva sorvete e vira individual meta 32', () => {
  const config = configLegadaPremiacao(
    { premio: 'Bimestral| Sorvete', premioImagemUrl: null },
    [{ id: 'onze', premio: 'Bimestral| Sorvete' }, { id: 'riel', premio: 'Bimestral| Sorvete' }],
    '2026-12-31',
  )
  assert.equal(config.modo, 'individual')
  assert.equal(config.individuais.onze.texto, 'Sorvete')
  assert.equal(config.individuais.onze.metaDias, 32)
  assert.equal(config.individuais.riel.texto, 'Sorvete')
})

test('validação: opcional, filho de outra conta e meta inválida', () => {
  const filhos = [{ id: 'a', status: 'ativo' }, { id: 'b', status: 'inativo' }]
  assert.equal(validarConfigPremiacao({ ativa: false, modo: 'individual', individuais: {} }, filhos).ok, true)
  assert.equal(validarConfigPremiacao({
    ativa: true, modo: 'individual', individuais: { x: { texto: 'Pizza', metaDias: 24 } },
  }, filhos).ok, false)
  const metaRuim = validarConfigPremiacao({
    ativa: true, modo: 'familia', familia: { texto: 'Cinema', metaDias: 99 },
  }, filhos)
  assert.equal(metaRuim.config.familia.metaDias, 32) // normaliza para padrão seguro
})

test('individual 0/1/2/3 filhos, metas diferentes e guardado fora', () => {
  const periodo = periodoBimestre('2026-09-01')
  const dias = diasUteis(periodo.inicio, periodo.fimCalendario)
  const filho = (id, qtd, status = 'ativo') => ({
    id, nome: id, status, missoes: dias.slice(0, qtd).map((d) => missaoFeita(d)), diasAtivos: [],
  })
  const config = {
    ativa: true, modo: 'individual',
    individuais: {
      a: { texto: 'Sorvete', metaDias: 24 },
      b: { texto: 'Cinema', metaDias: 32 },
      c: { texto: 'Praça', metaDias: 40 },
    },
  }
  const av = avaliarPremiacao({
    config, hojeISO: '2026-10-30', ehDiaElegivelPorFilho: (f, dia) => elegivel(f)(dia),
    filhos: [filho('a', 24), filho('b', 31), filho('c', 40, 'inativo')],
  })
  assert.equal(av.atual.porFilho.a.atingiu, true)
  assert.equal(av.atual.porFilho.b.atingiu, false)
  assert.equal(av.atual.porFilho.c.ativo, false)
  assert.equal(av.atual.porFilho.c.progresso, null)
  assert.equal(historicoDaAvaliacao(av, '2026-10-30').length, 1)
})

test('família: todos precisam atingir; um que falha bloqueia sem punir o outro', () => {
  const periodo = periodoBimestre('2026-09-01')
  const dias = diasUteis(periodo.inicio, periodo.fimCalendario)
  const filho = (id, qtd, status = 'ativo') => ({
    id, nome: id, status, missoes: dias.slice(0, qtd).map((d) => missaoFeita(d)), diasAtivos: [],
  })
  const config = { ativa: true, modo: 'familia', familia: { texto: 'Noite da pizza', metaDias: 24 } }
  const todos = avaliarPremiacao({
    config, hojeISO: '2026-10-30', ehDiaElegivelPorFilho: (f, dia) => elegivel(f)(dia),
    filhos: [filho('a', 24), filho('b', 25), filho('c', 0, 'inativo')],
  })
  assert.equal(todos.atual.familia.atingiu, true)
  assert.equal(todos.atual.familia.filhosAtivos, 2)
  assert.equal(chaveCelebracao(config, periodo), 'constancia-familia-bimestral-2026-09')
  const umFalha = avaliarPremiacao({
    config, hojeISO: '2026-10-30', ehDiaElegivelPorFilho: (f, dia) => elegivel(f)(dia),
    filhos: [filho('a', 24), filho('b', 10)],
  })
  assert.equal(umFalha.atual.familia.atingiu, false)
  assert.equal(umFalha.atual.porFilho.a.atingiu, true)
  assert.equal(historicoDaAvaliacao(umFalha, '2026-10-30').length, 0)
})
