// Lógica pura da aba Admin "Famílias".
// A tela do admin nunca recebe código da criança, token push, PIN ou
// IDs de pagamento: só o resumo necessário para acompanhar cadastro,
// teste, plano, frequência e desenvolvimento.

const { diagnosticarAjusteCartao, resolverPreapprovalAtualFamilia } = require('./pagamentos')
const { planoValido, cartaoAtivo, cartaoAgendado, pixValido, expiracaoPix, fimTrial, diasUteisTrial, paraData } = require('./plano')
const { serieEfetiva, bimestreEfetivo } = require('./calendario')
const { montarApresentacaoPush, tokensPushValidos, consentimentoMensagensAtivo, tokenMorto } = require('./push')

const FILTROS_FAMILIAS = ['todas', 'teste', 'pagantes', 'pendentes', 'interessados', 'encerrados']
const CARDS_MENSAGEM_MANUAL = [
  { id: 'boas-vindas', nome: 'Boas-vindas 🌱', tipoPush: 'teste', destino: '/pais?secao=visao' },
  { id: 'ritmo', nome: 'Ritmo da semana', tipoPush: 'lembrete-quarta', destino: '/pais?secao=visao' },
  { id: 'resumo', nome: 'Resumo da semana', tipoPush: 'resumo-sexta', destino: '/pais?secao=relatorio' },
  { id: 'renovacao', nome: 'Continuidade do plano', tipoPush: 'renovacao-pix', destino: '/pais?secao=assinar' },
  { id: 'cuidado', nome: 'Cuidado e acolhimento', tipoPush: 'carencia-cartao', destino: '/pais?secao=assinar' },
  { id: 'lembrete', nome: 'Lembrete gentil', tipoPush: 'repeticao', destino: '/pais?secao=visao' },
]
const MODELOS_FINANCEIROS = {
  cancelamento: {
    titulo: 'Cancelamento confirmado 🌱',
    corpo: 'Recebemos seu pedido e a assinatura foi cancelada. Você continua com acesso até o fim do período já pago, sem nova cobrança. Obrigado por ter estudado com a gente.',
  },
  estorno: {
    titulo: 'Estorno solicitado 🌱',
    corpo: 'Seu estorno foi solicitado ao Mercado Pago. O prazo para aparecer depende do banco/meio de pagamento. Sentimos que não tenha funcionado desta vez e agradecemos a confiança.',
  },
  estorno_concluido: {
    titulo: 'Estorno concluído 🌱',
    corpo: 'O estorno foi concluído pelo Mercado Pago. Se ainda não aparecer, confira o prazo do seu banco. Obrigado por nos avisar e pela confiança.',
  },
}

const texto = (v, max = 160) => typeof v === 'string' ? v.trim().slice(0, max) : ''
const numero = (v) => Number.isFinite(Number(v)) ? Number(v) : 0
const iso = (v) => {
  const d = paraData(v)
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null
}
const emailNorm = (v) => texto(v, 254).toLowerCase()

