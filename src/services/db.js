// ═══════════════════════════════════════════════════════════
// EduPlay — Camada de dados Firestore
// Fonte única de verdade para todo o app
// ═══════════════════════════════════════════════════════════
import {
  doc, collection,
  getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, serverTimestamp, increment, limit, writeBatch,
} from "firebase/firestore";
import { db } from "./firebaseDb";
import { fmtDataSP, ehFimDeSemanaSP, ehFeriadoNacionalISO, ehFeriadoNacionalSP, continuarNasFerias } from "../utils/datas";
import { sequenciaDeDias, recordeDeDias, totalDiasAtivos } from "../utils/metricas";

// Reexportado para quem já importava daqui (ex.: MapaPage)
export { ehFimDeSemanaSP, ehFeriadoNacionalSP };

// ─────────────────────────────────────────────────────────────
// RESPONSÁVEL
// ─────────────────────────────────────────────────────────────

/** Busca dados do responsável pelo uid */
export async function getResponsavel(uid) {
  const snap = await getDoc(doc(db, "responsaveis", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** Busca responsável pelo email — para migração após re-login */
export async function getResponsavelPorEmail(email) {
  try {
    const q = query(
      collection(db, "responsaveis"),
      where("email", "==", email)
    );
    const snap = await getDocs(q);
    const d = snap.docs.find((doc) => !doc.data().uidMigradoPara);
    if (!d) return null;
    return { id: d.id, ...d.data() };
  } catch {
    return null;
  }
}

/**
 * Migra responsável do uid antigo para o novo uid (conta Google recriada).
 * A troca de parentId das crianças é negada ao cliente pela regra S15,
 * então quem migra é a Cloud Function migrarResponsavel, que confere o
 * e-mail verificado do token. Lança erro se falhar — quem chama mostra
 * a falha ao responsável em vez de cair num cadastro duplicado.
 */
export async function migrarResponsavel() {
  const { httpsCallable } = await import("firebase/functions");
  const { functions } = await import("./firebaseFunctions");
  const fn = httpsCallable(functions, "migrarResponsavel");
  const res = await fn({});
  return res.data;
}

/** Cria ou atualiza dados do responsável */
export async function salvarResponsavel(uid, dados) {
  await setDoc(doc(db, "responsaveis", uid), {
    ...dados,
    atualizadoEm: serverTimestamp(),
  }, { merge: true });
}

/**
 * Desativa conta do responsável e de todos os filhos informados.
 */
export async function desativarConta(uid, codigosAcesso, emailMarketing) {
  const codigos = (Array.isArray(codigosAcesso) ? codigosAcesso : [codigosAcesso]).filter(Boolean);
  const batch = writeBatch(db);
  batch.update(doc(db, "responsaveis", uid), {
    status: "inativo", emailMarketing,
    desativadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
  });
  codigos.forEach((codigo) => batch.update(doc(db, "criancas", codigo), {
    status: "inativo", atualizadoEm: serverTimestamp(),
  }));
  await batch.commit();
}

/**
 * Reativa conta do responsável e de todos os filhos informados.
 */
export async function reativarConta(uid, codigosAcesso) {
  const codigos = (Array.isArray(codigosAcesso) ? codigosAcesso : [codigosAcesso]).filter(Boolean);
  const batch = writeBatch(db);
  batch.update(doc(db, "responsaveis", uid), {
    status: "ativo", reativadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
  });
  codigos.forEach((codigo) => batch.update(doc(db, "criancas", codigo), {
    status: "ativo", atualizadoEm: serverTimestamp(),
  }));
  await batch.commit();
}

export async function reativarFilho(codigoAcesso) {
  await updateDoc(doc(db, "criancas", codigoAcesso), {
    status: "ativo", atualizadoEm: serverTimestamp(),
  });
}

// ─────────────────────────────────────────────────────────────
// CRIANÇA
// ─────────────────────────────────────────────────────────────

/** Busca criança pelo código de acesso */
export async function getCrianca(codigoAcesso) {
  const snap = await getDoc(doc(db, "criancas", codigoAcesso));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** Busca criança pelo uid do pai */
export async function getCriancaPorPai(uidPai) {
  const q = query(
    collection(db, "criancas"),
    where("parentId", "==", uidPai)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  // Sem renovação silenciosa da liberação de acesso (auditoria B3): a
  // liberação vale pelo prazo gravado na criação (180 dias) e renovar
  // passa a ser ação explícita do responsável (renovarAcessoLiberado).
  return { id: d.id, ...d.data() };
}

/** Busca TODOS os filhos do responsável (plano família), mais antigos primeiro */
export async function getCriancasPorPai(uidPai) {
  const q = query(
    collection(db, "criancas"),
    where("parentId", "==", uidPai)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      const ta = a.criadoEm?.toMillis ? a.criadoEm.toMillis() : 0;
      const tb = b.criadoEm?.toMillis ? b.criadoEm.toMillis() : 0;
      return ta - tb;
    });
}

/** Renova a liberação de acesso por mais 180 dias — só com ação explícita do responsável */
export async function renovarAcessoLiberado(codigoAcesso, uidPai) {
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + 180 * 24 * 60 * 60 * 1000);
  await updateDoc(doc(db, "criancas", codigoAcesso), {
    acessoLiberado: {
      liberadoPor: uidPai,
      liberadoEm: agora,
      expiraEm: expiraEm,
    },
    atualizadoEm: serverTimestamp(),
  });
}

/** Cria perfil da criança */
export async function criarCrianca(codigoAcesso, dados) {
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + 180 * 24 * 60 * 60 * 1000);
  await setDoc(doc(db, "criancas", codigoAcesso), {
    status: "ativo",
    ...dados,
    acessoLiberado: {
      liberadoPor: dados.parentId,
      liberadoEm: agora,
      expiraEm: expiraEm,
    },
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  });
}

/** Atualiza dados da criança */
export async function atualizarCrianca(codigoAcesso, dados) {
  await updateDoc(doc(db, "criancas", codigoAcesso), {
    ...dados,
    atualizadoEm: serverTimestamp(),
  });
}

// ─────────────────────────────────────────────────────────────
// PROGRESSO DA CRIANÇA
// ─────────────────────────────────────────────────────────────

const PROGRESSO_INICIAL = {
  diasAtivos: [],
  diasSeguidos: 0,
  missoesFeitas: 0,
  missoesCompletas: [],
  badges: [],
  ultimoAcesso: null,
};

// Contas antigas podem ter campos em formato inesperado (ex.: lista
// gravada como objeto/texto em versões anteriores). Normalizar na leitura
// evita que um dado velho derrube a home da criança (ErrorBoundary).
const comoLista = (v) => (Array.isArray(v) ? v : []);
const comoNumero = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const DATA_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function normalizarProgresso(bruto) {
  const dados = bruto && typeof bruto === "object" ? bruto : {};
  return {
    ...PROGRESSO_INICIAL,
    ...dados,
    diasAtivos: comoLista(dados.diasAtivos).filter(
      (d) => typeof d === "string" && DATA_ISO_RE.test(d),
    ),
    diasSeguidos: comoNumero(dados.diasSeguidos),
    totalDiasAtivosHistorico: comoNumero(dados.totalDiasAtivosHistorico),
    recordeDias: comoNumero(dados.recordeDias),
    missoesFeitas: comoNumero(dados.missoesFeitas),
    missoesCompletas: comoLista(dados.missoesCompletas),
    badges: comoLista(dados.badges),
    historicoPercentuais: comoLista(dados.historicoPercentuais).filter((n) =>
      Number.isFinite(Number(n)),
    ),
    xpBonusLog: comoLista(dados.xpBonusLog).filter(
      (b) => b && typeof b === "object" && typeof b.data === "string",
    ),
    desafios:
      dados.desafios && typeof dados.desafios === "object" && !Array.isArray(dados.desafios)
        ? dados.desafios
        : {},
    premioPeriodosVistos: comoLista(dados.premioPeriodosVistos).filter(
      (c) => typeof c === "string",
    ),
  };
}

/** Busca progresso da criança */
export async function getProgresso(codigoAcesso) {
  const snap = await getDoc(doc(db, "progresso", codigoAcesso));
  return normalizarProgresso(snap.exists() ? snap.data() : null);
}

/**
 * Bimestre escolar atual pelo calendário (fuso SP), sem o responsável precisar trocar:
 * jan-abr = 1º, mai-jul = 2º, ago-set = 3º, out-dez = 4º
 */
export function bimestreAtualSP(data = new Date()) {
  // Dezembro ainda é 4º bimestre; o 1º do ano seguinte só entra em 01/01.
  const mes = Number(fmtDataSP(data).slice(5, 7));
  if (mes <= 4) return "1bimestre";
  if (mes <= 7) return "2bimestre";
  if (mes <= 9) return "3bimestre";
  return "4bimestre";
}

export const BIMESTRES_VALIDOS = ["1bimestre", "2bimestre", "3bimestre", "4bimestre"];

/**
 * Bimestre que vale para a criança: a escolha do responsável
 * (criancas.bimestreManual) prevalece sobre o calendário automático.
 * Sem escolha (null/inválida), vale o automático pela data — em
 * dezembro é o 4º; a virada para o 1º do ano seguinte só acontece em
 * janeiro, por isso quem já passou de ano escolhe o 1º na mão.
 */
export function bimestreEfetivo(bimestreManual, data = new Date()) {
  return BIMESTRES_VALIDOS.includes(bimestreManual)
    ? bimestreManual
    : bimestreAtualSP(data);
}

// Feriados nacionais: lista única em utils/datas.js (fixos + Carnaval,
// Sexta-feira Santa e Corpus Christi calculados pela Páscoa), a mesma
// do bloqueio de fim de semana/feriado e do servidor.

/** Dias úteis (seg-sex, sem feriado nacional) depois de isoA até isoB inclusive. Sexta -> segunda = 1 */
function diasUteisEntre(isoA, isoB) {
  const fim = new Date(isoB + "T12:00:00");
  const cursor = new Date(isoA + "T12:00:00");
  if (isNaN(cursor) || isNaN(fim) || cursor > fim) return 999;
  let n = 0;
  while (true) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor > fim) break;
    const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (cursor.getDay() !== 0 && cursor.getDay() !== 6 && !ehFeriadoNacionalISO(iso)) n++;
  }
  return n;
}

