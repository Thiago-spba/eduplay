import { useCallback, useEffect, useMemo, useState } from "react";
import { useTema } from "../context/ThemeContext";
import { precoTexto, tabelaPrecosTexto } from "../utils/precos";
import {
  DISCIPLINAS_RESUMO,
  resumirAprendizado,
} from "../utils/resumoAprendizado";
import { assuntosDaSerie } from "../utils/curriculoPrevia";

// Tela única da criança com plano expirado. Ela é uma pausa clara, não
// uma porta escondida para o resto do app: mostra o aprendizado real,
// o que a assinatura libera e só oferece assinar, avisar o responsável
// ou trocar de usuário. Missões antigas, trilha, mapa e conquistas não
// são navegáveis a partir daqui.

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

const cartao = {
  background: "var(--bg-card)",
  border: "1.5px solid var(--borda)",
  borderRadius: 20,
  padding: "1.1rem",
  boxShadow: "var(--sombra)",
  minWidth: 0,
};

const tituloSecao = {
  fontSize: "1.25rem",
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

  const carregarResumo = useCallback(async () => {
    if (!codigo) {
      setEstadoResumo("erro");
      return;
    }
    setEstadoResumo("carregando");
    try {
      const [{ auth }, { onAuthStateChanged, signInAnonymously }, db] =
        await Promise.all([
          import("../services/auth"),
          import("firebase/auth"),
          import("../services/db"),
        ]);

      // Espera a sessão atual antes de criar login anônimo: assim, se o
      // responsável estiver logado neste aparelho, a sessão dele não é
      // substituída só para mostrar o resumo da criança.
      const usuarioAtual = await new Promise((resolve) => {
        let resolvido = false;
        const concluir = (usuario) => {
          if (resolvido) return;
          resolvido = true;
          resolve(usuario || null);
        };
        const cancelar = onAuthStateChanged(
          auth,
          (usuario) => {
            cancelar();
            concluir(usuario);
          },
          () => concluir(auth.currentUser),
        );
        window.setTimeout(() => concluir(auth.currentUser), 2500);
      });
      if (!usuarioAtual) await signInAnonymously(auth);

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

  const acoesPrincipais = (idPrefixo) => (
    <div style={{ display: "grid", gap: "0.7rem" }}>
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
        Sou o responsável — assinar e liberar
      </button>
      <a
        href={linkWhatsApp}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          setAvisoWhatsApp(
            "Abrindo o WhatsApp com a mensagem pronta — é só escolher seu responsável e enviar.",
          )
        }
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

  return (
    <main
      style={{
        minHeight: "100dvh",
        background:
          "radial-gradient(circle at 50% 0%, var(--verde-muito-claro) 0%, var(--bg-principal) 46%)",
        color: "var(--text-principal)",
        fontFamily: "'Nunito', sans-serif",
        padding: "1rem 1rem 6.5rem",
        boxSizing: "border-box",
        overflowX: "hidden",
      }}
    >
      <style>{`
        .plano-expirado-mascote {
          width: min(15rem, 78vw);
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
        @media (prefers-reduced-motion: reduce) {
          .plano-expirado-livro,
          .plano-expirado-cadeado,
          .plano-expirado-z { animation: none; }
          .plano-expirado-z { opacity: .72; }
        }
      `}</style>

      <div style={{ width: "100%", maxWidth: 620, margin: "0 auto", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.4rem" }}>
          <button
            type="button"
            onClick={alternarTema}
            aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              border: "1.5px solid var(--borda)",
              background: "var(--bg-card)",
              color: "var(--text-principal)",
              fontSize: "1.15rem",
              cursor: "pointer",
            }}
          >
            {escuro ? "☀️" : "🌙"}
          </button>
        </div>

        <section style={{ textAlign: "center", padding: "0.2rem 0 1.2rem" }}>
          <MascoteDescansando />
          <p
            style={{
              display: "inline-block",
              maxWidth: "100%",
              margin: "0.2rem 0 0.8rem",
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
              fontSize: "clamp(1.85rem, 8vw, 2.65rem)",
              lineHeight: 1.16,
              margin: "0 0 0.75rem",
              overflowWrap: "anywhere",
            }}
          >
            {primeiroNome
              ? `${primeiroNome}, suas missões estão descansando`
              : "Suas missões estão descansando"}
          </h1>
          <p
            style={{
              ...texto,
              maxWidth: 540,
              margin: "0 auto",
              fontSize: "1.05rem",
              fontWeight: 700,
            }}
          >
            Para voltar a estudar aqui, seu responsável precisa assinar o
            EduPlay. Depois que o pagamento for confirmado, as missões novas
            são liberadas e você continua de onde parou.
          </p>
        </section>

        <section
          aria-label="O que aconteceu"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr))",
            gap: "0.75rem",
            marginBottom: "1rem",
          }}
        >
          {[
            {
              icone: "🎁",
              titulo: "Os 5 dias grátis terminaram",
              detalhe:
                "Eles já foram usados nesta conta e não começam de novo.",
            },
            {
              icone: "🔑",
              titulo: "A chave só abre o app",
              detalhe:
                "Não é erro da sua chave. Quem libera as missões é o plano.",
            },
            {
              icone: "💚",
              titulo: "Seu progresso está guardado",
              detalhe:
                "Nada do que você já fez se perde enquanto espera.",
            },
          ].map((item) => (
            <article key={item.titulo} style={cartao}>
              <div aria-hidden="true" style={{ fontSize: "1.55rem", marginBottom: "0.35rem" }}>
                {item.icone}
              </div>
              <h2 style={{ fontSize: "1rem", lineHeight: 1.35, margin: "0 0 0.35rem" }}>
                {item.titulo}
              </h2>
              <p style={{ ...texto, fontSize: "0.92rem" }}>{item.detalhe}</p>
            </article>
          ))}
        </section>

        <div style={{ marginBottom: "1.25rem" }}>{acoesPrincipais("topo")}</div>

        <section style={{ ...cartao, marginBottom: "1rem" }} aria-labelledby="ja-aprendeu">
          <p
            style={{
              margin: "0 0 0.25rem",
              color: "var(--accent)",
              fontSize: "0.78rem",
              fontWeight: 900,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Progresso real desta conta
          </p>
          <h2 id="ja-aprendeu" style={tituloSecao}>
            O que {primeiroNome || "a criança"} já aprendeu
          </h2>

          {estadoResumo === "carregando" && (
            <p role="status" style={texto}>
              Carregando o progresso real desta conta…
            </p>
          )}

          {estadoResumo === "erro" && (
            <div>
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
            <div>
              <p style={{ ...texto, fontSize: "1rem" }}>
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
          )}

          {estadoResumo === "pronto" && resumo?.comecou && (
            <div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 7.2rem), 1fr))",
                  gap: "0.65rem",
                  margin: "0.8rem 0 1rem",
                }}
              >
                {[
                  {
                    valor: resumo.missoesFeitas,
                    rotulo: resumo.missoesFeitas === 1 ? "missão concluída" : "missões concluídas",
                  },
                  { valor: `${resumo.xp} XP`, rotulo: "progresso guardado" },
                  ...(resumo.diasEstudados > 0
                    ? [
                        {
                          valor: resumo.diasEstudados,
                          rotulo:
                            resumo.diasEstudados === 1
                              ? "dia de estudo"
                              : "dias de estudo",
                        },
                      ]
                    : []),
                  ...(resumo.mediaPercentual > 0
                    ? [{ valor: `${resumo.mediaPercentual}%`, rotulo: "média nas missões" }]
                    : []),
                  { valor: `Nível ${resumo.nivel}`, rotulo: "na trilha do saber" },
                ].map((estatistica) => (
                  <div
                    key={estatistica.rotulo}
                    style={{
                      background: "var(--bg-secundario)",
                      border: "1px solid var(--borda)",
                      borderRadius: 16,
                      padding: "0.8rem 0.65rem",
                      textAlign: "center",
                      minWidth: 0,
                    }}
                  >
                    <strong
                      style={{
                        display: "block",
                        color: "var(--accent)",
                        fontSize: "1.35rem",
                        lineHeight: 1.2,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {estatistica.valor}
                    </strong>
                    <span style={{ color: "var(--text-secundario)", fontSize: "0.82rem", fontWeight: 800, lineHeight: 1.35 }}>
                      {estatistica.rotulo}
                    </span>
                  </div>
                ))}
              </div>

              {resumo.disciplinas.length > 0 && (
                <>
                  <h3 style={{ fontSize: "1rem", margin: "0 0 0.55rem" }}>
                    Matérias já estudadas
                  </h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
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
                </>
              )}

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
            </div>
          )}
        </section>

        <section style={{ ...cartao, marginBottom: "1rem" }} aria-labelledby="pode-aprender">
          <p
            style={{
              margin: "0 0 0.25rem",
              color: "var(--accent)",
              fontSize: "0.78rem",
              fontWeight: 900,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Assinando, a trilha continua
          </p>
          <h2 id="pode-aprender" style={tituloSecao}>
            O que {primeiroNome || "a criança"} pode aprender
            {resumo?.serie ? ` no ${resumo.serie}º ano` : ""}
          </h2>
          <p style={texto}>
            Toque em uma matéria para ver os assuntos da sequência. É uma
            prévia organizada — sem abrir missão antiga nem sair para outro
            lugar do aplicativo.
          </p>

          <div
            role="group"
            aria-label="Escolher matéria para ver a prévia"
            style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", margin: "1rem 0" }}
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
                    background: selecionada ? "var(--accent)" : "var(--bg-secundario)",
                    color: selecionada ? "#FFFFFF" : "var(--text-principal)",
                    fontWeight: 900,
                    lineHeight: 1.3,
                    cursor: "pointer",
                    overflowWrap: "anywhere",
                  }}
                >
                  {item.icone} {item.label}
                </button>
              );
            })}
          </div>

          {assuntos.length > 0 ? (
            <div style={{ display: "grid", gap: "0.8rem" }}>
              {assuntos.map((assunto) => (
                <article
                  key={assunto.rotulo}
                  style={{
                    border: "1.5px solid var(--borda)",
                    background: "var(--bg-secundario)",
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
                            background: "var(--bg-card)",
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
            <p style={{ ...texto, marginTop: "0.8rem" }}>
              As cinco matérias continuam na trilha: Matemática, Português,
              Ciências, História e Geografia, nos assuntos da série da criança.
            </p>
          )}

          <div
            style={{
              marginTop: "1rem",
              border: "1.5px solid var(--borda)",
              borderRadius: 18,
              overflow: "hidden",
              background: "var(--bg-secundario)",
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: "relative",
                aspectRatio: "16 / 8",
                minHeight: 150,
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
                  style={{
                    width: 64,
                    height: 64,
                    margin: "0 auto 0.55rem",
                    borderRadius: "50%",
                    background: "#FFFFFF",
                    color: "#0F766E",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.45rem",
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
                      background: "var(--bg-card)",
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
          </div>

          <ul
            style={{
              display: "grid",
              gap: "0.65rem",
              listStyle: "none",
              padding: 0,
              margin: "1rem 0 0",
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
        </section>

        <section
          style={{
            ...cartao,
            textAlign: "center",
            borderColor: "var(--accent)",
            marginBottom: "1rem",
          }}
          aria-labelledby="plano-familia"
        >
          <p
            style={{
              margin: "0 0 0.3rem",
              color: "var(--accent)",
              fontSize: "0.78rem",
              fontWeight: 900,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Para continuar
          </p>
          <h2 id="plano-familia" style={tituloSecao}>
            Plano família
          </h2>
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
          <div style={{ marginTop: "1rem" }}>{acoesPrincipais("final")}</div>
        </section>

        <section style={{ textAlign: "center", padding: "0.4rem 0 0" }}>
          {!confirmandoSaida ? (
            <button
              type="button"
              onClick={() => setConfirmandoSaida(true)}
              style={{
                minHeight: 52,
                padding: "0.75rem 1.1rem",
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
          ) : (
            <div
              role="alert"
              style={{
                ...cartao,
                maxWidth: 460,
                margin: "0 auto",
              }}
            >
              <p style={{ ...texto, fontWeight: 850, color: "var(--text-principal)" }}>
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
                    color: "#FFFFFF",
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  Sim, sair
                </button>
                <button
                  type="button"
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
          )}
        </section>
      </div>
    </main>
  );
}
