// Calendário escolar do EduPlay (America/Sao_Paulo): descanso da
// criança de sexta às 18h até segunda às 6h, e em feriado nacional
// (volta às 6h do próximo dia letivo). Lista fixa no código, sem API
// externa. O cliente tem a mesma lógica em src/utils/datas.js —
// mudou aqui, muda lá (os testes dos dois lados travam o comportamento).

const FERIADOS_FIXOS = [
  '01-01', // Confraternização Universal
  '04-21', // Tiradentes
  '05-01', // Dia do Trabalho
  '09-07', // Independência
  '10-12', // Nossa Senhora Aparecida
  '11-02', // Finados
  '11-15', // Proclamação da República
  '11-20', // Dia Nacional de Zumbi e da Consciência Negra
  '12-25', // Natal
]

const isoDe = (d) => d.toISOString().slice(0, 10)
const somarDiasISO = (iso, dias) => {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + dias)
  return isoDe(d)
}
const diaSemanaISO = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay()

// Domingo de Páscoa (algoritmo de Meeus/Butcher) em AAAA-MM-DD.
function pascoaISO(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return isoDe(new Date(Date.UTC(ano, mes - 1, dia)))
}

// Feriados móveis: Carnaval (segunda e terça), Sexta-feira Santa e
// Corpus Christi, todos derivados da Páscoa.
function ehFeriadoNacionalISO(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return false
  if (FERIADOS_FIXOS.includes(iso.slice(5))) return true
  const pascoa = pascoaISO(Number(iso.slice(0, 4)))
  return iso === somarDiasISO(pascoa, -48) || // segunda de Carnaval
    iso === somarDiasISO(pascoa, -47) ||      // terça de Carnaval
    iso === somarDiasISO(pascoa, -2) ||       // Sexta-feira Santa
    iso === somarDiasISO(pascoa, 60)          // Corpus Christi
}


// Férias escolares (rede estadual SP, calendário oficial Seduc-SP):
// 2026: julho 07-23/07; fim do ano letivo 18/12/2026, aulas de 2027
// começam 11/02/2027. 2027: julho 07-25/07; fim das aulas 22/12/2027
// (recesso 23-31/12; volta de 2028 ainda não publicada — atualizar
// antes de dezembro de 2027). Nas férias: sem missão nova, sem
// cobrança, criança em descanso.
const FERIAS_ESCOLARES = [
  { inicio: '2026-07-07', fim: '2026-07-23' },
  { inicio: '2026-12-19', fim: '2027-02-10' },
  { inicio: '2027-07-07', fim: '2027-07-25' },
  { inicio: '2027-12-23', fim: '2027-12-31' },
]
const periodoFeriasISO = (iso) =>
  FERIAS_ESCOLARES.find(p => iso >= p.inicio && iso <= p.fim) || null
const ehFeriasEscolaresISO = (iso) => !!periodoFeriasISO(iso)

// Férias opcionais (28/12/2026): padrão é o calendário (sem missões
// nas férias); o responsável pode ligar "continuar missões nas férias"
// por criança (criancas.feriasContinuarMissoes). Fim de semana e
// feriado continuam descanso mesmo com a opção ligada. Espelho de
// src/utils/datas.js — mudou aqui, muda lá.
const continuarNasFerias = (crianca) => crianca?.feriasContinuarMissoes === true
const feriasValemISO = (iso, opcoes = {}) =>
  ehFeriasEscolaresISO(iso) && opcoes.continuarNasFerias !== true

const ehDiaLetivoISO = (iso, opcoes = {}) => {
  const dia = diaSemanaISO(iso)
  return dia >= 1 && dia <= 5 && !ehFeriadoNacionalISO(iso) && !feriasValemISO(iso, opcoes)
}

// Partes da data/hora no fuso de São Paulo.
function partesSP(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(agora)
  const p = Object.fromEntries(partes.map(x => [x.type, x.value]))
  return { iso: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour), minuto: Number(p.minute) }
}

const NOMES_DIA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']

