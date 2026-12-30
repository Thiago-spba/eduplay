import { test } from "node:test";
import assert from "node:assert";
import { planoAtivoCliente } from "./planoCliente.js";

const HOJE = new Date("2026-12-23T15:00:00Z");
const ts = (d) => ({ toDate: () => d });
const dias = (n) => new Date(HOJE.getTime() + n * 24 * 60 * 60 * 1000);

test("pix mensal pago libera a criança por 30 dias", () => {
  const r = planoAtivoCliente(
    { plano: "pix", pixStatus: "pago", assinaturaInicio: ts(dias(-10)) },
    HOJE,
  );
  assert.equal(r.ativo, true);
  assert.equal(r.tipo, "pix");
  assert.equal(r.diasRestantes, 20);
});

test("pix anual libera por 365 dias (pixExpiraEm manda)", () => {
  const r = planoAtivoCliente(
    {
      plano: "pix", pixStatus: "pago", pixDuracaoDias: 365,
      assinaturaInicio: ts(HOJE), pixExpiraEm: ts(dias(365)),
    },
    HOJE,
  );
  assert.equal(r.ativo, true);
  assert.equal(r.diasRestantes, 365);
});

test("pix vencido não libera", () => {
  const r = planoAtivoCliente(
    { plano: "pix", pixStatus: "pago", assinaturaInicio: ts(dias(-31)) },
    HOJE,
  );
  assert.equal(r.ativo, false);
});

test("pix vigente libera mesmo com assinaturaStatus cancelado residual", () => {
  const r = planoAtivoCliente(
    {
      plano: "pix", pixStatus: "pago", assinaturaInicio: ts(dias(-1)),
      assinaturaStatus: "cancelled",
    },
    HOJE,
  );
  assert.equal(r.ativo, true);
});

test("cartão ativo libera; assinaturaAtiva sozinha não", () => {
  assert.equal(
    planoAtivoCliente({ assinaturaAtiva: true, assinaturaStatus: "ativa" }, HOJE).ativo,
    true,
  );
  assert.equal(planoAtivoCliente({ assinaturaAtiva: true }, HOJE).ativo, false);
  assert.equal(planoAtivoCliente(null, HOJE).ativo, false);
});

test("cartão cancelado libera até acessoAte e bloqueia depois", () => {
  const dados = {
    assinaturaStatus: "cancelled", assinaturaAtiva: true, plano: "assinatura",
    acessoAte: ts(dias(10)),
  };
  const r = planoAtivoCliente(dados, HOJE);
  assert.equal(r.ativo, true);
  assert.equal(r.cancelada, true);
  assert.equal(r.diasRestantes, 10);
  assert.equal(planoAtivoCliente(dados, dias(11)).ativo, false);
  assert.equal(
    planoAtivoCliente({ ...dados, acessoAte: undefined }, HOJE).ativo,
    false,
  );
});

test("pix empilhado: restante vem da expiração gravada (5 + 30 = 35)", () => {
  const r = planoAtivoCliente(
    {
      plano: "pix", pixStatus: "pago", assinaturaInicio: ts(dias(-25)),
      pixDuracaoDias: 60, pixExpiraEm: ts(dias(35)),
    },
    HOJE,
  );
  assert.equal(r.ativo, true);
  assert.equal(r.tipo, "pix");
  assert.equal(r.diasRestantes, 35);
  assert.equal(r.expiraEm.getTime(), dias(35).getTime());
});

test("cartão agendado durante o Pix: Pix manda e agendamento é sinalizado", () => {
  const dados = {
    plano: "pix", pixStatus: "pago", assinaturaAtiva: true,
    assinaturaInicio: ts(dias(-25)), pixExpiraEm: ts(dias(5)),
    assinaturaStatus: "agendada", primeiraCobrancaCartaoEm: ts(dias(5)),
  };
  const r = planoAtivoCliente(dados, HOJE);
  assert.equal(r.tipo, "pix");
  assert.equal(r.diasRestantes, 5);
  assert.equal(r.cartaoAgendado, true);
  assert.equal(r.primeiraCobrancaEm.getTime(), dias(5).getTime());
  // Na virada, o cartão assume sem buraco.
  const virada = planoAtivoCliente({ ...dados, assinaturaAtiva: false }, dias(5));
  assert.equal(virada.ativo, true);
  assert.equal(virada.tipo, "cartao");
});

test("agendada com ponte paga libera; cobrança recusada vencida não", () => {
  const agora = new Date("2026-12-28T12:00:00Z");
  assert.equal(planoAtivoCliente({ assinaturaStatus: "agendada", primeiraCobrancaCartaoEm: "2027-01-10T12:00:00Z", acessoAte: "2027-01-10T12:00:00Z" }, agora).ativo, true);
  assert.equal(planoAtivoCliente({ assinaturaAtiva: true, assinaturaStatus: "ativa", plano: "assinatura", cartaoCobrancaStatus: "recusada", cartaoPeriodoPagoAte: "2026-12-27T12:00:00Z" }, agora).ativo, false);
});

test("cartão agendado durante o trial: ponte trial com dias, nunca null", () => {
  const agora = new Date("2026-12-28T15:00:00Z"); // segunda
  const r = planoAtivoCliente({
    assinaturaStatus: "agendada",
    primeiraCobrancaCartaoEm: "2027-01-04T15:00:00Z",
    plano: "assinatura_agendada",
    trialInicioResponsavel: "2026-12-28T12:00:00Z",
  }, agora);
  assert.equal(r.cartaoAgendado, true);
  assert.equal(r.ponteTipo, "trial");
  assert.equal(typeof r.diasRestantes, "number");
  assert.ok(r.diasRestantes > 0);
});

test("ponte acessoAte futura libera criança nova; reembolso não", () => {
  const agora = new Date("2026-12-30T12:00:00Z");
  assert.equal(planoAtivoCliente({ acessoAte: "2027-12-23T12:00:00Z" }, agora).ativo, true);
  assert.equal(planoAtivoCliente({ acessoAte: "2027-12-23T12:00:00Z", pixStatus: "refunded" }, agora).ativo, false);
});
