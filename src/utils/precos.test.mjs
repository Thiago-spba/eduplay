import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  precoFamilia,
  rotuloFilhos,
  precoTexto,
  tabelaPrecosTexto,
  rotuloAdicionarFilhos,
  textoPorDia,
} from "./precos.js";

test("preço família: 20/35/50 mensal e 180/315/450 anual", () => {
  assert.equal(precoFamilia(1), 20);
  assert.equal(precoFamilia(2), 35);
  assert.equal(precoFamilia(3), 50);
  assert.equal(precoFamilia(1, "anual"), 180);
  assert.equal(precoFamilia(2, "anual"), 315);
  assert.equal(precoFamilia(3, "anual"), 450);
  assert.equal(rotuloFilhos(1), "1 filho");
  assert.equal(rotuloFilhos(2), "2 filhos");
  assert.equal(precoTexto(2), "R$ 35/mês");
  assert.equal(precoTexto(3, "anual"), "R$ 450/ano");
  assert.match(tabelaPrecosTexto(), /1 filho R\$ 20\/mês, 2 filhos R\$ 35\/mês e 3 filhos R\$ 50\/mês/);
});

test("rótulo de adicionar filho mostra o TOTAL da família, nunca preço trocado", () => {
  // Cadastro inicial: quantidade = total, preço daquela quantidade.
  assert.equal(rotuloAdicionarFilhos(0, 1), "1 filho: R$ 20/mês");
  assert.equal(rotuloAdicionarFilhos(0, 2), "2 filhos: R$ 35/mês");
  assert.equal(rotuloAdicionarFilhos(0, 3), "3 filhos: R$ 50/mês");
  // Já tem 1 em casa (o erro que o Thiago viu: "1 filho R$ 35/mês").
  assert.equal(rotuloAdicionarFilhos(1, 1), "Adicionar o 2º filho — família com 2 filhos: R$ 35/mês");
  assert.equal(rotuloAdicionarFilhos(1, 2), "Adicionar o 2º e o 3º filho — família com 3 filhos: R$ 50/mês");
  assert.equal(rotuloAdicionarFilhos(2, 1), "Adicionar o 3º filho — família com 3 filhos: R$ 50/mês");
});

test("texto por dia é verdade para cada tamanho de família", () => {
  assert.equal(textoPorDia(1), "menos de R$ 1 por dia");
  assert.equal(textoPorDia(2), "pouco mais de R$ 1 por dia");
  assert.equal(textoPorDia(3), "menos de R$ 2 por dia");
});

// ── Regressão: preço escrito na mão fora de precos.js ──
// Toda tela de venda deve usar precoFamilia/precoTexto/tabelaPrecosTexto.
// Valor de plano digitado em JSX foi a origem dos preços conflitantes.
// Exceções legítimas: conteúdo de exercício (content.js) e comparação
// com cursinho (R$ 400) — nunca preço do EduPlay.
const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
function arquivos(dir) {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(jsx|js)$/.test(nome) && !nome.includes(".test.") && !nome.includes(".bak-")
      ? [caminho]
      : [];
  });
}

test("nenhum preço do plano escrito na mão fora de precos.js", () => {
  const proibidos = [
    /R\$\s?(20|35|50|180|315|450)\b/, // valores da tabela
    />\s*(20|35|50)\s*</, // número grande solto no card de preço
    /19,90|24,90|99,90/, // preços antigos
    /R\$\s?(30|200)\b/, // preços antigos da vistoria 24/12 (família 2-3 / ano)
    /2 a 3 (crianças|filhos)/, // faixa antiga de preço família
  ];
  const ofensores = [];
  for (const caminho of arquivos(SRC)) {
    if (caminho.endsWith(join("utils", "precos.js"))) continue;
    if (caminho.endsWith(join("utils", "content.js"))) continue; // exercícios
    const texto = readFileSync(caminho, "utf8");
    texto.split("\n").forEach((linha, i) => {
      if (proibidos.some((re) => re.test(linha))) {
        ofensores.push(`${caminho.slice(SRC.length + 1)}:${i + 1}: ${linha.trim().slice(0, 110)}`);
      }
    });
  }
  assert.deepEqual(ofensores, [], `preço na mão (use utils/precos.js):\n${ofensores.join("\n")}`);
});

test("storage vem de firebaseStorage, nunca de firebaseDb (foto falhava sempre)", () => {
  const ofensores = [];
  for (const caminho of arquivos(SRC)) {
    const texto = readFileSync(caminho, "utf8");
    if (/import\(["']\.\.\/services\/firebaseDb["']\)/.test(texto) && /\bstorage\b/.test(texto)) {
      // só acusa se desestruturar storage desse import
      if (/\{[^}]*\bstorage\b[^}]*\}\s*=\s*await import\(["']\.\.\/services\/firebaseDb["']\)/.test(texto)) {
        ofensores.push(caminho.slice(SRC.length + 1));
      }
    }
  }
  assert.deepEqual(ofensores, [], `storage importado do módulo errado: ${ofensores.join(", ")}`);
});
