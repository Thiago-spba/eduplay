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
      ? "Não consegui salvar a foto no perfil. Saia da conta, entre de novo e tente outra vez; se continuar, fale com contato@olloapp.com.br."
      : "Sua sessão não tem permissão para enviar a foto. Saia da conta, entre de novo e tente outra vez.";
  }
  if (/quota|resource-exhausted/.test(codigo)) {
    return "O armazenamento atingiu o limite por agora. Tente de novo mais tarde; se continuar, fale com contato@olloapp.com.br.";
  }
  if (/network|retry-limit|unavailable|deadline|timeout/.test(codigo)) {
    return "A conexão falhou no meio do envio. Confira a internet (Wi-Fi ou dados móveis) e tente de novo.";
  }
  if (codigo === "foto-grande") {
    return "Essa foto ficou grande demais mesmo depois de comprimir. Tente outra foto, de preferência uma imagem mais simples.";
  }
  if (/invalid|format|content-type|size/.test(codigo)) {
    return "O servidor recusou essa imagem pelo formato ou tamanho. Tente uma foto JPG menor.";
  }
  return "Não consegui enviar a foto agora. Tente de novo em instantes; se continuar, fale com contato@olloapp.com.br.";
}

async function decodificar(file) {
  if (typeof createImageBitmap === "function") {
    try {
      // from-image: foto de celular em pé não entra deitada (EXIF).
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      try {
        return await createImageBitmap(file);
      } catch {
        // Cai para o <img>, que aceita alguns formatos que o bitmap não aceita.
      }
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
  // Imagem gigante em dimensões pode travar aparelho simples mesmo
  // com arquivo pequeno: recusa com motivo em vez de congelar a tela.
  if (largura > 12000 || altura > 12000 || largura * altura > 80_000_000) {
    fonte.close?.();
    throw new Error("foto-grande");
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("compressao");
  // JPEG não tem transparência: fundo branco evita PNG transparente
  // virar foto com fundo preto.
  const pintarFundo = () => { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height); };
  if (quadrada) {
    const corte = Math.min(largura, altura);
    canvas.width = lado;
    canvas.height = lado;
    pintarFundo();
    ctx.drawImage(fonte, (largura - corte) / 2, (altura - corte) / 2, corte, corte, 0, 0, lado, lado);
  } else {
    const escala = Math.min(1, lado / Math.max(largura, altura));
    canvas.width = Math.max(1, Math.round(largura * escala));
    canvas.height = Math.max(1, Math.round(altura * escala));
    pintarFundo();
    ctx.drawImage(fonte, 0, 0, canvas.width, canvas.height);
  }
  fonte.close?.();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("compressao"))), "image/jpeg", qualidade),
  );
}

// ── Foto guardada no próprio perfil (sem Storage) ───────────────────
// 28/12/2026: o pai não conseguiu colocar a foto da criança — o envio
// dependia do Firebase Storage (bucket/regras/CORS), uma peça a mais
// para falhar. A foto comprimida (256x256 JPEG, poucos KB) cabe no
// documento da criança como data URL: um caminho só, o mesmo que já
// grava avatar e prêmio, e a tela da criança lê do mesmo lugar.
// Foto antiga em https:// (Storage) continua sendo exibida.
export const LIMITE_DATA_URL_FOTO = 100000; // caracteres; regra aceita 120000
export const LIMITE_DATA_URL_PREMIO = 180000; // regra aceita 200000

/** A foto guardada pode ser exibida? https antiga ou data URL de imagem. */
export function fotoExibivel(url) {
  return typeof url === "string" && url.length <= 200000 &&
    (/^https:\/\/[^\s]+$/.test(url) ||
     /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url));
}

function blobParaDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result || ""));
    leitor.onerror = () => reject(new Error("compressao"));
    leitor.readAsDataURL(blob);
  });
}

/**
 * Comprime e devolve a foto como data URL pronta para gravar no
 * perfil. Se passar do limite, reduz tamanho/qualidade até caber —
 * nunca grava foto grande demais para a regra recusar em silêncio.
 */
export async function fotoParaDataUrl(file, { lado = 256, quadrada = true, limite = LIMITE_DATA_URL_FOTO } = {}) {
  const tentativas = [
    { lado, qualidade: 0.82 },
    { lado: Math.max(160, Math.round(lado * 0.75)), qualidade: 0.72 },
    { lado: Math.max(128, Math.round(lado * 0.55)), qualidade: 0.62 },
    { lado: 128, qualidade: 0.55 },
    { lado: 96, qualidade: 0.48 },
    { lado: 80, qualidade: 0.42 },
  ];
  let ultimo = "";
  for (const t of tentativas) {
    const blob = await comprimirFoto(file, { lado: t.lado, quadrada, qualidade: t.qualidade });
    ultimo = await blobParaDataUrl(blob);
    if (ultimo.length <= limite) return ultimo;
  }
  // Nunca devolver acima do limite: a regra do Firestore recusaria
  // depois e o pai veria falha sem entender (prêmio estourava assim).
  throw new Error("foto-grande");
}
