import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
const ler = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

// 28/12/2026: execuções 61 e 62 da publicação falharam no deploy das
// funções antes do hosting; produção ficou na versão velha quebrada.
// Causa: adiarPush usava onRequest antes da declaração dele, que só
// aparecia ~160 linhas depois (ReferenceError ao carregar o código).
// O workflow não pode ser alterado pela integração (sem permissão
// Workflows), então a proteção é: o código das funções carrega sem
// erro e o site publica um marcador de versão conferível no ar.
test("funções carregam: onRequest importado no topo, sem declaração tardia", () => {
  const idx = ler("../../functions/index.js");
  const importTopo = idx.indexOf("onCall, onRequest, HttpsError");
  const primeiroUso = idx.indexOf("exports.adiarPush = onRequest(");
  assert.ok(importTopo > -1, "onRequest importado junto do onCall no topo");
  assert.ok(primeiroUso > importTopo, "primeiro uso depois do import");
  assert.equal(idx.match(/const \{ onRequest \}/g), null,
    "sem segunda declaração de onRequest no meio do arquivo");
  assert.match(idx, /exports\.adiarPush = onRequest\(\{[^}]*invoker: 'public'/,
    "adiarPush público para o service worker chamar");
});

test("build gera o marcador de versão", () => {
  const pkg = JSON.parse(ler("../../package.json"));
  assert.match(pkg.scripts.build, /gerar-versao\.mjs/);
  assert.match(ler("../../scripts/gerar-versao.mjs"), /GITHUB_SHA/);
});
