import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const codigo = fs.readFileSync(path.join(raiz, "pages/CodigoPage.jsx"), "utf8");
const app = fs.readFileSync(path.join(raiz, "App.jsx"), "utf8");

// Conferência em produção (28/12/2026): na tela do código da criança,
// o botão "← Voltar" foi tocado duas vezes e não voltou; o voltar do
// navegador também não saiu. Causa: a tela é estado (viaLanding) na
// mesma URL da inicial e o botão chamava navigate(-1), sem entrada
// anterior no histórico. A página ainda passava onVoltar/onRegister
// que a tela ignorava.
test("Voltar da tela do código fecha pelo onVoltar, sem navigate(-1)", () => {
  assert.match(codigo, /onVoltar/);
  assert.match(codigo, /if \(typeof onVoltar === "function"\) onVoltar\(\);/);
  assert.doesNotMatch(codigo, /onClick=\{\(\) => navigate\(-1\)\}/);
  assert.match(codigo, /aria-label="Voltar para a página inicial"/);
});

test("App empurra entrada no histórico e o voltar do navegador fecha", () => {
  assert.match(app, /pushState\(\{ eduplayCodigo: true \}/);
  assert.match(app, /addEventListener\("popstate"/);
  assert.match(app, /onVoltar=\{fecharCodigo\}/);
});

test("código válido registra pelo onRegister (troca a tela de verdade)", () => {
  assert.match(codigo, /await onRegister\(crianca\.nome/);
});
