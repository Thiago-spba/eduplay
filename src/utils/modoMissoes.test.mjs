import { test } from "node:test";
import assert from "node:assert";
import {
  modoAutomaticoAtivo,
  mensagemTudoEmDia,
  mensagemSemMissao,
  mensagemFimDeSemanaRodape,
  mensagemProximaMissao,
} from "./modoMissoes.js";

// Datas ao meio-dia em SP (2026-12-23 é quarta; 25 sexta; 26 sábado)
const QUARTA = new Date("2026-12-23T12:00:00-03:00");
const SEXTA = new Date("2026-12-25T12:00:00-03:00");
const SABADO = new Date("2026-12-26T12:00:00-03:00");
const DOMINGO = new Date("2026-12-27T12:00:00-03:00");

const AUTO = { autoMissoes: true };
const MANUAL = { autoMissoes: false };

test("modoAutomaticoAtivo: só com autoMissoes e sem pausas", () => {
  assert.equal(modoAutomaticoAtivo(AUTO), true);
  assert.equal(modoAutomaticoAtivo(MANUAL), false);
  assert.equal(modoAutomaticoAtivo({}), false); // sem espelho ainda = manual
  assert.equal(modoAutomaticoAtivo(null), false);
  assert.equal(modoAutomaticoAtivo({ autoMissoes: true, autoPausadaPorInatividade: true }), false);
  assert.equal(modoAutomaticoAtivo({ autoMissoes: true, missoesPausadas: true }), false);
});

test("mensagemTudoEmDia: manual pede ao responsável, automático promete a madrugada", () => {
  assert.equal(mensagemTudoEmDia(MANUAL, QUARTA), "Seu responsável pode gerar novas quando quiser.");
  assert.equal(mensagemTudoEmDia({}, QUARTA), "Seu responsável pode gerar novas quando quiser.");
  assert.equal(mensagemTudoEmDia(AUTO, QUARTA), "Amanhã cedinho chegam missões novas para você.");
});

test("mensagemTudoEmDia automático: sexta e sábado não prometem amanhã", () => {
  for (const dia of [SEXTA, SABADO]) {
    assert.equal(
      mensagemTudoEmDia(AUTO, dia),
      "Na próxima manhã de aula chegam missões novas para você.",
    );
  }
});

test("mensagemTudoEmDia automático: domingo promete segunda cedinho", () => {
  assert.equal(mensagemTudoEmDia(AUTO, DOMINGO), "Amanhã cedinho chegam missões novas para você.");
});

test("mensagemSemMissao: vazia segue o modo", () => {
  assert.match(mensagemSemMissao(MANUAL, QUARTA), /Peça para o responsável gerar/);
  assert.equal(mensagemSemMissao(AUTO, QUARTA), "Amanhã cedinho chegam missões novas para você.");
  assert.equal(mensagemSemMissao(AUTO, SABADO), "Na próxima manhã de aula chegam missões novas para você.");
});

test("mensagemFimDeSemanaRodape: manual não promete missão na segunda", () => {
  assert.match(mensagemFimDeSemanaRodape(AUTO), /te esperam na segunda-feira/);
  assert.match(mensagemFimDeSemanaRodape(MANUAL), /responsável pode gerar/);
  assert.doesNotMatch(mensagemFimDeSemanaRodape(MANUAL), /te esperam/);
});

test("mensagemProximaMissao: manual não promete amanhã", () => {
  const msg = mensagemProximaMissao(MANUAL, QUARTA);
  assert.match(msg, /responsável pode gerar/);
  assert.doesNotMatch(msg, /Amanhã tem missão/);
});

test("mensagemProximaMissao: automático em dia útil promete amanhã", () => {
  assert.equal(
    mensagemProximaMissao(AUTO, QUARTA),
    "Mandou bem! Amanhã tem missão nova esperando por você.",
  );
});

test("mensagemProximaMissao: automático na sexta aponta a segunda", () => {
  const msg = mensagemProximaMissao(AUTO, SEXTA);
  assert.match(msg, /fim de semana/);
  assert.match(msg, /Na segunda tem missão nova/);
});

test("mensagemProximaMissao: automático respeita feriado injetado", () => {
  const ehFeriado = (d) => d.getDate() === 24; // quinta 24/12 como feriado no teste
  const msg = mensagemProximaMissao(AUTO, QUARTA, ehFeriado);
  assert.match(msg, /Amanhã é feriado/);
  assert.match(msg, /Na sexta tem missão nova/);
});
