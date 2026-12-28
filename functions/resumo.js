// Resumo para os pais: períodos devidos (com reposição) e linhas do resumo.
// Lógica pura, sem Firestore, para poder testar. O agendamento e a gravação
// ficam em index.js (enviarResumos, todo dia às 20h America/Sao_Paulo).
//
// Frequências independentes (28/12/2026, pedido do Thiago): diário, semanal
// e mensal podem ficar ligados juntos, em qualquer combinação. Antes era uma
// escolha só (resumoFrequencia) — quem estava em "diário" nunca recebia o
// resumo de sexta. A migração é segura: o campo antigo vira só aquela
// frequência ligada; nenhuma outra é ligada sem o responsável pedir.
//
// Reposição: antes, se a sexta-feira das 20h falhasse (deploy, erro, função
// fora do ar), o resumo daquela semana se perdia para sempre e o painel
// ficava só com semanas antigas, sem explicação. Agora cada execução pede
// os períodos recentes devidos de cada frequência ligada — o atual e os
// anteriores ainda não gerados (a gravação confere a chave antes de criar,
// então não duplica).
//
// Conteúdo: montado no servidor a partir dos dados reais (missões, sessões,
// temas), sem IA — custo de prompt zero e nenhum número inventado. No
// máximo 5 linhas, linguagem simples.

