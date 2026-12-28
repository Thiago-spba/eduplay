import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Regressão (relato do Thiago no celular): ao aumentar a fonte, os
// botões de navegar paravam de funcionar. Causas: controle flutuante
// interceptando toque, barra inferior crescendo até o controle e
// abas/rodapé transbordando para fora da tela (overflow-x: clip).
// Sem navegador neste ambiente, o teste trava as regras no código.
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

test("controle de letra: contêiner nunca intercepta toque, só o botão", () => {
  const fonte = ler("components/ControleFonte.jsx");
  // Contêiner sempre pointerEvents none (toque fora do botão passa).
  assert.ok(fonte.includes('pointerEvents: "none"'));
  // Botões só recebem toque quando visíveis (escondido = sem toque).
  const botoes = fonte.match(/pointerEvents: visivel \? "auto" : "none"/g) || [];
  assert.equal(botoes.length, 2); // Aa recolhido + A−/A+ expandido
  // Tamanho fixo em px: não cresce junto com a fonte da página.
  assert.ok(!/fontSize: "[0-9.]+rem"/.test(fonte));
});

test("barra inferior da criança não transborda nem encosta no controle", () => {
  const nav = ler("components/BottomNav.jsx");
  assert.ok(nav.includes('flex: "1 1 0"'));
  assert.ok(nav.includes("minWidth: 0"));
  assert.ok(!nav.includes("minWidth: 72"));
  assert.ok(nav.includes("lineHeight: 1.15")); // não herda 1.5 do body
  assert.ok(nav.includes("safe-area-inset-bottom"));
});

test("abas do painel quebram em fileiras em vez de sair da tela", () => {
  const pais = ler("pages/PaisPage.jsx");
  assert.ok(pais.includes('flexWrap: "wrap"'));
  assert.ok(pais.includes('flex: "1 1 30%"'));
});

test("rodapé fixo da página inicial encolhe dentro da tela", () => {
  const landing = ler("pages/LandingPage.jsx");
  const rodape = landing.slice(landing.indexOf("Acesso rápido fixo"));
  assert.ok(rodape.includes("minWidth: 0"));
  assert.ok(landing.includes("calc(96px + env(safe-area-inset-bottom))"));
});

test("ao rolar some por completo; só volta sem botão embaixo", () => {
  const fonte = ler("components/ControleFonte.jsx");
  // Escondido: invisível, fora da tela à esquerda, sem transição
  // (nada de voltar translúcido sobre o canto do botão de ação).
  assert.ok(fonte.includes('opacity: visivel ? (aberto ? 1 : 0.45) : 0'));
  assert.ok(fonte.includes('visibility: visivel ? "visible" : "hidden"'));
  assert.ok(fonte.includes('"translateX(calc(-100% - 20px))"'));
  assert.ok(fonte.includes('transition: visivel ?'));
  assert.ok(fonte.includes(': "none"'));
  // Some no gesto e na rolagem, inclusive de container interno.
  for (const evento of ['"scroll"', '"touchmove"', '"wheel"']) {
    assert.ok(fonte.includes(`addEventListener(${evento}, esconder`), evento);
  }
  assert.ok(fonte.includes("capture: true"));
  // Volta só depois que a rolagem para, num canto livre da lateral:
  // primeiro sem botão nem texto; em tela densa, sem botão (texto
  // embaixo não pode deixar o controle inacessível — relato de
  // 28/12/2026: não aparecia para o responsável).
  assert.ok(fonte.includes("setTimeout(conferirVisibilidade, 700)"));
  assert.ok(fonte.includes("algumSobreposto(retangulo, interativos)"));
  assert.ok(fonte.includes("const CANTOS = [88, 150, 212, 274]"));
  assert.ok(fonte.includes("cantos.find((baixo) => livre(baixo, true))"));
  assert.ok(fonte.includes("cantos.find((baixo) => livre(baixo, false))"));
  // Conferência na largura recolhida, não na expandida.
  assert.ok(!fonte.includes("Math.max(el.offsetWidth, 94)"));
  assert.ok(fonte.includes(
    "'button, a, input, select, textarea, [role=\"button\"], summary'",
  ));
  // Escondido sai da tabulação e da leitura de tela.
  assert.ok(fonte.includes("aria-hidden={!visivel}"));
  assert.ok(fonte.includes("tabIndex={visivel ? 0 : -1}"));
});

test("Azinho vale nos dois lados: global, unico e guardado", () => {
  // Montado uma vez na raiz: criança e responsável veem o mesmo.
  const main = ler("main.jsx");
  assert.ok(main.includes("<ControleFonte />"));
  const fonte = ler("components/ControleFonte.jsx");
  // Mesmo valor guardado no aparelho, aplicado na raiz (rem).
  assert.ok(fonte.includes('const CHAVE = "eduplay_fonte_px"'));
  assert.ok(fonte.includes("document.documentElement.style.fontSize"));
  assert.ok(fonte.includes("localStorage.setItem(CHAVE"));
  // Decisao do Thiago (28/12/2026): so o flutuante, sem card fixo
  // nas Configuracoes do responsavel.
  assert.ok(!fonte.includes("AjusteFonteInline"));
  const pais = ler("pages/PaisPage.jsx");
  assert.ok(!pais.includes("AjusteFonteInline"));
  assert.ok(!pais.includes("Tamanho da letra"));
  // Faixa e passo do ajuste.
  assert.ok(fonte.includes("FONTE_MIN = 16"));
  assert.ok(fonte.includes("FONTE_MAX = 22"));
});
