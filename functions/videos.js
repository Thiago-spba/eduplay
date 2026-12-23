// Seleção de vídeos-aula adequada à série da criança.
//
// O YouTube devolve relevância, não adequação escolar: sem esta camada,
// um aluno do 6º ano recebia vídeo de 8º ano como principal. A ordem é:
// série exata (ou faixa que inclui a série) > sem série declarada >
// série vizinha. Série distante (ex.: 8º para 6º, anos iniciais para
// anos finais) é descartada; se só houver vídeo distante, é melhor
// mostrar o link de busca do que indicar conteúdo fora da faixa.

const NUMEROS_POR_EXTENSO = {
  primeiro: 1, segundo: 2, terceiro: 3, quarto: 4, quinto: 5,
  sexto: 6, setimo: 7, oitavo: 8, nono: 9,
}

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[ºª°]/g, 'o')
    .replace(/\s+/g, ' ')
}

// Extrai todas as séries citadas no título/descrição/canal.
// Aceita "6o ano", "6 ano", "sexto ano", "6a serie" e faixas
// como "6o ao 9o ano" / "6o a 9o ano" (expande a faixa).
function seriesCitadas(texto) {
  const t = normalizarTexto(texto)
  const series = new Set()

  for (const m of t.matchAll(/\b([1-9])o?\s*(?:ao|a|ate|-)\s*([1-9])o?\s*(?:ano|serie)\b/g)) {
    const inicio = Number(m[1])
    const fim = Number(m[2])
    if (fim >= inicio && fim - inicio <= 8) {
      for (let n = inicio; n <= fim; n++) series.add(n)
    }
  }
  for (const m of t.matchAll(/\b([1-9])o?\s*(?:ano|serie)\b/g)) {
    series.add(Number(m[1]))
  }
  for (const [palavra, numero] of Object.entries(NUMEROS_POR_EXTENSO)) {
    if (new RegExp(`\\b${palavra}\\s+(?:ano|serie)\\b`).test(t)) series.add(numero)
  }
  return [...series]
}

function numeroDaSerie(serie) {
  const n = Number(String(serie || '').replace(/\D/g, ''))
  return n >= 6 && n <= 9 ? n : null
}

// Maior = mais adequado. -1 = descartar.
function pontuarVideoSerie(video, serie) {
  const alvo = numeroDaSerie(serie)
  if (!alvo) return 0
  const texto = `${video?.titulo || ''} ${video?.descricao || ''} ${video?.canal || ''}`
  const citadas = seriesCitadas(texto)

  if (citadas.includes(alvo)) return 100
  if (citadas.length === 0) {
    const t = normalizarTexto(texto)
    // "anos finais"/"fundamental 2" é a faixa certa, mesmo sem a série exata
    if (/\banos finais\b|\bfundamental\s*(?:2|ii)\b|\bef\s*2\b/.test(t)) return 60
    if (/\banos iniciais\b|\bfundamental\s*(?:1|i)\b|\bef\s*1\b/.test(t)) return -1
    return 40
  }
  const menorDistancia = Math.min(...citadas.map((n) => Math.abs(n - alvo)))
  if (menorDistancia === 1) return 20
  return -1
}

function ordenarVideosPorSerie(videos, serie, limite = 3) {
  const lista = Array.isArray(videos) ? videos : []
  return lista
    .map((video, indice) => ({ video, indice, pontos: pontuarVideoSerie(video, serie) }))
    .filter((item) => item.pontos >= 0)
    .sort((a, b) => b.pontos - a.pontos || a.indice - b.indice)
    .slice(0, limite)
    .map((item) => item.video)
}

module.exports = {
  seriesCitadas,
  pontuarVideoSerie,
  ordenarVideosPorSerie,
}
