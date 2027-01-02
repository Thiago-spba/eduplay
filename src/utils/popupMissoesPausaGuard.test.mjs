import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const popup = readFileSync(new URL("../components/PopupMissoesPausa.jsx", import.meta.url), "utf8");
const ia = readFileSync(new URL("../services/ia.js", import.meta.url), "utf8");
const pais = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
const demo = readFileSync(new URL("../pages/DemoPage.jsx", import.meta.url), "utf8");
const fn = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");
test("pop-up aprovado: texto, contato e sem pedir senha/codigo", () => {
  assert.match(popup, /Missões em pausa por algumas horas/);
  assert.match(popup, /uso muito alto/);
  assert.match(popup, /progresso do seu filho está salvo/);
  assert.match(popup, /contato@olloapp\.com\.br/);
  assert.match(popup, /e-mail de cadastro do responsável/);
  assert.match(popup, /nome\/login do filho/);
  assert.match(popup, /Não envie senha nem código/);
  assert.doesNotMatch(popup, /crédito|Anthropic|credit balance/i);
});
test("IA indisponivel vira codigo limpo no servidor e no cliente", () => {
  assert.match(fn, /IA_INDISPONIVEL/);
  assert.match(fn, /iaIndisponivel/);
  assert.match(ia, /IA_INDISPONIVEL/);
});
test("pop-up aparece no painel; amostra pronta nao chama IA", () => {
  assert.match(pais, /PopupMissoesPausa/);
  assert.match(pais, /IA_INDISPONIVEL/);
  assert.doesNotMatch(demo, /PopupMissoesPausa|IA_INDISPONIVEL|gerarMissaoIA/);
});
test("pop-up do painel fica fora das abas (missao gera em Missoes, nao em Config)", () => {
  const popupIdx = pais.indexOf("<PopupMissoesPausa");
  const visaoIdx = pais.indexOf('{secao === "visao"');
  const configIdx = pais.indexOf('{secao === "config"');
  assert.ok(popupIdx > -1 && popupIdx < visaoIdx, "pop-up precisa estar na raiz do painel, antes das secoes");
  assert.ok(popupIdx < configIdx);
  assert.equal(pais.split("<PopupMissoesPausa").length - 1, 1);
});
