import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { ehFeriasEscolaresISO, ehDiaLetivoISO, estadoDescanso, serieEfetiva, ancoraSerieAutomatica, anoLetivoAtual } from "./datas.js";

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
  assert.match(pais, /serieManual: s\.id/);
  assert.match(pais, /Escolha do responsável/);
  assert.match(pais, /<strong>Automático<\/strong> valendo/);
  assert.match(pais, /serie: serieEfetiva\(crianca\)/);
  assert.match(pais, /\{ bimestreManual: b\.id \}/);
  assert.match(pais, /bimestreManual: null/);
  assert.match(pais, /bimestre: bimestreEfetivo\(crianca\.bimestreManual\)/);
  assert.match(pais, /const serie = config\.serie;/);
  assert.match(pais, /Escolha do responsável/);
  assert.match(pais, /Voltar ao automático/);
  // Voltar ao automático grava no servidor: a escrita direta dos 6
  // campos falhava nas regras em produção (28/12/2026).
  assert.match(pais, /httpsCallable\(functions, "voltarSerieAutomatico"\)\(\{ criancaId: filho\.id \}\)/);
  const index = ler("../../functions/index.js");
  assert.match(index, /exports\.voltarSerieAutomatico = onCall/);
  assert.match(index, /snap\.data\(\)\.parentId !== request\.auth\.uid/);
  const db = ler("../services/db.js");
  assert.match(db, /export function bimestreEfetivo/);
  const rules = ler("../../firestore.rules");
  assert.match(rules, /'serie', 'bimestreManual'/);
});

test("ferias: sem geracao automatica, sem push, atraso nao conta ferias", () => {
  const index = ler("../../functions/index.js");
  // Férias opcionais: geração automática e push decidem por criança.
  assert.match(index, /hojeEhFerias && !continuarNasFerias\(criancaData\)/);
  assert.match(index, /ferias: ehFeriasEscolaresISO\(hojeISO\) &&\s+criancasValidas\.every\(d => !continuarNasFerias\(d\.data\(\)\)\)/);
  assert.match(index, /bimestreEfetivo\(criancaData\.bimestreManual\)/);
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /ehDiaLetivoISO\(cursor, \{ continuarNasFerias \}\)/);
  assert.match(pais, /Férias escolares/);
});

test("cliente: virada em 01/01, manual prevalece e ancora volta ao automatico", () => {
  const sp = (iso, hora) => new Date(`${iso}T${String(hora + 3).padStart(2, "0")}:00:00Z`);
  assert.equal(anoLetivoAtual(sp("2026-12-28", 10)), 2026);
  assert.equal(serieEfetiva({ serie: "6ano", serieAno: 2026 }, new Date("2027-01-01T02:59:00Z")), "6ano");
  assert.equal(serieEfetiva({ serie: "6ano", serieAno: 2026 }, sp("2027-01-01", 0)), "7ano");
  assert.equal(serieEfetiva({ serie: "7ano", serieAno: 2027 }, sp("2026-12-28", 10)), "6ano");
  const manual = { serie: "6ano", serieAno: 2027, serieManual: "6ano", serieAutomaticaBase: "7ano", serieAutomaticaAno: 2027 };
  assert.equal(serieEfetiva(manual, sp("2027-01-15", 10)), "6ano");
  assert.deepEqual(ancoraSerieAutomatica(manual, sp("2027-01-15", 10)), { serie: "7ano", serieAno: 2027 });
});
