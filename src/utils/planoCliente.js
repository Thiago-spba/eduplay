// Plano pago vigente no cliente — espelho de functions/plano.js
// (cartaoAtivo/pixValido). Módulo puro para poder testar sem Firebase.
//
// Antes, verificarTrial só reconhecia assinatura de cartão
// (assinaturaAtiva) e ignorava Pix: pai que pagava no Pix continuava
// com a criança bloqueada no paywall. A regra aqui é a mesma do
// servidor — cartão ativo OU Pix pago dentro do período comprado
// (mensal 30 dias, anual 365; registros antigos sem duração = 30).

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

/**
 * Plano pago vigente a partir do documento da criança.
 * Retorna { ativo, tipo: "cartao"|"pix"|null, diasRestantes } —
 * diasRestantes é null no cartão (renova sozinho) e o restante do
 * período no Pix.
 */
export function planoAtivoCliente(dados, agora = new Date()) {
  if (!dados || typeof dados !== "object")
    return { ativo: false, tipo: null, diasRestantes: null };

  if (dados.assinaturaAtiva === true && dados.assinaturaStatus === "ativa")
    return { ativo: true, tipo: "cartao", diasRestantes: null };

  // Cartão cancelado/pausado: acesso até o fim do período já pago
  // (acessoAte gravado pelo webhook), depois bloqueia. Espelho do
  // servidor (functions/plano.js).
  if (["cancelled", "paused"].includes(dados.assinaturaStatus)) {
    const ate = paraDataCliente(dados.acessoAte);
    if (ate && agora.getTime() < ate.getTime())
      return {
        ativo: true,
        tipo: "cartao",
        diasRestantes: Math.ceil((ate.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000)),
        cancelada: true,
        acessoAte: ate,
      };
  }

  if (dados.plano === "pix" && dados.pixStatus === "pago") {
    const inicio = paraDataCliente(dados.assinaturaInicio);
    if (!inicio) return { ativo: false, tipo: null, diasRestantes: null };
    const expira =
      paraDataCliente(dados.pixExpiraEm) ||
      new Date(
        inicio.getTime() +
          (dados.pixDuracaoDias === 365 ? 365 : 30) * 24 * 60 * 60 * 1000,
      );
    const restanteMs = expira.getTime() - agora.getTime();
    if (agora.getTime() >= inicio.getTime() && restanteMs > 0)
      return {
        ativo: true,
        tipo: "pix",
        diasRestantes: Math.ceil(restanteMs / (24 * 60 * 60 * 1000)),
      };
  }
  return { ativo: false, tipo: null, diasRestantes: null };
}

