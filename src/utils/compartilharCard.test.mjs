import { test, before } from "node:test";
import assert from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CARDS_POR_PUBLICO, escolherCard } from "./compartilharCard.js";

// Os JPGs são gerados no build (scripts/gerar-imagens.mjs) e não são
// versionados. Num clone limpo, o teste gera pelo mesmo pipeline
// oficial antes de conferir os arquivos reais — sem pular a checagem
// de existência/tamanho e sem inventar imagem de reserva.
before(() => {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const faltando = Object.values(CARDS_POR_PUBLICO).flat().some((caminho) => {
    const arquivo = join(raiz, "public", caminho);
    return !existsSync(arquivo) || statSync(arquivo).size <= 20000;
  });
  if (faltando) {
    execFileSync(process.execPath, ["scripts/gerar-imagens.mjs"], {
      cwd: raiz,
      stdio: "inherit",
      timeout: 180000,
    });
  }
});

// Cards de imagem por público (planta crescendo): cada público tem pelo
// menos 2 imagens diferentes, os arquivos existem em public/cards e o
// texto gerado pelo script não promete o que os Termos não sustentam.
test("cada público tem pelo menos 2 cards diferentes e os arquivos existem", () => {
  for (const publico of ["pai-pai", "crianca-pais", "crianca-colega"]) {
    const cards = CARDS_POR_PUBLICO[publico];
    assert.ok(cards?.length >= 2, publico);
    assert.equal(new Set(cards).size, cards.length, `cards repetidos em ${publico}`);
    for (const caminho of cards) {
      const arquivo = new URL(`../../public${caminho}`, import.meta.url);
      assert.ok(existsSync(arquivo), `falta ${caminho} mesmo após scripts/gerar-imagens.mjs`);
      assert.ok(statSync(arquivo).size > 20000, `${caminho} pequeno demais`);
      const bytes = readFileSync(arquivo);
      assert.deepEqual([...bytes.subarray(0, 3)], [0xff, 0xd8, 0xff], `${caminho} não é JPEG`);
    }
  }
});

test("escolherCard sorteia dentro do público e não inventa público", () => {
  assert.equal(escolherCard("pai-pai", () => 0), CARDS_POR_PUBLICO["pai-pai"][0]);
  assert.equal(
    escolherCard("pai-pai", () => 0.99),
    CARDS_POR_PUBLICO["pai-pai"][CARDS_POR_PUBLICO["pai-pai"].length - 1],
  );
  assert.equal(escolherCard("ninguem"), null);
});

test("texto dos cards: teste/preço corretos e nenhuma promessa proibida", () => {
  const script = readFileSync(
    new URL("../../scripts/gerar-cards-compartilhar.py", import.meta.url),
    "utf8",
  );
  assert.match(script, /5 dias úteis grátis/);
  assert.match(script, /R\$ 20\/mês/);
  assert.match(script, /sem cadastro/);
  // a única menção a "resultado garantido" é o comentário dizendo que não usa
  const semComentarios = script
    .split("\n")
    .filter((linha) => !linha.trim().startsWith("#"))
    .join("\n");
  assert.doesNotMatch(semComentarios, /resultado garantido|indique e ganhe/i);
  // card de colega é sorteado sem conferir nível/XP de quem manda
  // (pode ser criança da demo, sem conta): nada de afirmar conquista
  // nem número de XP que a missão pode não ter dado
  assert.doesNotMatch(semComentarios, /Subi de nível|\+20 XP/);
  assert.match(script, /Bora juntar /);
  // cards novos pai -> pai: método (explicar) e dor (resumo responde)
  assert.ok(CARDS_POR_PUBLICO["pai-pai"].includes("/cards/pai-explicacao.jpg"));
  assert.ok(CARDS_POR_PUBLICO["pai-pai"].includes("/cards/pai-ja-estudou.jpg"));
  assert.match(script, /Não é só responder\./);
  assert.match(script, /O resumo /);
});
