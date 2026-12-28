// Fila de revisão pedagógica (admin). O validador marca missao.revisaoPendente;
// aqui montamos o item que Thiago (professor) e Lu (pedagoga) veem no painel
// admin. Revisão humana é focada nos itens sinalizados pelo validador —
// não é revisão de todo o conteúdo, e os textos do site dizem isso.
//
// O código de acesso da criança NUNCA vai para a tela: fica só no documento
// da fila (coleção negada ao cliente nas rules), para o servidor limpar a
// marcação na missão quando o admin conclui a revisão.

const crypto = require('crypto')

const ADMIN_EMAIL = 'thiago.rpba@gmail.com'

// Id determinístico do item de uma missão salva: o registro na geração
// automática e o backfill da listagem usam o MESMO id, então a mesma
// missão nunca entra duas vezes na fila.
function idFilaRevisao(codigoAcesso, missaoId) {
  return crypto.createHash('sha256').update(`${codigoAcesso}:${missaoId}`).digest('hex').slice(0, 40)
}

function ehAdminToken(token) {
  return !!token && token.email === ADMIN_EMAIL && token.email_verified === true
}

const texto = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')

function quizSeguro(quiz) {
  if (!Array.isArray(quiz)) return []
  return quiz.slice(0, 6).map((q) => ({
    pergunta: texto(q?.pergunta, 1000),
    opcoes: Array.isArray(q?.opcoes) ? q.opcoes.slice(0, 6).map((o) => texto(o, 500)) : [],
    correta: Number.isInteger(q?.correta) ? q.correta : 0,
    respostaCorreta: texto(q?.respostaCorreta, 500),
    explicacao: texto(q?.explicacao, 1000),
  }))
}

// Snapshot do extra com teto por campo. Cortar o JSON serializado no meio
// (slice) quebrava o parse com extra grande e derrubava o registro na fila.
function extraSeguro(extra) {
  if (!extra || typeof extra !== 'object') return null
  const lista = (v, max, cap) => (Array.isArray(v) ? v.slice(0, max).map((x) => texto(x, cap)) : [])
  const base = {
    tipo: texto(extra.tipo, 32),
    instrucao: texto(extra.instrucao, 300),
    comoFazer: texto(extra.comoFazer, 1000),
    explicacao: texto(extra.explicacao, 1000),
  }
  if (extra.tipo === 'pares') {
    base.pares = Array.isArray(extra.pares)
      ? extra.pares.slice(0, 8).map((par) => ({ conceito: texto(par?.conceito, 300), explicacao: texto(par?.explicacao, 1000) }))
      : []
  } else if (extra.tipo === 'fakenews') {
    base.afirmacoes = Array.isArray(extra.afirmacoes)
      ? extra.afirmacoes.slice(0, 8).map((a) => ({ texto: texto(a?.texto, 1000), verdadeira: a?.verdadeira === true, explicacao: texto(a?.explicacao, 1000) }))
      : []
  } else if (extra.tipo === 'ordem') {
    base.itens = lista(extra.itens, 8, 500)
  } else if (extra.tipo === 'erro') {
    base.enunciado = texto(extra.enunciado, 1000)
    base.passos = lista(extra.passos, 8, 1000)
    base.passoErrado = Number.isInteger(extra.passoErrado) ? extra.passoErrado : null
    base.passoCorreto = texto(extra.passoCorreto, 1000)
  }
  return base
}

// Snapshot enxuto e seguro do que o revisor precisa julgar.
function montarItemFila({ codigoAcesso, missaoId = null, criancaNome = '', serie = '', disciplina = '', bimestre = '', origem = 'manual', missao = {} }) {
  const motivos = Array.isArray(missao.revisaoPendente?.motivos)
    ? missao.revisaoPendente.motivos.slice(0, 8).map((m) => texto(m, 500)).filter(Boolean)
    : []
  return {
    status: 'pendente',
    origem,
    codigoAcesso,
    missaoId,
    criancaNome: texto(criancaNome, 80),
    serie: texto(serie || missao.serie, 16),
    disciplina: texto(disciplina || missao.disciplina, 32),
    bimestre: texto(bimestre || missao.bimestre, 16),
    titulo: texto(missao.titulo, 300),
    tema: texto(missao.tema, 200),
    motivos,
    marcadoEm: texto(missao.revisaoPendente?.em, 40) || null,
    resumo: texto(missao.resumo, 4000),
    quiz: quizSeguro(missao.atividades?.quiz),
    quizReserva: quizSeguro(missao.atividades?.quizReserva),
    extra: extraSeguro(missao.atividades?.extra),
    explique: missao.atividades?.explique && typeof missao.atividades.explique === 'object'
      ? {
          pergunta: texto(missao.atividades.explique.pergunta, 500),
          pontosChave: Array.isArray(missao.atividades.explique.pontosChave)
            ? missao.atividades.explique.pontosChave.slice(0, 5).map((p) => texto(p, 300))
            : [],
        }
      : null,
  }
}

// O que a tela do admin pode ver: sem código de acesso da criança.
function itemParaTela(id, dados) {
  const { codigoAcesso, ...resto } = dados || {}
  return { id, ...resto, criadoEm: dados?.criadoEm?.toDate ? dados.criadoEm.toDate().toISOString() : null }
}

module.exports = { ADMIN_EMAIL, ehAdminToken, idFilaRevisao, montarItemFila, itemParaTela }
