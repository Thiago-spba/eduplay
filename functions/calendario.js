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

const ehDiaLetivoISO = (iso) => {
  const dia = diaSemanaISO(iso)
  return dia >= 1 && dia <= 5 && !ehFeriadoNacionalISO(iso)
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
function estadoDescanso(agora = new Date()) {
  const { iso, hora } = partesSP(agora)
  const dia = diaSemanaISO(iso)
  const feriado = ehFeriadoNacionalISO(iso)
  let motivo = null
  if (feriado && dia >= 1 && dia <= 5) motivo = 'feriado'
  else if (dia === 0 || dia === 6) motivo = 'fim-de-semana'
  else if (dia === 5 && hora >= 18) motivo = 'sexta-noite'
  else if (hora < 6 && (dia === 1 || ehFeriadoNacionalISO(somarDiasISO(iso, -1)))) motivo = 'antes-das-6'
  if (!motivo) return { bloqueado: false, motivo: null, voltaISO: null, voltaLabel: null }

  // Volta: hoje às 6h se hoje é letivo e ainda não são 6h; senão, o
  // próximo dia letivo às 6h.
  let voltaISO = iso
  if (!(ehDiaLetivoISO(iso) && hora < 6)) {
    voltaISO = somarDiasISO(iso, 1)
    while (!ehDiaLetivoISO(voltaISO)) voltaISO = somarDiasISO(voltaISO, 1)
  }
  const voltaLabel = voltaISO === iso
    ? 'hoje às 6h'
    : `${NOMES_DIA[diaSemanaISO(voltaISO)]} às 6h`
  return { bloqueado: true, motivo, voltaISO, voltaLabel }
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
}
