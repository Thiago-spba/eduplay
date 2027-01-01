const { test } = require('node:test')
const assert = require('node:assert')
const { decidirPush, montarMensagemPush, tokenMorto, consentimentoMensagensAtivo, tokensPushValidos } = require('./push')

test('sexta só com resumo semanal ligado; quarta com diário ou semanal', () => {
  assert.deepEqual(
    decidirPush({ diaSemana: 5, frequencias: { semanal: true }, hojeISO: '2027-01-01' }),
    { tipo: 'resumo-sexta', chave: 'push-resumo-sexta-2027-01-01' })
  assert.equal(decidirPush({ diaSemana: 5, frequencias: { diario: true }, hojeISO: '2027-01-01' }), null)
  assert.equal(
    decidirPush({ diaSemana: 3, frequencias: { diario: true }, hojeISO: '2026-12-30' }).tipo,
    'lembrete-quarta')
  assert.equal(
    decidirPush({ diaSemana: 3, frequencias: { semanal: true }, hojeISO: '2026-12-30' }).tipo,
    'lembrete-quarta')
})

test('resumos todos desligados: nenhum push; outros dias: nenhum', () => {
  for (const dia of [0, 1, 2, 3, 4, 5, 6]) {
    assert.equal(decidirPush({ diaSemana: dia, frequencias: {}, hojeISO: '2026-12-30' }), null)
  }
  assert.equal(decidirPush({ diaSemana: 1, frequencias: { diario: true, semanal: true }, hojeISO: '2026-12-28' }), null)
  assert.equal(decidirPush({ diaSemana: 4, frequencias: { diario: true, semanal: true }, hojeISO: '2026-12-31' }), null)
})

test('não repete o push do mesmo dia', () => {
  assert.equal(decidirPush({
    diaSemana: 5, frequencias: { semanal: true },
    ultimoPushChave: 'push-resumo-sexta-2027-01-01', hojeISO: '2027-01-01',
  }), null)
})

test('modelos com dado real, singular e plural', () => {
  assert.deepEqual(
    montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 4, diasSemana: 3 }),
    {
      title: 'Resumo da semana de Onze 🌱',
      body: 'Onze fez 4 missões em 3 dias de estudo nesta semana. Toque para ver onde foi bem e onde precisa de atenção.',
    })
  assert.match(
    montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 1, diasSemana: 1 }).body,
    /fez 1 missão em 1 dia/)
  assert.match(
    montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 2, diasSemana: 2 }).body,
    /fez 2 missões nesta semana\. O resumo completo chega na sexta, às 16h\./)
})

test('sem missão feita, a mensagem diz isso — sem número inventado', () => {
  assert.match(
    montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 0, diasSemana: 0 }).body,
    /não fez missões/)
  assert.match(
    montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 0, diasSemana: 0 }).body,
    /ainda não fez missão nesta semana/)
})

test('token morto é reconhecido para remoção', () => {
  assert.equal(tokenMorto('messaging/registration-token-not-registered'), true)
  assert.equal(tokenMorto('messaging/invalid-registration-token'), true)
  assert.equal(tokenMorto('messaging/internal-error'), false)
  assert.equal(tokenMorto(undefined), false)
})

const { HORARIOS_PUSH, ADIAR_PUSH_HORAS, validarPedidoAdiar } = require('./push')

test('horarios: quarta 20h, sexta 16h (resumo escrito segue 20h)', () => {
  assert.equal(HORARIOS_PUSH['lembrete-quarta'], '0 20 * * 3')
  assert.equal(HORARIOS_PUSH['resumo-sexta'], '0 16 * * 5')
  const quarta = montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 2, diasSemana: 2 })
  assert.match(quarta.body, /sexta, às 16h/)
})

test('veracidade: numero vem do dado, sem inventar nem inflar', () => {
  const zero = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 0, diasSemana: 0 })
  assert.match(zero.body, /não fez missões/)
  const real = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 4, diasSemana: 3 })
  assert.match(real.body, /fez 4 missões em 3 dias/)
  const quebrado = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: NaN, diasSemana: -2 })
  assert.match(quebrado.body, /não fez missões/)
})

