import test from "node:test";
import assert from "node:assert/strict";
import { formatarAuditoriaAdmin } from "./auditoriaAdmin.js";

test("auditoria antiga vira frase simples sem código nem e-mail", () => {
  const r = formatarAuditoriaAdmin({
    acao: "mensagem_manual_enviada",
    adminEmail: "admin@exemplo.com",
    criadoEm: "2026-12-29T23:15:00.000Z",
    detalhes: { titulo: "Volte a estudar", selecionadas: 10, aceitas: 7, parciais: 1, guardadasPainel: 10, recusadas: 2 },
  });
  assert.match(r.texto, /29\/12\/2026 às 20:15/);
  assert.match(r.texto, /Mensagem manual enviada/);
  assert.match(r.texto, /8 famílias receberam no celular/);
  assert.doesNotMatch(r.texto, /mensagem_manual_enviada|admin@exemplo/);
});

test("auditoria incentivo mostra tema, frase e quantidade", () => {
  const r = formatarAuditoriaAdmin({
    acao: "incentivo_automatico_enviado",
    criadoEm: "2027-01-06T23:00:00.000Z",
    detalhes: {
      tipo: "lembrete-quarta", familias: 12, aparelhos: 15,
      temas: { acompanhar: 12 },
      frases: [{ fraseId: "acompanhar-1", titulo: "Acompanhar faz diferença 🌱", familias: 12 }],
    },
  });
  assert.match(r.texto, /Mensagens automáticas de incentivo enviadas/);
  assert.match(r.texto, /12 famílias receberam/);
  assert.match(r.texto, /Acompanhar de perto \(12\)/);
  assert.match(r.texto, /Acompanhar faz diferença/);
});

test("auditoria desconhecida é legível e não expõe e-mail", () => {
  const r = formatarAuditoriaAdmin({
    acao: "acao_nova_registrada", adminEmail: "admin@exemplo.com",
    criadoEm: null, detalhes: { motivo: "teste" },
  });
  assert.match(r.texto, /Acao nova registrada/);
  assert.doesNotMatch(r.texto, /admin@exemplo/);
});