/** Dias úteis desde a última missão concluída (0 = hoje ou só fim de semana no meio). null se nunca estudou */
export function diasDesdeUltimoEstudo(prog) {
  const ultimo = [...comoLista(prog?.diasAtivos)]
    .filter((d) => typeof d === "string" && DATA_ISO_RE.test(d))
    .sort()
    .at(-1);
  if (!ultimo) return null;
  return diasUteisEntre(ultimo, fmtDataSP(new Date()));
}

/**
 * Sequência atual derivada dos dias reais: fim de semana, feriado e
 * férias não quebram; dia letivo perdido quebra. `crianca` informa a
 * opção de continuar nas férias. Sem dias gravados, cai no contador
 * antigo só se ele ainda estiver vivo pelo último dia conhecido.
 */
export function sequenciaAtual(prog, crianca = null) {
  const dias = comoLista(prog?.diasAtivos);
  if (dias.length) {
    return sequenciaDeDias(dias, new Date(), {
      continuarNasFerias: continuarNasFerias(crianca),
    });
  }
  const d = diasDesdeUltimoEstudo(prog);
  return d !== null && d <= 1 ? prog.diasSeguidos || 0 : 0;
}
export function recordeAtual(prog, crianca = null) {
  return Math.max(prog?.recordeDias || 0,
    recordeDeDias(comoLista(prog?.diasAtivos), {
      continuarNasFerias: continuarNasFerias(crianca),
    }));
}
export function totalDiasAtivosProgresso(prog, extras = {}) {
  return totalDiasAtivos({ progresso: prog, ...extras });
}

