import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const pais = ler("src/pages/PaisPage.jsx");
const pedido = ler("src/components/PedidoFinanceiroResponsavel.jsx");
const admin = ler("src/components/AdminFamilias.jsx");
const servidor = ler("functions/index.js");
const validador = ler("functions/adminFamilias.js");

test("cancelar/reembolsar só com plano pago ativo ou cartão agendado", () => {
  assert.match(pais, /const familiaTemPlanoParaCancelar = dentroJanelaGarantia \|\| filhos\.some/);
  assert.match(pais, /return p\.ativo \|\| p\.cartaoAgendado;/);
  assert.match(pais, /podePedir=\{familiaTemPlanoParaCancelar\}/);
  // Sem plano e sem pedido anterior, a opção nem aparece;
  // quem já pediu continua vendo "Meus pedidos".
  assert.match(pedido, /if \(!podePedir && !pedidos\.length\) return null;/);
  assert.match(pedido, /Meus pedidos/);
  assert.match(pedido, /listarMeusPedidosFinanceiros/);
});

test("questionário em etapas, com motivo digitado obrigatório", () => {
  assert.match(pedido, /Etapa \{etapa\} de 3/);
  assert.match(pedido, /Qual é o motivo principal\?/);
  assert.match(pedido, /Conte com suas palavras \(obrigatório\)/);
  assert.match(pedido, /motivoDigitado\.trim\(\)\.length < 20/);
  assert.match(pedido, /O que não funcionou para vocês\?/);
  assert.match(pedido, /Você já tentou falar com a equipe EduPlay sobre isso\?/);
  assert.match(pedido, /O que faria você continuar\?/);
  assert.match(pedido, /Entendi o que acontece depois do pedido e quero enviar mesmo assim\./);
  // Garantia de 30 dias continua no fluxo de reembolso.
  assert.match(pedido, /garantia de 30 dias dos Termos de Uso/);
  assert.match(pedido, /questionario: \{/);
});

test("servidor exige o questionário, grava e o admin lê as respostas", () => {
  assert.match(validador, /OPCOES_QUESTIONARIO_CANCELAMENTO/);
  assert.match(validador, /Responda o questionário antes de enviar o pedido/);
  assert.match(validador, /confirmacaoEntendimento !== true/);
  assert.match(servidor, /questionario: validacao\.questionario/);
  assert.match(admin, /Questionário respondido antes do pedido/);
  assert.match(admin, /Com as palavras do responsável/);
  assert.match(admin, /Alega garantia de 30 dias/);
});
