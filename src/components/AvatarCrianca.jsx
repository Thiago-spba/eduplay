import { useState } from "react";
import { fotoExibivel } from "../utils/fotoUpload";
// Avatar da criança: foto enviada pelo responsável (prioridade),
// avatar ilustrado em SVG escolhido no painel, emoji antigo (contas
// existentes) ou a inicial do nome. Tudo desenhado no código —
// zero custo de IA e nenhum arquivo pesado.
export const AVATARES_SVG = [
  { id: "svg:astronauta", nome: "Astronauta" },
  { id: "svg:raposa", nome: "Raposa" },
  { id: "svg:robo", nome: "Robô" },
  { id: "svg:dragao", nome: "Dragão" },
  { id: "svg:coruja", nome: "Coruja" },
  { id: "svg:panda", nome: "Panda" },
  { id: "svg:foguete", nome: "Foguete" },
  { id: "svg:estrela", nome: "Estrela" },
];

function DesenhoAvatar({ id }) {
  const comum = { viewBox: "0 0 100 100", width: "100%", height: "100%", "aria-hidden": true };
  switch (id) {
    case "svg:astronauta":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#1B2A4A" />
          <circle cx="24" cy="26" r="2.4" fill="#FFE082" />
          <circle cx="78" cy="20" r="2" fill="#fff" />
          <circle cx="84" cy="66" r="2.4" fill="#FFE082" />
          <circle cx="50" cy="52" r="30" fill="#ECEFF1" />
          <ellipse cx="50" cy="54" rx="20" ry="17" fill="#37474F" />
          <ellipse cx="43" cy="48" rx="7" ry="5" fill="#90CAF9" opacity="0.8" />
          <rect x="38" y="80" width="24" height="10" rx="4" fill="#FF7043" />
        </svg>
      );
    case "svg:raposa":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#FFF3E0" />
          <path d="M22 18 L40 34 L24 46 Z" fill="#E65100" />
          <path d="M78 18 L60 34 L76 46 Z" fill="#E65100" />
          <ellipse cx="50" cy="56" rx="30" ry="28" fill="#F57C00" />
          <path d="M28 62 Q50 96 72 62 Q62 78 50 78 Q38 78 28 62Z" fill="#FFF8E1" />
          <circle cx="39" cy="52" r="3.4" fill="#263238" />
          <circle cx="61" cy="52" r="3.4" fill="#263238" />
          <ellipse cx="50" cy="68" rx="5" ry="3.6" fill="#263238" />
        </svg>
      );
    case "svg:robo":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#E0F2F1" />
          <line x1="50" y1="14" x2="50" y2="26" stroke="#00897B" strokeWidth="4" strokeLinecap="round" />
          <circle cx="50" cy="12" r="5" fill="#FFD54F" />
          <rect x="24" y="26" width="52" height="44" rx="12" fill="#4DB6AC" />
          <rect x="16" y="42" width="8" height="16" rx="4" fill="#00897B" />
          <rect x="76" y="42" width="8" height="16" rx="4" fill="#00897B" />
          <circle cx="40" cy="46" r="5" fill="#fff" />
          <circle cx="60" cy="46" r="5" fill="#fff" />
          <rect x="40" y="60" width="20" height="4" rx="2" fill="#004D40" />
          <rect x="40" y="74" width="20" height="10" rx="4" fill="#00897B" />
        </svg>
      );
    case "svg:dragao":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#E8F5E9" />
          <path d="M28 26 L36 12 L42 28Z" fill="#FFD54F" />
          <path d="M72 26 L64 12 L58 28Z" fill="#FFD54F" />
          <ellipse cx="50" cy="56" rx="29" ry="30" fill="#43A047" />
          <ellipse cx="50" cy="70" rx="17" ry="14" fill="#C8E6C9" />
          <circle cx="39" cy="50" r="4" fill="#1B5E20" />
          <circle cx="61" cy="50" r="4" fill="#1B5E20" />
          <circle cx="44" cy="66" r="2.2" fill="#2E7D32" />
          <circle cx="56" cy="66" r="2.2" fill="#2E7D32" />
          <path d="M42 76 Q50 82 58 76" stroke="#1B5E20" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "svg:coruja":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#EFEBE9" />
          <ellipse cx="50" cy="54" rx="30" ry="34" fill="#8D6E63" />
          <ellipse cx="50" cy="68" rx="18" ry="18" fill="#D7CCC8" />
          <circle cx="38" cy="46" r="11" fill="#fff" />
          <circle cx="62" cy="46" r="11" fill="#fff" />
          <circle cx="38" cy="46" r="5" fill="#263238" />
          <circle cx="62" cy="46" r="5" fill="#263238" />
          <path d="M45 56 L55 56 L50 64Z" fill="#FFB300" />
          <path d="M24 30 Q30 20 38 26 M76 30 Q70 20 62 26" stroke="#6D4C41" strokeWidth="5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "svg:panda":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#F5F5F5" />
          <circle cx="26" cy="28" r="12" fill="#263238" />
          <circle cx="74" cy="28" r="12" fill="#263238" />
          <ellipse cx="50" cy="56" rx="31" ry="29" fill="#fff" stroke="#ECEFF1" strokeWidth="2" />
          <ellipse cx="38" cy="50" rx="8" ry="10" fill="#263238" transform="rotate(-18 38 50)" />
          <ellipse cx="62" cy="50" rx="8" ry="10" fill="#263238" transform="rotate(18 62 50)" />
          <circle cx="38" cy="50" r="3" fill="#fff" />
          <circle cx="62" cy="50" r="3" fill="#fff" />
          <ellipse cx="50" cy="64" rx="5" ry="3.6" fill="#263238" />
          <path d="M44 72 Q50 77 56 72" stroke="#263238" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "svg:foguete":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#EDE7F6" />
          <path d="M50 8 Q66 30 64 58 L36 58 Q34 30 50 8Z" fill="#7E57C2" />
          <circle cx="50" cy="36" r="9" fill="#B3E5FC" stroke="#fff" strokeWidth="3" />
          <path d="M36 52 Q24 64 26 78 L38 68Z" fill="#FF7043" />
          <path d="M64 52 Q76 64 74 78 L62 68Z" fill="#FF7043" />
          <path d="M43 62 Q50 88 57 62 Q50 68 43 62Z" fill="#FFD54F" />
        </svg>
      );
    case "svg:estrela":
      return (
        <svg {...comum}>
          <circle cx="50" cy="50" r="48" fill="#FFF8E1" />
          <path
            d="M50 12 L61 39 L90 41 L67 59 L75 88 L50 71 L25 88 L33 59 L10 41 L39 39Z"
            fill="#FFCA28"
            stroke="#FF8F00"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="43" cy="52" r="3.2" fill="#5D4037" />
          <circle cx="57" cy="52" r="3.2" fill="#5D4037" />
          <path d="M44 61 Q50 66 56 61" stroke="#5D4037" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}

