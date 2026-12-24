import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, collection, query, orderBy, limit, getDocs } from "firebase/firestore";
import { db } from "../services/firebaseDb";
import { proximoResumo } from "../utils/datas";

// ─────────────────────────────────────────────────────────────
// Resumo para os pais: escolha da frequência (Config) e caixa de resumos (Visão).
// Os resumos são gerados pelo servidor às 20h (função enviarResumos) e
// também enviados por e-mail quando o envio estiver configurado.
// ─────────────────────────────────────────────────────────────

export const FREQUENCIAS = [
  { id: "diario", label: "Diário", desc: "Todo dia útil às 20h, com o que ele fez no dia." },
  { id: "semanal", label: "Semanal", desc: "Toda sexta às 20h, resumo da semana." },
  { id: "mensal", label: "Mensal", desc: "No último dia do mês, resumo do mês." },
  { id: "desligado", label: "Desligado", desc: "Sem resumos." },
];
export const FREQUENCIA_PADRAO = "semanal";

/** Config: escolha diário / semanal / mensal / desligado */
export function ConfigResumo({ c, uid }) {
  const [freq, setFreq] = useState(null);
  const [salvo, setSalvo] = useState(false);
  const [erroSalvar, setErroSalvar] = useState("");

  useEffect(() => {
    if (!uid) return;
    getDoc(doc(db, "responsaveis", uid))
      .then((s) => setFreq(s.data()?.resumoFrequencia || FREQUENCIA_PADRAO))
      .catch(() => setFreq(FREQUENCIA_PADRAO));
  }, [uid]);

  const escolher = async (id) => {
    const anterior = freq;
    setFreq(id);
    setSalvo(false);
    setErroSalvar("");
    try {
      await setDoc(doc(db, "responsaveis", uid), { resumoFrequencia: id }, { merge: true });
      setSalvo(true);
    } catch (_) {
      setFreq(anterior);
      setErroSalvar("Não consegui salvar agora. Confira a conexão e toque de novo.");
    }
  };

  const atual = FREQUENCIAS.find((f) => f.id === freq);
  return (
    <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "18px" }}>
      <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 6px" }}>
        📬 Resumo para você
      </p>
      <p style={{ fontSize: "0.8rem", color: c.textoSub, margin: "0 0 12px", lineHeight: 1.5 }}>
        Receba o que seu filho fez: missões, acertos, tempo e a explicação dele com as próprias palavras.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
        {FREQUENCIAS.map((f) => {
          const ativo = f.id === freq;
          return (
            <button
              key={f.id}
              onClick={() => escolher(f.id)}
              disabled={freq === null}
              style={{
                padding: "10px 6px", borderRadius: 12, cursor: "pointer", fontWeight: 800, fontSize: "0.85rem",
                fontFamily: "'Nunito', sans-serif", border: `2px solid ${ativo ? "#3B82F6" : c.borda}`,
                background: ativo ? "#3B82F615" : "transparent", color: ativo ? "#3B82F6" : c.textoSub,
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      {atual && (
        <p style={{ fontSize: "0.76rem", color: c.textoSub, margin: "10px 0 0", lineHeight: 1.5 }}>
          {salvo ? "✅ Salvo. " : ""}{atual.desc}
        </p>
      )}
      {erroSalvar && (
        <p role="alert" style={{ fontSize: "0.78rem", color: "#EF4444", fontWeight: 700, margin: "8px 0 0", lineHeight: 1.5 }}>
          {erroSalvar}
        </p>
      )}
    </div>
  );
}

function dataCurta(v) {
  const d = v?.toDate ? v.toDate() : v ? new Date(v) : null;
  return d && !isNaN(d) ? d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }) : "";
}

/** Visão: últimos resumos recebidos */
export function CaixaResumos({ c, uid }) {
  const [itens, setItens] = useState(null);
  const [freq, setFreq] = useState(null);
  const [erro, setErro] = useState("");
  const [aberto, setAberto] = useState(0);
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    setErro("");
    Promise.all([
      getDocs(query(collection(db, "resumos", uid, "itens"), orderBy("criadoEm", "desc"), limit(8))),
      getDoc(doc(db, "responsaveis", uid)).catch(() => null),
    ])
      .then(([s, resp]) => {
        if (!vivo) return;
        setItens(s.docs.map((d) => ({ id: d.id, ...d.data() })));
        setFreq(resp?.data()?.resumoFrequencia || FREQUENCIA_PADRAO);
      })
      .catch(() => { if (vivo) { setItens([]); setErro("Não consegui carregar seus resumos agora."); } });
    return () => { vivo = false; };
  }, [uid, recarregar]);

  const quandoChega = {
    diario: "chega todo dia útil às 20h",
    semanal: "chega toda sexta-feira às 20h, com a semana de segunda a sexta",
    mensal: "chega no último dia do mês às 20h",
  }[freq];
  // Data concreta do próximo (ouvidoria 24/12: só "todo dia útil"
  // não dizia quando). Mesma regra do servidor.
  const proximo = proximoResumo(freq);

  return (
    <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 16px", boxSizing: "border-box" }}>
      <p style={{ margin: "0 0 6px", fontSize: "0.75rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1 }}>
        📬 Seus resumos
      </p>
      {freq === "desligado" ? (
        <p style={{ margin: "0 0 10px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
          Os resumos estão <strong style={{ color: c.texto }}>desligados</strong> para a sua conta, por isso não chega resumo novo.
          Para voltar a receber, escolha Diário, Semanal ou Mensal em Config → “Resumo para você”.
        </p>
      ) : quandoChega && (
        <p style={{ margin: "0 0 10px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
          Seu resumo {quandoChega}{proximo ? <> — o próximo chega <strong style={{ color: c.texto }}>{proximo.label}</strong></> : ""}. Toque num resumo para ver o conteúdo dele.
        </p>
      )}
      {itens === null && !erro && (
        <p style={{ margin: 0, fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.5 }}>Carregando seus resumos...</p>
      )}
      {erro && (
        <div>
          <p role="alert" style={{ margin: "0 0 10px", fontSize: "0.82rem", color: "#EF4444", fontWeight: 700, lineHeight: 1.5 }}>{erro}</p>
          <button onClick={() => { setItens(null); setRecarregar((v) => v + 1); }}
            style={{ width: "100%", padding: "11px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
            Tentar de novo
          </button>
        </div>
      )}
      {itens !== null && !erro && itens.length === 0 && (
        <p style={{ margin: 0, fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
          Nenhum resumo gerado ainda. O primeiro {quandoChega || "chega no horário escolhido em Config"} — mesmo que não haja missão feita, ele mostra isso.
        </p>
      )}
      {(itens || []).map((r, i) => {
        const linhas = Array.isArray(r.linhas) ? r.linhas.filter((l) => typeof l === "string" && l.trim()) : [];
        const estaAberto = aberto === i;
        return (
          <div key={r.id} style={{ borderTop: i ? `1px solid ${c.borda}` : "none" }}>
            <button
              onClick={() => setAberto(estaAberto ? -1 : i)}
              aria-expanded={estaAberto}
              style={{
                all: "unset", cursor: "pointer", display: "flex", justifyContent: "space-between",
                alignItems: "center", width: "100%", gap: 8, padding: "12px 0",
                boxSizing: "border-box", minHeight: 48,
              }}
            >
              <span style={{ fontSize: "0.88rem", fontWeight: 800, color: c.texto, lineHeight: 1.45, overflowWrap: "anywhere" }}>
                {r.titulo || "Resumo"}
                <span style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, color: c.textoSub }}>
                  {estaAberto ? "Toque para esconder" : "Toque para ver o conteúdo"}
                </span>
              </span>
              <span style={{ fontSize: "0.78rem", fontWeight: 800, color: c.textoSub, flexShrink: 0 }}>
                {dataCurta(r.criadoEm)} {estaAberto ? "▾" : "▸"}
              </span>
            </button>
            {estaAberto && (
              <div style={{ padding: "0 0 12px", display: "flex", flexDirection: "column", gap: 6 }}>
                {linhas.length > 0 ? linhas.map((l, k) => (
                  <p key={k} style={{ margin: 0, fontSize: "0.85rem", color: c.texto, lineHeight: 1.55, overflowWrap: "anywhere" }}>{l}</p>
                )) : (
                  <p style={{ margin: 0, fontSize: "0.84rem", color: c.textoSub, lineHeight: 1.55 }}>
                    Este resumo antigo foi guardado sem o texto do conteúdo, então não há o que mostrar dele.
                    Os resumos novos já vêm com o conteúdo completo aqui.
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
