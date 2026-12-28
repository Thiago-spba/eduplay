// Missão demonstração (amostra grátis): mini-missão com o começo de cada
// parte do produto — leitura curta, quiz, atividade variada e "explique
// com suas palavras" (os vídeos do tema vêm depois, na tela final).
//
// A dificuldade é a da série + bimestre escolhidos pelo visitante: o
// conteúdo sai do currículo daquele bimestre (CURRICULO, no index.js) e o
// prompt calibra vocabulário, abstração e distratores por série. O Thiago
// testou a demo antiga (só quiz, sem leitura) e achou MUITO FÁCIL: pergunta
// de definição decorada, com distrator absurdo, não prova o produto nem
// respeita quem já estuda aquele conteúdo na escola.
//
// Custo contido: uma chamada de geração com teto de saída pequeno
// (MAX_TOKENS_DEMO) + a mesma revisão de coerência das missões pagas.
// Amostra guardada é reutilizada sem nova IA. Geração nova (primeira de
// uma combinação ou mini-missão com e-mail) respeita 5/IP/dia e 100/dia
// no index.js; a gerada com e-mail é 1 por e-mail, para sempre.

const { validarQuiz, problemaDoExtra, problemaQualidadeQuiz } = require('./validador')

// Teto de saída da geração da demo. A mini-missão inteira (leitura de
// ~100 palavras + 3 perguntas + atividade + explique) cabe com folga;
// o teto existe para um visitante sem cadastro nunca custar uma missão
// completa (que usa 12 mil tokens de saída).
const MAX_TOKENS_DEMO = 3000

// Calibragem por série: o que muda de verdade entre o 6º e o 9º ano é
// vocabulário, abstração e o tipo de raciocínio cobrado — não só o tema.
const CALIBRAGEM_SERIE = {
  '6ano': 'aluno de 11-12 anos, primeiro ano dos Anos Finais: frases curtas, exemplos do cotidiano, um conceito por vez; cobre aplicação direta do que a leitura ensinou, com números/situações novas',
  '7ano': 'aluno de 12-13 anos: frases um pouco mais longas, já conecta dois conceitos do tema; cobre aplicação e comparação simples',
  '8ano': 'aluno de 13-14 anos: vocabulário da disciplina sem simplificar demais, relações de causa e consequência; cobre análise de situações e justificativa',
  '9ano': 'aluno de 14-15 anos, último ano do Fundamental: mais abstração, conexões entre conceitos e leitura de situações-problema; cobre análise, previsão e justificativa, no rigor de quem se prepara para o ensino médio',
}

// O bimestre escolhido define o conteúdo E a base que pode ser cobrada:
// pode usar o que os bimestres anteriores da mesma série já ensinaram,
// nunca conteúdo de bimestre seguinte nem de série acima.
const CALIBRAGEM_BIMESTRE = {
  '1bimestre': 'começo do ano letivo: apresente o tema a partir da base da série anterior, sem presumir conteúdo deste ano ainda não dado',
  '2bimestre': 'pode cobrar, como base, o conteúdo do 1º bimestre desta série; o foco é o conteúdo do 2º bimestre',
  '3bimestre': 'pode cobrar, como base, o conteúdo do 1º e do 2º bimestre desta série; o foco é o conteúdo do 3º bimestre',
  '4bimestre': 'fim do ano: pode cobrar, como base, os bimestres anteriores desta série e pedir conexões entre eles; o foco é o conteúdo do 4º bimestre',
}

// Bloco de nível compartilhado: a missão do teste (manual e automática)
// usa a MESMA calibragem da amostra. Antes só a demo tinha: a criança
// provava uma amostra no nível certo e, ao entrar no teste, recebia
// missão calibrada só por "11-14 anos" — mais fácil ou fora do bimestre.
function blocoCalibragem({ serie, serieNome, bimestre }) {
  return `NÍVEL (obrigatório — dificuldade de verdade para a faixa, nem fácil nem impossível):
- Série (${serieNome}): ${CALIBRAGEM_SERIE[serie] || CALIBRAGEM_SERIE['6ano']}.
- Bimestre: ${CALIBRAGEM_BIMESTRE[bimestre] || CALIBRAGEM_BIMESTRE['1bimestre']}. Nunca cobre conteúdo de bimestre seguinte nem de série acima.
- nada de pergunta de definição decorada nem distrator absurdo que qualquer um elimina (ex.: "o que significa...", "como se chama..."): as alternativas erradas são os erros comuns de quem entendeu pela metade. Um aluno mediano do ${serieNome} que leu a leitura com atenção deve precisar pensar — acertar tudo sem esforço significa que ficou fácil demais; não acertar nada, que passou do nível da série.
- As perguntas do quiz avaliam habilidades diferentes e sobem de nível: a 1ª aplica o conceito, a 2ª compara ou interpreta uma situação, a 3ª exige analisar, prever ou justificar. Use números, exemplos e situações DIFERENTES dos da leitura.
- A explicação de cada pergunta ensina: resolve a certa e, quando houver um erro comum, diz por que ele não serve.`
}

const contaPalavras = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length

