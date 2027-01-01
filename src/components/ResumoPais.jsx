import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, collection, query, orderBy, limit, getDocs } from "firebase/firestore";
import { db } from "../services/firebaseDb";
import { proximosResumos } from "../utils/datas";
import { normalizarFrequencias, algumaFrequenciaLigada } from "../utils/resumoFrequencias";
import { mensagemErroPush, chaveMensagensLigada } from "../utils/pushAtivacao";
import {
  marcarMensagemLidaLocal, desfazerLeituraLocal,
  removerMensagemLocal, restaurarMensagemLocal,
} from "../utils/mensagensCaixa";
import { selecionarResumosDoFilho } from "../utils/resumosFilho";

// ─────────────────────────────────────────────────────────────
// Resumo para os pais: escolha da frequência (Config) e caixa de resumos (Visão).
// Os resumos são gerados pelo servidor às 20h (função enviarResumos) e
// também enviados por e-mail quando o envio estiver configurado.
// ─────────────────────────────────────────────────────────────

export const FREQUENCIAS = [
  { id: "diario", label: "Diário", desc: "Todo dia útil às 20h, com o que ele fez no dia: missões, matérias, temas e acertos." },
  { id: "semanal", label: "Semanal", desc: "Toda sexta às 20h, o resumo da semana: dias de estudo, onde foi bem e onde precisa de atenção." },
  { id: "mensal", label: "Mensal", desc: "No último dia do mês às 20h, o resumo do mês inteiro." },
];
export const FREQUENCIA_PADRAO = "semanal";

