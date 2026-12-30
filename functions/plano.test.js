const { test } = require('node:test')
const assert = require('node:assert')
const { planoValido } = require('./plano')

// Segunda-feira 2026-12-21 12:00 em São Paulo (15:00 UTC)
const SEG = new Date('2026-12-21T15:00:00Z')
const ts = (d) => ({ toDate: () => d })
const dias = (base, n) => new Date(base.getTime() + n * 24 * 60 * 60 * 1000)

test('pix_expirado nunca é válido', () => {
  assert.equal(planoValido({ plano: 'pix_expirado', assinaturaAtiva: false }, SEG), false)
  assert.equal(planoValido({ plano: 'expirado', trialInicio: ts(SEG) }, SEG), false)
})

test('assinaturaAtiva sozinha (forjável) não basta', () => {
  assert.equal(planoValido({ assinaturaAtiva: true }, SEG), false)
  assert.equal(planoValido({}, SEG), false)
  assert.equal(planoValido(null, SEG), false)
})

test('cartão ativo é válido sem ID no doc da criança (IDs fora dela)', () => {
  const dados = {
    assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'expirado',
  }
  assert.equal(planoValido(dados, SEG), true)
  assert.equal(planoValido({ ...dados, assinaturaStatus: 'cancelled' }, SEG), false)
})

test('pix pago vale por 30 dias e depois não', () => {
  const dados = { plano: 'pix', pixStatus: 'pago', assinaturaAtiva: true, assinaturaInicio: ts(SEG) }
  assert.equal(planoValido(dados, dias(SEG, 29)), true)
  assert.equal(planoValido(dados, dias(SEG, 31)), false)
  assert.equal(planoValido({ ...dados, pixStatus: 'pendente' }, SEG), false)
})

test('trial: 5 dias úteis a partir do início (seg a sex)', () => {
  const dados = { trialInicio: ts(SEG) } // segunda
  assert.equal(planoValido(dados, SEG), true)               // seg (dia 1)
  assert.equal(planoValido(dados, dias(SEG, 4)), true)      // sex (dia 5)
  assert.equal(planoValido(dados, dias(SEG, 5)), false)     // sáb: 5 dias úteis já passaram
  assert.equal(planoValido(dados, dias(SEG, 7)), false)     // seg seguinte: acabou
})

test('trial sem trialInicio conta da criação do perfil', () => {
  assert.equal(planoValido({ criadoEm: ts(SEG) }, dias(SEG, 2)), true)
  assert.equal(planoValido({ criadoEm: ts(dias(SEG, -30)) }, SEG), false)
})

test('cancelamento/reembolso não ressuscita pelo trial', () => {
  assert.equal(planoValido({ assinaturaStatus: 'cancelled', trialInicio: ts(SEG) }, SEG), false)
  assert.equal(planoValido({ pixStatus: 'refunded', trialInicio: ts(SEG) }, SEG), false)
  // mas Pix vigente sobrevive ao cancelamento do cartão e vice-versa
  const pix = { plano: 'pix', pixStatus: 'pago', assinaturaInicio: ts(SEG), assinaturaStatus: 'cancelled' }
  assert.equal(planoValido(pix, SEG), true)
  const cartao = { assinaturaAtiva: true, assinaturaStatus: 'ativa', pixStatus: 'refunded' }
  assert.equal(planoValido(cartao, SEG), true)
})

test('pix anual vale 365 dias', () => {
  const dados = { plano: 'pix', pixStatus: 'pago', assinaturaAtiva: true, assinaturaInicio: ts(SEG), pixDuracaoDias: 365 }
  assert.equal(planoValido(dados, dias(SEG, 364)), true)
  assert.equal(planoValido(dados, dias(SEG, 366)), false)
})

test('trial é do responsável: criança nova não renova os 5 dias', () => {
  // Responsável começou há 30 dias; criança criada hoje não ganha trial novo.
  const criancaNova = { criadoEm: ts(SEG), trialInicio: ts(SEG) }
  assert.equal(planoValido(criancaNova, SEG, { trialInicioResponsavel: ts(dias(SEG, -30)) }), false)
  // Espelho no documento da criança vale igual.
  assert.equal(planoValido({ ...criancaNova, trialInicioResponsavel: ts(dias(SEG, -30)) }, SEG), false)
  // Responsável dentro dos 5 dias: criança nova entra no mesmo trial.
  assert.equal(planoValido(criancaNova, SEG, { trialInicioResponsavel: ts(dias(SEG, -2)) }), true)
})

