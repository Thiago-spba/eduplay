// Resumo único da assinatura da família para a aba Assinar.
//
// A decisão de tela nunca pode depender só do filho selecionado:
// o plano é da família, o preço segue os filhos ativos e perfil
// guardado/inativo fica fora do preço e do acesso. Se os campos de
// um irmão estiverem divergentes, mas outro irmão tiver plano pago
// válido, a tela mostra a família como pagante (o servidor espelha
// os campos ao abrir o painel) em vez de oferecer assinatura de novo.

import { planoAtivoCliente } from "./planoCliente.js";
import { precoFamilia, rotuloFilhos } from "./precos.js";
import { nomesLista } from "./escolhaFilhosCliente.js";

const primeiroNome = (nome) =>
  String(nome || "Filho").trim().split(/\s+/)[0] || "Filho";

function pontuarPlano(plano) {
  if (!plano) return 0;
  if (plano.ativo && plano.tipo === "cartao" && !plano.cancelada) return 500;
  if (plano.ativo && plano.tipo === "pix") return 400;
  if (plano.ativo && plano.cancelada) return 300;
  if (plano.cartaoAgendado) return 200;
  if (plano.ativo) return 100;
  return 0;
}

export function tabelaAssinaturaFamilia() {
  return [1, 2, 3].map((qtdFilhos) => ({
    qtdFilhos,
    rotulo: rotuloFilhos(qtdFilhos),
    mensal: precoFamilia(qtdFilhos, "mensal"),
    anual: precoFamilia(qtdFilhos, "anual"),
    texto: `${rotuloFilhos(qtdFilhos)}: R$ ${precoFamilia(qtdFilhos, "mensal")}/mês ou R$ ${precoFamilia(qtdFilhos, "anual")}/ano`,
  }));
}

export function resumoAssinaturaFamilia(filhos = [], agora = new Date()) {
  const todos = (Array.isArray(filhos) ? filhos : []).filter(Boolean);
  const ativos = todos.filter((f) => f.status !== "inativo");
  const inativos = todos.filter((f) => f.status === "inativo");
  const entradas = ativos.map((filho) => ({
    filho,
    plano: planoAtivoCliente(filho, agora),
  }));
  const representante = [...entradas]
    .sort((a, b) => pontuarPlano(b.plano) - pontuarPlano(a.plano))[0] || null;
  const planoBase = representante?.plano || {
    ativo: false,
    tipo: null,
    diasRestantes: null,
    expiraEm: null,
    cartaoAgendado: false,
    primeiraCobrancaEm: null,
    ponteTipo: null,
  };
  const cartaoAgendado = entradas.some((x) => x.plano.cartaoAgendado);
  const primeiraCobrancaEm = entradas
    .map((x) => x.plano.primeiraCobrancaEm)
    .filter(Boolean)
    .sort((a, b) => a.getTime() - b.getTime())[0] || null;
  const plano = {
    ...planoBase,
    cartaoAgendado,
    primeiraCobrancaEm,
    // Cancelada só é o estado da família se nenhum plano ativo
    // não cancelado estiver valendo em outro irmão.
    cancelada: !!planoBase.cancelada &&
      !entradas.some((x) => x.plano.ativo && !x.plano.cancelada),
  };

  const qtdFilhos = Math.max(1, ativos.length);
  const periodo = representante?.filho?.assinaturaCartaoPeriodo ||
    representante?.filho?.planoPeriodo || "mensal";
  const precoMensal = precoFamilia(qtdFilhos, "mensal");
  const precoAnual = precoFamilia(qtdFilhos, "anual");
  const precoPeriodo = precoFamilia(qtdFilhos, periodo);
  const nomesAtivos = ativos.map((f) => primeiroNome(f.nome));
  const nomesInativos = inativos.map((f) => primeiroNome(f.nome));
  const familiaAtiva = entradas.some((x) => x.plano.ativo);
  const divergente = familiaAtiva &&
    entradas.some((x) => !x.plano.ativo);

  const filhosComCartao = ativos.filter((f) =>
    ["ativa", "agendada"].includes(f.assinaturaStatus));
  const qtdsContratadas = [...new Set(filhosComCartao
    .map((f) => Number(f.assinaturaCartaoQtdFilhos || f.planoQtdFilhos || 0))
    .filter((qtd) => Number.isFinite(qtd) && qtd > 0))];
  const qtdContratadaCartao = qtdsContratadas.length === 1
    ? qtdsContratadas[0] : null;
  const ajusteCartaoPendente = filhosComCartao.length > 0 &&
    qtdsContratadas.some((qtd) => qtd !== qtdFilhos);
  const ajusteCartaoDesconhecido = filhosComCartao.length > 0 &&
    qtdsContratadas.length === 0;

  const textoAcesso = familiaAtiva
    ? `${nomesLista(nomesAtivos)} ${ativos.length === 1 ? "tem" : "têm"} acesso completo ao EduPlay.`
    : "";
  const textoPrecoAtual =
    `Plano família: R$ ${precoMensal}/mês para ${rotuloFilhos(qtdFilhos)}` +
    (periodo === "anual" ? ` (período anual: R$ ${precoAnual}/ano).` : ".");

  let textoRenovacao = "";
  if (plano.ativo && plano.tipo === "cartao" && !plano.cancelada) {
    textoRenovacao = ajusteCartaoPendente
      ? `Filho adicionado ou reativado entra sem cobrança proporcional agora. O valor da família passa para R$ ${precoPeriodo}/${periodo === "anual" ? "ano" : "mês"} na próxima renovação automática do cartão.`
      : ajusteCartaoDesconhecido
        ? `A renovação é automática no cartão. Se a quantidade de filhos mudou, o valor se ajusta na próxima renovação para R$ ${precoPeriodo}/${periodo === "anual" ? "ano" : "mês"}, sem cobrança proporcional agora.`
        : `Renovação automática no cartão por R$ ${precoPeriodo}/${periodo === "anual" ? "ano" : "mês"} para ${rotuloFilhos(qtdFilhos)}.`;
  } else if (plano.ativo && plano.tipo === "pix") {
    const dias = Number(plano.diasRestantes);
    textoRenovacao =
      `Seu acesso pago via Pix${Number.isFinite(dias) && dias > 0 ? ` vale por mais ${dias} ${dias === 1 ? "dia" : "dias"}` : ""}. ` +
      `O Pix não renova automaticamente: na próxima renovação manual, o valor é R$ ${precoPeriodo}/${periodo === "anual" ? "ano" : "mês"} para ${rotuloFilhos(qtdFilhos)}. ` +
      "Se renovar agora, os dias restantes são somados.";
  }

  return {
    ativos,
    inativos,
    qtdFilhos,
    nomesAtivos,
    nomesInativos,
    plano,
    familiaAtiva,
    cartaoAgendado,
    primeiraCobrancaEm,
    divergente,
    periodo,
    precoMensal,
    precoAnual,
    precoPeriodo,
    qtdContratadaCartao,
    ajusteCartaoPendente,
    ajusteCartaoDesconhecido,
    textoAcesso,
    textoPrecoAtual,
    textoRenovacao,
    tabela: tabelaAssinaturaFamilia(),
  };
}
