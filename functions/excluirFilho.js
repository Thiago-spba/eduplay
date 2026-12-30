// Exclusão de um filho pelo responsável (decisão Thiago 30/12/2026):
// não pode ser fácil. Questionário com motivo escolhido + motivo
// digitado, nome da criança digitado e confirmação de que apaga
// acesso, missões e progresso. O teste grátis é do responsável
// (registro por e-mail/aparelho): excluir e criar outro filho NÃO
// devolve os 5 dias — nada aqui apaga esse registro.
const MOTIVOS_EXCLUSAO = [
  'nao_usa_mais',
  'preco',
  'mudou_escola',
  'criado_por_engano',
  'outro',
]

function normalizarNome(nome) {
  return String(nome || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().toLowerCase().replace(/\s+/g, ' ')
}

// Devolve { ok } ou { ok:false, codigo } — servidor e tela usam a
// mesma régua; a tela só guia, quem barra é o servidor.
function validarExclusaoFilho(dados, nomeCrianca) {
  const { motivo, motivoTexto, nomeDigitado, entendeuApagaTudo } = dados || {}
  if (!MOTIVOS_EXCLUSAO.includes(motivo)) return { ok: false, codigo: 'MOTIVO_INVALIDO' }
  if (typeof motivoTexto !== 'string' || motivoTexto.trim().length < 20) {
    return { ok: false, codigo: 'MOTIVO_TEXTO_CURTO' }
  }
  if (motivoTexto.trim().length > 1000) return { ok: false, codigo: 'MOTIVO_TEXTO_LONGO' }
  if (!nomeCrianca || normalizarNome(nomeDigitado) !== normalizarNome(nomeCrianca)) {
    return { ok: false, codigo: 'NOME_NAO_CONFERE' }
  }
  if (entendeuApagaTudo !== true) return { ok: false, codigo: 'SEM_CONFIRMACAO' }
  return { ok: true }
}

module.exports = { MOTIVOS_EXCLUSAO, validarExclusaoFilho, normalizarNome }
