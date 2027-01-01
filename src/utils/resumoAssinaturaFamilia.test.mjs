import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  resumoAssinaturaFamilia,
  tabelaAssinaturaFamilia,
} from "./resumoAssinaturaFamilia.js";

const AGORA = new Date("2026-12-31T15:00:00Z");
const cartaoAtivo = (nome, qtdContratada = 1, periodo = "mensal") => ({
  id: nome,
  nome,
  status: "ativo",
  assinaturaAtiva: true,
  assinaturaStatus: "ativa",
  assinaturaCartaoPeriodo: periodo,
  assinaturaCartaoQtdFilhos: qtdContratada,
  planoQtdFilhos: qtdContratada,
});

test("tabela Assinar é explícita 1/2/3 mensal e anual, nunca 2+", () => {
  assert.deepEqual(
    tabelaAssinaturaFamilia().map((x) => x.texto),
    [
      "1 filho: R$ 20/mês ou R$ 180/ano",
      "2 filhos: R$ 35/mês ou R$ 315/ano",
      "3 filhos: R$ 50/mês ou R$ 450/ano",
    ],
  );
});

test("pagante que adiciona segundo filho: família R$35 e todos com acesso", () => {
  const resumo = resumoAssinaturaFamilia([
    cartaoAtivo("Onze", 1),
    { id: "riel", nome: "Riel", status: "ativo" },
  ], AGORA);

  assert.equal(resumo.familiaAtiva, true);
  assert.equal(resumo.divergente, true);
  assert.equal(resumo.qtdFilhos, 2);
  assert.equal(resumo.precoMensal, 35);
  assert.equal(resumo.textoAcesso, "Onze e Riel têm acesso completo ao EduPlay.");
  assert.match(resumo.textoPrecoAtual, /R\$ 35\/mês para 2 filhos/);
  assert.match(resumo.textoRenovacao, /passa para R\$ 35\/mês na próxima renovação automática/);
  assert.doesNotMatch(resumo.textoAcesso, /só Riel|só Onze/i);
});

test("terceiro filho leva família de R$35 para R$50", () => {
  const resumo = resumoAssinaturaFamilia([
    cartaoAtivo("Onze", 2),
    cartaoAtivo("Riel", 2),
    { id: "terceiro", nome: "Terceiro", status: "ativo" },
  ], AGORA);

  assert.equal(resumo.qtdFilhos, 3);
  assert.equal(resumo.precoMensal, 50);
  assert.equal(resumo.precoAnual, 450);
  assert.match(resumo.textoRenovacao, /passa para R\$ 50\/mês/);
});

test("perfil guardado/inativo fica fora do preço e do acesso", () => {
  const resumo = resumoAssinaturaFamilia([
    cartaoAtivo("Onze", 1),
    {
      id: "riel",
      nome: "Riel",
      status: "inativo",
      inativadoMotivo: "escolha_primeiro_pagamento",
      assinaturaAtiva: true,
      assinaturaStatus: "ativa",
    },
  ], AGORA);

  assert.equal(resumo.qtdFilhos, 1);
  assert.equal(resumo.precoMensal, 20);
  assert.deepEqual(resumo.nomesAtivos, ["Onze"]);
  assert.deepEqual(resumo.nomesInativos, ["Riel"]);
  assert.equal(resumo.textoAcesso, "Onze tem acesso completo ao EduPlay.");
});

test("Pix da família usa todos os ativos e próximo manual no preço certo", () => {
  const resumo = resumoAssinaturaFamilia([
    {
      id: "onze",
      nome: "Onze",
      status: "ativo",
      plano: "pix",
      pixStatus: "pago",
      planoPeriodo: "mensal",
      planoQtdFilhos: 1,
      assinaturaInicio: "2026-12-25T12:00:00Z",
      pixExpiraEm: "2027-01-24T12:00:00Z",
    },
    { id: "riel", nome: "Riel", status: "ativo" },
  ], AGORA);

  assert.equal(resumo.plano.tipo, "pix");
  assert.equal(resumo.precoMensal, 35);
  assert.match(resumo.textoRenovacao, /Pix não renova automaticamente/);
  assert.match(resumo.textoRenovacao, /R\$ 35\/mês para 2 filhos/);
});

test("quantidade contratada ausente não vira promessa de fatura programada", () => {
  const filho = cartaoAtivo("Onze", 1);
  delete filho.assinaturaCartaoQtdFilhos;
  delete filho.planoQtdFilhos;
  const resumo = resumoAssinaturaFamilia([
    filho,
    { id: "riel", nome: "Riel", status: "ativo" },
  ], AGORA);

  assert.equal(resumo.ajusteCartaoDesconhecido, true);
  assert.match(resumo.textoRenovacao, /Se a quantidade de filhos mudou, o valor se ajusta/);
  assert.doesNotMatch(resumo.textoRenovacao, /programada|já está ajustad/i);
});

test("PaisPage Assinar usa resumo da família e não texto singular do selecionado", () => {
  const aqui = dirname(fileURLToPath(import.meta.url));
  const pais = readFileSync(join(aqui, "..", "pages", "PaisPage.jsx"), "utf8");

  assert.match(pais, /resumoAssinaturaFamilia\(filhos\)/);
  assert.match(pais, /resumoFamilia\.textoAcesso/);
  assert.match(pais, /resumoFamilia\.tabela\.map/);
  assert.doesNotMatch(pais, /2\+ filhos/);
  assert.doesNotMatch(pais, /tem acesso completo ao EduPlay\.\`/);
  assert.doesNotMatch(pais, /planoFilhoAtual\.ativo \? "Assinatura ativa"/);
});
