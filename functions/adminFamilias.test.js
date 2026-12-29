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
    { id: 'sem', responsavel: 'João', tipo: 'familia', status: 'ativo', pushAtivado: false, consentimentoMensagens: false },
    { id: 'limite', responsavel: 'Ana', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true },
    { id: 'demo', responsavel: 'Lead', tipo: 'interessado', status: 'interessado', pushAtivado: false, consentimentoMensagens: true },
  ]
  const enviados = []
  const resultados = await processarEnvioMensagemManual({
    familias, validacao, visual, agora: 123,
    tokensPorFamilia: new Map([['ok', ['t'.repeat(30)]], ['limite', ['u'.repeat(30)]]]),
    reivindicarLimite: async (f) => f.id !== 'limite',
    liberarLimite: async () => {},
    guardarMensagemPainel: async () => true,
    enviar: async (payload) => { enviados.push(payload); return { successCount: 1, failureCount: 0, responses: payload.tokens.map(() => ({ success: true })) } },
  })
  assert.equal(enviados.length, 1)
  assert.equal(enviados[0].data.title, 'Olá')
  assert.match(enviados[0].data.image, /lembrete-quarta|push/)
  assert.deepEqual(resultados.map(r => [r.responsavel, r.status, r.motivo || null]), [
    ['Maria', 'aceito_firebase', null],
    ['João', 'guardado_painel', 'sem_push'],
    ['Ana', 'ignorado', 'limite_diario'],
    ['Lead', 'ignorado', 'interessado_demo'],
  ])
  assert.match(resultados[1].motivoTexto, /caixa de mensagens do painel/)
  assert.equal(resultados[0].guardadoPainel, true)
})


test('admin reflete chavinha: explícita, legado, sem aparelho e e-mail separado', () => {
  const base = { criancas: [], agora: AGORA }
  const desligada = resumirFamilia({ uid: 'u1', responsavel: {
    nomeResponsavel: 'A', email: 'a@exemplo.com', status: 'ativo',
    consentimentoMensagens: false,
    consentimentoMensagensEm: ts('2026-12-29T08:00:00-03:00'),
    pushTokens: ['t'.repeat(30)],
  }, ...base })
  assert.equal(desligada.consentimentoMensagens, false)
  assert.equal(desligada.aparelhosPush, 1)
  assert.equal(desligada.mensagensAtivas, false)
  assert.match(desligada.consentimentoMensagensEm, /^2026-12-29T11:00:00/)

  const ligadaSemAparelho = resumirFamilia({ uid: 'u2', responsavel: {
    nomeResponsavel: 'B', email: 'b@exemplo.com', status: 'ativo',
    consentimentoMensagens: true, emailMarketing: false, pushTokens: [],
  }, ...base })
  assert.equal(ligadaSemAparelho.consentimentoMensagens, true)
  assert.equal(ligadaSemAparelho.mensagensAtivas, false)

  const legado = resumirFamilia({ uid: 'u3', responsavel: {
    nomeResponsavel: 'C', email: 'c@exemplo.com', status: 'ativo',
    pushTokens: ['t'.repeat(30)],
  }, ...base })
  assert.equal(legado.consentimentoMensagens, true)
  assert.equal(legado.mensagensAtivas, true)
})

test('manual: desligar entre listagem e envio sem push, guarda na caixa', async () => {
  const { processarEnvioMensagemManual, validarMensagemManual, apresentacaoMensagemManual } = require('./adminFamilias')
  const validacao = validarMensagemManual({ cardId: 'ritmo', titulo: 'Olá', corpo: 'Mensagem acolhedora para a família.' })
  const visual = apresentacaoMensagemManual(validacao.card, validacao.destino)
  let liberou = 0
  let enviou = 0
  const resultados = await processarEnvioMensagemManual({
    familias: [{ id: 'ok', responsavel: 'Maria', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true }],
    tokensPorFamilia: new Map([['ok', ['t'.repeat(30)]]]),
    validacao, visual,
    reivindicarLimite: async () => true,
    liberarLimite: async () => { liberou++ },
    confirmarConsentimentoAtual: async () => ({ ok: false, motivo: 'sem_consentimento' }),
    guardarMensagemPainel: async () => true,
    enviar: async () => { enviou++; return { successCount: 1, failureCount: 0 } },
  })
  assert.equal(enviou, 0)
  assert.equal(liberou, 0)
  assert.equal(resultados[0].status, 'guardado_painel')
  assert.match(resultados[0].motivoTexto, /caixa de mensagens do painel/)
})


