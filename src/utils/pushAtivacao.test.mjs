import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  senderDoAppId, tokensComNovo, mensagemErroPush,
  consentimentoMensagensAtivo, estadoChaveMensagens, chaveMensagensLigada,
} from "./pushAtivacao.js";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (p) => fs.readFileSync(path.join(repo, p), "utf8");

test("sender deriva do appId quando a variável de publicação falta", () => {
  assert.equal(senderDoAppId("1:1234567890:web:abc"), "1234567890");
  assert.equal(senderDoAppId(""), "");
  assert.match(ler("src/services/firebaseApp.js"), /senderDoAppId/);
  assert.match(ler("scripts/gerar-push-sw.mjs"), /match\(\/\^1:/);
  // SW vazio silencioso era a falha de 28/12: build tem que parar.
  assert.match(ler("scripts/gerar-push-sw.mjs"), /process\.exit\(1\)/);
});

test("ativação não estoura o limite de 5 tokens das rules", () => {
  const antigos = ["a", "b", "c", "d", "e"].map((x) => x.repeat(30));
  const novo = "n".repeat(30);
  const lista = tokensComNovo(antigos, novo);
  assert.equal(lista.length, 5);
  assert.equal(lista.at(-1), novo);
  assert.equal(tokensComNovo([...antigos, novo], novo).length, 5);
  assert.deepEqual(tokensComNovo(null, novo), [novo]);
});

test("erro de ativação vira causa acionável, com código exato e sem genérico", () => {
  assert.match(mensagemErroPush({ code: "permission-denied" }), /guardar este aparelho/);
  assert.match(mensagemErroPush({ code: "messaging/failed-service-worker-registration" }), /registrar o serviço de avisos/);
  assert.match(mensagemErroPush(new Error("InvalidStateError: applicationServerKey")), /chave de avisos/);
  assert.doesNotMatch(mensagemErroPush({ code: "permission-denied" }), /Confira a conexão/);
  // AbortError do Chrome: "permission denied" com espaço (print 29/12).
  const abort = Object.assign(new Error("Registration failed - permission denied"), { name: "AbortError" });
  assert.match(mensagemErroPush(abort), /notificações do Chrome/);
  assert.match(mensagemErroPush(abort), /código do erro: AbortError/);
  assert.match(mensagemErroPush(new TypeError("Failed to register a ServiceWorker for scope")), /registrar o serviço de avisos/);
  assert.match(mensagemErroPush(new TypeError("Failed to fetch")), /conexão falhou/);
  assert.match(mensagemErroPush(new Error("Conta não encontrada.")), /cadastro da sua conta/);
  // Nunca mais o genérico "feche a aba" engolindo a causa.
  for (const e of [abort, new Error("qualquer coisa"), { code: "x/y" }]) {
    assert.doesNotMatch(mensagemErroPush(e), /Feche a aba/);
    assert.match(mensagemErroPush(e), /código do erro:/);
  }
  // Inscrição antiga com chave diferente: cancela e tenta uma vez.
  const servico = ler("src/services/push.js");
  assert.match(servico, /getSubscription/);
  assert.match(servico, /unsubscribe/);
});

test("token pede registro explícito do SW de push", () => {
  const servico = ler("src/services/push.js");
  assert.match(servico, /firebase-messaging-sw\.js/);
  assert.match(servico, /serviceWorkerRegistration/);
  assert.match(servico, /updateDoc/);
  assert.match(ler("src/components/ResumoPais.jsx"), /mensagemErroPush\(e\)/);
});


test("chavinha: escolha explícita vence; conta antiga com aparelho continua ligada", () => {
  const token = "t".repeat(30);
  assert.equal(consentimentoMensagensAtivo({ consentimentoMensagens: true }), true);
  assert.equal(consentimentoMensagensAtivo({ consentimentoMensagens: false, pushTokens: [token] }), false);
  assert.equal(consentimentoMensagensAtivo({ pushTokens: [token] }), true);
  assert.equal(consentimentoMensagensAtivo({ pushTokens: [] }), false);
  assert.equal(consentimentoMensagensAtivo({}), false);
  assert.equal(consentimentoMensagensAtivo({ pushTokens: ["curto"] }), false);
});

test("chavinha: estado separa conta ligada de aparelho registrado/bloqueado", () => {
  const token = "t".repeat(30);
  assert.equal(estadoChaveMensagens({ dados: {}, permissao: "default" }), "desligado");
  assert.equal(estadoChaveMensagens({ dados: {}, permissao: "denied" }), "bloqueado");
  assert.equal(estadoChaveMensagens({
    dados: { consentimentoMensagens: true, pushTokens: [token] },
    permissao: "granted", aparelhoRegistrado: true,
  }), "ligado");
  assert.equal(estadoChaveMensagens({
    dados: { consentimentoMensagens: true },
    permissao: "default", aparelhoRegistrado: false,
  }), "ligado-outro-aparelho");
  assert.equal(estadoChaveMensagens({
    dados: { consentimentoMensagens: true },
    permissao: "denied", aparelhoRegistrado: false,
  }), "ligado-bloqueado");
  assert.equal(estadoChaveMensagens({
    dados: { pushTokens: [token] }, suportado: false,
  }), "ligado-nao-suportado");
  assert.equal(chaveMensagensLigada("ligado-bloqueado"), true);
  assert.equal(chaveMensagensLigada("bloqueado"), false);
});

test("ligar grava consentimento+token juntos; desligar limpa sem apagar conta", () => {
  const servico = ler("src/services/push.js");
  assert.match(servico, /Notification\.requestPermission\(\)/);
  assert.match(servico, /consentimentoMensagens: true/);
  assert.match(servico, /consentimentoMensagensEm: serverTimestamp\(\)/);
  assert.match(servico, /pushTokens: tokensComNovo\(tokensAnteriores, token\)/);
  // Conta explicitamente desligada não ressuscita aparelho antigo.
  assert.match(servico, /dados\.consentimentoMensagens === false\s*\? \[\]/);
  assert.match(servico, /consentimentoMensagens: false/);
  assert.match(servico, /pushTokens: \[\]/);
  assert.match(servico, /pushLembrar: null/);
  assert.doesNotMatch(servico, /deleteDoc|status: "inativo"/);
  const painel = ler("src/components/ResumoPais.jsx");
  assert.match(painel, /role="switch"/);
  assert.match(painel, /aria-checked=\{ligado\}/);
  assert.match(painel, /Aceitar mensagens do EduPlay/);
  assert.match(painel, /não consegue liberar isso por você|não consegue mudar essa permissão/);
  assert.match(painel, /estado === "erro-carga"/);
});

test("primeira ativação espera SW ativo e recupera registro travado (TypeError 29/12)", () => {
  const servico = ler("src/services/push.js");
  assert.match(servico, /esperarAtivo/);
  assert.match(servico, /updateViaCache: "none"/);
  assert.match(servico, /getRegistration\(ESCOPO_PUSH\)/);
  assert.match(servico, /unregister\(\)/);
  // Detalhe do erro na tela, não só "TypeError".
  assert.match(mensagemErroPush(new TypeError("Failed to register a ServiceWorker for scope x")),
    /detalhe: Failed to register a ServiceWorker/);
});

test("card flutuante profissional centralizado, sem bloquear uso", () => {
  const painel = ler("src/components/ResumoPais.jsx");
  const css = ler("src/index.css");
  assert.match(painel, /eduplay-card-notificacoes/);
  assert.match(painel, /Fique por dentro do EduPlay/);
  assert.match(css, /\.eduplay-card-notificacoes \{[^}]*left: 50%/s);
  assert.match(css, /prefers-reduced-motion/);
});

test("SW de push gerado tem sintaxe válida (29/12: regex sem escape quebrava o registro)", () => {
  execFileSync(process.execPath, ["scripts/gerar-push-sw.mjs"], {
    cwd: repo,
    env: { ...process.env, VITE_FIREBASE_API_KEY: "teste", VITE_FIREBASE_PROJECT_ID: "teste", VITE_FIREBASE_APP_ID: "1:1234567890:web:abc" },
  });
  const gerado = ler("public/firebase-messaging-sw.js");
  new vm.Script(gerado);
  assert.match(gerado, /\/\^\\\/pais\(\\\?\|\$\)\//);
  assert.match(ler("src/index.css"), /\.eduplay-card-notificacoes \{[^}]*top: 50%;[^}]*transform: translate\(-50%, -50%\)/s);
});
