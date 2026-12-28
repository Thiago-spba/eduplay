import { test } from "node:test";
import assert from "node:assert";
import {
  mensagemParaResponsavel,
  TOTAL_VARIACOES_CRIANCA_PARA_PAIS,
  LINK_EDUPLAY,
} from "./compartilharDemo.js";

const PROIBIDO =
  /resultado garantido|dinheiro de volta garantido|indique e ganhe|mês grátis para você|revisão pedagógica|revisão automática|professores especialistas/i;

test("criança para os pais: todas as variações têm voz de criança, resultado, teste e preço", () => {
  assert.ok(TOTAL_VARIACOES_CRIANCA_PARA_PAIS >= 4);
  const mensagens = Array.from(
    { length: TOTAL_VARIACOES_CRIANCA_PARA_PAIS },
    (_, variacao) =>
      mensagemParaResponsavel(
        {
          disciplina: "Matemática",
          assunto: "Progressões Aritméticas e Geométricas",
          serie: "9º ano",
          bimestre: "4º bimestre",
          percentual: 82,
          detalhe: "Quiz: 3 de 3 · Explicação: 7 de 10",
        },
        { variacao },
      ),
  );

  assert.strictEqual(new Set(mensagens).size, mensagens.length);
  for (const msg of mensagens) {
    assert.match(msg, /Matemática/);
    assert.match(msg, /9º ano, 4º bimestre/);
    assert.match(msg, /82%/);
    assert.match(msg, /Quiz: 3 de 3/);
    assert.match(
      msg,
      /Dá para testar 5 dias úteis grátis, sem cartão\. Depois é a partir de R\$ 20\/mês\. Você libera para mim\?/,
    );
    assert.ok(msg.endsWith(LINK_EDUPLAY));
    assert.doesNotMatch(msg, /undefined|null|NaN/);
    assert.doesNotMatch(msg, PROIBIDO);
    // Curta o bastante para WhatsApp: nada de textão de adulto.
    assert.ok(msg.length < 520, `mensagem longa demais: ${msg.length} caracteres`);
  }
});

test("criança para os pais sem dados opcionais: nenhuma variação quebra ou inventa resultado", () => {
  for (let variacao = 0; variacao < TOTAL_VARIACOES_CRIANCA_PARA_PAIS; variacao++) {
    const msg = mensagemParaResponsavel({}, { variacao });
    assert.match(msg, /uma mini-missão no EduPlay/);
    assert.match(msg, /5 dias úteis grátis, sem cartão/);
    assert.match(msg, /a partir de R\$ 20\/mês/);
    assert.doesNotMatch(msg, /undefined|null|NaN|%/);
    assert.doesNotMatch(msg, PROIBIDO);
  }
});

test("criança para os pais com disciplina e assunto, sem percentual", () => {
  const msg = mensagemParaResponsavel(
    { disciplina: "Ciências", assunto: "Cadeia alimentar" },
    { variacao: 0 },
  );
  assert.match(msg, /mini-missão de Ciências sobre Cadeia alimentar\./);
  assert.doesNotMatch(msg, /undefined|null|NaN/);
});
