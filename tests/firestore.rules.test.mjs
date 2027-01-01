// Testes das regras do Firestore (missões: feita, feitaEm, etapasFeitas, notasEtapas).
// Rodar (precisa de Java): npm run test:rules
// Usa o projeto "demo-eduplay": nada aqui toca o Firebase real.
import { readFileSync } from "node:fs";
import { test, before, after, beforeEach } from "node:test";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, serverTimestamp, Timestamp } from "firebase/firestore";

let env;
const MISSAO = (codigo) => `missoes/${codigo}/geradas/m1`;
const ETAPAS_OK = { leitura: true, quiz: true, forca: false };
const NOTAS_OK = { quiz: { a: 2, t: 3 } };

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-eduplay",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
after(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const futuro = Timestamp.fromMillis(Date.now() + 7 * 864e5);
    const passado = Timestamp.fromMillis(Date.now() - 864e5);
    // ONZE: acesso liberado pelo responsável (aparelho da criança, login anônimo)
    await setDoc(doc(db, "criancas/ONZE"), { parentId: "pai1", acessoLiberado: { liberadoPor: "pai1", expiraEm: futuro } });
    // VENCIDO: liberação expirada
    await setDoc(doc(db, "criancas/VENCIDO"), { parentId: "pai2", acessoLiberado: { liberadoPor: "pai2", expiraEm: passado } });
    // SEMLIB: responsável não liberou acesso para nenhum aparelho
    await setDoc(doc(db, "criancas/SEMLIB"), { parentId: "pai3" });
    for (const c of ["ONZE", "VENCIDO", "SEMLIB"]) {
      await setDoc(doc(db, MISSAO(c)), { titulo: "Perímetro e área", disciplina: "matematica", feita: false });
    }
    // Criança completa (formato real da criação) + responsável + progresso + demo
    await setDoc(doc(db, "criancas/abc123"), {
      parentId: "pai1", nome: "Filho Teste", avatar: "🧑‍🚀", serie: "6ano",
      consentimentoECA: true, status: "ativo",
      acessoLiberado: { liberadoPor: "pai1", liberadoEm: Timestamp.now(), expiraEm: futuro },
      criadoEm: Timestamp.now(), atualizadoEm: Timestamp.now(),
    });
    await setDoc(doc(db, "criancas/xyz789"), { parentId: "pai1", acessoLiberado: { liberadoPor: "pai1", expiraEm: futuro } });
    await setDoc(doc(db, "criancas/xyz780"), { parentId: "pai1", acessoLiberado: { liberadoPor: "pai1", expiraEm: futuro } });
    await setDoc(doc(db, "responsaveis/pai1"), {
      email: "pai1@exemplo.com", nomeResponsavel: "Pai Um", plano: "trial",
      status: "ativo", limiteMissoes: 5, autoMissoes: false,
    });
    await setDoc(doc(db, "progresso/ONZE"), { missoesFeitas: 1, diasSeguidos: 1 });
    await setDoc(doc(db, "demos/anon1"), { usada: true, disciplina: "Matemática" });
  });
});

const crianca = () => env.authenticatedContext("crianca-anonima").firestore();
const pai = () => env.authenticatedContext("pai1").firestore();
const estranho = () => env.authenticatedContext("outra-familia").firestore();
const anonimo = () => env.unauthenticatedContext().firestore();

