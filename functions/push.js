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
// ícone do EduPlay, badge monocromático (Android), imagem larga própria
// do tipo de aviso (Android/Chrome expandido; iPhone ignora), vibração
// padrão e clique direto na seção certa do painel do responsável.

const { cartaoAtivo, cartaoAgendado, pixValido, expiracaoPix, paraData } = require('./plano')


/**
 * Consentimento da chavinha "Aceitar mensagens do EduPlay".
 * - Escolha explícita sempre vence, inclusive sobre token antigo.
 * - Conta antiga sem o campo, mas com aparelho registrado, já tinha
 *   ativado os avisos: continua ligada, sem novo pedido.
 * - Sem campo e sem aparelho: desligado.
 * Todo envio push (resumo, Pix, carência, repetição, manual e teste
 * admin) passa por esta regra; desligar para todos sem apagar conta.
 */
function tokensPushValidos(responsavel) {
  const tokens = Array.isArray(responsavel?.pushTokens)
    ? responsavel.pushTokens : []
  return [...new Set(tokens.filter(t =>
    typeof t === 'string' && t.length >= 20 && t.length <= 300))].slice(0, 5)
}

function consentimentoMensagensAtivo(responsavel) {
  if (typeof responsavel?.consentimentoMensagens === 'boolean') {
    return responsavel.consentimentoMensagens
  }
  return tokensPushValidos(responsavel).length > 0
}

const TIPOS_PUSH = ['lembrete-quarta', 'resumo-sexta']
const TIPO_PUSH_RENOVACAO_PIX = 'renovacao-pix'
const TIPO_PUSH_CARENCIA_CARTAO = 'carencia-cartao'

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