/** Data (AAAA-MM-DD, fuso SP) em que a missão foi concluída, ou null */
export function dataConclusaoSP(m) {
  // Aceita Timestamp do Firestore ou data em texto (o painel converte para ISO no listener)
  const f = m?.feitaEm;
  let dt = null;
  try {
    dt = typeof f?.toDate === "function" ? f.toDate() : f ? new Date(f) : null;
  } catch {
    dt = null;
  }
  return m?.feita && dt && !isNaN(dt) ? fmtDataSP(dt) : null;
}

/** Segunda-feira da semana atual (AAAA-MM-DD, fuso SP) */
export function inicioSemanaSP() {
  const hoje = new Date(fmtDataSP(new Date()) + "T12:00:00");
  hoje.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));
  return fmtDataSP(hoje);
}

/**
 * Status de um dia na faixa da semana: "completo" (✓), "incompleto" (☆) ou null (nenhuma missão feita).
 * O dia só fica completo quando TODAS as missões daquele dia foram concluídas (mesmo que depois).
 * Hoje também fica incompleto enquanto sobrar qualquer missão pendente (exceto sábado/domingo).
 * `missoes` pode ser a lista ou o objeto agrupado por disciplina.
 */
export function statusDiaSP(missoes, iso, diasAtivos = []) {
  if (!comoLista(diasAtivos).includes(iso)) return null;
  const lista = (Array.isArray(missoes) ? missoes : Object.values(missoes || {}).flat())
    .filter((m) => m && typeof m === "object");
  const ehHoje = iso === fmtDataSP(new Date());
  const pendentes = lista.filter((m) => !m.feita && (ehHoje ? !ehFimDeSemanaSP() : m.data === iso));
  return pendentes.length > 0 ? "incompleto" : "completo";
}

