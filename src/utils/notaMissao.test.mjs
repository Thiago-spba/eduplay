import { test } from "node:test";
import assert from "node:assert";
import { pontosExplicacao, pontosBaseMissao, notaFinalMissao, mensagemResultado, tituloExplicacao } from "./notaMissao.js";
import { periodoPremio, metaPremioAtingida } from "./premiacao.js";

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

// ── Premiação só no fim do período ──
// 2026-12-23 é quarta; semana: seg 21 a sex 25 (dom 27)
const missoesSemana = (feitasAte) =>
  ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"].map((data) => ({
    data,
    feita: data <= feitasAte,
  }));

test("periodoPremio semanal: segunda a sexta", () => {
  const p = periodoPremio("Semanal", "2026-12-23");
  assert.equal(p.inicio, "2026-12-21");
  assert.equal(p.fimUtil, "2026-12-25");
  assert.equal(p.chave, "semanal-2026-12-21");
});

test("premiação semanal não dispara no meio da semana", () => {
  // quarta, missões até hoje feitas, mas a semana não acabou
  assert.equal(metaPremioAtingida("Semanal", "2026-12-23", missoesSemana("2026-12-23")), null);
});

test("premiação semanal dispara na sexta com tudo feito, 1x por período", () => {
  const p = metaPremioAtingida("Semanal", "2026-12-25", missoesSemana("2026-12-25"));
  assert.equal(p.chave, "semanal-2026-12-21");
  // já vista: não repete no sábado nem na segunda (graça)
  assert.equal(metaPremioAtingida("Semanal", "2026-12-26", missoesSemana("2026-12-25"), [p.chave]), null);
  assert.equal(metaPremioAtingida("Semanal", "2026-12-28", missoesSemana("2026-12-25"), [p.chave]), null);
});

test("premiação semanal: graça na segunda se não abriu no fim de semana", () => {
  const p = metaPremioAtingida("Semanal", "2026-12-28", missoesSemana("2026-12-25"));
  assert.equal(p.chave, "semanal-2026-12-21");
});

test("premiação não dispara com missão do período pendente", () => {
  assert.equal(metaPremioAtingida("Semanal", "2026-12-25", missoesSemana("2026-12-24")), null);
});

test("premiação mensal só no fim do mês", () => {
  const missoes = [{ data: "2026-12-23", feita: true }];
  assert.equal(metaPremioAtingida("Mensal", "2026-12-23", missoes), null);
  // 31/12/2026 é quinta
  assert.equal(metaPremioAtingida("Mensal", "2026-12-31", missoes).chave, "mensal-2026-12");
});

test("premiação quinzenal e bimestral: chaves e fim útil", () => {
  assert.equal(periodoPremio("Quinzenal", "2026-12-10").fimUtil, "2026-12-15");
  assert.equal(periodoPremio("Quinzenal", "2026-12-20").chave, "quinzenal-2026-12-2");
  const b = periodoPremio("Bimestral", "2026-12-23");
  assert.equal(b.inicio, "2026-11-01");
  assert.equal(b.chave, "bimestral-2026-11");
  assert.equal(b.fimUtil, "2026-12-31");
});

test("premiação: período antigo fora da graça não dispara atrasado", () => {
  // semana de 21/12 toda feita, mas só abriu em 11/01: graça vencida
  assert.equal(metaPremioAtingida("Semanal", "2027-01-11", missoesSemana("2026-12-25")), null);
});

test("tituloExplicacao: elogio só com nota que sustenta o elogio", () => {
  assert.match(tituloExplicacao(9), /Mandou muito bem/);
  assert.match(tituloExplicacao(6), /Boa explicação/);
  assert.doesNotMatch(tituloExplicacao(5), /Boa|muito bem/);
  assert.match(tituloExplicacao(5), /uma parte/);
  assert.match(tituloExplicacao(2), /explicar melhor/);
});
