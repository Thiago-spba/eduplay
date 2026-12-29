// Regras puras da ativação push, testáveis sem navegador/Firebase.

export function senderDoAppId(appId) {
  const m = String(appId || "").match(/^1:(\d+):/);
  return m ? m[1] : "";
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
    return "O Chrome não conseguiu registrar o serviço de avisos do EduPlay. Feche a aba, abra o EduPlay de novo no Chrome e toque em ativar; se continuar, limpe os dados do site nas configurações do Chrome.";
  }
  if (tudo.includes("invalid-vapid") || tudo.includes("vapid") || tudo.includes("applicationserverkey") || tudo.includes("invalidstate")) {
    return "A chave de avisos deste aparelho ficou desatualizada. Desative e ative as notificações do site nas configurações do Chrome e tente de novo.";
  }
  if (tudo.includes("messaging/") || tudo.includes("fcm") || tudo.includes("token")) {
    return "O serviço de notificações não entregou o registro deste aparelho. Confira a internet, feche e abra o Chrome e tente ativar de novo.";
  }
  if (tudo.includes("network") || tudo.includes("unavailable") || tudo.includes("offline")) {
    return "A conexão falhou durante a ativação. Confira a internet e tente de novo.";
  }
  return "Não consegui ativar os avisos neste aparelho. Feche a aba, abra o EduPlay no Chrome e tente de novo.";
}