/** Registra dia de estudo (chamado só ao concluir missão) e atualiza sequência */
export async function registrarAcessoDiario(codigoAcesso, crianca = null) {
  const hoje = fmtDataSP(new Date());
  const prog = await getProgresso(codigoAcesso);
  const diasUnicos = [...new Set(prog.diasAtivos)].sort();
  const totalAnterior = Math.max(prog.totalDiasAtivosHistorico || 0, diasUnicos.length);
  if (diasUnicos.includes(hoje)) {
    // Migração silenciosa do contador histórico, sem inventar dia.
    if ((prog.totalDiasAtivosHistorico || 0) < totalAnterior) {
      await setDoc(doc(db, "progresso", codigoAcesso),
        { totalDiasAtivosHistorico: totalAnterior }, { merge: true });
      return { ...prog, diasAtivos: diasUnicos, totalDiasAtivosHistorico: totalAnterior };
    }
    return { ...prog, diasAtivos: diasUnicos };
  }
  // Sem corte em 90: histórico completo fica gravado e o contador
  // totalDiasAtivosHistorico preserva o total mesmo se um dia a
  // lista precisar ser resumida.
  const novosDias = [...diasUnicos, hoje].sort();
  const opcoes = { continuarNasFerias: continuarNasFerias(crianca) };
  const diasSeguidos = sequenciaDeDias(novosDias, hoje, opcoes);
  const atualizado = {
    diasAtivos: novosDias,
    totalDiasAtivosHistorico: totalAnterior + 1,
    diasSeguidos,
    recordeDias: Math.max(prog.recordeDias || 0, recordeDeDias(novosDias, opcoes), diasSeguidos),
    ultimoAcesso: serverTimestamp(),
  };
  await setDoc(doc(db, "progresso", codigoAcesso), atualizado, { merge: true });
  return { ...prog, ...atualizado };
}

