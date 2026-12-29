import { useEffect, useState } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";

const NOMES = { cancelamento: "Cancelamento do plano", estorno: "Reembolso" };
const STATUS = {
  pendente: "Recebido — aguardando análise",
  executando: "Em execução",
  executado: "Concluído",
  recusado: "Recusado",
  falhou: "Precisa de nova análise",
};

// Ids iguais aos da whitelist do servidor
// (functions/adminFamilias.js: OPCOES_QUESTIONARIO_CANCELAMENTO).
const OPCOES = {
  motivoPrincipal: [
    ["preco", "Preço / não cabe no orçamento agora"],
    ["nao_usou", "Meu filho quase não usou"],
    ["nao_evoluiu", "Não percebi evolução nos estudos"],
    ["dificuldade_uso", "Dificuldade para usar o EduPlay"],
    ["conteudo", "O conteúdo não ajudou como eu esperava"],
    ["problema_tecnico", "Problema técnico (acesso, erro, cobrança)"],
    ["rotina", "Mudou a rotina da família/escola"],
    ["outro", "Outro motivo"],
  ],
  oQueNaoFuncionou: [
    ["missoes", "As missões/atividades"],
    ["explicacoes", "As explicações e correções"],
    ["relatorios", "Os relatórios/acompanhamento"],
    ["acesso_tecnico", "Acesso ou funcionamento no aparelho"],
    ["preco_valor", "O preço pelo que entrega"],
    ["rotina", "Encaixar na rotina"],
    ["nada_especifico", "Nada específico"],
    ["outro", "Outra coisa"],
  ],
  tentouEquipe: [
    ["sim_nao_resolveu", "Sim, falei e não resolveu"],
    ["sim_sem_resposta", "Sim, falei e fiquei sem resposta"],
    ["nao", "Não tentei falar com a equipe"],
    ["nao_sabia", "Não sabia como falar com a equipe"],
  ],
  oQueFariaContinuar: [
    ["preco_menor", "Um preço menor"],
    ["pausa", "Poder pausar por um tempo"],
    ["ajuda_uso", "Ajuda para usar melhor"],
    ["melhorar_conteudo", "Melhorar o conteúdo/atividades"],
    ["resolver_problema", "Resolver o problema que tive"],
    ["nada", "Nada faria continuar agora"],
    ["outro", "Outra coisa"],
  ],
};
const rotulo = (campo, valor) =>
  (OPCOES[campo].find(([id]) => id === valor) || [])[1] || valor;

