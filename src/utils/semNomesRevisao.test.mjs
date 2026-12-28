import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// ── Regressão: revisão/correção nunca é atribuída a pessoas nomeadas ──
// Texto visível ao usuário diz "professores especialistas e pedagogos":
// sem quantidade, sem identificar quem, sem tempo de experiência.
// Código interno/admin pode manter nomes (comentários, painel admin) e a
// identificação legal do responsável na Privacidade não é atribuição de
// revisão — por isso comentários são removidos e o AdminPage fica fora.
const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
function arquivos(dir) {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(jsx|js)$/.test(nome) &&
      !nome.includes(".test.") &&
      nome !== "AdminPage.jsx"
      ? [caminho]
      : [];
  });
}
function semComentarios(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const PROIBIDO = [
  /Thiago\s+e\s+(a\s+)?Lu\b/i,
  /professor\s+Thiago/i,
  /pedagoga\s+Lu\b/i,
  /revisad[oa]s?\s+por\s+(o\s+|a\s+)?(Thiago|Lu)\b/i,
  /corrigid[oa]s?\s+por\s+(o\s+|a\s+)?(Thiago|Lu)\b/i,
  // redação antiga, sem "especialistas"
  /professores\s+e\s+pedagogos/i,
];

test("nenhum texto visível atribui revisão a Thiago/Lu", () => {
  const achados = [];
  for (const caminho of arquivos(SRC)) {
    const texto = semComentarios(readFileSync(caminho, "utf8"));
    for (const padrao of PROIBIDO) {
      if (padrao.test(texto)) achados.push(`${caminho}: ${padrao}`);
    }
  }
  assert.deepEqual(achados, []);
});

test("superfícies de venda/legal usam 'professores especialistas e pedagogos'", () => {
  // A mensagem criança -> pais saiu desta lista em 2026-12-28: ela é
  // voz de criança, curta, sem parágrafo de adulto sobre revisão.
  // A explicação completa continua na página de venda e no legal.
  for (const rel of [
    "components/VendasResponsavel.jsx",
    "pages/PrivacidadePage.jsx",
    "pages/TermosPage.jsx",
  ]) {
    const texto = readFileSync(join(SRC, rel), "utf8");
    assert.match(texto, /professores especialistas e pedagogos/, rel);
  }
});
