// Resumo para os pais: períodos devidos (com reposição) e linhas do resumo.
// Lógica pura, sem Firestore, para poder testar. O agendamento e a gravação
// ficam em index.js (enviarResumos, todo dia às 20h America/Sao_Paulo).
//
// Reposição: antes, se a sexta-feira das 20h falhasse (deploy, erro, função
// fora do ar), o resumo daquela semana se perdia para sempre e o painel
// ficava só com semanas antigas, sem explicação. Agora cada execução pede
// os períodos recentes devidos — o atual e os anteriores ainda não gerados
// (a gravação confere a chave antes de criar, então não duplica).

const fmtDataSP = (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dataBR = (iso) => iso.split('-').reverse().slice(0, 2).join('/')
const somarDias = (iso, dias) => {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}
const diaSemana = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay() // 0 dom ... 6 sab

// Quantos períodos anteriores repomos numa execução (além do atual).
const REPOSICAO = { diario: 5, semanal: 4, mensal: 1 }

/**
 * Períodos de resumo devidos hoje para a frequência escolhida, do mais
 * antigo para o mais recente. `desdeISO` (cadastro do responsável) evita
 * gerar resumo de período anterior à conta existir.
 */
function periodosDoResumo(freq, agora = new Date(), { ehFeriado = () => false, desdeISO = null } = {}) {
  const hoje = fmtDataSP(agora)
  const periodos = []
  const util = (iso) => { const ds = diaSemana(iso); return ds >= 1 && ds <= 5 && !ehFeriado(iso) }

  if (freq === 'diario') {
    for (let volta = REPOSICAO.diario; volta >= 0; volta--) {
      const dia = somarDias(hoje, -volta)
      if (!util(dia)) continue
      periodos.push({ tipo: 'diario', inicio: dia, fim: dia, chave: `d-${dia}`, titulo: `Resumo do dia ${dataBR(dia)}` })
    }
  } else if (freq === 'semanal') {
    // Semana = segunda a sexta. A semana atual entra a partir de sexta;
    // as anteriores completas entram como reposição.
    const ds = diaSemana(hoje)
    const segundaAtual = somarDias(hoje, -((ds + 6) % 7))
    for (let volta = REPOSICAO.semanal; volta >= 0; volta--) {
      const seg = somarDias(segundaAtual, -7 * volta)
      const sex = somarDias(seg, 4)
      if (volta === 0 && hoje < sex) continue // semana atual ainda não fechou
      periodos.push({ tipo: 'semanal', inicio: seg, fim: sex, chave: `s-${seg}`, titulo: `Resumo da semana ${dataBR(seg)} a ${dataBR(sex)}` })
    }
  } else if (freq === 'mensal') {
    for (let volta = REPOSICAO.mensal; volta >= 0; volta--) {
      const ref = new Date(hoje.slice(0, 8) + '01T12:00:00Z')
      ref.setUTCMonth(ref.getUTCMonth() - volta)
      const inicio = ref.toISOString().slice(0, 10)
      const fimRef = new Date(ref); fimRef.setUTCMonth(fimRef.getUTCMonth() + 1); fimRef.setUTCDate(0)
      const fim = fimRef.toISOString().slice(0, 10)
      if (volta === 0 && hoje < fim) continue // mês atual ainda não fechou
      const mes = ref.toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })
      periodos.push({ tipo: 'mensal', inicio, fim, chave: `m-${inicio.slice(0, 7)}`, titulo: `Resumo de ${mes}` })
    }
  }
  // Sem data de cadastro conhecida, só o período mais recente (não inventa
  // histórico para conta nova); com cadastro, repõe só o que é dele.
  if (!desdeISO) return periodos.slice(-1)
  return periodos.filter(p => p.fim >= desdeISO)
}

// Monta as linhas do resumo a partir das missões concluídas e das sessões do período
function montarResumo({ nome, periodo, missoes, sessoes, progresso, nomesDisciplina = {} }) {
  const linhas = []
  const n = missoes.length
  const quando = periodo.tipo === 'diario' ? 'hoje' : periodo.tipo === 'semanal' ? 'nesta semana' : 'neste mês'
  if (n === 0) {
    linhas.push(`📭 ${nome} não concluiu missões ${quando}.`)
    linhas.push('💬 Que tal combinar um horário fixo de estudo? 15 minutos por dia já fazem diferença.')
    return linhas
  }
  linhas.push(`✅ ${n} ${n === 1 ? 'missão concluída' : 'missões concluídas'} ${quando}.`)
  const dias = new Set(missoes.map(m => m.dia)).size
  if (periodo.tipo !== 'diario') linhas.push(`📅 Estudou em ${dias} ${dias === 1 ? 'dia' : 'dias'}.`)
  const porDisc = {}
  missoes.forEach(m => { porDisc[m.disciplina] = (porDisc[m.disciplina] || 0) + 1 })
  linhas.push('📚 ' + Object.entries(porDisc).map(([dsc, q]) => `${nomesDisciplina[dsc] || dsc}: ${q}`).join(' · '))
  if (sessoes.length) {
    const media = Math.round(sessoes.reduce((a, s) => a + (s.percentual || 0), 0) / sessoes.length)
    linhas.push(`🎯 Média de acertos: ${media}%.`)
    const comPrimeira = sessoes.filter(s => typeof s.notaPrimeiraTentativa === 'number')
    if (comPrimeira.length) {
      const deCara = comPrimeira.filter(s => s.tentativas === 1).length
      linhas.push(`🥇 Acertou de primeira em ${deCara} de ${comPrimeira.length}.`)
    }
    const tempos = sessoes.filter(s => typeof s.tempoSegundos === 'number')
    if (tempos.length) {
      const min = Math.round(tempos.reduce((a, s) => a + s.tempoSegundos, 0) / 60)
      linhas.push(`⏱ Tempo de estudo: cerca de ${min} min.`)
      const rapidas = tempos.filter(s => s.tempoSegundos < 180).length
      if (rapidas) linhas.push(`⚡ ${rapidas} ${rapidas === 1 ? 'missão foi feita' : 'missões foram feitas'} muito rápido — vale conversar sobre o que ele aprendeu.`)
    }
    const explicadas = sessoes.filter(s => s.explicacao && typeof s.notaExplicacao === 'number').sort((a, b) => b.notaExplicacao - a.notaExplicacao)
    if (explicadas.length) {
      const melhor = explicadas[0]
      linhas.push(`✍️ Explicação dele ("${melhor.perguntaExplique || melhor.tituloMissao}"): "${String(melhor.explicacao).slice(0, 220)}" — nota ${melhor.notaExplicacao}/10.`)
      const conversa = sessoes.find(s => s.perguntaExplique)
      if (conversa) linhas.push(`💬 Para conversar hoje: "${conversa.perguntaExplique}"`)
    }
  }
  const seq = progresso?.diasSeguidos || 0
  if (seq >= 2) linhas.push(`🔥 Sequência de ${seq} dias de estudo. Elogie a constância!`)
  return linhas
}

module.exports = { periodosDoResumo, montarResumo, fmtDataSP, dataBR }
