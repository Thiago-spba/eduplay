import { useCallback, useEffect, useRef, useState } from "react";
import { escolherPosicaoControle } from "../utils/sobreposicao";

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
// Único controle de letra (decisão do Thiago em 28/12/2026: sem
// card fixo nas Configurações — só o flutuante, no estudante e no
// responsável, em todo momento; ele é montado uma vez na raiz).
//
// Visibilidade (retestes em produção: ele voltava translúcido sobre
// botões de ação e, em fonte grande, cortado na borda esquerda
// cobrindo títulos como "SÉRIE", "Como funciona?" e "SUGESTÕES"):
// - Ao rolar (ou começar o gesto), some POR COMPLETO na hora, sem
//   transição: invisível, fora da tela à esquerda, sem ocupar o canto.
// - Só volta quando a rolagem para, inteiro dentro da tela (margem
//   esquerda fixa + área segura, largura máxima da viewport).
//   Procura posição na lateral esquerda cobrindo a menor área de
//   texto possível; botão/link/campo embaixo, nunca — inclusive
//   reservando a largura expandida A−/A+ quando a tela permite.
//   Em tela densa ele não some de vez (relato de 28/12/2026), mas
//   também não fica sobre o título se houver trecho mais livre.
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
// Posições candidatas na lateral esquerda (distância do rodapé,
// px). 88 fica acima da barra inferior da criança; os passos curtos
// sobem pela lateral para achar o trecho com menos texto embaixo,
// mesmo em fonte máxima. A lista é cortada pela altura da tela.
const CANTOS = [88, 119, 150, 181, 212, 243, 274, 305, 336, 367, 398, 429, 460, 491, 522, 553, 584];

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
  }, []);

  // Retângulo que o controle ocuparia numa posição. A margem
  // esquerda é a mesma do estilo (8px + área segura): inteiro
  // dentro da tela, nunca cortado na borda e com menos avanço
  // sobre a borda esquerda dos cartões no celular.
  const retanguloDoControle = useCallback((baixo, largura = 47) => {
    const esquerda = 8;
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
    // Trechos de texto perto da lateral esquerda (até a largura
    // expandida): a posição escolhida é a que cobre menos texto.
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
          if (r.width > 0 && r.height > 0 && r.left < 120 && r.bottom > topoFaixa) {
            textos.push(r);
          }
        }
      }
    }
    // Superfícies de cartões/seções encostadas na lateral: o Aa
    // prefere um vão entre cartões (ou a borda menos coberta) a
    // ficar sobre o cartão. Wrapper da página inteira não conta.
    const superficies = [];
    document.querySelectorAll("div, section, article, aside").forEach((alvo) => {
      if (containerRef.current && containerRef.current.contains(alvo)) return;
      const r = alvo.getBoundingClientRect();
      if (
        r.left < 4 || r.left > 32 || r.right < window.innerWidth - 32 ||
        r.width < 220 || r.height < 47 || r.bottom <= 64 ||
        r.top >= window.innerHeight || r.height > window.innerHeight * 0.92
      ) return;
      const estilo = window.getComputedStyle(alvo);
      const raio = Number.parseFloat(estilo.borderTopLeftRadius) || 0;
      const borda = Number.parseFloat(estilo.borderTopWidth) || 0;
      const fundo = estilo.backgroundColor;
      const fundoVisivel = fundo && fundo !== "transparent" &&
        fundo !== "rgba(0, 0, 0, 0)";
      if (estilo.visibility === "hidden" || estilo.display === "none") return;
      if ((raio >= 8 || borda > 0) && fundoVisivel) superficies.push(r);
    });
    const cantosBase = CANTOS.filter(
      (baixo) => window.innerHeight - baixo - 47 > 64,
    );
    // Candidatos nas bordas dos cartões: encaixam o Aa no vão
    // logo acima/abaixo de um cartão quando ele existe.
    const cantosBorda = superficies.flatMap((r) => [
      Math.round(window.innerHeight - (r.top - 4)),
      Math.round(window.innerHeight - (r.bottom + 4 + 47)),
    ]).filter((baixo) => baixo >= CANTOS[0] &&
      window.innerHeight - baixo - 47 > 64);
    const cantos = [...new Set([...cantosBase, ...cantosBorda])];
    const canto = escolherPosicaoControle({
      candidatos: cantos,
      interativos,
      textos,
      superficies,
      retangulo: retanguloDoControle,
    });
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
        left: "max(8px, env(safe-area-inset-left))",
        maxWidth: "calc(100vw - 16px)",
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
        opacity: visivel ? (aberto ? 1 : 0.92) : 0,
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
