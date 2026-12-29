import { useEffect, useState } from "react";
import { formatarVersaoPublicada } from "../utils/versaoPublicada";
import { useTema } from "../context/ThemeContext";

export default function FooterEduPlay() {
  const [aberto, setAberto] = useState(false);
  const [versaoPublicada, setVersaoPublicada] = useState(null);
  // Marcador gerado na publicação (/version.json): identificação
  // discreta para conferir o que está no ar, sem dado sensível.
  useEffect(() => {
    let vivo = true;
    fetch("/version.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((dados) => { if (vivo) setVersaoPublicada(formatarVersaoPublicada(dados)); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  const { tema } = useTema();
  const e = tema === "escuro";
  const Y = new Date().getFullYear();

  const cor = {
    bg: e ? "#080f16" : "#F8FAFB",
    borda: e ? "#1A2B3C" : "#E0EEF5",
    label: e ? "#9DB8C6" : "#46616F",
    texto: e ? "#8AA8B8" : "#52657A",
    link: e ? "#A8C4D4" : "#33566B",
  };

  const estiloLink = {
    fontSize: 13,
    color: cor.link,
    textDecoration: "underline",
    textUnderlineOffset: 3,
    fontWeight: 700,
    // Área de toque confortável (mínimo ~44px de altura)
    display: "inline-flex",
    alignItems: "center",
    minHeight: 44,
    padding: "6px 8px",
    boxSizing: "border-box",
  };

  return (
    <footer
      style={{
        width: "100%",
        background: cor.bg,
        borderTop: `1px solid ${cor.borda}`,
        fontFamily: "'Nunito', sans-serif",
      }}
    >
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "0 16px" }}>
        {/* ── Links legais — sempre visíveis, mesmo com o rodapé recolhido ── */}
        <nav
          aria-label="Links legais"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 4,
            paddingTop: 6,
          }}
        >
          <a href="/termos" style={estiloLink}>
            Termos de Uso
          </a>
          <span aria-hidden="true" style={{ color: cor.borda }}>
            ·
          </span>
          <a href="/privacidade" style={estiloLink}>
            Privacidade
          </a>
          <span aria-hidden="true" style={{ color: cor.borda }}>
            ·
          </span>
          <a
            href="mailto:contato@olloapp.com.br"
            style={{ ...estiloLink, color: "#00A57A" }}
          >
            contato@olloapp.com.br
          </a>
        </nav>
        {versaoPublicada && (
          <p style={{ margin: 0, paddingBottom: 2, textAlign: "center", fontSize: 11, color: cor.label }}>
            {versaoPublicada}
          </p>
        )}

        {/* ── Toggle Expandir/Recolher — área de toque ampla e rótulo visível ── */}
        <button
          type="button"
          onClick={() => setAberto(!aberto)}
          aria-expanded={aberto}
          aria-controls="rodape-detalhes"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            width: "100%",
            minHeight: 48,
            padding: "12px 16px",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            color: cor.label,
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: 0.5,
            fontFamily: "'Nunito', sans-serif",
            boxSizing: "border-box",
          }}
        >
          <span style={{ flex: 1, height: 1, background: cor.borda }} />
          <span style={{ whiteSpace: "nowrap" }}>
            {aberto ? "Ocultar informações" : "Ver informações do EduPlay"}
          </span>
          <span
            aria-hidden="true"
            style={{
              transition: "transform 0.3s",
              transform: aberto ? "rotate(180deg)" : "rotate(0)",
              display: "inline-block",
            }}
          >
            ▼
          </span>
          <span style={{ flex: 1, height: 1, background: cor.borda }} />
        </button>

        {/* ── Conteúdo expandido ── */}
        {aberto && (
          <div
            id="rodape-detalhes"
            style={{
              padding: "12px 0 16px",
              borderTop: `1px solid ${cor.borda}`,
              animation: "fadeInUp 0.3s ease",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <img
                  src="/icons/icon-192.png"
                  alt="EduPlay"
                  width={22}
                  height={22}
                  style={{ objectFit: "contain", borderRadius: 5 }}
                  onError={(ev) => {
                    ev.target.style.display = "none";
                  }}
                />
                <span
                  style={{
                    fontFamily: "'Fredoka', sans-serif",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    color: "var(--accent)",
                  }}
                >
                  EduPlay
                </span>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[
                  { texto: "Proteção de crianças e adolescentes", cor: e ? "#00D4AA" : "#0A7C66" },
                  { texto: "LGPD", cor: e ? "#93C5FD" : "#1D4ED8" },
                  { texto: "Currículo Paulista", cor: e ? "#FBBF24" : "#92400E" },
                ].map((b) => (
                  <span
                    key={b.texto}
                    style={{
                      padding: "3px 9px",
                      border: `1px solid ${b.cor}60`,
                      borderRadius: 99,
                      fontSize: 12,
                      fontWeight: 700,
                      color: b.cor,
                    }}
                  >
                    {b.texto}
                  </span>
                ))}
              </div>

              <p
                style={{
                  fontSize: 12,
                  color: cor.label,
                  fontWeight: 500,
                  margin: 0,
                }}
              >
                © {Y} EduPlay — Instituto do Saber
              </p>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </footer>
  );
}