test('receber depois: pedido valido uma vez, 2 horas', () => {
  assert.equal(ADIAR_PUSH_HORAS, 2)
  assert.deepEqual(validarPedidoAdiar({ token: 'x'.repeat(30), tipo: 'resumo-sexta' }),
    { token: 'x'.repeat(30), tipo: 'resumo-sexta' })
  assert.equal(validarPedidoAdiar({ token: 'curto', tipo: 'resumo-sexta' }), null)
  assert.equal(validarPedidoAdiar({ token: 'x'.repeat(30), tipo: 'outro' }), null)
  assert.equal(validarPedidoAdiar({}), null)
})

const { montarMensagemRepeticao, ajustarForaDoSono } = require('./push')

test('repeticoes: importancia sem culpa, numero real, maximo 2', () => {
  const r1 = montarMensagemRepeticao({ tipo: 'resumo-sexta', etapa: 1, nome: 'Onze', missoesSemana: 0 })
  assert.match(r1.body, /ainda não fez missão/)
  assert.match(r1.body, /desenvolvimento do seu filho|ritmo|estudo/)
  const r2 = montarMensagemRepeticao({ tipo: 'resumo-sexta', etapa: 2, nome: 'Onze', missoesSemana: 4 })
  assert.match(r2.title, /Último|Fechando|lembrete|semana/i)
  assert.match(r2.body, /fez 4 missões/)
})

test('repeticao nunca cai de madrugada', () => {
  const noite = ajustarForaDoSono(new Date('2026-12-29T01:00:00-03:00'))
  assert.equal(noite.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false }), '08')
  const tarde = ajustarForaDoSono(new Date('2026-12-28T18:00:00-03:00'))
  assert.equal(tarde.getTime(), new Date('2026-12-28T18:00:00-03:00').getTime())
})

const { BANCO_PUSH } = require('./push')

test('banco: 5 variacoes por situacao, primeira e o texto aprovado', () => {
  for (const [situacao, banco] of Object.entries(BANCO_PUSH)) {
    assert.equal(banco.length, 5, situacao)
    const textos = new Set(banco.map(v => v.title + '|' + v.body))
    assert.equal(textos.size, 5, `${situacao} tem variacao repetida`)
  }
  assert.match(BANCO_PUSH['sexta-com'][0].title, /Resumo da semana de \{nome\}/)
  assert.match(BANCO_PUSH['quarta-sem'][0].body, /ainda não fez missão/)
})

test('nenhuma variacao promete resultado', () => {
  const proibido = /garant|vai aprender|resultado|aprovad|nota (boa|alta)|melhor aluno|certeza/i
  for (const banco of Object.values(BANCO_PUSH)) {
    for (const v of banco) assert.doesNotMatch(v.title + ' ' + v.body, proibido)
  }
})

test('numero real preservado em todas as variacoes', () => {
  // com missoes: o numero exato aparece; sem: diz que nao fez, sem numero de missao
  for (let i = 0; i < 5; i++) {
    const semana = new Date(Date.UTC(2027, 0, 4 + i * 7)).toISOString().slice(0, 10) // segundas seguidas giram a variacao
    const sexta = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 4, diasSemana: 3, responsavelId: 'resp-teste', semanaISO: semana })
    assert.match(sexta.body, /4 missões/)
    assert.match(sexta.body, /3 dias/)
    const quarta = montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 2, diasSemana: 2, responsavelId: 'resp-teste', semanaISO: semana })
    assert.match(quarta.body, /2 missões/)
    const semSexta = montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: 0, diasSemana: 0, responsavelId: 'resp-teste', semanaISO: semana })
    assert.match(semSexta.body, /não fez missões/)
    assert.doesNotMatch(semSexta.body, /\d+ miss/)
    const semQuarta = montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: 0, diasSemana: 0, responsavelId: 'resp-teste', semanaISO: semana })
    assert.match(semQuarta.body, /ainda não fez missão/)
    for (const etapa of [1, 2]) {
      const repCom = montarMensagemRepeticao({ tipo: 'resumo-sexta', etapa, nome: 'Onze', missoesSemana: 4, responsavelId: 'resp-teste', semanaISO: semana })
      assert.match(repCom.body, /fez 4 missões/)
      const repSem = montarMensagemRepeticao({ tipo: 'lembrete-quarta', etapa, nome: 'Onze', missoesSemana: 0, responsavelId: 'resp-teste', semanaISO: semana })
      assert.match(repSem.body, /ainda não fez missão/)
    }
  }
})

