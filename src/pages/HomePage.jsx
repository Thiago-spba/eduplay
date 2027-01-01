import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useTema } from "../context/ThemeContext";
import BottomNav from "../components/BottomNav";
import { signOut } from "firebase/auth";
import { garantirSessaoCrianca } from "../services/auth";
import {
  getTodasMissoes,
  getProgresso,
  verificarTrial,
getCrianca, getResponsavel,
  sequenciaAtual, diasDesdeUltimoEstudo, dataConclusaoSP, inicioSemanaSP, ehFimDeSemanaSP, ehFeriadoNacionalSP,
  statusDiaSP,
  xpBonusDaSemana, registrarPremioVisto} from "../services/db";
import ModalPremiacao from '../components/ModalPremiacao';
import { progressoConstancia, periodoBimestre, periodoAnterior, chaveCelebracao } from "../utils/premiacao";
import { ehDiaLetivoISO } from "../utils/datas";
import { httpsCallable } from "firebase/functions";
import { functions } from "../services/firebaseFunctions";
import FimDeSemana from '../components/FimDeSemana';
import DiagnosticoCrianca from '../components/DiagnosticoCrianca';
import DesafioRelampago, { escolherDesafio } from '../components/DesafioRelampago';
import AvatarCrianca from "../components/AvatarCrianca";
import { fraseDaAbertura } from "../utils/frases";
import { mensagemProximaMissao, mensagemSemMissao } from "../utils/modoMissoes";

// ── Utilitários ──
function obterSaudacao() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia,";
  if (h < 18) return "Boa tarde,";
  return "Boa noite,";
}

const fmtDataSPLocal = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

function obterDiasSemana(diasAtivos = []) {
  const nomes = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  // Datas no fuso de São Paulo (toISOString usa UTC e desloca o dia à noite)
  const fmtSP = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const hojeISO = fmtSP(new Date());
  const inicio = new Date(inicioSemanaSP() + "T12:00:00");
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    const iso = fmtSP(d);
    return {
      label: nomes[d.getDay()],
      iso,
      feito: diasAtivos.includes(iso),
      hoje: iso === hojeISO,
    };
  });
}

const DISCIPLINAS_META = {
  historia: { label: "História", icone: "📜", cor: "#F5A623" },
  geografia: { label: "Geografia", icone: "🗺️", cor: "#1FC1B0" },
  matematica: { label: "Matemática", icone: "📐", cor: "#9B7BFF" },
  ciencias: { label: "Ciências", icone: "🔬", cor: "#3DDC84" },
  portugues: { label: "Português", icone: "✍️", cor: "#FF6B7A" },
};

// Meta da semana usada na barra de XP (10 XP por missão)
const META_SEMANA = 5;
const XP_POR_MISSAO = 10;

const ORDEM_DISCIPLINAS = [
  "historia",
  "geografia",
  "matematica",
  "ciencias",
  "portugues",
];

