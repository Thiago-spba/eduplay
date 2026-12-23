const { test } = require('node:test')
const assert = require('node:assert')
const { escolherPontoFraco, temaRevisao, relatorioDiagnostico } = require('./pontosFracos')

test('ponto fraco é a disciplina de menor percentual médio da semana', () => {
  const pf = escolherPontoFraco([
    { disciplina: 'matematica', percentual: 40, topicos: ['Frações: parte de um todo'] },
    { disciplina: 'matematica', percentual: 60, topicos: ['Porcentagem: cálculo'] },
    { disciplina: 'portugues', percentual: 90, topicos: ['Verbos: tempos'] },
  ])
  assert.equal(pf.disciplina, 'matematica')
  assert.equal(pf.percentualMedio, 50)
  assert.equal(pf.geral, false)
  assert.deepEqual(pf.topicos, ['Frações', 'Porcentagem'])
  assert.match(temaRevisao(pf), /Revisão de Matemática focada em Frações, Porcentagem/)
})

test('sem ponto fraco (tudo acima de 70%) ou sem sessões: revisão geral leve', () => {
  const pf = escolherPontoFraco([{ disciplina: 'ciencias', percentual: 85, topicos: ['Células: estrutura'] }])
  assert.equal(pf.geral, true)
  assert.match(temaRevisao(pf), /Revisão geral leve de Ciências/)
  assert.equal(escolherPontoFraco([]).geral, true)
})

test('relatório do diagnóstico tem no máximo duas frases e sugere revisão', () => {
  const r = relatorioDiagnostico('Enzo Silva', [
    { disciplina: 'portugues', acertos: 2, total: 2 },
    { disciplina: 'matematica', acertos: 0, total: 2 },
    { disciplina: 'ciencias', acertos: 1, total: 2 },
  ])
  assert.equal(r.revisaoSugerida, true)
  assert.deepEqual(r.dificuldades, ['matematica', 'ciencias'])
  assert.ok(r.relatorio.split('.').filter(x => x.trim()).length <= 2, r.relatorio)
  assert.match(r.relatorio, /Enzo está bem em Português, mas mostrou dificuldade em Matemática e Ciências\./)
  assert.match(r.relatorio, /revisão na segunda-feira/)
})

test('diagnóstico todo bom não sugere revisão', () => {
  const r = relatorioDiagnostico('Maria', [
    { disciplina: 'matematica', acertos: 2, total: 2 },
    { disciplina: 'historia', acertos: 2, total: 2 },
  ])
  assert.equal(r.revisaoSugerida, false)
  assert.match(r.relatorio, /Nenhuma revisão extra/)
})
