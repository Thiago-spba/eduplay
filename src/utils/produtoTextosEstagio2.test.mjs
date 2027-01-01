import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { statusConta } from "./statusConta.js";
import { selecionarResumosDoFilho } from "./resumosFilho.js";
import {
  marcarMensagemLidaLocal, desfazerLeituraLocal,
  removerMensagemLocal, restaurarMensagemLocal,
} from "./mensagensCaixa.js";
import { selecionarMissaoAberta } from "./missaoAberta.js";
import { avisoTrialCadastro, fraseTrialAssinar, deveOferecerTrialNoLogin } from "./avisoTrialCadastro.js";
import { podeEditarPremiacao } from "./premiacao.js";

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");

// ── Trial: erro de leitura não é conta pendente ──────────────────
test("erro ao conferir trial vira estado de erro, nunca pendente", () => {
  const s = statusConta({ planoAtivo: false, diasTrial: 0, erroTrial: true });
  assert.equal(s.tipo, "erro");
  assert.match(s.titulo, /Não consegui conferir/);
  // Plano pago continua ativo mesmo se a conferência do trial falhar.
  assert.equal(statusConta({ planoAtivo: true, diasTrial: 0, erroTrial: true }).tipo, "ativa");
  // Sem erro, o comportamento antigo permanece.
  assert.equal(statusConta({ planoAtivo: false, diasTrial: 0 }).tipo, "pendente");
  assert.equal(statusConta({ planoAtivo: false, diasTrial: null }), null);
});

test("painel: erro de trial não bloqueia como pendente e card oferece retry", () => {
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /const contaPendente = trialCarregado && !erroTrial/);
  assert.match(pais, /conferirTrialNovamente/);
  assert.match(pais, /aoTentarDeNovo=\{conferirTrialNovamente\}/);
  const card = ler("../components/CardStatusConta.jsx");
  assert.match(card, /s\.tipo === "erro" \? "Tentar de novo"/);
  assert.match(card, /não quer dizer que seu teste acabou/);
});

// ── Resumos por filho sem o irmão esconder ───────────────────────
test("resumos: irmão recente não ocupa a janela do filho selecionado", () => {
  const itens = [
    ...Array.from({ length: 10 }, (_, i) => ({ id: `irmao-${i}`, criancaId: "riel", linhas: ["estudou"] })),
    { id: "onze-1", criancaId: "onze", linhas: ["estudou"] },
    { id: "onze-2", criancaId: "onze", linhas: ["estudou"] },
  ];
  const doOnze = selecionarResumosDoFilho(itens, { filhoId: "onze", totalFilhos: 2, limite: 8 });
  assert.deepEqual(doOnze.map((r) => r.id), ["onze-1", "onze-2"]);
  const doRiel = selecionarResumosDoFilho(itens, { filhoId: "riel", totalFilhos: 2, limite: 8 });
  assert.equal(doRiel.length, 8);
  assert.ok(doRiel.every((r) => r.criancaId === "riel"));
});

test("resumos: antigo sem dono só aparece com um filho; vazio não empilha", () => {
  const itens = [
    { id: "sem-dono", linhas: ["estudou"] },
    { id: "vazio-1", criancaId: "onze", linhas: ["não concluiu missões"] },
    { id: "vazio-2", criancaId: "onze", linhas: ["não concluiu missões"] },
  ];
  assert.deepEqual(
    selecionarResumosDoFilho(itens, { filhoId: "onze", totalFilhos: 2 }).map((r) => r.id),
    ["vazio-1"],
  );
  assert.deepEqual(
    selecionarResumosDoFilho(itens, { filhoId: "onze", totalFilhos: 1 }).map((r) => r.id),
    ["sem-dono", "vazio-1"],
  );
  const caixa = ler("../components/ResumoPais.jsx");
  assert.match(caixa, /limit\(90\)/);
  assert.match(caixa, /\[uid, recarregar, filhoId, totalFilhos\]/);
});

