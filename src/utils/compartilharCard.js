// Cards de imagem que acompanham as mensagens de compartilhamento,
// um conjunto por público (pedido do Thiago, 2026-12-28): a planta em
// crescimento é o fio visual — a criança adquirindo conhecimento e
// florescendo. Arquivos gerados por scripts/gerar-cards-compartilhar.py
// em public/cards/ (1080x1080).
//
// Como a imagem chega de verdade:
// - Botão de compartilhar do aparelho (Web Share com arquivo): imagem +
//   texto juntos, quando o aparelho/navegador suporta arquivos.
// - Link wa.me: só texto — o WhatsApp não aceita imagem por link; nesse
//   caminho quem aparece é a prévia do link (og-card da página).
// Por isso compartilharComCard tenta imagem+texto e cai para só texto,
// e quem chama mantém o wa.me como reserva final.

export const CARDS_POR_PUBLICO = {
  "pai-pai": [
    "/cards/pai-resumo.jpg",
    "/cards/pai-celular.jpg",
    "/cards/pai-explicacao.jpg",
    "/cards/pai-ja-estudou.jpg",
  ],
  "crianca-pais": ["/cards/crianca-conquista.jpg", "/cards/crianca-crescendo.jpg"],
  "crianca-colega": ["/cards/colega-desafio.jpg", "/cards/colega-xp.jpg"],
};

/** Sorteia um card do público, para não repetir sempre a mesma imagem. */
export function escolherCard(publico, aleatorio = Math.random) {
  const opcoes = CARDS_POR_PUBLICO[publico] || [];
  if (!opcoes.length) return null;
  return opcoes[Math.floor(aleatorio() * opcoes.length) % opcoes.length];
}

async function baixarCard(caminho) {
  const resposta = await fetch(caminho);
  if (!resposta.ok) throw new Error(`card ${resposta.status}`);
  const blob = await resposta.blob();
  const nome = caminho.split("/").pop() || "eduplay.jpg";
  return new File([blob], nome, { type: blob.type || "image/jpeg" });
}

/**
 * Tenta compartilhar imagem + texto pelo aparelho.
 * Retorna: "imagem" (foi com card), "texto" (foi só texto),
 * "cancelado" (pessoa fechou a folha de compartilhamento) ou
 * "indisponivel" (aparelho sem compartilhamento — quem chama usa o
 * link do WhatsApp como reserva).
 */
export async function compartilharComCard({ publico, texto, titulo = "EduPlay" }) {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return "indisponivel";
  }
  const caminho = escolherCard(publico);
  if (caminho && typeof navigator.canShare === "function") {
    try {
      const arquivo = await baixarCard(caminho);
      if (navigator.canShare({ files: [arquivo] })) {
        await navigator.share({ title: titulo, text: texto, files: [arquivo] });
        return "imagem";
      }
    } catch (err) {
      if (err?.name === "AbortError") return "cancelado";
      // sem imagem neste aparelho: segue para só texto
    }
  }
  try {
    await navigator.share({ title: titulo, text: texto });
    return "texto";
  } catch (err) {
    if (err?.name === "AbortError") return "cancelado";
    return "indisponivel";
  }
}
