// Seleção dos resumos de UM filho sem o irmão esconder os dele.
//
// A caixa busca uma janela maior de resumos da família e só depois
// filtra pelo filho selecionado: filtrar depois de um limite pequeno
// (8) fazia os resumos recentes do irmão ocuparem a janela inteira e
// o filho selecionado aparecer sem resumo nenhum. O corte para a tela
// (limite) acontece depois do filtro, por filho.
//
// Resumo antigo sem criancaId só entra quando há um único filho: com
// irmãos, mostrar sem saber de quem é misturaria os filhos.
export function selecionarResumosDoFilho(itens, { filhoId = null, totalFilhos = 1, limite = 8 } = {}) {
  const lista = Array.isArray(itens) ? itens : [];
  const doFilho = lista.filter(
    (r) => !filhoId || r?.criancaId === filhoId || (!r?.criancaId && totalFilhos <= 1),
  );
  // Não lista uma pilha de resumos vazios seguidos (conta sem estudo):
  // fica o vazio mais recente deste filho; com estudo aparecem todos.
  let jaMostrouVazio = false;
  const semPilhaVazia = doFilho.filter((r) => {
    const vazio = Array.isArray(r?.linhas) &&
      r.linhas.some((l) => typeof l === "string" && l.includes("não concluiu missões"));
    if (!vazio) return true;
    if (jaMostrouVazio) return false;
    jaMostrouVazio = true;
    return true;
  });
  return semPilhaVazia.slice(0, Math.max(0, limite));
}
