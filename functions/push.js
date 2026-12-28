// Notificações push para o responsável (Firebase Cloud Messaging).
// Lógica pura, sem Firestore, para poder testar. O agendamento e o envio
// ficam em index.js (quarta às 20h, sexta às 16h SP — pedido do
// Thiago em 28/12/2026; o resumo semanal escrito continua às 20h).
//
// Pedido do Thiago (28/12/2026): push que o responsável aceita no site,
// pelo menos duas por semana. Desenho: sexta junto do resumo da semana
// e um lembrete no meio da semana (quarta), sempre às 20h, só para quem
// ativou os avisos no painel e mantém resumo ligado.
//
// TRAVA DE APROVAÇÃO: o envio real só acontece com config/push
// { ativado: true } no Firestore. Sem esse documento, nada é enviado.
// Os textos abaixo foram APROVADOS pelo Thiago em 28/12/2026 às 14:54
// ("Tá pode fazer sim"), sem mudança. Ligar continua sendo decisão
// dele: gerar a chave VAPID no Firebase e criar config/push.
// Nenhum número é inventado: missões e dias vêm dos dados reais da
// semana; sem missão feita, a mensagem diz isso com todas as letras.
//
// PERSONALIZAÇÃO (pedido do Thiago, 28/12/2026: "cards personalizados,
// com a cara do Play"): quem desenha a notificação é o sistema do
// aparelho, não o site — não é um card livre. O que dá para mandar:
// ícone do EduPlay, badge monocromático (Android), imagem grande do
// card do resumo (Android/Chrome expandido; iPhone ignora), vibração
// padrão e clique direto na seção certa do painel do responsável.

const { cartaoAtivo, cartaoAgendado, pixValido, expiracaoPix } = require('./plano')

const TIPOS_PUSH = ['lembrete-quarta', 'resumo-sexta']
const TIPO_PUSH_RENOVACAO_PIX = 'renovacao-pix'

/**
 * Decide se hoje é dia de push para este responsável.
 * diaSemana: 0=dom ... 3=qua, 5=sex (America/Sao_Paulo).
 * - Sexta: só com o resumo semanal ligado (é o aviso dele).
 * - Quarta: lembrete, com resumo diário OU semanal ligado.
 * - Todos os resumos desligados: nenhum push.
 * - ultimoPushChave igual à de hoje: já enviado, não repete.
 */
function decidirPush({ diaSemana, frequencias, ultimoPushChave, hojeISO, ferias = false }) {
  // Férias escolares: sem cobrança por push.
  if (ferias) return null
  const f = frequencias || {}
  let tipo = null
  if (diaSemana === 5 && f.semanal === true) tipo = 'resumo-sexta'
  else if (diaSemana === 3 && (f.diario === true || f.semanal === true)) tipo = 'lembrete-quarta'
  if (!tipo) return null
  const chave = `push-${tipo}-${hojeISO}`
  if (ultimoPushChave === chave) return null
  return { tipo, chave }
}

/**
 * Banco de variações escrito à mão (pedido do Thiago, 28/12/2026:
 * "várias mensagens pra não se tornar repetitivo, nunca repetir a
 * mesma durante aquela mesma semana, sem gastar prompt de IA").
 * 5 variações por situação; a primeira de cada situação é o texto
 * já aprovado por ele (repetições: texto apresentado a ele).
 * As demais AGUARDAM APROVAÇÃO dele — envio real segue travado por
 * config/push + chave VAPID. Nenhuma variação promete resultado;
 * o fato real (nome, missões feitas, dias) é o centro da mensagem.
 * Marcadores: {nome} {n} missões {d} dias {fato} frase do fato.
 */