test('rotacao: nunca repete texto na mesma semana, muda na semana seguinte', () => {
  const segundas = []
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(2027, 0, 4 + i * 7))
    segundas.push(d.toISOString().slice(0, 10))
  }
  for (const responsavelId of ['resp-a', 'resp-b', 'resp-c', 'outro-responsavel-123']) {
    for (const comMissoes of [true, false]) {
      const n = comMissoes ? 4 : 0
      let anterior = null
      for (const semanaISO of segundas) {
        const avisos = [
          montarMensagemPush({ tipo: 'lembrete-quarta', nome: 'Onze', missoesSemana: n, diasSemana: 3, responsavelId, semanaISO }),
          montarMensagemRepeticao({ tipo: 'lembrete-quarta', etapa: 1, nome: 'Onze', missoesSemana: n, responsavelId, semanaISO }),
          montarMensagemRepeticao({ tipo: 'lembrete-quarta', etapa: 2, nome: 'Onze', missoesSemana: n, responsavelId, semanaISO }),
          montarMensagemPush({ tipo: 'resumo-sexta', nome: 'Onze', missoesSemana: n, diasSemana: 3, responsavelId, semanaISO }),
          montarMensagemRepeticao({ tipo: 'resumo-sexta', etapa: 1, nome: 'Onze', missoesSemana: n, responsavelId, semanaISO }),
          montarMensagemRepeticao({ tipo: 'resumo-sexta', etapa: 2, nome: 'Onze', missoesSemana: n, responsavelId, semanaISO }),
        ].map(m => m.title + '|' + m.body)
        assert.equal(new Set(avisos).size, avisos.length,
          `repetiu na semana ${semanaISO} (${responsavelId}, com=${comMissoes})`)
        if (anterior) {
          avisos.forEach((texto, i) => assert.notEqual(texto, anterior[i],
            `mesma variacao duas semanas seguidas (${semanaISO}, aviso ${i})`))
        }
        anterior = avisos
      }
    }
  }
})

test('ferias escolares: nenhum push de cobranca', () => {
  const { decidirPush } = require('./push')
  assert.equal(decidirPush({ diaSemana: 3, frequencias: { diario: true, semanal: true }, hojeISO: '2026-12-30', ferias: true }), null)
  assert.equal(decidirPush({ diaSemana: 5, frequencias: { semanal: true }, hojeISO: '2027-01-01', ferias: true }), null)
  assert.ok(decidirPush({ diaSemana: 5, frequencias: { semanal: true }, hojeISO: '2027-02-12', ferias: false }))
})

const {
  decidirAvisoRenovacaoPix, montarMensagemRenovacaoPix,
  montarApresentacaoPush,
} = require('./push')
const AGORA_RENOVACAO = new Date('2026-12-28T19:00:00-03:00')
const DIA_RENOVACAO = 24 * 60 * 60 * 1000
const criancaPix = (dias, extra = {}) => ({
  nome: 'Onze Silva', status: 'ativo', plano: 'pix', pixStatus: 'pago',
  assinaturaAtiva: true,
  assinaturaInicio: { toDate: () => new Date(AGORA_RENOVACAO.getTime() - (30 - dias) * DIA_RENOVACAO) },
  pixExpiraEm: { toDate: () => new Date(AGORA_RENOVACAO.getTime() + dias * DIA_RENOVACAO) },
  ...extra,
})

test('renovação Pix: janela de 7 dias, fora dela não avisa', () => {
  for (const dias of [1, 5, 7]) {
    const d = decidirAvisoRenovacaoPix({ criancas: [criancaPix(dias)], agora: AGORA_RENOVACAO })
    assert.equal(d.diasRestantes, dias)
    assert.equal(d.nome, 'Onze')
  }
  assert.equal(decidirAvisoRenovacaoPix({ criancas: [criancaPix(8)], agora: AGORA_RENOVACAO }), null)
  assert.equal(decidirAvisoRenovacaoPix({ criancas: [criancaPix(0)], agora: AGORA_RENOVACAO }), null)
})