export function ehAvatarSvg(avatar) {
  return typeof avatar === "string" && AVATARES_SVG.some((a) => a.id === avatar);
}

export default function AvatarCrianca({ fotoUrl, avatar, nome, tamanho = 56, borda = "rgba(255,255,255,0.35)" }) {
  const [fotoQuebrada, setFotoQuebrada] = useState(false);
  const base = {
    width: tamanho,
    height: tamanho,
    borderRadius: "50%",
    border: `2.5px solid ${borda}`,
    overflow: "hidden",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(255,255,255,0.15)",
    boxSizing: "border-box",
  };
  if (fotoExibivel(fotoUrl) && !fotoQuebrada) {
    return (
      <div style={base}>
        <img
          src={fotoUrl}
          alt={nome ? `Foto de ${nome}` : "Foto da criança"}
          width={tamanho}
          height={tamanho}
          loading="lazy"
          onError={() => setFotoQuebrada(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
    );
  }
  if (ehAvatarSvg(avatar)) {
    return (
      <div style={base} role="img" aria-label={nome ? `Avatar de ${nome}` : "Avatar"}>
        <DesenhoAvatar id={avatar} />
      </div>
    );
  }
  const inicial = (typeof nome === "string" ? nome.trim().charAt(0) : "").toUpperCase();
  return (
    <div style={{ ...base, fontSize: tamanho * 0.44, lineHeight: 1 }} role="img" aria-label={nome ? `Avatar de ${nome}` : "Avatar"}>
      {typeof avatar === "string" && avatar ? avatar : inicial || "🧑‍🚀"}
    </div>
  );
}
