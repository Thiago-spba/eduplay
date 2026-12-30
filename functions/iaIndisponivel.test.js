const test = require('node:test')
const assert = require('node:assert/strict')
const { iaIndisponivel } = require('./iaIndisponivel')
test('credito baixo da IA e indisponibilidade, sem expor o motivo', () => {
  assert.equal(iaIndisponivel(new Error('Your credit balance is too low to access the Anthropic API')), true)
  assert.equal(iaIndisponivel({ status: 529, message: 'overloaded' }), true)
  assert.equal(iaIndisponivel({ status: 429, message: 'rate limit' }), true)
})
test('defeito de qualidade nao e indisponibilidade', () => {
  assert.equal(iaIndisponivel(new Error('quiz com gabarito incoerente')), false)
})
