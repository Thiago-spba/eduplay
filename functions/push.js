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

const TIPOS_PUSH = ['lembrete-quarta', 'resumo-sexta']

/**
 * Decide se hoje é dia de push para este responsável.
 * diaSemana: 0=dom ... 3=qua, 5=sex (America/Sao_Paulo).
 * - Sexta: só com o resumo semanal ligado (é o aviso dele).
 * - Quarta: lembrete, com resumo diário OU semanal ligado.
 * - Todos os resumos desligados: nenhum push.
 * - ultimoPushChave igual à de hoje: já enviado, não repete.
 */
function decidirPush({ diaSemana, frequencias, ultimoPushChave, hojeISO }) {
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
 * Modelos de mensagem (título + corpo), aprovados pelo Thiago em
 * 28/12/2026. Curtos, voz para o responsável, dado real quando existe.
 */
function montarMensagemPush({ tipo, nome, missoesSemana, diasSemana }) {
  const n = Number.isFinite(missoesSemana) ? Math.max(0, Math.trunc(missoesSemana)) : 0
  const d = Number.isFinite(diasSemana) ? Math.max(0, Math.trunc(diasSemana)) : 0
  const quem = (nome || 'Seu filho').trim() || 'Seu filho'
  if (tipo === 'resumo-sexta') {
    if (n > 0) {
      return {
        title: `Resumo da semana de ${quem} 🌱`,
        body: `${quem} fez ${n} ${n === 1 ? 'missão' : 'missões'} em ${d} ${d === 1 ? 'dia' : 'dias'} de estudo nesta semana. Toque para ver onde foi bem e onde precisa de atenção.`,
      }
    }
    return {
      title: `Resumo da semana de ${quem}`,
      body: `Nesta semana, ${quem} não fez missões. Toque para ver o resumo e combinar o próximo passo.`,
    }
  }
  // lembrete-quarta
  if (n > 0) {
    return {
      title: `Como vai a semana de ${quem}?`,
      body: `Até aqui, ${quem} fez ${n} ${n === 1 ? 'missão' : 'missões'} nesta semana. O resumo completo chega na sexta, às 16h.`,
    }
  }
  return {
    title: `Um lembrete sobre ${quem}`,
    body: `${quem} ainda não fez missão nesta semana. Uma missão curta hoje já mantém o ritmo.`,
  }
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
const HORARIOS_PUSH = { 'lembrete-quarta': '0 20 * * 3', 'resumo-sexta': '0 16 * * 5' }

// Repetições (pedido do Thiago, 28/12/2026): original + até 2
// repetições se tocar "receber depois" ou não abrir; para ao abrir o
// painel. Textos AGUARDANDO APROVAÇÃO dele — envio real segue travado
// por config/push. Importância sem culpa, sem promessa, número real.
function montarMensagemRepeticao({ tipo, etapa, nome, missoesSemana }) {
  const quem = (nome || 'Seu filho').trim() || 'Seu filho'
  const n = Number.isFinite(missoesSemana) ? Math.max(0, Math.trunc(missoesSemana)) : 0
  const fato = n > 0
    ? `${quem} fez ${n} ${n === 1 ? 'missão' : 'missões'} nesta semana.`
    : `${quem} ainda não fez missão nesta semana.`
  if (etapa === 1) {
    return {
      title: `Só para não passar despercebido 🌱`,
      body: `${fato} É importante: é o desenvolvimento do seu filho. Toque para ver o resumo.`,
    }
  }
  return {
    title: `Último lembrete sobre ${quem}`,
    body: `${fato} Não deixe passar: acompanhar de perto faz diferença no desenvolvimento dele. Toque para ver.`,
  }
}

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

module.exports = { TIPOS_PUSH, HORARIOS_PUSH, ADIAR_PUSH_HORAS, montarMensagemRepeticao, ajustarForaDoSono, validarPedidoAdiar, decidirPush, montarMensagemPush, montarApresentacaoPush, tokenMorto }
