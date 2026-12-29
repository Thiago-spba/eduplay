// Destino do clique em cada tipo de aviso push. A URL vem do
// servidor no payload; aqui ela é conferida e, se faltar ou vier
// estranha, o tipo decide — clicar nunca pode cair em lugar nenhum
// nem sair do EduPlay.
const DESTINOS_PUSH = {
  teste: "/pais?secao=config",
  "lembrete-quarta": "/pais?secao=visao",
  "resumo-sexta": "/pais?secao=relatorio",
  "renovacao-pix": "/pais?secao=assinar&metodo=cartao",
  "carencia-cartao": "/pais?secao=assinar&metodo=cartao",
  "manual-admin": "/pais?secao=visao&mensagem=ultima",
};

export function destinoPush(dados = {}) {
  const url = typeof dados.url === "string" ? dados.url.trim() : "";
  // Só caminho interno do painel: nada de endereço externo no clique.
  if (/^\/pais(\?|$)/.test(url)) return url;
  return DESTINOS_PUSH[dados.tipo] || "/pais?secao=visao";
}