const fmtDataSP = (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dataBR = (iso) => iso.split('-').reverse().slice(0, 2).join('/')
const somarDias = (iso, dias) => {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}
const diaSemana = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay() // 0 dom ... 6 sab

const FREQUENCIAS_RESUMO = ['diario', 'semanal', 'mensal']
// Padrão de conta nova (sem nenhuma escolha gravada): semanal, como já era.
const FREQUENCIA_PADRAO = 'semanal'

/**
 * Normaliza a escolha de frequências do responsável para
 * { diario: bool, semanal: bool, mensal: bool }.
 * Aceita o documento do responsável, o mapa novo (resumoFrequencias)
 * ou a string antiga (resumoFrequencia).
 * - Mapa novo presente: ele manda (chave ausente = desligada).
 * - Só campo antigo: só aquela frequência ligada ("desligado" = nenhuma).
 * - Nada gravado: padrão semanal.
 */
function normalizarFrequencias(origem) {
  const desligadas = { diario: false, semanal: false, mensal: false }
  const mapa = origem && typeof origem === 'object' && !Array.isArray(origem)
    ? (origem.resumoFrequencias && typeof origem.resumoFrequencias === 'object' && !Array.isArray(origem.resumoFrequencias)
      ? origem.resumoFrequencias
      : (FREQUENCIAS_RESUMO.some(f => f in origem) ? origem : null))
    : null
  if (mapa) {
    const r = { ...desligadas }
    for (const f of FREQUENCIAS_RESUMO) r[f] = mapa[f] === true
    return r
  }
  const antiga = typeof origem === 'string' ? origem
    : origem && typeof origem === 'object' ? origem.resumoFrequencia : null
  if (antiga === 'desligado') return { ...desligadas }
  if (FREQUENCIAS_RESUMO.includes(antiga)) return { ...desligadas, [antiga]: true }
  return { ...desligadas, [FREQUENCIA_PADRAO]: true }
}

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
      // Semana inteira sem dia útil (férias): sem resumo, sem cobrança.
      if ([0,1,2,3,4].every(i => !util(somarDias(seg, i)))) continue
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

/**
 * Todos os períodos devidos das frequências ligadas, juntos, do mais
 * antigo para o mais recente (no mesmo dia: diário, semanal, mensal).
 * É o que permite diário + semanal na mesma sexta, cada um com sua chave.
 */
function periodosDosResumos(frequencias, agora = new Date(), opcoes = {}) {
  const ligadas = normalizarFrequencias(frequencias)
  const ordem = { diario: 0, semanal: 1, mensal: 2 }
  const vistos = new Set()
  return FREQUENCIAS_RESUMO
    .filter(f => ligadas[f])
    .flatMap(f => periodosDoResumo(f, agora, opcoes))
    .filter(p => (vistos.has(p.chave) ? false : (vistos.add(p.chave), true)))
    .sort((a, b) => a.fim.localeCompare(b.fim) || ordem[a.tipo] - ordem[b.tipo] || a.inicio.localeCompare(b.inicio))
}

/** Período imediatamente anterior, para comparação honesta (semanal/mensal). */
function periodoAnteriorDe(periodo) {
  if (!periodo || periodo.tipo === 'diario') return null
  if (periodo.tipo === 'semanal') {
    return { tipo: 'semanal', inicio: somarDias(periodo.inicio, -7), fim: somarDias(periodo.fim, -7) }
  }
  const ref = new Date(periodo.inicio + 'T12:00:00Z')
  ref.setUTCMonth(ref.getUTCMonth() - 1)
  const inicio = ref.toISOString().slice(0, 10)
  const fimRef = new Date(ref); fimRef.setUTCMonth(fimRef.getUTCMonth() + 1); fimRef.setUTCDate(0)
  return { tipo: 'mensal', inicio, fim: fimRef.toISOString().slice(0, 10) }
}

function deduparPorId(lista) {
  const vistos = new Set()
  return (lista || []).filter(item => {
    if (!item || typeof item !== 'object') return false
    const titulo = item.titulo || item.tituloMissao
    const quando = item.dia || item.criadoEm
    // Sem id, só dedupa registro realmente idêntico e identificado;
    // duas missões da mesma matéria no mesmo dia são duas missões.
    const chave = item.id ? `id:${item.id}`
      : titulo && quando
        ? [item.disciplina, titulo, quando, item.acertos, item.total, item.percentual].join('|')
        : null
    if (!chave) return true
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
}
const mediaDe = (sessoes) => {
  const validas = (sessoes || []).filter(s => typeof s.percentual === 'number' && Number.isFinite(s.percentual))
  return validas.length ? Math.floor(validas.reduce((a, s) => a + s.percentual, 0) / validas.length) : null
}

// Tema curto e real da missão: tópico salvo, tema ou título — o que existir.
const temaDaMissao = (m) => {
  const bruto = (Array.isArray(m?.topicos) && m.topicos.find(t => typeof t === 'string' && t.trim()))
    || m?.tema || m?.titulo || ''
  const curto = String(bruto).split(':')[0].trim()
  return curto ? curto.slice(0, 42) : ''
}

// Monta o resumo curto (no máximo 5 linhas) a partir dos dados já
// calculados no servidor — sem IA, custo de prompt zero. Só afirma o que
// está nos dados: sem missão, diz que não houve atividade; sem sessão,
// não inventa média nem acerto; comparação só com dado do período anterior.
function montarResumo({ nome, periodo, missoes: missoesBrutas = [], sessoes: sessoesBrutas = [], progresso, nomesDisciplina = {}, anterior = null }) {
  const missoes = deduparPorId(missoesBrutas)
  const sessoes = deduparPorId(sessoesBrutas)
  const linhas = []
  const n = missoes.length
  const quando = periodo.tipo === 'diario' ? 'hoje' : periodo.tipo === 'semanal' ? 'nesta semana' : 'neste mês'
  if (n === 0) {
    linhas.push(`📭 ${nome} não concluiu missões ${quando}.`)
    linhas.push('Não há acertos nem temas para mostrar neste período.')
    linhas.push('💬 Próximo passo: combine um horário fixo de estudo — 15 min por dia já fazem diferença.')
    return linhas
  }
  const tempos = sessoes.filter(s => typeof s.tempoSegundos === 'number')
  const min = tempos.length ? Math.floor(tempos.reduce((a, s) => a + s.tempoSegundos, 0) / 60) : null
  // Sequência derivada dos dias reais quando disponíveis; contador
  // antigo só como fallback (pode estar velho).
  const diasReais = [...new Set([
    ...(Array.isArray(progresso?.diasAtivos) ? progresso.diasAtivos : []),
    ...missoes.map(m => m.dia).filter(Boolean),
  ])].sort()
  const seq = diasReais.length
    ? (() => {
        let n = 1
        for (let i = diasReais.length - 1; i > 0; i--) {
          let cursor = somarDias(diasReais[i - 1], 1)
          let perdeuLetivo = false
          while (cursor < diasReais[i]) {
            const ds = diaSemana(cursor)
            if (ds >= 1 && ds <= 5) { perdeuLetivo = true; break }
            cursor = somarDias(cursor, 1)
          }
          if (perdeuLetivo) break
          n++
        }
        return n
      })()
    : (progresso?.diasSeguidos || 0)
  const cabeca = [`✅ ${n} ${n === 1 ? 'missão concluída' : 'missões concluídas'} ${quando}`]
  if (periodo.tipo !== 'diario') {
    const dias = new Set(missoes.map(m => m.dia).filter(Boolean)).size
    if (dias) cabeca.push(`${dias} ${dias === 1 ? 'dia' : 'dias'} de estudo`)
  }
  if (min !== null) cabeca.push(`~${min} min`)
  if (seq >= 2) cabeca.push(`🔥 ${seq} dias seguidos de estudo`)
  linhas.push(cabeca.join(' · ') + '.')

  // Matérias e temas reais + acertos reais (quiz) e média das missões.
  const porDisc = {}
  missoes.forEach(m => {
    const d = porDisc[m.disciplina] = porDisc[m.disciplina] || { q: 0, temas: [] }
    d.q++
    const tema = temaDaMissao(m)
    if (tema && !d.temas.includes(tema)) d.temas.push(tema)
  })
  const partesDisc = Object.entries(porDisc).slice(0, 3).map(([dsc, d]) => {
    const nomeDisc = nomesDisciplina[dsc] || dsc
    return d.temas.length ? `${nomeDisc} (${d.temas[0]}): ${d.q}` : `${nomeDisc}: ${d.q}`
  })
  const desempenho = ['📚 ' + partesDisc.join(' · ')]
  const comAcertos = sessoes.filter(s => Number(s.total) > 0 && Number.isFinite(Number(s.acertos)))
  if (comAcertos.length) {
    const acertos = Math.min(comAcertos.reduce((a, s) => a + Math.max(0, Number(s.acertos)), 0),
      comAcertos.reduce((a, s) => a + Number(s.total), 0))
    const total = comAcertos.reduce((a, s) => a + Number(s.total), 0)
    desempenho.push(`🎯 acertos em ${comAcertos.length} ${comAcertos.length === 1 ? 'sessão avaliada' : 'sessões avaliadas'}: ${acertos} de ${total}`)
  }
  const media = mediaDe(sessoes)
  if (media !== null) desempenho.push(`média das sessões avaliadas ${media}%`)
  const comPrimeira = sessoes.filter(s => typeof s.notaPrimeiraTentativa === 'number')
  if (comPrimeira.length) {
    const deCara = comPrimeira.filter(s => s.tentativas === 1).length
    desempenho.push(`🥇 de primeira ${deCara}/${comPrimeira.length}`)
  }
  linhas.push(desempenho.join(' · ') + '.')

  // Onde foi bem / onde precisa de atenção, pela média real por matéria.
  const mediaPorDisc = {}
  sessoes.forEach(s => {
    if (!s.disciplina || typeof s.percentual !== 'number' || !Number.isFinite(s.percentual)) return
    const d = mediaPorDisc[s.disciplina] = mediaPorDisc[s.disciplina] || { soma: 0, q: 0, temas: [] }
    d.soma += s.percentual; d.q++
    const tema = temaDaMissao(s)
    if (tema && !d.temas.includes(tema)) d.temas.push(tema)
  })
  const medias = Object.entries(mediaPorDisc)
    .map(([dsc, d]) => ({ dsc, media: Math.floor(d.soma / d.q), temas: d.temas }))
    .sort((a, b) => b.media - a.media)
  const nomeDisc = (dsc) => nomesDisciplina[dsc] || dsc
  const melhor = medias.find(m => m.media >= 70)
  const pior = [...medias].reverse().find(m => m.media < 60 && m.dsc !== melhor?.dsc)
  const rapidas = tempos.filter(s => s.tempoSegundos < 180).length
  if (rapidas) {
    linhas.push(`⚠️ Atenção: ${rapidas} ${rapidas === 1 ? 'missão muito rápida' : 'missões muito rápidas'} — converse sobre o que ele aprendeu.`)
  } else if (melhor || pior) {
    const partes = []
    if (melhor) partes.push(`👍 Foi bem em ${nomeDisc(melhor.dsc)} (${melhor.media}%)`)
    if (pior) partes.push(`⚠️ Precisa de atenção em ${nomeDisc(pior.dsc)} (${pior.media}%${pior.temas.length ? ` — ${pior.temas[0]}` : ''})`)
    linhas.push(partes.join('. ') + '.')
  } else if (media !== null && media < 50) {
    linhas.push('⚠️ Atenção: média baixa no período — vale revisar junto e elogiar o esforço.')
  } else if (seq >= 2) {
    linhas.push('👍 Bom ritmo — elogie a constância.')
  }

  // Comparação honesta com o período anterior, só se houver dado dele.
  if (anterior && periodo.tipo !== 'diario') {
    const rotulo = periodo.tipo === 'semanal' ? 'semana passada' : 'mês passado'
    const nAntes = Array.isArray(anterior.missoes) ? anterior.missoes.length : 0
    const mediaAntes = mediaDe(anterior.sessoes)
    if (nAntes === 0 && mediaAntes === null) {
      linhas.push(`📈 Comparando: ${rotulo} não houve missão concluída; ${quando} foram ${n}.`)
    } else {
      const partes = [`${n} ${n === 1 ? 'missão' : 'missões'} (antes: ${nAntes})`]
      if (media !== null && mediaAntes !== null) partes.push(`média das sessões ${media}% (antes: ${mediaAntes}%)`)
      linhas.push(`📈 Comparando com ${rotulo}: ${partes.join(' · ')}.`)
    }
  }

  const explicadas = sessoes.filter(s => s.explicacao && typeof s.notaExplicacao === 'number').sort((a, b) => b.notaExplicacao - a.notaExplicacao)
  const conversa = sessoes.find(s => s.perguntaExplique)
  if (explicadas.length && linhas.length < 5) {
    const melhorExp = explicadas[0]
    const texto = String(melhorExp.explicacao)
    linhas.push(`✍️ Explicação dele (nota ${melhorExp.notaExplicacao}/10): "${texto.slice(0, 120)}${texto.length > 120 ? '…' : ''}"`)
  }
  if (conversa && linhas.length < 5) {
    linhas.push(`💬 Para conversar: "${String(conversa.perguntaExplique).slice(0, 120)}"`)
  }
  return linhas.slice(0, 5)
}

module.exports = {
  periodosDoResumo, periodosDosResumos, periodoAnteriorDe, montarResumo,
  normalizarFrequencias, FREQUENCIAS_RESUMO, FREQUENCIA_PADRAO, fmtDataSP, dataBR,
}
