import { useState, useEffect, useRef, lazy, Suspense } from "react";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { usePlayer } from "./hooks/usePlayer";
import { useTimer } from "./hooks/useTimer";
import { useParentLock } from "./hooks/useParentLock";
import { estadoDescanso } from "./utils/datas";
import { podeTerSessaoResponsavel } from "./utils/sessaoResponsavel";
import { mostrarConviteDemo } from "./utils/mostrarDemo";
import PlanoExpiradoCrianca from "./components/PlanoExpiradoCrianca";

// ── Estáticos — carregam sempre no boot (sem Firebase) ──
import LandingPage from "./pages/LandingPage";
import LockScreen from "./components/LockScreen";
import FooterEduPlay from "./components/FooterEduPlay";
import DescansoCrianca from "./components/DescansoCrianca";

// ── Lazy — carregam só quando a rota é acessada ──
// Login e Código importam o Firebase: fora do boot, a landing de visitante
// deslogado não baixa nenhum chunk firebase-*.
//
// Uma nova tentativa antes de desistir: no aparelho do Thiago
// (28/12/2026) "Sou estudante" caiu na tela de erro nas duas
// tentativas, enquanto painel e demo abriam — falha passageira de
// download do chunk (rede/SW trocando de versão) não pode derrubar a
// tela inteira. Se a segunda tentativa também falhar, o erro sobe
// para o ErrorBoundary, que limpa o estoque e recarrega.
const lazyComRetry = (carregar) =>
  lazy(async () => {
    try {
      return await carregar();
    } catch (e) {
      await new Promise((r) => setTimeout(r, 800));
      return carregar();
    }
  });
const LoginPage = lazyComRetry(() => import("./pages/LoginPage"));
const CodigoPage = lazyComRetry(() => import("./pages/CodigoPage"));
const HomePage = lazyComRetry(() => import("./pages/HomePage"));
const SubjectPage = lazyComRetry(() => import("./pages/SubjectPage"));
const AgentePage = lazyComRetry(() => import("./pages/AgentePage"));
const PaisPage = lazyComRetry(() => import("./pages/PaisPage"));
const AdminPage = lazyComRetry(() => import("./pages/AdminPage"));
const TermosPage = lazyComRetry(() => import("./pages/TermosPage"));
const PrivacidadePage = lazyComRetry(() => import("./pages/PrivacidadePage"));
const ConquistasPage = lazyComRetry(() => import("./pages/ConquistasPage"));
const MapaPage = lazyComRetry(() => import("./pages/MapaPage"));
const DemoPage = lazyComRetry(() => import("./pages/DemoPage"));

const ADMIN_EMAIL = "thiago.rpba@gmail.com";
const ROTAS_PUBLICAS = ["/termos", "/privacidade"];

// ── Fallback visual durante carregamento lazy ──
const PageLoader = (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: "100vh",
      background: "#0F1923",
      color: "#00D4AA",
      fontSize: "1.2rem",
      fontFamily: "sans-serif",
    }}
  >
    Carregando...
  </div>
);

