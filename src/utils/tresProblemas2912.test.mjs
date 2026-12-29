import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { destinoPush } from "./pushDestino.js";
const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (p) => fs.readFileSync(path.join(repo, p), "utf8");

test("toque na mensagem manual abre a caixa com o card", () => {
  assert.equal(destinoPush({ tipo: "manual-admin" }), "/pais?secao=visao&mensagem=ultima");
  assert.match(ler("scripts/gerar-push-sw.mjs"), /"manual-admin": "\/pais\?secao=visao&mensagem=ultima"/);
  assert.match(ler("functions/adminFamilias.js"), /mensagem=\$\{encodeURIComponent\(mensagemPainelId\)\}/);
  const caixa = ler("src/components/ResumoPais.jsx");
  assert.match(caixa, /get\("mensagem"\)/);
  assert.match(caixa, /caixa-mensagens-eduplay/);
});

test("sem faixa lateral reservada em tela estreita", () => {
  assert.doesNotMatch(ler("src/index.css"), /#root \{ padding-left: 64px; \}/);
});

test("teste de push fora da Config e fora do admin (Thiago pediu tirar)", () => {
  assert.doesNotMatch(ler("src/pages/PaisPage.jsx"), /mostrarTesteAdmin/);
  assert.doesNotMatch(ler("src/pages/AdminPage.jsx"), /TestePushAdmin/);
});
