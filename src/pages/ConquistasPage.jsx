import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTema } from "../context/ThemeContext";
import BottomNav from "../components/BottomNav";
import { serieEfetiva } from "../utils/datas";
import TrilhaDoSaber from "../components/TrilhaDoSaber";
import AvatarCrianca from "../components/AvatarCrianca";
import { calcularNivel, tituloDoNivel, montarMundos } from "../utils/trilha";
import { getProgresso, getTodasMissoes, getCrianca, sequenciaAtual, diasDesdeUltimoEstudo, statusDiaSP } from "../services/db";

const DISC = {
  historia: { label: "História", icone: "📜", cor: "#F5A623" },
  geografia: { label: "Geografia", icone: "🗺️", cor: "#1FC1B0" },
  matematica: { label: "Matemática", icone: "📐", cor: "#9B7BFF" },
  ciencias: { label: "Ciências", icone: "🔬", cor: "#3DDC84" },
  portugues: { label: "Português", icone: "✍️", cor: "#FF6B7A" },
};

// ─────────────────────────────────────────────────────────────
// DATAS NO FUSO DE SÃO PAULO (corrige o calendário deslocado)
// ─────────────────────────────────────────────────────────────
const fmtSP = (d) =>
  d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

function datasDaSemanaAtual() {
  // Constrói a data de hoje em SP sem ambiguidade de UTC
  const [y, m, dia] = fmtSP(new Date()).split("-").map(Number);
  const hojeLocal = new Date(y, m - 1, dia);
  const diaSemana = hojeLocal.getDay(); // 0=Dom
  const idxSegunda = diaSemana === 0 ? 6 : diaSemana - 1;
  const segunda = new Date(hojeLocal);
  segunda.setDate(hojeLocal.getDate() - idxSegunda);
  const dias = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(segunda);
    d.setDate(segunda.getDate() + i);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    dias.push(`${yy}-${mm}-${dd}`);
  }
  return { dias, idxHoje: idxSegunda };
}

// ─────────────────────────────────────────────────────────────
// CONQUISTAS — calculadas só com dados que JÁ existem no banco
// ─────────────────────────────────────────────────────────────
function gerarConquistas(progresso, totalFeitas, missoesPorDisc) {
  const dias = sequenciaAtual(progresso);
  const recorde = progresso?.recordeDias || 0;
  const media = progresso?.mediaGeral || 0;
  const melhorNota = progresso?.melhorNota || 0;
  const discComMissao = Object.keys(DISC).filter((d) =>
    (missoesPorDisc[d] || []).some((m) => m.feita),
  ).length;

  return [
    {
      id: "m1",
      emoji: "🚀",
      nome: "Decolagem",
      desc: "1ª missão concluída",
      ok: totalFeitas >= 1,
      req: "Complete sua 1ª missão",
    },
    {
      id: "m5",
      emoji: "⭐",
      nome: "Constelação",
      desc: "5 missões",
      ok: totalFeitas >= 5,
      req: "Complete 5 missões",
    },
    {
      id: "m10",
      emoji: "🌟",
      nome: "Supernova",
      desc: "10 missões",
      ok: totalFeitas >= 10,
      req: "Complete 10 missões",
    },
    {
      id: "m25",
      emoji: "🏅",
      nome: "Maratonista",
      desc: "25 missões",
      ok: totalFeitas >= 25,
      req: "Complete 25 missões",
    },
    {
      id: "m50",
      emoji: "🏆",
      nome: "Campeão",
      desc: "50 missões",
      ok: totalFeitas >= 50,
      req: "Complete 50 missões",
    },
    {
      id: "d3",
      emoji: "🔥",
      nome: "Chama Acesa",
      desc: "3 dias seguidos",
      ok: dias >= 3 || recorde >= 3,
      req: "Estude 3 dias seguidos",
    },
    {
      id: "d7",
      emoji: "🔥",
      nome: "Semana de Fogo",
      desc: "7 dias seguidos",
      ok: dias >= 7 || recorde >= 7,
      req: "Estude 7 dias seguidos",
    },
    {
      id: "d14",
      emoji: "💎",
      nome: "Imparável",
      desc: "14 dias seguidos",
      ok: dias >= 14 || recorde >= 14,
      req: "Estude 14 dias seguidos",
    },
    {
      id: "n80",
      emoji: "🎯",
      nome: "Precisão",
      desc: "Média ≥ 80%",
      ok: media >= 80 && totalFeitas > 0,
      req: "Alcance média de 80%",
    },
    {
      id: "n100",
      emoji: "💯",
      nome: "Nota Máxima",
      desc: "100% em uma missão",
      ok: melhorNota >= 100,
      req: "Tire 100% em uma missão",
    },
    {
      id: "disc5",
      emoji: "🗺️",
      nome: "Desbravador",
      desc: "Todas as 5 matérias",
      ok: discComMissao >= 5,
      req: "Faça missões nas 5 matérias",
    },
  ];
}

