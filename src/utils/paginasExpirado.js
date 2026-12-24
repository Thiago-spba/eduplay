// Navegação em páginas curtas (tipo stories) da tela de plano
// expirado: essencial → já aprendeu → pode aprender → vídeos e plano.
// Funções puras para a regra do deslize ser testável sem navegador.

export const TOTAL_PAGINAS_EXPIRADO = 4;

export const ROTULOS_PAGINAS_EXPIRADO = [
  "O essencial",
  "O que já aprendeu",
  "O que pode aprender",
  "Vídeos e plano",
];

/** Mantém a página dentro de 0..total-1, mesmo com entrada estranha. */
export function limitarPagina(pagina, total = TOTAL_PAGINAS_EXPIRADO) {
  const numero = Math.trunc(Number(pagina));
  if (!Number.isFinite(numero)) return 0;
  return Math.min(Math.max(numero, 0), Math.max(total - 1, 0));
}

/**
 * Página depois de um deslize horizontal: dx negativo (dedo para a
 * esquerda) avança, dx positivo volta. Deslize curto não troca de
 * página — a tela só assenta de volta onde estava.
 */
export function paginaAposDeslize(
  paginaAtual,
  dx,
  { total = TOTAL_PAGINAS_EXPIRADO, limiar = 56 } = {},
) {
  const atual = limitarPagina(paginaAtual, total);
  const deslocamento = Number(dx);
  if (!Number.isFinite(deslocamento) || Math.abs(deslocamento) < limiar) {
    return atual;
  }
  return limitarPagina(atual + (deslocamento < 0 ? 1 : -1), total);
}
