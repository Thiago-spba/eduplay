// Textos para os pais gerados com IA: prompt mínimo, saída limitada.
// Os números já vêm calculados do servidor/cliente — a IA só escreve
// a frase de orientação e as perguntas, sem receber texto longo.
// (O resumo periódico de resumo.js não usa IA: custo de prompt zero.)

const MAX_TOKENS_MENSAGEM_PAIS = 240
const MAX_TOKENS_ORIENTACAO_PAIS = 450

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
// 1 parágrafo + 1 dica, em vez de 3 a 6 parágrafos.
const SYSTEM_ORIENTACAO_PAIS =
  'Assistente educacional do EduPlay (6º ao 9º ano). Oriente o responsável em português simples e prático, com exemplo do dia a dia. Sem certeza factual, diga que não sabe. Sem diagnóstico clínico; assunto grave, indique profissional. Responda em 1 parágrafo curto + 1 dica prática, texto simples sem markdown.'

module.exports = {
  MAX_TOKENS_MENSAGEM_PAIS,
  MAX_TOKENS_ORIENTACAO_PAIS,
  montarPromptMensagemPais,
  SYSTEM_ORIENTACAO_PAIS,
}
