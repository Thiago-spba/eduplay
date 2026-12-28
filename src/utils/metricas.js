// Fonte única das métricas exibidas ao responsável/criança.
//
// Missões concluídas vêm só das missões geradas marcadas feita=true.
// Sessões avaliadas (quizSessions) são outro registro: podem existir
// sem missão correspondente (histórico antigo) e missão pode existir
// sem sessão. Por isso média sempre carrega o denominador de sessões,
// e a soma por disciplina é das missões — igual ao total exibido.
import { ehDiaLetivoISO, fmtDataSP, somarDiasISO } from "./datas.js";
import { listaMissoes } from "./contagemMissoes.js";

export const DISCIPLINAS_METRICAS = [
  "portugues", "matematica", "ciencias", "historia", "geografia",
];
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function dataISODeValor(valor) {
  if (!valor) return null;
  if (typeof valor === "string" && ISO_RE.test(valor.slice(0, 10)) && valor.length === 10) return valor;
  let data = null;
  try {
    data = typeof valor?.toDate === "function" ? valor.toDate()
      : valor?.seconds ? new Date(valor.seconds * 1000)
      : new Date(valor);
  } catch { data = null; }
  return data && !isNaN(data) ? fmtDataSP(data) : null;
}

function noPeriodo(iso, periodo, hojeISO) {
  if (periodo === "todo") return true;
  if (!iso) return false;
  const dias = periodo === "7dias" ? 7 : 30;
  return iso >= somarDiasISO(hojeISO, -dias) && iso <= hojeISO;
}

