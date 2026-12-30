// Editar nome/série de um filho (decisão Thiago 30/12/2026): o
// pagante corrige nome/série errados sem precisar excluir o perfil
// (excluir 2º/3º filho continua só depois de 1 mês pagante).
const SERIES_EDITAVEIS = ['6ano', '7ano', '8ano', '9ano']

function validarEdicaoFilho(dados) {
  const nome = typeof dados?.nome === 'string'
    ? dados.nome.trim().replace(/\s+/g, ' ') : ''
  if (nome.length < 2 || nome.length > 60) return { ok: false, codigo: 'NOME_INVALIDO' }
  if (!/^[\p{L}][\p{L}\s'-]*$/u.test(nome)) return { ok: false, codigo: 'NOME_INVALIDO' }
  if (!SERIES_EDITAVEIS.includes(dados?.serie)) return { ok: false, codigo: 'SERIE_INVALIDA' }
  return { ok: true, nome, serie: dados.serie }
}

module.exports = { SERIES_EDITAVEIS, validarEdicaoFilho }
