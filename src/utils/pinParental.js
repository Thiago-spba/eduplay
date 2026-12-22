// PIN parental: guardado só como hash no documento da criança, para o
// aparelho dela conferir sem guardar o PIN em texto puro.
//
// Formato atual (v2): PBKDF2-HMAC-SHA256 com 210.000 iterações e sal
// aleatório por criança — "pbkdf2$<iteracoes>$<salHex>$<hashHex>".
// Quem obtém o documento (código vazado) não quebra o PIN de 4 dígitos
// por força bruta rápida: cada tentativa custa CPU de verdade.
//
// Formato legado (v1): SHA-256 rápido com o código como sal (64 hex).
// Ainda é aceito na verificação para não trancar famílias existentes;
// ao trocar o PIN no painel, grava-se o formato novo. A proteção no
// aparelho continua sendo o cooldown, e só o responsável logado pode
// trocar o PIN (firestore.rules).

const ITERACOES = 210000;

export function pinValido(pin) {
  if (!/^\d{4}$/.test(pin || "")) return false;
  if (/^(\d)\1{3}$/.test(pin)) return false;
  const d = pin.split("").map(Number);
  const sobe = d.every((v, i) => i === 0 || v === d[i - 1] + 1);
  const desce = d.every((v, i) => i === 0 || v === d[i - 1] - 1);
  return !sobe && !desce;
}

function paraHex(buffer) {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function deHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function pbkdf2(pin, salBytes, iteracoes) {
  const chave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`eduplay-pin:${pin}`),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salBytes, iterations: iteracoes },
    chave,
    256,
  );
  return paraHex(bits);
}

export async function hashPin(codigoAcesso, pin) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(pin, sal, ITERACOES);
  return `pbkdf2$${ITERACOES}$${paraHex(sal.buffer)}$${hash}`;
}

async function hashLegado(codigoAcesso, pin) {
  const dados = new TextEncoder().encode(`eduplay-pin:${codigoAcesso}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", dados);
  return paraHex(digest);
}

export async function verificarPin(codigoAcesso, pin, hashGuardado) {
  if (!hashGuardado) return false;
  if (hashGuardado.startsWith("pbkdf2$")) {
    const [, iter, salHex, esperado] = hashGuardado.split("$");
    const iteracoes = parseInt(iter, 10);
    if (!iteracoes || iteracoes < 50000 || iteracoes > 2000000) return false;
    return (await pbkdf2(pin, deHex(salHex), iteracoes)) === esperado;
  }
  return (await hashLegado(codigoAcesso, pin)) === hashGuardado;
}
