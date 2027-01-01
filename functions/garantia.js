// Garantia de 30 dias + primeiro pagamento (decisões Thiago 30/12/2026).
// Regra dos Termos: 3 missões em todos os dias úteis dos primeiros
// 30 dias corridos após o 1º pagamento, pedido até 7 dias depois.
// Arrependimento CDC art.49 (7 dias da compra online) NÃO depende
// de missão: pedido nesse prazo nunca é barrado pela garantia.
const { ehFeriadoNacionalISO } = require('./calendario')

function paraData(v) {
  if (!v) return null
  if (typeof v.toDate === 'function') { const d = v.toDate(); return d instanceof Date && !isNaN(d) ? d : null }
  const d = new Date(v); return isNaN(d) ? null : d
}
function somarMesesClamp(data, meses) {
  const d = new Date(data); const dia = d.getUTCDate()
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + meses)
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(dia, ultimo)); return d
}
// Melhor sinal do 1º pagamento: carimbo novo; legado deriva do
// histórico Pix (base mais antiga) ou assinaturaInicio passado.
function primeiroPagamentoDe({ responsavel = {}, criancas = [] } = {}) {
  const candidatos = [paraData(responsavel.primeiroPagamentoEm)]
  for (const e of (Array.isArray(responsavel.pixHistorico) ? responsavel.pixHistorico : [])) {
    candidatos.push(paraData(e.base))
  }
  for (const c of criancas) {
    candidatos.push(paraData(c.primeiroPagamentoEm))
    const ini = paraData(c.assinaturaInicio)
    if (ini && ini.getTime() <= Date.now() && (c.pixStatus === 'pago' || c.assinaturaStatus === 'ativa' || c.plano === 'pix' || c.plano === 'assinatura')) candidatos.push(ini)
  }
  const validos = candidatos.filter(Boolean).sort((a, b) => a - b)
  return validos[0] || null
}
function diaISO_SP(data) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(data)
}
function diasUteisEntre(inicio, fimExclusivo) {
  // Dias úteis (seg-sex, sem feriado nacional) em SP, [inicio, fim)
  const dias = []
  let cursor = new Date(inicio)
  for (let i = 0; i < 40 && cursor < fimExclusivo; i++) {
    const iso = diaISO_SP(cursor)
    const dow = new Date(`${iso}T12:00:00Z`).getUTCDay()
    if (dow >= 1 && dow <= 5 && !ehFeriadoNacionalISO(iso) && !dias.includes(iso)) dias.push(iso)
    cursor = new Date(cursor.getTime() + 86400000)
  }
  return dias
}
// missoes: [{criancaId, feita, feitaEm}] de todas as crianças.
function avaliarGarantia({ primeiroPagamentoEm, agora = new Date(), missoes = [], criancaIds = [] } = {}) {
  const primeiro = paraData(primeiroPagamentoEm)
  if (!primeiro) return { elegivel: false, motivo: 'sem_primeiro_pagamento', arrependimento7Dias: false }
  const fim30 = new Date(primeiro.getTime() + 30 * 86400000)
  const fimPedido = new Date(primeiro.getTime() + 37 * 86400000)
  const arrependimento7Dias = agora.getTime() <= primeiro.getTime() + 7 * 86400000
  if (agora > fimPedido) return { elegivel: false, motivo: 'fora_da_janela', primeiroPagamentoEm: primeiro, fimPedido, arrependimento7Dias }
  const dias = diasUteisEntre(primeiro, fim30)
  const porCrianca = {}
  for (const id of criancaIds) {
    const porDia = {}
    for (const m of missoes) {
      if (m.criancaId !== id || m.feita !== true) continue
      // Só carimbo de servidor conta: Timestamp do Firestore (toDate)
      // ou Date. Texto/número gravado pelo cliente não prova missão
      // feita naquele dia — era o caminho de forjar a garantia com
      // feitaEm retroativo. As rules também exigem feitaEm ==
      // request.time na conclusão; aqui é a segunda trava.
      const bruto = m.feitaEm
      if (!bruto || (typeof bruto.toDate !== 'function' && !(bruto instanceof Date))) continue
      const feitaEm = paraData(bruto); if (!feitaEm) continue
      const iso = diaISO_SP(feitaEm)
      if (dias.includes(iso)) porDia[iso] = (porDia[iso] || 0) + 1
    }
    const cumpridos = dias.filter(d => (porDia[d] || 0) >= 3).length
    porCrianca[id] = { diasExigidos: dias.length, diasCumpridos: cumpridos }
  }
  const valores = Object.values(porCrianca)
  const missoesOk = valores.length > 0 && valores.every(v => v.diasCumpridos >= v.diasExigidos)
  return {
    elegivel: missoesOk, motivo: missoesOk ? 'criterios_cumpridos' : 'missoes_insuficientes',
    primeiroPagamentoEm: primeiro, fim30, fimPedido, arrependimento7Dias,
    diasExigidos: dias.length, porCrianca,
  }
}
module.exports = { paraData, somarMesesClamp, primeiroPagamentoDe, avaliarGarantia, diasUteisEntre, diaISO_SP }
