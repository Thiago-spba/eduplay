// Orientação Familiar: regras puras (histórico, risco, contexto e
// formato da resposta). Sem Firestore/IA aqui para testar comportamento.

const DISCIPLINAS_ORIENTACAO = {
  matematica: 'Matemática',
  'matemática': 'Matemática',
  portugues: 'Português',
  'português': 'Português',
  historia: 'História',
  'história': 'História',
  geografia: 'Geografia',
  ciencias: 'Ciências',
  'ciências': 'Ciências',
}

function normalizarTexto(valor, max = 1000) {
  return String(valor || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .trim()
    .slice(0, max)
}

// A Anthropic exige começar em user e alternar papéis. Mantém os três
// pares completos mais recentes + a pergunta atual (7 mensagens): na
// 4ª pergunta, cortar só as últimas 6 começaria em assistant e falhava.
function prepararHistoricoOrientacao(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return null
  const limpas = []
  for (const msg of messages.slice(-30)) {
    if (!msg || !['user', 'assistant'].includes(msg.role) ||
        typeof msg.content !== 'string') return null
    const content = normalizarTexto(msg.content, 1000)
    if (!content) return null
    const anterior = limpas[limpas.length - 1]
    if (anterior?.role === msg.role) {
      anterior.content = normalizarTexto(`${anterior.content}\n${content}`, 1000)
    } else {
      limpas.push({ role: msg.role, content })
    }
  }
  while (limpas.length && limpas[0].role !== 'user') limpas.shift()
  if (!limpas.length || limpas[limpas.length - 1].role !== 'user') return null
  const recentes = limpas.slice(-7)
  while (recentes.length && recentes[0].role !== 'user') recentes.shift()
  return recentes.length && recentes[recentes.length - 1].role === 'user'
    ? recentes : null
}

const semAcento = (texto) => String(texto || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Risco imediato não espera a IA nem vira conversa comum: resposta fixa
// do servidor, com canais brasileiros. Não diagnostica nem rotula.
function detectarRiscoImediato(texto) {
  const t = semAcento(texto)
  const padroes = [
    /\b(quero|quer|vai|vou|tentou|tentando|pensa em|pensando em)\b.{0,30}\b(morrer|se matar|me matar|suicid|tirar a (propria )?vida)\b/,
    /\b(autoagress|se cort|me cort|se machuc|me machuc|se ferir|me ferir)/,
    /\b(quer|vai|ameacou|ameaca)\b.{0,30}\b(matar|machucar|ferir|bater em)\b.{0,30}\b(agora|hoje|na escola|em casa|o colega|a colega|alguem)\b/,
    /\b(esta|ta|ficou)\b.{0,20}\b(sozinho|trancado|na rua|desaparecido|sumiu)\b.{0,30}\b(agora|neste momento)\b/,
    /\b(apanhando|agredido|abusado|violencia|ameacado)\b.{0,30}\b(agora|em casa|na escola|pelo|pela)\b/,
    /\bnao quero (mais )?viver\b/,
    /\bqueria (sumir|nao existir|desaparecer para sempre)\b/,
  ]
  return padroes.some((re) => re.test(t))
}

const RESPOSTA_RISCO_IMEDIATO = [
  'O que dá para ver: pelo que você contou, pode haver risco agora, e isso vem antes de qualquer orientação de estudo. Não deixe a criança sozinha e afaste objetos ou situações de perigo, se isso puder ser feito com segurança.',
  'Faça hoje: procure ajuda agora. Para sofrimento intenso ou pensamento de se machucar, ligue 188 (CVV, gratuito e sigiloso, 24 horas). Se houver perigo imediato, ligue 190; em emergência de saúde, 192. Violência ou abuso contra criança: Disque 100.',
  'Observe: avise a escola e um profissional de saúde assim que a situação estiver segura. Esta resposta não faz diagnóstico; ela serve para você buscar ajuda presencial sem esperar.',
].join('\n')

function numeroSeguro(valor, max) {
  const n = Number(valor)
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : null
}

// Agregados de lista fechada: disciplina fora das cinco não entra, média
// ausente não vira undefined%, e uma matéria só nunca é forte E reforçar.
function agregarContextoOrientacao({ totalMissoes = 0, sessoes = [] } = {}) {
  const validas = (Array.isArray(sessoes) ? sessoes : []).filter((s) => {
    const disc = DISCIPLINAS_ORIENTACAO[semAcento(s?.disciplina).trim()]
    const pct = Number(s?.percentual)
    return disc && Number.isFinite(pct) && pct >= 0 && pct <= 100
  }).map((s) => ({
    disc: DISCIPLINAS_ORIENTACAO[semAcento(s.disciplina).trim()],
    percentual: Number(s.percentual),
  }))
  const porDisc = new Map()
  for (const s of validas) {
    const atual = porDisc.get(s.disc) || { disc: s.disc, soma: 0, qtd: 0 }
    atual.soma += s.percentual
    atual.qtd += 1
    porDisc.set(s.disc, atual)
  }
  const medias = [...porDisc.values()]
    .map((m) => ({ disc: m.disc, media: Math.round(m.soma / m.qtd), qtd: m.qtd }))
    .sort((a, b) => a.media - b.media || b.qtd - a.qtd)
  const total = numeroSeguro(totalMissoes, 100000) || 0
  const contexto = {
    total,
    sessoes: validas.length,
    mediaGeral: validas.length
      ? Math.round(validas.reduce((a, s) => a + s.percentual, 0) / validas.length)
      : null,
    forte: medias.length ? medias[medias.length - 1] : null,
    reforcar: medias.length > 1 ? medias[0] : null,
  }
  return contexto
}

function montarContextoOrientacaoServidor(contexto) {
  if (!contexto || (!contexto.total && !contexto.sessoes)) return ''
  const partes = []
  if (contexto.total) partes.push(`${contexto.total} missões concluídas`)
  if (contexto.sessoes) {
    partes.push(`${contexto.sessoes} sessões avaliadas`)
    if (contexto.mediaGeral !== null && contexto.mediaGeral !== undefined) {
      partes.push(`média geral de ${contexto.mediaGeral}% nessas sessões`)
    }
  }
  if (contexto.forte) {
    partes.push(`ponto forte: ${contexto.forte.disc} (${contexto.forte.media}% em ${contexto.forte.qtd} sessões)`)
  }
  if (contexto.reforcar && contexto.reforcar.disc !== contexto.forte?.disc) {
    partes.push(`para reforçar: ${contexto.reforcar.disc} (${contexto.reforcar.media}% em ${contexto.reforcar.qtd} sessões)`)
  }
  return partes.length
    ? ` Dados reais agregados da criança no EduPlay: ${partes.join('; ')}. Use só esses números, sem inventar outros.`
    : ''
}

function contarPalavras(texto) {
  return String(texto || '').trim().split(/\s+/).filter(Boolean).length
}

function validarRespostaOrientacao(texto, stopReason) {
  const limpo = String(texto || '').trim()
  const linhas = limpo.split(/\n+/).map((l) => l.trim()).filter(Boolean)
  const palavras = contarPalavras(limpo)
  const ok = stopReason !== 'max_tokens' &&
    linhas.length === 3 &&
    linhas[0].startsWith('O que dá para ver:') &&
    linhas[1].startsWith('Faça hoje:') &&
    linhas[2].startsWith('Observe:') &&
    palavras >= 90 && palavras <= 110 &&
    !/\b(undefined|NaN|null)\b/.test(limpo)
  return { ok, texto: linhas.join('\n'), palavras, linhas: linhas.length }
}

module.exports = {
  DISCIPLINAS_ORIENTACAO,
  prepararHistoricoOrientacao,
  detectarRiscoImediato,
  RESPOSTA_RISCO_IMEDIATO,
  agregarContextoOrientacao,
  montarContextoOrientacaoServidor,
  contarPalavras,
  validarRespostaOrientacao,
}
