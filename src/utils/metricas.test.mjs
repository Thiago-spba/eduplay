import test from "node:test";
import assert from "node:assert/strict";
import { metricasRelatorio, totalDiasAtivos, sequenciaDeDias, recordeDeDias } from "./metricas.js";

const missao = (id, disciplina, feitaEm, feita = true) => ({ id, disciplina, feita, feitaEm });
const sessao = (id, disciplina, criadoEm, percentual = 80) => ({ id, disciplina, criadoEm, percentual, tituloMissao: id });

test("relatório: soma por disciplina iguala missões, sessão sem missão só entra na média rotulada", () => {
  const missoes = [missao("m1", "portugues", "2026-12-28"), missao("m1", "portugues", "2026-12-28"),
    missao("m2", "historia", "2026-12-28"), missao("m3", "matematica", "2026-12-28", false)];
  const sessoes = [sessao("s1", "portugues", "2026-12-28", 90), sessao("s1", "portugues", "2026-12-28", 90),
    sessao("s2", "geografia", "2026-12-28", 70), sessao("s3", "historia", "2026-12-28", 81)];
  const r = metricasRelatorio({ missoes, sessoes, periodo: "todo", hoje: "2026-12-28" });
  assert.equal(r.missoesConcluidas, 2);
  assert.equal(Object.values(r.porDisciplina).reduce((a, d) => a + d.missoes, 0), 2);
  assert.equal(r.sessoesAvaliadas, 3);
  assert.equal(r.mediaSessoes, 80); // floor, nunca arredonda para cima
});

test("missão sem sessão conta missão e não inventa média; disciplina desconhecida entra em outras", () => {
  const r = metricasRelatorio({ missoes: [missao("m1", "artes", "2026-12-28")], sessoes: [], hoje: "2026-12-28" });
  assert.equal(r.missoesConcluidas, 1);
  assert.equal(r.porDisciplina.outras.missoes, 1);
  assert.equal(r.mediaSessoes, null);
});

test("dias ativos históricos passam de 90 derivando missões/sessões e contador gravado", () => {
  const dias = Array.from({ length: 120 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 0, 1 + i)); return d.toISOString().slice(0, 10);
  });
  assert.equal(totalDiasAtivos({ progresso: { diasAtivos: dias.slice(-90) },
    missoes: dias.map((d, i) => missao(`m${i}`, "historia", d)) }), 120);
  assert.equal(totalDiasAtivos({ progresso: { diasAtivos: dias.slice(-90), totalDiasAtivosHistorico: 151 } }), 151);
});

test("sequência: fim de semana e férias não quebram; dia letivo perdido quebra", () => {
  // Sex 18/12/2026 último dia letivo; férias até 10/02/2027.
  assert.equal(sequenciaDeDias(["2026-12-16", "2026-12-17", "2026-12-18"], "2026-12-28"), 3);
  assert.equal(sequenciaDeDias(["2026-12-18", "2027-02-11"], "2027-02-11"), 2);
  assert.equal(sequenciaDeDias(["2026-12-14", "2026-12-16"], "2026-12-16"), 1);
  assert.equal(sequenciaDeDias(["2026-12-11", "2026-12-14"], "2026-12-14"), 2); // sex->seg
  assert.equal(sequenciaDeDias(["2026-12-11"], "2026-12-14"), 1); // seg ainda pode estudar
  assert.equal(sequenciaDeDias(["2026-12-11"], "2026-12-15"), 0); // seg letiva passou
  assert.equal(sequenciaDeDias(["2026-12-18", "2026-12-21"], "2026-12-21", { continuarNasFerias: true }), 2);
  assert.equal(recordeDeDias(["2026-12-14", "2026-12-15", "2026-12-17", "2026-12-18"]), 2);
});

import { evolucaoAprendizado } from "./metricas.js";
test("evolução semana/mês/bimestre: vazio é ausência, filtro e comparação com amostra", () => {
  const missoes = [
    missao("a1", "matematica", "2026-12-14"), missao("a2", "matematica", "2026-12-15"),
    missao("a3", "portugues", "2026-12-15"), missao("a4", "matematica", "2026-12-16"),
    missao("a5", "matematica", "2026-12-17"), missao("a6", "matematica", "2026-12-18"),
    missao("b1", "matematica", "2026-12-21"), missao("b2", "matematica", "2026-12-22"),
    missao("b3", "matematica", "2026-12-23"), missao("b4", "matematica", "2026-12-24"),
    missao("b5", "matematica", "2026-12-25"),
  ];
  const sessoes = [
    sessao("sa", "matematica", "2026-12-14", 60), sessao("sb", "matematica", "2026-12-21", 80),
  ];
  const sem = evolucaoAprendizado({ missoes, sessoes, visao: "semana", hoje: "2026-12-28" });
  assert.equal(sem.pontos.length, 8);
  assert.equal(sem.pontos[0].media, null);
  assert.equal(sem.comparacao.missoesAnterior, 5);
  assert.equal(sem.comparacao.missoesAtual, 0); // semana atual vazia
  assert.equal(sem.comparacao.amostraPequena, true);
  const mat = evolucaoAprendizado({ missoes, sessoes, visao: "mes", disciplina: "matematica", hoje: "2026-12-28" });
  assert.equal(mat.pontos.length, 6);
  assert.equal(mat.totalMissoes, 10);
  const bim = evolucaoAprendizado({ missoes, sessoes, visao: "bimestre", hoje: "2026-12-28" });
  assert.equal(bim.pontos.length, 4);
  assert.equal(bim.pontos.at(-1).label, "4º bim/26");
  assert.equal(bim.primeiraData, "2026-12-14");
  assert.equal(evolucaoAprendizado({ hoje: "2026-12-28" }).primeiraData, null);
});
