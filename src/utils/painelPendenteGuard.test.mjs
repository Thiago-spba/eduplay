import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pp = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
const idx = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");

test("conta pendente não vê serviço no painel, mas vê mensagens e status", () => {
  assert.match(pp, /const contaPendente = trialCarregado/);
  // Avaliação diagnóstica e demais seções de serviço fechadas sem plano
  assert.match(pp, /secao === "visao" && !contaPendente/);
  assert.match(pp, /secao === "missoes" && !contaPendente/);
  assert.match(pp, /secao === "relatorio" && !contaPendente/);
  assert.match(pp, /secao === "orientacao" && !contaPendente/);
  assert.match(pp, /secao === "config" && !contaPendente/);
  // Abas de serviço somem, Config inclusive; ficam Visão e Assinar
  assert.match(pp, /\["visao", "assinar"\]\.includes\(aba\.id\)/);
  assert.doesNotMatch(pp, /\["visao", "config", "assinar"\]/);
  // Mensagens do EduPlay continuam visíveis sem plano
  assert.match(pp, /contaPendente && <CaixaMensagens/);
  assert.match(pp, /<CardStatusConta/);
});

test("servidor recusa avaliação diagnóstica sem plano válido", () => {
  const trecho = idx.slice(idx.indexOf("exports.solicitarDiagnostico"), idx.indexOf("exports.gerarDiagnostico"));
  assert.match(trecho, /planoValido\(crianca/);
  assert.match(trecho, /ASSINATURA_EXPIRADA/);
  const revisao = idx.slice(idx.indexOf("exports.aceitarRevisaoDiagnostico"));
  assert.match(revisao.slice(0, 800), /planoValido\(crianca/);
});