// ─────────────────────────────────────────────────────────────
// MENSAGENS MOTIVACIONAIS ROTATIVAS — tom de mentalidade de
// crescimento: elogia esforço e estratégia, nunca rotula.
// ─────────────────────────────────────────────────────────────
function gerarMensagens(progresso, missoesPorDisc, nome) {
  const total = Object.values(missoesPorDisc)
    .flat()
    .filter((m) => m.feita).length;
  const dias = sequenciaAtual(progresso);
  const media = progresso?.mediaGeral || 0;
  const recorde = progresso?.recordeDias || 0;

  const qtds = Object.keys(DISC).map((d) => ({
    id: d,
    n: (missoesPorDisc[d] || []).filter((m) => m.feita).length,
  }));
  const forte = qtds.reduce((a, b) => (b.n > a.n ? b : a), qtds[0]);
  const fraca = qtds.reduce((a, b) => (b.n < a.n ? b : a), qtds[0]);

  const msgs = [];

  if (total === 0) {
    return [
      {
        emoji: "🌱",
        texto: `${nome}, toda grande jornada começa com um único passo. Sua primeira missão está esperando!`,
      },
      {
        emoji: "🧭",
        texto: `Sabia que seu cérebro cria novas conexões cada vez que você aprende algo? Vamos começar a construir!`,
      },
    ];
  }

  // Voltou depois de 2+ dias sem concluir missão
  if ((diasDesdeUltimoEstudo(progresso) ?? 0) >= 2)
    msgs.push({
      emoji: "👋",
      texto: `Que bom te ver de novo, ${nome}! Vamos retomar com uma missão rápida?`,
    });

  msgs.push({
    emoji: "⚡",
    texto: `${nome}, você já completou ${total} ${total === 1 ? "missão" : "missões"}. Cada uma delas é um passo a mais no que você sabe!`,
  });

  if (dias >= 2)
    msgs.push({
      emoji: "🔥",
      texto: `${dias} dias seguidos! A constância vale mais que a pressa. Quem estuda um pouco todo dia chega mais longe que quem estuda muito de vez em quando.`,
    });
  else
    msgs.push({
      emoji: "🌅",
      texto: `Que tal voltar amanhã também? Sequências de dias são o segredo dos grandes estudantes — comece a sua hoje.`,
    });

  if (media >= 80)
    msgs.push({
      emoji: "🎯",
      texto: `Média de ${media}%! Isso mostra que você não está só fazendo — está entendendo. Continue revisando o que erra, é assim que se chega ao topo.`,
    });
  else if (media > 0)
    msgs.push({
      emoji: "💪",
      texto: `Errar faz parte do treino, ${nome}. Cada erro mostra exatamente onde focar. Refazer uma missão é jogada de mestre, não de quem desistiu.`,
    });

  if (forte && forte.n > 0)
    msgs.push({
      emoji: DISC[forte.id].icone,
      texto: `${DISC[forte.id].label} é a sua força! Que tal usar essa confiança para encarar um desafio novo hoje?`,
    });

  if (fraca && fraca.n < forte.n)
    msgs.push({
      emoji: DISC[fraca.id].icone,
      texto: `${DISC[fraca.id].label} ainda é território pouco explorado. Os melhores exploradores vão onde poucos foram. Topa desbravar?`,
    });

  if (recorde > 0 && dias < recorde)
    msgs.push({
      emoji: "🏆",
      texto: `Seu recorde é ${recorde} ${recorde === 1 ? "dia seguido" : "dias seguidos"}. Você já provou que consegue — agora é só repetir a fórmula!`,
    });

  msgs.push({
    emoji: "🧠",
    texto: `Conselho de mestre: explicar o que você aprendeu para alguém da família fixa o conhecimento 2x mais. Experimenta!`,
  });

  return msgs;
}

