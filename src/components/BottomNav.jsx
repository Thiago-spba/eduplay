import { useNavigate, useLocation } from "react-router-dom";
import { useTema } from "../context/ThemeContext";
import { HomeIcon, MapIcon, TrophyIcon } from "@heroicons/react/24/outline";

const ITENS_NAV = [
  { Icon: HomeIcon, label: "Início", path: "/" },
  { Icon: MapIcon, label: "Missões", path: "/mapa" },
  { Icon: TrophyIcon, label: "Conquistas", path: "/conquistas" },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { tema } = useTema();
  const e = tema === "escuro";

  const c = {
    bg: e ? "#0D1820" : "#FFFFFF",
    borda: e ? "#2A4356" : "#E2E8F0",
    texto: e ? "#9FB8C6" : "#52657A",
    ativo: e ? "#9FE1CB" : "#0F6E56",
    pill: e ? "rgba(15,110,86,0.18)" : "#E1F5EE",
  };

  return (
    <nav
      aria-label="Navegação principal"
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: c.bg,
        borderTop: `1px solid ${c.borda}`,
        display: "flex",
        justifyContent: "space-around",
        alignItems: "stretch",
        // Altura previsível mesmo com a fonte em 22px: o controle de
        // letra fica a 88px do rodapé e não pode avançar sobre a barra.
        padding: "8px 8px calc(10px + env(safe-area-inset-bottom))",
        zIndex: 100,
        fontFamily: "'Nunito', sans-serif",
      }}
    >
      {ITENS_NAV.map(({ Icon, label, path }) => {
        const ativo = location.pathname === path;
        return (
          <button
            key={path}
            aria-current={ativo ? "page" : undefined}
            onClick={() => navigate(path)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              // Sem padding lateral grande nem largura mínima fixa: com a
              // fonte em 22px os 3 botões dividem a tela sem transbordar
              // (antes "Conquistas" estourava e o toque caía fora).
              flex: "1 1 0",
              minWidth: 0,
              padding: "8px 4px",
              background: ativo ? c.pill : "transparent",
              border: "none",
              borderRadius: 14,
              cursor: "pointer",
              transition: "all 0.2s",
              minHeight: 52, boxSizing: "border-box",
              touchAction: "manipulation",
            }}
          >
            <Icon
              style={{
                width: 22,
                height: 22,
                color: ativo ? c.ativo : c.texto,
                strokeWidth: ativo ? 2.2 : 1.5,
                transition: "all 0.2s",
              }}
            />
            <span
              style={{
                fontSize: "0.7rem",
                // lineHeight curto: com 1.5 (herdado) e fonte 22px a
                // barra crescia até encostar no controle de letra.
                lineHeight: 1.15,
                textAlign: "center",
                overflowWrap: "anywhere",
                color: ativo ? c.ativo : c.texto,
                fontWeight: ativo ? 800 : 500,
                transition: "all 0.2s",
              }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
