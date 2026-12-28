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
    cartaoAgendado: false, primeiraCobrancaEm: null,
  };
  if (!dados || typeof dados !== "object") return vazio;

  const inicioCartao = inicioCartaoCliente(dados);
  const agendado = dados.assinaturaStatus === "agendada" &&
    !!inicioCartao && inicioCartao.getTime() > agora.getTime();
  const extra = {
    cartaoAgendado: agendado,
    primeiraCobrancaEm: agendado ? inicioCartao : null,
  };

  // Cartão agendado cujo início já chegou vale como ativo, mesmo
  // antes de o job diário trocar o status.
  if ((dados.assinaturaAtiva === true && dados.assinaturaStatus === "ativa") ||
      (dados.assinaturaStatus === "agendada" && inicioCartao &&
       inicioCartao.getTime() <= agora.getTime()))
    return { ativo: true, tipo: "cartao", diasRestantes: null, expiraEm: null, ...extra };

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
