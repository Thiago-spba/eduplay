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

// ── Calendário escolar: descanso da criança ──────────────────────────
// Sexta às 18h trava, volta segunda às 6h; sábado, domingo e feriado
// nacional não funciona para a criança. Mesma lógica do servidor em
// functions/calendario.js — mudou aqui, muda lá.
const FERIADOS_FIXOS = [
  "01-01", "04-21", "05-01", "09-07", "10-12",
  "11-02", "11-15", "11-20", "12-25",
];
const isoDeUTC = (d) => d.toISOString().slice(0, 10);
export const somarDiasISO = (iso, dias) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return isoDeUTC(d);
};
export const diaSemanaISO = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();

function pascoaISO(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return isoDeUTC(new Date(Date.UTC(ano, mes - 1, dia)));
}

/** Feriado nacional (fixo ou móvel: Carnaval, Sexta Santa, Corpus Christi) */
export function ehFeriadoNacionalISO(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return false;
  if (FERIADOS_FIXOS.includes(iso.slice(5))) return true;
  const pascoa = pascoaISO(Number(iso.slice(0, 4)));
  return iso === somarDiasISO(pascoa, -48) ||
    iso === somarDiasISO(pascoa, -47) ||
    iso === somarDiasISO(pascoa, -2) ||
    iso === somarDiasISO(pascoa, 60);
}
export const ehFeriadoNacionalSP = (data = new Date()) =>
  ehFeriadoNacionalISO(fmtDataSP(data));


// Férias escolares (rede estadual SP, calendário oficial Seduc-SP):
// 2026: julho 07-23/07; fim do ano letivo 18/12/2026, aulas de 2027
// começam 11/02/2027. 2027: julho 07-25/07; fim das aulas 22/12/2027
// (recesso 23-31/12; volta de 2028 ainda não publicada — atualizar
// antes de dezembro de 2027). Nas férias: sem missão nova, sem
// cobrança, criança em descanso.
export const FERIAS_ESCOLARES = [
  { inicio: '2026-07-07', fim: '2026-07-23' },
  { inicio: '2026-12-19', fim: '2027-02-10' },
  { inicio: '2027-07-07', fim: '2027-07-25' },
  { inicio: '2027-12-23', fim: '2027-12-31' },
]
export const periodoFeriasISO = (iso) =>
  FERIAS_ESCOLARES.find(p => iso >= p.inicio && iso <= p.fim) || null
export const ehFeriasEscolaresISO = (iso) => !!periodoFeriasISO(iso)

// Férias opcionais (28/12/2026): o padrão é o calendário — nas férias,
// sem missões. O responsável pode escolher "continuar missões nas
// férias" por criança (criancas.feriasContinuarMissoes); aí os dias de
// férias voltam a contar como dias de aula para aquela criança.
// Fim de semana e feriado continuam descanso mesmo com a opção ligada.
export const continuarNasFerias = (crianca) => crianca?.feriasContinuarMissoes === true;
export const feriasValemISO = (iso, opcoes = {}) =>
  ehFeriasEscolaresISO(iso) && opcoes.continuarNasFerias !== true;

export const ehDiaLetivoISO = (iso, opcoes = {}) => {
  const dia = diaSemanaISO(iso);
  return dia >= 1 && dia <= 5 && !ehFeriadoNacionalISO(iso) && !feriasValemISO(iso, opcoes);
};


// Ano da série/bimestre: é o ano do calendário em São Paulo. A virada
// acontece em 01/01, não no começo das férias de dezembro: em 28/12/2026
// ainda vale 6º ano/4º bimestre; em 01/01/2027 passa a 7º/1º.
export function anoLetivoISO(iso) {
  return Number(String(iso || '').slice(0, 4))
}
export const anoLetivoAtual = (agora = new Date()) => anoLetivoISO(fmtDataSP(agora))

export const SERIES_VALIDAS = ['6ano', '7ano', '8ano', '9ano']
export const serieManualValida = (serie) =>
  SERIES_VALIDAS.includes(serie) ? serie : null

function anoBaseSerie(crianca, agora) {
  let anoBase = Number(crianca?.serieAno)
  if (!Number.isInteger(anoBase) || anoBase < 2020) {
    const bruto = crianca?.criadoEm
    const criado = bruto?.toDate ? bruto.toDate()
      : bruto?.seconds ? new Date(bruto.seconds * 1000)
      : bruto ? new Date(bruto) : null
    anoBase = criado && !isNaN(criado) ? anoLetivoISO(fmtDataSP(criado)) : anoLetivoAtual(agora)
  }
  return anoBase
}

// Série automática, sem olhar a escolha manual. serieAno diz a que ano
// a série gravada se refere. Registros antigos promovidos já em dezembro
// (ex.: 7ano/2027 ainda em 2026) são corrigidos para trás até 31/12 e
// promovem de novo em 01/01, sem oscilar entre telas.
export function serieAutomatica(crianca, agora = new Date()) {
  const base = Number(String(crianca?.serie || '').replace('ano', ''))
  if (![6, 7, 8, 9].includes(base)) return '6ano'
  const diff = anoLetivoAtual(agora) - anoBaseSerie(crianca, agora)
  return `${Math.min(9, Math.max(6, base + diff))}ano`
}

// Série que vale hoje: escolha manual do responsável (serieManual)
// prevalece enquanto estiver ativa; sem ela, vale o automático.
export function serieEfetiva(crianca, agora = new Date()) {
  return serieManualValida(crianca?.serieManual) || serieAutomatica(crianca, agora)
}

