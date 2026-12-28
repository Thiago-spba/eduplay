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

test('montarResumo rico fica curto: no máximo 5 linhas, sem perder o essencial', () => {
  const missoes = Array.from({ length: 10 }, (_, i) => ({
    disciplina: ['matematica', 'portugues', 'ciencias', 'historia', 'geografia'][i % 5],
    dia: '2026-12-' + (14 + (i % 5)),
  }))
  const sessoes = missoes.map((m, i) => ({
    percentual: 60 + i * 3, notaPrimeiraTentativa: 1, tentativas: i % 3 ? 1 : 2,
    tempoSegundos: i < 2 ? 120 : 900,
    explicacao: 'Eu aprendi que fracoes equivalentes representam a mesma quantidade mesmo com numeros diferentes, por exemplo um meio e dois quartos sao iguais.',
    notaExplicacao: 8, perguntaExplique: 'O que sao fracoes equivalentes?',
  }))
  const linhas = montarResumo({
    nome: 'Onze', periodo: { tipo: 'semanal' }, missoes, sessoes,
    progresso: { diasSeguidos: 4 },
    nomesDisciplina: { matematica: 'Matemática', portugues: 'Português', ciencias: 'Ciências', historia: 'História', geografia: 'Geografia' },
  })
  assert.ok(linhas.length <= 5, `resumo com ${linhas.length} linhas`)
  const texto = linhas.join('\n')
  assert.match(texto, /10 missões concluídas/) // desempenho
  assert.match(texto, /média das sessões avaliadas 73%/)
  assert.match(texto, /Atenção: 2 missões muito rápidas/) // onde precisa de atenção
  assert.match(texto, /Para conversar:/) // próximo passo
})

// ── Frequências independentes (diário + semanal juntos) ──
const { periodosDosResumos, normalizarFrequencias, periodoAnteriorDe } = require('./resumo')

test('migração: campo antigo vira só aquela frequência ligada', () => {
  assert.deepEqual(normalizarFrequencias({ resumoFrequencia: 'diario' }),
    { diario: true, semanal: false, mensal: false })
  assert.deepEqual(normalizarFrequencias({ resumoFrequencia: 'desligado' }),
    { diario: false, semanal: false, mensal: false })
  assert.deepEqual(normalizarFrequencias({}), { diario: false, semanal: true, mensal: false })
  assert.deepEqual(normalizarFrequencias(null), { diario: false, semanal: true, mensal: false })
  // Mapa novo manda, mesmo com campo antigo presente.
  assert.deepEqual(
    normalizarFrequencias({ resumoFrequencia: 'diario', resumoFrequencias: { diario: true, semanal: true } }),
    { diario: true, semanal: true, mensal: false })
})

test('diário + semanal juntos geram os dois na sexta, com reposição de cada um', () => {
  const sexta = new Date('2026-12-18T20:00:00-03:00')
  const ps = periodosDosResumos({ diario: true, semanal: true, mensal: false }, sexta,
    { desdeISO: '2026-12-14', ehFeriado: () => false })
  const chaves = ps.map(p => p.chave)
  assert.ok(chaves.includes('d-2026-12-18'), 'diário de sexta')
  assert.ok(chaves.includes('s-2026-12-14'), 'semanal da semana')
  assert.equal(new Set(chaves).size, chaves.length, 'sem duplicar chave')
})

test('ligar o semanal depois repõe as semanas recentes faltantes', () => {
  // Conta estava só em diário; na segunda 28/12 o semanal é ligado.
  const segunda = new Date('2026-12-28T20:00:00-03:00')
  const ps = periodosDosResumos({ diario: true, semanal: true, mensal: false }, segunda,
    { desdeISO: '2026-10-01', ehFeriado: (iso) => iso === '2026-12-25' })
  const semanais = ps.filter(p => p.tipo === 'semanal').map(p => p.chave)
  assert.deepEqual(semanais, ['s-2026-11-30', 's-2026-12-07', 's-2026-12-14', 's-2026-12-21'])
  assert.ok(ps.some(p => p.chave === 'd-2026-12-28'))
})

test('todos desligados não gera período nenhum', () => {
  assert.deepEqual(periodosDosResumos({ diario: false, semanal: false, mensal: false }, quinta,
    { desdeISO: '2026-10-01' }), [])
  assert.deepEqual(periodosDosResumos({ resumoFrequencia: 'desligado' }, quinta,
    { desdeISO: '2026-10-01' }), [])
})

