const { test } = require('node:test')
const assert = require('node:assert')
const {
  validarQuiz, problemaDoExtra, montarPromptRevisao,
  interpretarRevisao, aplicarCorrecoes, revisarMissaoIA,
} = require('./validador')

const perguntaBoa = {
  pergunta: 'Um retângulo que não é quadrado tem quantos eixos de simetria?',
  explicacao: 'Ele dobra ao meio na vertical e na horizontal: são 2 eixos.',
  respostaCorreta: '2 eixos',
  opcoes: ['2 eixos', '4 eixos', '1 eixo', 'Nenhum eixo'],
  correta: 0,
}
// Caso real (23/12/2026): D, C e B também têm simetria (eixo horizontal)
const perguntaAmbigua = {
  pergunta: 'Qual destas letras tem simetria de reflexão?',
  explicacao: 'A letra A dobra ao meio na vertical e as metades coincidem.',
  respostaCorreta: 'A',
  opcoes: ['A', 'D', 'C', 'B'],
  correta: 0,
}
const perguntaCorrigida = {
  pergunta: 'Qual destas letras tem simetria de reflexão com eixo vertical?',
  explicacao: 'Só a letra A dobra ao meio na vertical e as metades coincidem.',
  respostaCorreta: 'A',
  opcoes: ['A', 'F', 'G', 'J'],
  correta: 0,
}
// Caso real: gabarito manda desenhar antes do eixo, feedback diz o contrário
const ordemContraditoria = {
  tipo: 'ordem',
  instrucao: 'Coloque na ordem certa',
  itens: ['Desenhar metade da figura', 'Identificar o eixo', 'Conferir as distâncias', 'Dobrar ao meio'],
  explicacao: 'Primeiro o eixo, depois a dobra para conferir.',
}
const ordemCorrigida = {
  tipo: 'ordem',
  instrucao: 'Coloque na ordem certa',
  itens: ['Identificar o eixo', 'Desenhar metade da figura', 'Dobrar ao meio', 'Conferir as distâncias'],
  explicacao: 'Primeiro o eixo, depois desenha a metade, dobra e confere.',
}
const missao = () => ({
  titulo: 'Simetria',
  atividades: {
    quiz: [perguntaAmbigua, perguntaBoa, perguntaBoa],
    extra: { ...ordemContraditoria },
  },
})

test('estrutural: pergunta ambígua passa no formato (por isso precisa da revisão)', () => {
  assert.equal(validarQuiz([perguntaAmbigua]), true)
  assert.equal(validarQuiz([perguntaBoa]), true)
  assert.equal(validarQuiz([{ ...perguntaBoa, correta: 1 }]), false)
})

test('estrutural: ordem sem explicação é reprovada', () => {
  assert.equal(problemaDoExtra(ordemContraditoria), null)
  assert.match(problemaDoExtra({ ...ordemContraditoria, explicacao: '' }), /explicacao/)
})

test('prompt de revisão só leva atividades, não resumo/podcast', () => {
  const m = { ...missao(), resumo: 'TEXTO_SECRETO_RESUMO', roteiroPodcast: 'TEXTO_SECRETO_PODCAST' }
  const prompt = montarPromptRevisao(m)
  assert.ok(prompt.includes('simetria de reflexão'))
  assert.ok(!prompt.includes('TEXTO_SECRETO'))
  assert.equal(montarPromptRevisao({ atividades: {} }), null)
})

test('interpretarRevisao: JSON válido, lixo e itens malformados', () => {
  const ok = interpretarRevisao('{"problemas":[{"parte":"quiz","indice":0,"motivo":"ambígua","correcao":null}]}')
  assert.equal(ok.problemas.length, 1)
  assert.equal(ok.erro, null)
  assert.ok(interpretarRevisao('não é json').erro)
  assert.ok(interpretarRevisao('{"outra":1}').erro)
  const filtrado = interpretarRevisao('{"problemas":[{"parte":"resumo","motivo":"x"},{"parte":"quiz","motivo":""}]}')
  assert.equal(filtrado.problemas.length, 0)
})