// ── Pode ──
test("criança com acesso ativo atualiza feita e feitaEm", async () => {
  await assertSucceeds(updateDoc(doc(crianca(), MISSAO("ONZE")), { feita: true, feitaEm: serverTimestamp() }));
});
test("conclusão forjada: feitaEm retroativo/texto e feita sem carimbo são negados", async () => {
  const ref = doc(crianca(), MISSAO("ONZE"));
  const ontem = Timestamp.fromMillis(Date.now() - 864e5);
  await assertFails(updateDoc(ref, { feita: true, feitaEm: ontem }));
  await assertFails(updateDoc(ref, { feita: true, feitaEm: "2026-12-01T12:00:00Z" }));
  await assertFails(updateDoc(ref, { feita: true }));
  await assertFails(updateDoc(ref, { feitaEm: serverTimestamp() }));
  await assertSucceeds(updateDoc(ref, { feita: true, feitaEm: serverTimestamp() }));
  // Não desfaz conclusão pelo cliente.
  await assertFails(updateDoc(ref, { feita: false, feitaEm: serverTimestamp() }));
});
test("progresso: contadores críticos não saltam nem nascem grandes", async () => {
  const ref = doc(crianca(), "progresso/ONZE");
  await assertSucceeds(updateDoc(ref, { missoesFeitas: 2, atualizadoEm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { missoesFeitas: 100 }));
  await assertFails(updateDoc(ref, { xpBonusTotal: 500 }));
  await assertSucceeds(updateDoc(ref, { xpBonusTotal: 10, atualizadoEm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { xpBonusTotal: 25 }));
  await assertFails(setDoc(doc(crianca(), "progresso/xyz789"),
    { missoesFeitas: 50, xpBonusTotal: 500 }, { merge: true }));
});
test("criança com acesso ativo atualiza etapasFeitas e notasEtapas", async () => {
  await assertSucceeds(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: ETAPAS_OK, notasEtapas: NOTAS_OK }));
});
test("zerar Quiz e 3ª etapa (notasEtapas vazio) é permitido", async () => {
  await assertSucceeds(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: { leitura: true, quiz: false, forca: false }, notasEtapas: {} }));
});
test("responsável dono também atualiza etapasFeitas", async () => {
  await assertSucceeds(updateDoc(doc(pai(), MISSAO("ONZE")), { etapasFeitas: ETAPAS_OK, notasEtapas: { quiz: { a: 3, t: 3 }, forca: { a: 1, t: 1 } } }));
});
test("criança com acesso ativo lê a missão", async () => {
  await assertSucceeds(getDoc(doc(crianca(), MISSAO("ONZE"))));
});

// ── Não pode: outros campos ──
test("não atualiza titulo", async () => {
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { titulo: "outro" }));
});
test("não atualiza disciplina", async () => {
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { disciplina: "historia" }));
});
test("não mistura campo permitido com titulo", async () => {
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: ETAPAS_OK, titulo: "outro" }));
});

// ── Não pode: etapasFeitas inválido ──
test("etapasFeitas com chave extra", async () => {
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: { ...ETAPAS_OK, explique: true } }));
});
test("etapasFeitas com valor não booleano", async () => {
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: { leitura: true, quiz: "sim", forca: false } }));
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: { leitura: 1, quiz: false, forca: false } }));
});
test("etapasFeitas faltando chave", async () => {
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: { leitura: true, quiz: true } }));
});
test("etapasFeitas que não é map", async () => {
  await assertFails(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: true }));
});

// ── Não pode: notasEtapas inválido ──
test("notasEtapas com chave extra, acerto maior que total ou número quebrado", async () => {
  const ref = doc(crianca(), MISSAO("ONZE"));
  await assertFails(updateDoc(ref, { notasEtapas: { quiz: { a: 2, t: 3 }, bonus: { a: 1, t: 1 } } }));
  await assertFails(updateDoc(ref, { notasEtapas: { quiz: { a: 5, t: 3 } } }));
  await assertFails(updateDoc(ref, { notasEtapas: { quiz: { a: 1.5, t: 3 } } }));
  await assertFails(updateDoc(ref, { notasEtapas: { quiz: { a: 1, t: 3, xp: 99 } } }));
  await assertFails(updateDoc(ref, { notasEtapas: { forca: { a: 0, t: 0 } } }));
});

// ── tentativas ──
test("criança salva tentativas válidas", async () => {
  await assertSucceeds(updateDoc(doc(crianca(), MISSAO("ONZE")), { etapasFeitas: ETAPAS_OK, notasEtapas: {}, tentativas: { n: 1, primeira: 38, reserva: true } }));
  await assertSucceeds(updateDoc(doc(crianca(), MISSAO("ONZE")), { tentativas: { n: 0, primeira: -1, reserva: false } }));
});
test("tentativas inválidas são bloqueadas", async () => {
  const ref = doc(crianca(), MISSAO("ONZE"));
  await assertFails(updateDoc(ref, { tentativas: { n: 1, primeira: 38 } }));
  await assertFails(updateDoc(ref, { tentativas: { n: 1, primeira: 38, reserva: true, xp: 5 } }));
  await assertFails(updateDoc(ref, { tentativas: { n: -1, primeira: 38, reserva: true } }));
  await assertFails(updateDoc(ref, { tentativas: { n: 51, primeira: 38, reserva: true } }));
  await assertFails(updateDoc(ref, { tentativas: { n: 1, primeira: 101, reserva: true } }));
  await assertFails(updateDoc(ref, { tentativas: { n: 1.5, primeira: 38, reserva: "sim" } }));
});

