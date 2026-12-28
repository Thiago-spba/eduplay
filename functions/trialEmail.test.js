// Testes da trava do teste grátis por e-mail e por aparelho.
// Rodar: node --test functions/trialEmail.test.js
const { test } = require('node:test')
const assert = require('node:assert')
const {
  chaveTrialEmail,
  decidirRegistroTrial,
  chaveTrialAparelho,
  decidirRegistrosTrial,
} = require('./trialEmail')
const { planoValido } = require('./plano')

// Segunda-feira 2026-12-21 12:00 em São Paulo (15:00 UTC)
const SEG = new Date('2026-12-21T15:00:00Z')
const dias = (base, n) => new Date(base.getTime() + n * 24 * 60 * 60 * 1000)
const ts = (d) => ({ toDate: () => d })

test('chave do e-mail: aliases óbvios caem na mesma trava', () => {
  const base = chaveTrialEmail('joaosilva@gmail.com')
  assert.strictEqual(chaveTrialEmail('joao.silva+teste@gmail.com'), base)
  assert.strictEqual(chaveTrialEmail('joaosilva@googlemail.com'), base)
  assert.strictEqual(chaveTrialEmail('  JoaoSilva@Gmail.com '), base)
  assert.strictEqual(chaveTrialEmail('maria+teste@escola.com.br'),
    chaveTrialEmail('maria@escola.com.br'))
  assert.notStrictEqual(chaveTrialEmail('outra.pessoa@gmail.com'), base)
  assert.strictEqual(chaveTrialEmail('sem-arroba'), null)
  assert.strictEqual(chaveTrialEmail(null), null)
})

test('e-mail novo, sem registro: teste começa e entra no registro', () => {
  const d = decidirRegistroTrial({ inicioConta: SEG, inicioRegistro: null })
  assert.strictEqual(d.inicioEfetivo.getTime(), SEG.getTime())
  assert.strictEqual(d.gravarRegistro, true)
  assert.strictEqual(d.jaUsouAntes, false)
  // E o plano vale durante os 5 dias úteis.
  assert.strictEqual(planoValido({}, SEG, { trialInicioResponsavel: d.inicioEfetivo }), true)
})

test('só entrar no painel não queima o teste (sem conta e sem registro)', () => {
  const d = decidirRegistroTrial({ inicioConta: null, inicioRegistro: null })
  assert.strictEqual(d.inicioEfetivo, null)
  assert.strictEqual(d.gravarRegistro, false)
})

test('apagou e recadastrou com o mesmo e-mail: relógio não zera', () => {
  // Usou o teste a partir de SEG; 30 dias depois volta com conta nova
  // (criança criada hoje = inicioConta de hoje).
  const volta = dias(SEG, 30)
  const d = decidirRegistroTrial({ inicioConta: volta, inicioRegistro: SEG })
  assert.strictEqual(d.inicioEfetivo.getTime(), SEG.getTime())
  assert.strictEqual(d.jaUsouAntes, true)
  assert.strictEqual(d.gravarRegistro, false)
  // Sem teste novo: plano inválido na volta.
  assert.strictEqual(planoValido({}, volta, { trialInicioResponsavel: d.inicioEfetivo }), false)
})

test('conta antiga sem registro entra com a data que já tinha (backfill)', () => {
  const d = decidirRegistroTrial({ inicioConta: SEG, inicioRegistro: dias(SEG, 2) })
  assert.strictEqual(d.inicioEfetivo.getTime(), SEG.getTime())
  assert.strictEqual(d.gravarRegistro, true)
  assert.strictEqual(d.jaUsouAntes, false)
})

