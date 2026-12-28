const { test } = require('node:test')
const assert = require('node:assert')
const {
  validarQuiz, problemaDoExtra, montarPromptRevisao,
  interpretarRevisao, aplicarCorrecoes, revisarMissaoIA,
  inconsistenciaAritmetica, explicacaoAdmiteSemErro,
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
const perguntaBoa2 = {
  pergunta: 'Um quadrado tem quantos eixos de simetria?',
  explicacao: 'Ele dobra nas duas diagonais, na vertical e na horizontal: são 4 eixos.',
  respostaCorreta: '4 eixos',
  opcoes: ['4 eixos', '2 eixos', '1 eixo', 'Nenhum eixo'],
  correta: 0,
}
const missao = () => ({
  titulo: 'Simetria',
  atividades: {
    quiz: [perguntaAmbigua, perguntaBoa, perguntaBoa2],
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

// Caso real (23/12/2026, demo 9º ano, 4º bimestre, PA/PG): os 4 passos
// estavam TODOS corretos (soma de PA), o gabarito marcava um
// passo certo como errado e o feedback admitia que estava tudo certo,
// zerando a atividade de quem respondeu. Não pode passar de novo.
const acheErroSemErro = {
  tipo: 'erro',
  instrucao: 'Ache o passo errado',
  enunciado: 'Calcular a soma da PA 3, 6, 9, ..., 27',
  passos: [
    'a1 = 3 e a razão é r = 3',
    'O último termo é an = 27',
    'O número de termos é n = (27 - 3) / 3 + 1 = 9',
    'S = 9 * (3 + 27) / 2 = 135',
  ],
  passoErrado: 3,
  passoCorreto: 'S = 9 * (3 + 27) / 2 = 135',
  explicacao: 'Na verdade todos os passos estão corretos e a soma é 135.',
}
// Correção válida do mesmo caso: um erro plantado de verdade (189 no lugar
// de 135) e o passoCorreto com a conta certa.
const acheErroCorrigido = {
  ...acheErroSemErro,
  passos: [...acheErroSemErro.passos.slice(0, 3), 'S = 9 * (3 + 27) / 2 = 189'],
  passoCorreto: 'S = 9 * (3 + 27) / 2 = 135',
  explicacao: 'A conta dá 9 * 30 / 2 = 135, não 189.',
}

test('ache o erro sem erro plantado (caso real da PA) é barrado', () => {
  // passoCorreto igual ao passo marcado + explicação admitindo tudo certo
  assert.match(problemaDoExtra(acheErroSemErro), /passoCorreto igual|tudo certo/)
  // Mesmo disfarçando a explicação, o passoCorreto igual entrega
  assert.match(
    problemaDoExtra({ ...acheErroSemErro, explicacao: 'A soma foi calculada errado.' }),
    /passoCorreto igual/,
  )
  // Mesmo com passoCorreto reescrito, a explicação que admite barra
  assert.match(
    problemaDoExtra({ ...acheErroSemErro, passoCorreto: 'A soma S vale 135' }),
    /tudo certo/,
  )
  // Sem passoCorreto, também não entra (geração antiga/incompleta)
  const semPassoCorreto = { ...acheErroCorrigido }
  delete semPassoCorreto.passoCorreto
  assert.match(problemaDoExtra(semPassoCorreto), /passoCorreto/)
})

test('ache o erro com exatamente um erro plantado passa', () => {
  assert.equal(problemaDoExtra(acheErroCorrigido), null)
})

test('ache o erro: conta errada fora do gabarito é mais de um passo errado', () => {
  const doisErros = {
    ...acheErroCorrigido,
    passos: ['a1 = 3 e r = 6 - 3 = 4', ...acheErroCorrigido.passos.slice(1)],
  }
  assert.match(problemaDoExtra(doisErros), /fora do gabarito/)
  // Passo marcado com conta certa chegando ao mesmo resultado do correto
  const mesmoResultado = {
    ...acheErroCorrigido,
    passos: [...acheErroCorrigido.passos.slice(0, 3), 'S = 9 * 30 / 2 = 135'],
    passoCorreto: 'S = 135',
    explicacao: 'A soma foi calculada errado.',
  }
  assert.match(problemaDoExtra(mesmoResultado), /mesmo resultado/)
})

test('aritmética dos passos: confere igualdade, ignora passo conceitual', () => {
  assert.equal(inconsistenciaAritmetica('S = 9 * (3 + 27) / 2 = 135'), false)
  assert.equal(inconsistenciaAritmetica('S = 9 * (3 + 27) / 2 = 189'), true)
  assert.equal(inconsistenciaAritmetica('Somar 4 + 6 + 8 = 18'), false)
  assert.equal(inconsistenciaAritmetica('O último termo é an = 27'), null)
  assert.equal(inconsistenciaAritmetica('Dividir 18 por 3'), null)
  assert.equal(explicacaoAdmiteSemErro('Todos os passos estão corretos.'), true)
  assert.equal(explicacaoAdmiteSemErro('Não há erro na conta.'), true)
  assert.equal(explicacaoAdmiteSemErro('Os outros passos estão certos; o erro é a soma.'), false)
})

test('revisora é obrigada a recalcular o ache o erro passo a passo', () => {
  const prompt = montarPromptRevisao({ atividades: { quiz: [perguntaBoa], extra: acheErroSemErro } })
  assert.match(prompt, /AUDITORIA OBRIGATORIA PASSO A PASSO/)
  assert.match(prompt, /EXATAMENTE UM passo estiver errado/)
  assert.match(prompt, /nenhum passo estiver errado/)
  assert.match(prompt, /passoCorreto/)
})

test('aplicarCorrecoes: correção do ache o erro sem erro plantado entra', () => {
  const m = { atividades: { quiz: [perguntaBoa], extra: { ...acheErroSemErro } } }
  const { aplicadas, pendentes } = aplicarCorrecoes(m, [
    { parte: 'extra', motivo: 'nenhum passo errado', correcao: acheErroCorrigido },
  ])
  assert.equal(aplicadas, 1)
  assert.deepEqual(pendentes, [])
  assert.equal(m.atividades.extra.passos[3], 'S = 9 * (3 + 27) / 2 = 189')
  // Correção que continua sem erro plantado não entra: extra é removido
  const m2 = { atividades: { quiz: [perguntaBoa], extra: { ...acheErroSemErro } } }
  aplicarCorrecoes(m2, [
    { parte: 'extra', motivo: 'nenhum passo errado', correcao: acheErroSemErro },
  ])
  assert.equal(m2.atividades.extra, undefined)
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

test('estrutural: pergunta repetida no mesmo quiz é reprovada', () => {
  assert.equal(validarQuiz([perguntaBoa, perguntaBoa, perguntaCorrigida]), false)
  assert.equal(validarQuiz([perguntaBoa, perguntaCorrigida]), true)
})

test('aplicarCorrecoes: correção que vira definição decorada não entra (vira pendente)', () => {
  const boa = (n) => ({
    pergunta: `Situação ${n}: o que acontece se dobrar a figura?`,
    explicacao: 'Explicação completa, resolvendo passo a passo o raciocínio.',
    respostaCorreta: 'A', opcoes: ['A', 'B', 'C', 'D'], correta: 0,
  })
  const decorada = (p) => ({ ...boa(9), pergunta: p })
  const m = { atividades: { quiz: [boa(1), boa(2), boa(3)] } }
  const { aplicadas, pendentes } = aplicarCorrecoes(m, [
    { parte: 'quiz', indice: 0, motivo: 'ambígua', correcao: decorada('O que significa simetria?') },
    { parte: 'quiz', indice: 1, motivo: 'ambígua', correcao: decorada('Como se chama o eixo?') },
  ])
  // A primeira entra (uma de vocabulário isolada é tolerada); a segunda
  // criaria quiz de definição decorada e fica pendente para revisão humana.
  assert.equal(aplicadas, 1)
  assert.equal(pendentes.length, 1)
  assert.equal(m.atividades.quiz[1].pergunta, boa(2).pergunta)
})

test('aplicarCorrecoes: correção repetindo outra pergunta não entra', () => {
  const m = missao()
  const { aplicadas, pendentes } = aplicarCorrecoes(m, [
    { parte: 'quiz', indice: 0, motivo: 'ambígua', correcao: { ...perguntaBoa } },
  ])
  assert.equal(aplicadas, 0)
  assert.equal(pendentes.length, 1)
})

test('aplicarCorrecoes: extra corrigido não herda comoFazer que entrega a resposta', () => {
  const m = {
    atividades: {
      quiz: [perguntaBoa],
      extra: {
        ...ordemContraditoria,
        comoFazer: 'Primeiro Identificar o eixo, depois Dobrar ao meio para conferir.',
      },
    },
  }
  const { aplicadas } = aplicarCorrecoes(m, [
    { parte: 'extra', motivo: 'feedback contradiz o gabarito', correcao: ordemCorrigida },
  ])
  assert.equal(aplicadas, 1)
  assert.equal(m.atividades.extra.comoFazer, undefined)
  assert.equal(m.atividades.extra.instrucao, 'Coloque na ordem certa')
})
