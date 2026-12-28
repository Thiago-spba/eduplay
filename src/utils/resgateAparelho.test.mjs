import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Aparelho preso na versao velha (28/12/2026): o servidor ja tinha a
// versao nova, mas o service worker antigo servia a pagina guardada.
// O resgate e uma pagina de endereco novo (o SW velho nao a tem
// guardada) que joga o estoque velho fora. Estas guardas travam a
// existencia dela e os cabecalhos sem cache das pecas de atualizacao.
const resgate = readFileSync(new URL("../../public/atualizar.html", import.meta.url), "utf8");
const firebase = JSON.parse(readFileSync(new URL("../../firebase.json", import.meta.url), "utf8"));

test("pagina de resgate desregistra o SW, limpa caches e reabre", () => {
  assert.match(resgate, /getRegistrations/);
  assert.match(resgate, /unregister/);
  assert.match(resgate, /caches\.delete/);
  assert.match(resgate, /location\.replace/);
});

test("sw.js, version.json e resgate sem cache no hosting", () => {
  const headers = firebase.hosting[0].headers;
  for (const fonte of ["/sw.js", "/version.json", "/atualizar.html"]) {
    const entrada = headers.find((h) => h.source === fonte);
    assert.ok(entrada, `falta header para ${fonte}`);
    const cc = entrada.headers.find((h) => h.key === "Cache-Control");
    assert.match(cc.value, /no-store/);
  }
});
