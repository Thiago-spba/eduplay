import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Guarda da frente demo + primeiros dias de teste (28/12/2026): a missão
// do teste usa a mesma calibragem da amostra, o feedback do erro ensina
// nomeando a resposta certa e a tela de resultado da demo mostra o
// convite/envio ao responsável antes dos vídeos.
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");
const lerFunctions = (p) => fs.readFileSync(path.join(raiz, "..", "functions", p), "utf8");

test("missão manual e automática usam a calibragem da amostra", () => {
  const idx = lerFunctions("index.js");
  const usos = idx.match(/blocoCalibragem\(\{ serie/g) || [];
  assert.strictEqual(usos.length, 2, "prompt manual e prompt automático");
  assert.ok(idx.includes("problemaQualidadeQuiz(quiz)"));
});

test("feedback do erro nomeia a resposta certa (demo e missão)", () => {
  for (const tela of ["pages/DemoPage.jsx", "pages/SubjectPage.jsx"]) {
    assert.ok(ler(tela).includes("A resposta certa era"), tela);
  }
  // Pares: acerto também reforça o conceito, sem feedback vazio
  assert.ok(!ler("components/AtividadesMissao.jsx").includes('acertou ? ""'));
});

test("resultado da demo: convite e envio ao responsável antes dos vídeos", () => {
  const demo = ler("pages/DemoPage.jsx");
  const convite = demo.indexOf("Isso foi só a mini-missão de exemplo");
  const enviar = demo.indexOf("<EnviarResponsavel c={c} mensagem={mensagemResponsavel}");
  const videos = demo.indexOf("<VideoAula");
  assert.ok(convite > 0 && enviar > convite && videos > enviar);
});

test("caixa de resumos vazia aponta o resumo diário para os dias de teste", () => {
  assert.ok(ler("components/ResumoPais.jsx").includes("nos 5 dias úteis grátis"));
});
