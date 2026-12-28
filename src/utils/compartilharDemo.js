// Mensagens prontas para a criança enviar ao responsável no fim da
// amostra grátis (WhatsApp/compartilhar/copiar).
//
// Voz de criança de verdade: curta, com o resultado real dela e um
// chamariz de orgulho ou desafio. Nada de parágrafo de adulto sobre
// revisão pedagógica na boca da criança — essa explicação fica na
// página, onde o responsável lê com calma.
//
// Cada compartilhamento sorteia uma variação, evitando repetir a
// última usada naquele aparelho. Preço e teste vêm da fonte única
// (precos.js), sem esconder que depois do teste é pago.

import { precoTexto } from "./precos.js";
import { escolherVariacao } from "./compartilhar.js";

export const LINK_EDUPLAY = "https://eduplay.olloapp.com.br";

function montarResultado({
  disciplina,
  assunto,
  serie,
  bimestre,
  percentual,
  detalhe,
} = {}) {
  const onde = [
    disciplina ? `de ${disciplina}` : null,
    assunto ? `sobre ${assunto}` : null,
    serie || bimestre
      ? `(${[serie, bimestre].filter(Boolean).join(", ")})`
      : null,
  ]
    .filter(Boolean)
    .join(" ");
  const missao = onde ? `a mini-missão ${onde}` : "uma mini-missão no EduPlay";
  const temPercentual =
    percentual !== null && percentual !== undefined && percentual !== "";

  return {
    temPercentual,
    percentual,
    disciplina,
    resultado: temPercentual
      ? `Fiz ${missao} e tirei ${percentual}%${detalhe ? ` (${detalhe})` : ""}.`
      : `Fiz ${missao}.`,
  };
}

const FECHAMENTO_CRIANCA_PARA_PAIS = () => [
  `Dá para testar 5 dias úteis grátis, sem cartão. Depois é a partir de ${precoTexto(1)}. Você libera para mim?`,
  LINK_EDUPLAY,
];

const VARIACOES_CRIANCA_PARA_PAIS = [
  // Orgulho: mostrar a conquista primeiro.
  ({ resultado }) => [
    "Olha o que eu consegui! 🎓",
    "",
    `${resultado} Teve leitura, quiz, atividade e eu expliquei com minhas palavras. Quero continuar!`,
    "",
    ...FECHAMENTO_CRIANCA_PARA_PAIS(),
  ],
  // Desafio: não foi só chutar resposta.
  ({ resultado }) => [
    "Eu achei que era só quiz, mas tive que explicar com minhas palavras! 😄",
    "",
    `${resultado} Se eu continuar, tem missões novas todo dia de aula e você recebe o resumo do que eu aprendi.`,
    "",
    ...FECHAMENTO_CRIANCA_PARA_PAIS(),
  ],
  // Curiosidade: convidar o responsável a ver.
  ({ resultado }) => [
    "Posso te mostrar uma coisa? 👀",
    "",
    `Testei o EduPlay. ${resultado} Tem áudio, ajuda para tirar dúvida, XP e medalhas — e você recebe o resumo do que eu aprendi.`,
    "",
    ...FECHAMENTO_CRIANCA_PARA_PAIS(),
  ],
  // Rotina: querer transformar em hábito.
  ({ resultado }) => [
    "Quero fazer as missões todo dia de aula. Posso? 🙏",
    "",
    `${resultado} No EduPlay é pelo celular, nas matérias da minha série, e você recebe o resumo do dia e o da semana para ver se eu estudei.`,
    "",
    ...FECHAMENTO_CRIANCA_PARA_PAIS(),
  ],
  // Pedido direto, falando do preço sem esconder.
  ({ resultado }) => [
    "Tenho um pedido: deixa eu continuar no EduPlay? 🎯",
    "",
    `${resultado} Gostei porque não é só assistir vídeo: eu leio, respondo, faço atividade e explico do meu jeito.`,
    "",
    ...FECHAMENTO_CRIANCA_PARA_PAIS(),
  ],
];

export const TOTAL_VARIACOES_CRIANCA_PARA_PAIS =
  VARIACOES_CRIANCA_PARA_PAIS.length;

export function mensagemParaResponsavel(dados = {}, opcoes = {}) {
  const indice = escolherVariacao(
    "crianca-para-pais",
    VARIACOES_CRIANCA_PARA_PAIS.length,
    opcoes,
  );
  return VARIACOES_CRIANCA_PARA_PAIS[indice](montarResultado(dados)).join("\n");
}
