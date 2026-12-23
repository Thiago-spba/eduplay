// Utilidades de data no fuso de São Paulo, sem dependência do Firebase.
// Ficam fora de services/db.js para o App poder usá-las no boot (landing)
// sem baixar os chunks do Firestore só para saber se é fim de semana.

/**
 * Data no formato AAAA-MM-DD (fuso SP). Sem argumento = hoje.
 * (O useTimer chama fmtDataSP() para "hoje"; sem o padrão, a chamada
 * lançava TypeError e a criança caía no ErrorBoundary ao entrar.)
 * Data inválida também cai para hoje em vez de derrubar a tela.
 */
export const fmtDataSP = (d = new Date()) => {
  const data = d == null ? new Date() : d instanceof Date ? d : new Date(d);
  const valida = !isNaN(data) ? data : new Date();
  return valida.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
};

/** Sábado ou domingo no fuso de SP — dia sem missões */
export function ehFimDeSemanaSP(data = new Date()) {
  const dia = new Date(fmtDataSP(data) + "T12:00:00").getDay();
  return dia === 0 || dia === 6;
}