function resumoProgresso(progresso = {}) {
  const percentuais = Array.isArray(progresso.historicoPercentuais)
    ? progresso.historicoPercentuais.filter(n => Number.isFinite(Number(n))).map(Number)
    : []
  const dias = Array.isArray(progresso.diasAtivos)
    ? [...new Set(progresso.diasAtivos.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort()
    : []
  const totalDias = Math.max(dias.length, Math.trunc(numero(progresso.totalDiasAtivosHistorico)))
  return {
    missoes: Math.max(0, Math.trunc(numero(progresso.missoesFeitas))),
    media: percentuais.length
      ? Math.round(percentuais.reduce((a, b) => a + b, 0) / percentuais.length)
      : null,
    sessoesAvaliadas: percentuais.length,
    diasUso: totalDias,
    diasSeguidos: Math.max(0, Math.trunc(numero(progresso.diasSeguidos))),
    ultimaAtividade: iso(progresso.ultimoAcesso) || (dias.length ? `${dias[dias.length - 1]}T12:00:00-03:00` : null),
  }
}

function estadoPlanoFamilia(criancas, responsavel, agora) {
  const ativas = criancas.filter(c => c.status !== 'inativo')
  const base = ativas.length ? ativas : criancas
  const trialInicio = paraData(responsavel?.trialInicio) ||
    base.map(c => paraData(c.trialInicioResponsavel) || paraData(c.trialInicio) || paraData(c.criadoEm))
      .filter(Boolean).sort((a, b) => a - b)[0] || null
  const trialFim = trialInicio ? fimTrial(trialInicio) : null
  const emTrial = !!trialInicio && trialInicio <= agora && diasUteisTrial(trialInicio, agora) < 5 &&
    base.some(c => planoValido(c, agora, { trialInicioResponsavel: trialInicio }))
  const pix = base.find(c => pixValido(c, agora))
  const cartao = base.find(c => cartaoAtivo(c, agora))
  const agendado = base.find(c => cartaoAgendado(c, agora))
  const metodo = cartao ? 'cartao' : pix ? 'pix' : agendado ? 'cartao_agendado' : null
  const pagante = !!(cartao || pix)

  const filhosCartao = base.filter(c => ['ativa', 'agendada'].includes(c.assinaturaStatus))
  const diagGravado = responsavel?.ajusteCartaoDiagnostico || null
  const preapprovalRegistrado = !!resolverPreapprovalAtualFamilia({ responsavel, criancas })
  // Diagnóstico de data: recalcula a partir do que foi gravado na
  // conferência (status/valor/data do MP) e do período pago atual da
  // família, sem expor ID de pagamento nem e-mail.
  const periodoPagoAte = base
    .map(c => paraData(c.cartaoPeriodoPagoAte)).filter(Boolean)
    .sort((a, b) => b - a)[0] || null
  const diagnostico = filhosCartao.length ? diagnosticarAjusteCartao({
    temCartao: true,
    preapprovalId: preapprovalRegistrado ? 'registrado' : null,
    statusPreapproval: diagGravado?.statusPreapproval || null,
    valorContratado: diagGravado?.valorContratado ?? null,
    moedaContratada: diagGravado?.moedaContratada || 'BRL',
    qtdFilhosAtivos: diagGravado?.qtdFilhosAtivos || Math.max(1, ativas.length),
    periodo: diagGravado?.periodo || 'mensal',
    erroMP: diagGravado?.motivo === 'erro_mp',
    proximaCobrancaMP: diagGravado?.proximaCobrancaMPInformada == null
      ? undefined
      : diagGravado.proximaCobrancaMPInformada
        ? (diagGravado.proximaCobrancaMP || 'data-invalida')
        : null,
    periodoPagoAte,
    agora,
  }) : null
  const ajusteCartao = filhosCartao.length ? {
    confirmado: diagGravado?.confirmado === true,
    pendente: diagGravado?.confirmado !== true || diagnostico.revisarData,
    motivo: diagGravado?.motivo || (preapprovalRegistrado
      ? 'aguardando_confirmacao_mp' : 'sem_preapproval_atual'),
    textoAdmin: diagnostico.textoAdmin,
    textoDataAdmin: diagnostico.textoDataAdmin,
    qtdFilhosAtivos: diagGravado?.qtdFilhosAtivos || Math.max(1, ativas.length),
    valorAlvo: diagGravado?.valorAlvo || null,
    periodo: diagGravado?.periodo || 'mensal',
    temPreapprovalAtualRegistrado: preapprovalRegistrado,
    statusPreapproval: diagGravado?.statusPreapproval || null,
    proximaCobrancaMP: diagnostico.proximaCobrancaMP,
    periodoPagoAte: diagnostico.periodoPagoAte,
    divergenciaDias: diagnostico.divergenciaDias,
    dataMPVencida: diagnostico.dataMPVencida,
    revisarData: diagnostico.revisarData,
    atualizadoEm: iso(diagGravado?.atualizadoEm),
  } : null
  return {
    pagante,
    metodo,
    planoValido: base.some(c => planoValido(c, agora, { trialInicioResponsavel: trialInicio })),
    trial: {
      inicio: iso(trialInicio),
      fim: iso(trialFim),
      diaAtual: emTrial ? Math.min(5, diasUteisTrial(trialInicio, agora) + 1) : null,
      totalDiasUteis: 5,
      ativo: emTrial,
      encerrado: !!trialInicio && !emTrial && !pagante,
    },
    pixExpiraEm: pix ? iso(expiracaoPix(pix)) : null,
    pixExpiraEmUltimo: iso(base.map(c => expiracaoPix(c)).filter(Boolean).sort((a, b) => b - a)[0]),
    assinaturaCanceladaEm: iso(base.map(c => paraData(c.assinaturaCanceladaEm)).filter(Boolean).sort((a, b) => b - a)[0]),
    cartaoStatus: cartao?.assinaturaStatus || agendado?.assinaturaStatus || base[0]?.assinaturaStatus || null,
    primeiraCobrancaEm: iso(agendado?.primeiraCobrancaCartaoEm || agendado?.assinaturaCartaoInicio),
    ajusteCartao,
  }
}

function categoriaFamilia({ responsavel, plano }) {
  if (responsavel?.status === 'excluido') return 'encerrados'
  if (responsavel?.status === 'inativo') return 'encerrados'
  if (plano.pagante) return 'pagantes'
  if (plano.trial.ativo) return 'teste'
  return 'encerrados'
}

// Destaques para o admin saber quem é quem sem abrir cada família.
function alertasFamilia({ status, plano, consentimentoDesligado, agora }) {
  const alertas = []
  const dia = 86400000
  if (status === 'inativo') alertas.push({ tipo: 'desistiu', texto: 'Conta desativada' })
  if (status === 'excluido') alertas.push({ tipo: 'desistiu', texto: 'Conta excluída' })
  if (['cancelled', 'paused'].includes(plano.cartaoStatus)) {
    alertas.push({ tipo: 'desistiu', texto: 'Assinatura cancelada/pausada' })
  }
  if (status === 'ativo' && !plano.pagante && !plano.trial.ativo && plano.trial.encerrado) {
    alertas.push({ tipo: 'pendente', texto: 'Pendente: teste acabou, sem plano' })
  }
  const pixFim = plano.pixExpiraEm ? new Date(plano.pixExpiraEm) : null
  if (pixFim && pixFim - agora <= 7 * dia && pixFim > agora) {
    alertas.push({ tipo: 'renovacao', texto: 'Pix vence em até 7 dias: renovação perto' })
  }
  const pixUltimo = plano.pixExpiraEmUltimo ? new Date(plano.pixExpiraEmUltimo) : null
  if (!plano.pagante && pixUltimo && pixUltimo <= agora) {
    alertas.push({ tipo: 'renovacao', texto: 'Não renovou: Pix venceu' })
  }
  if (plano.ajusteCartao?.revisarData) {
    alertas.push({ tipo: 'alteracao', texto: `Revisar data do cartão: ${plano.ajusteCartao.textoDataAdmin || plano.ajusteCartao.textoAdmin}` })
  } else if (plano.ajusteCartao?.pendente) {
    alertas.push({ tipo: 'alteracao', texto: `Ajuste do cartão não confirmado: ${plano.ajusteCartao.textoAdmin}` })
  }
  if (consentimentoDesligado) {
    alertas.push({ tipo: 'alteracao', texto: 'Desligou as mensagens do EduPlay' })
  }
  return alertas
}

function estadoAcessoFilhoAdmin(crianca, plano, agora) {
  const guardado = crianca.status === 'inativo' &&
    crianca.inativadoMotivo === 'escolha_primeiro_pagamento'
  if (guardado) return { codigo: 'guardado', texto: 'Perfil guardado (sem acesso)', guardado: true }
  if (crianca.status === 'inativo') {
    return { codigo: 'inativo', texto: 'Perfil inativo (sem acesso)', guardado: false }
  }
  const trialInicio = paraData(plano?.trial?.inicio)
  const acessoValido = planoValido(crianca, agora, { trialInicioResponsavel: trialInicio })
  if (acessoValido && plano?.pagante) {
    return { codigo: 'plano_pago_familia', texto: 'Acesso pelo plano pago da família', guardado: false }
  }
  if (acessoValido && plano?.trial?.ativo) {
    return { codigo: 'teste_gratis_familia', texto: 'Acesso pelo teste grátis da família', guardado: false }
  }
  if (acessoValido) {
    return { codigo: 'acesso_liberado', texto: 'Acesso liberado', guardado: false }
  }
  return { codigo: 'sem_acesso', texto: 'Ativo, sem acesso no momento', guardado: false }
}

function resumirFamilia({ uid, responsavel = {}, criancas = [], progressos = {}, interessado = null, agora = new Date() }) {
  const plano = estadoPlanoFamilia(criancas, responsavel, agora)
  const filhos = criancas.map(c => {
    const acesso = estadoAcessoFilhoAdmin(c, plano, agora)
    const entradaEm = iso(c.criadoEm)
    return {
      nome: texto(c.nome, 80) || 'Criança',
      serie: serieEfetiva(c, agora),
      bimestre: bimestreEfetivo(c.bimestreManual, agora),
      status: c.status === 'inativo' ? 'inativo' : 'ativo',
      // Data própria do perfil. Filho antigo sem criadoEm fica null:
      // a tela diz "não registrada", sem emprestar a data da família.
      criadoEm: entradaEm,
      entradaEm,
      entradaRegistrada: !!entradaEm,
      guardado: acesso.guardado,
      acessoCodigo: acesso.codigo,
      acessoTexto: acesso.texto,
      desenvolvimento: resumoProgresso(progressos[c.id] || {}),
    }
  }).sort((a, b) => {
    if (!a.entradaEm && !b.entradaEm) return a.nome.localeCompare(b.nome, 'pt-BR')
    if (!a.entradaEm) return 1
    if (!b.entradaEm) return -1
    return a.entradaEm.localeCompare(b.entradaEm) || a.nome.localeCompare(b.nome, 'pt-BR')
  })
  const responsavelCriadoEm = iso(responsavel.criadoEm)
  const primeiroFilhoEm = filhos.map(f => f.entradaEm).filter(Boolean).sort()[0] || null
  const cadastroFamiliaEm = responsavelCriadoEm || primeiroFilhoEm
  const cadastroFamiliaOrigem = responsavelCriadoEm
    ? 'responsavel'
    : primeiroFilhoEm ? 'primeiro_filho' : 'nao_registrado'
  const desenvolvimento = filhos.reduce((acc, f) => {
    acc.missoes += f.desenvolvimento.missoes
    acc.diasUso = Math.max(acc.diasUso, f.desenvolvimento.diasUso)
    acc.diasSeguidos = Math.max(acc.diasSeguidos, f.desenvolvimento.diasSeguidos)
    if (f.desenvolvimento.media != null) {
      acc.somaMedia += f.desenvolvimento.media * Math.max(1, f.desenvolvimento.sessoesAvaliadas)
      acc.pesoMedia += Math.max(1, f.desenvolvimento.sessoesAvaliadas)
    }
    if (!acc.ultimaAtividade || String(f.desenvolvimento.ultimaAtividade) > acc.ultimaAtividade) {
      acc.ultimaAtividade = f.desenvolvimento.ultimaAtividade
    }
    return acc
  }, { missoes: 0, diasUso: 0, diasSeguidos: 0, somaMedia: 0, pesoMedia: 0, ultimaAtividade: null })
  const status = responsavel.status === 'excluido' ? 'excluido'
    : responsavel.status === 'inativo' ? 'inativo' : 'ativo'
  return {
    id: uid,
    tipo: 'familia',
    responsavel: status === 'excluido' ? 'Conta excluída' : texto(responsavel.nomeResponsavel, 120) || 'Responsável',
    email: status === 'excluido' ? '' : emailNorm(responsavel.email),
    status,
    categoria: categoriaFamilia({ responsavel, plano }),
    // criadoEm mantém compatibilidade/ordenação. Os campos nomeados
    // abaixo impedem confundir cadastro da família, teste grátis da
    // família e entrada individual de cada filho.
    criadoEm: cadastroFamiliaEm,
    responsavelCriadoEm,
    cadastroFamiliaEm,
    cadastroFamiliaOrigem,
    desativadoEm: iso(responsavel.desativadoEm),
    // Admin reflete a chavinha sem expor token: consentimento da
    // conta, quando foi mexido e quantos aparelhos estão registrados.
    // Conta antiga com aparelho e sem campo conta como ligada.
    pushAtivado: tokensPushValidos(responsavel).length > 0,
    aparelhosPush: tokensPushValidos(responsavel).length,
    consentimentoMensagens: consentimentoMensagensAtivo(responsavel),
    // Desligou de propósito é diferente de nunca ligou: quem desligou
    // não recebe nem na caixa do painel; quem nunca ligou recebe a
    // mensagem guardada no painel, sem notificação forçada.
    consentimentoDesligadoExplicito: responsavel.consentimentoMensagens === false,
    consentimentoMensagensEm: iso(responsavel.consentimentoMensagensEm),
    mensagensAtivas: consentimentoMensagensAtivo(responsavel) &&
      tokensPushValidos(responsavel).length > 0,
    filhos,
    desenvolvimento: {
      missoes: desenvolvimento.missoes,
      media: desenvolvimento.pesoMedia ? Math.round(desenvolvimento.somaMedia / desenvolvimento.pesoMedia) : null,
      diasUso: desenvolvimento.diasUso,
      diasSeguidos: desenvolvimento.diasSeguidos,
      ultimaAtividade: desenvolvimento.ultimaAtividade,
    },
    plano,
    alertas: alertasFamilia({
      status, plano,
      consentimentoDesligado: responsavel.consentimentoMensagens === false,
      agora,
    }),
    // Relatório ao clicar no nome. Gasto e custo de IA por família
    // não são gravados hoje: mostra o registro que existe, sem inventar.
    relatorio: {
      desde: cadastroFamiliaEm,
      cadastroFamiliaEm,
      cadastroFamiliaOrigem,
      responsavelCriadoEm,
      trialInicio: plano.trial.inicio,
      trialFim: plano.trial.fim,
      filhos,
      totalCriancas: filhos.length,
      criancasAtivas: filhos.filter(f => f.status === 'ativo').length,
      criancasGuardadas: filhos.filter(f => f.guardado).length,
      pagamentosPixRegistrados: Array.isArray(responsavel.pixHistorico) ? responsavel.pixHistorico.length : 0,
      gastoRegistrado: null,
      usoIA: {
        missoesFeitas: desenvolvimento.missoes,
        custoRegistrado: null,
      },
    },
    interesseDemo: interessado ? resumirInteresse(interessado) : null,
  }
}

function resumirInteresse(dados = {}) {
  return {
    email: emailNorm(dados.email),
    serie: texto(dados.serie, 20),
    bimestre: texto(dados.bimestre, 20),
    disciplina: texto(dados.disciplina, 40),
    origem: texto(dados.origem, 40) || 'demo',
    status: texto(dados.status, 40),
    consentimentoNovidades: dados.consentimentoNovidades === true,
    criadoEm: iso(dados.criadoEm),
    demoGeradaEm: iso(dados.demoGeradaEm),
  }
}

function resumirInteressado(id, dados = {}) {
  const interesse = resumirInteresse(dados)
  return {
    id: `demo:${id}`,
    tipo: 'interessado',
    responsavel: 'Interessado da demonstração',
    email: interesse.email,
    status: 'interessado',
    categoria: 'interessados',
    criadoEm: interesse.criadoEm,
    responsavelCriadoEm: null,
    cadastroFamiliaEm: null,
    cadastroFamiliaOrigem: 'nao_registrado',
    pushAtivado: false,
    aparelhosPush: 0,
    consentimentoMensagens: interesse.consentimentoNovidades,
    consentimentoDesligadoExplicito: false,
    consentimentoMensagensEm: null,
    mensagensAtivas: false,
    filhos: [],
    desenvolvimento: { missoes: 0, media: null, diasUso: 0, diasSeguidos: 0, ultimaAtividade: interesse.demoGeradaEm },
    plano: { pagante: false, metodo: null, planoValido: false, trial: { inicio: null, fim: null, diaAtual: null, totalDiasUteis: 5, ativo: false, encerrado: false } },
    interesseDemo: interesse,
  }
}

const semAcento = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
function filtrarFamilias(familias, { filtro = 'todas', busca = '' } = {}) {
  const f = FILTROS_FAMILIAS.includes(filtro) ? filtro : 'todas'
  const termo = semAcento(texto(busca, 120))
  return familias.filter(item => {
    // Interessado que depois se cadastrou continua no filtro
    // Interessados (interesse anexado), sem duplicar no total.
    const noFiltro = f === 'todas' || item.categoria === f ||
      (f === 'interessados' && !!item.interesseDemo) ||
      (f === 'pendentes' && item.tipo === 'familia' && item.status === 'ativo' &&
        !item.plano?.pagante && !item.plano?.trial?.ativo)
    if (!noFiltro) return false
    if (!termo) return true
    const alvo = [item.responsavel, item.email, item.status, item.categoria, item.plano?.metodo,
      ...(item.filhos || []).flatMap(x => [x.nome, x.serie, x.bimestre]),
      item.interesseDemo?.disciplina, item.interesseDemo?.serie, item.interesseDemo?.email]
      .filter(Boolean).join(' ')
    return semAcento(alvo).includes(termo)
  })
}

function contagensFamilias(familias = []) {
  const lista = Array.isArray(familias) ? familias : []
  // A lista já vem deduplicada por e-mail: quem fez demo e depois
  // cadastro é uma família só, com interesseDemo anexado. Por isso o
  // total de pessoas é o tamanho da lista, sem somar interessados de novo.
  const interessadosDemo = lista.filter(f => f.tipo === 'interessado' || f.interesseDemo).length
  const emTeste = lista.filter(f => f.categoria === 'teste').length
  const pagantes = lista.filter(f => f.categoria === 'pagantes').length
  const encerrados = lista.filter(f => f.categoria === 'encerrados').length
  const comTesteIniciado = lista.filter(f => f.tipo === 'familia' && f.plano?.trial?.inicio).length
  return {
    interessadosDemo,
    emTeste,
    pagantes,
    encerrados,
    totalPessoas: lista.length,
    conversaoTestePagante: {
      pagantes,
      denominador: comTesteIniciado,
      percentual: comTesteIniciado ? Math.round((pagantes / comTesteIniciado) * 1000) / 10 : null,
    },
  }
}

function validarMensagemManual(dados = {}) {
  const card = CARDS_MENSAGEM_MANUAL.find(c => c.id === dados.cardId) || CARDS_MENSAGEM_MANUAL[0]
  const titulo = texto(dados.titulo, 90)
  const corpo = texto(dados.corpo, 500)
  if (!titulo) return { ok: false, erro: 'Informe o título da mensagem.' }
  if (corpo.length < 10) return { ok: false, erro: 'Escreva uma mensagem com pelo menos 10 caracteres.' }
  const destino = ['/pais?secao=visao', '/pais?secao=relatorio', '/pais?secao=assinar', '/pais?secao=config']
    .includes(dados.destino) ? dados.destino : card.destino
  return { ok: true, card, titulo, corpo, destino }
}

function apresentacaoMensagemManual(card, destino) {
  const visual = montarApresentacaoPush(card.tipoPush, { repeticao: card.id === 'lembrete' })
  return {
    ...visual,
    url: '/pais?secao=visao&mensagem=ultima',
    link: `https://eduplay.olloapp.com.br${destino}`,
    tag: `eduplay-manual-${card.id}`,
    acaoTitulo: 'Ver no EduPlay',
  }
}

function podeReceberMensagemManual(familia) {
  return familia?.tipo === 'familia' && familia.status === 'ativo' &&
    familia.pushAtivado === true && familia.consentimentoMensagens === true
}

const MOTIVOS_MENSAGEM_MANUAL = {
  sem_push: 'Guardada na caixa de mensagens do painel: nenhum aparelho registrado para notificar. A família vê ao entrar no painel.',
  sem_consentimento: 'Guardada na caixa de mensagens do painel: chavinha desligada, sem notificação no celular. A família vê ao entrar no painel.',
  conta_inativa: 'Não recebeu: conta desativada ou excluída.',
  interessado_demo: 'Não recebeu: interessado do demo ainda não tem cadastro/push.',
  falhou: 'Não recebeu: o Firebase recusou o envio para os aparelhos.',
}
function motivoNaoRecebeMensagem(familia) {
  if (familia?.tipo !== 'familia') return 'interessado_demo'
  if (familia.status !== 'ativo') return 'conta_inativa'
  // Decisão de Thiago (2026-12-29): desligar a chavinha para só a
  // notificação no celular; a mensagem continua guardada na caixa
  // do painel e o card flutuante volta em toda visita até aceitar.
  return null
}
function recebePushMensagem(familia) {
  return familia?.tipo === 'familia' && familia.status === 'ativo' &&
    familia.pushAtivado === true && familia.consentimentoMensagens === true
}
function orientacaoErroFCM(codigo) {
  const c = String(codigo || '')
  if (c === 'messaging/registration-token-not-registered' ||
      c === 'messaging/invalid-registration-token') {
    return 'Aparelho antigo ou registro apagado. Peça para a família abrir Config → “Aceitar mensagens do EduPlay”, desligar e ligar de novo neste aparelho. O registro morto foi removido da conta.'
  }
  if (c === 'messaging/invalid-argument') {
    return 'O Firebase recusou o registro deste aparelho como inválido. Peça para desligar e ligar a chavinha em Config para registrar de novo; o registro inválido foi removido.'
  }
  if (c === 'messaging/sender-id-mismatch' || c === 'messaging/mismatched-credential') {
    return 'Este aparelho foi registrado para outro projeto/chave. Peça para desligar e ligar a chavinha em Config neste aparelho para registrar de novo.'
  }
  if (c === 'messaging/quota-exceeded' || c === 'messaging/message-rate-exceeded') {
    return 'Limite temporário do Firebase. Espere um pouco e tente de novo; não é a família que bloqueou.'
  }
  if (c === 'messaging/invalid-apns-credentials' || c === 'messaging/third-party-auth-error') {
    return 'Configuração de push do servidor recusada pelo Firebase. Confira a chave/credencial do projeto antes de tentar de novo.'
  }
  if (c === 'messaging/unavailable' || c === 'messaging/internal-error' || c === 'messaging/unknown-error') {
    return 'Firebase indisponível neste momento. Tente de novo em alguns minutos.'
  }
  return 'Confira o código acima; se repetir, peça para a família desligar e ligar a chavinha em Config neste aparelho.'
}

function diagnosticarEnvioFCM(envio, tokens) {
  const respostas = Array.isArray(envio?.responses) ? envio.responses : []
  return tokens.map((token, i) => {
    const r = respostas[i] || {}
    const aceito = r.success === true
    const codigo = aceito ? null : String(r.error?.code || 'sem-resposta-do-fcm').slice(0, 120)
    return {
      aparelho: i + 1,
      aceito,
      ...(aceito ? {} : {
        codigo,
        detalhe: String(r.error?.message || 'O Firebase não detalhou a falha.').slice(0, 240),
        orientacao: orientacaoErroFCM(codigo),
        tokenMorto: tokenMorto(codigo),
      }),
      _token: token,
    }
  })
}

// Caminho completo testável sem Firebase real: seleção, consentimento,
// payload e resultado por destinatário. O index injeta banco/FCM.
async function processarEnvioMensagemManual({
  familias = [], tokensPorFamilia = new Map(), validacao, visual,
  enviar, agora = Date.now(),
  confirmarConsentimentoAtual = null,
  limparTokensMortos = null,
  guardarMensagemPainel = null,
}) {
  const resultados = []
  for (const familia of familias) {
    const base = { familiaId: familia.id, responsavel: familia.responsavel || 'Responsável' }
    const motivo = motivoNaoRecebeMensagem(familia)
    if (motivo) {
      resultados.push({ ...base, status: 'ignorado', motivo, motivoTexto: MOTIVOS_MENSAGEM_MANUAL[motivo] })
      continue
    }
    let tokens = recebePushMensagem(familia)
      ? tokensPushValidos({ pushTokens: tokensPorFamilia.get(familia.id) || [] }) : []
    // A família pode desligar a chavinha entre a listagem e o envio:
    // confere de novo antes de mandar.
    // Sem aparelho não barra mais: a mensagem fica na caixa do painel.
    if (tokens.length && confirmarConsentimentoAtual) {
      const atual = await confirmarConsentimentoAtual(familia, tokens)
      // Desligou entre a listagem e o envio: sem push, mas a
      // mensagem ainda fica guardada na caixa do painel.
      tokens = atual?.ok ? tokensPushValidos({ pushTokens: atual.tokens || tokens }) : []
    }
    // Persistência: toda mensagem manual aceita fica guardada na caixa
    // do painel da família (com selo de nova), tenha push ou não.
    // Não força notificação: sem permissão, só aparece ao entrar.
    let guardadoPainel = false
    let mensagemPainelId = null
    if (guardarMensagemPainel) {
      const guardada = await guardarMensagemPainel(familia, {
        titulo: validacao.titulo, corpo: validacao.corpo,
        cardId: validacao.card.id, destino: visual.url, imagem: visual.image,
      }).catch(() => false)
      guardadoPainel = !!guardada
      mensagemPainelId = typeof guardada === 'string' ? guardada : null
    }
    // Toque na notificação abre a caixa já com este card aberto.
    const urlClique = mensagemPainelId
      ? `/pais?secao=visao&mensagem=${encodeURIComponent(mensagemPainelId)}`
      : visual.url
    if (!tokens.length) {
      resultados.push({
        ...base,
        status: guardadoPainel ? 'guardado_painel' : 'falhou',
        motivo: familia.consentimentoDesligadoExplicito ? 'sem_consentimento' : 'sem_push', guardadoPainel,
        motivoTexto: guardadoPainel ? MOTIVOS_MENSAGEM_MANUAL[familia.consentimentoDesligadoExplicito ? 'sem_consentimento' : 'sem_push']
          : 'Não recebeu: nenhum aparelho registrado e não consegui guardar na caixa do painel. Tente de novo.',
      })
      continue
    }
    try {
      const envio = await enviar({
        tokens,
        data: {
          title: validacao.titulo, body: validacao.corpo, tipo: 'manual-admin',
          card: validacao.card.id, url: urlClique, icon: visual.icon,
          badge: visual.badge, image: visual.image,
          tag: `${visual.tag}-${agora}`, acaoTitulo: visual.acaoTitulo,
        },
        webpush: { headers: { Urgency: 'high', TTL: '86400' }, fcmOptions: { link: `https://eduplay.olloapp.com.br${urlClique}` } },
      })
      const diagnosticoBruto = diagnosticarEnvioFCM(envio, tokens)
      const aceitos = diagnosticoBruto.filter(d => d.aceito).length
      const falhas = diagnosticoBruto.length - aceitos
      const mortos = diagnosticoBruto.filter(d => d.tokenMorto).map(d => d._token)
      let tokensMortosRemovidos = 0
      if (mortos.length && limparTokensMortos) {
        // Token morto não pode ficar envenenando todo envio seguinte
        // ("Firebase recusou para vários" a cada tentativa).
        tokensMortosRemovidos = await limparTokensMortos(familia, mortos)
          .then(n => Number(n) || mortos.length).catch(() => 0)
      }
      const diagnostico = diagnosticoBruto.map(({ _token, ...d }) => d)
      // Parcial NÃO é sucesso: um aparelho aceito e outro recusado
      // aparece como parcial, com código e orientação por aparelho.
      const status = aceitos === 0 ? 'falhou'
        : falhas > 0 ? 'parcial_firebase' : 'aceito_firebase'
      const codigos = [...new Set(diagnostico.filter(d => !d.aceito).map(d => d.codigo))]
      resultados.push({
        ...base, status, guardadoPainel,
        aparelhos: aceitos,
        aparelhosTentados: tokens.length,
        falhas,
        diagnostico,
        tokensMortosRemovidos,
        exibidoConfirmado: false,
        ...(status === 'falhou' ? {
          motivo: 'falhou',
          motivoTexto: `A notificação não chegou: o Firebase recusou todos os ${tokens.length} aparelho(s) (${codigos.join(', ')}).${guardadoPainel ? ' A mensagem ficou guardada na caixa do painel da família.' : ''} Veja a orientação por aparelho abaixo.`,
        } : status === 'parcial_firebase' ? {
          motivo: 'parcial',
          motivoTexto: `Parcial: o Firebase aceitou ${aceitos} de ${tokens.length} aparelho(s) e recusou ${falhas} (${codigos.join(', ')}). Aceito pelo Firebase não confirma que apareceu na tela.`,
        } : {
          motivoTexto: 'Aceito pelo Firebase em todos os aparelhos registrados. Isso não confirma que a notificação apareceu na tela; só a família pode confirmar.',
        }),
      })
    } catch (err) {
      const codigo = String(err.code || 'erro-envio').slice(0, 120)
      resultados.push({
        ...base, status: 'falhou', motivo: codigo, guardadoPainel,
        aparelhos: 0, aparelhosTentados: tokens.length, falhas: tokens.length,
        diagnostico: tokens.map((_, i) => ({
          aparelho: i + 1, aceito: false, codigo,
          detalhe: String(err.message || 'O Firebase não detalhou a falha.').slice(0, 240),
          orientacao: orientacaoErroFCM(codigo),
        })),
        exibidoConfirmado: false,
        motivoTexto: `Não recebeu: o envio falhou antes da resposta por aparelho (${codigo}). ${orientacaoErroFCM(codigo)}`,
      })
    }
  }
  return resultados
}


function validarSolicitacaoFinanceira(dados = {}) {
  const tipo = ['cancelamento', 'estorno'].includes(dados.tipo) ? dados.tipo : null
  if (!tipo) return { ok: false, erro: 'Tipo financeiro inválido.' }
  const solicitante = texto(dados.solicitante, 160)
  const motivo = texto(dados.motivo, 500)
  if (!solicitante) return { ok: false, erro: 'Informe quem pediu.' }
  if (motivo.length < 5) return { ok: false, erro: 'Informe o motivo do pedido.' }
  const valor = dados.valor == null || dados.valor === '' ? null : Number(dados.valor)
  if (valor != null && (!Number.isFinite(valor) || valor <= 0 || valor > 10000)) {
    return { ok: false, erro: 'Valor inválido.' }
  }
  return {
    ok: true,
    tipo,
    solicitante,
    motivo,
    valor: valor == null ? null : Math.round(valor * 100) / 100,
    metodo: ['pix', 'cartao', 'automatico'].includes(dados.metodo) ? dados.metodo : 'automatico',
    modeloMensagem: MODELOS_FINANCEIROS[dados.modeloMensagem] ? dados.modeloMensagem : tipo,
  }
}

// Questionário obrigatório antes de cancelar/reembolsar: alternativas
// fechadas (whitelist) + motivo digitado com as próprias palavras.
// Os ids são estáveis; os rótulos entram no motivo legível gravado,
// para o admin entender mesmo se os textos mudarem no futuro.
const OPCOES_QUESTIONARIO_CANCELAMENTO = {
  motivoPrincipal: {
    preco: 'Preço / não cabe no orçamento agora',
    nao_usou: 'Meu filho quase não usou',
    nao_evoluiu: 'Não percebi evolução nos estudos',
    dificuldade_uso: 'Dificuldade para usar o EduPlay',
    conteudo: 'O conteúdo não ajudou como eu esperava',
    problema_tecnico: 'Problema técnico (acesso, erro, cobrança)',
    rotina: 'Mudou a rotina da família/escola',
    outro: 'Outro motivo',
  },
  oQueNaoFuncionou: {
    missoes: 'As missões/atividades',
    explicacoes: 'As explicações e correções',
    relatorios: 'Os relatórios/acompanhamento',
    acesso_tecnico: 'Acesso ou funcionamento no aparelho',
    preco_valor: 'O preço pelo que entrega',
    rotina: 'Encaixar na rotina',
    nada_especifico: 'Nada específico',
    outro: 'Outra coisa',
  },
  tentouEquipe: {
    sim_nao_resolveu: 'Sim, falei e não resolveu',
    sim_sem_resposta: 'Sim, falei e fiquei sem resposta',
    nao: 'Não tentei falar com a equipe',
    nao_sabia: 'Não sabia como falar com a equipe',
  },
  oQueFariaContinuar: {
    preco_menor: 'Um preço menor',
    pausa: 'Poder pausar por um tempo',
    ajuda_uso: 'Ajuda para usar melhor',
    melhorar_conteudo: 'Melhorar o conteúdo/atividades',
    resolver_problema: 'Resolver o problema que tive',
    nada: 'Nada faria continuar agora',
    outro: 'Outra coisa',
  },
}

function validarPedidoFinanceiroResponsavel(dados = {}) {
  const tipoBruto = dados.tipo === 'reembolso' ? 'estorno' : dados.tipo
  const tipo = ['cancelamento', 'estorno'].includes(tipoBruto) ? tipoBruto : null
  if (!tipo) return { ok: false, erro: 'Escolha cancelar o plano ou pedir reembolso.' }
  const q = dados.questionario && typeof dados.questionario === 'object' && !Array.isArray(dados.questionario)
    ? dados.questionario : null
  if (!q) {
    return { ok: false, erro: 'Responda o questionário antes de enviar o pedido. Se a tela estiver antiga, atualize a página e tente de novo.' }
  }
  const escolha = (campo, pergunta) => {
    const valor = typeof q[campo] === 'string' ? q[campo] : ''
    return OPCOES_QUESTIONARIO_CANCELAMENTO[campo][valor]
      ? { valor, rotulo: OPCOES_QUESTIONARIO_CANCELAMENTO[campo][valor] }
      : { erro: `Responda: ${pergunta}` }
  }
  const motivoPrincipal = escolha('motivoPrincipal', 'qual é o motivo principal?')
  if (motivoPrincipal.erro) return { ok: false, erro: motivoPrincipal.erro }
  // O motivo digitado é o centro do questionário: sem ele, não envia.
  const motivoDigitado = texto(q.motivoDigitado ?? dados.motivo, 1000)
  if (motivoDigitado.length < 20) {
    return { ok: false, erro: 'Conte com suas palavras o motivo do pedido (pelo menos 20 caracteres).' }
  }
  const oQueNaoFuncionou = escolha('oQueNaoFuncionou', 'o que não funcionou para vocês?')
  if (oQueNaoFuncionou.erro) return { ok: false, erro: oQueNaoFuncionou.erro }
  const tentouEquipe = escolha('tentouEquipe', 'você já tentou falar com a equipe EduPlay?')
  if (tentouEquipe.erro) return { ok: false, erro: tentouEquipe.erro }
  const oQueFariaContinuar = escolha('oQueFariaContinuar', 'o que faria você continuar?')
  if (oQueFariaContinuar.erro) return { ok: false, erro: oQueFariaContinuar.erro }
  const oQueFariaContinuarTexto = texto(q.oQueFariaContinuarTexto, 500)
  if (q.confirmacaoEntendimento !== true) {
    return { ok: false, erro: 'Confirme que você entendeu o que acontece depois do pedido.' }
  }
  const questionario = {
    motivoPrincipal: motivoPrincipal.valor,
    motivoDigitado,
    oQueNaoFuncionou: oQueNaoFuncionou.valor,
    tentouEquipe: tentouEquipe.valor,
    oQueFariaContinuar: oQueFariaContinuar.valor,
    oQueFariaContinuarTexto,
    confirmacaoEntendimento: true,
  }
  const motivo = [
    `Motivo principal: ${motivoPrincipal.rotulo}.`,
    `Com as palavras do responsável: "${motivoDigitado}"`,
    `O que não funcionou: ${oQueNaoFuncionou.rotulo}.`,
    `Tentou falar com a equipe: ${tentouEquipe.rotulo}.`,
    `O que faria continuar: ${oQueFariaContinuar.rotulo}${oQueFariaContinuarTexto ? ` — "${oQueFariaContinuarTexto}"` : ''}.`,
  ].join(' ').slice(0, 2000)
  return {
    ok: true, tipo, motivo, questionario,
    garantia30Dias: tipo === 'estorno' && dados.garantia30Dias === true,
  }
}

function registroAuditoria({ acao, adminEmail, familiaId, detalhes = {} }) {
  const limpos = {}
  for (const [k, v] of Object.entries(detalhes)) {
    if (/token|senha|password|codigo|secret|pin/i.test(k)) continue
    limpos[k] = typeof v === 'string' ? v.slice(0, 500) : v
  }
  return {
    acao: texto(acao, 80),
    adminEmail: emailNorm(adminEmail),
    familiaId: texto(familiaId, 160),
    detalhes: limpos,
  }
}

// ── Mensagem manual em fila (escala/cancelamento) ─────────────────
// O Admin escolhe quem, quantidade/limite e quando. O servidor cria
// um trabalho cancelável e processa em lotes; nunca dispara tudo de
// uma vez no cliente. Variáveis só com dados reais da família.
const VARIAVEIS_MENSAGEM_MANUAL = [
  'nome', 'nomeResponsavel', 'nomeCrianca', 'nomesCriancas',
  'missoesSemana', 'diasSemana',
]
function personalizarMensagemManual(modelo, dados = {}) {
  const valores = {
    nome: texto(dados.nome, 160) || texto(dados.nomesCriancas, 160) || texto(dados.nomeCrianca, 80) || 'seu filho',
    nomeResponsavel: texto(dados.nomeResponsavel, 80) || 'responsável',
    nomeCrianca: texto(dados.nomeCrianca, 80) || 'seu filho',
    nomesCriancas: texto(dados.nomesCriancas, 160) || texto(dados.nomeCrianca, 80) || 'seus filhos',
    missoesSemana: String(Math.max(0, Math.trunc(numero(dados.missoesSemana)))),
    diasSemana: String(Math.max(0, Math.trunc(numero(dados.diasSemana)))),
  }
  return String(modelo || '').replace(
    /\{(nome|nomeResponsavel|nomeCrianca|nomesCriancas|missoesSemana|diasSemana)\}/g,
    (_, chave) => valores[chave])
}

function validarPedidoMensagemAdmin(dados = {}, agora = new Date()) {
  const validacao = validarMensagemManual(dados)
  if (!validacao.ok) return validacao
  const filtro = ['todas', 'teste', 'pagantes', 'pendentes'].includes(dados.filtro)
    ? dados.filtro : null
  const familiaIds = [...new Set((Array.isArray(dados.familiaIds) ? dados.familiaIds : [])
    .map(id => texto(id, 160)).filter(id => id && !id.includes('/')))].slice(0, 1000)
  if (!filtro && !familiaIds.length) {
    return { ok: false, erro: 'Escolha para quem a mensagem vai.' }
  }
  const limiteBruto = dados.limite == null || dados.limite === '' ? null : Number(dados.limite)
  const limite = limiteBruto == null ? null
    : Number.isFinite(limiteBruto) ? Math.max(1, Math.min(100000, Math.trunc(limiteBruto))) : NaN
  if (Number.isNaN(limite)) return { ok: false, erro: 'Quantidade de famílias inválida.' }
  let agendadoPara = null
  if (dados.agendadoPara) {
    agendadoPara = new Date(dados.agendadoPara)
    if (Number.isNaN(agendadoPara.getTime()) ||
        agendadoPara.getTime() < agora.getTime() - 60 * 1000 ||
        agendadoPara.getTime() > agora.getTime() + 90 * 24 * 3600 * 1000) {
      return { ok: false, erro: 'Escolha uma data e hora válidas para programar, até 90 dias.' }
    }
  }
  const origemTexto = ['escrever', 'tema', 'frase', 'ia'].includes(dados.origemTexto)
    ? dados.origemTexto : 'escrever'
  const temaId = texto(dados.temaId, 60) || null
  const fraseId = texto(dados.fraseId, 60) || null
  const chaveEnvio = texto(dados.chaveEnvio, 120)
  if (!/^[A-Za-z0-9_-]{12,120}$/.test(chaveEnvio)) {
    return { ok: false, erro: 'Confirme a prévia novamente para enviar com segurança.' }
  }
  return {
    ok: true, ...validacao, filtro, familiaIds, limite, agendadoPara,
    origemTexto, temaId, fraseId, chaveEnvio,
    modoTeste: dados.modoTeste === true,
  }
}

// O ID é o ID do documento da fila. Não amarrar o cancelamento a um
// formato interno específico: admin autenticado + documento existente
// são a autoridade. Isso também cancela trabalhos antigos/legados.
function idMensagemManualValido(id) {
  return typeof id === 'string' && id.length >= 1 && id.length <= 160 &&
    !id.includes('/') && id !== '.' && id !== '..'
}

function decidirCancelamentoMensagem(status) {
  if (status === 'aguardando') return { ok: true, status: 'cancelada' }
  if (status === 'processando') return { ok: true, status: 'cancelando' }
  if (status === 'cancelando') return { ok: true, status: 'cancelando', jaCancelando: true }
  if (status === 'cancelada') return { ok: true, status: 'cancelada', jaCancelada: true }
  if (status === 'concluida') {
    return { ok: false, erro: 'Esta mensagem já foi concluída. Push já entregue não pode ser recolhido.' }
  }
  return { ok: false, erro: 'Esta mensagem não está mais na fila para cancelar.' }
}

// Falha de push não é falha total quando a caixa do painel entregou.
// Separar os contadores evita o Admin dizer “1 falha” para uma família
// que recebeu a mensagem no painel e só perdeu a notificação.
function contadoresResultadoMensagem(resultado = {}) {
  const guardadoPainel = resultado.guardadoPainel === true
  const aceitos = ['aceito_firebase', 'parcial_firebase'].includes(resultado.status)
  const tentados = Math.max(0, Math.trunc(numero(resultado.aparelhosTentados)))
  const aparelhosAceitos = Math.max(0, Math.trunc(numero(resultado.aparelhos)))
  const falhasPush = Math.max(0, Math.trunc(numero(resultado.falhas))) ||
    (tentados > aparelhosAceitos ? tentados - aparelhosAceitos : 0)
  return {
    celular: aceitos ? 1 : 0,
    caixaPainel: guardadoPainel ? 1 : 0,
    falhas: resultado.status === 'falhou' && !guardadoPainel ? 1 : 0,
    pushFalhas: falhasPush > 0 ? 1 : 0,
    ignoradas: resultado.status === 'ignorado' ? 1 : 0,
  }
}

// Registro antigo (Admin anterior à fila em lotes): a mensagem era
// enviada na hora e o documento guardava só `resultados`, sem status
// nem contadores. Sem reconciliar, o resumo inventava "aguardando" e
// 0 processadas para sempre — parecia fila travada, mas já tinha sido
// entregue. Reconciliar aqui é só leitura: nada é reenviado, e o
// scheduler nem enxerga esses documentos (ele filtra por status).
function ehJobLegadoMensagem(job = {}) {
  return !job.status && Array.isArray(job.resultados)
}

function contadoresJobLegadoMensagem(resultados = []) {
  const contadores = {
    selecionadas: resultados.length, processadas: resultados.length,
    celular: 0, caixaPainel: 0, falhas: 0, pushFalhas: 0, ignoradas: 0,
  }
  for (const resultado of resultados) {
    const delta = contadoresResultadoMensagem(resultado || {})
    for (const chave of ['celular', 'caixaPainel', 'falhas', 'pushFalhas', 'ignoradas']) {
      contadores[chave] += delta[chave]
    }
  }
  return contadores
}

function resumirJobMensagem(job = {}) {
  const legado = ehJobLegadoMensagem(job)
  const contadores = legado
    ? contadoresJobLegadoMensagem(job.resultados)
    : (job.contadores || {})
  return {
    id: job.id || null,
    titulo: texto(job.titulo, 90),
    corpo: texto(job.corpo, 500),
    cardId: job.cardId || null,
    filtro: job.filtro || null,
    familiaIds: Array.isArray(job.familiaIds) ? job.familiaIds.slice(0, 1000) : [],
    limite: job.limite ?? null,
    origemTexto: job.origemTexto || 'escrever',
    temaId: job.temaId || null,
    fraseId: job.fraseId || null,
    modoTeste: job.modoTeste === true,
    legado,
    status: legado ? 'concluida' : (job.status || 'aguardando'),
    agendadoPara: iso(job.agendadoPara),
    criadoEm: iso(job.criadoEm),
    iniciadoEm: iso(job.iniciadoEm),
    concluidoEm: iso(job.concluidoEm) || (legado ? iso(job.criadoEm) : null),
    canceladoEm: iso(job.canceladoEm),
    contadores: {
      selecionadas: Math.max(0, Math.trunc(numero(contadores.selecionadas))),
      processadas: Math.max(0, Math.trunc(numero(contadores.processadas))),
      celular: Math.max(0, Math.trunc(numero(contadores.celular))),
      caixaPainel: Math.max(0, Math.trunc(numero(contadores.caixaPainel))),
      falhas: Math.max(0, Math.trunc(numero(contadores.falhas))),
      pushFalhas: Math.max(0, Math.trunc(numero(contadores.pushFalhas))),
      ignoradas: Math.max(0, Math.trunc(numero(contadores.ignoradas))),
    },
  }
}

module.exports = {
  FILTROS_FAMILIAS,
  CARDS_MENSAGEM_MANUAL,
  MODELOS_FINANCEIROS,
  resumirFamilia,
  resumirInteressado,
  resumirInteresse,
  filtrarFamilias,
  contagensFamilias,
  alertasFamilia,
  validarMensagemManual,
  apresentacaoMensagemManual,
  podeReceberMensagemManual,
  recebePushMensagem,
  motivoNaoRecebeMensagem,
  processarEnvioMensagemManual,
  orientacaoErroFCM,
  diagnosticarEnvioFCM,
  MOTIVOS_MENSAGEM_MANUAL,
  validarSolicitacaoFinanceira,
  validarPedidoFinanceiroResponsavel,
  OPCOES_QUESTIONARIO_CANCELAMENTO,
  registroAuditoria,
  VARIAVEIS_MENSAGEM_MANUAL,
  personalizarMensagemManual,
  validarPedidoMensagemAdmin,
  idMensagemManualValido,
  decidirCancelamentoMensagem,
  contadoresResultadoMensagem,
  ehJobLegadoMensagem,
  resumirJobMensagem,
}
