const { test } = require('node:test')
const assert = require('node:assert')
const {
  TIPOS_PUSH_TESTE,
  TEXTO_TESTE_SIMPLES,
  DIAS_SIMULADOS_PUSH_TESTE,
  montarPushTeste,
  montarPayloadPushTeste,
  executarPushTesteAdmin,
} = require('./pushTeste')

const AGORA = new Date('2026-12-28T15:00:00-03:00')
const token = (n) => `token-admin-${n}-${'x'.repeat(24)}`

function erro(code, message) {
  const e = new Error(message)
  e.code = code
  return e
}

function deps(extra = {}) {
  const chamadas = {
    config: 0,
    responsavel: [],
    criancas: [],
    semana: [],
    envios: [],
  }
  const estadoReal = {
    ultimoPushChave: 'push-resumo-sexta-2026-12-25',
    pushLembrar: { tipo: 'resumo-sexta', etapa: 1, em: 'depois' },
    ultimoAvisoRenovacaoPixChave: 'renovacao-pix-antiga',
    avisosCarenciaCartaoEnviados: ['carencia-antiga'],
  }
  const base = {
    request: {
      auth: { uid: 'admin-uid', token: { email: 'admin@exemplo.com', email_verified: true } },
      data: { tipo: 'teste' },
    },
    exigirAdmin: (request) => {
      if (!request?.auth?.token?.email_verified) {
        throw erro('permission-denied', 'Acesso restrito ao administrador.')
      }
    },
    criarErro: erro,
    lerConfigPush: async () => { chamadas.config++; return { ativado: true } },
    lerResponsavel: async (uid) => {
      chamadas.responsavel.push(uid)
      return { status: 'ativo', pushTokens: [token(1), token(1), token(2)], ...estadoReal }
    },
    lerCriancas: async (uid) => {
      chamadas.criancas.push(uid)
      return [{ id: 'crianca-admin', nome: 'Onze Silva', status: 'ativo' }]
    },
    lerSemana: async (criancaId) => {
      chamadas.semana.push(criancaId)
      return { missoesSemana: 4, diasSemana: 3, semanaISO: '2026-12-28' }
    },
    enviar: async (payload) => {
      chamadas.envios.push(payload)
      return {
        successCount: payload.tokens.length,
        responses: payload.tokens.map(() => ({ success: true })),
      }
    },
    agora: AGORA,
  }
  return { deps: { ...base, ...extra }, chamadas, estadoReal }
}

test('tipos aceitos são exatamente os seis pedidos', () => {
  assert.deepEqual(TIPOS_PUSH_TESTE, [
    'teste', 'quarta', 'sexta', 'renovacao_pix', 'carencia_cartao', 'repeticao',
  ])
})

test('não-admin é negado antes de ler config, tokens ou enviar', async () => {
  const { deps: d, chamadas } = deps({
    request: {
      auth: { uid: 'outro', token: { email: 'outro@exemplo.com', email_verified: false } },
      data: { tipo: 'teste' },
    },
  })
  await assert.rejects(
    executarPushTesteAdmin(d),
    (e) => e.code === 'permission-denied',
  )
  assert.equal(chamadas.config, 0)
  assert.deepEqual(chamadas.responsavel, [])
  assert.deepEqual(chamadas.envios, [])
})

test('config/push desligada não lê tokens nem envia', async () => {
  const { deps: d, chamadas } = deps({
    lerConfigPush: async () => ({ ativado: false }),
  })
  await assert.rejects(
    executarPushTesteAdmin(d),
    (e) => e.code === 'failed-precondition' && /config\/push/.test(e.message),
  )
  assert.deepEqual(chamadas.responsavel, [])
  assert.deepEqual(chamadas.envios, [])
})

test('teste simples: texto exato, só tokens do chamador, sem tocar dedupe/lembrete', async () => {
  const { deps: d, chamadas, estadoReal } = deps()
  const antes = structuredClone(estadoReal)
  const r = await executarPushTesteAdmin(d)
  assert.equal(r.ok, true)
  assert.equal(r.body, TEXTO_TESTE_SIMPLES)
  assert.deepEqual(chamadas.responsavel, ['admin-uid'])
  assert.equal(chamadas.envios.length, 1)
  assert.deepEqual(chamadas.envios[0].tokens, [token(1), token(2)])
  assert.equal(chamadas.envios[0].data.teste, 'true')
  assert.equal(chamadas.envios[0].data.tipoTeste, 'teste')
  assert.equal(chamadas.envios[0].data.tag, `eduplay-teste-teste-${AGORA.getTime()}`)
  assert.equal(chamadas.envios[0].webpush.headers.Urgency, 'high')
  assert.deepEqual(r.diagnostico, [
    { aparelho: 1, aceito: true },
    { aparelho: 2, aceito: true },
  ])
  assert.equal(JSON.stringify(r.diagnostico).includes(token(1)), false)
  assert.match(chamadas.envios[0].data.icon, /icon-push-512\.png$/)
  assert.match(chamadas.envios[0].data.badge, /badge-96\.png$/)
  assert.match(chamadas.envios[0].data.image, /push\/teste\.jpg$/)
  assert.deepEqual(estadoReal, antes)
})