// ── Quem não tem acesso continua bloqueado ──
// Obs.: com liberação ATIVA, acessoAtivoParaCrianca aceita qualquer login que saiba o código
// (é assim que o aparelho da criança entra, com login anônimo). Isso já era assim antes.
test("outra família, sem liberação ativa, não lê nem escreve", async () => {
  await assertFails(getDoc(doc(estranho(), MISSAO("SEMLIB"))));
  await assertFails(updateDoc(doc(estranho(), MISSAO("SEMLIB")), { feita: true }));
  await assertFails(updateDoc(doc(estranho(), MISSAO("SEMLIB")), { etapasFeitas: ETAPAS_OK }));
});
test("sem login não lê nem escreve", async () => {
  await assertFails(getDoc(doc(anonimo(), MISSAO("ONZE"))));
  await assertFails(updateDoc(doc(anonimo(), MISSAO("ONZE")), { etapasFeitas: ETAPAS_OK }));
});
test("liberação vencida não lê nem escreve", async () => {
  await assertFails(getDoc(doc(crianca(), MISSAO("VENCIDO"))));
  await assertFails(updateDoc(doc(crianca(), MISSAO("VENCIDO")), { etapasFeitas: ETAPAS_OK }));
});

// ── B1: criação de criança com allowlist estrita ──
const paiEmail = () => env.authenticatedContext("pai1", { email: "pai1@exemplo.com" }).firestore();
const criancaLegitima = () => ({
  parentId: "pai1",
  nome: "Filho Teste",
  avatar: "🧑‍🚀",
  serie: "7ano",
  consentimentoECA: true,
  status: "ativo",
  acessoLiberado: {
    liberadoPor: "pai1",
    liberadoEm: Timestamp.now(),
    expiraEm: Timestamp.fromMillis(Date.now() + 180 * 864e5),
  },
  criadoEm: serverTimestamp(),
  atualizadoEm: serverTimestamp(),
});
test("B1: criação legítima de criança é permitida", async () => {
  await assertSucceeds(setDoc(doc(paiEmail(), "criancas/nov001"), criancaLegitima()));
});
test("B3: código novo de 12 caracteres sem ambiguidade é aceito na criação", async () => {
  await assertSucceeds(setDoc(doc(paiEmail(), "criancas/abcdefghjkmn"), criancaLegitima()));
});
test("código personalizado NOME-INCENTIVO-SUFIXO é aceito na criação", async () => {
  await assertSucceeds(setDoc(doc(paiEmail(), "criancas/ENZO-CORAJOSO-7K9P4M"), criancaLegitima()));
});
test("código personalizado inválido é negado na criação", async () => {
  // minúsculas, incentivo fora da lista, sufixo curto, sufixo com caractere ambíguo (0)
  for (const invalido of ["enzo-corajoso-7k9p4m", "ENZO-RAPIDO-7K9P4M", "ENZO-CORAJOSO-7K9P", "ENZO-CORAJOSO-7K9P40"]) {
    await assertFails(setDoc(doc(paiEmail(), `criancas/${invalido}`), criancaLegitima()));
  }
});
test("B1: criar criança com assinaturaAtiva/plano/trial/pix é negado", async () => {
  for (const extra of [
    { assinaturaAtiva: true }, { assinaturaStatus: "ativa" }, { plano: "premium" },
    { trialInicio: Timestamp.now() }, { trialExpiradoEm: Timestamp.now() },
    { pixStatus: "pago" }, { pixPaymentId: "x" }, { mpPreapprovalId: "x" },
    { assinaturaInicio: Timestamp.now() }, { campoExtra: 1 },
  ]) {
    await assertFails(setDoc(doc(paiEmail(), "criancas/atk001"), { ...criancaLegitima(), ...extra }));
  }
});
test("B1: série fora de 6ano-9ano, parentId de outro, sem consentimento, código inválido", async () => {
  await assertFails(setDoc(doc(paiEmail(), "criancas/atk002"), { ...criancaLegitima(), serie: "5ano" }));
  await assertFails(setDoc(doc(paiEmail(), "criancas/atk003"), { ...criancaLegitima(), parentId: "outro" }));
  await assertFails(setDoc(doc(paiEmail(), "criancas/atk004"), { ...criancaLegitima(), consentimentoECA: false }));
  await assertFails(setDoc(doc(paiEmail(), "criancas/CODIGOLONGO"), criancaLegitima()));
  await assertFails(setDoc(doc(paiEmail(), "criancas/atk005"), { ...criancaLegitima(), nome: "" }));
});
test("B1: acessoLiberado além do teto de 180 dias na criação é negado", async () => {
  const d = criancaLegitima();
  d.acessoLiberado = { liberadoPor: "pai1", liberadoEm: Timestamp.now(), expiraEm: Timestamp.fromMillis(Date.now() + 365 * 864e5) };
  await assertFails(setDoc(doc(paiEmail(), "criancas/atk006"), d));
});

