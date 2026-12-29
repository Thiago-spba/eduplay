import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.join(raiz, "..");
const ler = (p) => fs.readFileSync(path.join(repo, p), "utf8");

// 28/12/2026, conferência em produção no aparelho do Thiago:
// painel/demo/resumos funcionando; "Sou estudante" caindo na tela de
// erro; card de avisos culpando o aparelho; data do resumo errada.

test("data ao lado do resumo é a do período, não a de criação (backfill)", () => {
  const painel = ler("src/components/ResumoPais.jsx");
  assert.match(painel, /export function dataDoResumo/);
  assert.match(painel, /\{dataDoResumo\(r\)\}/);
  assert.doesNotMatch(painel, /\{dataCurta\(r\.criadoEm\)\}/);
  // chave do servidor: d-AAAA-MM-DD, s-AAAA-MM-DD, m-AAAA-MM
  assert.match(painel, /\^\[dsm\]-\(\\d\{4\}\)-\(\\d\{2\}\)/);
});

test("card de avisos: sem chave do servidor, diz 'preparando' antes de culpar o aparelho", () => {
  const painel = ler("src/components/ResumoPais.jsx");
  assert.match(painel, /push\.estadoMensagens\(uid\)/);
  const regras = ler("src/utils/pushAtivacao.js");
  const iConfigurado = regras.indexOf('if (!configurado) return ligado ? "ligado-preparando" : "preparando"');
  const iSuportado = regras.indexOf('if (!suportado) return ligado ? "ligado-nao-suportado" : "nao-suportado"');
  assert.ok(iConfigurado > -1 && iSuportado > -1);
  assert.ok(iConfigurado < iSuportado, "preparando precisa vir antes de nao-suportado");
  assert.doesNotMatch(painel, /Este aparelho ou navegador não recebe avisos/);
});

test("páginas lazy têm nova tentativa de download antes da tela de erro", () => {
  const app = ler("src/App.jsx");
  assert.match(app, /const lazyComRetry/);
  assert.match(app, /const CodigoPage = lazyComRetry\(\(\) => import\("\.\/pages\/CodigoPage"\)\)/);
  // nenhuma página lazy sem retry
  assert.doesNotMatch(app, /= lazy\(\(\) => import/);
});

test("ErrorBoundary reconhece falha de rede ao baixar chunk", () => {
  const eb = ler("src/components/ErrorBoundary.jsx");
  assert.match(eb, /Failed to fetch/);
  assert.match(eb, /\/assets\//);
});
