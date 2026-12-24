const { test } = require('node:test')
const assert = require('node:assert/strict')
const { montarGabarito } = require('./diagnostico')

const perguntas = [
  { disciplina: 'matematica', pergunta: '2+2?', opcoes: ['3', '4', '5', '6'], correta: 1, explicacao: '2+2=4.' },
  { disciplina: 'historia', pergunta: 'Independência?', opcoes: ['1822', '1889', '1500', '1930'], correta: 0 },
]

test('gabarito guarda resposta dada, certa e se acertou', () => {
  const g = montarGabarito(perguntas, [1, 2])
  assert.equal(g.length, 2)
  assert.deepEqual(
    g.map(q => [q.respostaDada, q.correta, q.acertou]),
    [[1, 1, true], [2, 0, false]],
  )
  assert.equal(g[0].opcoes[g[0].respostaDada], '4')
  assert.equal(g[1].opcoes[g[1].correta], '1822')
  assert.equal(g[0].explicacao, '2+2=4.')
  assert.equal('explicacao' in g[1], false)
})

test('gabarito sem dados não inventa', () => {
  assert.deepEqual(montarGabarito(null, null), [])
  assert.deepEqual(montarGabarito([], []), [])
})
