import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTema } from "../context/ThemeContext";
import { AtividadeExtra, Explique, INFO_ATIVIDADE } from "../components/AtividadesMissao";
import VideoAula from "../components/VideoAula";
import { notaFinalMissao, mensagemResultado } from "../utils/notaMissao";
import { buscaVideos, linkBuscaVideos } from "../utils/videos";
import { mensagemParaResponsavel } from "../utils/compartilharDemo";
import { mensagemCriancaParaColega } from "../utils/compartilhar";
import { compartilharComCard } from "../utils/compartilharCard";
import { precoTexto } from "../utils/precos";
import { httpsCallable } from "firebase/functions";
import { functions } from "../services/firebaseFunctions";
import { BIMESTRE_DEMO_FIXO, escolherMissaoDemoPronta } from "../utils/demoMissoesProntas";

// ── Constantes ──
const DISCIPLINAS = [
  { id: "historia", label: "História", icone: "📜", cor: "#C4A882" },
  { id: "geografia", label: "Geografia", icone: "🗺️", cor: "#5A8F8C" },
  { id: "matematica", label: "Matemática", icone: "📐", cor: "#6B5B95" },
  { id: "ciencias", label: "Ciências", icone: "🔬", cor: "#2E8B57" },
  { id: "portugues", label: "Português", icone: "✍️", cor: "#C0392B" },
];

const SERIES = [
  { id: "6ano", label: "6º ano" },
  { id: "7ano", label: "7º ano" },
  { id: "8ano", label: "8º ano" },
  { id: "9ano", label: "9º ano" },
];

const BIMESTRES = [{ id: BIMESTRE_DEMO_FIXO, label: "1º bim.", nome: "1º bimestre" }];

// O que a versão completa tem além da amostra (tudo já existe no produto)
const VERSAO_COMPLETA = [
  "🎯 Missões novas todo dia de aula, no conteúdo da série e do bimestre",
  "🔊 Leitura em áudio e assistente para tirar dúvidas da missão",
  "🗺️ Trilha do Saber: mundos por disciplina, pontos (XP), medalhas e dias seguidos de estudo",
  "👨‍👩‍👧 Painel do responsável com resumo de notas e evolução",
  "⏰ Limite de tempo de uso protegido por senha (PIN) e premiação opcional por constância, por filho ou para a família",
];

// Quiz da IA pode vir malformado (sem opcoes, correta fora da faixa):
// validar antes de usar, senão a tela quebrava no meio da mini-missão.
function perguntaDemoValida(q) {
  return (
    q &&
    typeof q.pergunta === "string" &&
    q.pergunta.trim().length > 0 &&
    Array.isArray(q.opcoes) &&
    q.opcoes.length >= 2 &&
    q.opcoes.every((op) => typeof op === "string" && op.trim().length > 0) &&
    Number.isInteger(q.correta) &&
    q.correta >= 0 &&
    q.correta < q.opcoes.length
  );
}
function quizDemoValido(quiz) {
  return Array.isArray(quiz) && quiz.length > 0 && quiz.every(perguntaDemoValida);
}

// ── Quiz ──
function QuizDemo({ perguntas, onConcluir, cor, c, textoFinal = "🏁 Ver resultado" }) {
  // A IA devolve a certa na opção 0: embaralha as alternativas uma vez,
  // senão a resposta certa é sempre a primeira (como era na demo).
  const [perguntasEmbaralhadas] = useState(() =>
    (Array.isArray(perguntas) ? perguntas.filter(perguntaDemoValida) : []).map((q) => {
      const indices = q.opcoes.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      return {
        ...q,
        opcoes: indices.map((i) => q.opcoes[i]),
        correta: indices.indexOf(q.correta),
      };
    }),
  );
  const [indice, setIndice] = useState(0);
  const [sel, setSel] = useState(null);
  const [acertos, setAcertos] = useState(0);
  const [resp, setResp] = useState(false);

  if (!perguntas || perguntasEmbaralhadas.length === 0) return null;
  const q = perguntasEmbaralhadas[indice];

  const responder = (i) => {
    if (resp) return;
    setSel(i);
    setResp(true);
    if (i === q.correta) setAcertos((a) => a + 1);
  };

  const proxima = () => {
    // acertos já foi incrementado no momento da resposta — não somar de novo
    if (indice + 1 >= perguntasEmbaralhadas.length) onConcluir(acertos, perguntasEmbaralhadas.length);
    else {
      setIndice((i) => i + 1);
      setSel(null);
      setResp(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 4,
        }}
      >
        <span
          style={{ fontSize: "0.82rem", color: c.textoSub, fontWeight: 600 }}
        >
          Pergunta {indice + 1} de {perguntasEmbaralhadas.length}
        </span>
        <div style={{ display: "flex", gap: 6 }}>
          {perguntasEmbaralhadas.map((_, i) => (
            <div
              key={i}
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background:
                  i < indice ? cor : i === indice ? "#00D4AA" : c.borda,
                transition: "background 0.3s",
              }}
            />
          ))}
        </div>
      </div>

      <div
        style={{
          background: c.card2,
          borderRadius: 18,
          padding: "20px",
          border: `2px solid ${c.borda}`,
          fontFamily: "'Fredoka', sans-serif",
          fontSize: "clamp(1rem, 2.5vw, 1.15rem)",
          color: c.texto,
          lineHeight: 1.5,
          textAlign: "center",
        }}
      >
        ❓ {q.pergunta}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {q.opcoes.map((op, i) => {
          let bg = c.card,
            brd = c.borda,
            clr = c.texto;
          if (resp) {
            if (i === q.correta) {
              bg = "#00D4AA18";
              brd = "#00D4AA";
              clr = "var(--accent)";
            } else if (i === sel) {
              bg = "#FF6B6B18";
              brd = "#FF6B6B";
              clr = "var(--danger-text)";
            }
          }
          return (
            <button
              key={i}
              onClick={() => responder(i)}
              style={{
                background: bg,
                border: `2px solid ${brd}`,
                borderRadius: 14,
                padding: "14px 18px",
                color: clr,
                fontSize: "0.95rem",
                fontWeight: resp && i === q.correta ? 700 : 500,
                cursor: resp ? "default" : "pointer",
                textAlign: "left",
                transition: "all 0.2s",
                fontFamily: "'Nunito', sans-serif",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span style={{ fontSize: "1rem", flexShrink: 0 }}>
                {resp && i === q.correta
                  ? "✅"
                  : resp && i === sel && i !== q.correta
                    ? "❌"
                    : "○"}
              </span>
              {op}
            </button>
          );
        })}
      </div>

      {resp && (
        <div
          style={{
            background: sel === q.correta ? "#00D4AA11" : "#FF6B6B11",
            border: `2px solid ${sel === q.correta ? "#00D4AA44" : "#FF6B6B44"}`,
            borderRadius: 14,
            padding: "14px 16px",
            color: c.texto,
            fontSize: "0.9rem",
            lineHeight: 1.6,
          }}
        >
          <strong>
            {sel === q.correta ? "🎉 Correto! " : "📚 Não foi dessa vez — veja por quê: "}
          </strong>
          {sel !== q.correta && <>A resposta certa era <strong>“{q.opcoes[q.correta]}”</strong>. </>}
          {q.explicacao}
        </div>
      )}

      {resp && (
        <button
          onClick={proxima}
          style={{
            width: "100%",
            padding: "16px",
            background: "linear-gradient(135deg, #0A7C66, #2563EB)",
            border: "none",
            borderRadius: 16,
            color: "#FFF",
            fontSize: "1rem",
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "'Fredoka', sans-serif",
            boxShadow: "0 4px 16px rgba(0,212,170,0.3)",
          }}
        >
          {indice + 1 >= perguntasEmbaralhadas.length ? textoFinal : "Próxima →"}
        </button>
      )}
    </div>
  );
}

