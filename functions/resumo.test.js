const { test } = require('node:test')
const assert = require('node:assert/strict')
const { periodosDoResumo, montarResumo } = require('./resumo')

// Quinta 24/12/2026 (véspera de Natal): a semana atual ainda não fechou,
// mas as semanas de dezembro que faltaram entram como reposição.
const quinta = new Date('2026-12-24T15:00:00-03:00')

test('semanal repõe as semanas de dezembro perdidas', () => {
  const ps = periodosDoResumo('semanal', quinta, { desdeISO: '2026-10-01' })
  assert.deepEqual(ps.map(p => p.chave), ['s-2026-11-23', 's-2026-11-30', 's-2026-12-07', 's-2026-12-14'])
  assert.equal(ps[3].titulo, 'Resumo da semana 14/12 a 18/12')
})

test('semanal na sexta inclui a semana que fecha', () => {
  const sexta = new Date('2026-12-18T20:00:00-03:00')
  const ps = periodosDoResumo('semanal', sexta, { desdeISO: '2026-12-14' })
  assert.deepEqual(ps.map(p => p.chave), ['s-2026-12-14'])
})

test('sem data de cadastro, só o período mais recente (não inventa histórico)', () => {
  const ps = periodosDoResumo('semanal', quinta)
  assert.deepEqual(ps.map(p => p.chave), ['s-2026-12-14'])
})

test('reposição não passa do cadastro do responsável', () => {
  const ps = periodosDoResumo('semanal', quinta, { desdeISO: '2026-12-10' })
  assert.deepEqual(ps.map(p => p.chave), ['s-2026-12-07', 's-2026-12-14'])
})

test('diário pula fim de semana e feriado, com reposição', () => {
  const segunda = new Date('2026-12-28T20:00:00-03:00')
  const ps = periodosDoResumo('diario', segunda, {
    desdeISO: '2026-12-01',
    ehFeriado: (iso) => iso === '2026-12-25',
  })
  assert.deepEqual(ps.map(p => p.chave), ['d-2026-12-23', 'd-2026-12-24', 'd-2026-12-28'])
})

test('mensal repõe o mês anterior e só fecha no último dia', () => {
  const ps = periodosDoResumo('mensal', quinta, { desdeISO: '2026-10-01' })
  assert.deepEqual(ps.map(p => p.chave), ['m-2026-11'])
  const ultimoDia = new Date('2026-12-31T20:00:00-03:00')
  assert.deepEqual(
    periodosDoResumo('mensal', ultimoDia, { desdeISO: '2026-12-01' }).map(p => p.chave),
    ['m-2026-12'],
  )
})

test('desligado não gera período', () => {
  assert.deepEqual(periodosDoResumo('desligado', quinta, { desdeISO: '2026-10-01' }), [])
})

test('montarResumo sem missões explica, não fica vazio', () => {
  const linhas = montarResumo({
    nome: 'Onze',
    periodo: { tipo: 'semanal' },
    missoes: [], sessoes: [], progresso: null,
  })
  assert.ok(linhas.length >= 2)
  assert.match(linhas[0], /não concluiu missões nesta semana/)
})

test('montarResumo com missões traz conteúdo real', () => {
  const linhas = montarResumo({
    nome: 'Onze',
    periodo: { tipo: 'semanal' },
    missoes: [{ disciplina: 'matematica', dia: '2026-12-15' }, { disciplina: 'historia', dia: '2026-12-16' }],
    sessoes: [{ percentual: 80 }],
    progresso: { diasSeguidos: 3 },
    nomesDisciplina: { matematica: 'Matemática', historia: 'História' },
  })
  assert.match(linhas[0], /2 missões concluídas/)
  assert.ok(linhas.some(l => l.includes('Matemática: 1')))
  assert.ok(linhas.some(l => l.includes('80%')))
})
