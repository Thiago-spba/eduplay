// Notificações push para o responsável (Firebase Cloud Messaging).
// Lógica pura, sem Firestore, para poder testar. O agendamento e o envio
// ficam em index.js (enviarPushPais, quarta e sexta às 20h SP).
//
// Pedido do Thiago (28/12/2026): push que o responsável aceita no site,
// pelo menos duas por semana. Desenho: sexta junto do resumo da semana
// e um lembrete no meio da semana (quarta), sempre às 20h, só para quem
// ativou os avisos no painel e mantém resumo ligado.
//
// TRAVA DE APROVAÇÃO: o envio real só acontece com config/push
// { ativado: true } no Firestore. Sem esse documento, nada é enviado —
// os textos abaixo são MODELOS para o Thiago aprovar antes de ligar.
// Nenhum número é inventado: missões e dias vêm dos dados reais da
// semana; sem missão feita, a mensagem diz isso com todas as letras.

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
 * Modelos de mensagem (título + corpo) para aprovação do Thiago.
 * Curtos, voz para o responsável, dado real quando existe.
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
      body: `Até aqui, ${quem} fez ${n} ${n === 1 ? 'missão' : 'missões'} nesta semana. O resumo completo chega na sexta, às 20h.`,
    }
  }
  return {
    title: `Um lembrete sobre ${quem}`,
    body: `${quem} ainda não fez missão nesta semana. Uma missão curta hoje já mantém o ritmo.`,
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

module.exports = { TIPOS_PUSH, decidirPush, montarMensagemPush, tokenMorto }
