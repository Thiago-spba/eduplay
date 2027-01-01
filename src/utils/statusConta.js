// Status da conta do responsável exibido no painel:
// "teste" (teste grátis ativo), "ativa" (plano pago vigente),
// "pendente" (sem plano: falta adquirir) e "erro" (não deu para
// conferir o teste — erro de leitura NÃO é conta pendente).
// Módulo puro, testável.
export function statusConta({ planoAtivo = false, diasTrial = null, erroTrial = false } = {}) {
  if (planoAtivo) return { tipo: "ativa", titulo: "Conta ativa", diasRestantes: null };
  if (erroTrial) return { tipo: "erro", titulo: "Não consegui conferir seu teste grátis", diasRestantes: null };
  if (typeof diasTrial === "number" && diasTrial > 0)
    return { tipo: "teste", titulo: "Teste grátis ativo", diasRestantes: diasTrial };
  // diasTrial null = ainda carregando: não afirmar pendente sem saber.
  if (diasTrial === null) return null;
  return { tipo: "pendente", titulo: "Conta pendente", diasRestantes: null };
}
