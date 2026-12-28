import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Guardas da conferência em produção de 28/12/2026.
const ler = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("demo: botão de tema fica por cima do conteúdo (toque não é interceptado)", () => {
  const demo = ler("../pages/DemoPage.jsx");
  const absolutos = demo.match(/position: "absolute", top: 16, right: 16[^}]*/g) || [];
  assert.ok(absolutos.length >= 3, "botões de tema absolutos existem");
  for (const trecho of absolutos) {
    assert.match(trecho, /zIndex: 2/, `botão de tema sem zIndex: ${trecho}`);
  }
});

test("login: só a versão nova (Google) existe no código", () => {
  const login = ler("../pages/LoginPage.jsx");
  assert.match(login, /Crie sua conta ou entre/);
  assert.doesNotMatch(login, /Esqueci minha senha|Criar conta grátis/);
});

test("cache: página antiga não volta (cache novo + conferência de atualização)", () => {
  const vite = ler("../../vite.config.js");
  assert.match(vite, /cacheName: 'paginas-v4'/);
  const main = ler("../main.jsx");
  assert.match(main, /registro\.update\(\)/);
});
