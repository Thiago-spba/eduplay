import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  avisoTrialCadastro,
  diasRestantesTrial,
  TEXTO_TRIAL_DISPONIVEL,
  TEXTO_TRIAL_JA_USADO,
} from "./avisoTrialCadastro.js";

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");

test("teste disponível: texto aprovado, uma vez e até 3 filhos", () => {
  const aviso = avisoTrialCadastro({ trialConhecido: true, trialInicio: null });
  assert.equal(aviso.tipo, "disponivel");
  assert.equal(aviso.texto, TEXTO_TRIAL_DISPONIVEL);
  assert.match(aviso.texto, /uma única vez por responsável/);
  assert.match(aviso.texto, /até 3 filhos cadastrados nesses 5 dias úteis/);
  assert.match(aviso.texto, /depois do fim do teste não ganha um novo teste grátis/);
});

test("teste ativo: mostra dias reais, singular e plural", () => {
  assert.match(
    avisoTrialCadastro({ diasTrial: 3 }).texto,
    /Restam 3 dias úteis do seu único teste grátis/,
  );
  assert.match(
    avisoTrialCadastro({ diasTrial: 1 }).texto,
    /Restam 1 dia útil do seu único teste grátis/,
  );
  assert.match(
    avisoTrialCadastro({ diasTrial: 3 }).texto,
    /usa só esse tempo restante/,
  );
});

test("teste já usado ou expirado: não promete teste novo", () => {
  for (const entrada of [
    { diasTrial: 0 },
    { trialConhecido: true, trialInicio: "2026-12-01T12:00:00Z", trialJaUsado: true },
  ]) {
    const aviso = avisoTrialCadastro(entrada);
    assert.equal(aviso.tipo, "usado");
    assert.equal(aviso.texto, TEXTO_TRIAL_JA_USADO);
    assert.doesNotMatch(aviso.texto, /Aproveite/);
  }
});

test("pagante e cartão agendado: sem aviso de aproveitar teste", () => {
  const pagante = avisoTrialCadastro({ temPlanoPagoOuAgendado: true, diasTrial: 3 });
  assert.equal(pagante.tipo, "pagante");
  assert.match(pagante.texto, /sem cobrança proporcional agora/);
  assert.doesNotMatch(pagante.texto, /Aproveite|único teste grátis/);

  const agendado = avisoTrialCadastro({
    temPlanoPagoOuAgendado: true,
    cartaoAgendado: true,
    diasTrial: 0,
  });
  assert.match(agendado.texto, /cartão agendado/);
  assert.match(agendado.texto, /período pago começar/);
  assert.doesNotMatch(agendado.texto, /Aproveite/);
});

test("sem confirmação do servidor: não promete disponibilidade", () => {
  const aviso = avisoTrialCadastro({});
  assert.equal(aviso.tipo, "conferindo");
  assert.doesNotMatch(aviso.texto, /Aproveite/);
});

test("dias restantes: fim de semana não consome teste", () => {
  // Sexta 2026-12-25 -> segunda 2026-12-28: só sexta decorreu.
  assert.equal(
    diasRestantesTrial("2026-12-25T15:00:00Z", new Date("2026-12-28T15:00:00Z")),
    4,
  );
  assert.equal(
    diasRestantesTrial("2026-12-21T15:00:00Z", new Date("2026-12-28T15:00:00Z")),
    0,
  );
});

test("superfícies: cadastro usa estado real; FAQ e Termos dizem a regra", () => {
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /avisoTrialCadastro\(\{/);
  assert.match(pais, /trialInicio: trialServidor\.inicio/);
  assert.match(pais, /trialJaUsado: trialServidor\.jaUsado/);
  assert.doesNotMatch(pais, /com 5 dias úteis grátis para conhecer/);

  const faq = ler("../components/VendasResponsavel.jsx");
  assert.match(faq, /Tenho mais de um filho\. E agora\?/);
  assert.match(faq, /teste grátis é uma única vez por responsável/);
  assert.match(faq, /até 3 filhos cadastrados durante os mesmos 5 dias úteis/);
  assert.match(faq, /depois do fim do teste entra somente com o plano pago/);

  const termos = ler("../pages/TermosPage.jsx").replace(/\s+/g, " ");
  assert.match(termos, /uma única vez por responsável/);
  assert.match(termos, /iniciado quando o primeiro/);
  assert.match(termos, /até 3 filhos cadastrados durante esse/);
  assert.match(termos, /mesmo vencimento/);
  assert.match(termos, /depois do fim do teste não ganha um novo teste grátis/);
  assert.doesNotMatch(termos, /iniciado\s+ap&#243;s o cadastro do respons&#225;vel via/);
});
