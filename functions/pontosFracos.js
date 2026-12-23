// Revisão de sexta e diagnóstico: lógica pura, sem Firestore/IA.
// As sessões salvas (quizSessions) guardam disciplina, tópicos e
// percentual por missão — não guardam qual pergunta foi errada. Então
// o ponto fraco é a disciplina/tópico com menor percentual da semana.

const DISCIPLINAS = ['matematica', 'portugues', 'ciencias', 'historia', 'geografia']
const NOMES_DISCIPLINA = {
  matematica: 'Matemática', portugues: 'Português', ciencias: 'Ciências',
  historia: 'História', geografia: 'Geografia',
}

// Nome curto do tópico: "Frações: parte de um todo" -> "Frações".
const nomeTopico = (t) => String(t || '').split(':')[0].trim().slice(0, 80)

/**
 * Escolhe o ponto fraco da semana a partir das sessões concluídas
 * (segunda a quinta, para a revisão de sexta; quem chama filtra a data).
 * Retorna { disciplina, topicos, percentualMedio, geral } — geral=true
 * quando não há ponto fraco claro (tudo acima de 70% ou sem sessões):
 * aí a revisão é geral e leve, dos temas da semana.
 */
function escolherPontoFraco(sessoes) {
  const validas = (Array.isArray(sessoes) ? sessoes : [])
    .filter(s => s && DISCIPLINAS.includes(s.disciplina) &&
      Number.isFinite(Number(s.percentual)))
  if (!validas.length) {
    return { disciplina: 'matematica', topicos: [], percentualMedio: null, geral: true }
  }
  const porDisciplina = {}
  for (const s of validas) {
    const d = porDisciplina[s.disciplina] =
      porDisciplina[s.disciplina] || { soma: 0, n: 0, topicos: [] }
    d.soma += Number(s.percentual)
    d.n++
    for (const t of Array.isArray(s.topicos) ? s.topicos : []) {
      const nome = nomeTopico(t)
      if (nome && !d.topicos.includes(nome)) d.topicos.push(nome)
    }
  }
  const ordenadas = Object.entries(porDisciplina)
    .map(([disciplina, d]) => ({
      disciplina, media: d.soma / d.n, topicos: d.topicos.slice(0, 3),
    }))
    .sort((a, b) => a.media - b.media)
  const pior = ordenadas[0]
  return {
    disciplina: pior.disciplina,
    topicos: pior.topicos,
    percentualMedio: Math.round(pior.media),
    geral: pior.media >= 70,
  }
}

// Tema da missão de revisão (vai no prompt; o validador continua valendo).
function temaRevisao(pontoFraco, disciplinaNome) {
  const nome = disciplinaNome || NOMES_DISCIPLINA[pontoFraco.disciplina] || pontoFraco.disciplina
  const topicos = (pontoFraco.topicos || []).filter(Boolean)
  if (pontoFraco.geral || !topicos.length) {
    return `Revisão geral leve de ${nome}: retome os temas estudados nesta semana com exemplos novos e nível um pouco mais fácil, para consolidar`
  }
  return `Revisão de ${nome} focada em ${topicos.join(', ')}: retome esses temas com exemplos novos, passo a passo, no nível da série`
}

/**
 * Relatório do diagnóstico: no máximo DUAS frases, como o Thiago pediu.
 * resultados: [{ disciplina, acertos, total }] — determinístico, sem IA
 * (custo zero e sem inventar: só lê os números da avaliação).
 */
function relatorioDiagnostico(nome, resultados) {
  const validos = (Array.isArray(resultados) ? resultados : [])
    .filter(r => r && DISCIPLINAS.includes(r.disciplina) && Number(r.total) > 0)
  const primeiroNome = String(nome || 'Seu filho').trim().split(/\s+/)[0] || 'Seu filho'
  if (!validos.length) {
    return {
      relatorio: `${primeiroNome} ainda não concluiu a avaliação. Quando concluir, o relatório aparece aqui.`,
      fortes: [], dificuldades: [], revisaoSugerida: false,
    }
  }
  const comPct = validos.map(r => ({
    disciplina: r.disciplina,
    pct: Math.round((Number(r.acertos) / Number(r.total)) * 100),
  })).sort((a, b) => b.pct - a.pct)
  const fortes = comPct.filter(r => r.pct >= 70).map(r => r.disciplina)
  const dificuldades = [...comPct].reverse().filter(r => r.pct < 60).map(r => r.disciplina)
  const lista = (ds) => ds.map(d => NOMES_DISCIPLINA[d]).join(' e ')
  let frase1
  if (fortes.length && dificuldades.length) {
    frase1 = `${primeiroNome} está bem em ${lista(fortes.slice(0, 2))}, mas mostrou dificuldade em ${lista(dificuldades.slice(0, 2))}.`
  } else if (dificuldades.length) {
    frase1 = `${primeiroNome} mostrou dificuldade em ${lista(dificuldades.slice(0, 2))} nesta avaliação.`
  } else if (fortes.length) {
    frase1 = `${primeiroNome} foi bem na avaliação, com destaque para ${lista(fortes.slice(0, 2))}.`
  } else {
    frase1 = `${primeiroNome} está no caminho em todas as disciplinas, sem destaque nem dificuldade clara nesta avaliação.`
  }
  const revisaoSugerida = dificuldades.length > 0
  const frase2 = revisaoSugerida
    ? 'Sugerimos uma revisão na segunda-feira, junto das missões, focada nessas dificuldades.'
    : 'Nenhuma revisão extra é necessária agora; as missões da semana já mantêm o ritmo.'
  return { relatorio: `${frase1} ${frase2}`, fortes, dificuldades, revisaoSugerida }
}

module.exports = {
  DISCIPLINAS, NOMES_DISCIPLINA, escolherPontoFraco, temaRevisao, relatorioDiagnostico,
}
