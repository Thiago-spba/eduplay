import { test } from "node:test";
import assert from "node:assert";
import { avisoRenovacaoPix } from "./renovacaoPix.js";

const planoPix = (dias, extra = {}) => ({
  ativo: true, tipo: "pix", diasRestantes: dias, cartaoAgendado: false, ...extra,
});

test("card de renovação: janela de 7 dias e selos", () => {
  assert.equal(avisoRenovacaoPix({ plano: planoPix(7), nome: "Onze" }).selo,
    "Falta só uma semana");
  assert.equal(avisoRenovacaoPix({ plano: planoPix(3), nome: "Onze" }).selo,
    "Faltam só 3 dias");
  assert.equal(avisoRenovacaoPix({ plano: planoPix(1), nome: "Onze" }).selo,
    "Falta só 1 dia");
  assert.equal(avisoRenovacaoPix({ plano: planoPix(8), nome: "Onze" }), null);
  assert.equal(avisoRenovacaoPix({ plano: planoPix(0), nome: "Onze" }), null);
});

test("card de renovação: cartão ativo/agendado na família não vê o card", () => {
  assert.equal(avisoRenovacaoPix({
    plano: planoPix(5, { cartaoAgendado: true }), nome: "Onze",
  }), null);
  assert.equal(avisoRenovacaoPix({
    plano: planoPix(5), nome: "Onze", familiaTemCartao: true,
  }), null);
  assert.equal(avisoRenovacaoPix({
    plano: { ativo: true, tipo: "cartao", diasRestantes: null }, nome: "Onze",
  }), null);
});

test("card de renovação: redação humanizada exata, sem promessa falsa", () => {
  const aviso = avisoRenovacaoPix({ plano: planoPix(7), nome: "Onze Silva" });
  assert.equal(aviso.titulo, "Não deixe Onze perder o ritmo que conquistou");
  assert.equal(aviso.texto,
    "Você acompanhou de perto: cada missão feita virou confiança para a próxima. Seu Pix termina em 7 dias, mas Onze não precisa parar bem agora.");
  assert.equal(aviso.textoCartao,
    "Ativando no cartão, você garante a continuidade sem precisar lembrar de renovar todo mês. A primeira cobrança só entra quando o Pix acabar — nada de pagar duas vezes pelo mesmo período. E, se um dia precisar parar, o pedido de cancelamento é feito no painel, em Assinar, sem fidelidade nem multa.");
  assert.equal(aviso.botaoCartao, "Quero manter Onze no ritmo");
  assert.equal(aviso.botaoPix, "Prefiro renovar no Pix");
  assert.equal(aviso.nota,
    "No Pix, os dias que ainda restam são somados. Você não perde nenhum.");
  assert.match(avisoRenovacaoPix({ plano: planoPix(1), nome: "Onze" }).texto,
    /termina em 1 dia,/);
});

test("nome é dinâmico: vem do cadastro da criança, não é exemplo fixo", () => {
  const aviso = avisoRenovacaoPix({ plano: planoPix(7), nome: "Maria Clara Souza" });
  assert.equal(aviso.titulo, "Não deixe Maria perder o ritmo que conquistou");
  assert.equal(aviso.botaoCartao, "Quero manter Maria no ritmo");
  assert.doesNotMatch(JSON.stringify(aviso), /Onze/);
});
