// Mensagens de compartilhamento por público (pedido do Thiago,
// 2026-12-28): cada pessoa recebe uma frase feita para ela, não a
// mesma mensagem para todos. Cada público tem variações com ângulos
// diferentes; o sistema sorteia uma a cada compartilhamento, evitando
// repetir a última usada naquele aparelho quando possível.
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

/**
 * Sorteia o índice de uma variação sem repetir a última usada.
 * `opcoes.variacao` força um índice (testes); `opcoes.aleatorio` e
 * `opcoes.armazenamento` permitem testar o sorteio sem navegador.
 */
const sorteiosRecentes = new Map();

export function escolherVariacao(chave, total, opcoes = {}) {
  const quantidade = Math.max(1, Math.floor(Number(total)) || 1);
  if (quantidade === 1) return 0;

  // A tela da demo monta a mensagem durante a renderização. Segurar o
  // sorteio por instantes evita trocar a frase a cada nova renderização;
  // um compartilhamento seguinte, fora dessa janela, sorteia de novo.
  const agora = Date.now();
  const recente = sorteiosRecentes.get(chave);
  if (
    !Number.isInteger(opcoes.variacao) &&
    typeof opcoes.aleatorio !== "function" &&
    recente &&
    recente.quantidade === quantidade &&
    agora - recente.quando < 2000
  ) {
    return recente.indice;
  }

  let armazenamento = opcoes.armazenamento;
  if (armazenamento === undefined) {
    try {
      armazenamento = globalThis.localStorage;
    } catch {
      armazenamento = null;
    }
  }
  const chaveArmazenamento = `eduplay:compartilhar:${chave}`;

  if (Number.isInteger(opcoes.variacao)) {
    const indice = ((opcoes.variacao % quantidade) + quantidade) % quantidade;
    try {
      armazenamento?.setItem(chaveArmazenamento, String(indice));
    } catch {
      // Sem armazenamento, a mensagem continua funcionando.
    }
    return indice;
  }

  let ultima = null;
  try {
    const salvo = armazenamento?.getItem(chaveArmazenamento);
    ultima = salvo === null || salvo === undefined ? null : Number(salvo);
  } catch {
    ultima = null;
  }

  const candidatos = Array.from({ length: quantidade }, (_, i) => i).filter(
    (i) => i !== ultima,
  );
  const aleatorio = typeof opcoes.aleatorio === "function" ? opcoes.aleatorio : Math.random;
  const sorteio = Math.min(0.999999999, Math.max(0, Number(aleatorio()) || 0));
  const indice = candidatos[Math.floor(sorteio * candidatos.length)];

  try {
    armazenamento?.setItem(chaveArmazenamento, String(indice));
  } catch {
    // Sem armazenamento, só não dá para evitar a repetição.
  }
  sorteiosRecentes.set(chave, { indice, quantidade, quando: agora });
  return indice;
}

function provaPaiParaPai({ nomeFilho, diasSeguidos, totalMissoes } = {}) {
  const nome = (nomeFilho || "").trim().split(" ")[0];
  const dias = Math.floor(Number(diasSeguidos)) || 0;
  const total = Math.floor(Number(totalMissoes)) || 0;

  if (dias >= 3) {
    const quem = nome ? `${nome} já está` : "já são";
    const sequencia = nome
      ? `${quem} há ${dias} dias seguidos fazendo as missões`
      : `${quem} ${dias} dias seguidos de missões`;
    return `Aqui em casa, ${sequencia}${total > 0 ? ` — ${total} concluídas até agora` : ""}.`;
  }
  if (nome) {
    return `Hoje, ${nome} fez as missões no EduPlay e eu recebi o resumo do aprendizado.`;
  }
  return "Hoje teve missão feita aqui em casa e eu recebi o resumo do aprendizado.";
}

const FECHAMENTO_PAI_PARA_PAI = () => [
  `Dá para testar 5 dias úteis grátis, sem cartão. Depois é a partir de ${precoTexto(1)}. Se quiser conhecer:`,
  LINK_EDUPLAY,
];

