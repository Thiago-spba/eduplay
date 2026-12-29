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
  assert.match(painel, /quarta às 20h e sexta às 16h/);
});

test("envio real travado por config/push até aprovação dos textos", () => {
  const servidor = ler("functions/index.js");
  assert.match(servidor, /collection\('config'\)\.doc\('push'\)/);
  assert.match(servidor, /ativado !== true/);
  assert.match(servidor, /HORARIOS_PUSH\['lembrete-quarta'\]/);
  assert.match(servidor, /HORARIOS_PUSH\['resumo-sexta'\]/);
  // token inválido é removido do cadastro
  assert.match(servidor, /tokenMorto\(/);
});

test("token só do próprio responsável, com limite nas regras", () => {
  const regras = ler("firestore.rules");
  assert.match(regras, /'pushTokens'/);
  assert.match(regras, /d\.pushTokens\.size\(\) <= 5/);
});

test("chave pública VAPID embutida libera ativação quando suportado", () => {
  const painel = ler("src/components/ResumoPais.jsx");
  assert.match(painel, /estão sendo preparados/);
  assert.match(painel, /Ativar avisos neste aparelho/);
  assert.match(painel, /if \(!push\.pushConfigurado\(\)\) return setEstado\("preparando"\)/);
  assert.match(painel, /if \(!push\.pushSuportado\(\)\) return setEstado\("nao-suportado"\)/);
  const servico = ler("src/services/push.js");
  assert.match(servico, /VITE_FIREBASE_VAPID_KEY/);
  const chave = servico.match(/CHAVE_PUBLICA_EMBUTIDA = "([A-Za-z0-9_-]+)"/)?.[1] || "";
  const bytes = Buffer.from(chave, "base64url");
  assert.equal(chave.length, 87);
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 4); // ponto público não comprimido
});

test("privacidade explica o código do aparelho para avisos", () => {
  const privacidade = ler("src/pages/PrivacidadePage.jsx");
  assert.match(privacidade, /digo do aparelho para avisos \(push\)/);
  assert.match(privacidade, /Avisos no celular/);
});

// Personalização aprovada pelo Thiago em 28/12/2026: cara do EduPlay
// e clique direto na seção certa do painel, sem mudar os textos.
test("push personalizado: ícone, badge, imagem e clique na seção certa", () => {
  const push = ler("functions/push.js");
  assert.match(push, /montarApresentacaoPush/);
  assert.match(push, /secao=relatorio|relatorio/);
  assert.match(push, /icons\/icon-push-512\.png/);
  assert.match(push, /icons\/badge-96\.png/);
  assert.match(push, /push\/resumo-sexta\.jpg|IMAGENS_PUSH/);
  const servidor = ler("functions/index.js");
  assert.match(servidor, /montarApresentacaoPush\(decisao\.tipo\)/);
  const sw = ler("scripts/gerar-push-sw.mjs");
  assert.match(sw, /badge:/);
  assert.match(sw, /image:/);
  assert.match(sw, /vibrate:/);
  assert.match(sw, /actions:/);
  const painel = ler("src/pages/PaisPage.jsx");
  assert.match(painel, /URLSearchParams\(window\.location\.search\)\.get\("secao"\)/);
  assert.ok(fs.existsSync(path.join(repo, "scripts/gerar-badge.py")));
});
