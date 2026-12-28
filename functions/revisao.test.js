const { test } = require('node:test')
const assert = require('node:assert/strict')
const { ehAdminToken, montarItemFila, itemParaTela } = require('./revisao')

test('admin exige e-mail do Thiago verificado', () => {
  assert.equal(ehAdminToken({ email: 'thiago.rpba@gmail.com', email_verified: true }), true)
  assert.equal(ehAdminToken({ email: 'thiago.rpba@gmail.com', email_verified: false }), false)
  assert.equal(ehAdminToken({ email: 'outra@gmail.com', email_verified: true }), false)
  assert.equal(ehAdminToken(null), false)
})

test('item da fila guarda motivos/quiz e a tela nunca recebe o código da criança', () => {
  const item = montarItemFila({
    codigoAcesso: 'SEGREDO-DA-CRIANCA',
    missaoId: 'm1',
    criancaNome: 'Onze',
    serie: '6ano',
    disciplina: 'matematica',
    bimestre: '4bimestre',
    origem: 'automatica',
    missao: {
      titulo: 'Simetria',
      resumo: 'texto',
      revisaoPendente: { motivos: ['quiz[0]: duas respostas defensáveis'], em: '2026-12-23T12:00:00Z' },
      atividades: {
        quiz: [{ pergunta: 'Qual?', opcoes: ['A', 'B'], correta: 0, respostaCorreta: 'A', explicacao: 'porque sim' }],
        extra: { tipo: 'erro', passos: ['1', '2'] },
      },
    },
  })
  assert.equal(item.status, 'pendente')
  assert.deepEqual(item.motivos, ['quiz[0]: duas respostas defensáveis'])
  assert.equal(item.quiz[0].pergunta, 'Qual?')
  const tela = itemParaTela('abc', item)
  assert.equal('codigoAcesso' in tela, false)
  assert.equal(JSON.stringify(tela).includes('SEGREDO'), false)
  assert.equal(tela.criancaNome, 'Onze')
})

test('extra grande não quebra o item da fila (snapshot com teto por campo)', () => {
  const { montarItemFila: montar } = require('./revisao')
  const item = montar({
    codigoAcesso: 'X',
    missao: {
      revisaoPendente: { motivos: ['m'] },
      atividades: {
        extra: {
          tipo: 'pares',
          pares: Array.from({ length: 4 }, () => ({ conceito: 'c'.repeat(3000), explicacao: 'e'.repeat(3000) })),
        },
      },
    },
  })
  assert.equal(item.extra.pares.length, 4)
  assert.ok(item.extra.pares[0].conceito.length <= 300)
})

test('id da fila é determinístico por criança + missão (sem duplicar no backfill)', () => {
  const { idFilaRevisao } = require('./revisao')
  assert.equal(idFilaRevisao('crianca1', 'missao1'), idFilaRevisao('crianca1', 'missao1'))
  assert.notEqual(idFilaRevisao('crianca1', 'missao1'), idFilaRevisao('crianca1', 'missao2'))
  assert.equal(idFilaRevisao('crianca1', 'missao1').length, 40)
})
