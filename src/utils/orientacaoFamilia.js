// Orientação Familiar no cliente: agregados reais, sugestões e texto de
// compartilhamento. Funções puras para testar sem Firebase.

const DISCIPLINAS = {
  matematica: "Matemática",
  "matemática": "Matemática",
  portugues: "Português",
  "português": "Português",
  historia: "História",
  "história": "História",
  geografia: "Geografia",
  ciencias: "Ciências",
  "ciências": "Ciências",
};

const semAcento = (v) => String(v || "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function agregarHistoricoOrientacao(sessoes, totalConcluidas) {
  const validas = (Array.isArray(sessoes) ? sessoes : []).filter((s) => {
    const pct = Number(s?.percentual);
    return DISCIPLINAS[semAcento(s?.disciplina)] &&
      Number.isFinite(pct) && pct >= 0 && pct <= 100;
  }).map((s) => ({
    disc: DISCIPLINAS[semAcento(s.disciplina)],
    percentual: Number(s.percentual),
  }));
  const porDisc = new Map();
  for (const s of validas) {
    const atual = porDisc.get(s.disc) || { disc: s.disc, soma: 0, qtd: 0 };
    atual.soma += s.percentual;
    atual.qtd += 1;
    porDisc.set(s.disc, atual);
  }
  const medias = [...porDisc.values()]
    .map((m) => ({ disc: m.disc, media: Math.round(m.soma / m.qtd), qtd: m.qtd }))
    .sort((a, b) => a.media - b.media || b.qtd - a.qtd);
  return {
    total: Number.isFinite(Number(totalConcluidas))
      ? Math.max(0, Math.round(Number(totalConcluidas))) : validas.length,
    sessoes: validas.length,
    mediaGeral: validas.length
      ? Math.round(validas.reduce((a, s) => a + s.percentual, 0) / validas.length)
      : null,
    forte: medias.length ? medias[medias.length - 1] : null,
    reforcar: medias.length > 1 ? medias[0] : null,
  };
}

export function sugestoesOrientacao(historico) {
  const reforcar = historico?.reforcar?.disc;
  return [
    reforcar
      ? `Como ajudar em ${reforcar} sem transformar em cobrança?`
      : "Como criar uma rotina de estudos em casa?",
    "Meu filho não quer fazer dever de casa. O que faço?",
    "Como lidar com notas baixas sem criar conflito?",
    "Quais sinais observáveis devo levar para conversar com a escola?",
    "Como equilibrar tempo de tela e estudos?",
    "Como conversar sobre a escola sem que meu filho se feche?",
  ];
}

export function montarTextoWhatsAppOrientacao(mensagens) {
  const pares = [];
  const lista = Array.isArray(mensagens) ? mensagens : [];
  for (let i = 0; i < lista.length - 1; i++) {
    if (lista[i]?.role === "user" && lista[i + 1]?.role === "assistant" &&
        lista[i].content && lista[i + 1].content) {
      pares.push([lista[i], lista[i + 1]]);
      i++;
    }
  }
  if (!pares.length) return { texto: "", completo: false, motivo: "sem_resposta" };
  const partes = [
    "📚 *Orientação EduPlay*",
    "━━━━━━━━━━━━━━━━",
    "⚠️ Revise antes de enviar: esta conversa pode conter informações da sua família.",
  ];
  for (const [pergunta, resposta] of pares) {
    partes.push("", "💬 *Você perguntou:*", pergunta.content,
      "", "💡 *Orientação:*", resposta.content, "━━━━━━━━━━━━━━━━");
  }
  partes.push(
    "",
    "⚠️ Estas orientações não substituem avaliação profissional.",
    "🪴 Salve ou compartilhe essa conversa — ela não fica guardada no app.",
    "🔗 eduplay.olloapp.com.br",
  );
  const texto = partes.join("\n");
  // Não corta em silêncio: conversa longa demais para o link do WhatsApp
  // volta sinalizada para a tela explicar e oferecer só a última troca.
  if (texto.length > 5500) return { texto: "", completo: false, motivo: "longo" };
  return { texto, completo: true, motivo: null };
}

export function montarTextoWhatsAppUltimaOrientacao(mensagens) {
  const lista = Array.isArray(mensagens) ? mensagens : [];
  for (let i = lista.length - 2; i >= 0; i--) {
    if (lista[i]?.role === "user" && lista[i + 1]?.role === "assistant") {
      return montarTextoWhatsAppOrientacao([lista[i], lista[i + 1]]);
    }
  }
  return { texto: "", completo: false, motivo: "sem_resposta" };
}
