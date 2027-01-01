import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getFunctions, httpsCallable } from "firebase/functions";
import { useTema } from "../context/ThemeContext";
import { interessadosParaCsv } from "../utils/interessadosDemo";
import AdminFamilias from "../components/AdminFamilias";

const ADMIN_EMAIL = "thiago.rpba@gmail.com";


// ── Fila de revisão pedagógica ──
// Itens que o validador sinalizou, para Thiago (professor) e Lu (pedagoga)
// revisarem. A revisão humana é focada nestes itens sinalizados — não é
// revisão de todo o conteúdo gerado. Só o admin vê (função no servidor
// confere e-mail verificado; a coleção é negada ao cliente nas rules).
const NOMES_DISC = { historia: "História", geografia: "Geografia", matematica: "Matemática", ciencias: "Ciências", portugues: "Português" };
const NOMES_SERIE = { "6ano": "6º ano", "7ano": "7º ano", "8ano": "8º ano", "9ano": "9º ano" };
const NOMES_BIM = { "1bimestre": "1º bimestre", "2bimestre": "2º bimestre", "3bimestre": "3º bimestre", "4bimestre": "4º bimestre" };

function PerguntasRevisao({ titulo, perguntas, c }) {
  if (!perguntas?.length) return null;
  return (
    <div style={{ marginTop: 10 }}>
      <p style={{ fontSize: "0.78rem", fontWeight: 800, color: c.texto, margin: "0 0 6px" }}>{titulo}</p>
      {perguntas.map((q, i) => (
        <div key={i} style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 12, padding: "10px 12px", marginBottom: 8 }}>
          <p style={{ fontSize: "0.85rem", fontWeight: 700, color: c.texto, margin: "0 0 6px", lineHeight: 1.45 }}>{i + 1}. {q.pergunta}</p>
          {(q.opcoes || []).map((op, j) => (
            <p key={j} style={{ fontSize: "0.82rem", color: j === q.correta ? c.accent : c.textoSub, fontWeight: j === q.correta ? 800 : 600, margin: "0 0 3px", lineHeight: 1.4 }}>
              {j === q.correta ? "✅ " : "• "}{op}
            </p>
          ))}
          {q.explicacao && (
            <p style={{ fontSize: "0.78rem", color: c.textoSub, margin: "6px 0 0", lineHeight: 1.45 }}>Explicação: {q.explicacao}</p>
          )}
        </div>
      ))}
    </div>
  );
}

