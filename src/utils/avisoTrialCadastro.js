// Aviso do teste grátis no cadastro/adicionar filho.
// Regra (Thiago, 31/12/2026): um único teste por responsável, 5 dias
// úteis, até 3 filhos cadastrados no mesmo período. Filho adicionado
// depois do fim não ganha novo teste. O texto muda conforme o estado
// real da conta para nunca prometer teste a quem já usou ou já paga.

export const TEXTO_TRIAL_DISPONIVEL =
  "Aproveite: o teste grátis é uma única vez por responsável e vale para até 3 filhos cadastrados nesses 5 dias úteis. Cadastre agora todos os filhos que vão usar — filho adicionado depois do fim do teste não ganha um novo teste grátis.";

export const TEXTO_TRIAL_JA_USADO =
  "Seu teste grátis já foi usado. Filho adicionado entra somente com o plano pago da família.";

export const TEXTO_TRIAL_CONFERINDO =
  "Estamos conferindo se o seu teste grátis ainda está disponível. Ele é uma única vez por responsável e vale para até 3 filhos cadastrados nos mesmos 5 dias úteis.";

export function textoTrialAtivo(diasRestantes) {
  const dias = Math.max(0, Math.floor(Number(diasRestantes) || 0));
  return `Restam ${dias} ${dias === 1 ? "dia útil" : "dias úteis"} do seu único teste grátis. Filho cadastrado agora usa só esse tempo restante; depois que acabar, outro filho não ganha um novo teste grátis.`;
}

function dataSP(data) {
  return data.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

// Mesma régua do servidor/cliente: conta dias úteis (seg-sex) já
// decorridos desde o início, no fuso de São Paulo.
export function diasRestantesTrial(inicio, agora = new Date()) {
  if (!inicio) return null;
  const inicioData = inicio instanceof Date ? inicio : new Date(inicio);
  if (Number.isNaN(inicioData.getTime()) || inicioData.getTime() > agora.getTime()) return null;
  const cursor = new Date(`${dataSP(inicioData)}T12:00:00Z`);
  const hoje = new Date(`${dataSP(agora)}T12:00:00Z`);
  let passados = 0;
  while (cursor < hoje) {
    const dia = cursor.getUTCDay();
    if (dia !== 0 && dia !== 6) passados++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return Math.max(0, 5 - passados);
}

/**
 * Decide o aviso do formulário.
 * - temPlanoPagoOuAgendado: não fala em aproveitar teste; só preço.
 * - diasTrial: restante já calculado pela tela (null = desconhecido).
 * - trialInicio/trialJaUsado/trialConhecido: resposta do servidor
 *   (sincronizarTrialResponsavel), que conhece e-mail/aparelho mesmo
 *   antes do primeiro filho existir.
 */
export function avisoTrialCadastro({
  temPlanoPagoOuAgendado = false,
  cartaoAgendado = false,
  diasTrial = null,
  trialInicio = null,
  trialJaUsado = false,
  trialConhecido = false,
  agora = new Date(),
} = {}) {
  if (temPlanoPagoOuAgendado) {
    return {
      tipo: "pagante",
      texto: cartaoAgendado
        ? "Filho adicionado entra no plano da família sem cobrança proporcional agora. No cartão agendado, o valor ajusta na primeira cobrança; as missões liberam quando o período pago começar, salvo se ainda houver teste ou período pago vigente."
        : "Filho adicionado entra no plano atual sem cobrança proporcional agora. No cartão, o valor ajusta na próxima cobrança; no Pix, na renovação.",
    };
  }

  const restantes = typeof diasTrial === "number"
    ? diasTrial
    : diasRestantesTrial(trialInicio, agora);

  if (trialJaUsado || restantes === 0) {
    return { tipo: "usado", texto: TEXTO_TRIAL_JA_USADO };
  }
  if (typeof restantes === "number" && restantes > 0) {
    return { tipo: "ativo", texto: textoTrialAtivo(restantes), diasRestantes: restantes };
  }
  if (trialConhecido && !trialInicio) {
    return { tipo: "disponivel", texto: TEXTO_TRIAL_DISPONIVEL };
  }
  return { tipo: "conferindo", texto: TEXTO_TRIAL_CONFERINDO };
}
