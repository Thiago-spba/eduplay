import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Regressao do teste completo em producao (23/12/2026): nenhuma falha
// em silencio, nenhum botao sem resposta. Sem navegador aqui, o teste
// trava as regras no codigo das telas e do servidor.
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");
const lerFunctions = (p) =>
  fs.readFileSync(path.join(raiz, "..", "functions", p), "utf8");

test("amostra guardada invalida e regenerada, nao entregue nem esquecida", () => {
  const idx = lerFunctions("index.js");
  // Ao reservar a regeneracao, a missao invalida sai do documento.
  assert.ok(idx.includes("missao: admin.firestore.FieldValue.delete()"));
  // Geracao da demo tenta 3 vezes e falha com codigo claro.
  assert.ok(idx.includes("tentativa <= 3"));
  assert.ok(idx.includes("'DEMO_QUALIDADE'"));
  const ia = ler("services/ia.js");
  assert.ok(ia.includes("'DEMO_QUALIDADE'"));
});

test("demo: aviso de falha rola para a tela e missao invalida nao some", () => {
  const demo = ler("pages/DemoPage.jsx");
  assert.ok(demo.includes("avisoDemoRef.current?.scrollIntoView"));
  assert.ok(demo.includes('throw new Error("DEMO_QUALIDADE")'));
  // Limite do dia explica o que fazer, por modo, sem parecer quebrado.
  assert.ok(demo.includes("seu e-mail não foi usado"));
  assert.ok(demo.includes("Escolha outra opção ou tente esta amanhã"));
});

test("demo: erro do e-mail aparece junto ao campo", () => {
  const demo = ler("pages/DemoPage.jsx");
  const campo = demo.indexOf('id="email-demo"');
  const erro = demo.indexOf("ref={avisoEmailRef}");
  const consentimento = demo.indexOf("Sou o responsável e aceito receber novidades");
  assert.ok(campo > 0 && erro > campo && erro < consentimento);
  assert.ok(demo.includes("avisosEmail[codigo]"));
});

test("enviar para responsavel sempre responde, mesmo sem compartilhamento", () => {
  const demo = ler("pages/DemoPage.jsx");
  const trecho = demo.slice(demo.indexOf("function EnviarResponsavel"), demo.indexOf("// ── Tela de Conversão"));
  assert.ok(trecho.includes("if (!janela)")); // popup bloqueado tem alternativa
  assert.ok(trecho.includes("Abrir WhatsApp com a mensagem pronta"));
  assert.ok(trecho.includes("Mensagem copiada!"));
  assert.ok(trecho.includes('role="status"'));
  // Nenhum catch mudo no compartilhamento/copia.
  assert.ok(!trecho.includes("catch { /*"));
});

test("codigo invalido nao culpa a conexao; exemplo nao corta", () => {
  const codigo = ler("pages/CodigoPage.jsx");
  assert.ok(codigo.includes('codigoErro.includes("permission-denied")'));
  assert.ok(codigo.includes("Código não encontrado. Confira se digitou igualzinho"));
  assert.ok(codigo.includes("Sem conexão para verificar o código agora"));
  assert.ok(codigo.includes("Use o código exatamente como seu responsável enviou"));
  assert.ok(!codigo.includes('letterSpacing: "0.1em"'));
});

test("botao Aa: recolhe em 6s e some ao rolar qualquer container", () => {
  const fonte = ler("components/ControleFonte.jsx");
  assert.ok(fonte.includes("TEMPO_ABERTO_MS = 6000"));
  assert.ok(fonte.includes('document.addEventListener("scroll", esconder, { passive: true, capture: true })'));
  // Some por completo ao rolar e so volta sem botao embaixo dele.
  assert.ok(fonte.includes('visibility: visivel ? "visible" : "hidden"'));
  assert.ok(fonte.includes("algumSobreposto(retangulo, interativos)"));
});