// ── Incentivo automático para o responsável ──────────────────────
// Pedido do Thiago (31/12/2026): frases prontas, sem IA/prompt, só
// para incentivar e conscientizar o responsável. Premiação, Pix e
// cartão NÃO entram nesta rotação: são avisos operacionais separados,
// somente quando necessários ou por mensagem manual dele.
// 5 temas × 8 frases = 40. Com quarta+sexta (e repetições eventuais),
// uma família leva semanas para ver o ciclo inteiro.
const TEMAS_INCENTIVO = [
  { id: 'habito-diario', nome: 'Hábito de estudar um pouco todo dia' },
  { id: 'acompanhar', nome: 'Acompanhar de perto' },
  { id: 'cuidar-observar', nome: 'Cuidar, prestar atenção e observar' },
  { id: 'esforco-constancia', nome: 'Valorizar esforço e constância' },
  { id: 'presenca-familia', nome: 'Presença da família na aprendizagem' },
]
const BANCO_INCENTIVO = [
  // Hábito diário
  { id:'habito-1', tema:'habito-diario', title:'Um pouco hoje já ajuda 🌱', body:'Poucos minutos de estudo hoje ajudam {nome} a manter o hábito, sem precisar transformar a rotina em cobrança.' },
  { id:'habito-2', tema:'habito-diario', title:'Constância começa no simples', body:'Um horário curto e combinado pode ajudar {nome} a voltar ao estudo com mais leveza.' },
  { id:'habito-3', tema:'habito-diario', title:'Hoje pode ser um bom dia 🌱', body:'Incentive {nome} a fazer uma missão curta hoje. O importante é continuar, um passo de cada vez.' },
  { id:'habito-4', tema:'habito-diario', title:'Pequenos dias constroem o hábito', body:'Estudar um pouco em vários dias costuma ser mais leve para {nome} do que deixar tudo para depois.' },
  { id:'habito-5', tema:'habito-diario', title:'Um momento curto de estudo', body:'Separe alguns minutos com {nome} hoje. A regularidade ajuda a aprendizagem a fazer parte da rotina.' },
  { id:'habito-6', tema:'habito-diario', title:'Recomeçar também conta 🌱', body:'Se algum dia não deu, tudo bem. Hoje é uma nova chance de ajudar {nome} a retomar o ritmo.' },
  { id:'habito-7', tema:'habito-diario', title:'Ritmo leve, presença constante', body:'Um estudo curto hoje mantém {nome} conectado com a aprendizagem, sem pressa e sem peso.' },
  { id:'habito-8', tema:'habito-diario', title:'Um passo de cada vez', body:'Ajude {nome} a escolher um momento tranquilo para estudar um pouco hoje.' },
  // Acompanhar
  { id:'acompanhar-1', tema:'acompanhar', title:'Acompanhar faz diferença 🌱', body:'Quando você olha o progresso de {nome}, mostra que o estudo dele importa para a família.' },
  { id:'acompanhar-2', tema:'acompanhar', title:'Veja como {nome} está indo', body:'Abrir o relatório por alguns minutos ajuda você a perceber avanços e pontos que pedem atenção.' },
  { id:'acompanhar-3', tema:'acompanhar', title:'Sua atenção incentiva', body:'Perguntar a {nome} o que ele estudou hoje pode fortalecer o interesse e a confiança.' },
  { id:'acompanhar-4', tema:'acompanhar', title:'Perto do caminho de {nome}', body:'Acompanhar um pouco a cada semana ajuda você a apoiar {nome} no momento certo.' },
  { id:'acompanhar-5', tema:'acompanhar', title:'Olhar junto também ensina', body:'Conversar sobre uma missão feita ajuda {nome} a perceber o valor do próprio esforço.' },
  { id:'acompanhar-6', tema:'acompanhar', title:'Um minuto para conferir 🌱', body:'Veja o resumo de {nome} e celebre o que já foi feito, mesmo que seja pouco.' },
  { id:'acompanhar-7', tema:'acompanhar', title:'Acompanhamento é cuidado', body:'Estar por perto da aprendizagem de {nome} ajuda a família a caminhar junto, sem cobrança pesada.' },
  { id:'acompanhar-8', tema:'acompanhar', title:'Como foi o estudo de {nome}?', body:'Uma pergunta simples hoje pode abrir uma boa conversa sobre o que {nome} aprendeu.' },
  // Cuidar/observar
  { id:'cuidar-1', tema:'cuidar-observar', title:'Observar também é cuidar 🌱', body:'Repare como {nome} reage ao estudo: atenção e carinho ajudam a perceber o que ele precisa.' },
  { id:'cuidar-2', tema:'cuidar-observar', title:'Um olhar atento para {nome}', body:'Observar cansaço, interesse e dificuldade ajuda você a apoiar {nome} com mais equilíbrio.' },
  { id:'cuidar-3', tema:'cuidar-observar', title:'Cuidado que se percebe', body:'Quando {nome} sente que você presta atenção, o estudo ganha mais sentido dentro de casa.' },
  { id:'cuidar-4', tema:'cuidar-observar', title:'Escutar antes de cobrar', body:'Pergunte a {nome} como ele está se sentindo com os estudos. Escutar também é uma forma de cuidar.' },
  { id:'cuidar-5', tema:'cuidar-observar', title:'Atenção aos sinais de {nome}', body:'Pequenas mudanças no ritmo podem mostrar quando {nome} precisa de incentivo, descanso ou ajuda.' },
  { id:'cuidar-6', tema:'cuidar-observar', title:'Presença que acolhe 🌱', body:'Um ambiente tranquilo e sua atenção ajudam {nome} a estudar com mais segurança.' },
  { id:'cuidar-7', tema:'cuidar-observar', title:'Cuidar do caminho, não só do acerto', body:'Valorize o processo de {nome}: observar, conversar e apoiar também fazem parte da aprendizagem.' },
  { id:'cuidar-8', tema:'cuidar-observar', title:'Veja {nome} com carinho', body:'Cada criança tem seu ritmo. Observar {nome} de perto ajuda a incentivar sem comparar.' },
  // Esforço/constância
  { id:'esforco-1', tema:'esforco-constancia', title:'Esforço merece ser reconhecido 🌱', body:'Reconhecer a dedicação de {nome} ajuda a manter a vontade de continuar.' },
  { id:'esforco-2', tema:'esforco-constancia', title:'Constância vale muito', body:'Voltar a estudar em dias diferentes mostra dedicação de {nome}, mesmo quando o avanço é pequeno.' },
  { id:'esforco-3', tema:'esforco-constancia', title:'Celebre a dedicação de {nome}', body:'Um elogio sincero pelo esforço pode incentivar {nome} a seguir no próximo dia.' },
  { id:'esforco-4', tema:'esforco-constancia', title:'Não é perfeição, é continuidade', body:'O caminho de {nome} se constrói com tentativas, retomadas e constância.' },
  { id:'esforco-5', tema:'esforco-constancia', title:'Cada retorno conta 🌱', body:'Quando {nome} volta a estudar depois de uma pausa, isso também é dedicação.' },
  { id:'esforco-6', tema:'esforco-constancia', title:'Valorize o caminho de {nome}', body:'Olhar para o esforço, e não só para o acerto, ajuda {nome} a não desistir diante de uma dificuldade.' },
  { id:'esforco-7', tema:'esforco-constancia', title:'Dedicação se constrói aos poucos', body:'A constância de {nome} merece atenção e incentivo da família.' },
  { id:'esforco-8', tema:'esforco-constancia', title:'Um reconhecimento hoje', body:'Diga a {nome} que você percebeu o esforço dele. Isso pode fazer diferença para continuar.' },
  // Presença família
  { id:'presenca-1', tema:'presenca-familia', title:'Família presente, estudo com sentido 🌱', body:'Sua presença na aprendizagem de {nome} mostra que estudar é um valor da família.' },
  { id:'presenca-2', tema:'presenca-familia', title:'Aprender também é vínculo', body:'Um momento junto, mesmo curto, pode aproximar você de {nome} e do estudo dele.' },
  { id:'presenca-3', tema:'presenca-familia', title:'Juntos no caminho de {nome}', body:'Quando a família participa, {nome} percebe que não está sozinho na aprendizagem.' },
  { id:'presenca-4', tema:'presenca-familia', title:'Um tempo de qualidade', body:'Conversar sobre o estudo de {nome} é também cuidar da relação e da confiança.' },
  { id:'presenca-5', tema:'presenca-familia', title:'Sua presença incentiva 🌱', body:'Estar por perto, com atenção e carinho, ajuda {nome} a manter o ritmo.' },
  { id:'presenca-6', tema:'presenca-familia', title:'Estudo em família', body:'Um pequeno momento de acompanhamento pode tornar a aprendizagem de {nome} mais leve.' },
  { id:'presenca-7', tema:'presenca-familia', title:'Caminhar junto faz diferença', body:'A presença da família ajuda {nome} a enfrentar dificuldades sem se sentir sozinho.' },
  { id:'presenca-8', tema:'presenca-familia', title:'Cuidado que vira incentivo', body:'Quando você acompanha {nome}, o estudo deixa de ser só tarefa e vira parte do cuidado em casa.' },
]
const FRASES_INCENTIVO_POR_ID = new Map(BANCO_INCENTIVO.map(f => [f.id, f]))

