import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { IMAGENS_PUSH, montarApresentacaoPush } = require("../../functions/push.js");
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// Dimensões de um JPEG lendo o marcador SOF, sem dependência nova.
function dimensoesJpeg(caminho) {
  const b = fs.readFileSync(caminho);
  assert.equal(b[0], 0xff);
  assert.equal(b[1], 0xd8);
  let i = 2;
  while (i < b.length - 9) {
    assert.equal(b[i], 0xff, `marcador JPEG inválido em ${caminho}`);
    const marcador = b[i + 1];
    const tamanho = b.readUInt16BE(i + 2);
    if (marcador >= 0xc0 && marcador <= 0xcf && marcador !== 0xc4 && marcador !== 0xc8 && marcador !== 0xcc) {
      return { altura: b.readUInt16BE(i + 5), largura: b.readUInt16BE(i + 7) };
    }
    i += 2 + tamanho;
  }
  throw new Error(`SOF não encontrado em ${caminho}`);
}

function dimensoesPng(caminho) {
  const b = fs.readFileSync(caminho);
  assert.equal(b.toString("ascii", 1, 4), "PNG");
  return { largura: b.readUInt32BE(16), altura: b.readUInt32BE(20) };
}

test("cada tipo de push tem imagem larga própria 1200x600 versionada", () => {
  const tipos = ["teste", "lembrete-quarta", "resumo-sexta", "renovacao-pix", "carencia-cartao", "repeticao"];
  assert.deepEqual(Object.keys(IMAGENS_PUSH).sort(), [...tipos].sort());
  const arquivos = new Set();
  for (const tipo of tipos) {
    const arquivo = IMAGENS_PUSH[tipo];
    arquivos.add(arquivo);
    const caminho = path.join(raiz, "public", "push", arquivo);
    // Como os cards de compartilhamento, os JPGs são gerados no
    // build pelo script versionado; quando presentes, a dimensão é
    // conferida de verdade.
    if (fs.existsSync(caminho)) {
      assert.deepEqual(dimensoesJpeg(caminho), { largura: 1200, altura: 600 }, arquivo);
      assert.ok(fs.statSync(caminho).size > 20000, `${arquivo} pequeno demais`);
    }
    const visual = tipo === "repeticao"
      ? montarApresentacaoPush("resumo-sexta", { repeticao: true })
      : montarApresentacaoPush(tipo);
    assert.match(visual.image, new RegExp(`/push/${arquivo.replace(".", "\\.")}$`));
    assert.match(visual.icon, /\/icons\/icon-push-512\.png$/);
    assert.match(visual.badge, /\/icons\/badge-96\.png$/);
  }
  assert.equal(arquivos.size, tipos.length, "nenhum tipo reaproveita a imagem de outro");
});

test("gerador mantém margem segura e nenhum nome/número desenhado", () => {
  const script = fs.readFileSync(path.join(raiz, "scripts", "gerar-push-imagens.py"), "utf8");
  assert.match(script, /W, H = 1200, 600/);
  assert.match(script, /MARGEM_X = 96/);
  assert.match(script, /MARGEM_Y = 64/);
  assert.match(script, /fonte_que_cabe/);
  assert.doesNotMatch(script, /Onze|missões|R\$|dias úteis/);
  const pipeline = fs.readFileSync(path.join(raiz, "scripts", "gerar-imagens.mjs"), "utf8");
  assert.match(pipeline, /gerar-push-imagens\.py/);
  for (const arquivo of Object.values(IMAGENS_PUSH)) {
    assert.match(pipeline, new RegExp(`public/push/${arquivo.replace(".", "\\.")}`));
  }
});

test("ícone de push 512 com respiro e fallback largo no aparelho", () => {
  const icone = path.join(raiz, "public", "icons", "icon-push-512.png");
  if (fs.existsSync(icone)) {
    assert.deepEqual(dimensoesPng(icone), { largura: 512, altura: 512 });
  }
  for (const arquivo of ["scripts/gerar-push-sw.mjs", "src/utils/pushNotificacao.js"]) {
    const conteudo = fs.readFileSync(path.join(raiz, arquivo), "utf8");
    assert.match(conteudo, /\/icons\/icon-push-512\.png/);
    assert.match(conteudo, /\/push\/resumo-sexta\.jpg/);
    assert.doesNotMatch(conteudo, /cards\/pai-resumo\.jpg/);
  }
  const badge = fs.readFileSync(path.join(raiz, "scripts", "gerar-badge.py"), "utf8");
  assert.match(badge, /interno = 68/);
});

test("ações existentes do push são preservadas", () => {
  assert.equal(montarApresentacaoPush("teste").acaoTitulo, "Ver no EduPlay");
  assert.equal(montarApresentacaoPush("renovacao-pix").acaoTitulo, "Quero manter no ritmo");
  assert.equal(montarApresentacaoPush("carencia-cartao").acaoTitulo, "Regularizar agora");
  assert.equal(montarApresentacaoPush("resumo-sexta").url, "/pais?secao=relatorio");
  assert.equal(montarApresentacaoPush("lembrete-quarta").url, "/pais?secao=visao");
  const repeticao = montarApresentacaoPush("resumo-sexta", { repeticao: true });
  assert.equal(repeticao.url, "/pais?secao=relatorio");
  assert.equal(repeticao.tag, "eduplay-repeticao-resumo-sexta");
});
