import { test } from "node:test";
import assert from "node:assert";
import { pontosExplicacao, pontosBaseMissao, notaFinalMissao, mensagemResultado, tituloExplicacao } from "./notaMissao.js";
import { periodoBimestre, progressoConstancia } from "./premiacao.js";

// ── Nota 0–5: Quiz 2 + atividade 1 + explicação 2 (proposta aprovada) ──

const tudoCerto = { quiz: { a: 3, t: 3 }, atividade: { a: 1, t: 1 } };
const tudoErrado = { quiz: { a: 0, t: 3 }, atividade: { a: 0, t: 1 } };

test("pontosExplicacao: proporcional 0–10 -> 0–2, null sem avaliação", () => {
  assert.equal(pontosExplicacao(10), 2);
  assert.equal(pontosExplicacao(6), 1.2);
  assert.equal(pontosExplicacao(1), 0.2);
  assert.equal(pontosExplicacao(0), 0);
  assert.equal(pontosExplicacao(null), null);
  assert.equal(pontosExplicacao(undefined), null);
});

test("pontosBaseMissao: Quiz vale 2 e atividade vale 1, proporcionais", () => {
  assert.deepEqual(pontosBaseMissao(tudoCerto), { acertos: 3, total: 3, percentual: 100 });
  assert.deepEqual(pontosBaseMissao(tudoErrado), { acertos: 0, total: 3, percentual: 0 });
  // quiz 2/3 + atividade 1/1 = 1,33 + 1 = 2,33 de 3 (78%)
  assert.deepEqual(
    pontosBaseMissao({ quiz: { a: 2, t: 3 }, atividade: { a: 1, t: 1 } }),
    { acertos: 2.33, total: 3, percentual: 78 }
  );
});

test("notaFinalMissao: exemplos aprovados pelo Thiago", () => {
  // Print dele: quiz 0/3 + Ache o erro 0/1 + explicação 1/10 = 0,2/5 (4%)
  assert.deepEqual(notaFinalMissao(tudoErrado, 1), {
    acertos: 0.2, total: 5, percentual: 4, percentualAtividades: 0, explicacaoContou: true,
  });
  // Quiz 3/3 + Ache o erro 1/1 + explicação 2/10 = 2 + 1 + 0,4 = 3,4/5 (68%)
  assert.deepEqual(notaFinalMissao(tudoCerto, 2), {
    acertos: 3.4, total: 5, percentual: 68, percentualAtividades: 100, explicacaoContou: true,
  });
  // Quiz 2/3 + Ache o erro 1/1 + explicação 6/10 = 1,33 + 1 + 1,2 = 3,5/5 (70%)
  assert.deepEqual(notaFinalMissao({ quiz: { a: 2, t: 3 }, atividade: { a: 1, t: 1 } }, 6), {
    acertos: 3.5, total: 5, percentual: 70, percentualAtividades: 78, explicacaoContou: true,
  });
});

test("notaFinalMissao: tudo certo mantém o 5/5 merecido", () => {
  assert.deepEqual(notaFinalMissao(tudoCerto, 10), {
    acertos: 5, total: 5, percentual: 100, percentualAtividades: 100, explicacaoContou: true,
  });
});

test("notaFinalMissao: explicação vazia (nota 0) conta zero, sem apagar as atividades", () => {
  const r = notaFinalMissao(tudoCerto, 0);
  assert.equal(r.acertos, 3);
  assert.equal(r.total, 5);
  assert.equal(r.percentual, 60);
});

test("notaFinalMissao: IA falhou (null) não pune nem premia", () => {
  assert.deepEqual(notaFinalMissao(tudoCerto, null), {
    acertos: 3, total: 3, percentual: 100, percentualAtividades: 100, explicacaoContou: false,
  });
});

