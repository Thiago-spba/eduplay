import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { ehFeriasEscolaresISO, ehDiaLetivoISO, estadoDescanso } from "./datas.js";

const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("ferias escolares no cliente espelham o servidor", () => {
  assert.equal(ehFeriasEscolaresISO("2026-12-18"), false);
  assert.equal(ehFeriasEscolaresISO("2026-12-28"), true);
  assert.equal(ehFeriasEscolaresISO("2027-02-10"), true);
  assert.equal(ehFeriasEscolaresISO("2027-02-11"), false);
  assert.equal(ehDiaLetivoISO("2026-12-28"), false);
  const d = estadoDescanso(new Date("2026-12-28T13:00:00Z")); // 10h SP
  assert.equal(d.bloqueado, true);
  assert.equal(d.motivo, "ferias");
  assert.equal(d.voltaISO, "2027-02-11");
});

test("escolha manual de serie/bimestre vale e e gravada na crianca", () => {
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /\{ serie: s\.id, serieAno: anoLetivoAtual\(\) \}/);
  assert.match(pais, /serie: serieEfetiva\(crianca\)/);
  assert.match(pais, /AjusteFonteInline/);
  const fonte = ler("../components/ControleFonte.jsx");
  assert.match(fonte, /export function AjusteFonteInline/);
  assert.match(pais, /\{ bimestreManual: b\.id \}/);
  assert.match(pais, /\{ bimestreManual: null \}/);
  assert.match(pais, /bimestre: bimestreEfetivo\(crianca\.bimestreManual\)/);
  assert.match(pais, /const serie = config\.serie;/);
  assert.match(pais, /Valendo a sua escolha/);
  assert.match(pais, /Voltar ao automático/);
  const db = ler("../services/db.js");
  assert.match(db, /export function bimestreEfetivo/);
  const rules = ler("../../firestore.rules");
  assert.match(rules, /'serie', 'bimestreManual'/);
});

test("ferias: sem geracao automatica, sem push, atraso nao conta ferias", () => {
  const index = ler("../../functions/index.js");
  assert.match(index, /ehFeriadoNacionalISO\(hoje\) \|\| ehFeriasEscolaresISO\(hoje\)/);
  assert.match(index, /ferias: ehFeriasEscolaresISO\(hojeISO\)/);
  assert.match(index, /bimestreEfetivo\(criancaData\.bimestreManual\)/);
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /if \(ehDiaLetivoISO\(cursor\)\) n\+\+/);
  assert.match(pais, /Férias escolares/);
});
