import { statusConta } from "../utils/statusConta";

// Card de status da conta no topo do painel do responsável.
// Estados: teste grátis ativo, conta ativa, conta pendente e erro
// ao conferir o teste (erro não vira "pendente": oferece retry).
// Responsivo: largura total, quebra em telas estreitas, claro/escuro
// pelas cores do tema (c) recebidas do painel.
const VISUAL = {
  teste: { icone: "🌱", selo: "TESTE GRÁTIS" },
  ativa: { icone: "✅", selo: "PLANO ATIVO" },
  pendente: { icone: "⏳", selo: "SEM PLANO" },
  erro: { icone: "⚠️", selo: "CONFERIR DE NOVO" },
};

export default function CardStatusConta({ c, escuro, planoAtivo, diasTrial, erroTrial = false, aoTentarDeNovo, precoTexto, aoAssinar }) {
  const s = statusConta({ planoAtivo, diasTrial, erroTrial });
  if (!s) return null;
  const v = VISUAL[s.tipo];
  const cor = s.tipo === "pendente" || s.tipo === "erro" ? "#D97706" : c.accent;
  const fundo = escuro ? c.card : s.tipo === "pendente" || s.tipo === "erro" ? "#FFFBEB" : "#ECFDF5";
  const detalhe =
    s.tipo === "teste"
      ? `Restam ${s.diasRestantes} ${s.diasRestantes === 1 ? "dia útil" : "dias úteis"} de teste grátis. Depois, é só assinar para continuar.`
      : s.tipo === "ativa"
        ? "Seu plano está vigente e as missões estão liberadas."
        : s.tipo === "erro"
          ? "A conexão falhou ao conferir. Isso não quer dizer que seu teste acabou nem que falta plano: toque em Tentar de novo."
          : `Falta adquirir um plano para liberar as missões${precoTexto ? ` — ${precoTexto}` : ""}, no Pix ou cartão.`;
  return (
    <section
      aria-label={`Status da conta: ${s.titulo}`}
      style={{
        background: fundo,
        border: `2px solid ${cor}`,
        borderRadius: 18,
        padding: "16px clamp(14px, 4vw, 22px)",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 14,
        width: "100%",
        boxSizing: "border-box",
        animation: "fadeIn 0.3s ease",
      }}
    >
      <span aria-hidden="true" style={{ fontSize: "2rem", lineHeight: 1, flexShrink: 0 }}>{v.icone}</span>
      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
        <span style={{
          display: "inline-block", fontSize: "0.68rem", fontWeight: 900,
          letterSpacing: "0.08em", color: cor, border: `1.5px solid ${cor}`,
          borderRadius: 999, padding: "2px 10px", marginBottom: 6,
        }}>{v.selo}</span>
        <h2 style={{ margin: "0 0 4px", fontSize: "clamp(1.05rem, 4.5vw, 1.3rem)", fontWeight: 900, color: c.texto, lineHeight: 1.25 }}>
          {s.titulo}
        </h2>
        <p style={{ margin: 0, fontSize: "0.86rem", fontWeight: 600, color: c.textoSub, lineHeight: 1.5 }}>
          {detalhe}
        </p>
      </div>
      {s.tipo !== "ativa" && (
        <button
          onClick={s.tipo === "erro" ? aoTentarDeNovo : aoAssinar}
          style={{
            flex: "1 1 180px", maxWidth: 280, padding: "13px 18px",
            borderRadius: 999, border: "none", background: cor,
            color: "#FFFFFF", fontWeight: 900, fontSize: "0.95rem",
            cursor: "pointer", fontFamily: "'Nunito', sans-serif",
          }}
        >
          {s.tipo === "erro" ? "Tentar de novo" : s.tipo === "pendente" ? "Adquirir um plano" : "Assinar agora"}
        </button>
      )}
    </section>
  );
}
