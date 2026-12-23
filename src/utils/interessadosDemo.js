// Exportação da lista de interessados da demonstração (admin).
const campoCsv = (valor) => {
  const texto = String(valor ?? "");
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};

export function interessadosParaCsv(interessados = []) {
  const cabecalho = [
    "email", "data", "origem", "serie", "bimestre", "disciplina",
    "status", "consentimento_novidades", "verificacao_email",
  ];
  const linhas = interessados.map((item) => [
    item.email,
    item.criadoEm,
    item.origem,
    item.serie,
    item.bimestre,
    item.disciplina,
    item.status,
    item.consentimentoNovidades ? "sim" : "nao",
    item.verificacaoStatus,
  ].map(campoCsv).join(";"));
  return [cabecalho.join(";"), ...linhas].join("\n");
}