// Enquanto o plano da criança salva neste aparelho não foi confirmado,
// nenhuma rota dela abre por trás: home, missão, trilha/mapa, conquistas
// e até a demonstração esperam. Se a rede falhar, a tela diz isso e dá
// saída visível, em vez de liberar o conteúdo ou travar em silêncio.
function VerificacaoPlano({ erro = false, navigate }) {
  const trocarUsuario = () => {
    localStorage.removeItem("eduplay_player_name");
    localStorage.removeItem("eduplay_codigo_acesso");
    localStorage.removeItem("eduplay_serie");
    window.location.replace("/");
  };
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.25rem 1rem 6rem",
        boxSizing: "border-box",
        background: "var(--bg-principal)",
        color: "var(--text-principal)",
        fontFamily: "'Nunito', sans-serif",
      }}
    >
      <section
        role={erro ? "alert" : "status"}
        style={{
          width: "100%",
          maxWidth: 430,
          textAlign: "center",
          background: "var(--bg-card)",
          border: "1.5px solid var(--borda)",
          borderRadius: 22,
          padding: "1.6rem 1.25rem",
          boxShadow: "var(--sombra)",
          boxSizing: "border-box",
        }}
      >
        <div aria-hidden="true" style={{ fontSize: "2.6rem", marginBottom: "0.6rem" }}>
          {erro ? "📶" : "🔎"}
        </div>
        <h1 style={{ fontSize: "1.45rem", lineHeight: 1.3, margin: "0 0 0.65rem" }}>
          {erro ? "Não consegui conferir o plano" : "Conferindo o plano…"}
        </h1>
        <p style={{ color: "var(--text-secundario)", lineHeight: 1.6, margin: "0 0 1.1rem" }}>
          {erro
            ? "Pode ser a conexão. Para proteger a conta, as missões ficam fechadas até a conferência terminar. Confira a internet e tente de novo."
            : "Só um instante. As missões abrem depois que eu confirmar se o período gratuito ou o plano está ativo."}
        </p>
        <div style={{ display: "grid", gap: "0.65rem" }}>
          {erro && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: 54,
                padding: "0.8rem 1rem",
                border: "none",
                borderRadius: 999,
                background: "var(--accent)",
                color: "var(--sobre-accent)",
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              Tentar de novo
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate("/login")}
            style={{
              minHeight: 54,
              padding: "0.8rem 1rem",
              borderRadius: 999,
              border: "2px solid var(--accent)",
              background: "transparent",
              color: "var(--accent)",
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            Sou o responsável
          </button>
          <button
            type="button"
            onClick={trocarUsuario}
            style={{
              minHeight: 52,
              padding: "0.75rem 1rem",
              borderRadius: 999,
              border: "1.5px solid var(--borda)",
              background: "transparent",
              color: "var(--text-secundario)",
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            Sair / trocar de usuário
          </button>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const { playerName, saveName, clearName } = usePlayer();
  const timer = useTimer();
  const lock = useParentLock();
  const location = useLocation();
  const navigate = useNavigate();

  const [viaLanding, setViaLanding] = useState(false);

  // Tela do código é estado na mesma URL "/" (não é rota): sem uma
  // entrada no histórico, o botão Voltar e o voltar do navegador não
  // tinham para onde voltar e a criança ficava presa (relato de
  // 28/12/2026). Ao abrir, empurra uma entrada marcada; o voltar do
  // navegador (popstate) e o botão Voltar fecham a tela do código.
  useEffect(() => {
    if (!viaLanding) return;
    if (!window.history.state?.eduplayCodigo) {
      window.history.pushState({ eduplayCodigo: true }, "");
    }
    const aoVoltar = () => setViaLanding(false);
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, [viaLanding]);

  const fecharCodigo = () => {
    if (window.history.state?.eduplayCodigo) window.history.back();
    else setViaLanding(false);
  };
  // Portão de plano das rotas da criança: null = conferindo (nada da
  // criança abre por trás), true = expirado confirmado, false = ativo,
  // "erro" = não deu para conferir (tela clara, sem liberar conteúdo).
  const [planoExpirado, setPlanoExpirado] = useState(null);
  const codigoPlanoRef = useRef(null);
  const [paisUser, setPaisUser] = useState(null);
  // Férias opcionais: o responsável pode ligar "continuar missões nas
  // férias" (criancas.feriasContinuarMissoes). Cache local evita piscar
  // a tela "Boas férias!" antes da leitura; a leitura corrige o cache.
  const [continuarNasFerias, setContinuarNasFerias] = useState(
    () => localStorage.getItem("eduplay_ferias_continuar") === "1",
  );
  const [authChecked, setAuthChecked] = useState(false);

  const { pathname } = location;

  // ── Bloqueio por tempo (configurado pelo responsável no painel) ──
  // Com criança registrada neste aparelho, busca a configuração no
  // documento dela e aplica ao timer/PIN. Refaz a cada troca de rota
  // para pegar mudança feita pelo pai sem precisar reabrir o app.
  useEffect(() => {
    const codigo = localStorage.getItem("eduplay_codigo_acesso");
    if (!codigo) {
      codigoPlanoRef.current = null;
      setPlanoExpirado(playerName ? "erro" : false);
      return;
    }
    // Código novo neste aparelho: volta a conferir antes de abrir rota
    // da criança. Na troca de rota com o mesmo código, mantém o estado
    // já confirmado para não piscar a tela de conferência.
    if (codigoPlanoRef.current !== codigo) {
      codigoPlanoRef.current = codigo;
      setPlanoExpirado(null);
    }
    let cancelado = false;
    if (playerName) {
      import("./services/db")
        .then(({ getCrianca }) => getCrianca(codigo))
        .then((crianca) => {
          if (cancelado || !crianca) return;
          const continuar = crianca.feriasContinuarMissoes === true;
          setContinuarNasFerias(continuar);
          localStorage.setItem("eduplay_ferias_continuar", continuar ? "1" : "0");
          timer.aplicarConfig({
            ativo: crianca.bloqueioTempoAtivo === true,
            limiteMin: crianca.tempoEstudoMin || 0,
            codigo,
          });
          lock.configurarPin(crianca.pinParentalHash || "", codigo, crianca.pinDefinido === true);
        })
        .catch(() => {});
    }
    import("./services/db")
      .then(({ verificarTrial }) => verificarTrial(codigo))
      .then((trial) => { if (!cancelado) setPlanoExpirado(trial.ativo !== true); })
      .catch(() => {
        // Sem confirmação, não abre missão antiga/trilha/mapa por URL
        // direta. Se este código já tinha sido confirmado nesta sessão,
        // uma falha passageira na troca de rota não derruba a criança.
        if (!cancelado) {
          setPlanoExpirado((anterior) => (anterior === null ? "erro" : anterior));
        }
      });
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerName, pathname]);
  const isRotaPublica = ROTAS_PUBLICAS.includes(pathname);
  const isRotaLogin = pathname === "/login";
  const isRotaDemo = pathname === "/demo";
  const isRotaPais = pathname === "/pais";
  const isRotaAdmin = pathname === "/admin";
  const isRotaAgente = pathname.startsWith("/agente/");
  // Pagante/trial ativo não vê convite de demonstração (mostrarDemo.js)
  const mostrarDemo = mostrarConviteDemo({
    codigoSalvo: localStorage.getItem("eduplay_codigo_acesso") || "",
    planoExpirado,
    responsavelLogado: Boolean(paisUser),
  });

  // ── Auth sob demanda ──
  // O Firebase Auth só é baixado quando a rota exige (/login, /pais, /admin)
  // ou quando pode haver responsável logado para redirecionar da landing.
  // Na landing, uma dica barata (IndexedDB, sem baixar o Firebase) evita o
  // download para visitante deslogado; se a dica for inconclusiva, carrega
  // em idle para não prender a landing nem perder o redirecionamento.
  const descanso = estadoDescanso(new Date(), { continuarNasFerias });
  const rotaExigeAuth = isRotaLogin || isRotaPais || isRotaAdmin ||
    (!!playerName && descanso.bloqueado && !isRotaDemo && !isRotaAgente);
  const podeRedirecionarResponsavel =
    !playerName && !isRotaPublica && !isRotaDemo && !isRotaAgente && !rotaExigeAuth;

  useEffect(() => {
    if (!rotaExigeAuth && !podeRedirecionarResponsavel) return;
    let cancelado = false;
    let unsub = null;
    let idleId = null;
    let timeoutId = null;

    const iniciarAuth = () => {
      import("./services/auth")
        .then(({ onAuthChange }) => {
          if (cancelado) return;
          unsub = onAuthChange((user) => {
            // Sessão anônima é da criança/demo — nunca conta como responsável logado
            setPaisUser(user && !user.isAnonymous ? user : null);
            setAuthChecked(true);
          });
        })
        .catch((err) => {
          console.error("Erro ao carregar o Auth:", err);
          // Sem travar /pais e /admin numa tela vazia para sempre
          if (!cancelado) setAuthChecked(true);
        });
    };

    if (rotaExigeAuth) {
      iniciarAuth();
    } else {
      podeTerSessaoResponsavel().then((podeTer) => {
        if (cancelado) return;
        if (podeTer === true) {
          iniciarAuth();
        } else if (podeTer === false) {
          setAuthChecked(true);
        } else if (typeof requestIdleCallback === "function") {
          idleId = requestIdleCallback(iniciarAuth, { timeout: 2000 });
        } else {
          timeoutId = setTimeout(iniciarAuth, 1200);
        }
      });
    }

    return () => {
      cancelado = true;
      if (unsub) unsub();
      if (idleId !== null && typeof cancelIdleCallback === "function") {
        cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) clearTimeout(timeoutId);
    };
  }, [rotaExigeAuth, podeRedirecionarResponsavel]);

  // ── 1. Páginas legais ──
  if (isRotaPublica) {
    return (
      <Suspense fallback={PageLoader}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            minHeight: "100dvh",
          }}
        >
          <div style={{ flex: 1 }}>
            <Routes>
              <Route path="/termos" element={<TermosPage />} />
              <Route path="/privacidade" element={<PrivacidadePage />} />
            </Routes>
          </div>
          <FooterEduPlay />
        </div>
      </Suspense>
    );
  }

  // ── 2. Login ──
  if (isRotaLogin) {
    if (authChecked && paisUser) return <Navigate to="/pais" replace />;
    return (
      <Suspense fallback={PageLoader}>
        <LoginPage />
      </Suspense>
    );
  }

  // ── 3. Demo ──
  // Visitante sem código usa a amostra normalmente. Criança expirada
  // salva neste aparelho não usa a demonstração para contornar o plano:
  // ela cai no portão mais abaixo.
  const codigoParaDemo = localStorage.getItem("eduplay_codigo_acesso") || "";
  // Quem já tem acesso ativo não usa a demonstração nem por URL direta.
  if (isRotaDemo && codigoParaDemo && planoExpirado === false) {
    return <Navigate to="/" replace />;
  }
  if (isRotaDemo && !playerName && !codigoParaDemo) {
    return (
      <Suspense fallback={PageLoader}>
        <DemoPage />
      </Suspense>
    );
  }

  // ── 4. Agente (criança pelo link) ──
  if (isRotaAgente) {
    return (
      <Suspense fallback={PageLoader}>
        <Routes>
          <Route path="/agente/:codigo" element={<AgentePage />} />
        </Routes>
      </Suspense>
    );
  }

  // ── 5. Painel do responsável ──
  if (isRotaPais) {
    if (!authChecked) return null;
    if (!paisUser) return <Navigate to={`/login?destino=${encodeURIComponent(window.location.pathname + window.location.search)}`} replace />;
    return (
      <Suspense fallback={PageLoader}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            minHeight: "100dvh",
          }}
        >
          <div style={{ flex: 1, paddingBottom: 80 }}>
            <Routes>
              <Route
                path="/pais"
                element={<PaisPage userPai={paisUser} timer={timer} />}
              />
            </Routes>
          </div>
          <FooterEduPlay />
        </div>
      </Suspense>
    );
  }

  // ── 6. Painel admin (só thiago.rpba@gmail.com) ──
  if (isRotaAdmin) {
    if (!authChecked) return null;
    if (!paisUser) return <Navigate to={`/login?destino=${encodeURIComponent(window.location.pathname + window.location.search)}`} replace />;
    if (paisUser.email !== ADMIN_EMAIL) return <Navigate to="/" replace />;
    return (
      <Suspense fallback={PageLoader}>
        <AdminPage userPai={paisUser} />
      </Suspense>
    );
  }

  // ── 6.4. Portão total do plano expirado ──
  // Com código de criança salvo, home, missão, mapa/trilha, conquistas,
  // demonstração e qualquer rota desconhecida ficam atrás da mesma tela.
  // Só continuam livres as páginas legais, login/painel do responsável,
  // admin e o link da criança (que faz a própria conferência). O admin
  // logado continua podendo inspecionar o aplicativo.
  const codigoSalvo = localStorage.getItem("eduplay_codigo_acesso") || "";
  const rotaLivreDoPortao =
    isRotaPublica || isRotaLogin || isRotaPais || isRotaAdmin || isRotaAgente;
  const ehAdminLogado = authChecked && paisUser?.email === ADMIN_EMAIL;
  const protegerRotaCrianca =
    Boolean(playerName || codigoSalvo) && !rotaLivreDoPortao && !ehAdminLogado;
  if (protegerRotaCrianca && planoExpirado === true) {
    return (
      <PlanoExpiradoCrianca
        navigate={navigate}
        nome={playerName}
        codigo={codigoSalvo}
      />
    );
  }
  if (protegerRotaCrianca && planoExpirado === null) {
    return <VerificacaoPlano navigate={navigate} />;
  }
  if (protegerRotaCrianca && planoExpirado === "erro") {
    return <VerificacaoPlano erro navigate={navigate} />;
  }

  // Demonstração com código salvo e plano expirado: o portão acima já
  // barra criança salva; ativo foi redirecionado antes. Sobra o caso
  // sem criança neste aparelho, que usa a amostra normalmente.
  if (isRotaDemo) {
    return (
      <Suspense fallback={PageLoader}>
        <DemoPage />
      </Suspense>
    );
  }

  // ── 6.5. Responsável logado acessando "/" → manda direto pro painel ──
  if (authChecked && paisUser && !playerName) {
    return <Navigate to="/pais" replace />;
  }

  // ── 7. Onboarding da criança ──
  if (!playerName) {
    if (!viaLanding) {
      return (
        <LandingPage
          onComecar={() => setViaLanding(true)}
          onResponsavel={() => navigate("/login")}
          mostrarDemo={mostrarDemo}
        />
      );
    }
    return (
      <Suspense fallback={PageLoader}>
        <CodigoPage onRegister={saveName} onVoltar={fecharCodigo} mostrarDemo={mostrarDemo} />
      </Suspense>
    );
  }

  // ── 8. Controle de tempo ──
  if (timer.bloqueado && !timer.semLimite)
    return <LockScreen timer={timer} lock={lock} />;

  // ── 9. App da criança ──
  // O portão de plano já foi aplicado acima para todas as rotas.
  // Descanso: sexta 18h até segunda 6h e feriado nacional a criança
  // não entra (painel do responsável, demo e admin não são travados).
  if (descanso.bloqueado && !ehAdminLogado) return <DescansoCrianca navigate={navigate} descanso={descanso} />;
  return (
    <Suspense fallback={PageLoader}>
      <Routes>
        <Route
          path="/"
          element={<HomePage playerName={playerName} timer={timer} />}
        />
        <Route path="/conquistas" element={<ConquistasPage />} />
        <Route path="/mapa" element={<MapaPage />} />
        <Route path="/:disciplinaId" element={<SubjectPage timer={timer} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
