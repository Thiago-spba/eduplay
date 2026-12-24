// Sobreposição de retângulos na tela (coordenadas de viewport,
// como as de getBoundingClientRect).
//
// Usado pelo controle de letra (Aa): ele só volta a aparecer depois
// da rolagem se nenhum botão estiver embaixo dele. Encostar na
// bordinha (até 2px) não conta como sobrepor — o que incomodava
// era cobrir o canto do botão de ação ("Li, começar!", "Próxima"…).
export function retangulosSobrepoem(a, b, folga = 2) {
  if (!a || !b) return false;
  const largura = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const altura = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return largura > folga && altura > folga;
}

// True se algum retângulo da lista (botões visíveis da tela) fica
// embaixo do retângulo do controle.
export function algumSobreposto(retanguloControle, retangulos) {
  return (retangulos || []).some((r) => retangulosSobrepoem(retanguloControle, r));
}