/** Registra missão concluída */
export async function registrarMissaoConcluida(codigoAcesso, chaveMissao, percentual = 0) {
  const prog = await getProgresso(codigoAcesso);
  if (prog.missoesCompletas.includes(chaveMissao)) return;

  // Calcular media geral
  const historicoPercentuais = prog.historicoPercentuais || [];
  const novosPercentuais = [...historicoPercentuais, percentual].slice(-100);
  const mediaGeral = Math.round(novosPercentuais.reduce((a, b) => a + b, 0) / novosPercentuais.length);

  // Calcular missoes essa semana
  const agora = new Date();
  const inicioSemana = new Date(agora);
  inicioSemana.setDate(agora.getDate() - agora.getDay());
  inicioSemana.setHours(0, 0, 0, 0);
  const missoesEssaSemana = (prog.missoesEssaSemana || 0) + 1;

  // Recorde de dias agora é calculado em registrarAcessoDiario, junto com a sequência

  // Melhor nota
  const melhorNota = Math.max(prog.melhorNota || 0, percentual);

  await setDoc(doc(db, "progresso", codigoAcesso), {
    missoesCompletas: [...prog.missoesCompletas, chaveMissao],
    missoesFeitas: increment(1),
    historicoPercentuais: novosPercentuais,
    mediaGeral,
    melhorNota,
    missoesEssaSemana,
    atualizadoEm: serverTimestamp(),
  }, { merge: true });
}

/**
 * XP bônus (acertar de primeira, boa explicação, desafio relâmpago).
 * Fica no progresso: total acumulado + histórico por dia (para o XP da semana).
 */
export async function registrarXpBonus(codigoAcesso, xp, motivo) {
  if (!xp) return;
  const prog = await getProgresso(codigoAcesso);
  const log = [...(prog.xpBonusLog || []), { data: fmtDataSP(new Date()), xp, motivo }].slice(-150);
  await setDoc(doc(db, "progresso", codigoAcesso), {
    xpBonusTotal: increment(xp),
    xpBonusLog: log,
    atualizadoEm: serverTimestamp(),
  }, { merge: true });
}

/** XP bônus ganho desde segunda-feira (fuso SP) */
export function xpBonusDaSemana(prog) {
  const seg = inicioSemanaSP();
  return comoLista(prog?.xpBonusLog)
    .filter((b) => b && typeof b.data === "string" && b.data >= seg)
    .reduce((s, b) => s + (Number(b.xp) || 0), 0);
}

/** Desafio relâmpago: guarda o resultado do dia (um por dia) */
export async function registrarDesafio(codigoAcesso, dados) {
  const data = fmtDataSP(new Date());
  await setDoc(doc(db, "progresso", codigoAcesso), {
    desafios: { [data]: { ...dados, em: new Date().toISOString() } },
    atualizadoEm: serverTimestamp(),
  }, { merge: true });
}

/**
 * Registra que a festa da premiação de um período já foi mostrada
 * (1x por período, mesmo trocando de aparelho). Ver utils/premiacao.js.
 */
export async function registrarPremioVisto(codigoAcesso, chavePeriodo) {
  if (!chavePeriodo) return;
  const prog = await getProgresso(codigoAcesso);
  if (prog.premioPeriodosVistos.includes(chavePeriodo)) return;
  await setDoc(doc(db, "progresso", codigoAcesso), {
    premioPeriodosVistos: [...prog.premioPeriodosVistos, chavePeriodo].slice(-60),
    atualizadoEm: serverTimestamp(),
  }, { merge: true });
}

/** Adiciona badge de esforço */
export async function adicionarBadge(codigoAcesso, badge) {
  const prog = await getProgresso(codigoAcesso);
  if (prog.badges.includes(badge)) return;

  await setDoc(doc(db, "progresso", codigoAcesso), {
    badges: [...prog.badges, badge],
    atualizadoEm: serverTimestamp(),
  }, { merge: true });
}