// ── S15/B3: update e get da criança ──
test("pai edita avatar/prêmio/pausa e renova liberação dentro do teto", async () => {
  const ref = doc(paiEmail(), "criancas/abc123");
  await assertSucceeds(updateDoc(ref, { avatar: "🦊" }));
  await assertSucceeds(updateDoc(ref, { avatar: "svg:raposa" }));
  await assertSucceeds(updateDoc(ref, { fotoUrl: "https://exemplo/foto.jpg" }));
  await assertSucceeds(updateDoc(ref, { fotoUrl: null }));
  await assertFails(updateDoc(ref, { fotoUrl: 123 }));
  await assertSucceeds(updateDoc(ref, { premio: "Semanal|Cinema", premioImagemUrl: null }));
  await assertSucceeds(updateDoc(ref, { missoesPausadas: true, pausaMotivo: "ferias" }));
  // Espelho do modo de geração para a tela da criança saber a mensagem
  await assertSucceeds(updateDoc(ref, { autoMissoes: true }));
  await assertSucceeds(updateDoc(ref, { autoMissoes: false }));
  await assertFails(updateDoc(ref, { autoMissoes: "sim" }));
  await assertSucceeds(updateDoc(ref, {
    acessoLiberado: { liberadoPor: "pai1", liberadoEm: Timestamp.now(), expiraEm: Timestamp.fromMillis(Date.now() + 180 * 864e5) },
    atualizadoEm: serverTimestamp(),
  }));
});
test("pai escolhe série/bimestre manual e volta ao automático (6 campos)", async () => {
  const ref = doc(paiEmail(), "criancas/abc123");
  await assertSucceeds(updateDoc(ref, {
    serie: "6ano", serieAno: 2026, serieManual: "6ano",
    serieAutomaticaBase: "6ano", serieAutomaticaAno: 2026, bimestreManual: "4bimestre",
  }));
  await assertSucceeds(setDoc(ref, {
    serie: "6ano", serieAno: 2026, serieManual: null,
    serieAutomaticaBase: null, serieAutomaticaAno: null, bimestreManual: null,
  }, { merge: true }));
  await assertFails(updateDoc(ref, { serieManual: "5ano" }));
  await assertFails(updateDoc(ref, { serieAutomaticaAno: 1999 }));
});
test("S15: pai não troca parentId, consentimento, nome nem pagamento", async () => {
  const ref = doc(paiEmail(), "criancas/abc123");
  await assertFails(updateDoc(ref, { parentId: "outro" }));
  await assertFails(updateDoc(ref, { consentimentoECA: false }));
  await assertFails(updateDoc(ref, { nome: "Outro Nome" }));
  await assertFails(updateDoc(ref, { assinaturaAtiva: true }));
  await assertFails(updateDoc(ref, { status: "premium" }));
  await assertFails(updateDoc(ref, {
    acessoLiberado: { liberadoPor: "pai1", liberadoEm: Timestamp.now(), expiraEm: Timestamp.fromMillis(Date.now() + 3650 * 864e5) },
  }));
});
test("B3: get da criança exige pai dono ou liberação vigente", async () => {
  await assertSucceeds(getDoc(doc(crianca(), "criancas/ONZE"))); // liberação vigente
  await assertFails(getDoc(doc(estranho(), "criancas/SEMLIB"))); // sem liberação
  await assertFails(getDoc(doc(crianca(), "criancas/VENCIDO"))); // liberação vencida
  const pai3 = env.authenticatedContext("pai3").firestore();
  await assertSucceeds(getDoc(doc(pai3, "criancas/SEMLIB"))); // pai dono sempre
  await assertFails(getDoc(doc(anonimo(), "criancas/ONZE")));
});
test("trialInicio: criança com liberação carimba uma vez; sem liberação não", async () => {
  await assertSucceeds(updateDoc(doc(crianca(), "criancas/ONZE"), { trialInicio: serverTimestamp() }));
  await assertFails(updateDoc(doc(crianca(), "criancas/ONZE"), { trialInicio: serverTimestamp() }));
  await assertFails(updateDoc(doc(estranho(), "criancas/SEMLIB"), { trialInicio: serverTimestamp() }));
});