const BANCO_PUSH = {
  'quarta-com': [
    { title: 'Como vai a semana de {nome}?', body: 'Até aqui, {nome} fez {n} {missoes} nesta semana. O resumo completo chega na sexta, às 16h.' },
    { title: '{nome} já começou a semana 🌱', body: '{nome} fez {n} {missoes} até agora nesta semana. Na sexta, às 16h, chega o resumo completo para você acompanhar.' },
    { title: 'Meio da semana de {nome}', body: 'Até aqui foram {n} {missoes} feitas por {nome} nesta semana. Toque para ver como está o ritmo.' },
    { title: 'Bom sinal por aqui 🌱', body: '{nome} já fez {n} {missoes} nesta semana. Acompanhar de perto ajuda a manter esse ritmo até sexta.' },
    { title: 'Como está {nome} nesta semana?', body: '{nome} fez {n} {missoes} até aqui. Na sexta, às 16h, você recebe o resumo da semana.' },
  ],
  'quarta-sem': [
    { title: 'Um lembrete sobre {nome}', body: '{nome} ainda não fez missão nesta semana. Uma missão curta hoje já mantém o ritmo.' },
    { title: 'A semana de {nome} ainda não começou', body: '{nome} ainda não fez missão nesta semana. Que tal combinar um horário curto de estudo hoje?' },
    { title: 'Um empurrãozinho para {nome} 🌱', body: '{nome} ainda não fez missão nesta semana. Poucos minutos hoje já colocam o estudo em dia.' },
    { title: 'Lembrete do meio da semana', body: '{nome} ainda não fez missão nesta semana. Acompanhar agora ajuda a não acumular para o fim da semana.' },
    { title: 'Ainda dá tempo nesta semana', body: '{nome} ainda não fez missão nesta semana. Uma missão hoje já muda o resumo de sexta.' },
  ],
  'sexta-com': [
    { title: 'Resumo da semana de {nome} 🌱', body: '{nome} fez {n} {missoes} em {d} {dias} de estudo nesta semana. Toque para ver onde foi bem e onde precisa de atenção.' },
    { title: 'A semana de {nome} em resumo', body: 'Foram {n} {missoes} feitas em {d} {dias} de estudo. Toque para ver o desempenho de {nome} no relatório.' },
    { title: '{nome} estudou nesta semana 🌱', body: '{nome} fez {n} {missoes} em {d} {dias}. Veja no relatório onde foi bem e o que merece atenção.' },
    { title: 'Chegou o resumo de {nome}', body: 'Nesta semana, {nome} fez {n} {missoes} em {d} {dias} de estudo. Toque para acompanhar o desenvolvimento de perto.' },
    { title: 'Semana de {nome}: {n} {missoes}', body: '{nome} fez {n} {missoes} em {d} {dias} de estudo nesta semana. O relatório mostra os pontos fortes e os de atenção.' },
  ],
  'sexta-sem': [
    { title: 'Resumo da semana de {nome}', body: 'Nesta semana, {nome} não fez missões. Toque para ver o resumo e combinar o próximo passo.' },
    { title: 'A semana de {nome} em resumo', body: '{nome} não fez missões nesta semana. Toque para ver o resumo e pensar no próximo passo juntos.' },
    { title: 'Resumo pronto, sem missões', body: 'Nesta semana, {nome} não fez missões. Acompanhar de perto ajuda a retomar o ritmo na próxima.' },
    { title: 'Como foi a semana de {nome}', body: '{nome} não fez missões nesta semana. Veja o resumo e combine um horário curto para recomeçar.' },
    { title: 'Semana encerrada para {nome}', body: 'Nesta semana, {nome} não fez missões. O relatório está pronto para você ver e planejar a próxima.' },
  ],
  'repeticao1-com': [
    { title: 'Só para não passar despercebido 🌱', body: '{fato} É importante: é o desenvolvimento do seu filho. Toque para ver o resumo.' },
    { title: 'Passando para lembrar 🌱', body: '{fato} Vale olhar o relatório e ver como está o desempenho.' },
    { title: 'Não deixe para depois', body: '{fato} Acompanhar de perto faz diferença no desenvolvimento. Toque para ver.' },
    { title: 'Um lembrete rápido', body: '{fato} O resumo está pronto no painel para você conferir.' },
    { title: 'Para você não perder 🌱', body: '{fato} Veja onde foi bem e onde precisa de atenção.' },
  ],
  'repeticao1-sem': [
    { title: 'Só para não passar despercebido 🌱', body: '{fato} É importante: é o desenvolvimento do seu filho. Toque para ver o resumo.' },
    { title: 'Passando para lembrar 🌱', body: '{fato} Uma missão curta hoje já retoma o ritmo.' },
    { title: 'Não deixe para depois', body: '{fato} Acompanhar de perto faz diferença no desenvolvimento. Toque para ver.' },
    { title: 'Um lembrete rápido', body: '{fato} Que tal combinar um horário curto de estudo?' },
    { title: 'Para você não perder 🌱', body: '{fato} Poucos minutos hoje já colocam o estudo em dia.' },
  ],
  'repeticao2-com': [
    { title: 'Último lembrete sobre {nome}', body: '{fato} Não deixe passar: acompanhar de perto faz diferença no desenvolvimento dele. Toque para ver.' },
    { title: 'Último aviso desta semana', body: '{fato} É o desenvolvimento do seu filho: toque para ver o resumo.' },
    { title: 'Antes de fechar a semana', body: '{fato} Não deixe passar despercebido: veja o relatório no painel.' },
    { title: 'Só mais este lembrete 🌱', body: '{fato} Acompanhar de perto ajuda {nome} a manter o ritmo. Toque para ver.' },
    { title: 'Fechando os lembretes', body: '{fato} O resumo continua no painel quando você puder olhar.' },
  ],
  'repeticao2-sem': [
    { title: 'Último lembrete sobre {nome}', body: '{fato} Não deixe passar: acompanhar de perto faz diferença no desenvolvimento dele. Toque para ver.' },
    { title: 'Último aviso desta semana', body: '{fato} É o desenvolvimento do seu filho: toque para ver o resumo.' },
    { title: 'Antes de fechar a semana', body: '{fato} Não deixe passar despercebido: uma missão curta já recomeça o ritmo.' },
    { title: 'Só mais este lembrete 🌱', body: '{fato} Acompanhar de perto ajuda {nome} a retomar o estudo. Toque para ver.' },
    { title: 'Fechando os lembretes', body: '{fato} O resumo continua no painel quando você puder olhar.' },
  ],
}

