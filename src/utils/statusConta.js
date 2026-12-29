// Status da conta do responsável exibido no painel — três estados:
// "teste" (teste grátis ativo), "ativa" (plano pago vigente) e
// "pendente" (sem plano: falta adquirir). Módulo puro, testável.
export function statusConta({ planoAtivo = false, diasTrial = null } = {}) {
  if (planoAtivo) return { tipo: "ativa", titulo: "Conta ativa", diasRestantes: null };
  if (typeof diasTrial === "number" && diasTrial > 0)
    return { tipo: "teste", titulo: "Teste grátis ativo", diasRestantes: diasTrial };
  // diasTrial null = ainda carregando: não afirmar pendente sem saber.
  if (diasTrial === null) return null;
  return { tipo: "pendente", titulo: "Conta pendente", diasRestantes: null };
}
