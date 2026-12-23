import { useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../services/firebaseFunctions";

// 🎬 Vídeos do tema DENTRO do app: busca até 3 vídeos (safeSearch rigoroso,
// filtrados/ordenados pela série no servidor) e toca aqui mesmo, no player
// do YouTube sem cookies. Se a busca falhar, cai no link de busca do YouTube.
//
// Dois usos:
// - destaque (tela final da missão): cartão grande logo abaixo da nota,
//   carrega sozinho e mostra a miniatura do vídeo principal; um toque toca.
// - botão (trilha): "Ver vídeos do tema" abre o mesmo cartão na estação.
//
// Abrir o vídeo principal vale +3 XP, 1x por missão: quem credita é o
// servidor (registrarXpVideo), com transação e marcador por missão —
// tocar de novo, trocar de aparelho ou abrir pela trilha não duplica.
async function buscarNoServidor(busca, serie) {
  const fn = httpsCallable(functions, "buscarVideoAula");
  const r = await fn({
    busca,
    serie,
    codigoAcesso: localStorage.getItem("eduplay_codigo_acesso"),
  });
  return r.data?.videos || [];
}

async function registrarXpVideoNoServidor({ disciplina, missaoId }) {
  const fn = httpsCallable(functions, "registrarXpVideo");
  const r = await fn({
    disciplina,
    missaoId,
    codigoAcesso: localStorage.getItem("eduplay_codigo_acesso"),
  });
  return r.data || {};
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function VideoAula({
  busca,
  serie,
  tema,
  linkFallback,
  c,
  destaque = false,
  mensagem,
  missaoId,
  disciplina,
  textoBotao = "▶ Ver vídeos sobre o assunto",
  buscar = buscarNoServidor,
  registrarXp = registrarXpVideoNoServidor,
}) {
  const [estado, setEstado] = useState(destaque ? "carregando" : "fechado");
  const [videos, setVideos] = useState([]);
  const [tocando, setTocando] = useState(null);
  const [xpEstado, setXpEstado] = useState("pendente"); // pendente | creditando | ganho | ja_ganho | indisponivel
  const carregouRef = useRef(false);
  const xpTentouRef = useRef(false);

  const carregar = async () => {
    if (carregouRef.current) return;
    carregouRef.current = true;
    setEstado("carregando");
    try {
      const lista = await buscar(busca, serie);
      if (!Array.isArray(lista) || !lista.length) throw new Error("vazio");
      setVideos(lista.slice(0, 3));
      setEstado("lista");
    } catch {
      carregouRef.current = false;
      setEstado("erro");
    }
  };

  // No destaque, a miniatura já aparece sem a criança precisar caçar botão
  useEffect(() => {
    if (destaque) carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destaque, busca, serie]);

  const creditarXp = async () => {
    if (!missaoId || !disciplina || xpTentouRef.current) return;
    xpTentouRef.current = true;
    setXpEstado("creditando");
    try {
      // Na tela final, a conclusão da missão pode ainda estar salvando:
      // tenta algumas vezes antes de desistir do XP (o vídeo toca igual).
      for (let tentativa = 0; tentativa < 4; tentativa++) {
        const r = await registrarXp({ disciplina, missaoId });
        if (r.concedido) {
          setXpEstado("ganho");
          return;
        }
        if (r.motivo === "ja_creditado") {
          setXpEstado("ja_ganho");
          return;
        }
        if (r.motivo !== "missao_nao_concluida") break;
        await esperar(1500);
      }
      setXpEstado("indisponivel");
    } catch {
      setXpEstado("indisponivel");
    }
  };

  const principal = videos[0] || null;
  const abrirVideo = (video) => {
    setTocando(video);
    if (principal && video.videoId === principal.videoId) creditarXp();
  };

  const avisoAdulto = (
    <p style={{ margin: 0, fontSize: "0.72rem", color: c.textoSub, textAlign: "center", lineHeight: 1.45 }}>
      Vídeos do YouTube escolhidos automaticamente para a sua série.
      Assista com um adulto por perto. 💚
    </p>
  );

  if (!destaque && estado === "fechado") {
    return (
      <button
        type="button"
        onClick={carregar}
        style={{
          display: "block", width: "100%", minHeight: 48, padding: "12px", borderRadius: 14, border: "none", cursor: "pointer",
          background: "linear-gradient(135deg, #FF0000, #CC0000)", color: "#fff", fontSize: "0.92rem", fontWeight: 800,
          fontFamily: "'Fredoka', sans-serif",
        }}
      >
        {textoBotao}
      </button>
    );
  }

  const conteudo = () => {
    if (estado === "carregando") {
      return (
        <div role="status" style={{ textAlign: "center", padding: "18px 8px" }}>
          <div style={{ fontSize: "2rem", marginBottom: 6 }}>🎬</div>
          <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 800, color: c.texto }}>
            Procurando bons vídeos{tema ? ` sobre ${tema}` : ""}...
          </p>
        </div>
      );
    }
    if (estado === "erro" || !principal) {
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p style={{ margin: 0, fontSize: "0.85rem", color: c.texto, lineHeight: 1.5, textAlign: "center" }}>
            Não consegui carregar os vídeos aqui agora.
          </p>
          <a
            href={linkFallback}
            target="_blank"
            rel="noreferrer"
            style={{
              display: "block", padding: "12px", borderRadius: 14, textAlign: "center", textDecoration: "none",
              background: "linear-gradient(135deg, #FF0000, #CC0000)", color: "#fff", fontSize: "0.92rem", fontWeight: 800,
              fontFamily: "'Fredoka', sans-serif",
            }}
          >
            ▶ Abrir vídeos no YouTube
          </a>
          {avisoAdulto}
        </div>
      );
    }

    const outros = videos.filter((v) => v.videoId !== tocando?.videoId);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "left" }}>
        {tocando ? (
          <div style={{ position: "relative", width: "100%", paddingTop: "56.25%", borderRadius: 14, overflow: "hidden", background: "#000" }}>
            <iframe
              key={tocando.videoId}
              src={`https://www.youtube-nocookie.com/embed/${tocando.videoId}?rel=0&modestbranding=1&playsinline=1&autoplay=1`}
              title={tocando.titulo}
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen; autoplay"
              allowFullScreen
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => abrirVideo(principal)}
            aria-label={`Assistir ao vídeo principal: ${principal.titulo}`}
            style={{
              position: "relative", display: "block", width: "100%", padding: 0, border: "none",
              borderRadius: 14, overflow: "hidden", cursor: "pointer", background: "#000",
              aspectRatio: "16 / 9",
            }}
          >
            {principal.thumb ? (
              <img
                src={principal.thumb}
                alt=""
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : null}
            <span
              aria-hidden="true"
              style={{
                position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                background: "linear-gradient(180deg, transparent 45%, rgba(0,0,0,0.55))",
              }}
            >
              <span
                style={{
                  width: 68, height: 68, borderRadius: "50%", background: "rgba(255,0,0,0.92)",
                  color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "1.7rem", paddingLeft: 5, boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
                }}
              >
                ▶
              </span>
            </span>
            {missaoId && (
              <span
                style={{
                  position: "absolute", top: 10, right: 10, background: "#FFD700", color: "#5C4300",
                  borderRadius: 999, padding: "4px 10px", fontSize: "0.72rem", fontWeight: 900,
                  fontFamily: "'Nunito', sans-serif",
                }}
              >
                ⚡ +3 XP ao assistir
              </span>
            )}
          </button>
        )}

        {/* Título completo abaixo do player, quebrando em várias linhas:
            o título dentro do overlay é do YouTube e trunca sozinho */}
        <p style={{ margin: 0, fontSize: "0.88rem", fontWeight: 800, color: c.texto, lineHeight: 1.4, overflowWrap: "anywhere" }}>
          {(tocando || principal).titulo}
          <span style={{ display: "block", fontSize: "0.72rem", fontWeight: 600, color: c.textoSub, overflowWrap: "anywhere" }}>
            {(tocando || principal).canal}
          </span>
        </p>

        {xpEstado === "ganho" && (
          <p role="status" style={{ margin: 0, fontSize: "0.8rem", fontWeight: 900, color: "#0B7A43", textAlign: "center" }}>
            ⚡ +3 XP por ir mais fundo no assunto!
          </p>
        )}
        {xpEstado === "ja_ganho" && (
          <p role="status" style={{ margin: 0, fontSize: "0.78rem", fontWeight: 800, color: c.textoSub, textAlign: "center" }}>
            ⚡ Você já ganhou os +3 XP deste vídeo.
          </p>
        )}

        {outros.length > 0 && (
          <>
            <p style={{ margin: "2px 0 0", fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1 }}>
              {tocando ? "Outros vídeos do tema" : "Mais vídeos do tema"}
            </p>
            {outros.map((v) => (
              <button
                key={v.videoId}
                type="button"
                onClick={() => abrirVideo(v)}
                aria-label={`Assistir: ${v.titulo}`}
                style={{
                  display: "flex", gap: 10, alignItems: "center", padding: 8, minHeight: 64,
                  borderRadius: 12, cursor: "pointer", textAlign: "left",
                  border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto,
                  fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", maxWidth: "100%",
                }}
              >
                {v.thumb && (
                  <span style={{ position: "relative", flexShrink: 0 }}>
                    <img src={v.thumb} alt="" style={{ width: 96, height: 54, objectFit: "cover", borderRadius: 8, display: "block" }} />
                    <span
                      aria-hidden="true"
                      style={{
                        position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                        color: "#fff", fontSize: "1.1rem", textShadow: "0 2px 8px rgba(0,0,0,0.8)",
                      }}
                    >
                      ▶
                    </span>
                  </span>
                )}
                <span style={{ fontSize: "0.8rem", fontWeight: 700, lineHeight: 1.3, minWidth: 0, overflowWrap: "anywhere" }}>
                  {v.titulo}
                  <span style={{ display: "block", fontSize: "0.7rem", fontWeight: 600, color: c.textoSub }}>{v.canal}</span>
                </span>
              </button>
            ))}
          </>
        )}
        {avisoAdulto}
      </div>
    );
  };

  if (!destaque) return conteudo();

  return (
    <section
      aria-label={tema ? `Vídeos sobre ${tema}` : "Vídeos sobre o assunto"}
      style={{
        background: c.card,
        border: "2px solid #FF000055",
        borderRadius: 20,
        padding: "16px 18px",
        boxSizing: "border-box",
        maxWidth: "100%",
      }}
    >
      <p style={{ margin: "0 0 4px", fontSize: "0.72rem", fontWeight: 900, color: "#D90000", textTransform: "uppercase", letterSpacing: 1 }}>
        🎬 Vá mais fundo
      </p>
      <h3 style={{ margin: "0 0 6px", fontFamily: "'Fredoka', sans-serif", fontSize: "1.15rem", color: c.texto, lineHeight: 1.3 }}>
        Vídeos sobre {tema || "esse assunto"}
      </h3>
      <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.5 }}>
        {mensagem || "Ver o assunto de outro jeito ajuda a fixar o que você estudou. Toque na imagem para assistir aqui mesmo."}
      </p>
      {conteudo()}
    </section>
  );
}
