// Push de teste do administrador.
//
// Este caminho existe só para o Thiago conferir, no próprio aparelho,
// como cada aviso aparece antes de confiar no envio agendado. Ele não
// é um atalho para avisar famílias: a callable exige admin, lê apenas
// os tokens do chamador, respeita a mesma trava config/push e não
// grava dedupe, lembrete, claim nem qualquer outro estado dos avisos
// reais. Renovação do Pix e carência do cartão são simulações
// visuais somente para o admin: usam o nome real da criança e dias
// simulados, sempre marcadas como teste, sem gravar nem forjar
// estado Pix/carência e sem tocar dedupe.

const {
  montarMensagemPush,
  montarMensagemRepeticao,
  montarMensagemRenovacaoPix,
  montarMensagemCarenciaCartao,
  montarApresentacaoPush,
  tokensPushValidos,
  consentimentoMensagensAtivo,
} = require('./push')

const TIPOS_PUSH_TESTE = [
  'teste',
  'quarta',
  'sexta',
  'renovacao_pix',
  'carencia_cartao',
  'repeticao',
]

const TEXTO_TESTE_SIMPLES =
  'Teste do EduPlay 🌱 — se você está vendo isto, os avisos funcionam neste aparelho.'

const DIAS_SIMULADOS_PUSH_TESTE = {
  renovacao_pix: 3,
  carencia_cartao: 2,
}

function marcarSimulacao(msg, tipoTeste) {
  const diasSimulados = DIAS_SIMULADOS_PUSH_TESTE[tipoTeste]
  return {
    title: `[TESTE] ${msg.title}`,
    body: `Simulação de teste (${diasSimulados} dias): ${msg.body} Isto é só um teste; nenhum pagamento foi alterado.`,
    simulacao: true,
    diasSimulados,
  }
}

function primeiroNome(crianca) {
  return String(crianca?.nome || 'Seu filho').trim().split(/\s+/)[0] || 'Seu filho'
}

function montarPushTeste({
  tipoTeste,
  nome,
  missoesSemana = 0,
  diasSemana = 0,
  responsavelId,
  semanaISO,
} = {}) {
  if (tipoTeste === 'teste') {
    return {
      tipoTeste,
      tipo: 'teste',
      title: 'EduPlay',
      body: TEXTO_TESTE_SIMPLES,
      visual: montarApresentacaoPush('teste'),
    }
  }
  if (tipoTeste === 'quarta' || tipoTeste === 'sexta') {
    const tipo = tipoTeste === 'quarta' ? 'lembrete-quarta' : 'resumo-sexta'
    const msg = montarMensagemPush({
      tipo, nome, missoesSemana, diasSemana, responsavelId, semanaISO,
    })
    return { tipoTeste, tipo, ...msg, visual: montarApresentacaoPush(tipo) }
  }
  if (tipoTeste === 'repeticao') {
    // A repetição real reaproveita o tipo do aviso original. No teste,
    // usamos a primeira repetição do resumo de sexta, com os números
    // reais da semana, mas sem agendar lembrete nenhum.
    const tipo = 'resumo-sexta'
    const msg = montarMensagemRepeticao({
      tipo, etapa: 1, nome, missoesSemana, responsavelId, semanaISO,
    })
    return { tipoTeste, tipo, ...msg, visual: montarApresentacaoPush(tipo, { repeticao: true }) }
  }
  if (tipoTeste === 'renovacao_pix') {
    const diasSimulados = DIAS_SIMULADOS_PUSH_TESTE.renovacao_pix
    const msg = montarMensagemRenovacaoPix({ nome, diasRestantes: diasSimulados })
    return {
      tipoTeste,
      tipo: 'renovacao-pix',
      ...marcarSimulacao(msg, tipoTeste),
      visual: montarApresentacaoPush('renovacao-pix'),
    }
  }
  if (tipoTeste === 'carencia_cartao') {
    const diasSimulados = DIAS_SIMULADOS_PUSH_TESTE.carencia_cartao
    const msg = montarMensagemCarenciaCartao({ nome, diasRestantes: diasSimulados })
    return {
      tipoTeste,
      tipo: 'carencia-cartao',
      ...marcarSimulacao(msg, tipoTeste),
      visual: montarApresentacaoPush('carencia-cartao'),
    }
  }
  return null
}

function montarPayloadPushTeste({ tokens, aviso, agora = new Date() }) {
  const { visual } = aviso
  const data = {
    title: aviso.title,
    body: aviso.body,
    tipo: aviso.tipo,
    tipoTeste: aviso.tipoTeste,
    // O service worker usa esta marca para não oferecer
    // “Receber depois” no teste: clicar nunca agenda lembrete real.
    teste: 'true',
    ...(aviso.simulacao
      ? { simulacao: 'true', diasSimulados: String(aviso.diasSimulados) }
      : {}),
    url: visual.url,
    icon: visual.icon,
    badge: visual.badge,
    image: visual.image,
    // Tag própria e única por disparo: teste repetido não substitui
    // o anterior em silêncio nem um aviso real na tela.
    tag: `${visual.tag}-${aviso.simulacao ? 'simulacao-teste' : 'teste'}-${agora.getTime()}`,
  }
  if (visual.acaoTitulo) data.acaoTitulo = visual.acaoTitulo
  return {
    tokens,
    data,
    webpush: {
      headers: { Urgency: 'high', TTL: '86400' },
      fcmOptions: { link: visual.link },
    },
  }
}

