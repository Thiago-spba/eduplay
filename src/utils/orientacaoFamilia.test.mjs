import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { agregarHistoricoOrientacao, sugestoesOrientacao, montarTextoWhatsAppOrientacao, montarTextoWhatsAppUltimaOrientacao } from "./orientacaoFamilia.js";

// Orientação Familiar (aba Família do painel): aviso de que não
// substitui a consulta de um profissional bem visível (topo e
// rodapé da aba) e dados reais agregados enviados à orientação.
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

test("orientação familiar: aviso de profissional claro no topo e no rodapé", () => {
  const pais = ler("pages/PaisPage.jsx");
  assert.ok(pais.includes("Não realiza diagnósticos"));
  assert.ok(pais.includes("não substitui a consulta"));
  assert.ok(pais.includes("de um profissional de saúde, psicólogo ou professor"));
  assert.ok(pais.includes("não substitui a\n        consulta de um profissional"));
  // Compartilhar no WhatsApp leva o aviso junto.
  assert.ok(ler("utils/orientacaoFamilia.js").includes("Estas orientações não substituem avaliação profissional."));
});

test("orientação familiar: servidor calcula agregados, cliente só manda a criança", () => {
  const pais = ler("pages/PaisPage.jsx");
  assert.ok(pais.includes("fn({ messages: novas, codigoAcesso: filho.id })"));
  assert.ok(!pais.includes("fn({ messages: novas, contexto })"));
  assert.ok(pais.includes("enviados ao provedor de IA"));
  assert.ok(pais.includes("Restam <strong>{restantes} de 10</strong>"));
  assert.ok(pais.includes("Tentar de novo"));
  assert.ok(pais.includes("key={filho?.id || \"sem-filho\"}"));
});

test("orientação: forte diferente de reforçar e sem undefined%", () => {
  const uma = agregarHistoricoOrientacao([{ disciplina: "matematica", percentual: 80 }], 1);
  assert.equal(uma.forte.disc, "Matemática");
  assert.equal(uma.reforcar, null);
  const sem = agregarHistoricoOrientacao([{ disciplina: "matematica", percentual: undefined }], 2);
  assert.equal(sem.mediaGeral, null);
  assert.equal(sem.sessoes, 0);
  const duas = agregarHistoricoOrientacao([
    { disciplina: "matematica", percentual: 50 },
    { disciplina: "historia", percentual: 90 },
  ], 2);
  assert.equal(duas.reforcar.disc, "Matemática");
  assert.match(sugestoesOrientacao(duas)[0], /Matemática/);
  assert.doesNotMatch(sugestoesOrientacao(duas).join(" "), /dificuldade de aprendizagem/);
});

test("orientação WhatsApp: revisão, sem erro e sem corte silencioso", () => {
  const msgs = [
    { role: "user", content: "pergunta" },
    { role: "assistant", content: "resposta" },
  ];
  const ok = montarTextoWhatsAppOrientacao(msgs);
  assert.equal(ok.completo, true);
  assert.match(ok.texto, /Revise antes de enviar/);
  assert.doesNotMatch(ok.texto, /Erro de conexão/);
  const longa = [];
  for (let i = 0; i < 8; i++) {
    longa.push({ role: "user", content: "p".repeat(500) });
    longa.push({ role: "assistant", content: "r".repeat(500) });
  }
  assert.deepEqual(montarTextoWhatsAppOrientacao(longa), { texto: "", completo: false, motivo: "longo" });
  assert.equal(montarTextoWhatsAppUltimaOrientacao(longa).completo, true);
});
