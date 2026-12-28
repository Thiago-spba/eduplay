// Guarda de legibilidade (2026-12-28): os pares de cor principais
// dos dois temas precisam manter contraste mínimo de texto (4,5:1).
// Lê as variáveis reais do index.css — se alguém clarear uma cor de
// texto, o teste quebra antes de chegar na tela do pai/criança.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

function variaveis(bloco) {
  const vars = {};
  for (const m of bloco.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) {
    vars[m[1]] = m[2];
  }
  return vars;
}

const claro = variaveis(css.split('[data-tema="escuro"]')[0]);
const escuro = variaveis(css.split('[data-tema="escuro"]')[1] || "");

function luminancia(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contraste(a, b) {
  const [la, lb] = [luminancia(a), luminancia(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

for (const [nome, v] of [["claro", claro], ["escuro", escuro]]) {
  test(`tema ${nome}: textos legíveis sobre fundo e card`, () => {
    for (const texto of ["--text-principal", "--text-secundario", "--text-muted", "--accent"]) {
      for (const fundo of ["--bg-principal", "--bg-card"]) {
        const c = contraste(v[texto], v[fundo]);
        assert.ok(c >= 4.5, `${nome} ${texto} sobre ${fundo}: ${c.toFixed(2)} < 4,5`);
      }
    }
  });

  test(`tema ${nome}: texto sobre botão accent legível`, () => {
    const c = contraste(v["--sobre-accent"], v["--accent"]);
    assert.ok(c >= 4.5, `${nome} --sobre-accent sobre --accent: ${c.toFixed(2)} < 4,5`);
  });

  test(`tema ${nome}: erro legível`, () => {
    const c = contraste(v["--danger-text"], v["--danger-bg"]);
    assert.ok(c >= 4.5, `${nome} danger: ${c.toFixed(2)} < 4,5`);
  });
}
