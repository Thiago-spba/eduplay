import { useEffect, useState } from "react";

// Tela de espera da geração de missão (demo e missão da criança).
// Animação leve só com CSS, mensagens rotativas de pesquisa e elaboração e
// progresso indeterminado honesto: mostra atividade sem prometer
// tempo exato nem porcentagem falsa. Respeita prefers-reduced-motion.

const FRASES = [
  "Pesquisando o conteúdo do seu ano...",
  "Analisando o tema da missão...",
  "Escolhendo as melhores perguntas...",
  "Montando desafios no nível certo para você...",
  "Elaborando a leitura e as atividades...",
  "Conferindo as respostas e o gabarito...",
  "Organizando a missão passo a passo...",
  "Revisão final: quase pronta para começar!",
];

const DICAS = [
  "🔎 Investigação em andamento: cada pergunta é montada para o seu ano.",
  "🧩 Os desafios seguem uma ordem: do mais simples ao mais difícil.",
  "📐 As respostas são conferidas antes de a missão ser entregue.",
  "🎯 Meta da missão: acertar pelo menos 60% para avançar.",
  "📚 Leia o enunciado inteiro antes de responder — detalhe muda tudo.",
  "⚡ Pontos e estrelas esperam no fim da missão. Prepare-se!",
];

export default function EsperaMissao({
  c,
  titulo = "Preparando sua missão...",
  subtitulo = "Estamos pesquisando e elaborando sua missão agora. Não feche esta tela — ela aparece aqui assim que ficar pronta.",
  icone = "🧠",
}) {
  const [fraseIdx, setFraseIdx] = useState(0);
  const [dicaIdx, setDicaIdx] = useState(0);

  useEffect(() => {
    const ivFrase = setInterval(
      () => setFraseIdx((f) => (f + 1) % FRASES.length),
      4000,
    );
    const ivDica = setInterval(
      () => setDicaIdx((d) => (d + 1) % DICAS.length),
      7000,
    );
    return () => {
      clearInterval(ivFrase);
      clearInterval(ivDica);
    };
  }, []);

  const textoSub = c?.textoSub || "#5A7A8A";
  const borda = c?.borda || "#DDE8F0";
  const card = c?.card || "rgba(255,255,255,0.95)";

  return (
    <div
      style={{
        textAlign: "center",
        padding: "0 20px",
        maxWidth: 420,
        margin: "0 auto",
        animation: "esperaFadeIn 0.4s ease",
      }}
    >
      {/* Círculo que "respira" com estrelinhas orbitando */}
      <div
        aria-hidden="true"
        style={{
          position: "relative",
          width: 132,
          height: 132,
          margin: "0 auto 20px",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(0,212,170,0.20) 0%, rgba(0,153,255,0.08) 60%, transparent 75%)",
            animation: "esperaRespirar 3.2s ease-in-out infinite",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 14,
            borderRadius: "50%",
            border: `2px dashed ${borda}`,
            animation: "esperaGirar 14s linear infinite",
          }}
        >
          {["⭐", "✨", "🌟"].map((estrela, i) => (
            <span
              key={i}
              style={{
                position: "absolute",
                fontSize: "0.95rem",
                top: i === 0 ? -10 : i === 1 ? "72%" : "72%",
                left: i === 0 ? "44%" : i === 1 ? -6 : "86%",
              }}
            >
              {estrela}
            </span>
          ))}
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "3.2rem",
            animation: "esperaFlutuar 2.6s ease-in-out infinite",
          }}
        >
          {icone}
        </div>
      </div>

      <h2
        style={{
          fontFamily: "'Fredoka', sans-serif",
          fontSize: "1.4rem",
          color: "#00B894",
          margin: "0 0 8px",
        }}
      >
        {titulo}
      </h2>

      <p
        role="status"
        aria-live="polite"
        style={{
          fontSize: "0.98rem",
          color: textoSub,
          margin: "0 0 16px",
          minHeight: "2em",
          fontWeight: 700,
        }}
      >
        {FRASES[fraseIdx]}
      </p>

      {/* Barra indeterminada: atividade sem prometer tempo exato */}
      <div
        role="progressbar"
        aria-label="Criando sua missão"
        style={{
          width: "min(320px, 80vw)",
          height: 10,
          borderRadius: 999,
          background: borda,
          overflow: "hidden",
          margin: "0 auto 16px",
        }}
      >
        <div
          style={{
            width: "40%",
            height: "100%",
            borderRadius: 999,
            background: "linear-gradient(90deg, #00D4AA, #0099FF)",
            animation: "esperaBarra 1.6s ease-in-out infinite",
          }}
        />
      </div>

      <p
        style={{
          fontSize: "0.86rem",
          color: textoSub,
          margin: "0 auto 18px",
          maxWidth: 350,
          lineHeight: 1.55,
        }}
      >
        {subtitulo}
      </p>

      {/* Dica rotativa para a espera passar mais leve */}
      <div
        aria-hidden="true"
        style={{
          background: card,
          border: `2px solid ${borda}`,
          borderRadius: 16,
          padding: "12px 16px",
          fontSize: "0.86rem",
          color: textoSub,
          fontWeight: 600,
          lineHeight: 1.5,
          minHeight: "3.2em",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {DICAS[dicaIdx]}
      </div>

      <div
        aria-hidden="true"
        style={{
          display: "flex",
          gap: 8,
          justifyContent: "center",
          marginTop: 18,
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "#00D4AA",
              animation: `esperaPular 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>

      <style>{`
        @keyframes esperaFadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes esperaRespirar { 0%, 100% { transform: scale(0.92); opacity: 0.7; } 50% { transform: scale(1.08); opacity: 1; } }
        @keyframes esperaFlutuar { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes esperaGirar { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes esperaBarra { 0% { transform: translateX(-110%); } 100% { transform: translateX(280%); } }
        @keyframes esperaPular { 0%, 100% { transform: translateY(0); opacity: 0.55; } 50% { transform: translateY(-10px); opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}
