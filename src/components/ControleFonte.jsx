import { useEffect, useState } from "react";

// Tamanho de letra ajustável (A- / A+), guardado no aparelho.
// A base padrão é 18px: as telas usam rem, então tudo cresce junto.
// Faixa 16–22px, de 1 em 1. O index.html aplica o valor salvo antes
// da primeira pintura; aqui só mudamos e salvamos.
export const FONTE_PADRAO = 18;
export const FONTE_MIN = 16;
export const FONTE_MAX = 22;
const CHAVE = "eduplay_fonte_px";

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

  useEffect(() => {
    const salvo = fonteSalva();
    setPx(salvo);
    document.documentElement.style.fontSize = `${salvo}px`;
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
        minWidth: 44,
        minHeight: 44,
        padding: "6px 10px",
        border: "none",
        background: "transparent",
        color: "var(--text-principal)",
        fontFamily: "'Nunito', sans-serif",
        fontWeight: 800,
        fontSize: delta < 0 ? "0.85rem" : "1.05rem",
        lineHeight: 1.2,
        cursor: desabilitado ? "default" : "pointer",
        opacity: desabilitado ? 0.35 : 1,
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
        // Canto esquerdo, acima da barra inferior da criança
        // (o assistente flutuante fica à direita).
        left: "calc(10px + env(safe-area-inset-left))",
        bottom: "calc(88px + env(safe-area-inset-bottom))",
        zIndex: 9000,
        display: "flex",
        alignItems: "center",
        background: "var(--bg-card)",
        border: "1.5px solid var(--borda-forte)",
        borderRadius: 999,
        boxShadow: "var(--sombra-forte)",
        overflow: "hidden",
      }}
    >
      {botao("A−", -1, px <= FONTE_MIN)}
      <span
        aria-hidden="true"
        style={{ width: 1, alignSelf: "stretch", background: "var(--borda)" }}
      />
      {botao("A+", 1, px >= FONTE_MAX)}
    </div>
  );
}
