import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../services/firebaseFunctions";
import { estadoDescanso } from "../utils/datas";
import GabaritoDiagnostico from "./GabaritoDiagnostico";

const NOMES = {
  matematica: "Matemática", portugues: "Português", ciencias: "Ciências",
  historia: "História", geografia: "Geografia",
};

// Avaliação diagnóstica pedida pelo responsável: 10 perguntas curtas
// (2 de cada disciplina). O gabarito fica no servidor; aqui a criança
// só responde e vê o resultado por disciplina no fim.
export default function DiagnosticoCrianca({ c, codigoAcesso, onConcluir, continuarNasFerias = false }) {
  const [etapa, setEtapa] = useState("convite"); // convite | carregando | respondendo | enviando | fim | erro
  const [perguntas, setPerguntas] = useState([]);
  const [atual, setAtual] = useState(0);
  const [respostas, setRespostas] = useState([]);
  const [resultados, setResultados] = useState([]);
  const [gabarito, setGabarito] = useState([]);
  const [relatorio, setRelatorio] = useState("");
  const [erro, setErro] = useState("");

  const comecar = async () => {
    setEtapa("carregando");
    setErro("");
    try {
      const res = await httpsCallable(functions, "gerarDiagnostico")({ codigoAcesso });
      const lista = res.data?.perguntas || [];
      if (!lista.length) throw new Error("sem perguntas");
      setPerguntas(lista);
      setRespostas([]);
      setAtual(0);
      setEtapa("respondendo");
    } catch (err) {
      setErro(String(err?.message || "").includes("DESCANSO")
        ? "A avaliação espera o descanso terminar. Volte no próximo dia de aula, a partir das 6h."
        : String(err?.message || "").includes("ASSINATURA_EXPIRADA")
          ? "O plano está expirado. Peça ao seu responsável para assinar e liberar a avaliação."
          : "Não foi possível preparar a avaliação agora. Tente de novo em instantes.");
      setEtapa("erro");
    }
  };

  const responder = async (indice) => {
    const novas = [...respostas, indice];
    setRespostas(novas);
    if (atual + 1 < perguntas.length) {
      setAtual(atual + 1);
      return;
    }
    setEtapa("enviando");
    try {
      const res = await httpsCallable(functions, "concluirDiagnostico")({
        codigoAcesso, respostas: novas,
      });
      setResultados(res.data?.resultados || []);
      setGabarito(res.data?.gabarito || []);
      setRelatorio(res.data?.relatorio || "");
      // NAO chamar onConcluir aqui: o pai (HomePage) desmonta este
      // componente ao marcar "concluido" e a crianca nunca via nota
      // nem gabarito (ouvidoria 24/12). So sai pelo botao abaixo.
      setEtapa("fim");
    } catch (err) {
      setErro("Suas respostas não foram enviadas. Toque em tentar de novo.");
      setEtapa("erro");
    }
  };

  const caixa = {
    background: c.card, border: `2px solid ${c.borda}`, borderRadius: 20,
    padding: "20px 18px", marginBottom: 20, boxSizing: "border-box",
  };
  const botaoPrincipal = {
    width: "100%", padding: 14, borderRadius: 14, border: "none",
    background: "linear-gradient(135deg,#00C896,#0099FF)", color: "#fff",
    fontWeight: 900, fontSize: "1rem", cursor: "pointer",
    fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", lineHeight: 1.4,
  };

  const descanso = estadoDescanso(new Date(), { continuarNasFerias });
  if ((etapa === "convite" || etapa === "erro") && descanso.bloqueado) {
    return (
      <div style={caixa}>
        <p style={{ fontSize: "1.1rem", fontWeight: 800, color: c.texto, margin: "0 0 6px", lineHeight: 1.4 }}>
          🩺 Avaliação rápida
        </p>
        <p style={{ fontSize: "0.9rem", color: c.textoSub, lineHeight: 1.55, margin: 0 }}>
          Seu responsável pediu uma avaliação curta. Ela espera o descanso
          terminar: volta {descanso.voltaLabel}, aqui na sua tela inicial.
          Bom descanso! 💚
        </p>
      </div>
    );
  }
  if (etapa === "convite" || etapa === "erro") {
    return (
      <div style={caixa}>
        <p style={{ fontSize: "1.1rem", fontWeight: 800, color: c.texto, margin: "0 0 6px", lineHeight: 1.4 }}>
          🩺 Avaliação rápida
        </p>
        <p style={{ fontSize: "0.9rem", color: c.textoSub, lineHeight: 1.55, margin: "0 0 14px" }}>
          Seu responsável pediu uma avaliação curta: 10 perguntinhas das
          5 disciplinas, para saber onde você já está bem e onde vale revisar.
        </p>
        {erro && (
          <p style={{ fontSize: "0.85rem", color: "var(--danger-text)", fontWeight: 700, lineHeight: 1.5, margin: "0 0 12px" }}>{erro}</p>
        )}
        <button onClick={comecar} style={botaoPrincipal}>
          {etapa === "erro" ? "Tentar de novo" : "Começar a avaliação →"}
        </button>
      </div>
    );
  }
  if (etapa === "carregando" || etapa === "enviando") {
    return (
      <div style={{ ...caixa, textAlign: "center" }}>
        <p style={{ fontSize: "1rem", fontWeight: 800, color: c.texto, margin: 0, lineHeight: 1.5 }}>
          {etapa === "carregando" ? "Preparando suas perguntas..." : "Enviando suas respostas..."}
        </p>
      </div>
    );
  }
  if (etapa === "fim") {
    return (
      <div style={caixa}>
        <p style={{ fontSize: "1.1rem", fontWeight: 800, color: c.texto, margin: "0 0 10px", lineHeight: 1.4 }}>
          ✅ Avaliação concluída!
        </p>
        {(() => {
          const acertos = resultados.reduce((s, r) => s + (r.acertos || 0), 0);
          const total = resultados.reduce((s, r) => s + (r.total || 0), 0);
          return total > 0 ? (
            <p style={{ fontSize: "1.05rem", fontWeight: 900, color: c.texto, margin: "0 0 10px", lineHeight: 1.45 }}>
              🏆 Sua nota: {acertos} de {total} certas
            </p>
          ) : null;
        })()}
        {resultados.map((r) => (
          <p key={r.disciplina} style={{ fontSize: "0.9rem", color: c.textoSub, margin: "0 0 6px", lineHeight: 1.5 }}>
            {NOMES[r.disciplina] || r.disciplina}: <strong style={{ color: c.texto }}>{r.acertos} de {r.total}</strong>
          </p>
        ))}
        {relatorio && (
          <p style={{ fontSize: "0.88rem", color: c.texto, lineHeight: 1.6, margin: "10px 0 0", background: c.card2 || c.card, border: `1px solid ${c.borda}`, borderRadius: 12, padding: "10px 12px", boxSizing: "border-box" }}>
            {relatorio}
          </p>
        )}
        <GabaritoDiagnostico c={c} gabarito={gabarito} />
        <p style={{ fontSize: "0.85rem", color: c.textoSub, lineHeight: 1.55, margin: "12px 0 0" }}>
          O relatório e este gabarito já foram para o seu responsável. Bom trabalho, Agente!
        </p>
        <button onClick={() => onConcluir?.()} style={{ ...botaoPrincipal, marginTop: 14 }}>
          Voltar às missões →
        </button>
      </div>
    );
  }
  const q = perguntas[atual];
  return (
    <div style={caixa}>
      <p style={{ fontSize: "0.75rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
        {NOMES[q.disciplina] || q.disciplina} · pergunta {atual + 1} de {perguntas.length}
      </p>
      <p style={{ fontSize: "1rem", fontWeight: 700, color: c.texto, lineHeight: 1.55, margin: "0 0 14px" }}>
        {q.pergunta}
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {q.opcoes.map((opcao, i) => (
          <button
            key={i}
            onClick={() => responder(i)}
            style={{
              width: "100%", padding: "12px 14px", borderRadius: 12, boxSizing: "border-box",
              border: `2px solid ${c.borda}`, background: "transparent", color: c.texto,
              fontWeight: 700, fontSize: "0.92rem", cursor: "pointer", textAlign: "left",
              fontFamily: "'Nunito', sans-serif", lineHeight: 1.45,
            }}
          >
            {opcao}
          </button>
        ))}
      </div>
    </div>
  );
}