test("mensagemResultado: tudo fraco é honesto e incentivador, sem elogiar atividade zerada", () => {
  // Caso do print: 0,2/5, explicação 1/10, atividades 0%
  const msg = mensagemResultado(4, 1, 0);
  assert.equal(msg.ressalva, true);
  assert.doesNotMatch(msg.titulo + msg.sub, /foi bem|Excelente|Muito bem|ótima compreensão/);
  assert.match(msg.sub, /revisar|tente de novo/);
});

test("mensagemResultado: atividades boas + explicação fraca elogia atividades e pede capricho", () => {
  const msg = mensagemResultado(68, 2, 100);
  assert.equal(msg.ressalva, true);
  assert.match(msg.sub, /foi bem nas atividades/);
  assert.match(msg.sub, /explicação.*fraca/);
  assert.doesNotMatch(msg.titulo + msg.sub, /Excelente|ótima compreensão/);
});

test("mensagemResultado: atividades fracas + explicação boa valoriza a explicação e indica revisar", () => {
  const msg = mensagemResultado(36, 9, 0);
  assert.match(msg.titulo, /Boa explicação/);
  assert.match(msg.sub, /entendeu a ideia principal/);
  assert.match(msg.sub, /atividades ficaram mais difíceis/);
  assert.doesNotMatch(msg.titulo + msg.sub, /Excelente trabalho/);
});

test("mensagemResultado: tudo bom parabeniza completo; explicação mediana não é ótima compreensão", () => {
  assert.equal(mensagemResultado(100, 10, 100).titulo, "Excelente trabalho!");
  const msg = mensagemResultado(70, 6, 78);
  assert.equal(msg.titulo, "Muito bem!");
  assert.match(msg.sub, /foi bem nas atividades/);
  assert.match(msg.sub, /explicação pode ficar ainda mais completa/);
  assert.doesNotMatch(msg.titulo + msg.sub, /ótima compreensão/);
});

// ── Premiação por constância no bimestre ──
const diasEstudo = (inicio, qtd) => Array.from({ length: qtd }, (_, i) => {
  const d = new Date(`${inicio}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i);
  return d.toISOString().slice(0, 10);
});

test("bimestre calendário e meta alcançada antes do fim sem festa antecipada", () => {
  const periodo = periodoBimestre("2026-12-23");
  assert.equal(periodo.inicio, "2026-11-01");
  assert.equal(periodo.fimCalendario, "2026-12-31");
  const p = progressoConstancia({
    hojeISO: "2026-12-23", diasAtivos: diasEstudo("2026-11-02", 24),
    metaDias: 24, ehDiaElegivel: () => true, vigenteDesde: "2026-11-01",
  });
  assert.equal(p.atingiu, true);
  assert.equal(p.metaAlcancadaAntesDoFim, true);
  assert.equal(p.celebracaoLiberada, false);
});

test("celebração libera no fim e na tolerância de 7 dias, não depois", () => {
  const base = {
    diasAtivos: diasEstudo("2026-11-02", 24), metaDias: 24,
    ehDiaElegivel: () => true, vigenteDesde: "2026-11-01",
    periodo: periodoBimestre("2026-12-31"),
  };
  assert.equal(progressoConstancia({ ...base, hojeISO: "2026-12-31" }).celebracaoLiberada, true);
  assert.equal(progressoConstancia({ ...base, hojeISO: "2027-01-07" }).celebracaoLiberada, true);
  assert.equal(progressoConstancia({ ...base, hojeISO: "2027-01-08" }).celebracaoLiberada, false);
});

test("tituloExplicacao: elogio só com nota que sustenta o elogio", () => {
  assert.match(tituloExplicacao(9), /Mandou muito bem/);
  assert.match(tituloExplicacao(6), /Boa explicação/);
  assert.doesNotMatch(tituloExplicacao(5), /Boa|muito bem/);
  assert.match(tituloExplicacao(5), /uma parte/);
  assert.match(tituloExplicacao(2), /explicar melhor/);
});