test('manual parcial não é sucesso: código por aparelho e token morto removido', async () => {
  const { processarEnvioMensagemManual, validarMensagemManual, apresentacaoMensagemManual } = require('./adminFamilias')
  const validacao = validarMensagemManual({ cardId: 'boas-vindas', titulo: 'Olá 🌱', corpo: 'Mensagem acolhedora para a família.' })
  const visual = apresentacaoMensagemManual(validacao.card, validacao.destino)
  const tokenBom = 'b'.repeat(30)
  const tokenMorto = 'm'.repeat(30)
  let liberou = 0
  const removidos = []
  const resultados = await processarEnvioMensagemManual({
    familias: [{ id: 'ok', responsavel: 'Maria', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true }],
    tokensPorFamilia: new Map([['ok', [tokenBom, tokenMorto]]]),
    validacao, visual, agora: 456,
    reivindicarLimite: async () => true,
    liberarLimite: async () => { liberou++ },
    limparTokensMortos: async (familia, mortos) => { removidos.push(...mortos); return mortos.length },
    enviar: async (payload) => {
      // Payload manual válido: tudo texto, imagem/ícone https, link interno.
      assert.ok(Object.values(payload.data).every(v => typeof v === 'string'))
      assert.match(payload.data.image, /^https:\/\/eduplay\.olloapp\.com\.br\/push\/.+\.jpg$/)
      assert.match(payload.data.icon, /icon-push-512\.png$/)
      assert.match(payload.data.badge, /badge-96\.png$/)
      assert.equal(payload.webpush.fcmOptions.link, 'https://eduplay.olloapp.com.br/pais?secao=visao&mensagem=ultima')
      return {
        successCount: 1, failureCount: 1,
        responses: [
          { success: true },
          { success: false, error: { code: 'messaging/registration-token-not-registered', message: 'Requested entity was not found.' } },
        ],
      }
    },
  })
  assert.equal(resultados[0].status, 'parcial_firebase')
  assert.equal(resultados[0].aparelhos, 1)
  assert.equal(resultados[0].falhas, 1)
  assert.equal(resultados[0].exibidoConfirmado, false)
  assert.equal(resultados[0].diagnostico[1].codigo, 'messaging/registration-token-not-registered')
  assert.match(resultados[0].diagnostico[1].orientacao, /desligar e ligar de novo/)
  assert.deepEqual(removidos, [tokenMorto])
  assert.equal(resultados[0].tokensMortosRemovidos, 1)
  assert.equal(JSON.stringify(resultados).includes(tokenMorto), false)
  // Parcial alcançou um aparelho: limite do dia continua usado.
  assert.equal(liberou, 0)
})

test('manual todos recusados: falhou com códigos, limite devolvido', async () => {
  const { processarEnvioMensagemManual, validarMensagemManual, apresentacaoMensagemManual } = require('./adminFamilias')
  const validacao = validarMensagemManual({ cardId: 'ritmo', titulo: 'Olá', corpo: 'Mensagem acolhedora para a família.' })
  const visual = apresentacaoMensagemManual(validacao.card, validacao.destino)
  let liberou = 0
  const resultados = await processarEnvioMensagemManual({
    familias: [{ id: 'ok', responsavel: 'Maria', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true }],
    tokensPorFamilia: new Map([['ok', ['a'.repeat(30), 'b'.repeat(30)]]]),
    validacao, visual,
    reivindicarLimite: async () => true,
    liberarLimite: async () => { liberou++ },
    limparTokensMortos: async () => 2,
    enviar: async () => ({
      successCount: 0, failureCount: 2,
      responses: [
        { success: false, error: { code: 'messaging/registration-token-not-registered', message: 'not found' } },
        { success: false, error: { code: 'messaging/invalid-registration-token', message: 'invalid' } },
      ],
    }),
  })
  assert.equal(resultados[0].status, 'falhou')
  assert.match(resultados[0].motivoTexto, /recusou todos os 2 aparelho\(s\)/)
  assert.match(resultados[0].motivoTexto, /registration-token-not-registered/)
  assert.equal(liberou, 1)
})


test('manual: desligou ou nunca ligou guarda na caixa do painel, sem push', async () => {
  const { processarEnvioMensagemManual, validarMensagemManual, apresentacaoMensagemManual } = require('./adminFamilias')
  const validacao = validarMensagemManual({ cardId: 'boas-vindas', titulo: 'Olá', corpo: 'Mensagem acolhedora para a família.' })
  const visual = apresentacaoMensagemManual(validacao.card, validacao.destino)
  const guardadas = []
  const resultados = await processarEnvioMensagemManual({
    familias: [
      { id: 'off', responsavel: 'Off', tipo: 'familia', status: 'ativo', pushAtivado: false, consentimentoMensagens: false, consentimentoDesligadoExplicito: true },
      { id: 'nunca', responsavel: 'Nunca', tipo: 'familia', status: 'ativo', pushAtivado: false, consentimentoMensagens: false, consentimentoDesligadoExplicito: false },
    ],
    tokensPorFamilia: new Map(), validacao, visual,
    reivindicarLimite: async () => true,
    liberarLimite: async () => {},
    guardarMensagemPainel: async (f, m) => { guardadas.push([f.id, m.titulo]); return true },
    enviar: async () => { throw new Error('não devia enviar push') },
  })
  assert.deepEqual(resultados.map(r => [r.responsavel, r.status]), [
    ['Off', 'guardado_painel'], ['Nunca', 'guardado_painel'],
  ])
  assert.equal(resultados[0].motivo, 'sem_consentimento')
  assert.deepEqual(guardadas, [['off', 'Olá'], ['nunca', 'Olá']])
})