export default function PedidoFinanceiroResponsavel({ c, podePedir = false }) {
  const [aberto, setAberto] = useState(false);
  const [etapa, setEtapa] = useState(1);
  const [tipo, setTipo] = useState("cancelamento");
  const [motivoPrincipal, setMotivoPrincipal] = useState("");
  const [motivoDigitado, setMotivoDigitado] = useState("");
  const [oQueNaoFuncionou, setOQueNaoFuncionou] = useState("");
  const [tentouEquipe, setTentouEquipe] = useState("");
  const [oQueFariaContinuar, setOQueFariaContinuar] = useState("");
  const [oQueFariaContinuarTexto, setOQueFariaContinuarTexto] = useState("");
  const [confirmacaoEntendimento, setConfirmacaoEntendimento] = useState(false);
  const [garantia, setGarantia] = useState(false);
  const [pedidos, setPedidos] = useState([]);
  const [carregandoPedidos, setCarregandoPedidos] = useState(true);
  const [erroPedidos, setErroPedidos] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const chamar = async (nome, payload = {}) =>
    (await httpsCallable(getFunctions(undefined, "us-central1"), nome)(payload)).data;

  const carregar = async () => {
    try {
      const resp = await chamar("listarMeusPedidosFinanceiros");
      setPedidos(resp.pedidos || []);
    } catch {
      setErroPedidos("Não foi possível carregar seus pedidos agora. Atualize a página para conferir.");
    } finally { setCarregandoPedidos(false); }
  };
  useEffect(() => { carregar(); }, []);

  const avancarEtapa1 = () => {
    if (!motivoPrincipal) {
      setErro("Escolha o motivo principal.");
      return;
    }
    if (motivoDigitado.trim().length < 20) {
      setErro("Conte com suas palavras o motivo do pedido (pelo menos 20 caracteres). É a parte mais importante para a equipe entender.");
      return;
    }
    setErro("");
    setEtapa(2);
  };

  const avancarEtapa2 = () => {
    if (!oQueNaoFuncionou) { setErro("Responda: o que não funcionou para vocês?"); return; }
    if (!tentouEquipe) { setErro("Responda: você já tentou falar com a equipe EduPlay?"); return; }
    if (!oQueFariaContinuar) { setErro("Responda: o que faria você continuar?"); return; }
    setErro("");
    setEtapa(3);
  };

  const enviar = async () => {
    if (!confirmacaoEntendimento) {
      setErro("Confirme que você entendeu o que acontece depois do pedido.");
      return;
    }
    setOcupado(true); setErro(""); setAviso("");
    try {
      const resp = await chamar("solicitarCancelamentoReembolso", {
        tipo,
        motivo: motivoDigitado.trim(),
        garantia30Dias: tipo === "estorno" && garantia,
        questionario: {
          motivoPrincipal,
          motivoDigitado: motivoDigitado.trim(),
          oQueNaoFuncionou,
          tentouEquipe,
          oQueFariaContinuar,
          oQueFariaContinuarTexto: oQueFariaContinuarTexto.trim(),
          confirmacaoEntendimento,
        },
      });
      setAviso(resp.jaExistia
        ? "Você já tem um pedido igual aguardando análise. Não duplicamos."
        : "Pedido recebido, com suas respostas. Ele aparece para a equipe EduPlay analisar; você acompanha o status aqui.");
      setMotivoPrincipal(""); setMotivoDigitado("");
      setOQueNaoFuncionou(""); setTentouEquipe("");
      setOQueFariaContinuar(""); setOQueFariaContinuarTexto("");
      setConfirmacaoEntendimento(false); setGarantia(false);
      setEtapa(1); setAberto(false);
      await carregar();
    } catch (e) {
      setErro(e?.message || "Não foi possível enviar o pedido agora. Tente de novo.");
    } finally { setOcupado(false); }
  };

  const input = {
    width: "100%", maxWidth: "100%", boxSizing: "border-box", minHeight: 46, padding: "11px 13px", textOverflow: "ellipsis",
    borderRadius: 12, border: `2px solid ${c.borda}`, background: c.card2 || c.card,
    color: c.texto, fontFamily: "'Nunito', sans-serif", fontSize: "0.92rem",
  };
  const rotuloCampo = { display: "block", fontWeight: 900, color: c.textoSub, fontSize: "0.8rem", margin: "14px 0 6px" };
  const opcao = {
    display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", marginTop: 8,
    border: `1.5px solid ${c.borda}`, borderRadius: 12, background: c.card2 || c.card,
    color: c.texto, fontSize: "0.88rem", lineHeight: 1.45, cursor: "pointer",
  };
  const botaoPrincipal = {
    marginTop: 14, minHeight: 48, width: "100%", borderRadius: 14, border: "none",
    background: "#DC2626", color: "#fff", fontWeight: 900, fontSize: "0.92rem",
    cursor: ocupado ? "not-allowed" : "pointer", opacity: ocupado ? 0.6 : 1,
    fontFamily: "'Nunito', sans-serif",
  };
  const botaoSecundario = {
    marginTop: 10, minHeight: 46, width: "100%", borderRadius: 14,
    border: `2px solid ${c.borda}`, background: "transparent", color: c.textoSub,
    fontWeight: 800, fontSize: "0.88rem", cursor: "pointer",
    fontFamily: "'Nunito', sans-serif",
  };

  const grupoOpcoes = (campo, valor, definir) => (
    <div>
      {OPCOES[campo].map(([id, texto]) => (
        <label key={id} style={opcao}>
          <input
            type="radio" name={campo} value={id} checked={valor === id}
            onChange={() => definir(id)} style={{ marginTop: 3, flexShrink: 0 }}
          />
          <span>{texto}</span>
        </label>
      ))}
    </div>
  );

  // Sem plano ativo/agendado a opção de pedir não aparece. Quem já
  // fez um pedido continua vendo "Meus pedidos" para acompanhar.
  if (!podePedir && !pedidos.length) return null;

  return (
    <section style={{ background: c.card, border: `2px solid ${c.borda}`, borderRadius: 20, padding: 20, marginTop: 16 }}>
      <h3 style={{ margin: "0 0 8px", color: c.texto, fontSize: "1rem" }}>Cancelar plano ou pedir reembolso</h3>
      {podePedir && (
        <p style={{ margin: "0 0 14px", color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
          Se precisar, o pedido é feito aqui mesmo, sem mandar e-mail.
          Antes de enviar, respondemos algumas perguntas rápidas para a equipe
          entender o motivo e tentar ajudar.
        </p>
      )}
      {aviso && <p role="status" style={{ color: "#0F6E56", fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.5 }}>{aviso}</p>}
      {podePedir && !aberto && (
        <button onClick={() => { setAberto(true); setEtapa(1); setErro(""); }} style={botaoSecundario}>
          Cancelar plano ou pedir reembolso
        </button>
      )}
      {podePedir && aberto && (
        <div>
          <p style={{ margin: "0 0 4px", color: c.textoSub, fontSize: "0.8rem", fontWeight: 900 }}>
            Etapa {etapa} de 3
          </p>
          {etapa === 1 && (
            <div>
              <label style={{ ...rotuloCampo, marginTop: 8 }}>O que você quer?</label>
              <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={input}>
                <option value="cancelamento">Cancelar o plano</option>
                <option value="estorno">Pedir reembolso</option>
              </select>
              {tipo === "estorno" && <p style={{ margin: "8px 0 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.5 }}>Reembolso é a devolução do dinheiro pago, após análise.</p>}
              <span style={rotuloCampo}>Qual é o motivo principal?</span>
              {grupoOpcoes("motivoPrincipal", motivoPrincipal, setMotivoPrincipal)}
              <label style={rotuloCampo}>Conte com suas palavras (obrigatório)</label>
              <textarea rows={4} value={motivoDigitado} maxLength={1000}
                onChange={(e) => setMotivoDigitado(e.target.value)}
                placeholder="Ex.: meu filho usou pouco porque a rotina apertou e não vi resultado nas notas..."
                style={{ ...input, resize: "vertical" }} />
              <p style={{ margin: "6px 0 0", color: c.textoSub, fontSize: "0.8rem", lineHeight: 1.5 }}>
                {motivoDigitado.trim().length} de pelo menos 20 caracteres.
                Escreva do seu jeito: é isso que a equipe vai ler primeiro.
              </p>
              {tipo === "estorno" && (
                <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 12, color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.5 }}>
                  <input type="checkbox" checked={garantia} onChange={(e) => setGarantia(e.target.checked)} style={{ marginTop: 3 }} />
                  <span>Estou pedindo pela garantia de 30 dias dos Termos de Uso. A garantia é de 30 dias após o primeiro pagamento, com as condições dos Termos; o pedido pode ser feito até 7 dias depois do fim desses 30 dias.</span>
                </label>
              )}
              {erro && <p role="alert" style={{ color: "#DC2626", fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.5 }}>{erro}</p>}
              <button onClick={avancarEtapa1} style={botaoPrincipal}>Continuar</button>
              <button onClick={() => { setAberto(false); setErro(""); }} style={botaoSecundario}>
                Voltar sem pedir nada
              </button>
            </div>
          )}
          {etapa === 2 && (
            <div>
              <span style={{ ...rotuloCampo, marginTop: 8 }}>O que não funcionou para vocês?</span>
              {grupoOpcoes("oQueNaoFuncionou", oQueNaoFuncionou, setOQueNaoFuncionou)}
              <span style={rotuloCampo}>Você já tentou falar com a equipe EduPlay sobre isso?</span>
              {grupoOpcoes("tentouEquipe", tentouEquipe, setTentouEquipe)}
              <span style={rotuloCampo}>O que faria você continuar?</span>
              {grupoOpcoes("oQueFariaContinuar", oQueFariaContinuar, setOQueFariaContinuar)}
              <label style={rotuloCampo}>Quer detalhar o que faria você continuar? (opcional)</label>
              <textarea rows={3} value={oQueFariaContinuarTexto} maxLength={500}
                onChange={(e) => setOQueFariaContinuarTexto(e.target.value)}
                placeholder="Escreva com suas palavras, se quiser"
                style={{ ...input, resize: "vertical" }} />
              {erro && <p role="alert" style={{ color: "#DC2626", fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.5 }}>{erro}</p>}
              <button onClick={avancarEtapa2} style={botaoPrincipal}>Continuar</button>
              <button onClick={() => { setEtapa(1); setErro(""); }} style={botaoSecundario}>Voltar</button>
            </div>
          )}
          {etapa === 3 && (
            <div>
              <span style={{ ...rotuloCampo, marginTop: 8 }}>Confira antes de enviar</span>
              <p style={{ margin: 0, color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.6, overflowWrap: "anywhere" }}>
                Pedido: {tipo === "cancelamento" ? "cancelar o plano" : "pedir reembolso"}<br />
                Motivo principal: {rotulo("motivoPrincipal", motivoPrincipal)}<br />
                Suas palavras: “{motivoDigitado.trim()}”<br />
                O que não funcionou: {rotulo("oQueNaoFuncionou", oQueNaoFuncionou)}<br />
                Tentou falar com a equipe: {rotulo("tentouEquipe", tentouEquipe)}<br />
                O que faria continuar: {rotulo("oQueFariaContinuar", oQueFariaContinuar)}
                {oQueFariaContinuarTexto.trim() ? <> — “{oQueFariaContinuarTexto.trim()}”</> : null}
                {tipo === "estorno" && garantia ? <><br />Pedido pela garantia de 30 dias dos Termos de Uso.</> : null}
              </p>
              <p style={{ margin: "12px 0 0", color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
                {tipo === "cancelamento"
                  ? "O pedido vai para análise da equipe EduPlay. No cartão, cancelar evita nova cobrança e o acesso continua até o fim do período já pago. No Pix, não há renovação automática."
                  : "O pedido vai para análise da equipe EduPlay. Se o reembolso for aprovado, a assinatura é cancelada e o dinheiro volta pelo mesmo meio de pagamento, no prazo do banco/meio de pagamento."}
              </p>
              <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 12, color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.5 }}>
                <input type="checkbox" checked={confirmacaoEntendimento}
                  onChange={(e) => setConfirmacaoEntendimento(e.target.checked)} style={{ marginTop: 3 }} />
                <span>Entendi o que acontece depois do pedido e quero enviar mesmo assim.</span>
              </label>
              {erro && <p role="alert" style={{ color: "#DC2626", fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.5 }}>{erro}</p>}
              <button disabled={ocupado} onClick={enviar} style={botaoPrincipal}>
                {ocupado ? "Enviando..." : tipo === "cancelamento" ? "Enviar pedido de cancelamento" : "Enviar pedido de reembolso"}
              </button>
              <button onClick={() => { setEtapa(2); setErro(""); }} style={botaoSecundario}>Voltar</button>
            </div>
          )}
        </div>
      )}
      <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 8 }}>
          <strong style={{ color: c.texto, fontSize: "0.88rem" }}>Meus pedidos</strong>
          {carregandoPedidos && <p style={{ margin: 0, color: c.textoSub, fontSize: "0.84rem" }}>Carregando seus pedidos...</p>}
          {!carregandoPedidos && erroPedidos && <p role="alert" style={{ margin: 0, color: "#DC2626", fontSize: "0.84rem", lineHeight: 1.5 }}>{erroPedidos}</p>}
          {!carregandoPedidos && !erroPedidos && !pedidos.length && (
            <p style={{ margin: 0, color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55 }}>
              Você ainda não fez nenhum pedido. Quando solicitar cancelamento ou reembolso, ele aparece aqui com o status da análise.
            </p>
          )}
          {pedidos.map((p) => (
            <p key={p.id} style={{ margin: 0, color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.55 }}>
              {NOMES[p.tipo] || p.tipo} · {STATUS[p.status] || p.status}
              {p.criadoEm ? ` · ${new Date(p.criadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}
              {p.motivoRecusa ? <><br />Motivo da recusa: {p.motivoRecusa}</> : null}
            </p>
          ))}
      </div>
    </section>
  );
}