test('assinante antigo volta sem teste novo, mas assina normalmente', () => {
  const volta = dias(SEG, 90)
  const d = decidirRegistrosTrial({
    inicioConta: volta, inicioEmail: SEG, inicioAparelho: null, marcaAparelhoEm: null,
  })
  assert.strictEqual(d.jaUsouNesteEmail, true)
  // Sem pagar: sem acesso pelo teste.
  assert.strictEqual(planoValido({}, volta, { trialInicioResponsavel: d.inicioEfetivo }), false)
  // Pagando Pix ou cartão: acesso normal, a trava não pune quem volta.
  const pix = { plano: 'pix', pixStatus: 'pago', assinaturaInicio: ts(volta) }
  assert.strictEqual(planoValido(pix, volta, { trialInicioResponsavel: d.inicioEfetivo }), true)
  const cartao = { assinaturaAtiva: true, assinaturaStatus: 'ativa' }
  assert.strictEqual(planoValido(cartao, volta, { trialInicioResponsavel: d.inicioEfetivo }), true)
})

test('chave do aparelho: identificador válido vira hash, lixo não', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000'
  assert.match(chaveTrialAparelho(id), /^[0-9a-f]{64}$/)
  assert.strictEqual(chaveTrialAparelho(id), chaveTrialAparelho(id))
  assert.strictEqual(chaveTrialAparelho('curto'), null)
  assert.strictEqual(chaveTrialAparelho('tem espaço e /barra/ aqui'), null)
  assert.strictEqual(chaveTrialAparelho(null), null)
})

test('aparelho marcado + e-mail novo: sem teste novo neste aparelho', () => {
  const volta = dias(SEG, 30)
  const d = decidirRegistrosTrial({
    inicioConta: volta, // criança criada hoje com outro e-mail
    inicioEmail: null,
    inicioAparelho: SEG,
    marcaAparelhoEm: SEG,
  })
  assert.strictEqual(d.inicioEfetivo.getTime(), SEG.getTime())
  assert.strictEqual(d.jaUsouNesteAparelho, true)
  assert.strictEqual(planoValido({}, volta, { trialInicioResponsavel: d.inicioEfetivo }), false)
  // Mas assinar continua possível no mesmo aparelho.
  const pix = { plano: 'pix', pixStatus: 'pago', assinaturaInicio: ts(volta) }
  assert.strictEqual(planoValido(pix, volta, { trialInicioResponsavel: d.inicioEfetivo }), true)
})

test('aparelho compartilhado não envenena o e-mail de quem foi bloqueado', () => {
  // Mãe cadastra no celular onde o pai já testou: bloqueada aqui,
  // mas o e-mail dela NÃO entra no registro — no aparelho dela, o
  // teste dela continua existindo.
  const volta = dias(SEG, 30)
  const d = decidirRegistrosTrial({
    inicioConta: volta, inicioEmail: null, inicioAparelho: SEG, marcaAparelhoEm: SEG,
  })
  assert.strictEqual(d.gravarEmail, false)
  const noAparelhoDela = decidirRegistrosTrial({
    inicioConta: volta, inicioEmail: null, inicioAparelho: null, marcaAparelhoEm: null,
  })
  assert.strictEqual(noAparelhoDela.inicioEfetivo.getTime(), volta.getTime())
  assert.strictEqual(noAparelhoDela.gravarEmail, true)
  assert.strictEqual(planoValido({}, volta, { trialInicioResponsavel: volta }), true)
})

test('aparelho limpo + e-mail novo: teste concedido e registros criados', () => {
  const d = decidirRegistrosTrial({
    inicioConta: SEG, inicioEmail: null, inicioAparelho: null, marcaAparelhoEm: null,
  })
  assert.strictEqual(d.inicioEfetivo.getTime(), SEG.getTime())
  assert.strictEqual(d.gravarEmail, true)
  assert.strictEqual(d.gravarAparelho, true)
  assert.strictEqual(d.jaUsouNesteEmail, false)
  assert.strictEqual(d.jaUsouNesteAparelho, false)
})

test('marca local confirmada entra no registro do aparelho', () => {
  // Teste usado antes desta trava existir: só a marca local sabe.
  const volta = dias(SEG, 30)
  const d = decidirRegistrosTrial({
    inicioConta: volta, inicioEmail: null, inicioAparelho: null, marcaAparelhoEm: SEG,
  })
  assert.strictEqual(d.jaUsouNesteAparelho, true)
  assert.strictEqual(d.gravarAparelho, true)
  assert.strictEqual(d.inicioParaAparelho.getTime(), SEG.getTime())
})
