import { test } from "node:test";
import assert from "node:assert";
import {
  calcularNivel,
  tituloDoNivel,
  proximoTitulo,
  estadoBaus,
  notaDaMissao,
  montarMundos,
} from "./trilha.js";
import { FRASES, indiceFrase } from "./frases.js";

test("calcularNivel: marcos originais e progresso", () => {
  assert.equal(calcularNivel(0).nivel, 1);
  assert.equal(calcularNivel(4).nivel, 1);
  assert.equal(calcularNivel(5).nivel, 2);
  assert.equal(calcularNivel(80).nivel, 7); // Onze: nível 8 com 110
  assert.equal(calcularNivel(110).nivel, 8);
  assert.equal(calcularNivel(110).faltam, 35); // próximo marco 145
  assert.equal(calcularNivel(1000).nivel, 20);
  assert.equal(calcularNivel(1120).nivel, 21); // +120 depois do nível 20
  assert.equal(calcularNivel("lixo").nivel, 1);
  assert.equal(calcularNivel(-3).nivel, 1);
});

test("tituloDoNivel e proximoTitulo", () => {
  assert.equal(tituloDoNivel(1).titulo, "Explorador");
  assert.equal(tituloDoNivel(8).titulo, "Investigador");
  assert.equal(tituloDoNivel(20).titulo, "Mestre do Saber");
  assert.equal(tituloDoNivel(99).titulo, "Lenda do Saber");
  assert.equal(proximoTitulo(8).titulo, "Pesquisador");
  assert.equal(proximoTitulo(8).min, 10);
  assert.equal(proximoTitulo(30), null);
});

test("estadoBaus: aberto/faltam por total de missões", () => {
  const baus = estadoBaus(12);
  assert.equal(baus[0].aberto, true); // 5
  assert.equal(baus[1].aberto, true); // 10
  assert.equal(baus[2].aberto, false); // 25
  assert.equal(baus[2].faltam, 13);
  assert.equal(estadoBaus(0)[0].faltam, 5);
});

test("notaDaMissao: soma quiz + atividade, tolera dado velho", () => {
  assert.equal(notaDaMissao({ notasEtapas: { quiz: { a: 3, t: 3 }, forca: { a: 1, t: 1 } } }), 100);
  assert.equal(notaDaMissao({ notasEtapas: { quiz: { a: 2, t: 3 } } }), 67);
  assert.equal(notaDaMissao({ notasEtapas: { quiz: { a: 9, t: 3 } } }), null);
  assert.equal(notaDaMissao({ percentual: 88 }), 88); // missão antiga, só percentual
  assert.equal(notaDaMissao({ percentual: 140 }), null);
  assert.equal(notaDaMissao({}), null);
  assert.equal(notaDaMissao(null), null);
});

test("montarMundos: estações feitas com nota + próxima pendente", () => {
  const mundos = montarMundos({
    matematica: [
      { id: "m3", titulo: "Nova", feita: false },
      { id: "m2", titulo: "Simetria", feita: true, serie: "6ano", topicos: ["Simetria de reflexão: eixo vertical"], notasEtapas: { quiz: { a: 3, t: 3 } } },
      { id: "m1", titulo: "Frações", feita: true, notasEtapas: { quiz: { a: 1, t: 2 } } },
    ],
  });
  const mat = mundos.find((m) => m.id === "matematica");
  assert.equal(mat.totalFeitas, 2);
  assert.deepEqual(
    mat.estacoes.map((e) => [e.tipo, e.titulo, e.nota]),
    [
      ["feita", "Frações", 50],
      ["feita", "Simetria", 100],
      ["proxima", "Nova", null],
    ],
  );
  // Estação concluída carrega tema/série para "Ver vídeos do tema"
  const simetria = mat.estacoes.find((e) => e.id === "m2");
  assert.equal(simetria.serie, "6ano");
  assert.deepEqual(simetria.topicos, ["Simetria de reflexão: eixo vertical"]);
  // Matéria sem missões: só estação bloqueada, sem quebrar
  const geo = mundos.find((m) => m.id === "geografia");
  assert.equal(geo.estacoes.length, 1);
  assert.equal(geo.estacoes[0].tipo, "bloqueada");
  assert.equal(montarMundos(null).length, 5);
  assert.equal(montarMundos({ matematica: "lixo" }).length, 5);
});

test("frases: muda a cada abertura, sem repetir em seguida", () => {
  const dia = "2026-12-23";
  const seq = Array.from({ length: FRASES.length }, (_, i) => indiceFrase(dia, i));
  assert.equal(new Set(seq).size, FRASES.length); // ciclo completo sem repetir
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1]);
  assert.notEqual(indiceFrase("2026-12-24", 0), indiceFrase(dia, 0) + FRASES.length); // válido
  assert.ok(indiceFrase("2026-12-24", 0) >= 0 && indiceFrase("2026-12-24", 0) < FRASES.length);
});
