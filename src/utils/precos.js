// Plano família (decisão do Thiago): 1 filho R$ 20/mês, 2 filhos
// R$ 35/mês, 3 filhos R$ 50/mês. Anual = 9x o mensal (180/315/450).
// Acima de 3, +R$ 15/mês por filho extra. Mesma tabela do servidor
// em functions/pagamentos.js (precoFamilia) — mudou aqui, muda lá.
// O servidor conta os filhos e precifica o checkout; isto aqui é a
// ÚNICA fonte de preço para mostrar na tela: nenhum texto de venda
// deve escrever valor na mão (foi assim que "1 filho R$ 35" nasceu).
export function precoFamilia(qtdFilhos, periodo = "mensal") {
  const qtd = Math.max(1, Math.floor(Number(qtdFilhos)) || 1);
  const mensal = qtd === 1 ? 20 : qtd === 2 ? 35 : 50 + (qtd - 3) * 15;
  return periodo === "anual" ? mensal * 9 : mensal;
}

export const rotuloFilhos = (qtd) =>
  `${qtd} ${qtd === 1 ? "filho" : "filhos"}`;

/** "R$ 20/mês" / "R$ 180/ano" para a família com `qtdFilhos`. */
export const precoTexto = (qtdFilhos, periodo = "mensal") =>
  `R$ ${precoFamilia(qtdFilhos, periodo)}/${periodo === "anual" ? "ano" : "mês"}`;

/** Tabela inteira numa frase, para FAQ/termos/compartilhamento. */
export const tabelaPrecosTexto = () =>
  `1 filho ${precoTexto(1)}, 2 filhos ${precoTexto(2)} e 3 filhos ${precoTexto(3)} ` +
  `(anual: R$ ${precoFamilia(1, "anual")}, R$ ${precoFamilia(2, "anual")} e R$ ${precoFamilia(3, "anual")})`;

/**
 * Rótulo do botão de adicionar filhos. Mostra SEMPRE o total da
 * família depois da adição, nunca o preço ao lado da quantidade
 * adicionada (com 1 filho em casa, "1 filho R$ 35/mês" fazia o pai
 * ler que 1 filho custa 35).
 */
export function rotuloAdicionarFilhos(qtdAtual, qtdAdicionar) {
  const atual = Math.max(0, Math.floor(Number(qtdAtual)) || 0);
  const adicionar = Math.max(1, Math.floor(Number(qtdAdicionar)) || 1);
  const total = atual + adicionar;
  if (atual === 0) return `${rotuloFilhos(total)}: ${precoTexto(total)}`;
  // Contagem pela família toda: quem já tem 1 filho adiciona o 2º (e o 3º),
  // nunca "adicionar 1/2" recomeçando do zero (pedido do Thiago 29/12).
  const ordinais = Array.from({ length: adicionar }, (_, i) => `${atual + i + 1}º`).join(" e o ");
  return `Adicionar o ${ordinais} filho — família com ${rotuloFilhos(total)}: ${precoTexto(total)}`;
}

/** "menos de R$ 1 por dia" só é verdade para 1 filho; ajusta por família. */
export function textoPorDia(qtdFilhos) {
  const mensal = precoFamilia(qtdFilhos);
  if (mensal <= 20) return "menos de R$ 1 por dia";
  if (mensal <= 35) return "pouco mais de R$ 1 por dia";
  return "menos de R$ 2 por dia";
}
