const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  MAX_TOKENS_MENSAGEM_PAIS, MAX_TOKENS_ORIENTACAO_PAIS,
  montarPromptMensagemPais, SYSTEM_ORIENTACAO_PAIS, montarContextoOrientacao,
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
  assert.equal(MAX_TOKENS_ORIENTACAO_PAIS, 220)
  // Antes: 887 caracteres pedindo 3 a 6 parágrafos.
  assert.ok(SYSTEM_ORIENTACAO_PAIS.length < 1100, `system com ${SYSTEM_ORIENTACAO_PAIS.length} caracteres`)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /exatamente 3 linhas/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /90 a 110 palavras/)
  assert.doesNotMatch(SYSTEM_ORIENTACAO_PAIS, /3 e 6|3 a 6/)
})

test('orientação: sem diagnóstico nem rótulo, aviso de profissional claro', () => {
  assert.match(SYSTEM_ORIENTACAO_PAIS, /Nunca diagnostique nem rotule/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /personalidade/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /comportamentos observáveis/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /indique escola ou profissional de saúde/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /CVV 188/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /sinais observáveis para conversar com a escola/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /sem inventar/)
  assert.match(SYSTEM_ORIENTACAO_PAIS, /incentivando o estudo sem culpa/)
})

test('contexto da orientação: só dado real saneado, sem inventar', () => {
  assert.equal(montarContextoOrientacao(undefined), '')
  assert.equal(montarContextoOrientacao({ total: 0 }), '')
  const ctx = montarContextoOrientacao({
    total: 146, sessoes: 40, mediaGeral: 81,
    forte: { disc: 'Ciências', media: 90, qtd: 10 },
    reforcar: { disc: 'Português', media: 65, qtd: 12 },
  })
  assert.match(ctx, /146 missões concluídas/)
  assert.match(ctx, /média geral de 81%/)
  assert.match(ctx, /ponto forte: Ciências \(90% em 10 sessões\)/)
  assert.match(ctx, /para reforçar: Português \(65% em 12 sessões\)/)
  // Número fora da faixa é cortado, texto estranho não entra cru.
  const estranho = montarContextoOrientacao({
    total: 999999999, sessoes: 2, mediaGeral: 500,
    forte: { disc: '<script>' + 'x'.repeat(100), media: -5, qtd: 2 },
  })
  assert.doesNotMatch(estranho, /<script>/)
  assert.match(estranho, /média geral de 100%/)
})