// Estado de descanso da criança agora. Bloqueado: sexta a partir das
// 18h, sábado, domingo, feriado nacional o dia todo e antes das 6h do
// dia em que volta (segunda ou dia seguinte a feriado). A volta é
// sempre às 6h de um dia letivo.
function estadoDescanso(agora = new Date(), opcoes = {}) {
  const { iso, hora } = partesSP(agora)
  const dia = diaSemanaISO(iso)
  const feriado = ehFeriadoNacionalISO(iso)
  let motivo = null
  if (feriasValemISO(iso, opcoes)) motivo = 'ferias'
  else if (feriado && dia >= 1 && dia <= 5) motivo = 'feriado'
  else if (dia === 0 || dia === 6) motivo = 'fim-de-semana'
  else if (dia === 5 && hora >= 18) motivo = 'sexta-noite'
  else if (hora < 6 && (dia === 1 || ehFeriadoNacionalISO(somarDiasISO(iso, -1)))) motivo = 'antes-das-6'
  if (!motivo) return { bloqueado: false, motivo: null, voltaISO: null, voltaLabel: null }

  // Volta: hoje às 6h se hoje é letivo e ainda não são 6h; senão, o
  // próximo dia letivo às 6h.
  let voltaISO = iso
  if (!(ehDiaLetivoISO(iso, opcoes) && hora < 6)) {
    voltaISO = somarDiasISO(iso, 1)
    while (!ehDiaLetivoISO(voltaISO, opcoes)) voltaISO = somarDiasISO(voltaISO, 1)
  }
  const voltaLabel = voltaISO === iso
    ? 'hoje às 6h'
    : motivo === 'ferias'
      ? `${NOMES_DIA[diaSemanaISO(voltaISO)]}, ${voltaISO.slice(8, 10)}/${voltaISO.slice(5, 7)}, às 6h`
      : `${NOMES_DIA[diaSemanaISO(voltaISO)]} às 6h`
  return { bloqueado: true, motivo, voltaISO, voltaLabel }
}

// Bimestre pelo calendário escolar: jan-abr 1º, mai-jul 2º, ago-set 3º,
// out-dez 4º. A escolha do responsável (criancas.bimestreManual)
// prevalece; sem escolha, vale o automático.
const BIMESTRES_VALIDOS = ['1bimestre', '2bimestre', '3bimestre', '4bimestre']
function bimestreAutomaticoISO(iso) {
  // Dezembro ainda é 4º bimestre; o 1º do ano seguinte só entra em 01/01.
  const mes = Number(String(iso || '').slice(5, 7))
  return mes <= 4 ? '1bimestre' : mes <= 7 ? '2bimestre' : mes <= 9 ? '3bimestre' : '4bimestre'
}
function bimestreEfetivo(bimestreManual, agora = new Date()) {
  return BIMESTRES_VALIDOS.includes(bimestreManual)
    ? bimestreManual
    : bimestreAutomaticoISO(partesSP(agora).iso)
}


// Ano da série/bimestre: ano do calendário em São Paulo. A virada é em
// 01/01, não no começo das férias de dezembro.
function anoLetivoISO(iso) {
  return Number(String(iso || '').slice(0, 4))
}
const anoLetivoAtual = (agora = new Date()) => anoLetivoISO(partesSP(agora).iso)

const SERIES_VALIDAS = ['6ano', '7ano', '8ano', '9ano']
const serieManualValida = (serie) => SERIES_VALIDAS.includes(serie) ? serie : null

function anoBaseSerie(crianca, agora) {
  let anoBase = Number(crianca?.serieAno)
  if (!Number.isInteger(anoBase) || anoBase < 2020) {
    const bruto = crianca?.criadoEm
    const criado = bruto?.toDate ? bruto.toDate()
      : bruto?.seconds ? new Date(bruto.seconds * 1000)
      : bruto ? new Date(bruto) : null
    anoBase = criado && !isNaN(criado) ? anoLetivoISO(partesSP(criado).iso) : anoLetivoAtual(agora)
  }
  return anoBase
}