// ── Enviar para o responsável ──
// A criança manda o resultado da amostra para quem pode liberar a versão
// completa: WhatsApp com a mensagem pronta, compartilhar do aparelho ou
// copiar. Sem alert(): alguns navegadores embutidos suprimem o diálogo.
function EnviarResponsavel({ c, mensagem, mensagemColega }) {
  const [retorno, setRetorno] = useState("");
  const [mostrarTexto, setMostrarTexto] = useState(false);
  const podeCompartilhar = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const linkWhatsApp = `https://wa.me/?text=${encodeURIComponent(mensagem)}`;

  const enviarWhatsApp = () => {
    const janela = window.open(linkWhatsApp, "_blank");
    if (!janela) {
      // Navegador embutido/sem compartilhamento: nao fica sem resposta —
      // mostra o link tocavel e a mensagem para copiar.
      setMostrarTexto(true);
      setRetorno("Não consegui abrir o WhatsApp daqui. Toque no link verde abaixo ou copie a mensagem e cole na conversa do seu responsável.");
    } else {
      setRetorno("Abrindo o WhatsApp com a mensagem pronta — é só escolher seu responsável e enviar.");
    }
  };
  const compartilhar = async () => {
    // Imagem do card + texto quando o aparelho suporta arquivo;
    // senão só texto (o link do WhatsApp continua como reserva).
    const resultado = await compartilharComCard({ publico: "crianca-pais", texto: mensagem });
    if (resultado === "imagem" || resultado === "texto") {
      setRetorno("Mensagem compartilhada. Se não foi para o seu responsável, use o botão verde ou copie a mensagem.");
    } else if (resultado === "cancelado") {
      setRetorno("Compartilhamento cancelado. Você ainda pode enviar pelo WhatsApp ou copiar a mensagem.");
    } else {
      setMostrarTexto(true);
      setRetorno("O compartilhamento deste aparelho não respondeu. Copie a mensagem abaixo ou use o link do WhatsApp.");
    }
  };
  const copiarMensagem = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(mensagem);
      } else {
        const el = document.createElement("textarea");
        el.value = mensagem;
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(el);
        if (!ok) throw new Error("copia recusada");
      }
      setRetorno("✅ Mensagem copiada! Cole na conversa do seu responsável.");
    } catch {
      setMostrarTexto(true);
      setRetorno("Não consegui copiar automaticamente. Toque e segure no texto abaixo para copiar na mão.");
    }
  };

  return (
    <div
      style={{
        background: c.card,
        borderRadius: 20,
        padding: "20px 24px",
        border: `2px solid ${c.borda}`,
        textAlign: "center",
      }}
    >
      <p style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.1rem", color: c.texto, margin: "0 0 6px" }}>
        📲 Envie para seu responsável
      </p>
      <p style={{ fontSize: "0.85rem", color: c.textoSub, margin: "0 0 14px", lineHeight: 1.55 }}>
        A mensagem já vai pronta, com seu resultado na amostra, os
        5 dias úteis grátis e o preço — é só escolher para quem enviar.
      </p>
      <button
        type="button"
        onClick={enviarWhatsApp}
        style={{
          width: "100%", minHeight: 52, padding: "14px", borderRadius: 14, border: "none",
          background: "#25D366", color: "#fff", fontWeight: 900, fontSize: "1rem",
          cursor: "pointer", fontFamily: "'Fredoka', sans-serif", marginBottom: 8,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        }}
      >
        💬 Enviar para meu responsável
      </button>
      <div style={{ display: "flex", gap: 8 }}>
        {podeCompartilhar && (
          <button
            type="button"
            onClick={compartilhar}
            style={{
              flex: 1, minHeight: 48, padding: "11px", borderRadius: 14,
              border: `2px solid ${c.borda}`, background: "transparent",
              color: c.texto, fontWeight: 800, fontSize: "0.85rem",
              cursor: "pointer", fontFamily: "'Nunito', sans-serif",
            }}
          >
            🔗 Compartilhar
          </button>
        )}
        <button
          type="button"
          onClick={copiarMensagem}
          style={{
            flex: 1, minHeight: 48, padding: "11px", borderRadius: 14,
            border: `2px solid ${c.borda}`, background: "transparent",
            color: c.textoSub, fontWeight: 800, fontSize: "0.85rem",
            cursor: "pointer", fontFamily: "'Nunito', sans-serif",
          }}
        >
          📋 Copiar mensagem
        </button>
      </div>
      {mensagemColega && (
        <button
          type="button"
          onClick={async () => {
            const resultado = await compartilharComCard({ publico: "crianca-colega", texto: mensagemColega });
            if (resultado === "imagem" || resultado === "texto") {
              setRetorno("Desafio compartilhado — agora é torcer para ele tentar!");
              return;
            }
            if (resultado === "cancelado") {
              setRetorno("Compartilhamento cancelado. Você ainda pode desafiar um colega depois.");
              return;
            }
            const janela = window.open(
              `https://wa.me/?text=${encodeURIComponent(mensagemColega)}`,
              "_blank",
            );
            setRetorno(
              janela
                ? "Abrindo o WhatsApp com o desafio pronto — é só escolher seu colega e enviar."
                : "Não consegui abrir o WhatsApp daqui. Use o botão de enviar para o responsável ou copie a mensagem.",
            );
          }}
          style={{
            width: "100%", minHeight: 48, padding: "11px", borderRadius: 14, marginTop: 8,
            border: `2px solid ${c.borda}`, background: "transparent",
            color: c.texto, fontWeight: 800, fontSize: "0.9rem",
            cursor: "pointer", fontFamily: "'Nunito', sans-serif",
          }}
        >
          🎯 Desafiar um colega
        </button>
      )}
      {retorno && (
        <p role="status" aria-live="polite" style={{ fontSize: "0.88rem", color: c.texto, lineHeight: 1.55, margin: "12px 0 0" }}>
          {retorno}
        </p>
      )}
      {mostrarTexto && (
        <>
          <a
            href={linkWhatsApp}
            target="_blank"
            rel="noreferrer"
            style={{ display: "block", marginTop: 12, color: "#128C4B", fontWeight: 900, fontSize: "0.95rem" }}
          >
            Abrir WhatsApp com a mensagem pronta →
          </a>
          <textarea
            readOnly
            value={mensagem}
            rows={6}
            aria-label="Mensagem pronta para o responsável"
            onFocus={(ev) => ev.target.select()}
            style={{
              width: "100%", boxSizing: "border-box", marginTop: 12, padding: "12px",
              borderRadius: 12, border: `2px solid ${c.borda}`, background: c.card2,
              color: c.texto, fontSize: "0.9rem", lineHeight: 1.5,
              fontFamily: "'Nunito', sans-serif",
            }}
          />
        </>
      )}
    </div>
  );
}