test('quarta, sexta e repetição usam dados reais da semana e payload de teste', async () => {
  for (const tipo of ['quarta', 'sexta', 'repeticao']) {
    const { deps: d, chamadas, estadoReal } = deps()
    d.request.data.tipo = tipo
    const antes = structuredClone(estadoReal)
    const r = await executarPushTesteAdmin(d)
    assert.equal(r.tipoTeste, tipo)
    assert.match(r.body, /4 missões/)
    assert.deepEqual(chamadas.criancas, ['admin-uid'])
    assert.deepEqual(chamadas.semana, ['crianca-admin'])
    assert.equal(chamadas.envios[0].data.teste, 'true')
    assert.equal(chamadas.envios[0].data.acaoTitulo, undefined)
    assert.deepEqual(estadoReal, antes)
  }
})

test('renovação Pix do admin é simulação marcada, sem estado real e sem alterar pagamento/dedupe', async () => {
  const crianca = {
    id: 'crianca-admin', nome: 'Onze Silva', status: 'ativo',
    plano: 'assinatura', assinaturaAtiva: true,
    pixStatus: 'sem-pix', pixExpiraEm: null,
    ultimoAvisoRenovacaoPixChave: 'nao-mexer',
  }
  const criancaAntes = structuredClone(crianca)
  const sim = deps({ lerCriancas: async () => [crianca] })
  sim.deps.request.data.tipo = 'renovacao_pix'
  const estadoAntes = structuredClone(sim.estadoReal)
  const r = await executarPushTesteAdmin(sim.deps)
  assert.equal(DIAS_SIMULADOS_PUSH_TESTE.renovacao_pix, 3)
  assert.equal(r.simulacao, true)
  assert.equal(r.diasSimulados, 3)
  assert.match(r.title, /^\[TESTE\] Não deixe o ritmo de Onze/)
  assert.match(r.body, /^Simulação de teste \(3 dias\):/)
  assert.match(r.body, /Faltam 3 dias para o Pix terminar/)
  assert.match(r.body, /nenhum pagamento foi alterado/)
  const payload = sim.chamadas.envios[0]
  assert.deepEqual(payload.tokens, [token(1), token(2)])
  assert.equal(payload.data.teste, 'true')
  assert.equal(payload.data.simulacao, 'true')
  assert.equal(payload.data.diasSimulados, '3')
  assert.match(payload.data.tag, /simulacao-teste/)
  assert.equal(payload.data.acaoTitulo, 'Quero manter no ritmo')
  assert.equal(payload.data.url, '/pais?secao=assinar&metodo=cartao')
  assert.match(payload.data.image, /push\/renovacao-pix\.jpg$/)
  assert.deepEqual(crianca, criancaAntes)
  assert.deepEqual(sim.estadoReal, estadoAntes)

  // Sem dedupe: repetir a simulação envia de novo só ao admin.
  const deNovo = await executarPushTesteAdmin(sim.deps)
  assert.equal(deNovo.simulacao, true)
  assert.equal(sim.chamadas.envios.length, 2)
  assert.deepEqual(crianca, criancaAntes)
  assert.deepEqual(sim.estadoReal, estadoAntes)
})

test('carência do admin é simulação marcada, sem recusa real e sem alterar pagamento/dedupe', async () => {
  const crianca = {
    id: 'crianca-admin', nome: 'Onze Silva', status: 'ativo',
    plano: 'assinatura', assinaturaAtiva: true, assinaturaStatus: 'ativa',
    cartaoCobrancaStatus: 'paga', cartaoPeriodoPagoAte: '2027-01-24',
    avisosCarenciaCartaoEnviados: ['nao-mexer'],
  }
  const criancaAntes = structuredClone(crianca)
  const sim = deps({ lerCriancas: async () => [crianca] })
  sim.deps.request.data.tipo = 'carencia_cartao'
  const estadoAntes = structuredClone(sim.estadoReal)
  const r = await executarPushTesteAdmin(sim.deps) // AGORA = 15h, fora de 10h/18h
  assert.equal(DIAS_SIMULADOS_PUSH_TESTE.carencia_cartao, 2)
  assert.equal(r.simulacao, true)
  assert.equal(r.diasSimulados, 2)
  assert.match(r.title, /^\[TESTE\] Faltam 2 dias de carência para Onze/)
  assert.match(r.body, /^Simulação de teste \(2 dias\):/)
  assert.match(r.body, /nenhum pagamento foi alterado/)
  const payload = sim.chamadas.envios[0]
  assert.deepEqual(payload.tokens, [token(1), token(2)])
  assert.equal(payload.data.simulacao, 'true')
  assert.equal(payload.data.diasSimulados, '2')
  assert.match(payload.data.tag, /simulacao-teste/)
  assert.equal(payload.data.acaoTitulo, 'Regularizar agora')
  assert.match(payload.data.image, /push\/carencia-cartao\.jpg$/)
  assert.deepEqual(crianca, criancaAntes)
  assert.deepEqual(sim.estadoReal, estadoAntes)
})

