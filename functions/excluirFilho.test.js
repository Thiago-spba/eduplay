const test = require('node:test')
const assert = require('node:assert/strict')
const { validarExclusaoFilho } = require('./excluirFilho')

const valido = {
  motivo: 'criado_por_engano',
  motivoTexto: 'Criei este perfil só para testar e não vou usar.',
  nomeDigitado: 'riel',
  entendeuApagaTudo: true,
}

test('excluir filho: questionário completo passa', () => {
  assert.deepEqual(validarExclusaoFilho(valido, 'Riel'), { ok: true })
})

test('excluir filho: obstáculos barram atalho', () => {
  assert.equal(validarExclusaoFilho({ ...valido, motivo: '' }, 'Riel').codigo, 'MOTIVO_INVALIDO')
  assert.equal(validarExclusaoFilho({ ...valido, motivoTexto: 'não quero' }, 'Riel').codigo, 'MOTIVO_TEXTO_CURTO')
  assert.equal(validarExclusaoFilho({ ...valido, nomeDigitado: 'Onze' }, 'Riel').codigo, 'NOME_NAO_CONFERE')
  assert.equal(validarExclusaoFilho({ ...valido, entendeuApagaTudo: false }, 'Riel').codigo, 'SEM_CONFIRMACAO')
})
