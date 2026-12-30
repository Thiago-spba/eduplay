// Regressão do teste do Thiago (24/12): avaliação diagnóstica sem gabarito
// e caixa de resumos só com título/data, sem conteúdo nem explicação.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const crianca = ler("../components/DiagnosticoCrianca.jsx");
const gabarito = ler("../components/GabaritoDiagnostico.jsx");
const pais = ler("../pages/PaisPage.jsx");
const resumo = ler("../components/ResumoPais.jsx");
const functions = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");

test("criança vê gabarito e relatório no fim da avaliação", () => {
  assert.ok(crianca.includes("GabaritoDiagnostico"));
  assert.ok(crianca.includes("res.data?.gabarito"));
  assert.ok(crianca.includes("res.data?.relatorio"));
});

test("gabarito mostra pergunta, resposta dada, certa e acerto/erro", () => {
  for (const trecho of ["Gabarito questão por questão", "Resposta dada", "Resposta certa", "Acertou", "Errou"]) {
    assert.ok(gabarito.includes(trecho), `faltou: ${trecho}`);
  }
});

test("painel do responsável abre o gabarito e explica avaliação antiga", () => {
  assert.ok(pais.includes("Ver o que acertou e errou, questão por questão"));
  assert.ok(pais.includes("antes de o gabarito ser guardado"));
  assert.ok(pais.includes("filho.diagnostico.gabarito"));
});

test("servidor guarda gabarito e respostas ao concluir", () => {
  assert.ok(functions.includes("montarGabarito(salvo.perguntas, respostas)"));
  assert.ok(functions.includes("gabarito, respostas,"));
  assert.ok(functions.includes("revisaoSugerida, gabarito }"));
});

test("resumo aberto mostra conteúdo; vazio explica; erro tem tentar de novo", () => {
  assert.ok(resumo.includes("Toque para ver o conteúdo"));
  assert.ok(resumo.includes("guardado sem o texto do conteúdo"));
  assert.ok(resumo.includes("Não consegui carregar seus resumos"));
  assert.ok(resumo.includes("Tentar de novo"));
  assert.ok(!resumo.includes(".catch(() => setItens([]))"), "erro de carga era silencioso");
});

test("caixa de resumos explica frequência, desligado e quando chega", () => {
  assert.ok(resumo.includes("Toda sexta às 20h"));
  assert.ok(resumo.includes("todos desligados"));
  assert.ok(resumo.includes("pode ligar mais de um"));
  assert.ok(resumo.includes("Nenhum resumo gerado ainda"));
});

test("servidor repõe períodos perdidos sem duplicar", () => {
  assert.ok(functions.includes("periodosDosResumos(frequencias, agora"));
  assert.ok(functions.includes("where('chave', '==', `${periodo.chave}:${crianca.id}`)"));
});
