import { test } from "node:test";
import assert from "node:assert";
import { fmtDataSP, ehFimDeSemanaSP, estadoDescanso, ehFeriadoNacionalISO } from "./datas.js";

test("fmtDataSP sem argumento retorna hoje em SP (crash da conta Onze)", () => {
  // useTimer chama fmtDataSP() para "hoje"; sem padrão lançava TypeError
  // e a criança caía no ErrorBoundary ao entrar na home.
  assert.match(fmtDataSP(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(fmtDataSP(), fmtDataSP(new Date()));
});

test("fmtDataSP formata data dada e tolera data inválida", () => {
  assert.equal(fmtDataSP(new Date("2026-12-23T15:00:00Z")), "2026-12-23");
  assert.match(fmtDataSP(new Date("invalida")), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(fmtDataSP(null), /^\d{4}-\d{2}-\d{2}$/);
});

test("ehFimDeSemanaSP sem argumento não lança", () => {
  assert.equal(typeof ehFimDeSemanaSP(), "boolean");
  assert.equal(ehFimDeSemanaSP(new Date("2026-12-23T15:00:00Z")), false); // quarta
  assert.equal(ehFimDeSemanaSP(new Date("2026-12-26T15:00:00Z")), true); // sábado
});

test("estadoDescanso: sexta 18h trava, volta segunda 6h; feriado trava", () => {
  const sp = (iso, hora) => new Date(`${iso}T${String(hora + 3).padStart(2, "0")}:00:00Z`);
  // Sexta comum fora das férias; 18/12/2026 é o último dia de aula e
  // a volta passa a ser o fim das férias (11/02/2027).
  assert.equal(estadoDescanso(sp("2026-12-11", 17)).bloqueado, false);
  assert.equal(estadoDescanso(sp("2026-12-11", 18)).voltaISO, "2026-12-14");
  assert.equal(estadoDescanso(sp("2026-12-14", 5)).bloqueado, true);
  assert.equal(estadoDescanso(sp("2026-12-14", 6)).bloqueado, false);
  assert.equal(estadoDescanso(sp("2026-12-18", 18)).voltaISO, "2027-02-11");
  assert.equal(estadoDescanso(sp("2026-04-21", 10)).motivo, "feriado"); // Tiradentes, terça
  assert.equal(ehFeriadoNacionalISO("2026-02-17"), true); // terça de Carnaval
  assert.equal(ehFeriadoNacionalISO("2026-06-04"), true); // Corpus Christi
});
