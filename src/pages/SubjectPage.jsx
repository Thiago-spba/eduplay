import { useState, useEffect, useRef } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../services/firebaseFunctions";
import { useParams, useNavigate } from "react-router-dom";
import { useTema } from "../context/ThemeContext";
import { disciplinas } from "../utils/content";
import BottomNav from "../components/BottomNav";
import EsperaMissao from "../components/EsperaMissao";
import AudioLesson from "../components/AudioLesson";
import OlloAssistant from "../components/OlloAssistant";
import {
  getMissoesPorDisciplina,
  marcarMissaoFeita,
  registrarMissaoConcluida,
  salvarMissao,
  salvarSessaoQuiz,
  registrarAcessoDiario,
  registrarXpBonus,
  salvarEtapasMissao,
  getCrianca,
} from "../services/db";
import { mensagemTudoEmDia } from "../utils/modoMissoes";
import { AtividadeExtra, Explique, INFO_ATIVIDADE, ComoFazer } from "../components/AtividadesMissao";
import { notaFinalMissao, pontosBaseMissao, mensagemResultado } from "../utils/notaMissao";
import VideoAula from "../components/VideoAula";
import { buscaVideos, linkBuscaVideos } from "../utils/videos";
import { gerarMissaoIA } from "../services/ia";
import { garantirSessaoCrianca } from "../services/auth";
import { serieEfetiva } from "../utils/datas";
import { selecionarMissaoAberta } from "../utils/missaoAberta";

function useCores(tema) {
  const e = tema === "escuro";
  return {
    bg: e ? "#0F1923" : "#F5F9FF",
    card: e ? "#1A2B3C" : "#FFFFFF",
    card2: e ? "#1E3347" : "#F0F7FF",
    texto: e ? "#E8F4F8" : "#1A2B3C",
    textoSub: e ? "#7A9BB0" : "#5A7A8A",
    borda: e ? "#2A3F52" : "#DDE8F0",
    header: e ? "#0D1820" : "#FFFFFF",
    verde: "#0F6E56",
  };
}