/** Config: ligue ou desligue cada resumo — podem ficar juntos */
export function ConfigResumo({ c, uid }) {
  const [freqs, setFreqs] = useState(null);
  const [salvo, setSalvo] = useState(false);
  const [erroSalvar, setErroSalvar] = useState("");
  const [erroCarga, setErroCarga] = useState(false);
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    setErroCarga(false);
    getDoc(doc(db, "responsaveis", uid))
      .then((s) => { if (vivo) setFreqs(normalizarFrequencias(s.data() || {})); })
      // Falha de carga NÃO mostra o padrão como se fosse a escolha da
      // família: tocar num interruptor gravaria por cima com base errada.
      .catch(() => { if (vivo) { setFreqs(null); setErroCarga(true); } });
    return () => { vivo = false; };
  }, [uid, recarregar]);

  const alternar = async (id) => {
    if (!freqs) return;
    const anterior = freqs;
    const novas = { ...freqs, [id]: !freqs[id] };
    setFreqs(novas);
    setSalvo(false);
    setErroSalvar("");
    try {
      await setDoc(doc(db, "responsaveis", uid), { resumoFrequencias: novas }, { merge: true });
      setSalvo(true);
    } catch (_) {
      setFreqs(anterior);
      setErroSalvar("Não consegui salvar agora. Confira a conexão e toque de novo.");
    }
  };

  const ligadas = freqs ? FREQUENCIAS.filter((f) => freqs[f.id]) : [];
  return (
    <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "18px" }}>
      <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 6px" }}>
        📬 Resumo para você
      </p>
      <p style={{ fontSize: "0.8rem", color: c.textoSub, margin: "0 0 12px", lineHeight: 1.5 }}>
        Receba o que seu filho fez: missões, matérias, temas, acertos e onde ele precisa de atenção.
        Você pode ligar mais de um ao mesmo tempo — por exemplo, o diário e o de sexta juntos.
      </p>
      {erroCarga && (
        <div style={{ marginBottom: 10 }}>
          <p role="alert" style={{ fontSize: "0.82rem", color: "#EF4444", fontWeight: 700, margin: "0 0 10px", lineHeight: 1.5 }}>
            Não consegui carregar sua escolha de resumos agora, então não mostro nada como ligado ou desligado. Confira a conexão e tente de novo — sua escolha guardada não foi alterada.
          </p>
          <button onClick={() => setRecarregar((v) => v + 1)}
            style={{ width: "100%", padding: "11px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
            Tentar de novo
          </button>
        </div>
      )}
      {!freqs && !erroCarga && (
        <p style={{ fontSize: "0.82rem", color: c.textoSub, margin: "0 0 10px", lineHeight: 1.5 }}>Carregando sua escolha...</p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {FREQUENCIAS.map((f) => {
          const ativo = !!freqs?.[f.id];
          return (
            <button
              key={f.id}
              onClick={() => alternar(f.id)}
              disabled={freqs === null}
              aria-pressed={ativo}
              style={{
                display: "flex", alignItems: "center", gap: 10, textAlign: "left",
                padding: "10px 12px", borderRadius: 12, cursor: "pointer",
                fontFamily: "'Nunito', sans-serif",
                border: `2px solid ${ativo ? "#3B82F6" : c.borda}`,
                background: ativo ? "#3B82F615" : "transparent",
              }}
            >
              <span aria-hidden="true" style={{
                flexShrink: 0, width: 44, height: 24, borderRadius: 999, position: "relative",
                background: ativo ? "#3B82F6" : c.borda, transition: "background .15s",
              }}>
                <span style={{
                  position: "absolute", top: 3, left: ativo ? 23 : 3, width: 18, height: 18,
                  borderRadius: "50%", background: "#fff", transition: "left .15s",
                }} />
              </span>
              <span>
                <span style={{ display: "block", fontWeight: 800, fontSize: "0.88rem", color: ativo ? "var(--azul-texto)" : c.texto }}>
                  {f.label} {ativo ? "· ligado" : "· desligado"}
                </span>
                <span style={{ display: "block", fontSize: "0.76rem", color: c.textoSub, lineHeight: 1.45 }}>
                  {f.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {freqs && (
        <p style={{ fontSize: "0.76rem", color: c.textoSub, margin: "10px 0 0", lineHeight: 1.5 }}>
          {salvo ? "✅ Salvo. " : ""}
          {ligadas.length
            ? `${ligadas.length > 1 ? "Ligados" : "Ligado"} agora: ${ligadas.map((f) => f.label.toLowerCase()).join(" e ")}.`
            : "Nenhum resumo ligado: você não recebe resumos novos."}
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

// Data exibida ao lado do resumo é a do PERÍODO (chave d-2026-12-23,
// s-2026-12-21, m-2026-12), não a de criação: resumo de reposição
// (backfill) criado dias depois mostrava a data da criação e parecia
// resumo do dia errado (relato 28/12/2026: 21, 22 e 23/12 exibindo
// "24/12"). Sem chave reconhecível, cai para a data de criação.
export function dataDoResumo(r) {
  const chave = String(r?.chave || "");
  const m = chave.match(/^[dsm]-(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (m) return m[3] ? `${m[3]}/${m[2]}` : `${m[2]}/${m[1]}`;
  return dataCurta(r?.criadoEm);
}


/**
 * Caixa de mensagens do painel: mensagens da equipe ficam guardadas
 * aqui mesmo sem notificação no celular. Nova tem selo; tocar abre e
 * marca como lida. Sem mensagem, a caixa não ocupa espaço.
 */
/** Pontinho vermelho com a quantidade de mensagens não vistas. */
export function SeloMensagensNaoLidas({ uid }) {
  const [qtd, setQtd] = useState(0);
  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    const contar = () => getDocs(query(collection(db, "responsaveis", uid, "mensagens"), orderBy("criadoEm", "desc"), limit(50)))
      .then((snap) => { if (vivo) setQtd(snap.docs.filter((d) => !d.data().lidaEm).length); })
      .catch(() => {});
    contar();
    window.addEventListener("eduplay-mensagens-mudaram", contar);
    return () => { vivo = false; window.removeEventListener("eduplay-mensagens-mudaram", contar); };
  }, [uid]);
  if (!qtd) return null;
  return (
    <span aria-label={`${qtd} mensagem(ns) não vista(s)`} style={{ background: "#DC2626", color: "#fff", borderRadius: 999, minWidth: 20, height: 20, padding: "0 6px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "0.72rem", fontWeight: 900, lineHeight: 1 }}>
      {qtd > 9 ? "9+" : qtd}
    </span>
  );
}

export function CaixaMensagens({ c, uid }) {
  const [itens, setItens] = useState([]);
  const [aberta, setAberta] = useState("");
  const [confirmarExcluirId, setConfirmarExcluirId] = useState("");
  const [erroExcluir, setErroExcluir] = useState("");
  const [erro, setErro] = useState("");
  const [recarregar, setRecarregar] = useState(0);

  // Marca como lida na tela e no servidor. Se o servidor recusar,
  // desfaz na tela e avisa: nada de fingir que leu.
  const marcarLida = async (m) => {
    if (m.lidaEm) return;
    setItens((lista) => marcarMensagemLidaLocal(lista, m.id));
    try {
      await updateDoc(doc(db, "responsaveis", uid, "mensagens", m.id), { lidaEm: serverTimestamp() });
    } catch (_) {
      setItens((lista) => desfazerLeituraLocal(lista, m.id));
      setErro("Não consegui marcar a mensagem como lida agora. Ela continua como nova; confira a conexão e toque nela de novo.");
    }
    window.dispatchEvent(new Event("eduplay-mensagens-mudaram"));
  };

  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    setErro("");
    getDocs(query(collection(db, "responsaveis", uid, "mensagens"), orderBy("criadoEm", "desc"), limit(50)))
      .then((snap) => {
        if (!vivo) return;
        const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setItens(lista);
        // Veio do toque na notificação (?mensagem=id|ultima): abre
        // direto o card da mensagem e rola até ele.
        const pedida = new URLSearchParams(window.location.search).get("mensagem") || (window.__eduplayAbrirMensagens ? "ultima" : null);
        window.__eduplayAbrirMensagens = false;
        if (pedida && lista.length) {
          const alvo = pedida === "ultima" ? lista[0] : lista.find((m) => m.id === pedida) || lista[0];
          setAberta(alvo.id);
          marcarLida(alvo);
          setTimeout(() => document.getElementById("caixa-mensagens-eduplay")?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
        }
      })
      // Erro de carga não é "sem mensagens": mostra o erro com retry,
      // senão a família acha que a caixa esvaziou.
      .catch(() => {
        if (vivo) setErro("Não consegui carregar suas mensagens agora. Elas continuam guardadas; confira a conexão e tente de novo.");
      });
    return () => { vivo = false; };
    // marcarLida usa uid/itens atuais; recarregar força nova leitura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, recarregar]);
  useEffect(() => {
    const abrir = () => {
      const alvo = itens.find((m) => !m.lidaEm); if (!alvo) return;
      setAberta(alvo.id);
      marcarLida(alvo);
      setTimeout(() => document.getElementById("caixa-mensagens-eduplay")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    };
    window.addEventListener("eduplay-abrir-mensagens", abrir);
    return () => window.removeEventListener("eduplay-abrir-mensagens", abrir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens, uid]);
  if (!itens.length && !erro) return null;
  const novas = itens.filter((m) => !m.lidaEm).length;
  const alternar = (m) => {
    const vaiAbrir = aberta !== m.id;
    setAberta(vaiAbrir ? m.id : "");
    if (vaiAbrir) marcarLida(m);
  };
  const excluir = async (m) => {
    if (confirmarExcluirId !== m.id) { setConfirmarExcluirId(m.id); setErroExcluir(""); return; }
    setConfirmarExcluirId("");
    const { itens: semEla, removida, indice } = removerMensagemLocal(itens, m.id);
    setItens(semEla);
    try {
      await deleteDoc(doc(db, "responsaveis", uid, "mensagens", m.id));
    } catch (_) {
      setItens((lista) => restaurarMensagemLocal(lista, removida, indice));
      setErroExcluir("Não consegui excluir a mensagem agora. Não foi possível excluir esta mensagem agora; ela continua no seu histórico; confira a conexão e tente de novo.");
    }
    window.dispatchEvent(new Event("eduplay-mensagens-mudaram"));
  };
  return (
    <div id="caixa-mensagens-eduplay" style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 16px", boxSizing: "border-box", marginBottom: 16, scrollMarginTop: 80 }}>
      <p style={{ margin: "0 0 6px", fontSize: "0.75rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1 }}>
        ✉️ Mensagens do EduPlay{novas ? ` · ${novas} nova(s)` : ""}
      </p>
      {erroExcluir && (
        <p role="alert" style={{ margin: "0 0 10px", color: "var(--danger-text)", fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.5 }}>
          ⚠️ {erroExcluir}
        </p>
      )}
      {erro && (
        <div style={{ marginBottom: itens.length ? 10 : 0 }}>
          <p role="alert" style={{ margin: "0 0 10px", fontSize: "0.82rem", color: "#EF4444", fontWeight: 700, lineHeight: 1.5 }}>{erro}</p>
          <button onClick={() => setRecarregar((v) => v + 1)}
            style={{ width: "100%", padding: "11px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
            Tentar de novo
          </button>
        </div>
      )}
      {itens.map((m, i) => (
        <div key={m.id} style={{ borderTop: i ? `1px solid ${c.borda}` : "none" }}>
          <button onClick={() => alternar(m)} aria-expanded={aberta === m.id}
            style={{ all: "unset", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: 8, padding: "12px 0", boxSizing: "border-box", minHeight: 48 }}>
            <span style={{ fontSize: "0.9rem", fontWeight: 900, color: c.texto, lineHeight: 1.45, overflowWrap: "anywhere" }}>
              {!m.lidaEm && <span style={{ background: "#DC2626", color: "#fff", borderRadius: 999, padding: "2px 8px", fontSize: "0.7rem", marginRight: 8 }}>NOVA</span>}
              {m.titulo || "Mensagem do EduPlay"}
            </span>
            <span style={{ fontSize: "0.78rem", fontWeight: 800, color: c.textoSub, flexShrink: 0 }}>
              {dataCurta(m.criadoEm)} {aberta === m.id ? "▾" : "▸"}
            </span>
          </button>
          {aberta === m.id && (
            <div style={{ padding: "0 0 14px" }}>
              {m.imagem && <img src={m.imagem} alt="Card do EduPlay" style={{ display: "block", width: "100%", aspectRatio: "2 / 1", objectFit: "cover", borderRadius: 12, marginBottom: 10 }} />}
              <p style={{ margin: 0, fontSize: "0.88rem", color: c.texto, lineHeight: 1.6, overflowWrap: "anywhere" }}>{m.corpo}</p>
              {confirmarExcluirId === m.id && (
                <p role="status" style={{ margin: "12px 0 0", color: c.texto, fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.5 }}>
                  Excluir esta mensagem do seu histórico? Toque em “Confirmar exclusão” para apagar, ou feche a mensagem para manter.
                </p>
              )}
              <button onClick={() => excluir(m)} style={{ marginTop: 12, minHeight: 48, padding: "9px 14px", borderRadius: 10, border: `1.5px solid ${confirmarExcluirId === m.id ? "#DC2626" : c.borda}`, background: confirmarExcluirId === m.id ? "#DC2626" : "transparent", color: confirmarExcluirId === m.id ? "#fff" : "var(--danger-text)", fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                {confirmarExcluirId === m.id ? "Confirmar exclusão" : "🗑️ Excluir mensagem"}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Card flutuante para ativar notificações: aparece em toda visita
 * enquanto este aparelho não estiver registrado (novos usuários e
 * quem ainda não permitiu). Não bloqueia o uso: "Agora não" fecha só
 * nesta visita (sessionStorage) e volta na próxima. Depois que
 * permitir e registrar, não aparece mais neste aparelho.
 */
export function CardFlutuanteNotificacoes({ c, uid }) {
  const [visivel, setVisivel] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    try {
      if (sessionStorage.getItem("eduplay-card-notificacoes-fechado") === "1") return;
    } catch (_) { /* sem sessionStorage, mostra mesmo assim */ }
    (async () => {
      const push = await import("../services/push");
      if (!push.pushConfigurado() || !push.pushSuportado()) return;
      const atual = await push.estadoMensagens(uid).catch(() => null);
      // Ativou neste aparelho: nunca mais mostra (marca local +
      // consentimento ligado + permissão liberada), mesmo se a
      // conferência do token falhar nesta visita.
      const jaAtivou = push.aparelhoJaAtivou(uid) && atual?.consentimento && atual?.permissao === "granted";
      if (vivo && atual && atual.estado !== "ligado" && !jaAtivou) setVisivel(true);
    })();
    return () => { vivo = false; };
  }, [uid]);
  if (!visivel) return null;
  const fecharNestaVisita = () => {
    try { sessionStorage.setItem("eduplay-card-notificacoes-fechado", "1"); } catch (_) {}
    setVisivel(false);
  };
  const ativar = async () => {
    if (ocupado) return;
    setOcupado(true); setErro("");
    try {
      const push = await import("../services/push");
      const r = await push.ativarPush(uid);
      if (r === "ativado") { setVisivel(false); return; }
      setErro(r === "negado"
        ? "O navegador bloqueou as notificações neste aparelho. Toque no cadeado ao lado do endereço do site → Permissões → Notificações → Permitir, e toque em Ativar de novo."
        : "Ainda não foi possível ativar. Toque em Ativar de novo e escolha Permitir quando o aparelho perguntar.");
    } catch (e) {
      setErro(mensagemErroPush(e));
    } finally { setOcupado(false); }
  };
  return (
    <div role="complementary" aria-label="Ativar notificações do EduPlay" className="eduplay-card-notificacoes">
      <span className="selo">🌱 EduPlay · Avisos</span>
      <div className="icone" aria-hidden="true">🔔</div>
      <h2>Fique por dentro do EduPlay</h2>
      <p>
        Ative as notificações para receber os avisos da semana, o resumo
        de sexta e as mensagens da equipe neste aparelho.
        Você pode desligar quando quiser em Config.
      </p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      <div className="acoes">
        <button onClick={ativar} disabled={ocupado} className="ativar"
          style={{ cursor: ocupado ? "wait" : "pointer", opacity: ocupado ? 0.75 : 1 }}>
          {ocupado ? "Ativando..." : "🔔 Ativar notificações"}
        </button>
        <button onClick={fecharNestaVisita} disabled={ocupado} className="depois">
          Agora não
        </button>
      </div>
    </div>
  );
}

/** Visão: últimos resumos recebidos */
export function CaixaResumos({ c, uid, filhoId = null, filhoNome = '', totalFilhos = 1, continuarNasFerias = false }) {
  const [itens, setItens] = useState(null);
  const [freqs, setFreqs] = useState(null);
  const [erro, setErro] = useState("");
  const [aberto, setAberto] = useState(0);
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    setErro("");
    Promise.all([
      // Janela maior da família: o corte por filho acontece depois
      // do filtro (selecionarResumosDoFilho), para o irmão não
      // ocupar a janela e esconder os resumos deste filho.
      getDocs(query(collection(db, "resumos", uid, "itens"), orderBy("criadoEm", "desc"), limit(90))),
      getDoc(doc(db, "responsaveis", uid)).catch(() => null),
    ])
      .then(([s, resp]) => {
        if (!vivo) return;
        const todos = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        setItens(selecionarResumosDoFilho(todos, { filhoId, totalFilhos, limite: 8 }));
        setFreqs(normalizarFrequencias(resp?.data() || {}));
      })
      .catch(() => { if (vivo) { setItens([]); setErro("Não consegui carregar seus resumos agora."); } });
    return () => { vivo = false; };
  }, [uid, recarregar, filhoId, totalFilhos]);

  // Datas concretas dos próximos de cada frequência ligada (diário,
  // semanal e mensal podem estar juntos). Mesma regra do servidor.
  const proximos = freqs ? proximosResumos(freqs, new Date(), { continuarNasFerias }) : [];
  const rotuloFreq = { diario: "diário", semanal: "semanal (sexta)", mensal: "mensal" };
  const todosDesligados = freqs !== null && !algumaFrequenciaLigada(freqs);

  return (
    <>
    <CaixaMensagens c={c} uid={uid} />
    <CardFlutuanteNotificacoes c={c} uid={uid} />
    <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 16px", boxSizing: "border-box" }}>
      <p style={{ margin: "0 0 6px", fontSize: "0.75rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1 }}>
        📬 Resumos{filhoNome ? ` de ${filhoNome.split(' ')[0]}` : ''}
      </p>
      {todosDesligados ? (
        <p style={{ margin: "0 0 10px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
          Os resumos estão <strong style={{ color: c.texto }}>todos desligados</strong> para a sua conta, por isso não chega resumo novo.
          Para voltar a receber, ligue o diário, o semanal ou o mensal em Config → “Resumo para você” — pode ligar mais de um.
        </p>
      ) : proximos.length > 0 && (
        <p style={{ margin: "0 0 10px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
          Próximos resumos: {proximos.map((p, i) => (
            <span key={p.freq}>{i > 0 ? " · " : ""}{rotuloFreq[p.freq]} <strong style={{ color: c.texto }}>{p.label}</strong></span>
          ))}. Toque num resumo para ver o conteúdo dele.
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
          Nenhum resumo gerado ainda. O primeiro chega no horário ligado em Config — mesmo que não haja missão feita, ele mostra isso.
          Para acompanhar dia a dia (principalmente nos 5 dias úteis grátis), ligue o <strong style={{ color: c.texto }}>resumo diário</strong> em Config → “Resumo para você”: ele chega todo dia útil às 20h, junto com o de sexta se você quiser os dois.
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
                  {estaAberto ? "Toque para fechar" : "Toque para ver o conteúdo"}
                </span>
              </span>
              <span style={{ fontSize: "0.78rem", fontWeight: 800, color: c.textoSub, flexShrink: 0 }}>
                {dataDoResumo(r)} {estaAberto ? "▾" : "▸"}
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
    </>
  );
}

const TIPOS_PUSH_TESTE = [
  { id: "teste", label: "Teste simples" },
  { id: "quarta", label: "Quarta (lembrete)" },
  { id: "sexta", label: "Sexta (resumo)" },
  { id: "renovacao_pix", label: "Renovação do Pix (simulação)" },
  { id: "carencia_cartao", label: "Carência do cartão (simulação)" },
  { id: "repeticao", label: "Repetição (receber depois)" },
];

/**
 * Config: chavinha "Aceitar mensagens do EduPlay".
 * A chavinha é da CONTA: ligar pede a permissão do navegador neste
 * aparelho e registra consentimento + aparelho; desligar para as
 * mensagens em todos os aparelhos, sem apagar a conta e sem mexer
 * nas configurações do celular. Se o navegador/sistema bloquear, o
 * EduPlay não contorna: a tela explica, em linguagem simples, onde
 * liberar.
 */
export function AvisosPush({ c, uid }) {
  const [estado, setEstado] = useState("carregando");
  const [ocupado, setOcupado] = useState("");
  const [erro, setErro] = useState("");
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    let vivo = true;
    setEstado("carregando");
    (async () => {
      const push = await import("../services/push");
      const atual = await push.estadoMensagens(uid);
      if (vivo) setEstado(atual.estado);
    })().catch(() => {
      // Falha de carga não vira "desligado": mostrar a chavinha errada
      // faria a pessoa desligar/ligar por cima de um estado que ela
      // não viu. Mostra o erro e oferece tentar de novo.
      if (vivo) setEstado("erro-carga");
    });
    return () => { vivo = false; };
  }, [uid, recarregar]);

  const ligado = chaveMensagensLigada(estado);
  const podeAlternar = !ocupado && estado !== "carregando" && estado !== "erro-carga" &&
    (ligado || !["preparando", "nao-suportado"].includes(estado));

  const ligar = async (registrandoEsteAparelho = false) => {
    if (ocupado) return;
    setErro("");
    setOcupado(registrandoEsteAparelho ? "registrando" : "ligando");
    try {
      const push = await import("../services/push");
      const r = await push.ativarPush(uid);
      if (r === "ativado") {
        setEstado("ligado");
      } else if (r === "negado") {
        setEstado(ligado ? "ligado-bloqueado" : "bloqueado");
        setErro(ligado
          ? "O navegador bloqueou as notificações do EduPlay neste aparelho, então ele continua sem receber. A chavinha da conta segue ligada. O EduPlay não consegue liberar isso por você: toque no cadeado ou no ícone ao lado do endereço do site, abra Permissões → Notificações, escolha Permitir e volte aqui."
          : "O navegador bloqueou as notificações do EduPlay neste aparelho, então a chavinha não ligou. O EduPlay não consegue liberar isso por você: toque no cadeado ou no ícone ao lado do endereço do site, abra Permissões → Notificações, escolha Permitir e volte aqui para ligar a chavinha.");
      } else if (r === "nao-autorizado") {
        setErro(ligado
          ? "Você ainda não autorizou as notificações neste aparelho, então ele continua sem receber. A chavinha da conta segue ligada. Toque em “Receber também neste aparelho” de novo e escolha Permitir quando o aparelho perguntar."
          : "Você ainda não autorizou as notificações, então a chavinha continua desligada. Toque para ligar de novo e escolha Permitir quando o aparelho perguntar. Se a pergunta não aparecer, libere as notificações do EduPlay nas permissões do site, no navegador.");
      } else {
        setErro(ligado
          ? "Não consegui registrar este aparelho agora. A chavinha da conta segue ligada, mas este aparelho ainda não recebe. Confira a conexão e tente de novo."
          : "Não consegui registrar este aparelho agora, então a chavinha continua desligada. Confira a conexão e tente de novo.");
      }
    } catch (e) {
      setErro(mensagemErroPush(e));
    } finally {
      setOcupado("");
    }
  };

  const desligar = async () => {
    if (ocupado) return;
    setErro("");
    setOcupado("desligando");
    try {
      const push = await import("../services/push");
      await push.desativarPush(uid);
      setEstado("desligado");
    } catch (_) {
      // Não finge que desligou: se gravar falhou, continua ligada.
      setErro("Não consegui desligar agora, então a chavinha continua ligada. Confira a conexão e toque para desligar de novo.");
    } finally {
      setOcupado("");
    }
  };

  const alternar = () => {
    if (!podeAlternar) return;
    if (ligado) desligar();
    else ligar(false);
  };

  const instrucaoBloqueio = "Para liberar: toque no cadeado ou no ícone ao lado do endereço do site, abra Permissões → Notificações, escolha Permitir e volte aqui. O EduPlay não consegue mudar essa permissão do aparelho por você.";
  const texto = {
    carregando: "Conferindo se as mensagens estão ligadas na sua conta e neste aparelho...",
    "erro-carga": "Não consegui conferir agora se as mensagens estão ligadas, então não mostro a chavinha como ligada nem desligada. Sua escolha guardada não foi alterada.",
    preparando: "As mensagens no celular ainda estão sendo preparadas e a chavinha está desligada. Os resumos continuam chegando aqui no painel.",
    "ligado-preparando": "A chavinha está ligada na sua conta, mas o envio de mensagens ainda está sendo preparado. Você pode desligar aqui quando quiser; os resumos continuam no painel.",
    "nao-suportado": "Neste navegador as mensagens não funcionam — navegador dentro de outro aplicativo costuma bloquear. Abra o EduPlay no Chrome (Android) ou instale na tela inicial (iPhone) para ligar. A chavinha está desligada e os resumos continuam aqui no painel.",
    "ligado-nao-suportado": "A chavinha está ligada na sua conta, mas este navegador não recebe as mensagens. Abra o EduPlay no Chrome (Android) ou no app instalado na tela inicial (iPhone) para registrar este aparelho, ou desligue a chavinha aqui para parar em todos os aparelhos.",
    bloqueado: `A chavinha está desligada porque o navegador bloqueou as notificações do EduPlay neste aparelho. ${instrucaoBloqueio}`,
    "ligado-bloqueado": `A chavinha está ligada na sua conta, mas este aparelho bloqueou as notificações do EduPlay, então ele não recebe. Outros aparelhos já registrados podem continuar recebendo. ${instrucaoBloqueio} Para parar em todos, desligue a chavinha aqui.`,
    desligado: "Ligue para receber mensagens do EduPlay neste aparelho. Ao ligar, o navegador pede sua permissão uma vez. Sem propaganda.",
    "ligado-outro-aparelho": "A chavinha está ligada na sua conta, mas este aparelho ainda não está registrado para receber. Toque em “Receber também neste aparelho” — o navegador pode pedir sua permissão uma vez. Para parar as mensagens em todos os aparelhos, desligue a chavinha.",
    ligado: "✅ Chavinha ligada e este aparelho registrado.",
  }[estado] || "";

  const rotuloEstado = estado === "carregando" ? "conferindo"
    : estado === "erro-carga" ? "não conferido"
    : ligado ? "ligado" : "desligado";

  return (
    <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "18px" }}>
      <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 6px" }}>
        🔔 Mensagens do EduPlay
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-label={`Aceitar mensagens do EduPlay: ${rotuloEstado}`}
        onClick={alternar}
        disabled={!podeAlternar}
        style={{
          display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 56,
          textAlign: "left", padding: "10px 12px", borderRadius: 12,
          cursor: podeAlternar ? "pointer" : "not-allowed",
          fontFamily: "'Nunito', sans-serif", boxSizing: "border-box",
          border: `2px solid ${ligado ? "#3B82F6" : c.borda}`,
          background: ligado ? "#3B82F615" : "transparent",
        }}
      >
        <span aria-hidden="true" style={{
          flexShrink: 0, width: 52, height: 30, borderRadius: 999, position: "relative",
          background: ligado ? "#3B82F6" : "var(--borda-forte)", transition: "background .15s",
        }}>
          <span style={{
            position: "absolute", top: 3, left: ligado ? 25 : 3, width: 24, height: 24,
            borderRadius: "50%", background: "#fff", transition: "left .15s",
            boxShadow: "0 1px 4px rgba(0,0,0,.25)",
          }} />
        </span>
        <span>
          <span style={{ display: "block", fontWeight: 900, fontSize: "0.95rem", color: ligado ? "var(--azul-texto)" : c.texto, lineHeight: 1.35 }}>
            Aceitar mensagens do EduPlay · {rotuloEstado}
          </span>
          <span style={{ display: "block", fontSize: "0.78rem", color: c.textoSub, lineHeight: 1.45 }}>
            {ligado
              ? "Toque para desligar e parar de receber, sem apagar sua conta."
              : estado === "bloqueado"
                ? "O navegador bloqueou este site. Libere nas permissões do site para poder ligar."
                : "Toque para ligar neste aparelho. O navegador pede permissão uma vez."}
          </span>
        </span>
      </button>
      <p style={{ fontSize: "0.8rem", color: c.textoSub, margin: "10px 0 0", lineHeight: 1.5 }}>{texto}</p>
      {(estado === "ligado" || estado === "desligado") && (
        <div style={{ marginTop: 10, color: c.textoSub, fontSize: "0.8rem", lineHeight: 1.55 }}>
          <p style={{ margin: "0 0 6px", color: c.texto, fontWeight: 900 }}>
            {estado === "ligado" ? "Você pode receber:" : "Ao ligar, você pode receber:"}
          </p>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li><strong>Quarta às 20h:</strong> incentivo e acompanhamento da semana.</li>
            <li><strong>Sexta às 16h:</strong> resumo da semana.</li>
            <li><strong>Pix:</strong> um aviso na última semana, só quando for necessário renovar.</li>
            <li><strong>Cartão em carência:</strong> até 2 avisos por dia (10h e 18h), durante 3 dias, só se a cobrança não passar.</li>
            <li><strong>Equipe EduPlay:</strong> mensagens importantes no painel e, com a chavinha ligada, no celular.</li>
          </ul>
          <p style={{ margin: "8px 0 0" }}>
            Desligar os resumos para os avisos de resumo. Desligar esta
            chavinha para as notificações no celular, sem apagar sua conta.
            A mensagem da equipe continua na caixa do painel.
          </p>
        </div>
      )}
      {ocupado && (
        <p role="status" aria-live="polite" style={{ fontSize: "0.8rem", color: c.texto, fontWeight: 800, margin: "8px 0 0", lineHeight: 1.5 }}>
          {ocupado === "ligando" ? "Ligando... confirme a permissão que o aparelho pedir."
            : ocupado === "registrando" ? "Registrando este aparelho... confirme a permissão que o aparelho pedir."
            : "Desligando as mensagens da sua conta..."}
        </p>
      )}
      {estado === "erro-carga" && (
        <button onClick={() => setRecarregar((v) => v + 1)}
          style={{ width: "100%", minHeight: 48, marginTop: 12, padding: "12px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
          Tentar de novo
        </button>
      )}
      {estado === "ligado-outro-aparelho" && (
        <button onClick={() => ligar(true)} disabled={!!ocupado}
          style={{ width: "100%", minHeight: 48, marginTop: 12, padding: "12px", borderRadius: 12, border: "none", background: "#2563EB", color: "#fff", fontWeight: 800, fontSize: "0.88rem", cursor: ocupado ? "wait" : "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", opacity: ocupado ? 0.65 : 1 }}>
          Receber também neste aparelho
        </button>
      )}
      {erro && (
        <p role="alert" style={{ fontSize: "0.8rem", color: "#EF4444", fontWeight: 700, margin: "10px 0 0", lineHeight: 1.5 }}>{erro}</p>
      )}
    </div>
  );
}

/**
 * Teste de push/imagem: SÓ no Painel Admin (decisão do Thiago em
 * 29/12/2026). Não aparece na Config do responsável.
 */
export function TestePushAdmin({ c }) {
  const [tipoTeste, setTipoTeste] = useState("teste");
  const [enviandoTeste, setEnviandoTeste] = useState(false);
  const [feedbackTeste, setFeedbackTeste] = useState(null);
  const enviarTesteAdmin = async () => {
    if (enviandoTeste) return;
    setEnviandoTeste(true);
    setFeedbackTeste(null);
    try {
      const [{ httpsCallable }, { functions }] = await Promise.all([
        import("firebase/functions"),
        import("../services/firebaseFunctions"),
      ]);
      const r = await httpsCallable(functions, "enviarPushTeste")({ tipo: tipoTeste });
      const enviados = Number(r.data?.enviados) || 0;
      const diagnostico = Array.isArray(r.data?.diagnostico) ? r.data.diagnostico : [];
      const detalhe = diagnostico.map((d) => d.aceito
        ? `Aparelho ${d.aparelho}: aceito pelo Firebase.`
        : `Aparelho ${d.aparelho}: falhou (${d.codigo || "sem detalhe"}).`).join(" ");
      setFeedbackTeste({
        tipo: "sucesso",
        texto: (enviados === 1
          ? "✅ Push de teste aceito para 1 aparelho. Veja se a notificação apareceu na tela. "
          : `✅ Push de teste aceito para ${enviados} aparelhos. Veja se a notificação apareceu na tela. `)
          + detalhe,
      });
    } catch (e) {
      setFeedbackTeste({
        tipo: "erro",
        texto: e?.message || "Não consegui enviar o push de teste agora. Confira a conexão e tente de novo.",
      });
    } finally {
      setEnviandoTeste(false);
    }
  };
  return (
    <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "18px" }}>
      <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 6px" }}>
        🧪 Teste de avisos (só admin)
      </p>
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${c.borda}` }}>
          <p style={{ fontSize: "0.76rem", color: c.textoSub, margin: "0 0 8px", lineHeight: 1.5 }}>
            Admin: dispare um aviso só para os seus aparelhos para conferir como ele aparece. A chavinha precisa estar ligada e este aparelho registrado. Renovação do Pix e carência do cartão são simulações marcadas como teste, com dias simulados. Não agenda lembrete, não altera pagamento nem marca aviso real como enviado.
          </p>
          <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 800, color: c.texto, marginBottom: 6 }}>
            Tipo do teste
            <select
              value={tipoTeste}
              onChange={(e) => setTipoTeste(e.target.value)}
              disabled={enviandoTeste}
              style={{ display: "block", width: "100%", minHeight: 48, marginTop: 6, padding: "10px 12px", borderRadius: 12, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontWeight: 700, fontSize: "0.86rem", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}
            >
              {TIPOS_PUSH_TESTE.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </label>
          <button
            onClick={enviarTesteAdmin}
            disabled={enviandoTeste}
            style={{ width: "100%", minHeight: 48, marginTop: 8, padding: "12px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.88rem", cursor: enviandoTeste ? "wait" : "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", opacity: enviandoTeste ? 0.65 : 1 }}
          >
            {enviandoTeste ? "Enviando push de teste..." : "Enviar push de teste para mim"}
          </button>
          {feedbackTeste && (
            <p
              role={feedbackTeste.tipo === "erro" ? "alert" : "status"}
              aria-live="polite"
              style={{ fontSize: "0.8rem", color: feedbackTeste.tipo === "erro" ? "#EF4444" : c.texto, fontWeight: 700, margin: "8px 0 0", lineHeight: 1.5 }}
            >
              {feedbackTeste.texto}
            </p>
          )}
        </div>
    </div>
  );
}