// ── Responsáveis: allowlist e tetos ──
test("responsável: criação legítima e config dentro das faixas", async () => {
  const novo = env.authenticatedContext("paiNovo", { email: "novo@exemplo.com" }).firestore();
  await assertSucceeds(setDoc(doc(novo, "responsaveis/paiNovo"), {
    email: "novo@exemplo.com", nomeResponsavel: "Novo", photoURL: "",
    aceitouTermos: true, aceitouECA: true, plano: "trial", status: "ativo",
    atualizadoEm: serverTimestamp(),
  }));
  const ref = doc(paiEmail(), "responsaveis/pai1");
  await assertSucceeds(updateDoc(ref, { limiteMissoes: 7 }));
  await assertSucceeds(updateDoc(ref, { limiteMissoes: 3, autoMissoes: true, tempoEstudo: 60 }));
  await assertSucceeds(updateDoc(ref, { resumoFrequencia: "diario", serie: "8ano" }));
  // Frequências independentes: diário + semanal juntos.
  await assertSucceeds(updateDoc(ref, { resumoFrequencias: { diario: true, semanal: true, mensal: false } }));
  await assertFails(updateDoc(ref, { resumoFrequencias: { diario: "sim" } }));
  await assertFails(updateDoc(ref, { resumoFrequencias: { diario: true, anual: true } }));
});
test("responsável: chavinha de mensagens só do próprio, com data do servidor", async () => {
  const ref = doc(paiEmail(), "responsaveis/pai1");
  const token = "t".repeat(30);
  await assertSucceeds(updateDoc(ref, {
    consentimentoMensagens: true,
    consentimentoMensagensEm: serverTimestamp(),
    pushTokens: [token],
  }));
  await assertSucceeds(updateDoc(ref, {
    consentimentoMensagens: false,
    consentimentoMensagensEm: serverTimestamp(),
    pushTokens: [],
    pushLembrar: null,
  }));
  await assertFails(updateDoc(ref, { consentimentoMensagens: "sim" }));
  await assertFails(updateDoc(ref, {
    consentimentoMensagens: true,
    consentimentoMensagensEm: Timestamp.fromMillis(Date.now() - 864e5),
  }));
  const estranhoRef = doc(estranho(), "responsaveis/pai1");
  await assertFails(updateDoc(estranhoRef, {
    consentimentoMensagens: false,
    consentimentoMensagensEm: serverTimestamp(),
    pushTokens: [],
  }));
  // Conta nova não nasce com consentimento/token forjados.
  const novo = env.authenticatedContext("paiNovo3", { email: "n3@exemplo.com" }).firestore();
  await assertFails(setDoc(doc(novo, "responsaveis/paiNovo3"), {
    email: "n3@exemplo.com", nomeResponsavel: "Novo", photoURL: "",
    aceitouTermos: true, aceitouECA: true, plano: "trial", status: "ativo",
    consentimentoMensagens: true,
    consentimentoMensagensEm: serverTimestamp(),
    pushTokens: [token],
    atualizadoEm: serverTimestamp(),
  }));
});
test("responsável: limiteMissoes absurdo, plano premium, campo extra e delete negados", async () => {
  const ref = doc(paiEmail(), "responsaveis/pai1");
  await assertFails(updateDoc(ref, { limiteMissoes: 99 }));
  await assertFails(updateDoc(ref, { limiteMissoes: 2 }));
  await assertFails(updateDoc(ref, { limiteMissoes: 5.5 }));
  await assertFails(updateDoc(ref, { autoMissoes: "sim" }));
  await assertFails(updateDoc(ref, { tempoEstudo: 999 }));
  await assertFails(updateDoc(ref, { plano: "premium" }));
  await assertFails(updateDoc(ref, { campoExtra: 1 }));
  await assertFails(updateDoc(ref, { email: "outro@exemplo.com" }));
  await assertFails(deleteDoc(ref));
  const novo = env.authenticatedContext("paiNovo2", { email: "n2@exemplo.com" }).firestore();
  await assertFails(setDoc(doc(novo, "responsaveis/paiNovo2"), { email: "n2@exemplo.com", plano: "premium" }));
  await assertFails(setDoc(doc(novo, "responsaveis/paiNovo2"), { email: "vitima@exemplo.com" }));
});

