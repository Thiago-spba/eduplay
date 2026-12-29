// Regras puras da ativação push, testáveis sem navegador/Firebase.

export function senderDoAppId(appId) {
  const m = String(appId || "").match(/^1:(\d+):/);
  return m ? m[1] : "";
}

export function tokensPushValidos(dados) {
  const tokens = Array.isArray(dados?.pushTokens) ? dados.pushTokens : [];
  return [...new Set(tokens.filter((t) => typeof t === "string" && t.length >= 20 && t.length <= 300))].slice(0, 5);
}

/**
 * Consentimento de mensagens do responsável.
 * - Escolha explícita da chavinha sempre vence.
 * - Conta antiga, sem o campo, mas com aparelho registrado: ela já
 *   tinha tocado em ativar, então continua ligada (sem novo pedido).
 * - Sem campo e sem aparelho: desligado.
 */
export function consentimentoMensagensAtivo(dados) {
  if (typeof dados?.consentimentoMensagens === "boolean") {
    return dados.consentimentoMensagens;
  }
  return tokensPushValidos(dados).length > 0;
}

/**
 * Estado visível da chavinha. A chavinha representa a conta; o texto
 * separa isso do aparelho atual, que pode estar sem registro ou com
 * a permissão bloqueada pelo navegador/sistema.
 */
export function estadoChaveMensagens({
  dados,
  configurado = true,
  suportado = true,
  permissao = "default",
  aparelhoRegistrado = false,
} = {}) {
  const ligado = consentimentoMensagensAtivo(dados);
  if (!configurado) return ligado ? "ligado-preparando" : "preparando";
  if (!suportado) return ligado ? "ligado-nao-suportado" : "nao-suportado";
  if (permissao === "denied") return ligado ? "ligado-bloqueado" : "bloqueado";
  if (!ligado) return "desligado";
  return aparelhoRegistrado ? "ligado" : "ligado-outro-aparelho";
}

export function chaveMensagensLigada(estado) {
  return String(estado || "").startsWith("ligado");
}

export function tokensComNovo(existentes, novo, limite = 5) {
  const lista = Array.isArray(existentes)
    ? existentes.filter((t) => typeof t === "string" && t.length >= 20 && t.length <= 300)
    : [];
  const semNovo = lista.filter((t) => t !== novo);
  return [...semNovo.slice(-(limite - 1)), novo];
}

export function mensagemErroPush(erro) {
  const codigo = String(erro?.code || erro?.name || "");
  const texto = String(erro?.message || erro || "");
  const tudo = `${codigo} ${texto}`.toLowerCase();
  if (tudo.includes("permission-denied") || tudo.includes("insufficient permissions")) {
    return "O aparelho liberou as notificações, mas o EduPlay não conseguiu guardar este aparelho na sua conta. Saia e entre de novo no painel; se continuar, avise o suporte com esta mensagem.";
  }
  if (tudo.includes("failed-service-worker") || tudo.includes("service worker") || tudo.includes("registration")) {
    return "O Chrome não conseguiu registrar o serviço de avisos do EduPlay. Feche a aba, abra o EduPlay de novo no Chrome e ligue a chavinha de novo; se continuar, limpe os dados do site nas configurações do Chrome.";
  }
  if (tudo.includes("invalid-vapid") || tudo.includes("vapid") || tudo.includes("applicationserverkey") || tudo.includes("invalidstate")) {
    return "A chave de avisos deste aparelho ficou desatualizada. Desative e ative as notificações do site nas configurações do Chrome e tente de novo.";
  }
  if (tudo.includes("messaging/") || tudo.includes("fcm") || tudo.includes("token")) {
    return "O serviço de notificações não entregou o registro deste aparelho. Confira a internet, feche e abra o Chrome e tente ligar a chavinha de novo.";
  }
  if (tudo.includes("network") || tudo.includes("unavailable") || tudo.includes("offline")) {
    return "A conexão falhou durante a ativação. Confira a internet e tente ligar a chavinha de novo.";
  }
  return "Não consegui ligar as mensagens neste aparelho. Feche a aba, abra o EduPlay no Chrome e tente de novo.";
}