test('renovação Pix: cartão ativo ou agendado não recebe; dedupe por ciclo', () => {
  assert.equal(decidirAvisoRenovacaoPix({
    criancas: [criancaPix(5, { assinaturaStatus: 'ativa' })], agora: AGORA_RENOVACAO,
  }), null)
  assert.equal(decidirAvisoRenovacaoPix({
    criancas: [criancaPix(5, {
      assinaturaStatus: 'agendada',
      primeiraCobrancaCartaoEm: { toDate: () => new Date(AGORA_RENOVACAO.getTime() + 5 * DIA_RENOVACAO) },
    })],
    agora: AGORA_RENOVACAO,
  }), null)
  const primeira = decidirAvisoRenovacaoPix({ criancas: [criancaPix(5)], agora: AGORA_RENOVACAO })
  assert.equal(decidirAvisoRenovacaoPix({
    criancas: [criancaPix(5)], agora: AGORA_RENOVACAO,
    ultimoAvisoChave: primeira.chave,
  }), null)
  // Novo ciclo (expiração empilhada) gera chave nova.
  const novoCiclo = decidirAvisoRenovacaoPix({
    criancas: [criancaPix(35)], agora: AGORA_RENOVACAO,
    ultimoAvisoChave: primeira.chave,
  })
  assert.equal(novoCiclo, null) // fora da janela; só avisa na última semana dele
})

test('renovação Pix: família com vários filhos usa texto neutro, sem nome errado', () => {
  const d = decidirAvisoRenovacaoPix({
    criancas: [criancaPix(5), criancaPix(5, { nome: 'Outra Crianca' })],
    agora: AGORA_RENOVACAO,
  })
  assert.equal(d.nome, null)
  const msg = montarMensagemRenovacaoPix({ nome: d.nome, diasRestantes: d.diasRestantes })
  assert.doesNotMatch(msg.title + msg.body, /Onze|Outra/)
})

test('renovação Pix: texto humanizado exato, singular e plural, sem promessa', () => {
  assert.deepEqual(montarMensagemRenovacaoPix({ nome: 'Onze', diasRestantes: 7 }), {
    title: 'Não deixe o ritmo de Onze parar 🌱',
    body: 'Você acompanhou cada avanço dele. Faltam 7 dias para o Pix terminar: ative no cartão e ele continua sem interrupção, sem cobrança duplicada e sem fidelidade.',
  })
  assert.match(montarMensagemRenovacaoPix({ nome: 'Onze', diasRestantes: 1 }).body,
    /Falta 1 dia para o Pix terminar/)
  const texto = JSON.stringify(montarMensagemRenovacaoPix({ nome: 'Onze', diasRestantes: 3 }))
  assert.doesNotMatch(texto, /garant|vai aprender|resultado|aprovad|nota (boa|alta)/i)
})

test('renovação Pix: clique vai para Assinar no cartão, ação nomeada, 16h diário', () => {
  const visual = montarApresentacaoPush('renovacao-pix')
  assert.equal(visual.url, '/pais?secao=assinar&metodo=cartao')
  assert.equal(visual.acaoTitulo, 'Quero manter no ritmo')
  assert.equal(HORARIOS_PUSH['renovacao-pix'], '0 16 * * *')
})

test('nome do push é dinâmico: vem do cadastro da criança', () => {
  const d = decidirAvisoRenovacaoPix({
    criancas: [criancaPix(7, { nome: 'Maria Clara Souza' })],
    agora: AGORA_RENOVACAO,
  });
  assert.equal(d.nome, 'Maria');
  const msg = montarMensagemRenovacaoPix({ nome: d.nome, diasRestantes: d.diasRestantes });
  assert.equal(msg.title, 'Não deixe o ritmo de Maria parar 🌱');
  assert.doesNotMatch(msg.title + msg.body, /Onze/);
});