// ─────────────────────────────────────────────────────────────
// RADAR (mantido do original)
// ─────────────────────────────────────────────────────────────
function RadarHabilidades({ missoesPorDisc, c, e }) {
  const ids = ["historia", "geografia", "matematica", "ciencias", "portugues"];
  const labels = [
    "História",
    "Geografia",
    "Matemática",
    "Ciências",
    "Português",
  ];
  const cores = e ? ["#E8C39A", "#7FD1C0", "#C4B5FD", "#6EE7A8", "#FCA5A5"] : ["#9A6206", "#0B7A6E", "#6D28D9", "#0B7A43", "#C81E3A"];

  const qtds = ids.map(
    (d) => (missoesPorDisc[d] || []).filter((m) => m.feita).length,
  );
  const max = Math.max(...qtds, 1);
  const cx = 150,
    cy = 140,
    raio = 100;
  const angulos = ids.map((_, i) => (Math.PI * 2 * i) / 5 - Math.PI / 2);

  const pontosValor = angulos
    .map((a, i) => {
      const r = Math.max(12, (qtds[i] / max) * raio);
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    })
    .join(" ");

  const melhorIdx = qtds.indexOf(Math.max(...qtds));
  const melhorDisc = qtds[melhorIdx] > 0 ? labels[melhorIdx] : null;

  return (
    <div
      style={{
        background: c.card,
        border: `1.5px solid ${c.borda}`,
        borderRadius: 16,
        padding: 16,
        textAlign: "center",
      }}
    >
      <svg
        viewBox="-24 -6 348 292"
        width="100%"
        style={{ maxWidth: 300, margin: "0 auto" }}
      >
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <polygon
            key={f}
            points={angulos
              .map(
                (a) =>
                  `${cx + raio * f * Math.cos(a)},${cy + raio * f * Math.sin(a)}`,
              )
              .join(" ")}
            fill="none"
            stroke={e ? "#2D3D50" : "#E2E8F0"}
            strokeWidth="0.5"
          />
        ))}
        {angulos.map((a, i) => (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={cx + raio * Math.cos(a)}
            y2={cy + raio * Math.sin(a)}
            stroke={e ? "#2D3D50" : "#E2E8F0"}
            strokeWidth="0.5"
          />
        ))}
        <polygon
          points={pontosValor}
          fill={e ? "rgba(0,212,170,0.15)" : "rgba(15,110,86,0.12)"}
          stroke="#0F6E56"
          strokeWidth="2"
          style={{ animation: "edu-surgir 0.8s ease" }}
        />
        {angulos.map((a, i) => {
          const r = Math.max(12, (qtds[i] / max) * raio);
          return (
            <circle
              key={i}
              cx={cx + r * Math.cos(a)}
              cy={cy + r * Math.sin(a)}
              r="4"
              fill={cores[i]}
              stroke="#fff"
              strokeWidth="1.5"
            />
          );
        })}
        {angulos.map((a, i) => (
          <text
            key={i}
            x={cx + (raio + 28) * Math.cos(a)}
            y={cy + (raio + 28) * Math.sin(a)}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={cores[i]}
            fontSize="10"
            fontWeight="700"
            fontFamily="Nunito, sans-serif"
          >
            {labels[i]}
          </text>
        ))}
      </svg>
      {melhorDisc ? (
        <p
          style={{
            fontSize: "0.82rem",
            color: e ? "#5DCAA5" : "#0B5C4B",
            fontWeight: 700,
            margin: "4px 0 0",
          }}
        >
          Sua força é {melhorDisc}
        </p>
      ) : (
        <p
          style={{ fontSize: "0.82rem", color: c.textoSub, margin: "4px 0 0" }}
        >
          Faça missões para revelar seu radar
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// PÁGINA
// ─────────────────────────────────────────────────────────────
export default function ConquistasPage() {
  const navigate = useNavigate();
  const { tema, alternarTema } = useTema();
  const e = tema === "escuro";

  const c = {
    bg: e ? "#0D141C" : "#F0F4F8",
    card: e ? "#1A2633" : "#FFFFFF",
    texto: e ? "#E2E8F0" : "#1E293B",
    textoSub: e ? "#94A3B8" : "#64748B",
    borda: e ? "#2D3D50" : "#E2E8F0",
    verde: "#0F6E56",
  };

  const [progresso, setProgresso] = useState(null);
  const [missoesPorDisc, setMissoes] = useState({});
  const [crianca, setCrianca] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [tentativaCarga, setTentativaCarga] = useState(0);
  const [msgIdx, setMsgIdx] = useState(0);
  const [exp, setExp] = useState({
    conquistas: true,
    consistencia: false,
    missoes: false,
    semana: true,
  });
  const tog = (k) => setExp((p) => ({ ...p, [k]: !p[k] }));

  const codigoAcesso = localStorage.getItem("eduplay_codigo_acesso");

  useEffect(() => {
    if (!codigoAcesso) {
      setCarregando(false);
      return;
    }
    setErroCarga(false);
    Promise.all([
      getProgresso(codigoAcesso),
      getTodasMissoes(codigoAcesso),
      getCrianca(codigoAcesso),
    ])
      .then(([prog, miss, cri]) => {
        setProgresso(prog);
        setMissoes(miss || {});
        setCrianca(cri);
      })
      .catch((err) => { console.error("Erro:", err); setErroCarga(true); })
      .finally(() => setCarregando(false));
  }, [codigoAcesso, tentativaCarga]);

  // Rotação das mensagens motivacionais (a cada 7s)
  const nome = crianca?.nome?.split(" ")[0] || "Agente";
  const mensagens = gerarMensagens(progresso, missoesPorDisc, nome);
  useEffect(() => {
    if (mensagens.length <= 1) return;
    const t = setInterval(
      () => setMsgIdx((i) => (i + 1) % mensagens.length),
      7000,
    );
    return () => clearInterval(t);
  }, [mensagens.length]);

  if (carregando) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ fontSize: "2rem", animation: "spin 1s linear infinite" }}>
          🏆
        </div>
        <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  const serie = crianca ? serieEfetiva(crianca) : "6ano";
  const serieNum = parseInt(serie.replace("ano", "")) || 6;
  const totalFeitas = Object.values(missoesPorDisc)
    .flat()
    .filter((m) => m.feita).length;
  const nivelInfo = calcularNivel(totalFeitas);
  const tit = tituloDoNivel(nivelInfo.nivel);
  const dias = sequenciaAtual(progresso);
  const diasAtivos = progresso?.diasAtivos || [];
  const media = progresso?.mediaGeral || 0;
  const conquistas = gerarConquistas(progresso, totalFeitas, missoesPorDisc);
  const desbloqueadas = conquistas.filter((cq) => cq.ok).length;
  const msg = mensagens[msgIdx % mensagens.length];
  const { dias: semanaDias, idxHoje } = datasDaSemanaAtual();
  // Dias anteriores da semana com missão pendente (aparecem com ☆ na faixa da semana)
  const diasIncompletos = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].filter(
    (_, i) => i !== idxHoje && statusDiaSP(missoesPorDisc, semanaDias[i], diasAtivos) === "incompleto",
  );

  // Próximo desafio: disciplina menos explorada, como convite
  const qtdsDisc = Object.keys(DISC).map((d) => ({
    id: d,
    n: (missoesPorDisc[d] || []).filter((m) => m.feita).length,
  }));
  const desafio = qtdsDisc.reduce((a, b) => (b.n < a.n ? b : a), qtdsDisc[0]);

  const SecHeader = ({ titulo, chave }) => (
    <button
      type="button"
      onClick={() => tog(chave)}
      aria-expanded={!!exp[chave]}
      style={{
        width: "100%",
        minHeight: 48,
        boxSizing: "border-box",
        padding: "14px 16px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8,
        cursor: "pointer",
        background: "transparent",
        border: "none",
        fontFamily: "'Nunito', sans-serif",
        textAlign: "left",
        borderBottom: exp[chave] ? `0.5px solid ${c.borda}` : "none",
      }}
    >
      <span style={{ fontSize: "0.88rem", fontWeight: 700, color: c.texto, minWidth: 0, overflowWrap: "anywhere" }}>
        {titulo}
      </span>
      <span
        style={{
          fontSize: 18,
          color: c.textoSub,
          transition: "transform .3s",
          display: "inline-block",
          transform: exp[chave] ? "rotate(90deg)" : "rotate(0deg)",
        }}
      >
        ›
      </span>
    </button>
  );

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: c.bg,
        fontFamily: "'Nunito', sans-serif",
        paddingBottom: 90,
      }}
    >
      {/* HEADER */}
      <div style={{ background: "linear-gradient(135deg,#0F6E56 0%,#13A07C 60%,#1FC1B0 100%)", padding: "18px 20px", borderRadius: "0 0 26px 26px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 9,
                background: "rgba(255,255,255,0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1rem",
              }}
            >
              🏆
            </div>
            <span
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1rem",
                fontWeight: 600,
                color: "#E1F5EE",
              }}
            >
              Conquistas
            </span>
          </div>
          <button
            onClick={alternarTema}
            aria-label={e ? "Usar tema claro" : "Usar tema escuro"}
            style={{
              background: "rgba(255,255,255,0.12)",
              border: "none",
              borderRadius: 9,
              width: 44,
              height: 44,
              cursor: "pointer",
              fontSize: "0.95rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {e ? "☀️" : "🌙"}
          </button>
        </div>
      </div>

      <main
        style={{
          padding: "16px",
          maxWidth: 480,
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {erroCarga && (
          <div role="alert" style={{ background: "#F59E0B18", border: "2px solid #F59E0B", borderRadius: 16, padding: "16px", textAlign: "center", marginBottom: 14 }}>
            <p style={{ margin: "0 0 10px", fontSize: "0.88rem", fontWeight: 700, color: c.texto, lineHeight: 1.5 }}>
              ⚠️ Não consegui carregar suas conquistas agora. Seu progresso continua guardado — confira a internet e tente de novo.
            </p>
            <button onClick={() => { setCarregando(true); setTentativaCarga((v) => v + 1); }} style={{ padding: "11px 18px", borderRadius: 12, border: "none", background: "#F59E0B", color: "#1E293B", fontWeight: 900, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
              Tentar de novo
            </button>
          </div>
        )}
        {/* CARD AGENTE */}
        <div
          style={{
            background: "linear-gradient(135deg,#085041 0%,#0F6E56 55%,#5B3FD1 100%)",
            borderRadius: 22,
            padding: 20,
            position: "relative",
            overflow: "hidden",
            boxSizing: "border-box",
            animation: "edu-surgir 0.5s ease",
          }}
        >
          <div
            style={{
              position: "absolute",
              bottom: -30,
              right: -30,
              width: 130,
              height: 130,
              background: "rgba(255,255,255,.04)",
              borderRadius: "50%",
            }}
          />
          <span
            style={{
              position: "absolute",
              top: 14,
              right: 16,
              fontSize: "1.6rem",
              animation: "edu-flutuar 3s ease-in-out infinite",
            }}
          >
            {tit.emoji}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <AvatarCrianca fotoUrl={crianca?.fotoUrl} avatar={crianca?.avatar} nome={nome} tamanho={54} />
            <p
              style={{
                fontSize: "0.72rem",
                letterSpacing: 1.2,
                color: "#9FE1CB",
                margin: 0,
                textTransform: "uppercase",
                minWidth: 0,
                lineHeight: 1.45,
                overflowWrap: "anywhere",
              }}
            >
              Agente {tit.titulo}
            </p>
          </div>
          <p
            style={{
              fontSize: "1.3rem",
              fontWeight: 800,
              color: "#E1F5EE",
              margin: "0 0 2px",
              paddingRight: 44,
              overflowWrap: "anywhere",
              fontFamily: "'Fredoka', sans-serif",
            }}
          >
            {nome}
          </p>
          <p
            style={{
              fontSize: "0.82rem",
              color: "#9FE1CB",
              margin: "0 0 14px",
            }}
          >
            Nível {nivelInfo.nivel} · {serieNum}º Ano ·{" "}
            <span style={{ color: "#FFD700", fontWeight: 800 }}>⚡ {totalFeitas * 10 + (progresso?.xpBonusTotal || 0)} XP</span>
          </p>
          <div
            style={{
              background: "rgba(255,255,255,.08)",
              borderRadius: 10,
              padding: "10px 14px",
            }}
          >
            <div
              style={{
                height: 10,
                background: "rgba(255,255,255,.15)",
                borderRadius: 5,
                overflow: "hidden",
                marginBottom: 5,
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${nivelInfo.pct}%`,
                  background: "linear-gradient(90deg,#5DCAA5,#FFD700)",
                  borderRadius: 3,
                  transition: "width 1s ease",
                  backgroundSize: "200% 100%",
                  animation: "edu-brilho 2.5s linear infinite",
                }}
              />
            </div>
            <p
              style={{
                fontSize: "0.7rem",
                color: "#9FE1CB",
                margin: 0,
                textAlign: "right",
              }}
            >
              {Math.max(0, nivelInfo.prox - totalFeitas)}{" "}
              {nivelInfo.prox - totalFeitas === 1 ? "missão" : "missões"} para o
              nível {nivelInfo.nivel + 1}
            </p>
          </div>
        </div>

        {/* MENSAGEM MOTIVACIONAL ROTATIVA */}
        <div
          key={msgIdx}
          style={{
            background: c.card,
            border: `1.5px solid ${c.borda}`,
            borderRadius: 16,
            padding: "16px 18px",
            display: "flex",
            gap: 12,
            alignItems: "flex-start",
            animation: "edu-surgir 0.5s ease",
          }}
        >
          <span
            style={{
              fontSize: "1.8rem",
              flexShrink: 0,
              animation: "edu-flutuar 3s ease-in-out infinite",
            }}
          >
            {msg.emoji}
          </span>
          <div style={{ flex: 1 }}>
            <p
              style={{
                fontSize: "0.85rem",
                color: c.texto,
                lineHeight: 1.7,
                margin: 0,
              }}
            >
              {msg.texto}
            </p>
            {mensagens.length > 1 && (
              <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
                {mensagens.map((_, i) => (
                  <div
                    key={i}
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background:
                        i === msgIdx % mensagens.length ? "#0F6E56" : c.borda,
                      transition: "background 0.3s",
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* TRILHA DO SABER */}
        <TrilhaDoSaber
          mundos={montarMundos(missoesPorDisc)}
          nivelInfo={nivelInfo}
          totalFeitas={totalFeitas}
          diasSeguidos={dias}
          crianca={crianca}
          nome={nome}
          serie={serie}
          c={c}
          e={e}
          onAbrirMateria={(id) => navigate(`/${id}`)}
        />

        {/* RADAR */}
        <RadarHabilidades missoesPorDisc={missoesPorDisc} c={c} e={e} />

        {/* PRÓXIMO DESAFIO */}
        {totalFeitas > 0 && desafio && (
          <div
            style={{
              background: e ? "#2A2410" : "#FFFBEB",
              border: `1.5px dashed ${e ? "#FFD70066" : "#FFD700"}`,
              borderRadius: 16,
              padding: "14px 16px",
              display: "flex",
              gap: 12,
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontSize: "1.6rem",
                animation: "edu-pulso-suave 2s ease-in-out infinite",
              }}
            >
              {DISC[desafio.id].icone}
            </span>
            <div>
              <p
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  color: c.texto,
                  margin: "0 0 2px",
                }}
              >
                Seu próximo desafio
              </p>
              <p
                style={{
                  fontSize: "0.75rem",
                  color: c.textoSub,
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                {DISC[desafio.id].label} está esperando você desbravar. Grandes
                exploradores vão onde poucos foram! 🚀
              </p>
            </div>
          </div>
        )}

        {/* STATS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3,1fr)",
            gap: 8,
          }}
        >
          {[
            { emoji: "🔥", num: dias, label: dias === 1 ? "dia seguido" : "dias seguidos", cor: "#FF8A3D", apagado: dias === 0 },
            { emoji: "🎯", num: totalFeitas, label: totalFeitas === 1 ? "missão feita" : "missões feitas", cor: "#9B7BFF" },
            {
              emoji: "⭐",
              num: totalFeitas > 0 ? `${media}%` : "--",
              label: "média geral",
              cor: "#F5A623",
            },
          ].map((s, i) => (
            <div
              key={i}
              style={{
                background: c.card,
                border: `1.5px solid ${s.cor}66`,
                borderRadius: 18,
                padding: "12px 8px",
                textAlign: "center",
                animation: `edu-surgir 0.5s ease ${i * 0.12}s backwards`,
              }}
            >
              <div
                style={{
                  fontSize: 24,
                  marginBottom: 4,
                  filter: s.apagado ? "grayscale(1) opacity(0.5)" : "none",
                  animation: i === 0 && !s.apagado ? "edu-pulso-suave 1.6s ease-in-out infinite" : "none",
                }}
              >
                {s.emoji}
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: e ? s.cor : c.texto }}>
                {s.num}
              </div>
              <div
                style={{
                  fontSize: "0.72rem",
                  color: c.textoSub,
                  marginTop: 2,
                  lineHeight: 1.3,
                }}
              >
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* SECAO: MURAL DE CONQUISTAS */}
        <div
          style={{
            background: c.card,
            border: `1.5px solid ${c.borda}`,
            borderRadius: 16,
            overflow: "hidden",
          }}
        >
          <SecHeader
            titulo={`🏅 Mural de Conquistas · ${desbloqueadas}/${conquistas.length}`}
            chave="conquistas"
          />
          <div style={{ height: 8, background: c.borda, borderRadius: 4, overflow: "hidden", margin: "10px 16px 0" }}>
            <div
              style={{
                height: "100%",
                width: `${Math.round((desbloqueadas / conquistas.length) * 100)}%`,
                background: "linear-gradient(90deg,#3DDC84,#FFD700)",
                borderRadius: 4,
                transition: "width 1s ease",
              }}
            />
          </div>
          {exp.conquistas && (
            <div
              style={{
                padding: "12px 16px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))",
                gap: 8,
              }}
            >
              {conquistas.map((cq, i) => (
                <div
                  key={cq.id}
                  title={cq.ok ? cq.desc : cq.req}
                  style={{
                    background: cq.ok ? (e ? "#0F6E5622" : "#E1F5EE") : c.bg,
                    border: `1.5px solid ${cq.ok ? "#3DDC84" : c.borda}`,
                    borderRadius: 18,
                    padding: "12px 6px",
                    textAlign: "center",
                    opacity: cq.ok ? 1 : 0.82,
                    boxShadow: cq.ok ? "0 0 14px #3DDC8444" : "none",
                    animation: cq.ok
                      ? `edu-pop 0.4s ease ${i * 0.05}s backwards`
                      : "none",
                  }}
                >
                  <div
                    style={{
                      fontSize: "1.8rem",
                      marginBottom: 4,
                      filter: cq.ok ? "none" : "grayscale(1)",
                      animation: cq.ok ? `edu-flutuar 3s ease-in-out ${i * 0.2}s infinite` : "none",
                    }}
                  >
                    {cq.ok ? cq.emoji : "🔒"}
                  </div>
                  <div
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      color: c.texto,
                      marginBottom: 2,
                    }}
                  >
                    {cq.nome}
                  </div>
                  <div
                    style={{
                      fontSize: "0.72rem",
                      color: cq.ok ? (e ? "#5DCAA5" : "#0B5C4B") : c.textoSub,
                      lineHeight: 1.3,
                    }}
                  >
                    {cq.ok ? cq.desc : cq.req}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SECAO: CONSISTENCIA */}
        <div
          style={{
            background: c.card,
            border: `1.5px solid ${c.borda}`,
            borderRadius: 16,
            overflow: "hidden",
          }}
        >
          <SecHeader
            titulo={`Consistência · ${diasAtivos.length} ${diasAtivos.length === 1 ? "dia ativo" : "dias ativos"}`}
            chave="consistencia"
          />
          {exp.consistencia && (
            <div style={{ padding: "12px 16px" }}>
              <p
                style={{
                  fontSize: "0.78rem",
                  color: c.textoSub,
                  margin: "0 0 8px",
                }}
              >
                {dias > 0
                  ? `Você está em ${dias} ${dias === 1 ? "dia" : "dias"} seguidos de estudo.`
                  : "Comece uma sequência de dias de estudo!"}{" "}
                {progresso?.recordeDias > 0 &&
                  `Seu recorde é ${progresso.recordeDias} ${progresso.recordeDias === 1 ? "dia" : "dias"}.`}
              </p>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {diasAtivos.slice(-14).map((d, i) => (
                  <div
                    key={i}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      background: "#0F6E56",
                      color: "#E1F5EE",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      animation: `edu-pop 0.3s ease ${i * 0.04}s backwards`,
                    }}
                  >
                    ✓
                  </div>
                ))}
                {diasAtivos.length === 0 && (
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: c.textoSub,
                      margin: 0,
                    }}
                  >
                    Nenhum dia ativo ainda.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SECAO: MISSOES POR DISCIPLINA */}
        <div
          style={{
            background: c.card,
            border: `1.5px solid ${c.borda}`,
            borderRadius: 16,
            overflow: "hidden",
          }}
        >
          <SecHeader
            titulo={`Missões · ${totalFeitas} ${totalFeitas === 1 ? "concluída" : "concluídas"}`}
            chave="missoes"
          />
          {exp.missoes && (
            <div style={{ padding: "12px 16px" }}>
              {Object.entries(DISC).map(([id, info]) => {
                const feitas = (missoesPorDisc[id] || []).filter(
                  (m) => m.feita,
                ).length;
                const total = (missoesPorDisc[id] || []).length;
                return (
                  <div
                    key={id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ fontSize: "1.2rem" }}>{info.icone}</span>
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 3,
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            color: c.texto,
                          }}
                        >
                          {info.label}
                        </span>
                        <span
                          style={{ fontSize: "0.72rem", color: c.textoSub }}
                        >
                          {feitas} {feitas === 1 ? "feita" : "feitas"}
                        </span>
                      </div>
                      <div
                        style={{
                          height: 4,
                          background: c.borda,
                          borderRadius: 2,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            width:
                              total > 0
                                ? `${Math.round((feitas / total) * 100)}%`
                                : "0%",
                            background: info.cor,
                            borderRadius: 2,
                            transition: "width 0.5s",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* SECAO: ESTA SEMANA — corrigida para fuso de SP e semana corrente */}
        <div
          style={{
            background: c.card,
            border: `1.5px solid ${c.borda}`,
            borderRadius: 16,
            overflow: "hidden",
          }}
        >
          <SecHeader titulo="Esta semana" chave="semana" />
          {exp.semana && (
            <div style={{ padding: "12px 16px" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7,1fr)",
                  gap: 4,
                  marginBottom: 10,
                }}
              >
                {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(
                  (dia, i) => {
                    const isHoje = i === idxHoje;
                    // ✓ só quando todas as missões do dia foram concluídas; ☆ se ficou alguma pendente
                    const statusDia = statusDiaSP(missoesPorDisc, semanaDias[i], diasAtivos);
                    const feito = statusDia === "completo";
                    const incompleto = statusDia === "incompleto";
                    return (
                      <div key={i} style={{ textAlign: "center" }}>
                        <div
                          style={{
                            fontSize: "0.72rem",
                            color: c.textoSub,
                            marginBottom: 4,
                          }}
                        >
                          {dia}
                        </div>
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: "50%",
                            margin: "0 auto",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "0.7rem",
                            // Chama só acende em dia com missão concluída
                            background: feito
                              ? isHoje
                                ? "#FFD700"
                                : "#0F6E56"
                              : incompleto
                                ? e ? "#3A2E10" : "#FFF4D6"
                                : c.borda,
                            border: isHoje && !feito
                              ? "2px dashed #FFD700"
                              : incompleto
                                ? "2px solid #F5A623"
                                : "none",
                            boxSizing: "border-box",
                            color: feito
                              ? isHoje
                                ? "#633806"
                                : "#E1F5EE"
                              : incompleto
                                ? "#B26A00"
                                : c.textoSub,
                            animation: isHoje && feito
                              ? "edu-pulso-suave 2s ease-in-out infinite"
                              : "none",
                          }}
                        >
                          {feito ? (isHoje ? "🔥" : "✓") : incompleto ? "☆" : "—"}
                        </div>
                      </div>
                    );
                  },
                )}
              </div>
              {diasIncompletos.length > 0 && (
                <p
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: e ? "#F5A623" : "#B26A00",
                    margin: "0 0 10px",
                    textAlign: "center",
                    lineHeight: 1.4,
                  }}
                >
                  ☆ Faltaram missões em {diasIncompletos.join(", ")}. Termine as pendentes para completar o dia! 💪
                </p>
              )}
              {(dias > 0 || progresso?.recordeDias > 0) && (
                <p
                  style={{
                    fontSize: "0.78rem",
                    color: c.textoSub,
                    margin: 0,
                    textAlign: "center",
                  }}
                >
                  🏆 Recorde: {progresso?.recordeDias || dias} {(progresso?.recordeDias || dias) === 1 ? "dia seguido" : "dias seguidos"}.
                  Você está em {dias} agora. Consegue superar?
                </p>
              )}
            </div>
          )}
        </div>
      </main>
      <BottomNav />
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
        @keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        @keyframes edu-surgir{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes edu-pop{0%{opacity:0;transform:scale(0.6)}70%{transform:scale(1.08)}100%{opacity:1;transform:scale(1)}}
        @keyframes edu-pulso{0%,100%{transform:scale(1);opacity:0.6}50%{transform:scale(1.15);opacity:0.2}}
        @keyframes edu-pulso-suave{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
        @keyframes edu-flutuar{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
        @keyframes edu-brilho{0%{background-position:200% 0}100%{background-position:-200% 0}}
        @keyframes edu-trilha{to{stroke-dashoffset:0}}
      `}</style>
    </div>
  );
}
