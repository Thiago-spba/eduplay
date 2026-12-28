import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
const ler = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

// 28/12/2026: execuções 61 e 62 falharam num bloco único de deploy
// antes do hosting; produção ficou na versão velha quebrada.
test("publicação sobe o site primeiro e confere a versão no ar", () => {
  const wf = ler("../../.github/workflows/publicar.yml");
  const site = wf.indexOf("Publicar o site (hosting)");
  const conferir = wf.indexOf("Conferir a versao no ar");
  const regras = wf.indexOf("Publicar regras");
  const funcoes = wf.indexOf("Publicar funcoes");
  assert.ok(site > -1 && conferir > site && regras > conferir && funcoes > regras,
    "ordem: site, conferência, regras, funções");
  assert.match(wf, /version\.json\?publicacao=\$GITHUB_SHA/);
  assert.doesNotMatch(wf, /Publicar na ordem segura/);
});

test("build gera o marcador de versão", () => {
  const pkg = JSON.parse(ler("../../package.json"));
  assert.match(pkg.scripts.build, /gerar-versao\.mjs/);
  assert.match(ler("../../scripts/gerar-versao.mjs"), /GITHUB_SHA/);
});
