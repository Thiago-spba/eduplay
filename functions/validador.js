// Validador de coerencia das missoes geradas por IA.
//
// Duas camadas:
// 1. Estrutural (validarQuiz/problemaDoExtra): formato, gabarito na opcao 0,
//    opcoes distintas e sem equivalencia numerica. Ja existia no index.js.
// 2. Revisao de conteudo por IA (revisarMissaoIA): uma segunda chamada, no
//    MESMO modelo da geracao, auditando so quiz + quizReserva + atividade
//    extra (nao o resumo/podcast, para conter custo). Ela procura o que a
//    camada estrutural nao ve: pergunta com mais de uma alternativa
//    defensavel (ex.: "qual letra tem simetria?" sem dizer o eixo — D, C e B
//    tambem tem), gabarito que discorda da explicacao e "Ordem certa" cuja
//    ordem nao e a unica logica ou cujo feedback contradiz o gabarito.
//    Quando reprova, a revisora ja devolve a parte corrigida na mesma
//    chamada (sem regenerar a missao inteira). Correcao que nao passa na
//    camada estrutural e descartada; problema de quiz sem correcao valida
//    marca a missao para revisao humana (revisaoPendente) sem travar a
//    crianca; extra sem correcao valida e removido (a missao segue).

// Validacao do quiz gerado pela IA. O gabarito e verificavel: a IA escreve a
// resposta certa em "respostaCorreta", ela DEVE ser a opcao 0 e as 4 opcoes
// devem ser diferentes. O app embaralha as opcoes ao exibir para a crianca.
const normQuiz = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
function validarQuiz(quiz) {
  if (!Array.isArray(quiz) || !quiz.length) return false
  // Pergunta repetida no mesmo quiz (mesmo enunciado) não avalia habilidade
  // nova e entrega a resposta da primeira na segunda.
  const enunciados = quiz.map(q => normQuiz(q?.pergunta || ''))
  if (new Set(enunciados).size !== enunciados.length) return false
  return quiz.every(q => {
    if (!q || typeof q.pergunta !== 'string' || !q.pergunta.trim()) return false
    if (typeof q.explicacao !== 'string' || !q.explicacao.trim()) return false
    if (typeof q.respostaCorreta !== 'string' || !q.respostaCorreta.trim()) return false
    if (!Array.isArray(q.opcoes) || q.opcoes.length !== 4) return false
    if (!q.opcoes.every(o => typeof o === 'string' && o.trim())) return false
    if (q.correta !== 0) return false
    if (normQuiz(q.opcoes[0]) !== normQuiz(q.respostaCorreta)) return false
    if (new Set(q.opcoes.map(normQuiz)).size !== 4) return false
    // Duas opcoes numericamente equivalentes (ex.: 6 : 5 e 36 : 30, 1/2 e 0,5 e 50%)
    // deixam a pergunta com mais de uma resposta certa
    const canon = q.opcoes.map(valorCanonico).filter(v => v !== null)
    return new Set(canon).size === canon.length
  })
}
// Forma canonica de uma opcao puramente numerica: razao reduzida (a : b) ou
// valor decimal (fracao, decimal, porcentagem). Retorna null se nao for numerica.
function valorCanonico(opcao) {
  let s = String(opcao).toLowerCase().replace(/r\$/g, '').replace(/\s+/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '')
  s = s.replace(',', '.')
  let m
  const gcd = (a, b) => (b ? gcd(b, a % b) : a)
  if ((m = s.match(/^(\d+):(\d+)$/))) {
    const a = Number(m[1]), b = Number(m[2]), g = gcd(a, b) || 1
    return `r${a / g}:${b / g}`
  }
  if ((m = s.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/)) && Number(m[2]) !== 0) return `v${(Number(m[1]) / Number(m[2])).toFixed(6)}`
  if ((m = s.match(/^(-?\d+(?:\.\d+)?)%$/))) return `v${(Number(m[1]) / 100).toFixed(6)}`
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return `v${Number(s).toFixed(6)}`
  return null
}


