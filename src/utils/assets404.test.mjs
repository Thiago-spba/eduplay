import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

// Envenenamento de 28/12/2026: arquivo inexistente em /assets/
// respondia 200 com a pagina inicial (text/html) e Cache-Control
// imutavel de 1 ano; o service worker guardava qualquer 200 da pasta
// sem conferir o tipo. Resultado: HTML guardado no lugar do .js e
// estudante/painel/login/demo na tela de erro, mesmo apos o resgate
// (que nao limpa o estoque HTTP do navegador).
const firebase = JSON.parse(
  readFileSync(new URL("../../firebase.json", import.meta.url), "utf8"),
);
const vite = readFileSync(new URL("../../vite.config.js", import.meta.url), "utf8");

test("fallback SPA nao captura arquivo: /assets/ inexistente da 404", () => {
  const rewrites = firebase.hosting[0].rewrites;
  assert.equal(rewrites.length, 1);
  const regra = rewrites[0];
  assert.equal(regra.destination, "/index.html");
  assert.ok(regra.regex, "rewrite precisa ser regex de rota SPA, nao **");
  const re = new RegExp(regra.regex);
  // Rotas reais do app continuam caindo na pagina inicial.
  for (const rota of [
    "/pais",
    "/login",
    "/demo",
    "/admin",
    "/termos",
    "/privacidade",
    "/conquistas",
    "/mapa",
    "/matematica",
    "/agente/ABC123",
    "/pais/",
  ]) {
    assert.match(rota, re, `rota SPA fora do fallback: ${rota}`);
  }
  // Arquivo nao e rota: sem fallback, o servidor responde 404.
  for (const arquivo of [
    "/assets/index-abc.js",
    "/assets/index-abc.css",
    "/resgate.html",
    "/atualizar.html",
    "/version.json",
    "/sw.js",
    "/icons/icon-192.png",
  ]) {
    assert.doesNotMatch(arquivo, re, `arquivo capturado pelo fallback: ${arquivo}`);
  }
});

test("404 proprio existe e nunca fica guardado", () => {
  assert.ok(
    existsSync(new URL("../../public/404.html", import.meta.url)),
    "falta public/404.html",
  );
  const entrada = firebase.hosting[0].headers.find((h) => h.source === "404.html");
  assert.ok(entrada, "falta header para 404.html");
  const cc = entrada.headers.find((h) => h.key === "Cache-Control");
  assert.match(cc.value, /no-store/);
});

test("SW so guarda asset com tipo real e abandona estoque envenenado", () => {
  assert.match(vite, /'Content-Type': 'text\/javascript; charset=utf-8'/);
  assert.match(vite, /'Content-Type': 'text\/css; charset=utf-8'/);
  assert.match(vite, /cacheName: 'assets-v2'/);
  assert.doesNotMatch(vite, /cacheName: 'assets',/);
  assert.match(vite, /cacheName: 'paginas-v4'/);
  assert.match(vite, /fetchOptions: \{ cache: 'reload' \}/);
});

// Mesmo envenenamento, camada que nenhum resgate alcanca: o estoque
// HTTP do navegador guarda a copia errada com Cache-Control imutavel
// de 1 ano e codigo da pagina nao consegue apaga-lo. A saida e cada
// publicacao gerar enderecos novos para todos os chunks (versao do
// build no nome do arquivo): endereco novo nao casa com a copia
// envenenada e vem da rede. Sem isso, aparelho envenenado so se cura
// com "Limpar e redefinir" manual no Chrome.
test("cada build gera endereco novo para todos os chunks", () => {
  assert.match(vite, /const versaoBuild = process\.env\.GITHUB_SHA/);
  assert.match(vite, /entryFileNames: `assets\/\[name\]-\[hash\]-\$\{versaoBuild\.slice\(0, 8\)\}\.js`/);
  assert.match(vite, /chunkFileNames: `assets\/\[name\]-\[hash\]-\$\{versaoBuild\.slice\(0, 8\)\}\.js`/);
  assert.match(vite, /assetFileNames: `assets\/\[name\]-\[hash\]-\$\{versaoBuild\.slice\(0, 8\)\}\[extname\]`/);
});

// Causa provada em 28/12/2026 executando os arquivos de producao:
// manualChunks separava o Firebase em firebase-app/auth/firestore/
// functions/storage/misc e os chunks importavam um ao outro em
// circulo (firebase-app <-> firebase-misc). Na carga sob demanda,
// "ReferenceError: Cannot access 'S' before initialization" derrubava
// estudante/painel/login/demo em aparelho limpo; a inicial, sem
// Firebase, abria. Firebase inteiro num chunk so elimina o ciclo.
test("firebase inteiro num chunk so, sem ciclo entre chunks", () => {
  assert.match(vite, /return 'firebase';/);
  for (const pedaco of [
    "return 'firebase-app'",
    "return 'firebase-auth'",
    "return 'firebase-firestore'",
    "return 'firebase-functions'",
    "return 'firebase-storage'",
    "return 'firebase-misc'",
  ]) {
    assert.ok(!vite.includes(pedaco), `chunk separado voltou: ${pedaco}`);
  }
});