/**
 * Rotação determinística, sem IA e sem leitura extra: o índice sai
 * de (responsável + número da semana + posição do aviso na semana).
 * - Na mesma semana, cada aviso (quarta, repetições da quarta,
 *   sexta, repetições da sexta) usa posição diferente e banco
 *   próprio: nenhum texto se repete para o mesmo responsável.
 * - Na semana seguinte o número da semana sobe 1: a variação de
 *   cada situação muda em relação à semana anterior.
 * - Responsáveis diferentes começam em pontos diferentes do banco.
 */
function hashEstavel(texto) {
  let h = 0
  const s = String(texto || '')
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function numeroDaSemana(semanaISO) {
  const t = Date.parse(`${semanaISO}T12:00:00Z`)
  if (!Number.isFinite(t)) return 0
  return Math.floor(t / (7 * 24 * 3600 * 1000))
}

// Posição de cada aviso dentro da semana (quarta e sexta em bancos
// diferentes; repetições deslocadas para nunca cair no mesmo texto).
function posicaoNaSemana(tipo, etapa) {
  if (!etapa) return 0
  const base = tipo === 'resumo-sexta' ? 2 : 0
  return base + etapa // rep1 quarta=1, rep2 quarta=2, rep1 sexta=3, rep2 sexta=4
}

function escolherVariacao({ situacao, tipo, etapa, responsavelId, semanaISO }) {
  const banco = BANCO_PUSH[situacao]
  const indice = (hashEstavel(responsavelId) + numeroDaSemana(semanaISO) + posicaoNaSemana(tipo, etapa)) % banco.length
  return banco[indice]
}

function preencher(modelo, { nome, n, d }) {
  const fato = n > 0
    ? `${nome} fez ${n} ${n === 1 ? 'missão' : 'missões'} nesta semana.`
    : `${nome} ainda não fez missão nesta semana.`
  const troca = (texto) => texto
    .replaceAll('{nome}', nome)
    .replaceAll('{n}', String(n))
    .replaceAll('{d}', String(d))
    .replaceAll('{missoes}', n === 1 ? 'missão' : 'missões')
    .replaceAll('{dias}', d === 1 ? 'dia' : 'dias')
    .replaceAll('{fato}', fato)
  return { title: troca(modelo.title), body: troca(modelo.body) }
}

function dadosMensagem({ nome, missoesSemana, diasSemana }) {
  return {
    nome: (nome || 'Seu filho').trim() || 'Seu filho',
    n: Number.isFinite(missoesSemana) ? Math.max(0, Math.trunc(missoesSemana)) : 0,
    d: Number.isFinite(diasSemana) ? Math.max(0, Math.trunc(diasSemana)) : 0,
  }
}

/**
 * Mensagem original (quarta 20h / sexta 16h), com variação da
 * semana. Sem responsavelId/semanaISO cai na primeira variação,
 * que é o texto aprovado pelo Thiago.
 */
function montarMensagemPush({ tipo, nome, missoesSemana, diasSemana, responsavelId, semanaISO }) {
  const dados = dadosMensagem({ nome, missoesSemana, diasSemana })
  const situacao = `${tipo === 'resumo-sexta' ? 'sexta' : 'quarta'}-${dados.n > 0 ? 'com' : 'sem'}`
  return preencher(escolherVariacao({ situacao, tipo, etapa: 0, responsavelId, semanaISO }), dados)
}

/**
 * Repetições do "receber depois" (original + até 2, máx. 3 no
 * ciclo; para ao abrir o painel). Importância sem culpa, sem
 * promessa, número real recalculado na hora do envio.
 */
function montarMensagemRepeticao({ tipo, etapa, nome, missoesSemana, responsavelId, semanaISO }) {
  const dados = dadosMensagem({ nome, missoesSemana, diasSemana: 0 })
  const e = etapa === 1 ? 1 : 2
  const situacao = `repeticao${e}-${dados.n > 0 ? 'com' : 'sem'}`
  return preencher(escolherVariacao({ situacao, tipo, etapa: e, responsavelId, semanaISO }), dados)
}

/**
 * Apresentação com a cara do EduPlay + destino do clique.
 * - Sexta (resumo da semana): abre o painel direto na aba Relatório.
 * - Quarta (lembrete): abre a Visão, onde fica a caixa de resumos.
 * A imagem é o card do resumo já usado no compartilhamento; só o
 * Android/Chrome mostra imagem grande na notificação expandida.
 */
const SITE = 'https://eduplay.olloapp.com.br'
function montarApresentacaoPush(tipo) {
  if (tipo === TIPO_PUSH_RENOVACAO_PIX) {
    return {
      url: '/pais?secao=assinar&metodo=cartao',
      link: `${SITE}/pais?secao=assinar&metodo=cartao`,
      icon: `${SITE}/icons/icon-512.png`,
      badge: `${SITE}/icons/badge-96.png`,
      image: `${SITE}/cards/pai-resumo.jpg`,
      tag: 'eduplay-renovacao-pix',
      acaoTitulo: 'Quero manter no ritmo',
    }
  }
  const secao = tipo === 'resumo-sexta' ? 'relatorio' : 'visao'
  return {
    url: `/pais?secao=${secao}`,
    link: `${SITE}/pais?secao=${secao}`,
    icon: `${SITE}/icons/icon-512.png`,
    badge: `${SITE}/icons/badge-96.png`,
    image: `${SITE}/cards/pai-resumo.jpg`,
    tag: `eduplay-${tipo}`,
  }
}

/** Erros do FCM que significam token morto: remover do cadastro. */
function tokenMorto(codigoErro) {
  return [
    'messaging/registration-token-not-registered',
    'messaging/invalid-registration-token',
    'messaging/invalid-argument',
  ].includes(String(codigoErro || ''))
}

// Horários de envio (America/Sao_Paulo). Sexta 16h é só do push: o
// resumo semanal escrito no painel continua sendo gerado às 20h.
const HORARIOS_PUSH = { 'lembrete-quarta': '0 20 * * 3', 'resumo-sexta': '0 16 * * 5', 'renovacao-pix': '0 16 * * *' }



// Horário de sono: repetição nunca cai de madrugada; empurra para 8h.
function ajustarForaDoSono(data) {
  const d = new Date(data)
  const horaSP = Number(d.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false }))
  if (horaSP >= 22 || horaSP < 8) {
    // próximo dia 8h SP (UTC-3 fixo, sem horário de verão)
    const diaSP = d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
    const base = new Date(`${diaSP}T08:00:00-03:00`)
    if (base <= d) base.setUTCDate(base.getUTCDate() + 1)
    return base
  }
  return d
}