const {
  decidirAvisoCarenciaCartao, montarMensagemCarenciaCartao,
  TIPO_PUSH_CARENCIA_CARTAO,
} = require('./push')
// Cobrança recusada em 10/01 09h SP; carência até 13/01 09h SP.
const criancaCarencia = (extra = {}) => ({
  nome: 'Onze Silva', status: 'ativo',
  assinaturaAtiva: true, assinaturaStatus: 'ativa', plano: 'assinatura',
  cartaoCobrancaStatus: 'recusada',
  cartaoUltimaCobrancaEm: { toDate: () => new Date('2027-01-10T09:00:00-03:00') },
  cartaoPeriodoPagoAte: { toDate: () => new Date('2027-01-13T09:00:00-03:00') },
  ...extra,
})
const emSP = (iso) => new Date(iso)

test('carência: só 10h e 18h SP, dentro da janela de 3 dias', () => {
  const d10 = decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia()], agora: emSP('2027-01-10T10:00:00-03:00'),
  })
  assert.equal(d10.tipo, TIPO_PUSH_CARENCIA_CARTAO)
  assert.equal(d10.hora, 10)
  assert.equal(d10.diasRestantes, 3)
  assert.equal(d10.nome, 'Onze')
  const d18 = decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia()], agora: emSP('2027-01-11T18:00:00-03:00'),
  })
  assert.equal(d18.hora, 18)
  assert.equal(d18.diasRestantes, 2)
  const dUltimo = decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia()], agora: emSP('2027-01-12T18:00:00-03:00'),
  })
  assert.equal(dUltimo.diasRestantes, 1)
  for (const hora of ['2027-01-10T09:59:00-03:00', '2027-01-10T11:00:00-03:00',
    '2027-01-10T16:00:00-03:00', '2027-01-10T19:00:00-03:00',
    '2027-01-13T10:00:00-03:00']) {
    assert.equal(decidirAvisoCarenciaCartao({
      criancas: [criancaCarencia()], agora: emSP(hora),
    }), null, hora)
  }
  // Antes da recusa e depois da carência: nada.
  assert.equal(decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia({
      cartaoPeriodoPagoAte: { toDate: () => new Date('2027-01-20T09:00:00-03:00') },
    })],
    agora: emSP('2027-01-10T10:00:00-03:00'),
  }), null) // período pago longo: só avisa nos 3 dias finais
})

test('carência: dedupe por horário, máximo 2/dia e 6/ciclo', () => {
  const horarios = [
    '2027-01-10T10:00:00-03:00', '2027-01-10T18:00:00-03:00',
    '2027-01-11T10:00:00-03:00', '2027-01-11T18:00:00-03:00',
    '2027-01-12T10:00:00-03:00', '2027-01-12T18:00:00-03:00',
  ]
  const enviados = []
  for (const h of horarios) {
    const d = decidirAvisoCarenciaCartao({
      criancas: [criancaCarencia()], agora: emSP(h), avisosEnviados: enviados,
    })
    assert.ok(d, h)
    // Rodar de novo no mesmo horário não repete.
    assert.equal(decidirAvisoCarenciaCartao({
      criancas: [criancaCarencia()], agora: emSP(h),
      avisosEnviados: [...enviados, d.chave],
    }), null)
    enviados.push(d.chave)
  }
  assert.equal(enviados.length, 6)
  assert.equal(new Set(enviados).size, 6)
})

test('carência: regularizar para na hora (Pix vigente ou cobrança paga)', () => {
  const agora = emSP('2027-01-11T10:00:00-03:00')
  assert.equal(decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia({
      plano: 'pix', pixStatus: 'pago',
      assinaturaInicio: { toDate: () => emSP('2027-01-11T09:00:00-03:00') },
      pixExpiraEm: { toDate: () => emSP('2027-02-10T09:00:00-03:00') },
    })],
    agora,
  }), null)
  assert.equal(decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia({
      cartaoCobrancaStatus: 'paga',
      cartaoPeriodoPagoAte: { toDate: () => emSP('2027-02-10T09:00:00-03:00') },
    })],
    agora,
  }), null)
  // Cancelou de propósito: não fica cobrando regularização.
  assert.equal(decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia({ assinaturaStatus: 'cancelled' })], agora,
  }), null)
  // Sem recusa: nada.
  assert.equal(decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia({ cartaoCobrancaStatus: 'aguardando' })], agora,
  }), null)
})

