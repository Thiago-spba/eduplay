import { useState, useEffect, lazy, Suspense } from "react";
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
import { ehFimDeSemanaSP } from "./utils/datas";
import { podeTerSessaoResponsavel } from "./utils/sessaoResponsavel";

// ── Estáticos — carregam sempre no boot (sem Firebase) ──
import LandingPage from "./pages/LandingPage";
import LockScreen from "./components/LockScreen";
import FooterEduPlay from "./components/FooterEduPlay";

// ── Lazy — carregam só quando a rota é acessada ──
// Login e Código importam o Firebase: fora do boot, a landing de visitante
// deslogado não baixa nenhum chunk firebase-*.
const LoginPage = lazy(() => import("./pages/LoginPage"));
const CodigoPage = lazy(() => import("./pages/CodigoPage"));
const HomePage = lazy(() => import("./pages/HomePage"));
const SubjectPage = lazy(() => import("./pages/SubjectPage"));
const AgentePage = lazy(() => import("./pages/AgentePage"));
const PaisPage = lazy(() => import("./pages/PaisPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const TermosPage = lazy(() => import("./pages/TermosPage"));
const PrivacidadePage = lazy(() => import("./pages/PrivacidadePage"));
const ConquistasPage = lazy(() => import("./pages/ConquistasPage"));
const MapaPage = lazy(() => import("./pages/MapaPage"));
const DemoPage = lazy(() => import("./pages/DemoPage"));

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

export default function App() {
  const { playerName, saveName, clearName } = usePlayer();
  const timer = useTimer();
  const lock = useParentLock();
  const location = useLocation();
  const navigate = useNavigate();

  const [viaLanding, setViaLanding] = useState(false);
  const [paisUser, setPaisUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const { pathname } = location;

  // ── Bloqueio por tempo (configurado pelo responsável no painel) ──
  // Com criança registrada neste aparelho, busca a configuração no
  // documento dela e aplica ao timer/PIN. Refaz a cada troca de rota
  // para pegar mudança feita pelo pai sem precisar reabrir o app.
  useEffect(() => {
    const codigo = localStorage.getItem("eduplay_codigo_acesso");
    if (!playerName || !codigo) return;
    let cancelado = false;
    import("./services/db")
      .then(({ getCrianca }) => getCrianca(codigo))
      .then((crianca) => {
        if (cancelado || !crianca) return;
        timer.aplicarConfig({
          ativo: crianca.bloqueioTempoAtivo === true,
          limiteMin: crianca.tempoEstudoMin || 0,
          codigo,
        });
        lock.configurarPin(crianca.pinParentalHash || "", codigo);
      })
      .catch(() => {});
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerName, pathname]);
  const isRotaPublica = ROTAS_PUBLICAS.includes(pathname);
  const isRotaLogin = pathname === "/login";
  const isRotaDemo = pathname === "/demo";
  const isRotaPais = pathname === "/pais";
  const isRotaAdmin = pathname === "/admin";
  const isRotaAgente = pathname.startsWith("/agente/");

  // ── Auth sob demanda ──
  // O Firebase Auth só é baixado quando a rota exige (/login, /pais, /admin)
  // ou quando pode haver responsável logado para redirecionar da landing.
  // Na landing, uma dica barata (IndexedDB, sem baixar o Firebase) evita o
  // download para visitante deslogado; se a dica for inconclusiva, carrega
  // em idle para não prender a landing nem perder o redirecionamento.
  const rotaExigeAuth = isRotaLogin || isRotaPais || isRotaAdmin;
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
  if (isRotaDemo) {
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
    if (!paisUser) return <Navigate to="/login" replace />;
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
    if (!paisUser) return <Navigate to="/login" replace />;
    if (paisUser.email !== ADMIN_EMAIL) return <Navigate to="/" replace />;
    return (
      <Suspense fallback={PageLoader}>
        <AdminPage userPai={paisUser} />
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
        />
      );
    }
    return (
      <Suspense fallback={PageLoader}>
        <CodigoPage onRegister={saveName} onVoltar={() => setViaLanding(false)} />
      </Suspense>
    );
  }

  // ── 8. Controle de tempo ──
  if (timer.bloqueado && !timer.semLimite)
    return <LockScreen timer={timer} lock={lock} />;

  // ── 9. App da criança ──
  return (
    <Suspense fallback={PageLoader}>
      <Routes>
        <Route
          path="/"
          element={<HomePage playerName={playerName} timer={timer} />}
        />
        <Route path="/conquistas" element={<ConquistasPage />} />
        <Route path="/mapa" element={<MapaPage />} />
        {/* Missões só de segunda a sexta; no fim de semana volta para o Início */}
        <Route
          path="/:disciplinaId"
          element={ehFimDeSemanaSP() ? <Navigate to="/" replace /> : <SubjectPage timer={timer} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
