import { test } from "node:test";
import assert from "node:assert";
import { precoFamilia, rotuloFilhos } from "./precos.js";

test("preço família: 20/35/50 mensal e 180/315/450 anual", () => {
  assert.equal(precoFamilia(1), 20);
  assert.equal(precoFamilia(2), 35);
  assert.equal(precoFamilia(3), 50);
  assert.equal(precoFamilia(1, "anual"), 180);
  assert.equal(precoFamilia(2, "anual"), 315);
  assert.equal(precoFamilia(3, "anual"), 450);
  assert.equal(rotuloFilhos(1), "1 filho");
  assert.equal(rotuloFilhos(2), "2 filhos");
});
