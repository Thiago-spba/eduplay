const test = require('node:test')
const assert = require('node:assert/strict')
const {
  resumirFamilia, resumirInteressado, filtrarFamilias, validarMensagemManual,
  podeReceberMensagemManual, validarSolicitacaoFinanceira, validarPedidoFinanceiroResponsavel,
  registroAuditoria, CARDS_MENSAGEM_MANUAL, contagensFamilias,
  OPCOES_QUESTIONARIO_CANCELAMENTO,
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

const QUESTIONARIO_VALIDO = {
  motivoPrincipal: 'nao_evoluiu',
  motivoDigitado: 'Meu filho fez as missões, mas não percebi melhora nas notas da escola.',
  oQueNaoFuncionou: 'missoes',
  tentouEquipe: 'nao',
  oQueFariaContinuar: 'melhorar_conteudo',
  oQueFariaContinuarTexto: 'Atividades mais ligadas ao que cai na prova dele.',
  confirmacaoEntendimento: true,
}

test('pedido financeiro nasce do responsável, sem admin preencher solicitante/valor', () => {
  const r = validarPedidoFinanceiroResponsavel({
    tipo: 'reembolso', motivo: QUESTIONARIO_VALIDO.motivoDigitado,
    garantia30Dias: true, questionario: QUESTIONARIO_VALIDO,
  })
  assert.equal(r.ok, true)
  assert.equal(r.tipo, 'estorno')
  assert.equal(r.garantia30Dias, true)
  assert.deepEqual(r.questionario, QUESTIONARIO_VALIDO)
  assert.match(r.motivo, /Motivo principal: Não percebi evolução/)
  assert.match(r.motivo, /Com as palavras do responsável: "Meu filho fez as missões/)
  assert.match(r.motivo, /O que faria continuar: Melhorar o conteúdo/)
  assert.equal(validarPedidoFinanceiroResponsavel({ tipo: 'cancelamento', motivo: '' }).ok, false)
})

test('questionário é obrigatório: sem ele, sem digitar ou sem confirmar não envia', () => {
  // Formato antigo (só tipo+motivo) não passa mais.
  assert.equal(validarPedidoFinanceiroResponsavel(
    { tipo: 'cancelamento', motivo: 'Não quero mais continuar com o plano' }).ok, false)
  // Motivo digitado curto demais.
  assert.equal(validarPedidoFinanceiroResponsavel({
    tipo: 'cancelamento',
    questionario: { ...QUESTIONARIO_VALIDO, motivoDigitado: 'caro demais' },
  }).ok, false)
  // Alternativa fora da whitelist.
  assert.equal(validarPedidoFinanceiroResponsavel({
    tipo: 'cancelamento',
    questionario: { ...QUESTIONARIO_VALIDO, motivoPrincipal: 'inventado' },
  }).ok, false)
  assert.equal(validarPedidoFinanceiroResponsavel({
    tipo: 'cancelamento',
    questionario: { ...QUESTIONARIO_VALIDO, tentouEquipe: '' },
  }).ok, false)
  // Sem confirmação de entendimento.
  assert.equal(validarPedidoFinanceiroResponsavel({
    tipo: 'cancelamento',
    questionario: { ...QUESTIONARIO_VALIDO, confirmacaoEntendimento: false },
  }).ok, false)
  // Garantia só vale no reembolso, mesmo com questionário válido.
  const cancelamento = validarPedidoFinanceiroResponsavel({
    tipo: 'cancelamento', garantia30Dias: true, questionario: QUESTIONARIO_VALIDO,
  })
  assert.equal(cancelamento.ok, true)
  assert.equal(cancelamento.garantia30Dias, false)
  // Texto digitado é limitado, não quebra o registro.
  const longo = validarPedidoFinanceiroResponsavel({
    tipo: 'cancelamento',
    questionario: { ...QUESTIONARIO_VALIDO, motivoDigitado: 'a'.repeat(5000), oQueFariaContinuarTexto: 'b'.repeat(5000) },
  })
  assert.equal(longo.ok, true)
  assert.equal(longo.questionario.motivoDigitado.length, 1000)
  assert.equal(longo.questionario.oQueFariaContinuarTexto.length, 500)
})

test('tela do responsável, gate por plano e admin usam os mesmos ids do questionário', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')
  const tela = ler('src/components/PedidoFinanceiroResponsavel.jsx')
  const pais = ler('src/pages/PaisPage.jsx')
  const admin = ler('src/components/AdminFamilias.jsx')
  const servidor = ler('functions/index.js')
  for (const opcoes of Object.values(OPCOES_QUESTIONARIO_CANCELAMENTO)) {
    for (const id of Object.keys(opcoes)) {
      assert.ok(tela.includes(`"${id}"`), `tela sem a alternativa ${id}`)
      assert.ok(admin.includes(`${id}:`), `admin sem o rótulo ${id}`)
    }
  }
  // Opção só para plano pago ativo ou cartão agendado; Meus pedidos fica.
  assert.match(pais, /familiaTemPlanoParaCancelar/)
  assert.match(pais, /podePedir=\{familiaTemPlanoParaCancelar\}/)
  assert.match(tela, /if \(!podePedir && !pedidos\.length\) return null/)
  assert.match(tela, /Meus pedidos/)
  assert.match(tela, /Etapa \{etapa\} de 3/)
  // Servidor grava o questionário no pedido para o admin ler.
  assert.match(servidor, /questionario: validacao\.questionario/)
  assert.match(admin, /Questionário respondido antes do pedido/)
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

test('envio manual completo: todos/individual, push, sem limite diário e resultado por destinatário', async () => {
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
    guardarMensagemPainel: async () => true,
    enviar: async (payload) => { enviados.push(payload); return { successCount: 1, failureCount: 0, responses: payload.tokens.map(() => ({ success: true })) } },
  })
  assert.equal(enviados.length, 2) // Ana também recebe: sem limite diário
  assert.equal(enviados[0].data.title, 'Olá')
  assert.match(enviados[0].data.image, /lembrete-quarta|push/)
  assert.deepEqual(resultados.map(r => [r.responsavel, r.status, r.motivo || null]), [
    ['Maria', 'aceito_firebase', null],
    ['João', 'guardado_painel', 'sem_push'],
    ['Ana', 'aceito_firebase', null],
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
  let enviou = 0
  const resultados = await processarEnvioMensagemManual({
    familias: [{ id: 'ok', responsavel: 'Maria', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true }],
    tokensPorFamilia: new Map([['ok', ['t'.repeat(30)]]]),
    validacao, visual,
    confirmarConsentimentoAtual: async () => ({ ok: false, motivo: 'sem_consentimento' }),
    guardarMensagemPainel: async () => true,
    enviar: async () => { enviou++; return { successCount: 1, failureCount: 0 } },
  })
  assert.equal(enviou, 0)
  assert.equal(resultados[0].status, 'guardado_painel')
  assert.match(resultados[0].motivoTexto, /caixa de mensagens do painel/)
})


test('manual parcial não é sucesso: código por aparelho e token morto removido', async () => {
  const { processarEnvioMensagemManual, validarMensagemManual, apresentacaoMensagemManual } = require('./adminFamilias')
  const validacao = validarMensagemManual({ cardId: 'boas-vindas', titulo: 'Olá 🌱', corpo: 'Mensagem acolhedora para a família.' })
  const visual = apresentacaoMensagemManual(validacao.card, validacao.destino)
  const tokenBom = 'b'.repeat(30)
  const tokenMorto = 'm'.repeat(30)
  const removidos = []
  const resultados = await processarEnvioMensagemManual({
    familias: [{ id: 'ok', responsavel: 'Maria', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true }],
    tokensPorFamilia: new Map([['ok', [tokenBom, tokenMorto]]]),
    validacao, visual, agora: 456,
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
})

test('manual todos recusados: falhou com códigos', async () => {
  const { processarEnvioMensagemManual, validarMensagemManual, apresentacaoMensagemManual } = require('./adminFamilias')
  const validacao = validarMensagemManual({ cardId: 'ritmo', titulo: 'Olá', corpo: 'Mensagem acolhedora para a família.' })
  const visual = apresentacaoMensagemManual(validacao.card, validacao.destino)
  const resultados = await processarEnvioMensagemManual({
    familias: [{ id: 'ok', responsavel: 'Maria', tipo: 'familia', status: 'ativo', pushAtivado: true, consentimentoMensagens: true }],
    tokensPorFamilia: new Map([['ok', ['a'.repeat(30), 'b'.repeat(30)]]]),
    validacao, visual,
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
    guardarMensagemPainel: async (f, m) => { guardadas.push([f.id, m.titulo]); return true },
    enviar: async () => { throw new Error('não devia enviar push') },
  })
  assert.deepEqual(resultados.map(r => [r.responsavel, r.status]), [
    ['Off', 'guardado_painel'], ['Nunca', 'guardado_painel'],
  ])
  assert.equal(resultados[0].motivo, 'sem_consentimento')
  assert.deepEqual(guardadas, [['off', 'Olá'], ['nunca', 'Olá']])
})

test('alertas e relatório: pendente, não renovou, crianças e uso', () => {
  const f = resumirFamilia({
    uid: 'u1',
    responsavel: { nomeResponsavel: 'Maria', email: 'm@x.com', criadoEm: ts('2026-11-01T12:00:00-03:00'),
      trialInicio: ts('2026-11-02T12:00:00-03:00'), pixHistorico: [{}, {}] },
    criancas: [{ id: 'c1', nome: 'Ana', serie: '6ano', pixExpiraEm: ts('2026-12-20T12:00:00-03:00') }],
    progressos: { c1: { missoesFeitas: 7, diasAtivos: ['2026-12-01'] } },
    agora: AGORA,
  })
  assert.ok(f.alertas.some(a => a.tipo === 'pendente'))
  assert.ok(f.alertas.some(a => a.tipo === 'renovacao'))
  assert.equal(f.relatorio.totalCriancas, 1)
  assert.equal(f.relatorio.pagamentosPixRegistrados, 2)
  assert.equal(f.relatorio.gastoRegistrado, null)
  assert.equal(f.relatorio.usoIA.missoesFeitas, 7)
  assert.equal(filtrarFamilias([f], { filtro: 'pendentes' }).length, 1)
})


test('admin: ajuste cartão pendente aparece sem expor preapproval', () => {
  const f = resumirFamilia({
    uid: 'u-cartao', responsavel: { nomeResponsavel: 'Pai', email: 'p@x.com' },
    criancas: [
      { id: 'c1', nome: 'Onze', serie: '6ano', assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura' },
      { id: 'c2', nome: 'Riel', serie: '9ano', assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura' },
    ], progressos: {}, agora: AGORA,
  })
  assert.equal(f.plano.ajusteCartao.pendente, true)
  assert.equal(f.plano.ajusteCartao.motivo, 'sem_preapproval_atual')
  assert.match(f.plano.ajusteCartao.textoAdmin, /não há preapproval atual/)
  assert.ok(f.alertas.some(a => /Ajuste do cartão não confirmado/.test(a.texto)))
  assert.equal(JSON.stringify(f).includes('mpPreapproval'), false)
})

test('admin: data do MP vencida vira alerta de revisão mesmo com valor confirmado', () => {
  const f = resumirFamilia({
    uid: 'u-legado',
    responsavel: {
      nomeResponsavel: 'Pai', email: 'p@x.com', mpPreapprovalId: 'legado-secreto',
      ajusteCartaoDiagnostico: {
        confirmado: true, motivo: 'confirmado', statusPreapproval: 'authorized',
        valorContratado: 35, moedaContratada: 'BRL', qtdFilhosAtivos: 2,
        valorAlvo: 35, periodo: 'mensal',
        proximaCobrancaMP: '2026-10-26T15:00:00.000Z',
        proximaCobrancaMPInformada: true,
        atualizadoEm: ts('2026-12-31T22:00:00-03:00'),
      },
    },
    criancas: [
      { id: 'c1', nome: 'Onze', serie: '6ano', assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura', cartaoPeriodoPagoAte: ts('2027-01-29T12:00:00-03:00') },
      { id: 'c2', nome: 'Riel', serie: '9ano', assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura', cartaoPeriodoPagoAte: ts('2027-01-29T12:00:00-03:00') },
    ], progressos: {}, agora: new Date('2027-01-01T10:00:00-03:00'),
  })
  assert.equal(f.plano.ajusteCartao.confirmado, true)
  assert.equal(f.plano.ajusteCartao.revisarData, true)
  assert.equal(f.plano.ajusteCartao.pendente, true)
  assert.equal(f.plano.ajusteCartao.dataMPVencida, true)
  assert.equal(f.plano.ajusteCartao.divergenciaDias, -95)
  assert.match(f.plano.ajusteCartao.textoAdmin, /26\/10\/2026 \(já vencida\)/)
  assert.match(f.plano.ajusteCartao.textoAdmin, /Período pago no EduPlay até 29\/01\/2027/)
  assert.ok(f.alertas.some(a => /Revisar data do cartão/.test(a.texto)))
  assert.equal(JSON.stringify(f).includes('legado-secreto'), false)
  assert.equal(JSON.stringify(f).includes('mpPreapproval'), false)
})

test('admin separa cadastro/teste da família da entrada de cada filho', () => {
  const f = resumirFamilia({
    uid: 'familia-antiga',
    responsavel: {
      nomeResponsavel: 'Thiago', email: 'thiago@exemplo.com', status: 'ativo',
      criadoEm: ts('2026-05-15T09:00:00-03:00'),
      trialInicio: ts('2026-05-15T09:00:00-03:00'),
    },
    criancas: [
      {
        id: 'riel', nome: 'Riel', serie: '9ano', serieAno: 2026, status: 'ativo',
        criadoEm: ts('2026-12-30T10:00:00-03:00'),
        acessoAte: ts('2027-01-29T09:00:00-03:00'),
      },
      {
        id: 'onze', nome: 'Onze', serie: '6ano', serieAno: 2026, status: 'ativo',
        criadoEm: ts('2026-05-15T09:00:00-03:00'),
        assinaturaAtiva: true, assinaturaStatus: 'ativa',
        assinaturaInicio: ts('2026-12-23T09:00:00-03:00'),
      },
    ],
    agora: new Date('2026-12-31T23:36:00-03:00'),
  })
  assert.equal(f.cadastroFamiliaOrigem, 'responsavel')
  assert.match(f.cadastroFamiliaEm, /^2026-05-15T12:00:00/)
  assert.match(f.plano.trial.inicio, /^2026-05-15T12:00:00/)
  assert.deepEqual(f.filhos.map(x => x.nome), ['Onze', 'Riel'])
  assert.match(f.filhos[0].entradaEm, /^2026-05-15T12:00:00/)
  assert.match(f.filhos[1].entradaEm, /^2026-12-30T13:00:00/)
  assert.equal(f.filhos[1].acessoCodigo, 'plano_pago_familia')
  assert.equal(f.relatorio.filhos[1].entradaEm, f.filhos[1].entradaEm)
  assert.equal(f.relatorio.trialInicio, f.plano.trial.inicio)
})

test('filho novo durante teste herda fim da família e sem data não inventa entrada', () => {
  const f = resumirFamilia({
    uid: 'familia-teste',
    responsavel: {
      nomeResponsavel: 'Maria', email: 'maria@exemplo.com', status: 'ativo',
      trialInicio: ts('2026-12-28T09:00:00-03:00'),
    },
    criancas: [
      { id: 'a', nome: 'Ana', serie: '6ano', serieAno: 2026, status: 'ativo', criadoEm: ts('2026-12-28T09:00:00-03:00') },
      { id: 'b', nome: 'Bia', serie: '7ano', serieAno: 2026, status: 'ativo', criadoEm: ts('2026-12-30T09:00:00-03:00') },
      { id: 'c', nome: 'Caio', serie: '8ano', serieAno: 2026, status: 'ativo' },
    ],
    agora: new Date('2026-12-30T15:00:00-03:00'),
  })
  assert.equal(f.cadastroFamiliaOrigem, 'primeiro_filho')
  assert.equal(f.plano.trial.ativo, true)
  assert.equal(f.filhos.find(x => x.nome === 'Bia').acessoCodigo, 'teste_gratis_familia')
  const caio = f.filhos.find(x => x.nome === 'Caio')
  assert.equal(caio.entradaEm, null)
  assert.equal(caio.entradaRegistrada, false)
  assert.equal(f.filhos.at(-1).nome, 'Caio')
})

test('admin marca guardado fora do acesso sem apagar data de entrada', () => {
  const f = resumirFamilia({
    uid: 'familia-tres',
    responsavel: {
      nomeResponsavel: 'João', email: 'joao@exemplo.com', status: 'ativo',
      criadoEm: ts('2026-11-01T09:00:00-03:00'),
      trialInicio: ts('2026-11-01T09:00:00-03:00'),
    },
    criancas: [
      { id: 'a', nome: 'Ana', serie: '6ano', status: 'ativo', criadoEm: ts('2026-11-01T09:00:00-03:00'), assinaturaAtiva: true, assinaturaStatus: 'ativa', assinaturaInicio: ts('2026-11-10T09:00:00-03:00') },
      { id: 'b', nome: 'Bia', serie: '7ano', status: 'ativo', criadoEm: ts('2026-11-02T09:00:00-03:00'), acessoAte: ts('2027-01-10T09:00:00-03:00') },
      { id: 'c', nome: 'Caio', serie: '8ano', status: 'inativo', inativadoMotivo: 'escolha_primeiro_pagamento', criadoEm: ts('2026-11-03T09:00:00-03:00') },
    ],
    agora: AGORA,
  })
  const caio = f.filhos.find(x => x.nome === 'Caio')
  assert.equal(caio.guardado, true)
  assert.equal(caio.acessoTexto, 'Perfil guardado (sem acesso)')
  assert.match(caio.entradaEm, /^2026-11-03T12:00:00/)
  assert.equal(f.relatorio.criancasGuardadas, 1)
})

test('fila manual: valida limite, agendamento, várias famílias e chave idempotente', () => {
  const { validarPedidoMensagemAdmin } = require('./adminFamilias')
  const agora = new Date('2027-01-01T12:00:00-03:00')
  const ok = validarPedidoMensagemAdmin({
    titulo: 'Olá {nomeResponsavel}',
    corpo: '{nomeCrianca} fez {missoesSemana} missões nesta semana.',
    familiaIds: ['familia-a', 'familia-b', 'familia-a'],
    limite: 50,
    agendadoPara: '2027-01-01T13:00:00-03:00',
    origemTexto: 'escrever',
    chaveEnvio: 'envio-teste-123456',
  }, agora)
  assert.equal(ok.ok, true)
  assert.deepEqual(ok.familiaIds, ['familia-a', 'familia-b'])
  assert.equal(ok.limite, 50)
  assert.equal(validarPedidoMensagemAdmin({
    titulo: 'Olá', corpo: 'Mensagem válida aqui', filtro: 'todas',
    limite: 0, chaveEnvio: 'envio-teste-123456',
  }, agora).limite, 1)
  assert.equal(validarPedidoMensagemAdmin({
    titulo: 'Olá', corpo: 'Mensagem válida aqui', filtro: 'todas',
    agendadoPara: '2026-12-31T12:00:00-03:00', chaveEnvio: 'envio-teste-123456',
  }, agora).ok, false)
  assert.equal(validarPedidoMensagemAdmin({
    titulo: 'Olá', corpo: 'Mensagem válida aqui', filtro: 'todas',
  }, agora).ok, false)
})

test('fila manual: personalização só com dados reais e resumo sem e-mail', () => {
  const { personalizarMensagemManual, resumirJobMensagem } = require('./adminFamilias')
  assert.equal(
    personalizarMensagemManual(
      'Olá {nomeResponsavel}, {nomesCriancas} fizeram {missoesSemana} em {diasSemana} dias.',
      { nomeResponsavel: 'Thiago', nomesCriancas: 'Onze, Riel', missoesSemana: 5, diasSemana: 3 }),
    'Olá Thiago, Onze, Riel fizeram 5 em 3 dias.')
  const resumo = resumirJobMensagem({
    id: 'msg_123', titulo: 'Oi', corpo: 'Texto', status: 'aguardando',
    adminEmail: 'admin@exemplo.com', modoTeste: true, limite: 1,
    contadores: { selecionadas: 1, processadas: 0, celular: 0, caixaPainel: 0 },
  })
  assert.equal(resumo.modoTeste, true)
  assert.equal('adminEmail' in resumo, false)
})

test('fila manual: registro antigo sem status reconcilia como concluída, sem reenviar', () => {
  const { resumirJobMensagem, ehJobLegadoMensagem } = require('./adminFamilias')
  // Formato do Admin anterior à fila em lotes (29/12): envio na hora,
  // documento só com resultados, sem status nem contadores.
  const legado = {
    id: 'legado-29-12', titulo: 'Mensagem antiga', corpo: 'Texto',
    criadoEm: new Date('2026-12-29T15:00:00-03:00'),
    resultados: [
      { familiaId: 'a', status: 'aceito_firebase', guardadoPainel: true, aparelhos: 1, aparelhosTentados: 1 },
      { familiaId: 'b', status: 'guardado_painel', guardadoPainel: true },
      { familiaId: 'c', status: 'ignorado', guardadoPainel: false },
      { familiaId: 'd', status: 'falhou', guardadoPainel: false, aparelhos: 0, aparelhosTentados: 1, falhas: 1 },
    ],
  }
  assert.equal(ehJobLegadoMensagem(legado), true)
  const resumo = resumirJobMensagem(legado)
  assert.equal(resumo.legado, true)
  assert.equal(resumo.status, 'concluida')
  assert.deepEqual(resumo.contadores, {
    selecionadas: 4, processadas: 4, celular: 1, caixaPainel: 2,
    falhas: 1, pushFalhas: 1, ignoradas: 1,
  })
  assert.equal(resumo.concluidoEm, resumo.criadoEm)
  // Trabalho da fila nova nunca é legado, mesmo com resultados soltos.
  assert.equal(ehJobLegadoMensagem({ status: 'aguardando', resultados: [] }), false)
  assert.equal(resumirJobMensagem({ status: 'aguardando', contadores: {} }).legado, false)
})

test('cancelamento programada: ID legado aceito, estados idempotentes', () => {
  const { idMensagemManualValido, decidirCancelamentoMensagem } = require('./adminFamilias')
  assert.equal(idMensagemManualValido('msg_0123456789abcdef0123456789abcdef'), true)
  assert.equal(idMensagemManualValido('id-legado-da-fila'), true)
  assert.equal(idMensagemManualValido(''), false)
  assert.equal(idMensagemManualValido('a/b'), false)
  assert.deepEqual(decidirCancelamentoMensagem('aguardando'), { ok: true, status: 'cancelada' })
  assert.deepEqual(decidirCancelamentoMensagem('processando'), { ok: true, status: 'cancelando' })
  assert.equal(decidirCancelamentoMensagem('cancelando').jaCancelando, true)
  assert.equal(decidirCancelamentoMensagem('cancelada').jaCancelada, true)
  assert.equal(decidirCancelamentoMensagem('concluida').ok, false)
})

test('manual Luzinete simulada: push morto limpa aparelho, caixa entrega, sem falha total', async () => {
  const { processarEnvioMensagemManual, contadoresResultadoMensagem } = require('./adminFamilias')
  const token = 'token-registrado-antigo-com-mais-de-vinte-caracteres'
  const familia = {
    id: 'luzinete-simulada', tipo: 'familia', status: 'ativo',
    responsavel: 'Luzinete Oliveira', consentimentoMensagens: true, pushAtivado: true,
  }
  const removidos = []
  const [resultado] = await processarEnvioMensagemManual({
    familias: [familia],
    tokensPorFamilia: new Map([[familia.id, [token]]]),
    validacao: { titulo: 'Oi', corpo: 'Mensagem de teste', card: { id: 'boas-vindas' }, destino: '/pais' },
    visual: { url: '/pais', image: null, icon: 'i', badge: 'b', tag: 't', acaoTitulo: 'Ver' },
    guardarMensagemPainel: async () => 'msg-teste',
    limparTokensMortos: async (_familia, mortos) => { removidos.push(...mortos); return mortos.length },
    enviar: async () => ({
      successCount: 0, failureCount: 1,
      responses: [{ success: false, error: { code: 'messaging/registration-token-not-registered', message: 'gone' } }],
    }),
  })
  assert.equal(resultado.guardadoPainel, true)
  assert.equal(resultado.tokensMortosRemovidos, 1)
  assert.deepEqual(removidos, [token])
  assert.deepEqual(contadoresResultadoMensagem(resultado), {
    celular: 0, caixaPainel: 1, falhas: 0, pushFalhas: 1, ignoradas: 0,
  })
  assert.match(resultado.motivoTexto, /ficou guardada na caixa do painel/)
})