function FilaRevisao({ c }) {
  const [itens, setItens] = useState(null);
  const [erro, setErro] = useState("");
  const [concluindo, setConcluindo] = useState("");

  const carregar = async () => {
    setErro("");
    try {
      const fn = httpsCallable(getFunctions(undefined, "us-central1"), "listarFilaRevisao");
      const resp = await fn({});
      setItens(resp.data?.itens || []);
    } catch {
      setErro("Não foi possível carregar a fila. Verifique a conexão e toque em atualizar.");
      setItens([]);
    }
  };
  useEffect(() => { carregar(); }, []);

  const concluir = async (id, decisao) => {
    setConcluindo(id + decisao);
    try {
      const fn = httpsCallable(getFunctions(undefined, "us-central1"), "marcarRevisaoConcluida");
      await fn({ id, decisao });
      setItens((prev) => (prev || []).filter((i) => i.id !== id));
    } catch {
      setErro("Não foi possível concluir este item. Tente de novo.");
    } finally {
      setConcluindo("");
    }
  };

  return (
    <div style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
      <p style={{ fontSize: "0.8rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
        🧑‍🏫 Fila de revisão pedagógica {itens ? `(${itens.length})` : ""}
      </p>
      <p style={{ fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.5, margin: "0 0 12px" }}>
        Aqui aparecem só os itens que o validador automático sinalizou para
        revisão humana — você e a Lu conferem estes. O restante das missões
        passa pela revisão automática de coerência.
      </p>
      <button onClick={carregar} style={{ minHeight: 48, padding: "8px 16px", borderRadius: 10, border: `2px solid ${c.accent}`, background: "transparent", color: c.accent, fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", marginBottom: 12 }}>
        Atualizar fila
      </button>
      {erro && <p role="alert" style={{ fontSize: "0.82rem", color: "var(--danger-text)", fontWeight: 700, margin: "0 0 12px", lineHeight: 1.45 }}>⚠️ {erro}</p>}
      {itens === null ? (
        <p role="status" style={{ color: c.textoSub, fontSize: "0.85rem" }}>Carregando a fila...</p>
      ) : itens.length === 0 ? (
        <p style={{ color: c.textoSub, fontSize: "0.88rem", lineHeight: 1.5, margin: 0 }}>
          ✅ Nenhum item aguardando revisão. Quando o validador sinalizar
          alguma questão, ela aparece aqui.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {itens.map((item) => (
            <div key={item.id} style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 16px" }}>
              <p style={{ fontSize: "0.75rem", fontWeight: 800, color: c.accent, textTransform: "uppercase", margin: "0 0 4px", lineHeight: 1.4 }}>
                {NOMES_DISC[item.disciplina] || item.disciplina} · {NOMES_SERIE[item.serie] || item.serie} · {NOMES_BIM[item.bimestre] || item.bimestre}
                {item.criancaNome ? ` · ${item.criancaNome}` : ""}
                {item.origem ? ` · ${item.origem}` : ""}
              </p>
              <p style={{ fontSize: "0.95rem", fontWeight: 800, color: c.texto, margin: "0 0 6px", lineHeight: 1.4 }}>{item.titulo || item.tema || "Missão sem título"}</p>
              {(item.motivos || []).map((m, i) => (
                <p key={i} style={{ fontSize: "0.82rem", color: c.aviso, background: "#F59E0B18", border: `1.5px solid ${c.aviso}`, borderRadius: 10, padding: "8px 10px", margin: "0 0 6px", lineHeight: 1.45 }}>
                  ⚠️ {m}
                </p>
              ))}
              {item.resumo && (
                <p style={{ fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55, margin: "8px 0 0", whiteSpace: "pre-wrap" }}>{item.resumo}</p>
              )}
              <PerguntasRevisao titulo="Quiz" perguntas={item.quiz} c={c} />
              <PerguntasRevisao titulo="Quiz reserva" perguntas={item.quizReserva} c={c} />
              {item.extra && (
                <div style={{ marginTop: 10 }}>
                  <p style={{ fontSize: "0.78rem", fontWeight: 800, color: c.texto, margin: "0 0 6px" }}>Atividade extra ({item.extra.tipo || "variada"})</p>
                  <pre style={{ fontSize: "0.75rem", color: c.textoSub, whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.5, margin: 0, fontFamily: "'Nunito', sans-serif" }}>
                    {JSON.stringify(item.extra, null, 2)}
                  </pre>
                </div>
              )}
              {item.explique?.pergunta && (
                <p style={{ fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.5, margin: "10px 0 0" }}>
                  <strong style={{ color: c.texto }}>Explique com suas palavras:</strong> {item.explique.pergunta}
                </p>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                <button disabled={!!concluindo} onClick={() => concluir(item.id, "revisado")} style={{ flex: "1 1 150px", minHeight: 48, padding: 12, borderRadius: 12, border: "none", background: c.accent, color: c.sobreAccent, fontWeight: 900, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                  {concluindo === item.id + "revisado" ? "Salvando..." : "✅ Revisado — está certo"}
                </button>
                <button disabled={!!concluindo} onClick={() => concluir(item.id, "corrigido")} style={{ flex: "1 1 150px", minHeight: 48, padding: 12, borderRadius: 12, border: `2px solid ${c.azul}`, background: "transparent", color: c.azul, fontWeight: 900, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                  {concluindo === item.id + "corrigido" ? "Salvando..." : "🛠️ Corrigido"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ListaInteressadosDemo({ c }) {
  const [itens, setItens] = useState(null);
  const [total, setTotal] = useState(0);
  const [erro, setErro] = useState("");
  const [limiteVisivel, setLimiteVisivel] = useState(20);

  const carregar = async () => {
    setErro("");
    try {
      const fn = httpsCallable(getFunctions(undefined, "us-central1"), "listarInteressadosDemo");
      const resp = await fn({});
      setItens(resp.data?.interessados || []);
      setTotal(resp.data?.total || 0);
    } catch {
      setErro("Não foi possível carregar os interessados. Verifique a conexão e toque em atualizar.");
      setItens([]);
    }
  };
  useEffect(() => { carregar(); }, []);

  const exportarCsv = async () => {
    let lista = itens || [];
    try {
      const fn = httpsCallable(getFunctions(undefined, "us-central1"), "listarInteressadosDemo");
      const resp = await fn({ limite: 5000 });
      lista = resp.data?.interessados || lista;
    } catch {
      // Sem silêncio: exporta o que já está na tela e avisa do corte.
      setErro("Não foi possível buscar a lista completa para exportar. O CSV saiu só com os interessados já carregados nesta tela.");
    }
    const csv = "\uFEFF" + interessadosParaCsv(lista);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "interessados-eduplay.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const dataCurta = (iso) => iso
    ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
    : "—";

  return (
    <div style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
      <p style={{ fontSize: "0.8rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
        📧 Interessados da demonstração {itens ? `(${total})` : ""}
      </p>
      <p style={{ fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.5, margin: "0 0 12px" }}>
        E-mails de quem pediu a mini-missão nova e aceitou receber novidades
        do EduPlay. A verificação por código ainda não está ativa.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <button onClick={carregar} style={{ flex: "1 1 140px", minHeight: 44, padding: "8px 16px", borderRadius: 10, border: `2px solid ${c.accent}`, background: "transparent", color: c.accent, fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
          Atualizar lista
        </button>
        <button onClick={exportarCsv} disabled={!itens?.length} style={{ flex: "1 1 140px", minHeight: 44, padding: "8px 16px", borderRadius: 10, border: "none", background: itens?.length ? c.accent : c.borda, color: itens?.length ? c.sobreAccent : c.texto, fontWeight: 800, fontSize: "0.82rem", cursor: itens?.length ? "pointer" : "not-allowed", fontFamily: "'Nunito', sans-serif" }}>
          ⬇️ Exportar CSV
        </button>
      </div>
      {erro && <p role="alert" style={{ fontSize: "0.82rem", color: "var(--danger-text)", fontWeight: 700, margin: "0 0 12px", lineHeight: 1.45 }}>⚠️ {erro}</p>}
      {itens === null ? (
        <p role="status" style={{ color: c.textoSub, fontSize: "0.85rem" }}>Carregando interessados...</p>
      ) : itens.length === 0 ? (
        <p style={{ color: c.textoSub, fontSize: "0.88rem", lineHeight: 1.5, margin: 0 }}>
          Nenhum interessado ainda. Quando alguém deixar o e-mail na
          demonstração, ele aparece aqui.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {itens.slice(0, limiteVisivel).map((item) => (
            <div key={item.id} style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 14, padding: "12px 14px" }}>
              <p style={{ fontSize: "0.92rem", fontWeight: 800, color: c.texto, margin: "0 0 4px", lineHeight: 1.45, overflowWrap: "anywhere" }}>
                {item.email}
              </p>
              <p style={{ fontSize: "0.8rem", color: c.textoSub, margin: 0, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                {dataCurta(item.criadoEm)} · {NOMES_SERIE[item.serie] || item.serie} · {NOMES_BIM[item.bimestre] || item.bimestre} · {NOMES_DISC[item.disciplina] || item.disciplina}
                <br />
                Origem: {item.origem} · Status: {item.status} · Verificação: {item.verificacaoStatus}
              </p>
            </div>
          ))}
          {itens.length > limiteVisivel && (
            <button onClick={() => setLimiteVisivel((v) => v + 20)} style={{ minHeight: 48, padding: "10px 16px", borderRadius: 10, border: `2px solid ${c.accent}`, background: "transparent", color: c.accent, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
              Mostrar mais interessados ({itens.length - limiteVisivel} carregados restantes)
            </button>
          )}
          {total > itens.length && (
            <p role="status" style={{ fontSize: "0.8rem", color: c.textoSub, lineHeight: 1.5, margin: 0 }}>
              ⚠️ Mostrando os {itens.length} mais recentes de {total} interessados. O restante não foi carregado nesta tela; exporte o CSV para a lista maior.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminPage({ userPai }) {
  const navigate = useNavigate();
  const [abaAdmin, setAbaAdmin] = useState("familias");
  const { tema, alternarTema } = useTema();
  // Mensagem manual para o próprio admin com o painel aberto também
  // precisa aparecer: mesmo ouvinte de primeiro plano do responsável.
  useEffect(() => {
    if (!userPai?.uid) return;
    import("../services/push")
      .then((push) => push.prepararRecebimentoPush(userPai.uid))
      .catch(() => {});
  }, [userPai?.uid]);
  const e = tema === "escuro";

  const c = {
    bg: e ? "#0F1923" : "#F0F7FF",
    card: e ? "#1A2B3C" : "#FFFFFF",
    card2: e ? "#0D1820" : "#F8FBFF",
    texto: e ? "#E8F4F8" : "#1A2B3C",
    // Contraste de texto >= 4,5:1 nos dois temas (antes textoSub e
    // branco sobre #00D4AA ficavam ilegíveis no tema claro).
    textoSub: e ? "#A8C4D4" : "#46616F",
    borda: e ? "#48657A" : "#8FB0C2",
    accent: e ? "#00D4AA" : "#0A7C66",
    sobreAccent: e ? "#06231B" : "#FFFFFF",
    azul: e ? "#93C5FD" : "#1D4ED8",
    aviso: e ? "#FBBF24" : "#92400E",
  };

  // Verifica se é admin
  if (!userPai || userPai.email !== ADMIN_EMAIL) {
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
          <div style={{ fontSize: "3rem", marginBottom: 12 }}>🔒</div>
          <p style={{ color: c.textoSub, fontWeight: 700 }}>Acesso restrito.</p>
          <button
            onClick={() => navigate("/")}
            style={{
              marginTop: 16,
              padding: "10px 24px",
              borderRadius: 12,
              border: "none",
              background: c.accent,
              color: c.sobreAccent,
              minHeight: 48,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            Voltar ao início
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: c.bg,
        fontFamily: "'Nunito', sans-serif",
        paddingBottom: 60,
      }}
    >
      {/* Header */}
      <header
        style={{
          background: c.card,
          borderBottom: `2px solid ${c.borda}`,
          padding: "14px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => navigate("/pais")}
            aria-label="Voltar ao painel do responsável"
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              fontSize: "1.2rem",
              color: c.texto,
              minWidth: 48,
              minHeight: 48,
            }}
          >
            ←
          </button>
          <span
            style={{
              fontFamily: "'Fredoka', sans-serif",
              fontSize: "1.1rem",
              fontWeight: 700,
              color: c.accent,
            }}
          >
            🧑‍🏫 Painel Admin
          </span>
        </div>
        <button
          onClick={alternarTema}
          aria-label={e ? "Usar tema claro" : "Usar tema escuro"}
          aria-pressed={e}
          style={{
            width: 48,
            height: 48,
            borderRadius: 10,
            border: `2px solid ${c.borda}`,
            background: e ? "#1A2B3C" : "#fff",
            fontSize: "1rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {e ? "☀️" : "🌙"}
        </button>
      </header>

      <main
        style={{
          maxWidth: 560,
          margin: "0 auto",
          padding: "20px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <nav aria-label="Áreas do administrador" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[["familias", "✉️ Mensagens e famílias"], ["revisao", "🧑‍🏫 Revisão"], ["interessados", "📧 Interessados"]].map(([id, nome]) => (
            <button key={id} aria-pressed={abaAdmin === id} onClick={() => setAbaAdmin(id)} style={{
              minHeight: 48, padding: "10px 15px", borderRadius: 999, cursor: "pointer",
              border: `2px solid ${abaAdmin === id ? c.accent : c.borda}`,
              background: abaAdmin === id ? c.accent : c.card,
              color: abaAdmin === id ? c.sobreAccent : c.texto, fontWeight: 900,
              fontFamily: "'Nunito', sans-serif",
            }}>{nome}</button>
          ))}
        </nav>
        {abaAdmin === "familias" ? <AdminFamilias c={c} />
          : abaAdmin === "revisao" ? <FilaRevisao c={c} />
          : <ListaInteressadosDemo c={c} />}

      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
      `}</style>
    </div>
  );
}
