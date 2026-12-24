const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  MAX_TOKENS_MENSAGEM_PAIS, MAX_TOKENS_ORIENTACAO_PAIS,
  montarPromptMensagemPais, SYSTEM_ORIENTACAO_PAIS,
} = require('./mensagemPais')

test('prompt da mensagem aos pais é curto e leva só os dados calculados', () => {
  const prompt = montarPromptMensagemPais({
    nome: 'Onze', serie: '6º ano', percentual: 80,
    totalMissoes: 25, diasAtivos: 12,
    titulo: 'Fracoes equivalentes', topicos: 'fracoes, equivalencia',
  })
  // Antes: 831 caracteres na mesma amostra. Trava para não voltar a crescer.
  assert.ok(prompt.length < 450, `prompt com ${prompt.length} caracteres`)
  assert.match(prompt, /Onze/)
  assert.match(prompt, /80%/)
  assert.match(prompt, /"mensagem"/)
  assert.match(prompt, /"perguntas"/)
  assert.match(prompt, /2 frases/)
})

test('sem atividade ainda, prompt não inventa desempenho', () => {
  const prompt = montarPromptMensagemPais({ nome: 'Onze', percentual: null })
  assert.match(prompt, /sem atividade concluída/)
  assert.ok(prompt.length < 450)
})

test('saídas limitadas: mensagem e orientação curtas', () => {
  assert.ok(MAX_TOKENS_MENSAGEM_PAIS <= 240)
  assert.ok(MAX_TOKENS_ORIENTACAO_PAIS <= 450)
  // Antes: 887 caracteres pedindo 3 a 6 parágrafos.
  assert.ok(SYSTEM_ORIENTACAO_PAIS.length < 400, `system com ${SYSTEM_ORIENTACAO_PAIS.length} caracteres`)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /1 parágrafo curto \+ 1 dica/)
  assert.doesNotMatch(SYSTEM_ORIENTACAO_PAIS, /3 e 6|3 a 6/)
})
