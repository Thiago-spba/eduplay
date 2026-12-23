// Mensagens da criança conforme o modo de geração de missões.
//
// A configuração (autoMissoes) vive no documento do responsável, que a
// criança não pode ler; o painel espelha o valor no documento da criança
// (igual ao prêmio). Sem o campo espelhado ainda, vale o modo manual —
// é o texto que já existia, sem prometer missão que não vem.
//
// Automático de verdade exige também não estar pausado: com pausa manual
// ou pausa por inatividade o job da madrugada não gera, então prometer
// "amanhã cedinho" seria mentira. Nesses casos cai no texto manual, que
// aponta para o responsável (quem pode retomar/gerar).
import { fmtDataSP, ehFimDeSemanaSP } from "./datas.js";

export function modoAutomaticoAtivo(crianca) {
  return (
    crianca?.autoMissoes === true &&
    crianca?.autoPausadaPorInatividade !== true &&
    crianca?.missoesPausadas !== true
  );
}

const TEXTO_MANUAL_GERAR = "Seu responsável pode gerar novas quando quiser.";
const TEXTO_MANUAL_PEDIR =
  "Peça para o responsável gerar missões no Painel e volte aqui para jogar.";

// "Amanhã cedinho" só quando amanhã é dia de semana (o job roda seg–sex
// de madrugada). Sexta/fim de semana: próxima manhã de aula, sem prometer
// sábado nem domingo.
function textoAutomaticoChegada(hoje = new Date()) {
  const amanha = new Date(hoje.getTime());
  amanha.setDate(amanha.getDate() + 1);
  return ehFimDeSemanaSP(amanha)
    ? "Na próxima manhã de aula chegam missões novas para você."
    : "Amanhã cedinho chegam missões novas para você.";
}

/** Segunda linha da tela "Tudo em dia!" da matéria. */
export function mensagemTudoEmDia(crianca, hoje = new Date()) {
  return modoAutomaticoAtivo(crianca)
    ? textoAutomaticoChegada(hoje)
    : TEXTO_MANUAL_GERAR;
}

/** Estado vazio: nenhuma missão disponível ainda (Home/Mapa). */
export function mensagemSemMissao(crianca, hoje = new Date()) {
  return modoAutomaticoAtivo(crianca)
    ? textoAutomaticoChegada(hoje)
    : TEXTO_MANUAL_PEDIR;
}

/** Rodapé do cartão de fim de semana. */
export function mensagemFimDeSemanaRodape(crianca) {
  return modoAutomaticoAtivo(crianca)
    ? "Suas missões te esperam na segunda-feira. Bom descanso! 💚"
    : "Bom descanso! 💚 Na segunda, seu responsável pode gerar missões novas.";
}

const NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/**
 * Missões de hoje concluídas (Home): diz quando vem a próxima.
 * No manual não promete amanhã — quem gera é o responsável.
 * No automático mantém a lógica de fim de semana/feriado: na sexta (ou
 * antes de feriado) convida a aproveitar o descanso com a família.
 * ehFeriado é injetado pela tela (a lista de feriados vive em services/db).
 */
export function mensagemProximaMissao(crianca, hoje = new Date(), ehFeriado = () => false) {
  if (!modoAutomaticoAtivo(crianca)) {
    return "Mandou bem! Seu responsável pode gerar novas missões quando quiser.";
  }
  const dia = new Date(hoje.getTime());
  let temFeriado = false;
  let pausa = 0; // dias sem missão antes da próxima
  for (;;) {
    dia.setDate(dia.getDate() + 1);
    if (ehFimDeSemanaSP(dia)) { pausa++; continue; }
    if (ehFeriado(dia)) { pausa++; temFeriado = true; continue; }
    break;
  }
  if (pausa === 0) return "Mandou bem! Amanhã tem missão nova esperando por você.";
  const proxima = NOMES_DIA[new Date(fmtDataSP(dia) + "T12:00:00").getDay()];
  const descanso = temFeriado
    ? pausa === 1 ? "Amanhã é feriado" : "Vem aí um feriadão"
    : "Agora é fim de semana";
  return `Mandou bem! ${descanso}: aproveite para brincar, descansar e curtir a família. Na ${proxima} tem missão nova esperando por você.`;
}
