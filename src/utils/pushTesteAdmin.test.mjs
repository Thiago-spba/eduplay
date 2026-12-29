import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.join(raiz, "..");
const ler = (p) => fs.readFileSync(path.join(repo, p), "utf8");

test("push de teste: callable admin, trava config/push e só tokens do chamador", () => {
  const servidor = ler("functions/index.js");
  assert.match(servidor, /exports\.enviarPushTeste = onCall\(/);
  assert.match(servidor, /executarPushTesteAdmin\(\{/);
  assert.match(servidor, /exigirAdmin,/);
  assert.match(servidor, /collection\('config'\)\.doc\('push'\)/);
  assert.match(servidor, /collection\('responsaveis'\)\.doc\(uid\)/);
  assert.doesNotMatch(
    servidor.slice(
      servidor.indexOf("exports.enviarPushTeste"),
      servidor.indexOf("gerarMensagemMotivacional"),
    ),
    /ultimoPushChave|pushLembrar|ultimoAvisoRenovacaoPixChave|avisosCarenciaCartaoEnviados/,
  );
});

test("push de teste: botão só no Painel Admin, nunca na Config do responsável", () => {
  const painel = ler("src/pages/PaisPage.jsx");
  assert.doesNotMatch(painel, /mostrarTesteAdmin|Enviar push de teste/);
  const admin = ler("src/pages/AdminPage.jsx");
  assert.match(admin, /<TestePushAdmin c=\{c\} \/>/);
  const resumo = ler("src/components/ResumoPais.jsx");
  assert.match(resumo, /Enviar push de teste para mim/);
  for (const tipo of ["teste", "quarta", "sexta", "renovacao_pix", "carencia_cartao", "repeticao"]) {
    assert.match(resumo, new RegExp(`id: "${tipo}"`));
  }
  assert.match(resumo, /httpsCallable\(functions, "enviarPushTeste"\)/);
  assert.match(resumo, /Renovação do Pix \(simulação\)/);
  assert.match(resumo, /Carência do cartão \(simulação\)/);
  assert.match(resumo, /não altera pagamento/);
  assert.match(resumo, /feedbackTeste/);
  assert.match(resumo, /aria-live="polite"/);
});

test("push de teste não oferece receber depois nem agenda lembrete", () => {
  const sw = ler("scripts/gerar-push-sw.mjs");
  assert.match(sw, /dados\.teste === "true"/);
  assert.match(sw, /Push de teste do admin também/);
  const logica = ler("functions/pushTeste.js");
  assert.match(logica, /teste: 'true'/);
  assert.doesNotMatch(logica, /pushLembrar|ultimoPushChave|avisosCarenciaCartaoEnviados/);
  assert.match(logica, /DIAS_SIMULADOS_PUSH_TESTE/);
  assert.match(logica, /\[TESTE\]/);
  assert.match(logica, /simulacao-teste/);
  assert.doesNotMatch(logica, /não vou forjar|decidirAvisoRenovacaoPix|candidatoCarenciaCartao/);
});
