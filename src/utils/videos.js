// Busca de vídeos do tema: uma única forma de montar o termo,
// sempre com disciplina e série (o servidor ainda filtra/ordena
// os resultados pela série antes de indicar o principal).

export function nomeDoTema(topicos, tema, titulo) {
  const primeiro = Array.isArray(topicos) ? topicos[0] : null;
  const bruto =
    (primeiro && typeof primeiro === "object"
      ? primeiro.nome || primeiro.descricao || ""
      : primeiro) ||
    tema ||
    titulo ||
    "";
  // Só o nome do conceito (antes de ":"): frase longa traz poucos vídeos
  return String(bruto).split(":")[0].replace(/['"]/g, "").trim();
}

export function buscaVideos({ topicos, tema, titulo, disciplinaLabel, serie }) {
  const nomeTema = nomeDoTema(topicos, tema, titulo) || disciplinaLabel || "estudos";
  const serieTexto = String(serie || "6ano").replace("ano", "º ano");
  return {
    tema: nomeTema,
    busca: `${nomeTema} ${disciplinaLabel || ""} ${serieTexto} aula`.replace(/\s+/g, " ").trim(),
  };
}

export function linkBuscaVideos(busca) {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(busca)}&sp=EgIQAQ%3D%3D`;
}
