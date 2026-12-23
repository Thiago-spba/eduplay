import { useEffect, useMemo, useRef, useState } from "react";
import { estadoBaus, proximoTitulo, tituloDoNivel } from "../utils/trilha";
import AvatarCrianca from "./AvatarCrianca";
import VideoAula from "./VideoAula";
import { buscaVideos, linkBuscaVideos } from "../utils/videos";

// ─────────────────────────────────────────────────────────────
// TRILHA DO SABER — mundos por matéria com cenários em SVG
// desenhados no código (zero custo de IA, nenhum arquivo pesado),
// estações clicáveis, baús, chama de sequência e confete de nível.
// ─────────────────────────────────────────────────────────────

function Cenario({ tipo, cor, escuro }) {
  const ceu = escuro ? "#14202E" : "#E8F7FF";
  const comum = {
    viewBox: "0 0 320 64",
    width: "100%",
    height: 64,
    preserveAspectRatio: "xMidYMax slice",
    "aria-hidden": true,
    style: { display: "block", borderRadius: "12px 12px 0 0" },
  };
  if (tipo === "montanhas")
    return (
      <svg {...comum}>
        <rect width="320" height="64" fill={ceu} />
        <circle cx="282" cy="16" r="9" fill="#FFD54F" />
        <path d="M0 64 L70 18 L120 64Z" fill={cor} opacity="0.55" />
        <path d="M80 64 L170 8 L250 64Z" fill={cor} opacity="0.8" />
        <path d="M150 26 L170 8 L190 26 L178 32 L170 26 L162 32Z" fill="#fff" />
        <path d="M210 64 L275 26 L320 64Z" fill={cor} />
        <text x="34" y="34" fontSize="13" fill={escuro ? "#fff" : "#37474F"} fontWeight="800">7+5</text>
        <text x="252" y="52" fontSize="12" fill="#fff" fontWeight="800">×</text>
      </svg>
    );
  if (tipo === "castelo")
    return (
      <svg {...comum}>
        <rect width="320" height="64" fill={ceu} />
        <circle cx="36" cy="15" r="8" fill="#FFD54F" />
        <rect x="118" y="26" width="84" height="38" fill={cor} opacity="0.85" />
        <rect x="104" y="16" width="26" height="48" fill={cor} />
        <rect x="190" y="16" width="26" height="48" fill={cor} />
        <path d="M100 16 L117 2 L134 16Z" fill="#5D4037" />
        <path d="M186 16 L203 2 L220 16Z" fill="#5D4037" />
        <path d="M160 26 L160 10 L176 15 L160 20" fill="#FFD54F" />
        <path d="M150 64 L150 46 Q160 38 170 46 L170 64Z" fill="#4E342E" />
        <text x="52" y="50" fontSize="15" fill={cor} fontWeight="800">Aa</text>
        <text x="246" y="46" fontSize="14" fill={cor} fontWeight="800">Bb</text>
      </svg>
    );
  if (tipo === "floresta")
    return (
      <svg {...comum}>
        <rect width="320" height="64" fill={ceu} />
        <circle cx="288" cy="14" r="8" fill="#FFD54F" />
        {[30, 78, 238, 286].map((x, i) => (
          <g key={x}>
            <rect x={x - 3} y="42" width="6" height="22" fill="#6D4C41" />
            <path d={`M${x} ${8 + (i % 2) * 6} L${x + 20} 46 L${x - 20} 46Z`} fill={cor} opacity={0.75 + (i % 2) * 0.25} />
          </g>
        ))}
        <ellipse cx="160" cy="58" rx="70" ry="10" fill={cor} opacity="0.35" />
        <circle cx="140" cy="30" r="4" fill="#FF8A65" />
        <circle cx="182" cy="22" r="3" fill="#64B5F6" />
        <path d="M128 44 Q160 26 196 42" stroke={cor} strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  if (tipo === "piramide")
    return (
      <svg {...comum}>
        <rect width="320" height="64" fill={escuro ? "#241C10" : "#FFF3E0"} />
        <circle cx="44" cy="15" r="9" fill="#FFB300" />
        <path d="M70 64 L160 12 L250 64Z" fill={cor} />
        <path d="M160 12 L250 64 L160 64Z" fill="#000" opacity="0.18" />
        <path d="M118 40 L202 40 M98 52 L222 52" stroke="#000" strokeOpacity="0.15" strokeWidth="3" />
        <path d="M16 64 L52 34 L88 64Z" fill={cor} opacity="0.6" />
        <path d="M238 64 L276 38 L312 64Z" fill={cor} opacity="0.6" />
      </svg>
    );
  // rio / mapas
  return (
    <svg {...comum}>
      <rect width="320" height="64" fill={ceu} />
      <circle cx="286" cy="15" r="8" fill="#FFD54F" />
      <path d="M0 40 Q70 22 130 38 T320 34 L320 64 L0 64Z" fill={cor} opacity="0.45" />
      <path d="M0 52 Q90 36 170 50 T320 48 L320 64 L0 64Z" fill={cor} />
      <path d="M20 56 Q80 46 140 54" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
      <circle cx="66" cy="24" r="13" fill="none" stroke={cor} strokeWidth="3" />
      <path d="M53 24 L79 24 M66 11 Q76 24 66 37 Q56 24 66 11" stroke={cor} strokeWidth="2" fill="none" />
      <path d="M238 30 l4 8 8 1 -6 6 2 9 -8 -5 -8 5 2 -9 -6 -6 8 -1Z" fill="#FFD54F" />
    </svg>
  );
}

function ConfeteNivel({ nivel, titulo }) {
  const pecas = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        esquerda: (i * 37) % 100,
        atraso: (i % 9) * 0.12,
        cor: ["#0F6E56", "#FFD700", "#FF6B7A", "#9B7BFF", "#1FC1B0"][i % 5],
        giro: (i * 53) % 360,
      })),
    [],
  );
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        pointerEvents: "none",
        overflow: "hidden",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
      }}
    >
      {pecas.map((p, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            top: -14,
            left: `${p.esquerda}%`,
            width: 8,
            height: 13,
            borderRadius: 2,
            background: p.cor,
            transform: `rotate(${p.giro}deg)`,
            animation: `edu-confete 2.4s ease-in ${p.atraso}s forwards`,
          }}
        />
      ))}
      <div
        style={{
          marginTop: 72,
          background: "linear-gradient(135deg,#0F6E56,#13A07C)",
          color: "#E1F5EE",
          borderRadius: 18,
          padding: "14px 20px",
          textAlign: "center",
          boxShadow: "0 12px 32px rgba(0,0,0,0.3)",
          animation: "edu-pop 0.45s ease",
          maxWidth: "86vw",
        }}
      >
        <div style={{ fontSize: "1.7rem" }}>🎉</div>
        <p style={{ margin: "2px 0 0", fontWeight: 900, fontFamily: "'Fredoka', sans-serif" }}>
          Nível {nivel} · {titulo}!
        </p>
        <p style={{ margin: "2px 0 0", fontSize: "0.8rem", color: "#9FE1CB" }}>
          Você subiu de nível na Trilha do Saber.
        </p>
      </div>
    </div>
  );
}

