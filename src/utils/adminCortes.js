// Avisos de corte do Admin: contagens, prévia de envio e listas são
// montadas a partir de uma parte carregada (ex.: 500 famílias, 100 na
// lista de seleção, 20 mensagens/auditoria por vez). Quando o servidor
// informa um total maior que o carregado, o Admin precisa dizer isso
// na tela — nunca apresentar a parte como se fosse o todo. O envio
// para grupo continua conferido/selecionado no servidor na hora de
// enviar; a prévia é que pode estar cortada.
export function textoCorte({ mostradas, total, rotulo }) {
  const m = Number(mostradas);
  const t = Number(total);
  if (!Number.isFinite(m) || !Number.isFinite(t) || t <= m) return null;
  return `Mostrando ${m} de ${t} ${rotulo}. O restante não foi carregado nesta tela.`;
}

export function avisosCorteAdmin(dados) {
  if (!dados || typeof dados !== "object") return [];
  const avisos = [];
  const cortes = dados.cortes || {};
  if (cortes.familiasTruncadas) {
    const total = cortes.totalResponsaveis;
    avisos.push(
      `⚠️ Contadores e prévia de envio consideram só as ${cortes.familiasCarregadas ?? "—"} famílias carregadas` +
      (total != null ? ` de ${total} famílias cadastradas no servidor` : "") +
      ` (limite de ${cortes.limiteFamilias ?? 500} por carregamento). ` +
      "Família fora dessa parte não aparece na busca nem na seleção manual. " +
      "No envio para grupo (Todos/Em teste/Pagantes/Pendentes), quem entra é conferido no servidor na hora de enviar, então pode ir para mais famílias que a prévia mostra — confira o limite de quantidade antes de aprovar.",
    );
  }
  for (const [chave, rotulo] of [
    ["mensagens", "mensagens no histórico"],
    ["auditoria", "registros de auditoria"],
    ["financeiro", "pedidos financeiros"],
  ]) {
    const corte = cortes[chave];
    const texto = corte && textoCorte({
      mostradas: corte.carregadas, total: corte.total, rotulo,
    });
    if (texto) avisos.push(`⚠️ ${texto}`);
  }
  return avisos;
}
