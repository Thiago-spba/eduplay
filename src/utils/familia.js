export function filhosAtivosDe(filhos) {
  return (Array.isArray(filhos) ? filhos : [])
    .filter((f) => f && f.status !== "inativo");
}
export function qtdFilhosAtivosDe(filhos) {
  return filhosAtivosDe(filhos).length;
}
export function podeAdicionarFilho(filhos, limite = 3) {
  return qtdFilhosAtivosDe(filhos) < limite;
}