// ── Progresso: allowlist/tetos, sem delete ──
test("progresso: escrita legítima permitida; extra, teto e delete negados", async () => {
  await assertSucceeds(setDoc(doc(crianca(), "progresso/xyz789"), {
    diasAtivos: ["2026-12-22"], diasSeguidos: 1, missoesFeitas: 0, ultimoAcesso: serverTimestamp(),
  }, { merge: true }));
  await assertFails(setDoc(doc(crianca(), "progresso/xyz780"), { xpBonusTotal: 999999999 }, { merge: true }));
  const ref = doc(crianca(), "progresso/ONZE");
  await assertSucceeds(updateDoc(ref, { diasSeguidos: 2, atualizadoEm: serverTimestamp() }));
  await assertSucceeds(updateDoc(ref, { premioPeriodosVistos: ["semanal-2026-12-21"], atualizadoEm: serverTimestamp() }));
  await assertFails(updateDoc(ref, { premioPeriodosVistos: Array(61).fill("x") }));
  await assertFails(updateDoc(ref, { campoExtra: 1 }));
  await assertFails(updateDoc(ref, { missoesFeitas: -1 }));
  await assertFails(updateDoc(ref, { mediaGeral: 101 }));
  await assertFails(deleteDoc(ref));
  await assertFails(getDoc(doc(estranho(), "progresso/SEMLIB")));
});

