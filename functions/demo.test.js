// Testes da missão demonstração (amostra grátis): prompt calibrado por
// série + bimestre e validação da mini-missão completa.
// Rodar: node --test functions/demo.test.js
const { test } = require('node:test')
const assert = require('node:assert')
const { MAX_TOKENS_DEMO, montarPromptDemo, problemaDaMissaoDemo, chaveAmostraDemo } = require('./demo')

const base = {
  disciplinaNome: 'Matemática',
  serie: '9ano',
  serieNome: '9º ano',
  bimestre: '3bimestre',
  bimestreNome: '3º Bimestre',
  tema: 'Conteúdo do 9º ano - 3º Bimestre',
  curriculo: 'Estatística e probabilidade: média, moda, mediana, gráficos, eventos',
  modeloExtra: '"extra": {"tipo": "erro"}',
}

test('prompt leva série, bimestre e currículo escolhidos à geração', () => {
  const prompt = montarPromptDemo(base)
  assert.match(prompt, /aluno do 9º ano, disciplina Matemática, 3º Bimestre/)
  assert.match(prompt, /Currículo do bimestre \(9º ano - 3º Bimestre\): Estatística e probabilidade/)
  // Calibragem do 9º ano e base permitida do 3º bimestre
  assert.match(prompt, /mais abstração/)
  assert.match(prompt, /1º e do 2º bimestre desta série/)
})

test('prompt do 6º ano/1º bimestre calibra diferente (nem fácil, nem impossível)', () => {
  const prompt = montarPromptDemo({
    ...base, serie: '6ano', serieNome: '6º ano', bimestre: '1bimestre', bimestreNome: '1º Bimestre',
  })
  assert.match(prompt, /frases curtas, exemplos do cotidiano/)
  assert.match(prompt, /sem presumir conteúdo deste ano ainda não dado/)
  assert.doesNotMatch(prompt, /mais abstração/)
})

test('prompt pede a mini-missão completa e dificuldade de verdade', () => {
  const prompt = montarPromptDemo(base)
  for (const parte of ['"resumo"', '"topicos"', '"quiz"', '"extra"', '"explique"', '"pontosChave"']) {
    assert.ok(prompt.includes(parte), `prompt sem ${parte}`)
  }
  assert.match(prompt, /nada de pergunta de definição decorada nem distrator absurdo/)
  assert.match(prompt, /habilidades diferentes e sobem de nível/)
  assert.match(prompt, /Ensinar antes de cobrar/)
  // Teto de saída da amostra bem abaixo da missão completa (12 mil)
  assert.ok(MAX_TOKENS_DEMO <= 3000)
})

const pergunta = (n) => ({
  pergunta: `Pergunta ${n} sobre o tema?`,
  explicacao: `Explicação completa da pergunta ${n}, resolvendo passo a passo.`,
  respostaCorreta: `Certa ${n}`,
  opcoes: [`Certa ${n}`, `Errada ${n}a`, `Errada ${n}b`, `Errada ${n}c`],
  correta: 0,
})

const missaoBoa = () => ({
  titulo: 'O Mistério das Médias',
  perguntaCentral: 'Por que a média pode enganar?',
  resumo:
    'Imagine as notas da turma numa prova difícil da escola. A média soma tudo e divide pela quantidade de alunos da turma. Ela mostra um valor central, mas esconde os extremos da turma.\n\n' +
    'A mediana é o valor do meio quando os números estão em ordem crescente. Com cinco notas ordenadas, a terceira é a mediana do grupo. Ela resiste melhor a um valor muito alto ou baixo.\n\n' +
    'A moda é o valor que mais se repete no conjunto de dados. Num grupo de idades, a idade mais comum é a moda. Juntas, as três medidas contam histórias diferentes dos dados.',
  topicos: ['Média', 'Mediana', 'Moda'],
  atividades: {
    quiz: [pergunta(1), pergunta(2), pergunta(3)],
    extra: {
      tipo: 'erro',
      instrucao: 'Ache o passo errado',
      enunciado: 'Calcular a média de 4, 6 e 8',
      passos: ['Somar 4 + 6 + 8 = 18', 'Contar os valores: são 3', 'Dividir 18 por 3', 'A média é 9'],
      passoErrado: 3,
      passoCorreto: 'A média é 6',
      explicacao: '18 dividido por 3 é 6, não 9.',
    },
    explique: {
      pergunta: 'Explique com suas palavras por que a média pode enganar.',
      pontosChave: ['a média esconde valores extremos', 'a mediana mostra o valor do meio'],
    },
  },
})

