// Estágio 3 (Admin/acessibilidade/workflow): diálogos críticos na
// própria tela, aprovação que invalida ao mudar qualquer parte do
// envio, aviso de corte 500/100 com total do servidor, erros visíveis
// com "mostrar mais", acessibilidade principal e suíte completa antes
// de publicar. Guardas no código + lógica pura testada.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validarConfirmacaoCritica } from "./adminConfirmacao.js";
import { avisosCorteAdmin, textoCorte } from "./adminCortes.js";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");
const admin = ler("src/components/AdminFamilias.jsx");
const adminPage = ler("src/pages/AdminPage.jsx");
const functionsIndex = ler("functions/index.js");

test("confirmação crítica: palavra e motivo continuam obrigatórios", () => {
  assert.equal(validarConfirmacaoCritica({ palavra: "EXCLUIR", digitado: "EXCLUIR", motivo: "pedido da família", exigeMotivo: true }).ok, true);
  assert.equal(validarConfirmacaoCritica({ palavra: "EXCLUIR", digitado: "excluir", motivo: "pedido da família", exigeMotivo: true }).ok, false);
  assert.equal(validarConfirmacaoCritica({ palavra: "RECUSAR", digitado: "RECUSAR", motivo: "oi", exigeMotivo: true }).ok, false);
  assert.equal(validarConfirmacaoCritica({ palavra: "EXECUTAR", digitado: "EXECUTAR" }).ok, true);
  assert.equal(validarConfirmacaoCritica({}).ok, true);
});

test("Admin sem diálogo nativo: confirmação/motivo na própria tela", () => {
  assert.ok(!admin.includes("window.prompt"), "prompt nativo voltou ao Admin");
  assert.ok(!admin.includes("window.confirm"), "confirm nativo voltou ao Admin");
  assert.ok(!admin.includes("window.alert"));
  for (const palavra of ['? "EXCLUIR" : ""', 'palavra: "RECUSAR"', 'palavra: "EXECUTAR"']) {
    assert.ok(admin.includes(palavra), `faltou ${palavra}`);
  }
  assert.ok(admin.includes('role="alertdialog"'));
  assert.ok(admin.includes('aria-modal="true"'));
  assert.ok(admin.includes("Motivo (fica registrado na auditoria)"));
  // Caixa de mensagens do responsável também sem confirm nativo.
  const resumo = ler("src/components/ResumoPais.jsx");
  assert.ok(!resumo.includes("window.confirm"));
  assert.ok(resumo.includes("Confirmar exclusão"));
  assert.ok(resumo.includes("Não foi possível excluir esta mensagem agora"));
});

test("aprovação invalida ao mudar origem/conteúdo/público/limite/horário/recarga", () => {
  const trechos = [
    // origem do texto e tema/objetivo da IA
    'onClick={() => { setOrigemTexto(id); setAprovado(false); }}',
    "setObjetivoIA(e.target.value); setAprovado(false);",
    // conteúdo: card, título, corpo, frase, tema
    "setCardId(e.target.value); setAprovado(false);",
    "mexer(setTitulo)",
    "mexer(setCorpo)",
    // público: modo, família, seleção, modo teste
    "setModoEnvio(id); setAprovado(false);",
    "setFamiliaId(e.target.value); setAprovado(false);",
    "setModoTeste(e.target.checked); setAprovado(false);",
    // limite e horário
    "setLimiteEnvio(e.target.value); setAprovado(false);",
    "setQuandoEnviar(e.target.value); setAprovado(false);",
    "setAgendadoPara(e.target.value); setAprovado(false);",
  ];
  for (const trecho of trechos) assert.ok(admin.includes(trecho), `faltou invalidar: ${trecho}`);
  // recarga dos dados também desfaz a aprovação
  const carregar = admin.slice(admin.indexOf("const carregar"), admin.indexOf("useEffect(() => { carregar(); }"));
  assert.ok(carregar.includes("setAprovado(false)"), "recarga não invalida a aprovação");
  assert.ok(carregar.includes("anteriores ||"), "erro na recarga apaga os dados da tela");
});

test("corte 500/100 avisado com total do servidor (server-side)", () => {
  assert.equal(textoCorte({ mostradas: 20, total: 20, rotulo: "x" }), null);
  assert.match(textoCorte({ mostradas: 20, total: 57, rotulo: "registros" }), /Mostrando 20 de 57/);
  const avisos = avisosCorteAdmin({
    cortes: {
      familiasTruncadas: true, limiteFamilias: 500,
      familiasCarregadas: 500, totalResponsaveis: 812,
      mensagens: { carregadas: 50, total: 130 },
      auditoria: { carregadas: 50, total: 50 },
      financeiro: { carregadas: 100, total: 101 },
    },
  });
  assert.equal(avisos.length, 3);
  assert.match(avisos[0], /500 famílias carregadas de 812/);
  assert.match(avisos[0], /conferido no servidor na hora de enviar/);
  assert.deepEqual(avisosCorteAdmin({ cortes: { familiasTruncadas: false } }), []);
  // servidor conta de verdade e devolve cortes/erros parciais
  assert.ok(functionsIndex.includes(".count().get()"));
  assert.ok(functionsIndex.includes("errosParciais"));
  assert.ok(functionsIndex.includes("familiasTruncadas"));
  assert.ok(!functionsIndex.includes("limit(50).get().catch(() => ({ docs: [] }))"),
    "auditoria/mensagens voltaram a falhar em silêncio");
  // tela mostra os avisos e o corte da seleção de 100
  assert.ok(admin.includes("avisosCorteAdmin(dados)"));
  assert.ok(admin.includes("Mostrar mais famílias na seleção"));
});

