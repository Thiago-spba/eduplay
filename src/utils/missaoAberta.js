// Missão aberta identificada pelo ID, nunca pela posição na lista.
// A lista de missões é em tempo real: missão nova entra no topo e
// missão concluída sai. Guardar o índice fazia a tela aberta trocar
// para outra missão (ou sumir) quando a lista mudava por baixo.
export function selecionarMissaoAberta(missoes, missaoId) {
  if (!missaoId) return null;
  return (missoes || []).find((m) => m?.id === missaoId) || null;
}