// Qualidade mínima do quiz (vitrine e missão do teste): o prompt já pede
// pergunta que faz pensar, mas sem trava a IA às vezes entrega definição
// decorada com explicação de uma linha — o pai testa, acha fácil e não
// assina. Trava determinística e conservadora: só barra quando o problema
// se repete (2+ das 3 perguntas), para não gastar regeneração à toa nem
// punir uma pergunta de vocabulário isolada, que pode ser legítima.
const PERGUNTA_DEFINICAO_DECORADA = /^(qual e a (definicao|significado) de|o que significa|como se chama|qual e o nome d[eo]|defina)\b/
function problemaQualidadeQuiz(quiz) {
  if (!Array.isArray(quiz) || !quiz.length) return null
  const decoradas = quiz.filter(q => PERGUNTA_DEFINICAO_DECORADA.test(normQuiz(q?.pergunta))).length
  if (decoradas >= 2) return `quiz de definicao decorada (${decoradas} perguntas)`
  // Explicação é o ensinamento do feedback: "É isso." não corrige ninguém.
  const explicacoesCurtas = quiz.filter(q => String(q?.explicacao || '').trim().length < 35).length
  if (explicacoesCurtas >= 2) return `explicacoes do quiz curtas demais (${explicacoesCurtas} perguntas)`
  return null
}

// ── "Ache o erro": conferência determinística ─────────────────────────
// Caso real (23/12/2026, demo 9º ano): os 4 passos estavam TODOS corretos
// (soma de PA), o gabarito marcava um passo certo como errado
// e a explicação admitia que estava tudo certo — a criança era punida por
// uma atividade sem erro para achar. A revisora por IA aprovou, então a
// camada estrutural precisa barrar o que dá para conferir sem IA:
// explicação que admite "tudo certo", passoCorreto igual ao passo errado
// ou com o mesmo resultado, e conta errada num passo fora do gabarito.

