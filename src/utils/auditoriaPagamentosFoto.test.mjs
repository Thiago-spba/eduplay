import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const pais = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
const index = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");
const rules = readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8");
const db = readFileSync(new URL("../services/db.js", import.meta.url), "utf8");

test("foto: salvar fecha seletor; com foto, grade de avatares some; remover traz de volta", () => {
  assert.match(pais, /setFotoFilhoUrl\(url\);[\s\S]{0,220}setMostrarAvatares\(false\)/);
  assert.match(pais, /\{!fotoFilhoUrl && AVATARES_SVG\.map/);
  assert.match(pais, /\{!fotoFilhoUrl && \[/);
  assert.match(pais, /fotoFilhoUrl \? \([\s\S]{0,300}AvatarCrianca fotoUrl=\{fotoFilhoUrl\}/);
  assert.match(pais, /setFotoFilhoUrl\(null\);/);
});
test("pagamento: código da criança não vai ao MP; tópico de cobrança aceito", () => {
  assert.doesNotMatch(index, /external_reference: codigoAcesso/);
  assert.match(index, /subscription_authorized_payment/);
  assert.match(index, /referenciasCheckout/);
  assert.match(rules, /match \/referenciasCheckout\/\{id\} \{ allow read, write: if false; \}/);
  assert.match(rules, /function imagemValida/);
});
test("relatório/evolução: fonte única, rótulos honestos, nome dinâmico", () => {
  assert.match(pais, /metricasRelatorio\(\{/);
  assert.match(pais, /Média de \$\{totalSessoes\}/);
  assert.match(pais, /Evolução de \{nome\}/);
  assert.match(pais, /sem sessão/);
  assert.doesNotMatch(db, /slice\(-90\)/);
  assert.match(db, /totalDiasAtivosHistorico/);
});
test("assinar: sem acesso imediato falso, pix vencido bloqueia cópia", () => {
  assert.doesNotMatch(pais, /"Acesso imediato"/);
  assert.match(pais, /disabled=\{pixVencido\}/);
  assert.match(pais, /pagandoRef\.current/);
  assert.match(pais, /noopener,noreferrer/);
});