// Detalhe da estação: abre DENTRO do mundo tocado, logo abaixo das
// estações — nunca longe do toque, no fim da página.
function DetalheEstacao({ mundo, est, c, e, serie, onAbrirMateria, onFechar }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [mundo.id, est.id]);
  const corTexto = e ? mundo.cor : mundo.corTexto || mundo.cor;
  const serieVideos = est.serie || serie || "6ano";
  const videosTema = buscaVideos({
    topicos: est.topicos,
    tema: est.tema,
    titulo: est.titulo,
    disciplinaLabel: mundo.label,
    serie: serieVideos,
  });
  return (
    <div
      ref={ref}
      role="status"
      style={{
        margin: "2px 12px 12px",
        background: e ? "#0F6E5622" : "#E1F5EE",
        border: `1.5px solid ${mundo.cor}`,
        borderRadius: 12,
        padding: "12px 14px",
        animation: "edu-surgir 0.35s ease",
        boxSizing: "border-box",
        maxWidth: "100%",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <p style={{ flex: 1, minWidth: 0, fontSize: "0.85rem", fontWeight: 900, color: c.texto, margin: 0, lineHeight: 1.4, overflowWrap: "anywhere" }}>
          {est.tipo === "feita" ? "✅" : est.tipo === "proxima" ? "⭐" : "🔒"} {est.titulo}
        </p>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar detalhe da estação"
          style={{ flexShrink: 0, width: 44, height: 44, margin: "-10px -10px 0 0", border: "none", background: "transparent", color: c.textoSub, fontSize: "1rem", cursor: "pointer" }}
        >
          ✕
        </button>
      </div>
      <p style={{ fontSize: "0.78rem", color: c.textoSub, margin: 0, lineHeight: 1.55 }}>
        {mundo.label} · {mundo.mundo}
        {est.tipo === "feita" &&
          (est.nota !== null
            ? ` — concluída com ${est.nota}%. Revisar o tema fixa o conteúdo.`
            : " — missão concluída (sem nota registrada). Revisar o tema fixa o conteúdo.")}
        {est.tipo === "proxima" && " — sua próxima missão aqui. Toque para começar."}
        {est.tipo === "bloqueada" && " — a próxima missão desta matéria aparece aqui quando for gerada."}
      </p>
      {est.tipo !== "bloqueada" && onAbrirMateria && (
        <button
          type="button"
          onClick={() => onAbrirMateria(mundo.id)}
          style={{
            marginTop: 10, minHeight: 44, border: "none", borderRadius: 999,
            padding: "10px 16px", background: corTexto, color: "#fff",
            fontWeight: 900, fontSize: "0.82rem", cursor: "pointer",
            fontFamily: "'Nunito', sans-serif", maxWidth: "100%",
            boxSizing: "border-box", whiteSpace: "normal", lineHeight: 1.3,
          }}
        >
          {est.tipo === "proxima" ? "Fazer esta missão →" : `Abrir ${mundo.label} para revisar →`}
        </button>
      )}
      {est.tipo === "feita" && (
        <div style={{ marginTop: 10 }}>
          <VideoAula
            busca={videosTema.busca}
            serie={serieVideos}
            tema={videosTema.tema}
            linkFallback={linkBuscaVideos(videosTema.busca)}
            c={c}
            disciplina={mundo.id}
            missaoId={est.id}
            textoBotao="🎬 Ver vídeos do tema"
          />
        </div>
      )}
    </div>
  );
}

export default function TrilhaDoSaber({
  mundos,
  nivelInfo,
  totalFeitas,
  diasSeguidos = 0,
  crianca,
  nome,
  serie,
  c,
  e,
  onAbrirMateria,
}) {
  const [selecionada, setSelecionada] = useState(null); // { mundoId, estacao }
  const [bauAberto, setBauAberto] = useState(null);
  const [festaNivel, setFestaNivel] = useState(false);
  const baus = estadoBaus(totalFeitas);
  const tit = tituloDoNivel(nivelInfo.nivel);
  const proxTit = proximoTitulo(nivelInfo.nivel);

  // Confete só quando o nível realmente subiu desde a última visita
  useEffect(() => {
    try {
      const visto = Number(localStorage.getItem("eduplay_nivel_visto"));
      if (Number.isInteger(visto) && visto > 0 && nivelInfo.nivel > visto) {
        setFestaNivel(true);
        const t = setTimeout(() => setFestaNivel(false), 3400);
        localStorage.setItem("eduplay_nivel_visto", String(nivelInfo.nivel));
        return () => clearTimeout(t);
      }
      localStorage.setItem("eduplay_nivel_visto", String(nivelInfo.nivel));
    } catch {
      /* sem localStorage, sem festa */
    }
  }, [nivelInfo.nivel]);

  return (
    <div
      style={{
        background: c.card,
        border: `1.5px solid ${c.borda}`,
        borderRadius: 16,
        padding: 16,
        overflow: "hidden",
        boxSizing: "border-box",
        maxWidth: "100%",
      }}
    >
      {festaNivel && <ConfeteNivel nivel={nivelInfo.nivel} titulo={tit.titulo} />}

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <AvatarCrianca
          fotoUrl={crianca?.fotoUrl}
          avatar={crianca?.avatar}
          nome={nome}
          tamanho={46}
          borda="#0F6E56"
        />
        <div style={{ flex: "1 1 128px", minWidth: 0 }}>
          <p style={{ fontSize: "0.95rem", fontWeight: 700, color: c.texto, margin: 0, fontFamily: "'Fredoka', sans-serif" }}>
            🗺️ Trilha do Saber
          </p>
          <p style={{ fontSize: "0.72rem", color: c.textoSub, margin: "2px 0 0", lineHeight: 1.45 }}>
            Nível {nivelInfo.nivel} · {tit.titulo}
            {proxTit ? ` — próximo título: ${proxTit.titulo} no nível ${proxTit.min}` : " — título máximo!"}
          </p>
        </div>
        <div
          title="Sequência de dias de estudo"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 5,
            background: diasSeguidos > 0 ? (e ? "#3A2410" : "#FFF3E0") : c.bg,
            border: `1.5px solid ${diasSeguidos > 0 ? "#FF8A3D" : c.borda}`,
            borderRadius: 999,
            padding: "5px 11px",
            fontWeight: 900,
            color: diasSeguidos > 0 ? (e ? "#FFB27A" : "#C2410C") : c.textoSub,
            fontSize: "0.85rem",
          }}
        >
          <span
            style={{
              display: "inline-block",
              filter: diasSeguidos > 0 ? "none" : "grayscale(1) opacity(0.55)",
              animation: diasSeguidos > 0 ? "edu-chama 1.1s ease-in-out infinite" : "none",
              transformOrigin: "50% 85%",
            }}
          >
            🔥
          </span>
          {diasSeguidos} {diasSeguidos === 1 ? "dia" : "dias"}
        </div>
      </div>

      {/* Baús de XP */}
      <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
        {baus.map((b) => (
          <button
            key={b.missoes}
            type="button"
            onClick={() => setBauAberto(bauAberto === b.missoes ? null : b.missoes)}
            aria-label={`${b.nome}: ${b.aberto ? "aberto" : `faltam ${b.faltam} missões`}`}
            style={{
              flex: "1 1 52px",
              minWidth: 52,
              boxSizing: "border-box",
              border: `1.5px solid ${b.aberto ? "#FFD700" : c.borda}`,
              background: b.aberto ? (e ? "#332A08" : "#FFF9E6") : c.bg,
              borderRadius: 12,
              padding: "7px 2px 5px", minHeight: 56,
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            <span
              style={{
                display: "block",
                fontSize: "1.25rem",
                lineHeight: 1.15,
                filter: b.aberto ? "none" : "grayscale(1) opacity(0.5)",
                animation: b.aberto && bauAberto === b.missoes ? "edu-bau 0.6s ease" : "none",
              }}
            >
              {b.aberto ? "🎁" : "🔒"}
            </span>
            <span style={{ display: "block", fontSize: "0.65rem", fontWeight: 800, color: c.textoSub, lineHeight: 1.25 }}>
              {b.missoes} missões
            </span>
          </button>
        ))}
      </div>
      {bauAberto !== null && (
        <p style={{ fontSize: "0.76rem", color: c.texto, margin: "8px 2px 0", lineHeight: 1.5, animation: "edu-surgir 0.3s ease" }}>
          {(() => {
            const b = baus.find((x) => x.missoes === bauAberto);
            return b.aberto
              ? `🎁 ${b.nome} aberto! Você já passou de ${b.missoes} missões — marco de ${b.xp} XP da jornada alcançado.`
              : `🔒 ${b.nome}: faltam ${b.faltam} ${b.faltam === 1 ? "missão" : "missões"} para abrir (marco de ${b.xp} XP).`;
          })()}
        </p>
      )}

      {/* Mundos por matéria */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }}>
        {mundos.map((mundo) => {
          const n = mundo.estacoes.length;
          const largura = 320;
          const altura = 58 + n * 68;
          const pos = mundo.estacoes.map((est, i) => ({
            est,
            x: i % 2 === 0 ? 78 : 242,
            y: 46 + i * 68,
          }));
          let caminho = `M ${pos[0].x} ${pos[0].y}`;
          for (let i = 1; i < pos.length; i++) {
            const a = pos[i - 1];
            const b = pos[i];
            caminho += ` C ${a.x} ${a.y + 34}, ${b.x} ${b.y - 34}, ${b.x} ${b.y}`;
          }
          const feitasNoMundo = mundo.estacoes.filter((x) => x.tipo === "feita").length;
          return (
            <section
              key={mundo.id}
              aria-label={`${mundo.mundo} (${mundo.label})`}
              style={{
                border: `1.5px solid ${mundo.cor}55`,
                borderRadius: 14,
                overflow: "hidden",
                background: e ? "#101A26" : "#FBFEFF",
                boxSizing: "border-box",
                maxWidth: "100%",
              }}
            >
              <Cenario tipo={mundo.cenario} cor={mundo.cor} escuro={e} />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: 8,
                  flexWrap: "wrap",
                  padding: "8px 12px 0",
                }}
              >
                <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 900, color: c.texto, fontFamily: "'Fredoka', sans-serif" }}>
                  {mundo.icone} {mundo.mundo}
                </p>
                <p style={{ margin: 0, fontSize: "0.68rem", fontWeight: 800, color: c.textoSub }}>
                  {mundo.label} · {mundo.totalFeitas} {mundo.totalFeitas === 1 ? "missão feita" : "missões feitas"}
                </p>
              </div>

              <svg
                viewBox={`0 0 ${largura} ${altura}`}
                width="100%"
                style={{ maxWidth: 340, margin: "0 auto", display: "block" }}
                role="group"
                aria-label={`Estações de ${mundo.label}`}
              >
                <path d={caminho} fill="none" stroke={e ? "#2D3D50" : "#E2E8F0"} strokeWidth="9" strokeLinecap="round" />
                {feitasNoMundo > 0 && (
                  <path
                    d={caminho}
                    fill="none"
                    stroke={mundo.cor}
                    strokeWidth="9"
                    strokeLinecap="round"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={100 - Math.round((feitasNoMundo / Math.max(1, n - 1)) * 100)}
                    style={{ transition: "stroke-dashoffset 1.2s ease" }}
                  />
                )}
                {pos.map(({ est, x, y }) => {
                  const feita = est.tipo === "feita";
                  const proxima = est.tipo === "proxima";
                  const sel = selecionada?.mundoId === mundo.id && selecionada?.estacaoId === est.id;
                  return (
                    <g
                      key={est.id}
                      onClick={() => setSelecionada({ mundoId: mundo.id, estacaoId: est.id })}
                      style={{ cursor: "pointer" }}
                      role="button"
                      aria-label={`${est.titulo}${feita ? ", concluída" : proxima ? ", próxima missão" : ", bloqueada"}`}
                    >
                      <circle cx={x} cy={y} r="30" fill="transparent" />
                      {proxima && (
                        <circle
                          cx={x}
                          cy={y}
                          r="25"
                          fill="none"
                          stroke="#FFD700"
                          strokeWidth="2.5"
                          style={{ animation: "edu-pulso 1.8s ease-in-out infinite", transformOrigin: `${x}px ${y}px` }}
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r="19"
                        fill={proxima ? "#FFD700" : feita ? mundo.cor : e ? "#1A2633" : "#EDF2F7"}
                        stroke={sel ? "#FFD700" : feita || proxima ? mundo.cor : c.borda}
                        strokeWidth={sel ? 3.5 : 2}
                      />
                      <text
                        x={x}
                        y={y + 1}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize="13"
                        fontWeight="800"
                        fill={proxima ? "#633806" : feita ? "#fff" : c.textoSub}
                        fontFamily="Nunito, sans-serif"
                      >
                        {feita ? "✓" : proxima ? "★" : "🔒"}
                      </text>
                      {feita && (
                        <text
                          x={x}
                          y={y + 32}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="800"
                          fill={e ? mundo.cor : mundo.corTexto || mundo.cor}
                          fontFamily="Nunito, sans-serif"
                        >
                          {est.nota !== null ? `${est.nota}%` : "feita"}
                        </text>
                      )}
                      {proxima && (
                        <text
                          x={x}
                          y={y - 32}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="900"
                          fill={e ? "#FFD700" : "#B26A00"}
                          fontFamily="Nunito, sans-serif"
                        >
                          VOCÊ ESTÁ AQUI
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              {selecionada?.mundoId === mundo.id &&
                (() => {
                  const est = mundo.estacoes.find((x) => x.id === selecionada.estacaoId);
                  return est ? (
                    <DetalheEstacao
                      key={est.id}
                      mundo={mundo}
                      est={est}
                      c={c}
                      e={e}
                      serie={serie}
                      onAbrirMateria={onAbrirMateria}
                      onFechar={() => setSelecionada(null)}
                    />
                  ) : null;
                })()}
            </section>
          );
        })}
      </div>

      <style>{`
        @keyframes edu-confete{0%{transform:translateY(0) rotate(0deg);opacity:1}100%{transform:translateY(105vh) rotate(620deg);opacity:0.85}}
        @keyframes edu-chama{0%,100%{transform:scale(1) rotate(-3deg)}50%{transform:scale(1.18) rotate(3deg)}}
        @keyframes edu-bau{0%{transform:scale(1)}40%{transform:scale(1.45) rotate(-8deg)}100%{transform:scale(1)}}
      `}</style>
    </div>
  );
}