// Prompt da mini-missão. `modeloExtra` é o formato da atividade variada
// sorteada (MODELOS_EXTRA, no index.js) — o mesmo das missões pagas, para
// a amostra mostrar a atividade de verdade, não uma imitação.
function montarPromptDemo({ disciplinaNome, serie, serieNome, bimestre, bimestreNome, tema, curriculo, modeloExtra }) {
  return `Crie uma mini-missão demonstração do EduPlay para um aluno do ${serieNome}, disciplina ${disciplinaNome}, ${bimestreNome}.
Tema: ${tema}
Currículo do bimestre (${serieNome} - ${bimestreNome}): ${curriculo}

É uma amostra do produto real, não um joguinho.
${blocoCalibragem({ serie, serieNome, bimestre })}
- Ensinar antes de cobrar: tudo que o quiz, a atividade e o "explique" cobram precisa estar ensinado na leitura, com um exemplo. Conceito que não é cobrado não entra na leitura.

Responda APENAS JSON puro, sem markdown:
{
  "titulo": "título investigativo curto, com o tema evidente (max 50 chars)",
  "perguntaCentral": "pergunta intrigante que a mini-missão ajuda a responder (max 100 chars)",
  "resumo": "leitura curta que ENSINA o conteúdo: 3 blocos separados por linha em branco (\\\\n\\\\n), cada bloco com UM conceito, 2 ou 3 frases simples e um exemplo concreto; 80 a 120 palavras no total; comece pelo contexto (onde isso aparece na vida do aluno), depois o conceito e como se faz",
  "topicos": ["conceito 1 (max 40 chars)", "conceito 2", "conceito 3"],
  "atividades": {
    "quiz": [
      {"pergunta": "...", "explicacao": "resolva e explique a resposta certa em 1 ou 2 frases", "respostaCorreta": "texto EXATO da certa", "opcoes": ["repita respostaCorreta", "erro plausível", "erro plausível", "erro plausível"], "correta": 0},
      {"pergunta": "...", "explicacao": "...", "respostaCorreta": "...", "opcoes": ["repita respostaCorreta", "...", "...", "..."], "correta": 0},
      {"pergunta": "...", "explicacao": "...", "respostaCorreta": "...", "opcoes": ["repita respostaCorreta", "...", "...", "..."], "correta": 0}
    ],
    ${modeloExtra},
    "explique": {"pergunta": "pergunta aberta para o aluno responder com as próprias palavras em 1 ou 2 frases (max 110 chars)", "pontosChave": ["ideia essencial 1 que uma boa resposta deve conter", "ideia essencial 2"]}
  }
}

REGRAS: exatamente 3 perguntas, factualmente corretas e adequadas à série e ao bimestre; enunciado completo, sem ambiguidade (escreva a condição que decide, ex.: eixo vertical, base do cálculo); 4 opções distintas, de tamanho parecido, sem equivalentes; explicação coerente com o gabarito; linguagem simples, sem infantilizar.`
}

// A amostra só entra se TODAS as partes vierem válidas: é a vitrine do
// produto, e parte faltando (sem leitura, sem atividade, sem explique)
// volta a ser o quiz solto de antes. Quem chama tenta de novo e, se
// persistir, libera a reserva — o visitante não perde a demonstração.
function problemaDaMissaoDemo(m) {
  if (!m || typeof m !== 'object') return 'missao vazia'
  if (!m.titulo || !m.perguntaCentral) return 'sem titulo ou perguntaCentral'
  // Título/pergunta central são a abertura que desperta curiosidade:
  // longos demais viram parágrafo e a criança nem lê (prompt pede 50/100).
  if (String(m.titulo).length > 70) return 'titulo longo demais'
  if (String(m.perguntaCentral).length > 140) return 'perguntaCentral longa demais'
  if (typeof m.resumo !== 'string' || contaPalavras(m.resumo) < 50) return 'leitura curta demais'
  if (contaPalavras(m.resumo) > 170) return `leitura longa demais (${contaPalavras(m.resumo)} palavras)`
  if (!Array.isArray(m.topicos) || m.topicos.filter(t => typeof t === 'string' && t.trim()).length < 3) return 'sem topicos'
  const quiz = m.atividades?.quiz
  if (!Array.isArray(quiz) || quiz.length !== 3 || !validarQuiz(quiz)) return 'quiz invalido'
  const pq = problemaQualidadeQuiz(quiz)
  if (pq) return pq
  // Resposta certa muito mais longa que as erradas entrega o gabarito pelo tamanho
  const entregaPeloTamanho = quiz.filter(q => {
    const certa = String(q.opcoes[0]).trim().length
    const maiorErrada = Math.max(...q.opcoes.slice(1).map(o => String(o).trim().length))
    return certa >= 25 && certa > maiorErrada * 1.4
  }).length
  if (entregaPeloTamanho >= 2) return 'resposta certa bem mais longa que as erradas'
  const pe = problemaDoExtra(m.atividades?.extra)
  if (pe) return `atividade invalida: ${pe}`
  const ex = m.atividades?.explique
  if (!ex || typeof ex.pergunta !== 'string' || ex.pergunta.trim().length < 10) return 'sem explique'
  if (!Array.isArray(ex.pontosChave) || ex.pontosChave.filter(p => typeof p === 'string' && p.trim()).length < 2) {
    return 'explique sem pontos-chave'
  }
  return null
}

// Uma amostra guardada por combinação: depois da primeira geração, quem
// pedir a mesma série + bimestre + disciplina recebe esta, sem nova IA.
function chaveAmostraDemo({ serie, bimestre, disciplina }) {
  return `${serie}_${bimestre}_${disciplina}`
}

module.exports = { MAX_TOKENS_DEMO, CALIBRAGEM_SERIE, CALIBRAGEM_BIMESTRE, blocoCalibragem, montarPromptDemo, problemaDaMissaoDemo, chaveAmostraDemo }
