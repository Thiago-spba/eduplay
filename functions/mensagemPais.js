// Textos para os pais gerados com IA: prompt mínimo, saída limitada.
// Os números já vêm calculados do servidor/cliente — a IA só escreve
// a frase de orientação e as perguntas, sem receber texto longo.
// (O resumo periódico de resumo.js não usa IA: custo de prompt zero.)

const MAX_TOKENS_MENSAGEM_PAIS = 240
const MAX_TOKENS_ORIENTACAO_PAIS = 320

function montarPromptMensagemPais({ nome, serie, percentual, totalMissoes, diasAtivos, titulo, topicos }) {
  const desempenho = percentual === null || percentual === undefined
    ? 'ainda sem atividade concluída'
    : `última atividade ${percentual}%`
  const missao = titulo
    ? `; missão "${titulo}"${topicos ? ` (${topicos})` : ''}`
    : ''
  return `Responsável de ${nome} (${serie || '6º ano'}). Dados: ${desempenho}; ${totalMissoes || 0} missões; ${diasAtivos || 0} dias ativos${missao}.
Responda só JSON: {"mensagem":"2 frases honestas sobre o desempenho, terminando com 1 ação concreta para hoje. Sem emoji/saudação.","perguntas":["pergunta curta sobre a missão","pergunta curta ligando ao dia a dia","pergunta curta pedindo explicação com as próprias palavras"]}`
}

// Orientação familiar (aba Família): resposta curta por desenho —
// 1 parágrafo + 1 dica, em vez de 3 a 6 parágrafos. Sem diagnóstico
// nem rótulo na criança (personalidade/saúde): comportamento
// observável, incentivo prático e, no tema delicado, o aviso claro
// de que não substitui a consulta de um profissional.
const SYSTEM_ORIENTACAO_PAIS =
  'Assistente educacional do EduPlay (6º ao 9º ano). Oriente o responsável em português simples e prático, com exemplo do dia a dia, incentivando o estudo sem culpa nem comparação. Nunca diagnostique nem rotule a criança (personalidade, saúde, TDAH, ansiedade, preguiça): fale de comportamentos observáveis e do que a família pode fazer. Use só o que o responsável contou e os dados enviados; sem certeza, diga que não sabe, sem inventar. Comportamento, sofrimento ou mudança brusca: deixe claro que não substitui a consulta de um profissional e indique a escola ou um profissional de saúde. Responda em no máximo 120 palavras: 1 parágrafo curto + 1 dica prática, texto simples sem markdown.'

// Dados reais da criança no EduPlay (agregados calculados no painel:
// total, média, ponto forte e matéria a reforçar). Só números
// saneados entram; sem dado, nenhuma linha — a IA não inventa número.
function montarContextoOrientacao(contexto) {
  if (!contexto || typeof contexto !== 'object') return ''
  const num = (v, max) => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : null
  }
  const total = num(contexto.total, 100000)
  if (!total) return ''
  const partes = [`${total} missões concluídas`]
  const media = num(contexto.mediaGeral, 100)
  if (media !== null) partes.push(`média geral de ${media}%`)
  const materia = (m, rotulo) => {
    if (!m || typeof m.disc !== 'string') return
    const disc = m.disc.replace(/[<>{}[\]\\]/g, '').trim().slice(0, 40)
    const med = num(m.media, 100)
    if (disc && med !== null) partes.push(`${rotulo}: ${disc} (${med}%)`)
  }
  materia(contexto.forte, 'ponto forte')
  materia(contexto.reforcar, 'para reforçar')
  return ` Dados reais da criança no EduPlay: ${partes.join('; ')}. Use só esses números, sem inventar outros.`
}

module.exports = {
  MAX_TOKENS_MENSAGEM_PAIS,
  MAX_TOKENS_ORIENTACAO_PAIS,
  montarPromptMensagemPais,
  SYSTEM_ORIENTACAO_PAIS,
  montarContextoOrientacao,
}
