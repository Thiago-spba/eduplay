import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Orientação Familiar (aba Família do painel): aviso de que não
// substitui a consulta de um profissional bem visível (topo e
// rodapé da aba) e dados reais agregados enviados à orientação.
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

test("orientação familiar: aviso de profissional claro no topo e no rodapé", () => {
  const pais = ler("pages/PaisPage.jsx");
  assert.ok(pais.includes("Não realiza diagnósticos"));
  assert.ok(pais.includes("não substitui a consulta"));
  assert.ok(pais.includes("de um profissional de saúde, psicólogo ou professor"));
  assert.ok(pais.includes("não substitui a\n        consulta de um profissional"));
  // Compartilhar no WhatsApp leva o aviso junto.
  assert.ok(pais.includes("Estas orientações não substituem avaliação profissional."));
});

test("orientação familiar: dados reais agregados vão junto, sem nome inventado", () => {
  const pais = ler("pages/PaisPage.jsx");
  assert.ok(pais.includes("const contexto = historico && historico.total > 0"));
  assert.ok(pais.includes("fn({ messages: novas, contexto })"));
});
