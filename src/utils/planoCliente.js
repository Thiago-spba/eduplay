// Plano pago vigente no cliente — espelho de functions/plano.js
// (cartaoAtivo/cartaoAgendado/pixValido). Módulo puro para poder
// testar sem Firebase.
//
// Regras: cartão ativo OU cartão agendado cujo início já chegou OU
// Pix pago dentro do período comprado. Renovação Pix antecipada
// empilha na expiração (pixExpiraEm manda). Cartão autorizado durante
// o Pix fica "agendada" até a primeira cobrança, que só acontece
// quando o Pix acabar — sem cobrança duplicada.

export function paraDataCliente(valor) {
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

export function expiracaoPixCliente(dados) {
  if (!dados) return null;
  const expira = paraDataCliente(dados.pixExpiraEm);
  if (expira) return expira;
  const inicio = paraDataCliente(dados.assinaturaInicio);
  if (!inicio) return null;
  const dias = Number(dados.pixDuracaoDias) > 0
    ? Number(dados.pixDuracaoDias) : 30;
  return new Date(inicio.getTime() + dias * 24 * 60 * 60 * 1000);
}

function dataSPCliente(d) {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}
function diasUteisTrialCliente(inicio, agora) {
  const cursor = new Date(dataSPCliente(inicio) + "T12:00:00Z");
  const hoje = new Date(dataSPCliente(agora) + "T12:00:00Z");
  let passados = 0;
  while (cursor < hoje) {
    const dia = cursor.getUTCDay();
    if (dia !== 0 && dia !== 6) passados++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return passados;
}
export function fimTrialCliente(dados, agora = new Date()) {
  const inicio = paraDataCliente(dados?.trialInicioResponsavel) ||
    paraDataCliente(dados?.trialInicio) || paraDataCliente(dados?.criadoEm);
  if (!inicio || inicio.getTime() > agora.getTime()) return null;
  if (diasUteisTrialCliente(inicio, agora) >= 5) return null;
  const cursor = new Date(inicio);
  for (let i = 0; i < 21 && diasUteisTrialCliente(inicio, cursor) < 5; i++) {
    cursor.setTime(cursor.getTime() + 24 * 60 * 60 * 1000);
  }
  return cursor.getTime() > agora.getTime() ? cursor : null;
}

function inicioCartaoCliente(dados) {
  return paraDataCliente(dados?.primeiraCobrancaCartaoEm) ||
    paraDataCliente(dados?.assinaturaCartaoInicio);
}

/**
 * Plano pago vigente a partir do documento da criança.
 * Retorna { ativo, tipo: "cartao"|"pix"|null, diasRestantes,
 * expiraEm, cartaoAgendado, primeiraCobrancaEm }.
 */
export function planoAtivoCliente(dados, agora = new Date()) {
  const vazio = {
    ativo: false, tipo: null, diasRestantes: null, expiraEm: null,
    cartaoAgendado: false, primeiraCobrancaEm: null, ponteTipo: null,
  };
  if (!dados || typeof dados !== "object" || dados.status === "inativo") return vazio;

  const inicioCartao = inicioCartaoCliente(dados);
  const agendado = dados.assinaturaStatus === "agendada" &&
    !!inicioCartao && inicioCartao.getTime() > agora.getTime();
  const extra = {
    cartaoAgendado: agendado,
    primeiraCobrancaEm: agendado ? inicioCartao : null,
    ponteTipo: null,
  };

  const pagoAte = paraDataCliente(dados.cartaoPeriodoPagoAte);
  const cobrancaRuim = ["recusada", "reembolsada", "chargeback", "mediacao"]
    .includes(dados.cartaoCobrancaStatus);
  const limiteCartao = pagoAte
    ? pagoAte.getTime() + (dados.cartaoCobrancaStatus === "paga" ? 3 * 86400000 : 0)
    : null;
  const periodoCartaoVencido = !!limiteCartao &&
    (agora.getTime() > limiteCartao ||
      (cobrancaRuim && pagoAte.getTime() <= agora.getTime()));
  // Cartão agendado cujo início já chegou vale como ativo, mesmo
  // antes de o job diário trocar o status — mas só dentro do período
  // pago/carência gravado pelo servidor quando ele existe.
  if (!periodoCartaoVencido && !(cobrancaRuim && !pagoAte) &&
      ((dados.assinaturaAtiva === true && dados.assinaturaStatus === "ativa") ||
      (dados.assinaturaStatus === "agendada" && inicioCartao &&
       inicioCartao.getTime() <= agora.getTime())))
    return { ativo: true, tipo: "cartao", diasRestantes: null, expiraEm: pagoAte, ...extra };
  // Agendada durante Pix, período já pago ou teste grátis: quem libera
  // até a primeira cobrança é esse período vigente — nunca "null dias".
  if (agendado) {
    const ponte = paraDataCliente(dados.acessoAte);
    const expiraPixPonte = dados.plano === "pix" && dados.pixStatus === "pago"
      ? expiracaoPixCliente(dados) : null;
    const fimTrial = fimTrialCliente(dados, agora);
    const candidatos = [
      ponte && ponte.getTime() > agora.getTime()
        ? { fim: ponte, ponteTipo: "cartao_pago", tipo: "cartao", ativo: true } : null,
      expiraPixPonte && expiraPixPonte.getTime() > agora.getTime()
        ? { fim: expiraPixPonte, ponteTipo: "pix", tipo: "pix", ativo: true } : null,
      fimTrial
        ? { fim: fimTrial, ponteTipo: "trial", tipo: null, ativo: false } : null,
    ].filter(Boolean).sort((a, b) => b.fim.getTime() - a.fim.getTime());
    const escolhido = candidatos[0];
    if (escolhido) {
      return {
        ativo: escolhido.ativo,
        tipo: escolhido.tipo,
        diasRestantes: Math.max(1,
          Math.ceil((escolhido.fim.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000))),
        expiraEm: escolhido.fim,
        ...extra,
        ponteTipo: escolhido.ponteTipo,
      };
    }
    return { ...vazio, ...extra };
  }

  // Cartão cancelado/pausado: acesso até o fim do período já pago
  // (acessoAte gravado pelo webhook), depois bloqueia. Se o Pix
  // vigente vai além, é ele que manda no restante exibido.
  if (["cancelled", "paused"].includes(dados.assinaturaStatus)) {
    const ate = paraDataCliente(dados.acessoAte);
    const expiraPix = dados.plano === "pix" && dados.pixStatus === "pago"
      ? expiracaoPixCliente(dados) : null;
    const fim = [ate, expiraPix].filter(Boolean)
      .sort((a, b) => b.getTime() - a.getTime())[0] || null;
    if (fim && agora.getTime() < fim.getTime())
      return {
        ativo: true,
        tipo: expiraPix && fim.getTime() === expiraPix.getTime() ? "pix" : "cartao",
        diasRestantes: Math.ceil((fim.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000)),
        expiraEm: fim,
        cancelada: true,
        acessoAte: ate,
        ...extra,
      };
  }

  // Ponte de período já pago (acessoAte, só servidor grava): espelho
  // do irmão para criança nova — mesma régua de functions/plano.js.
  if (!["refunded", "charged_back", "in_mediation"].includes(dados.pixStatus) &&
      !["recusada", "reembolsada", "chargeback", "mediacao"].includes(dados.cartaoCobrancaStatus)) {
    const ponte = paraDataCliente(dados.acessoAte);
    if (ponte && ponte.getTime() > agora.getTime())
      return {
        ativo: true, tipo: "cartao",
        diasRestantes: Math.ceil((ponte.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000)),
        expiraEm: ponte, ...extra,
      };
  }

  if (dados.plano === "pix" && dados.pixStatus === "pago") {
    const inicio = paraDataCliente(dados.assinaturaInicio);
    if (!inicio) return { ...vazio, ...extra };
    const expira = expiracaoPixCliente(dados);
    const restanteMs = expira ? expira.getTime() - agora.getTime() : 0;
    if (agora.getTime() >= inicio.getTime() && restanteMs > 0)
      return {
        ativo: true,
        tipo: "pix",
        diasRestantes: Math.ceil(restanteMs / (24 * 60 * 60 * 1000)),
        expiraEm: expira,
        ...extra,
      };
  }
  return { ...vazio, ...extra };
}
