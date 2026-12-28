import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const landing = fs.readFileSync(path.join(raiz, "pages/LandingPage.jsx"), "utf8");

// Relato do Thiago (28/12/2026): tocar em "Sou responsável" ou
// "Sou estudante" não levava direto; ficava travado na página e só
// entrava tocando em "Entrar". As abas só trocavam o modo visual.
test("tocar no público navega direto, sem depender de Entrar", () => {
  assert.match(landing, /onClick=\{\(\) => irParaPublico\("estudante"\)\}/);
  assert.match(landing, /onClick=\{\(\) => irParaPublico\("responsavel"\)\}/);
  // nenhuma aba pode ser só troca visual de modo
  assert.doesNotMatch(landing, /onClick=\{\(\) => setPublico\(/);
  // estudante vai para a tela do código; responsável, login/painel
  assert.match(landing, /escolhido === "estudante"[\s\S]*?onComecar\(\)/);
  assert.match(landing, /onResponsavel\(\)/);
});

test("abertura continua no responsável, com teste e demo visíveis", () => {
  assert.match(landing, /useState\("responsavel"\)/);
  assert.match(landing, /Testar 5 dias úteis grátis/);
  assert.match(landing, /Testar uma mini-missão grátis/);
  assert.match(landing, /aria-label="Sou estudante — entrar com meu código"/);
  assert.match(landing, /aria-label="Sou responsável — criar conta ou entrar"/);
});
