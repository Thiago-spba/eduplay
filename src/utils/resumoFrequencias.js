// Frequências dos resumos para os pais: independentes, podem ficar
// ligadas juntas (diário + semanal + mensal, em qualquer combinação).
// Mesma regra de functions/resumo.js — mudou aqui, muda lá.

export const FREQUENCIAS_RESUMO = ["diario", "semanal", "mensal"];
// Padrão de conta nova (sem nenhuma escolha gravada): semanal, como já era.
export const FREQUENCIA_PADRAO = "semanal";

/**
 * Normaliza a escolha gravada para { diario, semanal, mensal } (booleanos).
 * Aceita o documento do responsável, o mapa novo (resumoFrequencias)
 * ou a string antiga (resumoFrequencia).
 * - Mapa novo presente: ele manda (chave ausente = desligada).
 * - Só campo antigo: só aquela frequência ligada ("desligado" = nenhuma),
 *   para não ligar resumo que a pessoa não pediu.
 * - Nada gravado: padrão semanal.
 */
export function normalizarFrequencias(origem) {
  const desligadas = { diario: false, semanal: false, mensal: false };
  const ehMapa = (v) => v && typeof v === "object" && !Array.isArray(v);
  const mapa = ehMapa(origem)
    ? (ehMapa(origem.resumoFrequencias)
      ? origem.resumoFrequencias
      : (FREQUENCIAS_RESUMO.some((f) => f in origem) ? origem : null))
    : null;
  if (mapa) {
    const r = { ...desligadas };
    for (const f of FREQUENCIAS_RESUMO) r[f] = mapa[f] === true;
    return r;
  }
  const antiga = typeof origem === "string" ? origem
    : ehMapa(origem) ? origem.resumoFrequencia : null;
  if (antiga === "desligado") return { ...desligadas };
  if (FREQUENCIAS_RESUMO.includes(antiga)) return { ...desligadas, [antiga]: true };
  return { ...desligadas, [FREQUENCIA_PADRAO]: true };
}

export const algumaFrequenciaLigada = (frequencias) =>
  FREQUENCIAS_RESUMO.some((f) => normalizarFrequencias(frequencias)[f]);
