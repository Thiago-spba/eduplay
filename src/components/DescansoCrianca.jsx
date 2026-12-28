import { useTema } from "../context/ThemeContext";
import { estadoDescanso } from "../utils/datas";

// Tela de descanso da criança: sexta a partir das 18h, sábado, domingo
// e feriado nacional o EduPlay pausa — descanso também faz parte do
// aprendizado. Volta às 6h do próximo dia letivo. O painel do
// responsável e a demonstração não passam por aqui.
export default function DescansoCrianca({ navigate, descanso: descansoProp }) {
  const { tema } = useTema();
  const e = tema === "escuro";
  const descanso = descansoProp || estadoDescanso();
  const c = e
    ? { bg: "#0D141C", card: "#1A2633", texto: "#E2E8F0", textoSub: "#9FB8C6", borda: "#2D3D50" }
    : { bg: "#F0F7FF", card: "#FFFFFF", texto: "#1A2B3C", textoSub: "#4F6B7A", borda: "#D7E5F0" };
  const titulo = descanso.motivo === "ferias"
    ? "Boas férias! 🏖️"
    : descanso.motivo === "feriado"
    ? "Hoje é feriado! 🎉"
    : descanso.motivo === "antes-das-6"
      ? "Quase na hora! 🌅"
      : "Hora de descansar! 🌙";
  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, boxSizing: "border-box", fontFamily: "'Nunito', sans-serif", background: c.bg }}>
      <div style={{ maxWidth: 420, width: "100%", textAlign: "center", background: c.card, borderRadius: 20, padding: "28px 22px", border: `2px solid ${c.borda}`, boxSizing: "border-box" }}>
        <div style={{ fontSize: "2.6rem", marginBottom: 10 }}>😴</div>
        <h1 style={{ color: c.texto, fontSize: "1.25rem", margin: "0 0 10px", lineHeight: 1.35 }}>{titulo}</h1>
        <p style={{ color: c.textoSub, lineHeight: 1.55, margin: "0 0 18px", fontSize: "0.95rem" }}>
          Descanso também faz parte do aprendizado. Suas missões voltam{" "}
          <strong style={{ color: c.texto }}>{descanso.voltaLabel || "no próximo dia de aula às 6h"}</strong>.
          Aproveite para brincar e ficar com a família!
        </p>
        <button
          onClick={() => navigate("/login")}
          style={{ width: "100%", padding: 12, borderRadius: 14, border: `2px solid ${c.borda}`, background: "transparent", color: c.textoSub, fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}
        >
          Sou responsável
        </button>
      </div>
    </div>
  );
}