// Avalia uma expressão aritmética simples (+ - * / ^ parênteses, decimal
// com vírgula) sem eval. Retorna null se não for só aritmética.
function avaliarExpressao(expr) {
  let s = String(expr).trim().toLowerCase()
    .replace(/[×x]/g, '*').replace(/÷/g, '/')
    .replace(/(\d)\s*:\s*(\d)/g, '$1/$2')
    .replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2')
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
  if (!s || !/\d/.test(s) || !/^[\d.+\-*/()^%]+$/.test(s)) return null
  let i = 0
  const peek = () => s[i]
  function primario() {
    if (peek() === '(') {
      i++
      const v = soma()
      if (peek() !== ')') throw new Error('parentese')
      i++
      return v
    }
    const m = s.slice(i).match(/^\d+(?:\.\d+)?/)
    if (!m) throw new Error('numero')
    i += m[0].length
    let v = Number(m[0])
    if (peek() === '%') { i++; v /= 100 }
    return v
  }
  function potencia() {
    let v = primario()
    if (peek() === '^') { i++; v = Math.pow(v, unario()) }
    return v
  }
  function unario() {
    if (peek() === '-') { i++; return -unario() }
    if (peek() === '+') { i++; return unario() }
    return potencia()
  }
  function produto() {
    let v = unario()
    while (peek() === '*' || peek() === '/') {
      const op = s[i++]
      const d = unario()
      if (op === '/' && d === 0) throw new Error('divisao por zero')
      v = op === '*' ? v * d : v / d
    }
    return v
  }
  function soma() {
    let v = produto()
    while (peek() === '+' || peek() === '-') {
      const op = s[i++]
      v = op === '+' ? v + produto() : v - produto()
    }
    return v
  }
  try {
    const v = soma()
    return i === s.length && Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

// Valores dos trechos aritméticos de um passo ("S = 9*(3+27)/2 = 135"
// vira [135, 135]; "Somar 4 + 6 + 8 = 18" vira [18, 18]).
function valoresDoPasso(passo) {
  return String(passo || '').split('=').map((trecho) => {
    // Rótulo puro ("a1", "an", "r", "S") não é valor: sem isso, "a1 = 3"
    // viraria a igualdade falsa 1 = 3 e barraria atividade boa.
    if (/^[a-zà-ÿ]+\d*$/i.test(trecho.trim())) return null
    const limpo = trecho.trim()
      .replace(/^[a-zà-ÿ\s]+(?=[\d(])/i, '') // "Somar 4+6" -> "4+6"
      .replace(/[a-zà-ÿ²³]+$/i, '') // unidade no fim: "135 cm" -> "135"
      .trim()
    return avaliarExpressao(limpo)
  }).filter((v) => v !== null)
}
// true = conta internamente errada; false = conta conferida e certa;
// null = não dá para conferir (passo conceitual, sem igualdade numérica)
function inconsistenciaAritmetica(passo) {
  const valores = valoresDoPasso(passo)
  if (valores.length < 2) return null
  return valores.some((v, k) => k > 0
    && Math.abs(v - valores[k - 1]) > 1e-6 * Math.max(1, Math.abs(v), Math.abs(valores[k - 1])))
}
function valorFinalDoPasso(passo) {
  const valores = valoresDoPasso(passo)
  return valores.length ? valores[valores.length - 1] : null
}
// Explicação que admite que não há erro contradiz o gabarito da atividade
function explicacaoAdmiteSemErro(explicacao) {
  const t = normQuiz(explicacao)
  return /(todos os passos|os 4 passos|os quatro passos|todas as etapas).{0,25}(corret|cert)/.test(t)
    || /nao ha (nenhum )?erro/.test(t)
    || /nenhum passo (esta )?errado/.test(t)
    || /(esta|estao) tudo (certo|correto)/.test(t)
    || /tudo (esta|estao) (certo|correto)/.test(t)
    || /na verdade,? (o passo|esta|estao|todos)/.test(t) && /(corret|cert)/.test(t)
}

function problemaDoExtra(e) {
  if (!e || typeof e !== 'object') return 'sem extra'
  const txt = (v, min = 2) => typeof v === 'string' && v.trim().length >= min
  if (e.tipo === 'pares') {
    if (!Array.isArray(e.pares) || e.pares.length !== 4) return 'pares precisa de 4 itens'
    if (!e.pares.every(p => txt(p?.conceito) && txt(p?.explicacao, 5))) return 'par vazio'
    if (new Set(e.pares.map(p => normQuiz(p.conceito))).size !== 4) return 'conceitos repetidos'
    if (new Set(e.pares.map(p => normQuiz(p.explicacao))).size !== 4) return 'explicacoes repetidas'
    return null
  }
  if (e.tipo === 'fakenews') {
    if (!Array.isArray(e.afirmacoes) || e.afirmacoes.length !== 4) return 'fakenews precisa de 4 afirmacoes'
    if (!e.afirmacoes.every(a => txt(a?.texto, 10) && typeof a?.verdadeira === 'boolean' && txt(a?.explicacao, 5))) return 'afirmacao invalida'
    const v = e.afirmacoes.filter(a => a.verdadeira).length
    if (v === 0 || v === 4) return 'fakenews sem mistura de verdadeiras e falsas'
    return null
  }
  if (e.tipo === 'ordem') {
    if (!Array.isArray(e.itens) || e.itens.length !== 4 || !e.itens.every(i => txt(i))) return 'ordem precisa de 4 itens'
    if (new Set(e.itens.map(normQuiz)).size !== 4) return 'itens repetidos'
    if (!txt(e.explicacao, 10)) return 'ordem sem explicacao'
    return null
  }
  if (e.tipo === 'erro') {
    if (!txt(e.enunciado, 5) || !Array.isArray(e.passos) || e.passos.length !== 4 || !e.passos.every(p => txt(p))) return 'erro precisa de enunciado e 4 passos'
    if (!Number.isInteger(e.passoErrado) || e.passoErrado < 0 || e.passoErrado > 3) return 'passoErrado invalido'
    if (!txt(e.explicacao, 10)) return 'erro sem explicacao'
    if (new Set(e.passos.map(normQuiz)).size !== 4) return 'passos repetidos'
    // O passo errado reescrito do jeito certo: obriga quem gera a dizer
    // qual é o erro. Igual ao passo marcado = não há erro plantado.
    if (!txt(e.passoCorreto)) return 'erro sem passoCorreto'
    if (normQuiz(e.passoCorreto) === normQuiz(e.passos[e.passoErrado])) return 'passoCorreto igual ao passo errado (sem erro plantado)'
    if (explicacaoAdmiteSemErro(e.explicacao)) return 'explicacao admite que esta tudo certo, mas o gabarito marca um passo errado'
    // Conta errada fora do passo marcado = mais de um passo errado
    for (let k = 0; k < 4; k++) {
      if (k !== e.passoErrado && inconsistenciaAritmetica(e.passos[k]) === true) {
        return `passo ${k + 1} (fora do gabarito) tem conta errada`
      }
    }
    if (inconsistenciaAritmetica(e.passoCorreto) === true) return 'passoCorreto com conta errada'
    // Passo marcado com a conta certa e o "correto" chegando ao mesmo
    // resultado: o erro não existe ou não é visível para o aluno.
    const resultadoErrado = valorFinalDoPasso(e.passos[e.passoErrado])
    const resultadoCorreto = valorFinalDoPasso(e.passoCorreto)
    if (resultadoErrado !== null && resultadoCorreto !== null
      && inconsistenciaAritmetica(e.passos[e.passoErrado]) === false
      && Math.abs(resultadoErrado - resultadoCorreto) <= 1e-6 * Math.max(1, Math.abs(resultadoCorreto))) {
      return 'passo marcado chega ao mesmo resultado do passoCorreto (sem erro plantado)'
    }
    return null
  }
  return 'tipo de extra desconhecido'
}

// ── Revisao de conteudo por IA ──────────────────────────────────────────
const MODELO_REVISAO = 'claude-haiku-4-5-20251001' // mesmo modelo da geracao

function montarPromptRevisao(missao) {
  const at = missao?.atividades || {}
  const partes = {}
  if (Array.isArray(at.quiz)) partes.quiz = at.quiz
  if (Array.isArray(at.quizReserva)) partes.quizReserva = at.quizReserva
  if (at.extra) partes.extra = at.extra
  if (!Object.keys(partes).length) return null
  return `Voce e um revisor pedagogico rigoroso do EduPlay (alunos de 11 a 14 anos). Audite as atividades abaixo, geradas por IA. A opcao 0 do quiz e o gabarito; na "ordem", os itens ja estao na ordem considerada correta.

REPROVE um item se:
- Quiz: mais de uma alternativa pode ser defendida como certa; alternativa absurda que qualquer aluno elimina sem saber o conteudo (fato de outro assunto, valor impossivel no contexto) tambem reprova — troque pelo erro comum de quem entendeu pela metade; (falta condicao no enunciado, ex.: eixo, base de calculo, unidade, "na vertical/horizontal"); a alternativa do gabarito esta errada; a explicacao discorda do gabarito ou ensina algo errado; duas opcoes dizem a mesma coisa com palavras diferentes.
- Ordem certa: a ordem nao e a UNICA logica (dois itens poderiam trocar de lugar sem erro), um passo depende de outro que vem depois, ou a explicacao/feedback contradiz a ordem do gabarito.
- Pares/fakenews: conceito ligado a explicacao errada ou ambigua, afirmacao marcada verdadeira sendo falsa (ou o contrario).
- Ache o erro (extra tipo "erro") — AUDITORIA OBRIGATORIA PASSO A PASSO: primeiro resolva o enunciado do zero, por conta propria. Depois classifique CADA um dos 4 passos como certo ou errado, recalculando cada conta e conferindo cada fato, sem confiar no "passoErrado" nem na "explicacao". So aprove se EXATAMENTE UM passo estiver errado, esse passo for o do indice "passoErrado", o "passoCorreto" for a versao certa dele (diferente do passo errado) e a "explicacao" apontar somente esse erro. REPROVE se: nenhum passo estiver errado (atividade sem erro para achar — ja aconteceu: soma de PA com os 4 passos certos e gabarito marcando passo certo); mais de um passo estiver errado; o passo errado for outro; ou a explicacao admitir que esta tudo certo, disser que nao ha erro ou contradizer o gabarito de qualquer forma.

Se reprovar, devolva a CORRECAO completa do item, no mesmo formato e tamanho, sobre o mesmo conteudo, sem o problema. No quiz corrigido: "correta": 0, opcao 0 igual a "respostaCorreta", 4 opcoes distintas de tamanho parecido, explicacao coerente com o gabarito. Na ordem corrigida: exatamente 4 itens na ordem correta e explicacao que concorda com ela. No "ache o erro" corrigido: enunciado, exatamente 4 passos com APENAS UM errado (plante um erro claro: um numero, sinal, operacao ou fato trocado), "passoErrado" com o indice dele, "passoCorreto" com esse passo reescrito do jeito certo e "explicacao" apontando so esse erro, sem citar o numero do passo e sem dizer que esta tudo certo. Se nao souber corrigir com certeza, use "correcao": null.
Nao reprove por estilo, dificuldade ou gosto — so por erro, ambiguidade ou contradicao real. Na duvida entre aprovar e reprovar um quiz, reprove: pergunta ambigua pune quem estudou. Na duvida sobre o "ache o erro" ter exatamente um passo errado, reprove tambem: atividade sem erro pune quem acertou tudo.

Responda APENAS este JSON, sem markdown:
{"problemas": [{"parte": "quiz" | "quizReserva" | "extra", "indice": numero do item no quiz/quizReserva (omitir no extra), "motivo": "curto e concreto", "correcao": item corrigido completo ou null}]}
Sem problemas: {"problemas": []}

ATIVIDADES:
${JSON.stringify(partes)}`
}

// Le a resposta da revisora; qualquer formato inesperado vira lista vazia
// com erro sinalizado (quem chama decide nao travar a missao).
function interpretarRevisao(texto) {
  try {
    const json = JSON.parse(String(texto).substring(String(texto).indexOf('{'), String(texto).lastIndexOf('}') + 1))
    if (!Array.isArray(json.problemas)) return { problemas: [], erro: 'resposta sem lista de problemas' }
    const problemas = json.problemas.filter(p => p && ['quiz', 'quizReserva', 'extra'].includes(p.parte)
      && typeof p.motivo === 'string' && p.motivo.trim())
    return { problemas, erro: null }
  } catch {
    return { problemas: [], erro: 'resposta da revisora nao e JSON valido' }
  }
}

// A mini-aula "como fazer" nao pode entregar a resposta: citar 2+ itens da
// ordem (ou 2+ conceitos dos pares) revela a sequencia/ligacao.
function comoFazerEntregaResposta(extra) {
  if (!extra || typeof extra.comoFazer !== 'string') return false
  const dica = normQuiz(extra.comoFazer)
  const cita = (lista) => lista.filter(i => typeof i === 'string' && normQuiz(i).length >= 4 && dica.includes(normQuiz(i))).length
  if (extra.tipo === 'ordem' && Array.isArray(extra.itens)) return cita(extra.itens) >= 2
  if (extra.tipo === 'pares' && Array.isArray(extra.pares)) return cita(extra.pares.map(p => p?.conceito)) >= 2
  return false
}

// Correcao de quiz so entra se o quiz INTEIRO continuar passando nas travas
// de qualidade (definicao decorada, explicacao curta, gabarito entregue pelo
// tamanho) e sem repetir enunciado de outra pergunta da missao. Sem isto a
// revisora podia "corrigir" uma pergunta criando outra fraca/repetida, que
// nao passava por nenhuma trava depois (a missao paga nao e revalidada).
function correcaoQuizAceitavel(missao, parte, indice, correcao) {
  const at = missao?.atividades || {}
  const lista = at[parte]
  if (!Array.isArray(lista)) return false
  const novaLista = lista.map((q, i) => (i === indice ? correcao : q))
  if (!validarQuiz(novaLista)) return false
  if (problemaQualidadeQuiz(novaLista)) return false
  const entregaPeloTamanho = novaLista.filter(q => {
    const certa = String(q.opcoes[0]).trim().length
    const maiorErrada = Math.max(...q.opcoes.slice(1).map(o => String(o).trim().length))
    return certa >= 25 && certa > maiorErrada * 1.4
  }).length
  if (entregaPeloTamanho >= 2) return false
  const outraParte = parte === 'quiz' ? at.quizReserva : at.quiz
  if (Array.isArray(outraParte)
    && outraParte.some(q => normQuiz(q?.pergunta || '') === normQuiz(correcao.pergunta))) return false
  return true
}

// Aplica as correcoes da revisora. Retorna { aplicadas, pendentes }:
// pendentes sao motivos de quiz/quizReserva que continuam na missao e
// precisam de revisao humana. Extra reprovado sem correcao valida e
// removido (a missao continua valida sem ele).
function aplicarCorrecoes(missao, problemas) {
  const at = missao?.atividades || {}
  let aplicadas = 0
  const pendentes = []
  for (const p of problemas) {
    if (p.parte === 'extra') {
      const c = p.correcao
      if (c && at.extra && c.tipo === at.extra.tipo && !problemaDoExtra(c)) {
        // A correcao substitui o conteudo; do extra antigo so fica a
        // instrucao curta. O comoFazer antigo NAO e herdado: ele foi escrito
        // para os itens antigos e pode entregar a resposta dos novos.
        const novo = { ...c }
        if (!novo.instrucao && at.extra.instrucao) novo.instrucao = at.extra.instrucao
        if (comoFazerEntregaResposta(novo)) delete novo.comoFazer
        at.extra = novo
        aplicadas++
      } else if (at.extra) {
        delete at.extra
        aplicadas++
      }
      continue
    }
    const lista = at[p.parte]
    const i = p.indice
    if (!Array.isArray(lista) || !Number.isInteger(i) || i < 0 || i >= lista.length) {
      pendentes.push(`${p.parte}: ${p.motivo}`)
      continue
    }
    if (p.correcao && correcaoQuizAceitavel(missao, p.parte, i, p.correcao)) {
      lista[i] = p.correcao
      aplicadas++
    } else {
      pendentes.push(`${p.parte}[${i}]: ${p.motivo}`)
    }
  }
  return { aplicadas, pendentes }
}

// Uma chamada de revisao por missao. Nunca lanca: falha da revisora nao
// pode derrubar a geracao — marca revisaoPendente e a missao segue.
async function revisarMissaoIA(client, missao, origem = 'revisao') {
  const prompt = montarPromptRevisao(missao)
  if (!prompt) return { status: 'sem_atividades', aplicadas: 0, pendentes: [] }
  let texto
  try {
    const msg = await client.messages.create({
      model: MODELO_REVISAO, max_tokens: 2000, temperature: 0,
      messages: [{ role: 'user', content: prompt }],
    })
    texto = msg.content?.[0]?.text || ''
  } catch (err) {
    console.warn(`[${origem}] revisao de conteudo falhou: ${err.message}`)
    missao.revisaoPendente = { motivos: ['revisao automatica nao realizada (falha na chamada)'], em: new Date().toISOString() }
    return { status: 'nao_realizada', aplicadas: 0, pendentes: missao.revisaoPendente.motivos }
  }
  const { problemas, erro } = interpretarRevisao(texto)
  if (erro) {
    console.warn(`[${origem}] revisao de conteudo ilegivel: ${erro}`)
    missao.revisaoPendente = { motivos: ['revisao automatica ilegivel'], em: new Date().toISOString() }
    return { status: 'nao_realizada', aplicadas: 0, pendentes: missao.revisaoPendente.motivos }
  }
  if (!problemas.length) return { status: 'aprovada', aplicadas: 0, pendentes: [] }
  const { aplicadas, pendentes } = aplicarCorrecoes(missao, problemas)
  if (pendentes.length) {
    missao.revisaoPendente = { motivos: pendentes.slice(0, 5), em: new Date().toISOString() }
  }
  console.warn(`[${origem}] revisao de conteudo: ${problemas.length} problema(s), ${aplicadas} correcao(oes) aplicada(s), ${pendentes.length} pendente(s)`)
  return { status: pendentes.length ? 'pendente' : 'corrigida', aplicadas, pendentes }
}

module.exports = {
  normQuiz, validarQuiz, valorCanonico, problemaDoExtra, problemaQualidadeQuiz,
  inconsistenciaAritmetica, explicacaoAdmiteSemErro,
  montarPromptRevisao, interpretarRevisao, aplicarCorrecoes, revisarMissaoIA,
  comoFazerEntregaResposta,
  MODELO_REVISAO,
}
