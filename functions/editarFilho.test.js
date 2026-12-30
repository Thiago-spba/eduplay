const test = require('node:test')
const assert = require('node:assert/strict')
const { validarEdicaoFilho } = require('./editarFilho')

test('editar filho: nome e série válidos, espaços aparados', () => {
  assert.deepEqual(validarEdicaoFilho({ nome: '  Riel   Silva ', serie: '9ano' }),
    { ok: true, nome: 'Riel Silva', serie: '9ano' })
  assert.equal(validarEdicaoFilho({ nome: "Maria-Clara D'Ávila", serie: '6ano' }).ok, true)
})

test('editar filho: recusa nome vazio/curto/com número e série fora', () => {
  for (const dados of [
    { nome: '', serie: '6ano' }, { nome: 'A', serie: '6ano' },
    { nome: 'Riel2', serie: '6ano' }, { nome: '<b>Riel</b>', serie: '6ano' },
    { nome: 'Riel', serie: '5ano' }, { nome: 'Riel' }, null, {},
  ]) assert.equal(validarEdicaoFilho(dados).ok, false, JSON.stringify(dados))
})
