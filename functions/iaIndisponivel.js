// IA indisponivel (credito, autenticacao, limite, sobrecarga ou falha de
// comunicacao) vira um codigo unico e limpo para a tela mostrar o pop-up
// aprovado pelo Thiago, sem expor credito/custo/erro tecnico ao responsavel.
function iaIndisponivel(err) {
  const status = Number(err?.status || err?.statusCode || err?.response?.status || 0)
  if ([401, 403, 429, 500, 502, 503, 504, 529].includes(status)) return true
  const msg = String(err?.message || err || '').toLowerCase()
  return /credit balance|insufficient|billing|authentication|invalid api key|rate limit|overloaded|too many requests|timeout|timed out|econnreset|econnrefused|enotfound|network|fetch failed|socket|service unavailable|internal server error/.test(msg)
}
module.exports = { iaIndisponivel }
