// Lógica positiva de plano válido (auditoria 22/12/2026, item B2).
// Antes: qualquer `plano !== 'expirado'` era válido — inclusive
// 'pix_expirado' e plano ausente, ou seja, acesso eterno sem pagar.
// Agora só é válido quem prova uma destas três coisas:
//   1. assinatura de cartão ativa (webhook grava assinaturaAtiva +
//      assinaturaStatus 'ativa'; o mpPreapprovalId NÃO fica mais no
//      documento da criança — vai para o doc do responsável/registros
//      do servidor, pois o código da criança lê esse documento);
//   2. Pix pago dentro dos 30 dias (plano 'pix', pixStatus 'pago',
//      assinaturaInicio recente);
//   3. trial de 5 dias úteis a partir de trialInicio (mesma contagem
//      do cliente em verificarTrial e do job verificarTrialExpirado).
// `assinaturaAtiva: true` sozinho NÃO basta: era o campo que um cliente
// conseguia forjar na criação do documento (item B1). Os campos de plano
// (assinaturaAtiva/assinaturaStatus/plano/pixStatus) são escritos só
// pelo servidor (rules bloqueiam o cliente); IDs de pagamento e PIN
// saíram do documento da criança, então o plano não pode depender deles.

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

// Cartão ativo: só campos de plano da criança (IDs ficam fora dela).
function cartaoAtivo(dados) {
  return !!dados && dados.assinaturaAtiva === true && dados.assinaturaStatus === 'ativa'
}

// Cancelamento do cartão NÃO bloqueia na hora: o acesso continua até
// o fim do período já pago (acessoAte, gravado pelo webhook a partir
// da próxima cobrança do Mercado Pago) e só então bloqueia. Sem nova
// cobrança. Reembolso/chargeback é outra história: bloqueia na hora
// (pixStatus refunded/charged_back, sem acessoAte de cartão válido).
function cartaoCanceladoComAcesso(dados, agora = new Date()) {
  if (!dados || !['cancelled', 'paused'].includes(dados.assinaturaStatus)) return false
  const ate = paraData(dados.acessoAte)
  return !!ate && agora.getTime() < ate.getTime()
}

// Pix pago e dentro do período comprado: mensal = 30 dias, anual =
// 365 dias (pixDuracaoDias/pixExpiraEm gravados pelo webhook conforme
// o valor pago; registros antigos sem esses campos = 30 dias).
function pixValido(dados, agora = new Date()) {
  if (!dados || dados.plano !== 'pix' || dados.pixStatus !== 'pago') return false
  const inicio = paraData(dados.assinaturaInicio)
  if (!inicio) return false
  const expira = paraData(dados.pixExpiraEm)
  if (expira) return agora.getTime() >= inicio.getTime() && agora.getTime() < expira.getTime()
  const dias = dados.pixDuracaoDias === 365 ? 365 : 30
  const diffMs = agora.getTime() - inicio.getTime()
  return diffMs >= 0 && diffMs < dias * 24 * 60 * 60 * 1000
}

// Trial é do RESPONSÁVEL, não da criança: criar uma criança nova não
// renova os 5 dias. Quem chama passa o início gravado no documento do
// responsável (trialInicioResponsavel); sem ele, vale o da criança
// (famílias antigas, antes da sincronização).
function planoValido(dados, agora = new Date(), opcoes = {}) {
  if (!dados || typeof dados !== 'object') return false

  // 1. Cartão: assinatura recorrente autorizada no Mercado Pago.
  if (cartaoAtivo(dados)) return true
  // 1b. Cartão cancelado/pausado, mas dentro do período já pago.
  if (cartaoCanceladoComAcesso(dados, agora)) return true

  // 2. Pix: pago e dentro dos 30 dias a partir da confirmação.
  if (pixValido(dados, agora)) return true
  // Pix marcado como pago mas vencido não volta a valer pelo trial.
  if (dados.plano === 'pix' && dados.pixStatus === 'pago') return false

  // Plano marcado como expirado nunca volta a valer pelo trial.
  if (dados.plano === 'expirado' || dados.plano === 'pix_expirado') return false
  // Cancelamento/reembolso registrado também não ressuscita pelo trial.
  if (['cancelled', 'paused'].includes(dados.assinaturaStatus)) return false
  if (['refunded', 'charged_back'].includes(dados.pixStatus)) return false

  // 3. Trial: 5 dias úteis a partir de trialInicio (carimbado no primeiro
  // acesso da criança). Sem trialInicio, vale a data de criação do perfil
  // — o responsável pode gerar as primeiras missões antes de a criança
  // entrar, mas o relógio do trial já está correndo desde o cadastro.
  const trialInicio = paraData(opcoes.trialInicioResponsavel) ||
    paraData(dados.trialInicioResponsavel) ||
    paraData(dados.trialInicio) || paraData(dados.criadoEm)
  if (!trialInicio) return false
  if (trialInicio.getTime() > agora.getTime()) return false
  return diasUteisTrial(trialInicio, agora) < 5
}

module.exports = { planoValido, diasUteisTrial, cartaoAtivo, cartaoCanceladoComAcesso, pixValido }
