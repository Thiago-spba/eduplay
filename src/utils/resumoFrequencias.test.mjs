import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarFrequencias, algumaFrequenciaLigada } from "./resumoFrequencias.js";
import { proximosResumos } from "./datas.js";

test("migração: campo antigo vira só aquela frequência ligada", () => {
  assert.deepEqual(normalizarFrequencias({ resumoFrequencia: "diario" }),
    { diario: true, semanal: false, mensal: false });
  assert.deepEqual(normalizarFrequencias({ resumoFrequencia: "desligado" }),
    { diario: false, semanal: false, mensal: false });
  assert.deepEqual(normalizarFrequencias({}), { diario: false, semanal: true, mensal: false });
  assert.deepEqual(
    normalizarFrequencias({ resumoFrequencia: "diario", resumoFrequencias: { diario: true, semanal: true, mensal: false } }),
    { diario: true, semanal: true, mensal: false });
});

test("próximos resumos mostram diário e semanal juntos, com data concreta", () => {
  const segunda = new Date("2026-12-28T10:00:00-03:00");
  const ps = proximosResumos({ diario: true, semanal: true, mensal: false }, segunda);
  assert.deepEqual(ps.map((p) => p.freq), ["diario", "semanal"]);
  // 28/12/2026 é férias escolares: próximo diário é a volta às aulas
  // (11/02/2027) e o semanal é a sexta daquela semana (12/02).
  assert.match(ps[0].label, /quinta-feira, 11\/02, às 20h/);
  assert.match(ps[1].label, /sexta-feira, 12\/02, às 20h/);
  assert.deepEqual(proximosResumos({ diario: false, semanal: false, mensal: false }, segunda), []);
  assert.equal(algumaFrequenciaLigada({ diario: false, semanal: false, mensal: false }), false);
  assert.equal(algumaFrequenciaLigada({ resumoFrequencia: "diario" }), true);
});
