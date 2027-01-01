// Escolha de filhos antes do primeiro pagamento (cliente).
// O servidor continua sendo a autoridade: aqui só estado de tela,
// nomes e a trava de manter pelo menos um filho.

export function nomesLista(nomes = []) {
  const limpos = nomes.filter(Boolean);
  if (!limpos.length) return "";
  if (limpos.length === 1) return limpos[0];
  return `${limpos.slice(0, -1).join(", ")} e ${limpos[limpos.length - 1]}`;
}

export function selecaoInicialPrimeiroPagamento({
  filhosAtivos = [],
  primeiroPagamentoEm = null,
  selecaoPendente = null,
} = {}) {
  const ativos = filhosAtivos.filter((f) => f?.id && f.status !== "inativo");
  const aplicavel = !primeiroPagamentoEm && ativos.length > 1;
  const idsAtivos = ativos.map((f) => f.id);
  let selecionadosIds = [...idsAtivos];
  const pendentes = Array.isArray(selecaoPendente?.mantidosIds)
    ? selecaoPendente.mantidosIds.filter((id) => idsAtivos.includes(id))
    : [];
  if (aplicavel && pendentes.length) selecionadosIds = [...new Set(pendentes)];
  return { aplicavel, selecionadosIds };
}

export function alternarFilhoSelecionado(selecionadosIds = [], filhoId) {
  const atuais = [...new Set(selecionadosIds)];
  if (!atuais.includes(filhoId)) return [...atuais, filhoId];
  if (atuais.length <= 1) return atuais;
  return atuais.filter((id) => id !== filhoId);
}

export function resumoSelecao(filhosAtivos = [], selecionadosIds = []) {
  const ativos = filhosAtivos.filter((f) => f?.id && f.status !== "inativo");
  const mantidos = ativos.filter((f) => selecionadosIds.includes(f.id));
  const naoMantidos = ativos.filter((f) => !selecionadosIds.includes(f.id));
  return {
    mantidos,
    naoMantidos,
    mantidosNomes: mantidos.map((f) => f.nome || "Filho"),
    naoMantidosNomes: naoMantidos.map((f) => f.nome || "Filho"),
    qtdFilhos: Math.max(1, mantidos.length),
  };
}
