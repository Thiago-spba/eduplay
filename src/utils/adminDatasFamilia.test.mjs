import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");

test("Admin rotula família, teste da família e entrada individual", () => {
  const admin = ler("src/components/AdminFamilias.jsx");
  assert.match(admin, /cadastro da família/);
  assert.match(admin, /teste grátis da família/);
  assert.match(admin, /Filho adicionado depois não ganha novo teste/);
  assert.match(admin, /entradaFilhoTexto\(filho\)/);
  assert.match(admin, /data de entrada não registrada/);
  assert.match(admin, /acessoFilhoTexto\(filho\)/);
  assert.doesNotMatch(admin, /Cadastro \{dataCurta\(f\.criadoEm\)\}/);
});

test("novo filho grava criadoEm do servidor depois dos dados recebidos", () => {
  const db = ler("src/services/db.js");
  const trecho = db.slice(db.indexOf("export async function criarCrianca"));
  assert.ok(trecho.indexOf("...dados") < trecho.indexOf("criadoEm: serverTimestamp()"));
});
