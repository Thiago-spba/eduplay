// Testes da marca persistente do aparelho (lógica pura).
// Rodar: node --test src/utils/marcaAparelho.test.mjs
import { test } from "node:test";
import assert from "node:assert";
import { parseMarca, combinarMarcas } from "./marcaAparelho.js";

const ID = "123e4567-e89b-12d3-a456-426614174000";

test("parseMarca aceita marca válida e rejeita lixo", () => {
  assert.deepStrictEqual(
    parseMarca(JSON.stringify({ id: ID, testeUsadoEm: "2026-12-21T15:00:00.000Z" })),
    { id: ID, testeUsadoEm: "2026-12-21T15:00:00.000Z" },
  );
  assert.deepStrictEqual(parseMarca(JSON.stringify({ id: ID })), {
    id: ID,
    testeUsadoEm: null,
  });
  assert.strictEqual(parseMarca("não é json"), null);
  assert.strictEqual(parseMarca(JSON.stringify({ id: "curto" })), null);
  assert.strictEqual(parseMarca(null), null);
  // Data inválida não derruba a marca, só perde a data.
  assert.deepStrictEqual(
    parseMarca(JSON.stringify({ id: ID, testeUsadoEm: "ontem" })),
    { id: ID, testeUsadoEm: null },
  );
});

test("combinarMarcas: qualquer cópia dizendo 'já usou' marca o aparelho", () => {
  // Apagou o localStorage, mas IndexedDB/Cache lembram.
  const marca = combinarMarcas([
    null,
    JSON.stringify({ id: ID, testeUsadoEm: "2026-12-21T15:00:00.000Z" }),
    null,
  ]);
  assert.strictEqual(marca.id, ID);
  assert.strictEqual(marca.testeUsadoEm, "2026-12-21T15:00:00.000Z");
});

test("combinarMarcas: vale a data de uso mais antiga entre as cópias", () => {
  const marca = combinarMarcas([
    JSON.stringify({ id: ID, testeUsadoEm: "2026-12-28T15:00:00.000Z" }),
    JSON.stringify({ id: ID, testeUsadoEm: "2026-12-21T15:00:00.000Z" }),
  ]);
  assert.strictEqual(marca.testeUsadoEm, "2026-12-21T15:00:00.000Z");
});

test("combinarMarcas: aparelho limpo não tem marca", () => {
  assert.strictEqual(combinarMarcas([null, null, "lixo"]), null);
  assert.strictEqual(combinarMarcas([]), null);
});
