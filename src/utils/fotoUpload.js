// Envio de foto (criança e prêmio): validação, compressão no navegador
// e mensagem de erro que diz o motivo e o que fazer. Antes, qualquer
// falha virava "Não consegui enviar a foto. Tente outra imagem." — e a
// causa real era o import de `storage` do módulo errado, que fazia
// TODA foto falhar.

export const TAMANHO_MAX_FOTO = 10 * 1024 * 1024; // antes de comprimir

const EXTENSOES_IMAGEM = /\.(jpe?g|png|webp|gif|heic|heif|bmp|avif)$/i;

/** Retorna mensagem de erro acionável, ou null se o arquivo serve. */
export function validarArquivoFoto(file) {
  if (!file) return "Nenhuma foto foi escolhida. Toque em Enviar foto e escolha uma imagem.";
  const tipo = String(file.type || "");
  // Alguns Android entregam type vazio para foto da galeria: vale a extensão.
  const pareceImagem = tipo.startsWith("image/") || (!tipo && EXTENSOES_IMAGEM.test(file.name || ""));
  if (!pareceImagem) {
    return "Esse arquivo não é uma foto. Escolha uma imagem da galeria (JPG ou PNG).";
  }
  if (file.size > TAMANHO_MAX_FOTO) {
    const mb = (file.size / (1024 * 1024)).toFixed(1).replace(".", ",");
    return `Essa foto tem ${mb} MB e o limite é 10 MB. Escolha outra foto ou tire uma nova com qualidade menor.`;
  }
  if (file.size === 0) return "Esse arquivo está vazio. Escolha outra foto.";
  return null;
}

/**
 * Mensagem por causa/etapa: o pai precisa saber se é a foto, a
 * conexão, a sessão ou o servidor — e o que tentar.
 * etapa: "ler" (decodificar/comprimir) | "enviar" (Storage) | "salvar" (Firestore)
 */
export function mensagemErroFoto(err, etapa = "enviar") {
  const codigo = String(err?.code || err?.message || "");
  if (etapa === "ler" || codigo === "compressao" || codigo === "decodificar") {
    return "Não consegui ler essa foto neste aparelho (formato não suportado, como HEIC de alguns celulares). Tente uma foto JPG ou PNG, ou tire uma foto nova pela câmera.";
  }
  if (/unauthorized|permission-denied|unauthenticated/.test(codigo)) {
    return etapa === "salvar"
      ? "A foto subiu, mas não consegui salvar no perfil. Saia da conta, entre de novo e tente outra vez; se continuar, fale com contato@olloapp.com.br."
      : "Sua sessão não tem permissão para enviar a foto. Saia da conta, entre de novo e tente outra vez.";
  }
  if (/quota|resource-exhausted/.test(codigo)) {
    return "O armazenamento atingiu o limite por agora. Tente de novo mais tarde; se continuar, fale com contato@olloapp.com.br.";
  }
  if (/network|retry-limit|unavailable|deadline|timeout/.test(codigo)) {
    return "A conexão falhou no meio do envio. Confira a internet (Wi-Fi ou dados móveis) e tente de novo.";
  }
  if (/invalid|format|content-type|size/.test(codigo)) {
    return "O servidor recusou essa imagem pelo formato ou tamanho. Tente uma foto JPG menor.";
  }
  return "Não consegui enviar a foto agora. Tente de novo em instantes; se continuar, fale com contato@olloapp.com.br.";
}

async function decodificar(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // Cai para o <img>, que aceita alguns formatos que o bitmap não aceita.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("decodificar"));
      img.src = url;
    });
    return img;
  } finally {
    // Revoga depois do desenho: quem chama desenha de forma síncrona
    // logo em seguida; revogar aqui quebraria alguns navegadores.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Recorta (quadrada se `quadrada`) e comprime para JPEG no navegador.
 * Foto da criança: 256x256. Prêmio: até 1024px no maior lado.
 */
export async function comprimirFoto(file, { lado = 256, quadrada = true, qualidade = 0.82 } = {}) {
  const fonte = await decodificar(file).catch(() => {
    throw new Error("decodificar");
  });
  const largura = fonte.width || fonte.naturalWidth;
  const altura = fonte.height || fonte.naturalHeight;
  if (!largura || !altura) throw new Error("decodificar");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("compressao");
  if (quadrada) {
    const corte = Math.min(largura, altura);
    canvas.width = lado;
    canvas.height = lado;
    ctx.drawImage(fonte, (largura - corte) / 2, (altura - corte) / 2, corte, corte, 0, 0, lado, lado);
  } else {
    const escala = Math.min(1, lado / Math.max(largura, altura));
    canvas.width = Math.max(1, Math.round(largura * escala));
    canvas.height = Math.max(1, Math.round(altura * escala));
    ctx.drawImage(fonte, 0, 0, canvas.width, canvas.height);
  }
  fonte.close?.();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("compressao"))), "image/jpeg", qualidade),
  );
}
