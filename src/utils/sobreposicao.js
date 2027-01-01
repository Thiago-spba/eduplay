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

// Área (px²) em que dois retângulos se sobrepõem; 0 se só encostam.
export function areaSobreposicao(a, b) {
  if (!a || !b) return 0;
  const largura = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const altura = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return largura > 0 && altura > 0 ? largura * altura : 0;
}

// Escolhe a posição vertical do Aa: botão/link/campo embaixo é
// proibido (inclusive na largura expandida A−/A+, quando houver
// posição assim); entre as posições permitidas, vence primeiro a
// que cobre menos superfície de cartão e depois menos área de
// texto — em tela densa/fonte máxima ele não some, mas procura o
// vão/borda mais livre em vez de ficar sobre o cartão. Empate:
// posição mais baixa.
export function escolherPosicaoControle({
  candidatos = [], interativos = [], textos = [], superficies = [], retangulo,
} = {}) {
  if (typeof retangulo !== "function") return null;
  const avaliar = (largura) => candidatos
    .map((baixo) => {
      const ret = retangulo(baixo, largura);
      return {
        baixo,
        cobreInterativo: algumSobreposto(ret, interativos),
        areaSuperficie: (superficies || []).reduce(
          (total, superficie) => total + areaSobreposicao(ret, superficie), 0,
        ),
        areaTexto: (textos || []).reduce(
          (total, texto) => total + areaSobreposicao(ret, texto), 0,
        ),
      };
    })
    .filter((item) => !item.cobreInterativo)
    .sort((a, b) => a.areaSuperficie - b.areaSuperficie ||
          a.areaTexto - b.areaTexto || a.baixo - b.baixo);
  // Primeiro tenta já reservando a largura expandida; se a tela for
  // densa demais para isso, garante ao menos o Aa recolhido livre
  // de interativos e com a menor cobertura de texto possível.
  return avaliar(92)[0]?.baixo ?? avaliar(47)[0]?.baixo ?? null;
}
