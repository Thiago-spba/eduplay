// Regressão do print do Thiago: card do diagnóstico com frase duplicada
// e estado "pedida" sem ação. Sucesso não repete o texto de estado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pais = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
const crianca = readFileSync(new URL("../components/DiagnosticoCrianca.jsx", import.meta.url), "utf8");

test("sucesso do diagnóstico não duplica a frase de estado", () => {
  assert.ok(!pais.includes("setDiagMsg(`Avaliação pedida:"), "diagMsg de sucesso duplicava o card");
  assert.ok(!pais.includes("setDiagMsg(`Revisão agendada"), "diagMsg duplicava a revisão agendada");
  assert.equal((pais.match(/Avaliação pedida/g) || []).length, 1);
});

test("estado pendente diz o próximo passo e tem botão que responde", () => {
  assert.ok(pais.includes("nada para tocar aqui"));
  assert.ok(pais.includes("Começar a avaliação"));
  assert.ok(pais.includes("Copiar link da tela de"));
});

test("criança no descanso vê aviso, não botão que falha", () => {
  assert.ok(crianca.includes("estadoDescanso"));
  assert.ok(crianca.includes("espera o descanso"));
});
