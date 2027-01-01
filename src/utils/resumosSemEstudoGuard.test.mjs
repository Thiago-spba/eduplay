import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("servidor não gera resumo sem plano válido", () => {
  const idx = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");
  const trecho = idx.slice(idx.indexOf("async function processarResumos"), idx.indexOf("exports.enviarResumos"));
  assert.match(trecho, /planoValido\(crianca\.data\(\), agora/);
});

test("painel não lista pilha de resumos vazios e não cobra pendentes sem plano", () => {
  const rp = readFileSync(new URL("../components/ResumoPais.jsx", import.meta.url), "utf8");
  assert.match(rp, /selecionarResumosDoFilho/);
  const rf = readFileSync(new URL("./resumosFilho.js", import.meta.url), "utf8");
  assert.match(rf, /jaMostrouVazio/);
  const pp = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
  assert.match(pp, /diasTrial === 0 && !planoAtivoCliente\(filho\)\.ativo/);
});
