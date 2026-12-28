import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { mensagemPaiParaPai, mensagemCriancaParaColega, LINK_EDUPLAY } from "./compartilhar.js";
import { mensagemParaResponsavel } from "./compartilharDemo.js";

const PROIBIDO = /resultado garantido|dinheiro de volta garantido|indique e ganhe|mês grátis para você|sem reclamar/i;

test("pai para pai: conversa de pai, prova real, teste e preço certos, link do site", () => {
  const msg = mensagemPaiParaPai({ nomeFilho: "Onze Silva", diasSeguidos: 4, totalMissoes: 12 });
  assert.match(msg, /aqui em casa/i);
  assert.match(msg, /Onze já está há 4 dias seguidos/);
  assert.match(msg, /12 concluídas/);
  assert.match(msg, /6º ao 9º ano/);
  assert.match(msg, /5 dias úteis grátis, sem cartão/);
  assert.match(msg, /a partir de R\$ 20\/mês/);
  assert.ok(msg.endsWith(LINK_EDUPLAY));
  // Nunca o link/código da criança
  assert.doesNotMatch(msg, /\/agente\//);
  assert.doesNotMatch(msg, PROIBIDO);
});

test("pai para pai sem sequência: não inventa dias nem total", () => {
  const msg = mensagemPaiParaPai({ nomeFilho: "Maria", diasSeguidos: 1, totalMissoes: 3 });
  assert.match(msg, /Maria fez as missões de hoje/);
  assert.doesNotMatch(msg, /dias seguidos/);
  assert.doesNotMatch(msg, /undefined|null|NaN/);
});

test("criança para colega: desafio, demo grátis, sem texto de venda para adulto", () => {
  const msg = mensagemCriancaParaColega({ disciplina: "Matemática", percentual: 82 });
  assert.match(msg, /mini-missão de Matemática/);
  assert.match(msg, /82%/);
  assert.match(msg, /mini-missão grátis, sem cadastro/);
  assert.ok(msg.includes(`${LINK_EDUPLAY}/demo`));
  assert.doesNotMatch(msg, /R\$|cartão|assinatura|responsável/i);
  assert.doesNotMatch(msg, PROIBIDO);
});

test("as três mensagens são diferentes entre si (cada público a sua)", () => {
  const pai = mensagemPaiParaPai({ nomeFilho: "Onze", diasSeguidos: 3, totalMissoes: 9 });
  const criancaPai = mensagemParaResponsavel({ disciplina: "Matemática", percentual: 82 });
  const colega = mensagemCriancaParaColega({ disciplina: "Matemática", percentual: 82 });
  assert.notStrictEqual(pai, criancaPai);
  assert.notStrictEqual(pai, colega);
  assert.notStrictEqual(criancaPai, colega);
  for (const m of [pai, criancaPai, colega]) assert.doesNotMatch(m, PROIBIDO);
});

test("guarda: página inicial abre no responsável, promessa fixa e clara", () => {
  const landing = readFileSync(new URL("../pages/LandingPage.jsx", import.meta.url), "utf8");
  assert.match(landing, /useState\("responsavel"\)/);
  assert.match(landing, /Missões diárias do 6º ao 9º ano/);
  assert.match(landing, /Testar 5 dias úteis grátis/);
  assert.doesNotMatch(landing, /Typewriter|máquina de escrever/i);
  assert.doesNotMatch(landing, /#8A9BAA/);
});

test("guarda: login convida quem é novo e linka termos/privacidade", () => {
  const login = readFileSync(new URL("../pages/LoginPage.jsx", import.meta.url), "utf8");
  assert.match(login, /Crie sua conta ou entre/);
  assert.match(login, /5 dias úteis grátis, sem cartão para testar/);
  assert.match(login, /href="\/termos"/);
  assert.match(login, /href="\/privacidade"/);
});

test("guarda: compartilhamento no HTML sem promessa proibida", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.match(html, /5 dias úteis grátis/);
  assert.doesNotMatch(html, /5 dias grátis(?! úteis)/);
  assert.doesNotMatch(html, /resultado garantido/i);
  assert.match(html, /og-card-v3\.jpg/);
});

test("guarda: texto dos resumos diz diário e de sexta juntos", () => {
  const vendas = readFileSync(new URL("../components/VendasResponsavel.jsx", import.meta.url), "utf8");
  assert.match(vendas, /resumo diário e de sexta/);
  assert.doesNotMatch(vendas, /resumo diário, semanal ou mensal/);
});
