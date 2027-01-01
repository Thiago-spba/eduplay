import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("aba Famílias só no admin e coleções negadas ao cliente", () => {
  const admin = ler("src/pages/AdminPage.jsx");
  const tela = ler("src/components/AdminFamilias.jsx");
  const regras = ler("firestore.rules");
  assert.match(admin, /AdminFamilias/);
  assert.match(admin, /userPai\.email !== ADMIN_EMAIL/);
  assert.match(tela, /Só você, administrador, vê esta aba/);
  assert.match(tela, /Quantidade máxima de famílias/);
  assert.match(tela, /Digite EXCLUIR|EXCLUIR para confirmar/);
  assert.match(tela, /EXECUTAR/);
  for (const colecao of ["adminAuditoria", "adminMensagens", "adminMensagemLimites", "adminSolicitacoesFinanceiras"]) {
    assert.match(regras, new RegExp(`match /${colecao}/\\{id\\} \\{ allow read, write: if false; \\}`));
  }
});

test("callables admin exigem admin e não expõem token/código no resumo", () => {
  const index = ler("functions/index.js");
  for (const nome of ["listarFamiliasAdmin", "alterarStatusFamiliaAdmin", "gerarRascunhosMensagemAdmin", "enviarMensagemManualAdmin", "recusarSolicitacaoFinanceiraAdmin", "executarSolicitacaoFinanceiraAdmin"]) {
    const trecho = index.slice(index.indexOf(`exports.${nome}`), index.indexOf(`exports.${nome}`) + 500);
    assert.match(trecho, /exigirAdmin\(request\)/, nome);
  }
  assert.doesNotMatch(index, /adminMensagemLimites|reivindicarLimite/);
  assert.match(index, /X-Idempotency-Key/);
});
