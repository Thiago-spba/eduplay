export function validarEmailPagamento(email) {
  const limpo = String(email || "").trim().toLowerCase();
  const ok = limpo.length > 0 && limpo.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo);
  return { ok, email: limpo };
}
