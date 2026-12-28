import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTema } from "../context/ThemeContext";
import { precoTexto, tabelaPrecosTexto } from "../utils/precos";
import { compartilharComCard } from "../utils/compartilharCard";
import {
  DISCIPLINAS_RESUMO,
  resumirAprendizado,
} from "../utils/resumoAprendizado";
import { assuntosDaSerie } from "../utils/curriculoPrevia";
import {
  ROTULOS_PAGINAS_EXPIRADO,
  TOTAL_PAGINAS_EXPIRADO,
  limitarPagina,
  paginaAposDeslize,
} from "../utils/paginasExpirado";

// Tela da criança com plano expirado, em páginas curtas tipo stories
// (desenho aprovado pelo Thiago): parece uma página única, sem rolagem
// longa no celular — desliza ou toca para avançar, com barrinha de
// progresso e o botão de assinar sempre visível embaixo.
//   1. O essencial (cabe inteira, sem rolar)
//   2. O que já aprendeu (progresso real, números contando)
//   3. O que pode aprender (matérias tocáveis)
//   4. Vídeos do tema + preço da família + assinar de novo
// Continua sendo uma pausa clara, não uma porta para o resto do app:
// só oferece assinar, avisar o responsável ou trocar de usuário.
// Com fonte no máximo, cada página rola por dentro — nada é cortado.

function MascoteDescansando() {
  return (
    <div className="plano-expirado-mascote" aria-hidden="true">
      <svg viewBox="0 0 220 150" role="presentation">
        <defs>
          <linearGradient id="planoExpiradoLivro" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#14B8A6" />
          </linearGradient>
          <linearGradient id="planoExpiradoCadeado" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
        </defs>

        <path
          d="M22 126 C58 104, 78 132, 110 116 S164 96, 198 118"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="2 9"
          opacity="0.35"
        />
        <circle cx="34" cy="42" r="4" fill="#F59E0B" opacity="0.75" />
        <circle cx="184" cy="34" r="5" fill="#14B8A6" opacity="0.7" />
        <circle cx="198" cy="72" r="3" fill="#F59E0B" opacity="0.65" />

        <g className="plano-expirado-livro">
          <path
            d="M110 52 C88 38, 62 36, 42 45 L42 112 C62 103, 88 105, 110 119 C132 105, 158 103, 178 112 L178 45 C158 36, 132 38, 110 52 Z"
            fill="url(#planoExpiradoLivro)"
          />
          <path
            d="M110 52 L110 119"
            stroke="#ECFDF5"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M56 61 C70 55, 88 56, 99 63 M56 78 C70 72, 88 73, 99 80 M121 63 C132 56, 150 55, 164 61 M121 80 C132 73, 150 72, 164 78"
            fill="none"
            stroke="#ECFDF5"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.72"
          />
          <path
            d="M78 94 q7 6 14 0 M128 94 q7 6 14 0"
            fill="none"
            stroke="#ECFDF5"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>

        <g className="plano-expirado-cadeado">
          <path
            d="M92 91 v-12 a18 18 0 0 1 36 0 v12"
            fill="none"
            stroke="#B45309"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <rect x="82" y="88" width="56" height="44" rx="13" fill="url(#planoExpiradoCadeado)" />
          <circle cx="110" cy="106" r="6" fill="#FFF7ED" />
          <path d="M110 110 v9" stroke="#FFF7ED" strokeWidth="6" strokeLinecap="round" />
        </g>

        <text className="plano-expirado-z plano-expirado-z1" x="164" y="52">z</text>
        <text className="plano-expirado-z plano-expirado-z2" x="180" y="38">z</text>
        <text className="plano-expirado-z plano-expirado-z3" x="198" y="24">z</text>
      </svg>
    </div>
  );
}

