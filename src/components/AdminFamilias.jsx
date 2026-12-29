import { useEffect, useMemo, useState } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";
import { familiaCorrespondeBusca } from "../utils/buscaFamilias";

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

const dataCurta = (iso) => iso
  ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
  : "—";
const dinheiro = (v) => v == null ? "valor total/—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Botao({ children, onClick, disabled, primario, perigo, c }) {
  return (
    <button disabled={disabled} onClick={onClick} style={{
      minHeight: 44, padding: "10px 14px", borderRadius: 12,
      border: primario || perigo ? "none" : `2px solid ${c.borda}`,
      background: perigo ? "#DC2626" : primario ? c.accent : "transparent",
      color: primario || perigo ? "#fff" : c.texto,
      fontWeight: 900, fontSize: "0.85rem", cursor: disabled ? "not-allowed" : "pointer",
      opacity: disabled ? 0.55 : 1, fontFamily: "'Nunito', sans-serif",
    }}>{children}</button>
  );
}

export default function AdminFamilias({ c }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [busca, setBusca] = useState("");
  const [selecionadas, setSelecionadas] = useState([]);
  const [ocupado, setOcupado] = useState("");
  const [cardId, setCardId] = useState("boas-vindas");
  const [titulo, setTitulo] = useState("Uma mensagem do EduPlay 🌱");
  const [corpo, setCorpo] = useState("");
  const [objetivoIA, setObjetivoIA] = useState("");
  const [rascunhos, setRascunhos] = useState([]);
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
      setErro("Não foi possível carregar as famílias. Confira a conexão e atualize.");
      setDados({ familias: [], cards: [], financeiro: [], auditoria: [], mensagens: [] });
    }
  };
  useEffect(() => { carregar(); }, []);

  const familias = useMemo(() => (dados?.familias || []).filter((f) => {
    const noFiltro = filtro === "todas" || f.categoria === filtro ||
      (filtro === "interessados" && !!f.interesseDemo);
    return noFiltro && familiaCorrespondeBusca(f, busca, {
      series: NOMES_SERIE, bimestres: NOMES_BIM, disciplinas: NOMES_DISC,
    });
  }), [dados, filtro, busca]);
  const escolhidasMensagem = useMemo(() => selecionadas.length
    ? (dados?.familias || []).filter((f) => selecionadas.includes(f.id))
    : familias, [dados, familias, selecionadas]);
  const destinatariosMensagem = useMemo(() => escolhidasMensagem.filter((f) =>
    f.tipo === "familia" && f.status === "ativo" && f.pushAtivado &&
    f.consentimentoMensagens !== false), [escolhidasMensagem]);

  const alternarSelecao = (id) => setSelecionadas((prev) =>
    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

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
    setOcupado("ia"); setErro("");
    try {
      const resp = await chamar("gerarRascunhosMensagemAdmin", {
        objetivo: objetivoIA,
        publico: filtro === "todas" ? "famílias do EduPlay" : `famílias em ${filtro}`,
      });
      setRascunhos(resp.rascunhos || []);
    } catch (e) { setErro(e?.message || "Não foi possível gerar rascunhos."); }
    finally { setOcupado(""); }
  };

  const enviarMensagem = async () => {
    if (!escolhidasMensagem.length) {
      setErro("Escolha pelo menos uma família ou um filtro com famílias visíveis.");
      return;
    }
    if (!destinatariosMensagem.length) {
      setErro("Nenhuma família escolhida tem aparelho com avisos push ativados e consentimento. Peça para ativarem em Config → Avisos no celular; sem isso a mensagem não sai.");
      setResultadosMensagem(escolhidasMensagem.map((f) => ({
        familiaId: f.id, responsavel: f.responsavel, status: "ignorado",
        motivoTexto: f.tipo !== "familia" ? "Não recebeu: interessado do demo ainda não tem cadastro/push."
          : !f.pushAtivado ? "Não recebeu: aparelho sem avisos push ativados."
          : "Não recebeu: sem consentimento ou conta inativa.",
      })));
      return;
    }
    const semPush = escolhidasMensagem.length - destinatariosMensagem.length;
    const destino = `${destinatariosMensagem.length} família(s) com push: ${destinatariosMensagem.map((f) => f.responsavel).join(", ")}`;
    if (!window.confirm(`Enviar agora para ${destino}?${semPush ? ` Outras ${semPush} escolhida(s) não recebem por falta de push/consentimento e o motivo aparece no resultado.` : ""} Limite: 1 manual por família hoje.`)) return;
    setOcupado("mensagem"); setErro(""); setAviso(""); setResultadosMensagem([]);
    try {
      const resp = await chamar("enviarMensagemManualAdmin", {
        confirmado: true, cardId, titulo, corpo,
        familiaIds: escolhidasMensagem.map((f) => f.id),
      });
      const resultados = resp.resultados || [];
      setResultadosMensagem(resultados);
      const aceitas = resultados.filter((r) => r.status === "aceito_firebase").length;
      const nao = resultados.length - aceitas;
      setAviso(`Envio concluído: ${aceitas} aceita(s) pelo Firebase${nao ? `, ${nao} não recebida(s) — motivo por família abaixo` : ""}.`);
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível enviar a mensagem."); }
    finally { setOcupado(""); }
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
    width: "100%", boxSizing: "border-box", minHeight: 46, padding: "11px 13px",
    borderRadius: 12, border: `2px solid ${c.borda}`, background: c.card2,
    color: c.texto, fontFamily: "'Nunito', sans-serif", fontSize: "0.92rem",
  };
  const rotulo = { display: "block", fontSize: "0.78rem", fontWeight: 900, color: c.textoSub, margin: "0 0 6px" };

  if (!dados) return <p style={{ color: c.textoSub }}>Carregando famílias...</p>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <style>{`@keyframes eduplayFlutua{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
        .admin-contadores{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(128px,100%),1fr));gap:10px;margin-bottom:10px}
        @media (max-width:430px){.admin-contadores{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-secao{padding:14px!important}}`}</style>
      <section className="admin-secao" style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
        <p style={{ fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
          👨‍👩‍👧 Famílias e interessados ({dados.total || 0})
        </p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: "0 0 14px" }}>
          Só você, administrador, vê esta aba. A criança e os responsáveis comuns não têm acesso.
          Aqui não aparecem código da criança, token nem senha.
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
            <button key={id} onClick={() => setFiltro(id)} style={{
              minHeight: 44, padding: "9px 13px", borderRadius: 999, cursor: "pointer",
              border: `2px solid ${filtro === id ? c.accent : c.borda}`,
              background: filtro === id ? c.accent : "transparent",
              color: filtro === id ? "#fff" : c.texto, fontWeight: 900,
              fontFamily: "'Nunito', sans-serif",
            }}>{nome}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input aria-label="Buscar família" placeholder="Buscar responsável, e-mail ou criança"
            value={busca} onChange={(e) => setBusca(e.target.value)} style={{ ...input, flex: "1 1 240px" }} />
          <Botao c={c} onClick={carregar}>Atualizar</Botao>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <Botao c={c} onClick={() => setSelecionadas(familias.map((f) => f.id))}>Selecionar todas visíveis</Botao>
          <Botao c={c} onClick={() => setSelecionadas([])}>Limpar seleção</Botao>
          <span style={{ alignSelf: "center", color: c.textoSub, fontSize: "0.84rem", fontWeight: 800 }}>
            {selecionadas.length ? `${selecionadas.length} selecionada(s) individualmente` : "Sem seleção: vale o filtro/busca visível"}
          </span>
        </div>
        {erro && <p role="alert" style={{ color: "var(--danger-text)", fontWeight: 800, lineHeight: 1.5 }}>{erro}</p>}
        {aviso && <p role="status" style={{ color: c.accent, fontWeight: 900, lineHeight: 1.5 }}>{aviso}</p>}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          {familias.length === 0 && <p style={{ color: c.textoSub }}>Nenhum cadastro neste filtro.</p>}
          {familias.map((f) => (
            <details key={f.id} className="admin-familia" style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: 16 }}>
              <summary style={{ cursor: "pointer", color: c.texto, fontWeight: 900, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                {f.responsavel} · {(f.filhos || []).map((x) => x.nome).join(", ") || "sem criança cadastrada"}
                <span style={{ display: "block", color: c.textoSub, fontSize: "0.82rem", fontWeight: 800 }}>
                  Cadastro {dataCurta(f.criadoEm)}
                  {f.plano?.trial?.inicio ? ` · teste ${dataCurta(f.plano.trial.inicio)} a ${dataCurta(f.plano.trial.fim)}` : ""}
                  {f.interesseDemo ? ` · demo ${dataCurta(f.interesseDemo.demoGeradaEm || f.interesseDemo.criadoEm)}` : ""}
                  {" "}· {f.categoria} · toque para detalhes
                </span>
              </summary>
              <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                {f.tipo === "familia" && (
                  <input type="checkbox" aria-label={`Selecionar ${f.responsavel}`}
                    checked={selecionadas.includes(f.id)} onChange={() => alternarSelecao(f.id)}
                    style={{ width: 22, height: 22, marginTop: 2 }} />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 900, color: c.texto, lineHeight: 1.4, overflowWrap: "anywhere" }}>
                    {f.responsavel} <span style={{ color: c.accent }}>· {f.categoria}</span>
                  </p>
                  <p style={{ margin: "4px 0 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55, overflowWrap: "anywhere" }}>
                    {f.email || "sem e-mail"} · cadastro {dataCurta(f.criadoEm)} · {f.status === "ativo" ? (f.categoria === "encerrados" ? "conta ativa · plano/teste encerrado" : "conta ativa") : f.status === "inativo" ? "conta desativada" : f.status}
                    <br />Push: {f.pushAtivado ? `ativado (${f.aparelhosPush} aparelho(s))` : "não ativado"}
                    {f.plano?.trial?.inicio && <> · Teste: início {dataCurta(f.plano.trial.inicio)} · fim {dataCurta(f.plano.trial.fim)}{f.plano.trial.ativo ? ` · dia ${f.plano.trial.diaAtual} de 5 · faltam ${Math.max(0, 6 - f.plano.trial.diaAtual)} dia(s) útil(eis) contando hoje` : " · encerrado"}</>}
                    {f.plano?.pagante && <> · Pagante {f.plano.metodo === "pix" ? `Pix até ${dataCurta(f.plano.pixExpiraEm)}` : "cartão"}</>}
                    {!f.plano?.pagante && !f.plano?.trial?.ativo && f.tipo === "familia" && <> · Sem plano pago vigente</>}
                  </p>
                  {(f.filhos || []).map((filho, i) => (
                    <p key={i} style={{ margin: "8px 0 0", color: c.texto, fontSize: "0.86rem", lineHeight: 1.55 }}>
                      🌱 <strong>{filho.nome}</strong> · {NOMES_SERIE[filho.serie] || filho.serie} · {NOMES_BIM[filho.bimestre] || filho.bimestre}
                      <br /><span style={{ color: c.textoSub }}>
                        Desenvolvimento: {filho.desenvolvimento.missoes} missões · média {filho.desenvolvimento.media == null ? "sem sessões" : `${filho.desenvolvimento.media}%`}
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
                </div>
              </div>
              {f.tipo === "familia" && f.status !== "excluido" && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                  {f.status !== "ativo" && <Botao c={c} primario disabled={!!ocupado} onClick={() => alterarStatus(f, "ativar")}>Ativar</Botao>}
                  {f.status === "ativo" && <Botao c={c} disabled={!!ocupado} onClick={() => alterarStatus(f, "desativar")}>Desativar</Botao>}
                  <Botao c={c} perigo disabled={!!ocupado} onClick={() => alterarStatus(f, "excluir")}>Excluir</Botao>
                  <Botao c={c} onClick={() => document.getElementById("admin-financeiro")?.scrollIntoView({ behavior: "smooth" })}>
                    Ver pedidos financeiros
                  </Botao>
                </div>
              )}
            </details>
          ))}
        </div>
      </section>

      <section style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
        <p style={{ fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
          ✉️ Mensagem manual
        </p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
          {destinatariosMensagem.length
            ? `Escolhidas: ${escolhidasMensagem.length}. Com push e consentimento: ${destinatariosMensagem.length} (${destinatariosMensagem.map((f) => f.responsavel).join(", ")}).`
            : "Nenhuma família escolhida tem push ativado e consentimento agora; o envio não sai e o motivo aparece por família."}
          {" "}Limite: 1 manual por família por dia. A IA só cria rascunho; você aprova e confirma.
        </p>
        <label style={rotulo}>Card</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {(dados.cards || []).map((card) => (
            <button key={card.id} onClick={() => setCardId(card.id)} style={{
              minHeight: 44, padding: "9px 12px", borderRadius: 12, cursor: "pointer",
              border: `2px solid ${cardId === card.id ? c.accent : c.borda}`,
              background: cardId === card.id ? c.accent : "transparent",
              color: cardId === card.id ? "#fff" : c.texto, fontWeight: 900,
              fontFamily: "'Nunito', sans-serif",
            }}>{card.nome}</button>
          ))}
        </div>
        <label style={rotulo}>Objetivo para a IA gerar rascunhos</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <input value={objetivoIA} onChange={(e) => setObjetivoIA(e.target.value)}
            placeholder="Ex.: incentivar quem está no dia 3 do teste" style={{ ...input, flex: "1 1 240px" }} />
          <Botao c={c} disabled={ocupado === "ia"} onClick={gerarIA}>{ocupado === "ia" ? "Gerando..." : "Gerar com IA"}</Botao>
        </div>
        {rascunhos.map((r, i) => (
          <button key={i} onClick={() => { setTitulo(r.titulo); setCorpo(r.corpo); }} style={{
            display: "block", width: "100%", textAlign: "left", marginBottom: 8, padding: 13,
            borderRadius: 12, border: `1.5px solid ${c.borda}`, background: c.card2,
            color: c.texto, cursor: "pointer", fontFamily: "'Nunito', sans-serif", lineHeight: 1.5,
          }}><strong>{r.titulo}</strong><br />{r.corpo}</button>
        ))}
        <label style={rotulo}>Título</label>
        <input value={titulo} maxLength={90} onChange={(e) => setTitulo(e.target.value)} style={{ ...input, marginBottom: 12 }} />
        <label style={rotulo}>Mensagem</label>
        <textarea value={corpo} maxLength={500} rows={4} onChange={(e) => setCorpo(e.target.value)}
          placeholder="Escreva a mensagem que a família vai receber" style={{ ...input, resize: "vertical", marginBottom: 14 }} />
        <div style={{ border: `1.5px solid ${c.borda}`, borderRadius: 18, overflow: "hidden", marginBottom: 14, background: c.card2 }}>
          <div style={{ position: "relative" }}>
            <img src={IMAGENS[cardId]} alt="Prévia do card escolhido" style={{ display: "block", width: "100%", aspectRatio: "2 / 1", objectFit: "cover" }} />
            <span aria-hidden="true" style={{ position: "absolute", right: 14, top: 12, fontSize: 34, animation: "eduplayFlutua 2.4s ease-in-out infinite" }}>🌱</span>
          </div>
          <div style={{ padding: 16 }}>
            <p style={{ margin: 0, color: c.textoSub, fontSize: "0.78rem", fontWeight: 800 }}>EduPlay · agora</p>
            <p style={{ margin: "6px 0", color: c.texto, fontWeight: 900, lineHeight: 1.4 }}>{titulo || "Título"}</p>
            <p style={{ margin: 0, color: c.textoSub, lineHeight: 1.55 }}>{corpo || "A mensagem aparece aqui antes do envio."}</p>
            <p style={{ margin: "12px 0 0", color: c.accent, fontWeight: 900 }}>Ver no EduPlay</p>
          </div>
        </div>
        <Botao c={c} primario disabled={ocupado === "mensagem"} onClick={enviarMensagem}>
          {ocupado === "mensagem" ? "Enviando..." : "Confirmar e enviar"}
        </Botao>
        {!!resultadosMensagem.length && (
          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ color: c.texto }}>Resultado por destinatário</strong>
            {resultadosMensagem.map((r) => (
              <p key={r.familiaId} style={{ margin: 0, color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
                {r.status === "aceito_firebase" ? "✅" : "⚠️"} <strong style={{ color: c.texto }}>{r.responsavel || r.familiaId}</strong>
                {" — "}{r.status === "aceito_firebase"
                  ? `aceito pelo Firebase em ${r.aparelhos || 0} aparelho(s)${r.falhas ? `, ${r.falhas} falha(s)` : ""}.`
                  : r.motivoTexto || "Não recebeu."}
              </p>
            ))}
          </div>
        )}
      </section>

      <section style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
        <p style={{ fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
          💳 Pedidos de cancelamento e reembolso
        </p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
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
                <br />Motivo: {item.motivo}{item.garantia30Dias ? <><br />Alega garantia de 30 dias — conferir condições.</> : null}{item.motivoRecusa ? <><br />Recusa: {item.motivoRecusa}</> : null}
                {item.executadoPor && <><br />Executado por {item.executadoPor} em {dataCurta(item.executadoEm)}</>}
                {item.erro && <><br />Erro: {item.erro}</>}
              </p>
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

      <section style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
        <p style={{ fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 10px" }}>
          🧾 Auditoria recente
        </p>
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