export function deduparSessoes(sessoes = []) {
  const vistas = new Set();
  return (Array.isArray(sessoes) ? sessoes : []).filter((s) => {
    if (!s || typeof s !== "object") return false;
    const chave = s.id
      ? `id:${s.id}`
      : [s.disciplina, s.tituloMissao, dataISODeValor(s.criadoEm),
         s.acertos, s.total, s.percentual].join("|");
    if (vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  });
}

export function metricasRelatorio({
  missoes = [], sessoes = [], periodo = "todo", hoje = new Date(),
} = {}) {
  const hojeISO = typeof hoje === "string" ? hoje : fmtDataSP(hoje);
  const concluidas = listaMissoes(missoes).filter((m) =>
    m.feita === true && noPeriodo(dataISODeValor(m.feitaEm), periodo, hojeISO));
  const avaliadas = deduparSessoes(sessoes).filter((s) =>
    noPeriodo(dataISODeValor(s.criadoEm), periodo, hojeISO));
  const porDisciplina = {};
  for (const disc of DISCIPLINAS_METRICAS) {
    porDisciplina[disc] = { missoes: 0, sessoes: 0, mediaSessoes: null };
  }
  for (const m of concluidas) {
    const disc = DISCIPLINAS_METRICAS.includes(m.disciplina) ? m.disciplina : "outras";
    porDisciplina[disc] ||= { missoes: 0, sessoes: 0, mediaSessoes: null };
    porDisciplina[disc].missoes++;
  }
  const somaPorDisc = {};
  for (const s of avaliadas) {
    const disc = DISCIPLINAS_METRICAS.includes(s.disciplina) ? s.disciplina : "outras";
    porDisciplina[disc] ||= { missoes: 0, sessoes: 0, mediaSessoes: null };
    porDisciplina[disc].sessoes++;
    if (Number.isFinite(Number(s.percentual))) {
      somaPorDisc[disc] = (somaPorDisc[disc] || 0) + Number(s.percentual);
      porDisciplina[disc]._comNota = (porDisciplina[disc]._comNota || 0) + 1;
    }
  }
  for (const [disc, dados] of Object.entries(porDisciplina)) {
    dados.mediaSessoes = dados._comNota
      ? Math.floor(somaPorDisc[disc] / dados._comNota) : null;
    delete dados._comNota;
  }
  const comNota = avaliadas.filter((s) => Number.isFinite(Number(s.percentual)));
  return {
    missoesConcluidas: concluidas.length,
    sessoesAvaliadas: avaliadas.length,
    mediaSessoes: comNota.length
      ? Math.floor(comNota.reduce((a, s) => a + Number(s.percentual), 0) / comNota.length)
      : null,
    porDisciplina,
    concluidas,
    avaliadas,
  };
}

export function diasAtivosDerivados({ progresso = null, missoes = [], sessoes = [] } = {}) {
  const dias = new Set();
  for (const d of Array.isArray(progresso?.diasAtivos) ? progresso.diasAtivos : []) {
    if (typeof d === "string" && ISO_RE.test(d)) dias.add(d);
  }
  for (const m of listaMissoes(missoes)) {
    if (m.feita !== true) continue;
    const iso = dataISODeValor(m.feitaEm);
    if (iso) dias.add(iso);
  }
  for (const s of deduparSessoes(sessoes)) {
    const iso = dataISODeValor(s.criadoEm);
    if (iso) dias.add(iso);
  }
  return [...dias].sort();
}

export function totalDiasAtivos(opcoes = {}) {
  const derivados = diasAtivosDerivados(opcoes).length;
  const gravado = Number(opcoes.progresso?.totalDiasAtivosHistorico);
  return Math.max(derivados, Number.isFinite(gravado) ? Math.floor(gravado) : 0);
}

// Sequência de dias de estudo: fim de semana, feriado e férias não
// quebram; estudar num desses dias conta. Quebra quando passa um dia
// letivo inteiro sem estudo. Nas férias opcionais ligadas, dia de
// férias volta a ser letivo e a ausência nele quebra.
function temDiaLetivoEntre(inicioISO, fimISO, opcoes) {
  let cursor = somarDiasISO(inicioISO, 1);
  while (cursor < fimISO) {
    if (ehDiaLetivoISO(cursor, opcoes)) return true;
    cursor = somarDiasISO(cursor, 1);
  }
  return false;
}
export function sequenciaDeDias(dias = [], hoje = new Date(), opcoes = {}) {
  const hojeISO = typeof hoje === "string" ? hoje : fmtDataSP(hoje);
  const ordenados = [...new Set((Array.isArray(dias) ? dias : [])
    .filter((d) => typeof d === "string" && ISO_RE.test(d) && d <= hojeISO))].sort();
  if (!ordenados.length) return 0;
  const ultimo = ordenados.at(-1);
  // Viva se estudou hoje ou se ainda não passou um dia letivo inteiro
  // depois do último estudo (ex.: sexta -> segunda ainda não estudou).
  if (ultimo !== hojeISO && temDiaLetivoEntre(ultimo, hojeISO, opcoes)) return 0;
  if (ultimo !== hojeISO && ehDiaLetivoISO(hojeISO, opcoes) &&
      somarDiasISO(ultimo, 1) < hojeISO && temDiaLetivoEntre(ultimo, somarDiasISO(hojeISO, 1), opcoes)) {
    // já coberto acima; mantido explícito para leitura
  }
  let sequencia = 1;
  for (let i = ordenados.length - 1; i > 0; i--) {
    if (temDiaLetivoEntre(ordenados[i - 1], ordenados[i], opcoes)) break;
    sequencia++;
  }
  return sequencia;
}
export function recordeDeDias(dias = [], opcoes = {}) {
  const ordenados = [...new Set((Array.isArray(dias) ? dias : [])
    .filter((d) => typeof d === "string" && ISO_RE.test(d)))].sort();
  let recorde = 0, atual = 0, anterior = null;
  for (const dia of ordenados) {
    atual = anterior && !temDiaLetivoEntre(anterior, dia, opcoes) ? atual + 1 : 1;
    recorde = Math.max(recorde, atual);
    anterior = dia;
  }
  return recorde;
}

// ── Evolução (Semana/Mês/Bimestre) ────────────────────────────────────
// Agrega só registros reais. Período sem sessão tem média null
// (ausência), nunca 0%. Limiar de amostra: menos de 5 missões em
// qualquer lado da comparação = cedo para falar em tendência.
export const LIMIAR_AMOSTRA_EVOLUCAO = 5;
const BIMESTRES_EVOLUCAO = [
  { n: 1, inicioMes: 1, fimMes: 4 }, { n: 2, inicioMes: 5, fimMes: 7 },
  { n: 3, inicioMes: 8, fimMes: 9 }, { n: 4, inicioMes: 10, fimMes: 12 },
];
function ultimoDiaMes(ano, mes) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}
function isoDe(ano, mes, dia) {
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}
function bucketsEvolucao(visao, hojeISO) {
  const buckets = [];
  if (visao === "semana") {
    const dow = new Date(hojeISO + "T12:00:00Z").getUTCDay();
    const segunda = somarDiasISO(hojeISO, -((dow + 6) % 7));
    for (let i = 7; i >= 0; i--) {
      const inicio = somarDiasISO(segunda, -7 * i);
      const fim = somarDiasISO(inicio, 6);
      buckets.push({ inicio, fim, label: `${inicio.slice(8, 10)}/${inicio.slice(5, 7)}` });
    }
  } else if (visao === "mes") {
    let ano = Number(hojeISO.slice(0, 4)), mes = Number(hojeISO.slice(5, 7));
    const refs = [];
    for (let i = 0; i < 6; i++) {
      refs.unshift({ ano, mes });
      mes--; if (mes === 0) { mes = 12; ano--; }
    }
    for (const r of refs) {
      buckets.push({
        inicio: isoDe(r.ano, r.mes, 1),
        fim: isoDe(r.ano, r.mes, ultimoDiaMes(r.ano, r.mes)),
        label: `${String(r.mes).padStart(2, "0")}/${String(r.ano).slice(2)}`,
      });
    }
  } else {
    let ano = Number(hojeISO.slice(0, 4));
    const mesHoje = Number(hojeISO.slice(5, 7));
    let idx = BIMESTRES_EVOLUCAO.findIndex((b) => mesHoje >= b.inicioMes && mesHoje <= b.fimMes);
    const refs = [];
    for (let i = 0; i < 4; i++) {
      refs.unshift({ ano, ...BIMESTRES_EVOLUCAO[idx] });
      idx--; if (idx < 0) { idx = 3; ano--; }
    }
    for (const r of refs) {
      buckets.push({
        inicio: isoDe(r.ano, r.inicioMes, 1),
        fim: isoDe(r.ano, r.fimMes, ultimoDiaMes(r.ano, r.fimMes)),
        label: `${r.n}º bim/${String(r.ano).slice(2)}`,
      });
    }
  }
  return buckets;
}
export function evolucaoAprendizado({
  missoes = [], sessoes = [], visao = "semana", disciplina = "todas",
  hoje = new Date(),
} = {}) {
  const hojeISO = typeof hoje === "string" ? hoje : fmtDataSP(hoje);
  const concluidas = listaMissoes(missoes).filter((m) => m.feita === true &&
    (disciplina === "todas" || m.disciplina === disciplina));
  const avaliadas = deduparSessoes(sessoes)
    .filter((s) => disciplina === "todas" || s.disciplina === disciplina);
  const pontos = bucketsEvolucao(visao, hojeISO).map((b) => {
    const ms = concluidas.filter((m) => {
      const iso = dataISODeValor(m.feitaEm);
      return iso && iso >= b.inicio && iso <= b.fim;
    });
    const ss = avaliadas.filter((s) => {
      const iso = dataISODeValor(s.criadoEm);
      return iso && iso >= b.inicio && iso <= b.fim &&
        Number.isFinite(Number(s.percentual));
    });
    return {
      ...b, missoes: ms.length, sessoes: ss.length,
      media: ss.length
        ? Math.floor(ss.reduce((a, s) => a + Number(s.percentual), 0) / ss.length)
        : null,
    };
  });
  const atual = pontos.at(-1), anterior = pontos.at(-2);
  const amostraPequena = !atual || !anterior ||
    atual.missoes < LIMIAR_AMOSTRA_EVOLUCAO ||
    anterior.missoes < LIMIAR_AMOSTRA_EVOLUCAO;
  const comparacao = atual && anterior ? {
    missoesAtual: atual.missoes, missoesAnterior: anterior.missoes,
    mediaAtual: atual.media, mediaAnterior: anterior.media,
    diferencaMedia: atual.media !== null && anterior.media !== null
      ? atual.media - anterior.media : null,
    amostraPequena,
  } : null;
  const datas = [
    ...concluidas.map((m) => dataISODeValor(m.feitaEm)),
    ...avaliadas.map((s) => dataISODeValor(s.criadoEm)),
  ].filter(Boolean).sort();
  return {
    pontos, comparacao,
    totalMissoes: pontos.reduce((a, p) => a + p.missoes, 0),
    totalSessoes: pontos.reduce((a, p) => a + p.sessoes, 0),
    primeiraData: datas[0] || null,
  };
}
