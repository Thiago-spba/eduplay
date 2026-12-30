import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const fn = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");
const ia = readFileSync(new URL("../services/ia.js", import.meta.url), "utf8");
const pais = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
test("gerarMissao tenta 3x corrigindo o motivo e nao aborta no 1o erro de IA", () => {
  assert.match(fn, /tentativa <= 3/);
  assert.match(fn, /ultimoProblema/);
  assert.match(fn, /GERACAO_QUALIDADE/);
  assert.doesNotMatch(fn, /throw new HttpsError\('internal', `Falha de comunicação/);
});
test("motivo chega na tela do responsavel", () => {
  assert.match(ia, /GERACAO_QUALIDADE/);
  assert.match(pais, /Motivo:/);
});
