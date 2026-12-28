// Mensagens de compartilhamento por público (pedido do Thiago,
// 2026-12-28): cada pessoa recebe uma frase feita para ela, não a
// mesma mensagem para todos.
//
// - Pai/mãe -> outro pai/mãe: conversa de pai para pai.
// - Criança -> responsável: voz da criança (demo em compartilharDemo.js;
//   conquista e plano expirado têm as suas nos componentes).
// - Criança -> colega: desafio de criança para criança, sem texto
//   de venda para adulto.
//
// Texto honesto: nada de "resultado garantido", preço e teste vêm da
// fonte única (precos.js) e o teste é de 5 dias ÚTEIS. Sem programa
// de indicação com recompensa (decisão do Thiago).

import { precoTexto } from "./precos.js";

export const LINK_EDUPLAY = "https://eduplay.olloapp.com.br";

/** Pai/mãe indicando para outro pai/mãe (colega, amigo, familiar). */
export function mensagemPaiParaPai({ nomeFilho, diasSeguidos, totalMissoes } = {}) {
  const nome = (nomeFilho || "").trim().split(" ")[0];
  const prova =
    diasSeguidos >= 3
      ? `${nome ? `Aqui em casa, ${nome}` : "Aqui em casa, meu filho"} já está há ${diasSeguidos} dias seguidos fazendo as missões${totalMissoes ? ` — ${totalMissoes} concluídas até agora` : ""}.`
      : `${nome ? `Aqui em casa, ${nome} fez` : "Aqui em casa, meu filho fez"} as missões de hoje pelo EduPlay e eu recebi o resumo do que ele aprendeu.`;
  return [
    "Oi! Queria te indicar uma coisa que está funcionando aqui em casa. 🙂",
    "",
    prova,
    "São missões diárias do 6º ao 9º ano, no celular, e eu recebo o resumo do dia e da semana — dá para saber se ele estudou de verdade, sem ficar cobrando.",
    "",
    `Dá para testar 5 dias úteis grátis, sem cartão. Depois é a partir de ${precoTexto(1)}. Se quiser conhecer:`,
    LINK_EDUPLAY,
  ].join("\n");
}

/** Criança desafiando um colega (fim da demo ou conquista). */
export function mensagemCriancaParaColega({ disciplina, percentual } = {}) {
  const desafio =
    percentual !== null && percentual !== undefined && percentual !== ""
      ? `Fiz uma mini-missão${disciplina ? ` de ${disciplina}` : ""} no EduPlay e tirei ${percentual}%! 🎯`
      : `Estou fazendo missões no EduPlay e juntando XP! 🎯`;
  return [
    desafio,
    "Tem leitura, quiz, atividade e no fim você explica com suas palavras. Dá para testar uma mini-missão grátis, sem cadastro:",
    `${LINK_EDUPLAY}/demo`,
    "Quero ver você tirar mais que eu! 😄",
  ].join("\n");
}
