import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mostrarConviteDemo } from "./mostrarDemo.js";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

// Pedido do Thiago (24/12/2026): pagante não vê simulação/teste.
test("pagante e trial ativo não veem convite de demonstração", () => {
  // planoExpirado=false com código salvo = pago ou trial vigente
  assert.equal(mostrarConviteDemo({ codigoSalvo: "ONZE-X", planoExpirado: false }), false);
  // conferindo/erro com código salvo: escondido, sem piscar p/ pagante
  assert.equal(mostrarConviteDemo({ codigoSalvo: "ONZE-X", planoExpirado: null }), false);
  assert.equal(mostrarConviteDemo({ codigoSalvo: "ONZE-X", planoExpirado: "erro" }), false);
  // responsável logado vai ao painel, sem convite na landing
  assert.equal(mostrarConviteDemo({ responsavelLogado: true }), false);
});

test("visitante e conta sem plano continuam vendo a demonstração", () => {
  assert.equal(mostrarConviteDemo({}), true);
  assert.equal(mostrarConviteDemo({ codigoSalvo: "", planoExpirado: false }), true);
  assert.equal(mostrarConviteDemo({ codigoSalvo: "EXPIRADO-X", planoExpirado: true }), true);
});

test("convites da demo passam pela regra; /demo direta fecha p/ ativo", () => {
  const app = ler("App.jsx");
  assert.ok(app.includes("mostrarConviteDemo"));
  assert.ok(app.includes("mostrarDemo={mostrarDemo}"));
  // criança com acesso ativo que digita /demo volta para as missões
  assert.ok(app.includes('isRotaDemo && codigoParaDemo && planoExpirado === false'));
  const landing = ler("pages/LandingPage.jsx");
  assert.ok(landing.includes("{mostrarDemo && ("));
  assert.ok(landing.includes("onDemo={mostrarDemo ? () => navigate(\"/demo\") : null}"));
  const codigo = ler("pages/CodigoPage.jsx");
  assert.ok(codigo.includes("{mostrarDemo && ("));
  // painel do responsável e tela da criança: nenhum convite de demo
  for (const p of ["pages/PaisPage.jsx", "pages/HomePage.jsx", "pages/MapaPage.jsx", "pages/ConquistasPage.jsx"]) {
    assert.ok(!ler(p).includes('navigate("/demo")'), p);
    assert.ok(!ler(p).includes("mini-missão grátis"), p);
  }
});
