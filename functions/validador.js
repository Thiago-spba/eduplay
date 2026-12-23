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
  return Array.isArray(quiz) && quiz.length > 0 && quiz.every(q => {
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
- Quiz: mais de uma alternativa pode ser defendida como certa (falta condicao no enunciado, ex.: eixo, base de calculo, unidade, "na vertical/horizontal"); a alternativa do gabarito esta errada; a explicacao discorda do gabarito ou ensina algo errado; duas opcoes dizem a mesma coisa com palavras diferentes.
- Ordem certa: a ordem nao e a UNICA logica (dois itens poderiam trocar de lugar sem erro), um passo depende de outro que vem depois, ou a explicacao/feedback contradiz a ordem do gabarito.
- Pares/fakenews/erro: conceito ligado a explicacao errada ou ambigua, afirmacao marcada verdadeira sendo falsa (ou o contrario), ou mais de um passo errado / passo marcado errado estando certo.

Se reprovar, devolva a CORRECAO completa do item, no mesmo formato e tamanho, sobre o mesmo conteudo, sem o problema. No quiz corrigido: "correta": 0, opcao 0 igual a "respostaCorreta", 4 opcoes distintas de tamanho parecido, explicacao coerente com o gabarito. Na ordem corrigida: exatamente 4 itens na ordem correta e explicacao que concorda com ela. Se nao souber corrigir com certeza, use "correcao": null.
Nao reprove por estilo, dificuldade ou gosto — so por erro, ambiguidade ou contradicao real. Na duvida entre aprovar e reprovar um quiz, reprove: pergunta ambigua pune quem estudou.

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
        at.extra = { ...at.extra, ...c }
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
    if (p.correcao && validarQuiz([p.correcao])) {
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
  normQuiz, validarQuiz, valorCanonico, problemaDoExtra,
  montarPromptRevisao, interpretarRevisao, aplicarCorrecoes, revisarMissaoIA,
  MODELO_REVISAO,
}
