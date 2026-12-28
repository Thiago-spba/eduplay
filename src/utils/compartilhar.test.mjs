import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  mensagemPaiParaPai,
  mensagemCriancaParaColega,
  escolherVariacao,
  TOTAL_VARIACOES_PAI_PARA_PAI,
  TOTAL_VARIACOES_CRIANCA_PARA_COLEGA,
  LINK_EDUPLAY,
} from "./compartilhar.js";
import { TOTAL_VARIACOES_CRIANCA_PARA_PAIS } from "./compartilharDemo.js";
import { mensagemParaResponsavel } from "./compartilharDemo.js";

const PROIBIDO = /resultado garantido|dinheiro de volta garantido|indique e ganhe|mês grátis para você|sem reclamar/i;

test("pai para pai: todas as variações têm prova real e o fechamento aprovado", () => {
  assert.ok(TOTAL_VARIACOES_PAI_PARA_PAI >= 4);
  const mensagens = Array.from({ length: TOTAL_VARIACOES_PAI_PARA_PAI }, (_, variacao) =>
    mensagemPaiParaPai(
      { nomeFilho: "Onze Silva", diasSeguidos: 4, totalMissoes: 12 },
      { variacao },
    ),
  );
  assert.strictEqual(new Set(mensagens).size, mensagens.length);
  for (const msg of mensagens) {
    assert.match(msg, /Onze já está há 4 dias seguidos/);
    assert.match(msg, /12 concluídas/);
    assert.match(
      msg,
      /Dá para testar 5 dias úteis grátis, sem cartão\. Depois é a partir de R\$ 20\/mês\. Se quiser conhecer:\nhttps:\/\/eduplay\.olloapp\.com\.br$/,
    );
    assert.doesNotMatch(msg, /\/agente\/|undefined|null|NaN/);
    assert.doesNotMatch(msg, PROIBIDO);
  }
});

test("pai para pai sem sequência nem nome: não inventa dias, total ou criança", () => {
  for (let variacao = 0; variacao < TOTAL_VARIACOES_PAI_PARA_PAI; variacao++) {
    const msg = mensagemPaiParaPai(
      { diasSeguidos: 1, totalMissoes: 3 },
      { variacao },
    );
    assert.match(msg, /Hoje teve missão feita aqui em casa/);
    assert.doesNotMatch(msg, /dias seguidos|3 concluídas|undefined|null|NaN/);
  }
  const comNome = mensagemPaiParaPai(
    { nomeFilho: "Maria", diasSeguidos: 1, totalMissoes: 3 },
    { variacao: 0 },
  );
  assert.match(comNome, /Hoje, Maria fez as missões/);
});

test("criança para colega: todas as variações desafiam e levam à demo grátis", () => {
  assert.ok(TOTAL_VARIACOES_CRIANCA_PARA_COLEGA >= 4);
  const mensagens = Array.from(
    { length: TOTAL_VARIACOES_CRIANCA_PARA_COLEGA },
    (_, variacao) =>
      mensagemCriancaParaColega(
        { disciplina: "Matemática", percentual: 82 },
        { variacao },
      ),
  );
  assert.strictEqual(new Set(mensagens).size, mensagens.length);
  for (const msg of mensagens) {
    assert.match(msg, /82%/);
    assert.match(msg, /grátis/);
    assert.ok(msg.includes(`${LINK_EDUPLAY}/demo`));
    assert.doesNotMatch(msg, /R\$|cartão|assinatura|responsável|undefined|null|NaN/i);
    assert.doesNotMatch(msg, PROIBIDO);
  }
  for (let variacao = 0; variacao < TOTAL_VARIACOES_CRIANCA_PARA_COLEGA; variacao++) {
    const semDados = mensagemCriancaParaColega({}, { variacao });
    assert.ok(semDados.trim().length > 40);
    assert.doesNotMatch(semDados, /undefined|null|NaN|%/);
  }
});

test("sorteio evita repetir a última variação usada", () => {
  const dados = new Map();
  const armazenamento = {
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, valor) => dados.set(chave, valor),
  };
  const opcoes = { armazenamento, aleatorio: () => 0 };
  assert.strictEqual(escolherVariacao("teste", 5, opcoes), 0);
  assert.strictEqual(escolherVariacao("teste", 5, opcoes), 1);
  assert.strictEqual(escolherVariacao("teste", 5, opcoes), 0);
});

test("as mensagens dos três públicos são diferentes entre si", () => {
  assert.ok(TOTAL_VARIACOES_CRIANCA_PARA_PAIS >= 4);
  const pai = mensagemPaiParaPai(
    { nomeFilho: "Onze", diasSeguidos: 3, totalMissoes: 9 },
    { variacao: 0 },
  );
  const criancaPai = mensagemParaResponsavel(
    { disciplina: "Matemática", percentual: 82 },
    { variacao: 0 },
  );
  const colega = mensagemCriancaParaColega(
    { disciplina: "Matemática", percentual: 82 },
    { variacao: 0 },
  );
  assert.notStrictEqual(pai, criancaPai);
  assert.notStrictEqual(pai, colega);
  assert.notStrictEqual(criancaPai, colega);
  for (const m of [pai, criancaPai, colega]) assert.doesNotMatch(m, PROIBIDO);
});

test("guarda: página inicial abre no responsável, promessa fixa e clara", () => {
  const landing = readFileSync(new URL("../pages/LandingPage.jsx", import.meta.url), "utf8");
  assert.match(landing, /useState\("responsavel"\)/);
  assert.match(landing, /Missões em dias de aula, do 6º ao 9º ano/);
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
  assert.match(vendas, /resumo do dia e resumo da semana/);
  assert.doesNotMatch(vendas, /resumo diário, semanal ou mensal/);
});