// Série automática. Registro antigo promovido já em dezembro
// (7ano/2027 ainda em 2026) volta para 6º até 31/12 e promove em 01/01.
function serieAutomatica(crianca, agora = new Date()) {
  const base = Number(String(crianca?.serie || '').replace('ano', ''))
  if (![6, 7, 8, 9].includes(base)) return '6ano'
  const diff = anoLetivoAtual(agora) - anoBaseSerie(crianca, agora)
  return `${Math.min(9, Math.max(6, base + diff))}ano`
}

// Escolha manual do responsável prevalece enquanto estiver ativa.
function serieEfetiva(crianca, agora = new Date()) {
  return serieManualValida(crianca?.serieManual) || serieAutomatica(crianca, agora)
}

// Âncora guardada quando o responsável escolheu manualmente: é ela que
// diz qual série o automático teria hoje. Sem âncora (escolha antiga, só
// de bimestre), a série automática sai do próprio cadastro.
function ancoraSerieAutomatica(crianca, agora = new Date()) {
  const guardada = serieManualValida(crianca?.serieAutomaticaBase)
  const anoGuardado = Number(crianca?.serieAutomaticaAno)
  if (serieManualValida(crianca?.serieManual) && guardada &&
      Number.isInteger(anoGuardado) && anoGuardado >= 2020) {
    return { serie: guardada, serieAno: anoGuardado }
  }
  return { serie: serieAutomatica(crianca, agora), serieAno: anoLetivoAtual(agora) }
}

// Campos gravados ao voltar ao automático. A gravação é feita no
// servidor (callable voltarSerieAutomatico): a escrita direta do
// cliente com os 6 campos de uma vez falhava em produção
// (permission-denied nas regras) e o pai ficava preso na escolha manual.
function dadosVoltarAutomatico(crianca, agora = new Date()) {
  const ancora = ancoraSerieAutomatica(crianca, agora)
  return {
    serie: serieAutomatica({ serie: ancora.serie, serieAno: ancora.serieAno }, agora),
    serieAno: anoLetivoAtual(agora),
    serieManual: null,
    serieAutomaticaBase: null,
    serieAutomaticaAno: null,
    bimestreManual: null,
  }
}

const ehSextaSP = (agora = new Date()) => diaSemanaISO(partesSP(agora).iso) === 5
const ehSegundaSP = (agora = new Date()) => diaSemanaISO(partesSP(agora).iso) === 1
const hojeISO_SP = (agora = new Date()) => partesSP(agora).iso

// Segunda-feira da semana de uma data ISO (para os pontos fracos).
function segundaDaSemanaISO(iso) {
  const dia = diaSemanaISO(iso)
  return somarDiasISO(iso, -((dia + 6) % 7))
}

// Próxima segunda-feira depois de hoje (relatório na sexta → revisão
// na segunda; se a segunda for feriado, a geração automática pega no
// primeiro dia letivo seguinte, pois compara data <= hoje).
function proximaSegundaISO(agora = new Date()) {
  const { iso } = partesSP(agora)
  let cursor = somarDiasISO(iso, 1)
  while (diaSemanaISO(cursor) !== 1) cursor = somarDiasISO(cursor, 1)
  return cursor
}

module.exports = {
  FERIADOS_FIXOS, pascoaISO, ehFeriadoNacionalISO, ehDiaLetivoISO,
  partesSP, estadoDescanso, ehSextaSP, ehSegundaSP, hojeISO_SP,
  segundaDaSemanaISO, proximaSegundaISO, somarDiasISO, diaSemanaISO,
  BIMESTRES_VALIDOS, bimestreAutomaticoISO, bimestreEfetivo,
  FERIAS_ESCOLARES, periodoFeriasISO, ehFeriasEscolaresISO, continuarNasFerias, feriasValemISO,
  anoLetivoISO, anoLetivoAtual, SERIES_VALIDAS, serieManualValida, serieAutomatica, serieEfetiva,
  ancoraSerieAutomatica, dadosVoltarAutomatico,
}
