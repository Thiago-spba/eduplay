import { test } from "node:test";
import assert from "node:assert/strict";
import { statusConta } from "./statusConta.js";

test("plano pago vigente = conta ativa", () => {
  assert.equal(statusConta({ planoAtivo: true, diasTrial: 0 }).tipo, "ativa");
});
test("trial com dias = teste grátis ativo com dias restantes", () => {
  const s = statusConta({ planoAtivo: false, diasTrial: 3 });
  assert.equal(s.tipo, "teste");
  assert.equal(s.diasRestantes, 3);
});
test("sem plano e trial encerrado = conta pendente", () => {
  assert.equal(statusConta({ planoAtivo: false, diasTrial: 0 }).tipo, "pendente");
});
test("carregando (null) não afirma pendente", () => {
  assert.equal(statusConta({ planoAtivo: false, diasTrial: null }), null);
});