test('mini-missão completa e válida passa', () => {
  assert.strictEqual(problemaDaMissaoDemo(missaoBoa()), null)
})

test('sem leitura, sem atividade ou sem explique, a amostra não entra', () => {
  const semLeitura = missaoBoa(); semLeitura.resumo = 'Texto curto.'
  assert.match(problemaDaMissaoDemo(semLeitura), /leitura curta/)

  const semExtra = missaoBoa(); delete semExtra.atividades.extra
  assert.match(problemaDaMissaoDemo(semExtra), /atividade invalida/)

  const extraRuim = missaoBoa(); extraRuim.atividades.extra.passoErrado = 9
  assert.match(problemaDaMissaoDemo(extraRuim), /atividade invalida/)

  const semExplique = missaoBoa(); delete semExplique.atividades.explique
  assert.match(problemaDaMissaoDemo(semExplique), /sem explique/)

  const semPontos = missaoBoa(); semPontos.atividades.explique.pontosChave = ['só uma']
  assert.match(problemaDaMissaoDemo(semPontos), /pontos-chave/)
})

test('quiz inválido ou que entrega o gabarito pelo tamanho é barrado', () => {
  const quizCurto = missaoBoa(); quizCurto.atividades.quiz = quizCurto.atividades.quiz.slice(0, 2)
  assert.match(problemaDaMissaoDemo(quizCurto), /quiz invalido/)

  const entrega = missaoBoa()
  entrega.atividades.quiz = entrega.atividades.quiz.map((q) => ({
    ...q,
    respostaCorreta: 'Uma resposta certa bem mais longa que todas as outras opções juntas',
    opcoes: ['Uma resposta certa bem mais longa que todas as outras opções juntas', 'Não', 'Talvez', 'Nunca'],
  }))
  assert.match(problemaDaMissaoDemo(entrega), /mais longa/)
})


test('amostra guardada é uma por série + bimestre + disciplina', () => {
  assert.strictEqual(
    chaveAmostraDemo({ serie: '7ano', bimestre: '2bimestre', disciplina: 'matematica' }),
    '7ano_2bimestre_matematica',
  )
  assert.notStrictEqual(
    chaveAmostraDemo({ serie: '7ano', bimestre: '2bimestre', disciplina: 'matematica' }),
    chaveAmostraDemo({ serie: '7ano', bimestre: '3bimestre', disciplina: 'matematica' }),
  )
})

test('bloco de calibragem é o mesmo para demo e missão do teste', () => {
  const { blocoCalibragem } = require('./demo')
  const bloco = blocoCalibragem({ serie: '8ano', serieNome: '8º ano', bimestre: '2bimestre' })
  assert.match(bloco, /causa e consequência/)
  assert.match(bloco, /conteúdo do 1º bimestre desta série/)
  assert.match(bloco, /nada de pergunta de definição decorada nem distrator absurdo/)
  assert.match(bloco, /erros comuns de quem entendeu pela metade/)
  assert.match(bloco, /habilidades diferentes e sobem de nível/)
})

test('quiz de definição decorada ou explicação de uma linha não entra na amostra', () => {
  const decorada = missaoBoa()
  decorada.atividades.quiz[0] = { ...decorada.atividades.quiz[0], pergunta: 'O que significa média aritmética?' }
  decorada.atividades.quiz[1] = { ...decorada.atividades.quiz[1], pergunta: 'Como se chama o valor do meio?' }
  assert.match(problemaDaMissaoDemo(decorada), /definicao decorada/)

  // Uma pergunta de vocabulário isolada não derruba a amostra
  const umaSo = missaoBoa()
  umaSo.atividades.quiz[0] = { ...umaSo.atividades.quiz[0], pergunta: 'O que significa média aritmética?' }
  assert.strictEqual(problemaDaMissaoDemo(umaSo), null)

  const curta = missaoBoa()
  curta.atividades.quiz = curta.atividades.quiz.map((q) => ({ ...q, explicacao: 'É isso.' }))
  assert.match(problemaDaMissaoDemo(curta), /explicacoes do quiz curtas/)

  const tituloLongo = missaoBoa()
  tituloLongo.titulo = 'Um título enorme que vira parágrafo e ninguém lê na abertura da missão inteira'
  assert.match(problemaDaMissaoDemo(tituloLongo), /titulo longo/)
})