test('simulação financeira continua restrita ao admin', async () => {
  for (const tipo of ['renovacao_pix', 'carencia_cartao']) {
    const negado = deps({
      request: {
        auth: { uid: 'outro', token: { email: 'outro@exemplo.com', email_verified: false } },
        data: { tipo },
      },
    })
    await assert.rejects(
      executarPushTesteAdmin(negado.deps),
      (e) => e.code === 'permission-denied',
    )
    assert.deepEqual(negado.chamadas.envios, [])
  }
})

test('montagem pura das simulações marca título, texto e tag', () => {
  for (const [tipoTeste, dias] of [['renovacao_pix', 3], ['carencia_cartao', 2]]) {
    const aviso = montarPushTeste({ tipoTeste, nome: 'Onze' })
    assert.equal(aviso.simulacao, true)
    assert.equal(aviso.diasSimulados, dias)
    assert.match(aviso.title, /^\[TESTE\] /)
    assert.match(aviso.body, new RegExp(`^Simulação de teste \\(${dias} dias\\):`))
    const payload = montarPayloadPushTeste({ tokens: ['token'], aviso, agora: AGORA })
    assert.match(payload.data.tag, /simulacao-teste/)
  }
})

test('tipo inválido, sem token e FCM sem sucesso viram erro visível', async () => {
  const invalido = deps()
  invalido.deps.request.data.tipo = 'outro'
  await assert.rejects(
    executarPushTesteAdmin(invalido.deps),
    (e) => e.code === 'invalid-argument',
  )
  assert.equal(invalido.chamadas.config, 0)

  const semToken = deps({
    lerResponsavel: async () => ({ status: 'ativo', pushTokens: [] }),
  })
  await assert.rejects(
    executarPushTesteAdmin(semToken.deps),
    (e) => e.code === 'failed-precondition' && /chavinha.*desligada/.test(e.message),
  )
  assert.deepEqual(semToken.chamadas.envios, [])

  const fcmFalhou = deps({
    enviar: async (payload) => ({
      successCount: 0,
      responses: payload.tokens.map(() => ({ success: false })),
    }),
  })
  await assert.rejects(
    executarPushTesteAdmin(fcmFalhou.deps),
    (e) => e.code === 'unavailable',
  )
})

test('montagem pura do teste simples usa apresentação do EduPlay', () => {
  const aviso = montarPushTeste({ tipoTeste: 'teste' })
  assert.equal(aviso.body, TEXTO_TESTE_SIMPLES)
  assert.equal(aviso.visual.url, '/pais?secao=config')
  assert.equal(aviso.visual.acaoTitulo, 'Ver no EduPlay')
})

test('diagnóstico parcial mostra código por aparelho sem expor token', async () => {
  const parcial = deps({
    enviar: async () => ({
      successCount: 1,
      failureCount: 1,
      responses: [
        { success: true, messageId: 'msg-1' },
        { success: false, error: { code: 'messaging/registration-token-not-registered', message: 'Token morto' } },
      ],
    }),
  })
  const r = await executarPushTesteAdmin(parcial.deps)
  assert.equal(r.enviados, 1)
  assert.equal(r.falhas, 1)
  assert.deepEqual(r.diagnostico[1], {
    aparelho: 2,
    aceito: false,
    codigo: 'messaging/registration-token-not-registered',
    detalhe: 'Token morto',
  })
  assert.equal(JSON.stringify(r).includes(token(2)), false)
})


test('teste admin respeita chavinha desligada mesmo com token antigo', async () => {
  const desligado = deps({
    lerResponsavel: async () => ({
      status: 'ativo', consentimentoMensagens: false, pushTokens: [token(1)],
    }),
  })
  await assert.rejects(
    executarPushTesteAdmin(desligado.deps),
    (e) => e.code === 'failed-precondition' && /chavinha.*desligada/.test(e.message),
  )
  assert.deepEqual(desligado.chamadas.envios, [])

  const ligadaSemAparelho = deps({
    lerResponsavel: async () => ({
      status: 'ativo', consentimentoMensagens: true, pushTokens: [],
    }),
  })
  await assert.rejects(
    executarPushTesteAdmin(ligadaSemAparelho.deps),
    (e) => e.code === 'failed-precondition' && /nenhum aparelho está registrado/.test(e.message),
  )
  assert.deepEqual(ligadaSemAparelho.chamadas.envios, [])
})