const VARIACOES_PAI_PARA_PAI = [
  // Dor: celular o dia todo e nenhuma certeza de que estudou.
  ({ prova }) => [
    "Seu filho também passa o dia no celular e você fica sem saber se houve estudo de verdade? 📱",
    "",
    `${prova} São missões em dias de aula, do 6º ao 9º ano, e eu recebo o resumo do dia e o da semana, toda sexta — sem precisar ficar cobrando.`,
    "",
    ...FECHAMENTO_PAI_PARA_PAI(),
  ],
  // Orgulho: mostrar uma conquista concreta da própria casa.
  ({ prova }) => [
    "Queria te mostrar uma coisa que está funcionando aqui em casa. 🙂",
    "",
    prova,
    "Não é só quiz: tem leitura, atividade e explicação com as próprias palavras. E eu acompanho pelo resumo que recebo.",
    "",
    ...FECHAMENTO_PAI_PARA_PAI(),
  ],
  // Dor: cobrança diária que desgasta a relação.
  ({ prova }) => [
    "Sabe aquela pergunta de todo dia — “já estudou?” — que acaba virando cobrança? Aqui, eu nem preciso mais perguntar. 😅",
    "",
    `${prova} O EduPlay manda missões do 6º ao 9º ano para o celular e me mostra o que foi aprendido no resumo do dia e no da semana.`,
    "",
    ...FECHAMENTO_PAI_PARA_PAI(),
  ],
  // Praticidade: pouco tempo para acompanhar a lição.
  ({ prova }) => [
    "Sem tempo de acompanhar a lição todos os dias? Eu também não tenho.",
    "",
    `${prova} As missões já vêm prontas para a série certa, nas cinco matérias, e o resumo me conta onde foi bem e onde precisa de atenção.`,
    "",
    ...FECHAMENTO_PAI_PARA_PAI(),
  ],
  // Curiosidade/preço: quanto custa ter certeza do estudo.
  ({ prova }) => [
    "Quanto custa saber, todo dia, se seu filho realmente estudou?",
    "",
    `${prova} No EduPlay, são missões diárias do 6º ao 9º ano no celular — e eu recebo o resumo do aprendizado, sem depender só de ouvir “já estudei”.`,
    "",
    ...FECHAMENTO_PAI_PARA_PAI(),
  ],
];

export const TOTAL_VARIACOES_PAI_PARA_PAI = VARIACOES_PAI_PARA_PAI.length;

/** Pai/mãe indicando para outro pai/mãe (colega, amigo, familiar). */
export function mensagemPaiParaPai(dados = {}, opcoes = {}) {
  const indice = escolherVariacao("pai-para-pai", VARIACOES_PAI_PARA_PAI.length, opcoes);
  return VARIACOES_PAI_PARA_PAI[indice]({ prova: provaPaiParaPai(dados) }).join("\n");
}

function resultadoColega({ disciplina, percentual } = {}) {
  const temPercentual =
    percentual !== null && percentual !== undefined && percentual !== "";
  return {
    temPercentual,
    disciplina,
    disciplinaTexto: disciplina ? ` de ${disciplina}` : "",
    percentual,
  };
}

const VARIACOES_CRIANCA_PARA_COLEGA = [
  // Desafio direto.
  ({ temPercentual, disciplinaTexto, percentual }) => [
    temPercentual
      ? `Tirei ${percentual}% numa mini-missão${disciplinaTexto} no EduPlay! 🎯`
      : "Estou fazendo missões no EduPlay e juntando XP! 🎯",
    "Quero ver você fazer a mini-missão grátis, sem cadastro, e tirar mais que eu:",
    `${LINK_EDUPLAY}/demo`,
  ],
  // Orgulho da conquista.
  ({ temPercentual, disciplinaTexto, percentual }) => [
    temPercentual
      ? `Olha isso: ${percentual}% na mini-missão${disciplinaTexto}! 🏆`
      : "Olha isso: estou avançando nas missões do EduPlay! 🏆",
    "Tem leitura, quiz, atividade, XP e medalha. Testa uma mini-missão grátis, sem cadastro, e me manda seu resultado:",
    `${LINK_EDUPLAY}/demo`,
  ],
  // Curiosidade: explicar com as próprias palavras.
  ({ temPercentual, disciplina, percentual }) => [
    temPercentual
      ? `Você consegue explicar ${disciplina || "a matéria"} com suas palavras e passar dos meus ${percentual}%? 👀`
      : "Você consegue explicar a matéria com suas palavras, sem só chutar no quiz? 👀",
    "Foi isso que eu fiz na mini-missão do EduPlay. Dá para testar grátis, sem cadastro:",
    `${LINK_EDUPLAY}/demo`,
  ],
  // Celular virando jogo de estudo.
  ({ temPercentual, disciplinaTexto, percentual }) => [
    temPercentual
      ? `Usei o celular para fazer uma mini-missão${disciplinaTexto} e tirei ${percentual}%! 📱🔥`
      : "Usei o celular para fazer missão e juntar XP no EduPlay! 📱🔥",
    "Parece jogo, mas tem leitura, quiz e atividade de verdade. Faz a sua mini-missão grátis, sem cadastro:",
    `${LINK_EDUPLAY}/demo`,
  ],
  // Revanche/competição amigável.
  ({ temPercentual, disciplinaTexto, percentual }) => [
    temPercentual
      ? `Desafio lançado: passa dos meus ${percentual}% na mini-missão${disciplinaTexto}? 😄`
      : "Desafio lançado: quero ver seu resultado numa missão do EduPlay! 😄",
    "É grátis e não precisa de cadastro. Faz aí e depois a gente compara:",
    `${LINK_EDUPLAY}/demo`,
  ],
];

export const TOTAL_VARIACOES_CRIANCA_PARA_COLEGA =
  VARIACOES_CRIANCA_PARA_COLEGA.length;

/** Criança desafiando um colega (fim da demo ou conquista). */
export function mensagemCriancaParaColega(dados = {}, opcoes = {}) {
  const indice = escolherVariacao(
    "crianca-para-colega",
    VARIACOES_CRIANCA_PARA_COLEGA.length,
    opcoes,
  );
  return VARIACOES_CRIANCA_PARA_COLEGA[indice](resultadoColega(dados)).join("\n");
}