// ── quizSessions / eca_logs / demos ──
const sessaoLegitima = () => ({
  codigoAcesso: "ONZE", disciplina: "matematica", tituloMissao: "Perímetro",
  topicos: ["área"], acertos: 2, total: 3, percentual: 67, tentativas: 1,
  notaPrimeiraTentativa: 67, tempoSegundos: 300, tipoAtividade: "forca",
  perguntaExplique: "O que aprendeu?", explicacao: "Aprendi área.",
  explicacaoPorVoz: false, notaExplicacao: 8, comentarioExplicacao: "Bom",
  versaoMelhorada: "", xpBonus: 5, criadoEm: serverTimestamp(),
});
test("quizSessions: create legítimo; valores inválidos e extra negados", async () => {
  await assertSucceeds(addDoc(collection(crianca(), "quizSessions"), sessaoLegitima()));
  // acertos fracionário: atividade proporcional + explicação valendo na nota
  await assertSucceeds(addDoc(collection(crianca(), "quizSessions"), { ...sessaoLegitima(), acertos: 4.2, total: 5, percentual: 84, notaExplicacao: 2 }));
  await assertFails(addDoc(collection(crianca(), "quizSessions"), { ...sessaoLegitima(), percentual: 101 }));
  await assertFails(addDoc(collection(crianca(), "quizSessions"), { ...sessaoLegitima(), acertos: 5, total: 3 }));
  await assertFails(addDoc(collection(crianca(), "quizSessions"), { ...sessaoLegitima(), disciplina: "artes" }));
  await assertFails(addDoc(collection(crianca(), "quizSessions"), { ...sessaoLegitima(), xpBonus: 999 }));
  await assertFails(addDoc(collection(crianca(), "quizSessions"), { ...sessaoLegitima(), campoExtra: 1 }));
  await assertFails(addDoc(collection(estranho(), "quizSessions"), { ...sessaoLegitima(), codigoAcesso: "SEMLIB" }));
});
test("eca_logs: só o próprio userId, formato exato, imutável", async () => {
  const hash = "a".repeat(64);
  const log = { userId: "pai1", emailHash: hash, ipHash: hash, aceitouECA: true, versaoTermos: "1.0", criadoEm: serverTimestamp() };
  await assertSucceeds(setDoc(doc(paiEmail(), "eca_logs/pai1_1"), log));
  await assertFails(setDoc(doc(paiEmail(), "eca_logs/pai1_2"), { ...log, userId: "outro" }));
  await assertFails(setDoc(doc(paiEmail(), "eca_logs/pai1_3"), { ...log, campoExtra: 1 }));
  await assertFails(updateDoc(doc(paiEmail(), "eca_logs/pai1_1"), { aceitouECA: false }));
});
test("demos: cliente lê a própria, mas não cria/reseta/apaga", async () => {
  const anon1 = env.authenticatedContext("anon1").firestore();
  await assertSucceeds(getDoc(doc(anon1, "demos/anon1")));
  await assertFails(updateDoc(doc(anon1, "demos/anon1"), { usada: false }));
  await assertFails(deleteDoc(doc(anon1, "demos/anon1")));
  await assertFails(setDoc(doc(anon1, "demos/anon1"), { usada: false }));
  await assertFails(getDoc(doc(estranho(), "demos/anon1")));
});
test("amostrasDemo e interessadosDemo: só servidor/admin, cliente não lê nem grava", async () => {
  const anon1 = env.authenticatedContext("anon1").firestore();
  await assertFails(getDoc(doc(anon1, "amostrasDemo/7ano_2bimestre_matematica")));
  await assertFails(setDoc(doc(anon1, "amostrasDemo/7ano_2bimestre_matematica"), { missao: {} }));
  await assertFails(getDoc(doc(anon1, "interessadosDemo/abc")));
  await assertFails(setDoc(doc(anon1, "interessadosDemo/abc"), { email: "a@b.com" }));
  await assertFails(getDoc(doc(paiEmail(), "interessadosDemo/abc")));
  // Registros permanentes do teste grátis (e-mail e aparelho): só servidor.
  await assertFails(getDoc(doc(paiEmail(), "testesGratisUsados/abc")));
  await assertFails(setDoc(doc(paiEmail(), "testesGratisUsados/abc"), { trialInicio: Timestamp.now() }));
  await assertFails(deleteDoc(doc(paiEmail(), "testesGratisUsados/abc")));
  await assertFails(getDoc(doc(paiEmail(), "testesGratisAparelhos/abc")));
  await assertFails(setDoc(doc(paiEmail(), "testesGratisAparelhos/abc"), { trialInicio: Timestamp.now() }));
  await assertFails(deleteDoc(doc(paiEmail(), "testesGratisAparelhos/abc")));
});
test("bloqueio por tempo: pai configura limite/PIN; criança e estranho não", async () => {
  const ref = doc(paiEmail(), "criancas/abc123");
  const hash = "b".repeat(64);
  await assertSucceeds(updateDoc(ref, {
    bloqueioTempoAtivo: true, tempoEstudoMin: 45, pinParentalHash: hash,
    atualizadoEm: serverTimestamp(),
  }));
  await assertFails(updateDoc(ref, { tempoEstudoMin: 10 }));
  await assertFails(updateDoc(ref, { tempoEstudoMin: 999 }));
  await assertFails(updateDoc(ref, { pinParentalHash: "1234" }));
  await assertFails(updateDoc(ref, { bloqueioTempoAtivo: "sim" }));
  // Aparelho da criança (anônimo com liberação) não desliga o bloqueio
  await assertFails(updateDoc(doc(crianca(), "criancas/abc123"), { bloqueioTempoAtivo: false }));
  await assertFails(updateDoc(doc(crianca(), "criancas/abc123"), { pinParentalHash: hash }));
  await assertFails(updateDoc(doc(estranho(), "criancas/abc123"), { tempoEstudoMin: 120 }));
});