/** Número real contando de 0 até o valor quando a página abre. */
function NumeroAnimado({ valor, ativo, reduzirMovimento, prefixo = "", sufixo = "" }) {
  const alvo = Math.max(0, Math.round(Number(valor) || 0));
  const [mostrado, setMostrado] = useState(0);

  useEffect(() => {
    if (!ativo) {
      setMostrado(0);
      return undefined;
    }
    if (reduzirMovimento || alvo === 0) {
      setMostrado(alvo);
      return undefined;
    }
    let quadro = 0;
    const inicio = performance.now();
    const duracao = 900;
    const passo = (agora) => {
      const progresso = Math.min((agora - inicio) / duracao, 1);
      const suave = 1 - Math.pow(1 - progresso, 3);
      setMostrado(Math.round(alvo * suave));
      if (progresso < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [ativo, alvo, reduzirMovimento]);

  return (
    <>
      {prefixo}
      {mostrado.toLocaleString("pt-BR")}
      {sufixo}
    </>
  );
}

const cartao = {
  background: "var(--bg-card)",
  border: "1.5px solid var(--borda)",
  borderRadius: 20,
  padding: "1.1rem",
  boxShadow: "var(--sombra)",
  minWidth: 0,
};

const tituloSecao = {
  fontSize: "1.35rem",
  lineHeight: 1.3,
  margin: "0 0 0.45rem",
  overflowWrap: "anywhere",
};

const texto = {
  color: "var(--text-secundario)",
  lineHeight: 1.6,
  margin: 0,
  overflowWrap: "anywhere",
};

const rotuloSecao = {
  margin: "0 0 0.25rem",
  color: "var(--accent)",
  fontSize: "0.78rem",
  fontWeight: 900,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

export default function PlanoExpiradoCrianca({ navigate, nome = "", codigo = "" }) {
  const { tema, alternarTema } = useTema();
  const escuro = tema === "escuro";
  const primeiroNome =
    typeof nome === "string" && nome.trim() ? nome.trim().split(/\s+/)[0] : "";

  const [resumo, setResumo] = useState(null);
  const [estadoResumo, setEstadoResumo] = useState("carregando");
  const [tentativaResumo, setTentativaResumo] = useState(0);
  const [disciplinaSelecionada, setDisciplinaSelecionada] = useState("matematica");
  const [avisoWhatsApp, setAvisoWhatsApp] = useState("");
  const [confirmandoSaida, setConfirmandoSaida] = useState(false);

  // Páginas tipo stories.
  const [pagina, setPagina] = useState(0);
  const [paginaAssentada, setPaginaAssentada] = useState(0);
  const [arrasto, setArrasto] = useState(null);
  const [reduzirMovimento, setReduzirMovimento] = useState(false);
  const toqueRef = useRef(null);
  const paginasRef = useRef([]);

  const irPara = useCallback((destino) => {
    setPagina((atual) =>
      limitarPagina(
        typeof destino === "function" ? destino(atual) : destino,
      ),
    );
  }, []);

  useEffect(() => {
    const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduzirMovimento(consulta.matches);
    const ouvir = (evento) => setReduzirMovimento(evento.matches);
    consulta.addEventListener?.("change", ouvir);
    return () => consulta.removeEventListener?.("change", ouvir);
  }, []);

  // Depois que a página assenta, as outras saem da tela de verdade
  // (sem foco escondido nem leitura duplicada).
  useEffect(() => {
    const espera = reduzirMovimento ? 0 : 500;
    const temporizador = window.setTimeout(
      () => setPaginaAssentada(pagina),
      espera,
    );
    paginasRef.current[pagina]?.scrollTo({ top: 0 });
    return () => window.clearTimeout(temporizador);
  }, [pagina, reduzirMovimento]);

  // Setas do teclado também trocam de página (computador).
  useEffect(() => {
    const ouvirTecla = (evento) => {
      const alvo = evento.target;
      if (
        alvo &&
        (alvo.tagName === "INPUT" ||
          alvo.tagName === "TEXTAREA" ||
          alvo.tagName === "SELECT" ||
          alvo.isContentEditable)
      ) {
        return;
      }
      if (evento.key === "ArrowRight") irPara((atual) => atual + 1);
      if (evento.key === "ArrowLeft") irPara((atual) => atual - 1);
      if (evento.key === "Escape") setConfirmandoSaida(false);
    };
    window.addEventListener("keydown", ouvirTecla);
    return () => window.removeEventListener("keydown", ouvirTecla);
  }, [irPara]);

  // Deslize acompanhando o dedo; rolagem vertical continua da página.
  const aoTocar = (evento) => {
    const toque = evento.touches?.[0];
    if (!toque) return;
    toqueRef.current = {
      x: toque.clientX,
      y: toque.clientY,
      dx: 0,
      horizontal: false,
    };
  };
  const aoMoverToque = (evento) => {
    const inicio = toqueRef.current;
    const toque = evento.touches?.[0];
    if (!inicio || !toque) return;
    const dx = toque.clientX - inicio.x;
    const dy = toque.clientY - inicio.y;
    if (!inicio.horizontal && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      inicio.horizontal = true;
    }
    if (!inicio.horizontal) return;
    inicio.dx = dx;
    const naBorda =
      (pagina === 0 && dx > 0) ||
      (pagina === TOTAL_PAGINAS_EXPIRADO - 1 && dx < 0);
    setArrasto(naBorda ? dx * 0.35 : dx);
  };
  const aoSoltarToque = () => {
    const inicio = toqueRef.current;
    toqueRef.current = null;
    setArrasto(null);
    if (inicio?.horizontal) {
      irPara(paginaAposDeslize(pagina, inicio.dx));
    }
  };

  const carregarResumo = useCallback(async () => {
    if (!codigo) {
      setEstadoResumo("erro");
      return;
    }
    setEstadoResumo("carregando");
    try {
      const [{ garantirSessaoCrianca }, db] = await Promise.all([
        import("../services/auth"),
        import("../services/db"),
      ]);
      // Não substitui a sessão do responsável logado neste aparelho.
      await garantirSessaoCrianca();

      const [crianca, missoesPorDisciplina, progresso] = await Promise.all([
        db.getCrianca(codigo),
        db.getTodasMissoes(codigo),
        db.getProgresso(codigo),
      ]);
      if (!crianca) throw new Error("crianca-nao-encontrada");
      setResumo(resumirAprendizado({ crianca, missoesPorDisciplina, progresso }));
      setEstadoResumo("pronto");
    } catch {
      setEstadoResumo("erro");
    }
  }, [codigo]);

  useEffect(() => {
    carregarResumo();
  }, [carregarResumo, tentativaResumo]);

  useEffect(() => {
    if (resumo?.disciplinas?.[0]?.id) {
      setDisciplinaSelecionada(resumo.disciplinas[0].id);
    }
  }, [resumo]);

  const disciplina = DISCIPLINAS_RESUMO.find(
    (item) => item.id === disciplinaSelecionada,
  ) || DISCIPLINAS_RESUMO[0];
  const assuntos = useMemo(
    () =>
      resumo?.serie
        ? assuntosDaSerie({ serie: resumo.serie, disciplina: disciplina.id })
        : [],
    [disciplina.id, resumo?.serie],
  );
  const assuntoPrincipal = assuntos[0]?.titulo || disciplina.label;

  const textoWhatsApp = useMemo(() => {
    const aprendizado = resumo
      ? resumo.comecou
        ? `Já concluí ${resumo.missoesFeitas} ${resumo.missoesFeitas === 1 ? "missão" : "missões"} e tenho ${resumo.xp} XP guardados.`
        : "Minha jornada no EduPlay ainda está esperando para começar."
      : "Meu progresso fica guardado no EduPlay.";
    return [
      "Preciso da sua ajuda para continuar estudando no EduPlay. 🙏",
      "",
      "Os 5 dias gratuitos terminaram e eles não começam de novo nesta conta. Para eu voltar às missões, agora precisa da assinatura.",
      aprendizado,
      `O plano família começa em ${precoTexto(1)} para 1 filho.`,
      "",
      "Você pode assinar aqui:",
      "https://eduplay.olloapp.com.br/login",
    ].join("\n");
  }, [resumo]);
  const linkWhatsApp = `https://wa.me/?text=${encodeURIComponent(textoWhatsApp)}`;

  const assinar = () => {
    if (navigate) navigate("/login");
    else window.location.href = "/login";
  };

  const trocarUsuario = () => {
    localStorage.removeItem("eduplay_player_name");
    localStorage.removeItem("eduplay_codigo_acesso");
    localStorage.removeItem("eduplay_serie");
    window.location.replace("/");
  };

  const botaoAssinar = (textoBotao) => (
    <button
      type="button"
      onClick={assinar}
      style={{
        width: "100%",
        minHeight: 58,
        padding: "0.85rem 1rem",
        border: "none",
        borderRadius: 999,
        background: "linear-gradient(135deg, #0F766E, #14B8A6)",
        color: "#FFFFFF",
        fontSize: "1rem",
        fontWeight: 900,
        lineHeight: 1.35,
        cursor: "pointer",
        boxShadow: "0 10px 26px rgba(15,118,110,0.28)",
        overflowWrap: "anywhere",
      }}
    >
      {textoBotao}
    </button>
  );

  const botaoWhatsApp = (idPrefixo) => (
    <div style={{ display: "grid", gap: "0.55rem" }}>
      <a
        href={linkWhatsApp}
        target="_blank"
        rel="noopener noreferrer"
        onClick={async (e) => {
          // Tenta imagem do card + texto; sem suporte, segue o link
          // do WhatsApp (só texto) como antes.
          e.preventDefault();
          const resultado = await compartilharComCard({
            publico: "crianca-pais",
            texto: textoWhatsApp,
          });
          if (resultado === "imagem" || resultado === "texto") {
            setAvisoWhatsApp("Mensagem compartilhada — é só escolher seu responsável e enviar.");
          } else if (resultado === "cancelado") {
            setAvisoWhatsApp("Compartilhamento cancelado. Você pode tentar de novo quando quiser.");
          } else {
            setAvisoWhatsApp(
              "Abrindo o WhatsApp com a mensagem pronta — é só escolher seu responsável e enviar.",
            );
            window.open(linkWhatsApp, "_blank");
          }
        }}
        aria-describedby={`${idPrefixo}-aviso-whatsapp`}
        style={{
          width: "100%",
          minHeight: 56,
          padding: "0.85rem 1rem",
          borderRadius: 999,
          background: "#128C4B",
          color: "#FFFFFF",
          fontSize: "1rem",
          fontWeight: 900,
          lineHeight: 1.35,
          textAlign: "center",
          textDecoration: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
          overflowWrap: "anywhere",
        }}
      >
        📲 Avisar meu responsável pelo WhatsApp
      </a>
      {avisoWhatsApp && (
        <p
          id={`${idPrefixo}-aviso-whatsapp`}
          role="status"
          style={{ ...texto, textAlign: "center", fontSize: "0.88rem", fontWeight: 700 }}
        >
          {avisoWhatsApp}
        </p>
      )}
    </div>
  );

  const botaoProximaPagina = (destino, rotulo) => (
    <button
      type="button"
      onClick={() => irPara(destino)}
      style={{
        minHeight: 52,
        padding: "0.7rem 1.1rem",
        borderRadius: 999,
        border: "2px solid var(--accent)",
        background: "transparent",
        color: "var(--accent)",
        fontWeight: 900,
        lineHeight: 1.35,
        cursor: "pointer",
        overflowWrap: "anywhere",
      }}
    >
      {rotulo}
    </button>
  );

  const pagina1 = (
    <div className="plano-expirado-conteudo">
      <div className="sobe">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.8rem",
            minWidth: 0,
          }}
        >
          <div style={{ flex: "0 0 auto" }}>
            <MascoteDescansando />
          </div>
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                display: "inline-block",
                maxWidth: "100%",
                margin: "0 0 0.45rem",
                padding: "0.42rem 0.85rem",
                borderRadius: 999,
                background: "var(--danger-bg)",
                border: "1.5px solid var(--danger-borda)",
                color: "var(--danger-text)",
                fontSize: "0.82rem",
                fontWeight: 900,
                letterSpacing: "0.04em",
                lineHeight: 1.4,
                overflowWrap: "anywhere",
                boxSizing: "border-box",
              }}
            >
              PLANO EXPIRADO — MISSÕES EM PAUSA
            </p>
            <h1
              style={{
                fontSize: "clamp(1.38rem, 6.5vw, 2rem)",
                lineHeight: 1.16,
                margin: 0,
                overflowWrap: "anywhere",
              }}
            >
              {primeiroNome
                ? `${primeiroNome}, suas missões estão descansando`
                : "Suas missões estão descansando"}
            </h1>
          </div>
        </div>
        <p
          style={{
            ...texto,
            margin: "0.7rem 0 0",
            fontSize: "1rem",
            fontWeight: 700,
          }}
        >
          Seu responsável precisa assinar para você voltar a estudar.
          Depois que o pagamento for confirmado, você continua de onde parou.
        </p>
      </div>

      <section
        className="sobe"
        aria-label="O que aconteceu"
        style={{ ...cartao, padding: "0.75rem 0.95rem", display: "grid", gap: "0.55rem" }}
      >
        {[
          {
            icone: "🎁",
            titulo: "Os 5 dias grátis terminaram",
            detalhe: "Já foram usados e não começam de novo nesta conta.",
          },
          {
            icone: "🔑",
            titulo: "A chave só abre o app",
            detalhe: "Quem libera as missões é o plano, não a chave.",
          },
          {
            icone: "💚",
            titulo: "Seu progresso está guardado",
            detalhe: "Nada se perde enquanto espera.",
          },
        ].map((item) => (
          <div
            key={item.titulo}
            style={{ display: "flex", gap: "0.7rem", alignItems: "flex-start", minWidth: 0 }}
          >
            <span aria-hidden="true" style={{ fontSize: "1.25rem", lineHeight: 1.3 }}>
              {item.icone}
            </span>
            <span style={{ minWidth: 0, lineHeight: 1.45, overflowWrap: "anywhere" }}>
              <strong>{item.titulo}.</strong>{" "}
              <span style={{ ...texto, fontSize: "0.94rem" }}>{item.detalhe}</span>
            </span>
          </div>
        ))}
      </section>

      <div className="sobe" style={{ display: "grid", gap: "0.55rem" }}>
        {botaoWhatsApp("essencial")}
        <p
          style={{
            ...texto,
            textAlign: "center",
            fontSize: "0.9rem",
            fontWeight: 800,
            color: "var(--accent)",
          }}
        >
          Deslize para ver o que já aprendeu{" "}
          <span className="plano-expirado-seta" aria-hidden="true">→</span>
        </p>
      </div>
    </div>
  );

  const estatisticas =
    estadoResumo === "pronto" && resumo?.comecou
      ? [
          {
            valor: resumo.missoesFeitas,
            sufixo: "",
            rotulo: resumo.missoesFeitas === 1 ? "missão concluída" : "missões concluídas",
          },
          { valor: resumo.xp, sufixo: " XP", rotulo: "progresso guardado" },
          ...(resumo.diasEstudados > 0
            ? [
                {
                  valor: resumo.diasEstudados,
                  sufixo: "",
                  rotulo: resumo.diasEstudados === 1 ? "dia de estudo" : "dias de estudo",
                },
              ]
            : []),
          ...(resumo.mediaPercentual > 0
            ? [{ valor: resumo.mediaPercentual, sufixo: "%", rotulo: "média nas missões" }]
            : []),
          { valor: resumo.nivel, prefixo: "Nível ", sufixo: "", rotulo: "na trilha do saber" },
        ]
      : [];

  const pagina2 = (
    <div className="plano-expirado-conteudo">
      <div className="sobe">
        <p style={rotuloSecao}>Progresso real desta conta</p>
        <h2 style={tituloSecao}>
          O que {primeiroNome || "a criança"} já aprendeu
        </h2>
      </div>

      {estadoResumo === "carregando" && (
        <p className="sobe" role="status" style={texto}>
          Carregando o progresso real desta conta
          <span className="plano-expirado-pontos" aria-hidden="true">…</span>
        </p>
      )}

      {estadoResumo === "erro" && (
        <div className="sobe" style={cartao}>
          <p style={texto}>
            Não consegui carregar o progresso agora. Não vou inventar
            números: confira a conexão e tente de novo.
          </p>
          <button
            type="button"
            onClick={() => setTentativaResumo((valor) => valor + 1)}
            style={{
              minHeight: 50,
              marginTop: "0.8rem",
              padding: "0.7rem 1rem",
              borderRadius: 999,
              border: "2px solid var(--accent)",
              background: "transparent",
              color: "var(--accent)",
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            Tentar carregar meu progresso
          </button>
        </div>
      )}

      {estadoResumo === "pronto" && resumo && !resumo.comecou && (
        <>
          <div className="sobe" style={{ ...cartao, textAlign: "center" }}>
            <div
              aria-hidden="true"
              style={{
                width: "4.2rem",
                height: "4.2rem",
                margin: "0 auto 0.7rem",
                borderRadius: "50%",
                background: "var(--accent-claro)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "2rem",
              }}
            >
              🌱
            </div>
            <p style={{ ...texto, fontSize: "1.02rem" }}>
              A jornada ainda está esperando para começar: nenhuma missão
              foi concluída nos dias gratuitos. Está tudo pronto para dar o
              primeiro passo assim que o responsável assinar.
            </p>
            {resumo.diasEstudados > 0 && (
              <p style={{ ...texto, marginTop: "0.65rem", fontWeight: 800 }}>
                Registro real da conta: {resumo.diasEstudados}{" "}
                {resumo.diasEstudados === 1 ? "dia com atividade" : "dias com atividade"},
                sem missão concluída ainda.
              </p>
            )}
          </div>
          <div className="sobe" style={{ textAlign: "center" }}>
            {botaoProximaPagina(2, "Ver o que pode aprender →")}
          </div>
        </>
      )}

      {estadoResumo === "pronto" && resumo?.comecou && (
        <>
          <div
            className="sobe"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 7.2rem), 1fr))",
              gap: "0.65rem",
            }}
          >
            {estatisticas.map((estatistica) => (
              <div
                key={estatistica.rotulo}
                style={{
                  background: "var(--bg-card)",
                  border: "1.5px solid var(--borda)",
                  boxShadow: "var(--sombra)",
                  borderRadius: 16,
                  padding: "0.85rem 0.65rem",
                  textAlign: "center",
                  minWidth: 0,
                }}
              >
                <strong
                  style={{
                    display: "block",
                    color: "var(--accent)",
                    fontSize: "1.45rem",
                    lineHeight: 1.2,
                    overflowWrap: "anywhere",
                  }}
                >
                  <NumeroAnimado
                    valor={estatistica.valor}
                    ativo={pagina === 1}
                    reduzirMovimento={reduzirMovimento}
                    prefixo={estatistica.prefixo || ""}
                    sufixo={estatistica.sufixo}
                  />
                </strong>
                <span style={{ color: "var(--text-secundario)", fontSize: "0.82rem", fontWeight: 800, lineHeight: 1.35 }}>
                  {estatistica.rotulo}
                </span>
              </div>
            ))}
          </div>

          {resumo.disciplinas.length > 0 && (
            <section className="sobe" style={cartao} aria-label="Matérias já estudadas">
              <h3 style={{ fontSize: "1rem", margin: "0 0 0.55rem" }}>
                Matérias já estudadas
              </h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {resumo.disciplinas.map((item) => (
                  <span
                    key={item.id}
                    style={{
                      border: "1.5px solid var(--borda)",
                      background: "var(--bg-secundario)",
                      borderRadius: 999,
                      padding: "0.45rem 0.75rem",
                      fontWeight: 850,
                      lineHeight: 1.35,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {item.icone} {item.label}: {item.feitas}{" "}
                    {item.feitas === 1 ? "missão" : "missões"}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section className="sobe" style={cartao} aria-label="Temas já estudados">
            {resumo.temas.length > 0 ? (
              <>
                <h3 style={{ fontSize: "1rem", margin: "0 0 0.55rem" }}>
                  Temas e assuntos que já passaram por aqui
                </h3>
                <ul style={{ display: "grid", gap: "0.55rem", listStyle: "none", padding: 0, margin: 0 }}>
                  {resumo.temas.map((item) => (
                    <li
                      key={`${item.disciplina}-${item.tema}`}
                      style={{
                        display: "flex",
                        gap: "0.65rem",
                        alignItems: "flex-start",
                        background: "var(--bg-secundario)",
                        borderRadius: 14,
                        padding: "0.7rem 0.8rem",
                        lineHeight: 1.45,
                        minWidth: 0,
                      }}
                    >
                      <span aria-hidden="true">{item.icone}</span>
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                        <strong>{item.tema}</strong>
                        <span style={{ display: "block", color: "var(--text-secundario)", fontSize: "0.86rem", fontWeight: 700 }}>
                          {item.disciplina}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p style={texto}>
                As missões concluídas estão contadas acima. Os títulos dos
                temas não ficaram registrados nessas missões antigas.
              </p>
            )}
          </section>

          <div className="sobe" style={{ textAlign: "center" }}>
            {botaoProximaPagina(2, "E o que vem a seguir? →")}
          </div>
        </>
      )}
    </div>
  );

  const pagina3 = (
    <div className="plano-expirado-conteudo">
      <div className="sobe">
        <p style={rotuloSecao}>Assinando, a trilha continua</p>
        <h2 style={tituloSecao}>
          O que {primeiroNome || "a criança"} pode aprender
          {resumo?.serie ? ` no ${resumo.serie}º ano` : ""}
        </h2>
        <p style={texto}>
          Toque em uma matéria para ver os assuntos da sequência. É uma
          prévia organizada — sem abrir missão antiga nem sair para outro
          lugar do aplicativo.
        </p>
      </div>

      <div
        className="sobe"
        role="group"
        aria-label="Escolher matéria para ver a prévia"
        style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem" }}
      >
        {DISCIPLINAS_RESUMO.map((item) => {
          const selecionada = item.id === disciplina.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selecionada}
              onClick={() => setDisciplinaSelecionada(item.id)}
              style={{
                minHeight: 50,
                padding: "0.65rem 0.85rem",
                borderRadius: 999,
                border: selecionada
                  ? "2px solid var(--accent)"
                  : "1.5px solid var(--borda)",
                background: selecionada ? "var(--accent)" : "var(--bg-card)",
                color: selecionada ? "var(--sobre-accent)" : "var(--text-principal)",
                fontWeight: 900,
                lineHeight: 1.3,
                cursor: "pointer",
                overflowWrap: "anywhere",
                transition: reduzirMovimento
                  ? "none"
                  : "background 0.25s, color 0.25s, border-color 0.25s",
              }}
            >
              {item.icone} {item.label}
            </button>
          );
        })}
      </div>

      {assuntos.length > 0 ? (
        <div key={disciplina.id} className="plano-expirado-troca" style={{ display: "grid", gap: "0.8rem" }}>
          {assuntos.map((assunto) => (
            <article
              key={assunto.rotulo}
              style={{
                border: "1.5px solid var(--borda)",
                background: "var(--bg-card)",
                boxShadow: "var(--sombra)",
                borderRadius: 16,
                padding: "0.95rem",
                minWidth: 0,
              }}
            >
              <p
                style={{
                  margin: "0 0 0.3rem",
                  color: "var(--accent)",
                  fontSize: "0.8rem",
                  fontWeight: 900,
                  lineHeight: 1.4,
                }}
              >
                {assunto.rotulo}
              </p>
              <h3 style={{ fontSize: "1.08rem", lineHeight: 1.35, margin: "0 0 0.65rem", overflowWrap: "anywhere" }}>
                {disciplina.icone} {assunto.titulo}
              </h3>
              {assunto.topicos.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                  {assunto.topicos.map((topico) => (
                    <span
                      key={topico}
                      style={{
                        background: "var(--bg-secundario)",
                        border: "1px solid var(--borda)",
                        borderRadius: 999,
                        padding: "0.38rem 0.65rem",
                        fontSize: "0.88rem",
                        fontWeight: 750,
                        lineHeight: 1.35,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {topico}
                    </span>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="sobe" style={texto}>
          As cinco matérias continuam na trilha: Matemática, Português,
          Ciências, História e Geografia, nos assuntos da série da criança.
        </p>
      )}

      <div className="sobe" style={{ textAlign: "center" }}>
        {botaoProximaPagina(3, "Vídeos e plano da família →")}
      </div>
    </div>
  );

  const pagina4 = (
    <div className="plano-expirado-conteudo">
      <div className="sobe">
        <p style={rotuloSecao}>Para continuar</p>
        <h2 style={tituloSecao}>Vídeos do tema e plano da família</h2>
      </div>

      <section
        className="sobe"
        aria-label="Vídeos do assunto"
        style={{
          border: "1.5px solid var(--borda)",
          borderRadius: 18,
          overflow: "hidden",
          background: "var(--bg-card)",
          boxShadow: "var(--sombra)",
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: "relative",
            aspectRatio: "16 / 7",
            minHeight: 128,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background:
              "linear-gradient(135deg, #0F766E 0%, #0F4C5C 58%, #1E293B 100%)",
            color: "#FFFFFF",
            textAlign: "center",
            padding: "1rem",
            boxSizing: "border-box",
          }}
        >
          <span
            style={{
              position: "absolute",
              top: "0.8rem",
              left: "0.8rem",
              background: "rgba(255,255,255,0.16)",
              border: "1px solid rgba(255,255,255,0.35)",
              borderRadius: 999,
              padding: "0.3rem 0.65rem",
              fontSize: "0.76rem",
              fontWeight: 900,
            }}
          >
            PRÉVIA
          </span>
          <span>
            <span
              className="plano-expirado-play"
              style={{
                width: 56,
                height: 56,
                margin: "0 auto 0.45rem",
                borderRadius: "50%",
                background: "#FFFFFF",
                color: "#0F766E",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.3rem",
                fontWeight: 900,
              }}
            >
              ▶
            </span>
            <strong style={{ display: "block", lineHeight: 1.35, overflowWrap: "anywhere" }}>
              Vídeo principal sobre {assuntoPrincipal}
            </strong>
            <span style={{ display: "block", marginTop: "0.3rem", fontSize: "0.88rem", lineHeight: 1.4 }}>
              🔒 Libera com a assinatura
            </span>
          </span>
        </div>
        <div style={{ padding: "0.95rem" }}>
          <h3 style={{ fontSize: "1.02rem", lineHeight: 1.35, margin: "0 0 0.45rem" }}>
            🎬 Vídeos do assunto, dentro do EduPlay
          </h3>
          <p style={texto}>
            Ao terminar uma missão, aparecem até três vídeos sobre aquele
            tema: um principal e outros para aprofundar. Eles são
            organizados para tocar dentro do aplicativo, sem a criança
            precisar procurar vídeo aleatório.
            A busca usa proteção rigorosa e filtro pela série; mesmo assim,
            o EduPlay recomenda assistir com um adulto por perto.
          </p>
          <div style={{ display: "grid", gap: "0.45rem", marginTop: "0.8rem" }}>
            {["1 vídeo principal do tema", "Até 2 vídeos para aprofundar"].map((item) => (
              <div
                key={item}
                style={{
                  display: "flex",
                  gap: "0.6rem",
                  alignItems: "center",
                  background: "var(--bg-secundario)",
                  border: "1px solid var(--borda)",
                  borderRadius: 12,
                  padding: "0.65rem 0.75rem",
                  fontWeight: 800,
                  lineHeight: 1.4,
                }}
              >
                <span aria-hidden="true">▶️</span>
                <span>{item}</span>
                <span aria-hidden="true" style={{ marginLeft: "auto" }}>🔒</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ul
        className="sobe"
        style={{
          display: "grid",
          gap: "0.6rem",
          listStyle: "none",
          padding: 0,
          margin: 0,
        }}
      >
        {[
          "Missões nos dias de aula, alinhadas ao Currículo Paulista e à BNCC.",
          "Leitura curta, quiz, atividade e explicação com as próprias palavras.",
          "Revisão dos assuntos que precisam de mais atenção.",
          "Preparação desde a base para Etec, Fatec e colégios federais.",
          "Painel do responsável para acompanhar notas, evolução e relatórios.",
        ].map((beneficio) => (
          <li key={beneficio} style={{ display: "flex", gap: "0.6rem", lineHeight: 1.5, minWidth: 0 }}>
            <span aria-hidden="true">✅</span>
            <span style={{ overflowWrap: "anywhere" }}>{beneficio}</span>
          </li>
        ))}
      </ul>

      <section
        className="sobe"
        style={{
          ...cartao,
          textAlign: "center",
          borderColor: "var(--accent)",
        }}
        aria-labelledby="plano-familia"
      >
        <h3 id="plano-familia" style={{ ...tituloSecao, marginBottom: "0.2rem" }}>
          Plano família
        </h3>
        <p
          style={{
            margin: "0.35rem 0",
            color: "var(--accent)",
            fontSize: "2rem",
            fontWeight: 900,
            lineHeight: 1.2,
            overflowWrap: "anywhere",
          }}
        >
          {precoTexto(1)}
        </p>
        <p style={{ ...texto, fontWeight: 750 }}>para 1 filho</p>
        <p style={{ ...texto, marginTop: "0.65rem", fontSize: "0.92rem" }}>
          {tabelaPrecosTexto()}.
        </p>
        <p style={{ ...texto, marginTop: "0.65rem", fontSize: "0.9rem", fontWeight: 750 }}>
          Cancele quando quiser • Sem fidelidade • Pagamento seguro via
          Mercado Pago
        </p>
        <div style={{ display: "grid", gap: "0.7rem", marginTop: "1rem" }}>
          {botaoAssinar("Sou o responsável — assinar e liberar")}
          {botaoWhatsApp("final")}
        </div>
      </section>
    </div>
  );

  const paginas = [pagina1, pagina2, pagina3, pagina4];
  const ultimaPagina = pagina === TOTAL_PAGINAS_EXPIRADO - 1;

  return (
    <main
      className="plano-expirado-tela"
      style={{
        background:
          "radial-gradient(circle at 50% 0%, var(--verde-muito-claro) 0%, var(--bg-principal) 46%)",
        color: "var(--text-principal)",
        fontFamily: "'Nunito', sans-serif",
      }}
    >
      <style>{`
        .plano-expirado-tela {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-sizing: border-box;
        }
        .plano-expirado-pagina {
          flex: 0 0 100%;
          width: 100%;
          min-width: 0;
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior: contain;
          -webkit-overflow-scrolling: touch;
          padding: 0.6rem 1rem 1.1rem;
          box-sizing: border-box;
        }
        .plano-expirado-conteudo {
          width: 100%;
          max-width: 620px;
          margin: 0 auto;
          display: grid;
          gap: 0.9rem;
          min-width: 0;
        }
        .plano-expirado-mascote {
          width: min(6.2rem, 42vw);
          margin: 0 auto;
          color: var(--verde-azulado);
        }
        .plano-expirado-mascote svg { display: block; width: 100%; height: auto; overflow: visible; }
        .plano-expirado-livro { animation: planoExpiradoRespirar 3.6s ease-in-out infinite; transform-origin: 110px 92px; }
        .plano-expirado-cadeado { animation: planoExpiradoCadeado 3.6s ease-in-out infinite; transform-origin: 110px 108px; }
        .plano-expirado-z {
          fill: var(--verde-azulado);
          font-family: 'Fredoka', sans-serif;
          font-weight: 700;
          opacity: 0;
          animation: planoExpiradoZ 3.6s ease-in-out infinite;
        }
        .plano-expirado-z1 { font-size: 17px; }
        .plano-expirado-z2 { font-size: 22px; animation-delay: .55s; }
        .plano-expirado-z3 { font-size: 28px; animation-delay: 1.1s; }
        @keyframes planoExpiradoRespirar {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-3px) scale(1.012); }
        }
        @keyframes planoExpiradoCadeado {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(2px) rotate(-1.2deg); }
        }
        @keyframes planoExpiradoZ {
          0% { opacity: 0; transform: translateY(5px); }
          35%, 70% { opacity: .82; }
          100% { opacity: 0; transform: translateY(-7px); }
        }
        /* Entrada suave dos blocos da página que abre. */
        .plano-expirado-pagina.ativa .sobe {
          animation: planoExpiradoSubir 0.5s ease both;
        }
        .plano-expirado-pagina.ativa .sobe:nth-child(2) { animation-delay: 0.07s; }
        .plano-expirado-pagina.ativa .sobe:nth-child(3) { animation-delay: 0.14s; }
        .plano-expirado-pagina.ativa .sobe:nth-child(4) { animation-delay: 0.21s; }
        .plano-expirado-pagina.ativa .sobe:nth-child(5) { animation-delay: 0.28s; }
        .plano-expirado-pagina.ativa .sobe:nth-child(6) { animation-delay: 0.35s; }
        @keyframes planoExpiradoSubir {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        /* Troca de matéria na prévia. */
        .plano-expirado-troca { animation: planoExpiradoTroca 0.35s ease both; }
        @keyframes planoExpiradoTroca {
          from { opacity: 0; transform: translateY(10px) scale(0.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .plano-expirado-seta {
          display: inline-block;
          animation: planoExpiradoSeta 1.6s ease-in-out infinite;
        }
        @keyframes planoExpiradoSeta {
          0%, 100% { transform: translateX(0); }
          50% { transform: translateX(5px); }
        }
        .plano-expirado-play {
          animation: planoExpiradoPlay 2.4s ease-in-out infinite;
        }
        @keyframes planoExpiradoPlay {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,255,255,0.45); }
          50% { transform: scale(1.06); box-shadow: 0 0 0 12px rgba(255,255,255,0); }
        }
        .plano-expirado-pontos {
          display: inline-block;
          animation: planoExpiradoPontos 1.2s ease-in-out infinite;
        }
        @keyframes planoExpiradoPontos {
          0%, 100% { opacity: 0.25; }
          50% { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .plano-expirado-livro,
          .plano-expirado-cadeado,
          .plano-expirado-z,
          .plano-expirado-pagina.ativa .sobe,
          .plano-expirado-troca,
          .plano-expirado-seta,
          .plano-expirado-play,
          .plano-expirado-pontos { animation: none; }
          .plano-expirado-z { opacity: .72; }
        }
      `}</style>

      {/* Topo: sair sempre acessível + tema */}
      <header
        style={{
          flex: "0 0 auto",
          width: "100%",
          maxWidth: 620,
          margin: "0 auto",
          padding: "0.45rem 1rem 0.1rem",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.6rem",
        }}
      >
        <button
          type="button"
          onClick={() => setConfirmandoSaida(true)}
          style={{
            minHeight: 44,
            padding: "0.5rem 0.8rem",
            borderRadius: 999,
            border: "1.5px solid var(--borda)",
            background: "var(--bg-card)",
            color: "var(--text-secundario)",
            fontSize: "0.85rem",
            fontWeight: 900,
            lineHeight: 1.3,
            cursor: "pointer",
            overflowWrap: "anywhere",
          }}
        >
          Sair / trocar de usuário
        </button>
        <p
          role="status"
          style={{
            ...texto,
            textAlign: "center",
            fontSize: "0.82rem",
            fontWeight: 800,
            lineHeight: 1.3,
            minWidth: 0,
          }}
        >
          Página {pagina + 1} de {TOTAL_PAGINAS_EXPIRADO}
          <span style={{ display: "block", color: "var(--accent)" }}>
            {ROTULOS_PAGINAS_EXPIRADO[pagina]}
          </span>
        </p>
        <button
          type="button"
          onClick={alternarTema}
          aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}
          style={{
            width: 44,
            height: 44,
            flex: "0 0 auto",
            borderRadius: 14,
            border: "1.5px solid var(--borda)",
            background: "var(--bg-card)",
            color: "var(--text-principal)",
            fontSize: "1.1rem",
            cursor: "pointer",
          }}
        >
          {escuro ? "☀️" : "🌙"}
        </button>
      </header>

      {/* Barrinha de progresso tipo stories (tocável) */}
      <nav
        aria-label="Páginas desta tela"
        style={{
          flex: "0 0 auto",
          width: "100%",
          maxWidth: 620,
          margin: "0 auto",
          padding: "0.1rem 1rem 0.2rem",
          boxSizing: "border-box",
          display: "flex",
          gap: "0.4rem",
        }}
      >
        {ROTULOS_PAGINAS_EXPIRADO.map((rotulo, indice) => (
          <button
            key={rotulo}
            type="button"
            onClick={() => irPara(indice)}
            aria-label={`Ir para a página ${indice + 1} de ${TOTAL_PAGINAS_EXPIRADO}: ${rotulo}`}
            aria-current={indice === pagina ? "page" : undefined}
            style={{
              flex: 1,
              minHeight: 20,
              padding: "0.45rem 0",
              border: "none",
              background: "transparent",
              cursor: "pointer",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "block",
                height: 5,
                borderRadius: 999,
                background:
                  indice <= pagina ? "var(--accent)" : "var(--bg-terciario)",
                transition: reduzirMovimento ? "none" : "background 0.35s",
              }}
            />
          </button>
        ))}
      </nav>

      {/* Páginas que deslizam acompanhando o dedo */}
      <div
        style={{ flex: "1 1 auto", minHeight: 0, overflow: "hidden", touchAction: "pan-y" }}
        onTouchStart={aoTocar}
        onTouchMove={aoMoverToque}
        onTouchEnd={aoSoltarToque}
        onTouchCancel={aoSoltarToque}
      >
        <div
          style={{
            display: "flex",
            height: "100%",
            transform: `translateX(calc(${-pagina * 100}% + ${arrasto || 0}px))`,
            transition:
              arrasto !== null || reduzirMovimento
                ? "none"
                : "transform 0.45s cubic-bezier(0.22, 0.9, 0.3, 1)",
          }}
        >
          {paginas.map((conteudo, indice) => (
            <section
              key={ROTULOS_PAGINAS_EXPIRADO[indice]}
              ref={(elemento) => {
                paginasRef.current[indice] = elemento;
                if (elemento) elemento.inert = indice !== pagina;
              }}
              className={`plano-expirado-pagina${indice === pagina ? " ativa" : ""}`}
              aria-hidden={indice !== pagina}
              aria-label={`Página ${indice + 1} de ${TOTAL_PAGINAS_EXPIRADO}: ${ROTULOS_PAGINAS_EXPIRADO[indice]}`}
              style={{
                visibility:
                  indice === pagina ||
                  indice === paginaAssentada ||
                  arrasto !== null
                    ? "visible"
                    : "hidden",
              }}
            >
              {conteudo}
            </section>
          ))}
        </div>
      </div>

      {/* Rodapé fixo: navegar + assinar sempre visível */}
      <footer
        style={{
          flex: "0 0 auto",
          width: "100%",
          maxWidth: 620,
          margin: "0 auto",
          padding:
            "0.4rem 1rem calc(0.75rem + env(safe-area-inset-bottom, 0px))",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "stretch",
          gap: "0.55rem",
        }}
      >
        <button
          type="button"
          onClick={() => irPara((atual) => atual - 1)}
          disabled={pagina === 0}
          aria-label="Voltar para a página anterior"
          style={{
            flex: "0 0 auto",
            minWidth: "4.4rem",
            padding: "0.45rem 0.5rem",
            borderRadius: 999,
            border: "1.5px solid var(--borda)",
            background: "var(--bg-card)",
            color: "var(--text-principal)",
            fontWeight: 900,
            lineHeight: 1.25,
            cursor: pagina === 0 ? "default" : "pointer",
            opacity: pagina === 0 ? 0.4 : 1,
          }}
        >
          <span aria-hidden="true" style={{ display: "block", fontSize: "1.05rem" }}>←</span>
          <span style={{ display: "block", fontSize: "0.72rem" }}>Anterior</span>
        </button>
        <div style={{ flex: "1 1 auto", minWidth: 0, display: "flex" }}>
          {botaoAssinar("Sou o responsável — assinar e liberar")}
        </div>
        <button
          type="button"
          onClick={() => irPara(ultimaPagina ? 0 : pagina + 1)}
          aria-label={
            ultimaPagina
              ? "Rever esta tela do início"
              : "Ir para a próxima página"
          }
          style={{
            flex: "0 0 auto",
            minWidth: "4.4rem",
            padding: "0.45rem 0.5rem",
            borderRadius: 999,
            border: "2px solid var(--accent)",
            background: "var(--bg-card)",
            color: "var(--accent)",
            fontWeight: 900,
            lineHeight: 1.25,
            cursor: "pointer",
          }}
        >
          <span aria-hidden="true" style={{ display: "block", fontSize: "1.05rem" }}>
            {ultimaPagina ? "↺" : "→"}
          </span>
          <span style={{ display: "block", fontSize: "0.72rem" }}>
            {ultimaPagina ? "Rever" : "Próxima"}
          </span>
        </button>
      </footer>

      {confirmandoSaida && (
        <div
          role="presentation"
          onClick={() => setConfirmandoSaida(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 60,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            boxSizing: "border-box",
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sair-titulo"
            onClick={(evento) => evento.stopPropagation()}
            style={{ ...cartao, width: "100%", maxWidth: 440 }}
          >
            <p
              id="sair-titulo"
              style={{ ...texto, fontWeight: 850, color: "var(--text-principal)", fontSize: "1.05rem" }}
            >
              Sair desta conta neste aparelho?
            </p>
            <p style={{ ...texto, marginTop: "0.4rem", fontSize: "0.92rem" }}>
              O progresso continua guardado. Para voltar, será preciso usar
              o código da criança de novo.
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))",
                gap: "0.65rem",
                marginTop: "0.9rem",
              }}
            >
              <button
                type="button"
                onClick={trocarUsuario}
                style={{
                  minHeight: 52,
                  padding: "0.75rem",
                  border: "none",
                  borderRadius: 999,
                  background: "var(--accent)",
                  color: "var(--sobre-accent)",
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                Sim, sair
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmandoSaida(false)}
                style={{
                  minHeight: 52,
                  padding: "0.75rem",
                  borderRadius: 999,
                  border: "1.5px solid var(--borda)",
                  background: "transparent",
                  color: "var(--text-principal)",
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                Continuar aqui
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
