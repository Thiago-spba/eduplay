// Como esta família recebe a mensagem manual agora.
// Usado no passo 1 do admin: estado sempre visível, sem surpresa no envio.
// Sem aparelho/nunca ligou: recebe na caixa de mensagens do painel.
// Desligou a chavinha: recebe só na caixa do painel, sem push.
export function estadoRecebimento(f) {
  if (!f || f.tipo !== "familia") {
    return { recebe: false, texto: "Não recebe: interessado do demo, ainda sem cadastro no EduPlay." };
  }
  if (f.status !== "ativo") {
    return { recebe: false, texto: "Não recebe: conta desativada ou excluída." };
  }
  if (f.consentimentoDesligadoExplicito === true) {
    return {
      recebe: true,
      soPainel: true,
      texto: "Recebe na caixa de mensagens do painel (sem notificação no celular, porque desligou a chavinha). Vê ao entrar no painel, com selo de nova.",
    };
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
    texto: `Tenta notificar ${f.aparelhosPush || 1} aparelho(s) registrado(s) e a mensagem também fica guardada na caixa do painel. Registro antigo pode ser recusado pelo Firebase e removido no envio; nesse caso, a família ainda vê na caixa do painel.`,
  };
}
