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
