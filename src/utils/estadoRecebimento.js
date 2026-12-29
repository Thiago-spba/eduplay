// Por que esta família recebe ou não recebe a mensagem manual agora.
// Usado no passo 1 do admin: estado sempre visível, sem surpresa no envio.
export function estadoRecebimento(f, limitesHoje = []) {
  if (!f || f.tipo !== "familia") {
    return { recebe: false, texto: "Não recebe: interessado do demo, ainda sem cadastro no EduPlay." };
  }
  if (f.status !== "ativo") {
    return { recebe: false, texto: "Não recebe: conta desativada ou excluída." };
  }
  if (f.consentimentoMensagens !== true) {
    return { recebe: false, texto: "Não recebe: chavinha “Aceitar mensagens do EduPlay” desligada. Peça para ligar em Config." };
  }
  if (!f.pushAtivado) {
    return { recebe: false, texto: "Não recebe ainda: chavinha ligada, mas nenhum aparelho registrado. Peça para abrir Config e tocar em “Receber também neste aparelho”." };
  }
  if (limitesHoje.includes(f.id)) {
    return { recebe: false, texto: "Não recebe outra hoje: já foi enviada 1 mensagem manual para esta família hoje (limite diário)." };
  }
  return {
    recebe: true,
    texto: `Recebe: chavinha ligada e ${f.aparelhosPush || 1} aparelho(s) registrado(s).`,
  };
}
