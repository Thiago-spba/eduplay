// ── Nota final da missão e da amostra (proposta aprovada pelo Thiago) ──
// Total 5 pontos: Quiz 2 + atividade extra 1 + explicação 2.
// A explicação é proporcional à nota 0–10 da IA (1/10 = 0,2; 6/10 = 1,2).
// Se a IA falhar (nota null), a explicação NÃO conta nem a favor nem contra:
// a criança não é punida por falha de rede/servidor, e o total exibido passa
// a ser só o peso das atividades presentes (normalmente 3).

export const NOTA_EXPLICACAO_FRACA = 4; // abaixo disso: ressalva + reescrita ajudada
export const PESO_QUIZ = 2;
export const PESO_ATIVIDADE = 1;
export const PESO_EXPLICACAO = 2;

const arredondar = (n, casas = 1) => {
  const fator = 10 ** casas;
  return Math.round((Number(n) || 0) * fator) / fator;
};

function proporcao(parte) {
  if (!parte || !Number.isFinite(Number(parte.t)) || Number(parte.t) <= 0) return null;
  const a = Math.min(Number(parte.t), Math.max(0, Number(parte.a) || 0));
  return a / Number(parte.t);
}

/**
 * Título intermediário da explicação, coerente com a nota 0–10.
 * Antes, nota 4 já ganhava "Boa!" e depois a nota final baixa
 * parecia contradição para a criança e para o responsável.
 */
export function tituloExplicacao(nota) {
  const n = Number(nota);
  if (!Number.isFinite(n)) return "Explicação registrada";
  if (n >= 8) return "Mandou muito bem! 🌟";
  if (n >= 6) return "Boa explicação! 👍";
  if (n >= NOTA_EXPLICACAO_FRACA) return "Você explicou uma parte do conteúdo 🌱";
  return "Dá para explicar melhor 💪";
}

/** Nota 0–10 da explicação -> pontos 0–2 (null se não houve avaliação) */
export function pontosExplicacao(nota) {
  if (nota === null || nota === undefined || !Number.isFinite(Number(nota))) return null;
  const n = Math.min(10, Math.max(0, Number(nota)));
  return arredondar((n / 10) * PESO_EXPLICACAO, 2);
}

/**
 * Pontos das atividades, sem a explicação: Quiz vale 2 e a atividade
 * extra vale 1, cada um proporcional aos acertos.
 * `partes`: { quiz: {a,t}, atividade: {a,t} } (`forca` é aceito como
 * nome antigo da atividade na missão completa).
 */
export function pontosBaseMissao(partes = {}) {
  const quiz = proporcao(partes.quiz);
  const atividade = proporcao(partes.atividade || partes.forca);
  const acertosExatos =
    (quiz === null ? 0 : quiz * PESO_QUIZ) +
    (atividade === null ? 0 : atividade * PESO_ATIVIDADE);
  const total =
    (quiz === null ? 0 : PESO_QUIZ) +
    (atividade === null ? 0 : PESO_ATIVIDADE);
  return {
    acertos: arredondar(acertosExatos, 2),
    total,
    percentual: total > 0 ? Math.round((acertosExatos / total) * 100) : 0,
  };
}

/**
 * Nota final a partir das partes e da nota da explicação.
 * Retorna { acertos, total, percentual, percentualAtividades,
 * explicacaoContou }. `acertos` é exibido com uma casa decimal, como nos
 * exemplos aprovados (3,4/5; 3,5/5; 0,2/5), e o percentual acompanha o
 * valor exibido para a tela não mostrar contas desencontradas.
 */
export function notaFinalMissao(partes, notaExplicacao) {
  const base = pontosBaseMissao(partes);
  const pontos = pontosExplicacao(notaExplicacao);
  if (pontos === null) {
    const acertos = arredondar(base.acertos, 1);
    return {
      acertos,
      total: base.total,
      percentual: base.total > 0 ? Math.round((acertos / base.total) * 100) : 0,
      percentualAtividades: base.percentual,
      explicacaoContou: false,
    };
  }
  const acertos = arredondar(base.acertos + pontos, 1);
  const total = base.total + PESO_EXPLICACAO;
  return {
    acertos,
    total,
    percentual: total > 0 ? Math.round((acertos / total) * 100) : 0,
    percentualAtividades: base.percentual,
    explicacaoContou: true,
  };
}

