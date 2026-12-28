// Textos que separam CHAVE DE ENTRADA de PLANO — confusão real relatada
// pelo Thiago (23/12/2026): o aviso antigo dos 180 dias fazia parecer
// que o app estava liberado para estudar, mesmo sem plano pago.
//
// Regra de linguagem em todas as telas:
// - Chave de entrada da criança (180 dias) = só o código/link que abre
//   o app, por segurança. NÃO libera missão nova.
// - Plano (período grátis ou pago) = o que libera missões novas.
// Módulo puro para testar sem Firebase.

import { paraDataCliente } from "./planoCliente.js";

export const EXPLICACAO_CHAVE_PLANO =
  "A chave de entrada só abre o aplicativo — quem libera missões novas é o plano.";

function fmtData(d) {
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

/**
 * Linha da chave de entrada a partir de acessoLiberado.expiraEm
 * (Timestamp do Firestore, Date ou string).
 */
export function textoChaveEntrada(expiraEm, agora = new Date()) {
  const d = paraDataCliente(expiraEm);
  if (!d)
    return {
      titulo: "🔑 Chave de entrada da criança",
      detalhe: "É o código/link que abre o aplicativo. Não libera missões novas.",
      vencida: false,
    };
  if (d.getTime() <= agora.getTime())
    return {
      titulo: `🔑 Chave de entrada da criança vencida em ${fmtData(d)}`,
      detalhe: "Renove a chave para a criança voltar a abrir o aplicativo. Isso não libera missões novas — quem libera é o plano.",
      vencida: true,
    };
  return {
    titulo: `🔑 Chave de entrada da criança válida até ${fmtData(d)}`,
    detalhe: "É só o código/link que abre o aplicativo, por segurança. Não libera missões novas.",
    vencida: false,
  };
}

/**
 * Linha do plano: é ele que libera missões novas.
 * planoAtivo: resultado de planoAtivoCliente(filho) ou null.
 * diasTrial: dias úteis restantes do período grátis, ou null se
 * desconhecido/ainda carregando (nunca afirmar expirado sem saber).
 */
export function textoAssinaturaAgendada(plano, diasTrial = null) {
  const data = plano?.primeiraCobrancaEm
    ? fmtData(plano.primeiraCobrancaEm) : "a data combinada";
  const dias = Number(plano?.diasRestantes);
  const temDias = Number.isFinite(dias) && dias > 0;
  if (plano?.ponteTipo === "pix" && temDias) {
    return `Seu Pix vale por mais ${dias} ${dias === 1 ? "dia" : "dias"} e o cartão já está agendado: a primeira cobrança será em ${data}, quando o Pix acabar, sem cobrança duplicada.`;
  }
  if (plano?.ponteTipo === "cartao_pago" && temDias) {
    return `Seu período já pago vale por mais ${dias} ${dias === 1 ? "dia" : "dias"} e o cartão já está agendado: a primeira cobrança será em ${data}, sem cobrança duplicada.`;
  }
  if (plano?.ponteTipo === "trial") {
    const restantes = Number.isFinite(Number(diasTrial)) && Number(diasTrial) > 0
      ? Number(diasTrial) : (temDias ? dias : null);
    return restantes
      ? `Seu teste grátis continua por ${restantes} ${restantes === 1 ? "dia útil" : "dias úteis"} e o cartão já está agendado: a primeira cobrança será em ${data}, depois do teste, sem cobrança duplicada.`
      : `Seu teste grátis continua até o fim e o cartão já está agendado: a primeira cobrança será em ${data}, sem cobrança duplicada.`;
  }
  return `O cartão já está agendado para ${data}. Não há cobrança antes dessa data.`;
}

export function textoPlano({ planoAtivo = null, diasTrial = null } = {}) {
  if (planoAtivo?.cartaoAgendado) {
    return {
      titulo: "📚 Cartão agendado — sem cobrança duplicada",
      detalhe: textoAssinaturaAgendada(planoAtivo, diasTrial),
      bloqueado: false,
    };
  }
  if (planoAtivo?.ativo && planoAtivo.cancelada)
    return {
      titulo: "📚 Plano cancelado — missões liberadas até o fim do período pago",
      detalhe: "Sem nova cobrança. Depois dessa data, missões novas ficam bloqueadas até assinar de novo.",
      bloqueado: false,
    };
  if (planoAtivo?.ativo)
    return {
      titulo: "📚 Plano ativo — missões novas liberadas",
      detalhe: "A criança pode estudar normalmente nos dias de aula.",
      bloqueado: false,
    };
  if (typeof diasTrial === "number" && diasTrial > 0)
    return {
      titulo: `📚 Período grátis ativo — ${diasTrial} ${diasTrial === 1 ? "dia útil restante" : "dias úteis restantes"}`,
      detalhe: "Missões novas liberadas durante o período grátis.",
      bloqueado: false,
    };
  if (diasTrial === 0)
    return {
      titulo: "📚 Plano expirado — missões novas bloqueadas até assinar",
      detalhe: "Mesmo com a chave de entrada válida, sem plano a criança não recebe missões novas.",
      bloqueado: true,
    };
  return {
    titulo: "📚 Plano",
    detalhe: "É o plano (período grátis ou pago) que libera missões novas.",
    bloqueado: false,
  };
}
