import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { estadoRecebimento } from "./estadoRecebimento.js";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (p) => fs.readFileSync(path.join(repo, p), "utf8");

test("quem recebe e por que não: consentimento, aparelho, conta, sem limite diário", () => {
  const base = { id: "f1", tipo: "familia", status: "ativo", consentimentoMensagens: true, pushAtivado: true, aparelhosPush: 2 };
  assert.equal(estadoRecebimento(base).recebe, true);
  const desligou = estadoRecebimento({ ...base, consentimentoDesligadoExplicito: true, consentimentoMensagens: false, pushAtivado: false });
  assert.equal(desligou.recebe, true);
  assert.equal(desligou.soPainel, true);
  assert.match(desligou.texto, /caixa de mensagens do painel/);
  // Sem aparelho/nunca ligou: recebe na caixa do painel, sem forçar push.
  const soPainel = estadoRecebimento({ ...base, pushAtivado: false, aparelhosPush: 0, consentimentoMensagens: false });
  assert.equal(soPainel.recebe, true);
  assert.equal(soPainel.soPainel, true);
  assert.match(soPainel.texto, /caixa de mensagens do painel/);
  assert.equal(estadoRecebimento(base).recebe, true); // sem limite diário
  assert.match(estadoRecebimento({ ...base, status: "inativo" }).texto, /desativada/);
  assert.equal(estadoRecebimento({ tipo: "interessado" }).recebe, false);
});

test("admin simples: mensagem primeiro, grupos, tema, prévia, aprovação", () => {
  const admin = ler("src/components/AdminFamilias.jsx");
  assert.ok(admin.indexOf('id="admin-mensagem"') < admin.indexOf('id="admin-familias"'));
  assert.ok(admin.indexOf('id="admin-familias"') < admin.indexOf('id="admin-financeiro"'));
  for (const trecho of [
    "Para quem, quantas famílias e quando?", "Mensagem",
    "Confira e envie ou programe", "Uma família", "Todos", "Em teste", "Pagantes", "Pendentes",
    "Li a prévia e aprovo enviar", "Para enviar:",
    "Enviar mensagem para esta família",
  ]) assert.match(admin, new RegExp(trecho.replace(/[?]/g, "\\?")));
  // Seleção não mora mais escondida na sanfona da família.
  assert.doesNotMatch(admin, /Selecionar todas visíveis|alternarSelecao/);
  assert.match(admin, /<select aria-label="Escolha a família"/);
});

test("IA só rascunha: editável, aprovação humana, nunca envia sozinha", () => {
  const admin = ler("src/components/AdminFamilias.jsx");
  assert.match(admin, /IA só se eu pedir/);
  assert.match(admin, /Gerar mensagem com IA/);
  assert.match(admin, /A IA nunca envia sozinha/);
  const gerar = admin.slice(admin.indexOf("const gerarIA"), admin.indexOf("const usarRascunho"));
  assert.doesNotMatch(gerar, /enviarMensagemManualAdmin/);
  assert.match(admin, /usarRascunho/);
  // Mudar texto/card/destinatário desfaz aprovação.
  assert.match(admin, /setAprovado\(false\)/);
});

test("prévia com cara do EduPlay: logo, plantinha, imagem larga inteira", () => {
  const admin = ler("src/components/AdminFamilias.jsx");
  assert.match(admin, /\/icons\/icon-512\.png/);
  assert.match(admin, /EduPlay 🌱/);
  assert.match(admin, /aspectRatio: "2 \/ 1", objectFit: "cover"/);
  assert.match(admin, /imagem larga\s+inteira \(sem corte\)/);
  assert.match(admin, /Ver no EduPlay/);
});

test("resultado simples, sem código de erro na tela", () => {
  const admin = ler("src/components/AdminFamilias.jsx");
  assert.match(admin, /receberam no celular/);
  assert.match(admin, /ficaram na caixa de mensagens do painel/);
  assert.doesNotMatch(admin, /diagnostico|tokensMortosRemovidos|registration-token/);
  assert.doesNotMatch(admin, /Testar em mim/);
  assert.doesNotMatch(ler("src/pages/AdminPage.jsx"), /TestePushAdmin/);
  const servidor = ler("functions/index.js");
  assert.match(servidor, /prepararRecebimentoPush|limparTokensMortos/);
  assert.match(ler("src/pages/AdminPage.jsx"), /prepararRecebimentoPush/);
  assert.match(ler("src/pages/PaisPage.jsx"), /prepararRecebimentoPush/);
});

test("sem push/consentimento: bloqueia antes da prévia, motivo no topo", () => {
  const admin = ler("src/components/AdminFamilias.jsx");
  assert.match(admin, /não pode receber mensagem agora/);
  assert.match(admin, /<fieldset disabled=\{semDestinatario\}/);
  assert.match(admin, /disabled=\{!estado\.recebe/);
  assert.match(admin, /⛔ Não dá para enviar para/);
  // Alerta de bloqueio aparece antes do passo 2 (card/prévia).
  assert.ok(admin.indexOf("não pode receber mensagem agora") < admin.indexOf('titulo="Mensagem"'));
  // Botão desabilitado cinza, não verde clicável.
  assert.match(admin, /disabled \? "#9CA3AF"/);
  assert.match(ler("functions/index.js"), /adminFamiliaId: request\.auth/);
});

test("caixa de mensagens e card flutuante no painel do responsável", () => {
  const tela = ler("src/components/ResumoPais.jsx");
  assert.match(tela, /CaixaMensagens/);
  assert.match(tela, /NOVA/);
  assert.match(tela, /lidaEm: serverTimestamp\(\)/);
  assert.match(tela, /CardFlutuanteNotificacoes/);
  assert.match(tela, /Fique por dentro do EduPlay/);
  assert.match(tela, /Agora não/);
  // "Agora não" fecha só nesta visita; volta na próxima.
  assert.match(tela, /sessionStorage\.setItem\("eduplay-card-notificacoes-fechado"/);
  // Depois de permitir/registrar, não aparece mais neste aparelho.
  assert.match(tela, /atual\.estado !== "ligado"/);
  const rules = ler("firestore.rules");
  assert.match(rules, /responsaveis\/\{uid\}\/mensagens\/\{mensagemId\}/);
});

test("cancelar programada: confirmação na tela, sem diálogo nativo", () => {
  const admin = ler("src/components/AdminFamilias.jsx");
  assert.match(admin, /confirmarCancelamentoId/);
  assert.match(admin, /Confirmar cancelamento/);
  assert.doesNotMatch(admin, /window\.confirm\("Cancelar esta mensagem/);
  assert.match(admin, /sem notificação no celular \(mensagem na caixa\)/);
  assert.match(estadoRecebimento({ id: "f", tipo: "familia", status: "ativo", consentimentoMensagens: true, pushAtivado: true, aparelhosPush: 1 }).texto,
    /Tenta notificar 1 aparelho\(s\) registrado\(s\)/);
});

test("incentivo por push também fica na caixa, com ID determinístico", () => {
  const servidor = ler("functions/index.js");
  assert.match(servidor, /guardarIncentivoNaCaixaPainel\(respDoc\.ref, decisao\.chave/);
  assert.match(servidor, /guardarIncentivoNaCaixaPainel\(respDoc\.ref, chaveReserva/);
  assert.match(servidor, /guardarIncentivoNaCaixaPainel\(respRef, chave/);
  assert.match(servidor, /if \(snap\.exists\) return/);
});
