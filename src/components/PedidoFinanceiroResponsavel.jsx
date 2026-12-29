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

export default function PedidoFinanceiroResponsavel({ c }) {
  const [tipo, setTipo] = useState("cancelamento");
  const [motivo, setMotivo] = useState("");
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

  const enviar = async () => {
    if (motivo.trim().length < 5) {
      setErro("Conte em poucas palavras o motivo do pedido.");
      return;
    }
    const rotulo = tipo === "cancelamento" ? "cancelar o plano" : "pedir reembolso";
    if (!window.confirm(`Confirmar o pedido para ${rotulo}? Ele vai para análise da equipe EduPlay.`)) return;
    setOcupado(true); setErro(""); setAviso("");
    try {
      const resp = await chamar("solicitarCancelamentoReembolso", {
        tipo, motivo: motivo.trim(), garantia30Dias: tipo === "estorno" && garantia,
      });
      setAviso(resp.jaExistia
        ? "Você já tem um pedido igual aguardando análise. Não duplicamos."
        : "Pedido recebido. Ele aparece para a equipe EduPlay analisar; você acompanha o status aqui.");
      setMotivo(""); setGarantia(false);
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

  return (
    <section style={{ background: c.card, border: `2px solid ${c.borda}`, borderRadius: 20, padding: 20, marginTop: 16 }}>
      <h3 style={{ margin: "0 0 8px", color: c.texto, fontSize: "1rem" }}>Cancelar plano ou pedir reembolso</h3>
      <p style={{ margin: "0 0 14px", color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.55 }}>
        Faça o pedido aqui mesmo. Ele vai para a equipe EduPlay analisar, sem precisar mandar e-mail.
        No cartão, cancelar evita nova cobrança e o acesso continua até o fim do período já pago.
        No Pix, não há renovação automática.
      </p>
      <label style={{ display: "block", fontWeight: 900, color: c.textoSub, fontSize: "0.8rem", marginBottom: 6 }}>O que você quer?</label>
      <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={input}>
        <option value="cancelamento">Cancelar o plano</option>
        <option value="estorno">Pedir reembolso</option>
      </select>
      {tipo === "estorno" && <p style={{ margin: "8px 0 0", color: c.textoSub, fontSize: "0.84rem", lineHeight: 1.5 }}>Reembolso é a devolução do dinheiro pago, após análise.</p>}
      <label style={{ display: "block", fontWeight: 900, color: c.textoSub, fontSize: "0.8rem", margin: "14px 0 6px" }}>Motivo</label>
      <textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)}
        placeholder="Conte em poucas palavras o motivo" style={{ ...input, resize: "vertical" }} />
      {tipo === "estorno" && (
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 12, color: c.textoSub, fontSize: "0.86rem", lineHeight: 1.5 }}>
          <input type="checkbox" checked={garantia} onChange={(e) => setGarantia(e.target.checked)} style={{ marginTop: 3 }} />
          <span>Estou pedindo pela garantia de 30 dias dos Termos de Uso. A garantia é de 30 dias após o primeiro pagamento, com as condições dos Termos; o pedido pode ser feito até 7 dias depois do fim desses 30 dias.</span>
        </label>
      )}
      {erro && <p role="alert" style={{ color: "#DC2626", fontWeight: 800, fontSize: "0.86rem" }}>{erro}</p>}
      {aviso && <p role="status" style={{ color: "#0F6E56", fontWeight: 800, fontSize: "0.86rem", lineHeight: 1.5 }}>{aviso}</p>}
      <button disabled={ocupado} onClick={enviar} style={{
        marginTop: 14, minHeight: 48, width: "100%", borderRadius: 14, border: "none",
        background: "#DC2626", color: "#fff", fontWeight: 900, fontSize: "0.92rem",
        cursor: ocupado ? "not-allowed" : "pointer", opacity: ocupado ? 0.6 : 1,
        fontFamily: "'Nunito', sans-serif",
      }}>
        {ocupado ? "Enviando..." : tipo === "cancelamento" ? "Solicitar cancelamento" : "Solicitar reembolso"}
      </button>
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
