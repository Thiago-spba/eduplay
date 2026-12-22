// Utilidades de data no fuso de São Paulo, sem dependência do Firebase.
// Ficam fora de services/db.js para o App poder usá-las no boot (landing)
// sem baixar os chunks do Firestore só para saber se é fim de semana.

export const fmtDataSP = (d) =>
  d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Sábado ou domingo no fuso de SP — dia sem missões */
export function ehFimDeSemanaSP(data = new Date()) {
  const dia = new Date(fmtDataSP(data) + "T12:00:00").getDay();
  return dia === 0 || dia === 6;
}
