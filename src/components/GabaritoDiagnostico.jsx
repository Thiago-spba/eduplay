// Gabarito da avaliação diagnóstica, questão por questão: pergunta,
// resposta dada, resposta certa e se acertou. Usado na tela final da
// criança e no card do painel do responsável, junto do relatório breve.
const NOMES = {
  matematica: "Matemática", portugues: "Português", ciencias: "Ciências",
  historia: "História", geografia: "Geografia",
};

export default function GabaritoDiagnostico({ c, gabarito }) {
  if (!Array.isArray(gabarito) || !gabarito.length) return null;
  const acertos = gabarito.filter((q) => q.acertou).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
      <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 900, color: c.texto, lineHeight: 1.45 }}>
        📋 Gabarito questão por questão — {acertos} de {gabarito.length} certas
      </p>
      {gabarito.map((q, i) => {
        const dada = q.opcoes?.[q.respostaDada];
        const certa = q.opcoes?.[q.correta];
        return (
          <div
            key={i}
            style={{
              border: `1.5px solid ${q.acertou ? "#0F6E5655" : "#EF444455"}`,
              background: c.card2 || c.card, borderRadius: 12,
              padding: "10px 12px", boxSizing: "border-box",
            }}
          >
            <p style={{ margin: "0 0 6px", fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 0.6, lineHeight: 1.4 }}>
              {q.acertou ? "✅ Acertou" : "❌ Errou"} · {NOMES[q.disciplina] || q.disciplina} · questão {i + 1}
            </p>
            <p style={{ margin: "0 0 8px", fontSize: "0.88rem", fontWeight: 700, color: c.texto, lineHeight: 1.55, overflowWrap: "anywhere" }}>
              {q.pergunta}
            </p>
            <p style={{ margin: "0 0 4px", fontSize: "0.84rem", color: q.acertou ? "#0F6E56" : "#EF4444", fontWeight: 700, lineHeight: 1.5, overflowWrap: "anywhere" }}>
              {q.acertou ? "✔ Resposta dada: " : "✘ Resposta dada: "}{dada ?? "—"}
            </p>
            {!q.acertou && (
              <p style={{ margin: "0 0 4px", fontSize: "0.84rem", color: "#0F6E56", fontWeight: 700, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                ✔ Resposta certa: {certa ?? "—"}
              </p>
            )}
            {q.explicacao && (
              <p style={{ margin: "6px 0 0", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55, overflowWrap: "anywhere" }}>
                💡 {q.explicacao}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
