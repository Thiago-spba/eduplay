// Trava do teste grátis por e-mail do responsável (pedido do Thiago,
// 28/12/2026): quem já usou os 5 dias úteis grátis não ganha outro
// teste — nem apagando a conta/criança e recadastrando, nem voltando
// com uma conta Google recriada (uid novo, mesmo e-mail).
//
// Como funciona: o servidor guarda um registro permanente por e-mail
// na coleção `testesGratisUsados`, com a chave sendo o HASH do e-mail
// canônico (o endereço em si não fica gravado nessa coleção). O
// registro guarda só a data em que o teste daquele e-mail começou.
// Vale sempre o início MAIS ANTIGO entre o registro e a conta atual:
// apagar dados ou trocar de uid não zera o relógio.
//
// E-mail canônico é o mesmo da demo (emailDemo.js): alias com "+"
// cai na mesma chave em qualquer domínio e, no Gmail, pontos no nome
// e googlemail.com também. E-mail totalmente novo continua sendo um
// e-mail novo — nenhuma trava por e-mail impede isso (ver relatório);
// o que ela fecha é o reuso do MESMO endereço e dos aliases óbvios.
//
// Módulo puro (sem Firebase) para testar a decisão isolada; quem lê e
// grava no Firestore é trialInicioDoResponsavel em index.js.
const crypto = require('crypto')
const { emailCanonico } = require('./emailDemo')

// Chave do registro permanente. Prefixo próprio para o hash do teste
// nunca colidir com o hash da demo (interessadosDemo).
function chaveTrialEmail(email) {
  const canonico = emailCanonico(email)
  if (!canonico) return null
  return crypto.createHash('sha256').update(`eduplay-trial-email:${canonico}`).digest('hex')
}

function paraData(valor) {
  if (!valor) return null
  if (typeof valor.toDate === 'function') {
    const d = valor.toDate()
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null
  }
  const d = valor instanceof Date ? valor : new Date(valor)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Decide o início efetivo do teste e o que gravar.
 * - inicioConta: início já conhecido nesta conta (responsavel/crianças)
 * - inicioRegistro: início gravado no registro permanente do e-mail
 *
 * Retorna:
 * - inicioEfetivo: o mais antigo dos dois (ou null se o teste ainda
 *   não começou — só entrar no painel não queima o teste)
 * - gravarRegistro: criar/atualizar o registro permanente com o
 *   início efetivo (conta antiga sem registro entra no registro com
 *   a data que já tinha — migração sem ganhar nem perder dias)
 * - jaUsouAntes: o registro é anterior a esta conta (voltou com o
 *   mesmo e-mail depois de apagar/recriar) — a tela mostra a oferta
 *   de assinar em vez de um teste novo
 */
function decidirRegistroTrial({ inicioConta, inicioRegistro } = {}) {
  const conta = paraData(inicioConta)
  const registro = paraData(inicioRegistro)
  if (!conta && !registro) {
    return { inicioEfetivo: null, gravarRegistro: false, jaUsouAntes: false }
  }
  const inicioEfetivo = conta && registro
    ? new Date(Math.min(conta.getTime(), registro.getTime()))
    : (conta || registro)
  return {
    inicioEfetivo,
    // Grava quando ainda não há registro (primeira vez/backfill) ou
    // quando esta conta prova um início mais antigo que o registrado.
    gravarRegistro: !registro || inicioEfetivo.getTime() < registro.getTime(),
    jaUsouAntes: !!registro && (!conta || registro.getTime() < conta.getTime()),
  }
}


// ── Camada do aparelho ─────────────────────────────────────────────
// Marca persistente no navegador (localStorage + IndexedDB + Cache
// Storage, ver src/utils/marcaAparelho.js) com um identificador
// aleatório, sem dado pessoal. O servidor guarda o registro pelo
// HASH desse identificador em testesGratisAparelhos. Quem troca de
// e-mail no mesmo aparelho não ganha teste novo; quem apaga tudo de
// propósito gera um identificador novo e passa — é camada
// complementar, a principal continua sendo o e-mail.
function chaveTrialAparelho(aparelhoId) {
  if (typeof aparelhoId !== 'string') return null
  const id = aparelhoId.trim()
  if (!/^[a-zA-Z0-9-]{16,64}$/.test(id)) return null
  return crypto.createHash('sha256').update(`eduplay-trial-aparelho:${id}`).digest('hex')
}

/**
 * Decisão completa: conta + registro do e-mail + registro/marca do
 * aparelho. Vale o início mais antigo. Cuidados anti-falso-positivo:
 * - Bloqueado só pelo aparelho (ex.: mãe cadastra no celular onde o
 *   pai já testou): NÃO cria registro para o e-mail dela — num
 *   aparelho próprio ela ainda tem o teste dela.
 * - Bloqueado só pelo e-mail num aparelho limpo: não marca o
 *   aparelho no servidor só pelo login; a marca local é gravada pelo
 *   cliente após a sincronização confirmar o teste, e aí sim o
 *   aparelho entra no registro (marcaAparelhoEm).
 * - Registro de cada camada nasce do uso real nesta conta
 *   (inicioConta) ou da marca local confirmada.
 */
function decidirRegistrosTrial({ inicioConta, inicioEmail, inicioAparelho, marcaAparelhoEm } = {}) {
  const conta = paraData(inicioConta)
  const email = paraData(inicioEmail)
  const aparelhoReg = paraData(inicioAparelho)
  const marca = paraData(marcaAparelhoEm)
  const aparelho = aparelhoReg && marca
    ? new Date(Math.min(aparelhoReg.getTime(), marca.getTime()))
    : (aparelhoReg || marca)
  const candidatos = [conta, email, aparelho].filter(Boolean)
  if (!candidatos.length) {
    return {
      inicioEfetivo: null, gravarEmail: false, gravarAparelho: false,
      jaUsouNesteEmail: false, jaUsouNesteAparelho: false,
    }
  }
  const inicioEfetivo = new Date(Math.min(...candidatos.map(d => d.getTime())))
  const bloqueadoPorAparelho = !!aparelho && (!conta || aparelho.getTime() < conta.getTime())
  const bloqueadoPorEmail = !!email && (!conta || email.getTime() < conta.getTime())
  return {
    inicioEfetivo,
    // E-mail só entra no registro pelo uso real desta conta, e nunca
    // quando o bloqueio veio só do aparelho compartilhado.
    gravarEmail: !!conta && !bloqueadoPorAparelho &&
      (!email || conta.getTime() < email.getTime()),
    // Aparelho entra pelo uso real nesta conta ou pela marca local
    // confirmada pelo cliente.
    gravarAparelho: (!!conta && !bloqueadoPorEmail &&
      (!aparelhoReg || conta.getTime() < aparelhoReg.getTime())) ||
      (!!marca && (!aparelhoReg || marca.getTime() < aparelhoReg.getTime())),
    // Candidato a gravar no registro do aparelho (o mais antigo entre
    // uso real e marca local).
    inicioParaAparelho: conta && marca
      ? new Date(Math.min(conta.getTime(), marca.getTime()))
      : (conta || marca),
    jaUsouNesteEmail: bloqueadoPorEmail,
    jaUsouNesteAparelho: bloqueadoPorAparelho,
  }
}

module.exports = { chaveTrialEmail, decidirRegistroTrial, chaveTrialAparelho, decidirRegistrosTrial }
