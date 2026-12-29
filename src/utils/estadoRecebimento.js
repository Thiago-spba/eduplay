// Como esta família recebe a mensagem manual agora.
// Usado no passo 1 do admin: estado sempre visível, sem surpresa no envio.
// Sem aparelho/nunca ligou: recebe na caixa de mensagens do painel.
// Desligou a chavinha: recebe só na caixa do painel, sem push.
export function estadoRecebimento(f, limitesHoje = []) {
  if (!f || f.tipo !== "familia") {
    return { recebe: false, texto: "Não recebe: interessado do demo, ainda sem cadastro no EduPlay." };
  }
  if (f.status !== "ativo") {
    return { recebe: false, texto: "Não recebe: conta desativada ou excluída." };
  }
  if (f.consentimentoDesligadoExplicito === true && !limitesHoje.includes(f.id)) {
    return {
      recebe: true,
      soPainel: true,
      texto: "Recebe na caixa de mensagens do painel (sem notificação no celular, porque desligou a chavinha). Vê ao entrar no painel, com selo de nova.",
    };
  }
  if (limitesHoje.includes(f.id)) {
    return { recebe: false, texto: "Não recebe outra hoje: já foi enviada 1 mensagem manual para esta família hoje (limite diário)." };
  }
  if (!f.pushAtivado || f.consentimentoMensagens !== true) {
    return {
      recebe: true,
      soPainel: true,
      texto: "Recebe na caixa de mensagens do painel (sem notificação no celular, porque ainda não ativou os avisos). Vê ao entrar no painel, com selo de nova.",
    };
  }
  return {
    recebe: true,
    texto: `Recebe notificação no celular (${f.aparelhosPush || 1} aparelho(s)) e a mensagem também fica guardada na caixa do painel.`,
  };
}