// ── Mensagens: erro visível e rollback ───────────────────────────
test("mensagens: desfazer leitura e restaurar exclusão voltam ao anterior", () => {
  const itens = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const lida = marcarMensagemLidaLocal(itens, "b", new Date(0));
  assert.ok(lida[1].lidaEm);
  assert.equal(desfazerLeituraLocal(lida, "b")[1].lidaEm, undefined);
  const { itens: semB, removida, indice } = removerMensagemLocal(itens, "b");
  assert.deepEqual(semB.map((m) => m.id), ["a", "c"]);
  assert.deepEqual(
    restaurarMensagemLocal(semB, removida, indice).map((m) => m.id),
    ["a", "b", "c"],
  );
  // Restaurar de novo não duplica.
  assert.equal(restaurarMensagemLocal(itens, removida, indice).length, 3);
});

test("caixa de mensagens mostra erro de carga/leitura/exclusão com retry", () => {
  const caixa = ler("../components/ResumoPais.jsx");
  assert.match(caixa, /Não consegui carregar suas mensagens agora/);
  assert.match(caixa, /Não consegui marcar a mensagem como lida agora/);
  assert.match(caixa, /Não consegui excluir a mensagem agora/);
  assert.match(caixa, /desfazerLeituraLocal/);
  assert.match(caixa, /restaurarMensagemLocal/);
  assert.doesNotMatch(caixa, /deleteDoc\(doc\(db, "responsaveis", uid, "mensagens", m\.id\)\)\.catch\(\(\) => \{\}\)/);
});

