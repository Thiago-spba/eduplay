// Gabarito da avaliação diagnóstica: questão por questão, com a resposta
// dada, a certa e se acertou. Lógica pura para testar; quem guarda e
// devolve é concluirDiagnostico em index.js.
//
// Antes as respostas dadas não eram guardadas — só o total por disciplina
// e o relatório breve. Por isso avaliação antiga não tem gabarito para
// mostrar (não se inventa retroativo); daqui para frente fica guardado.

function montarGabarito(perguntas, respostas) {
  if (!Array.isArray(perguntas) || !Array.isArray(respostas)) return []
  return perguntas.map((q, i) => ({
    disciplina: q.disciplina,
    pergunta: q.pergunta,
    opcoes: Array.isArray(q.opcoes) ? q.opcoes : [],
    respostaDada: Number.isInteger(respostas[i]) ? respostas[i] : null,
    correta: Number.isInteger(q.correta) ? q.correta : null,
    acertou: respostas[i] === q.correta,
    ...(typeof q.explicacao === 'string' && q.explicacao.trim()
      ? { explicacao: q.explicacao.trim().slice(0, 400) }
      : {}),
  }))
}

module.exports = { montarGabarito }