// ── Tela de Conversão (reutilizada em "limite" e pós-resultado) ──
function TelaConversao({ c, e, alternarTema, demoInfo, resultadoInfo, navigate }) {
  const mensagem = mensagemParaResponsavel({
    disciplina: demoInfo.disciplina,
    assunto: demoInfo.assunto,
    serie: resultadoInfo?.serie,
    bimestre: resultadoInfo?.bimestre,
    percentual: resultadoInfo?.percentual,
    detalhe: resultadoInfo?.detalhe,
  });

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: c.bg,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 20px",
        fontFamily: "'Nunito', sans-serif",
        position: "relative",
      }}
    >
      <div style={{ position: "absolute", top: 16, right: 16, zIndex: 2 }}>
        <button
          type="button"
          aria-label={e ? "Usar tema claro" : "Usar tema escuro"}
          onClick={alternarTema}
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            border: `2px solid ${c.borda}`,
            background: e ? "#1A2B3C" : "#fff",
            fontSize: "1.1rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {e ? "☀️" : "🌙"}
        </button>
      </div>

      <div
        style={{
          width: "100%",
          maxWidth: 400,
          textAlign: "center",
          animation: "fadeIn 0.4s ease",
        }}
      >
        {/* Headline de conversão */}
        <div
          style={{
            background: c.card,
            borderRadius: 24,
            padding: "28px 24px",
            border: `2px solid #00D4AA44`,
            marginBottom: 16,
          }}
        >
          <div style={{ fontSize: "3rem", marginBottom: 12 }}>🏆</div>
          <h1
            style={{
              fontFamily: "'Fredoka', sans-serif",
              fontSize: "1.5rem",
              color: c.texto,
              margin: "0 0 8px",
              lineHeight: 1.3,
            }}
          >
            Você fez a mini-missão de exemplo. 🎓
          </h1>
          <p
            style={{
              fontSize: "1rem",
              color: c.textoSub,
              margin: "0 0 20px",
              lineHeight: 1.6,
              fontWeight: 700,
            }}
          >
            Envie o resultado para seu responsável. É ele quem cria a conta e libera os 5 dias úteis grátis.
          </p>

          <div
            style={{
              background: e ? "#0D1820" : "#F0FFF8",
              borderRadius: 16,
              padding: "16px",
              marginBottom: 20,
              border: `2px solid #00D4AA22`,
            }}
          >
            <p
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1.4rem",
                color: "var(--accent)",
                margin: "0 0 4px",
                fontWeight: 700,
              }}
            >
              5 dias úteis grátis
            </p>
            <p
              style={{
                fontSize: "0.85rem",
                color: c.textoSub,
                margin: "0 0 4px",
              }}
            >
              Depois, <strong style={{ color: c.texto }}>a partir de {precoTexto(1)}</strong>
            </p>
            <p
              style={{
                fontSize: "0.78rem",
                color: c.textoSub,
                margin: 0,
                fontStyle: "italic",
              }}
            >
              5 dias úteis grátis, sem cartão, para testar antes de pagar.
            </p>
          </div>

          <div style={{ textAlign: "left", marginBottom: 20 }}>
            <p style={{ fontSize: "0.78rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
              Na versão completa, além da amostra
            </p>
            {VERSAO_COMPLETA.map((item) => (
              <p key={item} style={{ fontSize: "0.85rem", color: c.texto, margin: "0 0 6px", lineHeight: 1.45 }}>
                {item}
              </p>
            ))}
          </div>

          <button
            onClick={() => navigate("/login")}
            style={{
              width: "100%",
              padding: "16px",
              borderRadius: 16,
              border: "none",
              background: "linear-gradient(135deg, #0A7C66, #2563EB)",
              color: "#fff",
              fontWeight: 900,
              fontSize: "1.05rem",
              cursor: "pointer",
              fontFamily: "'Fredoka', sans-serif",
              boxShadow: "0 6px 20px rgba(0,212,170,0.35)",
              marginBottom: 10,
            }}
          >
            Sou responsável: criar conta e começar →
          </button>
        </div>

        {/* Enviar para o responsável liberar */}
        <div style={{ marginBottom: 16 }}>
          <EnviarResponsavel c={c} mensagem={mensagem} mensagemColega={mensagemCriancaParaColega({ disciplina: demoInfo.disciplina, percentual: resultadoInfo?.percentual })} />
        </div>

        <button
          onClick={() => {
            window.location.href = "/";
          }}
          style={{
            background: "none",
            border: "none",
            color: c.textoSub,
            fontSize: "0.82rem",
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "'Nunito', sans-serif",
            textDecoration: "underline",
          }}
        >
          ← Voltar ao início
        </button>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
        @keyframes fadeIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
}

// ── Componente principal ──
export default function DemoPage() {
  const { tema, alternarTema } = useTema();
  const navigate = useNavigate();
  const e = tema === "escuro";

  // etapas: verificando | escolha | gerando | missao | resultado | conversao | limite
  const [etapa, setEtapa] = useState("escolha");
  const [demoInfo, setDemoInfo] = useState({ disciplina: "", assunto: "" });

  const [disciplinaSel, setDisciplinaSel] = useState(null);
  const [serieSel, setSerieSel] = useState("6ano");
  const bimestreSel = BIMESTRE_DEMO_FIXO;
  const [missao, setMissao] = useState(null);
  // Mini-missão em etapas, igual ao começo da missão de verdade:
  // leitura -> quiz -> atividade -> explique -> resultado (com vídeos)
  const [passo, setPasso] = useState("leitura");
  const [notasDemo, setNotasDemo] = useState({ quiz: null, atividade: null });
  const [notaExplique, setNotaExplique] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [avisoDemo, setAvisoDemo] = useState("");
  const avisoDemoRef = useRef(null);

  const c = {
    bg: e
      ? "radial-gradient(circle at 50% 20%, #0D1820 0%, #0F1923 60%, #0A1628 100%)"
      : "radial-gradient(circle at 50% 20%, #F0FFF8 0%, #E8F4F0 50%, #D4E5E4 100%)",
    card: e ? "rgba(26,43,60,0.9)" : "rgba(255,255,255,0.95)",
    card2: e ? "#0D1820" : "#F0F7FF",
    texto: e ? "#E8F4F8" : "#1A2B3C",
    textoSub: e ? "#8BAFC0" : "#5A7A8A",
    borda: e ? "#2A3F52" : "#E0EEF5",
  };

  useEffect(() => {
    if (avisoDemo) avisoDemoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [avisoDemo]);

  // ── Fazer a mini-missão ──
  // Mini-missões prontas no código: alterna entre as 2 da série+disciplina.
  // Nenhuma geração por IA, nenhum e-mail e nenhum token na demonstração.
  const handleGerar = () => {
    if (!disciplinaSel) return;
    const chave = `eduplay_demo_indice_${serieSel}_${disciplinaSel}`;
    let indice = 0;
    try {
      indice = Number(localStorage.getItem(chave) || 0);
      localStorage.setItem(chave, String(indice + 1));
    } catch { indice = 0; }
    const missaoPronta = escolherMissaoDemoPronta(serieSel, disciplinaSel, indice);
    if (!missaoPronta?.titulo || !quizDemoValido(missaoPronta?.atividades?.quiz)) {
      setAvisoDemo("Não consegui abrir esta mini-missão de exemplo. Escolha outra disciplina e tente de novo.");
      return;
    }
    const disc = DISCIPLINAS.find((d) => d.id === disciplinaSel);
    setAvisoDemo("");
    setDemoInfo({ disciplina: disc.label, assunto: missaoPronta.titulo });
    setMissao(missaoPronta);
    setNotasDemo({ quiz: null, atividade: null });
    setNotaExplique(null);
    setResultado(null);
    setPasso("leitura");
    setEtapa("missao");
    window.scrollTo({ top: 0 });
  };

  // Mesma conta da missão de verdade, total 5: Quiz 2 + atividade 1 +
  // explicação 2 (proporcional à nota 0-10) — ver utils/notaMissao.js.
  const finalizarDemo = (notas, notaExp) => {
    setResultado(notaFinalMissao({ quiz: notas.quiz, atividade: notas.atividade }, notaExp));
    setEtapa("resultado");
    window.scrollTo({ top: 0 });
  };

  const temAtividade = Boolean(missao?.atividades?.extra);
  const temExplique = Boolean(missao?.atividades?.explique?.pergunta);

  const concluirQuiz = (a, t) => {
    const notas = { ...notasDemo, quiz: { a, t } };
    setNotasDemo(notas);
    if (temAtividade) setPasso("atividade");
    else if (temExplique) setPasso("explique");
    else finalizarDemo(notas, null);
    window.scrollTo({ top: 0 });
  };

  const concluirAtividade = (a, t) => {
    const notas = { ...notasDemo, atividade: { a, t } };
    setNotasDemo(notas);
    if (temExplique) {
      setPasso("explique");
      window.scrollTo({ top: 0 });
    } else {
      finalizarDemo(notas, null);
    }
  };

  // Avaliação local da amostra: sem IA e sem token. Compara palavras da
  // resposta com os pontos-chave prontos; alternativa escolhida já vem
  // pontuada pelo componente Explique.
  const avaliarExpliqueDemo = async (texto) => {
    const normalizar = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const resposta = normalizar(texto);
    if (/\bnao sei\b|\bnao consigo\b/.test(resposta)) {
      return { nota: 1, comentario: "Você pode voltar e escolher a alternativa que entendeu do assunto, sem ficar travado.", versaoMelhorada: "" };
    }
    const pontos = missao?.atividades?.explique?.pontosChave || [];
    const palavras = [...new Set(pontos.join(" ").split(/\W+/).map(normalizar).filter((w) => w.length >= 5))];
    const encontradas = palavras.filter((w) => resposta.includes(w)).length;
    const proporcao = palavras.length ? encontradas / palavras.length : 0;
    const nota = proporcao >= 0.45 ? 9 : proporcao >= 0.25 ? 7 : proporcao >= 0.12 ? 5 : 3;
    const correta = missao?.atividades?.explique?.alternativas?.find((a) => a.correta)?.texto || pontos.join(". ");
    return {
      nota,
      comentario: nota >= 7 ? "Você explicou a ideia principal com suas palavras." : "Sua resposta pegou parte da ideia; compare com a frase completa abaixo.",
      versaoMelhorada: correta,
    };
  };

  const concluirExplique = (exp) => {
    setNotaExplique(exp?.nota ?? null);
    finalizarDemo(notasDemo, exp?.nota ?? null);
  };

  // Vídeo final da amostra pronta: o servidor só aceita o id de uma
  // das 40 mini-missões fixas e devolve vídeos embutíveis com cache.
  // Sem login, sem e-mail e sem IA/token; se falhar, fica o YouTube.
  const buscarVideosDemo = async () => {
    const fn = httpsCallable(functions, "buscarVideoAulaDemo");
    const r = await fn({ missaoId: missao?.id });
    return r.data?.videos || [];
  };

  const disc =
    DISCIPLINAS.find((d) => d.id === disciplinaSel) || DISCIPLINAS[0];

  // ══ LIMITE → tela de conversão ══
  if (etapa === "limite") {
    return (
      <TelaConversao
        c={c}
        e={e}
        alternarTema={alternarTema}
        demoInfo={demoInfo}
        navigate={navigate}
      />
    );
  }

  // ══ ESCOLHA ══
  if (etapa === "escolha") {
    return (
      <>
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          padding: "24px 20px 40px",
          fontFamily: "'Nunito', sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background: `radial-gradient(circle at 85% 15%, #00C89615 0%, transparent 40%), radial-gradient(circle at 15% 85%, #3B82F615 0%, transparent 40%)`,
          }}
        />

        <div style={{ position: "absolute", top: 16, right: 16, zIndex: 2 }}>
          <button
            type="button"
            aria-label={e ? "Usar tema claro" : "Usar tema escuro"}
            onClick={alternarTema}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              border: `2px solid ${c.borda}`,
              background: e ? "#1A2B3C" : "#fff",
              fontSize: "1.1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {e ? "☀️" : "🌙"}
          </button>
        </div>
        <div style={{ position: "absolute", top: 20, left: 16 }}>
          <button
            onClick={() => {
              window.location.href = "/";
            }}
            style={{
              background: "none",
              border: "none",
              color: c.textoSub,
              fontSize: "0.9rem",
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            ← Voltar
          </button>
        </div>

        <div
          style={{
            width: "100%",
            maxWidth: 420,
            animation: "fadeIn 0.4s ease",
            zIndex: 1,
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <div style={{ fontSize: "3rem", marginBottom: 8 }}>🔬</div>
            <h1
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1.8rem",
                color: "var(--accent)",
                margin: "0 0 6px",
              }}
            >
              Mini-missão de exemplo
            </h1>
            <p
              style={{
                fontSize: "0.85rem",
                color: c.textoSub,
                margin: 0,
                lineHeight: 1.5,
              }}
            >
              Escolha série e disciplina.
              <br />Mini-missão de exemplo pronta, sem cadastro e sem e-mail.
            </p>
          </div>

          <div
            style={{
              background: c.card,
              borderRadius: 24,
              padding: "24px",
              border: `2px solid ${c.borda}`,
              backdropFilter: "blur(12px)",
            }}
          >
            <p
              style={{
                fontSize: "0.78rem",
                fontWeight: 800,
                color: c.textoSub,
                textTransform: "uppercase",
                letterSpacing: 1,
                margin: "0 0 10px",
              }}
            >
              Sua série
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: 6,
                marginBottom: 20,
              }}
            >
              {SERIES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSerieSel(s.id)}
                  style={{
                    padding: "8px 4px",
                    borderRadius: 10,
                    border: `2px solid ${serieSel === s.id ? "#00D4AA" : c.borda}`,
                    background: serieSel === s.id ? "#00D4AA15" : "transparent",
                    color: serieSel === s.id ? "var(--accent)" : c.textoSub,
                    fontWeight: 800,
                    fontSize: "0.78rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                    transition: "all 0.2s",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <p
              style={{
                fontSize: "0.78rem",
                fontWeight: 800,
                color: c.textoSub,
                textTransform: "uppercase",
                letterSpacing: 1,
                margin: "0 0 10px",
              }}
            >
              Escolha a disciplina
            </p>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                marginBottom: 20,
              }}
            >
              {DISCIPLINAS.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDisciplinaSel(d.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "14px 16px",
                    background:
                      disciplinaSel === d.id ? `${d.cor}15` : "transparent",
                    border: `2px solid ${disciplinaSel === d.id ? d.cor : c.borda}`,
                    borderRadius: 14,
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.2s",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 12,
                      background: `${d.cor}22`,
                      border: `2px solid ${d.cor}44`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.3rem",
                      flexShrink: 0,
                    }}
                  >
                    {d.icone}
                  </div>
                  <span
                    style={{
                      fontFamily: "'Fredoka', sans-serif",
                      fontSize: "1rem",
                      color: disciplinaSel === d.id ? d.cor : c.texto,
                      fontWeight: 600,
                    }}
                  >
                    {d.label}
                  </span>
                  {disciplinaSel === d.id && (
                    <span
                      style={{
                        marginLeft: "auto",
                        color: d.cor,
                        fontSize: "1.1rem",
                      }}
                    >
                      ✓
                    </span>
                  )}
                </button>
              ))}
            </div>

            {avisoDemo && (
              <p
                ref={avisoDemoRef}
                role="alert"
                style={{
                  background: "#F59E0B14", border: "2px dashed #F59E0B88", borderRadius: 14,
                  padding: "12px 14px", color: c.texto, fontSize: "0.88rem",
                  lineHeight: 1.55, margin: "0 0 14px", textAlign: "center",
                }}
              >
                {avisoDemo}
              </p>
            )}

            <button
              onClick={handleGerar}
              disabled={!disciplinaSel}
              style={{
                width: "100%",
                padding: "16px",
                borderRadius: 16,
                border: "none",
                background: !disciplinaSel
                  ? c.borda
                  : "linear-gradient(135deg, #0A7C66, #2563EB)",
                color: !disciplinaSel ? c.textoSub : "#fff",
                fontWeight: 900,
                fontSize: "1rem",
                cursor: !disciplinaSel ? "not-allowed" : "pointer",
                fontFamily: "'Nunito', sans-serif",
                boxShadow: !disciplinaSel
                  ? "none"
                  : "0 6px 20px rgba(0,212,170,0.35)",
                transition: "all 0.2s",
              }}
            >
              {disciplinaSel
                ? `Fazer a mini-missão de exemplo de ${DISCIPLINAS.find((d) => d.id === disciplinaSel)?.label} →`
                : "Selecione uma disciplina"}
            </button>
            <p style={{ fontSize: "0.78rem", color: c.textoSub, lineHeight: 1.5, margin: "10px 0 0", textAlign: "center" }}>
              Exemplo pronto do 1º bimestre, da série e da disciplina escolhidas. Sem cadastro e sem e-mail.
            </p>
          </div>

          <p
            style={{
              fontSize: "0.72rem",
              color: c.textoSub,
              textAlign: "center",
              marginTop: 14,
            }}
          >
            📖 Leitura · 🎯 Quiz · 🕵️ Atividade · ✍️ Explique falando ou escrevendo · 🎬 Vídeos do tema
            <br />
            🎯 Mini-missão de exemplo pronta, sem cadastro e sem e-mail
          </p>
        </div>

        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
          @keyframes fadeIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        `}</style>
      </div>
      </>
    );
  }

  // ══ MISSÃO ══
  if (etapa === "missao" && missao) {
    const corDisc = disc.cor;
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          fontFamily: "'Nunito', sans-serif",
          paddingBottom: 40,
          transition: "background 0.3s",
        }}
      >
        <header
          style={{
            background: e ? "#0F1923" : "#fff",
            borderBottom: `2px solid ${c.borda}`,
            padding: "14px 16px",
            display: "flex",
            alignItems: "center",
            gap: 12,
            position: "sticky",
            top: 0,
            zIndex: 100,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: `${corDisc}22`,
              border: `2px solid ${corDisc}44`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.4rem",
              flexShrink: 0,
            }}
          >
            {disc.icone}
          </div>
          <div style={{ flex: 1 }}>
            <div
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1rem",
                color: c.texto,
                fontWeight: 600,
              }}
            >
              {missao.titulo}
            </div>
            <div
              style={{ fontSize: "0.72rem", color: corDisc, fontWeight: 700 }}
            >
              🎯 MINI-MISSÃO DE EXEMPLO · {SERIES.find((x) => x.id === (missao.serie || serieSel))?.label} · {BIMESTRES.find((x) => x.id === (missao.bimestre || bimestreSel))?.nome}
            </div>
          </div>
          <button
            type="button"
            aria-label={e ? "Usar tema claro" : "Usar tema escuro"}
            onClick={alternarTema}
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              border: `2px solid ${c.borda}`,
              background: e ? "#1A2B3C" : "#fff",
              fontSize: "1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {e ? "☀️" : "🌙"}
          </button>
        </header>

        <main style={{ maxWidth: 600, margin: "0 auto", padding: "20px 16px" }}>
          {/* Etapas da mini-missão, na mesma ordem da missão de verdade */}
          {(() => {
            const passos = [
              ...(missao.resumo ? [{ id: "leitura", emoji: "📖", label: "Leitura" }] : []),
              { id: "quiz", emoji: "🎯", label: "Quiz" },
              ...(temAtividade
                ? [{ id: "atividade", emoji: INFO_ATIVIDADE[missao.atividades.extra.tipo]?.emoji || "🕵️", label: { pares: "Pares", fakenews: "Fake News", ordem: "Ordem", erro: "Ache o erro" }[missao.atividades.extra.tipo] || "Atividade" }]
                : []),
              ...(temExplique ? [{ id: "explique", emoji: "✍️", label: "Explique" }] : []),
            ];
            const atual = passos.findIndex((x) => x.id === passo);
            return (
              <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }} aria-label={`Etapa ${atual + 1} de ${passos.length}`}>
                {passos.map((x, i) => (
                  <span
                    key={x.id}
                    style={{
                      flex: "1 1 0", minWidth: 64, textAlign: "center", padding: "7px 4px", borderRadius: 10,
                      fontSize: "0.72rem", fontWeight: 800,
                      border: `2px solid ${i === atual ? corDisc : c.borda}`,
                      background: i < atual ? "#00D4AA18" : i === atual ? `${corDisc}18` : "transparent",
                      color: i < atual ? "#0B7A43" : i === atual ? c.texto : c.textoSub,
                    }}
                  >
                    {i < atual ? "✅" : x.emoji} {x.label}
                  </span>
                ))}
              </div>
            );
          })()}

          {passo === "leitura" && (
            <>
              <div
                style={{
                  background: `linear-gradient(135deg, ${corDisc}22, ${corDisc}08)`,
                  borderRadius: 20,
                  padding: "20px",
                  marginBottom: 16,
                  border: `2px solid ${corDisc}33`,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: "0.7rem",
                    color: corDisc,
                    fontWeight: 700,
                    letterSpacing: 1,
                    textTransform: "uppercase",
                    marginBottom: 8,
                    background: `${corDisc}22`,
                    display: "inline-block",
                    padding: "4px 10px",
                    borderRadius: 8,
                  }}
                >
                  🔍 Alvo da Investigação
                </div>
                <p
                  style={{
                    fontFamily: "'Fredoka', sans-serif",
                    fontSize: "clamp(1rem, 2.5vw, 1.2rem)",
                    color: c.texto,
                    margin: 0,
                    lineHeight: 1.4,
                  }}
                >
                  {missao.perguntaCentral}
                </p>
              </div>

              <div
                style={{
                  background: c.card,
                  borderRadius: 20,
                  padding: "20px",
                  border: `2px solid ${c.borda}`,
                  marginBottom: 16,
                }}
              >
                <p style={{ fontSize: "0.72rem", fontWeight: 800, color: corDisc, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 12px" }}>
                  📖 Leitura da missão
                </p>
                {String(missao.resumo || "").split(/\n\s*\n/).filter(Boolean).map((bloco, i) => (
                  <p key={i} style={{ fontSize: "0.98rem", color: c.texto, lineHeight: 1.65, margin: i === 0 ? "0 0 12px" : "0 0 12px" }}>
                    {bloco.trim()}
                  </p>
                ))}
                {Array.isArray(missao.topicos) && missao.topicos.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                    {missao.topicos.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: "0.75rem", fontWeight: 800, color: corDisc,
                          background: `${corDisc}15`, border: `1.5px solid ${corDisc}44`,
                          borderRadius: 999, padding: "4px 10px",
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={() => { setPasso("quiz"); window.scrollTo({ top: 0 }); }}
                style={{
                  width: "100%", padding: "16px", borderRadius: 16, border: "none",
                  background: "linear-gradient(135deg, #0A7C66, #2563EB)", color: "#fff",
                  fontWeight: 900, fontSize: "1rem", cursor: "pointer",
                  fontFamily: "'Fredoka', sans-serif",
                  boxShadow: "0 6px 20px rgba(0,212,170,0.35)",
                }}
              >
                Li! Começar o quiz →
              </button>
            </>
          )}

          {passo === "quiz" && missao.atividades?.quiz && (
            <QuizDemo
              perguntas={missao.atividades.quiz}
              onConcluir={concluirQuiz}
              cor={corDisc}
              c={c}
              textoFinal={temAtividade || temExplique ? "Continuar →" : "🏁 Ver Resultado"}
            />
          )}

          {passo === "atividade" && temAtividade && (
            <AtividadeExtra
              dados={missao.atividades.extra}
              onConcluir={concluirAtividade}
              cor={corDisc}
              c={c}
            />
          )}

          {passo === "explique" && temExplique && (
            <Explique
              pergunta={missao.atividades.explique.pergunta}
              alternativas={missao.atividades.explique.alternativas}
              pontosChave={missao.atividades.explique.pontosChave}
              avaliar={avaliarExpliqueDemo}
              onFinal={concluirExplique}
              cor={corDisc}
              c={c}
            />
          )}
        </main>

        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
        `}</style>
      </div>
    );
  }

  // ══ RESULTADO: nota igual à da missão de verdade + vídeos + convite ══
  if (etapa === "resultado" && resultado) {
    const pct = resultado.percentual;
    const mensagem = mensagemResultado(pct, notaExplique, resultado.percentualAtividades);
    const fmt = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
    const detalhe = [
      notasDemo.quiz ? `Quiz: ${notasDemo.quiz.a} de ${notasDemo.quiz.t}` : null,
      notasDemo.atividade
        ? `${INFO_ATIVIDADE[missao?.atividades?.extra?.tipo]?.label || "Atividade"}: ${notasDemo.atividade.a} de ${notasDemo.atividade.t}`
        : null,
      notaExplique !== null && notaExplique !== undefined
        ? `Explicação: ${notaExplique} de 10`
        : temExplique
          ? "Explicação: sem nota (falha na avaliação)"
          : null,
    ].filter(Boolean).join(" · ");
    const serieLabel = SERIES.find((x) => x.id === (missao?.serie || serieSel))?.label;
    const bimestreNome = BIMESTRES.find((x) => x.id === (missao?.bimestre || bimestreSel))?.nome;
    const mensagemResponsavel = mensagemParaResponsavel({
      disciplina: demoInfo.disciplina,
      assunto: demoInfo.assunto,
      serie: serieLabel,
      bimestre: bimestreNome,
      percentual: pct,
      detalhe,
    });
    const videos = missao
      ? buscaVideos({
          topicos: missao.topicos,
          tema: missao.tema,
          titulo: missao.titulo,
          disciplinaLabel: disc.label,
          serie: missao.serie || serieSel,
        })
      : null;

    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "24px 20px 40px",
          fontFamily: "'Nunito', sans-serif",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", top: 16, right: 16, zIndex: 2 }}>
          <button
            type="button"
            aria-label={e ? "Usar tema claro" : "Usar tema escuro"}
            onClick={alternarTema}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              border: `2px solid ${c.borda}`,
              background: e ? "#1A2B3C" : "#fff",
              fontSize: "1.1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {e ? "☀️" : "🌙"}
          </button>
        </div>

        <div
          style={{
            width: "100%",
            maxWidth: 520,
            animation: "fadeIn 0.5s ease",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          {/* Score */}
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "4rem", marginBottom: 8 }}>{mensagem.emoji}</div>
            <h1
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1.7rem",
                color: c.texto,
                margin: "0 0 6px",
                lineHeight: 1.25,
              }}
            >
              {mensagem.titulo}
            </h1>
            <p style={{ fontSize: "0.9rem", color: c.textoSub, margin: 0, lineHeight: 1.55 }}>
              {mensagem.sub}
            </p>
            <p style={{ fontSize: "0.8rem", color: c.textoSub, margin: "8px 0 0", fontWeight: 700 }}>
              Amostra de {demoInfo.disciplina} · {serieLabel} · {bimestreNome}
            </p>
          </div>

          <div
            style={{
              background: c.card,
              borderRadius: 20,
              padding: "24px",
              border: `2px solid #00D4AA33`,
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "3rem",
                color: pct >= 60 ? "var(--accent)" : "var(--danger-text)",
                fontWeight: 700,
              }}
            >
              {fmt(resultado.acertos)}/{resultado.total}
            </div>
            <div style={{ fontSize: "0.9rem", color: c.textoSub, marginBottom: 8 }}>
              {pct}% — nota da mini-missão, igual à da missão completa
            </div>
            {detalhe && (
              <div style={{ fontSize: "0.8rem", color: c.textoSub, marginBottom: 16, lineHeight: 1.5 }}>
                {detalhe}
              </div>
            )}
            <div
              style={{
                height: 12,
                background: c.borda,
                borderRadius: 6,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${pct}%`,
                  background:
                    pct >= 60
                      ? "linear-gradient(90deg, #00D4AA, #0099FF)"
                      : "#FF6B6B",
                  borderRadius: 6,
                  transition: "width 1s ease",
                }}
              />
            </div>
          </div>

          {/* O que a versão completa tem a mais + convite */}
          <div
            style={{
              background: c.card,
              borderRadius: 20,
              padding: "20px 24px",
              border: `2px solid #00D4AA44`,
            }}
          >
            <p style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.15rem", color: c.texto, margin: "0 0 4px" }}>
              Isso foi só a mini-missão de exemplo. 🎓
            </p>
            <p style={{ fontSize: "0.88rem", color: c.textoSub, margin: "0 0 14px", lineHeight: 1.55 }}>
              Com cadastro, são <strong style={{ color: c.texto }}>5 dias úteis grátis</strong> de missões completas — depois, a partir de {precoTexto(1)} (plano família: 2 filhos {precoTexto(2)}, 3 filhos {precoTexto(3)}). Na versão completa tem ainda:
            </p>
            {VERSAO_COMPLETA.map((item) => (
              <p key={item} style={{ fontSize: "0.88rem", color: c.texto, margin: "0 0 8px", lineHeight: 1.45 }}>
                {item}
              </p>
            ))}
            <button
              onClick={() => setEtapa("conversao")}
              style={{
                width: "100%",
                padding: "16px",
                borderRadius: 16,
                border: "none",
                background: "linear-gradient(135deg, #0A7C66, #2563EB)",
                color: "#fff",
                fontWeight: 900,
                fontSize: "1rem",
                cursor: "pointer",
                fontFamily: "'Fredoka', sans-serif",
                boxShadow: "0 6px 20px rgba(0,212,170,0.35)",
                marginTop: 8,
              }}
            >
              Testar 5 dias grátis →
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMissao(null);
              setResultado(null);
              setNotasDemo({ quiz: null, atividade: null });
              setNotaExplique(null);
              setAvisoDemo("");
              setEtapa("escolha");
              window.scrollTo({ top: 0 });
            }}
            style={{
              width: "100%", minHeight: 52, padding: "13px 14px", borderRadius: 14,
              border: `2px solid ${c.borda}`, background: "transparent", color: c.texto,
              fontWeight: 900, fontSize: "0.95rem", cursor: "pointer",
              fontFamily: "'Nunito', sans-serif", lineHeight: 1.4,
            }}
          >
            🔁 Fazer outra mini-missão de exemplo
          </button>

          {/* Enviar o resultado para quem pode liberar a versão completa */}
          <EnviarResponsavel c={c} mensagem={mensagemResponsavel} mensagemColega={mensagemCriancaParaColega({ disciplina: disc.label, percentual: pct })} />

          {/* Vídeos do tema por último: primeiro o convite e o envio ao responsável, que é quem libera a versão completa */}
          {videos && (
            <VideoAula
              destaque
              busca={videos.busca}
              serie={missao.serie || serieSel}
              tema={videos.tema}
              linkFallback={linkBuscaVideos(videos.busca)}
              c={c}
              buscar={buscarVideosDemo}
            />
          )}


          <button
            onClick={() => {
              window.location.href = "/";
            }}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: 14,
              border: `2px solid ${c.borda}`,
              background: "transparent",
              color: c.textoSub,
              fontWeight: 700,
              fontSize: "0.85rem",
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            ← Voltar ao início
          </button>
        </div>

        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
          @keyframes fadeIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        `}</style>
      </div>
    );
  }

  // ══ CONVERSÃO (após resultado) ══
  if (etapa === "conversao") {
    const detalhe = [
      notasDemo.quiz ? `Quiz: ${notasDemo.quiz.a} de ${notasDemo.quiz.t}` : null,
      notasDemo.atividade
        ? `${INFO_ATIVIDADE[missao?.atividades?.extra?.tipo]?.label || "Atividade"}: ${notasDemo.atividade.a} de ${notasDemo.atividade.t}`
        : null,
      notaExplique !== null && notaExplique !== undefined
        ? `Explicação: ${notaExplique} de 10`
        : null,
    ].filter(Boolean).join(" · ");
    return (
      <TelaConversao
        c={c}
        e={e}
        alternarTema={alternarTema}
        demoInfo={demoInfo}
        resultadoInfo={{
          percentual: resultado?.percentual,
          detalhe,
          serie: SERIES.find((x) => x.id === (missao?.serie || serieSel))?.label,
          bimestre: BIMESTRES.find((x) => x.id === (missao?.bimestre || bimestreSel))?.nome,
        }}
        navigate={navigate}
      />
    );
  }

  return null;
}
