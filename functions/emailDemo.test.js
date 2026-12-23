// Testes da validação de e-mail da demonstração nova.
// Rodar: node --test functions/emailDemo.test.js
const { test } = require('node:test')
const assert = require('node:assert')
const {
  normalizarEmail,
  emailCanonico,
  dominioDescartavel,
  validarEmailDemo,
  estruturaVerificacaoEmailFutura,
} = require('./emailDemo')

const mxOk = async () => [{ exchange: 'mx.exemplo.com.br', priority: 10 }]
const mxVazio = async () => []

test('formato: aceita e-mail comum e barra os quebrados', () => {
  assert.strictEqual(normalizarEmail('  Pessoa@Exemplo.com.br '), 'pessoa@exemplo.com.br')
  for (const ruim of ['', 'sem-arroba', 'a@@b.com', '.a@b.com', 'a..b@c.com', 'a@b', 'a@b.c', 'a b@c.com', 'a@-b.com']) {
    assert.strictEqual(normalizarEmail(ruim), null, ruim)
  }
})

test('aliases óbvios caem na mesma chave de 1 por e-mail', () => {
  assert.strictEqual(emailCanonico('joao.silva+demo@gmail.com'), 'joaosilva@gmail.com')
  assert.strictEqual(emailCanonico('joaosilva@googlemail.com'), 'joaosilva@gmail.com')
  assert.strictEqual(emailCanonico('maria+teste@escola.com.br'), 'maria@escola.com.br')
})

test('domínio descartável é barrado, inclusive subdomínio', async () => {
  assert.strictEqual(dominioDescartavel('mailinator.com'), true)
  assert.strictEqual(dominioDescartavel('x.mailinator.com'), true)
  assert.strictEqual(dominioDescartavel('gmail.com'), false)
  const r = await validarEmailDemo('alguem@yopmail.com', { resolverMx: mxOk })
  assert.deepStrictEqual(r.ok, false)
  assert.strictEqual(r.codigo, 'EMAIL_DESCARTAVEL')
})

test('domínio precisa declarar MX para receber e-mail', async () => {
  const bom = await validarEmailDemo('responsavel@escola.com.br', { resolverMx: mxOk })
  assert.strictEqual(bom.ok, true)
  assert.strictEqual(bom.email, 'responsavel@escola.com.br')
  assert.ok(bom.hash)

  const semMx = await validarEmailDemo('responsavel@sem-caixa.com.br', { resolverMx: mxVazio })
  assert.strictEqual(semMx.ok, false)
  assert.strictEqual(semMx.codigo, 'EMAIL_SEM_MX')

  const nx = await validarEmailDemo('responsavel@nao-existe.com.br', {
    resolverMx: async () => { const e = new Error('nx'); e.code = 'ENOTFOUND'; throw e },
  })
  assert.strictEqual(nx.codigo, 'EMAIL_SEM_MX')
})

test('falha temporária de DNS não libera nem condena o e-mail', async () => {
  await assert.rejects(
    validarEmailDemo('responsavel@escola.com.br', {
      resolverMx: async () => { const e = new Error('timeout'); e.code = 'ETIMEOUT'; throw e },
    }),
    /EMAIL_DNS_INDISPONIVEL/,
  )
})

test('estrutura futura do código fica preparada e inativa', () => {
  const v = estruturaVerificacaoEmailFutura()
  assert.strictEqual(v.status, 'nao_iniciada')
  assert.strictEqual(v.metodo, 'codigo_email')
  assert.strictEqual(v.codigoHash, null)
  assert.strictEqual(v.verificadoEm, null)
})
