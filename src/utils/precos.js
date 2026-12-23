// Plano família (decisão do Thiago): 1 filho R$ 20/mês, 2 filhos
// R$ 35/mês, 3 filhos R$ 50/mês. Anual = 9x o mensal (180/315/450).
// Acima de 3, +R$ 15/mês por filho extra. Mesma tabela do servidor
// em functions/pagamentos.js (precoFamilia) — mudou aqui, muda lá.
// O servidor conta os filhos e precifica o checkout; isto aqui é só
// para mostrar o preço certo na tela.
export function precoFamilia(qtdFilhos, periodo = "mensal") {
  const qtd = Math.max(1, Math.floor(Number(qtdFilhos)) || 1);
  const mensal = qtd === 1 ? 20 : qtd === 2 ? 35 : 50 + (qtd - 3) * 15;
  return periodo === "anual" ? mensal * 9 : mensal;
}

export const rotuloFilhos = (qtd) =>
  `${qtd} ${qtd === 1 ? "filho" : "filhos"}`;
