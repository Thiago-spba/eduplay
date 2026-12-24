// Mensagem pronta para a criança enviar ao responsável no fim da amostra
// grátis (WhatsApp/compartilhar/copiar). Voz da criança, com o resultado
// dela na mini-missão, o que a versão completa tem, trial, preço e link.
//
// Texto honesto: a revisão pedagógica (professores especialistas e pedagogos) é focada nos
// itens que o validador automático de coerência sinaliza — nunca prometer
// revisão humana de todas as missões.

import { precoTexto } from "./precos.js";

export const LINK_EDUPLAY = "https://eduplay.olloapp.com.br";

export function mensagemParaResponsavel({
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
  ].filter(Boolean).join(" ");
  const resultado =
    percentual !== null && percentual !== undefined && percentual !== ""
      ? `Fiz a mini-missão ${onde} e tirei ${percentual}%${detalhe ? ` (${detalhe})` : ""}.`
      : `Fiz a mini-missão ${onde}.`;

  return [
    "Oi! Acabei de testar a amostra grátis do EduPlay 🎓",
    "",
    resultado,
    "Teve leitura, quiz, atividade, explicação com minhas palavras e vídeos do tema. Quero continuar!",
    "",
    "Na versão completa tem missões novas todo dia de aula no conteúdo da minha série, leitura em áudio, assistente para tirar dúvidas, trilha com XP e medalhas, e um painel para você acompanhar minhas notas e evolução.",
    "",
    "As missões passam por uma revisão automática de coerência, e a revisão pedagógica de professores especialistas e pedagogos é focada nos itens que essa revisão sinaliza.",
    "",
    `São 5 dias úteis grátis para testar, depois a partir de ${precoTexto(1)} no plano família (2 filhos ${precoTexto(2)}, 3 filhos ${precoTexto(3)}). Você pode liberar para mim aqui:`,
    LINK_EDUPLAY,
  ].join("\n");
}