async function executarPushTesteAdmin({
  request,
  exigirAdmin,
  criarErro,
  lerConfigPush,
  lerResponsavel,
  lerCriancas,
  lerSemana,
  enviar,
  agora = new Date(),
} = {}) {
  exigirAdmin(request)

  const tipoTeste = request?.data?.tipo || 'teste'
  if (!TIPOS_PUSH_TESTE.includes(tipoTeste)) {
    throw criarErro('invalid-argument', 'Tipo de push de teste inválido.')
  }

  const config = await lerConfigPush()
  if (config?.ativado !== true) {
    throw criarErro(
      'failed-precondition',
      'Os avisos ainda estão desligados no servidor. Crie config/push com ativado: true antes de disparar o teste.',
    )
  }

  const uid = request.auth.uid
  const responsavel = await lerResponsavel(uid)
  if (!responsavel || responsavel.status === 'inativo') {
    throw criarErro('failed-precondition', 'Conta do administrador não encontrada ou inativa.')
  }
  // Teste admin também respeita a chavinha: desligada, nada sai,
  // mesmo se um token antigo ainda estiver guardado.
  if (!consentimentoMensagensAtivo(responsavel)) {
    throw criarErro(
      'failed-precondition',
      'A chavinha “Aceitar mensagens do EduPlay” está desligada nesta conta. Ligue em Config e tente de novo.',
    )
  }
  const tokens = tokensPushValidos(responsavel)
  if (!tokens.length) {
    throw criarErro(
      'failed-precondition',
      'A chavinha está ligada, mas nenhum aparelho está registrado nesta conta. Toque em “Receber também neste aparelho” em Config e tente de novo.',
    )
  }

  let aviso = null
  if (tipoTeste === 'teste') {
    aviso = montarPushTeste({ tipoTeste })
  } else {
    const criancas = await lerCriancas(uid)
    const ativas = (Array.isArray(criancas) ? criancas : [])
      .filter((c) => c && c.status !== 'inativo')

    if (tipoTeste === 'renovacao_pix' || tipoTeste === 'carencia_cartao') {
      const crianca = ativas[0]
      if (!crianca?.id) {
        throw criarErro(
          'failed-precondition',
          'Nenhuma criança ativa nesta conta para montar a simulação com o nome real.',
        )
      }
      // Simulação visual somente para o admin: não lê nem grava
      // estado Pix/carência, dedupe ou lembrete. Os dias são fixos
      // e o título/texto/tag deixam claro que é teste.
      aviso = montarPushTeste({ tipoTeste, nome: primeiroNome(crianca) })
    } else {
      const crianca = ativas[0]
      if (!crianca?.id) {
        throw criarErro(
          'failed-precondition',
          'Nenhuma criança ativa nesta conta para montar o aviso com dados reais.',
        )
      }
      const semana = await lerSemana(crianca.id, agora)
      aviso = montarPushTeste({
        tipoTeste,
        nome: primeiroNome(crianca),
        missoesSemana: semana?.missoesSemana,
        diasSemana: semana?.diasSemana,
        responsavelId: uid,
        semanaISO: semana?.semanaISO,
      })
    }
  }

  if (!aviso) {
    throw criarErro('failed-precondition', 'Não consegui montar esse push de teste com os dados reais da conta.')
  }

  const resultado = await enviar(montarPayloadPushTeste({ tokens, aviso, agora }))
  const respostas = Array.isArray(resultado?.responses) ? resultado.responses : []
  // Diagnóstico por aparelho sem expor token: só posição, sucesso e
  // código/mensagem do erro do FCM. "Aceito pelo FCM" não é o mesmo
  // que "apareceu na tela" — a tela confirma a segunda parte.
  const diagnostico = tokens.map((_, i) => {
    const r = respostas[i] || {}
    return {
      aparelho: i + 1,
      aceito: r.success === true,
      ...(r.success === true
        ? {}
        : {
            codigo: String(r.error?.code || 'sem-resposta-do-fcm'),
            detalhe: String(r.error?.message || 'O Firebase não detalhou a falha.').slice(0, 240),
          }),
    }
  })
  const enviados = Number.isFinite(resultado?.successCount)
    ? resultado.successCount
    : diagnostico.filter((d) => d.aceito).length
  if (enviados < 1) {
    const primeiro = diagnostico.find((d) => !d.aceito)
    throw criarErro(
      'unavailable',
      `O Firebase não aceitou o push de teste em nenhum aparelho (${primeiro?.codigo || 'sem detalhe'}). Confira se os avisos continuam ativados neste aparelho e tente de novo.`,
    )
  }

  return {
    ok: true,
    tipoTeste,
    tipo: aviso.tipo,
    title: aviso.title,
    body: aviso.body,
    ...(aviso.simulacao
      ? { simulacao: true, diasSimulados: aviso.diasSimulados }
      : {}),
    enviados,
    aparelhos: tokens.length,
    falhas: Math.max(0, tokens.length - enviados),
    diagnostico,
  }
}

module.exports = {
  TIPOS_PUSH_TESTE,
  TEXTO_TESTE_SIMPLES,
  DIAS_SIMULADOS_PUSH_TESTE,
  montarPushTeste,
  montarPayloadPushTeste,
  executarPushTesteAdmin,
}
