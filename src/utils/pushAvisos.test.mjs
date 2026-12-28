import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.join(raiz, "..");
const ler = (p) => fs.readFileSync(path.join(repo, p), "utf8");

// Avisos push (28/12/2026): permissão só no painel, com explicação;
// envio real travado até o Thiago aprovar os textos (config/push).
test("permissão de notificação só é pedida no painel, nunca na inicial", () => {
  const landing = ler("src/pages/LandingPage.jsx");
  assert.doesNotMatch(landing, /requestPermission|Notification/);
  const servico = ler("src/services/push.js");
  assert.match(servico, /Notification\.requestPermission\(\)/);
  const painel = ler("src/components/ResumoPais.jsx");
  assert.match(painel, /Avisos no celular/);
  assert.match(painel, /quarta e sexta, às 20h/);
});

test("envio real travado por config/push até aprovação dos textos", () => {
  const servidor = ler("functions/index.js");
  assert.match(servidor, /collection\('config'\)\.doc\('push'\)/);
  assert.match(servidor, /ativado !== true/);
  assert.match(servidor, /schedule: '0 20 \* \* 3,5'/);
  // token inválido é removido do cadastro
  assert.match(servidor, /tokenMorto\(/);
});

test("token só do próprio responsável, com limite nas regras", () => {
  const regras = ler("firestore.rules");
  assert.match(regras, /'pushTokens'/);
  assert.match(regras, /d\.pushTokens\.size\(\) <= 5/);
});

test("sem a chave pública, o painel explica em vez de botão morto", () => {
  const painel = ler("src/components/ResumoPais.jsx");
  assert.match(painel, /estão sendo preparados/);
  const servico = ler("src/services/push.js");
  assert.match(servico, /VITE_FIREBASE_VAPID_KEY/);
});

test("privacidade explica o código do aparelho para avisos", () => {
  const privacidade = ler("src/pages/PrivacidadePage.jsx");
  assert.match(privacidade, /digo do aparelho para avisos \(push\)/);
  assert.match(privacidade, /Avisos no celular/);
});
