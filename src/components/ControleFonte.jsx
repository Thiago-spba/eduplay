import { useCallback, useEffect, useRef, useState } from "react";
import { algumSobreposto } from "../utils/sobreposicao";

// Tamanho de letra ajustável (A- / A+), guardado no aparelho.
// A base padrão é 18px: as telas usam rem, então tudo cresce junto.
// Faixa 16–22px, de 1 em 1. O index.html aplica o valor salvo antes
// da primeira pintura; aqui só mudamos e salvamos.
//
// Discreto no celular: recolhido é só um botão redondo "Aa",
// semitransparente no canto esquerdo. Ao tocar, expande para A−/A+
// e se recolhe sozinho após alguns segundos. Fica à esquerda, acima
// da barra inferior da criança (o assistente flutuante fica à
// direita) — não cobre nenhum dos dois.
//
// Visibilidade (reteste em produção: ele voltava translúcido sobre
// o canto dos botões de ação — "Li, começar!", "Próxima", "Concluir",
// "Enviar para meu responsável"):
// - Ao rolar (ou começar o gesto), some POR COMPLETO na hora, sem
//   transição: invisível, fora da tela à esquerda, sem ocupar o canto.
// - Só volta quando a rolagem para. Procura um canto livre na
//   lateral esquerda (de baixo para cima): primeiro sem botão nem
//   texto embaixo; se a tela for densa demais (painel do
//   responsável), aceita texto embaixo — botão/link/campo, nunca.
//   Vale para a criança e para o responsável: sumir de vez no
//   painel foi o relato de 28/12/2026.
// - A conferência se repete de tempos em tempos, porque o conteúdo
//   muda sem rolar (troca de etapa da missão, troca de tela).
//
// Toque: o contêiner NUNCA intercepta toque (pointerEvents "none");
// só o botão visível recebe (e nem ele, enquanto escondido).
// Assim, mesmo sobreposto a um botão de navegação, o toque fora do
// círculo/pílula passa direto. O tamanho é fixo em px — não cresce
// junto com a fonte da página, senão com 22px ele avançaria sobre a
// barra de navegação.
export const FONTE_PADRAO = 18;
export const FONTE_MIN = 16;
export const FONTE_MAX = 22;
const CHAVE = "eduplay_fonte_px";
const TEMPO_ABERTO_MS = 6000;
const EVENTO_FONTE = "eduplay:fonte";
// Cantos candidatos na lateral esquerda (distância do rodapé, px).
// 88 fica acima da barra inferior da criança; os demais sobem pela
// lateral até achar um trecho livre em tela densa.
const CANTOS = [88, 150, 212, 274];

export function fonteSalva() {
  try {
    const v = Number(localStorage.getItem(CHAVE));
    if (v >= FONTE_MIN && v <= FONTE_MAX) return v;
  } catch (_) {}
  return FONTE_PADRAO;
}

function aplicar(px) {
  document.documentElement.style.fontSize = `${px}px`;
  try {
    localStorage.setItem(CHAVE, String(px));
  } catch (_) {}
  // Flutuante e card das Configurações mostram o mesmo valor:
  // mudar num reflete no outro sem recarregar.
  try {
    window.dispatchEvent(new CustomEvent(EVENTO_FONTE, { detail: px }));
  } catch (_) {}
}

