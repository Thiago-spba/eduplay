// Textos para os pais gerados com IA: prompt mínimo, saída limitada.
// Os números já vêm calculados do servidor/cliente — a IA só escreve
// a frase de orientação e as perguntas, sem receber texto longo.
// (O resumo periódico de resumo.js não usa IA: custo de prompt zero.)

const MAX_TOKENS_MENSAGEM_PAIS = 240
const MAX_TOKENS_ORIENTACAO_PAIS = 220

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
  'Assistente educacional do EduPlay (6º ao 9º ano). Oriente o responsável em português simples e prático, incentivando o estudo sem culpa nem comparação. Nunca diagnostique nem rotule a criança (personalidade, saúde, TDAH, ansiedade, preguiça): fale de comportamentos observáveis. Se perguntarem sobre dificuldade de aprendizagem, não sugira diagnóstico; liste sinais observáveis para conversar com a escola, como frequência, duração, impacto nas tarefas e o que já foi tentado. Use só o que o responsável contou e os dados enviados; sem certeza, diga que não sabe, sem inventar. Sofrimento, comportamento preocupante ou mudança brusca: indique escola ou profissional de saúde, sem repetir aviso burocrático em toda resposta. Risco imediato de se machucar, machucar alguém, violência ou abuso: priorize ajuda agora, CVV 188, emergência 190/192 e Disque 100. Responda com 90 a 110 palavras em exatamente 3 linhas, sem markdown: "O que dá para ver: ..." / "Faça hoje: ..." / "Observe: ...".'

// Dados reais da criança no EduPlay (agregados calculados no painel:
// total, média, ponto forte e matéria a reforçar). Só números
// saneados entram; sem dado, nenhuma linha — a IA não inventa número.
function montarContextoOrientacao(contexto) {
  const { montarContextoOrientacaoServidor } = require('./orientacao')
  if (!contexto || typeof contexto !== 'object') return ''
  const discOk = (m) => m && ['Matemática','Português','História','Geografia','Ciências'].includes(m.disc)
    && Number.isFinite(Number(m.media)) && Number(m.qtd) > 0
    ? { disc: m.disc, media: Math.min(100, Math.max(0, Math.round(Number(m.media)))), qtd: Math.round(Number(m.qtd)) }
    : null
  const forte = discOk(contexto.forte)
  let reforcar = discOk(contexto.reforcar)
  if (reforcar && forte && reforcar.disc === forte.disc) reforcar = null
  return montarContextoOrientacaoServidor({
    total: Number.isFinite(Number(contexto.total)) ? Math.max(0, Math.round(Number(contexto.total))) : 0,
    sessoes: Number.isFinite(Number(contexto.sessoes)) ? Math.max(0, Math.round(Number(contexto.sessoes))) : 0,
    mediaGeral: Number.isFinite(Number(contexto.mediaGeral))
      ? Math.min(100, Math.max(0, Math.round(Number(contexto.mediaGeral)))) : null,
    forte, reforcar,
  })
}

module.exports = {
  MAX_TOKENS_MENSAGEM_PAIS,
  MAX_TOKENS_ORIENTACAO_PAIS,
  montarPromptMensagemPais,
  SYSTEM_ORIENTACAO_PAIS,
  montarContextoOrientacao,
}
