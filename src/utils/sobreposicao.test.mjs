import { test } from "node:test";
import assert from "node:assert";
import { retangulosSobrepoem, algumSobreposto } from "./sobreposicao.js";

// Reteste em produção: o botão Aa voltava translúcido sobre o canto
// dos botões de ação da missão/demo. A regra nova: só aparece se
// nenhum botão estiver embaixo dele.
const controle = { left: 10, right: 104, top: 600, bottom: 647 }; // expandido

test("botão de ação embaixo do controle conta como sobreposto", () => {
  // "Li, começar!" largura total, canto esquerdo sob o controle
  const acao = { left: 16, right: 374, top: 620, bottom: 676 };
  assert.equal(retangulosSobrepoem(controle, acao), true);
  assert.equal(algumSobreposto(controle, [acao]), true);
});

test("botão longe do controle não bloqueia a volta dele", () => {
  const topo = { left: 320, right: 360, top: 14, bottom: 54 }; // tema
  const abaixo = { left: 16, right: 374, top: 660, bottom: 716 };
  assert.equal(algumSobreposto(controle, [topo, abaixo]), false);
  assert.equal(algumSobreposto(controle, []), false);
});

test("encostar na bordinha não é sobrepor", () => {
  const encostado = { left: 16, right: 374, top: 649, bottom: 705 };
  assert.equal(retangulosSobrepoem(controle, encostado), false);
  const umPx = { left: 103, right: 374, top: 600, bottom: 647 };
  assert.equal(retangulosSobrepoem(controle, umPx), false);
});
