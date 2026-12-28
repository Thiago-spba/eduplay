// Fonte única de contagem de missões do painel do responsável.
//
// Antes cada aba contava de um jeito (conferência em produção,
// 28/12/2026): a Visão contava as missões concluídas da lista
// filtrada por série/bimestre, a aba Missões mostrava o total dessa
// mesma lista filtrada e a aba Família contava as sessões de quiz
// (quizSessions) — três números diferentes para a mesma criança.
//
// A contagem certa é a das missões geradas (missoes/{crianca}/geradas)
// sem filtro de série/bimestre: concluída é a que está marcada
// feita === true. Sessão de quiz é registro de nota, não de missão
// (pode haver sessão sem missão correspondente e vice-versa).

/** Achata lista ou mapa por disciplina, sem repetir a mesma missão. */
export function listaMissoes(missoes) {
  const bruta = Array.isArray(missoes)
    ? missoes
    : Object.values(missoes || {}).flat();
  const vistas = new Set();
  return bruta.filter((m) => {
    if (!m || typeof m !== "object") return false;
    if (!m.id) return true;
    if (vistas.has(m.id)) return false;
    vistas.add(m.id);
    return true;
  });
}

/** { total, concluidas, pendentes } de uma lista ou mapa por disciplina. */
export function contarMissoes(missoes) {
  const lista = listaMissoes(missoes);
  const concluidas = lista.filter((m) => m.feita === true).length;
  return { total: lista.length, concluidas, pendentes: lista.length - concluidas };
}