// ─────────────────────────────────────────────────────────────
// MISSÕES GERADAS PELO PAI
// ─────────────────────────────────────────────────────────────

/** 
 * Salva missão gerada pelo pai no Firestore
 * COM VERIFICAÇÃO ANTI-DUPLICATA
 */
export async function salvarMissao(codigoAcesso, disciplina, missao, serie = "", bimestre = "") {
  const ref = collection(db, "missoes", codigoAcesso, "geradas");
  const docRef = await addDoc(ref, {
    disciplina,
    serie,
    bimestre,
    titulo: missao.titulo || "",
    perguntaCentral: missao.perguntaCentral || "",
    resumo: missao.resumo || "",
    topicos: missao.topicos || [],
    roteiroPodcast: missao.roteiroPodcast || "",
    video: missao.video || {},
    atividades: missao.atividades || {},
    ...(missao.tipoMissao ? { tipoMissao: missao.tipoMissao } : {}),
    feita: false,
    // Data de geração (SP) também na missão manual: sem ela, a
    // premiação por constância não enxergava a missão. A conclusão
    // continua sendo feitaEm (serverTimestamp em marcarMissaoFeita).
    data: fmtDataSP(),
    criadoEm: serverTimestamp(),
  });
  
  return docRef.id;
}

/**
 * Busca missões por disciplina.
 * Por padrão retorna APENAS as pendentes (feita: false).
 */
export async function getMissoesPorDisciplina(
  codigoAcesso,
  disciplina,
  apenasNaoFeitas = true
) {
  const ref = collection(db, "missoes", codigoAcesso, "geradas");
  const conditions = [where("disciplina", "==", disciplina)];
  if (apenasNaoFeitas) conditions.push(where("feita", "==", false));
  conditions.push(orderBy("criadoEm", "desc"));
  const q = query(ref, ...conditions);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Busca todas as missões de uma criança agrupadas por disciplina */
export async function getTodasMissoes(codigoAcesso, serie = null, bimestre = null) {
  const ref = collection(db, "missoes", codigoAcesso, "geradas");
  const conditions = [];
  if (serie) conditions.push(where("serie", "==", serie));
  if (bimestre) conditions.push(where("bimestre", "==", bimestre));
  conditions.push(orderBy("criadoEm", "desc"));
  const q = query(ref, ...conditions);
  const snap = await getDocs(q);
  // Normaliza o que a tela exibe: missão antiga com titulo/perguntaCentral
  // em outro formato (objeto/número) derrubava o React ("Objects are not
  // valid as a React child") e a criança caía no ErrorBoundary.
  const comoTexto = (v) => (typeof v === "string" ? v : "");
  const missoes = snap.docs.map((d) => {
    const m = d.data() || {};
    return {
      ...m,
      id: d.id,
      disciplina: comoTexto(m.disciplina).toLowerCase() || "outra",
      titulo: comoTexto(m.titulo),
      perguntaCentral: comoTexto(m.perguntaCentral),
      data: typeof m.data === "string" && DATA_ISO_RE.test(m.data) ? m.data : null,
      feita: m.feita === true,
    };
  });

  return missoes.reduce((acc, m) => {
    if (!acc[m.disciplina]) acc[m.disciplina] = [];
    acc[m.disciplina].push(m);
    return acc;
  }, {});
}

/** Marca missão como feita */
export async function marcarMissaoFeita(codigoAcesso, missaoId) {
  const ref = doc(db, "missoes", codigoAcesso, "geradas", missaoId);
  await updateDoc(ref, {
    feita: true,
    feitaEm: serverTimestamp(),
  });
}

/**
 * Salva as etapas inteiras já concluídas da missão (e a nota de cada uma), para a criança
 * continuar de onde parou se fechar o app. A chave "forca" vale para qualquer 3ª atividade.
 * notasEtapas: { quiz?: {a, t}, forca?: {a, t} } — {} quando o Quiz e a 3ª etapa são zerados.
 * tentativas: { n, primeira (-1 = ainda sem nota), reserva } — para o painel e o quiz reserva.
 */
export async function salvarEtapasMissao(codigoAcesso, missaoId, etapasFeitas, notasEtapas, tentativas) {
  const ref = doc(db, "missoes", codigoAcesso, "geradas", missaoId);
  await updateDoc(ref, {
    etapasFeitas: {
      leitura: !!etapasFeitas.leitura,
      quiz: !!etapasFeitas.quiz,
      forca: !!etapasFeitas.forca,
    },
    notasEtapas,
    ...(tentativas ? { tentativas } : {}),
  });
}

/** Conta missões geradas hoje pelo pai */
export async function contarMissoesHoje(codigoAcesso) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const ref = collection(db, "missoes", codigoAcesso, "geradas");
  const q = query(ref, where("criadoEm", ">=", hoje));
  const snap = await getDocs(q);

  return snap.size;
}

