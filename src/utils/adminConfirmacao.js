// Validação das confirmações críticas do Admin (excluir família,
// recusar/executar pedido financeiro). A confirmação acontece dentro
// da própria tela — diálogo nativo (prompt/confirm) pode ser suprimido
// pelo navegador do aparelho e a ação parecia morta. A palavra digitada
// (EXCLUIR/RECUSAR/EXECUTAR) e o motivo continuam obrigatórios e são
// conferidos de novo no servidor.
export function validarConfirmacaoCritica({
  palavra = "",
  digitado = "",
  motivo = "",
  exigeMotivo = false,
} = {}) {
  if (exigeMotivo && String(motivo || "").trim().length < 5) {
    return { ok: false, erro: "Informe o motivo (pelo menos 5 letras) para registrar na auditoria." };
  }
  if (palavra && String(digitado || "") !== palavra) {
    return { ok: false, erro: `Digite ${palavra} exatamente assim, em maiúsculas, para confirmar.` };
  }
  return { ok: true, erro: "" };
}