test('aplicarCorrecoes: corrige quiz ambíguo e ordem contraditória', () => {
  const m = missao()
  const { aplicadas, pendentes } = aplicarCorrecoes(m, [
    { parte: 'quiz', indice: 0, motivo: 'D, C e B também têm simetria horizontal', correcao: perguntaCorrigida },
    { parte: 'extra', motivo: 'feedback contradiz o gabarito', correcao: ordemCorrigida },
  ])
  assert.equal(aplicadas, 2)
  assert.deepEqual(pendentes, [])
  assert.equal(m.atividades.quiz[0].pergunta, perguntaCorrigida.pergunta)
  assert.equal(m.atividades.extra.itens[0], 'Identificar o eixo')
})

test('aplicarCorrecoes: correção inválida vira pendente, sem trocar a pergunta', () => {
  const m = missao()
  const { aplicadas, pendentes } = aplicarCorrecoes(m, [
    { parte: 'quiz', indice: 0, motivo: 'ambígua', correcao: { ...perguntaCorrigida, correta: 2 } },
    { parte: 'quiz', indice: 1, motivo: 'sem correção', correcao: null },
    { parte: 'quiz', indice: 99, motivo: 'índice fora', correcao: perguntaCorrigida },
  ])
  assert.equal(aplicadas, 0)
  assert.equal(pendentes.length, 3)
  assert.equal(m.atividades.quiz[0].pergunta, perguntaAmbigua.pergunta)
})

test('aplicarCorrecoes: extra sem correção válida é removido, missão segue', () => {
  const m = missao()
  const { aplicadas, pendentes } = aplicarCorrecoes(m, [
    { parte: 'extra', motivo: 'ordem discutível', correcao: null },
  ])
  assert.equal(aplicadas, 1)
  assert.deepEqual(pendentes, [])
  assert.equal(m.atividades.extra, undefined)
})

const clienteFalso = (texto) => ({
  messages: { create: async () => ({ content: [{ text: texto }] }) },
})

test('revisarMissaoIA: aprovada não marca nada', async () => {
  const m = missao()
  const r = await revisarMissaoIA(clienteFalso('{"problemas":[]}'), m, 'teste')
  assert.equal(r.status, 'aprovada')
  assert.equal(m.revisaoPendente, undefined)
})

test('revisarMissaoIA: corrige na mesma chamada', async () => {
  const m = missao()
  const resposta = JSON.stringify({ problemas: [
    { parte: 'quiz', indice: 0, motivo: 'ambígua', correcao: perguntaCorrigida },
  ] })
  const r = await revisarMissaoIA(clienteFalso(resposta), m, 'teste')
  assert.equal(r.status, 'corrigida')
  assert.equal(m.atividades.quiz[0].opcoes[1], 'F')
  assert.equal(m.revisaoPendente, undefined)
})

test('revisarMissaoIA: problema sem correção marca revisão pendente', async () => {
  const m = missao()
  const resposta = JSON.stringify({ problemas: [
    { parte: 'quiz', indice: 0, motivo: 'D, C e B também têm simetria', correcao: null },
  ] })
  const r = await revisarMissaoIA(clienteFalso(resposta), m, 'teste')
  assert.equal(r.status, 'pendente')
  assert.match(m.revisaoPendente.motivos[0], /quiz\[0\]/)
})

test('revisarMissaoIA: falha da chamada não derruba a missão', async () => {
  const m = missao()
  const clienteQuebrado = { messages: { create: async () => { throw new Error('rede') } } }
  const r = await revisarMissaoIA(clienteQuebrado, m, 'teste')
  assert.equal(r.status, 'nao_realizada')
  assert.ok(m.revisaoPendente.motivos.length)
  const r2 = await revisarMissaoIA(clienteFalso('lixo'), missao(), 'teste')
  assert.equal(r2.status, 'nao_realizada')
})