// ─────────────────────────────────────────────────────────────
// SESSÕES DE QUIZ (para relatório)
// ─────────────────────────────────────────────────────────────

/** Salva resultado de quiz/forca ao concluir missão */
export async function salvarSessaoQuiz(codigoAcesso, dados) {
  // Anti-duplicata SEM indice composto: busca por igualdades e compara a data no codigo
  try {
    const q = query(
      collection(db, "quizSessions"),
      where("codigoAcesso", "==", codigoAcesso),
      where("tituloMissao", "==", dados.tituloMissao)
    );
    const snap = await getDocs(q);
    const cincoMinAtras = Date.now() - 5 * 60 * 1000;
    const duplicada = snap.docs.some((d) => {
      const cr = d.data().criadoEm;
      const t = cr?.toDate ? cr.toDate().getTime() : 0;
      return t >= cincoMinAtras;
    });
    if (duplicada) {
      console.log("⏭️ Sessão de quiz duplicada evitada:", dados.tituloMissao);
      return null;
    }
  } catch (err) {
    // Checagem anti-duplicata NUNCA pode impedir a gravacao da sessao
    console.warn("Anti-duplicata falhou, gravando mesmo assim:", err.message);
  }

  await addDoc(collection(db, "quizSessions"), {
    codigoAcesso,
    ...dados,
    criadoEm: serverTimestamp(),
  });
}

/** 
 * Busca histórico de sessões da criança — usado no relatório dos pais
 */
export async function getSessoesQuiz(codigoAcesso) {
  const q = query(
    collection(db, "quizSessions"),
    where("codigoAcesso", "==", codigoAcesso),
    orderBy("criadoEm", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** 
 * Busca missões concluídas para o relatório do pai
 * ✅ CORRIGIDO: Agora busca os acertos da coleção quizSessions
 */
export async function getMissoesConcluidas(codigoAcesso) {
  // Primeiro busca todas as sessões de quiz (onde os acertos corretos estão salvos)
  const qSessoes = query(
    collection(db, "quizSessions"),
    where("codigoAcesso", "==", codigoAcesso),
    orderBy("criadoEm", "desc")
  );
  
  const snapSessoes = await getDocs(qSessoes);
  
  // Mapeia as sessões para o formato que o relatório espera
  return snapSessoes.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      disciplina: data.disciplina,
      tituloMissao: data.tituloMissao,
      topicos: data.topicos || [],
      acertos: data.acertos || 0,
      total: data.total || 0,
      percentual: data.percentual || 0,
      criadoEm: data.criadoEm,
      // Dados originais preservados para compatibilidade
      perguntaCentral: data.perguntaCentral,
      resumo: data.resumo,
    };
  });
}

// ─────────────────────────────────────────────────────────────
// DEMOS (acesso anônimo)
// ─────────────────────────────────────────────────────────────

