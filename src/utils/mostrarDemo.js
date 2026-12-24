// Quem vê o convite da demonstração/mini-missão grátis (decisão do
// Thiago, 24/12/2026): só visitante sem acesso. Quem já está dentro
// — plano pago ativo OU período gratuito (trial) ativo — não vê
// convite de teste em lugar nenhum: já tem as missões de verdade.
// Conta sem plano (expirada ou nunca assinou) e visitante sem login
// continuam vendo, é para eles que a amostra existe.
//
// `acessoAtivo` vem da conferência do plano da criança salva neste
// aparelho (verificarTrial: true = pago ou trial vigente). Enquanto
// confere (null) ou se a conferência falhou ("erro"), com código
// salvo o convite fica escondido para não piscar na cara de quem
// paga; sem código salvo é visitante e vê na hora.
export function mostrarConviteDemo({ codigoSalvo = "", planoExpirado = false, responsavelLogado = false } = {}) {
  // Responsável logado vai direto ao painel; o convite na landing
  // só piscaria antes do redirecionamento para quem já paga.
  if (responsavelLogado) return false;
  if (!codigoSalvo) return true;
  return planoExpirado === true;
}