test('resumo sem atividade não inventa progresso', () => {
  const linhas = montarResumo({
    nome: 'Onze', periodo: { tipo: 'diario' }, missoes: [], sessoes: [], progresso: { diasSeguidos: 5 },
  })
  assert.match(linhas[0], /não concluiu missões hoje/)
  assert.match(linhas.join('\n'), /Não há acertos nem temas/)
  assert.doesNotMatch(linhas.join('\n'), /média|acertos no quiz|Foi bem/)
  assert.ok(linhas.length <= 5)
})

test('semanal com temas, acertos, atenção e comparação — máximo 5 linhas', () => {
  const linhas = montarResumo({
    nome: 'Onze',
    periodo: { tipo: 'semanal', inicio: '2026-12-14', fim: '2026-12-18' },
    missoes: [
      { disciplina: 'matematica', dia: '2026-12-14', topicos: ['Frações equivalentes'] },
      { disciplina: 'matematica', dia: '2026-12-15', topicos: ['Frações equivalentes'] },
      { disciplina: 'historia', dia: '2026-12-16', topicos: ['Brasil Colônia'] },
    ],
    sessoes: [
      { disciplina: 'matematica', percentual: 40, acertos: 2, total: 5, topicos: ['Frações equivalentes'], tempoSegundos: 900, explicacao: 'Fração é parte do todo.', notaExplicacao: 6, perguntaExplique: 'O que é fração?' },
      { disciplina: 'matematica', percentual: 50, acertos: 3, total: 5, topicos: ['Frações equivalentes'], tempoSegundos: 900 },
      { disciplina: 'historia', percentual: 90, acertos: 9, total: 10, topicos: ['Brasil Colônia'], tempoSegundos: 900 },
    ],
    progresso: { diasSeguidos: 3 },
    nomesDisciplina: { matematica: 'Matemática', historia: 'História' },
    anterior: {
      missoes: [{ disciplina: 'matematica', dia: '2026-12-08' }],
      sessoes: [{ disciplina: 'matematica', percentual: 50 }],
    },
  })
  const texto = linhas.join('\n')
  assert.ok(linhas.length <= 5, `resumo com ${linhas.length} linhas`)
  assert.match(texto, /3 missões concluídas nesta semana/)
  assert.match(texto, /Matemática \(Frações equivalentes\): 2/)
  assert.match(texto, /acertos em 3 sessões avaliadas: 14 de 20/)
  assert.match(texto, /Foi bem em História \(90%\)/)
  assert.match(texto, /Precisa de atenção em Matemática \(45%/)
  assert.match(texto, /Comparando com semana passada: 3 missões \(antes: 1\)/)
})

test('comparação sem dado anterior não é inventada; período anterior calculado certo', () => {
  assert.deepEqual(periodoAnteriorDe({ tipo: 'semanal', inicio: '2026-12-14', fim: '2026-12-18' }),
    { tipo: 'semanal', inicio: '2026-12-07', fim: '2026-12-11' })
  assert.equal(periodoAnteriorDe({ tipo: 'diario', inicio: '2026-12-18', fim: '2026-12-18' }), null)
  const linhas = montarResumo({
    nome: 'Onze', periodo: { tipo: 'semanal' },
    missoes: [{ disciplina: 'ciencias', dia: '2026-12-15' }],
    sessoes: [{ disciplina: 'ciencias', percentual: 80 }],
    progresso: null, nomesDisciplina: { ciencias: 'Ciências' },
  })
  assert.doesNotMatch(linhas.join('\n'), /Comparando/)
})

test('veracidade: media nunca arredonda para cima', () => {
  const linhas = montarResumo({
    nome: 'Onze', periodo: { tipo: 'semanal' },
    missoes: [{ disciplina: 'matematica', dia: '2026-12-28', tema: 'Frações' }],
    sessoes: [{ disciplina: 'matematica', percentual: 69.9, acertos: 7, total: 10, tempoSegundos: 119 }],
    progresso: {}, nomesDisciplina: { matematica: 'Matemática' },
  })
  const tudo = linhas.join(' ')
  assert.match(tudo, /média das sessões avaliadas 69%/)
  assert.doesNotMatch(tudo, /70%|Foi bem/)
  assert.match(tudo, /~1 min/)
})
