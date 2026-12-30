// Card de carência do cartão no painel do responsável.
// Cobrança recorrente recusada: cartaoCobrancaStatus "recusada" e
// fim da carência em cartaoPeriodoPagoAte (3 dias). Texto aprovado
// por Thiago em 28/12/2026 às 20:03. Módulo puro para testar sem
// Firebase; espelha a elegibilidade do push em functions/push.js.

function paraData(valor) {
  if (!valor) return null;
  if (typeof valor.toDate === "function") {
    try {
      const d = valor.toDate();
      return d instanceof Date && !isNaN(d) ? d : null;
    } catch {
      return null;
    }
  }
  const d = new Date(valor);
  return isNaN(d) ? null : d;
}

function expiracaoPix(dados) {
  const expira = paraData(dados?.pixExpiraEm);
  if (expira) return expira;
  const inicio = paraData(dados?.assinaturaInicio);
  if (!inicio) return null;
  const dias = Number(dados?.pixDuracaoDias) > 0
    ? Number(dados.pixDuracaoDias) : 30;
  return new Date(inicio.getTime() + dias * 24 * 60 * 60 * 1000);
}

function pixValido(dados, agora) {
  if (!dados || dados.plano !== "pix" || dados.pixStatus !== "pago") return false;
  const inicio = paraData(dados.assinaturaInicio);
  const expira = expiracaoPix(dados);
  return !!inicio && !!expira &&
    agora.getTime() >= inicio.getTime() && agora.getTime() < expira.getTime();
}

export function avisoCarenciaCartao({ filhos = [], agora = new Date(), aprendizagem = null } = {}) {
  const ativas = (Array.isArray(filhos) ? filhos : [])
    .filter((c) => c && c.status !== "inativo");
  if (!ativas.length) return null;

  const candidatos = ativas
    .filter((c) => c.cartaoCobrancaStatus === "recusada" &&
      c.assinaturaStatus === "ativa")
    .map((c) => ({
      crianca: c,
      fimCarencia: paraData(c.cartaoPeriodoPagoAte),
      ultimaCobrancaEm: paraData(c.cartaoUltimaCobrancaEm),
    }))
    .filter((x) => x.fimCarencia && x.fimCarencia.getTime() > agora.getTime() &&
      (!x.ultimaCobrancaEm || x.ultimaCobrancaEm.getTime() <= agora.getTime()))
    .sort((a, b) => a.fimCarencia.getTime() - b.fimCarencia.getTime());
  if (!candidatos.length) return null;

  const { crianca, fimCarencia } = candidatos[0];
  const dias = Math.ceil(
    (fimCarencia.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000));
  if (dias < 1 || dias > 3) return null;

  // Regularizou por Pix vigente ou cobrança paga além da carência:
  // o card some na hora.
  if (ativas.some((c) => pixValido(c, agora))) return null;
  if (ativas.some((c) => c.cartaoCobrancaStatus === "paga" &&
      paraData(c.cartaoPeriodoPagoAte)?.getTime() > fimCarencia.getTime())) {
    return null;
  }

  // Nome só quando é inequívoco (um filho ativo); família com vários
  // filhos recebe título neutro, nunca o nome errado.
  const nome = ativas.length === 1
    ? String(crianca.nome || "").trim().split(/\s+/)[0] || null
    : null;
  const dataFim = fimCarencia.toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
  const prazo = dias === 1 ? "1 dia" : `${dias} dias`;

  // Aprendizagem real, sem inventar (Thiago 30/12): só entra número
  // que existe; sem missão concluída, nenhuma dedicação é afirmada.
  const missoes = Number(aprendizagem?.missoesConcluidas) || 0;
  const diasEstudo = Number(aprendizagem?.diasEstudo) || 0;
  const media = Number(aprendizagem?.media);
  const sessoes = Number(aprendizagem?.sessoes) || 0;
  const fato = missoes > 0
    ? ` Até aqui, ${nome || "sua família"} concluiu ${missoes} ${missoes === 1 ? "missão" : "missões"}${diasEstudo > 0 ? ` em ${diasEstudo} ${diasEstudo === 1 ? "dia" : "dias"} de estudo` : ""}${sessoes > 0 && Number.isFinite(media) ? `, com média de ${Math.round(media)}% em ${sessoes} ${sessoes === 1 ? "sessão avaliada" : "sessões avaliadas"}` : ""}.`
    : " O progresso já salvo continua guardado.";
  return {
    dias,
    fimCarencia,
    selo: `Carência até ${dataFim}`,
    titulo: nome ? `${nome} continua no ritmo` : "As missões continuam no ritmo",
    texto: `A renovação no cartão não passou desta vez, mas o acesso está garantido por mais ${prazo}.${fato} Regularize para não interromper essa dedicação: a constância é o que faz a educação avançar, um dia de estudo de cada vez.`,
    botao: "Regularizar pagamento",
    nota: "Sem multa e sem constrangimento. Você pode atualizar o cartão ou renovar no Pix.",
  };
}
