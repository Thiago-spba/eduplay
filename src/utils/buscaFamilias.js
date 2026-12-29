// Busca da aba Admin Famílias: aceita série como a pessoa escreve
// ("6", "6ano", "6 ano", "6o ano", "6º ano", "9º") e ignora acento.
export function normalizarBusca(valor) {
  return String(valor || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[º°]/g, "o").replace(/ª/g, "a")
    .replace(/(\d+)\s*o(?=\s*(?:ano|bimestre|bim\b|$|\s))/g, "$1")
    .replace(/(\d+)\s*a(?=\s*(?:serie|$|\s))/g, "$1")
    .replace(/\s+/g, " ").trim();
}

export function textoBuscaFamilia(familia, nomes = {}) {
  const serie = (v) => [v, nomes.series?.[v], String(v || "").replace("ano", " ano")];
  const bim = (v) => [v, nomes.bimestres?.[v], String(v || "").replace("bimestre", " bimestre")];
  return normalizarBusca([
    familia?.responsavel, familia?.email, familia?.status, familia?.categoria,
    ...(familia?.filhos || []).flatMap((x) => [x.nome, ...serie(x.serie), ...bim(x.bimestre)]),
    familia?.interesseDemo?.disciplina, nomes.disciplinas?.[familia?.interesseDemo?.disciplina],
    ...serie(familia?.interesseDemo?.serie), ...bim(familia?.interesseDemo?.bimestre),
    familia?.interesseDemo?.email,
  ].filter(Boolean).join(" "));
}

export function familiaCorrespondeBusca(familia, busca, nomes) {
  const termo = normalizarBusca(busca);
  return !termo || textoBuscaFamilia(familia, nomes).includes(termo);
}