// Âncora para voltar ao automático depois de uma escolha manual: a
// série automática de hoje, referida ao ano corrente. Se já havia uma
// escolha manual, preserva a âncora original guardada.
export function ancoraSerieAutomatica(crianca, agora = new Date()) {
  const guardada = serieManualValida(crianca?.serieAutomaticaBase)
  const anoGuardado = Number(crianca?.serieAutomaticaAno)
  if (serieManualValida(crianca?.serieManual) && guardada &&
      Number.isInteger(anoGuardado) && anoGuardado >= 2020) {
    return { serie: guardada, serieAno: anoGuardado }
  }
  return { serie: serieAutomatica(crianca, agora), serieAno: anoLetivoAtual(agora) }
}

function partesSP(agora = new Date()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(agora);
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  return { iso: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) };
}

const NOMES_DIA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/**
 * Estado de descanso da criança agora: { bloqueado, motivo, voltaISO,
 * voltaLabel }. A volta é sempre às 6h de um dia letivo.
 */
export function estadoDescanso(agora = new Date(), opcoes = {}) {
  const { iso, hora } = partesSP(agora);
  const dia = diaSemanaISO(iso);
  let motivo = null;
  if (feriasValemISO(iso, opcoes)) motivo = "ferias";
  else if (ehFeriadoNacionalISO(iso) && dia >= 1 && dia <= 5) motivo = "feriado";
  else if (dia === 0 || dia === 6) motivo = "fim-de-semana";
  else if (dia === 5 && hora >= 18) motivo = "sexta-noite";
  else if (hora < 6 && (dia === 1 || ehFeriadoNacionalISO(somarDiasISO(iso, -1)))) motivo = "antes-das-6";
  if (!motivo) return { bloqueado: false, motivo: null, voltaISO: null, voltaLabel: null };
  let voltaISO = iso;
  if (!(ehDiaLetivoISO(iso, opcoes) && hora < 6)) {
    voltaISO = somarDiasISO(iso, 1);
    while (!ehDiaLetivoISO(voltaISO, opcoes)) voltaISO = somarDiasISO(voltaISO, 1);
  }
  const voltaLabel = voltaISO === iso
    ? "hoje às 6h"
    : motivo === "ferias"
      ? `${NOMES_DIA[diaSemanaISO(voltaISO)]}, ${voltaISO.slice(8, 10)}/${voltaISO.slice(5, 7)}, às 6h`
      : `${NOMES_DIA[diaSemanaISO(voltaISO)]} às 6h`;
  return { bloqueado: true, motivo, voltaISO, voltaLabel };
}

/**
 * Próximo resumo para os pais (gerado todo dia às 20h SP; diário só
 * em dia letivo, semanal na sexta, mensal no último dia do mês —
 * mesma regra de functions/resumo.js). Retorna { iso, label } com a
 * data concreta ("sexta-feira, 26/12, às 20h") ou null se desligado.
 */
export function proximoResumo(freq, agora = new Date(), opcoes = {}) {
  if (!["diario", "semanal", "mensal"].includes(freq)) return null;
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(agora);
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  const hoje = `${p.year}-${p.month}-${p.day}`;
  const antesDas20 = Number(p.hour) < 20;
  let iso = null;
  if (freq === "diario") {
    iso = hoje;
    if (!antesDas20 || !ehDiaLetivoISO(iso, opcoes)) {
      iso = somarDiasISO(iso, 1);
      while (!ehDiaLetivoISO(iso, opcoes)) iso = somarDiasISO(iso, 1);
    }
  } else if (freq === "semanal") {
    const ds = diaSemanaISO(hoje);
    iso = somarDiasISO(hoje, (5 - ds + 7) % 7); // próxima sexta (ou hoje)
    if (iso === hoje && !antesDas20) iso = somarDiasISO(iso, 7);
    // Semana inteira de férias não tem resumo (sem cobrança nas férias).
    const semanaDeFerias = (sex) => [0,1,2,3,4].every((i) => feriasValemISO(somarDiasISO(sex, i - 4), opcoes));
    while (semanaDeFerias(iso)) iso = somarDiasISO(iso, 7);
  } else {
    const ultimoDoMes = (refISO) => {
      const d = new Date(refISO.slice(0, 8) + "01T12:00:00Z");
      d.setUTCMonth(d.getUTCMonth() + 1);
      d.setUTCDate(0);
      return isoDeUTC(d);
    };
    iso = ultimoDoMes(hoje);
    if (iso < hoje || (iso === hoje && !antesDas20)) {
      iso = ultimoDoMes(somarDiasISO(iso, 1));
    }
  }
  const [, mes, dia] = iso.split("-");
  const quando = iso === hoje ? "hoje" : iso === somarDiasISO(hoje, 1) ? "amanhã" : NOMES_DIA[diaSemanaISO(iso)];
  return { iso, label: `${quando}, ${dia}/${mes}, às 20h` };
}

/**
 * Próximos resumos de cada frequência ligada (diário, semanal e mensal
 * podem estar juntos). Retorna [{ freq, iso, label }] na ordem
 * diário → semanal → mensal; lista vazia se todos desligados.
 */
export function proximosResumos(frequencias, agora = new Date(), opcoes = {}) {
  const ligadas = frequencias && typeof frequencias === "object"
    ? frequencias
    : { [frequencias]: true };
  return ["diario", "semanal", "mensal"]
    .filter((f) => ligadas[f] === true)
    .map((f) => ({ freq: f, ...proximoResumo(f, agora, opcoes) }))
    .filter((p) => p.iso);
}
