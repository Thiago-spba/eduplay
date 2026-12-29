const { test } = require('node:test')
const assert = require('node:assert')
const {
  TIPOS_PUSH_TESTE,
  TEXTO_TESTE_SIMPLES,
  montarPushTeste,
  executarPushTesteAdmin,
} = require('./pushTeste')

const AGORA = new Date('2026-12-28T15:00:00-03:00')
const DIA = 24 * 60 * 60 * 1000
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

const criancaPix = (dias = 5) => ({
  id: 'crianca-admin',
  nome: 'Onze Silva',
  status: 'ativo',
  plano: 'pix',
  pixStatus: 'pago',
  assinaturaAtiva: true,
  assinaturaInicio: { toDate: () => new Date(AGORA.getTime() - (30 - dias) * DIA) },
  pixExpiraEm: { toDate: () => new Date(AGORA.getTime() + dias * DIA) },
})

test('renovação Pix só com Pix real na última semana; sem estado, não forja', async () => {
  const ok = deps({ lerCriancas: async () => [criancaPix(5)] })
  ok.deps.request.data.tipo = 'renovacao_pix'
  const r = await executarPushTesteAdmin(ok.deps)
  assert.match(r.title, /ritmo de Onze/)
  assert.match(r.body, /Faltam 5 dias para o Pix terminar/)
  assert.equal(ok.chamadas.envios[0].data.acaoTitulo, 'Quero manter no ritmo')
  assert.equal(ok.chamadas.envios[0].data.url, '/pais?secao=assinar&metodo=cartao')

  const semEstado = deps()
  semEstado.deps.request.data.tipo = 'renovacao_pix'
  await assert.rejects(
    executarPushTesteAdmin(semEstado.deps),
    (e) => e.code === 'failed-precondition' && /não vou forjar/.test(e.message),
  )
  assert.deepEqual(semEstado.chamadas.envios, [])
})

const criancaCarencia = () => ({
  id: 'crianca-admin',
  nome: 'Onze Silva',
  status: 'ativo',
  assinaturaAtiva: true,
  assinaturaStatus: 'ativa',
  plano: 'assinatura',
  cartaoCobrancaStatus: 'recusada',
  cartaoUltimaCobrancaEm: { toDate: () => new Date('2026-12-27T09:00:00-03:00') },
  cartaoPeriodoPagoAte: { toDate: () => new Date('2026-12-30T09:00:00-03:00') },
})

test('carência só com recusa real; teste pode sair fora de 10h/18h sem gravar aviso', async () => {
  const ok = deps({ lerCriancas: async () => [criancaCarencia()] })
  ok.deps.request.data.tipo = 'carencia_cartao'
  const antes = structuredClone(ok.estadoReal)
  const r = await executarPushTesteAdmin(ok.deps) // AGORA = 15h
  assert.match(r.title, /carência|protegido/)
  assert.equal(ok.chamadas.envios[0].data.acaoTitulo, 'Regularizar agora')
  assert.deepEqual(ok.estadoReal, antes)

  const semEstado = deps()
  semEstado.deps.request.data.tipo = 'carencia_cartao'
  await assert.rejects(
    executarPushTesteAdmin(semEstado.deps),
    (e) => e.code === 'failed-precondition' && /não vou forjar/.test(e.message),
  )
  assert.deepEqual(semEstado.chamadas.envios, [])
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
    (e) => e.code === 'failed-precondition' && /Ativar avisos/.test(e.message),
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
