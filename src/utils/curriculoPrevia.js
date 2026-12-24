// Espelho de leitura do CURRICULO do servidor (functions/index.js),
// usado só para mostrar ao responsável os assuntos da série na tela
// de plano expirado. O teste planoExpirado.test.mjs compara os dois
// arquivos: mudou o currículo lá, este espelho precisa acompanhar.

export const CURRICULO_PREVIA = {
  "historia": {
    "6ano": {
      "1bimestre": "Pré-História: origem da humanidade, nômades, domínio do fogo, pinturas rupestres, Homo sapiens",
      "2bimestre": "Povos da Antiguidade: Mesopotâmia, Egito Antigo, escrita cuneiforme, hieróglifos, civilizações do Oriente",
      "3bimestre": "Grécia Antiga: pólis, democracia ateniense, mitologia, filosofia, Olimpíadas",
      "4bimestre": "Roma Antiga: República, Império, direito romano, cristianismo, queda do Império Romano"
    },
    "7ano": {
      "1bimestre": "Idade Média: feudalismo, Igreja Católica, Cruzadas, vida no feudo, servos e senhores",
      "2bimestre": "Povos da África e América antes da colonização: impérios africanos, astecas, maias, incas",
      "3bimestre": "Grandes Navegações: Portugal, Espanha, rotas marítimas, chegada ao Brasil em 1500",
      "4bimestre": "Colonização do Brasil: pau-brasil, capitanias hereditárias, escravidão indígena e africana"
    },
    "8ano": {
      "1bimestre": "Iluminismo e Revoluções: Revolução Francesa, Revolução Industrial, direitos humanos",
      "2bimestre": "Brasil Colônia e Independência: Dom João VI, Grito do Ipiranga, Dom Pedro I",
      "3bimestre": "Brasil Império: abolição da escravidão, Lei Áurea, imigração europeia",
      "4bimestre": "República Velha: Proclamação da República, café com leite, coronelismo"
    },
    "9ano": {
      "1bimestre": "Primeira Guerra Mundial: causas, trincheiras, consequências, Tratado de Versalhes",
      "2bimestre": "Era Vargas e Segunda Guerra Mundial: totalitarismo, nazismo, fascismo, Holocausto",
      "3bimestre": "Guerra Fria: EUA vs URSS, corrida espacial, Cuba, Berlin",
      "4bimestre": "Brasil Contemporâneo: ditadura militar, redemocratização, Constituição 1988"
    }
  },
  "geografia": {
    "6ano": {
      "1bimestre": "Orientação e localização: pontos cardeais, coordenadas geográficas, fusos horários, escalas",
      "2bimestre": "Brasil: localização, fronteiras, território, estados, capitais, regiões brasileiras",
      "3bimestre": "Relevo, clima e hidrografia do Brasil: biomas, bacias hidrográficas, Amazônia",
      "4bimestre": "População brasileira: diversidade cultural, migrações internas, urbanização"
    },
    "7ano": {
      "1bimestre": "América Latina: localização, países, relevo, clima, diversidade cultural",
      "2bimestre": "América do Norte: EUA, Canadá, México, economia, urbanização",
      "3bimestre": "Europa: localização, países, União Europeia, relevo, clima",
      "4bimestre": "África: localização, diversidade, colonização, desafios contemporâneos"
    },
    "8ano": {
      "1bimestre": "Ásia: localização, países, relevo, clima, tigres asiáticos, China, Índia",
      "2bimestre": "Oceania e Antártida: localização, características físicas, povos originários",
      "3bimestre": "Globalização: comércio mundial, blocos econômicos, multinacionais",
      "4bimestre": "Geopolítica mundial: conflitos, refugiados, terrorismo, organismos internacionais"
    },
    "9ano": {
      "1bimestre": "Urbanização brasileira: metrópoles, problemas urbanos, mobilidade, São Paulo",
      "2bimestre": "Agropecuária e indústria no Brasil: agronegócio, desmatamento, desenvolvimento",
      "3bimestre": "Energia e meio ambiente: fontes de energia, aquecimento global, sustentabilidade",
      "4bimestre": "Brasil no contexto mundial: BRICS, desigualdade social, desafios do século XXI"
    }
  },
  "matematica": {
    "6ano": {
      "1bimestre": "Números naturais: sistema de numeração decimal, operações, potenciação, radiciação",
      "2bimestre": "Números inteiros: representação, operações, situações-problema com temperaturas e dívidas",
      "3bimestre": "Frações e números decimais: operações, porcentagem, razão e proporção",
      "4bimestre": "Geometria: figuras planas, perímetro, área, ângulos, simetria"
    },
    "7ano": {
      "1bimestre": "Números racionais: operações, potências de base 10, notação científica",
      "2bimestre": "Expressões algébricas: variáveis, equações do 1º grau, inequações",
      "3bimestre": "Proporcionalidade: regra de três simples e composta, grandezas proporcionais",
      "4bimestre": "Geometria: círculo, circunferência, área, volume de prismas"
    },
    "8ano": {
      "1bimestre": "Números reais: raízes quadradas, potências, produtos notáveis",
      "2bimestre": "Equações do 2º grau: resolução, fórmula de Bhaskara, aplicações",
      "3bimestre": "Sistemas de equações: métodos de resolução, aplicações práticas",
      "4bimestre": "Teorema de Pitágoras: triângulos retângulos, trigonometria básica"
    },
    "9ano": {
      "1bimestre": "Funções: definição, função afim, função quadrática, gráficos",
      "2bimestre": "Geometria analítica: plano cartesiano, distância entre pontos, equação da reta",
      "3bimestre": "Estatística e probabilidade: média, moda, mediana, gráficos, eventos",
      "4bimestre": "Progressões aritméticas e geométricas: razão, soma dos termos"
    }
  },
  "ciencias": {
    "6ano": {
      "1bimestre": "Universo e Terra: sistema solar, planetas, satélites, movimentos da Terra, estações",
      "2bimestre": "Matéria e energia: estados físicos, mudanças de estado, calor, temperatura",
      "3bimestre": "Ser humano e saúde: células, tecidos, órgãos, sistemas do corpo humano",
      "4bimestre": "Ecossistemas: cadeias alimentares, ciclos biogeoquímicos, biodiversidade"
    },
    "7ano": {
      "1bimestre": "Vida e evolução: teorias da origem da vida, evolução, Darwin, seleção natural",
      "2bimestre": "Classificação dos seres vivos: reinos, vírus, bactérias, fungos, protistas",
      "3bimestre": "Plantas: estrutura, fotossíntese, reprodução, importância ecológica",
      "4bimestre": "Animais: características, classificação, adaptações, biodiversidade brasileira"
    },
    "8ano": {
      "1bimestre": "Reprodução humana: sistema reprodutor, puberdade, métodos contraceptivos, ISTs",
      "2bimestre": "Genética: DNA, cromossomos, hereditariedade, Mendel, biotecnologia",
      "3bimestre": "Ondas: som, luz, espectro eletromagnético, óptica",
      "4bimestre": "Eletricidade: cargas elétricas, circuitos, energia elétrica, segurança"
    },
    "9ano": {
      "1bimestre": "Química: átomos, tabela periódica, ligações químicas, reações",
      "2bimestre": "Substâncias e misturas: soluções, concentração, separação de misturas",
      "3bimestre": "Tecnologia e sociedade: nanotecnologia, inteligência artificial, impactos ambientais",
      "4bimestre": "Radioatividade e energia nuclear: fissão, fusão, aplicações e riscos"
    }
  },
  "portugues": {
    "6ano": {
      "1bimestre": "Leitura e interpretação: gêneros textuais, inferências, vocabulário em contexto",
      "2bimestre": "Gramática: substantivo, adjetivo, artigo, pronome, classes gramaticais",
      "3bimestre": "Produção textual: narração, descrição, coesão e coerência textual",
      "4bimestre": "Verbo: conjugação, tempos verbais, concordância verbal e nominal"
    },
    "7ano": {
      "1bimestre": "Gêneros argumentativos: artigo de opinião, carta de leitor, argumentação",
      "2bimestre": "Sintaxe: sujeito, predicado, objeto direto e indireto, adjuntos",
      "3bimestre": "Literatura brasileira: cordel, crônica, conto, autores brasileiros",
      "4bimestre": "Ortografia e pontuação: regras ortográficas, uso da vírgula, ponto e vírgula"
    },
    "8ano": {
      "1bimestre": "Variedades linguísticas: dialetos, registros formais e informais, preconceito linguístico",
      "2bimestre": "Texto dissertativo-argumentativo: estrutura, tese, argumentos, conclusão",
      "3bimestre": "Literatura: Romantismo, Realismo, principais autores brasileiros",
      "4bimestre": "Período composto: orações coordenadas e subordinadas, conjunções"
    },
    "9ano": {
      "1bimestre": "Redação: ENEM, estrutura, competências, repertório sociocultural",
      "2bimestre": "Modernismo brasileiro: semana de 22, vanguardas europeias, autores",
      "3bimestre": "Análise linguística: figuras de linguagem, intertextualidade, ironia",
      "4bimestre": "Revisão geral: gramática, produção textual, literatura, preparação para o ensino médio"
    }
  }
};

