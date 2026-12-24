// Resumo real do que a criança já fez, para a tela de plano expirado.
// Só conta missão marcada como feita e dados salvos no progresso:
// nenhum número é estimado ou inventado para vender assinatura.

import { calcularNivel } from "./trilha.js";

export const DISCIPLINAS_RESUMO = [
  { id: "matematica", label: "Matemática", icone: "📐" },
  { id: "portugues", label: "Português", icone: "✍️" },
  { id: "ciencias", label: "Ciências", icone: "🔬" },
  { id: "historia", label: "História", icone: "📜" },
  { id: "geografia", label: "Geografia", icone: "🗺️" },
];

const textoLimpo = (valor) =>
  typeof valor === "string" ? valor.replace(/\s+/g, " ").trim() : "";

function temasDaMissao(missao) {
  const candidatos = [];
  const titulo = textoLimpo(missao?.titulo);
  if (titulo) candidatos.push(titulo);

  if (Array.isArray(missao?.topicos)) {
    for (const topico of missao.topicos) {
      const texto =
        textoLimpo(topico) ||
        textoLimpo(topico?.titulo) ||
        textoLimpo(topico?.nome) ||
        textoLimpo(topico?.tema);
      if (texto) candidatos.push(texto);
    }
  }
  return candidatos;
}

export function serieNumero(serie) {
  const numero = Number.parseInt(String(serie || "").replace(/\D/g, ""), 10);
  return numero >= 6 && numero <= 9 ? numero : null;
}

/**
 * missoesPorDisciplina: retorno de getTodasMissoes().
 * progresso: retorno de getProgresso().
 * crianca: documento da criança (usado só para a série).
 */
export function resumirAprendizado({
  missoesPorDisciplina = {},
  progresso = null,
  crianca = null,
} = {}) {
  const grupos =
    missoesPorDisciplina && typeof missoesPorDisciplina === "object"
      ? missoesPorDisciplina
      : {};

  const disciplinas = DISCIPLINAS_RESUMO.map((disciplina, ordem) => {
    const lista = Array.isArray(grupos[disciplina.id])
      ? grupos[disciplina.id]
      : [];
    const feitas = lista.filter((missao) => missao?.feita === true);
    return { ...disciplina, ordem, feitas: feitas.length, missoes: feitas };
  });

  const missoesFeitas = disciplinas.reduce(
    (total, disciplina) => total + disciplina.feitas,
    0,
  );
  const xpBonusBruto = Number(progresso?.xpBonusTotal);
  const xpBonus = Number.isFinite(xpBonusBruto)
    ? Math.max(0, Math.floor(xpBonusBruto))
    : 0;
  // Mesma conta exibida nas conquistas: 10 XP por missão + bônus salvo.
  const xp = missoesFeitas * 10 + xpBonus;

  const diasAtivos = Array.isArray(progresso?.diasAtivos)
    ? progresso.diasAtivos.filter(
        (dia) => typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia),
      )
    : [];
  const diasEstudados = new Set(diasAtivos).size;

  const percentuais = Array.isArray(progresso?.historicoPercentuais)
    ? progresso.historicoPercentuais
        .map(Number)
        .filter((percentual) => Number.isFinite(percentual) && percentual >= 0 && percentual <= 100)
    : [];
  const mediaSalva = Number(progresso?.mediaGeral);
  const mediaPercentual =
    missoesFeitas > 0 && percentuais.length > 0
      ? Math.round(percentuais.reduce((total, percentual) => total + percentual, 0) / percentuais.length)
      : missoesFeitas > 0 && Number.isFinite(mediaSalva) && mediaSalva > 0 && mediaSalva <= 100
        ? Math.round(mediaSalva)
        : null;

  const temas = [];
  const temasVistos = new Set();
  for (const disciplina of disciplinas) {
    for (const missao of disciplina.missoes) {
      for (const tema of temasDaMissao(missao)) {
        const chave = tema.toLocaleLowerCase("pt-BR");
        if (temasVistos.has(chave)) continue;
        temasVistos.add(chave);
        temas.push({ tema, disciplina: disciplina.label, icone: disciplina.icone });
        if (temas.length >= 6) break;
      }
      if (temas.length >= 6) break;
    }
    if (temas.length >= 6) break;
  }

  return {
    serie: serieNumero(crianca?.serie),
    missoesFeitas,
    xp,
    diasEstudados,
    mediaPercentual,
    nivel: calcularNivel(missoesFeitas).nivel,
    disciplinas: disciplinas
      .filter((disciplina) => disciplina.feitas > 0)
      .sort((a, b) => b.feitas - a.feitas || a.ordem - b.ordem)
      .map(({ missoes, ordem, ...disciplina }) => disciplina),
    temas,
    comecou: missoesFeitas > 0,
  };
}
