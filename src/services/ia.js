import { httpsCallable } from "firebase/functions";
import { functions } from "./firebaseFunctions";

// Instância conectada à nuvem do Firebase
// 160s: a geração ficou maior (quiz reserva, atividade variada, "explique") — o padrão de 70s cortaria
const gerarMissaoFn = httpsCallable(functions, "gerarMissao", { timeout: 160000 });

/**
 * Solicita uma nova missão educacional à Inteligência Central.
 * @param {Object} params - Dados da missão solicitada.
 * @param {string} params.disciplina - Setor do conhecimento (ex: historia).
 * @param {string} params.serie - Nível do agente (ex: 6ano).
 * @param {string} params.bimestre - Período atual.
 * @param {string} params.tema - Foco da operação.
 * @param {boolean} [params.isDemo] - Se true, usa a amostra guardada ou a mini-missão nova com e-mail.
 * @returns {Promise<Object>} O dossiê completo da missão gerada.
 */
export async function gerarMissaoIA({ disciplina, serie, bimestre, tema, isDemo, demoModo, emailInteressado, consentimentoNovidades, titulosJaGerados, codigoAcesso, tipo }) {
  // 1. BLINDAGEM DE CUSTOS (Frontend Security)
  // Evita que o sistema faça chamadas vazias à nuvem e gere custos de API.
  if (!disciplina || !serie) {
    throw new Error("Parâmetros de missão incompletos. Conexão abortada por segurança.");
  }
  // Fora da demo gratuita, o servidor exige saber de qual filho é a
  // missão (pra checar dono + assinatura/trial) — ver functions/index.js.
  if (isDemo !== true && !codigoAcesso) {
    throw new Error("Parâmetros de missão incompletos. Conexão abortada por segurança.");
  }

  // 2. INJEÇÃO DE CONTEXTO TEMPORAL (Copiloto Aware)
  // Passamos o "mundo real" para a IA, permitindo que ela identifique feriados próximos.
  const dataAtual = new Date();
  const contextoTemporal = {
    dataIso: dataAtual.toISOString(),
    dia: dataAtual.getDate(),
    mes: dataAtual.getMonth() + 1,
    ano: dataAtual.getFullYear()
  };

  try {
    // 3. REQUISIÇÃO ASSÍNCRONA OTIMIZADA
    const resultado = await gerarMissaoFn({
      disciplina,
      serie,
      bimestre,
      tema,
      contextoTemporal,
      isDemo: isDemo === true,
      demoModo: demoModo || null,
      emailInteressado: emailInteressado || null,
      consentimentoNovidades: consentimentoNovidades === true,
      titulosJaGerados: titulosJaGerados || [],
      codigoAcesso: codigoAcesso || null,
      tipo: tipo || null,
    });

    // 4. VERIFICAÇÃO DE INTEGRIDADE
    if (!resultado || !resultado.data) {
      throw new Error("Sinal perdido. A base de dados não retornou pacotes.");
    }

    if (!resultado.data.ok) {
      throw new Error(resultado.data.erro || "A Inteligência Central rejeitou o pedido.");
    }

    return resultado.data.missao;

  } catch (error) {
    // 5. TRATAMENTO TÁTICO DE ERROS
    console.error("[SISTEMA IA] Falha de Comunicação:", error);

    if (error?.code === 'unauthenticated') {
      throw new Error("Acesso Negado: O Agente não possui credenciais ativas no momento.");
    }

    // Códigos da demonstração com e-mail/amostra guardada
    const codigoDemo = [
      'EMAIL_INVALIDO', 'EMAIL_DESCARTAVEL', 'EMAIL_SEM_MX',
      'EMAIL_SEM_CONSENTIMENTO', 'EMAIL_JA_USADO', 'EMAIL_DNS_INDISPONIVEL',
      'DEMO_LIMITE_DIARIO', 'DEMO_LIMITE_IP', 'DEMO_GERANDO', 'DEMO_QUALIDADE',
    ].find(codigo => String(error?.message || '').includes(codigo));
    if (codigoDemo) throw new Error(codigoDemo);
    if (error?.code === 'already-exists') {
      throw new Error("DEMO_JA_USADA");
    }

    // Trial expirado ou sem assinatura ativa — servidor bloqueou
    if (error?.code === 'permission-denied') {
      if (error?.message?.includes('ASSINATURA_EXPIRADA')) {
        throw new Error("ASSINATURA_EXPIRADA");
      }
      throw new Error("Este perfil não pertence a esta conta.");
    }

    // Servidor barrou: já existem missões pendentes na quantidade escolhida pelo responsável
    if (error?.message?.includes('DESCANSO_FIM_DE_SEMANA')) {
      throw new Error("DESCANSO_FIM_DE_SEMANA");
    }

    if (error?.message?.includes('LIMITE_PENDENTES')) {
      throw new Error("LIMITE_PENDENTES");
    }

    if (String(error?.message || '').includes('IA_INDISPONIVEL') || String(error?.message || '').includes('LIMITE_GLOBAL_DIARIO')) {
      throw new Error('IA_INDISPONIVEL');
    }
    if (String(error?.message || '').includes('GERACAO_QUALIDADE')) {
      throw new Error(error.message);
    }
    if (error?.code === 'resource-exhausted') {
      throw new Error(error.message || 'LIMITE_DIARIO');
    }
    if (error?.code === 'internal') {
      throw new Error("Ocorreu uma falha no motor de Inteligência. Tente novamente em alguns segundos.");
    }

    throw new Error(error.message || "Erro desconhecido na geração da missão.");
  }
}