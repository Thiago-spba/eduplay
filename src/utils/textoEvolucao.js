// Gramática do card Evolução: semana é feminina ("nesta semana",
// "na anterior", "à semana anterior"); mês e bimestre são
// masculinos. Missão também concorda em número nos dois períodos.
const PERIODOS = {
  semana: { rotulo: "semana", neste: "nesta", anterior: "na anterior", relacao: "à semana anterior" },
  mes: { rotulo: "mês", neste: "neste", anterior: "no anterior", relacao: "ao mês anterior" },
  bimestre: { rotulo: "bimestre", neste: "neste", anterior: "no anterior", relacao: "ao bimestre anterior" },
};

export function rotuloPeriodoEvolucao(visao) {
  return (PERIODOS[visao] || PERIODOS.semana).rotulo;
}

const missoesTexto = (n) => `${n} ${n === 1 ? "missão" : "missões"}`;

export function textoComparacaoEvolucao(comp, visao = "semana") {
  const periodo = PERIODOS[visao] || PERIODOS.semana;
  if (!comp || comp.diferencaMedia === null) {
    return "Ainda não há sessões avaliadas nos dois períodos para comparar a média.";
  }
  if (comp.amostraPequena) {
    return `Ainda é cedo para concluir tendência: foram ${missoesTexto(comp.missoesAtual)} ${periodo.neste} ${periodo.rotulo} e ${missoesTexto(comp.missoesAnterior)} ${periodo.anterior} (o mínimo para comparar é 5 em cada um).`;
  }
  const base = `(${missoesTexto(comp.missoesAtual)} agora, ${missoesTexto(comp.missoesAnterior)} antes)`;
  if (comp.diferencaMedia > 0) {
    return `A média das sessões subiu ${comp.diferencaMedia} ${comp.diferencaMedia === 1 ? "ponto" : "pontos"} em relação ${periodo.relacao} ${base}.`;
  }
  if (comp.diferencaMedia < 0) {
    const pontos = Math.abs(comp.diferencaMedia);
    return `A média das sessões ficou ${pontos} ${pontos === 1 ? "ponto" : "pontos"} abaixo ${periodo.relacao === "à semana anterior" ? "da semana anterior" : periodo.relacao.replace("ao ", "do ")} ${base}. Vale olhar junto o que foi mais difícil, sem cobrança.`;
  }
  return `A média das sessões ficou igual à ${periodo.relacao === "à semana anterior" ? "da semana anterior" : periodo.relacao.replace("ao ", "do ")} ${base}.`;
}
