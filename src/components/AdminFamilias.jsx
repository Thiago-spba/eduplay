import { useEffect, useMemo, useState } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";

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
  const [financeiro, setFinanceiro] = useState({ familiaId: "", tipo: "estorno", solicitante: "", motivo: "", valor: "", metodo: "automatico", modeloMensagem: "estorno" });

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

  const familias = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (dados?.familias || []).filter((f) => {
      if (filtro !== "todas" && f.categoria !== filtro) return false;
      if (!termo) return true;
      return [f.responsavel, f.email, ...(f.filhos || []).map((x) => x.nome),
        f.interesseDemo?.disciplina].filter(Boolean).join(" ").toLowerCase().includes(termo);
    });
  }, [dados, filtro, busca]);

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
    const destino = selecionadas.length
      ? `${selecionadas.length} família(s) selecionada(s)`
      : `grupo: ${FILTROS.find(([id]) => id === filtro)?.[1]}`;
    if (!window.confirm(`Enviar agora para ${destino}? Só recebe quem ativou push e aceitou mensagens, no máximo 1 manual por família hoje.`)) return;
    setOcupado("mensagem"); setErro(""); setAviso("");
    try {
      const resp = await chamar("enviarMensagemManualAdmin", {
        confirmado: true, cardId, titulo, corpo,
        familiaIds: selecionadas,
        filtro: selecionadas.length ? undefined : filtro,
      });
      const aceitas = (resp.resultados || []).filter((r) => r.status === "aceito_firebase").length;
      const ignoradas = (resp.resultados || []).filter((r) => r.status === "ignorado").length;
      setAviso(`Mensagem registrada: ${aceitas} aceita(s) pelo Firebase, ${ignoradas} ignorada(s) por consentimento/push/limite.`);
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível enviar a mensagem."); }
    finally { setOcupado(""); }
  };

  const registrarFinanceiro = async () => {
    setOcupado("financeiro"); setErro(""); setAviso("");
    try {
      await chamar("registrarSolicitacaoFinanceiraAdmin", {
        ...financeiro,
        valor: financeiro.valor === "" ? null : Number(financeiro.valor),
      });
      setAviso("Pedido financeiro registrado como pendente, com quem pediu, motivo e prazo.");
      setFinanceiro((f) => ({ ...f, solicitante: "", motivo: "", valor: "" }));
      await carregar();
    } catch (e) { setErro(e?.message || "Não foi possível registrar o pedido."); }
    finally { setOcupado(""); }
  };

  const executarFinanceiro = async (item) => {
    const confirmacao = window.prompt(`Executar ${item.tipo} de ${dinheiro(item.valor)} para ${item.responsavelEmail || item.familiaId}? Digite EXECUTAR:`) || "";
    if (confirmacao !== "EXECUTAR") return;
    setOcupado(item.id); setErro(""); setAviso("");
    try {
      await chamar("executarSolicitacaoFinanceiraAdmin", { id: item.id, confirmacao });
      setAviso("Ação financeira executada e registrada. A mensagem modelo não foi enviada automaticamente.");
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
      <style>{`@keyframes eduplayFlutua{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}`}</style>
      <section style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
        <p style={{ fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
          👨‍👩‍👧 Famílias e interessados ({dados.total || 0})
        </p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55, margin: "0 0 14px" }}>
          Só você, administrador, vê esta aba. A criança e os responsáveis comuns não têm acesso.
          Aqui não aparecem código da criança, token nem senha.
        </p>
        {dados.contagens && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(128px,1fr))", gap: 10, marginBottom: 10 }}>
              {[
                ["interessados", "Interessados do demo", dados.contagens.interessadosDemo],
                ["teste", "Em teste grátis", dados.contagens.emTeste],
                ["pagantes", "Pagantes", dados.contagens.pagantes],
                ["encerrados", "Encerrados/cancelados", dados.contagens.encerrados],
                ["todas", "Total de cadastros", dados.contagens.totalPessoas],
              ].map(([id, nome, valor]) => (
                <button key={id} onClick={() => setFiltro(id)} style={{
                  textAlign: "left", padding: 14, borderRadius: 16, cursor: "pointer",
                  border: `2px solid ${filtro === id ? c.accent : c.borda}`,
                  background: c.card2, color: c.texto, fontFamily: "'Nunito', sans-serif",
                }}>
                  <span style={{ display: "block", fontSize: "1.65rem", fontWeight: 900, lineHeight: 1.1 }}>{valor}</span>
                  <span style={{ display: "block", marginTop: 4, color: c.textoSub, fontSize: "0.8rem", fontWeight: 800, lineHeight: 1.35 }}>{nome}</span>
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
        {erro && <p role="alert" style={{ color: "var(--danger-text)", fontWeight: 800, lineHeight: 1.5 }}>{erro}</p>}
        {aviso && <p role="status" style={{ color: c.accent, fontWeight: 900, lineHeight: 1.5 }}>{aviso}</p>}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          {familias.length === 0 && <p style={{ color: c.textoSub }}>Nenhum cadastro neste filtro.</p>}
          {familias.map((f) => (
            <article key={f.id} style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: 16 }}>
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
                    {f.email || "sem e-mail"} · cadastro {dataCurta(f.criadoEm)} · status {f.status}
                    <br />Push: {f.pushAtivado ? `ativado (${f.aparelhosPush} aparelho(s))` : "não ativado"}
                    {f.plano?.trial?.ativo && <> · Teste dia {f.plano.trial.diaAtual} de 5 ({dataCurta(f.plano.trial.inicio)} a {dataCurta(f.plano.trial.fim)})</>}
                    {f.plano?.pagante && <> · Pagante {f.plano.metodo === "pix" ? `Pix até ${dataCurta(f.plano.pixExpiraEm)}` : "cartão"}</>}
                    {!f.plano?.pagante && !f.plano?.trial?.ativo && f.tipo === "familia" && <> · Sem plano pago vigente</>}
                  </p>
                  {(f.filhos || []).map((filho, i) => (
                    <p key={i} style={{ margin: "8px 0 0", color: c.texto, fontSize: "0.86rem", lineHeight: 1.55 }}>
                      🌱 <strong>{filho.nome}</strong> · {NOMES_SERIE[filho.serie] || filho.serie} · {NOMES_BIM[filho.bimestre] || filho.bimestre}
                      <br /><span style={{ color: c.textoSub }}>
                        {filho.desenvolvimento.missoes} missões · média {filho.desenvolvimento.media == null ? "sem sessões" : `${filho.desenvolvimento.media}%`}
                        {" "}· {filho.desenvolvimento.diasUso} dia(s) de uso · última atividade {dataCurta(filho.desenvolvimento.ultimaAtividade)}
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
                  <Botao c={c} onClick={() => setFinanceiro((atual) => ({ ...atual, familiaId: f.id, solicitante: f.email }))}>
                    Registrar cancelamento/estorno
                  </Botao>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
        <p style={{ fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
          ✉️ Mensagem manual
        </p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
          {selecionadas.length ? `${selecionadas.length} família(s) selecionada(s).` : `Sem seleção, envia para o grupo “${FILTROS.find(([id]) => id === filtro)?.[1]}”.`}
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
      </section>

      <section style={{ background: c.card, borderRadius: 20, padding: 20, border: `2px solid ${c.borda}` }}>
        <p style={{ fontSize: "0.8rem", fontWeight: 900, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
          💳 Cancelamentos e estornos
        </p>
        <p style={{ color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
          Registre quem pediu, quando, motivo e valor. Executar exige digitar EXECUTAR.
          A mensagem acolhedora fica registrada para aprovação e não é enviada automaticamente.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 12 }}>
          <div><label style={rotulo}>Família</label>
            <select value={financeiro.familiaId} onChange={(e) => setFinanceiro({ ...financeiro, familiaId: e.target.value })} style={input}>
              <option value="">Escolha a família</option>
              {(dados.familias || []).filter((f) => f.tipo === "familia").map((f) => (
                <option key={f.id} value={f.id}>{f.responsavel} · {f.email}</option>
              ))}
            </select></div>
          <div><label style={rotulo}>Tipo</label>
            <select value={financeiro.tipo} onChange={(e) => setFinanceiro({ ...financeiro, tipo: e.target.value, modeloMensagem: e.target.value })} style={input}>
              <option value="estorno">Estorno</option><option value="cancelamento">Cancelamento</option>
            </select></div>
          <div><label style={rotulo}>Quem pediu</label>
            <input value={financeiro.solicitante} onChange={(e) => setFinanceiro({ ...financeiro, solicitante: e.target.value })} style={input} /></div>
          <div><label style={rotulo}>Valor (vazio = total)</label>
            <input inputMode="decimal" value={financeiro.valor} onChange={(e) => setFinanceiro({ ...financeiro, valor: e.target.value })} style={input} /></div>
          <div><label style={rotulo}>Método</label>
            <select value={financeiro.metodo} onChange={(e) => setFinanceiro({ ...financeiro, metodo: e.target.value })} style={input}>
              <option value="automatico">Automático</option><option value="pix">Pix</option><option value="cartao">Cartão</option>
            </select></div>
          <div><label style={rotulo}>Modelo de mensagem</label>
            <select value={financeiro.modeloMensagem} onChange={(e) => setFinanceiro({ ...financeiro, modeloMensagem: e.target.value })} style={input}>
              <option value="cancelamento">Cancelamento</option><option value="estorno">Estorno solicitado</option><option value="estorno_concluido">Estorno concluído</option>
            </select></div>
        </div>
        <label style={{ ...rotulo, marginTop: 12 }}>Motivo</label>
        <textarea rows={3} value={financeiro.motivo} onChange={(e) => setFinanceiro({ ...financeiro, motivo: e.target.value })}
          style={{ ...input, resize: "vertical", marginBottom: 12 }} />
        <Botao c={c} primario disabled={ocupado === "financeiro"} onClick={registrarFinanceiro}>Registrar pedido</Botao>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 16 }}>
          {(dados.financeiro || []).map((item) => (
            <article key={item.id} style={{ background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 14, padding: 14 }}>
              <p style={{ margin: 0, color: c.texto, fontWeight: 900, lineHeight: 1.5 }}>
                {item.tipo} · {dinheiro(item.valor)} · {item.status}
              </p>
              <p style={{ margin: "5px 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55, overflowWrap: "anywhere" }}>
                {item.responsavelEmail} · pediu: {item.solicitante} · {dataCurta(item.criadoEm)} · prazo {dataCurta(item.prazoEm)}
                <br />Motivo: {item.motivo}
                {item.executadoPor && <><br />Executado por {item.executadoPor} em {dataCurta(item.executadoEm)}</>}
                {item.erro && <><br />Erro: {item.erro}</>}
              </p>
              {item.mensagemModelo && (
                <p style={{ margin: "8px 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55 }}>
                  <strong style={{ color: c.texto }}>{item.mensagemModelo.titulo}</strong><br />{item.mensagemModelo.corpo}
                </p>
              )}
              {item.status === "pendente" && (
                <Botao c={c} perigo disabled={!!ocupado} onClick={() => executarFinanceiro(item)}>Executar no Mercado Pago</Botao>
              )}
            </article>
          ))}
          {!(dados.financeiro || []).length && <p style={{ color: c.textoSub }}>Nenhum pedido financeiro registrado.</p>}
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