test('carência: nome dinâmico; vários filhos, texto neutro', () => {
  const d = decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia({ nome: 'Maria Clara Souza' })],
    agora: emSP('2027-01-10T10:00:00-03:00'),
  })
  assert.equal(d.nome, 'Maria')
  assert.match(montarMensagemCarenciaCartao({ nome: d.nome, diasRestantes: 3 }).title,
    /ritmo de Maria/)
  const familia = decidirAvisoCarenciaCartao({
    criancas: [criancaCarencia(), criancaCarencia({ nome: 'Outra Crianca' })],
    agora: emSP('2027-01-10T10:00:00-03:00'),
  })
  assert.equal(familia.nome, null)
  const msg = montarMensagemCarenciaCartao({ nome: null, diasRestantes: 3 })
  assert.doesNotMatch(msg.title + msg.body, /Onze|Outra/)
})

test('carência: textos aprovados por dia, sem promessa nem pressão', () => {
  assert.deepEqual(montarMensagemCarenciaCartao({ nome: 'Onze', diasRestantes: 3 }), {
    title: 'O ritmo de Onze está protegido por 3 dias 🌱',
    body: 'A renovação no cartão não passou, mas ele continua estudando. Quando puder, atualize o pagamento para não interromper.',
  })
  assert.match(montarMensagemCarenciaCartao({ nome: 'Onze', diasRestantes: 2 }).title,
    /Faltam 2 dias de carência para Onze/)
  assert.match(montarMensagemCarenciaCartao({ nome: 'Onze', diasRestantes: 2 }).body,
    /continua estudando.*cartão ou renove no Pix/)
  assert.match(montarMensagemCarenciaCartao({ nome: 'Onze', diasRestantes: 1 }).title,
    /Hoje é o último dia da carência de Onze/)
  for (const dias of [1, 2, 3]) {
    const texto = JSON.stringify(montarMensagemCarenciaCartao({ nome: 'Onze', diasRestantes: dias }))
    assert.doesNotMatch(texto, /garant|vai aprender|resultado|aprovad|multa|urgente|imediatamente/i)
  }
})

test('carência: clique Assinar no cartão, ação Regularizar agora, 10h/18h', () => {
  const visual = montarApresentacaoPush('carencia-cartao')
  assert.equal(visual.url, '/pais?secao=assinar&metodo=cartao')
  assert.equal(visual.acaoTitulo, 'Regularizar agora')
  assert.match(visual.icon, /icon-push-512\.png$/)
  assert.match(visual.badge, /badge-96\.png$/)
  assert.equal(HORARIOS_PUSH['carencia-cartao'], '0 10,18 * * *')
})


test('consentimento: explícito vence token; legado com aparelho segue ligado', () => {
  const token = 't'.repeat(30)
  assert.equal(consentimentoMensagensAtivo({ consentimentoMensagens: true }), true)
  assert.equal(consentimentoMensagensAtivo({ consentimentoMensagens: false, pushTokens: [token] }), false)
  assert.equal(consentimentoMensagensAtivo({ pushTokens: [token] }), true)
  assert.equal(consentimentoMensagensAtivo({ pushTokens: [] }), false)
  assert.equal(consentimentoMensagensAtivo({}), false)
  assert.deepEqual(tokensPushValidos({ pushTokens: [token, token, 'curto', 42] }), [token])
})

const {
  TEMAS_INCENTIVO, BANCO_INCENTIVO, resolverFraseIncentivo,
  confirmarFraseIncentivo, montarMensagemIncentivo,
} = require('./push')

test('incentivo: 5 temas x 8 frases, sem premiação/Pix/cartão nem promessa', () => {
  assert.equal(TEMAS_INCENTIVO.length, 5)
  assert.equal(BANCO_INCENTIVO.length, 40)
  for (const tema of TEMAS_INCENTIVO) {
    assert.equal(BANCO_INCENTIVO.filter(f => f.tema === tema.id).length, 8, tema.id)
  }
  assert.equal(new Set(BANCO_INCENTIVO.map(f => f.id)).size, 40)
  assert.equal(new Set(BANCO_INCENTIVO.map(f => f.title + '|' + f.body)).size, 40)
  const proibido = /prêmio|premiação|sorvete|pix|cartão|carência|garant|vai aprender|resultado|aprovad|nota (boa|alta)|culpa|vergonha/i
  for (const frase of BANCO_INCENTIVO) {
    assert.doesNotMatch(frase.title + ' ' + frase.body, proibido, frase.id)
  }
})

