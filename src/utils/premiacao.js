// ── Premiação combinada: dispara só ao atingir a meta do período ──
// Antes a festa aparecia TODO dia em que as missões do dia eram concluídas,
// ignorando a frequência combinada (semanal/quinzenal/mensal/bimestral).
// Agora: só no fim do período (último dia útil), com TODAS as missões do
// período concluídas, uma única vez por período (registro em periodosVistos).
// Graça de 7 dias: quem concluiu na sexta e só abriu na segunda ainda vê a
// festa do período anterior — uma vez só.

const FREQUENCIAS = ["Semanal", "Quinzenal", "Mensal", "Bimestral"];

function partes(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return { y, m, d };
}
function iso(y, m, d) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function somarDias(dataISO, n) {
  const dt = new Date(`${dataISO}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}
function diaSemana(dataISO) {
  return new Date(`${dataISO}T12:00:00Z`).getUTCDay(); // 0 = domingo
}
function ultimoDiaMes(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
function recuarParaDiaUtil(dataISO) {
  let s = dataISO;
  while (diaSemana(s) === 0 || diaSemana(s) === 6) s = somarDias(s, -1);
  return s;
}

export function normalizarFreq(freq) {
  return FREQUENCIAS.includes(freq) ? freq : "Semanal";
}

/**
 * Período da premiação que contém hojeISO (data em America/Sao_Paulo).
 * Retorna { chave, inicio, fimUtil, fimCalendario } em ISO.
 * Semanal: segunda a sexta. Quinzenal: dias 1–15 / 16–fim do mês.
 * Mensal: mês inteiro. Bimestral: pares de meses (jan–fev, mar–abr, ...).
 */
export function periodoPremio(freq, hojeISO) {
  const f = normalizarFreq(freq);
  const { y, m, d } = partes(hojeISO);
  if (f === "Semanal") {
    const segunda = somarDias(hojeISO, -((diaSemana(hojeISO) + 6) % 7));
    return {
      chave: `semanal-${segunda}`,
      inicio: segunda,
      fimUtil: somarDias(segunda, 4), // sexta
      fimCalendario: somarDias(segunda, 6), // domingo
    };
  }
  if (f === "Quinzenal") {
    const metade = d <= 15 ? 1 : 2;
    const inicio = iso(y, m, metade === 1 ? 1 : 16);
    const fimCalendario = iso(y, m, metade === 1 ? 15 : ultimoDiaMes(y, m));
    return {
      chave: `quinzenal-${y}-${String(m).padStart(2, "0")}-${metade}`,
      inicio,
      fimUtil: recuarParaDiaUtil(fimCalendario),
      fimCalendario,
    };
  }
  if (f === "Mensal") {
    const fimCalendario = iso(y, m, ultimoDiaMes(y, m));
    return {
      chave: `mensal-${y}-${String(m).padStart(2, "0")}`,
      inicio: iso(y, m, 1),
      fimUtil: recuarParaDiaUtil(fimCalendario),
      fimCalendario,
    };
  }
  // Bimestral
  const mesInicio = m % 2 === 1 ? m : m - 1;
  const mesFim = mesInicio + 1;
  const fimCalendario = iso(y, mesFim, ultimoDiaMes(y, mesFim));
  return {
    chave: `bimestral-${y}-${String(mesInicio).padStart(2, "0")}`,
    inicio: iso(y, mesInicio, 1),
    fimUtil: recuarParaDiaUtil(fimCalendario),
    fimCalendario,
  };
}

/**
 * A meta do período foi atingida e a festa ainda não foi mostrada?
 * missoes: lista com { data: "YYYY-MM-DD", feita: bool }.
 * periodosVistos: chaves já celebradas (Firestore + localStorage).
 * Retorna o período a celebrar ou null.
 */
export function metaPremioAtingida(freq, hojeISO, missoes, periodosVistos = []) {
  const lista = Array.isArray(missoes) ? missoes : [];
  const vistos = new Set(Array.isArray(periodosVistos) ? periodosVistos : []);
  const atual = periodoPremio(freq, hojeISO);
  // Período atual e, com graça, o anterior
  for (const ref of [hojeISO, somarDias(atual.inicio, -1)]) {
    const p = periodoPremio(freq, ref);
    if (vistos.has(p.chave)) continue;
    if (hojeISO < p.fimUtil) continue; // período ainda não terminou
    if (hojeISO > somarDias(p.fimCalendario, 7)) continue; // graça vencida
    const doPeriodo = lista.filter(
      (ms) => ms && typeof ms.data === "string" && ms.data >= p.inicio && ms.data <= p.fimCalendario
    );
    if (doPeriodo.length === 0) continue;
    if (doPeriodo.every((ms) => ms.feita)) return p;
  }
  return null;
}

/**
 * Progresso do prêmio no período atual, para a criança ver o quanto
 * falta (antes ela só via o prêmio na festa do fim do período).
 * Retorna { periodo, total, feitas, faltam } — total 0 = nenhuma
 * missão gerada ainda no período.
 */
export function progressoPremio(freq, hojeISO, missoes) {
  const lista = Array.isArray(missoes) ? missoes : [];
  const periodo = periodoPremio(freq, hojeISO);
  const doPeriodo = lista.filter(
    (ms) => ms && typeof ms.data === "string" && ms.data >= periodo.inicio && ms.data <= periodo.fimCalendario
  );
  const feitas = doPeriodo.filter((ms) => ms.feita).length;
  return { periodo, total: doPeriodo.length, feitas, faltam: doPeriodo.length - feitas };
}

/** Texto do prêmio válido? "Semanal| " (só frequência) não é prêmio. */
export function textoPremioValido(premio) {
  if (typeof premio !== "string" || !premio.trim()) return false;
  const texto = premio.includes("|") ? premio.split("|").slice(1).join("|") : premio;
  return texto.trim().length >= 3;
}
