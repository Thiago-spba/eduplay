// Mudanças locais da caixa de mensagens com desfazer (rollback).
// Marcar como lida e excluir são otimistas na tela; se o servidor
// recusar, a tela volta ao estado anterior em vez de fingir que deu
// certo (mensagem "lida" que volta como nova, ou "excluída" que
// reaparece na próxima abertura sem explicação).

export function marcarMensagemLidaLocal(itens, id, quando = new Date()) {
  return (itens || []).map((m) => (m.id === id ? { ...m, lidaEm: quando } : m));
}

export function desfazerLeituraLocal(itens, id) {
  return (itens || []).map((m) => {
    if (m.id !== id) return m;
    const copia = { ...m };
    delete copia.lidaEm;
    return copia;
  });
}

export function removerMensagemLocal(itens, id) {
  const lista = itens || [];
  const indice = lista.findIndex((m) => m.id === id);
  return {
    itens: lista.filter((m) => m.id !== id),
    removida: indice >= 0 ? lista[indice] : null,
    indice,
  };
}

export function restaurarMensagemLocal(itens, removida, indice) {
  if (!removida) return itens || [];
  const lista = [...(itens || [])];
  if (lista.some((m) => m.id === removida.id)) return lista;
  const posicao = Math.min(Math.max(indice ?? lista.length, 0), lista.length);
  lista.splice(posicao, 0, removida);
  return lista;
}
