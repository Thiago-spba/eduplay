const test = require('node:test')
const assert = require('node:assert/strict')
const {
  resumirFamilia, resumirInteressado, filtrarFamilias, validarMensagemManual,
  podeReceberMensagemManual, chaveLimiteMensagem, validarSolicitacaoFinanceira, validarPedidoFinanceiroResponsavel,
  registroAuditoria, CARDS_MENSAGEM_MANUAL, contagensFamilias,
} = require('./adminFamilias')

const AGORA = new Date('2026-12-28T15:00:00-03:00') // segunda
const ts = (d) => ({ toDate: () => new Date(d) })

test('família em teste: resumo claro sem código/token e dia do trial', () => {
  const f = resumirFamilia({
    uid: 'uid1',
    responsavel: { nomeResponsavel: 'Maria', email: 'MARIA@exemplo.com', status: 'ativo', trialInicio: ts('2026-12-28T09:00:00-03:00'), pushTokens: ['x'.repeat(30)] },
    criancas: [{ id: 'CODIGO-SECRETO', parentId: 'uid1', nome: 'Ana', serie: '7ano', serieAno: 2026, status: 'ativo', criadoEm: ts('2026-12-28T09:00:00-03:00') }],
    progressos: { 'CODIGO-SECRETO': { missoesFeitas: 4, historicoPercentuais: [80, 100], diasAtivos: ['2026-12-28'], diasSeguidos: 1, ultimoAcesso: ts('2026-12-28T10:00:00-03:00') } },
    agora: AGORA,
  })
  assert.equal(f.categoria, 'teste')
  assert.equal(f.plano.trial.diaAtual, 1)
  assert.equal(f.desenvolvimento.media, 90)
  assert.equal(f.pushAtivado, true)
  assert.equal(JSON.stringify(f).includes('CODIGO-SECRETO'), false)
  assert.equal(JSON.stringify(f).includes('x'.repeat(30)), false)
})

test('pagante Pix e filtros/busca', () => {
  const pagante = resumirFamilia({
    uid: 'uid2',
    responsavel: { nomeResponsavel: 'João', email: 'joao@exemplo.com', status: 'ativo', trialInicio: ts('2026-11-01T09:00:00-03:00') },
    criancas: [{ id: 'c2', nome: 'Pedro', serie: '8ano', serieAno: 2026, status: 'ativo', plano: 'pix', pixStatus: 'pago', assinaturaInicio: ts('2026-12-20T09:00:00-03:00'), pixExpiraEm: ts('2027-01-19T09:00:00-03:00') }],
    agora: AGORA,
  })
  const interessado = resumirInteressado('h1', { email: 'lead@exemplo.com', serie: '9ano', bimestre: '4bimestre', disciplina: 'geografia', consentimentoNovidades: true, criadoEm: ts('2026-12-23T09:00:00-03:00') })
  assert.equal(pagante.categoria, 'pagantes')
  assert.equal(pagante.plano.metodo, 'pix')
  assert.equal(filtrarFamilias([pagante, interessado], { filtro: 'interessados' }).length, 1)
  assert.equal(filtrarFamilias([pagante, interessado], { busca: 'pedro' })[0].id, 'uid2')
})

test('mensagem manual valida card/texto e consentimento', () => {
  assert.equal(CARDS_MENSAGEM_MANUAL.length, 6)
  assert.equal(validarMensagemManual({ cardId: 'ritmo', titulo: 'Olá', corpo: 'Mensagem acolhedora para a família.' }).ok, true)
  assert.equal(validarMensagemManual({ titulo: '', corpo: 'curta' }).ok, false)
  assert.equal(podeReceberMensagemManual({ tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true }), true)
  assert.equal(podeReceberMensagemManual({ tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: false }), false)
  assert.equal(chaveLimiteMensagem('uid1', AGORA), 'uid1_2026-12-28')
})

test('financeiro e auditoria sem segredos', () => {
  assert.equal(validarSolicitacaoFinanceira({ tipo: 'estorno', solicitante: 'Maria', motivo: 'Pediu cancelamento', valor: 20, metodo: 'pix' }).ok, true)
  assert.equal(validarSolicitacaoFinanceira({ tipo: 'estorno', solicitante: '', motivo: '' }).ok, false)
  const a = registroAuditoria({ acao: 'excluir', adminEmail: 'ADMIN@exemplo.com', familiaId: 'uid1', detalhes: { token: 'segredo', motivo: 'pedido da família' } })
  assert.equal(a.detalhes.token, undefined)
  assert.equal(a.adminEmail, 'admin@exemplo.com')
})

