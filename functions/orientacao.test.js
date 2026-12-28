const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  prepararHistoricoOrientacao, detectarRiscoImediato,
  RESPOSTA_RISCO_IMEDIATO, agregarContextoOrientacao,
  montarContextoOrientacaoServidor, validarRespostaOrientacao,
} = require('./orientacao')

test('orientação: 4ª pergunta mantém pares completos começando em user', () => {
  const msgs = []
  for (let i = 1; i <= 3; i++) {
    msgs.push({ role: 'user', content: `pergunta ${i}` })
    msgs.push({ role: 'assistant', content: `resposta ${i}` })
  }
  msgs.push({ role: 'user', content: 'pergunta 4' })
  const h = prepararHistoricoOrientacao(msgs)
  assert.equal(h.length, 7)
  assert.equal(h[0].role, 'user')
  assert.equal(h[6].content, 'pergunta 4')
  h.forEach((m, i) => assert.equal(m.role, i % 2 === 0 ? 'user' : 'assistant'))
})

test('orientação: histórico longo/malformado não começa em assistant', () => {
  const msgs = [{ role: 'assistant', content: 'erro antigo' }]
  for (let i = 1; i <= 6; i++) {
    msgs.push({ role: 'user', content: `p${i}` })
    msgs.push({ role: 'assistant', content: `r${i}` })
  }
  msgs.push({ role: 'user', content: 'atual' })
  const h = prepararHistoricoOrientacao(msgs)
  assert.equal(h[0].role, 'user')
  assert.equal(h.at(-1).content, 'atual')
  assert.equal(prepararHistoricoOrientacao([{ role: 'assistant', content: 'x' }]), null)
  assert.equal(prepararHistoricoOrientacao([{ role: 'user', content: '' }]), null)
})

test('orientação: risco imediato tem resposta fixa com CVV 188 e emergência', () => {
  assert.equal(detectarRiscoImediato('Meu filho disse que quer se matar'), true)
  assert.equal(detectarRiscoImediato('Ele está se cortando'), true)
  assert.equal(detectarRiscoImediato('Como criar rotina de estudos?'), false)
  assert.match(RESPOSTA_RISCO_IMEDIATO, /188 \(CVV/)
  assert.match(RESPOSTA_RISCO_IMEDIATO, /190/)
  assert.match(RESPOSTA_RISCO_IMEDIATO, /192/)
  assert.match(RESPOSTA_RISCO_IMEDIATO, /Disque 100/)
  assert.match(RESPOSTA_RISCO_IMEDIATO, /não faz diagnóstico/)
})

test('orientação: uma matéria só não é forte e reforçar; sessões contam', () => {
  const ctx = agregarContextoOrientacao({
    totalMissoes: 3,
    sessoes: [
      { disciplina: 'matematica', percentual: 80 },
      { disciplina: 'Matemática', percentual: 100 },
      { disciplina: 'inventada', percentual: 10 },
      { disciplina: 'historia', percentual: undefined },
    ],
  })
  assert.equal(ctx.sessoes, 2)
  assert.equal(ctx.mediaGeral, 90)
  assert.deepEqual(ctx.forte, { disc: 'Matemática', media: 90, qtd: 2 })
  assert.equal(ctx.reforcar, null)
  const texto = montarContextoOrientacaoServidor(ctx)
  assert.match(texto, /2 sessões avaliadas/)
  assert.doesNotMatch(texto, /undefined|para reforçar/)
})

test('orientação: sem sessões não inventa média', () => {
  const ctx = agregarContextoOrientacao({ totalMissoes: 2, sessoes: [] })
  assert.equal(ctx.mediaGeral, null)
  assert.doesNotMatch(montarContextoOrientacaoServidor(ctx), /undefined|%/)
})

test('orientação: resposta exige 3 linhas e 90–110 palavras', () => {
  const linha = (prefixo, n) => `${prefixo} ${Array.from({ length: n }, (_, i) => `palavra${i}`).join(' ')}`
  const boa = [linha('O que dá para ver:', 28), linha('Faça hoje:', 30), linha('Observe:', 28)].join('\n')
  assert.equal(validarRespostaOrientacao(boa, 'end_turn').ok, true)
  assert.equal(validarRespostaOrientacao(boa, 'max_tokens').ok, false)
  assert.equal(validarRespostaOrientacao('O que dá para ver: pouco\nFaça hoje: pouco\nObserve: pouco', 'end_turn').ok, false)
  assert.equal(validarRespostaOrientacao(`${boa}\nquarta linha`, 'end_turn').ok, false)
})
