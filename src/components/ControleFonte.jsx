import { useEffect, useRef, useState } from "react";

// Tamanho de letra ajustável (A- / A+), guardado no aparelho.
// A base padrão é 18px: as telas usam rem, então tudo cresce junto.
// Faixa 16–22px, de 1 em 1. O index.html aplica o valor salvo antes
// da primeira pintura; aqui só mudamos e salvamos.
//
// Discreto no celular: recolhido é só um botão redondo "Aa",
// semitransparente no canto esquerdo. Ao tocar, expande para A−/A+
// e se recolhe sozinho após alguns segundos. Enquanto a tela rola,
// ele some (não fica sobrescrito sobre o texto) e volta quando a
// rolagem para. Fica à esquerda, acima da barra inferior da criança
// (o assistente flutuante fica à direita) — não cobre nenhum dos dois.
//
// Toque: o contêiner NUNCA intercepta toque (pointerEvents "none");
// só o botão visível recebe (e nem ele, enquanto rolando/invisível).
// Assim, mesmo sobreposto a um botão de navegação, o toque fora do
// círculo/pílula passa direto. O tamanho é fixo em px — não cresce
// junto com a fonte da página, senão com 22px ele avançaria sobre a
// barra de navegação.
export const FONTE_PADRAO = 18;
export const FONTE_MIN = 16;
export const FONTE_MAX = 22;
const CHAVE = "eduplay_fonte_px";
const TEMPO_ABERTO_MS = 6000;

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
  const [rolando, setRolando] = useState(false);
  const timerFechar = useRef(null);
  const timerRolagem = useRef(null);

  useEffect(() => {
    const salvo = fonteSalva();
    setPx(salvo);
    document.documentElement.style.fontSize = `${salvo}px`;
  }, []);

  // Some enquanto rola; volta um instante depois que a rolagem para.
  // Rolar também recolhe o controle expandido.
  useEffect(() => {
    const aoRolar = () => {
      setRolando(true);
      setAberto(false);
      if (timerRolagem.current) clearTimeout(timerRolagem.current);
      timerRolagem.current = setTimeout(() => setRolando(false), 700);
    };
    // Captura no documento: pega tambem a rolagem de containers internos
    // (overflow auto), que nao chega ao listener da janela — era por isso
    // que ele continuava visivel cobrindo texto ao rolar em varias telas.
    document.addEventListener("scroll", aoRolar, { passive: true, capture: true });
    return () => {
      document.removeEventListener("scroll", aoRolar, { capture: true });
      if (timerRolagem.current) clearTimeout(timerRolagem.current);
      if (timerFechar.current) clearTimeout(timerFechar.current);
    };
  }, []);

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
        // Só o botão recebe toque; invisível (rolando), nem ele.
        pointerEvents: rolando ? "none" : "auto",
        touchAction: "manipulation",
      }}
    >
      {rotulo}
    </button>
  );

  return (
    <div
      role="group"
      aria-label="Tamanho da letra"
      style={{
        position: "fixed",
        left: "calc(10px + env(safe-area-inset-left))",
        bottom: "calc(88px + env(safe-area-inset-bottom))",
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
        // Recolhido: discreto. Rolando: some de vez.
        opacity: rolando ? 0 : aberto ? 1 : 0.45,
        visibility: rolando ? "hidden" : "visible",
        transform: rolando ? "translateX(-8px)" : "none",
        // O contêiner nunca intercepta toque — só o botão dentro dele
        // (pointerEvents "auto" no botão). Fora do botão, o toque
        // passa para o que estiver embaixo, inclusive navegação.
        pointerEvents: "none",
        transition: "opacity 0.25s ease, transform 0.25s ease",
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
            // Só o botão recebe toque; invisível (rolando), nem ele.
            pointerEvents: rolando ? "none" : "auto",
            touchAction: "manipulation",
          }}
        >
          Aa
        </button>
      )}
    </div>
  );
}