export default function ControleFonte() {
  const [px, setPx] = useState(FONTE_PADRAO);
  const [aberto, setAberto] = useState(false);
  // Começa escondido: só aparece depois da primeira conferência de
  // que nenhum botão está embaixo dele (evita piscar sobre um botão).
  const [visivel, setVisivel] = useState(false);
  const [baixoPx, setBaixoPx] = useState(CANTOS[0]);
  const timerFechar = useRef(null);
  const timerRolagem = useRef(null);
  const containerRef = useRef(null);
  const abertoRef = useRef(false);
  abertoRef.current = aberto;
  const ultimaRolagemRef = useRef(0);

  useEffect(() => {
    const salvo = fonteSalva();
    setPx(salvo);
    document.documentElement.style.fontSize = `${salvo}px`;
    const ouvir = (e) => { if (e.detail) setPx(e.detail); };
    window.addEventListener(EVENTO_FONTE, ouvir);
    return () => window.removeEventListener(EVENTO_FONTE, ouvir);
  }, []);

  // Retângulo que o controle recolhido ("Aa") ocuparia num canto.
  // A conferência é na largura recolhida: expandido é escolha de
  // quem tocou, dura segundos e some ao rolar — exigir a largura
  // expandida livre fazia ele nunca aparecer no painel.
  const retanguloDoControle = useCallback((baixo) => {
    const esquerda = 10;
    const largura = 47;
    const altura = 47;
    return {
      left: esquerda,
      right: esquerda + largura,
      top: window.innerHeight - baixo - altura,
      bottom: window.innerHeight - baixo,
    };
  }, []);

  // Mostra num canto livre da lateral esquerda. Expandido (a pessoa
  // está ajustando), não some por conferência — só a rolagem esconde.
  const conferirVisibilidade = useCallback(() => {
    if (abertoRef.current) return;
    // No meio da rolagem não volta: só 700ms depois que ela para
    // (a reconferência periódica não pode reexibir rolando).
    if (Date.now() - ultimaRolagemRef.current < 700) return;
    const interativos = [];
    document
      .querySelectorAll('button, a, input, select, textarea, [role="button"], summary')
      .forEach((alvo) => {
        if (containerRef.current && containerRef.current.contains(alvo)) return;
        const r = alvo.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) interativos.push(r);
      });
    // Trechos de texto perto da lateral esquerda, para a primeira
    // tentativa de canto sem cobrir texto (FAQ/cards). Se nenhum
    // canto ficar livre de texto — painel denso —, vale o canto
    // livre de botão: o "Aa" recolhido é pequeno, semitransparente
    // e some ao rolar; inacessível ele não pode ficar.
    const textos = [];
    if (document.body) {
      const topoFaixa = window.innerHeight - CANTOS[CANTOS.length - 1] - 47;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let no;
      while ((no = walker.nextNode())) {
        if (!no.nodeValue || !no.nodeValue.trim()) continue;
        const pai = no.parentElement;
        if (!pai || (containerRef.current && containerRef.current.contains(pai))) continue;
        range.selectNodeContents(no);
        for (const r of range.getClientRects()) {
          if (r.width > 0 && r.height > 0 && r.left < 70 && r.bottom > topoFaixa) {
            textos.push(r);
          }
        }
      }
    }
    const cantos = CANTOS.filter(
      (baixo) => window.innerHeight - baixo - 47 > 64,
    );
    const livre = (baixo, comTexto) => {
      const retangulo = retanguloDoControle(baixo);
      if (algumSobreposto(retangulo, interativos)) return false;
      return !comTexto || !algumSobreposto(retangulo, textos);
    };
    const canto =
      cantos.find((baixo) => livre(baixo, true)) ??
      cantos.find((baixo) => livre(baixo, false));
    if (canto == null) {
      setVisivel(false);
      return;
    }
    setBaixoPx(canto);
    setVisivel(true);
  }, [retanguloDoControle]);

  // Ao rolar (ou começar o gesto), some por completo na hora e
  // recolhe. Quando a rolagem para, volta só se estiver livre.
  useEffect(() => {
    const esconder = () => {
      ultimaRolagemRef.current = Date.now();
      setVisivel(false);
      setAberto(false);
      // Foco não fica preso num elemento escondido.
      if (
        containerRef.current &&
        document.activeElement &&
        containerRef.current.contains(document.activeElement)
      ) {
        document.activeElement.blur();
      }
      if (timerRolagem.current) clearTimeout(timerRolagem.current);
      timerRolagem.current = setTimeout(conferirVisibilidade, 700);
    };
    // Captura no documento: pega tambem a rolagem de containers internos
    // (overflow auto), que nao chega ao listener da janela.
    document.addEventListener("scroll", esconder, { passive: true, capture: true });
    // O gesto começa antes do primeiro evento de rolagem: esconde já.
    document.addEventListener("touchmove", esconder, { passive: true, capture: true });
    document.addEventListener("wheel", esconder, { passive: true, capture: true });
    window.addEventListener("resize", esconder);
    // Primeira conferência e reconferências: o conteúdo muda sem
    // rolar (etapa da missão, troca de tela, fonte maior).
    const primeira = setTimeout(conferirVisibilidade, 300);
    const intervalo = setInterval(conferirVisibilidade, 900);
    return () => {
      document.removeEventListener("scroll", esconder, { capture: true });
      document.removeEventListener("touchmove", esconder, { capture: true });
      document.removeEventListener("wheel", esconder, { capture: true });
      window.removeEventListener("resize", esconder);
      clearTimeout(primeira);
      clearInterval(intervalo);
      if (timerRolagem.current) clearTimeout(timerRolagem.current);
      if (timerFechar.current) clearTimeout(timerFechar.current);
    };
  }, [conferirVisibilidade]);

  const agendarFechar = () => {
    if (timerFechar.current) clearTimeout(timerFechar.current);
    timerFechar.current = setTimeout(() => setAberto(false), TEMPO_ABERTO_MS);
  };

  const mudar = (delta) => {
    const novo = Math.min(FONTE_MAX, Math.max(FONTE_MIN, px + delta));
    setPx(novo);
    aplicar(novo);
    agendarFechar();
  };

  const botaoAjuste = (rotulo, delta, desabilitado) => (
    <button
      type="button"
      aria-label={delta < 0 ? "Diminuir tamanho da letra" : "Aumentar tamanho da letra"}
      disabled={desabilitado}
      tabIndex={visivel ? 0 : -1}
      onClick={() => mudar(delta)}
      style={{
        // Fixo em px: não cresce com a fonte da página.
        width: 44,
        height: 44,
        flexShrink: 0,
        padding: 0,
        border: "none",
        background: "transparent",
        color: "var(--text-principal)",
        fontFamily: "'Nunito', sans-serif",
        fontWeight: 800,
        fontSize: delta < 0 ? 14 : 17,
        lineHeight: 1.2,
        cursor: desabilitado ? "default" : "pointer",
        opacity: desabilitado ? 0.35 : 1,
        // Só o botão recebe toque; escondido, nem ele.
        pointerEvents: visivel ? "auto" : "none",
        touchAction: "manipulation",
      }}
    >
      {rotulo}
    </button>
  );

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Tamanho da letra"
      aria-hidden={!visivel}
      style={{
        position: "fixed",
        left: "calc(10px + env(safe-area-inset-left))",
        bottom: `calc(${baixoPx}px + env(safe-area-inset-bottom))`,
        zIndex: 9000,
        display: "flex",
        alignItems: "center",
        // Altura fixa em px (botão de 44 + borda), independente da fonte.
        height: 47,
        boxSizing: "border-box",
        background: "var(--bg-card)",
        border: "1.5px solid var(--borda-forte)",
        borderRadius: 999,
        boxShadow: "var(--sombra-forte)",
        overflow: "hidden",
        // Recolhido: discreto. Escondido: some por completo, fora
        // da tela à esquerda, sem ocupar o canto nem ficar translúcido.
        opacity: visivel ? (aberto ? 1 : 0.45) : 0,
        visibility: visivel ? "visible" : "hidden",
        transform: visivel ? "none" : "translateX(calc(-100% - 20px))",
        // O contêiner nunca intercepta toque — só o botão dentro dele
        // (pointerEvents "auto" no botão). Fora do botão, o toque
        // passa para o que estiver embaixo, inclusive navegação.
        pointerEvents: "none",
        // Esconder é imediato (sem transição, nada de translúcido
        // sobre o botão); voltar é suave.
        transition: visivel ? "opacity 0.25s ease, transform 0.25s ease" : "none",
      }}
    >
      {aberto ? (
        <>
          {botaoAjuste("A−", -1, px <= FONTE_MIN)}
          <span
            aria-hidden="true"
            style={{ width: 1, alignSelf: "stretch", background: "var(--borda)" }}
          />
          {botaoAjuste("A+", 1, px >= FONTE_MAX)}
        </>
      ) : (
        <button
          type="button"
          aria-label="Ajustar tamanho da letra"
          aria-expanded={false}
          tabIndex={visivel ? 0 : -1}
          onClick={() => {
            setAberto(true);
            agendarFechar();
          }}
          style={{
            // Fixo em px: não cresce com a fonte da página.
            width: 44,
            height: 44,
            flexShrink: 0,
            padding: 0,
            border: "none",
            background: "transparent",
            color: "var(--text-principal)",
            fontFamily: "'Nunito', sans-serif",
            fontWeight: 800,
            fontSize: 15,
            lineHeight: 1,
            cursor: "pointer",
            // Só o botão recebe toque; escondido, nem ele.
            pointerEvents: visivel ? "auto" : "none",
            touchAction: "manipulation",
          }}
        >
          Aa
        </button>
      )}
    </div>
  );
}

