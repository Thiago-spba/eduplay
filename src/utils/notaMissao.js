// ── Nota final da missão (opção A aprovada pelo Thiago) ──
// Quiz (1 ponto por pergunta) + atividade extra (máx. 1) + explicação com as
// próprias palavras (máx. 1, proporcional à nota 0–10 da IA).
// Antes a explicação não entrava na conta: quiz perfeito + explicação fraca
// virava 100% com parabéns por uma compreensão não demonstrada.
// Se a IA falhar (nota null), a explicação NÃO conta nem a favor nem contra:
// a criança não é punida por falha de rede/servidor.

export const NOTA_EXPLICACAO_FRACA = 4; // abaixo disso: ressalva + reescrita ajudada

/** Nota 0–10 da explicação -> pontos 0–1 (null se não houve avaliação) */
export function pontosExplicacao(nota) {
  if (nota === null || nota === undefined || !Number.isFinite(Number(nota))) return null;
  const n = Math.min(10, Math.max(0, Number(nota)));
  return Math.round(n * 10) / 100;
}

/**
 * Nota final a partir da base (quiz + atividade) e da nota da explicação.
 * Retorna { acertos, total, percentual, explicacaoContou }.
 */
export function notaFinalMissao(acertosBase, totalBase, notaExplicacao) {
  const a = Number(acertosBase) || 0;
  const t = Number(totalBase) || 0;
  const pontos = pontosExplicacao(notaExplicacao);
  if (pontos === null) {
    return {
      acertos: a,
      total: t,
      percentual: t > 0 ? Math.round((a / t) * 100) : 0,
      explicacaoContou: false,
    };
  }
  const acertos = Math.round((a + pontos) * 100) / 100;
  const total = t + 1;
  return {
    acertos,
    total,
    percentual: total > 0 ? Math.round((acertos / total) * 100) : 0,
    explicacaoContou: true,
  };
}

/**
 * Mensagem da tela de resultado, proporcional ao que foi demonstrado.
 * Explicação fraca (< 4) nunca recebe "ótima compreensão": reconhece as
 * atividades e faz a ressalva educativa pedindo empenho e atenção.
 */
export function mensagemResultado(pct, notaExplicacao) {
  const nota =
    notaExplicacao === null || notaExplicacao === undefined || !Number.isFinite(Number(notaExplicacao))
      ? null
      : Number(notaExplicacao);
  if (nota !== null && nota < NOTA_EXPLICACAO_FRACA) {
    return {
      emoji: "💪",
      titulo: "Missão concluída — com uma ressalva",
      sub: "Você foi bem nas atividades, mas a explicação com suas palavras ficou fraca. Explicar do seu jeito é o que fixa o conteúdo: na próxima missão, capriche nessa parte com mais atenção e empenho. Você consegue!",
      ressalva: true,
    };
  }
  if (pct >= 85 && (nota === null || nota >= 7)) {
    return {
      emoji: "🌟",
      titulo: "Excelente trabalho!",
      sub: "Você demonstrou ótima compreensão do conteúdo.",
      ressalva: false,
    };
  }
  if (pct >= 75) {
    return {
      emoji: "🎯",
      titulo: "Muito bem!",
      sub:
        nota !== null && nota < 7
          ? "Você foi bem! Sua explicação pode ficar ainda mais completa na próxima — é ela que mostra o que você entendeu de verdade."
          : "Você foi bem! Dê uma olhada no que errou para deixar o assunto ainda mais firme.",
      ressalva: false,
    };
  }
  if (pct >= 60) {
    return {
      emoji: "💪",
      titulo: "Missão cumprida!",
      sub: "Você passou! Vale reler a Leitura com calma e revisar os pontos que errou.",
      ressalva: false,
    };
  }
  return {
    emoji: "📚",
    titulo: "Você se dedicou hoje!",
    sub: "O mais importante é ter tentado. Continue!",
    ressalva: false,
  };
}
