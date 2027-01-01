import { useEffect, useMemo, useState } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";
import { familiaCorrespondeBusca } from "../utils/buscaFamilias";
import { estadoRecebimento } from "../utils/estadoRecebimento";

// Painel admin pensado para o celular e para poucos toques:
// 1) Enviar mensagem (quem → card → texto/IA → prévia/aprovar → enviar)
// 2) Famílias (contadores, busca, detalhes e ações)
// 3) Financeiro e auditoria
// Nada fica escondido atrás de seleção em sanfona: quem recebe, quem
// não recebe e o porquê aparecem antes de enviar.

const FILTROS = [
  ["todas", "Todas"], ["teste", "Em teste"], ["pagantes", "Pagantes"],
  ["interessados", "Interessados"], ["encerrados", "Encerrados"],
];
const NOMES_DISC = { historia: "História", geografia: "Geografia", matematica: "Matemática", ciencias: "Ciências", portugues: "Português" };
const NOMES_SERIE = { "6ano": "6º ano", "7ano": "7º ano", "8ano": "8º ano", "9ano": "9º ano" };
const NOMES_BIM = { "1bimestre": "1º bim.", "2bimestre": "2º bim.", "3bimestre": "3º bim.", "4bimestre": "4º bim." };
const IMAGENS = {
  "boas-vindas": "/push/teste.jpg",
  ritmo: "/push/lembrete-quarta.jpg",
  resumo: "/push/resumo-sexta.jpg",
  renovacao: "/push/renovacao-pix.jpg",
  cuidado: "/push/carencia-cartao.jpg",
  lembrete: "/push/repeticao.jpg",
};

// Rótulos das respostas do questionário de cancelamento/reembolso
// (ids gravados pelo servidor em functions/adminFamilias.js).
const ROTULOS_QUESTIONARIO = {
  motivoPrincipal: {
    preco: "Preço / não cabe no orçamento agora",
    nao_usou: "Meu filho quase não usou",
    nao_evoluiu: "Não percebi evolução nos estudos",
    dificuldade_uso: "Dificuldade para usar o EduPlay",
    conteudo: "O conteúdo não ajudou como eu esperava",
    problema_tecnico: "Problema técnico (acesso, erro, cobrança)",
    rotina: "Mudou a rotina da família/escola",
    outro: "Outro motivo",
  },
  oQueNaoFuncionou: {
    missoes: "As missões/atividades",
    explicacoes: "As explicações e correções",
    relatorios: "Os relatórios/acompanhamento",
    acesso_tecnico: "Acesso ou funcionamento no aparelho",
    preco_valor: "O preço pelo que entrega",
    rotina: "Encaixar na rotina",
    nada_especifico: "Nada específico",
    outro: "Outra coisa",
  },
  tentouEquipe: {
    sim_nao_resolveu: "Sim, falei e não resolveu",
    sim_sem_resposta: "Sim, falei e fiquei sem resposta",
    nao: "Não tentei falar com a equipe",
    nao_sabia: "Não sabia como falar com a equipe",
  },
  oQueFariaContinuar: {
    preco_menor: "Um preço menor",
    pausa: "Poder pausar por um tempo",
    ajuda_uso: "Ajuda para usar melhor",
    melhorar_conteudo: "Melhorar o conteúdo/atividades",
    resolver_problema: "Resolver o problema que tive",
    nada: "Nada faria continuar agora",
    outro: "Outra coisa",
  },
};
const rotuloQuestionario = (campo, valor) =>
  ROTULOS_QUESTIONARIO[campo]?.[valor] || valor || "—";

function RespostasQuestionario({ questionario, c }) {
  if (!questionario || typeof questionario !== "object") return null;
  const linha = { margin: "4px 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55, overflowWrap: "anywhere" };
  return (
    <div style={{ margin: "10px 0", padding: 12, border: `1.5px solid ${c.borda}`, borderRadius: 12 }}>
      <p style={{ margin: "0 0 6px", color: c.texto, fontWeight: 900, fontSize: "0.86rem" }}>
        Questionário respondido antes do pedido
      </p>
      <p style={linha}><strong>Motivo principal:</strong> {rotuloQuestionario("motivoPrincipal", questionario.motivoPrincipal)}</p>
      <p style={linha}><strong>Com as palavras do responsável:</strong> “{questionario.motivoDigitado || "—"}”</p>
      <p style={linha}><strong>O que não funcionou:</strong> {rotuloQuestionario("oQueNaoFuncionou", questionario.oQueNaoFuncionou)}</p>
      <p style={linha}><strong>Tentou falar com a equipe:</strong> {rotuloQuestionario("tentouEquipe", questionario.tentouEquipe)}</p>
      <p style={linha}>
        <strong>O que faria continuar:</strong> {rotuloQuestionario("oQueFariaContinuar", questionario.oQueFariaContinuar)}
        {questionario.oQueFariaContinuarTexto ? <> — “{questionario.oQueFariaContinuarTexto}”</> : null}
      </p>
      <p style={linha}>
        <strong>Confirmou que entendeu as consequências:</strong> {questionario.confirmacaoEntendimento ? "sim" : "não registrado"}
      </p>
    </div>
  );
}

const dataCurta = (iso) => iso
  ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
  : "—";
// Cadastro/teste são da família; entrada é de cada filho. Filho antigo
// sem criadoEm nunca herda a data do responsável ou do irmão.
const cadastroFamiliaTexto = (f) => {
  const data = f.cadastroFamiliaEm || f.criadoEm;
  if (!data) return "cadastro da família não registrado";
  return f.cadastroFamiliaOrigem === "primeiro_filho"
    ? `família desde ${dataCurta(data)} (primeiro filho)`
    : `cadastro da família ${dataCurta(data)}`;
};
const entradaFilhoTexto = (filho) => filho.entradaEm || filho.criadoEm
  ? `entrou em ${dataCurta(filho.entradaEm || filho.criadoEm)}`
  : "data de entrada não registrada";
const acessoFilhoTexto = (filho) => filho.acessoTexto ||
  (filho.guardado ? "Perfil guardado (sem acesso)"
    : filho.status === "inativo" ? "Perfil inativo (sem acesso)" : "Perfil ativo");
const dinheiro = (v) => v == null ? "valor total/—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Botao({ children, onClick, disabled, primario, perigo, c, style }) {
  return (
    <button disabled={disabled} onClick={onClick} style={{
      minHeight: 48, padding: "11px 14px", borderRadius: 12,
      border: primario || perigo ? "none" : `2px solid ${c.borda}`,
      background: disabled ? "#9CA3AF" : perigo ? "#DC2626" : primario ? c.accent : "transparent",
      color: disabled ? "#374151" : primario || perigo ? "#fff" : c.texto,
      fontWeight: 900, fontSize: "0.88rem", cursor: disabled ? "not-allowed" : "pointer",
      opacity: disabled ? 0.75 : 1, fontFamily: "'Nunito', sans-serif",
      ...style,
    }}>{children}</button>
  );
}