// Versão fixa para as Configurações do responsável: o flutuante some
// quando há botão/texto embaixo dele (no painel, quase sempre), então
// quem procura o ajuste nas configurações não achava. Aqui fica sempre
// visível, com o mesmo valor guardado no aparelho.
export function AjusteFonteInline() {
  const [px, setPx] = useState(FONTE_PADRAO);
  useEffect(() => {
    setPx(fonteSalva());
    const ouvir = (e) => { if (e.detail) setPx(e.detail); };
    window.addEventListener(EVENTO_FONTE, ouvir);
    return () => window.removeEventListener(EVENTO_FONTE, ouvir);
  }, []);
  const mudar = (delta) => {
    const novo = Math.min(FONTE_MAX, Math.max(FONTE_MIN, px + delta));
    setPx(novo);
    aplicar(novo);
  };
  const botao = (rotulo, delta, desabilitado) => (
    <button
      type="button"
      aria-label={delta < 0 ? "Diminuir tamanho da letra" : "Aumentar tamanho da letra"}
      disabled={desabilitado}
      onClick={() => mudar(delta)}
      style={{
        width: 52, height: 48, borderRadius: 12, boxSizing: "border-box",
        border: "2px solid var(--borda-forte)", background: "var(--bg-card)",
        color: "var(--text-principal)", fontFamily: "'Nunito', sans-serif",
        fontWeight: 800, fontSize: delta < 0 ? 15 : 19, lineHeight: 1.2,
        cursor: desabilitado ? "default" : "pointer",
        opacity: desabilitado ? 0.35 : 1, touchAction: "manipulation",
      }}
    >
      {rotulo}
    </button>
  );
  return (
    <div role="group" aria-label="Tamanho da letra" style={{ display: "flex", alignItems: "center", gap: 10 }}>
      {botao("A−", -1, px <= FONTE_MIN)}
      <span aria-hidden="true" style={{ fontWeight: 800, fontSize: 14, color: "var(--text-principal)", minWidth: 44, textAlign: "center" }}>
        {px}px
      </span>
      {botao("A+", 1, px >= FONTE_MAX)}
    </div>
  );
}