test('incentivo: não repete até acabar o ciclo e nova ordem não começa igual', () => {
  let estado = null
  const vistos = []
  for (let i = 0; i < 40; i++) {
    const reserva = resolverFraseIncentivo({
      estado, chave: `envio-${i}`, responsavelId: 'familia-teste', agoraMs: i,
    })
    assert.ok(reserva.frase)
    vistos.push(reserva.frase.id)
    estado = confirmarFraseIncentivo(estado, reserva.claim)
  }
  assert.equal(new Set(vistos).size, 40)
  const proxima = resolverFraseIncentivo({
    estado, chave: 'envio-40', responsavelId: 'familia-teste', agoraMs: 40,
  })
  assert.equal(proxima.claim.ciclo, 1)
  assert.notEqual(proxima.frase.id, vistos[39])
})

test('incentivo: reserva idempotente, concorrência barrada e falha não avança', () => {
  const primeira = resolverFraseIncentivo({
    estado: null, chave: 'mesma', responsavelId: 'familia-teste', agoraMs: 1000,
  })
  const retry = resolverFraseIncentivo({
    estado: null, claim: primeira.claim, chave: 'mesma',
    responsavelId: 'familia-teste', agoraMs: 2000,
  })
  assert.equal(retry.frase.id, primeira.frase.id)
  assert.equal(retry.reaproveitada, true)
  const concorrente = resolverFraseIncentivo({
    estado: null, claim: primeira.claim, chave: 'outra',
    responsavelId: 'familia-teste', agoraMs: 2000,
  })
  assert.equal(concorrente.bloqueado, true)
  // Sem confirmar (falha no FCM), o histórico continua vazio.
  assert.deepEqual(confirmarFraseIncentivo(null, null),
    { ciclo: 0, usados: [], ultimaId: null })
  const confirmado = confirmarFraseIncentivo(null, primeira.claim)
  const confirmadoDeNovo = confirmarFraseIncentivo(confirmado, primeira.claim)
  assert.deepEqual(confirmadoDeNovo, confirmado)
})

test('incentivo por tema: não repete no tema e preserva outros temas', () => {
  let estado = null
  const vistos = []
  for (let i = 0; i < 8; i++) {
    const reserva = resolverFraseIncentivo({
      estado, chave: `tema-${i}`, responsavelId: 'familia-teste',
      temaId: 'acompanhar', agoraMs: i,
    })
    assert.equal(reserva.frase.tema, 'acompanhar')
    vistos.push(reserva.frase.id)
    estado = confirmarFraseIncentivo(estado, reserva.claim)
  }
  assert.equal(new Set(vistos).size, 8)
  const outra = resolverFraseIncentivo({
    estado, chave: 'tema-outro', responsavelId: 'familia-teste',
    temaId: 'habito-diario', agoraMs: 99,
  })
  assert.equal(outra.frase.tema, 'habito-diario')
})

test('incentivo: nome/progresso reais, vários filhos sem nome errado', () => {
  const frase = BANCO_INCENTIVO[0]
  const um = montarMensagemIncentivo({
    frase, nome: 'Onze', missoesSemana: 2, diasSemana: 2,
  })
  assert.match(um.body, /Onze fez 2 missões em 2 dias/)
  const varios = montarMensagemIncentivo({
    frase, nome: 'Onze', missoesSemana: 5, diasSemana: 3, variasCriancas: true,
  })
  assert.match(varios.body, /seus filhos fizeram 5 missões em 3 dias/)
  assert.doesNotMatch(varios.body, /Onze/)
  const zero = montarMensagemIncentivo({
    frase, nome: 'Onze', missoesSemana: 0, diasSemana: 0,
  })
  assert.match(zero.body, /ainda não fez missão/)
})
