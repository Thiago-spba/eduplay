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

// Fim do trial (instante em que os 5 dias úteis já passaram), para
// pagamento feito durante o teste começar depois dele, sem sobrepor.
function fimTrial(inicio) {
  const ini = paraData(inicio)
  if (!ini) return null
  const cursor = new Date(ini)
  for (let i = 0; i < 21 && diasUteisTrial(ini, cursor) < 5; i++) {
    cursor.setTime(cursor.getTime() + 24 * 60 * 60 * 1000)
  }
  return cursor
}
function fimTrialDaCrianca(dados, agora = new Date()) {
  const inicio = paraData(dados?.trialInicioResponsavel) ||
    paraData(dados?.trialInicio) || paraData(dados?.criadoEm)
  if (!inicio || inicio.getTime() > agora.getTime()) return null
  const fim = fimTrial(inicio)
  return fim && fim.getTime() > agora.getTime() ? fim : null
}

// Início do cartão: para assinatura agendada (primeira cobrança só
// quando o Pix acabar), é a data futura gravada pelo webhook.
function inicioCartao(dados) {
  return paraData(dados?.primeiraCobrancaCartaoEm) ||
    paraData(dados?.assinaturaCartaoInicio)
}

// Cartão agendado: autorizado, mas a primeira cobrança ainda não
// chegou. Quem libera o acesso até lá é o Pix já pago — nunca os
// dois cobrando pelo mesmo período.
function cartaoAgendado(dados, agora = new Date()) {
  if (!dados || dados.assinaturaStatus !== 'agendada') return false
  const inicio = inicioCartao(dados)
  return !!inicio && inicio.getTime() > agora.getTime()
}

