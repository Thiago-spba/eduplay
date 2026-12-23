import { test } from "node:test";
import assert from "node:assert";
import { nomeDoTema, buscaVideos, linkBuscaVideos } from "./videos.js";

test("nomeDoTema: usa o conceito antes dos dois-pontos", () => {
  assert.equal(
    nomeDoTema(["Simetria de reflexão: dobrar ao meio"], "", "Padrão Espelhado"),
    "Simetria de reflexão",
  );
  assert.equal(nomeDoTema([{ nome: "Frações" }], "", ""), "Frações");
  assert.equal(nomeDoTema([], "", "Título da missão"), "Título da missão");
});

test("buscaVideos: tema + disciplina + série", () => {
  const r = buscaVideos({
    topicos: ["Simetria de reflexão: eixo vertical"],
    disciplinaLabel: "Matemática",
    serie: "6ano",
  });
  assert.equal(r.tema, "Simetria de reflexão");
  assert.equal(r.busca, "Simetria de reflexão Matemática 6º ano aula");
  assert.match(linkBuscaVideos(r.busca), /^https:\/\/www\.youtube\.com\/results\?search_query=/);
});
