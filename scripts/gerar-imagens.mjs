// Garante as imagens de compartilhamento antes do build.
//
// Os JPGs (og-card-v3 + cards por público) são gerados pelos scripts
// Python deste repositório e não sobem pela ferramenta de texto do
// GitHub. Em vez de depender de upload binário, o build gera as
// imagens que faltarem — assim a publicação nunca sai com imagem
// quebrada no WhatsApp. Se já existirem (máquina do Thiago), não
// regenera nada. Se a geração falhar, o build para com erro claro.

import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

const IMAGENS = [
  "public/og-card-v3.jpg",
  "public/cards/pai-resumo.jpg",
  "public/cards/pai-celular.jpg",
  "public/cards/pai-explicacao.jpg",
  "public/cards/pai-ja-estudou.jpg",
  "public/cards/crianca-conquista.jpg",
  "public/cards/crianca-crescendo.jpg",
  "public/cards/colega-desafio.jpg",
  "public/cards/colega-xp.jpg",
];

// Imagens largas de push (1200x600, uma por tipo de aviso). Sem elas,
// a notificação expandida do Android cortava o card quadrado.
const IMAGENS_PUSH = [
  "public/push/teste.jpg",
  "public/push/lembrete-quarta.jpg",
  "public/push/resumo-sexta.jpg",
  "public/push/renovacao-pix.jpg",
  "public/push/carencia-cartao.jpg",
  "public/push/repeticao.jpg",
  "public/icons/icon-push-512.png",
];

function pronta(rel) {
  const caminho = join(raiz, rel);
  return existsSync(caminho) && statSync(caminho).size > 20000;
}

function rodar(comando, args) {
  execFileSync(comando, args, { cwd: raiz, stdio: "inherit" });
}

function gerarComPython() {
  rodar("python3", ["scripts/gerar-og-card.py"]);
  rodar("python3", ["scripts/gerar-cards-compartilhar.py"]);
  rodar("python3", ["scripts/gerar-badge.py"]);
  rodar("python3", ["scripts/gerar-push-imagens.py"]);
}

const faltando = [...IMAGENS, ...IMAGENS_PUSH].filter((rel) => !pronta(rel));
// Badge do push: pequeno por natureza, limiar próprio.
const badge = join(raiz, "public/icons/badge-96.png");
const badgePronto = existsSync(badge) && statSync(badge).size > 500;
if (faltando.length === 0 && badgePronto) {
  console.log("Imagens de compartilhamento já existem; nada a gerar.");
} else {
  console.log(`Gerando imagens de compartilhamento: ${faltando.join(", ")}`);
  try {
    gerarComPython();
  } catch {
    // Ambiente de publicação pode não ter Pillow: instala e tenta de novo.
    console.log("Pillow ausente; instalando para gerar as imagens...");
    rodar("python3", ["-m", "pip", "install", "--user", "--quiet", "Pillow"]);
    gerarComPython();
  }
  const aindaFaltando = [...IMAGENS, ...IMAGENS_PUSH].filter((rel) => !pronta(rel));
  if (aindaFaltando.length > 0) {
    console.error(
      `ERRO: imagens não geradas: ${aindaFaltando.join(", ")}. ` +
        "Build interrompido para não publicar imagem quebrada.",
    );
    process.exit(1);
  }
  console.log("Imagens de compartilhamento geradas.");
}
