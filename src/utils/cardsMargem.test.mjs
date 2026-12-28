import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

// Relato do Thiago (28/12/2026): card compartilhado no WhatsApp com
// letra cortada nas bordas ("aprendendo de verdade."). Causa: o
// ambiente de publicação não tem a fonte Noto e cai para DejaVu,
// mais larga; o título media 1109px numa imagem de 1080. A correção
// é margem segura + fonte medida e encolhida até caber, com trava
// que para a geração em vez de publicar cortado.
test("cards: margem segura e fonte que cabe, medida no gerador", () => {
  const py = ler("scripts/gerar-cards-compartilhar.py");
  assert.match(py, /MARGEM_SEGURA = 72/);
  assert.match(py, /LARGURA_UTIL = W - 2 \* MARGEM_SEGURA/);
  assert.match(py, /def fonte_que_cabe/);
  // título, subtítulo e rodapé passam pelo ajuste — nenhum tamanho fixo
  assert.match(py, /def titulo[\s\S]*?fonte_que_cabe\(d, textos, fonte_titulo, tamanho\)/);
  assert.match(py, /def subtitulo[\s\S]*?fonte_que_cabe/);
  assert.match(py, /def rodape[\s\S]*?fonte_que_cabe\(d, \[cta\]/);
  assert.match(py, /def rodape[\s\S]*?fonte_que_cabe\(d, \[linha_preco\]/);
  // trava: não coube nem no menor tamanho, a geração para
  assert.match(py, /assert largura <= largura_max/);
  // cabeçalho dentro da margem
  assert.match(py, /W - MARGEM_SEGURA/);
});

test("og-card: margem segura e fonte que cabe por coluna", () => {
  const py = ler("scripts/gerar-og-card.py");
  assert.match(py, /MARGEM = 56/);
  assert.match(py, /def fonte_que_cabe/);
  assert.doesNotMatch(py, /texto\(32,/);
  assert.doesNotMatch(py, /texto\(912,/);
});
