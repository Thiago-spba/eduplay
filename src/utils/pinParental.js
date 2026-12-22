// PIN parental: guardado só como hash SHA-256 (com o código da criança
// como sal) no documento da criança, para o aparelho dela conferir sem
// guardar o PIN em texto puro. Não é segurança forte — PIN de 4 dígitos
// sempre pode ser tentado; a proteção real é o cooldown de tentativas
// no aparelho e o fato de só o responsável logado poder trocar o PIN.

export function pinValido(pin) {
  if (!/^\d{4}$/.test(pin || "")) return false;
  // Recusa PINs óbvios: repetidos (0000, 1111...) e sequências (1234, 4321...)
  if (/^(\d)\1{3}$/.test(pin)) return false;
  const d = pin.split("").map(Number);
  const sobe = d.every((v, i) => i === 0 || v === d[i - 1] + 1);
  const desce = d.every((v, i) => i === 0 || v === d[i - 1] - 1);
  return !sobe && !desce;
}

export async function hashPin(codigoAcesso, pin) {
  const dados = new TextEncoder().encode(
    `eduplay-pin:${codigoAcesso}:${pin}`,
  );
  const digest = await crypto.subtle.digest("SHA-256", dados);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