// ── Premiação bloqueada após falha de carga ──────────────────────
test("premiação: sem carregar, não edita nem salva por cima do vazio", () => {
  assert.equal(podeEditarPremiacao({ carregando: false, erroCarga: true, salvando: false }), false);
  assert.equal(podeEditarPremiacao({ carregando: true, erroCarga: false, salvando: false }), false);
  assert.equal(podeEditarPremiacao({ carregando: false, erroCarga: false, salvando: true }), false);
  assert.equal(podeEditarPremiacao({ carregando: false, erroCarga: false, salvando: false }), true);
  const cfg = ler("../components/PremiacaoConfig.jsx");
  assert.match(cfg, /edição está bloqueada para não apagar o combinado/);
  assert.match(cfg, /!carregando && !erroCarga && draft\.ativa/);
  assert.match(cfg, /onClick=\{\(\) => setRecarregar/);
});

// ── Pix vencido esconde QR e código ──────────────────────────────
test("pix vencido não mostra QR nem código copia-e-cola", () => {
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /\{!pixVencido && pixData\.qrCodeBase64 && \(/);
  assert.match(pais, /\{!pixVencido && pixData\.qrCode && \(/);
  assert.match(pais, /Este código venceu e não deve ser pago/);
});

// ── Missão aberta por ID ─────────────────────────────────────────
test("missão aberta segue o ID quando a lista muda de ordem", () => {
  const antes = [{ id: "m1" }, { id: "m2" }, { id: "m3" }];
  const depois = [{ id: "nova" }, { id: "m1" }, { id: "m3" }]; // nova no topo, m2 concluída
  assert.equal(selecionarMissaoAberta(antes, "m3").id, "m3");
  assert.equal(selecionarMissaoAberta(depois, "m3").id, "m3");
  assert.equal(selecionarMissaoAberta(depois, "m2"), null);
  assert.equal(selecionarMissaoAberta(depois, null), null);
  const subject = ler("../pages/SubjectPage.jsx");
  assert.match(subject, /setModuloAtivoId\(m\.id\)/);
  assert.doesNotMatch(subject, /missoes\[moduloAtivo\]/);
});

// ── Trial não reoferecido em Assinar/login de retorno ────────────
test("assinar: só oferece trial quando disponível; ativo mostra restante", () => {
  const disponivel = avisoTrialCadastro({ trialConhecido: true, trialInicio: null });
  assert.match(fraseTrialAssinar(disponivel), /5 dias úteis grátis/);
  const ativo = avisoTrialCadastro({ diasTrial: 2 });
  assert.match(fraseTrialAssinar(ativo), /restante do seu teste grátis \(2 dias úteis\)/);
  const usado = avisoTrialCadastro({ trialJaUsado: true });
  assert.equal(fraseTrialAssinar(usado), null);
  const pagante = avisoTrialCadastro({ temPlanoPagoOuAgendado: true });
  assert.equal(fraseTrialAssinar(pagante), null);
  const conferindo = avisoTrialCadastro({});
  assert.equal(fraseTrialAssinar(conferindo), null);
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /fraseTrialNaAssinatura/);
  assert.doesNotMatch(pais, /e 5 dias úteis grátis,\s*\n?\s*sem cartão, para testar antes de pagar/);
});

test("login de retorno não reoferece trial com marca/sessão neste aparelho", () => {
  assert.equal(deveOferecerTrialNoLogin({}), true);
  assert.equal(deveOferecerTrialNoLogin({ testeUsadoNesteAparelho: true }), false);
  assert.equal(deveOferecerTrialNoLogin({ sessaoResponsavelSalva: true }), false);
  const login = ler("../pages/LoginPage.jsx");
  assert.match(login, /deveOferecerTrialNoLogin/);
  assert.match(login, /oferecerTrial \? "Área do responsável · 5 dias úteis grátis/);
});

// ── Textos do produto verdadeiros ────────────────────────────────
test("sem gamificada/jogo/professor particular/a qualquer hora/ETEC em breve", () => {
  const superficies = [
    "../pages/PrivacidadePage.jsx", "../pages/TermosPage.jsx",
    "../pages/LandingPage.jsx", "../pages/PaisPage.jsx",
    "../components/VendasResponsavel.jsx", "../components/NovidadesPainel.jsx",
    "../utils/compartilhar.js", "../../index.html", "../../public/manifest.webmanifest",
  ].map(ler).join("\n");
  assert.doesNotMatch(superficies, /gamificad/i);
  assert.doesNotMatch(superficies, /professor particular/i);
  assert.doesNotMatch(superficies, /a qualquer hora/i);
  assert.doesNotMatch(superficies, /Simulado ETEC/i);
  assert.doesNotMatch(superficies, /Parece jogo/i);
  assert.doesNotMatch(superficies, /prepara o aluno para processos seletivos/i);
  assert.match(superficies, /Não é simulado nem curso preparatório de vestibulinho/);
});

test("sem promessa de recibo por e-mail; e-mail do Pix é para gerar o Pix", () => {
  const pais = ler("../pages/PaisPage.jsx");
  assert.doesNotMatch(pais, /recibo e a confirmação do pagamento são enviados/);
  assert.match(pais, /ele é usado para gerar o Pix no Mercado Pago/);
  const privacidade = ler("../pages/PrivacidadePage.jsx");
  assert.match(privacidade, /não envia recibo de compra por e-mail/);
});

test("cancelamento/garantia/trial alinhados às regras aprovadas", () => {
  const tudo = [
    "../pages/TermosPage.jsx", "../pages/PrivacidadePage.jsx",
    "../pages/PaisPage.jsx", "../components/VendasResponsavel.jsx",
    "../components/PlanoExpiradoCrianca.jsx", "../utils/renovacaoPix.js",
  ].map(ler).join("\n");
  assert.doesNotMatch(tudo, /[Cc]ancele quando quiser|cancelar quando quiser/);
  assert.doesNotMatch(tudo, /sem necessidade de justificativa/);
  assert.doesNotMatch(tudo, /5 dias grátis(?!\s*úteis)/);
  assert.match(tudo, /pedido de cancelamento é feito/i);
  assert.match(tudo, /cada filho mantido no plano/);
  assert.match(tudo, /primeiros 30 dias corridos após o primeiro pagamento/);
  assert.match(tudo, /até 7 dias corridos após o fim desse período/);
  assert.match(tudo, /Sem fidelidade (e sem multa|nem multa)/);
});

test("privacidade: voz/transcrição e inventário verdadeiros", () => {
  const privacidade = ler("../pages/PrivacidadePage.jsx");
  assert.doesNotMatch(privacidade, /localiza&#231;&#227;o, voz ou dados/);
  assert.match(privacidade, /Voz e transcrição/);
  assert.match(privacidade, /Quem\s*\n?\s*reconhece a voz é o navegador\/aparelho/);
  assert.match(privacidade, /não recebe nem guarda a gravação da voz/);
  assert.match(privacidade, /marcado como\s*\n?\s*explicação por voz/);
  assert.match(privacidade, /Anthropic/);
  assert.match(privacidade, /Google\/Firebase/);
  assert.match(privacidade, /hash do IP/);
  assert.match(privacidade, /Foto de perfil do Google/);
  assert.match(privacidade, /respostas ao questionário/);
  assert.match(privacidade, /código de acesso próprio/);
});
