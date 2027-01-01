// Premiação opcional por constância no bimestre calendário.
// Regra aprovada: o responsável pode não premiar; se premiar, escolhe
// prêmio por filho ou prêmio da família. Um dia conta quando a criança
// conclui pelo menos uma missão naquele dia (America/Sao_Paulo). Não é
// nota, perfeição nem 100% das missões geradas: é hábito/esforço.
// A celebração acontece no fim do bimestre (último dia letivo) ou na
// tolerância de 7 dias depois do fim do calendário. Se a meta for
// alcançada antes, a tela mostra "meta alcançada" e espera o fim.

export const METAS_DIAS = [24, 32, 40]
export const META_PADRAO = 32
export const MODOS = ['individual', 'familia']
const DATA_ISO_RE = /^\d{4}-\d{2}-\d{2}$/

const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const somarDiasISO = (dataISO, n) => {
  const d = new Date(`${dataISO}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const ultimoDiaMes = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const dataValidaISO = (v) => {
  if (!DATA_ISO_RE.test(String(v || ''))) return false
  const [y, m, d] = v.split('-').map(Number)
  return m >= 1 && m <= 12 && d >= 1 && d <= ultimoDiaMes(y, m)
}

export function periodoBimestre(hojeISO) {
  const ref = dataValidaISO(hojeISO) ? hojeISO : new Date().toISOString().slice(0, 10)
  const [y, m] = ref.split('-').map(Number)
  const mesInicio = m % 2 === 1 ? m : m - 1
  const mesFim = mesInicio + 1
  return {
    chave: `bimestral-${y}-${String(mesInicio).padStart(2, '0')}`,
    inicio: iso(y, mesInicio, 1),
    fimCalendario: iso(y, mesFim, ultimoDiaMes(y, mesFim)),
    rotulo: `${String(mesInicio).padStart(2, '0')}/${y} a ${String(mesFim).padStart(2, '0')}/${y}`,
  }
}

export function periodoAnterior(periodo) {
  return periodoBimestre(somarDiasISO(periodo.inicio, -1))
}

export function dataISODeValor(valor) {
  if (!valor) return null
  if (typeof valor === 'string') {
    if (dataValidaISO(valor)) return valor
    const d = new Date(valor)
    if (isNaN(d)) return null
    return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  }
  let d = null
  try {
    if (typeof valor.toDate === 'function') d = valor.toDate()
    else if (valor instanceof Date) d = valor
    else if (Number.isFinite(valor.seconds)) d = new Date(valor.seconds * 1000)
    else if (Number.isFinite(valor._seconds)) d = new Date(valor._seconds * 1000)
  } catch { return null }
  if (!d || isNaN(d)) return null
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

export function diaGeracaoMissao(missao) {
  if (!missao || typeof missao !== 'object') return null
  return dataISODeValor(missao.data) || dataISODeValor(missao.criadaEm) ||
    dataISODeValor(missao.criadoEm) || null
}

export function diaConclusaoMissao(missao) {
  if (!missao || missao.feita !== true) return null
  // Melhor evidência primeiro: conclusão real. Missões antigas sem
  // feitaEm usam a data registrada da missão; por último, a criação.
  // Não inventamos um dia quando não há nenhuma evidência.
  return dataISODeValor(missao.feitaEm) || dataISODeValor(missao.concluidaEm) ||
    dataISODeValor(missao.concluidoEm) || dataISODeValor(missao.dataConclusao) ||
    dataISODeValor(missao.data) || dataISODeValor(missao.criadaEm) ||
    dataISODeValor(missao.criadoEm) || null
}

export function diasEstudoNoPeriodo(missoes, diasAtivos, periodo, hojeISO) {
  const dias = new Set()
  const limite = hojeISO && hojeISO < periodo.fimCalendario ? hojeISO : periodo.fimCalendario
  for (const missao of Array.isArray(missoes) ? missoes : []) {
    const dia = diaConclusaoMissao(missao)
    if (dia && dia >= periodo.inicio && dia <= limite) dias.add(dia)
  }
  // diasAtivos é o registro de constância já existente; preserva dias
  // de missões antigas/apagadas sem inventar estudo novo.
  for (const dia of Array.isArray(diasAtivos) ? diasAtivos : []) {
    if (dataValidaISO(dia) && dia >= periodo.inicio && dia <= limite) dias.add(dia)
  }
  return [...dias].sort()
}

export function diasComOportunidade(periodo, missoes, ehDiaElegivel, desdeISO, diasSemOportunidade = [], diasEstudo = []) {
  // Dia letivo com combinado vigente é oportunidade por padrão: a
  // criança/responsável pode abrir e gerar missão. Só sai da conta o
  // dia em que o servidor registrou falha do sistema sem missão
  // disponível (diasSemOportunidade). Não inferimos falha só porque
  // nenhuma missão foi gerada: isso premiaria ausência sem prova.
  const inicio = desdeISO && desdeISO > periodo.inicio ? desdeISO : periodo.inicio
  const semOportunidade = new Set(Array.isArray(diasSemOportunidade) ? diasSemOportunidade : [])
  const estudados = new Set(Array.isArray(diasEstudo) ? diasEstudo : [])
  const dias = []
  for (let dia = inicio; dia <= periodo.fimCalendario; dia = somarDiasISO(dia, 1)) {
    if (typeof ehDiaElegivel === 'function' && !ehDiaElegivel(dia)) continue
    if (semOportunidade.has(dia) && !estudados.has(dia)) continue
    dias.push(dia)
  }
  return dias
}

function ultimoDiaElegivel(periodo, ehDiaElegivel) {
  for (let dia = periodo.fimCalendario; dia >= periodo.inicio; dia = somarDiasISO(dia, -1)) {
    if (typeof ehDiaElegivel !== 'function' || ehDiaElegivel(dia)) return dia
  }
  return periodo.fimCalendario
}

export function progressoConstancia({
  hojeISO,
  periodo = periodoBimestre(hojeISO),
  missoes = [],
  diasAtivos = [],
  metaDias = META_PADRAO,
  ehDiaElegivel = null,
  vigenteDesde = null,
  diasSemOportunidade = [],
} = {}) {
  const metaEscolhida = METAS_DIAS.includes(Number(metaDias)) ? Number(metaDias) : META_PADRAO
  const dias = diasEstudoNoPeriodo(missoes, diasAtivos, periodo, hojeISO)
  const desde = dataValidaISO(vigenteDesde) && vigenteDesde > periodo.inicio
    ? vigenteDesde : periodo.inicio
  const oportunidade = diasComOportunidade(periodo, missoes, ehDiaElegivel, desde, diasSemOportunidade, dias)
  const diasAntesDaVigencia = dias.filter((dia) => dia < desde).length
  // Proteção transparente: férias/fim de semana/feriado não são dias
  // elegíveis; se o sistema não entregou missão disponível em dias
  // elegíveis, ou o combinado começou tarde no bimestre, a meta cai
  // apenas até o máximo que era possível. Dia elegível com missão
  // disponível e sem estudo continua contando como oportunidade.
  const maximoPossivel = diasAntesDaVigencia + oportunidade.length
  const metaEfetiva = Math.min(metaEscolhida, maximoPossivel)
  const fimUtil = ultimoDiaElegivel(periodo, ehDiaElegivel)
  const atingiu = metaEfetiva > 0 && dias.length >= metaEfetiva
  const janelaCelebracao = hojeISO >= fimUtil && hojeISO <= somarDiasISO(periodo.fimCalendario, 7)
  return {
    periodo: { ...periodo, fimUtil },
    diasEstudo: dias.length,
    dias,
    metaEscolhida,
    metaEfetiva,
    metaAjustada: metaEfetiva < metaEscolhida,
    maximoPossivel,
    diasOportunidade: oportunidade.length,
    faltam: Math.max(0, metaEfetiva - dias.length),
    atingiu,
    metaAlcancadaAntesDoFim: atingiu && hojeISO < fimUtil,
    celebracaoLiberada: atingiu && janelaCelebracao,
    janelaCelebracao,
  }
}

// Prévia somente visual ao trocar a meta antes de salvar: usa os
// dias reais já estudados e o máximo possível calculado pelo
// servidor, sem alterar progresso/configuração salvos.
export function previaProgressoPremiacao(progresso, metaSelecionada) {
  if (!progresso || typeof progresso !== 'object') return null
  const metaEscolhida = METAS_DIAS.includes(Number(metaSelecionada))
    ? Number(metaSelecionada) : META_PADRAO
  const diasEstudo = Math.max(0, Number(progresso.diasEstudo) || 0)
  const maximoInformado = Number(progresso.maximoPossivel)
  const maximoPossivel = Number.isFinite(maximoInformado)
    ? Math.max(0, maximoInformado)
    : (progresso.metaAjustada
      ? Math.max(0, Number(progresso.metaEfetiva) || 0)
      : metaEscolhida)
  const metaEfetiva = Math.min(metaEscolhida, maximoPossivel)
  return {
    diasEstudo,
    metaEscolhida,
    metaEfetiva,
    metaAjustada: metaEfetiva < metaEscolhida,
    maximoPossivel,
    faltam: Math.max(0, metaEfetiva - diasEstudo),
    atingiu: metaEfetiva > 0 && diasEstudo >= metaEfetiva,
    alterada: metaEscolhida !== Number(progresso.metaEscolhida),
  }
}

export function imagemPremioValida(v) {
  return v == null || v === '' || (typeof v === 'string' && v.length <= 200000 &&
    (/^https:\/\/[^ ]+$/.test(v) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)))
}

export function normalizarItemPremio(item) {
  if (!item || typeof item !== 'object') return null
  const texto = typeof item.texto === 'string' ? item.texto.trim().slice(0, 500) : ''
  const metaDias = METAS_DIAS.includes(Number(item.metaDias)) ? Number(item.metaDias) : META_PADRAO
  const imagemUrl = imagemPremioValida(item.imagemUrl) && item.imagemUrl ? item.imagemUrl : null
  const vigenteDesde = dataValidaISO(item.vigenteDesde) ? item.vigenteDesde : null
  if (texto.length < 3) return null
  return { texto, imagemUrl, metaDias, vigenteDesde }
}

export function normalizarConfigPremiacao(raw) {
  if (!raw || typeof raw !== 'object') return null
  const modo = MODOS.includes(raw.modo) ? raw.modo : 'individual'
  const individuais = {}
  if (raw.individuais && typeof raw.individuais === 'object') {
    for (const [id, item] of Object.entries(raw.individuais)) {
      const normalizado = normalizarItemPremio(item)
      if (normalizado && typeof id === 'string' && id && !id.includes('/')) {
        individuais[id] = normalizado
      }
    }
  }
  return {
    versao: 2,
    ativa: raw.ativa === true,
    modo,
    familia: normalizarItemPremio(raw.familia),
    individuais,
    vigenteDesde: dataValidaISO(raw.vigenteDesde) ? raw.vigenteDesde : null,
    atualizadoEm: typeof raw.atualizadoEm === 'string' ? raw.atualizadoEm : null,
  }
}

export function textoLegadoPremio(premio) {
  if (typeof premio !== 'string' || !premio.trim()) return ''
  const texto = premio.includes('|') ? premio.split('|').slice(1).join('|') : premio
  return texto.trim()
}

export function configLegadaPremiacao(responsavel, filhos, hojeISO) {
  const texto = textoLegadoPremio(responsavel?.premio)
  if (texto.length < 3) return null
  const periodo = periodoBimestre(hojeISO)
  const imagemUrl = imagemPremioValida(responsavel?.premioImagemUrl)
    ? responsavel.premioImagemUrl || null : null
  const individuais = {}
  for (const filho of Array.isArray(filhos) ? filhos : []) {
    if (!filho?.id) continue
    const textoFilho = textoLegadoPremio(filho.premio) || texto
    const imagemFilho = imagemPremioValida(filho.premioImagemUrl)
      ? filho.premioImagemUrl || imagemUrl : imagemUrl
    individuais[filho.id] = {
      texto: textoFilho.slice(0, 500),
      imagemUrl: imagemFilho,
      metaDias: META_PADRAO,
      vigenteDesde: periodo.inicio,
    }
  }
  if (!Object.keys(individuais).length) return null
  return {
    versao: 2,
    ativa: true,
    modo: 'individual',
    familia: null,
    individuais,
    vigenteDesde: periodo.inicio,
    atualizadoEm: null,
    migradoDoLegado: true,
  }
}

export function validarConfigPremiacao(raw, filhos) {
  const lista = Array.isArray(filhos) ? filhos : []
  const ids = new Set(lista.map((f) => f?.id).filter(Boolean))
  if (!raw || typeof raw !== 'object') return { ok: false, erro: 'Configuração de premiação inválida.' }
  if (!MODOS.includes(raw.modo)) return { ok: false, erro: 'Escolha prêmio por filho ou prêmio da família.' }
  const config = normalizarConfigPremiacao(raw)
  if (!config) return { ok: false, erro: 'Configuração de premiação inválida.' }
  for (const id of Object.keys(config.individuais)) {
    if (!ids.has(id)) return { ok: false, erro: 'Um dos filhos da premiação não pertence a esta conta.' }
  }
  if (config.ativa && config.modo === 'familia' && !config.familia) {
    return { ok: false, erro: 'Escreva qual será o prêmio da família.' }
  }
  if (config.ativa && config.modo === 'individual') {
    const ativos = lista.filter((f) => f.status !== 'inativo')
    if (!ativos.length) return { ok: false, erro: 'Cadastre um filho ativo para ligar a premiação.' }
    // Filho ativo sem item fica sem prêmio individual; isso é permitido
    // para o responsável premiar só quem ele combinou. Mas ligar sem
    // nenhum prêmio configurado seria uma promessa vazia.
    if (!ativos.some((f) => config.individuais[f.id])) {
      return { ok: false, erro: 'Escreva o prêmio de pelo menos um filho.' }
    }
  }
  const itens = [config.familia, ...Object.values(config.individuais)].filter(Boolean)
  if (itens.some((item) => !METAS_DIAS.includes(item.metaDias))) {
    return { ok: false, erro: 'A meta deve ser 24, 32 ou 40 dias de estudo no bimestre.' }
  }
  return { ok: true, config }
}

export function itemParaFilho(config, filhoId) {
  if (!config?.ativa) return null
  return config.modo === 'familia' ? config.familia : config.individuais?.[filhoId] || null
}

export function chaveCelebracao(config, periodo, filhoId) {
  if (!config || !periodo) return null
  return config.modo === 'familia'
    ? `constancia-familia-${periodo.chave}`
    : `constancia-individual-${periodo.chave}-${filhoId}`
}

export function avaliarPremiacao({ config, filhos = [], hojeISO, ehDiaElegivelPorFilho } = {}) {
  const normalizada = normalizarConfigPremiacao(config)
  const periodoAtual = periodoBimestre(hojeISO)
  const periodoAnt = periodoAnterior(periodoAtual)
  const avaliarPeriodo = (periodo) => {
    const porFilho = {}
    for (const filho of Array.isArray(filhos) ? filhos : []) {
      if (!filho?.id) continue
      const item = itemParaFilho(normalizada, filho.id)
      const ativo = filho.status !== 'inativo'
      if (!normalizada?.ativa || !ativo || !item) {
        porFilho[filho.id] = {
          filhoId: filho.id,
          nome: filho.nome || '',
          ativo,
          configurado: !!item,
          progresso: null,
          atingiu: false,
        }
        continue
      }
      const progresso = progressoConstancia({
        hojeISO,
        periodo,
        missoes: filho.missoes || [],
        diasAtivos: filho.diasAtivos || [],
        metaDias: item.metaDias,
        ehDiaElegivel: typeof ehDiaElegivelPorFilho === 'function'
          ? (dia) => ehDiaElegivelPorFilho(filho, dia) : null,
        vigenteDesde: item.vigenteDesde || normalizada.vigenteDesde,
        diasSemOportunidade: filho.diasSemOportunidade || [],
      })
      porFilho[filho.id] = {
        filhoId: filho.id,
        nome: filho.nome || '',
        ativo,
        configurado: true,
        item,
        progresso,
        atingiu: progresso.atingiu,
      }
    }
    const ativosConfigurados = Object.values(porFilho).filter((f) => f.ativo && f.configurado)
    const familiaAtingiu = normalizada?.ativa && normalizada.modo === 'familia' &&
      ativosConfigurados.length > 0 && ativosConfigurados.every((f) => f.atingiu)
    const familiaCelebracaoLiberada = familiaAtingiu &&
      ativosConfigurados.every((f) => f.progresso?.janelaCelebracao)
    return {
      periodo,
      porFilho,
      familia: normalizada?.modo === 'familia' ? {
        atingiu: familiaAtingiu,
        celebracaoLiberada: familiaCelebracaoLiberada,
        filhosAtivos: ativosConfigurados.length,
        filhosQueAtingiram: ativosConfigurados.filter((f) => f.atingiu).length,
      } : null,
    }
  }
  return {
    config: normalizada,
    atual: avaliarPeriodo(periodoAtual),
    anterior: avaliarPeriodo(periodoAnt),
  }
}

export function historicoDaAvaliacao(avaliacao, hojeISO) {
  if (!avaliacao?.config?.ativa) return []
  const itens = []
  for (const avaliado of [avaliacao.anterior, avaliacao.atual]) {
    if (!avaliado) continue
    if (avaliacao.config.modo === 'familia') {
      if (avaliado.familia?.celebracaoLiberada) {
        itens.push({
          chave: chaveCelebracao(avaliacao.config, avaliado.periodo),
          modo: 'familia',
          periodo: avaliado.periodo.chave,
          periodoInicio: avaliado.periodo.inicio,
          periodoFim: avaliado.periodo.fimCalendario,
          texto: avaliacao.config.familia?.texto || '',
          metaDias: avaliacao.config.familia?.metaDias || META_PADRAO,
          filhos: Object.values(avaliado.porFilho)
            .filter((f) => f.ativo && f.configurado)
            .map((f) => ({ filhoId: f.filhoId, nome: f.nome, diasEstudo: f.progresso.diasEstudo, metaEfetiva: f.progresso.metaEfetiva })),
          conquistadoEm: hojeISO,
        })
      }
      continue
    }
    for (const filho of Object.values(avaliado.porFilho)) {
      if (!filho.ativo || !filho.configurado || !filho.progresso?.celebracaoLiberada) continue
      itens.push({
        chave: chaveCelebracao(avaliacao.config, avaliado.periodo, filho.filhoId),
        modo: 'individual',
        periodo: avaliado.periodo.chave,
        periodoInicio: avaliado.periodo.inicio,
        periodoFim: avaliado.periodo.fimCalendario,
        filhoId: filho.filhoId,
        nome: filho.nome,
        texto: filho.item?.texto || '',
        metaDias: filho.item?.metaDias || META_PADRAO,
        diasEstudo: filho.progresso.diasEstudo,
        metaEfetiva: filho.progresso.metaEfetiva,
        conquistadoEm: hojeISO,
      })
    }
  }
  return itens
}

/** Compatibilidade de leitura: texto antigo "Bimestral| Sorvete" continua válido para migração. */
export function textoPremioValido(premio) {
  return textoLegadoPremio(premio).length >= 3;
}

/**
 * Edição da premiação só com a configuração carregada do servidor.
 * Se a carga falhou, o rascunho na tela está vazio e NÃO é a
 * configuração real: editar/salvar/excluir a partir dele apagaria o
 * prêmio (e a foto) já combinados. Bloqueia até carregar de novo.
 */
export function podeEditarPremiacao({ carregando = false, erroCarga = false, salvando = false } = {}) {
  return !carregando && !erroCarga && !salvando;
}
