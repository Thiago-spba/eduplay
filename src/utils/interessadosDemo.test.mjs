import { test } from "node:test";
import assert from "node:assert";
import { interessadosParaCsv } from "./interessadosDemo.js";

test("CSV de interessados leva e-mail, escolha e consentimento", () => {
  const csv = interessadosParaCsv([{
    email: "responsavel@escola.com.br",
    criadoEm: "2026-12-23T23:00:00.000Z",
    origem: "demo",
    serie: "7ano",
    bimestre: "2bimestre",
    disciplina: "matematica",
    status: "concluido",
    consentimentoNovidades: true,
    verificacaoStatus: "nao_iniciada",
  }]);
  assert.match(csv, /^email;data;origem;serie;bimestre;disciplina;status;consentimento_novidades;verificacao_email/);
  assert.match(csv, /responsavel@escola\.com\.br;2026-12-23T23:00:00\.000Z;demo;7ano;2bimestre;matematica;concluido;sim;nao_iniciada/);
});

test("CSV escapa separador e aspas", () => {
  const csv = interessadosParaCsv([{ email: 'a;"b@escola.com.br' }]);
  assert.ok(csv.includes('"a;""b@escola.com.br"'));
});