/** Verifica se uid anônimo já fez demo */
export async function verificarDemo(uid) {
  const snap = await getDoc(doc(db, "demos", uid));
  if (!snap.exists()) return null;
  return snap.data().usada === true ? snap.data() : null;
}

/** Registra demo feita */
export async function registrarDemo(uid, dados) {
  await setDoc(doc(db, "demos", uid), {
    ...dados,
    usada: true,
    criadoEm: serverTimestamp(),
  });
}

// ─────────────────────────────────────────────────────────────
// LOG ECA (imutável por lei)
// ─────────────────────────────────────────────────────────────

/** Registra consentimento ECA — nunca deletar */
export async function registrarConsentimentoECA(uid, dados) {
  await setDoc(
    doc(db, "eca_logs", `${uid}_${Date.now()}`),
    { ...dados, criadoEm: serverTimestamp() }
  );
}

// ─────────────────────────────────────────────────────────────
// TRIAL
// ─────────────────────────────────────────────────────────────

export { planoAtivoCliente } from "../utils/planoCliente";
import { planoAtivoCliente, paraDataCliente } from "../utils/planoCliente";

/** Verifica e inicia trial da criança (plano pago libera antes do trial) */
export async function verificarTrial(codigoAcesso) {
  const ref = doc(db, "criancas", codigoAcesso);
  const snap = await getDoc(ref);
  if (!snap.exists()) return { ativo: false, diasRestantes: 0 };

  const dados = snap.data() || {};
  if (dados.status === "inativo") {
    return { ativo: false, diasRestantes: 0, expirado: true, inativo: true };
  }

  const plano = planoAtivoCliente(dados);
  if (plano.ativo) {
    return {
      ativo: true,
      // 999 = sem contagem regressiva na tela da criança (não é trial);
      // o restante real do Pix vai em diasPlanoRestantes, para o painel.
      diasRestantes: 999,
      diasPlanoRestantes: plano.diasRestantes,
      assinante: true,
      tipoPlano: plano.tipo,
    };
  }

  // Pix pago vencido / plano expirado / cancelamento não ressuscita
  // pelo trial (mesma regra do servidor em functions/plano.js).
  if (
    (dados.plano === "pix" && dados.pixStatus === "pago") ||
    dados.plano === "expirado" ||
    dados.plano === "pix_expirado" ||
    ["cancelled", "paused"].includes(dados.assinaturaStatus) ||
    ["refunded", "charged_back"].includes(dados.pixStatus)
  ) {
    return { ativo: false, diasRestantes: 0, expirado: true };
  }

  // Trial é do responsável: criança nova não renova os 5 dias. O servidor
  // espelha trialInicioResponsavel em cada filho; sem espelho (família
  // antiga), vale o trialInicio/criação desta criança.
  const inicioResp = paraDataCliente(dados.trialInicioResponsavel);
  if (!inicioResp && !dados.trialInicio) {
    await updateDoc(ref, { trialInicio: serverTimestamp() });
    return { ativo: true, diasRestantes: 5, trial: true };
  }

  const inicio = inicioResp || paraDataCliente(dados.trialInicio) || paraDataCliente(dados.criadoEm);
  if (!inicio) return { ativo: false, diasRestantes: 0, expirado: true };
  const agora = new Date();

  // Conta apenas dias uteis (seg-sex), ignora sabado e domingo
  let diasUteisPassados = 0;
  const cursor = new Date(inicio);
  cursor.setHours(0, 0, 0, 0);
  const hoje = new Date(agora);
  hoje.setHours(0, 0, 0, 0);
  while (cursor < hoje) {
    const diaSemana = cursor.getDay();
    if (diaSemana !== 0 && diaSemana !== 6) diasUteisPassados++;
    cursor.setDate(cursor.getDate() + 1);
  }
  const diasRestantes = Math.max(0, 5 - diasUteisPassados);

  return {
    ativo: diasRestantes > 0,
    diasRestantes,
    trial: true,
    expirado: diasRestantes === 0,
  };
}



