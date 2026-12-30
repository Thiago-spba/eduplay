// Pop-up aprovado pelo Thiago (30/12/2026): quando a IA esta indisponivel
// ao gerar missao (painel do responsavel e amostra gratis), avisa com
// calma, sem falar de credito/custo/erro tecnico, e orienta o contato.
export const TEXTO_POPUP_PAUSA = {
  titulo: "Missões em pausa por algumas horas",
  corpo:
    "Tivemos um uso muito alto agora e a geração de missões pausou temporariamente. " +
    "O progresso do seu filho está salvo. Tente novamente em algumas horas. " +
    "Caso continue no seu perfil, entre em contato pelo e-mail contato@olloapp.com.br, " +
    "informando o e-mail de cadastro do responsável e o nome/login do filho, " +
    "para localizarmos a conta mais rápido. Não envie senha nem código de acesso.",
};

export default function PopupMissoesPausa({ aberto, fechar }) {
  if (!aberto) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={TEXTO_POPUP_PAUSA.titulo}
      onClick={fechar}
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        background: "rgba(10, 30, 25, 0.55)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: 16, boxSizing: "border-box",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#ffffff", color: "#17352b", borderRadius: 24,
          padding: "28px 24px", textAlign: "center", maxWidth: 430,
          width: "100%", boxSizing: "border-box",
          boxShadow: "0 18px 50px rgba(0,0,0,0.28)",
          fontFamily: "'Nunito', system-ui, sans-serif",
          maxHeight: "90dvh", overflowY: "auto",
        }}
      >
        <div style={{ fontSize: "2.4rem", lineHeight: 1 }} aria-hidden="true">🌱</div>
        <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.35rem", margin: "12px 0 10px" }}>
          {TEXTO_POPUP_PAUSA.titulo}
        </h2>
        <p style={{ color: "#47645a", lineHeight: 1.55, margin: "0 0 20px", fontSize: "0.98rem" }}>
          {TEXTO_POPUP_PAUSA.corpo}
        </p>
        <button
          type="button"
          onClick={fechar}
          autoFocus
          style={{
            background: "#0F6E56", color: "#fff", border: 0,
            borderRadius: 999, padding: "12px 34px", fontWeight: 800,
            fontSize: "1rem", cursor: "pointer", fontFamily: "inherit",
          }}
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
