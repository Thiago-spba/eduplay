// ─────────────────────────────────────────────────────────────
// FRASES EDUCATIVAS E MOTIVACIONAIS — banco no código, sem IA.
// Tom direto: esforço, estratégia e constância. Nada de texto
// emocional/romantizado. A frase muda a cada abertura do app
// (rotação por abertura + dia), sem repetir a anterior.
// ─────────────────────────────────────────────────────────────

export const FRASES = [
  { emoji: "🧠", texto: "Quem explica o que aprendeu para outra pessoa fixa o conteúdo duas vezes mais rápido." },
  { emoji: "🎯", texto: "Errar mostra exatamente onde focar. Revisar o erro vale mais que acertar de primeira." },
  { emoji: "📈", texto: "Estudar um pouco todo dia rende mais que estudar muito de vez em quando." },
  { emoji: "🔍", texto: "Antes de responder, releia a pergunta. Metade dos erros está em não ler o enunciado inteiro." },
  { emoji: "✍️", texto: "Anotar com suas próprias palavras ajuda a memória mais que só reler o texto." },
  { emoji: "⏱️", texto: "Trabalhar em blocos curtos com pausa no meio mantém a atenção por mais tempo." },
  { emoji: "🧩", texto: "Problema difícil se resolve em partes: separe o que você sabe do que precisa descobrir." },
  { emoji: "📚", texto: "Ler 15 minutos por dia amplia o vocabulário e melhora o desempenho em todas as matérias." },
  { emoji: "🔁", texto: "Revisar hoje o que estudou ontem faz o conteúdo ficar na memória de longo prazo." },
  { emoji: "💡", texto: "Fazer perguntas sobre o assunto é sinal de entendimento, não de fraqueza." },
  { emoji: "🏃", texto: "Constância vence intensidade: sequência de dias constrói resultado." },
  { emoji: "🧮", texto: "Conferir a conta por outro caminho é o jeito mais rápido de pegar um erro bobo." },
  { emoji: "🗺️", texto: "Ligar o conteúdo novo a algo que você já conhece torna o aprendizado mais sólido." },
  { emoji: "🎓", texto: "Nota é consequência de método: ler, praticar, revisar e repetir." },
  { emoji: "🌱", texto: "Ninguém nasce sabendo. Habilidade é treino acumulado, dia após dia." },
  { emoji: "🔬", texto: "Testar uma hipótese e observar o resultado é como a ciência avança — vale para estudar também." },
  { emoji: "📝", texto: "Resumir em três linhas o que estudou prova se você entendeu de verdade." },
  { emoji: "⚡", texto: "Começar pela tarefa mais difícil, com a mente descansada, economiza tempo depois." },
  { emoji: "🏆", texto: "Comparar-se com você mesmo de ontem é a medida certa de progresso." },
  { emoji: "🧭", texto: "Ter um objetivo claro para a sessão de estudo aumenta o foco e o aproveitamento." },
  { emoji: "🔢", texto: "Matemática se aprende fazendo exercícios, não só assistindo à explicação." },
  { emoji: "📖", texto: "Palavra nova no texto? Anote o significado. Vocabulário é ferramenta para todas as provas." },
  { emoji: "🌍", texto: "Entender o porquê das coisas fixa melhor que decorar a resposta pronta." },
  { emoji: "💪", texto: "Dificuldade é parte do treino. Se está fácil demais, você não está avançando." },
];

// Índice determinístico por dia (fuso SP) + número da abertura.
// Garante frase diferente a cada abertura e sem repetir a anterior.
export function indiceFrase(diaISO, aberturas) {
  const dia = typeof diaISO === "string" ? diaISO : "";
  let hash = 0;
  for (let i = 0; i < dia.length; i++) hash = (hash * 31 + dia.charCodeAt(i)) >>> 0;
  const n = Number.isFinite(Number(aberturas)) ? Math.max(0, Math.floor(Number(aberturas))) : 0;
  return (hash + n) % FRASES.length;
}

const CHAVE_ABERTURAS = "eduplay_aberturas";
const CHAVE_ULTIMA = "eduplay_frase_ultima";

// Frase desta abertura: incrementa o contador local e nunca repete
// a frase da abertura anterior (mesmo virando o dia).
export function fraseDaAbertura(agora = new Date()) {
  const diaISO = agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  let aberturas = 0;
  let ultima = -1;
  try {
    aberturas = Number(localStorage.getItem(CHAVE_ABERTURAS)) || 0;
    ultima = Number(localStorage.getItem(CHAVE_ULTIMA));
    if (!Number.isInteger(ultima)) ultima = -1;
  } catch {
    /* sem localStorage: usa só o dia */
  }
  let idx = indiceFrase(diaISO, aberturas);
  if (idx === ultima) idx = (idx + 1) % FRASES.length;
  try {
    localStorage.setItem(CHAVE_ABERTURAS, String(aberturas + 1));
    localStorage.setItem(CHAVE_ULTIMA, String(idx));
  } catch {
    /* ignora */
  }
  return FRASES[idx];
}
