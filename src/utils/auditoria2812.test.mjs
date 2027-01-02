import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Auditoria 28/12/2026: falhas que ficavam em silêncio ou travavam a
// tela sem saída. Sem navegador aqui, o teste trava as regras no
// código das telas (mesmo padrão de falhasVisiveis.test.mjs).
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

test("SubjectPage: erro de leitura das missões tem tela com tentar de novo e voltar", () => {
  const s = ler("pages/SubjectPage.jsx");
  // onSnapshot com callback de erro (terceiro argumento)
  assert.match(s, /setGerandoAuto\(false\);\n\s*\}, \(err\) => \{/);
  assert.ok(s.includes("setErroCargaMissoes(true)"));
  assert.ok(s.includes("Não consegui carregar suas missões agora."));
  assert.ok(s.includes("setTentativaCarga((v) => v + 1)"));
});

test("SubjectPage: concluir com falha ao salvar avisa e oferece tentar de novo", () => {
  const s = ler("pages/SubjectPage.jsx");
  assert.ok(s.includes("setErroSalvarConclusao(true)"));
  assert.ok(s.includes("não consegui salvar agora"));
  assert.ok(s.includes("Tentar salvar de novo"));
  assert.ok(s.includes("dadosConclusaoRef.current?.salvar?.()"));
});

test("SubjectPage: falha ao salvar etapa avisa com tentar de novo", () => {
  const s = ler("pages/SubjectPage.jsx");
  assert.ok(s.includes("Não consegui salvar seu progresso"));
  assert.ok(s.includes('label: "Tentar salvar de novo"'));
});

test("Premiação: desligar/excluir pelo servidor limpa todos os filhos", () => {
  const config = ler("components/PremiacaoConfig.jsx");
  assert.ok(config.includes("Premiação desligada e salva."));
  assert.ok(config.includes("Excluir premiação"));
  assert.ok(config.includes("salvarPremiacaoResponsavel"));
  const index = ler("../functions/index.js");
  assert.ok(index.includes("gravarPremiacao"));
  assert.ok(index.includes("premiacao: null"));
  assert.ok(index.includes("premio: ''"));
});

test("PaisPage: checkout bloqueado mostra link tocável; Pix tem saída", () => {
  const s = ler("pages/PaisPage.jsx");
  assert.ok(s.includes("const janela = window.open(r.data.checkoutUrl"));
  assert.ok(s.includes("Abrir página de pagamento"));
  assert.ok(s.includes("Gerar um novo código"));
  assert.ok(s.includes("Já paguei — conferir liberação"));
});

test("PaisPage: PDF escapa nome/título/tópicos e trata pop-up bloqueado", () => {
  const s = ler("pages/PaisPage.jsx");
  assert.ok(s.includes("escaparHtml(nomeFilho)"));
  assert.ok(s.includes("escaparHtml(s.tituloMissao"));
  assert.ok(s.includes("escaparHtml(topicos)"));
  assert.ok(s.includes("O navegador bloqueou a janela do relatório."));
});

test("PaisPage: erro ao abrir painel não cai no aceite de cadastro novo", () => {
  const s = ler("pages/PaisPage.jsx");
  assert.ok(s.includes('setEtapa("erro")'));
  assert.ok(s.includes("Não consegui abrir seu painel"));
  // o catch da abertura não pode mais mandar para o aceite
  const trecho = s.slice(s.indexOf("Erro ao iniciar PaisPage"), s.indexOf("Erro ao iniciar PaisPage") + 500);
  assert.ok(!trecho.includes('setEtapa("eca")'));
});

test("PaisPage: interruptores revertem e avisam via msgConfig", () => {
  const s = ler("pages/PaisPage.jsx");
  assert.ok(s.includes("Não consegui salvar as missões automáticas."));
  assert.ok(s.includes("setAutoMissoes(!novo)"));
  assert.ok(s.includes("Não consegui retomar a geração automática."));
  assert.ok(s.includes("Não consegui salvar a série."));
});

test("PaisPage: desativar conta com erro mantém modal aberto e avisa", () => {
  const s = ler("pages/PaisPage.jsx");
  assert.ok(s.includes("Não consegui desativar sua conta agora"));
  const trecho = s.slice(s.indexOf("handleDesativarConta"), s.indexOf("handleDesativarConta") + 900);
  assert.ok(!trecho.includes("setMostrarModalExcluir(false)"));
});

test("PaisPage: sem seta morta no painel; adicionar filho tem cancelar", () => {
  const s = ler("pages/PaisPage.jsx");
  assert.ok(s.includes("Cancelar e voltar ao painel"));
  assert.ok(!s.includes("←\n          </button>"));
});

test("PaisPage: Termos/Privacidade fora do label, em nova aba", () => {
  const s = ler("pages/PaisPage.jsx");
  assert.ok(s.includes('window.open("/termos", "_blank", "noopener")'));
  assert.ok(s.includes('window.open("/privacidade", "_blank", "noopener")'));
  assert.ok(s.includes('htmlFor="aceite-termos"'));
  assert.ok(s.includes('htmlFor="aceite-eca"'));
});

test("AgentePage: erro de rede não vira link inválido e tem tentar de novo", () => {
  const s = ler("pages/AgentePage.jsx");
  assert.ok(s.includes('"erro_conexao"'));
  assert.ok(s.includes("parece problema de conexão, não do link"));
  assert.ok(s.includes("setTentativaVerificar((v) => v + 1)"));
});

test("CodigoPage: entrada manual grava a série da criança", () => {
  const s = ler("pages/CodigoPage.jsx");
  assert.ok(s.includes('localStorage.setItem("eduplay_serie", serieEfetiva(crianca))'));
});

test("DemoPage: quiz malformado é recusado antes de montar a tela", () => {
  const s = ler("pages/DemoPage.jsx");
  assert.ok(s.includes("function quizDemoValido"));
  assert.ok(s.includes("q.opcoes.length >= 2"));
  assert.ok(s.includes("!quizDemoValido(missaoPronta?.atividades?.quiz)"));
  assert.ok(s.includes("perguntas.filter(perguntaDemoValida)"));
});

test("ResumoPais: falha de carga não mostra padrão como escolha", () => {
  const s = ler("components/ResumoPais.jsx");
  assert.ok(s.includes("setErroCarga(true)"));
  assert.ok(s.includes("não mostro nada como ligado ou desligado"));
  assert.ok(!s.includes("setFreqs(normalizarFrequencias(null))"));
});

test("LandingPage: fallback do estudante aponta para rota real", () => {
  const s = ler("pages/LandingPage.jsx");
  assert.ok(!s.includes('navigate("/register")'));
});

test("Home/Mapa/Conquistas/Relatório: erro de carga não parece tela vazia", () => {
  for (const arq of ["pages/HomePage.jsx", "pages/MapaPage.jsx", "pages/ConquistasPage.jsx", "pages/PaisPage.jsx"]) {
    const s = ler(arq);
    assert.ok(s.includes("setErroCarga(true)"), arq);
    assert.ok(s.includes("setTentativaCarga((v) => v + 1)"), arq);
  }
  assert.ok(ler("pages/PaisPage.jsx").includes("ele não está vazio, só não carregou"));
});