test('cartão cancelado vale até o fim do período pago, depois bloqueia', () => {
  const dados = {
    assinaturaStatus: 'cancelled', assinaturaAtiva: true, plano: 'assinatura',
    acessoAte: ts(dias(SEG, 10)), trialInicio: ts(dias(SEG, -60)),
  }
  assert.equal(planoValido(dados, dias(SEG, 9)), true)
  assert.equal(planoValido(dados, dias(SEG, 10)), false)
  assert.equal(planoValido(dados, dias(SEG, 11)), false)
  // Sem acessoAte (cancelamento antigo), bloqueia como antes.
  assert.equal(planoValido({ ...dados, acessoAte: undefined }, SEG), false)
})

test('cartão agendado: Pix vale até a primeira cobrança; depois o cartão assume', () => {
  const inicio = dias(SEG, 5)
  const dados = {
    plano: 'pix', pixStatus: 'pago', assinaturaAtiva: true,
    assinaturaInicio: ts(dias(SEG, -25)), pixExpiraEm: ts(inicio),
    assinaturaStatus: 'agendada', primeiraCobrancaCartaoEm: ts(inicio),
  }
  assert.equal(planoValido(dados, SEG), true)
  assert.equal(planoValido(dados, dias(SEG, 4)), true)
  // No instante da virada, sem buraco.
  assert.equal(planoValido({ ...dados, assinaturaAtiva: false }, inicio), true)
  assert.equal(planoValido({ ...dados, assinaturaAtiva: false }, dias(SEG, 6)), true)
  // Agendado durante o trial: dias grátis continuam até a cobrança.
  const semPix = { ...dados, plano: 'assinatura_agendada', pixStatus: undefined, trialInicio: ts(SEG) }
  assert.equal(planoValido(semPix, SEG), true)
  // Trial já vencido não ressuscita pelo agendamento.
  assert.equal(planoValido({ ...semPix, trialInicio: ts(dias(SEG, -30)) }, SEG), false)
})

test('pix empilhado vale até a expiração gravada, além de 30 dias do início', () => {
  const dados = {
    plano: 'pix', pixStatus: 'pago', assinaturaAtiva: true,
    assinaturaInicio: ts(dias(SEG, -25)), pixDuracaoDias: 60,
    pixExpiraEm: ts(dias(SEG, 35)),
  }
  assert.equal(planoValido(dados, dias(SEG, 34)), true)
  assert.equal(planoValido(dados, dias(SEG, 36)), false)
})

test('cartão agendado preserva ponte paga; cobrança recusada vencida bloqueia', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  assert.equal(planoValido({ assinaturaStatus: 'agendada', primeiraCobrancaCartaoEm: new Date('2027-01-10T12:00:00Z'), acessoAte: new Date('2027-01-10T12:00:00Z') }, agora), true)
  assert.equal(planoValido({ assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura', cartaoCobrancaStatus: 'recusada', cartaoPeriodoPagoAte: new Date('2026-12-27T12:00:00Z') }, agora), false)
  assert.equal(planoValido({ assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura' }, agora), true) // legado sem campo
})
test('cartão pago vencido sem webhook só tem 3 dias de carência', () => {
  const agora = new Date('2026-12-28T12:00:00Z')
  const dados = { assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura', cartaoCobrancaStatus: 'paga', cartaoPeriodoPagoAte: new Date('2026-12-27T12:00:00Z') }
  assert.equal(planoValido(dados, agora), true)
  assert.equal(planoValido(dados, new Date('2027-01-01T12:00:00Z')), false)
})

test('ponte acessoAte futura (espelho do irmão) vale; vencida/reembolsada não', () => {
  assert.equal(planoValido({ acessoAte: ts(dias(SEG, 30)) }, SEG), true)
  assert.equal(planoValido({ acessoAte: ts(dias(SEG, -1)) }, SEG), false)
  assert.equal(planoValido({ acessoAte: ts(dias(SEG, 30)), pixStatus: 'refunded' }, SEG), false)
})
