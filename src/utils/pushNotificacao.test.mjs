import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  opcoesNotificacaoPush,
  opcoesNotificacaoSimples,
} from "./pushNotificacao.js";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (p) => fs.readFileSync(path.join(repo, p), "utf8");

test("primeiro plano mostra notificação visível, com renotify e ação", () => {
  const opcoes = opcoesNotificacaoPush({
    body: "Teste",
    tag: "eduplay-teste-teste-1",
    teste: "true",
    url: "/pais?secao=config",
    tipo: "teste",
  });
  assert.equal(opcoes.body, "Teste");
  assert.equal(opcoes.renotify, true);
  assert.equal(opcoes.requireInteraction, true);
  assert.deepEqual(opcoes.actions, [{ action: "abrir", title: "Ver no EduPlay" }]);
  assert.equal(opcoes.data.url, "/pais?secao=config");
});

test("resumo real mantém receber depois; simples é reserva sem imagem", () => {
  const opcoes = opcoesNotificacaoPush({ body: "Resumo" });
  assert.deepEqual(opcoes.actions.map((a) => a.action), ["abrir", "adiar"]);
  const simples = opcoesNotificacaoSimples({ body: "Resumo" });
  assert.equal(simples.image, undefined);
  assert.equal(simples.badge, undefined);
  assert.equal(simples.requireInteraction, true);
});

test("onMessage existe: painel aberto não engole o push", () => {
  const servico = ler("src/services/push.js");
  assert.match(servico, /ouvirPushPrimeiroPlano/);
  assert.match(servico, /onMessage\(m, async \(payload\)/);
  assert.match(servico, /registro\.showNotification\(titulo, opcoesNotificacaoPush\(dados\)\)/);
  assert.match(servico, /opcoesNotificacaoSimples\(dados\)/);
});

test("service worker de fundo devolve a promessa e tem reserva simples", () => {
  const sw = ler("scripts/gerar-push-sw.mjs");
  assert.match(sw, /return self\.registration\.showNotification\(titulo/);
  assert.match(sw, /renotify: true/);
  assert.match(sw, /requireInteraction: true/);
  assert.match(sw, /\.catch\(\(\) => self\.registration\.showNotification\(titulo/);
});
