// Aviso de renovação do Pix na última semana (painel do responsável).
// Texto humanizado pedido pelo Thiago em 28/12/2026 às 19:18,
// aguardando a aprovação da prévia antes da produção. Sem promessa
// de resultado: continuidade, cobrança e cancelamento são fatos do
// plano. Módulo puro para testar sem Firebase.

export function avisoRenovacaoPix({ plano, nome, familiaTemCartao = false } = {}) {
  if (!plano || plano.tipo !== "pix" || !plano.ativo) return null;
  if (plano.cartaoAgendado || familiaTemCartao) return null;
  const dias = Number(plano.diasRestantes);
  if (!Number.isFinite(dias) || dias < 1 || dias > 7) return null;

  const primeiroNome = String(nome || "").trim().split(/\s+/)[0] || "seu filho";
  const selo = dias === 7
    ? "Falta só uma semana"
    : dias === 1
      ? "Falta só 1 dia"
      : `Faltam só ${dias} dias`;
  const prazo = dias === 1 ? "1 dia" : `${dias} dias`;

  return {
    dias,
    selo,
    titulo: `Não deixe ${primeiroNome} perder o ritmo que conquistou`,
    texto: `Você acompanhou de perto: cada missão feita virou confiança para a próxima. Seu Pix termina em ${prazo}, mas ${primeiroNome} não precisa parar bem agora.`,
    textoCartao: "Ativando no cartão, você garante a continuidade sem precisar lembrar de renovar todo mês. A primeira cobrança só entra quando o Pix acabar — nada de pagar duas vezes pelo mesmo período. E, se um dia precisar parar, cancela quando quiser, sem fidelidade.",
    botaoCartao: `Quero manter ${primeiroNome} no ritmo`,
    botaoPix: "Prefiro renovar no Pix",
    nota: "No Pix, os dias que ainda restam são somados. Você não perde nenhum.",
  };
}