// ── Pós-publicação: admin verificado, conta real, missão allowlist, PIN forte ──
test("admin sem email_verified não apaga criança", async () => {
  const adminFalso = env.authenticatedContext("adm1", { email: "thiago.rpba@gmail.com", email_verified: false }).firestore();
  await assertFails(deleteDoc(doc(adminFalso, "criancas/abc123")));
});
test("login anônimo não cria responsável nem criança (trial exige conta real)", async () => {
  const anon = env.authenticatedContext("anonNovo", { firebase: { sign_in_provider: "anonymous" } }).firestore();
  await assertFails(setDoc(doc(anon, "responsaveis/anonNovo"), {
    email: "a@exemplo.com", nomeResponsavel: "Anon", plano: "trial", status: "ativo",
  }));
  const d = criancaLegitima(); d.parentId = "anonNovo";
  d.acessoLiberado = { liberadoPor: "anonNovo", liberadoEm: Timestamp.now(), expiraEm: Timestamp.fromMillis(Date.now() + 180 * 864e5) };
  await assertFails(setDoc(doc(anon, "criancas/anon001"), d));
});
test("missão criada pelo cliente: formato real passa, falsa é negada", async () => {
  const missaoOk = {
    disciplina: "matematica", serie: "6ano", bimestre: "1bimestre",
    titulo: "Frações", perguntaCentral: "O que é?", resumo: "texto",
    topicos: ["a"], roteiroPodcast: "", video: {}, atividades: {},
    feita: false, criadoEm: serverTimestamp(),
  };
  await assertSucceeds(addDoc(collection(paiEmail(), "missoes/abc123/geradas"), missaoOk));
  await assertFails(addDoc(collection(crianca(), "missoes/ONZE/geradas"), { ...missaoOk, campoExtra: 1 }));
  await assertFails(addDoc(collection(crianca(), "missoes/ONZE/geradas"), { ...missaoOk, feita: true }));
  await assertFails(addDoc(collection(crianca(), "missoes/ONZE/geradas"), { titulo: "falsa" }));
  await assertFails(addDoc(collection(crianca(), "missoes/ONZE/geradas"), { ...missaoOk, disciplina: "ingles" }));
  // Revisão de sexta salva pelo painel: tipoMissao válido passa, inventado não.
  await assertSucceeds(addDoc(collection(paiEmail(), "missoes/abc123/geradas"), { ...missaoOk, tipoMissao: "revisao-sexta" }));
  await assertFails(addDoc(collection(paiEmail(), "missoes/abc123/geradas"), { ...missaoOk, tipoMissao: "inventado" }));
});
test("hash do PIN não entra mais no documento da criança (mora no servidor)", async () => {
  const ref = doc(paiEmail(), "criancas/abc123");
  const forte = `pbkdf2$210000$${"a".repeat(32)}$${"b".repeat(64)}`;
  await assertFails(updateDoc(ref, { pinParentalHash: forte, atualizadoEm: serverTimestamp() }));
});
test("fila de revisão e PIN são só do servidor: nem admin lê pelo cliente", async () => {
  const adminReal = env.authenticatedContext("adm3", { email: "thiago.rpba@gmail.com", email_verified: true }).firestore();
  await assertFails(getDoc(doc(adminReal, "revisaoFila/item1")));
  await assertFails(setDoc(doc(adminReal, "revisaoFila/item1"), { status: "pendente" }));
  await assertFails(getDoc(doc(paiEmail(), "pinCriancas/abc")));
  await assertFails(setDoc(doc(paiEmail(), "pinCriancas/abc"), { hash: "x" }));
  await assertFails(getDoc(doc(crianca(), "revisaoFila/item1")));
  // Gabarito do diagnóstico também é só do servidor.
  await assertFails(getDoc(doc(paiEmail(), "diagnosticos/abc")));
  await assertFails(setDoc(doc(paiEmail(), "diagnosticos/abc"), { status: "concluido" }));
});