// Cartão ativo: só campos de plano da criança (IDs ficam fora dela).
// Agendada cujo início já chegou conta como ativa mesmo antes de o
// job diário trocar o status — sem buraco entre o fim do Pix e o
// começo do cartão.
function cartaoAtivo(dados, agora = new Date()) {
  if (!dados) return false
  const pagoAte = paraData(dados.cartaoPeriodoPagoAte)
  const cobrancaRuim = ['recusada', 'reembolsada', 'chargeback', 'mediacao']
    .includes(dados.cartaoCobrancaStatus)
  if (dados.assinaturaAtiva === true && dados.assinaturaStatus === 'ativa') {
    // Registros novos têm período pago/carência explícitos: assinatura
    // autorizada não é prova eterna de cobrança paga. Registros antigos
    // sem o campo continuam valendo até um evento financeiro chegar.
    if (pagoAte && pagoAte.getTime() <= agora.getTime()) {
      // Período pago vencido sem webhook não libera para sempre: só a
      // carência de 3 dias depois do fim, enquanto a reconciliação
      // confere a cobrança no Mercado Pago.
      const limite = dados.cartaoCobrancaStatus === 'paga'
        ? pagoAte.getTime() + 3 * 86400000 : pagoAte.getTime()
      if (agora.getTime() > limite) return false
      if (cobrancaRuim) return false
    }
    if (cobrancaRuim && !pagoAte) return false
    return true
  }
  if (dados.assinaturaStatus !== 'agendada') return false
  const inicio = inicioCartao(dados)
  if (!inicio || inicio.getTime() > agora.getTime()) return false
  if (pagoAte && pagoAte.getTime() <= agora.getTime()) {
    const limite = dados.cartaoCobrancaStatus === 'paga'
      ? pagoAte.getTime() + 3 * 86400000 : pagoAte.getTime()
    if (agora.getTime() > limite || cobrancaRuim) return false
  }
  if (cobrancaRuim && !pagoAte) return false
  return true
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

// Expiração real do Pix. pixExpiraEm manda (renovação antecipada
// empilha: expiração nova = expiração anterior + período comprado);
// registros antigos sem esse campo derivam do início + duração.
function expiracaoPix(dados) {
  if (!dados) return null
  const expira = paraData(dados.pixExpiraEm)
  if (expira) return expira
  const inicio = paraData(dados.assinaturaInicio)
  if (!inicio) return null
  const dias = Number(dados.pixDuracaoDias) > 0
    ? Number(dados.pixDuracaoDias) : 30
  return new Date(inicio.getTime() + dias * 24 * 60 * 60 * 1000)
}

function pixValido(dados, agora = new Date()) {
  if (!dados || dados.plano !== 'pix' || dados.pixStatus !== 'pago') return false
  const inicio = paraData(dados.assinaturaInicio)
  if (!inicio) return false
  const expira = expiracaoPix(dados)
  return !!expira &&
    agora.getTime() >= inicio.getTime() && agora.getTime() < expira.getTime()
}

// Trial é do RESPONSÁVEL, não da criança: criar uma criança nova não
// renova os 5 dias. Quem chama passa o início gravado no documento do
// responsável (trialInicioResponsavel); sem ele, vale o da criança
// (famílias antigas, antes da sincronização).
function planoValido(dados, agora = new Date(), opcoes = {}) {
  if (!dados || typeof dados !== 'object') return false
  // Perfil guardado/inativo nunca acessa, nem pelo restante do trial.
  if (dados.status === 'inativo') return false

  // 1. Cartão: assinatura recorrente autorizada no Mercado Pago.
  if (cartaoAtivo(dados, agora)) return true
  // 1b. Cartão cancelado/pausado, mas dentro do período já pago.
  if (cartaoCanceladoComAcesso(dados, agora)) return true

  // 2. Pix: pago e dentro do período comprado (com empilhamento).
  if (pixValido(dados, agora)) return true
  // 2b. Ponte de período já pago (acessoAte, só o servidor grava —
  // rules bloqueiam o cliente): liberação manual/período pago
  // espelhado do irmão para a criança nova vale até essa data.
  // Sem isto, camposPlanoFamilia espelhava acessoAte mas gerarMissao
  // recusava a criança nova (caso Riel, 30/12/2026). Reembolso/
  // chargeback não ressuscita pela ponte.
  if (!['refunded', 'charged_back', 'in_mediation'].includes(dados.pixStatus) &&
      !['recusada', 'reembolsada', 'chargeback', 'mediacao'].includes(dados.cartaoCobrancaStatus)) {
    const ponte = paraData(dados.acessoAte)
    if (ponte && ponte.getTime() > agora.getTime()) return true
  }
  // Pix comprado durante o trial pode começar só no fim do trial:
  // antes disso quem libera é o próprio trial, sem sobreposição.
  const pixFuturo = dados.plano === 'pix' && dados.pixStatus === 'pago' &&
    paraData(dados.assinaturaInicio)?.getTime() > agora.getTime()
  // Pix marcado como pago mas vencido não volta a valer pelo trial.
  if (dados.plano === 'pix' && dados.pixStatus === 'pago' && !pixFuturo) return false

  // Cartão agendado ainda não libera sozinho (e não ressuscita trial):
  // até a primeira cobrança, quem vale é o Pix conferido acima — ou um
  // período anterior já pago que a agendada não pode apagar.
  if (dados.assinaturaStatus === 'agendada') {
    const ponte = paraData(dados.acessoAte)
    if (ponte && ponte.getTime() > agora.getTime()) return true
    // Cartão cadastrado durante o teste: a primeira cobrança é depois
    // do trial, e os dias grátis continuam valendo até lá. Trial já
    // vencido não ressuscita.
    const trialInicio = paraData(opcoes.trialInicioResponsavel) ||
      paraData(dados.trialInicioResponsavel) ||
      paraData(dados.trialInicio) || paraData(dados.criadoEm)
    return !!trialInicio && trialInicio.getTime() <= agora.getTime() &&
      diasUteisTrial(trialInicio, agora) < 5
  }

  // Plano marcado como expirado nunca volta a valer pelo trial.
  if (dados.plano === 'expirado' || dados.plano === 'pix_expirado') return false
  // Cancelamento/reembolso registrado também não ressuscita pelo trial.
  if (['cancelled', 'paused'].includes(dados.assinaturaStatus)) return false
  if (['refunded', 'charged_back', 'in_mediation'].includes(dados.pixStatus)) return false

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

// Período efetivamente pago vigente, sem contar trial nem cartão
// apenas agendado. Usado para reativar perfil guardado.
function planoPagoValido(dados, agora = new Date()) {
  if (!dados || dados.status === 'inativo') return false
  if (cartaoAtivo(dados, agora) || cartaoCanceladoComAcesso(dados, agora)) return true
  if (pixValido(dados, agora)) return true
  if (['refunded', 'charged_back', 'in_mediation'].includes(dados.pixStatus)) return false
  if (['reembolsada', 'chargeback', 'mediacao'].includes(dados.cartaoCobrancaStatus)) return false
  const ponte = paraData(dados.acessoAte)
  return !!ponte && ponte.getTime() > agora.getTime() &&
    dados.assinaturaStatus !== 'agendada'
}

module.exports = { planoValido, planoPagoValido, diasUteisTrial, fimTrial, fimTrialDaCrianca, paraData, inicioCartao, cartaoAtivo, cartaoAgendado, cartaoCanceladoComAcesso, expiracaoPix, pixValido }