function normalizarEstadoIncentivo(estado) {
  const cicloBruto = Math.trunc(Number(estado?.ciclo))
  const usados = [...new Set((Array.isArray(estado?.usados) ? estado.usados : [])
    .filter(id => FRASES_INCENTIVO_POR_ID.has(id)))]
  return {
    ciclo: Number.isFinite(cicloBruto) && cicloBruto > 0 ? cicloBruto : 0,
    usados,
    ultimaId: FRASES_INCENTIVO_POR_ID.has(estado?.ultimaId) ? estado.ultimaId : null,
  }
}

// Ordem determinística por família+ciclo (Fisher-Yates com semente
// estável): cada ciclo tem outra ordem, sem IA e sem aleatoriedade
// que impeça testar ou repetir uma reserva com segurança.
function ordemIncentivo(responsavelId, ciclo, banco = BANCO_INCENTIVO) {
  const ids = banco.map(f => f.id)
  let semente = hashEstavel(`${responsavelId || 'familia'}|incentivo|${ciclo}`) || 1
  const proximo = () => {
    semente = (semente * 1664525 + 1013904223) >>> 0
    return semente / 4294967296
  }
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(proximo() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids
}

/**
 * Reserva a próxima frase sem avançar o histórico. A confirmação só
 * acontece depois de sucesso no FCM (confirmarFraseIncentivo).
 * - Mesma chave de envio: reaproveita a reserva (retry idempotente).
 * - Outra chave com reserva fresca: bloqueia para duas execuções não
 *   escolherem a mesma frase; reserva velha pode ser substituída.
 * - temaId opcional restringe ao tema (mensagem manual por tema),
 *   sem repetir naquele tema até esgotar as frases dele no ciclo.
 */
function resolverFraseIncentivo({ estado, claim, chave, responsavelId, temaId = null, agoraMs = Date.now() } = {}) {
  const atual = normalizarEstadoIncentivo(estado)
  const banco = temaId ? BANCO_INCENTIVO.filter(f => f.tema === temaId) : BANCO_INCENTIVO
  if (!banco.length || !chave) return null
  if (claim?.chave === chave && FRASES_INCENTIVO_POR_ID.has(claim.fraseId)) {
    return { frase: FRASES_INCENTIVO_POR_ID.get(claim.fraseId), claim, estado: atual, reaproveitada: true }
  }
  const claimEm = Number(claim?.emMs) || 0
  if (claim?.chave && claim.chave !== chave && agoraMs - claimEm < 15 * 60 * 1000) {
    return { bloqueado: true, estado: atual }
  }
  let ciclo = atual.ciclo
  let usados = atual.usados
  let ordem = ordemIncentivo(responsavelId, ciclo, banco)
  let fraseId = ordem.find(id => !usados.includes(id))
  if (!fraseId) {
    ciclo += 1
    // Novo ciclo: limpa só o banco/tema em uso, preservando o
    // histórico dos outros temas quando a escolha foi temática.
    const idsBanco = new Set(banco.map(f => f.id))
    usados = usados.filter(id => !idsBanco.has(id))
    ordem = ordemIncentivo(responsavelId, ciclo, banco)
    if (ordem.length > 1 && ordem[0] === atual.ultimaId) {
      ;[ordem[0], ordem[1]] = [ordem[1], ordem[0]]
    }
    fraseId = ordem[0]
  }
  const frase = FRASES_INCENTIVO_POR_ID.get(fraseId)
  return {
    frase,
    estado: { ...atual, ciclo, usados },
    claim: { chave, fraseId, tema: frase.tema, ciclo, emMs: agoraMs },
    reaproveitada: false,
  }
}

function confirmarFraseIncentivo(estado, claim) {
  const atual = normalizarEstadoIncentivo(estado)
  if (!claim || !FRASES_INCENTIVO_POR_ID.has(claim.fraseId)) return atual
  const cicloClaim = Math.max(0, Math.trunc(Number(claim.ciclo)) || 0)
  if (cicloClaim > atual.ciclo) {
    return { ciclo: cicloClaim, usados: [claim.fraseId], ultimaId: claim.fraseId }
  }
  return {
    ciclo: atual.ciclo,
    usados: atual.usados.includes(claim.fraseId)
      ? atual.usados : [...atual.usados, claim.fraseId],
    ultimaId: claim.fraseId,
  }
}

function fatoSemana({ nome, n, d, variasCriancas }) {
  if (variasCriancas) {
    return n > 0
      ? `Nesta semana, seus filhos fizeram ${n} ${n === 1 ? 'missão' : 'missões'} em ${d} ${d === 1 ? 'dia' : 'dias'} de estudo.`
      : 'Nesta semana, seus filhos ainda não fizeram missão.'
  }
  return n > 0
    ? `${nome} fez ${n} ${n === 1 ? 'missão' : 'missões'} em ${d} ${d === 1 ? 'dia' : 'dias'} de estudo nesta semana.`
    : `${nome} ainda não fez missão nesta semana.`
}

function montarMensagemIncentivo({ frase, nome, missoesSemana, diasSemana, variasCriancas = false }) {
  const dados = dadosMensagem({ nome: variasCriancas ? 'seus filhos' : nome, missoesSemana, diasSemana })
  const modelo = frase && FRASES_INCENTIVO_POR_ID.has(frase.id) ? frase : BANCO_INCENTIVO[0]
  const preencherNome = (texto) => texto.replaceAll('{nome}', dados.nome)
  return {
    title: preencherNome(modelo.title),
    body: `${fatoSemana({ ...dados, variasCriancas })} ${preencherNome(modelo.body)}`,
    fraseId: modelo.id,
    tema: modelo.tema,
  }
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
function montarMensagemPush({ tipo, nome, missoesSemana, diasSemana, responsavelId, semanaISO, frase = null, variasCriancas = false }) {
  if (frase) return montarMensagemIncentivo({ frase, nome, missoesSemana, diasSemana, variasCriancas })
  const dados = dadosMensagem({ nome, missoesSemana, diasSemana })
  const situacao = `${tipo === 'resumo-sexta' ? 'sexta' : 'quarta'}-${dados.n > 0 ? 'com' : 'sem'}`
  return preencher(escolherVariacao({ situacao, tipo, etapa: 0, responsavelId, semanaISO }), dados)
}

/**
 * Repetições do "receber depois" (original + até 2, máx. 3 no
 * ciclo; para ao abrir o painel). Importância sem culpa, sem
 * promessa, número real recalculado na hora do envio.
 */
function montarMensagemRepeticao({ tipo, etapa, nome, missoesSemana, diasSemana = 0, responsavelId, semanaISO, frase = null, variasCriancas = false }) {
  if (frase) return montarMensagemIncentivo({ frase, nome, missoesSemana, diasSemana, variasCriancas })
  const dados = dadosMensagem({ nome, missoesSemana, diasSemana: 0 })
  const e = etapa === 1 ? 1 : 2
  const situacao = `repeticao${e}-${dados.n > 0 ? 'com' : 'sem'}`
  return preencher(escolherVariacao({ situacao, tipo, etapa: e, responsavelId, semanaISO }), dados)
}

/**
 * Apresentação com a cara do EduPlay + destino do clique.
 * - Sexta (resumo da semana): abre o painel direto na aba Relatório.
 * - Quarta (lembrete): abre a Visão, onde fica a caixa de resumos.
 * A imagem é larga (1200x600) e própria de cada tipo; só o
 * Android/Chrome mostra imagem grande na notificação expandida.
 */
const SITE = 'https://eduplay.olloapp.com.br'
// Uma imagem larga (1200x600) por tipo de aviso, gerada por
// scripts/gerar-push-imagens.py. O card quadrado de compartilhamento
// era cortado pelo Android na notificação expandida (28/12/2026).
const IMAGENS_PUSH = {
  teste: 'teste.jpg',
  'lembrete-quarta': 'lembrete-quarta.jpg',
  'resumo-sexta': 'resumo-sexta.jpg',
  [TIPO_PUSH_RENOVACAO_PIX]: 'renovacao-pix.jpg',
  [TIPO_PUSH_CARENCIA_CARTAO]: 'carencia-cartao.jpg',
  repeticao: 'repeticao.jpg',
}
function montarApresentacaoPush(tipo, { repeticao = false } = {}) {
  const base = {
    icon: `${SITE}/icons/icon-push-512.png`,
    badge: `${SITE}/icons/badge-96.png`,
    image: `${SITE}/push/${repeticao ? IMAGENS_PUSH.repeticao : IMAGENS_PUSH[tipo] || IMAGENS_PUSH['resumo-sexta']}`,
  }
  if (tipo === 'teste') {
    return {
      ...base,
      url: '/pais?secao=config',
      link: `${SITE}/pais?secao=config`,
      tag: 'eduplay-teste',
      acaoTitulo: 'Ver no EduPlay',
    }
  }
  if (tipo === TIPO_PUSH_CARENCIA_CARTAO) {
    return {
      ...base,
      url: '/pais?secao=assinar&metodo=cartao',
      link: `${SITE}/pais?secao=assinar&metodo=cartao`,
      tag: 'eduplay-carencia-cartao',
      acaoTitulo: 'Regularizar agora',
    }
  }
  if (tipo === TIPO_PUSH_RENOVACAO_PIX) {
    return {
      ...base,
      url: '/pais?secao=assinar&metodo=cartao',
      link: `${SITE}/pais?secao=assinar&metodo=cartao`,
      tag: 'eduplay-renovacao-pix',
      acaoTitulo: 'Quero manter no ritmo',
    }
  }
  const secao = tipo === 'resumo-sexta' ? 'relatorio' : 'visao'
  return {
    ...base,
    url: `/pais?secao=${secao}`,
    link: `${SITE}/pais?secao=${secao}`,
    tag: repeticao ? `eduplay-repeticao-${tipo}` : `eduplay-${tipo}`,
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
const HORARIOS_PUSH = { 'lembrete-quarta': '0 20 * * 3', 'resumo-sexta': '0 16 * * 5', 'renovacao-pix': '0 16 * * *', 'carencia-cartao': '0 10,18 * * *' }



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


// ── Avisos transacionais de carência do cartão ───────────────────
// Cobrança recorrente recusada grava cartaoCobrancaStatus='recusada'
// e o fim da carência em cartaoPeriodoPagoAte (3 dias). Thiago
// aprovou em 28/12/2026 às 20:03: no máximo dois pushes por dia,
// às 10h e às 18h (America/Sao_Paulo), só durante a carência, com
// parada imediata ao regularizar. Não depende dos resumos; continua
// atrás de config/push {ativado:true} + token/consentimento.
const HORAS_AVISO_CARENCIA = [10, 18]
const MAX_AVISOS_CARENCIA_DIA = 2
const MAX_AVISOS_CARENCIA_CICLO = 6

function partesDataHoraSP(data) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hour12: false,
  }).formatToParts(data)
  const valor = (tipo) => partes.find(p => p.type === tipo)?.value
  return {
    dataISO: `${valor('year')}-${valor('month')}-${valor('day')}`,
    hora: Number(valor('hour')) % 24,
  }
}

function candidatoCarenciaCartao(criancas, agora) {
  const ativas = (Array.isArray(criancas) ? criancas : [])
    .filter(c => c && c.status !== 'inativo')
  if (!ativas.length) return null
  const candidatos = ativas
    .filter(c => c.cartaoCobrancaStatus === 'recusada' &&
      c.assinaturaStatus === 'ativa')
    .map(c => ({
      crianca: c,
      fimCarencia: paraData(c.cartaoPeriodoPagoAte),
      ultimaCobrancaEm: paraData(c.cartaoUltimaCobrancaEm),
    }))
    .filter(x => x.fimCarencia && x.fimCarencia.getTime() > agora.getTime() &&
      (!x.ultimaCobrancaEm || x.ultimaCobrancaEm.getTime() <= agora.getTime()))
    .sort((a, b) => a.fimCarencia.getTime() - b.fimCarencia.getTime())
  if (!candidatos.length) return null
  const candidato = candidatos[0]
  const diasRestantes = Math.ceil(
    (candidato.fimCarencia.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000))
  if (diasRestantes < 1 || diasRestantes > 3) return null
  // Regularizou por Pix vigente ou por cobrança de cartão paga que
  // cobre além da carência: para de avisar na hora.
  if (ativas.some(c => pixValido(c, agora))) return null
  if (ativas.some(c => c.cartaoCobrancaStatus === 'paga' &&
      paraData(c.cartaoPeriodoPagoAte)?.getTime() > candidato.fimCarencia.getTime())) {
    return null
  }
  const nome = ativas.length === 1
    ? String(candidato.crianca.nome || '').trim().split(/\s+/)[0] || null
    : null
  return { ...candidato, ativas, diasRestantes, nome }
}

function decidirAvisoCarenciaCartao({ criancas = [], agora = new Date(), avisosEnviados = [] } = {}) {
  const candidato = candidatoCarenciaCartao(criancas, agora)
  if (!candidato) return null
  const { dataISO, hora } = partesDataHoraSP(agora)
  // Só nos horários aprovados. A janela é a hora cheia do agendamento
  // (10h/18h); fora dela, nada — nem rajada retroativa ao ligar a
  // configuração no meio da carência.
  if (!HORAS_AVISO_CARENCIA.includes(hora)) return null
  const inicioCiclo = candidato.ultimaCobrancaEm
    ? candidato.ultimaCobrancaEm.toISOString()
    : candidato.fimCarencia.toISOString()
  const cicloChave = `carencia-cartao-${inicioCiclo}-${candidato.fimCarencia.toISOString()}`
  const chave = `${cicloChave}-${dataISO}-${hora}`
  const enviados = Array.isArray(avisosEnviados)
    ? avisosEnviados.filter(k => typeof k === 'string') : []
  if (enviados.includes(chave)) return null
  const doCiclo = enviados.filter(k => k.startsWith(`${cicloChave}-`))
  if (doCiclo.length >= MAX_AVISOS_CARENCIA_CICLO) return null
  const doDia = doCiclo.filter(k => k.startsWith(`${cicloChave}-${dataISO}-`))
  if (doDia.length >= MAX_AVISOS_CARENCIA_DIA) return null
  return {
    tipo: TIPO_PUSH_CARENCIA_CARTAO,
    chave,
    cicloChave,
    dataISO,
    hora,
    diasRestantes: candidato.diasRestantes,
    fimCarencia: candidato.fimCarencia,
    nome: candidato.nome,
  }
}

function montarMensagemCarenciaCartao({ nome = null, diasRestantes } = {}) {
  const dias = Math.min(3, Math.max(1, Math.trunc(Number(diasRestantes)) || 1))
  if (nome) {
    if (dias === 3) {
      return {
        title: `O ritmo de ${nome} está protegido por 3 dias 🌱`,
        body: 'A renovação no cartão não passou, mas ele continua estudando. Quando puder, atualize o pagamento para não interromper.',
      }
    }
    if (dias === 2) {
      return {
        title: `Faltam 2 dias de carência para ${nome} 🌱`,
        body: `${nome} continua estudando. Quando puder, atualize o pagamento no cartão ou renove no Pix para não interromper.`,
      }
    }
    return {
      title: `Hoje é o último dia da carência de ${nome} 🌱`,
      body: `${nome} continua estudando hoje. Quando puder, atualize o pagamento no cartão ou renove no Pix para seguir sem interrupção.`,
    }
  }
  if (dias === 3) {
    return {
      title: 'O ritmo de estudo está protegido por 3 dias 🌱',
      body: 'A renovação no cartão não passou, mas as missões continuam. Quando puder, atualize o pagamento para não interromper.',
    }
  }
  if (dias === 2) {
    return {
      title: 'Faltam 2 dias de carência 🌱',
      body: 'As missões continuam. Quando puder, atualize o pagamento no cartão ou renove no Pix para não interromper.',
    }
  }
  return {
    title: 'Hoje é o último dia da carência 🌱',
    body: 'As missões continuam hoje. Quando puder, atualize o pagamento no cartão ou renove no Pix para seguir sem interrupção.',
  }
}

module.exports = { TEMAS_INCENTIVO, BANCO_INCENTIVO, normalizarEstadoIncentivo, ordemIncentivo, resolverFraseIncentivo, confirmarFraseIncentivo, montarMensagemIncentivo, tokensPushValidos, consentimentoMensagensAtivo, IMAGENS_PUSH, TIPOS_PUSH, TIPO_PUSH_RENOVACAO_PIX, TIPO_PUSH_CARENCIA_CARTAO, HORAS_AVISO_CARENCIA, MAX_AVISOS_CARENCIA_DIA, MAX_AVISOS_CARENCIA_CICLO, decidirAvisoRenovacaoPix, montarMensagemRenovacaoPix, candidatoCarenciaCartao, decidirAvisoCarenciaCartao, montarMensagemCarenciaCartao, HORARIOS_PUSH, ADIAR_PUSH_HORAS, BANCO_PUSH, escolherVariacao, montarMensagemRepeticao, ajustarForaDoSono, validarPedidoAdiar, decidirPush, montarMensagemPush, montarApresentacaoPush, tokenMorto }
