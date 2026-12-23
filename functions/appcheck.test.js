const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { exigirAppCheck } = require('./appcheck')

test('App Check desligado por padrao, sem exigir valor no deploy', () => {
  assert.equal(exigirAppCheck({}), false)
  assert.equal(exigirAppCheck({ EXIGIR_APP_CHECK: 'false' }), false)
  assert.equal(exigirAppCheck({ EXIGIR_APP_CHECK: 'qualquer' }), false)
  assert.equal(exigirAppCheck({ EXIGIR_APP_CHECK: 'true' }), true)
})

test('index.js nao declara parametro novo que quebre o deploy nao-interativo', () => {
  const fonte = fs.readFileSync(path.join(__dirname, 'index.js'), 'utf8')
  assert.equal(/define(Boolean|String|Int|Float|List)\(/.test(fonte), false)
  // Os segredos continuam como estavam (ja existem no Secret Manager).
  for (const segredo of ['ANTHROPIC_API_KEY', 'GOOGLE_TTS_KEY', 'MP_ACCESS_TOKEN', 'MP_PUBLIC_KEY', 'MP_WEBHOOK_SECRET']) {
    assert.ok(fonte.includes(`defineSecret('${segredo}')`), segredo)
  }
})