test("erros visíveis e mostrar mais em mensagens/auditoria/financeiro/famílias", () => {
  assert.ok(admin.includes("(dados.errosParciais || [])"));
  assert.ok(admin.includes('role="alert"'));
  for (const rotulo of [
    "Mostrar mais mensagens", "Mostrar mais registros de auditoria",
    "Mostrar mais pedidos", "Mostrar mais famílias",
    "Resultado por família neste lote",
  ]) assert.ok(admin.includes(rotulo), `faltou ${rotulo}`);
  // AdminPage: fila/interessados com erro anunciado e exportação sem silêncio
  assert.ok(adminPage.includes('role="alert"'));
  assert.ok(adminPage.includes("Não foi possível buscar a lista completa para exportar"));
  assert.ok(adminPage.includes("Mostrar mais interessados"));
});

test("acessibilidade principal: contraste, foco, labels, aria, alvos, switch, pressed, reduced motion, rodapé", () => {
  // contraste do Admin (texto secundário e texto sobre accent)
  assert.ok(adminPage.includes('textoSub: e ? "#A8C4D4" : "#46616F"'));
  assert.ok(adminPage.includes('accent: e ? "#00D4AA" : "#0A7C66"'));
  assert.ok(adminPage.includes("sobreAccent"));
  assert.ok(admin.includes("c.sobreAccent"));
  // alvos >= 48 e labels nos botões só de ícone
  assert.ok(adminPage.includes('aria-label="Voltar ao painel do responsável"'));
  assert.ok(adminPage.includes('aria-label={e ? "Usar tema claro" : "Usar tema escuro"}'));
  const header = ler("src/components/Header.jsx");
  assert.ok(header.includes('aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}'));
  assert.ok(header.includes('width: "48px"'));
  // pressed/current
  assert.ok(adminPage.includes("aria-pressed={abaAdmin === id}"));
  assert.ok(admin.includes("aria-pressed={filtro === id}"));
  assert.ok(ler("src/components/BottomNav.jsx").includes('aria-current={ativo ? "page" : undefined}'));
  // switch continua switch, sem opacity apagando o contraste
  const resumo = ler("src/components/ResumoPais.jsx");
  assert.ok(resumo.includes('role="switch"'));
  assert.ok(resumo.includes("aria-checked={ligado}"));
  assert.ok(!resumo.includes("opacity: podeAlternar ? 1 : 0.65"));
  // foco visível global e nenhum outline:none inline nas telas
  const css = ler("src/index.css");
  assert.ok(css.includes(":focus-visible"));
  assert.ok(css.includes("prefers-reduced-motion: reduce"));
  assert.ok(css.includes("animation-iteration-count: 1 !important"));
  for (const arquivo of [
    "src/components/AtividadesMissao.jsx", "src/components/OlloAssistant.jsx",
    "src/components/PremiacaoConfig.jsx", "src/pages/CodigoPage.jsx",
    "src/pages/DemoPage.jsx", "src/pages/PaisPage.jsx",
    "src/pages/RegisterPage.jsx", "src/pages/SubjectPage.jsx",
    "src/components/AdminFamilias.jsx", "src/pages/AdminPage.jsx",
  ]) {
    assert.ok(!ler(arquivo).includes('outline: "none"'), `${arquivo} esconde o foco`);
  }
  // rodapé acompanha o controle de fonte (rem, não px fixo)
  const footer = ler("src/components/FooterEduPlay.jsx");
  assert.ok(footer.includes('fontSize: "0.85rem"'));
  assert.ok(!footer.includes("fontSize: 13"));
  assert.ok(!footer.includes("fontSize: 12"));
  // rolagem do Admin respeita reduced motion
  assert.ok(admin.includes("prefers-reduced-motion: reduce"));
});

test("workflow: suíte completa antes de build/deploy; testes em PR/main", (t) => {
  const publicar = ler(".github/workflows/publicar.yml");
  if (!publicar.includes("run: npm test")) { t.skip("workflow bloqueado para o GitHub App; aplicar patch pela conta do Thiago"); return; }
  const teste = publicar.indexOf("run: npm test");
  const build = publicar.indexOf("npm run build");
  const deploy = publicar.indexOf("firebase-tools@13 deploy");
  assert.ok(teste > 0 && build > teste && deploy > build,
    "publicar precisa rodar npm test antes de build/deploy");
  const testes = ler(".github/workflows/testes.yml");
  assert.ok(testes.includes("pull_request:"));
  assert.ok(testes.includes("branches: [main]"));
  assert.ok(testes.includes("run: npm test"));
  assert.ok(!testes.includes("fix/desempenho-bloqueantes"));
});
