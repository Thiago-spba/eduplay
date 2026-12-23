import { test } from "node:test";
import assert from "node:assert";
import { pontosExplicacao, notaFinalMissao, mensagemResultado } from "./notaMissao.js";
import { periodoPremio, metaPremioAtingida } from "./premiacao.js";

// ── Explicação valendo na nota (opção A) ──

test("pontosExplicacao: proporcional 0–10 -> 0–1, null sem avaliação", () => {
  assert.equal(pontosExplicacao(10), 1);
  assert.equal(pontosExplicacao(7), 0.7);
  assert.equal(pontosExplicacao(0), 0);
  assert.equal(pontosExplicacao(null), null);
  assert.equal(pontosExplicacao(undefined), null);
});

test("notaFinalMissao: explicação boa mantém o 100% merecido", () => {
  // quiz 3/3 + atividade 1 + explicação 10/10
  assert.deepEqual(notaFinalMissao(4, 4, 10), {
    acertos: 5, total: 5, percentual: 100, explicacaoContou: true,
  });
});

test("notaFinalMissao: explicação fraca derruba o 100%", () => {
  // quiz 3/3 + atividade 1 + explicação 2/10 -> 4,2/5 = 84%
  const r = notaFinalMissao(4, 4, 2);
  assert.equal(r.acertos, 4.2);
  assert.equal(r.total, 5);
  assert.equal(r.percentual, 84);
});

test("notaFinalMissao: explicação vazia (nota 0) conta zero", () => {
  const r = notaFinalMissao(4, 4, 0);
  assert.equal(r.acertos, 4);
  assert.equal(r.total, 5);
  assert.equal(r.percentual, 80);
});

test("notaFinalMissao: IA falhou (null) não pune nem premia", () => {
  assert.deepEqual(notaFinalMissao(4, 4, null), {
    acertos: 4, total: 4, percentual: 100, explicacaoContou: false,
  });
});

test("mensagemResultado: fraca tem ressalva, sem parabéns de 100%", () => {
  const msg = mensagemResultado(84, 2);
  assert.equal(msg.ressalva, true);
  assert.match(msg.titulo, /ressalva/);
  assert.match(msg.sub, /empenho/);
  assert.doesNotMatch(msg.titulo + msg.sub, /Excelente|ótima compreensão/);
});

test("mensagemResultado: excelente só com explicação boa", () => {
  assert.equal(mensagemResultado(100, 10).titulo, "Excelente trabalho!");
  // 90% com explicação mediana não é "ótima compreensão"
  const msg = mensagemResultado(90, 5);
  assert.notEqual(msg.titulo, "Excelente trabalho!");
  assert.match(msg.sub, /explicação/);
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