// ── Componente principal ──
export default function HomePage({ playerName }) {
  const navigate = useNavigate();
  const { tema, alternarTema } = useTema();
  const e = tema === "escuro";

  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [tentativaCarga, setTentativaCarga] = useState(0);
  const [missoes, setMissoes] = useState({});
  const [progresso, setProgresso] = useState(null);
  const [diasSemana, setDiasSemana] = useState([]);
  const [premioConfig, setPremioConfig] = useState(null);
  const [perfilCrianca, setPerfilCrianca] = useState(null);
  // Frase educativa desta abertura (muda a cada abertura, sem repetir a anterior)
  const [frase] = useState(() => fraseDaAbertura());
  const [confirmarTroca, setConfirmarTroca] = useState(false);
  const [mostrarFesta, setMostrarFesta] = useState(false);
  const [periodoFesta, setPeriodoFesta] = useState(null);

  const c = {
    bg: e ? "#0D141C" : "#F0F4F8",
    card: e ? "#1A2633" : "#FFFFFF",
    texto: e ? "#E2E8F0" : "#1E293B",
    textoSub: e ? "#94A3B8" : "#64748B",
    borda: e ? "#2D3D50" : "#E2E8F0",
    verde: "#0F6E56",
    verdeClaro: "#E1F5EE",
    verdeSub: "#9FE1CB",
  };

  const codigoAcesso = localStorage.getItem("eduplay_codigo_acesso");
  const nomeExibido = (typeof playerName === "string" ? playerName : "").split(" ")[0] || "Agente";

  // ── Carrega dados do Firestore ──
  useEffect(() => {
    if (!codigoAcesso) {
      setCarregando(false);
      return;
    }
    const carregar = async () => {
      setErroCarga(false);
      try {
        // Garante autenticação anônima antes de qualquer leitura do Firestore
        await garantirSessaoCrianca().catch(() => {});

        // ── Portao de acesso: trial expirado redireciona para a tela de bloqueio ──
        try {
          const trial = await verificarTrial(codigoAcesso);
          if (!trial.ativo) {
            window.location.replace("/agente/" + codigoAcesso);
            return;
          }
        } catch (_) { /* falha de rede nao trava a home */ }

        const [missoesFB, progressoFB] = await Promise.all([
          getTodasMissoes(codigoAcesso),
          getProgresso(codigoAcesso),
        ]);

        // 1. PRIORIDADE: Renderiza as missões imediatamente, independente de falhas secundárias
        setMissoes(missoesFB);

        // 2. Premiação por constância: servidor calcula o combinado
        // individual/família sem expor progresso detalhado dos irmãos.
        try {
          const criancaFB = await getCrianca(codigoAcesso);
          if (criancaFB) setPerfilCrianca({ fotoUrl: criancaFB.fotoUrl, avatar: criancaFB.avatar, autoMissoes: criancaFB.autoMissoes, autoPausadaPorInatividade: criancaFB.autoPausadaPorInatividade, missoesPausadas: criancaFB.missoesPausadas, diagnosticoStatus: criancaFB.diagnostico?.status || null, feriasContinuarMissoes: criancaFB.feriasContinuarMissoes === true });
          try {
            const res = await httpsCallable(functions, "obterPremiacaoCrianca")({ codigoAcesso });
            if (res.data?.ativa) setPremioConfig(res.data);
          } catch (_) {
            // Fallback local pelo espelho do próprio perfil: mostra o
            // próprio progresso; festa da família só com confirmação
            // do servidor, para não celebrar sem todos terem atingido.
            const espelho = criancaFB?.premiacao;
            if (espelho?.ativa && espelho.texto) {
              const hojeISO = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
              const elegivel = (dia) => ehDiaLetivoISO(dia, {
                continuarNasFerias: criancaFB.feriasContinuarMissoes === true,
              });
              const atual = progressoConstancia({
                hojeISO, missoes: Object.values(missoesFB).flat(),
                diasAtivos: progressoFB?.diasAtivos || [], metaDias: espelho.metaDias,
                ehDiaElegivel: elegivel, vigenteDesde: espelho.vigenteDesde,
                diasSemOportunidade: criancaFB.premiacaoDiasSemOportunidade || [],
              });
              const anterior = progressoConstancia({
                hojeISO, periodo: periodoAnterior(periodoBimestre(hojeISO)),
                missoes: Object.values(missoesFB).flat(),
                diasAtivos: progressoFB?.diasAtivos || [], metaDias: espelho.metaDias,
                ehDiaElegivel: elegivel, vigenteDesde: espelho.vigenteDesde,
                diasSemOportunidade: criancaFB.premiacaoDiasSemOportunidade || [],
              });
              const vistos = progressoFB?.premioPeriodosVistos || [];
              let celebracao = null;
              if (espelho.modo === "individual") {
                for (const prog of [anterior, atual]) {
                  const chave = chaveCelebracao(
                    { modo: "individual" }, prog.periodo, codigoAcesso,
                  );
                  if (prog.celebracaoLiberada && !vistos.some((v) => String(v).includes(`-${prog.periodo.chave}`))) {
                    celebracao = { chave, periodo: prog.periodo };
                    break;
                  }
                }
              }
              setPremioConfig({
                ativa: true, modo: espelho.modo, texto: espelho.texto,
                imagemUrl: espelho.imagemUrl || null, metaDias: espelho.metaDias,
                atual, anterior, celebracao,
              });
            }
          }
        } catch (errSeguranca) {
          console.warn("Aviso: leitura do prêmio indisponível.", errSeguranca.message);
        }
        setProgresso(progressoFB);
        setDiasSemana(obterDiasSemana(Array.isArray(progressoFB?.diasAtivos) ? progressoFB.diasAtivos : []));
      } catch (err) {
        console.error("Erro ao carregar HomePage:", err);
        // Tela vazia sem explicação parece "sem missão": avisar e dar saída.
        setErroCarga(true);
        try {
          const prog = await getProgresso(codigoAcesso);
          setProgresso(prog);
          setDiasSemana(obterDiasSemana(Array.isArray(prog?.diasAtivos) ? prog.diasAtivos : []));
        } catch {
          /* silencia */
        }
      } finally {
        setCarregando(false);
      }
    };
    carregar();
  }, [codigoAcesso, tentativaCarga]);

  // ── Missão principal ──
  const missaoPrincipal = (() => {
    for (const id of ORDEM_DISCIPLINAS) {
      const lista = Array.isArray(missoes[id]) ? missoes[id] : [];
      const pendentes = lista.filter((m) => m && !m.feita);
      if (pendentes.length > 0)
        return { id, missao: pendentes[0], ...DISCIPLINAS_META[id] };
    }
    return null;
  })();

  // ── Outras disciplinas com missões pendentes ──
  // ── Demais missoes pendentes (todas, de todas as disciplinas) ──
  const missoesPendentesResto = ORDEM_DISCIPLINAS.flatMap((id) => {
    const lista = Array.isArray(missoes[id]) ? missoes[id] : [];
    return lista
      .filter((m) => m && !m.feita)
      .map((m) => ({ id, missao: m, ...DISCIPLINAS_META[id] }));
  });


  // ── Badges de esforço (só o que foi feito hoje / nesta semana) ──
  const diasSeguidos = sequenciaAtual(progresso);
  const diasSemEstudar = diasDesdeUltimoEstudo(progresso);
  const hojeSPData = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const segundaSP = inicioSemanaSP();
  const datasConclusao = Object.values(missoes).flat().map(dataConclusaoSP).filter(Boolean);
  const feitasHoje = datasConclusao.filter((d) => d === hojeSPData).length;
  const feitasSemana = datasConclusao.filter((d) => d >= segundaSP).length;
  // Sábado e domingo: sem missões, só o convite para descansar
  const fimDeSemana = ehFimDeSemanaSP();
  // Feriado nacional: o desafio aparece como opcional (pular não quebra a sequência)
  const feriado = !fimDeSemana && ehFeriadoNacionalSP();
  // Dia só fica completo quando não sobra nenhuma missão pendente
  const restamHoje = fimDeSemana ? 0 : missoesPendentesResto.length;
  // Dias anteriores da semana que ficaram com missão pendente (aparecem com ☆ na faixa da semana)
  const diasIncompletos = diasSemana
    .filter((d) => !d.hoje && statusDiaSP(missoes, d.iso, Array.isArray(progresso?.diasAtivos) ? progresso.diasAtivos : []) === "incompleto")
    .map((d) => d.label);
  // Pendentes de dias anteriores: ficam no topo da lista, com selo "Ficou pendente de ontem"
  const ehAtrasada = (m) => typeof m?.data === "string" && m.data < hojeSPData;
  const ontemSPData = (() => {
    const d = new Date(hojeSPData + "T12:00:00");
    d.setDate(d.getDate() - 1);
    return fmtDataSPLocal(d);
  })();
  const rotuloAtraso = (iso) => (iso === ontemSPData ? "de ontem" : `de ${iso.slice(8, 10)}/${iso.slice(5, 7)}`);
  const pendentesLista = [...missoesPendentesResto].sort(
    (a, b) => Number(ehAtrasada(b.missao)) - Number(ehAtrasada(a.missao)),
  );
  // Voltou depois de 2+ dias úteis sem concluir missão e ainda não fez nenhuma hoje
  const voltouDepoisDeDias = !fimDeSemana && diasSemEstudar !== null && diasSemEstudar >= 2 && feitasHoje === 0;
  // Desafio relâmpago: 1 pergunta de uma missão de dia anterior (só em dia útil)
  const desafioDoDia = !fimDeSemana ? escolherDesafio(Object.values(missoes).flat(), hojeSPData) : null;
  const desafioFeitoHoje = !!progresso?.desafios?.[hojeSPData];
  const badges = [];
  if (feitasHoje > 0)
    badges.push({ icone: "✅", label: `${feitasHoje} ${feitasHoje === 1 ? "missão" : "missões"} hoje` });
  if (feitasSemana > 0)
    badges.push({ icone: "📅", label: `${feitasSemana} nesta semana` });
  if (diasSeguidos >= 3)
    badges.push({ icone: "🔥", label: `${diasSeguidos} dias seguidos` });

  // ── Premiação por constância: festa uma vez por bimestre ──
  // O servidor confirma individual/família e registra a conquista.
  // O registro local inclui o código da criança: irmãos no mesmo
  // aparelho não escondem a festa um do outro.
  useEffect(() => {
    if (!premioConfig?.celebracao?.chave || mostrarFesta || !codigoAcesso) return;
    const chaveLocal = `${codigoAcesso}:${premioConfig.celebracao.chave}`;
    let vistosLocal = [];
    try { vistosLocal = JSON.parse(localStorage.getItem("premioPeriodosVistos") || "[]"); }
    catch { vistosLocal = []; }
    if (Array.isArray(vistosLocal) && vistosLocal.includes(chaveLocal)) return;
    if ((progresso?.premioPeriodosVistos || []).includes(premioConfig.celebracao.chave)) return;
    setPeriodoFesta(premioConfig.celebracao.chave);
    setMostrarFesta(true);
  }, [premioConfig, progresso, mostrarFesta, codigoAcesso]);

  const fecharFesta = () => {
    setMostrarFesta(false);
    if (!periodoFesta || !codigoAcesso) return;
    try {
      const vistos = JSON.parse(localStorage.getItem("premioPeriodosVistos") || "[]");
      const lista = Array.isArray(vistos) ? vistos : [];
      const chaveLocal = `${codigoAcesso}:${periodoFesta}`;
      if (!lista.includes(chaveLocal)) {
        localStorage.setItem("premioPeriodosVistos", JSON.stringify([...lista, chaveLocal].slice(-120)));
      }
    } catch { /* localStorage indisponível: fica o registro do servidor */ }
    httpsCallable(functions, "registrarPremioVistoServidor")({
      codigoAcesso, chave: periodoFesta,
    }).catch(() => registrarPremioVisto(codigoAcesso, periodoFesta).catch(() => {}));
    setPeriodoFesta(null);
  };

  // ── Trocar usuário ──
  // Confirmação dentro da própria tela: window.confirm é suprimido
  // silenciosamente em alguns navegadores embutidos (retorna false sem
  // mostrar nada) e o botão parecia morto, sem responder ao clique.
  const trocarUsuario = () => {
    localStorage.removeItem("eduplay_player_name");
    localStorage.removeItem("eduplay_codigo_acesso");
    window.location.replace("/");
  };

  // ── Loading ──
  if (carregando) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "'Nunito', sans-serif",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              background: c.verde,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 14px",
              fontSize: "1.6rem",
              animation: "pulsar 1.4s ease-in-out infinite",
            }}
          >
            🎮
          </div>
          <p
            style={{ color: c.textoSub, fontWeight: 700, fontSize: "0.88rem" }}
          >
            Carregando suas missões...
          </p>
        </div>
        <style>{`@keyframes pulsar{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}`}</style>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: c.bg,
        fontFamily: "'Nunito', sans-serif",
        paddingBottom: 90,
      }}
    >
      {/* ── HEADER VERDE ── */}
      <div style={{ background: "linear-gradient(135deg,#0F6E56 0%,#13A07C 60%,#1FC1B0 100%)", padding: "18px 20px 22px", borderRadius: "0 0 26px 26px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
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
              🎮
            </div>
            <span
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1rem",
                fontWeight: 600,
                color: "#E1F5EE",
              }}
            >
              EduPlay
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setConfirmarTroca(true)}
              style={{
                background: "rgba(255,255,255,0.12)",
                border: "none",
                borderRadius: 9,
                minHeight: 44,
                padding: "5px 12px",
                color: "#9FE1CB",
                fontSize: "0.72rem",
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "'Nunito', sans-serif",
              }}
            >
              Trocar usuário
            </button>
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

        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <AvatarCrianca fotoUrl={perfilCrianca?.fotoUrl} avatar={perfilCrianca?.avatar} nome={nomeExibido} tamanho={56} />
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: "0 0 2px", fontSize: "0.82rem", color: c.verdeSub }}>
              {obterSaudacao()}
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "1.6rem",
                fontWeight: 600,
                color: "#E1F5EE",
                fontFamily: "'Fredoka', sans-serif",
                overflowWrap: "anywhere",
              }}
            >
              {nomeExibido}!
            </p>
          </div>
        </div>
        {/* Frase educativa/motivacional — muda a cada abertura */}
        <div
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            background: "rgba(255,255,255,0.14)",
            border: "1px solid rgba(255,255,255,0.22)",
            borderRadius: 14,
            padding: "10px 12px",
            marginBottom: 14,
            boxSizing: "border-box",
          }}
        >
          <span style={{ fontSize: "1.15rem", lineHeight: 1.3, flexShrink: 0 }}>{frase.emoji}</span>
          <p style={{ margin: 0, fontSize: "0.8rem", lineHeight: 1.5, color: "#E1F5EE", fontWeight: 700 }}>
            {frase.texto}
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          {[
            {
              icone: "🔥",
              label: "sequência",
              valor: `${diasSeguidos} ${diasSeguidos === 1 ? "dia" : "dias"}`,
              aceso: diasSeguidos > 0,
            },
            {
              icone: "⚡",
              label: "XP da semana",
              // 10 XP por missão + bônus (acertar de primeira, boa explicação, desafio relâmpago)
              valor: `${feitasSemana * XP_POR_MISSAO + xpBonusDaSemana(progresso)} XP`,
              barra: Math.min(100, (feitasSemana / META_SEMANA) * 100),
              sub: `${Math.min(feitasSemana, META_SEMANA)}/${META_SEMANA} missões`,
            },
          ].map((p) => (
            <div
              key={p.label}
              style={{
                flex: 1,
                background: "rgba(255,255,255,0.16)",
                borderRadius: 16,
                padding: "10px 12px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  fontSize: "1.5rem",
                  filter: p.aceso === false ? "grayscale(1) opacity(0.5)" : "none",
                  animation: p.aceso ? "edu-chama 1.6s ease-in-out infinite" : "none",
                }}
              >
                {p.icone}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: "0.72rem",
                    color: c.verdeSub,
                    lineHeight: 1.2,
                  }}
                >
                  {p.label}
                </div>
                <div
                  style={{
                    fontSize: "1.05rem",
                    fontWeight: 600,
                    color: "#E1F5EE",
                    fontFamily: "'Fredoka', sans-serif",
                  }}
                >
                  {p.valor}
                </div>
                {p.barra !== undefined && (
                  <>
                    <div style={{ height: 7, background: "rgba(255,255,255,0.2)", borderRadius: 4, overflow: "hidden", marginTop: 4 }}>
                      <div style={{ height: "100%", width: `${p.barra}%`, background: "linear-gradient(90deg,#FFD700,#FF8A3D)", borderRadius: 4, transition: "width 1s ease" }} />
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#E1F5EE", marginTop: 3 }}>{p.sub}</div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── CONTEÚDO ── */}
      <main style={{ padding: "20px 16px", maxWidth: 600, margin: "0 auto" }}>
        {erroCarga && (
          <div role="alert" style={{ background: "#F59E0B18", border: "2px solid #F59E0B", borderRadius: 16, padding: "16px", textAlign: "center", marginBottom: 14 }}>
            <p style={{ margin: "0 0 10px", fontSize: "0.88rem", fontWeight: 700, color: c.texto, lineHeight: 1.5 }}>
              ⚠️ Não consegui carregar suas missões agora. Elas continuam guardadas — confira a internet e tente de novo.
            </p>
            <button onClick={() => { setCarregando(true); setTentativaCarga((v) => v + 1); }} style={{ padding: "11px 18px", borderRadius: 12, border: "none", background: "#F59E0B", color: "#1E293B", fontWeight: 900, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
              Tentar de novo
            </button>
          </div>
        )}

        {codigoAcesso && ["pendente", "em_andamento"].includes(perfilCrianca?.diagnosticoStatus) && (
          <DiagnosticoCrianca
            c={c}
            codigoAcesso={codigoAcesso}
            continuarNasFerias={perfilCrianca?.feriasContinuarMissoes === true}
            onConcluir={() => setPerfilCrianca((p) => ({ ...p, diagnosticoStatus: "concluido" }))}
          />
        )}
        {desafioDoDia && codigoAcesso && (
          <DesafioRelampago
            key={desafioDoDia.missao.id}
            desafio={desafioDoDia}
            codigoAcesso={codigoAcesso}
            jaFeitoHoje={desafioFeitoHoje}
            opcional={feriado}
            c={c}
            onXp={(xp) =>
              setProgresso((p) => ({
                ...p,
                xpBonusLog: [...(p?.xpBonusLog || []), { data: hojeSPData, xp, motivo: "desafio" }],
              }))
            }
          />
        )}
        {voltouDepoisDeDias && (
          <div
            style={{
              background: c.card,
              borderRadius: 20,
              padding: "14px 16px",
              border: "2px solid #FFD70088",
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginBottom: 20,
              animation: "edu-pop 0.45s ease",
            }}
          >
            <span style={{ fontSize: "2.4rem", display: "inline-block", animation: "edu-acenar 1.8s ease-in-out infinite" }}>👋</span>
            <div style={{ flex: 1 }}>
              <p style={{ margin: "0 0 8px", fontSize: "0.9rem", fontWeight: 700, color: c.texto, lineHeight: 1.4 }}>
                Que bom te ver de novo! Vamos retomar com uma missão rápida?
              </p>
              <button
                onClick={() => navigate(missaoPrincipal ? `/${missaoPrincipal.id}` : "/mapa")}
                style={{ background: "linear-gradient(90deg,#FFD700,#FF8A3D)", color: "#3A2500", border: "none", borderRadius: 12, minHeight: 44, padding: "8px 16px", fontSize: "0.85rem", fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}
              >
                ▶ Bora!
              </button>
            </div>
          </div>
        )}
        <p
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            color: c.textoSub,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            margin: "0 0 10px",
          }}
        >
          {fimDeSemana ? "Hoje" : "Missão de hoje"}
        </p>

        {fimDeSemana ? (
          <FimDeSemana c={c} crianca={perfilCrianca} />
        ) : missaoPrincipal ? (
          <>
          {missoesPendentesResto.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              <style>{`details[open] .seta-home{transform:rotate(90deg)} summary::-webkit-details-marker{display:none}`}</style>
              {pendentesLista.map((item, idx) => (
                <details key={idx} style={{ background: c.card, borderRadius: 20, border: `1.5px solid ${item.cor}55`, borderLeft: `5px solid ${item.cor}`, overflow: "hidden", animation: `edu-surgir 0.4s ease ${idx * 0.06}s backwards` }}>
                  <summary style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer", listStyle: "none" }}>
                    <span className="seta-home" style={{ fontSize: "0.7rem", color: c.textoSub, transition: "transform 0.25s", flexShrink: 0 }}>▶</span>
                    <span style={{ fontSize: "1.3rem", flexShrink: 0 }}>{item.icone}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {ehAtrasada(item.missao) && (
                        <p style={{ fontSize: "0.7rem", fontWeight: 800, color: e ? "#F5A623" : "#B26A00", margin: "0 0 3px", lineHeight: 1.3 }}>
                          ⏳ Ficou pendente {rotuloAtraso(item.missao.data)}. Bora fechar? 💪
                        </p>
                      )}
                      <p style={{ fontSize: "0.7rem", fontWeight: 700, color: c.textoSub, margin: "0 0 2px" }}>
                        {item.label}
                        {item.missao?.tipoMissao === "revisao-sexta" ? " · 🔁 Revisão de sexta" : item.missao?.tipoMissao === "revisao-diagnostico" ? " · 🔁 Revisão" : ""}
                      </p>
                      <p style={{ fontSize: "0.85rem", fontWeight: 700, color: c.texto, margin: 0, lineHeight: 1.3 }}>
                        {item.missao?.titulo || `Missão de ${item.label}`}
                      </p>
                    </div>
                  </summary>
                  <div style={{ padding: "0 16px 14px 42px", display: "flex", flexDirection: "column", gap: 10 }}>
                    {item.missao?.perguntaCentral && (
                      <p style={{ fontSize: "0.78rem", color: c.textoSub, margin: 0, lineHeight: 1.5, fontStyle: "italic" }}>
                        "{item.missao.perguntaCentral}"
                      </p>
                    )}
                    <button
                      onClick={() => navigate(`/${item.id}`)}
                      style={{ alignSelf: "flex-end", background: item.cor, color: "#0D141C", border: "none", borderRadius: 14, minHeight: 44, padding: "9px 20px", fontSize: "0.9rem", fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxShadow: `0 4px 12px ${item.cor}55` }}
                    >
                      ▶ Jogar
                    </button>
                  </div>
                </details>
              ))}
            </div>
          )}
          </>
        ) : (
          <div
            style={{
              background: c.card,
              borderRadius: 20,
              padding: "24px",
              textAlign: "center",
              border: `1.5px dashed ${c.borda}`,
              marginBottom: 20,
            }}
          >
            <span style={{ fontSize: "4rem", display: "inline-block", animation: "edu-flutuar 3s ease-in-out infinite" }}>{feitasHoje > 0 ? "🏆" : "🦉"}</span>
            <p
              style={{
                color: feitasHoje > 0 ? c.texto : c.textoSub,
                fontSize: "0.88rem",
                fontWeight: feitasHoje > 0 ? 800 : 600,
                margin: "10px 0 4px",
              }}
            >
              {feitasHoje > 0 ? "Missões de hoje concluídas! 🎉" : "Nenhuma missão disponível ainda."}
            </p>
            <p
              style={{
                color: c.texto,
                fontSize: "0.82rem",
                fontWeight: 700,
                margin: 0,
                lineHeight: 1.5,
              }}
            >
              {feitasHoje > 0
                ? mensagemProximaMissao(perfilCrianca, new Date(), ehFeriadoNacionalSP)
                : mensagemSemMissao(perfilCrianca)}
            </p>
          </div>
        )}

        {/* Semana */}
        <p
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            color: c.textoSub,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            margin: "0 0 10px",
          }}
        >
          Semana
        </p>
        <div
          style={{
            background: c.card,
            borderRadius: 16,
            padding: "14px 16px",
            border: `1.5px solid ${c.borda}`,
            display: "flex",
            justifyContent: "space-between",
            marginBottom: 20,
          }}
        >
          {diasSemana
            .map((d) => (statusDiaSP(missoes, d.iso, Array.isArray(progresso?.diasAtivos) ? progresso.diasAtivos : []) === "incompleto" ? { ...d, feito: false, incompleto: true } : d))
            .map((d) => (
            <div
              key={d.iso}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 5,
              }}
            >
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: d.feito
                    ? e ? "#14332B" : c.verdeClaro
                    : d.hoje
                      ? e ? "#16324A" : "#E6F1FB"
                      : d.incompleto
                        ? e ? "#3A2E10" : "#FFF4D6"
                        : "transparent",
                  border: d.feito
                    ? "1.5px solid #5DCAA5"
                    : d.hoje
                      ? "1.5px solid #378ADD"
                      : d.incompleto
                        ? "1.5px solid #F5A623"
                        : `1.5px solid ${c.borda}`,
                }}
              >
                {d.feito ? (
                  <span
                    style={{
                      color: e ? "#5DCAA5" : c.verde,
                      fontSize: "0.8rem",
                      fontWeight: 700,
                    }}
                  >
                    ✓
                  </span>
                ) : d.hoje || d.incompleto ? (
                  <span
                    style={{
                      color: d.hoje ? (e ? "#7FB8E8" : "#185FA5") : e ? "#F5A623" : "#B26A00",
                      fontSize: "0.9rem",
                      fontWeight: 700,
                    }}
                  >
                    {d.incompleto ? "☆" : "•"}
                  </span>
                ) : (
                  <span style={{ color: c.borda, fontSize: "0.9rem" }}>·</span>
                )}
              </div>
              <span
                style={{
                  fontSize: "0.72rem",
                  color: d.hoje ? c.texto : c.textoSub,
                  fontWeight: d.hoje ? 700 : 400,
                }}
              >
                {d.label}
              </span>
            </div>
          ))}
        </div>
        {restamHoje > 0 && feitasHoje > 0 && (
          <p style={{ margin: "-12px 0 20px", fontSize: "0.8rem", fontWeight: 700, color: e ? "#7FB8E8" : "#185FA5", textAlign: "center", lineHeight: 1.4 }}>
            Falta pouco! Ainda {restamHoje === 1 ? "resta 1 missão" : `restam ${restamHoje} missões`} hoje 🚀
          </p>
        )}
        {diasIncompletos.length > 0 && (
          <p style={{ margin: "-12px 0 20px", fontSize: "0.8rem", fontWeight: 700, color: e ? "#F5A623" : "#B26A00", textAlign: "center", lineHeight: 1.4 }}>
            ☆ Faltaram missões em {diasIncompletos.join(", ")}. Termine as pendentes para completar o dia! 💪
          </p>
        )}

        {/* Badges (no fim de semana, sem convite para fazer missão) */}
        {(badges.length > 0 || !fimDeSemana) && (<>
            <p
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                color: c.textoSub,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                margin: "0 0 10px",
              }}
            >
              Conquistado
            </p>
            {badges.length === 0 ? (
              <button
                onClick={() => navigate(missaoPrincipal ? `/${missaoPrincipal.id}` : "/mapa")}
                style={{
                  width: "100%",
                  background: c.card,
                  borderRadius: 20,
                  padding: "16px",
                  border: "2px dashed #1FC1B088",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 20,
                  cursor: "pointer",
                  textAlign: "left",
                  fontFamily: "'Nunito', sans-serif",
                }}
              >
                <span style={{ fontSize: "2.6rem", display: "inline-block", animation: "edu-flutuar 3s ease-in-out infinite", fontFamily: "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif" }}>🚀</span>
                <span style={{ flex: 1 }}>
                  <span style={{ display: "block", fontSize: "0.85rem", color: c.texto, fontWeight: 700, lineHeight: 1.4, marginBottom: 8 }}>
                    Nenhuma missão nesta semana ainda. Faça uma agora e ganhe sua primeira conquista!
                  </span>
                  <span style={{ display: "inline-block", background: "linear-gradient(90deg,#1FC1B0,#3DDC84)", color: "#0D141C", borderRadius: 12, padding: "7px 16px", fontSize: "0.85rem", fontWeight: 800 }}>
                    ▶ Começar
                  </span>
                </span>
              </button>
            ) : (
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                marginBottom: 20,
              }}
            >
              {badges.map((b, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    background: c.card,
                    borderRadius: 16,
                    padding: "8px 12px",
                    border: "1.5px solid #FFD70088",
                    animation: `edu-pop 0.45s ease ${i * 0.1}s backwards`,
                  }}
                >
                  <span style={{ fontSize: "1rem" }}>{b.icone}</span>
                  <span
                    style={{
                      fontSize: "0.76rem",
                      color: c.texto,
                      fontWeight: 600,
                    }}
                  >
                    {b.label}
                  </span>
                </div>
              ))}
            </div>
            )}
        </>)}


        {/* Prêmio por constância: esforço em dias diferentes, sem perfeição */}
        {premioConfig?.ativa && (() => {
          const prog = premioConfig.atual;
          const familia = premioConfig.modo === "familia";
          const familiaAtual = premioConfig.familiaAtual;
          return (
            <div style={{ background: c.card, border: "2px solid #FFD70088", borderRadius: 16, padding: "14px 16px", marginTop: 16, display: "flex", gap: 12, alignItems: "center", boxSizing: "border-box", minWidth: 0 }}>
              {premioConfig.imagemUrl ? (
                <img src={premioConfig.imagemUrl} alt="Prêmio combinado" style={{ width: 56, height: 56, borderRadius: 12, objectFit: "cover", flexShrink: 0 }} onError={(ev) => { ev.target.style.display = "none"; }} />
              ) : (
                <span style={{ fontSize: "1.8rem", flexShrink: 0 }} aria-hidden="true">🎁</span>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: "0.72rem", fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: c.textoSub, lineHeight: 1.4 }}>
                  {familia ? "Prêmio da família deste bimestre" : "Seu prêmio deste bimestre"}
                </p>
                <p style={{ margin: "2px 0 4px", fontSize: "0.95rem", fontWeight: 800, color: c.texto, lineHeight: 1.35, overflowWrap: "anywhere" }}>
                  {premioConfig.texto}
                </p>
                <p style={{ margin: 0, fontSize: "0.8rem", fontWeight: 700, color: c.textoSub, lineHeight: 1.5 }}>
                  {prog
                    ? prog.atingiu
                      ? `${prog.diasEstudo} de ${prog.metaEfetiva} dias de estudo — meta alcançada! A celebração aparece no fim do bimestre.`
                      : `${prog.diasEstudo} de ${prog.metaEfetiva} dias de estudo neste bimestre — faltam ${prog.faltam} dia(s). Um dia conta com pelo menos 1 missão concluída.`
                    : "Estude em dias diferentes para avançar na constância combinada."}
                  {prog?.metaAjustada
                    ? ` A meta combinada é ${prog.metaEscolhida} dias, mas neste bimestre só há ${prog.maximoPossivel ?? prog.metaEfetiva} dia(s) possível(is) de missão por causa das férias escolares (e de eventual falha do sistema). Por isso, neste bimestre a meta é ${prog.metaEfetiva} dias, para não punir você.`
                    : ""}
                  {familia && familiaAtual
                    ? familiaAtual.atingiu
                      ? " Todos da família já alcançaram a constância combinada."
                      : " Quando todos da família alcançarem, o prêmio libera para todos juntos."
                    : ""}
                </p>
                {prog && prog.metaEfetiva > 0 && (
                  <div style={{ height: 8, borderRadius: 999, background: c.borda, marginTop: 8, overflow: "hidden" }} role="progressbar" aria-valuenow={Math.min(prog.diasEstudo, prog.metaEfetiva)} aria-valuemin={0} aria-valuemax={prog.metaEfetiva} aria-label="Progresso da constância do prêmio">
                    <div style={{ height: "100%", width: `${Math.min(100, Math.round((prog.diasEstudo / prog.metaEfetiva) * 100))}%`, background: "#FFB830", borderRadius: 999 }} />
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Palco da Premiação */}
        <ModalPremiacao 
          isOpen={mostrarFesta} 
          fechar={fecharFesta} 
          premioTexto={premioConfig?.texto} 
          premioImagemUrl={premioConfig?.imagemUrl}
          modo={premioConfig?.modo}
          metaDias={premioConfig?.metaDias}
          e={e} 
        />
      </main>

      <BottomNav />

      {confirmarTroca && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trocar de usuário"
          style={{
            position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
          }}
          onClick={() => setConfirmarTroca(false)}
        >
          <div
            style={{
              background: c.card, color: c.texto, borderRadius: 20, padding: "24px 20px",
              width: "100%", maxWidth: 360, boxSizing: "border-box", textAlign: "center",
              border: `2px solid ${c.borda}`,
            }}
            onClick={(ev) => ev.stopPropagation()}
          >
            <p style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.2rem", margin: "0 0 8px" }}>
              Trocar de usuário?
            </p>
            <p style={{ fontSize: "0.9rem", color: c.textoSub, lineHeight: 1.55, margin: "0 0 20px" }}>
              O progresso fica salvo pelo código de acesso — quando quiser voltar,
              é só entrar de novo com o mesmo código.
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmarTroca(false)}
                style={{
                  flex: 1, minHeight: 48, borderRadius: 14, cursor: "pointer",
                  border: `2px solid ${c.borda}`, background: "transparent", color: c.texto,
                  fontWeight: 800, fontFamily: "'Nunito', sans-serif",
                }}
              >
                Ficar aqui
              </button>
              <button
                type="button"
                onClick={trocarUsuario}
                style={{
                  flex: 1, minHeight: 48, borderRadius: 14, cursor: "pointer", border: "none",
                  background: "linear-gradient(135deg,#0F6E56,#13A07C)", color: "#fff",
                  fontWeight: 900, fontFamily: "'Nunito', sans-serif",
                }}
              >
                Trocar usuário
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
        @keyframes pulsar { 0%,100%{transform:scale(1)} 50%{transform:scale(1.1)} }
        @keyframes edu-flutuar { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes edu-pop { 0%{opacity:0;transform:scale(0.6)} 70%{transform:scale(1.08)} 100%{opacity:1;transform:scale(1)} }
        @keyframes edu-surgir { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        @keyframes edu-chama { 0%,100%{transform:scale(1) rotate(-4deg)} 50%{transform:scale(1.15) rotate(4deg)} }
        @keyframes edu-acenar { 0%,60%,100%{transform:rotate(0)} 15%,45%{transform:rotate(18deg)} 30%{transform:rotate(-10deg)} }
      `}</style>
    </div>
  );
}