// "Receber depois": repete até 3 avisos no ciclo (original + 2).
const ADIAR_PUSH_HORAS = 2
function validarPedidoAdiar({ token, tipo } = {}) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096) return null
  if (!TIPOS_PUSH.includes(tipo)) return null
  return { token, tipo }
}


// ── Aviso transacional de renovação do Pix (última semana) ────────
// Um único push por ciclo de vencimento, quando faltam 7 dias ou
// menos, só para Pix válido sem cartão ativo/agendado. Não depende
// dos resumos (é aviso de vencimento), mas continua atrás de
// config/push {ativado:true} + token/consentimento no index.js.
// Texto humanizado pedido pelo Thiago em 28/12/2026 às 19:18,
// aguardando a aprovação da prévia antes da produção.
function decidirAvisoRenovacaoPix({ criancas = [], agora = new Date(), ultimoAvisoChave = null } = {}) {
  const ativas = (Array.isArray(criancas) ? criancas : [])
    .filter(c => c && c.status !== 'inativo')
  if (!ativas.length) return null
  // Família com cartão ativo/agendado em qualquer filho não recebe:
  // o plano é da família e a continuidade já está resolvida.
  if (ativas.some(c => cartaoAtivo(c, agora) || cartaoAgendado(c, agora))) return null
  const elegiveis = ativas
    .filter(c => pixValido(c, agora))
    .map(c => ({ crianca: c, expiraEm: expiracaoPix(c) }))
    .filter(x => x.expiraEm)
    .sort((a, b) => a.expiraEm.getTime() - b.expiraEm.getTime())
  if (!elegiveis.length) return null
  const { crianca, expiraEm } = elegiveis[0]
  const diasRestantes = Math.ceil(
    (expiraEm.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000))
  if (diasRestantes < 1 || diasRestantes > 7) return null
  const chave = `renovacao-pix-${expiraEm.toISOString()}`
  if (ultimoAvisoChave === chave) return null
  // Nome só quando é inequívoco (um filho ativo). Família com vários
  // filhos recebe texto neutro, nunca o nome errado.
  const nome = ativas.length === 1
    ? String(crianca.nome || '').trim().split(/\s+/)[0] || null
    : null
  return { tipo: TIPO_PUSH_RENOVACAO_PIX, chave, diasRestantes, expiraEm, nome }
}

function montarMensagemRenovacaoPix({ nome = null, diasRestantes } = {}) {
  const dias = Math.max(1, Math.trunc(Number(diasRestantes)) || 1)
  const prazo = dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`
  if (nome) {
    return {
      title: `Não deixe o ritmo de ${nome} parar 🌱`,
      body: `Você acompanhou cada avanço dele. ${prazo} para o Pix terminar: ative no cartão e ele continua sem interrupção, sem cobrança duplicada e sem fidelidade.`,
    }
  }
  return {
    title: 'Não deixe o ritmo de estudo parar 🌱',
    body: `Você acompanhou cada avanço. ${prazo} para o Pix terminar: ative no cartão e as missões continuam sem interrupção, sem cobrança duplicada e sem fidelidade.`,
  }
}

module.exports = { TIPOS_PUSH, TIPO_PUSH_RENOVACAO_PIX, decidirAvisoRenovacaoPix, montarMensagemRenovacaoPix, HORARIOS_PUSH, ADIAR_PUSH_HORAS, BANCO_PUSH, escolherVariacao, montarMensagemRepeticao, ajustarForaDoSono, validarPedidoAdiar, decidirPush, montarMensagemPush, montarApresentacaoPush, tokenMorto }
