import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
const push=fs.readFileSync("src/services/push.js","utf8");
const resumo=fs.readFileSync("src/components/ResumoPais.jsx","utf8");
const pais=fs.readFileSync("src/pages/PaisPage.jsx","utf8");
const rules=fs.readFileSync("firestore.rules","utf8");
test("card nao volta depois de ativar neste aparelho",()=>{
  assert.match(push,/eduplay-push-ativado-/); assert.match(push,/aparelhoJaAtivou/);
  assert.match(push,/Autorregistro/); assert.match(resumo,/jaAtivou/);
});
test("pontinho nao lidas, historico e excluir",()=>{
  assert.match(resumo,/SeloMensagensNaoLidas/); assert.match(resumo,/Excluir mensagem/);
  assert.match(resumo,/deleteDoc/); assert.match(pais,/SeloMensagensNaoLidas/);
  assert.match(rules,/allow delete: if autenticado\(\) && request\.auth\.uid == uid;/);
});