/**
 * Mensagem da tela de resultado, proporcional ao que foi demonstrado em
 * cada parte — nunca elogia atividade zerada nem dá parabéns completo por
 * explicação fraca. `percentualAtividades` é o desempenho só no quiz +
 * atividade; sem ele, usa o percentual geral como aproximação.
 */
export function mensagemResultado(pct, notaExplicacao, percentualAtividades) {
  const nota =
    notaExplicacao === null || notaExplicacao === undefined || !Number.isFinite(Number(notaExplicacao))
      ? null
      : Math.min(10, Math.max(0, Number(notaExplicacao)));
  const ativ = Number.isFinite(Number(percentualAtividades))
    ? Number(percentualAtividades)
    : Number(pct) || 0;
  const atividadesBoas = ativ >= 60;
  const explicacaoFraca = nota !== null && nota < NOTA_EXPLICACAO_FRACA;
  const explicacaoBoa = nota !== null && nota >= 7;

  // Tudo fraco: honesto, sem dizer que foi bem, mas incentivando a tentar
  // de novo — a criança precisa sair querendo revisar, não desistir.
  if (!atividadesBoas && explicacaoFraca) {
    return {
      emoji: "🌱",
      titulo: "Você deu o primeiro passo",
      sub: "Desta vez, as atividades e a explicação ficaram difíceis — e tudo bem: isso mostra exatamente o que revisar. Releia o conteúdo com calma, assista ao vídeo do tema e tente de novo. Errar faz parte de aprender!",
      ressalva: true,
    };
  }

  // Atividades boas, explicação fraca: reconhece o que foi bem e faz a
  // ressalva educativa, sem "ótima compreensão".
  if (atividadesBoas && explicacaoFraca) {
    return {
      emoji: "💪",
      titulo: "Boas atividades — com uma ressalva",
      sub: "Você foi bem nas atividades, mas a explicação com suas palavras ficou fraca. Explicar do seu jeito é o que fixa o conteúdo: na próxima, capriche nessa parte com mais atenção e empenho. Você consegue!",
      ressalva: true,
    };
  }

  // Atividades fracas, explicação boa: valoriza a explicação e indica
  // revisar as atividades, sem parabéns completo.
  if (!atividadesBoas && explicacaoBoa) {
    return {
      emoji: "✍️",
      titulo: "Boa explicação — vamos fortalecer as atividades",
      sub: "Sua explicação mostrou que você entendeu a ideia principal. As atividades ficaram mais difíceis desta vez: releia o conteúdo, veja onde errou e tente de novo para deixar o assunto firme.",
      ressalva: true,
    };
  }

  // Atividades fracas e explicação mediana: reconhece o que apareceu na
  // explicação, sem fingir que as atividades foram bem.
  if (!atividadesBoas && nota !== null) {
    return {
      emoji: "🌱",
      titulo: "Você está no caminho",
      sub: "Sua explicação mostrou uma parte do conteúdo, mas as atividades ficaram difíceis desta vez. Releia com calma, assista ao vídeo do tema e tente de novo — revisar é o que faz o assunto ficar.",
      ressalva: true,
    };
  }

  if (pct >= 85 && atividadesBoas && (nota === null || explicacaoBoa)) {
    return {
      emoji: "🌟",
      titulo: "Excelente trabalho!",
      sub: "Você foi bem nas atividades e explicou com suas palavras: demonstrou ótima compreensão do conteúdo.",
      ressalva: false,
    };
  }

  if (atividadesBoas) {
    return {
      emoji: "🎯",
      titulo: "Muito bem!",
      sub:
        nota !== null && !explicacaoBoa
          ? "Você foi bem nas atividades! Sua explicação pode ficar ainda mais completa na próxima — é ela que mostra o que você entendeu de verdade."
          : "Você foi bem! Dê uma olhada no que errou para deixar o assunto ainda mais firme.",
      ressalva: false,
    };
  }

  // Sem nota de explicação e atividades fracas (ou falha na avaliação).
  return {
    emoji: "📚",
    titulo: "Você se dedicou hoje!",
    sub: "As atividades ficaram difíceis desta vez. Releia o conteúdo com calma e tente de novo — o mais importante é continuar.",
    ressalva: false,
  };
}
