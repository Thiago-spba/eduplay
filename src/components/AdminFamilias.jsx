import { useEffect, useMemo, useState } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";
import { familiaCorrespondeBusca } from "../utils/buscaFamilias";
import { estadoRecebimento } from "../utils/estadoRecebimento";
import { formatarAuditoriaAdmin } from "../utils/auditoriaAdmin";
import { validarConfirmacaoCritica } from "../utils/adminConfirmacao";
import { avisosCorteAdmin, textoCorte } from "../utils/adminCortes";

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
      color: disabled ? "#374151" : perigo ? "#fff" : primario ? (c.sobreAccent || "#fff") : c.texto,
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
          width: 26, height: 26, borderRadius: "50%", background: c.accent, color: c.sobreAccent || "#fff",
          fontSize: "0.82rem", marginRight: 8, verticalAlign: -6,
        }}>{numero}</span>
        {titulo}
      </p>
      {children}
    </div>
  );
}

// Confirmação crítica dentro da própria tela: prompt()/confirm()
// nativos podem ser suprimidos pelo navegador do aparelho (a ação
// parecia morta). Motivo e palavra digitada (EXCLUIR/RECUSAR/
// EXECUTAR) continuam obrigatórios e o servidor confere de novo.
function DialogoCritico({ dialogo, c, ocupado, onCancelar, onConfirmar }) {
  const [motivo, setMotivo] = useState("");
  const [digitado, setDigitado] = useState("");
  const [erroLocal, setErroLocal] = useState("");
  if (!dialogo) return null;
  const validacao = validarConfirmacaoCritica({
    palavra: dialogo.palavra, digitado, motivo, exigeMotivo: dialogo.exigeMotivo,
  });
  const input = {
    width: "100%", boxSizing: "border-box", minHeight: 48, padding: "11px 13px",
    borderRadius: 12, border: `2px solid ${c.borda}`, background: c.card2,
    color: c.texto, fontFamily: "'Nunito', sans-serif", fontSize: "0.95rem",
  };
  const confirmar = () => {
    if (!validacao.ok) { setErroLocal(validacao.erro); return; }
    onConfirmar({ motivo: motivo.trim(), confirmacao: digitado });
  };
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 200, display: "flex",
      alignItems: "center", justifyContent: "center", padding: 16,
      background: "rgba(0,0,0,.55)", boxSizing: "border-box",
    }}>
      <div role="alertdialog" aria-modal="true"
        aria-labelledby="admin-dialogo-titulo"
        aria-describedby="admin-dialogo-descricao"
        onKeyDown={(e) => { if (e.key === "Escape") onCancelar(); }}
        style={{
          width: "min(480px, 100%)", maxHeight: "calc(100dvh - 32px)",
          overflowY: "auto", background: c.card, color: c.texto,
          border: `2px solid ${c.borda}`, borderRadius: 20, padding: 20,
          boxSizing: "border-box", fontFamily: "'Nunito', sans-serif",
        }}>
        <p id="admin-dialogo-titulo" style={{ margin: 0, fontWeight: 900, fontSize: "1.05rem", lineHeight: 1.4 }}>
          {dialogo.titulo}
        </p>
        <p id="admin-dialogo-descricao" style={{ margin: "8px 0 0", color: c.textoSub, lineHeight: 1.55, fontSize: "0.9rem" }}>
          {dialogo.descricao}
        </p>
        {dialogo.exigeMotivo && (
          <label style={{ display: "block", marginTop: 14, fontSize: "0.85rem", fontWeight: 900, color: c.textoSub }}>
            Motivo (fica registrado na auditoria)
            <textarea autoFocus value={motivo} rows={3} maxLength={500}
              aria-label="Motivo para registrar na auditoria"
              onChange={(e) => { setMotivo(e.target.value); setErroLocal(""); }}
              style={{ ...input, marginTop: 6, resize: "vertical" }} />
          </label>
        )}
        {dialogo.palavra && (
          <label style={{ display: "block", marginTop: 14, fontSize: "0.85rem", fontWeight: 900, color: c.textoSub }}>
            Digite {dialogo.palavra} para confirmar
            <input autoFocus={!dialogo.exigeMotivo} value={digitado}
              autoComplete="off" autoCapitalize="characters" spellCheck={false}
              aria-label={`Digite ${dialogo.palavra} para confirmar`}
              onChange={(e) => { setDigitado(e.target.value); setErroLocal(""); }}
              style={{ ...input, marginTop: 6 }} />
          </label>
        )}
        {(erroLocal || (!validacao.ok && (motivo || digitado))) && (
          <p role="alert" style={{ margin: "10px 0 0", color: "var(--danger-text)", fontWeight: 800, lineHeight: 1.5, fontSize: "0.88rem" }}>
            {erroLocal || validacao.erro}
          </p>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18 }}>
          <Botao c={c} onClick={onCancelar} style={{ flex: "1 1 140px" }}>
            Voltar, não fazer
          </Botao>
          <Botao c={c} perigo={dialogo.perigo} primario={!dialogo.perigo}
            disabled={ocupado || !validacao.ok} onClick={confirmar}
            style={{ flex: "1 1 160px" }}>
            {ocupado ? "Fazendo..." : dialogo.rotuloConfirmar}
          </Botao>
        </div>
      </div>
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
  const [modoEnvio, setModoEnvio] = useState("todos"); // todos|teste|pagantes|pendentes|uma|varias
  const [familiaId, setFamiliaId] = useState("");
  const [familiasSelecionadas, setFamiliasSelecionadas] = useState([]);
  const [buscaMensagem, setBuscaMensagem] = useState("");
  const [limiteEnvio, setLimiteEnvio] = useState("");
  const [quandoEnviar, setQuandoEnviar] = useState("agora"); // agora|programar
  const [agendadoPara, setAgendadoPara] = useState("");
  const [modoTeste, setModoTeste] = useState(false);
  const [temaId, setTemaId] = useState("habito-diario");
  const [fraseId, setFraseId] = useState("");
  const [chaveEnvio, setChaveEnvio] = useState(() =>
    `envio-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
  const [cardId, setCardId] = useState("boas-vindas");
  const [origemTexto, setOrigemTexto] = useState("escrever"); // "escrever" | "ia"
  const [titulo, setTitulo] = useState("Uma mensagem do EduPlay 🌱");
  const [corpo, setCorpo] = useState("");
  const [objetivoIA, setObjetivoIA] = useState("");
  const [rascunhos, setRascunhos] = useState([]);
  const [rascunhoEscolhido, setRascunhoEscolhido] = useState(-1);
  const [aprovado, setAprovado] = useState(false);
  const [resultadosMensagem, setResultadosMensagem] = useState([]);
  const [confirmarCancelamentoId, setConfirmarCancelamentoId] = useState("");
  const [dialogo, setDialogo] = useState(null);
  const [limiteMensagensVisiveis, setLimiteMensagensVisiveis] = useState(20);
  const [limiteAuditoriaVisivel, setLimiteAuditoriaVisivel] = useState(20);
  const [limiteFinanceiroVisivel, setLimiteFinanceiroVisivel] = useState(20);
  const [limiteFamiliasVisiveis, setLimiteFamiliasVisiveis] = useState(50);
  const [limiteSelecaoVisivel, setLimiteSelecaoVisivel] = useState(100);
  const [limiteResultadosVisiveis, setLimiteResultadosVisiveis] = useState(20);

  const chamar = async (nome, payload = {}) => {
    const fn = httpsCallable(getFunctions(undefined, "us-central1"), nome);
    return (await fn(payload)).data;
  };
  const carregar = async () => {
    setErro("");
    // Recarregar muda contagens/público: aprovação anterior não vale
    // para os dados novos — conferir a prévia de novo.
    setAprovado(false);
    try {
      const resp = await chamar("listarFamiliasAdmin", { limite: 500 });
      setDados(resp);
    } catch {
      setErro("Não foi possível carregar/atualizar as famílias. Confira a conexão e toque em Atualizar. Se já havia dados na tela, eles continuam abaixo, mas podem estar desatualizados.");
      setDados((anteriores) => anteriores || { familias: [], cards: [], financeiro: [], auditoria: [], mensagens: [] });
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
  const escolhidasMensagem = modoTeste
    ? todasFamilias.filter((f) => f.id === dados?.adminFamiliaId)
    : modoEnvio === "uma"
    ? (familiaEscolhida ? [familiaEscolhida] : [])
    : modoEnvio === "varias"
    ? todasFamilias.filter((f) => familiasSelecionadas.includes(f.id))
    : todasFamilias.filter(noGrupo);
  const limiteNumero = limiteEnvio === "" ? null : Number(limiteEnvio);
  const avaliadas = escolhidasMensagem.map((f) => ({ familia: f, ...estadoRecebimento(f) }));
  const destinatarios = avaliadas.filter((a) => a.recebe);
  const naoDestinatarios = avaliadas.filter((a) => !a.recebe);
  const quantidadePrevia = modoTeste ? Math.min(1, destinatarios.length)
    : limiteNumero ? Math.min(destinatarios.length, limiteNumero)
    : destinatarios.length;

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
  if (!modoTeste && modoEnvio === "uma" && !familiaEscolhida) faltasParaEnviar.push("escolha a família no passo 1");
  if (!modoTeste && modoEnvio === "varias" && !familiasSelecionadas.length) faltasParaEnviar.push("marque pelo menos uma família no passo 1");
  if (limiteEnvio !== "" && (!Number.isInteger(limiteNumero) || limiteNumero < 1)) faltasParaEnviar.push("informe uma quantidade válida no passo 1");
  if (quandoEnviar === "programar" && (!agendadoPara || Number.isNaN(new Date(agendadoPara).getTime()) || new Date(agendadoPara) <= new Date())) faltasParaEnviar.push("escolha uma data e hora futuras no passo 1");
  if (origemTexto === "tema" && !temaId) faltasParaEnviar.push("escolha o tema no passo 2");
  if (origemTexto === "frase" && !fraseId) faltasParaEnviar.push("escolha a frase pronta no passo 2");
  if (escolhidasMensagem.length && !destinatarios.length) {
    faltasParaEnviar.push(modoEnvio === "uma"
      ? "esta família não pode receber agora (motivo no passo 1)"
      : "nenhuma família pode receber agora (motivos no passo 1)");
  }
  if (!titulo.trim()) faltasParaEnviar.push("escreva o título no passo 2");
  if (origemTexto !== "tema" && corpo.trim().length < 10) faltasParaEnviar.push("escreva a mensagem com pelo menos 10 letras no passo 2");
  if (!aprovado) faltasParaEnviar.push("marque “Li a prévia e aprovo enviar” no passo 3");
  const podeEnviar = faltasParaEnviar.length === 0 && ocupado !== "mensagem";
  const familiaPropria = todasFamilias.find((f) => f.id === dados?.adminFamiliaId) || null;
  const bloqueadoUma = modoEnvio === "uma" && familiaEscolhida && !avaliadas[0]?.recebe;
  const semDestinatario = escolhidasMensagem.length > 0 && destinatarios.length === 0;

  const alterarStatus = (familia, acao) => {
    setErro(""); setAviso("");
    setDialogo({
      tipo: "status", familia, acao,
      titulo: acao === "excluir" ? `Excluir ${familia.responsavel}?`
        : acao === "ativar" ? `Ativar ${familia.responsavel}?`
        : `Desativar ${familia.responsavel}?`,
      descricao: acao === "excluir"
        ? "Exclusão apaga dados pessoais/pedagógicos e cancela a assinatura. Informe o motivo e digite EXCLUIR para confirmar."
        : acao === "ativar"
        ? "A família volta a ter acesso conforme o plano/teste dela."
        : "A família perde o acesso até ser ativada de novo. Informe o motivo para a auditoria.",
      exigeMotivo: acao !== "ativar",
      palavra: acao === "excluir" ? "EXCLUIR" : "",
      perigo: acao !== "ativar",
      rotuloConfirmar: acao === "excluir" ? "Excluir família"
        : acao === "ativar" ? "Ativar família" : "Desativar família",
    });
  };
  const executarAlterarStatus = async (familia, acao, motivo, confirmacao) => {
    setOcupado(familia.id + acao); setErro(""); setAviso("");
    try {
      await chamar("alterarStatusFamiliaAdmin", { familiaId: familia.id, acao, motivo, confirmacao });
      setDialogo(null);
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
        origemTexto, temaId: origemTexto === "tema" ? temaId : null,
        fraseId: origemTexto === "frase" ? fraseId : null,
        limite: modoTeste ? 1 : limiteNumero,
        agendadoPara: quandoEnviar === "programar"
          ? new Date(agendadoPara).toISOString() : null,
        chaveEnvio, modoTeste,
        ...(modoTeste
          ? { familiaIds: [dados.adminFamiliaId] }
          : modoEnvio === "uma" || modoEnvio === "varias"
          ? { familiaIds: escolhidasMensagem.map((f) => f.id) }
          : { filtro: modoEnvio === "todos" ? "todas" : modoEnvio }),
      });
      const resultados = resp.resultados || [];
      setResultadosMensagem(resultados);
      const job = resp.job || {};
      const contadores = job.contadores || {};
      if (job.status === "aguardando" && quandoEnviar === "programar") {
        setAviso("Mensagem programada. Ela ainda não foi enviada e pode ser cancelada no histórico abaixo.");
      } else if (job.status === "concluida") {
        setAviso(`Pronto: ${contadores.celular || 0} família(s) receberam no celular e ${contadores.caixaPainel || 0} ficaram na caixa de mensagens do painel${contadores.pushFalhas ? `; ${contadores.pushFalhas} família(s) não receberam a notificação no celular, mas a mensagem ficou na caixa do painel` : ""}${contadores.falhas ? `; ${contadores.falhas} família(s) sem entrega` : ""}.`);
      } else {
        setAviso(`Envio em andamento em lotes: ${contadores.processadas || 0} família(s) processada(s) até agora. Você pode acompanhar ou cancelar o restante no histórico abaixo.`);
      }
      setAprovado(false);
      setChaveEnvio(`envio-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
      await carregar();
    } catch (e) {
      setErro(e?.message || "Não foi possível enviar a mensagem. Confira a conexão e tente de novo.");
    } finally { setOcupado(""); }
  };

  const cancelarMensagem = async (job) => {
    // Confirmação dentro da própria tela: diálogo nativo pode não
    // aparecer no navegador do aparelho e o cancelamento parecia morto.
    if (confirmarCancelamentoId !== job.id) {
      setConfirmarCancelamentoId(job.id);
      setErro(""); setAviso("Confira a mensagem abaixo e toque em “Confirmar cancelamento”. O que já foi entregue não pode ser recolhido; o restante da fila para.");
      return;
    }
    setConfirmarCancelamentoId("");
    setOcupado(`cancelar-${job.id}`); setErro(""); setAviso("");
    try {
      const resp = await chamar("cancelarMensagemManualAdmin", { mensagemId: job.id });
      setAviso(resp.job?.status === "cancelando"
        ? "Cancelamento pedido: o lote atual termina e o restante da fila para."
        : "Mensagem cancelada. Ela não será enviada para o restante da fila.");
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível cancelar esta mensagem."); }
    finally { setOcupado(""); }
  };

  const controlarIncentivo = async (payload, textoSucesso) => {
    setOcupado("incentivo"); setErro(""); setAviso("");
    try {
      await chamar("controlarIncentivoAutomaticoAdmin", payload);
      setAviso(textoSucesso);
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível alterar as mensagens automáticas."); }
    finally { setOcupado(""); }
  };

  const enviarIncentivoTeste = async () => {
    setOcupado("incentivo-teste"); setErro(""); setAviso("");
    try {
      const resp = await chamar("enviarIncentivoTesteAdmin", { avancarRotacao: false });
      setAviso(resp.ok
        ? `Teste enviado só para você (${resp.aparelhos} aparelho(s))${resp.guardadoPainel ? " e guardado na caixa de mensagens do painel" : ""}: “${resp.titulo}”. A rotação real não avançou.`
        : "O teste não foi aceito em nenhum aparelho. Confira a chavinha e tente de novo.");
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível enviar o incentivo de teste."); }
    finally { setOcupado(""); }
  };

  const recusarFinanceiro = (item) => {
    setErro(""); setAviso("");
    setDialogo({
      tipo: "recusar", item,
      titulo: `Recusar o pedido de ${item.responsavelEmail || item.familiaId}?`,
      descricao: "Informe o motivo da recusa (fica na auditoria) e digite RECUSAR para confirmar.",
      exigeMotivo: true, palavra: "RECUSAR", perigo: true,
      rotuloConfirmar: "Recusar pedido",
    });
  };
  const executarRecusaFinanceira = async (item, motivoRecusa, confirmacao) => {
    setOcupado(item.id); setErro(""); setAviso("");
    try {
      await chamar("recusarSolicitacaoFinanceiraAdmin", { id: item.id, motivoRecusa: motivoRecusa.trim(), confirmacao });
      setDialogo(null);
      setAviso("Pedido recusado e registrado na auditoria.");
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível recusar o pedido."); }
    finally { setOcupado(""); }
  };

  const executarFinanceiro = (item) => {
    setErro(""); setAviso("");
    setDialogo({
      tipo: "executar", item,
      titulo: `Executar ${item.tipo} de ${dinheiro(item.valor)}?`,
      descricao: `Pedido de ${item.responsavelEmail || item.familiaId}. Esta ação mexe com dinheiro/assinatura de verdade. Digite EXECUTAR para confirmar.`,
      exigeMotivo: false, palavra: "EXECUTAR", perigo: true,
      rotuloConfirmar: "Aprovar e executar",
    });
  };
  const executarFinanceiroConfirmado = async (item, confirmacao) => {
    setOcupado(item.id); setErro(""); setAviso("");
    try {
      await chamar("executarSolicitacaoFinanceiraAdmin", { id: item.id, confirmacao });
      setDialogo(null);
      setAviso("Ação financeira executada e registrada na auditoria.");
      await carregar();
    } catch (e) { setErro(e?.message || "A ação financeira falhou e ficou registrada."); await carregar(); }
    finally { setOcupado(""); }
  };

  const confirmarDialogo = async ({ motivo, confirmacao }) => {
    if (!dialogo) return;
    if (dialogo.tipo === "status") {
      await executarAlterarStatus(dialogo.familia, dialogo.acao, motivo, confirmacao);
    } else if (dialogo.tipo === "recusar") {
      await executarRecusaFinanceira(dialogo.item, motivo, confirmacao);
    } else if (dialogo.tipo === "executar") {
      await executarFinanceiroConfirmado(dialogo.item, confirmacao);
    } else if (dialogo.tipo === "cancelarLembretes") {
      setDialogo(null);
      await controlarIncentivo({ cancelarLembretesPendentes: true },
        "Lembretes automáticos pendentes cancelados.");
    }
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
  const irPara = (id) => document.getElementById(id)?.scrollIntoView({
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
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
      {(dados.errosParciais || []).map((texto) => (
        <p key={texto} role="alert" style={{ margin: 0, color: "var(--danger-text)", fontWeight: 800, lineHeight: 1.55 }}>
          ⚠️ {texto}
        </p>
      ))}
      {avisosCorteAdmin(dados).map((texto) => (
        <p key={texto} role="status" style={{
          margin: 0, padding: "12px 14px", borderRadius: 12, lineHeight: 1.55,
          border: `2px solid ${c.aviso || "#92400E"}`, color: c.texto,
          background: c.card2, fontWeight: 700, fontSize: "0.88rem",
        }}>{texto}</p>
      ))}
      <DialogoCritico dialogo={dialogo} c={c} ocupado={!!ocupado}
        onCancelar={() => setDialogo(null)} onConfirmar={confirmarDialogo} />

      {/* ── 1. Enviar mensagem ─────────────────────────────── */}
      <section id="admin-mensagem" className="admin-secao" style={secao}>
        <p style={tituloSecao}>✉️ Enviar mensagem</p>
        <p style={{ color: c.textoSub, fontSize: "0.88rem", lineHeight: 1.55, margin: 0 }}>
          Simples em 3 passos: 1) para quem, quantas famílias e quando;
          2) tema automático, frase pronta, sua mensagem ou IA só se você
          pedir; 3) conferir e enviar ou programar. Quem ativou os avisos
          recebe no celular; quem não ativou vê na caixa do painel.
        </p>
        {dados.pushServidorAtivado === false && (
          <p role="alert" style={{ color: "var(--danger-text)", fontWeight: 900, lineHeight: 1.55, margin: "12px 0 0" }}>
            ⚠️ O envio de mensagens está desligado no servidor (config/push).
            Nenhuma mensagem sai até ligar lá.
          </p>
        )}

        <div style={{ marginTop: 16, padding: 14, borderRadius: 14, border: `1.5px solid ${c.borda}`, background: c.card2 }}>
          <p style={{ margin: 0, color: c.texto, fontWeight: 900 }}>
            Mensagens automáticas de incentivo: {dados.incentivoAutomaticoPausado ? "pausadas" : "ligadas"}
          </p>
          <p style={{ margin: "6px 0 0", color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
            Quarta às 20h e sexta às 16h, com frases prontas de incentivo
            ao responsável, sem repetir até acabar o ciclo. Premiação, Pix
            e cartão não entram nessa rotação.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <Botao c={c} disabled={ocupado === "incentivo"} onClick={() => controlarIncentivo(
              { pausado: !dados.incentivoAutomaticoPausado },
              dados.incentivoAutomaticoPausado
                ? "Mensagens automáticas de incentivo retomadas."
                : "Mensagens automáticas de incentivo pausadas. Nenhum novo disparo sai enquanto estiver pausado.")}>
              {dados.incentivoAutomaticoPausado ? "Retomar automáticas" : "Pausar automáticas"}
            </Botao>
            <Botao c={c} disabled={ocupado === "incentivo"} onClick={() => setDialogo({
              tipo: "cancelarLembretes",
              titulo: "Cancelar os lembretes automáticos pendentes?",
              descricao: "O que já chegou no celular não pode ser recolhido. Só os lembretes que ainda estão pendentes são cancelados.",
              exigeMotivo: false, palavra: "", perigo: true,
              rotuloConfirmar: "Cancelar lembretes pendentes",
            })}>
              Cancelar lembretes pendentes
            </Botao>
            <Botao c={c} primario disabled={ocupado === "incentivo-teste"} onClick={enviarIncentivoTeste}>
              {ocupado === "incentivo-teste" ? "Enviando teste..." : "Enviar incentivo de teste só para mim"}
            </Botao>
          </div>
        </div>

        <Passo numero={1} titulo="Para quem, quantas famílias e quando?" c={c}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="group" aria-label="Quem vai receber">
            {[["todos", "Todos"], ["teste", "Em teste"], ["pagantes", "Pagantes"], ["pendentes", "Pendentes"], ["uma", "Uma família"], ["varias", "Várias famílias"]].map(([id, nome]) => (
              <button key={id} aria-pressed={modoEnvio === id}
                onClick={() => { setModoEnvio(id); setAprovado(false); }}
                style={{
                  flex: "1 1 140px", minHeight: 52, padding: "12px", borderRadius: 12, cursor: "pointer",
                  border: `2px solid ${modoEnvio === id ? c.accent : c.borda}`,
                  background: modoEnvio === id ? c.accent : "transparent",
                  color: modoEnvio === id ? (c.sobreAccent || "#fff") : c.texto, fontWeight: 900,
                  fontFamily: "'Nunito', sans-serif", fontSize: "0.95rem",
                }}>{nome}</button>
            ))}
          </div>
          <label style={{ display: "flex", gap: 12, alignItems: "flex-start", marginTop: 12, padding: "12px 14px", borderRadius: 12, cursor: "pointer", border: `2px solid ${modoTeste ? c.accent : c.borda}`, background: c.card2 }}>
            <input type="checkbox" checked={modoTeste}
              onChange={(e) => { setModoTeste(e.target.checked); setAprovado(false); }}
              style={{ width: 24, height: 24, marginTop: 1, flexShrink: 0 }} />
            <span style={{ color: c.texto, fontWeight: 800, lineHeight: 1.5, fontSize: "0.92rem" }}>
              Modo teste seguro: enviar só para a minha família
              <span style={{ display: "block", color: c.textoSub, fontWeight: 700 }}>
                O servidor trava em 1 família, a sua. Não vira envio para todos.
              </span>
            </span>
          </label>
          {bloqueadoUma && !modoTeste && (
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
          {!modoTeste && modoEnvio === "varias" && (
            <div style={{ marginTop: 12 }}>
              <label style={rotulo}>
                Buscar família para marcar
                <input value={buscaMensagem} aria-label="Buscar família para marcar"
                  onChange={(e) => setBuscaMensagem(e.target.value)}
                  placeholder="Nome do responsável ou da criança"
                  style={{ ...input, marginTop: 6 }} />
              </label>
              <p style={{ color: c.textoSub, fontSize: "0.86rem", fontWeight: 800, margin: "8px 0" }}>
                {familiasSelecionadas.length} família(s) marcada(s)
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 320, overflowY: "auto" }}>
                {todasFamilias
                  .filter((f) => familiaCorrespondeBusca(f, buscaMensagem, {
                    series: NOMES_SERIE, bimestres: NOMES_BIM, disciplinas: NOMES_DISC,
                  }))
                  .slice(0, limiteSelecaoVisivel)
                  .map((f) => {
                    const marcada = familiasSelecionadas.includes(f.id);
                    const estado = estadoRecebimento(f);
                    return (
                      <label key={f.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", borderRadius: 12, cursor: "pointer", border: `1.5px solid ${marcada ? c.accent : c.borda}`, background: c.card2 }}>
                        <input type="checkbox" checked={marcada}
                          onChange={(e) => {
                            setFamiliasSelecionadas((atuais) => e.target.checked
                              ? [...new Set([...atuais, f.id])].slice(0, 1000)
                              : atuais.filter((id) => id !== f.id));
                            setAprovado(false);
                          }}
                          style={{ width: 22, height: 22, marginTop: 1, flexShrink: 0 }} />
                        <span style={{ color: c.texto, fontWeight: 800, lineHeight: 1.45 }}>
                          {f.responsavel}
                          {(f.filhos || []).length ? ` · ${(f.filhos || []).map((x) => x.nome).join(", ")}` : ""}
                          <span style={{ display: "block", color: c.textoSub, fontSize: "0.82rem" }}>
                            {estado.recebe ? "✅ " : "⚠️ "}{estado.texto}
                          </span>
                        </span>
                      </label>
                    );
                  })}
              </div>
              {(() => {
                const encontradas = todasFamilias.filter((f) => familiaCorrespondeBusca(f, buscaMensagem, {
                  series: NOMES_SERIE, bimestres: NOMES_BIM, disciplinas: NOMES_DISC,
                })).length;
                const corte = textoCorte({ mostradas: Math.min(limiteSelecaoVisivel, encontradas), total: encontradas, rotulo: "famílias encontradas nesta busca" });
                return corte ? (
                  <div style={{ marginTop: 10 }}>
                    <p role="status" style={{ color: c.textoSub, fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.55, margin: "0 0 8px" }}>
                      {corte} Refine a busca ou toque em mostrar mais.
                    </p>
                    <Botao c={c} onClick={() => setLimiteSelecaoVisivel((v) => v + 100)}>
                      Mostrar mais famílias na seleção
                    </Botao>
                  </div>
                ) : null;
              })()}
              {familiasSelecionadas.length > 0 && (
                <Botao c={c} onClick={() => { setFamiliasSelecionadas([]); setAprovado(false); }}
                  style={{ marginTop: 10 }}>
                  Limpar seleção
                </Botao>
              )}
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(220px,100%),1fr))", gap: 12, marginTop: 12 }}>
            <label style={rotulo}>
              Quantidade máxima de famílias
              <select aria-label="Quantidade máxima de famílias" value={limiteEnvio}
                disabled={modoTeste}
                onChange={(e) => { setLimiteEnvio(e.target.value); setAprovado(false); }}
                style={{ ...input, marginTop: 6 }}>
                <option value="">Todas as escolhidas</option>
                {[10, 50, 100, 200, 500, 1000].map((n) => (
                  <option key={n} value={n}>Até {n} famílias</option>
                ))}
              </select>
            </label>
            <label style={rotulo}>
              Quando enviar
              <select aria-label="Quando enviar" value={quandoEnviar}
                onChange={(e) => { setQuandoEnviar(e.target.value); setAprovado(false); }}
                style={{ ...input, marginTop: 6 }}>
                <option value="agora">Enviar agora, em lotes</option>
                <option value="programar">Programar para depois</option>
              </select>
            </label>
            {quandoEnviar === "programar" && (
              <label style={rotulo}>
                Data e hora do envio
                <input type="datetime-local" aria-label="Data e hora do envio"
                  value={agendadoPara}
                  onChange={(e) => { setAgendadoPara(e.target.value); setAprovado(false); }}
                  style={{ ...input, marginTop: 6 }} />
              </label>
            )}
          </div>
          <div aria-live="polite" style={{
            marginTop: 12, padding: "12px 14px", borderRadius: 12,
            border: `1.5px solid ${c.borda}`, background: c.card2,
            color: c.texto, fontSize: "0.88rem", lineHeight: 1.55,
          }}>
            {modoTeste && (
              <><strong>Teste seguro:</strong> só a sua família recebe, no máximo 1 família. Nenhum outro usuário entra.</>
            )}
            {!modoTeste && modoEnvio === "uma" && !familiaEscolhida && (
              <>Nenhuma família escolhida ainda. Toque na lista acima e escolha quem vai receber.</>
            )}
            {!modoTeste && modoEnvio === "uma" && familiaEscolhida && (
              <>
                <strong>{familiaEscolhida.responsavel}</strong>
                {(familiaEscolhida.filhos || []).length > 0 && (
                  <> · {(familiaEscolhida.filhos || []).map((x) => x.nome).join(", ")}</>
                )}
                <br />Chavinha: <strong>{familiaEscolhida.consentimentoMensagens ? "ligada" : "desligada"}</strong>
                {" "}· aparelhos registrados: {familiaEscolhida.aparelhosPush || 0} (a confirmar no envio; registro antigo pode ser recusado e removido)
                <br />{avaliadas[0]?.recebe ? "✅ " : "⚠️ "}{avaliadas[0]?.texto}
              </>
            )}
            {!modoTeste && modoEnvio !== "uma" && (
              <>
                <strong>{quantidadePrevia} família(s) entra(m) neste envio</strong>
                {limiteNumero && destinatarios.length > limiteNumero
                  ? <> pelo limite escolhido</> : null}
                {naoDestinatarios.length > 0 && <> · {naoDestinatarios.length} não recebe(m) (conta desativada/excluída)</>}.
                <br />O servidor confere de novo na hora de enviar e processa em lotes.
              </>
            )}
          </div>
        </Passo>

        <fieldset disabled={semDestinatario} aria-disabled={semDestinatario}
          style={{ border: "none", margin: 0, padding: 0, minWidth: 0, opacity: semDestinatario ? 0.45 : 1 }}>
        <Passo numero={2} titulo="Mensagem" c={c}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }} role="group" aria-label="Como criar o texto">
            {[["tema", "🌱 Tema automático"], ["frase", "💬 Frase pronta"], ["escrever", "✍️ Eu escrevo"], ["ia", "🤖 IA só se eu pedir"]].map(([id, nome]) => (
              <button key={id} aria-pressed={origemTexto === id}
                onClick={() => { setOrigemTexto(id); setAprovado(false); }}
                style={{
                  flex: "1 1 140px", minHeight: 52, padding: "12px", borderRadius: 12, cursor: "pointer",
                  border: `2px solid ${origemTexto === id ? c.accent : c.borda}`,
                  background: origemTexto === id ? c.accent : "transparent",
                  color: origemTexto === id ? (c.sobreAccent || "#fff") : c.texto, fontWeight: 900,
                  fontFamily: "'Nunito', sans-serif", fontSize: "0.95rem",
                }}>{nome}</button>
            ))}
          </div>
          {origemTexto === "tema" && (
            <div style={{ marginBottom: 12 }}>
              <label style={rotulo}>
                Tema de incentivo para o responsável
                <select aria-label="Tema de incentivo" value={temaId}
                  onChange={(e) => { setTemaId(e.target.value); setAprovado(false); }}
                  style={{ ...input, marginTop: 6 }}>
                  {(dados.temasIncentivo || []).map((tema) => (
                    <option key={tema.id} value={tema.id}>{tema.nome}</option>
                  ))}
                </select>
              </label>
              <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: "8px 0 0" }}>
                Cada família recebe a próxima frase desse tema, sem repetir
                até acabar o ciclo. Só entram nome e progresso reais.
                Premiação, Pix e cartão não entram neste tema.
              </p>
            </div>
          )}
          {origemTexto === "frase" && (
            <div style={{ marginBottom: 12 }}>
              <label style={rotulo}>
                Escolha uma frase pronta
                <select aria-label="Frase pronta" value={fraseId}
                  onChange={(e) => {
                    const frase = (dados.frasesIncentivo || []).find((f) => f.id === e.target.value);
                    setFraseId(e.target.value);
                    if (frase) { setTitulo(frase.title); setCorpo(frase.body); }
                    setAprovado(false);
                  }}
                  style={{ ...input, marginTop: 6 }}>
                  <option value="">— tocar para escolher —</option>
                  {(dados.temasIncentivo || []).map((tema) => (
                    <optgroup key={tema.id} label={tema.nome}>
                      {(dados.frasesIncentivo || []).filter((f) => f.tema === tema.id).map((frase) => (
                        <option key={frase.id} value={frase.id}>{frase.title}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: "8px 0 0" }}>
                A frase entra no título e no texto abaixo. Você pode editar
                antes de aprovar. {"{nome}"} vira o nome real da criança;
                com vários filhos, vira “seus filhos”.
              </p>
            </div>
          )}
          {origemTexto === "ia" && (
            <div style={{ marginBottom: 12 }}>
              <label style={rotulo}>
                Tema: a IA gera uma mensagem bem feita, com o card do EduPlay. Você pode editar depois.
                <input value={objetivoIA} aria-label="Objetivo da mensagem para a IA" onChange={(e) => { setObjetivoIA(e.target.value); setAprovado(false); }}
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
            Card (imagem) que vai junto
            <select aria-label="Card que vai junto da mensagem" value={cardId}
              onChange={(e) => { setCardId(e.target.value); setAprovado(false); }}
              style={{ ...input, marginTop: 6 }}>
              {(dados.cards || []).map((card) => (
                <option key={card.id} value={card.id}>{card.nome}</option>
              ))}
            </select>
          </label>
          <label style={{ ...rotulo, marginTop: 12 }}>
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
          {origemTexto !== "tema" && (
            <p style={{ color: c.textoSub, fontSize: "0.82rem", lineHeight: 1.55, margin: "8px 0 0" }}>
              Personalizar com dados reais: use {"{nomeResponsavel}"},
              {" "}{"{nomeCrianca}"}, {"{nomesCriancas}"},
              {" "}{"{missoesSemana}"} e {"{diasSemana}"}. O servidor troca
              pelos dados de cada família; nada é inventado.
            </p>
          )}
        </Passo>

        <Passo numero={3} titulo="Confira e envie ou programe" c={c}>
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
                {origemTexto === "tema"
                  ? "Frase de incentivo do tema escolhido"
                  : titulo.trim() || "Título da mensagem"}
              </p>
              <p style={{ margin: "6px 0 0", color: c.textoSub, lineHeight: 1.55 }}>
                {origemTexto === "tema"
                  ? "Cada família recebe a próxima frase do tema, com nome e progresso reais da semana, sem repetir até acabar o ciclo."
                  : corpo.trim() || "A mensagem aparece aqui antes do envio."}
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
              Li a prévia e aprovo {quandoEnviar === "programar" ? "programar" : "enviar"}
              {modoTeste
                ? " só para a minha família, em modo teste"
                : modoEnvio === "uma" && familiaEscolhida
                ? ` para ${familiaEscolhida.responsavel}`
                : ` para até ${quantidadePrevia} família(s) que pode(m) receber`}.
            </span>
          </label>
          <Botao c={c} primario disabled={!podeEnviar} onClick={enviarMensagem}
            style={{ width: "100%", minHeight: 56, marginTop: 12, fontSize: "1rem" }}>
            {ocupado === "mensagem"
              ? "Preparando o envio em lotes..."
              : bloqueadoUma && !modoTeste
                ? `⛔ Não dá para enviar para ${familiaEscolhida.responsavel}`
                : quandoEnviar === "programar"
                ? `🕘 Programar para ${quantidadePrevia} família(s)`
                : modoTeste
                ? "🧪 Enviar teste só para a minha família"
                : modoEnvio === "uma" && familiaEscolhida
                ? `✉️ Enviar para ${familiaEscolhida.responsavel}`
                : `✉️ Enviar para ${quantidadePrevia} família(s)`}
          </Botao>
          {!podeEnviar && ocupado !== "mensagem" && (
            <p aria-live="polite" style={{ color: c.textoSub, fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.55, margin: "8px 0 0" }}>
              Para enviar: {faltasParaEnviar.join("; ")}.
            </p>
          )}
        </Passo>
        </fieldset>
        {resultadosMensagem.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <p style={{ color: c.texto, fontWeight: 900, margin: "0 0 8px" }}>
              Resultado por família neste lote ({resultadosMensagem.length})
            </p>
            {resultadosMensagem.slice(0, limiteResultadosVisiveis).map((r, i) => {
              const entregue = ["enviado", "guardado_painel", "parcial_firebase"].includes(r.status);
              const rotuloStatus = {
                enviado: "recebeu no celular",
                guardado_painel: "guardada na caixa do painel",
                parcial_firebase: "parte dos aparelhos recebeu; mensagem na caixa do painel",
                ignorado: "não entrou neste envio",
                falhou: "sem entrega",
              }[r.status] || r.status || "sem status";
              return (
                <p key={r.familiaId || i} style={{
                  margin: "0 0 6px", color: entregue ? c.textoSub : "var(--danger-text)",
                  fontSize: "0.86rem", lineHeight: 1.55, overflowWrap: "anywhere",
                }}>
                  {entregue ? "✅" : "⚠️"} {r.responsavel || r.familiaId || "Família"}: {rotuloStatus}
                  {r.motivoTexto ? ` — ${r.motivoTexto}` : ""}
                </p>
              );
            })}
            {resultadosMensagem.length > limiteResultadosVisiveis && (
              <Botao c={c} onClick={() => setLimiteResultadosVisiveis((v) => v + 20)}>
                Mostrar mais resultados ({resultadosMensagem.length - limiteResultadosVisiveis} restantes)
              </Botao>
            )}
          </div>
        )}
      </section>

      <section aria-label="Histórico de mensagens" className="admin-secao" style={secao}>
        <p style={tituloSecao}>🕘 Mensagens programadas e enviadas</p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: 0 }}>
          Envios grandes andam em lotes. Você pode cancelar o que ainda
          não foi processado; push já entregue não pode ser recolhido.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 14 }}>
          {(dados.mensagens || []).slice(0, limiteMensagensVisiveis).map((job) => {
            const contadores = job.contadores || {};
            const statusTexto = {
              aguardando: job.agendadoPara && new Date(job.agendadoPara) > new Date()
                ? `Programada para ${new Date(job.agendadoPara).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`
                : "Na fila, aguardando o próximo lote",
              processando: "Enviando em lotes agora",
              cancelando: "Cancelando o restante da fila",
              cancelada: "Cancelada",
              concluida: job.legado
                ? "Concluída (envio antigo, já feito na época — não está na fila)"
                : "Concluída",
            }[job.status] || job.status;
            const podeCancelar = ["aguardando", "processando"].includes(job.status);
            return (
              <article key={job.id} style={{ padding: 14, borderRadius: 14, border: `1.5px solid ${c.borda}`, background: c.card2 }}>
                <p style={{ margin: 0, color: c.texto, fontWeight: 900, lineHeight: 1.5 }}>
                  {job.modoTeste ? "🧪 Teste só para você · " : ""}{job.titulo || "Mensagem do EduPlay"}
                </p>
                <p style={{ margin: "5px 0 0", color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
                  {statusTexto}
                  <br />
                  {contadores.processadas || 0} processada(s) · {contadores.celular || 0} no celular ·
                  {" "}{contadores.caixaPainel || 0} na caixa do painel
                  {contadores.pushFalhas ? <> · {contadores.pushFalhas} sem notificação no celular (mensagem na caixa)</> : null}
                  {contadores.falhas ? <> · {contadores.falhas} sem entrega</> : null}
                  {" "}· {contadores.ignoradas || 0} ignorada(s)
                  {job.limite ? <><br />Limite escolhido: até {job.limite} família(s).</> : null}
                </p>
                {podeCancelar && (
                  <Botao c={c} perigo disabled={ocupado === `cancelar-${job.id}`}
                    onClick={() => cancelarMensagem(job)} style={{ marginTop: 10 }}>
                    {ocupado === `cancelar-${job.id}` ? "Cancelando..."
                      : confirmarCancelamentoId === job.id ? "Confirmar cancelamento"
                      : "Cancelar o que ainda não foi enviado"}
                  </Botao>
                )}
              </article>
            );
          })}
          {!(dados.mensagens || []).length && (
            <p style={{ color: c.textoSub }}>Nenhuma mensagem manual programada ou enviada ainda.</p>
          )}
          {(dados.mensagens || []).length > limiteMensagensVisiveis && (
            <Botao c={c} onClick={() => setLimiteMensagensVisiveis((v) => v + 20)}>
              Mostrar mais mensagens ({(dados.mensagens || []).length - limiteMensagensVisiveis} carregadas restantes)
            </Botao>
          )}
        </div>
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
                <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)} style={{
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
              color: filtro === id ? (c.sobreAccent || "#fff") : c.texto, fontWeight: 900,
              fontFamily: "'Nunito', sans-serif",
            }}>{nome}</button>
          ))}
        </div>
        <label style={rotulo}>
          Buscar família
          <input aria-label="Buscar família" placeholder="Buscar responsável, e-mail ou criança"
            value={busca} onChange={(e) => { setBusca(e.target.value); setLimiteFamiliasVisiveis(50); }}
            style={{ ...input, marginTop: 6 }} />
        </label>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          {familias.length === 0 && <p style={{ color: c.textoSub }}>Nenhum cadastro neste filtro/busca.</p>}
          {familias.slice(0, limiteFamiliasVisiveis).map((f) => {
            const estado = estadoRecebimento(f);
            return (
              <details key={f.id} className="admin-familia" style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: 16 }}>
                <summary style={{ cursor: "pointer", color: c.texto, fontWeight: 900, lineHeight: 1.5, overflowWrap: "anywhere", minHeight: 48, padding: "6px 0", boxSizing: "border-box" }}>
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
                      {" "}· aparelhos registrados: {f.aparelhosPush || 0} (a confirmar no envio)
                      <br />{estado.recebe ? "✅ " : "⚠️ "}{estado.texto}
                    </>
                  )}
                  {f.plano?.trial?.inicio && <><br />Teste grátis da família: início {dataCurta(f.plano.trial.inicio)} · fim {dataCurta(f.plano.trial.fim)}{f.plano.trial.ativo ? ` · dia ${f.plano.trial.diaAtual} de 5 · faltam ${Math.max(0, 6 - f.plano.trial.diaAtual)} dia(s) útil(eis) contando hoje` : " · encerrado"}. Filho adicionado depois não ganha novo teste; usa só o tempo restante da família.</>}
                  {f.plano?.pagante && <> · Pagante {f.plano.metodo === "pix" ? `Pix até ${dataCurta(f.plano.pixExpiraEm)}` : "cartão"}</>}
                  {f.plano?.ajusteCartao && <><br />{f.plano.ajusteCartao.confirmado && !f.plano.ajusteCartao.revisarData ? "✅" : "⚠️"} Ajuste do cartão: {f.plano.ajusteCartao.textoAdmin}{f.plano.ajusteCartao.valorAlvo ? ` Valor alvo R$ ${f.plano.ajusteCartao.valorAlvo}/${f.plano.ajusteCartao.periodo === "anual" ? "ano" : "mês"} para ${f.plano.ajusteCartao.qtdFilhosAtivos} filho(s).` : ""}</>}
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
        {familias.length > limiteFamiliasVisiveis && (
          <div style={{ marginTop: 12 }}>
            <p role="status" style={{ color: c.textoSub, fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.55, margin: "0 0 8px" }}>
              Mostrando {limiteFamiliasVisiveis} de {familias.length} cadastros neste filtro/busca.
            </p>
            <Botao c={c} onClick={() => setLimiteFamiliasVisiveis((v) => v + 50)}>
              Mostrar mais famílias
            </Botao>
          </div>
        )}
      </section>

      {/* ── 3. Financeiro ──────────────────────────────────── */}
      <section id="admin-financeiro" className="admin-secao" style={secao}>
        <p style={tituloSecao}>💳 Pedidos de cancelamento e reembolso</p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: 0 }}>
          Pedidos feitos pelos próprios responsáveis no painel deles.
          Você só analisa e decide: aprovar/executar ou recusar. Nada é enviado automaticamente.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 16 }}>
          {(dados.financeiro || []).slice(0, limiteFinanceiroVisivel).map((item) => (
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
          {(dados.financeiro || []).length > limiteFinanceiroVisivel && (
            <Botao c={c} onClick={() => setLimiteFinanceiroVisivel((v) => v + 20)}>
              Mostrar mais pedidos ({(dados.financeiro || []).length - limiteFinanceiroVisivel} carregados restantes)
            </Botao>
          )}
        </div>
      </section>

      {/* ── 4. Auditoria ───────────────────────────────────── */}
      <section id="admin-auditoria" className="admin-secao" style={secao}>
        <p style={tituloSecao}>🧾 Auditoria recente</p>
        {(dados.auditoria || []).slice(0, limiteAuditoriaVisivel).map((item) => {
          const registro = formatarAuditoriaAdmin(item);
          return (
            <article key={item.id} style={{ margin: "0 0 8px", padding: "10px 12px", borderRadius: 12, border: `1.5px solid ${c.borda}`, background: c.card2, overflowWrap: "anywhere" }}>
              <p style={{ margin: 0, color: c.texto, fontWeight: 900, fontSize: "0.88rem", lineHeight: 1.5 }}>
                {registro.titulo}
              </p>
              <p style={{ margin: "3px 0 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55 }}>
                {registro.quando}{registro.detalhe ? ` · ${registro.detalhe}` : ""}
              </p>
            </article>
          );
        })}
        {!(dados.auditoria || []).length && <p style={{ color: c.textoSub }}>Nenhuma ação registrada ainda.</p>}
        {(dados.auditoria || []).length > limiteAuditoriaVisivel && (
          <Botao c={c} onClick={() => setLimiteAuditoriaVisivel((v) => v + 20)}>
            Mostrar mais registros de auditoria ({(dados.auditoria || []).length - limiteAuditoriaVisivel} carregados restantes)
          </Botao>
        )}
      </section>
    </div>
  );
}