test('contagens sem duplicar demo que virou cadastro e conversão com denominador', () => {
  const familiaComDemo = resumirFamilia({
    uid: 'uid3',
    responsavel: { nomeResponsavel: 'Lia', email: 'lia@exemplo.com', status: 'ativo', trialInicio: ts('2026-12-28T09:00:00-03:00') },
    criancas: [{ id: 'c3', nome: 'Bia', serie: '6ano', serieAno: 2026, status: 'ativo' }],
    interessado: { email: 'lia@exemplo.com', serie: '6ano', bimestre: '4bimestre', disciplina: 'ciencias', consentimentoNovidades: true },
    agora: AGORA,
  })
  const interessado = resumirInteressado('h2', { email: 'lead2@exemplo.com', serie: '7ano', bimestre: '1bimestre', disciplina: 'historia' })
  const c = contagensFamilias([familiaComDemo, interessado])
  assert.equal(c.interessadosDemo, 2)
  assert.equal(c.emTeste, 1)
  assert.equal(c.totalPessoas, 2)
  assert.deepEqual(c.conversaoTestePagante, { pagantes: 0, denominador: 1, percentual: 0 })
})

test('pedido financeiro nasce do responsável, sem admin preencher solicitante/valor', () => {
  assert.deepEqual(validarPedidoFinanceiroResponsavel({ tipo: 'reembolso', motivo: 'Não notei evolução', garantia30Dias: true }),
    { ok: true, tipo: 'estorno', motivo: 'Não notei evolução', garantia30Dias: true })
  assert.equal(validarPedidoFinanceiroResponsavel({ tipo: 'cancelamento', motivo: '' }).ok, false)
})

test('interessado anexado aparece no filtro e busca por criança ignora acento', () => {
  const familia = resumirFamilia({
    uid: 'uid9', responsavel: { nomeResponsavel: 'Pai', email: 'pai@exemplo.com', status: 'ativo', trialInicio: ts('2026-11-01T09:00:00-03:00') },
    criancas: [{ id: 'c9', nome: 'João Pedro', serie: '7ano', serieAno: 2026, status: 'ativo' }],
    interessado: { email: 'pai@exemplo.com', serie: '9ano', bimestre: '4bimestre', disciplina: 'geografia' },
    agora: AGORA,
  })
  assert.equal(filtrarFamilias([familia], { filtro: 'interessados' }).length, 1)
  assert.equal(filtrarFamilias([familia], { busca: 'joao pedro' }).length, 1)
})

test('envio manual completo: todos/individual, push, limite e resultado por destinatário', async () => {
  const { processarEnvioMensagemManual, validarMensagemManual, apresentacaoMensagemManual } = require('./adminFamilias')
  const validacao = validarMensagemManual({ cardId: 'ritmo', titulo: 'Olá', corpo: 'Mensagem acolhedora para a família.' })
  const visual = apresentacaoMensagemManual(validacao.card, validacao.destino)
  const familias = [
    { id: 'ok', responsavel: 'Maria', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true },
    { id: 'sem', responsavel: 'João', tipo: 'familia', status: 'ativo', pushAtivado: false, consentimentoMensagens: true },
    { id: 'limite', responsavel: 'Ana', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true },
    { id: 'demo', responsavel: 'Lead', tipo: 'interessado', status: 'interessado', pushAtivado: false, consentimentoMensagens: true },
  ]
  const enviados = []
  const resultados = await processarEnvioMensagemManual({
    familias, validacao, visual, agora: 123,
    tokensPorFamilia: new Map([['ok', ['t'.repeat(30)]], ['limite', ['u'.repeat(30)]]]),
    reivindicarLimite: async (f) => f.id !== 'limite',
    liberarLimite: async () => {},
    enviar: async (payload) => { enviados.push(payload); return { successCount: 1, failureCount: 0 } },
  })
  assert.equal(enviados.length, 1)
  assert.equal(enviados[0].data.title, 'Olá')
  assert.match(enviados[0].data.image, /lembrete-quarta|push/)
  assert.deepEqual(resultados.map(r => [r.responsavel, r.status, r.motivo || null]), [
    ['Maria', 'aceito_firebase', null],
    ['João', 'ignorado', 'sem_push'],
    ['Ana', 'ignorado', 'limite_diario'],
    ['Lead', 'ignorado', 'interessado_demo'],
  ])
  assert.match(resultados[1].motivoTexto, /sem avisos push/)
})
