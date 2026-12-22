// Lógica positiva de plano válido (auditoria 22/12/2026, item B2).
// Antes: qualquer `plano !== 'expirado'` era válido — inclusive
// 'pix_expirado' e plano ausente, ou seja, acesso eterno sem pagar.
// Agora só é válido quem prova uma destas três coisas:
//   1. assinatura de cartão ativa (webhook grava assinaturaAtiva +
//      assinaturaStatus 'ativa' + mpPreapprovalId);
//   2. Pix pago dentro dos 30 dias (plano 'pix', pixStatus 'pago',
//      assinaturaInicio recente);
//   3. trial de 5 dias úteis a partir de trialInicio (mesma contagem
//      do cliente em verificarTrial e do job verificarTrialExpirado).
// `assinaturaAtiva: true` sozinho NÃO basta: era o campo que um cliente
// conseguia forjar na criação do documento (item B1).

function paraData(valor) {
  if (!valor) return null
  if (typeof valor.toDate === 'function') return valor.toDate()
  if (valor instanceof Date) return valor
  const d = new Date(valor)
  return Number.isNaN(d.getTime()) ? null : d
}

// Data (YYYY-MM-DD) no fuso de São Paulo, para a contagem de dias úteis
// bater com a do cliente/job, que trabalham no calendário local.
function dataSP(d) {
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

// Dias úteis decorridos entre o início do trial e hoje (SP), contando
// o dia de início se ele for dia útil — mesma regra de verificarTrial:
// no dia em que o trial começa, passados = 0 e restam 5 dias.
function diasUteisTrial(inicio, agora) {
  const cursor = new Date(dataSP(inicio) + 'T12:00:00Z')
  const hoje = new Date(dataSP(agora) + 'T12:00:00Z')
  let passados = 0
  while (cursor < hoje) {
    const dia = cursor.getUTCDay()
    if (dia !== 0 && dia !== 6) passados++
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return passados
}

function planoValido(dados, agora = new Date()) {
  if (!dados || typeof dados !== 'object') return false

  // 1. Cartão: assinatura recorrente autorizada no Mercado Pago.
  if (
    dados.assinaturaAtiva === true &&
    dados.assinaturaStatus === 'ativa' &&
    typeof dados.mpPreapprovalId === 'string' &&
    dados.mpPreapprovalId.length > 0
  ) {
    return true
  }

  // 2. Pix: pago e dentro dos 30 dias a partir da confirmação.
  if (dados.plano === 'pix' && dados.pixStatus === 'pago') {
    const inicio = paraData(dados.assinaturaInicio)
    if (!inicio) return false
    const diffMs = agora.getTime() - inicio.getTime()
    return diffMs >= 0 && diffMs < 30 * 24 * 60 * 60 * 1000
  }

  // Plano marcado como expirado nunca volta a valer pelo trial.
  if (dados.plano === 'expirado' || dados.plano === 'pix_expirado') return false

  // 3. Trial: 5 dias úteis a partir de trialInicio (carimbado no primeiro
  // acesso da criança). Sem trialInicio, vale a data de criação do perfil
  // — o responsável pode gerar as primeiras missões antes de a criança
  // entrar, mas o relógio do trial já está correndo desde o cadastro.
  const trialInicio = paraData(dados.trialInicio) || paraData(dados.criadoEm)
  if (!trialInicio) return false
  if (trialInicio.getTime() > agora.getTime()) return false
  return diasUteisTrial(trialInicio, agora) < 5
}

module.exports = { planoValido, diasUteisTrial }
