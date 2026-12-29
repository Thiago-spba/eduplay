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

import { destinoPush } from "./pushDestino.js";

test("clique de cada tipo abre a seção certa do painel", () => {
  assert.equal(destinoPush({ tipo: "teste" }), "/pais?secao=config");
  assert.equal(destinoPush({ tipo: "lembrete-quarta" }), "/pais?secao=visao");
  assert.equal(destinoPush({ tipo: "resumo-sexta" }), "/pais?secao=relatorio");
  assert.equal(destinoPush({ tipo: "renovacao-pix" }), "/pais?secao=assinar&metodo=cartao");
  assert.equal(destinoPush({ tipo: "carencia-cartao" }), "/pais?secao=assinar&metodo=cartao");
  // URL válida do servidor prevalece; externa/estranha nunca.
  assert.equal(destinoPush({ tipo: "resumo-sexta", url: "/pais?secao=relatorio" }), "/pais?secao=relatorio");
  assert.equal(destinoPush({ tipo: "resumo-sexta", url: "https://exemplo.com/" }), "/pais?secao=relatorio");
  assert.equal(destinoPush({}), "/pais?secao=visao");
  // A notificação de primeiro plano carrega o destino conferido.
  assert.equal(
    opcoesNotificacaoPush({ tipo: "carencia-cartao" }).data.url,
    "/pais?secao=assinar&metodo=cartao",
  );
});

test("clique no service worker foca a aba, manda o destino e tem reserva", () => {
  const sw = ler("scripts/gerar-push-sw.mjs");
  assert.match(sw, /notificationclick/);
  assert.match(sw, /includeUncontrolled: true/);
  assert.match(sw, /await janela\.focus\(\)/);
  assert.match(sw, /postMessage\(\{ tipoMensagem: "eduplay-push-clique", url: caminho \}\)/);
  assert.match(sw, /clients\.openWindow\(destino\)/);
  // navigate() da janela não controlada era o clique morto: fora.
  assert.doesNotMatch(sw, /janela\.navigate\(/);
  const main = ler("src/main.jsx");
  assert.match(main, /eduplay-push-clique/);
  assert.match(main, /window\.location\.assign\(url\)/);
});
