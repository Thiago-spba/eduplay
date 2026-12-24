import { test } from "node:test";
import assert from "node:assert";
import { mensagemParaResponsavel, LINK_EDUPLAY } from "./compartilharDemo.js";

test("mensagem para o responsável leva resultado, versão completa, trial, preço e link", () => {
  const msg = mensagemParaResponsavel({
    disciplina: "Matemática",
    assunto: "Progressões Aritméticas e Geométricas",
    serie: "9º ano",
    bimestre: "4º bimestre",
    percentual: 82,
    detalhe: "Quiz: 3 de 3 · Explicação: 7 de 10",
  });
  assert.match(msg, /amostra grátis do EduPlay/);
  assert.match(msg, /Matemática/);
  assert.match(msg, /9º ano, 4º bimestre/);
  assert.match(msg, /82%/);
  assert.match(msg, /Quiz: 3 de 3/);
  assert.match(msg, /5 dias úteis grátis/);
  assert.match(msg, /a partir de R\$ 20\/mês no plano família \(2 filhos R\$ 35\/mês, 3 filhos R\$ 50\/mês\)/);
  assert.ok(msg.includes(LINK_EDUPLAY));
  // Voz da criança falando com o responsável, não anúncio para terceiros
  assert.match(msg, /Você pode liberar para mim/);
});

test("texto honesto: revisão pedagógica focada no que o validador sinaliza", () => {
  const msg = mensagemParaResponsavel({ disciplina: "História", percentual: 60 });
  assert.match(msg, /revisão automática de coerência/);
  assert.match(msg, /revisão pedagógica .* focada nos itens/);
  assert.doesNotMatch(msg, /missões revisadas por/i);
  assert.doesNotMatch(msg, /pós-graduada/);
});

test("sem resultado (demo já usada), a mensagem continua completa", () => {
  const msg = mensagemParaResponsavel({ disciplina: "Ciências", assunto: "Cadeia alimentar" });
  assert.match(msg, /Fiz a mini-missão de Ciências sobre Cadeia alimentar\./);
  assert.doesNotMatch(msg, /undefined|null|NaN/);
  assert.match(msg, /5 dias úteis grátis/);
});
