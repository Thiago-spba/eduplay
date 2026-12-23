// Validação do e-mail da demonstração gerada sob demanda.
//
// Sem enviar mensagem ainda não dá para provar que a caixa pertence à
// pessoa. Esta barreira confere formato, domínio descartável conhecido e
// registro MX (o domínio declara receber e-mail). A estrutura de
// verificação futura fica gravada no interessado, sem ativar envio agora.
const crypto = require('crypto')
const dns = require('dns').promises

const DOMINIOS_DESCARTAVEIS = new Set([
  '10minutemail.com', '10minutemail.net', '20minutemail.com',
  'anonbox.net', 'burnermail.io', 'dispostable.com', 'dropmail.me',
  'emailondeck.com', 'fakeinbox.com', 'getairmail.com', 'getnada.com',
  'guerrillamail.biz', 'guerrillamail.com', 'guerrillamail.de',
  'guerrillamail.info', 'guerrillamail.net', 'guerrillamail.org',
  'inboxkitten.com', 'mailcatch.com', 'maildrop.cc', 'mailinator.com',
  'mailnesia.com', 'mailsac.com', 'mintemail.com', 'moakt.com',
  'mytemp.email', 'nada.email', 'sharklasers.com', 'spam4.me',
  'temp-mail.org', 'tempail.com', 'tempmail.com', 'tempmail.net',
  'throwawaymail.com', 'trashmail.com', 'trashmail.net', 'yopmail.com',
  'yopmail.fr', 'yopmail.net',
])

function normalizarEmail(bruto) {
  if (typeof bruto !== 'string') return null
  const email = bruto.trim().toLowerCase()
  if (!email || email.length > 254 || /\s/.test(email)) return null
  const partes = email.split('@')
  if (partes.length !== 2) return null
  const [local, dominio] = partes
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return null
  if (!dominio || dominio.length > 253 || dominio.startsWith('.') || dominio.endsWith('.') || dominio.includes('..')) return null
  const rotulos = dominio.split('.')
  if (rotulos.length < 2 || rotulos.some(r => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(r))) return null
  if (!/^[a-z]{2,}$/.test(rotulos[rotulos.length - 1])) return null
  return email
}

// Chave anti-repetição: aliases óbvios não viram uma segunda demonstração.
// O endereço guardado continua sendo o que a pessoa digitou (normalizado).
function emailCanonico(email) {
  const normalizado = normalizarEmail(email)
  if (!normalizado) return null
  let [local, dominio] = normalizado.split('@')
  local = local.split('+')[0]
  if (dominio === 'gmail.com' || dominio === 'googlemail.com') {
    local = local.replace(/\./g, '')
    dominio = 'gmail.com'
  }
  return `${local}@${dominio}`
}

function dominioDescartavel(dominio) {
  const d = String(dominio || '').toLowerCase()
  for (const bloqueado of DOMINIOS_DESCARTAVEIS) {
    if (d === bloqueado || d.endsWith(`.${bloqueado}`)) return true
  }
  return false
}

function hashEmail(email) {
  const canonico = emailCanonico(email)
  if (!canonico) return null
  return crypto.createHash('sha256').update(`eduplay-demo-email:${canonico}`).digest('hex')
}

async function dominioRecebeEmail(dominio, resolverMx = dns.resolveMx) {
  let registros
  try {
    registros = await Promise.race([
      resolverMx(dominio),
      new Promise((_, reject) => setTimeout(() => {
        const e = new Error('mx timeout'); e.code = 'ETIMEOUT'; reject(e)
      }, 5000)),
    ])
  } catch (err) {
    // Domínio inexistente/sem MX é e-mail inválido; falha temporária de
    // DNS não deve condenar um endereço bom nem liberar um falso.
    if (['ENODATA', 'ENOTFOUND', 'NXDOMAIN'].includes(err?.code)) return false
    const erro = new Error('EMAIL_DNS_INDISPONIVEL')
    erro.code = 'EMAIL_DNS_INDISPONIVEL'
    throw erro
  }
  return Array.isArray(registros) && registros.some(r =>
    typeof r?.exchange === 'string' && r.exchange.trim() && r.exchange.trim() !== '.')
}

async function validarEmailDemo(bruto, { resolverMx } = {}) {
  const email = normalizarEmail(bruto)
  if (!email) return { ok: false, codigo: 'EMAIL_INVALIDO' }
  const dominio = email.split('@')[1]
  if (dominioDescartavel(dominio)) return { ok: false, codigo: 'EMAIL_DESCARTAVEL', email }
  if (!(await dominioRecebeEmail(dominio, resolverMx))) {
    return { ok: false, codigo: 'EMAIL_SEM_MX', email }
  }
  return { ok: true, email, emailCanonico: emailCanonico(email), hash: hashEmail(email), dominio }
}

// Terreno para a verificação por código quando o envio de e-mail for
// ligado. Nenhum código é gerado ou enviado nesta etapa.
function estruturaVerificacaoEmailFutura() {
  return {
    status: 'nao_iniciada',
    metodo: 'codigo_email',
    codigoHash: null,
    expiraEm: null,
    tentativas: 0,
    enviadoEm: null,
    verificadoEm: null,
  }
}

module.exports = {
  DOMINIOS_DESCARTAVEIS,
  normalizarEmail,
  emailCanonico,
  dominioDescartavel,
  hashEmail,
  dominioRecebeEmail,
  validarEmailDemo,
  estruturaVerificacaoEmailFutura,
}