function Passo({ numero, titulo, children, c }) {
  return (
    <div style={{ marginTop: 18 }}>
      <p style={{ margin: "0 0 8px", color: c.texto, fontWeight: 900, fontSize: "0.95rem", lineHeight: 1.4 }}>
        <span aria-hidden="true" style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: 26, height: 26, borderRadius: "50%", background: c.accent, color: "#fff",
          fontSize: "0.82rem", marginRight: 8, verticalAlign: -6,
        }}>{numero}</span>
        {titulo}
      </p>
      {children}
    </div>
  );
}

export default function AdminFamilias({ c }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState("");
  // Fluxo de mensagem: modo + família, card, texto, aprovação.
  const [modoEnvio, setModoEnvio] = useState("todos"); // todos|teste|pagantes|pendentes|uma
  const [familiaId, setFamiliaId] = useState("");
  const [cardId, setCardId] = useState("boas-vindas");
  const [origemTexto, setOrigemTexto] = useState("escrever"); // "escrever" | "ia"
  const [titulo, setTitulo] = useState("Uma mensagem do EduPlay 🌱");
  const [corpo, setCorpo] = useState("");
  const [objetivoIA, setObjetivoIA] = useState("");
  const [rascunhos, setRascunhos] = useState([]);
  const [rascunhoEscolhido, setRascunhoEscolhido] = useState(-1);
  const [aprovado, setAprovado] = useState(false);
  const [resultadosMensagem, setResultadosMensagem] = useState([]);

  const chamar = async (nome, payload = {}) => {
    const fn = httpsCallable(getFunctions(undefined, "us-central1"), nome);
    return (await fn(payload)).data;
  };
  const carregar = async () => {
    setErro("");
    try {
      const resp = await chamar("listarFamiliasAdmin", { limite: 500 });
      setDados(resp);
    } catch {
      setErro("Não foi possível carregar as famílias. Confira a conexão e toque em Atualizar.");
      setDados({ familias: [], cards: [], financeiro: [], auditoria: [], mensagens: [] });
    }
  };
  useEffect(() => { carregar(); }, []);
  // Padrão: a família do próprio admin (teste em si mesmo), nunca a
  // primeira da lista — selecionar quem não recebe induzia ao erro.
  useEffect(() => {
    if (dados?.adminFamiliaId && !familiaId) setFamiliaId(dados.adminFamiliaId);
  }, [dados]);

  const todasFamilias = useMemo(
    () => (dados?.familias || []).filter((f) => f.tipo === "familia"),
    [dados],
  );
  const familiaEscolhida = todasFamilias.find((f) => f.id === familiaId) || null;
  const noGrupo = (f) => modoEnvio === "todos" ? true
    : modoEnvio === "teste" ? f.categoria === "teste"
    : modoEnvio === "pagantes" ? f.categoria === "pagantes"
    : modoEnvio === "pendentes" ? (f.status === "ativo" && !f.plano?.pagante && !f.plano?.trial?.ativo)
    : false;
  const escolhidasMensagem = modoEnvio === "uma"
    ? (familiaEscolhida ? [familiaEscolhida] : [])
    : todasFamilias.filter(noGrupo);
  const avaliadas = escolhidasMensagem.map((f) => ({ familia: f, ...estadoRecebimento(f) }));
  const destinatarios = avaliadas.filter((a) => a.recebe);
  const naoDestinatarios = avaliadas.filter((a) => !a.recebe);

  const familias = useMemo(() => (dados?.familias || []).filter((f) => {
    const noFiltro = filtro === "todas" || f.categoria === filtro ||
      (filtro === "interessados" && !!f.interesseDemo);
    return noFiltro && familiaCorrespondeBusca(f, busca, {
      series: NOMES_SERIE, bimestres: NOMES_BIM, disciplinas: NOMES_DISC,
    });
  }), [dados, filtro, busca]);

  // Qualquer mudança no que será enviado desfaz a aprovação.
  const mexer = (fn) => (valor) => { fn(valor); setAprovado(false); };

  const faltasParaEnviar = [];
  if (dados && dados.pushServidorAtivado === false) {
    faltasParaEnviar.push("o envio de mensagens está desligado no servidor (config/push)");
  }
  if (modoEnvio === "uma" && !familiaEscolhida) faltasParaEnviar.push("escolha a família no passo 1");
  if (escolhidasMensagem.length && !destinatarios.length) {
    faltasParaEnviar.push(modoEnvio === "uma"
      ? "esta família não pode receber agora (motivo no passo 1)"
      : "nenhuma família pode receber agora (motivos no passo 1)");
  }
  if (!titulo.trim()) faltasParaEnviar.push("escreva o título no passo 2");
  if (corpo.trim().length < 10) faltasParaEnviar.push("escreva a mensagem com pelo menos 10 letras no passo 2");
  if (!aprovado) faltasParaEnviar.push("marque “Li a prévia e aprovo enviar” no passo 3");
  const podeEnviar = faltasParaEnviar.length === 0 && ocupado !== "mensagem";
  const familiaPropria = todasFamilias.find((f) => f.id === dados?.adminFamiliaId) || null;
  const bloqueadoUma = modoEnvio === "uma" && familiaEscolhida && !avaliadas[0]?.recebe;
  const semDestinatario = escolhidasMensagem.length > 0 && destinatarios.length === 0;

  const alterarStatus = async (familia, acao) => {
    let motivo = "";
    let confirmacao = "";
    if (acao !== "ativar") {
      motivo = window.prompt(`Motivo para ${acao === "excluir" ? "excluir" : "desativar"} ${familia.responsavel}:`) || "";
      if (motivo.trim().length < 5) { setErro("Informe o motivo para registrar na auditoria."); return; }
    }
    if (acao === "excluir") {
      confirmacao = window.prompt("Exclusão apaga dados pessoais/pedagógicos e cancela assinatura. Digite EXCLUIR para confirmar:") || "";
      if (confirmacao !== "EXCLUIR") { setErro("Exclusão não confirmada."); return; }
    } else if (!window.confirm(`${acao === "ativar" ? "Ativar" : "Desativar"} ${familia.responsavel}?`)) return;
    setOcupado(familia.id + acao); setErro(""); setAviso("");
    try {
      await chamar("alterarStatusFamiliaAdmin", { familiaId: familia.id, acao, motivo, confirmacao });
      setAviso(`Família ${acao === "ativar" ? "ativada" : acao === "desativar" ? "desativada" : "excluída"} e registrada na auditoria.`);
      await carregar();
    } catch (e) {
      setErro(e?.message || "Não foi possível alterar esta família.");
    } finally { setOcupado(""); }
  };

  const gerarIA = async () => {
    if (objetivoIA.trim().length < 5) {
      setErro("Digite o tema da mensagem para a IA gerar uma mensagem.");
      return;
    }
    setOcupado("ia"); setErro("");
    try {
      const publico = modoEnvio === "uma" && familiaEscolhida
        ? `uma família: ${familiaEscolhida.responsavel}${familiaEscolhida.filhos?.[0] ? `, responsável por ${familiaEscolhida.filhos[0].nome}` : ""}`
        : `famílias do grupo escolhido que podem receber (${destinatarios.length})`;
      const resp = await chamar("gerarRascunhosMensagemAdmin", { objetivo: objetivoIA, publico });
      const r = resp.rascunho || (resp.rascunhos || [])[0];
      setRascunhos(r ? [r] : []);
      if (r) usarRascunho(r, 0);
      else setErro("A IA não devolveu a mensagem. Tente outro tema.");
    } catch (e) { setErro(e?.message || "Não foi possível gerar a mensagem."); }
    finally { setOcupado(""); }
  };

  const usarRascunho = (r, i) => {
    setTitulo(r.titulo);
    setCorpo(r.corpo);
    setRascunhoEscolhido(i);
    setAprovado(false);
  };

  const enviarMensagem = async () => {
    if (!podeEnviar) return;
    setOcupado("mensagem"); setErro(""); setAviso(""); setResultadosMensagem([]);
    try {
      const resp = await chamar("enviarMensagemManualAdmin", {
        confirmado: true, cardId, titulo: titulo.trim(), corpo: corpo.trim(),
        ...(modoEnvio === "uma"
          ? { familiaIds: escolhidasMensagem.map((f) => f.id) }
          : { filtro: modoEnvio === "todos" ? "todas" : modoEnvio }),
      });
      const resultados = resp.resultados || [];
      setResultadosMensagem(resultados);
      const aceitas = resultados.filter((r) => r.status === "aceito_firebase").length;
      const parciais = resultados.filter((r) => r.status === "parcial_firebase").length;
      const recusadas = resultados.filter((r) => r.status === "falhou").length;
      const ignoradas = resultados.filter((r) => r.status === "ignorado").length;
      const guardadas = resultados.filter((r) => r.status === "guardado_painel").length;
      const noCelular = aceitas + parciais;
      setAviso(`Pronto: ${noCelular} família(s) receberam no celular e ${guardadas + recusadas} ficaram na caixa de mensagens do painel${ignoradas ? `; ${ignoradas} não receberam` : ""}.`);
      setAprovado(false);
      await carregar();
    } catch (e) {
      setErro(e?.message || "Não foi possível enviar a mensagem. Confira a conexão e tente de novo.");
    } finally { setOcupado(""); }
  };

  const recusarFinanceiro = async (item) => {
    const motivoRecusa = window.prompt(`Motivo da recusa do pedido de ${item.responsavelEmail || item.familiaId}:`) || "";
    if (motivoRecusa.trim().length < 5) { setErro("Informe o motivo da recusa para a auditoria."); return; }
    const confirmacao = window.prompt("Digite RECUSAR para confirmar a recusa:") || "";
    if (confirmacao !== "RECUSAR") return;
    setOcupado(item.id); setErro(""); setAviso("");
    try {
      await chamar("recusarSolicitacaoFinanceiraAdmin", { id: item.id, motivoRecusa: motivoRecusa.trim(), confirmacao });
      setAviso("Pedido recusado e registrado na auditoria.");
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível recusar o pedido."); }
    finally { setOcupado(""); }
  };

  const executarFinanceiro = async (item) => {
    const confirmacao = window.prompt(`Executar ${item.tipo} de ${dinheiro(item.valor)} para ${item.responsavelEmail || item.familiaId}? Digite EXECUTAR:`) || "";
    if (confirmacao !== "EXECUTAR") return;
    setOcupado(item.id); setErro(""); setAviso("");
    try {
      await chamar("executarSolicitacaoFinanceiraAdmin", { id: item.id, confirmacao });
      setAviso("Ação financeira executada e registrada na auditoria.");
      await carregar();
    } catch (e) { setErro(e?.message || "A ação financeira falhou e ficou registrada."); await carregar(); }
    finally { setOcupado(""); }
  };

  const input = {
    width: "100%", boxSizing: "border-box", minHeight: 48, padding: "11px 13px",
    borderRadius: 12, border: `2px solid ${c.borda}`, background: c.card2,
    color: c.texto, fontFamily: "'Nunito', sans-serif", fontSize: "0.95rem",
  };
  const rotulo = { display: "block", fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, margin: "0 0 6px" };
  const secao = {
    background: c.card, borderRadius: 20, padding: 20,
    border: `2px solid ${c.borda}`, scrollMarginTop: 84,
  };
  const tituloSecao = {
    fontSize: "0.85rem", fontWeight: 900, color: c.textoSub,
    textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px",
  };
  const irPara = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const mensagemParaFamilia = (f) => {
    setModoEnvio("uma");
    setFamiliaId(f.id);
    setAprovado(false);
    irPara("admin-mensagem");
  };

  if (!dados) return <p style={{ color: c.textoSub }}>Carregando o painel...</p>;

  const cardAtual = (dados.cards || []).find((card) => card.id === cardId);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <style>{`@keyframes eduplayFlutua{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
        .admin-contadores{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(128px,100%),1fr));gap:10px;margin-bottom:10px}
        .admin-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        @media (max-width:430px){.admin-contadores{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-secao{padding:14px!important}}`}</style>

      {/* Ações principais sempre visíveis */}
      <nav aria-label="Ir direto para" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          ["admin-mensagem", "✉️ Enviar mensagem"],
          ["admin-familias", "👨‍👩‍👧 Famílias"],
          ["admin-financeiro", `💳 Financeiro${dados.financeiro?.length ? ` (${dados.financeiro.length})` : ""}`],
          ["admin-auditoria", "🧾 Auditoria"],
        ].map(([id, nome]) => (
          <button key={id} onClick={() => irPara(id)} style={{
            minHeight: 48, padding: "10px 14px", borderRadius: 999, cursor: "pointer",
            border: `2px solid ${c.accent}`, background: c.card, color: c.texto,
            fontWeight: 900, fontFamily: "'Nunito', sans-serif", fontSize: "0.88rem",
          }}>{nome}</button>
        ))}
        <Botao c={c} onClick={carregar}>Atualizar</Botao>
      </nav>
      {erro && <p role="alert" style={{ margin: 0, color: "var(--danger-text)", fontWeight: 800, lineHeight: 1.5 }}>{erro}</p>}
      {aviso && <p role="status" style={{ margin: 0, color: c.accent, fontWeight: 900, lineHeight: 1.5 }}>{aviso}</p>}

      {/* ── 1. Enviar mensagem ─────────────────────────────── */}
      <section id="admin-mensagem" className="admin-secao" style={secao}>
        <p style={tituloSecao}>✉️ Enviar mensagem</p>
        <p style={{ color: c.textoSub, fontSize: "0.88rem", lineHeight: 1.55, margin: 0 }}>
          Simples: escolha para quem, o tema, confira a prévia e envie.
          Quem ativou os avisos recebe no celular; quem não ativou vê na
          caixa de mensagens do painel ao entrar. A IA gera uma mensagem
          só — quem aprova e envia é você. Sem limite diário.
        </p>
        {dados.pushServidorAtivado === false && (
          <p role="alert" style={{ color: "var(--danger-text)", fontWeight: 900, lineHeight: 1.55, margin: "12px 0 0" }}>
            ⚠️ O envio de mensagens está desligado no servidor (config/push).
            Nenhuma mensagem sai até ligar lá.
          </p>
        )}

        <Passo numero={1} titulo="Quem vai receber?" c={c}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="group" aria-label="Quem vai receber">
            {[["todos", "Todos"], ["teste", "Em teste"], ["pagantes", "Pagantes"], ["pendentes", "Pendentes"], ["uma", "Uma família"]].map(([id, nome]) => (
              <button key={id} aria-pressed={modoEnvio === id}
                onClick={() => { setModoEnvio(id); setAprovado(false); }}
                style={{
                  flex: "1 1 140px", minHeight: 52, padding: "12px", borderRadius: 12, cursor: "pointer",
                  border: `2px solid ${modoEnvio === id ? c.accent : c.borda}`,
                  background: modoEnvio === id ? c.accent : "transparent",
                  color: modoEnvio === id ? "#fff" : c.texto, fontWeight: 900,
                  fontFamily: "'Nunito', sans-serif", fontSize: "0.95rem",
                }}>{nome}</button>
            ))}
          </div>
          {bloqueadoUma && (
            <p role="alert" style={{
              margin: "12px 0 0", padding: "14px 16px", borderRadius: 12,
              border: "2px solid #DC2626", background: "rgba(220,38,38,.08)",
              color: "var(--danger-text)", fontWeight: 900, lineHeight: 1.55,
            }}>
              ⛔ {familiaEscolhida.responsavel} não pode receber mensagem agora.
              <br />{avaliadas[0]?.texto}
              <br />Os passos seguintes ficam bloqueados. Escolha outra família.
            </p>
          )}
          {modoEnvio === "uma" && (
            <label style={{ ...rotulo, marginTop: 12 }}>
              Escolha a família
              <select aria-label="Escolha a família" value={familiaId}
                onChange={(e) => { setFamiliaId(e.target.value); setAprovado(false); }}
                style={{ ...input, marginTop: 6 }}>
                <option value="">— tocar para escolher —</option>
                {todasFamilias.map((f) => {
                  const estado = estadoRecebimento(f);
                  return (
                    <option key={f.id} value={f.id} disabled={!estado.recebe && f.id !== familiaId}>
                      {f.responsavel}{(f.filhos || []).length ? ` · ${(f.filhos || []).map((x) => x.nome).join(", ")}` : ""}
                      {estado.recebe ? " · recebe ✅" : ` · não recebe ⚠️ (${estado.texto.replace(/^Não recebe[^:]*: /, "").replace(/\.$/, "")})`}
                    </option>
                  );
                })}
              </select>
            </label>
          )}
          <div aria-live="polite" style={{
            marginTop: 12, padding: "12px 14px", borderRadius: 12,
            border: `1.5px solid ${c.borda}`, background: c.card2,
            color: c.texto, fontSize: "0.88rem", lineHeight: 1.55,
          }}>
            {modoEnvio === "uma" && !familiaEscolhida && (
              <>Nenhuma família escolhida ainda. Toque na lista acima e escolha quem vai receber.</>
            )}
            {modoEnvio === "uma" && familiaEscolhida && (
              <>
                <strong>{familiaEscolhida.responsavel}</strong>
                {(familiaEscolhida.filhos || []).length > 0 && (
                  <> · {(familiaEscolhida.filhos || []).map((x) => x.nome).join(", ")}</>
                )}
                <br />Chavinha: <strong>{familiaEscolhida.consentimentoMensagens ? "ligada" : "desligada"}</strong>
                {" "}· aparelhos registrados: {familiaEscolhida.aparelhosPush || 0}
                <br />{avaliadas[0]?.recebe ? "✅ " : "⚠️ "}{avaliadas[0]?.texto}
              </>
            )}
            {modoEnvio !== "uma" && (
              <>
                <strong>{destinatarios.length} família(s) neste grupo recebe(m)</strong>
                {naoDestinatarios.length > 0 && <> · {naoDestinatarios.length} não recebe(m) (conta desativada/excluída)</>}.
              </>
            )}
          </div>
        </Passo>

        <fieldset disabled={semDestinatario} aria-disabled={semDestinatario}
          style={{ border: "none", margin: 0, padding: 0, minWidth: 0, opacity: semDestinatario ? 0.45 : 1 }}>
        <Passo numero={2} titulo="Tema da mensagem" c={c}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }} role="group" aria-label="Como criar o texto">
            {[["escrever", "✍️ Eu escrevo"], ["ia", "🤖 Pedir para a IA"]].map(([id, nome]) => (
              <button key={id} aria-pressed={origemTexto === id}
                onClick={() => setOrigemTexto(id)}
                style={{
                  flex: "1 1 140px", minHeight: 52, padding: "12px", borderRadius: 12, cursor: "pointer",
                  border: `2px solid ${origemTexto === id ? c.accent : c.borda}`,
                  background: origemTexto === id ? c.accent : "transparent",
                  color: origemTexto === id ? "#fff" : c.texto, fontWeight: 900,
                  fontFamily: "'Nunito', sans-serif", fontSize: "0.95rem",
                }}>{nome}</button>
            ))}
          </div>
          {origemTexto === "ia" && (
            <div style={{ marginBottom: 12 }}>
              <label style={rotulo}>
                Tema: a IA gera uma mensagem bem feita, com o card do EduPlay. Você pode editar depois.
                <input value={objetivoIA} aria-label="Objetivo da mensagem para a IA" onChange={(e) => setObjetivoIA(e.target.value)}
                  placeholder="Ex.: financeiro, voltar a estudar, promoção"
                  style={{ ...input, marginTop: 6 }} />
              </label>
              <Botao c={c} primario disabled={ocupado === "ia"} onClick={gerarIA}
                style={{ width: "100%" }}>
                {ocupado === "ia" ? "A IA está escrevendo..." : "🤖 Gerar mensagem com IA"}
              </Botao>
              <p style={{ color: c.textoSub, fontSize: "0.82rem", lineHeight: 1.5, margin: "8px 0 0" }}>
                A IA nunca envia sozinha. A mensagem gerada entra no título e no texto abaixo, para você editar e aprovar.
                título e na mensagem abaixo, edite do seu jeito e aprove no passo 4.
              </p>
            </div>
          )}
          <label style={rotulo}>
            Título
            <input value={titulo} maxLength={90} aria-label="Título da mensagem"
              onChange={(e) => mexer(setTitulo)(e.target.value)}
              style={{ ...input, marginTop: 6 }} />
          </label>
          <label style={{ ...rotulo, marginTop: 12 }}>
            Mensagem
            <textarea value={corpo} maxLength={500} rows={4} aria-label="Texto da mensagem"
              onChange={(e) => mexer(setCorpo)(e.target.value)}
              placeholder="Escreva a mensagem que a família vai receber"
              style={{ ...input, marginTop: 6, resize: "vertical" }} />
          </label>
        </Passo>

        <Passo numero={3} titulo="Confira a prévia e envie" c={c}>
          <div aria-label="Prévia da notificação" style={{
            border: `2px solid ${c.borda}`, borderRadius: 18, overflow: "hidden",
            background: c.card2, maxWidth: 480,
          }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 8, padding: "10px 14px",
              borderBottom: `1px solid ${c.borda}`,
            }}>
              <img src="/icons/icon-512.png" alt="Logo do EduPlay"
                style={{ width: 28, height: 28, borderRadius: 8 }} />
              <strong style={{ color: c.texto, fontSize: "0.9rem" }}>EduPlay 🌱</strong>
              <span style={{ color: c.textoSub, fontSize: "0.8rem", fontWeight: 700 }}>· agora</span>
              {cardAtual && (
                <span style={{ marginLeft: "auto", color: c.textoSub, fontSize: "0.78rem", fontWeight: 800 }}>
                  {cardAtual.nome}
                </span>
              )}
            </div>
            <div style={{ position: "relative" }}>
              <img src={IMAGENS[cardId]} alt="Card largo do EduPlay que vai junto da mensagem"
                style={{ display: "block", width: "100%", aspectRatio: "2 / 1", objectFit: "cover" }} />
              <span aria-hidden="true" style={{
                position: "absolute", right: 14, top: 10, fontSize: 34,
                animation: "eduplayFlutua 2.4s ease-in-out infinite",
                filter: "drop-shadow(0 2px 6px rgba(0,0,0,.35))",
              }}>🌱</span>
            </div>
            <div style={{ padding: 16 }}>
              <p style={{ margin: 0, color: c.texto, fontWeight: 900, lineHeight: 1.4, fontSize: "1rem" }}>
                {titulo.trim() || "Título da mensagem"}
              </p>
              <p style={{ margin: "6px 0 0", color: c.textoSub, lineHeight: 1.55 }}>
                {corpo.trim() || "A mensagem aparece aqui antes do envio."}
              </p>
              <p style={{ margin: "12px 0 0", color: c.accent, fontWeight: 900 }}>Ver no EduPlay</p>
            </div>
          </div>
          <p style={{ color: c.textoSub, fontSize: "0.82rem", lineHeight: 1.5, margin: "8px 0 0" }}>
            É assim que chega: logo e plantinha do EduPlay, imagem larga
            inteira (sem corte), título e texto. No celular, o sistema pode
            mostrar a imagem só ao expandir a notificação.
          </p>
          <label style={{
            display: "flex", gap: 12, alignItems: "flex-start", marginTop: 14,
            padding: "12px 14px", borderRadius: 12, cursor: "pointer",
            border: `2px solid ${aprovado ? c.accent : c.borda}`, background: c.card2,
          }}>
            <input type="checkbox" checked={aprovado}
              onChange={(e) => setAprovado(e.target.checked)}
              style={{ width: 24, height: 24, marginTop: 1, flexShrink: 0 }} />
            <span style={{ color: c.texto, fontWeight: 800, lineHeight: 1.5, fontSize: "0.92rem" }}>
              Li a prévia e aprovo enviar
              {modoEnvio === "uma" && familiaEscolhida
                ? ` para ${familiaEscolhida.responsavel}`
                : ` para ${destinatarios.length} família(s) que pode(m) receber`}.
            </span>
          </label>
          <Botao c={c} primario disabled={!podeEnviar} onClick={enviarMensagem}
            style={{ width: "100%", minHeight: 56, marginTop: 12, fontSize: "1rem" }}>
            {ocupado === "mensagem"
              ? "Enviando..."
              : bloqueadoUma
                ? `⛔ Não dá para enviar para ${familiaEscolhida.responsavel}`
                : modoEnvio === "uma" && familiaEscolhida
                ? `✉️ Enviar para ${familiaEscolhida.responsavel}`
                : `✉️ Enviar para ${destinatarios.length} família(s)`}
          </Botao>
          {!podeEnviar && ocupado !== "mensagem" && (
            <p aria-live="polite" style={{ color: c.textoSub, fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.55, margin: "8px 0 0" }}>
              Para enviar: {faltasParaEnviar.join("; ")}.
            </p>
          )}
        </Passo>
        </fieldset>
      </section>

      {/* ── 2. Famílias ────────────────────────────────────── */}
      <section id="admin-familias" className="admin-secao" style={secao}>
        <p style={tituloSecao}>👨‍👩‍👧 Famílias e interessados ({dados.total || 0})</p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: "0 0 14px" }}>
          Só você, administrador, vê esta aba. Aqui não aparecem código da
          criança, token nem senha. Toque numa família para ver detalhes e ações.
        </p>
        {dados.contagens && (
          <>
            <div className="admin-contadores">
              {[
                ["interessados", "Interessados do demo", dados.contagens.interessadosDemo],
                ["teste", "Em teste grátis", dados.contagens.emTeste],
                ["pagantes", "Pagantes", dados.contagens.pagantes],
                ["encerrados", "Encerrados/cancelados", dados.contagens.encerrados],
                ["todas", "Total de cadastros", dados.contagens.totalPessoas],
              ].map(([id, nome, valor]) => (
                <button key={id} onClick={() => setFiltro(id)} style={{
                  textAlign: "left", padding: 12, borderRadius: 16, cursor: "pointer", minWidth: 0, overflowWrap: "anywhere",
                  border: `2px solid ${filtro === id ? c.accent : c.borda}`,
                  background: c.card2, color: c.texto, fontFamily: "'Nunito', sans-serif",
                }}>
                  <span style={{ display: "block", fontSize: "1.65rem", fontWeight: 900, lineHeight: 1.1 }}>{valor}</span>
                  <span style={{ display: "block", marginTop: 4, color: c.textoSub, fontSize: "0.8rem", fontWeight: 800, lineHeight: 1.35, overflowWrap: "anywhere" }}>{nome}</span>
                </button>
              ))}
            </div>
            <p style={{ color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55, margin: "0 0 14px" }}>
              Quem fez a simulação/demo e depois se cadastrou conta <strong>uma vez só</strong> no total:
              o interesse do demo fica anexado à família pelo e-mail.
              {dados.contagens.conversaoTestePagante?.denominador > 0 && (
                <> Conversão teste → pagante: <strong>{dados.contagens.conversaoTestePagante.percentual}%</strong>
                {" "}({dados.contagens.conversaoTestePagante.pagantes} de {dados.contagens.conversaoTestePagante.denominador} cadastros que iniciaram o teste).</>
              )}
            </p>
          </>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {FILTROS.map(([id, nome]) => (
            <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)} style={{
              minHeight: 48, padding: "10px 14px", borderRadius: 999, cursor: "pointer",
              border: `2px solid ${filtro === id ? c.accent : c.borda}`,
              background: filtro === id ? c.accent : "transparent",
              color: filtro === id ? "#fff" : c.texto, fontWeight: 900,
              fontFamily: "'Nunito', sans-serif",
            }}>{nome}</button>
          ))}
        </div>
        <input aria-label="Buscar família" placeholder="Buscar responsável, e-mail ou criança"
          value={busca} onChange={(e) => setBusca(e.target.value)} style={input} />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          {familias.length === 0 && <p style={{ color: c.textoSub }}>Nenhum cadastro neste filtro/busca.</p>}
          {familias.map((f) => {
            const estado = estadoRecebimento(f);
            return (
              <details key={f.id} className="admin-familia" style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: 16 }}>
                <summary style={{ cursor: "pointer", color: c.texto, fontWeight: 900, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                  {f.responsavel} · {(f.filhos || []).map((x) => x.nome).join(", ") || "sem criança cadastrada"}
                  <span style={{ display: "block", color: c.textoSub, fontSize: "0.82rem", fontWeight: 800 }}>
                    {f.tipo === "familia"
                      ? cadastroFamiliaTexto(f)
                      : `interesse no demo ${dataCurta(f.interesseDemo?.demoGeradaEm || f.interesseDemo?.criadoEm || f.criadoEm)}`}
                    {f.plano?.trial?.inicio ? ` · teste grátis da família ${dataCurta(f.plano.trial.inicio)} a ${dataCurta(f.plano.trial.fim)}` : ""}
                    {f.tipo === "familia" && f.interesseDemo ? ` · demo ${dataCurta(f.interesseDemo.demoGeradaEm || f.interesseDemo.criadoEm)}` : ""}
                    {" "}· {f.categoria}
                    {f.tipo === "familia" && (
                      <> · mensagens: {f.consentimentoMensagens ? "ligado" : "desligado"} ({f.aparelhosPush || 0} aparelho(s)) {estado.recebe ? "✅" : "⚠️"}</>
                    )}
                    {" "}· toque no nome para o relatório
                  </span>
                  {(f.filhos || []).length > 0 && (
                    <span style={{ display: "block", color: c.textoSub, fontSize: "0.82rem", fontWeight: 800, marginTop: 2 }}>
                      Filhos: {(f.filhos || []).map((filho) =>
                        `${filho.nome} ${entradaFilhoTexto(filho)} · ${acessoFilhoTexto(filho).toLowerCase()}`).join("; ")}
                    </span>
                  )}
                  {(f.alertas || []).map((a) => (
                    <span key={a.tipo + a.texto} style={{
                      display: "inline-block", marginTop: 6, marginRight: 6, padding: "3px 10px",
                      borderRadius: 999, fontSize: "0.78rem", fontWeight: 900,
                      background: a.tipo === "pendente" ? "rgba(220,38,38,.14)" : a.tipo === "renovacao" ? "rgba(245,158,11,.18)" : "rgba(107,114,128,.18)",
                      color: "var(--danger-text)",
                    }}>⚠️ {a.texto}</span>
                  ))}
                </summary>
                <p style={{ margin: "12px 0 0", color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, overflowWrap: "anywhere" }}>
                  {f.email || "sem e-mail"} · {f.tipo === "familia" ? cadastroFamiliaTexto(f) : `interesse no demo ${dataCurta(f.criadoEm)}`} · {f.status === "ativo" ? (f.categoria === "encerrados" ? "conta ativa · plano/teste encerrado" : "conta ativa") : f.status === "inativo" ? "conta desativada" : f.status}
                  {f.tipo === "familia" && (
                    <>
                      <br />Aceitar mensagens do EduPlay: <strong>{f.consentimentoMensagens ? "ligado" : "desligado"}</strong>
                      {f.consentimentoMensagensEm ? ` desde ${dataCurta(f.consentimentoMensagensEm)}` : f.consentimentoMensagens ? " (conta antiga com aparelho registrado)" : ""}
                      {" "}· aparelhos registrados: {f.aparelhosPush || 0}
                      <br />{estado.recebe ? "✅ " : "⚠️ "}{estado.texto}
                    </>
                  )}
                  {f.plano?.trial?.inicio && <><br />Teste grátis da família: início {dataCurta(f.plano.trial.inicio)} · fim {dataCurta(f.plano.trial.fim)}{f.plano.trial.ativo ? ` · dia ${f.plano.trial.diaAtual} de 5 · faltam ${Math.max(0, 6 - f.plano.trial.diaAtual)} dia(s) útil(eis) contando hoje` : " · encerrado"}. Filho adicionado depois não ganha novo teste; usa só o tempo restante da família.</>}
                  {f.plano?.pagante && <> · Pagante {f.plano.metodo === "pix" ? `Pix até ${dataCurta(f.plano.pixExpiraEm)}` : "cartão"}</>}
                  {f.plano?.ajusteCartao && <><br />{f.plano.ajusteCartao.confirmado ? "✅" : "⚠️"} Ajuste do cartão: {f.plano.ajusteCartao.textoAdmin}{f.plano.ajusteCartao.valorAlvo ? ` Valor alvo R$ ${f.plano.ajusteCartao.valorAlvo}/${f.plano.ajusteCartao.periodo === "anual" ? "ano" : "mês"} para ${f.plano.ajusteCartao.qtdFilhosAtivos} filho(s).` : ""}</>}
                  {!f.plano?.pagante && !f.plano?.trial?.ativo && f.tipo === "familia" && <> · Sem plano pago vigente</>}
                </p>
                {f.relatorio && (
                  <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: `1.5px solid ${c.borda}`, color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.6 }}>
                    <strong style={{ color: c.texto }}>Relatório da família</strong><br />
                    {cadastroFamiliaTexto(f)} · {f.relatorio.totalCriancas} criança(s), {f.relatorio.criancasAtivas} ativa(s){f.relatorio.criancasGuardadas ? `, ${f.relatorio.criancasGuardadas} guardada(s)` : ""}<br />
                    {f.relatorio.trialInicio
                      ? <>Teste grátis da família: {dataCurta(f.relatorio.trialInicio)} a {dataCurta(f.relatorio.trialFim)}<br /></>
                      : <>Teste grátis da família: não iniciado/registrado<br /></>}
                    {(f.relatorio.filhos || f.filhos || []).map((filho, i) => (
                      <span key={i}>{filho.nome}: {entradaFilhoTexto(filho)} · {acessoFilhoTexto(filho)}<br /></span>
                    ))}
                    Gasto: {f.relatorio.gastoRegistrado == null ? `sem valor gravado no sistema (${f.relatorio.pagamentosPixRegistrados} pagamento(s) Pix registrado(s))` : dinheiro(f.relatorio.gastoRegistrado)}<br />
                    Uso de IA: {f.relatorio.usoIA.missoesFeitas} missão(ões) feita(s) registrada(s); custo por família não é gravado hoje.
                  </div>
                )}
                {(f.filhos || []).map((filho, i) => (
                  <p key={i} style={{ margin: "8px 0 0", color: c.texto, fontSize: "0.86rem", lineHeight: 1.55 }}>
                    🌱 <strong>{filho.nome}</strong> · {NOMES_SERIE[filho.serie] || filho.serie} · {NOMES_BIM[filho.bimestre] || filho.bimestre}
                    <br /><span style={{ color: c.textoSub }}>
                      {entradaFilhoTexto(filho)} · {acessoFilhoTexto(filho)}
                      <br />
                      Desenvolvimento: {filho.desenvolvimento?.missoes ?? 0} missões · média {filho.desenvolvimento?.media == null ? "sem sessões" : `${filho.desenvolvimento.media}%`}
                      <br />Frequência: {filho.desenvolvimento.diasUso} dia(s) de uso · sequência {filho.desenvolvimento.diasSeguidos || 0} dia(s) · última atividade {dataCurta(filho.desenvolvimento.ultimaAtividade)}
                    </span>
                  </p>
                ))}
                {f.interesseDemo && (
                  <p style={{ margin: "8px 0 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55 }}>
                    Demo: {NOMES_SERIE[f.interesseDemo.serie] || f.interesseDemo.serie} · {NOMES_BIM[f.interesseDemo.bimestre] || f.interesseDemo.bimestre}
                    {" "}· {NOMES_DISC[f.interesseDemo.disciplina] || f.interesseDemo.disciplina} · {dataCurta(f.interesseDemo.demoGeradaEm || f.interesseDemo.criadoEm)}
                    {" "}· novidades: {f.interesseDemo.consentimentoNovidades ? "aceitou" : "não aceitou"}
                  </p>
                )}
                {f.tipo === "familia" && f.status !== "excluido" && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                    <Botao c={c} primario={estado.recebe} onClick={() => mensagemParaFamilia(f)}>
                      {estado.recebe ? "✉️ Enviar mensagem para esta família" : "⚠️ Esta família não recebe — ver motivo"}
                    </Botao>
                    {f.status !== "ativo" && <Botao c={c} disabled={!!ocupado} onClick={() => alterarStatus(f, "ativar")}>Ativar</Botao>}
                    {f.status === "ativo" && <Botao c={c} disabled={!!ocupado} onClick={() => alterarStatus(f, "desativar")}>Desativar</Botao>}
                    <Botao c={c} perigo disabled={!!ocupado} onClick={() => alterarStatus(f, "excluir")}>Excluir</Botao>
                    <Botao c={c} onClick={() => irPara("admin-financeiro")}>
                      Ver pedidos financeiros
                    </Botao>
                  </div>
                )}
              </details>
            );
          })}
        </div>
      </section>

      {/* ── 3. Financeiro ──────────────────────────────────── */}
      <section id="admin-financeiro" className="admin-secao" style={secao}>
        <p style={tituloSecao}>💳 Pedidos de cancelamento e reembolso</p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: 0 }}>
          Pedidos feitos pelos próprios responsáveis no painel deles.
          Você só analisa e decide: aprovar/executar ou recusar. Nada é enviado automaticamente.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 16 }}>
          {(dados.financeiro || []).map((item) => (
            <article key={item.id} style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 14, padding: 14 }}>
              <p style={{ margin: 0, color: c.texto, fontWeight: 900, lineHeight: 1.5 }}>
                {item.tipo === "estorno" ? "Reembolso" : "Cancelamento"} · {item.valor == null ? "valor total do pagamento" : dinheiro(item.valor)} · {item.metodo || "método a conferir"} · {item.status}
              </p>
              <p style={{ margin: "5px 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55, overflowWrap: "anywhere" }}>
                {item.responsavelNome || item.solicitante || "Responsável"} · {item.responsavelEmail} · pediu em {dataCurta(item.criadoEm)} · prazo {dataCurta(item.prazoEm)}
                <br />Motivo: {item.questionario ? "ver o questionário abaixo" : item.motivo}{item.garantia30Dias ? <><br />Alega garantia de 30 dias — conferir condições.</> : null}{item.motivoRecusa ? <><br />Recusa: {item.motivoRecusa}</> : null}
                {item.executadoPor && <><br />Executado por {item.executadoPor} em {dataCurta(item.executadoEm)}</>}
                {item.erro && <><br />Erro: {item.erro}</>}
              </p>
              <RespostasQuestionario questionario={item.questionario} c={c} />
              {["pendente", "falhou"].includes(item.status) && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Botao c={c} perigo disabled={!!ocupado} onClick={() => executarFinanceiro(item)}>Aprovar e executar</Botao>
                  <Botao c={c} disabled={!!ocupado} onClick={() => recusarFinanceiro(item)}>Recusar</Botao>
                </div>
              )}
            </article>
          ))}
          {!(dados.financeiro || []).length && <p style={{ color: c.textoSub }}>Nenhum pedido de cancelamento ou reembolso feito pelos responsáveis.</p>}
        </div>
      </section>

      {/* ── 4. Auditoria ───────────────────────────────────── */}
      <section id="admin-auditoria" className="admin-secao" style={secao}>
        <p style={tituloSecao}>🧾 Auditoria recente</p>
        {(dados.auditoria || []).slice(0, 20).map((item) => (
          <p key={item.id} style={{ margin: "0 0 8px", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55, overflowWrap: "anywhere" }}>
            {dataCurta(item.criadoEm)} · {item.acao} · {item.adminEmail}
            {item.detalhes?.motivo ? ` · ${item.detalhes.motivo}` : ""}
          </p>
        ))}
        {!(dados.auditoria || []).length && <p style={{ color: c.textoSub }}>Nenhuma ação registrada ainda.</p>}
      </section>
    </div>
  );
}
