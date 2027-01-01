// Auditoria do Admin em linguagem simples. Nunca mostra e-mail do
// administrador nem código técnico cru quando há tradução conhecida.
const TEMAS = {
  "habito-diario": "Hábito de estudar um pouco todo dia",
  acompanhar: "Acompanhar de perto",
  "cuidar-observar": "Cuidar, prestar atenção e observar",
  "esforco-constancia": "Valorizar esforço e constância",
  "presenca-familia": "Presença da família na aprendizagem",
};

export function dataHoraAuditoria(iso) {
  if (!iso) return "data não registrada";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "data não registrada";
  return d.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).replace(",", " às");
}

const numero = (v) => Number.isFinite(Number(v)) ? Number(v) : null;
const plural = (n, singular, pluralTexto) => `${n} ${n === 1 ? singular : pluralTexto}`;

function humanizarAcao(acao) {
  return String(acao || "acao_registrada")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
}

export function formatarAuditoriaAdmin(item = {}) {
  const d = item.detalhes || {};
  const quando = dataHoraAuditoria(item.criadoEm);
  let titulo = humanizarAcao(item.acao);
  const linhas = [];

  if (item.acao === "mensagem_manual_enviada") {
    titulo = "Mensagem manual enviada";
    if (d.titulo) linhas.push(`“${d.titulo}”`);
    if (numero(d.selecionadas) != null) {
      linhas.push(`${plural(d.selecionadas, "família selecionada", "famílias selecionadas")}`);
    }
    const celular = (numero(d.aceitas) || 0) + (numero(d.parciais) || 0);
    if (celular) linhas.push(`${plural(celular, "família recebeu", "famílias receberam")} no celular`);
    if (numero(d.guardadasPainel)) {
      linhas.push(`${plural(d.guardadasPainel, "mensagem ficou", "mensagens ficaram")} na caixa do painel`);
    }
    if (numero(d.recusadas)) linhas.push(`${plural(d.recusadas, "falha", "falhas")} no envio`);
  } else if (item.acao === "mensagem_manual_programada") {
    titulo = "Mensagem manual programada";
    if (d.titulo) linhas.push(`“${d.titulo}”`);
    if (d.agendadoPara) linhas.push(`para ${dataHoraAuditoria(d.agendadoPara)}`);
    if (numero(d.limite) != null) linhas.push(`limite de ${plural(d.limite, "família", "famílias")}`);
  } else if (item.acao === "mensagem_manual_cancelada") {
    titulo = "Mensagem manual cancelada antes do envio";
    if (d.titulo) linhas.push(`“${d.titulo}”`);
    if (numero(d.processadas) != null) {
      linhas.push(`${plural(d.processadas, "família já processada", "famílias já processadas")} antes do cancelamento`);
    }
  } else if (item.acao === "mensagem_ia_rascunhos") {
    titulo = "Rascunho de mensagem criado com IA";
    if (d.objetivo) linhas.push(`Tema: ${d.objetivo}`);
    if (d.publico) linhas.push(`Público: ${d.publico}`);
  } else if (item.acao === "incentivo_automatico_enviado") {
    titulo = "Mensagens automáticas de incentivo enviadas";
    const tipo = {
      "lembrete-quarta": "quarta-feira",
      "resumo-sexta": "sexta-feira",
      "repeticao-incentivo": "lembrete de incentivo",
    }[d.tipo];
    if (tipo) linhas.push(`Disparo de ${tipo}`);
    if (numero(d.familias) != null) {
      linhas.push(`${plural(d.familias, "família recebeu", "famílias receberam")}`);
    }
    if (numero(d.aparelhos) != null) {
      linhas.push(`${plural(d.aparelhos, "aparelho", "aparelhos")}`);
    }
    const temas = Object.entries(d.temas || {})
      .map(([tema, qtd]) => `${TEMAS[tema] || humanizarAcao(tema)} (${qtd})`);
    if (temas.length) linhas.push(`Temas: ${temas.join("; ")}`);
    const frases = (Array.isArray(d.frases) ? d.frases : [])
      .map((f) => `“${f.titulo || f.fraseId}” (${f.familias || 0})`);
    if (frases.length) linhas.push(`Frases: ${frases.join("; ")}`);
  } else if (item.acao === "incentivo_automatico_pausado") {
    titulo = "Mensagens automáticas de incentivo pausadas";
  } else if (item.acao === "incentivo_automatico_retomado") {
    titulo = "Mensagens automáticas de incentivo retomadas";
  } else if (item.acao === "lembretes_incentivo_cancelados") {
    titulo = "Lembretes automáticos pendentes cancelados";
  } else if (item.acao === "familia_ativar") {
    titulo = "Família ativada";
  } else if (item.acao === "familia_desativar") {
    titulo = "Família desativada";
  } else if (item.acao === "familia_excluir") {
    titulo = "Família excluída";
  } else if (/^financeiro_.*_recusado$/.test(item.acao || "")) {
    titulo = "Pedido financeiro recusado";
  } else if (/^financeiro_.*_executado$/.test(item.acao || "")) {
    titulo = "Pedido financeiro executado";
  } else if (/^financeiro_.*_falhou$/.test(item.acao || "")) {
    titulo = "Pedido financeiro falhou";
  }

  if (d.motivo) linhas.push(`Motivo: ${d.motivo}`);
  return {
    quando,
    titulo,
    detalhe: linhas.filter(Boolean).join(" · "),
    texto: [quando, titulo, ...linhas].filter(Boolean).join(" · "),
  };
}
