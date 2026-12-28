import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
const ler = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("erro de chunk velho (MIME) dispara auto-recuperacao", () => {
  const eb = ler("../components/ErrorBoundary.jsx");
  assert.match(eb, /Failed to load module script/);
  assert.match(eb, /MIME type/);
  assert.match(eb, /setTimeout/); // trava só libera após 15s sem erro
});

test("precache atomico de todos os chunks e cache de paginas novo", () => {
  const vite = ler("../../vite.config.js");
  assert.match(vite, /globPatterns: \['assets\/\*\.js', 'assets\/\*\.css'\]/);
  assert.match(vite, /cacheName: 'paginas-v3'/);
});
