// ─────────────────────────────────────────────────────────────
// TRILHA DO SABER — lógica pura (sem Firebase, sem IA).
// Usada pela tela de Conquistas e testável isolada.
// ─────────────────────────────────────────────────────────────

// Nível infinito: os 20 marcos originais permanecem intactos;
// depois deles cada nível exige +120 missões (jornada sem fim).
export const MARCOS = [
  0, 5, 10, 20, 35, 55, 80, 110, 145, 185, 230, 280, 340, 410, 490, 580, 680,
  790, 910, 1000,
];

export function marcoDoNivel(idx) {
  if (idx < MARCOS.length) return MARCOS[idx];
  return MARCOS[MARCOS.length - 1] + (idx - (MARCOS.length - 1)) * 120;
}

export function calcularNivel(total) {
  const t = Number.isFinite(Number(total)) ? Math.max(0, Number(total)) : 0;
  let nivel = 1;
  while (t >= marcoDoNivel(nivel)) nivel++;
  const atual = marcoDoNivel(nivel - 1);
  const prox = marcoDoNivel(nivel);
  const pct =
    prox > atual ? Math.round(((t - atual) / (prox - atual)) * 100) : 100;
  return { nivel, pct: Math.min(pct, 100), atual, prox, faltam: Math.max(0, prox - t) };
}

// Identidade que cresce com a criança
export function tituloDoNivel(nivel) {
  if (nivel < 5) return { titulo: "Explorador", emoji: "🧭" };
  if (nivel < 10) return { titulo: "Investigador", emoji: "🔍" };
  if (nivel < 15) return { titulo: "Pesquisador", emoji: "📖" };
  if (nivel < 20) return { titulo: "Cientista", emoji: "🔬" };
  if (nivel < 30) return { titulo: "Mestre do Saber", emoji: "🎓" };
  return { titulo: "Lenda do Saber", emoji: "🏛️" };
}

// Próximo título a desbloquear (null se já é o último)
export function proximoTitulo(nivel) {
  const faixas = [
    { min: 5, titulo: "Investigador", emoji: "🔍" },
    { min: 10, titulo: "Pesquisador", emoji: "📖" },
    { min: 15, titulo: "Cientista", emoji: "🔬" },
    { min: 20, titulo: "Mestre do Saber", emoji: "🎓" },
    { min: 30, titulo: "Lenda do Saber", emoji: "🏛️" },
  ];
  return faixas.find((f) => nivel < f.min) || null;
}

// Baús de XP ao longo da jornada (marcos de missões concluídas)
export const BAUS = [
  { missoes: 5, xp: 25, nome: "Baú do Começo" },
  { missoes: 10, xp: 50, nome: "Baú da Constância" },
  { missoes: 25, xp: 100, nome: "Baú do Explorador" },
  { missoes: 50, xp: 200, nome: "Baú do Campeão" },
  { missoes: 100, xp: 400, nome: "Baú Lendário" },
];

export function estadoBaus(totalFeitas) {
  const t = Number.isFinite(Number(totalFeitas)) ? Number(totalFeitas) : 0;
  return BAUS.map((b) => ({ ...b, aberto: t >= b.missoes, faltam: Math.max(0, b.missoes - t) }));
}

// Nota (%) de uma missão concluída a partir das etapas salvas
// (notasEtapas: { quiz: {a,t}, forca: {a,t} }). null sem nota válida.
export function notaDaMissao(m) {
  const n = m?.notasEtapas || {};
  let a = 0;
  let t = 0;
  for (const chave of ["quiz", "forca"]) {
    const etapa = n[chave];
    if (
      etapa &&
      Number.isInteger(etapa.a) &&
      Number.isInteger(etapa.t) &&
      etapa.t > 0 &&
      etapa.a >= 0 &&
      etapa.a <= etapa.t
    ) {
      a += etapa.a;
      t += etapa.t;
    }
  }
  if (t > 0) return Math.round((a / t) * 100);
  // Missões antigas podem ter só o percentual final salvo
  const p = Number(m?.percentual);
  return Number.isFinite(p) && p >= 0 && p <= 100 ? Math.round(p) : null;
}

// Mundos da trilha: uma região por matéria
export const MUNDOS = [
  { id: "matematica", mundo: "Vale dos Números", label: "Matemática", icone: "📐", cor: "#9B7BFF", corTexto: "#6D28D9", cenario: "montanhas" },
  { id: "portugues", mundo: "Reino das Palavras", label: "Português", icone: "✍️", cor: "#FF6B7A", corTexto: "#C81E3A", cenario: "castelo" },
  { id: "ciencias", mundo: "Floresta das Descobertas", label: "Ciências", icone: "🔬", cor: "#3DDC84", corTexto: "#0B7A43", cenario: "floresta" },
  { id: "historia", mundo: "Estrada do Tempo", label: "História", icone: "📜", cor: "#F5A623", corTexto: "#9A6206", cenario: "piramide" },
  { id: "geografia", mundo: "Terra dos Mapas", label: "Geografia", icone: "🗺️", cor: "#1FC1B0", corTexto: "#0B7A6E", cenario: "rio" },
];

const MAX_ESTACOES_FEITAS = 6;

// Monta as estações de cada mundo com os dados que já existem:
// últimas missões concluídas (tema + nota) + a próxima pendente
// (ou uma estação bloqueada quando não há pendente).
export function montarMundos(missoesPorDisc) {
  const porDisc = missoesPorDisc && typeof missoesPorDisc === "object" ? missoesPorDisc : {};
  return MUNDOS.map((mundo) => {
    const lista = Array.isArray(porDisc[mundo.id]) ? porDisc[mundo.id].filter((m) => m && typeof m === "object") : [];
    const feitas = lista.filter((m) => m.feita === true);
    const pendentes = lista.filter((m) => m.feita !== true);
    // getTodasMissoes vem da mais nova para a mais antiga; a trilha anda
    // da mais antiga para a mais nova, mostrando só as últimas estações.
    const recentes = feitas.slice(0, MAX_ESTACOES_FEITAS).reverse();
    const estacoes = recentes.map((m) => ({
      tipo: "feita",
      id: m.id || m.titulo || "missao",
      titulo: typeof m.titulo === "string" && m.titulo ? m.titulo : "Missão concluída",
      nota: notaDaMissao(m),
      disciplina: mundo.id,
      // Para o botão "Ver vídeos do tema" da estação concluída
      topicos: Array.isArray(m.topicos) ? m.topicos : [],
      tema: typeof m.tema === "string" ? m.tema : "",
      serie: typeof m.serie === "string" ? m.serie : "",
    }));
    if (pendentes.length > 0) {
      const prox = pendentes[pendentes.length - 1];
      estacoes.push({
        tipo: "proxima",
        id: prox.id || "proxima",
        titulo: typeof prox.titulo === "string" && prox.titulo ? prox.titulo : "Próxima missão",
        nota: null,
        disciplina: mundo.id,
      });
    } else {
      estacoes.push({
        tipo: "bloqueada",
        id: `bloqueada-${mundo.id}`,
        titulo: "Nova missão em breve",
        nota: null,
        disciplina: mundo.id,
      });
    }
    return { ...mundo, totalFeitas: feitas.length, estacoes };
  });
}
