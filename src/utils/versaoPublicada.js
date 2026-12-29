// Identificação discreta da versão publicada (marcador /version.json
// gerado na publicação). Só o começo do commit: suficiente para
// conferir o que está no ar, sem expor nenhum dado sensível.
export function formatarVersaoPublicada(dados) {
  const versao = String(dados?.versao || "").trim();
  if (/^[0-9a-f]{7,40}$/i.test(versao)) return `Versão ${versao.slice(0, 7).toLowerCase()}`;
  if (versao === "desenvolvimento") return "Versão desenvolvimento";
  return null;
}