function PageHeader({
  titulo,
  subtitulo,
  cor,
  onVoltar,
  tema,
  c,
  alternarTema,
}) {
  return (
    <header
      style={{
        background: c.header,
        borderBottom: `2px solid ${c.borda}`,
        position: "sticky",
        top: 0,
        zIndex: 100,
        boxShadow: "0 2px 16px rgba(0,0,0,0.08)",
      }}
    >
      <div
        style={{
          background: `linear-gradient(135deg, ${cor}22, ${cor}08)`,
          padding: "14px 16px",
        }}
      >
        <div
          style={{
            maxWidth: 640,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <button
            onClick={onVoltar}
            style={{
              width: 40,
              height: 40,
              flexShrink: 0,
              background: c.card2,
              border: `2px solid ${c.borda}`,
              borderRadius: 12,
              fontSize: "1.1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: c.texto,
            }}
          >
            ←
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "clamp(1rem, 2.5vw, 1.3rem)",
                color: c.texto,
                fontWeight: 700,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {titulo}
            </div>
            {subtitulo && (
              <div style={{ fontSize: "0.75rem", color: cor, fontWeight: 700 }}>
                {subtitulo}
              </div>
            )}
          </div>
          <button
            onClick={alternarTema}
            style={{
              width: 40,
              height: 40,
              flexShrink: 0,
              background: c.card2,
              border: `2px solid ${c.borda}`,
              borderRadius: 12,
              fontSize: "1.1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {tema === "escuro" ? "☀️" : "🌙"}
          </button>
        </div>
      </div>
    </header>
  );
}

// ── Embaralha array sem mutar o original (Fisher-Yates: sem viés) ──
function embaralhar(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Normaliza qualquer valor para texto puro ──
function textoOpcao(val) {
  if (val == null) return "";
  if (typeof val === "object") return val.texto || val.descricao || val.valor || val.label || val.resposta || JSON.stringify(val);
  return String(val);
}

// Nota mínima (em %) para concluir a missão. Abaixo disso a criança refaz Quiz e Descobrir a Palavra.
const NOTA_MINIMA = 60;

// ── Soma as notas das atividades (quiz + forca) para a nota final da missão ──
// Antes, a nota final era a da ÚLTIMA atividade concluída (ex.: quiz 1/3 e forca 1/1 mostrava 100%).
// Pesos aprovados: Quiz 2 + 3ª atividade 1 (+ explicação 2 na nota final),
// cada parte proporcional aos acertos — ver utils/notaMissao.js.
function somarNotas(notas) {
  const base = pontosBaseMissao({ quiz: notas?.quiz, atividade: notas?.forca });
  return [base.acertos, base.total];
}

// ── Etapas salvas no documento da missão (etapasFeitas + notasEtapas) ──
// Missões antigas não têm o campo: tudo começa pendente, como antes. Quiz ou 3ª etapa marcados
// como feitos, mas sem a nota salva, voltam a pendentes (sem a nota não dá para somar a nota final).
const notaValida = (n) => !!n && Number.isInteger(n.a) && Number.isInteger(n.t) && n.t > 0 && n.a >= 0 && n.a <= n.t;
function etapasSalvas(m) {
  const e = m?.etapasFeitas || {};
  const n = m?.notasEtapas || {};
  const quiz = e.quiz === true && notaValida(n.quiz);
  const forca = e.forca === true && notaValida(n.forca);
  const tn = m?.tentativas || {};
  return {
    etapas: { leitura: e.leitura === true, quiz, forca },
    notas: { quiz: quiz ? { a: n.quiz.a, t: n.quiz.t } : null, forca: forca ? { a: n.forca.a, t: n.forca.t } : null },
    tentativas: {
      n: Number.isInteger(tn.n) && tn.n > 0 ? tn.n : 0,
      primeira: Number.isInteger(tn.primeira) && tn.primeira >= 0 ? tn.primeira : null,
      reserva: tn.reserva === true,
    },
  };
}

// Pontos com vírgula e sem casas desnecessárias (ex.: 3,75)
const formatarPontos = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

// Lista curta do que a missão cobrou (perguntas do quiz, 3ª atividade e "explique"), para o Arquivo Secreto
function assuntosAvaliados(missao, perguntasQuiz, tipoAtividade, perguntaExplique) {
  const lista = (Array.isArray(perguntasQuiz) ? perguntasQuiz : []).map((q) => q?.pergunta);
  const ex = missao?.atividades?.extra;
  if (tipoAtividade === "pares") lista.push(...(ex?.pares || []).map((p) => `Conceito: ${p?.conceito}`));
  else if (tipoAtividade === "fakenews") lista.push(...(ex?.afirmacoes || []).map((f) => f?.texto));
  else if (tipoAtividade === "ordem") lista.push(`${ex?.instrucao || "Ordem certa"}: ${(ex?.itens || []).join("; ")}`);
  else if (tipoAtividade === "erro") lista.push(`Achar o erro em: ${ex?.enunciado}`);
  else if (missao?.atividades?.forca?.palavraAcentuada || missao?.atividades?.forca?.palavra) {
    lista.push(`Vocabulário: ${missao.atividades.forca.palavraAcentuada || missao.atividades.forca.palavra}`);
  }
  if (perguntaExplique) lista.push(`Explicar com as próprias palavras: ${perguntaExplique}`);
  return lista.filter((x) => typeof x === "string" && x.trim()).slice(0, 10);
}

const normalizarTexto = (t) =>
  String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

// ── Descobre, com segurança, QUAL alternativa é a correta ──
// Devolve o índice (0..n-1) ou -1 se não for possível ter certeza.
// Antes, quando o texto da resposta não batia com nenhuma alternativa, o app assumia a posição 0
// DEPOIS de embaralhar — ou seja, a "correta" mudava a cada vez que o quiz abria (bug reportado).
function indiceCorreto(q) {
  const opcoes = Array.isArray(q?.opcoes) ? q.opcoes : [];
  const n = opcoes.length;
  if (n < 2) return -1;
  const bruto = q?.correta;
  // 1) número inteiro = índice
  if (typeof bruto === "number" && Number.isInteger(bruto)) {
    return bruto >= 0 && bruto < n ? bruto : -1;
  }
  const txt = textoOpcao(bruto).trim();
  if (!txt) return -1;
  // 2) texto igual a UMA alternativa (sem considerar acento/maiúscula)
  const alvo = normalizarTexto(txt);
  const iguais = opcoes.map((o, i) => (normalizarTexto(textoOpcao(o)) === alvo ? i : -1)).filter((i) => i >= 0);
  if (iguais.length === 1) return iguais[0];
  if (iguais.length > 1) return -1; // alternativas repetidas: ambíguo
  // 3) letra: "B", "b)", "Opção C"
  const letra = txt.match(/^(?:op[cç][aã]o\s*)?([A-Da-d])\s*[).:\-]?$/i);
  if (letra) {
    const k = letra[1].toUpperCase().charCodeAt(0) - 65;
    return k < n ? k : -1;
  }
  // 4) número em texto: "2"
  if (/^\d+$/.test(txt)) {
    const k = parseInt(txt, 10);
    return k >= 0 && k < n ? k : -1;
  }
  return -1;
}

// ── Quiz com alternativas embaralhadas ──
function Quiz({ perguntas, onConcluir, cor, c, comoFazer }) {
  const [indice, setIndice] = useState(0);
  const [sel, setSel] = useState(null);
  const [respondeu, setRespondeu] = useState(false);
  const [acertos, setAcertos] = useState(0);

  // Embaralha as alternativas UMA vez ao montar. Embaralhamos os ÍNDICES (não os textos), então a
  // alternativa correta é sempre rastreada pela posição original. Perguntas cuja resposta correta
  // não pode ser identificada com segurança são ignoradas (melhor pular do que "corrigir" errado).
  const [perguntasEmbaralhadas] = useState(() =>
    (Array.isArray(perguntas) ? perguntas : [])
      .map((q) => {
        const idxCerto = indiceCorreto(q);
        if (idxCerto < 0) {
          console.warn("[Quiz] pergunta ignorada: não foi possível identificar a alternativa correta:", q?.pergunta);
          return null;
        }
        const ordem = embaralhar(q.opcoes.map((_, i) => i));
        return {
          ...q,
          opcoes: ordem.map((i) => textoOpcao(q.opcoes[i])),
          correta: ordem.indexOf(idxCerto),
          explicacao: textoOpcao(q.explicacao) || "Continue estudando!",
        };
      })
      .filter(Boolean),
  );

  if (!perguntasEmbaralhadas.length) {
    return (
      <div style={{ padding: "32px 20px", textAlign: "center", color: c.textoSub, fontSize: "0.95rem", lineHeight: 1.5 }}>
        Ops! As perguntas desta missão estão com problema. Volte e escolha outra missão. 🙏
      </div>
    );
  }
  const q = perguntasEmbaralhadas[indice];
  const total = perguntasEmbaralhadas.length;

  const verificarAcerto = (indiceClicado, questaoAtual) => {
    return indiceClicado === questaoAtual.correta;
  };

  const responder = (i) => {
    if (respondeu) return;
    setSel(i);
    setRespondeu(true);
    // NAO incrementa acertos aqui — feito em proxima() para evitar dupla contagem
  };

  const proxima = () => {
    const acertou = verificarAcerto(sel, q);
    const novosAcertos = acertou ? acertos + 1 : acertos;
    if (indice + 1 >= total) {
      onConcluir(novosAcertos, total);
    } else {
      if (acertou) setAcertos((a) => a + 1);
      setIndice((i) => i + 1);
      setSel(null);
      setRespondeu(false);
    }
  };

  // dados da questao ok
  const acertou = respondeu && verificarAcerto(sel, q);
  const msgAcerto = [
    "Isso mesmo! Você entendeu! 🌟",
    "Ótimo raciocínio! Continue assim! 🎯",
    "Correto! Seu esforço está valendo! ✨",
    "Excelente! Você está crescendo! 🏆",
  ][indice % 4];
  const msgErro = [
    "Quase lá! Veja o que acontece aqui 💪",
    "Boa tentativa! O aprendizado vem da prática 📚",
    "Não foi dessa vez — mas você está evoluindo! 🌱",
    "Continue tentando! Cada erro ensina algo novo 💡",
  ][indice % 4];

  return (
    <div
      style={{
        padding: "16px",
        maxWidth: 640,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 4,
        }}
      >
        <span
          style={{ fontSize: "0.8rem", color: c.textoSub, fontWeight: 600 }}
        >
          Pergunta {indice + 1} de {total}
        </span>
        <div style={{ display: "flex", gap: 5 }}>
          {perguntasEmbaralhadas.map((_, i) => (
            <div
              key={i}
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: i <= indice ? cor : c.borda,
                opacity: i < indice ? 0.4 : 1,
                transition: "background 0.3s",
              }}
            />
          ))}
        </div>
      </div>

      {/* Mini-aula antes da 1ª pergunta (missões novas) */}
      {indice === 0 && <ComoFazer texto={comoFazer} c={c} />}
      <div
        style={{
          background: c.card2,
          borderRadius: 18,
          padding: "18px 20px",
          border: `2px solid ${c.borda}`,
          fontFamily: "'Fredoka', sans-serif",
          fontSize: "clamp(1rem, 2.5vw, 1.15rem)",
          color: c.texto,
          lineHeight: 1.5,
          textAlign: "center",
        }}
      >
        {q.pergunta}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {q.opcoes.map((op, i) => {
          let bg = c.card,
            brd = c.borda,
            clr = c.texto;
          if (respondeu) {
            if (i === q.correta) {
              bg = "#0F6E5618";
              brd = "#0F6E56";
              clr = "#0F6E56";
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
                padding: "13px 16px",
                color: clr,
                fontSize: "0.95rem",
                fontWeight: respondeu && i === q.correta ? 700 : 500,
                cursor: respondeu ? "default" : "pointer",
                textAlign: "left",
                transition: "all 0.2s",
                fontFamily: "'Nunito', sans-serif",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span style={{ fontSize: "1rem", flexShrink: 0 }}>
                {respondeu && i === q.correta
                  ? "✅"
                  : respondeu && i === sel && i !== q.correta
                    ? "💙"
                    : "○"}
              </span>
              {typeof op === "object" ? textoOpcao(op) : op}
            </button>
          );
        })}
      </div>

      {respondeu && (
        <div
          style={{
            background: acertou ? "#0F6E5611" : "#E0F0FF18",
            border: `2px solid ${acertou ? "#0F6E5644" : "#6B9FD444"}`,
            borderRadius: 14,
            padding: "14px 16px",
            color: c.texto,
            fontSize: "0.9rem",
            lineHeight: 1.6,
          }}
        >
          <strong>{acertou ? msgAcerto : msgErro} </strong>
          {!acertou && <>A resposta certa era <strong>“{q.opcoes[q.correta]}”</strong>. </>}
          {q.explicacao}
        </div>
      )}

      {respondeu && (
        <button
          onClick={proxima}
          style={{
            width: "100%",
            padding: "14px",
            background: `linear-gradient(135deg, ${cor}, ${cor}CC)`,
            border: "none",
            borderRadius: 14,
            color: "#fff",
            fontSize: "1rem",
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "'Fredoka', sans-serif",
            boxShadow: `0 4px 16px ${cor}40`,
          }}
        >
          {indice + 1 >= total ? "🏁 Ver Resultado" : "Próxima →"}
        </button>
      )}
    </div>
  );
}

function Forca({ dados, onConcluir, cor, c }) {
  const MAX_ERROS = 6;
  const GAP_LETRA = 4;
  const [letrasUsadas, setLetrasUsadas] = useState(new Set());
  const [erros, setErros] = useState(0);
  const [dicasPedidas, setDicasPedidas] = useState(0);

  const extrairTexto = (dado) => {
    if (dado == null) return "";
    if (Array.isArray(dado)) return dado.map(d => extrairTexto(d)).join(", ");
    if (typeof dado === "object") return dado.texto || dado.valor || dado.palavra || dado.label || dado.resposta || "";
    return String(dado);
  };
  const dadosNorm = Array.isArray(dados) ? (dados[0] || {}) : (dados || {});
  const palavraRaw = dadosNorm.palavra || dadosNorm.palavra_chave || dadosNorm.resposta || dadosNorm.word || "APRENDER";
  const removerAcentos = (str) => str.normalize("NFD").replace(/[̀-ͯ]/g, "");

  // Palavra "base" (A-Z, sem acento): é ela que o teclado compara.
  const palavra = removerAcentos(extrairTexto(palavraRaw).toUpperCase()).replace(/[^A-Z ]/g, "");

  // Forma para EXIBIR, com acentos/cedilha/hífen (ex.: TRANSPIRAÇÃO).
  // Só é usada se, sem acentos, for exatamente a mesma palavra base.
  const exibRaw = extrairTexto(dadosNorm.palavraAcentuada || dadosNorm.palavra_acentuada || "").toUpperCase().trim();
  const exibValida =
    exibRaw !== "" &&
    /^[A-ZÀ-ÖØ-Þ\- ]+$/.test(exibRaw) &&
    removerAcentos(exibRaw).replace(/[^A-Z ]/g, "") === palavra;
  const textoExibicao = exibValida ? exibRaw : palavra;

  // Cada caractere vira um "slot": letra (adivinhável), espaço ou fixo (hífen etc.)
  const slots = textoExibicao.split("").map((ch) => {
    if (ch === " ") return { tipo: "espaco" };
    const base = removerAcentos(ch);
    if (/^[A-Z]$/.test(base)) return { tipo: "letra", base, ch };
    return { tipo: "fixo", ch };
  });

  // Agrupa por palavra: uma palavra NUNCA quebra no meio da linha
  const grupos = [];
  let atual = [];
  slots.forEach((s) => {
    if (s.tipo === "espaco") {
      if (atual.length) grupos.push(atual);
      atual = [];
    } else {
      atual.push(s);
    }
  });
  if (atual.length) grupos.push(atual);

  const letrasDaPalavra = slots.filter((s) => s.tipo === "letra");
  const totalLetras = letrasDaPalavra.length;
  const maiorGrupo = Math.max(1, ...grupos.map((g) => g.length));
  // Encolhe as letras para a palavra mais longa caber inteira na largura disponível
  const larguraSlot = `min(36px, calc((min(100vw, 480px) - 32px - ${(maiorGrupo - 1) * GAP_LETRA}px) / ${maiorGrupo}))`;
  const fonteSlot = maiorGrupo > 11 ? "1.15rem" : maiorGrupo > 8 ? "1.3rem" : "1.5rem";

  // Suporta dicas (array novo) e dica (string antigo)
  let dicasArray = [];
  if (Array.isArray(dadosNorm.dicas) && dadosNorm.dicas.length > 0) {
    dicasArray = dadosNorm.dicas.map(d => extrairTexto(d)).filter(Boolean);
  } else if (dadosNorm.dica) {
    // Formato antigo: expande 1 dica em 3 progressivas
    const dicaBase = extrairTexto(dadosNorm.dica);
    dicasArray = [dicaBase, "Pense nas letras mais comuns da palavra.", "A palavra tem " + totalLetras + " letras."];
  } else {
    dicasArray = ["Pense bem sobre o conteúdo estudado!", "Relembre o que você leu.", "A palavra está relacionada ao tema da missão."];
  }

  // Dica 1 sempre visível. Novas dicas: a cada 2 erros OU quando a criança pedir.
  const dicasLiberadas = Math.min(1 + Math.max(Math.floor(erros / 2), dicasPedidas), dicasArray.length);

  const completa = letrasDaPalavra.every((s) => letrasUsadas.has(s.base));
  const perdeu = erros >= MAX_ERROS;

  useEffect(() => {
    if (completa) setTimeout(() => onConcluir(1, 1), 800);
    if (perdeu) setTimeout(() => onConcluir(0, 1), 800);
  }, [completa, perdeu]);

  const tentarLetra = (letra) => {
    if (letrasUsadas.has(letra) || completa || perdeu) return;
    const novas = new Set(letrasUsadas);
    novas.add(letra);
    setLetrasUsadas(novas);
    if (!palavra.includes(letra)) setErros((e) => e + 1);
  };

  // Teclado físico (computador): digitar a letra também funciona
  useEffect(() => {
    const aoTeclar = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = removerAcentos(String(e.key || "").toUpperCase());
      if (/^[A-Z]$/.test(k)) tentarLetra(k);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  });

  return (
    <div
      style={{
        padding: "16px",
        maxWidth: 480,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: 16,
        alignItems: "center",
      }}
    >
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }}>
        {dicasArray.slice(0, dicasLiberadas).map((d, i) => (
          <div key={i} style={{
            background: i === dicasLiberadas - 1 ? `${cor}20` : `${cor}08`,
            border: `1.5px solid ${i === dicasLiberadas - 1 ? cor : cor + "33"}`,
            borderRadius: 12,
            padding: "10px 16px",
            fontSize: i === dicasLiberadas - 1 ? "0.95rem" : "0.85rem",
            lineHeight: 1.4,
            color: c.texto,
            fontWeight: i === dicasLiberadas - 1 ? 700 : 500,
            width: "100%",
            textAlign: "center",
            opacity: i === dicasLiberadas - 1 ? 1 : 0.7,
          }}>
            {i === 0 ? "💡" : i === 1 ? "🔍" : "🎯"} Dica {i + 1}: {d}
          </div>
        ))}
        {!completa && !perdeu && dicasLiberadas < dicasArray.length && (
          <button
            onClick={() => setDicasPedidas(dicasLiberadas)}
            style={{
              alignSelf: "center",
              minHeight: 44,
              padding: "8px 18px",
              borderRadius: 12,
              border: `1.5px dashed ${cor}`,
              background: "transparent",
              color: cor,
              fontSize: "0.85rem",
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            💡 Preciso de outra dica
          </button>
        )}
      </div>

      <div
        role="img"
        aria-label={`${MAX_ERROS - erros} vidas restantes de ${MAX_ERROS}`}
        style={{ display: "flex", gap: 6 }}
      >
        {Array.from({ length: MAX_ERROS }, (_, i) => (
          <div
            key={i}
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              background: i < erros ? "#FF6B6B22" : `${cor}22`,
              border: `2px solid ${i < erros ? "#FF6B6B44" : `${cor}44`}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.75rem",
            }}
          >
            {i < erros ? "💔" : "❤️"}
          </div>
        ))}
      </div>

      <div style={{ fontSize: "0.78rem", color: c.textoSub, fontWeight: 600 }}>
        {grupos.length > 1
          ? `${grupos.length} palavras • ${totalLetras} letras`
          : `Palavra com ${totalLetras} letras`}
      </div>

      <div
        aria-label={`Palavra com ${totalLetras} letras`}
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: 18,
          rowGap: 12,
          width: "100%",
        }}
      >
        {grupos.map((grupo, gi) => (
          <div key={gi} style={{ display: "flex", flexWrap: "nowrap", gap: GAP_LETRA }}>
            {grupo.map((s, i) => (
              <div
                key={i}
                style={{
                  width: larguraSlot,
                  height: 44,
                  borderBottom: s.tipo === "fixo" ? "3px solid transparent" : `3px solid ${cor}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: fonteSlot,
                  fontWeight: 700,
                  color: s.tipo === "fixo" ? c.textoSub : c.texto,
                  fontFamily: "'Fredoka', sans-serif",
                }}
              >
                {s.tipo === "fixo" ? (
                  s.ch
                ) : letrasUsadas.has(s.base) ? (
                  s.ch
                ) : perdeu ? (
                  <span style={{ color: "var(--danger-text)" }}>{s.ch}</span>
                ) : (
                  ""
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          justifyContent: "center",
          maxWidth: 440,
        }}
      >
        {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => {
          const usada = letrasUsadas.has(l);
          const certa = usada && palavra.includes(l);
          const errada = usada && !palavra.includes(l);
          return (
            <button
              key={l}
              onClick={() => tentarLetra(l)}
              disabled={usada || completa || perdeu}
              aria-label={`Letra ${l}`}
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                border: `2px solid ${certa ? cor : errada ? "#FF6B6B44" : c.borda}`,
                background: certa ? `${cor}22` : errada ? "#FF6B6B11" : c.card,
                color: certa ? cor : errada ? "var(--danger-text)" : c.texto,
                fontSize: "1rem",
                fontWeight: 700,
                cursor: usada ? "default" : "pointer",
                opacity: usada ? 0.5 : 1,
                transition: "all 0.15s",
              }}
            >
              {l}
            </button>
          );
        })}
      </div>

      {(completa || perdeu) && (
        <div
          style={{
            background: completa ? "#0F6E5618" : "#FF6B6B15",
            border: `2px solid ${completa ? "#0F6E56" : "#FF6B6B"}44`,
            borderRadius: 14,
            padding: "14px 20px",
            textAlign: "center",
            width: "100%",
          }}
        >
          <p
            style={{
              fontSize: "1rem",
              fontWeight: 700,
              color: c.texto,
              margin: 0,
            }}
          >
            {completa
              ? `🌟 Você descobriu: ${textoExibicao}!`
              : `💪 A palavra era: ${textoExibicao}`}
          </p>
          {perdeu && (
            <p
              style={{
                fontSize: "0.85rem",
                color: c.textoSub,
                margin: "6px 0 0",
              }}
            >
              Continue praticando — cada tentativa é aprendizado!
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Resultado({ acertos, total, onVoltar, cor, c }) {
  const pct = Math.round((acertos / total) * 100);
  const msg =
    pct >= 80
      ? {
          emoji: "🌟",
          titulo: "Excelente trabalho!",
          sub: "Você demonstrou ótima compreensão do conteúdo.",
        }
      : pct >= 50
        ? {
            emoji: "💪",
            titulo: "Você está evoluindo!",
            sub: "Cada tentativa te deixa mais preparado. Continue!",
          }
        : {
            emoji: "📚",
            titulo: "Você se dedicou hoje!",
            sub: "O mais importante é ter tentado. Pratique mais e vai melhorar!",
          };

  return (
    <main
      style={{
        padding: "20px 16px",
        maxWidth: 480,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div
        style={{
          background: c.card,
          borderRadius: 24,
          padding: "28px 24px",
          border: `2px solid ${cor}33`,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: "3.5rem", marginBottom: 12 }}>{msg.emoji}</div>
        <h2
          style={{
            fontFamily: "'Fredoka', sans-serif",
            fontSize: "1.6rem",
            color: c.texto,
            margin: "0 0 8px",
          }}
        >
          {msg.titulo}
        </h2>
        <p
          style={{
            fontSize: "0.88rem",
            color: c.textoSub,
            margin: "0 0 20px",
            lineHeight: 1.5,
          }}
        >
          {msg.sub}
        </p>
        <div
          style={{
            height: 10,
            background: c.borda,
            borderRadius: 5,
            overflow: "hidden",
            marginBottom: 8,
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${pct}%`,
              background: `linear-gradient(90deg, ${cor}, ${cor}99)`,
              borderRadius: 5,
              transition: "width 1.2s ease",
            }}
          />
        </div>
        <p style={{ fontSize: "0.78rem", color: c.textoSub, margin: 0 }}>
          {acertos} de {total} {total === 1 ? "questão" : "questões"} — missão
          concluída!
        </p>
      </div>
      <div
        style={{
          background: `${cor}12`,
          border: `1.5px solid ${cor}33`,
          borderRadius: 16,
          padding: "16px 20px",
          textAlign: "center",
        }}
      >
        <p
          style={{
            fontSize: "0.85rem",
            color: c.texto,
            margin: 0,
            lineHeight: 1.6,
            fontStyle: "italic",
          }}
        >
          "Estudar hoje é plantar uma semente que vai crescer para sempre."
        </p>
      </div>
      <button
        onClick={onVoltar}
        style={{
          width: "100%",
          padding: "14px",
          borderRadius: 14,
          border: "none",
          background: `linear-gradient(135deg, ${cor}, ${cor}CC)`,
          color: "#fff",
          fontWeight: 700,
          fontSize: "1rem",
          cursor: "pointer",
          fontFamily: "'Fredoka', sans-serif",
        }}
      >
        ← Voltar às missões
      </button>
    </main>
  );
}

// ══════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ══════════════════════════════════════════════════
export default function SubjectPage() {
  const { disciplinaId } = useParams();
  const navigate = useNavigate();
  const { tema, alternarTema } = useTema();
  const c = useCores(tema);

  const [missoes, setMissoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCargaMissoes, setErroCargaMissoes] = useState(false);
  const [tentativaCarga, setTentativaCarga] = useState(0);
  const [erroSalvarConclusao, setErroSalvarConclusao] = useState(false);
  const [salvandoConclusao, setSalvandoConclusao] = useState(false);
  const dadosConclusaoRef = useRef(null);
  const [gerandoAuto, setGerandoAuto] = useState(false);
  const [erroAutoGerar, setErroAutoGerar] = useState(false);
  // Missão aberta pelo ID (não pelo índice): a lista muda em tempo
  // real e o índice passaria a apontar para outra missão.
  const [moduloAtivoId, setModuloAtivoId] = useState(null);
  const [atividade, setAtividade] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [missaoConcluida, setMissaoConcluida] = useState(null);
  const [notas, setNotas] = useState({ quiz: null, forca: null });
  // Aviso na tela (substitui os alert() nativos do navegador)
  const [aviso, setAviso] = useState(null);
  useEffect(() => {
    // O aviso de "refazer" fica na tela até a criança fechar ou iniciar outra etapa
    if (!aviso || aviso.tipo === "refazer" || aviso.tipo === "salvar") return;
    const t = setTimeout(() => setAviso(null), 12000);
    return () => clearTimeout(t);
  }, [aviso]);
  const [bloqueioSaida, setBloqueioSaida] = useState(false);
  const [arquivoSecreto, setArquivoSecreto] = useState(null);
  const [arquivoAberto, setArquivoAberto] = useState(false);
  const [arquivoCarregando, setArquivoCarregando] = useState(false);
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatPergs, setChatPergs] = useState(5);

  // Avaliação de verdade: tempo, tentativas, nota da 1ª tentativa e perguntas novas ao refazer
  const inicioMissaoRef = useRef(Date.now());
  const tentativasRef = useRef(0);
  const notaPrimeiraRef = useRef(null);
  const [usarReserva, setUsarReserva] = useState(false);
  const [notaParaConcluir, setNotaParaConcluir] = useState(null); // {quiz, forca} aguardando o "explique"
  const [xpGanho, setXpGanho] = useState(null); // XP mostrado na tela de resultado

  // Checklist: leitura + quiz + forca (o slot "forca" também abriga a atividade variada)
  const [etapasConcluidas, setEtapasConcluidas] = useState({ leitura: false, quiz: false, forca: false });
  const todasEtapasConcluidas = etapasConcluidas.leitura && etapasConcluidas.quiz && etapasConcluidas.forca;

  const disciplinaBase = disciplinas[disciplinaId];
  const codigoAcesso = localStorage.getItem("eduplay_codigo_acesso");
  // Modo de geração espelhado no doc da criança (autoMissoes): decide a
  // mensagem do "Tudo em dia!". Sem leitura, vale o texto manual.
  const [criancaModo, setCriancaModo] = useState(null);

  // ── Carrega missões ──
  useEffect(() => {
    if (!disciplinaId || !codigoAcesso) return;
    let unsubscribe = null;
    let jaCarregou = false;
    setCarregando(true);
    setErroCargaMissoes(false);

    const iniciar = async () => {
      try {
        await garantirSessaoCrianca().catch(() => {});
        // 1 documento, em paralelo com as missões (não segura a tela)
        getCrianca(codigoAcesso).then(setCriancaModo).catch(() => {});
        const { collection, query, where, orderBy, onSnapshot } = await import("firebase/firestore");
        const { db: dbFs } = await import("../services/firebaseDb");

        const q = query(
          collection(dbFs, "missoes", codigoAcesso, "geradas"),
          where("disciplina", "==", disciplinaId),
          where("feita", "==", false),
          orderBy("criadoEm", "desc")
        );

        unsubscribe = onSnapshot(q, (snap) => {
          jaCarregou = true;
          const todas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          const pendentes = todas.filter(m => !m.feita);
          setMissoes(pendentes);
          setErroCargaMissoes(false);
          setCarregando(false);
          setGerandoAuto(false);
        }, (err) => {
          // Sem este callback, erro de leitura deixava "Carregando..."
          // para sempre, sem saída para a criança.
          console.error("Erro ao carregar missoes:", err);
          setCarregando(false);
          setGerandoAuto(false);
          if (!jaCarregou) setErroCargaMissoes(true);
          else setAviso({ tipo: "salvar", emoji: "⚠️", titulo: "A conexão falhou", texto: "Não consegui atualizar suas missões agora. Confira a internet; o que já está na tela continua valendo." });
        });
      } catch (err) {
        console.error("Erro ao carregar missoes:", err);
        setCarregando(false);
        if (!jaCarregou) setErroCargaMissoes(true);
      }
    };

    iniciar();
    return () => { if (unsubscribe) unsubscribe(); };
  }, [disciplinaId, codigoAcesso, tentativaCarga]);

  if (!disciplinaBase) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          fontFamily: "'Nunito', sans-serif",
        }}
      >
        <div style={{ fontSize: "3rem" }}>🔍</div>
        <p style={{ color: c.textoSub }}>Disciplina não encontrada.</p>
        <button
          onClick={() => navigate("/")}
          style={{
            color: "#0F6E56",
            background: "none",
            border: "none",
            fontSize: "1rem",
            cursor: "pointer",
            fontWeight: 700,
          }}
        >
          ← Voltar
        </button>
      </div>
    );
  }

  const cor = disciplinaBase.cor;
  // Na tela de resultado usamos a missão "congelada": assim que a conclusão é salva, a missão sai da lista
  // (listener em tempo real) e ela sairia da lista de pendentes.
  const moduloSelecionado = resultado && missaoConcluida
    ? missaoConcluida
    : selecionarMissaoAberta(missoes, moduloAtivoId);

  // Atividade do 3º card: a variada (pares, fake news, ordem, ache o erro) ou a forca nas missões antigas
  const extraMissao = moduloSelecionado?.atividades?.extra;
  const tipoAtividade = extraMissao?.tipo && INFO_ATIVIDADE[extraMissao.tipo] ? extraMissao.tipo : "forca";
  const infoAtividade = INFO_ATIVIDADE[tipoAtividade];
  // Ao refazer, alterna para as perguntas reserva (se a missão tiver) — assim não dá para decorar
  const reservaQuiz = moduloSelecionado?.atividades?.quizReserva;
  const perguntasQuiz = usarReserva && Array.isArray(reservaQuiz) && reservaQuiz.length ? reservaQuiz : moduloSelecionado?.atividades?.quiz;
  // Pergunta do "explique": a da missão nova ou, nas antigas, a pergunta central
  const perguntaExplique = moduloSelecionado?.atividades?.explique?.pergunta || moduloSelecionado?.perguntaCentral || "O que você aprendeu nesta missão?";

  // Salva no banco as etapas INTEIRAS concluídas (o progresso dentro de uma etapa não é salvo).
  // Se falhar, a missão continua funcionando na tela, como antes — só registra o erro.
  // Junto vão as tentativas: sem isso, recarregar depois de reprovar mostrava ao responsável
  // "1 tentativa", dava o XP "de primeira" e voltava para as mesmas perguntas do quiz.
  const persistirEtapas = (etapas, notasAtuais, reserva = usarReserva) => {
    const id = moduloSelecionado?.id;
    if (!id || !codigoAcesso) return;
    const notasEtapas = {};
    if (etapas.quiz && notaValida(notasAtuais?.quiz)) notasEtapas.quiz = { a: notasAtuais.quiz.a, t: notasAtuais.quiz.t };
    if (etapas.forca && notaValida(notasAtuais?.forca)) notasEtapas.forca = { a: notasAtuais.forca.a, t: notasAtuais.forca.t };
    const tentativas = {
      n: Math.min(50, tentativasRef.current),
      primeira: notaPrimeiraRef.current ?? -1,
      reserva: !!reserva,
    };
    salvarEtapasMissao(codigoAcesso, id, etapas, notasEtapas, tentativas)
      .then(() => setAviso((prev) => (prev?.tipo === "salvar" ? null : prev)))
      .catch((err) => {
        console.error("Erro ao salvar etapas da missão:", err);
        setAviso({
          tipo: "salvar",
          emoji: "⚠️",
          titulo: "Não consegui salvar seu progresso",
          texto: "Confira a internet e toque em tentar de novo, para esta etapa não se perder.",
          acao: { label: "Tentar salvar de novo", fn: () => persistirEtapas(etapas, notasAtuais, reserva) },
        });
      });
  };

  // ── Concluir missão ──
  // Só conclui a missão se a nota somada (Quiz + atividade) for >= NOTA_MINIMA.
  // Caso contrário a missão continua pendente e a criança refaz o Quiz e a atividade
  // (a Leitura continua concluída). Passando, vem o "Explique com suas palavras".
  const finalizarOuRefazer = (notasAtuais) => {
    const [a, t] = somarNotas(notasAtuais);
    const pct = t > 0 ? Math.round((a / t) * 100) : 100;
    tentativasRef.current += 1;
    if (notaPrimeiraRef.current === null) notaPrimeiraRef.current = pct;
    if (t === 0 || pct >= NOTA_MINIMA) {
      // Guarda a tentativa: se a criança fechar no "Explique", o painel continua certo
      persistirEtapas({ leitura: true, quiz: true, forca: true }, notasAtuais);
      setNotaParaConcluir({ quiz: notasAtuais.quiz, forca: notasAtuais.forca });
      setAviso(null);
      setAtividade("explique");
      return;
    }
    const temReserva = Array.isArray(reservaQuiz) && reservaQuiz.length > 0;
    const novaReserva = temReserva ? !usarReserva : usarReserva;
    setEtapasConcluidas((prev) => ({ ...prev, quiz: false, forca: false }));
    setNotas({ quiz: null, forca: null });
    // Zera também no banco: Quiz e 3ª etapa voltam a pendentes, a Leitura continua valendo
    persistirEtapas({ leitura: etapasConcluidas.leitura, quiz: false, forca: false }, {}, novaReserva);
    setUsarReserva(novaReserva);
    setAtividade(null);
    setAviso({
      tipo: "refazer",
      emoji: "💪",
      titulo: "Quase lá! Vamos tentar de novo",
      texto: `Você fez ${formatarPontos(a)} de ${t} pontos (${pct}%). Para concluir a missão são necessários pelo menos ${NOTA_MINIMA}%. Releia a Leitura e refaça o Quiz e o ${infoAtividade.label}${Array.isArray(reservaQuiz) && reservaQuiz.length ? " — agora com perguntas novas" : ""}. Você consegue!`,
    });
  };

  // Chama a IA para dar nota à explicação (null se falhar — a criança não fica travada)
  const avaliarExplicacaoIA = async (texto) => {
    const fn = httpsCallable(functions, "avaliarExplicacao");
    const r = await fn({
      pergunta: perguntaExplique,
      pontosChave: moduloSelecionado?.atividades?.explique?.pontosChave || [],
      resumo: moduloSelecionado?.resumo || "",
      resposta: texto,
      codigoAcesso,
      serie: localStorage.getItem("eduplay_serie") || "6ano",
    });
    return r.data?.ok ? { nota: r.data.nota, comentario: r.data.comentario, versaoMelhorada: r.data.versaoMelhorada || "" } : null;
  };

  const concluir = async (partes, explicacao = null) => {
    // Nota final total 5: Quiz 2 + atividade 1 + explicação 2 (proporcional
    // à nota 0-10). Sem avaliação da IA (falha de rede), a explicação não
    // conta nem a favor nem contra — ver utils/notaMissao.js.
    const notaFinal = notaFinalMissao(
      { quiz: partes?.quiz, atividade: partes?.forca || partes?.atividade },
      explicacao?.nota ?? null
    );
    const { acertos, total, percentual } = notaFinal;
    // Dados para o painel dos pais e XP bônus
    const tentativas = Math.max(1, tentativasRef.current);
    const tempoSegundos = Math.round((Date.now() - inicioMissaoRef.current) / 1000);
    const xpBonus = (tentativas === 1 ? 5 : 0) + (explicacao?.nota >= 7 ? 5 : 0);
    setXpGanho({ base: 10, primeira: tentativas === 1 ? 5 : 0, explicacao: explicacao?.nota >= 7 ? 5 : 0 });
    const missaoFeita = moduloSelecionado;
    setMissaoConcluida(missaoFeita);
    setResultado({ acertos, total, percentualAtividades: notaFinal.percentualAtividades, detalhe: { quiz: notas.quiz, forca: notas.forca, tipo: tipoAtividade, label: infoAtividade.label, explicacao: explicacao?.nota ?? null } });
    setAtividade(null);
    setArquivoAberto(false);
    setArquivoSecreto(null);
    setChatMsgs([]);
    setChatPergs(5);

    // 1) SALVA A CONCLUSÃO IMEDIATAMENTE (não espera a IA).
    //    Antes isso só acontecia depois da chamada de IA do "arquivo secreto": se a criança voltasse
    //    para a home (ou fechasse o app) nesse intervalo, a missão continuava "pendente" e, ao clicar,
    //    aparecia como já concluída.
    dadosConclusaoRef.current = { missaoFeita, percentual, acertos, total, tentativas, tempoSegundos, xpBonus, explicacao, salvar: null };
    dadosConclusaoRef.current.salvar = salvarConclusao;
    const salvando = salvarConclusao();
    async function salvarConclusao() {
      const d = dadosConclusaoRef.current;
      if (!(d?.missaoFeita?.id && codigoAcesso)) return;
      const { missaoFeita, percentual, acertos, total, tentativas, tempoSegundos, xpBonus, explicacao } = d;
      setSalvandoConclusao(true);
      try {
        await Promise.all([
          marcarMissaoFeita(codigoAcesso, missaoFeita.id),
          registrarMissaoConcluida(
            codigoAcesso,
            `${disciplinaId}_${missaoFeita.id}`,
            percentual,
          ),
          // ── Salva resultado para o painel dos pais ──
          registrarAcessoDiario(codigoAcesso),
          salvarSessaoQuiz(codigoAcesso, {
            disciplina: disciplinaId,
            tituloMissao: missaoFeita.titulo || "",
            topicos: missaoFeita.topicos || [],
            acertos,
            total,
            codigoAcesso,
        percentual,
            // Para o painel dos pais: como a missão foi feita de verdade
            tentativas,
            notaPrimeiraTentativa: notaPrimeiraRef.current,
            tempoSegundos,
            tipoAtividade,
            perguntaExplique,
            explicacao: explicacao?.texto || "",
            explicacaoPorVoz: !!explicacao?.porVoz,
            notaExplicacao: explicacao?.nota ?? null,
            comentarioExplicacao: explicacao?.comentario || "",
            versaoMelhorada: explicacao?.versaoMelhorada || "",
            xpBonus,
          }),
          xpBonus > 0
            ? registrarXpBonus(codigoAcesso, xpBonus, `${disciplinaId}_${missaoFeita.id}`).catch(() => {})
            : null,
        ]);
        setMissoes((prev) => prev.filter((m) => m.id !== missaoFeita.id));
        setErroSalvarConclusao(false);
      } catch (err) {
        // Não mostrar sucesso calado: a tela de resultado avisa e
        // oferece tentar salvar de novo (a sessão tem anti-duplicata).
        console.error("Erro ao salvar conclusao:", err);
        setErroSalvarConclusao(true);
      } finally {
        setSalvandoConclusao(false);
      }
    }

    // 2) Em paralelo, gera o arquivo secreto (IA)
    setArquivoCarregando(true);
    try {
      const fn = httpsCallable(functions, "gerarArquivoSecreto");
      const r = await fn({
        disciplina: disciplinaId,
        tituloMissao: missaoFeita?.titulo || "",
        topicos: missaoFeita?.topicos || [],
        serie: localStorage.getItem("eduplay_serie") || "6ano",
        percentual,
        // O que foi cobrado de fato: o Arquivo Secreto só pode dizer que a criança "dominou" isso
        avaliado: assuntosAvaliados(missaoFeita, perguntasQuiz, tipoAtividade, perguntaExplique),
      });
      if (r.data?.ok) setArquivoSecreto(r.data);
    } catch(e) {
      setArquivoSecreto({
        titulo: "O Segredo dos Que Chegaram Longe",
        mensagem: "Você acaba de aprender algo novo. Cada missão concluída é um passo na construção do seu futuro.",
        curiosidade: "Aprender um pouco a cada dia, com constância, funciona melhor do que estudar tudo de uma vez — uma missão de cada vez.",
        escola: ""
      });
    } finally {
      setArquivoCarregando(false);
    }
    await salvando;
  };

  const fecharArquivo = () => {
    setArquivoAberto(false);
    setResultado(null);
    setModuloAtivoId(null);
  };

  const enviarChatArquivo = async (texto) => {
    if (!texto.trim() || chatPergs <= 0) return;
    const pergunta = texto.trim();
    setChatInput("");
    setChatMsgs(prev => [...prev, { role: "user", content: pergunta }]);
    setChatPergs(p => p - 1);
    try {
      const fn = httpsCallable(functions, "perguntarAssistente");
      const r = await fn({
        pergunta,
        codigoAcesso,
        tema: arquivoSecreto?.titulo || moduloSelecionado?.titulo || "",
        disciplina: disciplinaId,
        resumo: moduloSelecionado?.resumo || "",
      });
      setChatMsgs(prev => [...prev, { role: "assistant", content: r.data.resposta }]);
    } catch (err) {
      const msgErro = String(err?.message).includes("LIMITE_DIARIO")
        ? "Você já fez todas as perguntas de hoje! Amanhã tem mais. 😉"
        : "Erro de conexão. Tente novamente.";
      setChatMsgs(prev => [...prev, { role: "assistant", content: msgErro }]);
    }
  };

  // Vídeos do tema: busca curta pelo conceito estudado, com disciplina e
  // série; o servidor filtra/ordena os resultados pela série da criança.
  const serieVideos =
    moduloSelecionado?.serie || (criancaModo ? serieEfetiva(criancaModo) : null) || localStorage.getItem("eduplay_serie") || "6ano";
  const videosAssunto = buscaVideos({
    topicos: moduloSelecionado?.topicos,
    tema: moduloSelecionado?.tema,
    titulo: moduloSelecionado?.titulo,
    disciplinaLabel: disciplinaBase.label,
    serie: serieVideos,
  });

  // ── Resultado ──
  if (resultado) {
    const pct = resultado.total > 0 ? Math.round((resultado.acertos / resultado.total) * 100) : 0;
    const det = resultado.detalhe;
    // Mensagem proporcional ao demonstrado em cada parte: nunca elogia
    // atividade zerada nem dá parabéns completo por explicação fraca
    // (ver utils/notaMissao.js)
    const msgNota = mensagemResultado(pct, det?.explicacao ?? null, resultado.percentualAtividades);
    const textoExplicacao =
      det && "explicacao" in det
        ? det.explicacao === null
          ? "Explicação sem nota (falha na avaliação)"
          : `Explicação: ${String(det.explicacao).replace(".", ",")} de 10`
        : null;
    const textoAtividade = det?.forca
      ? det.tipo === "forca"
        ? `${det.label}: ${det.forca.a > 0 ? "palavra descoberta" : "palavra não descoberta"}`
        : `${det.label}: ${det.forca.a} de ${det.forca.t}`
      : null;
    return (
      <div style={{ minHeight: "100dvh", background: c.bg, paddingBottom: 90, fontFamily: "'Nunito', sans-serif" }}>
        <PageHeader titulo="Missão Concluída" subtitulo={moduloSelecionado?.titulo} cor={cor}
          onVoltar={() => { setResultado(null); setModuloAtivoId(null); }} tema={tema} c={c} alternarTema={alternarTema} />

        <main style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px", display: "flex", flexDirection: "column", gap: 16 }}>

          {/* Card resultado */}
          <div style={{ background: c.card, borderRadius: 20, padding: "24px", border: `2px solid ${cor}33`, textAlign: "center" }}>
            <div style={{ fontSize: "3rem", marginBottom: 8 }}>{msgNota.emoji}</div>
            <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.5rem", color: c.texto, margin: "0 0 6px" }}>
              {msgNota.titulo}
            </h2>
            <p style={{ fontSize: "0.85rem", color: c.textoSub, margin: "0 0 16px", lineHeight: 1.5 }}>
              {msgNota.sub}
            </p>
            <div style={{ height: 10, background: c.borda, borderRadius: 5, overflow: "hidden", marginBottom: 8 }}>
              <div style={{ height: "100%", width: `${pct}%`, background: cor, borderRadius: 5, transition: "width 1.2s ease" }} />
            </div>
            <p style={{ fontSize: "0.78rem", color: c.textoSub, margin: 0 }}>
              {det?.quiz
                ? `Quiz: ${det.quiz.a} de ${det.quiz.t} ${det.quiz.t === 1 ? "questão" : "questões"}${textoAtividade ? ` · ${textoAtividade}` : ""}${textoExplicacao ? ` · ${textoExplicacao}` : ""} — nota ${pct}%`
                : `${formatarPontos(resultado.acertos)} de ${resultado.total} pontos — ${pct}%`}
            </p>
            {xpGanho && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center", marginTop: 12 }}>
                {[
                  { t: `+${xpGanho.base} XP missão`, on: true },
                  { t: `+${xpGanho.primeira} XP de primeira! 🎯`, on: xpGanho.primeira > 0 },
                  { t: `+${xpGanho.explicacao} XP boa explicação ✍️`, on: xpGanho.explicacao > 0 },
                ].filter((x) => x.on).map((x) => (
                  <span key={x.t} style={{ background: "#FFD70022", border: "1.5px solid #FFD70088", color: c.texto, borderRadius: 20, padding: "4px 10px", fontSize: "0.75rem", fontWeight: 800 }}>
                    ⚡ {x.t}
                  </span>
                ))}
              </div>
            )}
          </div>

          {erroSalvarConclusao && (
            <div role="alert" style={{ background: "#F59E0B18", border: "2px solid #F59E0B", borderRadius: 16, padding: "16px", textAlign: "center" }}>
              <p style={{ margin: "0 0 10px", fontSize: "0.88rem", fontWeight: 700, color: c.texto, lineHeight: 1.5 }}>
                ⚠️ Você concluiu a missão, mas não consegui salvar agora. Confira a internet e toque abaixo para tentar salvar de novo — sem isso, ela pode voltar como pendente.
              </p>
              <button
                onClick={() => dadosConclusaoRef.current?.salvar?.()}
                disabled={salvandoConclusao}
                style={{ padding: "11px 18px", borderRadius: 12, border: "none", background: "#F59E0B", color: "#1E293B", fontWeight: 900, fontSize: "0.88rem", cursor: salvandoConclusao ? "not-allowed" : "pointer", fontFamily: "'Nunito', sans-serif" }}
              >
                {salvandoConclusao ? "Salvando..." : "Tentar salvar de novo"}
              </button>
            </div>
          )}

          {/* Vídeos em destaque: logo abaixo da nota, sempre visíveis —
              não escondidos dentro do Arquivo Secreto. Se a 1ª tentativa
              foi abaixo de 60%, a chamada vira reforço. */}
          <VideoAula
            destaque
            busca={videosAssunto.busca}
            serie={serieVideos}
            tema={videosAssunto.tema}
            linkFallback={linkBuscaVideos(videosAssunto.busca)}
            c={c}
            disciplina={disciplinaId}
            missaoId={moduloSelecionado?.id}
            mensagem={
              (notaPrimeiraRef.current ?? pct) < 60
                ? "Esse assunto ficou difícil? Tudo bem — errar mostra onde focar. Assista ao vídeo para ver de outro jeito e fixar o conteúdo."
                : undefined
            }
          />

          {/* Envelope ou Arquivo Aberto */}
          {!arquivoAberto ? (
            <div style={{ textAlign: "center", cursor: "pointer" }} onClick={() => !arquivoCarregando && setArquivoAberto(true)}>
              {arquivoCarregando ? (
                <div style={{ background: c.card, border: `0.5px solid ${c.borda}`, borderRadius: 20, padding: 24, textAlign: "center" }}>
                  <div style={{ fontSize: "2rem", marginBottom: 8, animation: "girarIA 2s linear infinite" }}>🔐</div>
                  <p style={{ fontSize: "0.85rem", color: c.textoSub, margin: 0 }}>Gerando seu Arquivo Secreto...</p>
                </div>
              ) : (
                <div style={{ animation: "pulsar 2.5s ease-in-out infinite" }}>
                  <div style={{ width: 160, height: 110, margin: "0 auto 12px", position: "relative" }}>
                    <div style={{ position: "absolute", inset: 0, background: "#085041", borderRadius: 10, border: "1.5px solid #5DCAA5", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 16 }}>
                        {[56, 42, 50].map((w, i) => <div key={i} style={{ height: 2, width: w, background: "#5DCAA5", opacity: .5, borderRadius: 1 }} />)}
                      </div>
                    </div>
                    <div style={{ position: "absolute", top: 0, left: 0, width: 0, height: 0, borderLeft: "80px solid transparent", borderRight: "80px solid transparent", borderTop: "50px solid #5DCAA5", zIndex: 2 }} />
                    <div style={{ position: "absolute", top: 0, left: 0, width: 0, height: 0, borderLeft: "78px solid transparent", borderRight: "78px solid transparent", borderTop: "48px solid #085041", zIndex: 3 }} />
                    <div style={{ position: "absolute", top: 8, right: 8, width: 26, height: 26, background: "#C0392B", borderRadius: "50%", zIndex: 4, display: "flex", alignItems: "center", justifyContent: "center", animation: "pulsar 1.5s ease-in-out infinite" }}>
                      <span style={{ fontSize: "0.7rem", color: "#fff" }}>🔒</span>
                    </div>
                  </div>
                  <p style={{ fontSize: "0.75rem", fontWeight: 800, color: "#0F6E56", letterSpacing: 1, margin: "0 0 4px", textTransform: "uppercase" }}>Arquivo Secreto Desbloqueado</p>
                  <p style={{ fontSize: "0.72rem", color: c.textoSub, animation: "pulsar 2s ease-in-out infinite" }}>toque para revelar</p>
                </div>
              )}
            </div>
          ) : (
            <div style={{ background: c.card, border: `0.5px solid ${c.borda}`, borderRadius: 20, overflow: "hidden", animation: "fadeIn 0.4s ease" }}>
              {/* Header */}
              <div style={{ background: "#085041", padding: "16px 18px" }}>
                <p style={{ fontSize: "0.65rem", color: "#9FE1CB", letterSpacing: 1.5, margin: "0 0 6px", textTransform: "uppercase" }}>Arquivo Confidencial — Agente Pesquisador</p>
                <p style={{ fontSize: "1rem", fontWeight: 800, color: "#E1F5EE", lineHeight: 1.3, margin: 0 }}>{arquivoSecreto?.titulo || "Arquivo Secreto"}</p>
              </div>

              {/* Body */}
              <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 12 }}>
                <p style={{ fontSize: "0.88rem", color: c.texto, lineHeight: 1.7, margin: 0, paddingBottom: 12, borderBottom: `0.5px solid ${c.borda}` }}>
                  {arquivoSecreto?.mensagem}
                </p>
                <div style={{ background: "#E1F5EE", borderRadius: 10, padding: "12px 14px" }}>
                  <p style={{ fontSize: "0.65rem", color: "#0F6E56", letterSpacing: 1.5, margin: "0 0 6px", textTransform: "uppercase" }}>Dado Classificado</p>
                  <p style={{ fontSize: "0.82rem", color: "#085041", lineHeight: 1.6, margin: 0 }}>{arquivoSecreto?.curiosidade}</p>
                </div>
                <div style={{ borderLeft: "3px solid #0F6E56", paddingLeft: 12 }}>
                  <p style={{ fontSize: "0.78rem", color: c.textoSub, lineHeight: 1.6, margin: 0, fontStyle: "italic" }}>{arquivoSecreto?.escola}</p>
                </div>
              </div>

              {/* Chat */}
              <div style={{ borderTop: `0.5px solid ${c.borda}`, padding: "14px 16px" }}>
                <p style={{ fontSize: "0.65rem", color: c.textoSub, letterSpacing: 1.5, margin: "0 0 10px", textTransform: "uppercase" }}>
                  Assistente de Missão — {chatPergs} {chatPergs === 1 ? "pergunta" : "perguntas"} disponíveis
                </p>
                <div style={{ background: c.card2 || c.borda, borderRadius: "4px 12px 12px 12px", padding: "10px 12px", fontSize: "0.82rem", color: c.texto, lineHeight: 1.5, marginBottom: 10 }}>
                  Ficou alguma dúvida? Pode perguntar — estou aqui.
                </div>
                {chatMsgs.length === 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 }}>
                    {["Me explica melhor esse assunto", "Por que isso importa hoje?"].map((s, i) => (
                      <button key={i} onClick={() => enviarChatArquivo(s)}
                        style={{ textAlign: "left", padding: "8px 12px", borderRadius: 10, border: `0.5px solid ${c.borda}`, background: "transparent", fontSize: "0.82rem", color: c.texto, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                {chatMsgs.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10, maxHeight: 200, overflowY: "auto" }}>
                    {chatMsgs.map((m, i) => (
                      <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "85%", padding: "8px 12px", borderRadius: m.role === "user" ? "12px 12px 4px 12px" : "4px 12px 12px 12px", background: m.role === "user" ? "#E1F5EE" : (c.card2 || c.borda), fontSize: "0.82rem", color: m.role === "user" ? "#085041" : c.texto, lineHeight: 1.5 }}>
                        {m.content}
                      </div>
                    ))}
                  </div>
                )}
                {chatPergs > 0 && (
                  <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                    <input value={chatInput} onChange={e => setChatInput(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") enviarChatArquivo(chatInput); }}
                      placeholder="Digite sua dúvida..."
                      style={{ flex: 1, padding: "8px 12px", borderRadius: 10, border: `0.5px solid ${c.borda}`, background: c.card, color: c.texto, fontSize: "0.82rem", fontFamily: "'Nunito', sans-serif" }} />
                    <button onClick={() => enviarChatArquivo(chatInput)}
                      style={{ padding: "8px 14px", borderRadius: 10, border: "none", background: "#0F6E56", color: "#E1F5EE", fontSize: "0.82rem", fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                      Enviar
                    </button>
                  </div>
                )}
                {chatPergs <= 0 && (
                  <p style={{ fontSize: "0.72rem", color: c.textoSub, textAlign: "center", marginBottom: 10 }}>Perguntas esgotadas para essa missão.</p>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ background: "linear-gradient(135deg, #00D4AA15, #0099FF10)", borderRadius: 14, padding: "14px 16px", border: "1.5px solid #00D4AA44" }}>
                    <p style={{ fontSize: "0.72rem", color: "var(--accent)", fontWeight: 800, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 6px" }}>Ficou com dúvida?</p>
                    <p style={{ fontSize: "0.82rem", color: c.texto, lineHeight: 1.6, margin: 0 }}>
                      Use o <strong>Assistente de Missão</strong> aqui em cima para entender melhor o que errou ou qualquer parte do assunto!
                    </p>
                  </div>
                </div>
              </div>

              {/* Botoes */}
              <div style={{ display: "flex", gap: 8, padding: "14px 16px", borderTop: `0.5px solid ${c.borda}` }}>
                <button onClick={fecharArquivo}
                  style={{ flex: 1, padding: "12px", borderRadius: 30, border: "none", background: "#0F6E56", color: "#E1F5EE", fontSize: "0.9rem", fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                  Ver missões pendentes
                </button>
                <button onClick={() => navigate("/")}
                  style={{ flex: 1, padding: "12px", borderRadius: 30, border: `0.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontSize: "0.9rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                  Início
                </button>
              </div>
            </div>
          )}

        </main>
        <BottomNav />
      </div>
    );
  }

  // ── Atividade ──
  if (atividade && atividade !== "audio" && moduloSelecionado) {
    return (
      <div style={{ minHeight: "100dvh", background: c.bg, paddingBottom: atividade === "forca" && tipoAtividade === "forca" ? 170 : 90 }}>
        <PageHeader
          titulo={
            atividade === "quiz"
              ? "Perguntas e Respostas"
              : atividade === "explique"
                ? "Explique com suas palavras"
                : infoAtividade.label
          }
          subtitulo={moduloSelecionado.titulo}
          cor={cor}
          onVoltar={() => setBloqueioSaida(true)}
          tema={tema}
          c={c}
          alternarTema={alternarTema}
        />

        {atividade === "quiz" && (
          <Quiz
            key={`quiz-${usarReserva ? "reserva" : "principal"}-${tentativasRef.current}`}
            perguntas={perguntasQuiz}
            comoFazer={moduloSelecionado.atividades?.comoFazerQuiz}
            onConcluir={(a, t) => {
              const notasAtuais = { ...notas, quiz: { a, t } };
              setNotas(notasAtuais);
              setEtapasConcluidas(prev => ({ ...prev, quiz: true }));
              persistirEtapas({ ...etapasConcluidas, quiz: true }, notasAtuais);
              // Se todas as etapas estao completas, conclui a missao inteira com a nota SOMADA
              if (etapasConcluidas.leitura && etapasConcluidas.forca) {
                finalizarOuRefazer(notasAtuais);
              } else {
                // Mostra resultado parcial do quiz via alert e volta
                const pct = t > 0 ? Math.round((a / t) * 100) : 0;
                setTimeout(() => {
                  setAviso({ emoji: "❓", titulo: "Quiz concluído!", texto: "Você acertou " + a + " de " + t + " (" + pct + "%). Complete as outras etapas para finalizar a missão." });
                  setAtividade(null);
                }, 300);
              }
            }}
            cor={cor}
            c={c}
          />
        )}
        {atividade === "forca" && (() => {
          // Atividade variada (missões novas) ou forca (missões antigas): mesma regra de conclusão
          const aoConcluirAtividade = (a, t) => {
            const notasAtuais = { ...notas, forca: { a, t } };
            setNotas(notasAtuais);
            setEtapasConcluidas(prev => ({ ...prev, forca: true }));
            persistirEtapas({ ...etapasConcluidas, forca: true }, notasAtuais);
            if (etapasConcluidas.leitura && etapasConcluidas.quiz) {
              finalizarOuRefazer(notasAtuais);
            } else {
              setTimeout(() => {
                setAviso(tipoAtividade === "forca"
                  ? (a > 0
                    ? { emoji: "🔤", titulo: "Parabéns!", texto: "Você descobriu a palavra! Complete as outras etapas para finalizar a missão." }
                    : { emoji: "🔤", titulo: "Boa tentativa!", texto: "Complete as outras etapas para finalizar a missão." })
                  : { emoji: infoAtividade.emoji, titulo: `${infoAtividade.label} concluído!`, texto: `Você acertou ${a} de ${t}. Complete as outras etapas para finalizar a missão.` });
                setAtividade(null);
              }, 300);
            }
          };
          return tipoAtividade === "forca" ? (
            <Forca dados={moduloSelecionado.atividades?.forca} onConcluir={aoConcluirAtividade} cor={cor} c={c} />
          ) : (
            <AtividadeExtra
              key={`extra-${tentativasRef.current}`}
              dados={extraMissao}
              onConcluir={aoConcluirAtividade}
              cor={cor}
              c={c}
            />
          );
        })()}

        {atividade === "explique" && (
          <Explique
            pergunta={perguntaExplique}
            alternativas={moduloSelecionado?.atividades?.explique?.alternativas}
            pontosChave={moduloSelecionado?.atividades?.explique?.pontosChave}
            avaliar={avaliarExplicacaoIA}
            onFinal={(exp) => {
              const partes = notaParaConcluir || {};
              setNotaParaConcluir(null);
              concluir(partes, exp);
            }}
            cor={cor}
            c={c}
          />
        )}

        {bloqueioSaida && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.7)",
              zIndex: 200,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
            }}
          >
            <div
              style={{
                background: c.card,
                borderRadius: 24,
                padding: "28px 24px",
                maxWidth: 340,
                width: "100%",
                textAlign: "center",
                border: `2px solid ${cor}44`,
              }}
            >
              <div style={{ fontSize: "2.5rem", marginBottom: 12 }}>🌱</div>
              <h3
                style={{
                  fontFamily: "'Fredoka', sans-serif",
                  fontSize: "1.3rem",
                  color: c.texto,
                  margin: "0 0 10px",
                }}
              >
                Quase lá!
              </h3>
              <p
                style={{
                  fontSize: "0.85rem",
                  color: c.textoSub,
                  margin: "0 0 20px",
                  lineHeight: 1.6,
                }}
              >
                Você está no meio da missão. Cada pergunta respondida fortalece
                seu aprendizado — vale a pena terminar!
              </p>
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                <button
                  onClick={() => setBloqueioSaida(false)}
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: 14,
                    border: "none",
                    background: cor,
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: "0.95rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  Continuar a missão ✨
                </button>
                <button
                  onClick={() => {
                    setBloqueioSaida(false);
                    setAtividade(null);
                  }}
                  style={{
                    width: "100%",
                    padding: "11px",
                    borderRadius: 14,
                    border: `1.5px solid ${c.borda}`,
                    background: "transparent",
                    color: c.textoSub,
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  Sair mesmo assim
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Sem assistente durante quiz/forca: a criança tenta sozinha (o assistente fica antes e depois) */}
        <BottomNav />
      </div>
    );
  }

  // ── Detalhes da missão ──
  if (moduloAtivoId && moduloSelecionado) {
    return (
      <div style={{ minHeight: "100dvh", background: c.bg, paddingBottom: 90 }}>
        {atividade === "audio" && (
          <AudioLesson
            disciplinaId={disciplinaId}
            moduloId={moduloAtivoId}
            missao={moduloSelecionado}
            onFechar={(leituraCompleta) => {
              if (leituraCompleta) {
                setEtapasConcluidas(prev => ({ ...prev, leitura: true }));
                if (!etapasConcluidas.leitura) persistirEtapas({ ...etapasConcluidas, leitura: true }, notas);
                setAviso(null);
              } else if (!etapasConcluidas.leitura) {
                setAviso({ emoji: "📖", titulo: "Ainda falta um pouquinho da leitura", texto: "Leia o Resumo, veja os Tópicos (ou ouça o áudio) e fique alguns segundos por lá para liberar o Quiz e o Descobrir a Palavra." });
              }
              setAtividade(null);
            }}
            tema={tema}
            c={c}
            alternarTema={alternarTema}
          />
        )}
        <PageHeader
          titulo={moduloSelecionado.titulo || "Missão"}
          subtitulo="Sua missão de hoje"
          cor={cor}
          onVoltar={() => setModuloAtivoId(null)}
          tema={tema}
          c={c}
          alternarTema={alternarTema}
        />

        <main style={{ padding: "16px", maxWidth: 640, margin: "0 auto" }}>
          {aviso && (
            <div
              role="status"
              style={{
                display: "flex", alignItems: "flex-start", gap: 10,
                background: aviso.tipo === "refazer" ? "#F59E0B18" : `${cor}18`,
                border: `2px solid ${aviso.tipo === "refazer" ? "#F59E0B" : cor + "66"}`,
                borderRadius: 14, padding: "12px 14px", marginBottom: 14,
              }}
            >
              <span style={{ fontSize: "1.4rem", lineHeight: 1 }}>{aviso.emoji}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "0.95rem", color: c.texto, marginBottom: 2 }}>{aviso.titulo}</div>
                <div style={{ fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.5 }}>{aviso.texto}</div>
                {aviso.acao && (
                  <button onClick={aviso.acao.fn} style={{ marginTop: 8, padding: "9px 14px", borderRadius: 10, border: "none", background: cor, color: "#fff", fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                    {aviso.acao.label}
                  </button>
                )}
              </div>
              <button
                onClick={() => setAviso(null)}
                aria-label="Fechar aviso"
                style={{ minWidth: 32, minHeight: 32, borderRadius: 8, border: "none", background: "transparent", color: c.textoSub, fontSize: "1rem", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>
          )}
          <div
            style={{
              background: `linear-gradient(135deg, ${cor}22, ${cor}08)`,
              borderRadius: 18,
              padding: "20px",
              marginBottom: 16,
              border: `2px solid ${cor}33`,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "2.5rem", marginBottom: 8 }}>
              {disciplinaBase.icone}
            </div>
            <div
              style={{
                fontSize: "0.68rem",
                color: cor,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              O que vamos descobrir hoje?
            </div>
            <div
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "clamp(1rem, 2.5vw, 1.2rem)",
                color: c.texto,
                lineHeight: 1.4,
              }}
            >
              {moduloSelecionado.perguntaCentral ||
                "Explore esta missão e aprenda algo novo!"}
            </div>
          </div>

          {true && (
            <div style={{ marginBottom: 14 }}>
              <p
                style={{
                  fontSize: "0.68rem",
                  color: c.textoSub,
                  fontWeight: 700,
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                🎙️ Explicação em áudio
              </p>
              <button
                onClick={() => { setAviso(null); setAtividade("audio"); }}
                style={{
                  width: "100%",
                  background: c.card2,
                  borderRadius: 16,
                  padding: "14px 18px",
                  border: `2px solid ${cor}44`,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    width: 50,
                    height: 50,
                    flexShrink: 0,
                    background: `${cor}33`,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.4rem",
                    border: `2px solid ${cor}55`,
                  }}
                >
                  🎙️
                </div>
                <div>
                  <div
                    style={{
                      color: c.texto,
                      fontFamily: "'Fredoka', sans-serif",
                      fontSize: "1rem",
                      marginBottom: 3,
                    }}
                  >
                    {moduloSelecionado.video?.titulo || "Ouça a explicação"}
                  </div>
                  <div style={{ color: c.textoSub, fontSize: "0.75rem" }}>
                    Ouça antes de iniciar as atividades
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Checklist clicavel */}
          {!etapasConcluidas.leitura && (
            <div style={{
              background: "linear-gradient(135deg, #00D4AA15, #00D4AA05)",
              border: "1.5px solid #00D4AA44",
              borderRadius: 12, padding: "10px 14px", marginBottom: 10,
              display: "flex", alignItems: "center", gap: 10,
            }}>
              <span style={{ fontSize: "1.2rem" }}>💡</span>
              <p style={{ margin: 0, fontSize: "0.8rem", color: c.texto, lineHeight: 1.5 }}>
                <strong style={{ color: "var(--accent)" }}>Dica:</strong> Comece pela leitura ou áudio para entender o assunto. Depois as atividades ficam muito mais fáceis!
              </p>
            </div>
          )}
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            {[
              { id: "leitura", emoji: "📖", label: "Leitura", acao: "audio", clr: "#00D4AA" },
              { id: "quiz", emoji: "❓", label: "Quiz", acao: "quiz", clr: "#0099FF" },
              { id: "forca", emoji: infoAtividade.emoji, label: infoAtividade.label, acao: "forca", clr: infoAtividade.clr },
            ].map((et) => {
              const bloqueado = et.id !== "leitura" && !etapasConcluidas.leitura;
              const destaque = et.id === "leitura" && !etapasConcluidas.leitura;
              return (
              <button key={et.id}
                onClick={() => { if (bloqueado) return; setAviso(null); setAtividade(et.acao); }}
                disabled={bloqueado}
                style={{
                flex: 1, padding: "14px 8px", borderRadius: 14, textAlign: "center",
                cursor: bloqueado ? "not-allowed" : "pointer",
                background: etapasConcluidas[et.id] ? "#0F6E5618" : c.card,
                border: `2px solid ${etapasConcluidas[et.id] ? "#0F6E56" : et.clr + "66"}`,
                transition: "all 0.2s",
              }}>
                <div style={{ fontSize: "1.5rem", marginBottom: 6 }}>
                  {etapasConcluidas[et.id] ? "✅" : et.emoji}
                </div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: etapasConcluidas[et.id] ? "#0F6E56" : et.clr }}>
                  {et.label}
                </div>
                <div style={{ fontSize: "0.65rem", color: c.textoSub, marginTop: 2 }}>
                  {etapasConcluidas[et.id] ? "Concluído" : bloqueado ? "Faça a leitura primeiro" : destaque ? "Comece por aqui!" : "Toque para iniciar"}
                </div>
              </button>
              );
            })}
          </div>

          <button
            onClick={() => {
              if (!todasEtapasConcluidas) {
                const faltando = [
                  !etapasConcluidas.leitura && "a Leitura",
                  !etapasConcluidas.quiz && "o Quiz",
                  !etapasConcluidas.forca && `o ${infoAtividade.label}`,
                ].filter(Boolean);
                setAviso({
                  tipo: "faltando",
                  emoji: "🚀",
                  titulo: "Falta pouquinho para a missão ser sua!",
                  texto: `Ainda falta completar ${faltando.join(" e ")}. Continue explorando — você está quase terminando essa missão!`,
                });
                return;
              }
              finalizarOuRefazer(notas);
            }}
            style={{
              width: "100%", padding: "14px", marginBottom: 12, borderRadius: 14,
              border: todasEtapasConcluidas ? "none" : `2px dashed ${c.borda}`,
              background: todasEtapasConcluidas ? `linear-gradient(135deg, ${cor}, ${cor}CC)` : c.card2,
              color: todasEtapasConcluidas ? "#fff" : c.textoSub,
              fontSize: "1rem", fontWeight: 700, cursor: "pointer",
              fontFamily: "'Fredoka', sans-serif",
              boxShadow: todasEtapasConcluidas ? `0 4px 16px ${cor}40` : "none",
            }}
          >
            🏁 Concluir Missão
          </button>


          <div
            style={{
              textAlign: "center",
              padding: "12px 16px",
              background: c.card2,
              borderRadius: 12,
              border: `1.5px solid ${c.borda}`,
              fontSize: "0.78rem",
              color: c.textoSub,
            }}
          >
            💡 Complete leitura, quiz e {infoAtividade.label.toLowerCase()}. No final, explique com suas palavras o que aprendeu!
          </div>
        </main>
        <OlloAssistant missao={moduloSelecionado} c={c} tema={tema} />
        <BottomNav />
      </div>
    );
  }

  // ── Erro ao carregar missões: saída clara, nunca "Carregando..." eterno ──
  if (erroCargaMissoes && !resultado) {
    return (
      <div style={{ minHeight: "100dvh", background: c.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: "24px", boxSizing: "border-box", fontFamily: "'Nunito', sans-serif", textAlign: "center" }}>
        <div style={{ fontSize: "3rem" }}>📡</div>
        <p role="alert" style={{ color: c.texto, fontWeight: 800, fontSize: "1rem", margin: 0, lineHeight: 1.5 }}>
          Não consegui carregar suas missões agora.
        </p>
        <p style={{ color: c.textoSub, fontSize: "0.88rem", margin: 0, lineHeight: 1.5 }}>
          Confira a internet e tente de novo. Suas missões continuam guardadas.
        </p>
        <button onClick={() => setTentativaCarga((v) => v + 1)} style={{ padding: "13px 22px", borderRadius: 14, border: "none", background: cor, color: "#fff", fontWeight: 900, fontSize: "0.95rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
          Tentar de novo
        </button>
        <button onClick={() => navigate("/")} style={{ background: "none", border: "none", color: c.textoSub, fontWeight: 800, fontSize: "0.9rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
          ← Voltar
        </button>
      </div>
    );
  }

  // ── Loading / Gerando ──
  if (carregando || gerandoAuto) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 0",
          fontFamily: "'Nunito', sans-serif",
        }}
      >
        {gerandoAuto ? (
          <EsperaMissao
            c={c}
            icone={disciplinaBase?.icone || "🧠"}
            subtitulo={`A IA está criando uma missão especial de ${disciplinaBase?.label || "estudos"} para você ✨ Pode levar um pouquinho — não feche esta tela.`}
          />
        ) : (
          <div style={{ textAlign: "center", padding: "0 24px" }}>
            <div
              aria-hidden="true"
              style={{
                fontSize: "2.5rem",
                marginBottom: 14,
                animation: "esperaFlutuar 2.6s ease-in-out infinite",
              }}
            >
              {disciplinaBase?.icone || "📚"}
            </div>
            <p
              role="status"
              aria-live="polite"
              style={{
                color: c.textoSub,
                fontWeight: 700,
                fontSize: "0.95rem",
                margin: 0,
              }}
            >
              Carregando...
            </p>
            <style>{`
              @keyframes esperaFlutuar { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
              @media (prefers-reduced-motion: reduce) {
                * { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; }
              }
            `}</style>
          </div>
        )}
      </div>
    );
  }

  // ── Lista de missões ──
  return (
    <div
      style={{
        minHeight: "100dvh",
        background: c.bg,
        fontFamily: "'Nunito', sans-serif",
        paddingBottom: 90,
      }}
    >
      <header
        style={{
          background: c.header,
          borderBottom: `2px solid ${c.borda}`,
          position: "sticky",
          top: 0,
          zIndex: 100,
          boxShadow: "0 2px 16px rgba(0,0,0,0.08)",
        }}
      >
        <div
          style={{
            background: `linear-gradient(135deg, ${cor}22, ${cor}08)`,
            padding: "14px 16px",
          }}
        >
          <div
            style={{
              maxWidth: 640,
              margin: "0 auto",
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <button
              onClick={() => navigate("/")}
              style={{
                width: 40,
                height: 40,
                flexShrink: 0,
                background: c.card2,
                border: `2px solid ${c.borda}`,
                borderRadius: 12,
                fontSize: "1.1rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: c.texto,
              }}
            >
              ←
            </button>
            <div
              style={{
                width: 48,
                height: 48,
                flexShrink: 0,
                background: `${cor}22`,
                borderRadius: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.6rem",
                border: `2px solid ${cor}44`,
              }}
            >
              {disciplinaBase.icone}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontFamily: "'Fredoka', sans-serif",
                  fontSize: "clamp(1.1rem, 2.5vw, 1.3rem)",
                  color: c.texto,
                  fontWeight: 700,
                }}
              >
                {disciplinaBase.depto || disciplinaBase.label}
              </div>
              <div style={{ fontSize: "0.75rem", color: cor, fontWeight: 700 }}>
                {disciplinaBase.missao || "Suas missões disponíveis"}
              </div>
            </div>
            <button
              onClick={alternarTema}
              style={{
                width: 40,
                height: 40,
                flexShrink: 0,
                background: c.card2,
                border: `2px solid ${c.borda}`,
                borderRadius: 12,
                fontSize: "1.1rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {tema === "escuro" ? "☀️" : "🌙"}
            </button>
          </div>
        </div>
      </header>

      <main
        style={{
          padding: "clamp(16px, 4vw, 24px)",
          maxWidth: 640,
          margin: "0 auto",
        }}
      >
        <p
          style={{
            fontSize: "0.68rem",
            fontWeight: 700,
            color: c.textoSub,
            textTransform: "uppercase",
            letterSpacing: 1,
            margin: "0 0 14px",
          }}
        >
          {missoes.length > 0
            ? `${missoes.length} ${missoes.length === 1 ? "missão disponível" : "missões disponíveis"}`
            : "Missões"}
        </p>

        {missoes.length === 0 ? (
          <div
            style={{
              background: c.card,
              borderRadius: 20,
              padding: "32px 24px",
              textAlign: "center",
              border: `1.5px dashed ${c.borda}`,
            }}
          >
            {erroAutoGerar ? (
              <>
                <div style={{ fontSize: "3rem", marginBottom: 12 }}>📡</div>
                <h3
                  style={{
                    fontFamily: "'Fredoka', sans-serif",
                    fontSize: "1.2rem",
                    color: c.texto,
                    margin: "0 0 8px",
                  }}
                >
                  Ops, sem conexão com a IA
                </h3>
                <p
                  style={{
                    fontSize: "0.85rem",
                    color: c.textoSub,
                    margin: "0 0 20px",
                    lineHeight: 1.5,
                  }}
                >
                  Não conseguimos gerar sua missão agora.
                  <br />
                  Verifique a conexão e tente novamente.
                </p>
                <button
                  onClick={() => {
                    setErroAutoGerar(false);
                    setCarregando(true);
                  }}
                  style={{
                    padding: "10px 24px",
                    borderRadius: 12,
                    border: "none",
                    background: cor,
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  Tentar novamente
                </button>
              </>
            ) : (
              <>
                <div style={{ fontSize: "3rem", marginBottom: 12 }}>🎉</div>
                <h3
                  style={{
                    fontFamily: "'Fredoka', sans-serif",
                    fontSize: "1.3rem",
                    color: c.texto,
                    margin: "0 0 8px",
                  }}
                >
                  Tudo em dia!
                </h3>
                <p
                  style={{
                    fontSize: "0.85rem",
                    color: c.textoSub,
                    margin: "0 0 20px",
                    lineHeight: 1.5,
                  }}
                >
                  Você completou todas as missões de {disciplinaBase.label}.
                  <br />
                  {mensagemTudoEmDia(criancaModo)}
                </p>
                <button
                  onClick={() => navigate("/")}
                  style={{
                    padding: "10px 24px",
                    borderRadius: 12,
                    border: "none",
                    background: cor,
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  Voltar ao início
                </button>
              </>
            )}
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: 14,
            }}
          >
            {missoes.map((m, idx) => (
              <button
                key={m.id || idx}
                onClick={() => {
                  // Retoma as etapas inteiras já salvas (missões antigas começam do zero)
                  const salvas = etapasSalvas(m);
                  setEtapasConcluidas(salvas.etapas);
                  setNotas(salvas.notas);
                  // Começa a contar o tempo; as tentativas continuam de onde pararam
                  inicioMissaoRef.current = Date.now();
                  tentativasRef.current = salvas.tentativas.n;
                  notaPrimeiraRef.current = salvas.tentativas.primeira;
                  setUsarReserva(salvas.tentativas.reserva);
                  setNotaParaConcluir(null);
                  setXpGanho(null);
                  setModuloAtivoId(m.id);
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-3px)";
                  e.currentTarget.style.borderColor = cor;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.borderColor = c.borda;
                }}
                style={{
                  background: c.card,
                  border: `2px solid ${c.borda}`,
                  borderRadius: 20,
                  padding: "18px",
                  cursor: "pointer",
                  textAlign: "left",
                  width: "100%",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
                  transition: "all 0.2s",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  minHeight: 150,
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        background: `${cor}15`,
                        borderRadius: 12,
                        border: `2px solid ${cor}44`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "1.2rem",
                      }}
                    >
                      {disciplinaBase.icone}
                    </div>
                    <div
                      style={{
                        fontSize: "0.66rem",
                        color: cor,
                        fontWeight: 800,
                        letterSpacing: 1,
                        textTransform: "uppercase",
                        background: `${cor}15`,
                        padding: "4px 8px",
                        borderRadius: 8,
                      }}
                    >
                      Missão {String(idx + 1).padStart(2, "0")}
                    </div>
                  </div>
                  <div
                    style={{
                      fontFamily: "'Fredoka', sans-serif",
                      fontSize: "1.05rem",
                      color: c.texto,
                      fontWeight: 600,
                      marginBottom: 6,
                      lineHeight: 1.3,
                    }}
                  >
                    {m.titulo || "Missão disponível"}
                  </div>
                  {m.perguntaCentral && (
                    <div
                      style={{
                        fontSize: "0.74rem",
                        color: c.textoSub,
                        lineHeight: 1.4,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {m.perguntaCentral}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    borderTop: `1.5px dashed ${c.borda}`,
                    paddingTop: 10,
                    marginTop: 10,
                    display: "flex",
                    justifyContent: "flex-end",
                  }}
                >
                  <span
                    style={{ fontSize: "0.8rem", color: cor, fontWeight: 700 }}
                  >
                    Iniciar missão →
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
      <BottomNav />
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
        @keyframes girar { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
      `}</style>
    </div>
  );
}