/** Mesmo calendário do servidor: jan-abr 1º, mai-jul 2º, ago-set 3º, out-dez 4º. */
export function bimestreAtualSP(data = new Date()) {
  const mes = Number(data.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(5, 7));
  if (mes <= 4) return 1;
  if (mes <= 7) return 2;
  if (mes <= 9) return 3;
  return 4;
}

function separarAssuntos(texto) {
  const [titulo, resto = ""] = String(texto || "").split(/:(.*)/s).filter((parte, i) => i < 2);
  return {
    titulo: (titulo || "").trim(),
    topicos: resto.split(",").map((topico) => topico.trim()).filter(Boolean),
  };
}

/**
 * Assunto do bimestre atual e o próximo da sequência, para a prévia.
 * No 4º bimestre, o próximo é o 1º da série seguinte (até o 9º ano);
 * no 9º ano não promete série que o EduPlay não atende.
 */
export function assuntosDaSerie({ serie, disciplina, data = new Date() } = {}) {
  const serieNum = Number(serie);
  if (![6, 7, 8, 9].includes(serieNum) || !CURRICULO_PREVIA[disciplina]) return [];
  const bimestre = bimestreAtualSP(data);
  const atual = CURRICULO_PREVIA[disciplina][`${serieNum}ano`]?.[`${bimestre}bimestre`];
  const resultado = [];
  if (atual) resultado.push({ rotulo: `Agora, no ${bimestre}º bimestre do ${serieNum}º ano`, ...separarAssuntos(atual) });
  let proximaSerie = serieNum;
  let proximoBimestre = bimestre + 1;
  if (proximoBimestre > 4) { proximaSerie += 1; proximoBimestre = 1; }
  if (proximaSerie <= 9) {
    const proximo = CURRICULO_PREVIA[disciplina][`${proximaSerie}ano`]?.[`${proximoBimestre}bimestre`];
    if (proximo) resultado.push({ rotulo: `Depois, no ${proximoBimestre}º bimestre do ${proximaSerie}º ano`, ...separarAssuntos(proximo) });
  }
  return resultado;
}
