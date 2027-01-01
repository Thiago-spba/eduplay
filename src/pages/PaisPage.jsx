import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTema } from "../context/ThemeContext";
import ModalPremiacao from "../components/ModalPremiacao";
import PopupMissoesPausa from "../components/PopupMissoesPausa";
import { logout } from "../services/auth";
import { gerarMissaoIA } from "../services/ia";
import { httpsCallable } from "firebase/functions";
import NovidadesPainel from "../components/NovidadesPainel";
import AvatarCrianca, { AVATARES_SVG } from "../components/AvatarCrianca";
import { ConfigResumo, CaixaResumos, CaixaMensagens, CardFlutuanteNotificacoes, AvisosPush, SeloMensagensNaoLidas } from "../components/ResumoPais";
import GabaritoDiagnostico from "../components/GabaritoDiagnostico";
import PedidoFinanceiroResponsavel from "../components/PedidoFinanceiroResponsavel";
import CardStatusConta from "../components/CardStatusConta";
import { functions } from "../services/firebaseFunctions";
import { pinValido } from "../utils/pinParental";
import { ehDiaLetivoISO, ehFeriasEscolaresISO, fmtDataSP, serieEfetiva, serieAutomatica, serieManualValida, ancoraSerieAutomatica, anoLetivoAtual } from "../utils/datas";
import { precoFamilia, precoTexto, rotuloFilhos, rotuloAdicionarFilhos, tabelaPrecosTexto, textoPorDia } from "../utils/precos";
import { validarArquivoFoto, mensagemErroFoto, fotoParaDataUrl, LIMITE_DATA_URL_PREMIO } from "../utils/fotoUpload";
import { textoChaveEntrada, textoPlano, textoAssinaturaAgendada } from "../utils/textoAcesso";
import { avisoRenovacaoPix } from "../utils/renovacaoPix";
import { avisoCarenciaCartao } from "../utils/carenciaCartao";
import { avisoTrialCadastro } from "../utils/avisoTrialCadastro";
import { nomesLista, selecaoInicialPrimeiroPagamento, alternarFilhoSelecionado, resumoSelecao } from "../utils/escolhaFilhosCliente";
import { resumoAssinaturaFamilia } from "../utils/resumoAssinaturaFamilia";
import { agregarHistoricoOrientacao, sugestoesOrientacao, montarTextoWhatsAppOrientacao, montarTextoWhatsAppUltimaOrientacao } from "../utils/orientacaoFamilia";
import { validarEmailPagamento } from "../utils/emailPagamento";
import { filhosAtivosDe, qtdFilhosAtivosDe, podeAdicionarFilho } from "../utils/familia";
import { mensagemPaiParaPai } from "../utils/compartilhar";
import { compartilharComCard } from "../utils/compartilharCard";
import { rotuloPeriodoEvolucao, textoComparacaoEvolucao } from "../utils/textoEvolucao";
import { contarMissoes, listaMissoes } from "../utils/contagemMissoes";
import { metricasRelatorio, diasAtivosDerivados, totalDiasAtivos, sequenciaDeDias, evolucaoAprendizado } from "../utils/metricas";
import { obterMarcaAparelho, marcarTesteUsadoNoAparelho } from "../utils/marcaAparelho";
import { auth } from "../services/auth";
import {
  getResponsavel,
  getResponsavelPorEmail,
  migrarResponsavel,
  salvarResponsavel,
  getCriancaPorPai,
  getCriancasPorPai,
  criarCrianca,
  renovarAcessoLiberado,
  atualizarCrianca,
  salvarMissao,
  getTodasMissoes,
  contarMissoesHoje,
  registrarConsentimentoECA,
  getMissoesConcluidas,
  getProgresso,
  desativarConta,
  reativarConta,
  reativarFilho,
  verificarTrial,
  planoAtivoCliente,
  sequenciaAtual,
  totalDiasAtivosProgresso,
  bimestreAtualSP,
  bimestreEfetivo,
  dataConclusaoSP,
  inicioSemanaSP,
} from "../services/db";

const MAX_MISSOES_DIA_DEFAULT = 3;
const VERSAO_TERMOS = "1.0";
// Sem depoimentos no código: só entram depoimentos reais do piloto,
// com autorização por escrito da família.
// Desde out/2026 a 3ª atividade vale até 1 ponto proporcional, então a nota pode ter decimais (ex.: 3,75)
const fmtPontos = (n) => String(Math.round((Number(n) || 0) * 100) / 100).replace(".", ",");

/**
 * Dias letivos de atraso de uma missão pendente: 0 = de hoje (ou data
 * desconhecida). Fim de semana, feriado e férias escolares não contam:
 * pendente antiga não vira atraso cobrando a criança nas férias.
 */
function diasUteisAtraso(dataISO, hojeISO, continuarNasFerias = false) {
  if (!dataISO || typeof dataISO !== "string" || dataISO >= hojeISO) return 0;
  let cursor = dataISO;
  let n = 0;
  while (cursor < hojeISO) {
    const d = new Date(cursor + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1);
    cursor = d.toISOString().slice(0, 10);
    if (ehDiaLetivoISO(cursor, { continuarNasFerias })) n++;
  }
  return n;
}
/** "13/11" a partir de "2026-11-13" */
const fmtDiaMes = (iso) => (typeof iso === "string" && iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");

const SERIES = [
  { id: "6ano", label: "6º ano" },
  { id: "7ano", label: "7º ano" },
  { id: "8ano", label: "8º ano" },
  { id: "9ano", label: "9º ano" },
];
const BIMESTRES = [
  { id: "1bimestre", label: "1º Bim" },
  { id: "2bimestre", label: "2º Bim" },
  { id: "3bimestre", label: "3º Bim" },
  { id: "4bimestre", label: "4º Bim" },
];
const DISCIPLINAS = [
  { id: "historia", label: "História", icone: "📜", cor: "#C4A882" },
  { id: "geografia", label: "Geografia", icone: "🗺️", cor: "#5A8F8C" },
  { id: "matematica", label: "Matemática", icone: "📐", cor: "#6B5B95" },
  { id: "ciencias", label: "Ciências", icone: "🔬", cor: "#2E8B57" },
  { id: "portugues", label: "Português", icone: "✍️", cor: "#C0392B" },
];
const FRASES_LOADING = [
  "Analisando o currículo escolar do seu filho...",
  "Preparando um plano pedagógico personalizado...",
  "Construindo atividades que desafiam e ensinam...",
  "Montando a missão para a série da sua criança...",
  "Transformando conhecimento em aventura...",
  "Quase pronto — seu filho vai se surpreender...",
];
const PERGUNTAS_PAI = {
  historia: [
    "O que você aprendeu sobre esse período?",
    "Quem foram as pessoas mais importantes dessa época?",
    "Como isso afetou o Brasil ou o mundo?",
  ],
  geografia: [
    "Me mostra onde fica isso no mapa?",
    "Por que esse lugar é importante?",
    "Como isso afeta nossa vida hoje?",
  ],
  matematica: [
    "Me explica como você resolve isso?",
    "Onde usamos isso no dia a dia?",
    "Consegue me dar um exemplo com dinheiro?",
  ],
  ciencias: [
    "Como você explicaria isso para um amigo?",
    "Por que isso acontece na natureza?",
    "Você consegue ver isso em alguma coisa ao seu redor?",
  ],
  portugues: [
    "Me conta o que você leu com suas palavras?",
    "Qual parte você achou mais interessante?",
    "Você consegue escrever uma frase usando o que aprendeu?",
  ],
};

const CATEGORIAS_ESCOLAS = [
  {
    id: "militares",
    icone: "🎖️",
    titulo: "Militares e técnicas gratuitas",
    cor: "#1D4ED8",
    escolas: {
      "6ano": [
        {
          nome: "Colégio Militar de SP",
          info: "Prova no 5º ano — foco em Matemática e Português",
          custo: "Gratuito",
          detalhe:
            "Uma das melhores estruturas de ensino do país. Disciplina, esporte e excelência acadêmica.",
        },
        {
          nome: "Colégio Tiradentes (PM)",
          info: "Seleção via processo seletivo aberto",
          custo: "Gratuito",
          detalhe:
            "Rede de colégios da Polícia Militar com ensino de qualidade e ênfase em valores.",
        },
      ],
      "7ano": [
        {
          nome: "Colégio Militar de SP",
          info: "Vagas por transferência interna ou concurso",
          custo: "Gratuito",
          detalhe: "Ambiente disciplinado com alto nível acadêmico.",
        },
        {
          nome: "Colégio Tiradentes (PM)",
          info: "Processo seletivo anual",
          custo: "Gratuito",
          detalhe: "Ensino sólido com foco em cidadania e disciplina.",
        },
      ],
      "8ano": [
        {
          nome: "Colégio Tiradentes (PM)",
          info: "Processo seletivo — vagas limitadas",
          custo: "Gratuito",
          detalhe: "Prepare seu filho com um ano de antecedência.",
        },
        {
          nome: "ETEC (Vestibulinho)",
          info: "Entrada no 9º ano — prepare agora",
          custo: "Gratuito",
          detalhe: "Melhor ensino técnico público de SP. Altamente concorrido.",
        },
      ],
      "9ano": [
        {
          nome: "ETEC (Vestibulinho)",
          info: "Inscrições anuais — alta concorrência",
          custo: "Gratuito",
          detalhe:
            "Ensino Médio + formação técnica. Porta para o mercado de trabalho.",
        },
        {
          nome: "Liceu de Artes e Ofícios",
          info: "Prova de admissão para Ensino Médio técnico",
          custo: "Gratuito",
          detalhe:
            "Tradição de 150 anos em SP. Técnico em artes, design e tecnologia.",
        },
      ],
    },
  },
  {
    id: "bolsas",
    icone: "🏆",
    titulo: "Bolsas integrais em escolas de elite",
    cor: "#D97706",
    escolas: {
      "6ano": [
        {
          nome: "ISMART",
          info: "Inscrições a partir do 7º ano — prepare agora",
          custo: "Bolsa Integral",
          detalhe:
            "Paga escola + transporte + alimentação em colégios como Bandeirantes e Santa Cruz.",
        },
        {
          nome: "Etapa / Objetivo",
          info: "Concurso de bolsas anual",
          custo: "Até 100%",
          detalhe:
            "Quanto melhor a nota, maior o desconto. Inclui cursinho preparatório.",
        },
        {
          nome: "Colégio Bandeirantes",
          info: "Exame de admissão — alto rendimento",
          custo: "Mensalidade",
          detalhe:
            "Um dos melhores índices de aprovação no vestibular do Brasil.",
        },
      ],
      "7ano": [
        {
          nome: "ISMART",
          info: "Inscrições abertas para o 7º ano",
          custo: "Bolsa Integral",
          detalhe:
            "Processo seletivo rigoroso. Bolsa cobre escola + moradia + alimentação.",
        },
        {
          nome: "Etapa / Objetivo",
          info: "Concurso de bolsas — inscrições anuais",
          custo: "Até 100%",
          detalhe: "Avalia Português, Matemática e Raciocínio Lógico.",
        },
        {
          nome: "Santo Américo / Porto Seguro",
          info: "Fundações próprias para talentos",
          custo: "Bolsa Integral",
          detalhe:
            "Fundações filantrópicas que financiam alunos de baixa renda com alto potencial.",
        },
      ],
      "8ano": [
        {
          nome: "ISMART",
          info: "Última chance antes do 9º ano",
          custo: "Bolsa Integral",
          detalhe: "Não deixe passar. Processo seletivo em novembro/dezembro.",
        },
        {
          nome: "Etapa / Objetivo",
          info: "Concurso de bolsas — desconto por mérito",
          custo: "Até 100%",
          detalhe: "Estude um ano antes para garantir o melhor desconto.",
        },
        {
          nome: "Colégio Santa Cruz",
          info: "Programa de bolsas socioeconômicas",
          custo: "Bolsa Parcial",
          detalhe:
            "Um dos colégios mais conceituados de SP com programa de inclusão.",
        },
      ],
      "9ano": [
        {
          nome: "ISMART",
          info: "Última oportunidade — processo seletivo agora",
          custo: "Bolsa Integral",
          detalhe: "Se não tentou ainda, é a última chance. Não deixe passar.",
        },
        {
          nome: "Etapa / Objetivo",
          info: "Concurso de bolsas para o Ensino Médio",
          custo: "Até 100%",
          detalhe: "Prova em dezembro para início no ano seguinte.",
        },
        {
          nome: "Colégio Móbile",
          info: "Programa de bolsas por mérito",
          custo: "Bolsa Parcial",
          detalhe: "Alto índice de aprovação em medicina e engenharia.",
        },
      ],
    },
  },
  {
    id: "federais",
    icone: "🔬",
    titulo: "Institutos federais (IFSP, ETEC)",
    cor: "#2E8B57",
    escolas: {
      "6ano": [
        {
          nome: "IFSP",
          info: "Entrada no Ensino Médio — prepare com antecedência",
          custo: "Gratuito",
          detalhe:
            "Instituto Federal de SP. Nível de ensino equivalente ao universitário. Altamente disputado.",
        },
        {
          nome: "ETEC",
          info: "Vestibulinho anual — múltiplas unidades em SP",
          custo: "Gratuito",
          detalhe:
            "Mais de 70 unidades em SP. Ensino técnico + médio integrado.",
        },
      ],
      "7ano": [
        {
          nome: "IFSP",
          info: "Comece a preparar para a prova de admissão",
          custo: "Gratuito",
          detalhe:
            "Prova seletiva com Matemática, Português e Ciências. Concorrência alta.",
        },
        {
          nome: "ETEC",
          info: "Vestibulinho — prepare-se com 2 anos de antecedência",
          custo: "Gratuito",
          detalhe:
            "Cursos técnicos em tecnologia, saúde, administração e mais.",
        },
      ],
      "8ano": [
        {
          nome: "IFSP",
          info: "Prova seletiva no próximo ano — hora de preparar",
          custo: "Gratuito",
          detalhe: "Estude Matemática e Ciências com foco. Alta concorrência.",
        },
        {
          nome: "ETEC",
          info: "Vestibulinho — inscrições abertas em outubro/novembro",
          custo: "Gratuito",
          detalhe: "Escolha o curso técnico ideal para o futuro do seu filho.",
        },
      ],
      "9ano": [
        {
          nome: "IFSP",
          info: "Agora é a hora — prova seletiva este ano",
          custo: "Gratuito",
          detalhe: "Uma das melhores opções de ensino público do Brasil.",
        },
        {
          nome: "ETEC",
          info: "Vestibulinho — inscreva agora",
          custo: "Gratuito",
          detalhe:
            "Formação técnica + médio em uma única instituição gratuita.",
        },
      ],
    },
  },
  {
    id: "olimpiadas",
    icone: "🥇",
    titulo: "Olimpíadas científicas",
    cor: "#7C3AED",
    escolas: {
      "6ano": [
        {
          nome: "OBMEP",
          info: "Olimpíada Brasileira de Matemática — aplicada em agosto",
          custo: "Gratuito",
          detalhe:
            "Medalhas abrem portas para bolsas, viagens e reconhecimento nacional.",
        },
        {
          nome: "OBA",
          info: "Olimpíada Brasileira de Astronomia — aplicada em abril",
          custo: "Gratuito",
          detalhe:
            "Participar já destaca o aluno. Medalha de ouro pode ajudar em bolsas — confira as regras de cada programa.",
        },
        {
          nome: "OBPC",
          info: "Olimpíada de Português — inscrições pela escola",
          custo: "Gratuito",
          detalhe: "Reconhecimento nacional em produção de texto.",
        },
      ],
      "7ano": [
        {
          nome: "OBMEP",
          info: "Nível 1 — alunos do 6º e 7º ano",
          custo: "Gratuito",
          detalhe:
            "Medalha de ouro pode ajudar em bolsas de iniciação científica — confira as regras do programa.",
        },
        {
          nome: "OBF",
          info: "Olimpíada Brasileira de Física",
          custo: "Gratuito",
          detalhe: "Começa no 7º ano. Preparação para física do Ensino Médio.",
        },
        {
          nome: "ONC",
          info: "Olimpíada Nacional de Ciências",
          custo: "Gratuito",
          detalhe:
            "Biologia, Química e Física integradas. Nível acessível para iniciar.",
        },
      ],
      "8ano": [
        {
          nome: "OBMEP",
          info: "Nível 2 — alunos do 8º e 9º ano",
          custo: "Gratuito",
          detalhe:
            "Alta dificuldade. Medalha = destaque para qualquer processo seletivo.",
        },
        {
          nome: "OBF",
          info: "Fase regional disponível no 8º ano",
          custo: "Gratuito",
          detalhe: "Preparação que vale para vestibular e ENEM.",
        },
        {
          nome: "OBIJ",
          info: "Olimpíada Brasileira de Informática Juvenil",
          custo: "Gratuito",
          detalhe: "Lógica e programação. Porta para carreiras de tecnologia.",
        },
      ],
      "9ano": [
        {
          nome: "OBMEP",
          info: "Nível 2 — última chance nesta categoria",
          custo: "Gratuito",
          detalhe: "Medalha abre portas para IFSP, bolsas e universidades.",
        },
        {
          nome: "OBIJ",
          info: "Olimpíada de Informática Juvenil",
          custo: "Gratuito",
          detalhe:
            "Base para entrar em programas de tecnologia no Ensino Médio.",
        },
        {
          nome: "OBA",
          info: "Olimpíada de Astronomia — nível avançado",
          custo: "Gratuito",
          detalhe:
            "Resultado influencia bolsas ISMART e programas de iniciação científica.",
        },
      ],
    },
  },
  {
    id: "fundacoes",
    icone: "🤝",
    titulo: "Fundações e programas sociais",
    cor: "#C0392B",
    escolas: {
      "6ano": [
        {
          nome: "Fundação Bradesco",
          info: "Escolas gratuitas em todo o Brasil",
          custo: "Gratuito",
          detalhe:
            "Ensino de qualidade com foco em tecnologia e inovação. Verificar unidade mais próxima.",
        },
        {
          nome: "Instituto Ayrton Senna",
          info: "Programas em parceria com escolas públicas",
          custo: "Gratuito",
          detalhe:
            "Desenvolvimento de habilidades socioemocionais e acadêmicas.",
        },
        {
          nome: "Programa Comunidade Escola (SP)",
          info: "Atividades no contraturno em escolas municipais",
          custo: "Gratuito",
          detalhe: "Reforço escolar, esporte e cultura no contraturno.",
        },
      ],
      "7ano": [
        {
          nome: "Fundação Estudar",
          info: "Bolsas para talentos de baixa renda",
          custo: "Bolsa Integral",
          detalhe:
            "Financia estudos no Brasil e no exterior para alunos excepcionais.",
        },
        {
          nome: "Instituto Unibanco",
          info: "Jovem de Futuro — parceria com escolas públicas",
          custo: "Gratuito",
          detalhe:
            "Programa de aceleração da aprendizagem em escolas estaduais.",
        },
        {
          nome: "Gerdau Próxima",
          info: "Reforço e mentoria em SP",
          custo: "Gratuito",
          detalhe:
            "Foco em Matemática e Leitura para alunos de escolas públicas.",
        },
      ],
      "8ano": [
        {
          nome: "Fundação Estudar",
          info: "Programa de bolsas — inscrições anuais",
          custo: "Bolsa Integral",
          detalhe: "Um dos programas mais completos de bolsa do Brasil.",
        },
        {
          nome: "Itaú Social",
          info: "Programas de reforço e leitura",
          custo: "Gratuito",
          detalhe:
            "Parcerias com escolas públicas para acelerar a aprendizagem.",
        },
        {
          nome: "Centro Paula Souza",
          info: "Cursos técnicos gratuitos",
          custo: "Gratuito",
          detalhe:
            "Habilitações técnicas gratuitas para preparar o mercado de trabalho.",
        },
      ],
      "9ano": [
        {
          nome: "Fundação Estudar",
          info: "Última chance de bolsa para o Ensino Médio",
          custo: "Bolsa Integral",
          detalhe:
            "Invista agora. Essa bolsa pode mudar o futuro do seu filho.",
        },
        {
          nome: "Programa Jovem Aprendiz",
          info: "Qualificação + renda a partir dos 14 anos",
          custo: "Gratuito",
          detalhe: "Formação profissional com contrato de trabalho e salário.",
        },
        {
          nome: "SENAI / SENAC",
          info: "Cursos técnicos gratuitos ou subsidiados",
          custo: "Gratuito",
          detalhe:
            "Alta empregabilidade. Cursos em tecnologia, gastronomia, design e mais.",
        },
      ],
    },
  },
];

async function gerarHash(texto) {
  const encoder = new TextEncoder();
  const data = encoder.encode(texto);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

const PALAVRAS_INCENTIVO = [
  "CORAJOSO", "CAMPEAO", "BRILHANTE", "VALENTE", "GENIO",
  "ESTRELA", "FERA", "HEROI", "VELOZ", "MESTRE",
];

function gerarCodigo(nomeCrianca) {
  // Código personalizado: NOME-INCENTIVO-SUFIXO (ex.: ENZO-CORAJOSO-7K9P4M).
  // Nome e incentivo são para a criança reconhecer/decorar; a segurança
  // está no sufixo aleatório criptográfico de 6 caracteres de alfabeto sem
  // ambiguidade (sem 0/O/1/I/L). Códigos antigos (6 e 12 caracteres)
  // continuam funcionando.
  const primeiroNome = (nomeCrianca || "")
    .trim()
    .split(/\s+/)[0]
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 12);
  const nome = primeiroNome.length >= 2 ? primeiroNome : "AGENTE";
  const incentivo =
    PALAVRAS_INCENTIVO[
      crypto.getRandomValues(new Uint8Array(1))[0] % PALAVRAS_INCENTIVO.length
    ];
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let sufixo = "";
  while (sufixo.length < 6) {
    const sorteio = new Uint8Array(12);
    crypto.getRandomValues(sorteio);
    for (const n of sorteio) {
      if (n < 248 && sufixo.length < 6) sufixo += chars[n % chars.length];
    }
  }
  return `${nome}-${incentivo}-${sufixo}`;
}

function formatarHora(timestamp) {
  if (!timestamp) return "";
  const data = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const agora = new Date();
  const diff = agora - data;
  if (diff < 60000) return "agora mesmo";
  if (diff < 3600000) return `há ${Math.floor(diff / 60000)} min`;
  if (diff < 86400000)
    return `hoje às ${data.getHours()}h${String(data.getMinutes()).padStart(2, "0")}`;
  if (diff < 172800000) return "ontem";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

// ── Card escolas expansível ──
function CardCategoriaEscolas({ categoria, serie, c, e }) {
  const [expandido, setExpandido] = useState(false);
  const escolas = categoria.escolas[serie] || categoria.escolas["6ano"] || [];
  return (
    <div
      style={{
        background: c.card,
        border: `1.5px solid ${categoria.cor}33`,
        borderRadius: 16,
        overflow: "hidden",
        transition: "all 0.3s",
      }}
    >
      <button
        onClick={() => setExpandido(!expandido)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 16px",
          background: "transparent",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              background: `${categoria.cor}22`,
              border: `2px solid ${categoria.cor}44`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.1rem",
              flexShrink: 0,
            }}
          >
            {categoria.icone}
          </div>
          <div>
            <p
              style={{
                fontSize: "0.85rem",
                fontWeight: 800,
                color: categoria.cor,
                margin: 0,
              }}
            >
              {categoria.titulo}
            </p>
            <p style={{ fontSize: "0.7rem", color: c.textoSub, margin: 0 }}>
              {escolas.length} opções para o {serie?.replace("ano", "º ano")}
            </p>
          </div>
        </div>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: `${categoria.cor}15`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "0.8rem",
            flexShrink: 0,
            transition: "transform 0.3s",
            transform: expandido ? "rotate(180deg)" : "rotate(0deg)",
          }}
        >
          ▼
        </div>
      </button>
      {expandido && (
        <div
          style={{
            padding: "0 16px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 10,
            animation: "fadeIn 0.2s ease",
          }}
        >
          {escolas.map((escola, i) => (
            <div
              key={i}
              style={{
                background: c.card2,
                borderRadius: 12,
                padding: "12px 14px",
                border: `1.5px solid ${categoria.cor}22`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 4,
                }}
              >
                <p
                  style={{
                    fontSize: "0.88rem",
                    fontWeight: 800,
                    color: c.texto,
                    margin: 0,
                    lineHeight: 1.3,
                  }}
                >
                  {escola.nome}
                </p>
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 800,
                    padding: "3px 8px",
                    borderRadius: 6,
                    flexShrink: 1,
                    minWidth: 0,
                    textAlign: "center",
                    lineHeight: 1.3,
                    color:
                      escola.custo === "Gratuito"
                        ? "#00D4AA"
                        : escola.custo === "Bolsa Integral"
                          ? "#F59E0B"
                          : escola.custo === "Até 100%"
                            ? "#00D4AA"
                            : c.textoSub,
                    background:
                      escola.custo === "Gratuito"
                        ? "#00D4AA15"
                        : escola.custo === "Bolsa Integral"
                          ? "#F59E0B15"
                          : escola.custo === "Até 100%"
                            ? "#00D4AA15"
                            : c.borda,
                  }}
                >
                  {escola.custo}
                </span>
              </div>
              <p
                style={{
                  fontSize: "0.75rem",
                  color: categoria.cor,
                  fontWeight: 700,
                  margin: "0 0 4px",
                }}
              >
                {escola.info}
              </p>
              <p
                style={{
                  fontSize: "0.72rem",
                  color: c.textoSub,
                  margin: 0,
                  lineHeight: 1.4,
                }}
              >
                {escola.detalhe}
              </p>
            </div>
          ))}
          <p
            style={{
              fontSize: "0.7rem",
              color: c.textoSub,
              margin: "4px 0 0",
              textAlign: "center",
              fontStyle: "italic",
            }}
          >
            Cada missão concluída hoje é um passo real para essas portas.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Modal Excluir Conta ──
function ModalExcluirConta({ c, e, onConfirmar, onCancelar, carregando, erro, familiaTemCartao = false, familiaTemPix = false }) {
  const [emailMarketing, setEmailMarketing] = useState(true);
  const [confirmado, setConfirmado] = useState(false);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.75)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 300,
        padding: "20px",
      }}
    >
      <div
        style={{
          background: c.card,
          borderRadius: 24,
          padding: "28px 24px",
          maxWidth: 420,
          width: "100%",
          border: `2px solid #EF444430`,
          animation: "fadeIn 0.2s ease",
        }}
      >
        {/* Ícone e título */}
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={{ fontSize: "2.5rem", marginBottom: 8 }}>⚠️</div>
          <h2
            style={{
              fontFamily: "'Fredoka', sans-serif",
              fontSize: "1.4rem",
              color: "var(--danger-text)",
              margin: "0 0 8px",
            }}
          >
            Desativar conta
          </h2>
          <p
            style={{
              fontSize: "0.85rem",
              color: c.textoSub,
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            Seu acesso e o de todos os seus filhos serão pausados. Todos os
            dados, missões e progresso ficam salvos. Se quiser voltar, é só
            fazer login novamente.
            {familiaTemCartao && " Ao confirmar, sua assinatura no cartão será cancelada no Mercado Pago e não haverá novas cobranças; voltar depois não restaura a assinatura cancelada."}
            {!familiaTemCartao && familiaTemPix && " No Pix não há renovação automática, mas os dias já pagos continuam correndo durante a desativação."}
          </p>
        </div>

        {/* Preferência de e-mail marketing */}
        <div
          style={{
            background: e ? "rgba(255,255,255,0.04)" : "#F8FBFF",
            border: `1.5px solid ${c.borda}`,
            borderRadius: 14,
            padding: "14px 16px",
            marginBottom: 16,
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={emailMarketing}
              onChange={(ev) => setEmailMarketing(ev.target.checked)}
              style={{
                width: 20,
                height: 20,
                marginTop: 2,
                accentColor: "#00D4AA",
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: "0.84rem",
                color: c.texto,
                lineHeight: 1.5,
              }}
            >
              Quero receber dicas para o desenvolvimento do meu filho e ofertas
              exclusivas do EduPlay por e-mail
            </span>
          </label>
        </div>

        {/* Confirmação */}
        <div
          style={{
            background: "#EF444410",
            border: "1.5px solid #EF444430",
            borderRadius: 14,
            padding: "14px 16px",
            marginBottom: 20,
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={confirmado}
              onChange={(ev) => setConfirmado(ev.target.checked)}
              style={{
                width: 20,
                height: 20,
                marginTop: 2,
                accentColor: "#EF4444",
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: "0.84rem",
                color: "var(--danger-text)",
                fontWeight: 700,
                lineHeight: 1.5,
              }}
            >
              Entendo que meu acesso e o dos meus filhos serão pausados{familiaTemCartao ? " e que a assinatura no cartão será cancelada" : ""}
            </span>
          </label>
        </div>

        {erro && (
          <p role="alert" style={{ margin: "0 0 16px", fontSize: "0.84rem", fontWeight: 700, color: "#DC2626", background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: 10, padding: "10px 12px", lineHeight: 1.5 }}>
            ⚠️ {erro}
          </p>
        )}

        {/* Botões */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            onClick={() => onConfirmar(emailMarketing)}
            disabled={!confirmado || carregando}
            style={{
              width: "100%",
              padding: "13px",
              borderRadius: 14,
              border: "none",
              background: !confirmado || carregando ? c.borda : "#EF4444",
              color: !confirmado || carregando ? c.textoSub : "#fff",
              fontWeight: 900,
              fontSize: "0.95rem",
              cursor: !confirmado || carregando ? "not-allowed" : "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            {carregando ? "Desativando..." : "Confirmar desativação"}
          </button>
          <button
            onClick={onCancelar}
            disabled={carregando}
            style={{
              width: "100%",
              padding: "13px",
              borderRadius: 14,
              border: `1.5px solid ${c.borda}`,
              background: "transparent",
              color: c.textoSub,
              fontWeight: 700,
              fontSize: "0.9rem",
              cursor: carregando ? "not-allowed" : "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
// ═══════════════════════════════════════════════
// RELATÓRIO — componente interno do PaisPage
// ═══════════════════════════════════════════════
const DISC_INFO = {
  historia: { label: "História", icone: "📜", cor: "#C4A882" },
  geografia: { label: "Geografia", icone: "🗺️", cor: "#5A8F8C" },
  matematica: { label: "Matemática", icone: "📐", cor: "#6B5B95" },
  ciencias: { label: "Ciências", icone: "🔬", cor: "#2E8B57" },
  portugues: { label: "Português", icone: "✍️", cor: "#C0392B" },
};
// Nome/título/tópicos vêm de cadastro e da IA: sem escapar, um "<" no
// texto quebra (ou injeta marcação n)o HTML do relatório impresso.
const escaparHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));


// Card de evolução: barras = missões concluídas; linha = média das
// sessões avaliadas. Período sem sessão não vira 0%: fica sem ponto.
function EvolucaoCard({ c, e, filho, missoesTodas, sessoes, sequencia }) {
  const [aberto, setAberto] = useState(false);
  const [visao, setVisao] = useState("semana");
  const [disciplina, setDisciplina] = useState("todas");
  const nome = filho?.nome?.split(" ")[0] || "seu filho";
  const dados = evolucaoAprendizado({
    missoes: missoesTodas, sessoes, visao, disciplina,
  });
  const maxMissoes = Math.max(1, ...dados.pontos.map((p) => p.missoes));
  const largura = 320, altura = 150, margem = 24;
  const xDe = (i) => margem + (i * (largura - margem * 2)) / Math.max(1, dados.pontos.length - 1);
  const yMedia = (media) => 12 + (100 - media) * 1.05;
  const segmentos = [];
  let segmento = [];
  dados.pontos.forEach((p, i) => {
    if (p.media === null) {
      if (segmento.length > 1) segmentos.push(segmento);
      segmento = [];
    } else segmento.push(`${xDe(i)},${yMedia(p.media)}`);
  });
  if (segmento.length > 1) segmentos.push(segmento);
  const comp = dados.comparacao;
  const rotuloVisao = rotuloPeriodoEvolucao(visao);
  const textoEvolucao = textoComparacaoEvolucao(comp, visao);
  const mediaGeral = dados.totalSessoes
    ? Math.floor(dados.pontos.reduce((a, p) => a + (p.media === null ? 0 : p.media * p.sessoes), 0) / dados.totalSessoes)
    : null;
  return (
    <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "16px 14px" }}>
      <button type="button" aria-expanded={aberto} onClick={() => setAberto(!aberto)}
        style={{ width: "100%", minHeight: 48, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "transparent", border: "none", color: c.texto, cursor: "pointer", fontFamily: "'Nunito', sans-serif", textAlign: "left", padding: 0 }}>
        <span style={{ fontWeight: 900, fontSize: "1rem" }}>📈 Evolução de {nome}</span>
        <span aria-hidden="true" style={{ fontWeight: 900 }}>{aberto ? "▾" : "▸"}</span>
      </button>
      {dados.primeiraData && (
        <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: c.textoSub, fontWeight: 700 }}>
          Estudando desde {dados.primeiraData.split("-").reverse().join("/")} (primeira missão/sessão registrada)
        </p>
      )}
      {aberto && (
        <div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0 8px" }}>
            {[["semana", "Semana"], ["mes", "Mês"], ["bimestre", "Bimestre"]].map(([id, label]) => (
              <button key={id} type="button" onClick={() => setVisao(id)}
                style={{ minHeight: 44, padding: "8px 14px", borderRadius: 12, border: `2px solid ${visao === id ? c.accent : c.borda}`, background: visao === id ? `${c.accent}18` : "transparent", color: c.texto, fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                {label}
              </button>
            ))}
            <select aria-label="Disciplina da evolução" value={disciplina}
              onChange={(ev) => setDisciplina(ev.target.value)}
              style={{ minHeight: 44, padding: "8px 10px", borderRadius: 12, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontWeight: 700, fontFamily: "'Nunito', sans-serif", maxWidth: "100%" }}>
              <option value="todas">Todas as disciplinas</option>
              {Object.entries(DISC_INFO).map(([id, info]) => (
                <option key={id} value={id}>{info.label}</option>
              ))}
            </select>
          </div>
          <svg viewBox={`0 0 ${largura} ${altura}`} width="100%" role="img"
            aria-label={`Gráfico de evolução de ${nome}: barras de missões concluídas e linha de média das sessões avaliadas por ${rotuloVisao}.`}
            style={{ display: "block", maxWidth: "100%" }}>
            {dados.pontos.map((p, i) => {
              const h = (p.missoes / maxMissoes) * 92;
              return (
                <g key={p.inicio}>
                  <rect x={xDe(i) - 11} y={124 - h} width="22" height={h} rx="4"
                    fill={e ? "#2DD4BF" : "#0F766E"} opacity="0.75" />
                  <text x={xDe(i)} y="142" textAnchor="middle" fontSize="9" fill={c.textoSub}>{p.label}</text>
                  {p.missoes > 0 && <text x={xDe(i)} y={118 - h} textAnchor="middle" fontSize="9" fontWeight="700" fill={c.texto}>{p.missoes}</text>}
                </g>
              );
            })}
            {segmentos.map((pontos, i) => (
              <polyline key={i} points={pontos.join(" ")} fill="none"
                stroke={e ? "#FBBF24" : "#B45309"} strokeWidth="2.5" />
            ))}
            {dados.pontos.map((p, i) => p.media !== null && (
              <circle key={`m-${p.inicio}`} cx={xDe(i)} cy={yMedia(p.media)} r="4"
                fill={e ? "#FBBF24" : "#B45309"} />
            ))}
          </svg>
          <p style={{ margin: "2px 0 10px", fontSize: "0.74rem", color: c.textoSub, lineHeight: 1.5 }}>
            Barras: missões concluídas. Linha: média das sessões avaliadas. Período sem sessão fica sem ponto — não é 0%.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem", lineHeight: 1.55, color: c.texto }}>
            <p style={{ margin: 0 }}><strong>Constância:</strong> {dados.totalMissoes} {dados.totalMissoes === 1 ? "missão concluída" : "missões concluídas"} no período mostrado{sequencia >= 2 ? ` e ${sequencia} dias seguidos de estudo` : ""}.</p>
            <p style={{ margin: 0 }}><strong>Desempenho:</strong> {mediaGeral === null ? "ainda sem sessão avaliada neste recorte." : `média de ${mediaGeral}% em ${dados.totalSessoes} ${dados.totalSessoes === 1 ? "sessão avaliada" : "sessões avaliadas"}.`}</p>
            <p style={{ margin: 0 }}><strong>Evolução:</strong> {textoEvolucao}</p>
          </div>
          <details style={{ marginTop: 10 }}>
            <summary style={{ minHeight: 44, display: "flex", alignItems: "center", cursor: "pointer", fontWeight: 800, color: c.texto }}>
              Ver os números em tabela
            </summary>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem", color: c.texto }}>
                <thead><tr>
                  <th style={{ textAlign: "left", padding: 6 }}>Período</th>
                  <th style={{ padding: 6 }}>Missões</th>
                  <th style={{ padding: 6 }}>Sessões</th>
                  <th style={{ padding: 6 }}>Média</th>
                </tr></thead>
                <tbody>
                  {dados.pontos.map((p) => (
                    <tr key={p.inicio} style={{ borderTop: `1px solid ${c.borda}` }}>
                      <td style={{ padding: 6 }}>{p.label}</td>
                      <td style={{ padding: 6, textAlign: "center" }}>{p.missoes}</td>
                      <td style={{ padding: 6, textAlign: "center" }}>{p.sessoes}</td>
                      <td style={{ padding: 6, textAlign: "center" }}>{p.media === null ? "sem sessão" : `${p.media}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}

function RelatorioTab({ c, e, filho, getMissoesConcluidas, getProgresso, missoesTodas }) {
  const [sessoes, setSessoes] = useState([]);
  const [progresso, setProgresso] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [tentativaCarga, setTentativaCarga] = useState(0);
  const [periodo, setPeriodo] = useState("30dias"); // "7dias", "30dias", "todo"
  const [erroPdf, setErroPdf] = useState("");

  // Função para filtrar por período
  const filtrarPorPeriodo = (sessoesList) => {
    if (!Array.isArray(sessoesList)) return [];
    if (periodo === "todo") return sessoesList;

    const agora = new Date();
    const dias = periodo === "7dias" ? 7 : 30;
    const dataLimite = new Date(agora.setDate(agora.getDate() - dias));

    return sessoesList.filter((sessao) => {
      const dataSessao = sessao.criadoEm?.toDate
        ? sessao.criadoEm.toDate()
        : new Date(sessao.criadoEm);
      return dataSessao >= dataLimite;
    });
  };

  useEffect(() => {
    if (!filho?.id) return;
    setErroCarga(false);

    Promise.all([getMissoesConcluidas(filho.id), getProgresso(filho.id)])
      .then(([s, p]) => {
        const lista = s || [];
        setSessoes(lista);
        setProgresso(p);
        // Histórico antigo não pode parecer "sem relatório": se nada
        // caiu nos últimos 30 dias mas há missões anteriores, abre
        // direto em "Todo o histórico".
        if (lista.length > 0) {
          const limite = Date.now() - 30 * 24 * 60 * 60 * 1000;
          const temRecente = lista.some((sessao) => {
            const d = sessao.criadoEm?.toDate
              ? sessao.criadoEm.toDate()
              : new Date(sessao.criadoEm);
            return d.getTime() >= limite;
          });
          if (!temRecente) setPeriodo("todo");
        }
        setCarregando(false);
      })
      .catch((err) => {
        console.error("Erro:", err);
        setErroCarga(true);
        setCarregando(false);
      });
  }, [filho?.id, getMissoesConcluidas, getProgresso, tentativaCarga]);

  const sessoesFiltradas = filtrarPorPeriodo(sessoes);
  // Fonte única: missões e soma por disciplina vêm das missões
  // concluídas; média vem das sessões avaliadas, com denominador
  // próprio rotulado. Sessão sem missão não vira missão, e missão
  // sem sessão não inventa nota.
  const metricas = metricasRelatorio({
    missoes: missoesTodas, sessoes, periodo,
  });
  const totalMissoes = metricas.missoesConcluidas;
  const totalSessoes = metricas.sessoesAvaliadas;
  const media = metricas.mediaSessoes;
  const porDisc = metricas.porDisciplina;
  const diasHistorico = diasAtivosDerivados({
    progresso, missoes: missoesTodas, sessoes,
  });
  const totalDias = totalDiasAtivos({
    progresso, missoes: missoesTodas, sessoes,
  });
  const sequencia = sequenciaDeDias(diasHistorico, new Date(), {
    continuarNasFerias: filho?.feriasContinuarMissoes === true,
  });

  if (carregando) {
    return (
      <div
        style={{ textAlign: "center", padding: "40px 0", color: c.textoSub }}
      >
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>📋</div>
        <p style={{ margin: 0, fontWeight: 700 }}>Carregando relatório...</p>
      </div>
    );
  }

  const exportarPDF = () => {
    const nomeFilho = filho?.nome || "Agente";
    const dataHoje = new Date().toLocaleDateString("pt-BR");
    const periodoTexto =
      periodo === "7dias"
        ? "Últimos 7 dias"
        : periodo === "30dias"
          ? "Últimos 30 dias"
          : "Todo o histórico";

    const linhas = sessoesFiltradas
      .map((s, i) => {
        const disc = DISC_INFO[s.disciplina] || {
          label: s.disciplina,
          icone: "📚",
        };
        const data = s.criadoEm?.toDate
          ? s.criadoEm.toDate().toLocaleDateString("pt-BR")
          : "—";
        const nota =
          s.total > 0 ? `${fmtPontos(s.acertos)}/${s.total} (${s.percentual}%)` : "—";
        const topicos = Array.isArray(s.topicos) ? s.topicos.join(", ") : "—";
        return `
        <tr style="background:${i % 2 === 0 ? "#f9f9f9" : "#ffffff"}">
          <td style="padding:8px 10px;border-bottom:1px solid #eee">${data}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #eee">${disc.icone} ${escaparHtml(disc.label)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #eee;font-weight:600">${escaparHtml(s.tituloMissao || "—")}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:0.82em;color:#555">${escaparHtml(topicos)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #eee;text-align:center;font-weight:700;color:${s.percentual >= 70 ? "#2E8B57" : "#C0392B"}">${nota}</td>
        </tr>`;
      })
      .join("");

    const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8"/>
      <title>Relatório EduPlay — ${escaparHtml(nomeFilho)}</title>
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 32px; color: #1A2B3C; }
        .header { display:flex; align-items:center; justify-content:space-between; margin-bottom:28px; padding-bottom:16px; border-bottom:3px solid #4F46E5; }
        .logo { font-size:1.5rem; font-weight:900; color:#4F46E5; }
        .logo span { color:#1A2B3C; }
        .subtitulo { font-size:0.85rem; color:#666; margin-top:4px; }
        .periodo { display:inline-block; background:#E0E7FF; padding:4px 12px; border-radius:20px; font-size:0.75rem; }
        .stats { display:flex; gap:16px; margin-bottom:24px; }
        .stat { background:#F5F3FF; border-radius:12px; padding:14px 20px; flex:1; text-align:center; border:1px solid #E0D9FF; }
        .stat-num { font-size:1.8rem; font-weight:900; color:#4F46E5; }
        .stat-label { font-size:0.78rem; color:#666; margin-top:2px; }
        table { width:100%; border-collapse:collapse; font-size:0.88rem; }
        thead tr { background:#4F46E5; color:#fff; }
        thead td { padding:10px; font-weight:700; }
        .footer { margin-top:28px; font-size:0.7rem; color:#999; text-align:center; border-top:1px solid #eee; padding-top:12px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="logo">EduPlay <span>Instituto do Saber</span></div>
          <div class="subtitulo">Relatório de Desempenho — gerado em ${dataHoje}</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:1.1rem;font-weight:800">${escaparHtml(nomeFilho)}</div>
          <div style="font-size:0.8rem;color:#666">${filho ? escaparHtml(serieEfetiva(filho).replace("ano", "º ano")) : ""}</div>
          <div class="periodo">${periodoTexto}</div>
        </div>
      </div>
      <div class="stats">
        <div class="stat"><div class="stat-num">${totalMissoes}</div><div class="stat-label">Missões concluídas</div></div>
        <div class="stat"><div class="stat-num">${media === null ? "—" : `${media}%`}</div><div class="stat-label">Média de ${totalSessoes} ${totalSessoes === 1 ? "sessão avaliada" : "sessões avaliadas"}</div></div>
        <div class="stat"><div class="stat-num">${sequencia}</div><div class="stat-label">Dias seguidos de estudo</div></div>
        <div class="stat"><div class="stat-num">${totalDias}</div><div class="stat-label">Dias ativos no histórico</div></div>
      </div>
      <table>
        <thead><tr><td>Data</td><td>Disciplina</td><td>Missão</td><td>Tópicos</td><td style="text-align:center">Resultado</td></tr></thead>
        <tbody>${linhas || '<tr><td colspan="5" style="text-align:center;padding:20px;color:#999">Nenhuma sessão avaliada no período selecionado</td></tr>'}</tbody>
      </table>
      <div class="footer">EduPlay — Instituto do Saber | Relatório gerado automaticamente | ${dataHoje}</div>
    </body>
    </html>`;

    const janela = window.open("", "_blank");
    if (!janela) {
      setErroPdf("O navegador bloqueou a janela do relatório. Libere pop-ups para o EduPlay neste site e toque de novo em Imprimir / Salvar como PDF.");
      return;
    }
    setErroPdf("");
    janela.document.write(html);
    janela.document.close();
    setTimeout(() => janela.print(), 600);
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        animation: "fadeIn 0.3s ease",
      }}
    >
      {erroCarga && (
        <div role="alert" style={{ background: "#F59E0B18", border: "2px solid #F59E0B", borderRadius: 16, padding: "16px", textAlign: "center" }}>
          <p style={{ margin: "0 0 10px", fontSize: "0.88rem", fontWeight: 700, color: c.texto, lineHeight: 1.5 }}>
            ⚠️ Não consegui carregar o relatório agora — ele não está vazio, só não carregou. Confira a conexão e tente de novo.
          </p>
          <button onClick={() => { setCarregando(true); setTentativaCarga((v) => v + 1); }} style={{ padding: "11px 18px", borderRadius: 12, border: "none", background: "#F59E0B", color: "#1E293B", fontWeight: 900, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
            Tentar de novo
          </button>
        </div>
      )}
      {/* Seletor de período */}
      <div
        style={{
          display: "flex",
          gap: 8,
          background: c.card,
          borderRadius: 16,
          padding: "8px",
          border: `1.5px solid ${c.borda}`,
        }}
      >
        {[
          { id: "7dias", label: "📅 Últimos 7 dias", dias: 7 },
          { id: "30dias", label: "📆 Últimos 30 dias", dias: 30 },
          { id: "todo", label: "📚 Todo o histórico", dias: "todo" },
        ].map((opcao) => (
          <button
            key={opcao.id}
            onClick={() => setPeriodo(opcao.id)}
            style={{
              flex: 1,
              padding: "8px 6px",
              borderRadius: 12,
              border: `2px solid ${periodo === opcao.id ? c.accent : c.borda}`,
              background:
                periodo === opcao.id ? `${c.accent}15` : "transparent",
              color: periodo === opcao.id ? c.accent : c.textoSub,
              fontWeight: 700,
              fontSize: "0.72rem",
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            {opcao.label}
          </button>
        ))}
      </div>

      {/* Cards de resumo (já filtrados) */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          { label: "Missões concluídas", valor: totalMissoes, icone: "🏆" },
          { label: `Média de ${totalSessoes} ${totalSessoes === 1 ? "sessão avaliada" : "sessões avaliadas"}`, valor: media === null ? "—" : `${media}%`, icone: "🎯" },
          {
            label: "Dias seguidos de estudo",
            valor: sequencia,
            icone: "🔥",
          },
          {
            label: "Dias ativos no histórico",
            valor: totalDias,
            icone: "📅",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            style={{
              background: c.card,
              border: `1.5px solid ${c.borda}`,
              borderRadius: 14,
              padding: "14px 12px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "1.5rem", marginBottom: 4 }}>
              {stat.icone}
            </div>
            <div
              style={{
                fontSize: "1.4rem",
                fontWeight: 900,
                color: c.accent || "#4F46E5",
              }}
            >
              {stat.valor}
            </div>
            <div
              style={{
                fontSize: "0.72rem",
                color: c.textoSub,
                fontWeight: 700,
                marginTop: 2,
              }}
            >
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      <EvolucaoCard c={c} e={e} filho={filho} missoesTodas={missoesTodas} sessoes={sessoes} sequencia={sequencia} />

      {/* Resumo por disciplina (filtrado) */}
      {totalMissoes > 0 && (
        <div
          style={{
            background: c.card,
            border: `1.5px solid ${c.borda}`,
            borderRadius: 16,
            padding: "16px 14px",
          }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              fontWeight: 800,
              color: c.textoSub,
              textTransform: "uppercase",
              letterSpacing: 1,
              margin: "0 0 12px",
            }}
          >
            Por disciplina (
            {periodo === "7dias"
              ? "últimos 7 dias"
              : periodo === "30dias"
                ? "últimos 30 dias"
                : "todo histórico"}
            )
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {Object.entries(porDisc).map(([disc, dadosDisc]) => {
              if (!dadosDisc || dadosDisc.missoes === 0) return null;
              const info = DISC_INFO[disc] || {
                label: disc === "outras" ? "Outras" : disc,
                icone: "📚",
                cor: "#888",
              };
              const mediaDisc = dadosDisc.mediaSessoes;
              return (
                <div
                  key={disc}
                  style={{ display: "flex", alignItems: "center", gap: 10 }}
                >
                  <div
                    style={{
                      fontSize: "1.2rem",
                      width: 28,
                      textAlign: "center",
                    }}
                  >
                    {info.icone}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: 4,
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          color: c.texto,
                        }}
                      >
                        {info.label}
                      </span>
                      <span
                        style={{
                          fontSize: "0.78rem",
                          fontWeight: 800,
                          color: info.cor,
                        }}
                      >
                        {dadosDisc.missoes}{" "}
                        {dadosDisc.missoes === 1 ? "missão" : "missões"}
                        {mediaDisc === null ? " · sem sessão avaliada" : ` · média ${mediaDisc}% em ${dadosDisc.sessoes} ${dadosDisc.sessoes === 1 ? "sessão" : "sessões"}`}
                      </span>
                    </div>
                    <div
                      style={{
                        height: 6,
                        background: e ? "#1E3347" : "#EEF2F7",
                        borderRadius: 99,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${mediaDisc ?? 0}%`,
                          background: info.cor,
                          borderRadius: 99,
                          transition: "width 0.8s ease",
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recentes (hoje/ontem) + Histórico agrupado por mês */}
      {(() => {
        const diaZero = (data) => {
          const d = new Date(data);
          d.setHours(0, 0, 0, 0);
          return d;
        };
        const hoje = diaZero(new Date());
        const ontem = diaZero(new Date());
        ontem.setDate(ontem.getDate() - 1);

        const getData = (s) =>
          s.criadoEm?.toDate ? s.criadoEm.toDate() : new Date(s.criadoEm);

        const recentes = sessoesFiltradas.filter((s) => {
          const dd = diaZero(getData(s));
          return dd.getTime() === hoje.getTime() || dd.getTime() === ontem.getTime();
        });
        const antigas = sessoesFiltradas.filter((s) => !recentes.includes(s));

        const porMes = antigas.reduce((acc, s) => {
          const chave = getData(s).toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric",
          });
          if (!acc[chave]) acc[chave] = [];
          acc[chave].push(s);
          return acc;
        }, {});

        const LinhaMissao = (s, i, total) => {
          const disc = DISC_INFO[s.disciplina] || {
            label: s.disciplina,
            icone: "📚",
            cor: "#888",
          };
          const data = getData(s).toLocaleDateString("pt-BR");
          const aprovado = (s.percentual || 0) >= 70;
          const topicoPrincipal =
            Array.isArray(s.topicos) && s.topicos.length > 0
              ? typeof s.topicos[0] === "object"
                ? s.topicos[0].nome || s.topicos[0].descricao || ""
                : s.topicos[0]
              : "";
          return (
            <div
              key={s.id || i}
              style={{
                padding: "10px 16px",
                borderBottom: i < total - 1 ? `1px solid ${c.borda}` : "none",
                display: "flex",
                flexDirection: "column",
                gap: 3,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    minWidth: 0,
                  }}
                >
                  <span style={{ fontSize: "1rem", flexShrink: 0 }}>
                    {disc.icone}
                  </span>
                  <span
                    style={{
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      color: c.texto,
                      minWidth: 0,
                      lineHeight: 1.35,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {s.tituloMissao || disc.label}
                  </span>
                </div>
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    color: aprovado ? "#2E8B57" : "#C0392B",
                    flexShrink: 0,
                  }}
                >
                  {fmtPontos(s.acertos)}/{s.total} — {s.percentual}%
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    fontSize: "0.68rem",
                    color: c.textoSub,
                    minWidth: 0,
                    lineHeight: 1.35,
                    overflowWrap: "anywhere",
                  }}
                >
                  {topicoPrincipal}
                </span>
                <span
                  style={{
                    fontSize: "0.68rem",
                    color: c.textoSub,
                    flexShrink: 0,
                  }}
                >
                  {data}
                </span>
              </div>
            </div>
          );
        };

        return (
          <>
            {/* Recentes — sempre visível */}
            <div
              style={{
                background: c.card,
                border: `1.5px solid ${c.borda}`,
                borderRadius: 16,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  padding: "14px 16px",
                  borderBottom: `1.5px solid ${c.borda}`,
                }}
              >
                <p
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    color: c.textoSub,
                    textTransform: "uppercase",
                    letterSpacing: 1,
                    margin: 0,
                  }}
                >
                  Recentes (hoje e ontem)
                </p>
              </div>
              {recentes.length === 0 ? (
                <div
                  style={{
                    padding: "24px 16px",
                    textAlign: "center",
                    color: c.textoSub,
                  }}
                >
                  <div style={{ fontSize: "1.6rem", marginBottom: 6 }}>📭</div>
                  <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700 }}>
                    Nenhuma sessão avaliada hoje ou ontem
                  </p>
                </div>
              ) : (
                recentes.map((s, i) => LinhaMissao(s, i, recentes.length))
              )}
            </div>

            {/* Histórico agrupado por mês — recolhido por padrão */}
            {Object.keys(porMes).length > 0 && (
              <div
                style={{
                  background: c.card,
                  border: `1.5px solid ${c.borda}`,
                  borderRadius: 16,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    padding: "14px 16px",
                    borderBottom: `1.5px solid ${c.borda}`,
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 800,
                      color: c.textoSub,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                      margin: 0,
                    }}
                  >
                    Histórico por mês
                  </p>
                </div>
                {Object.entries(porMes).map(([chave, grupo]) => (
                  <details key={chave} style={{ borderBottom: `1px solid ${c.borda}` }}>
                    <summary
                      style={{
                        padding: "12px 16px",
                        cursor: "pointer",
                        listStyle: "none",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.82rem",
                          fontWeight: 800,
                          color: c.texto,
                          textTransform: "capitalize",
                        }}
                      >
                        ▸ {chave}
                      </span>
                      <span
                        style={{
                          fontSize: "0.7rem",
                          color: c.textoSub,
                          fontWeight: 700,
                        }}
                      >
                        {grupo.length}{" "}
                        {grupo.length === 1 ? "sessão avaliada" : "sessões avaliadas"}
                      </span>
                    </summary>
                    <div>
                      {grupo.map((s, i) => LinhaMissao(s, i, grupo.length))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </>
        );
      })()}

      {/* Botão exportar PDF */}
      <button
        onClick={exportarPDF}
        disabled={sessoesFiltradas.length === 0}
        style={{
          width: "100%",
          padding: "14px",
          borderRadius: 14,
          border: "none",
          background:
            sessoesFiltradas.length === 0
              ? e
                ? "#1E3347"
                : "#EEF2F7"
              : "linear-gradient(135deg, #4F46E5, #7C3AED)",
          color: sessoesFiltradas.length === 0 ? c.textoSub : "#fff",
          fontWeight: 800,
          fontSize: "0.95rem",
          cursor: sessoesFiltradas.length === 0 ? "not-allowed" : "pointer",
          fontFamily: "'Nunito', sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        🖨️ Imprimir / Salvar como PDF ({totalMissoes} missões · {totalSessoes} sessões)
      </button>
      {erroPdf && (
        <p role="alert" style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700, color: "#DC2626", background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: 10, padding: "10px 12px", lineHeight: 1.5 }}>
          ⚠️ {erroPdf}
        </p>
      )}
    </div>
  );
}
// ── Componente principal ──

// ═══════════════════════════════════════════════
// ORIENTACAO FAMILIAR
// ═══════════════════════════════════════════════
// Sugestões dinâmicas em utils/orientacaoFamilia (matéria a reforçar).

function OrientacaoTab({ c, e, filho, getMissoesConcluidas, totalConcluidas }) {
  const [mensagens, setMensagens] = useState([]);
  const [input, setInput] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [perguntaPendente, setPerguntaPendente] = useState("");
  const [erroHistorico, setErroHistorico] = useState(false);
  const [avisoContexto, setAvisoContexto] = useState(false);
  const [erroCompartilhar, setErroCompartilhar] = useState("");
  const fimRef = useRef(null);
  const respostaRef = useRef(null);

  const rolarParaBaixo = () => {
    setTimeout(
      () =>
        respostaRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      100,
    );
  };

  const [historico, setHistorico] = useState(null);
  // Trocar de filho reinicia conversa, contexto e erros: orientação de
  // uma criança nunca continua com dados de outra.
  useEffect(() => {
    setMensagens([]);
    setInput("");
    setErroEnvio("");
    setPerguntaPendente("");
    setHistorico(null);
    setErroHistorico(false);
    setAvisoContexto(false);
    setErroCompartilhar("");
    // Saldo/limite são do responsável, não da criança: trocar de filho
    // não devolve orientações nem apaga o motivo do limite.
  }, [filho?.id]);
  useEffect(() => {
    if (!filho?.id || !getMissoesConcluidas) return undefined;
    let vivo = true;
    getMissoesConcluidas(filho.id)
      .then((lista) => {
        if (!vivo) return;
        setHistorico(agregarHistoricoOrientacao(lista || [], totalConcluidas));
        setErroHistorico(false);
      })
      .catch(() => { if (vivo) { setHistorico(null); setErroHistorico(true); } });
    return () => { vivo = false; };
  }, [filho?.id, getMissoesConcluidas, totalConcluidas]);

  const [restantes, setRestantes] = useState(null);
  const [erroSaldo, setErroSaldo] = useState(false);
  const [limiteEsgotado, setLimiteEsgotado] = useState(false);
  const [motivoLimite, setMotivoLimite] = useState("");
  useEffect(() => {
    let vivo = true;
    httpsCallable(functions, "saldoOrientacaoFamiliar")({})
      .then((res) => {
        if (!vivo) return;
        const saldo = Number(res.data?.restantes);
        if (!Number.isFinite(saldo)) { setErroSaldo(true); return; }
        setRestantes(Math.max(0, saldo));
        setErroSaldo(false);
        if (saldo <= 0) {
          setLimiteEsgotado(true);
          setMotivoLimite("Você usou as 10 orientações de hoje. Volte amanhã com novas dúvidas.");
        }
      })
      .catch(() => { if (vivo) setErroSaldo(true); });
    return () => { vivo = false; };
  }, []);

  const enviar = async (texto) => {
    const pergunta = (texto || input).trim();
    if (!pergunta || carregando || limiteEsgotado) return;
    setErroEnvio("");
    setErroCompartilhar("");
    setPerguntaPendente(pergunta);
    setInput("");
    const novas = [...mensagens, { role: "user", content: pergunta }];
    setMensagens(novas);
    setCarregando(true);
    rolarParaBaixo();
    try {
      const fn = httpsCallable(functions, "orientacaoFamiliar");
      // Só o código da criança: agregados reais são calculados no
      // servidor, sem confiar em números vindos do cliente.
      const res = await fn({ messages: novas, codigoAcesso: filho.id });
      if (!res.data?.resposta) throw new Error("resposta vazia");
      setMensagens([...novas, { role: "assistant", content: res.data.resposta }]);
      setPerguntaPendente("");
      setAvisoContexto(res.data.contextoIndisponivel === true);
      if (Number.isFinite(Number(res.data.restantes))) {
        setRestantes(Number(res.data.restantes));
        if (Number(res.data.restantes) <= 0) {
          setLimiteEsgotado(true);
          setMotivoLimite("Você usou as 10 orientações de hoje. Volte amanhã com novas dúvidas.");
        }
      }
    } catch (err) {
      // Erro não vira resposta nem entra no histórico: a pergunta fica
      // preservada para tentar de novo sem redigitar.
      setMensagens(mensagens);
      setInput(pergunta);
      const msg = String(err?.message || "");
      if (msg.includes("LIMITE_GLOBAL_ORIENTACAO")) {
        setMotivoLimite("O limite geral de orientações do EduPlay foi atingido hoje. Suas orientações restantes não foram gastas; tente amanhã.");
        setErroEnvio("Limite geral do serviço atingido hoje. Sua pergunta ficou guardada aqui e não gastou seu limite.");
      } else if (msg.includes("LIMITE_DIARIO_ORIENTACAO") || err?.code?.includes("resource-exhausted")) {
        setRestantes(0);
        setLimiteEsgotado(true);
        setMotivoLimite("Você usou as 10 orientações de hoje. Volte amanhã com novas dúvidas.");
        setErroEnvio("Você atingiu o limite de 10 orientações por dia. Sua pergunta ficou guardada aqui.");
      } else {
        setErroEnvio("Não consegui gerar a orientação agora. Sua pergunta ficou guardada e não gastou seu limite — toque em Tentar de novo.");
      }
    } finally {
      setCarregando(false);
      rolarParaBaixo();
    }
  };

  const compartilharWhatsApp = (soUltima = false) => {
    const resultado = soUltima
      ? montarTextoWhatsAppUltimaOrientacao(mensagens)
      : montarTextoWhatsAppOrientacao(mensagens);
    if (!resultado.completo) {
      setErroCompartilhar(resultado.motivo === "longo"
        ? "A conversa ficou longa demais para o link do WhatsApp e não será cortada sem você saber. Use o botão para compartilhar só a última orientação."
        : "Ainda não há uma orientação completa para compartilhar.");
      return;
    }
    setErroCompartilhar("");
    window.open("https://wa.me/?text=" + encodeURIComponent(resultado.texto), "_blank");
  };

  const temResposta =
    mensagens.length >= 2 &&
    mensagens[mensagens.length - 1].role === "assistant";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 14,
        animation: "fadeIn 0.3s ease",
      }}
    >
      {historico && historico.total > 0 && (
        <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 16px" }}>
          <p style={{ margin: "0 0 6px", fontSize: "0.88rem", fontWeight: 800, color: c.texto }}>
            📚 Histórico de {filho?.nome?.split(" ")[0] || "seu filho"}
          </p>
          <p style={{ margin: 0, fontSize: "0.8rem", color: c.textoSub, lineHeight: 1.6 }}>
            {historico.total} missões concluídas
            {historico.sessoes > 0 && historico.mediaGeral !== null
              ? `, média de ${historico.mediaGeral}% em ${historico.sessoes} sessões avaliadas.`
              : ", ainda sem sessões avaliadas para média."}
            {historico.forte && <> Ponto forte: <strong>{historico.forte.disc}</strong> ({historico.forte.media}% em {historico.forte.qtd} sessões).</>}
            {historico.reforcar && (
              <> Para reforçar em casa: <strong>{historico.reforcar.disc}</strong> ({historico.reforcar.media}% em {historico.reforcar.qtd} sessões) — peça uma dica abaixo sobre essa matéria.</>
            )}
          </p>
        </div>
      )}

      {erroHistorico && (
        <p role="alert" style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700, color: "#DC2626", background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: 10, padding: "10px 12px", lineHeight: 1.5 }}>
          ⚠️ Não consegui carregar o histórico de {filho?.nome?.split(" ")[0] || "seu filho"} agora. A orientação continua, mas sem usar esses números até recarregar a página.
        </p>
      )}
      {avisoContexto && (
        <p role="status" style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700, color: c.texto, background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 10, padding: "10px 12px", lineHeight: 1.5 }}>
          A última resposta foi gerada sem o histórico de missões, porque ele não pôde ser lido naquele momento.
        </p>
      )}
      <p style={{ margin: 0, fontSize: "0.78rem", color: c.textoSub, lineHeight: 1.55 }}>
        Sua pergunta e um resumo agregado das missões são enviados ao provedor de IA para gerar a resposta. Não envie dados sensíveis, documentos ou informações de saúde detalhadas. {restantes === null
          ? (erroSaldo ? "Não consegui confirmar quantas orientações restam hoje." : "Conferindo quantas orientações restam hoje…")
          : <>Restam <strong>{restantes} de 10</strong> orientações hoje.</>}
      </p>
      {motivoLimite && (
        <p role="status" style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700, color: c.texto, background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 10, padding: "10px 12px", lineHeight: 1.5 }}>{motivoLimite}</p>
      )}

      <div
        style={{
          background: e ? "rgba(245,158,11,0.08)" : "rgba(245,158,11,0.07)",
          border: "1.5px solid rgba(245,158,11,0.35)",
          borderRadius: 14,
          padding: "12px 16px",
          display: "flex",
          alignItems: "flex-start",
          gap: 10,
        }}
      >
        <span style={{ fontSize: "1.1rem", flexShrink: 0, marginTop: 1 }}>
          ⚠️
        </span>
        <p
          style={{
            fontSize: "0.78rem",
            color: e ? "#F59E0B" : "#92610A",
            fontWeight: 700,
            margin: 0,
            lineHeight: 1.6,
          }}
        >
          Este espaço oferece orientações gerais de apoio educacional.{" "}
          <strong>Não realiza diagnósticos</strong> e não substitui a consulta
          de um profissional de saúde, psicólogo ou professor. Em caso de
          dúvidas sérias, converse com a escola ou um especialista.
        </p>
      </div>

      {mensagens.length === 0 && (
        <div
          style={{
            background: c.card,
            border: `1.5px solid ${c.borda}`,
            borderRadius: 16,
            padding: "18px 16px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: "50%",
                background: e ? "rgba(0,212,170,0.12)" : "rgba(0,212,170,0.1)",
                border: "2px solid rgba(0,212,170,0.3)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.4rem",
                flexShrink: 0,
              }}
            >
              💡
            </div>
            <div>
              <p
                style={{
                  fontSize: "0.9rem",
                  fontWeight: 800,
                  color: c.texto,
                  margin: 0,
                }}
              >
                Assistente Educacional
              </p>
              <p style={{ fontSize: "0.72rem", color: c.textoSub, margin: 0 }}>
                Orientações para apoiar seu filho em casa
              </p>
            </div>
          </div>
          <p
            style={{
              fontSize: "0.82rem",
              color: c.textoSub,
              margin: "0 0 14px",
              lineHeight: 1.6,
            }}
          >
            Tire dúvidas sobre rotina de estudos, convivência, motivação e como
            participar do dia a dia escolar do seu filho.
          </p>
          <p
            style={{
              fontSize: "0.72rem",
              fontWeight: 800,
              color: c.textoSub,
              textTransform: "uppercase",
              letterSpacing: 1,
              margin: "0 0 10px",
            }}
          >
            Sugestões de perguntas
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {sugestoesOrientacao(historico).map((s, i) => (
              <button
                key={i}
                onClick={() => enviar(s)}
                style={{
                  textAlign: "left",
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: `1.5px solid ${c.borda}`,
                  background: e ? "rgba(255,255,255,0.03)" : "#F8FBFF",
                  color: c.texto,
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif",
                  lineHeight: 1.4,
                }}
              >
                💬 {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {mensagens.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {mensagens.map((msg, i) => (
            <div
              key={i}
              ref={
                i === mensagens.length - 1 && msg.role === "assistant"
                  ? respostaRef
                  : null
              }
              style={{
                display: "flex",
                justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
              }}
            >
              <div
                style={{
                  maxWidth: "88%",
                  padding: "12px 16px",
                  borderRadius:
                    msg.role === "user"
                      ? "18px 18px 4px 18px"
                      : "18px 18px 18px 4px",
                  background:
                    msg.role === "user"
                      ? e
                        ? "#00D4AA22"
                        : "#E8FFF9"
                      : c.card,
                  border: `1.5px solid ${msg.role === "user" ? "#00D4AA44" : c.borda}`,
                  fontSize: "0.85rem",
                  color: c.texto,
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                }}
              >
                {msg.role === "assistant" && (
                  <p
                    style={{
                      fontSize: "0.68rem",
                      fontWeight: 800,
                      color: "var(--accent)",
                      margin: "0 0 6px",
                      textTransform: "uppercase",
                      letterSpacing: 1,
                    }}
                  >
                    💡 Assistente Educacional
                  </p>
                )}
                {msg.content}
              </div>
            </div>
          ))}
          {carregando && (
            <div style={{ display: "flex", justifyContent: "flex-start" }}>
              <div
                style={{
                  padding: "8px",
                  borderRadius: "18px 18px 18px 4px",
                  background: c.card,
                  border: `1.5px solid ${c.borda}`,
                  overflow: "hidden",
                  width: "100%",
                  maxWidth: 340,
                }}
              >
                <svg
                  viewBox="0 0 680 320"
                  xmlns="http://www.w3.org/2000/svg"
                  style={{ width: "100%", height: "auto", display: "block" }}
                  role="img"
                  aria-label="Assistente elaborando orientação"
                >
                  <defs>
                    <style>{`.edu-s1{animation:edu-f1 2.4s ease-in-out infinite;transform-origin:290px 130px}.edu-s2{animation:edu-f2 2.0s ease-in-out infinite .4s;transform-origin:330px 100px}.edu-s3{animation:edu-f3 2.6s ease-in-out infinite .7s;transform-origin:370px 120px}.edu-s4{animation:edu-f4 2.1s ease-in-out infinite 1.0s;transform-origin:310px 85px}.edu-s5{animation:edu-f5 2.3s ease-in-out infinite .2s;transform-origin:355px 78px}.edu-s6{animation:edu-f6 1.9s ease-in-out infinite .9s;transform-origin:275px 108px}.edu-s7{animation:edu-f1 2.7s ease-in-out infinite .5s;transform-origin:390px 95px}.edu-s8{animation:edu-f3 2.2s ease-in-out infinite 1.3s;transform-origin:350px 65px}@keyframes edu-f1{0%,100%{transform:translateY(0) scale(1);opacity:1}50%{transform:translateY(-42px) scale(.3);opacity:0}}@keyframes edu-f2{0%,100%{transform:translateY(0) scale(1);opacity:.9}50%{transform:translateY(-50px) scale(.2);opacity:0}}@keyframes edu-f3{0%,100%{transform:translateY(0) scale(1);opacity:1}50%{transform:translateY(-38px) scale(.3);opacity:0}}@keyframes edu-f4{0%,100%{transform:translateY(0) scale(.9);opacity:.85}50%{transform:translateY(-46px) scale(.2);opacity:0}}@keyframes edu-f5{0%,100%{transform:translateY(0) scale(1);opacity:1}50%{transform:translateY(-44px) scale(.25);opacity:0}}@keyframes edu-f6{0%,100%{transform:translateY(0) scale(.8);opacity:.8}50%{transform:translateY(-36px) scale(.2);opacity:0}}.edu-pencil{animation:edu-write 1.6s cubic-bezier(.4,0,.6,1) infinite;transform-origin:340px 220px}@keyframes edu-write{0%{transform:translateX(-55px) rotate(-15deg)}45%{transform:translateX(55px) rotate(-15deg)}50%{transform:translateX(55px) rotate(-15deg)}95%{transform:translateX(-55px) rotate(-15deg)}100%{transform:translateX(-55px) rotate(-15deg)}}.edu-l1{animation:edu-el1 1.6s linear infinite;stroke-dasharray:110;stroke-dashoffset:110}.edu-l2{animation:edu-el2 1.6s linear infinite .2s;stroke-dasharray:90;stroke-dashoffset:90}.edu-l3{animation:edu-el3 1.6s linear infinite .4s;stroke-dasharray:70;stroke-dashoffset:70}@keyframes edu-el1{0%{stroke-dashoffset:110;opacity:1}60%{stroke-dashoffset:0;opacity:1}80%{stroke-dashoffset:0;opacity:.5}100%{stroke-dashoffset:0;opacity:0}}@keyframes edu-el2{0%{stroke-dashoffset:90;opacity:0}20%{stroke-dashoffset:90;opacity:0}70%{stroke-dashoffset:0;opacity:1}90%{stroke-dashoffset:0;opacity:.4}100%{stroke-dashoffset:0;opacity:0}}@keyframes edu-el3{0%{stroke-dashoffset:70;opacity:0}40%{stroke-dashoffset:70;opacity:0}85%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:.3}}.edu-d1{animation:edu-dot 1.6s ease-in-out infinite}.edu-d2{animation:edu-dot 1.6s ease-in-out infinite .3s}.edu-d3{animation:edu-dot 1.6s ease-in-out infinite .6s}@keyframes edu-dot{0%,100%{opacity:.2}50%{opacity:1}}.edu-livro{animation:edu-pulse 3s ease-in-out infinite;transform-origin:340px 210px}@keyframes edu-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.02)}}.edu-glow{animation:edu-glow 3s ease-in-out infinite}@keyframes edu-glow{0%,100%{opacity:.08}50%{opacity:.18}}`}</style>
                  </defs>
                  <rect
                    x="80"
                    y="15"
                    width="520"
                    height="290"
                    rx="28"
                    fill="#4F46E5"
                    className="edu-glow"
                  />
                  <rect
                    x="90"
                    y="22"
                    width="500"
                    height="276"
                    rx="22"
                    fill="#7C3AED"
                    className="edu-glow"
                    style={{ animationDelay: ".8s" }}
                  />
                  <g className="edu-livro">
                    <ellipse
                      cx="340"
                      cy="282"
                      rx="100"
                      ry="10"
                      fill="#4F46E5"
                      opacity="0.2"
                    />
                    <rect
                      x="210"
                      y="155"
                      width="130"
                      height="118"
                      rx="6"
                      fill="#4F46E5"
                    />
                    <rect
                      x="210"
                      y="155"
                      width="130"
                      height="118"
                      rx="6"
                      fill="none"
                      stroke="#7C3AED"
                      strokeWidth="2"
                    />
                    <rect
                      x="218"
                      y="163"
                      width="114"
                      height="102"
                      rx="4"
                      fill="#5B52F0"
                      opacity=".5"
                    />
                    <rect
                      x="340"
                      y="155"
                      width="130"
                      height="118"
                      rx="6"
                      fill="#7C3AED"
                    />
                    <rect
                      x="340"
                      y="155"
                      width="130"
                      height="118"
                      rx="6"
                      fill="none"
                      stroke="#9F7AEA"
                      strokeWidth="2"
                    />
                    <rect
                      x="348"
                      y="163"
                      width="114"
                      height="102"
                      rx="4"
                      fill="#8B5CF6"
                      opacity=".5"
                    />
                    <rect
                      x="332"
                      y="153"
                      width="16"
                      height="122"
                      rx="4"
                      fill="#312E81"
                    />
                    <line
                      x1="340"
                      y1="153"
                      x2="340"
                      y2="275"
                      stroke="#4F46E5"
                      strokeWidth="1.5"
                      opacity=".6"
                    />
                    <rect
                      x="214"
                      y="159"
                      width="122"
                      height="110"
                      rx="3"
                      fill="#F0F4FF"
                    />
                    <line
                      x1="222"
                      y1="175"
                      x2="328"
                      y2="175"
                      stroke="#4F46E5"
                      strokeWidth="2"
                      opacity=".35"
                    />
                    <line
                      x1="222"
                      y1="186"
                      x2="328"
                      y2="186"
                      stroke="#7C3AED"
                      strokeWidth="1.5"
                      opacity=".3"
                    />
                    <line
                      x1="222"
                      y1="197"
                      x2="320"
                      y2="197"
                      stroke="#00D4AA"
                      strokeWidth="2"
                      opacity=".4"
                    />
                    <line
                      x1="222"
                      y1="208"
                      x2="324"
                      y2="208"
                      stroke="#4F46E5"
                      strokeWidth="1.5"
                      opacity=".3"
                    />
                    <line
                      x1="222"
                      y1="219"
                      x2="318"
                      y2="219"
                      stroke="#F59E0B"
                      strokeWidth="2"
                      opacity=".4"
                    />
                    <line
                      x1="222"
                      y1="230"
                      x2="322"
                      y2="230"
                      stroke="#7C3AED"
                      strokeWidth="1.5"
                      opacity=".3"
                    />
                    <line
                      x1="222"
                      y1="241"
                      x2="310"
                      y2="241"
                      stroke="#00D4AA"
                      strokeWidth="2"
                      opacity=".35"
                    />
                    <line
                      x1="222"
                      y1="252"
                      x2="315"
                      y2="252"
                      stroke="#4F46E5"
                      strokeWidth="1.5"
                      opacity=".25"
                    />
                    <rect
                      x="344"
                      y="159"
                      width="122"
                      height="110"
                      rx="3"
                      fill="#F5F0FF"
                    />
                    <line
                      x1="352"
                      y1="175"
                      x2="458"
                      y2="175"
                      stroke="#7C3AED"
                      strokeWidth="2"
                      opacity=".35"
                    />
                    <line
                      x1="352"
                      y1="186"
                      x2="458"
                      y2="186"
                      stroke="#00D4AA"
                      strokeWidth="1.5"
                      opacity=".3"
                    />
                    <line
                      x1="352"
                      y1="197"
                      x2="450"
                      y2="197"
                      stroke="#4F46E5"
                      strokeWidth="2"
                      opacity=".4"
                    />
                    <line
                      x1="352"
                      y1="208"
                      x2="454"
                      y2="208"
                      stroke="#F59E0B"
                      strokeWidth="1.5"
                      opacity=".3"
                    />
                    <line
                      x1="352"
                      y1="219"
                      x2="448"
                      y2="219"
                      stroke="#7C3AED"
                      strokeWidth="2"
                      opacity=".4"
                    />
                    <line
                      x1="352"
                      y1="230"
                      x2="452"
                      y2="230"
                      stroke="#00D4AA"
                      strokeWidth="1.5"
                      opacity=".3"
                    />
                    <line
                      x1="352"
                      y1="241"
                      x2="444"
                      y2="241"
                      stroke="#4F46E5"
                      strokeWidth="2"
                      opacity=".35"
                    />
                    <line
                      x1="352"
                      y1="252"
                      x2="446"
                      y2="252"
                      stroke="#F59E0B"
                      strokeWidth="1.5"
                      opacity=".25"
                    />
                  </g>
                  <line
                    x1="232"
                    y1="270"
                    x2="342"
                    y2="270"
                    stroke="#00D4AA"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className="edu-l1"
                  />
                  <line
                    x1="352"
                    y1="270"
                    x2="452"
                    y2="270"
                    stroke="#FFD700"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className="edu-l2"
                  />
                  <line
                    x1="232"
                    y1="278"
                    x2="302"
                    y2="278"
                    stroke="#F472B6"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="edu-l3"
                  />
                  <g className="edu-pencil">
                    <ellipse
                      cx="340"
                      cy="278"
                      rx="18"
                      ry="4"
                      fill="#000"
                      opacity="0.15"
                    />
                    <rect
                      x="318"
                      y="218"
                      width="18"
                      height="52"
                      rx="3"
                      fill="#FFD700"
                    />
                    <rect
                      x="318"
                      y="224"
                      width="18"
                      height="3"
                      fill="#F59E0B"
                      opacity=".6"
                    />
                    <rect
                      x="318"
                      y="231"
                      width="18"
                      height="3"
                      fill="#F59E0B"
                      opacity=".4"
                    />
                    <rect
                      x="318"
                      y="212"
                      width="18"
                      height="9"
                      rx="2"
                      fill="#F472B6"
                    />
                    <rect
                      x="318"
                      y="218"
                      width="18"
                      height="4"
                      rx="0"
                      fill="#E5E7EB"
                    />
                    <rect
                      x="318"
                      y="270"
                      width="18"
                      height="6"
                      fill="#DEB887"
                    />
                    <polygon points="318,276 336,276 327,292" fill="#D97706" />
                    <polygon points="323,282 331,282 327,292" fill="#374151" />
                    <rect
                      x="322"
                      y="220"
                      width="4"
                      height="44"
                      rx="2"
                      fill="#FFF"
                      opacity=".25"
                    />
                  </g>
                  <g className="edu-s1">
                    <polygon
                      points="290,118 293,127 303,127 295,133 298,142 290,136 282,142 285,133 277,127 287,127"
                      fill="#FFD700"
                    />
                  </g>
                  <g className="edu-s2">
                    <polygon
                      points="330,88 332.5,96 341,96 334.5,101 337,109 330,104 323,109 325.5,101 319,96 327.5,96"
                      fill="#F472B6"
                    />
                  </g>
                  <g className="edu-s3">
                    <polygon
                      points="372,108 374,115 381,115 376,119 378,126 372,122 366,126 368,119 363,115 370,115"
                      fill="#00D4AA"
                    />
                  </g>
                  <g className="edu-s4">
                    <polygon
                      points="310,73 312,80 319,80 314,84 316,91 310,87 304,91 306,84 301,80 308,80"
                      fill="#A78BFA"
                    />
                  </g>
                  <g className="edu-s5">
                    <polygon
                      points="356,66 357.5,72 364,72 359,76 361,82 356,78 351,82 353,76 348,72 354.5,72"
                      fill="#FFD700"
                    />
                  </g>
                  <g className="edu-s6">
                    <polygon
                      points="275,96 277,103 284,103 279,107 281,114 275,110 269,114 271,107 266,103 273,103"
                      fill="#34D399"
                    />
                  </g>
                  <g className="edu-s7">
                    <polygon
                      points="392,83 393.5,89 400,89 395,93 397,99 392,95 387,99 389,93 384,89 390.5,89"
                      fill="#F472B6"
                    />
                  </g>
                  <g className="edu-s8">
                    <polygon
                      points="352,53 353.5,59 360,59 355,63 357,69 352,65 347,69 349,63 344,59 350.5,59"
                      fill="#00D4AA"
                    />
                  </g>
                  <circle
                    cx="305"
                    cy="305"
                    r="5"
                    fill="#00D4AA"
                    className="edu-d1"
                  />
                  <circle
                    cx="325"
                    cy="305"
                    r="5"
                    fill="#A78BFA"
                    className="edu-d2"
                  />
                  <circle
                    cx="345"
                    cy="305"
                    r="5"
                    fill="#F472B6"
                    className="edu-d3"
                  />
                  <text
                    x="340"
                    y="300"
                    textAnchor="middle"
                    fontFamily="'Nunito',sans-serif"
                    fontSize="15"
                    fontWeight="800"
                    fill="#00D4AA"
                    letterSpacing="1"
                  >
                    Elaborando orientação...
                  </text>
                </svg>
              </div>
            </div>
          )}
          <div ref={fimRef} />
        </div>
      )}

      {erroEnvio && (
        <div role="alert" style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: 12, padding: "12px 14px" }}>
          <p style={{ margin: "0 0 10px", fontSize: "0.84rem", fontWeight: 700, color: "#DC2626", lineHeight: 1.55 }}>⚠️ {erroEnvio}</p>
          {!limiteEsgotado && (
            <button onClick={() => enviar(perguntaPendente || input)} disabled={carregando || !(perguntaPendente || input.trim())} style={{ width: "100%", padding: "11px", borderRadius: 10, border: "none", background: "#DC2626", color: "#fff", fontWeight: 900, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
              Tentar de novo
            </button>
          )}
        </div>
      )}

      <div
        style={{
          background: c.card,
          border: `1.5px solid ${c.borda}`,
          borderRadius: 16,
          padding: "12px 14px",
          display: "flex",
          gap: 10,
          alignItems: "flex-end",
        }}
      >
        <textarea
          value={input}
          onChange={(ev) => setInput(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "Enter" && !ev.shiftKey) {
              ev.preventDefault();
              enviar();
            }
          }}
          placeholder="Digite sua dúvida aqui..."
          rows={2}
          style={{
            flex: 1,
            resize: "none",
            border: "none",
            background: "transparent",
            color: c.texto,
            fontSize: "0.88rem",
            fontFamily: "'Nunito', sans-serif",
            outline: "none",
            lineHeight: 1.5,
          }}
        />
        <button
          onClick={() => enviar()}
          disabled={!input.trim() || carregando}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            border: "none",
            background: !input.trim() || carregando ? c.borda : "var(--accent)",
            color: !input.trim() || carregando ? c.textoSub : "var(--sobre-accent)",
            fontSize: "1.1rem",
            cursor: !input.trim() || carregando ? "not-allowed" : "pointer",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ➤
        </button>
      </div>

      {temResposta && (
        <button
          onClick={() => compartilharWhatsApp(false)}
          style={{
            width: "100%",
            padding: "13px",
            borderRadius: 14,
            border: "none",
            background: "#0E7A5F",
            color: "#fff",
            fontWeight: 800,
            fontSize: "0.9rem",
            cursor: "pointer",
            fontFamily: "'Nunito', sans-serif",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          📲 Compartilhar orientação no WhatsApp
        </button>
      )}

      {erroCompartilhar && (
        <div role="alert" style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: 12, padding: "12px 14px" }}>
          <p style={{ margin: "0 0 10px", fontSize: "0.84rem", fontWeight: 700, color: "#DC2626", lineHeight: 1.55 }}>⚠️ {erroCompartilhar}</p>
          <button onClick={() => compartilharWhatsApp(true)} style={{ width: "100%", padding: "11px", borderRadius: 10, border: "none", background: "#0E7A5F", color: "#fff", fontWeight: 900, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
            Compartilhar só a última orientação
          </button>
        </div>
      )}

      <p
        style={{
          fontSize: "0.78rem",
          fontWeight: 700,
          color: c.textoSub,
          textAlign: "center",
          margin: "0 0 8px",
          lineHeight: 1.5,
        }}
      >
        ⚠️ Este assistente não realiza diagnósticos e não substitui a
        consulta de um profissional. Para situações delicadas, converse com
        a escola ou procure um profissional de saúde.
      </p>
    </div>
  );
}

function SelecaoFilhosPrimeiroPagamento({
  c, filhosAtivos = [], selecionadosIds = [], onChange, periodo = "mensal",
  confirmado = false, onConfirmar, disabled = false, modoAgendado = false,
  primeiraCobrancaEm = null, selecaoPendente = null,
}) {
  const resumo = resumoSelecao(filhosAtivos, selecionadosIds);
  const todosIds = filhosAtivos.map((f) => f.id);
  const precoTodos = precoFamilia(filhosAtivos.length, periodo);
  const precoEscolhido = precoFamilia(resumo.qtdFilhos, periodo);
  const sufixo = periodo === "anual" ? "/ano" : "/mês";
  const nomesMantidos = nomesLista(resumo.mantidosNomes);
  const nomesGuardados = nomesLista(resumo.naoMantidosNomes);
  const manterTodos = () => {
    onChange(todosIds);
    onConfirmar(false);
  };
  return (
    <div style={{ border: `1.5px solid ${c.borda}`, borderRadius: 14, padding: 14, marginBottom: 14, boxSizing: "border-box" }}>
      <p style={{ margin: "0 0 6px", fontSize: "0.95rem", fontWeight: 900, color: c.texto, lineHeight: 1.35 }}>
        Quem vai continuar no EduPlay?
      </p>
      <p style={{ margin: "0 0 12px", fontSize: "0.8rem", color: c.textoSub, lineHeight: 1.55 }}>
        Antes do primeiro pagamento, você escolhe se o plano será para 1, 2 ou 3 filhos.
        Todos começam marcados. Desmarque só quem não vai continuar agora — pelo menos um filho precisa ficar.
      </p>
      {selecaoPendente?.familiaMudou && (
        <p role="alert" style={{ margin: "0 0 12px", fontSize: "0.8rem", fontWeight: 800, color: "#92400E", background: "#FFFBEB", border: "1px solid #F59E0B", borderRadius: 10, padding: "10px 12px", lineHeight: 1.55 }}>
          A família mudou depois da escolha anterior. Confira quem vai continuar e salve a escolha antes da primeira cobrança.
        </p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {filhosAtivos.map((f) => {
          const marcado = selecionadosIds.includes(f.id);
          const ultimoMarcado = marcado && selecionadosIds.length <= 1;
          return (
            <label key={f.id} style={{
              display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap",
              border: `1.5px solid ${marcado ? "#5DCAA5" : c.borda}`,
              borderRadius: 12, padding: "10px 12px", boxSizing: "border-box",
              color: c.texto, cursor: disabled || ultimoMarcado ? "not-allowed" : "pointer",
            }}>
              <input
                type="checkbox"
                checked={marcado}
                disabled={disabled || ultimoMarcado}
                onChange={() => {
                  onChange(alternarFilhoSelecionado(selecionadosIds, f.id));
                  onConfirmar(false);
                }}
                style={{ width: 20, height: 20, flexShrink: 0 }}
              />
              <span style={{ fontWeight: 900, fontSize: "0.88rem", lineHeight: 1.35 }}>
                {f.nome || "Filho"}
                <span style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: c.textoSub }}>
                  {SERIES.find((x) => x.id === serieEfetiva(f))?.label || ""}
                  {marcado ? " · continua no plano" : " · ficará guardado"}
                </span>
              </span>
              <span style={{ marginLeft: "auto", fontSize: "0.78rem", fontWeight: 800, color: marcado ? "#0F6E56" : c.textoSub }}>
                {marcado ? "Mantido" : "Não mantido"}
              </span>
            </label>
          );
        })}
      </div>
      <p style={{ margin: "12px 0 0", fontSize: "0.82rem", color: c.texto, lineHeight: 1.55 }}>
        <strong>Continua:</strong> {nomesMantidos} — <strong>R$ {precoEscolhido}{sufixo}</strong>
        {resumo.naoMantidos.length > 0 && (
          <><br /><strong>Ficará guardado:</strong> {nomesGuardados}, fora do preço e sem acesso depois que o pagamento for confirmado.</>
        )}
      </p>
      {resumo.naoMantidos.length > 0 && !confirmado && (
        <div style={{ marginTop: 14, border: `1px solid ${c.borda}`, borderRadius: 14, padding: 14, boxSizing: "border-box" }}>
          <p style={{ margin: "0 0 8px", fontSize: "1rem", fontWeight: 900, color: c.texto, lineHeight: 1.35 }}>
            Você vai deixar {nomesGuardados} fora do plano pago
          </p>
          <p style={{ margin: "0 0 8px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
            Sabemos que a realidade brasileira não é fácil. Mesmo quando o dinheiro está curto,
            investir na educação de {nomesGuardados} é cuidar do futuro. Cada missão feita hoje ajuda
            a construir base, disciplina e confiança para os próximos anos.
          </p>
          <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
            {modoAgendado
              ? `Nada muda agora: ${nomesGuardados} continua usando o restante do teste grátis. Só se a primeira cobrança${primeiraCobrancaEm ? ` de ${new Date(primeiraCobrancaEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""} for aprovada é que o perfil será inativado e guardado.`
              : `Nada muda se você desistir, se o Pix vencer ou se o cartão não for autorizado. Só depois do pagamento confirmado é que ${nomesGuardados} será inativado.`}{" "}
            Guardado não é excluído: perfil, missões, progresso, foto e código ficam preservados para uma reativação futura,
            mas fora do preço e sem acesso enquanto estiver guardado.
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={manterTodos}
            style={{ width: "100%", padding: "14px 16px", borderRadius: 999, border: "none", background: "#0F6E56", color: "#fff", fontWeight: 900, fontSize: "0.95rem", cursor: disabled ? "not-allowed" : "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", whiteSpace: "normal", lineHeight: 1.35 }}
          >
            Manter todos — R$ {precoTodos}{sufixo}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onConfirmar(true)}
            style={{ width: "100%", marginTop: 8, padding: "11px 16px", borderRadius: 999, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.textoSub, fontWeight: 800, fontSize: "0.84rem", cursor: disabled ? "not-allowed" : "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", whiteSpace: "normal", lineHeight: 1.35 }}
          >
            Continuar só com {nomesMantidos} — R$ {precoEscolhido}{sufixo}
          </button>
        </div>
      )}
      {resumo.naoMantidos.length > 0 && confirmado && (
        <div style={{ marginTop: 14, border: "1px solid #5DCAA5", borderRadius: 12, padding: 12, boxSizing: "border-box" }}>
          <p style={{ margin: 0, fontSize: "0.82rem", color: c.texto, lineHeight: 1.55 }}>
            Escolha confirmada: continua {nomesMantidos} por R$ {precoEscolhido}{sufixo}.
            {nomesGuardados} só será guardado depois do pagamento confirmado.
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={manterTodos}
            style={{ marginTop: 8, padding: "9px 14px", borderRadius: 999, border: "none", background: "#0F6E56", color: "#fff", fontWeight: 900, fontSize: "0.82rem", cursor: disabled ? "not-allowed" : "pointer", fontFamily: "'Nunito', sans-serif", whiteSpace: "normal", lineHeight: 1.35 }}
          >
            Voltar e manter todos — R$ {precoTodos}{sufixo}
          </button>
        </div>
      )}
    </div>
  );
}

function CardAssinaturaCompacto({ c, e, filho, functions, userPai, qtdFilhos = 1, metodoInicial = "cartao", metodoNonce = 0, filhosAtivos = [], primeiroPagamentoEm = null, selecaoPendente = null, cartaoAgendado = false, periodoAgendado = "mensal", primeiraCobrancaAgendada = null, planoFamiliaAtual = null }) {
  const [metodo, setMetodo] = useState(metodoInicial === "pix" ? "pix" : "cartao");
  // Pré-seleção real: o nonce muda a cada toque no card de
  // renovação, então funciona mesmo se o responsável já tinha
  // trocado o método manualmente dentro da seção Assinar.
  useEffect(() => {
    setMetodo(metodoInicial === "pix" ? "pix" : "cartao");
    setPixData(null);
  }, [metodoInicial, metodoNonce]);
  const [periodo, setPeriodo] = useState(cartaoAgendado ? periodoAgendado : "mensal"); // família: 20/35/50 mensal, 180/315/450 anual
  const selecaoInicial = selecaoInicialPrimeiroPagamento({
    filhosAtivos, primeiroPagamentoEm, selecaoPendente,
  });
  const [selecionadosIds, setSelecionadosIds] = useState(selecaoInicial.selecionadosIds);
  const [escolhaConfirmada, setEscolhaConfirmada] = useState(false);
  const [avisoCheckoutAntigo, setAvisoCheckoutAntigo] = useState("");
  const [msgSelecaoAgendada, setMsgSelecaoAgendada] = useState("");
  const resumoEscolha = resumoSelecao(filhosAtivos, selecionadosIds);
  const qtdEscolhida = selecaoInicial.aplicavel ? resumoEscolha.qtdFilhos : qtdFilhos;
  const filhoAncora = filhosAtivos.find((f) => selecionadosIds.includes(f.id)) || filho;
  const limparCheckoutGerado = (avisarAntigo = false) => {
    if (avisarAntigo && (pixData || linkCheckout)) {
      setAvisoCheckoutAntigo("A escolha, o período ou o método mudou. Não pague o QR Code ou link anterior: ele foi substituído e não vale para esta nova escolha. Gere um novo abaixo.");
    }
    setPixData(null);
    setLinkCheckout("");
    setPrimeiraCobrancaEm("");
  };
  const [carregando, setCarregando] = useState(false);
  const [pixData, setPixData] = useState(null);
  const [pixCopiado, setPixCopiado] = useState(false);
  const [erro, setErro] = useState("");
  const [linkCheckout, setLinkCheckout] = useState("");
  const [primeiraCobrancaEm, setPrimeiraCobrancaEm] = useState("");
  const planoAtualCheckout = planoFamiliaAtual || planoAtivoCliente(filho);
  const pixVigenteAte = planoAtualCheckout.tipo === "pix"
    ? planoAtualCheckout.expiraEm : null;
  const [emailManual, setEmailManual] = useState("");
  const [emailCartao, setEmailCartao] = useState(userPai?.email || "");
  useEffect(() => {
    if (userPai?.email && !emailCartao) setEmailCartao(userPai.email);
  }, [userPai?.email]);
  const pagandoRef = useRef(false);
  const [agoraPix, setAgoraPix] = useState(Date.now());
  const [retornoCartao] = useState(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("checkout") === "cartao");
  useEffect(() => {
    if (!pixData) return undefined;
    const t = setInterval(() => setAgoraPix(Date.now()), 1000);
    return () => clearInterval(t);
  }, [pixData]);
  useEffect(() => { setPixData(null); setLinkCheckout(""); }, [qtdFilhos, qtdEscolhida]);
  const pixExpiraMs = pixData?.expiraEm ? new Date(pixData.expiraEm).getTime() : null;
  const pixRestanteSeg = pixExpiraMs ? Math.max(0, Math.ceil((pixExpiraMs - agoraPix) / 1000)) : null;
  const pixVencido = pixRestanteSeg !== null && pixRestanteSeg <= 0;

  const emailPix = userPai?.email || emailManual.trim();
  const emailCartaoValidado = validarEmailPagamento(emailCartao);
  const emailFinal = metodo === "cartao" ? emailCartaoValidado.email : emailPix;

  const pagar = async () => {
    if (!filhoAncora?.id || pagandoRef.current) return;
    setErro("");
    if (selecaoInicial.aplicavel && resumoEscolha.naoMantidos.length > 0 && !escolhaConfirmada) {
      setErro("Confira a mensagem sobre quem ficará guardado e toque em “Continuar só com” os mantidos, ou em “Manter todos”.");
      return;
    }
    if (metodo === "cartao" && !emailCartaoValidado.ok) {
      setErro("Informe um e-mail válido da sua conta Mercado Pago para continuar.");
      return;
    }
    if (metodo === "pix" && !validarEmailPagamento(emailFinal).ok) {
      setErro("Informe um e-mail válido para continuar — o recibo e a confirmação do pagamento são enviados para ele.");
      return;
    }
    pagandoRef.current = true;
    setCarregando(true);
    setLinkCheckout("");
    try {
      if (metodo === "pix") {
        const fn = httpsCallable(functions, "criarPagamentoPix");
        const r = await fn({
          codigoAcesso: filhoAncora.id,
          emailResponsavel: emailFinal,
          nomeResponsavel: userPai?.displayName || "Responsável",
          periodo,
          filhosSelecionadosIds: filhosAtivos.length ? selecionadosIds : undefined,
        });
        if (r.data?.qrCode) {
          setPixData(r.data);
        } else {
          setErro("Não foi possível gerar o PIX agora. Tente novamente em instantes.");
        }
      } else {
        const fn = httpsCallable(functions, "criarAssinatura");
        const r = await fn({
          codigoAcesso: filhoAncora.id,
          emailResponsavel: emailFinal,
          nomeResponsavel: userPai?.displayName || "Responsável",
          periodo,
          filhosSelecionadosIds: filhosAtivos.length ? selecionadosIds : undefined,
        });
        if (r.data?.checkoutUrl) {
          setPrimeiraCobrancaEm(r.data.primeiraCobrancaEm || "");
          // window.open depois do await pode ser bloqueado como pop-up:
          // sem checar, o toque parecia não fazer nada.
          setLinkCheckout(r.data.checkoutUrl);
          const janela = window.open(r.data.checkoutUrl, "_blank", "noopener,noreferrer");
          if (!janela) {
            setErro("O navegador bloqueou a abertura automática. Toque no link abaixo para abrir a página de pagamento.");
          }
        } else {
          setErro("Não foi possível abrir o checkout agora. Tente novamente em instantes.");
        }
      }
    } catch (err) {
      console.error("[CardAssinaturaCompacto] falha no pagamento:", err);
      if (err?.code === "resource-exhausted") {
        setErro("Muitas tentativas seguidas. Aguarde um pouco antes de tentar de novo, ou fale com o suporte.");
      } else if (err?.code === "failed-precondition" && err?.message) {
        setErro(err.message);
      } else if (err?.code === "invalid-argument" && err?.message) {
        setErro(err.message);
      } else {
        setErro("Não foi possível processar o pagamento agora. Tente novamente em instantes ou fale com contato@olloapp.com.br.");
      }
    } finally {
      pagandoRef.current = false;
      setCarregando(false);
    }
  };

  const salvarSelecaoAgendada = async () => {
    if (pagandoRef.current) return;
    setErro("");
    setMsgSelecaoAgendada("");
    if (resumoEscolha.naoMantidos.length > 0 && !escolhaConfirmada) {
      setErro("Confira a mensagem sobre quem ficará guardado e toque em “Continuar só com” os mantidos, ou em “Manter todos”.");
      return;
    }
    pagandoRef.current = true;
    setCarregando(true);
    try {
      const r = await httpsCallable(functions, "atualizarSelecaoCartaoAgendado")({
        filhosSelecionadosIds: selecionadosIds,
      });
      setMsgSelecaoAgendada(
        `Escolha salva: continua ${nomesLista(r.data?.mantidosNomes || resumoEscolha.mantidosNomes)} por R$ ${r.data?.valor ?? precoFamilia(qtdEscolhida, periodo)}${periodo === "anual" ? "/ano" : "/mês"}. Ninguém sai agora; a escolha só é aplicada se a primeira cobrança for aprovada.`,
      );
      setTimeout(() => window.location.reload(), 1600);
    } catch (err) {
      setErro(err?.message || "Não consegui salvar a escolha agora. A escolha anterior continua valendo; tente de novo em instantes.");
    } finally {
      pagandoRef.current = false;
      setCarregando(false);
    }
  };

  const verde = "#0F6E56";
  const verdeBg = "#E1F5EE";

  return (
    <div
      style={{
        background: c.card,
        border: "2px solid #5DCAA5",
        borderRadius: 16,
        padding: 20,
      }}
    >
      {/* Topo — preco + checks */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          marginBottom: 16,
        }}
      >
        <div>
          <p
            style={{
              fontSize: "0.65rem",
              color: c.textoSub,
              letterSpacing: 1,
              margin: "0 0 6px",
              textTransform: "uppercase",
            }}
          >
            {periodo === "anual" ? "Plano Anual" : "Plano Mensal"}
          </p>
          <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
            <span style={{ fontSize: "0.9rem", fontWeight: 700, color: verde }}>
              R$
            </span>
            <span
              style={{
                fontSize: "2.2rem",
                fontWeight: 900,
                color: verde,
                lineHeight: 1,
              }}
            >
              {precoFamilia(qtdEscolhida, periodo)}
            </span>
            <span style={{ fontSize: "0.9rem", fontWeight: 700, color: verde }}>
              {periodo === "anual" ? "/ano" : "/mês"}
            </span>
          </div>
          <p
            style={{
              fontSize: "0.72rem",
              color: c.textoSub,
              margin: "4px 0 0",
            }}
          >
            {periodo === "anual" ? `Equivale a R$ ${(precoFamilia(qtdEscolhida, "anual") / 12).toFixed(2).replace(".", ",")}/mês — 365 dias de acesso para ${rotuloFilhos(qtdEscolhida)}` : `30 dias de acesso para ${rotuloFilhos(qtdEscolhida)}`}
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            alignItems: "flex-end",
          }}
        >
          {["Cancele quando quiser", "Sem fidelidade", metodo === "pix" ? "Libera após o Pix" : pixVigenteAte ? "Sem cobrança duplicada" : "Libera após o cartão"].map(
            (t) => (
              <span
                key={t}
                style={{
                  fontSize: "0.68rem",
                  color: verde,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  fontWeight: 700,
                }}
              >
                ✓ {t}
              </span>
            ),
          )}
        </div>
      </div>

      {selecaoInicial.aplicavel && (
        <SelecaoFilhosPrimeiroPagamento
          c={c}
          filhosAtivos={filhosAtivos}
          selecionadosIds={selecionadosIds}
          onChange={(ids) => {
            setSelecionadosIds(ids);
            limparCheckoutGerado(true);
            setErro("");
            setMsgSelecaoAgendada("");
          }}
          periodo={periodo}
          confirmado={escolhaConfirmada}
          onConfirmar={setEscolhaConfirmada}
          disabled={carregando}
          modoAgendado={cartaoAgendado}
          primeiraCobrancaEm={primeiraCobrancaAgendada}
          selecaoPendente={selecaoPendente}
        />
      )}
      {avisoCheckoutAntigo && (
        <p role="alert" style={{ fontSize: "0.8rem", color: "#92400E", background: "#FFFBEB", border: "1px solid #F59E0B", borderRadius: 10, padding: "10px 12px", margin: "0 0 12px", lineHeight: 1.55, fontWeight: 700 }}>
          ⚠️ {avisoCheckoutAntigo}
        </p>
      )}
      {msgSelecaoAgendada && (
        <p role="status" style={{ fontSize: "0.82rem", color: "#085041", background: verdeBg, border: "1px solid #5DCAA5", borderRadius: 10, padding: "10px 12px", margin: "0 0 12px", lineHeight: 1.55, fontWeight: 800 }}>
          ✅ {msgSelecaoAgendada}
        </p>
      )}

      {/* Seletor período: mensal ou anual, preço da família */}
      {!cartaoAgendado && <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        {[
          { id: "mensal", label: `Mensal · R$ ${precoFamilia(qtdEscolhida, "mensal")}` },
          { id: "anual", label: `Anual · R$ ${precoFamilia(qtdEscolhida, "anual")}` },
        ].map((m) => (
          <button
            key={m.id}
            onClick={() => { setPeriodo(m.id); limparCheckoutGerado(true); setErro(""); }} disabled={carregando}
            style={{
              flex: 1, padding: "10px 8px", borderRadius: 10,
              border: `1.5px solid ${periodo === m.id ? "#5DCAA5" : c.borda}`,
              background: periodo === m.id ? verdeBg : "transparent",
              color: periodo === m.id ? "#085041" : c.textoSub,
              fontSize: "0.8rem", fontWeight: 700, cursor: "pointer",
              fontFamily: "'Nunito', sans-serif", transition: "all 0.2s",
            }}
          >
            {m.label}
          </button>
        ))}
      </div>}

      {/* Seletor metodo */}
      {!cartaoAgendado && <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[
          { id: "cartao", label: "💳 Cartão de crédito" },
          { id: "pix", label: "⚡ PIX" },
        ].map((m) => (
          <button
            key={m.id}
            disabled={carregando}
            onClick={() => {
              setMetodo(m.id);
              limparCheckoutGerado(true);
              setErro("");
            }}
            style={{
              flex: 1,
              padding: "10px 8px",
              borderRadius: 10,
              border: `1.5px solid ${metodo === m.id ? "#5DCAA5" : c.borda}`,
              background: metodo === m.id ? verdeBg : "transparent",
              color: metodo === m.id ? "#085041" : c.textoSub,
              fontSize: "0.8rem",
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
              transition: "all 0.2s",
            }}
          >
            {m.label}
          </button>
        ))}
      </div>}

      {/* PIX QR */}
      {pixData && (
        <div
          style={{
            textAlign: "center",
            marginBottom: 14,
            padding: 14,
            background: e ? "rgba(0,212,170,0.08)" : "#F0FFF8",
            borderRadius: 12,
            border: "1.5px solid #5DCAA5",
          }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              fontWeight: 800,
              color: verde,
              margin: "0 0 10px",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            {pixVencido ? "⚠️ Pix vencido — gere um novo código" : "⚡ Pix gerado — pague agora"}
          </p>
          {pixData.qrCodeBase64 && (
            <img
              src={`data:image/png;base64,${pixData.qrCodeBase64}`}
              alt="QR Code Pix"
              style={{
                width: 160,
                height: 160,
                borderRadius: 10,
                marginBottom: 10,
              }}
            />
          )}
          <p
            style={{
              fontSize: "0.78rem",
              color: c.textoSub,
              margin: "0 0 6px",
              lineHeight: 1.5,
            }}
          >
            {pixVencido
              ? "Este código venceu e não deve ser pago. Gere um novo código abaixo."
              : `Valor R$ ${pixData.valor ?? precoFamilia(qtdEscolhida, periodo)} · ${pixData.periodo === "anual" || periodo === "anual" ? "anual" : "mensal"} · ${rotuloFilhos(pixData.qtdFilhos || qtdEscolhida)}. Vence em ${Math.floor(pixRestanteSeg / 60)}:${String(pixRestanteSeg % 60).padStart(2, "0")}. Acesso liberado automaticamente após o pagamento.`}
          </p>
          <p
            style={{
              fontSize: "0.78rem",
              color: "#B45309",
              fontWeight: 700,
              margin: "0 0 10px",
              lineHeight: 1.5,
            }}
          >
            {periodo === "anual" ? "⚠️ PIX anual soma 365 dias ao período vigente, sem renovação automática." : "⚠️ PIX mensal soma 30 dias ao período vigente. Se renovar antes de vencer, os dias restantes são somados."}
            {pixData.mantidosNomes?.length ? ` Continua: ${nomesLista(pixData.mantidosNomes)}.` : ""}
            {pixData.naoMantidosNomes?.length ? ` Só depois da confirmação, ${nomesLista(pixData.naoMantidosNomes)} ficará guardado, fora do preço e sem acesso, com perfil e progresso preservados.` : ""}
          </p>
          {pixData.qrCode && (
            <p
              style={{
                fontSize: "0.68rem",
                color: c.textoSub,
                fontFamily: "monospace",
                wordBreak: "break-all",
                userSelect: "all",
                background: c.card,
                border: `1px solid ${c.borda}`,
                borderRadius: 8,
                padding: "8px",
                margin: "0 0 10px",
                lineHeight: 1.4,
              }}
            >
              {pixData.qrCode}
            </p>
          )}
          <button
            disabled={pixVencido}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(pixData.qrCode);
                setPixCopiado(true);
                setTimeout(() => setPixCopiado(false), 2500);
              } catch {
                setErro("Não consegui copiar o código Pix automaticamente. Segure o dedo sobre o código e copie manualmente, ou pague pelo QR Code.");
              }
            }}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: 10,
              border: "1.5px solid #5DCAA5",
              background: "transparent",
              color: verde,
              fontWeight: 800,
              fontSize: "0.82rem",
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            {pixVencido ? "Código vencido" : pixCopiado ? "✅ Copiado!" : "📋 Copiar código Pix"}
          </button>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button
              onClick={() => { setPixData(null); setPixCopiado(false); setErro(""); }}
              style={{ flex: 1, padding: "10px 6px", borderRadius: 10, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.8rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", lineHeight: 1.35 }}
            >
              Gerar um novo código
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{ flex: 1, padding: "10px 6px", borderRadius: 10, border: "none", background: verde, color: "#E1F5EE", fontWeight: 800, fontSize: "0.8rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", lineHeight: 1.35 }}
            >
              Já paguei — conferir liberação
            </button>
          </div>
          <p style={{ fontSize: "0.72rem", color: c.textoSub, margin: "8px 0 0", lineHeight: 1.5 }}>
            Se o código vencer ou você trocar de ideia, gere um novo. Depois de pagar, toque em conferir: o painel recarrega já com o acesso liberado.
          </p>
        </div>
      )}

      {!cartaoAgendado && metodo === "cartao" && !pixData && (
        <div style={{ marginBottom: 10 }}>
          <label htmlFor="email-mercado-pago" style={{ display: "block", fontSize: "0.8rem", fontWeight: 800, color: c.texto, marginBottom: 6 }}>
            E-mail da sua conta Mercado Pago
          </label>
          <input
            id="email-mercado-pago"
            type="email"
            inputMode="email"
            autoComplete="email"
            aria-invalid={!emailCartaoValidado.ok}
            placeholder="seu-email@exemplo.com"
            value={emailCartao}
            onChange={(ev) => {
              setEmailCartao(ev.target.value);
              setLinkCheckout("");
              setPrimeiraCobrancaEm("");
              setErro("");
            }}
            style={{
              width: "100%", padding: "10px 12px", borderRadius: 10,
              border: `1.5px solid ${erro && !emailCartaoValidado.ok ? "#DC2626" : c.borda}`,
              fontSize: "0.85rem", fontFamily: "'Nunito', sans-serif",
              boxSizing: "border-box", background: c.card, color: c.texto,
            }}
          />
          <p style={{ fontSize: "0.75rem", color: c.textoSub, margin: "6px 0 0", lineHeight: 1.5 }}>
            Use o mesmo e-mail da conta do Mercado Pago onde o cartão será cadastrado — pode ser diferente do seu login no EduPlay.
          </p>
        </div>
      )}
      {!cartaoAgendado && metodo === "pix" && !userPai?.email && !pixData && (
        <input
          type="email"
          inputMode="email"
          placeholder="seu-email@exemplo.com"
          value={emailManual}
          onChange={(ev) => setEmailManual(ev.target.value)}
          style={{
            width: "100%", padding: "10px 12px", borderRadius: 10,
            border: `1.5px solid ${erro && !emailFinal ? "#DC2626" : c.borda}`,
            marginBottom: 10, fontSize: "0.85rem",
            fontFamily: "'Nunito', sans-serif", boxSizing: "border-box",
            background: c.card, color: c.texto,
          }}
        />
      )}

      {retornoCartao && !erro && (
        <p style={{ fontSize: "0.8rem", color: "#085041", background: verdeBg, border: "1px solid #5DCAA5", borderRadius: 10, padding: "10px 12px", margin: "0 0 10px", lineHeight: 1.55, fontWeight: 700 }}>
          Você voltou do Mercado Pago. Se autorizou o cartão, a confirmação pode levar alguns instantes: recarregue esta página para conferir o plano. Se não concluiu, pode tentar de novo abaixo.
        </p>
      )}
      {erro && (
        <p
          style={{
            fontSize: "0.75rem",
            color: "#DC2626",
            background: "#FEF2F2",
            border: "1px solid #FCA5A5",
            borderRadius: 8,
            padding: "8px 10px",
            margin: "0 0 10px",
            lineHeight: 1.5,
          }}
        >
          ⚠️ {erro}
        </p>
      )}

      {!cartaoAgendado && metodo === "cartao" && pixVigenteAte && (
        <p style={{ fontSize: "0.8rem", color: "#085041", background: verdeBg, border: "1px solid #5DCAA5", borderRadius: 10, padding: "10px 12px", margin: "0 0 10px", lineHeight: 1.55, fontWeight: 700 }}>
          Primeira cobrança no cartão: {pixVigenteAte.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}, quando o Pix acabar. Você não paga duas vezes pelo mesmo período.
        </p>
      )}

      {primeiraCobrancaEm && (
        <p style={{ fontSize: "0.8rem", color: "#085041", background: verdeBg, border: "1px solid #5DCAA5", borderRadius: 10, padding: "10px 12px", margin: "0 0 10px", lineHeight: 1.55, fontWeight: 700 }}>
          Checkout do cartão criado para {nomesLista(resumoEscolha.mantidosNomes)} — R$ {precoFamilia(qtdEscolhida, periodo)}/{periodo === "anual" ? "ano" : "mês"}. A primeira cobrança está agendada para {new Date(primeiraCobrancaEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}, quando terminar o período atual (teste grátis, Pix ou período já pago).
          {resumoEscolha.naoMantidos.length > 0 ? ` Autorizar o cartão não guarda ninguém agora: ${nomesLista(resumoEscolha.naoMantidosNomes)} só sairá do plano se a primeira cobrança for aprovada, e você pode mudar a escolha em Assinar até lá.` : ""}
        </p>
      )}

      {linkCheckout && (
        <a
          href={linkCheckout}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: "block", textAlign: "center", padding: "13px", borderRadius: 30, background: verde, color: "#E1F5EE", fontWeight: 900, fontSize: "0.92rem", textDecoration: "none", marginBottom: 10, fontFamily: "'Nunito', sans-serif" }}
        >
          🚀 Abrir página de pagamento — {nomesLista(resumoEscolha.mantidosNomes)} · R$ {precoFamilia(qtdEscolhida, periodo)}/{periodo === "anual" ? "ano" : "mês"}
        </a>
      )}

      {/* Botao CTA */}
      {cartaoAgendado ? (
        <button
          onClick={salvarSelecaoAgendada}
          disabled={carregando}
          style={{
            width: "100%", padding: "14px", borderRadius: 30, border: "none",
            background: carregando ? c.borda : verde, color: "#E1F5EE",
            fontSize: "0.95rem", fontWeight: 900,
            cursor: carregando ? "not-allowed" : "pointer",
            fontFamily: "'Nunito', sans-serif", letterSpacing: 0.5,
            boxSizing: "border-box", whiteSpace: "normal", lineHeight: 1.35,
          }}
        >
          {carregando ? "Salvando escolha..." : `Salvar escolha — R$ ${precoFamilia(qtdEscolhida, periodo)}/${periodo === "anual" ? "ano" : "mês"}`}
        </button>
      ) : (
      <button
        onClick={pagar}
        disabled={carregando || !!pixData}
        style={{
          width: "100%",
          padding: "14px",
          borderRadius: 30,
          border: "none",
          background: carregando ? c.borda : verde,
          color: "#E1F5EE",
          fontSize: "0.95rem",
          fontWeight: 900,
          cursor: carregando || !!pixData ? "not-allowed" : "pointer",
          fontFamily: "'Nunito', sans-serif",
          letterSpacing: 0.5,
        }}
      >
        {carregando
          ? "Aguarde..."
          : metodo === "pix"
            ? `⚡ Gerar QR Code Pix — R$ ${precoFamilia(qtdEscolhida, periodo)}`
            : pixVigenteAte
              ? "💳 Cadastrar cartão no Mercado Pago"
              : `🚀 Assinar — R$ ${precoFamilia(qtdEscolhida, periodo)}/${periodo === "anual" ? "ano" : "mês"}`}
      </button>
      )}

      <p
        style={{
          fontSize: "0.68rem",
          color: c.textoSub,
          textAlign: "center",
          margin: "10px 0 0",
        }}
      >
        {cartaoAgendado
          ? "Você pode mudar esta escolha até a primeira cobrança ser aprovada."
          : "🔒 Pagamento seguro via Mercado Pago"}
      </p>
    </div>
  );
}

// Sincroniza o teste grátis com o servidor levando a marca deste
// aparelho (trava por e-mail + aparelho: quem já usou os 5 dias não
// ganha outro teste). Se o servidor confirmar que o teste começou,
// a marca local fica gravada neste aparelho.
async function sincronizarTrialComAparelho() {
  const marca = await obterMarcaAparelho().catch(() => null);
  const res = await httpsCallable(functions, "sincronizarTrialResponsavel")({
    aparelhoId: marca?.id || null,
    aparelhoTesteUsadoEm: marca?.testeUsadoEm || null,
  });
  if (res.data?.trialInicio) {
    await marcarTesteUsadoNoAparelho(res.data.trialInicio).catch(() => {});
  }
  return res.data;
}

export default function PaisPage({ userPai, timer }) {
  const navigate = useNavigate();
  const [avisoPagamento, setAvisoPagamento] = useState("");
  const [avisoPreco, setAvisoPreco] = useState("");
  const [reativandoFilhoId, setReativandoFilhoId] = useState("");
  const [erroReativarFilho, setErroReativarFilho] = useState("");
  // Excluir filho: discreto e com obstáculos (questionário, nome
  // digitado, confirmação) — decisão Thiago 30/12/2026.
  const [excluirFilhoId, setExcluirFilhoId] = useState("");
  const [excluirEtapaFreio, setExcluirEtapaFreio] = useState(false);
  const [excluirMotivo, setExcluirMotivo] = useState("");
  const [excluirMotivoTexto, setExcluirMotivoTexto] = useState("");
  const [excluirNomeDigitado, setExcluirNomeDigitado] = useState("");
  const [excluirEntendeu, setExcluirEntendeu] = useState(false);
  const [excluindoFilho, setExcluindoFilho] = useState(false);
  const [erroExcluirFilho, setErroExcluirFilho] = useState("");
  // Editar nome/série (pagante): corrige erro sem excluir o perfil.
  const [editarFilhoId, setEditarFilhoId] = useState("");
  const [editarNome, setEditarNome] = useState("");
  const [editarSerie, setEditarSerie] = useState("6ano");
  const [salvandoEdicaoFilho, setSalvandoEdicaoFilho] = useState(false);
  const [erroEditarFilho, setErroEditarFilho] = useState("");
  // Estado do teste grátis confirmado pelo servidor (e-mail/aparelho),
  // para o aviso do cadastro não prometer teste a quem já usou.
  const [trialServidor, setTrialServidor] = useState({ conhecido: false, inicio: null, jaUsado: false });
  const [estadoEscolhaServidor, setEstadoEscolhaServidor] = useState({
    conhecido: false, primeiroPagamentoEm: null, selecaoPendente: null,
    assinaturaFamilia: null,
  });
  const registrarTrialServidor = (dados) => {
    if (!dados || typeof dados !== "object") return;
    setTrialServidor({
      conhecido: true,
      inicio: dados.trialInicio || null,
      jaUsado: dados.trialJaUsado === true,
    });
    if ("primeiroPagamentoEm" in dados || "selecaoPrimeiroPagamentoPendente" in dados ||
        "assinaturaFamilia" in dados) {
      setEstadoEscolhaServidor((atual) => ({
        conhecido: true,
        primeiroPagamentoEm: dados.primeiroPagamentoEm || null,
        selecaoPendente: dados.selecaoPrimeiroPagamentoPendente || null,
        assinaturaFamilia: dados.assinaturaFamilia || atual.assinaturaFamilia || null,
      }));
    }
  };
  const [msgEditarFilho, setMsgEditarFilho] = useState("");
  // Ao abrir o painel: trial do responsável sincronizado/espelhado e PIN
  // antigo migrado para fora do documento da criança (silencioso).
  useEffect(() => {
    sincronizarTrialComAparelho()
      .then((dados) => {
        registrarTrialServidor(dados);
        if (dados?.avisoPreco) setAvisoPreco(dados.avisoPreco);
      })
      .catch(() => {});
    httpsCallable(functions, "migrarPinParental")({}).catch(() => {});
  }, []);
  const { tema, alternarTema } = useTema();
  const e = tema === "escuro";

  const [etapa, setEtapa] = useState("verificando");
  const [erroAbertura, setErroAbertura] = useState("");
  const [tentativaAbertura, setTentativaAbertura] = useState(0);
  const [filho, setFilho] = useState(null);
  const [filhos, setFilhos] = useState([]);
  const filhosAtivos = filhos.filter((f) => f.status !== "inativo");
  const qtdFilhosAtivos = Math.max(1, filhosAtivos.length);
  const [filhosCadastro, setFilhosCadastro] = useState([{ nome: "", serie: "6ano" }]);
  const [codigosGerados, setCodigosGerados] = useState([]);
  const [diagMsg, setDiagMsg] = useState("");
  const [diagCarregando, setDiagCarregando] = useState(false);
  const [diagGabaritoAberto, setDiagGabaritoAberto] = useState(false);
  const [diasTrial, setDiasTrial] = useState(null);
  const [trialCarregado, setTrialCarregado] = useState(false);
  const [autoMissoes, setAutoMissoes] = useState(false);
  const [pixDiasRestantes, setPixDiasRestantes] = useState(null);
  const [pixExpirado, setPixExpirado] = useState(false);
  const [frasesIdx, setFrasesIdx] = useState(0);
  const FRASES_ASSINAR = [
    {
      t: "Missões de estudo no celular, ",
      accent: "nos dias de aula",
      end: " — leitura, quiz, atividade e explicação com as próprias palavras.",
    },
    {
      t: "Reforço nas matérias da escola, ",
      accent: `a partir de ${precoTexto(qtdFilhosAtivos)} para ${rotuloFilhos(qtdFilhosAtivos)}.`,
      end: "",
    },
    {
      t: "Você acompanha pelo resumo ",
      accent: "o que foi estudado, onde foi bem e onde precisa de atenção.",
      end: "",
    },
    {
      t: "Você sabe o que seu filho estudou hoje? ",
      accent: "O resumo do dia mostra.",
      end: "",
    },
    {
      t: "Um assistente para tirar dúvidas ",
      accent: "sobre rotina e estudos",
      end: ", direto no painel.",
    },
    {
      t: "Estudar um pouco por dia de aula ",
      accent: "ajuda a criar o hábito.",
      end: "",
    },
    {
      t: "Garantia de 30 dias, ",
      accent: "nas condições dos Termos de Uso.",
      end: "",
    },
  ];
  const [missoesPorDisc, setMissoesPorDisc] = useState({});
  // Todas as missões geradas, sem filtro de série/bimestre: é a fonte
  // única das contagens (Visão, Família, Relatório, compartilhar).
  // A aba Missões filtra série/bimestre na exibição, da mesma lista.
  const [missoesTodas, setMissoesTodas] = useState([]);
  const [missoesHoje, setMissoesHoje] = useState(0);
  const [pendentes, setPendentes] = useState(0);
  const [limiteMissoes, setLimiteMissoes] = useState(MAX_MISSOES_DIA_DEFAULT);
  const [sessoesQuiz, setSessoesQuiz] = useState([]);
  const [progresso, setProgresso] = useState(null);
  const [mensagemIA, setMensagemIA] = useState("");
  const [carregandoMsg, setCarregandoMsg] = useState(false);
  const [nivelDesempenho, setNivelDesempenho] = useState("sem_dados");
  const [aceitouECA, setAceitouECA] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [mostrarECA, setMostrarECA] = useState(false);
  const [salvandoECA, setSalvandoECA] = useState(false);
  const [erroECA, setErroECA] = useState("");
  const [salvandoFilho, setSalvandoFilho] = useState(false);
  const [erroFilho, setErroFilho] = useState("");
  const [codigoCopiado, setCodigoCopiado] = useState(false);
  const [linkCopiado, setLinkCopiado] = useState(false);
  const [msgAcesso, setMsgAcesso] = useState("");
  // Prévia do compartilhamento pai→pai: o clique sempre mostra algo
  // (conferência em produção 28/12/2026: botão sem retorno visível
  // quando o navegador bloqueava a janela do WhatsApp aberta depois
  // de uma espera assíncrona). Nada é enviado sem novo toque.
  const [previaCompartilhar, setPreviaCompartilhar] = useState("");
  const [msgCompartilhar, setMsgCompartilhar] = useState("");
  const [compartilhando, setCompartilhando] = useState(false);
  const [acessoRenovado, setAcessoRenovado] = useState(false);
  const [avatarFilho, setAvatarFilho] = useState("🧑‍🚀");
  const [mostrarAvatares, setMostrarAvatares] = useState(false);
  const [fotoFilhoUrl, setFotoFilhoUrl] = useState(null);
  const [enviandoFotoFilho, setEnviandoFotoFilho] = useState(false);
  const [msgFotoFilho, setMsgFotoFilho] = useState("");
  // Férias opcionais por criança: padrão descansar; o responsável pode
  // ligar "continuar missões nas férias" (criancas.feriasContinuarMissoes).
  const [feriasContinuar, setFeriasContinuar] = useState(false);
  const [salvandoFerias, setSalvandoFerias] = useState(false);
  const [msgFerias, setMsgFerias] = useState("");
  const [bloqueioAtivo, setBloqueioAtivo] = useState(false);
  const [pinNovo, setPinNovo] = useState("");
  const [pinConfirmar, setPinConfirmar] = useState("");
  const [msgBloqueio, setMsgBloqueio] = useState("");
  const [salvandoBloqueio, setSalvandoBloqueio] = useState(false);

  // A seção pode vir no endereço (?secao=relatorio): é para onde o
  // clique na notificação push leva o responsável direto.
  const [secao, setSecao] = useState(() => {
    const pedida = new URLSearchParams(window.location.search).get("secao");
    return ["visao", "missoes", "relatorio", "orientacao", "config", "assinar"].includes(pedida)
      ? pedida
      : "visao";
  });
  const [metodoAssinatura, setMetodoAssinatura] = useState(() =>
    String(new URLSearchParams(window.location.search).get("metodo") || "").toLowerCase() === "pix"
      ? "pix" : "cartao");
  const [metodoAssinaturaNonce, setMetodoAssinaturaNonce] = useState(0);
  const abrirAssinarComMetodo = (metodo) => {
    setMetodoAssinatura(metodo);
    setMetodoAssinaturaNonce((n) => n + 1);
    setSecao("assinar");
  };
  // Conta pendente: trial encerrado, sem plano pago e sem cartão
  // agendado. Sem plano não há serviço no painel (avaliação
  // diagnóstica, missões, relatório, orientação, resumos): ficam o
  // status da conta, as mensagens do EduPlay e o caminho para
  // adquirir um plano. Config também some: sem plano, nada do serviço.
  const contaPendente = trialCarregado && (diasTrial ?? 0) === 0 &&
    !filhos.some((f) => { const p = planoAtivoCliente(f); return p.ativo || p.cartaoAgendado; });
  // Cancelar/reembolsar só existe para quem tem plano pago ativo ou
  // cartão agendado. Conta pendente e trial sem plano não veem a
  // opção: não há plano para cancelar nem pagamento para devolver.
  const dentroJanelaGarantia = filhos.some((f) => {
    const pp = f.primeiroPagamentoEm?.toDate ? f.primeiroPagamentoEm.toDate()
      : f.primeiroPagamentoEm ? new Date(f.primeiroPagamentoEm) : null;
    return pp && Date.now() <= pp.getTime() + 37 * 86400000;
  });
  const familiaTemPlanoParaCancelar = dentroJanelaGarantia || filhos.some((f) => {
    const p = planoAtivoCliente(f);
    return p.ativo || p.cartaoAgendado;
  });
  const primeiroPagamentoConhecido = estadoEscolhaServidor.primeiroPagamentoEm ||
    filhos.find((f) => f.primeiroPagamentoEm)?.primeiroPagamentoEm || null;
  const filhoCartaoAgendado = filhosAtivos.find((f) => planoAtivoCliente(f).cartaoAgendado);
  const cartaoAgendadoFamilia = !!filhoCartaoAgendado;
  const periodoCartaoAgendado = filhoCartaoAgendado?.assinaturaCartaoPeriodo ||
    filhoCartaoAgendado?.planoPeriodo || "mensal";
  const primeiraCobrancaAgendada = filhoCartaoAgendado
    ? planoAtivoCliente(filhoCartaoAgendado).primeiraCobrancaEm : null;
  const familiaPaganteCliente = filhosAtivos.some((f) => planoAtivoCliente(f).ativo);
  const perfisGuardados = filhos.filter((f) =>
    f.status === "inativo" && f.inativadoMotivo === "escolha_primeiro_pagamento");
  useEffect(() => {
    if (contaPendente && ["missoes", "relatorio", "orientacao", "config"].includes(secao)) {
      setSecao("assinar");
    }
  }, [contaPendente, secao]);
  // Abriu o painel: para as repetições do aviso push (máx. 3 no ciclo).
  useEffect(() => {
    if (!userPai?.uid) return;
    (async () => {
      try {
        const [{ salvarResponsavel }, { serverTimestamp }] = await Promise.all([
          import("../services/db"), import("firebase/firestore"),
        ]);
        await salvarResponsavel(userPai.uid, {
          ultimoAcessoPainelEm: serverTimestamp(), pushLembrar: null,
        });
      } catch (_) { /* sem rede, o servidor confere a abertura depois */ }
    })();
  }, [userPai?.uid]);

  // Mensagem com o painel aberto: instala o ouvinte de primeiro plano
  // em qualquer seção (não só em Config), se a chavinha estiver ligada
  // e este aparelho registrado. Não pede permissão.
  useEffect(() => {
    if (!userPai?.uid) return;
    import("../services/push")
      .then((push) => push.prepararRecebimentoPush(userPai.uid))
      .catch(() => {});
  }, [userPai?.uid]);

  const [verDetalhesFilho, setVerDetalhesFilho] = useState(false);
  const [missoesExpandidas, setMissoesExpandidas] = useState({});
  const [config, setConfig] = useState({
    serie: localStorage.getItem("eduplay_config_serie") || "6ano",
    // Bimestre: escolha do responsável (criancas.bimestreManual) prevalece;
    // sem escolha, automático pela data. bimestreManual null = automático.
    bimestre: bimestreAtualSP(),
    bimestreManual: null,
    serieManual: null,
    tempoEstudo: 45,
  });
  const [gerando, setGerando] = useState(null);
  const gerandoRef = useRef(null);
  const [mensagem, setMensagem] = useState(null);
  const [popupPausa, setPopupPausa] = useState(false);
  const [fraseLoading, setFraseLoading] = useState(0);
  const [premio, setPremio] = useState("");
  const [premioImagemUrl, setPremioImagemUrl] = useState(null);
  const [premioEditando, setPremioEditando] = useState(false);
  const [msgPremio, setMsgPremio] = useState("");
  const [confirmarExcluirPremio, setConfirmarExcluirPremio] = useState(false);
  const [msgConfig, setMsgConfig] = useState("");
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [mostrarPreviewPremio, setMostrarPreviewPremio] = useState(false);
  const [perguntasIA, setPerguntasIA] = useState([]);

  // ── Estados para excluir conta ──
  const [mostrarModalExcluir, setMostrarModalExcluir] = useState(false);
  const [desativando, setDesativando] = useState(false);
  const [erroDesativar, setErroDesativar] = useState("");

  // Regra: só gera missão nova enquanto as pendentes (não concluídas com >= 60%)
  // forem menos que a quantidade escolhida — e nunca acima do limite diário.
  const limiteDiarioAtingido = missoesHoje >= limiteMissoes;
  const pendentesAtingido = pendentes >= limiteMissoes;
  const limiteAtingido = limiteDiarioAtingido || pendentesAtingido;

  const c = {
    bg: e ? "#0F1923" : "#F0F7FF",
    card: e ? "#1A2B3C" : "#FFFFFF",
    card2: e ? "#0D1820" : "#F8FBFF",
    texto: e ? "#E8F4F8" : "#1A2B3C",
    textoSub: e ? "#9FB8C6" : "#4F6B7A",
    borda: e ? "#2A4356" : "#D7E5F0",
    accent: e ? "#00D4AA" : "#0A7C66",
    azul: "#3B82F6",
  };

  const gerarMensagemIA = async (crianca, sessoes, prog) => {
    setCarregandoMsg(true);
    try {
      const ultimaSessao = sessoes?.[0];
      const percentual = ultimaSessao?.percentual ?? null;
      let nivel = "sem_dados";
      if (percentual !== null) {
        if (percentual >= 70) nivel = "otimo";
        else if (percentual >= 40) nivel = "bom";
        else nivel = "ruim";
      }
      setNivelDesempenho(nivel);
      const fn = httpsCallable(functions, "gerarMensagemMotivacional");
      const res = await fn({
        nomeFilho: crianca.nome,
        serie: SERIES.find((s) => s.id === serieEfetiva(crianca))?.label || "6º ano",
        totalMissoes: prog?.missoesFeitas || 0,
        ultimoPercentual: percentual,
        diasAtivos: totalDiasAtivosProgresso(prog),
        tituloMissao: ultimaSessao?.tituloMissao || "",
        topicos: ultimaSessao?.topicos || [],
      });
      if (res.data?.ok) {
        setMensagemIA(res.data.mensagem);
        if (res.data.perguntas?.length > 0) setPerguntasIA(res.data.perguntas);
      }
    } catch (err) {
      console.warn("Mensagem IA indisponível:", err);
      setMensagemIA(
        "Acompanhe o desenvolvimento do seu filho e converse com ele sobre o que aprendeu hoje.",
      );
    } finally {
      setCarregandoMsg(false);
    }
  };

  useEffect(() => {
    if (!userPai) return;
    const iniciar = async () => {
      try {
        let resp = await getResponsavel(userPai.uid);
        if (!resp && userPai.email) {
          const respAntigo = await getResponsavelPorEmail(userPai.email);
          if (respAntigo && respAntigo.id !== userPai.uid) {
            try {
              await migrarResponsavel();
              resp = await getResponsavel(userPai.uid);
            } catch (err) {
              // Não cai em cadastro duplicado: mostra o erro e para aqui
              console.error("Erro ao migrar responsável:", err);
              setErroAbertura(
                "Encontramos seu cadastro anterior, mas a migração para esta conta falhou. " +
                "Não crie um cadastro novo — tente de novo ou fale com contato@olloapp.com.br.",
              );
              setEtapa("erro");
              return;
            }
          }
        }
        if (!resp) {
          setEtapa("eca");
          return;
        }

        // ── Reativação automática se conta estava inativa ──
        if (resp.status === "inativo") {
          const todas = await getCriancasPorPai(userPai.uid);
          const restaurar = todas
            .filter((f) => f.desativadoComConta === true &&
              f.inativadoMotivo !== "escolha_primeiro_pagamento")
            .map((f) => f.id);
          await reativarConta(userPai.uid, restaurar);
          resp = await getResponsavel(userPai.uid);
        }

        const todasCriancas = await getCriancasPorPai(userPai.uid);
        if (!todasCriancas.length) {
          setEtapa("cadastro");
          return;
        }
        setFilhos(todasCriancas);
        setAvisoPagamento(resp.alertaPagamento ||
          todasCriancas.find((f) => f.alertaPagamento)?.alertaPagamento || "");
        const selecionadoId = localStorage.getItem("eduplay_filho_selecionado");
        const crianca = todasCriancas.find((f) => f.id === selecionadoId && f.status !== "inativo") || filhosAtivosDe(todasCriancas)[0] || todasCriancas[0];
        setFilho(crianca);
        setBloqueioAtivo(crianca.bloqueioTempoAtivo === true);
        const planoFilho = planoAtivoCliente(crianca);
        if (planoFilho.tipo === "pix") setPixDiasRestantes(planoFilho.diasRestantes);
        else if (crianca.pixDiasRestantes !== undefined)
          setPixDiasRestantes(crianca.pixDiasRestantes);
        if (crianca.plano === "pix_expirado") setPixExpirado(true);
        if (crianca.avatar) setAvatarFilho(crianca.avatar);
        setFotoFilhoUrl(typeof crianca.fotoUrl === "string" ? crianca.fotoUrl : null);
        setFeriasContinuar(crianca.feriasContinuarMissoes === true);
        if (resp.premio) setPremio(resp.premio);
        if (resp.premioImagemUrl) setPremioImagemUrl(resp.premioImagemUrl);
        // Configurações por filho: vale o que está no documento dele;
        // sem valor próprio (família antiga), herda o da família.
        if (crianca.limiteMissoes || resp.limiteMissoes)
          setLimiteMissoes(crianca.limiteMissoes || resp.limiteMissoes);
        if (crianca.tempoEstudoMin || resp.tempoEstudo)
          setConfig((prev) => ({ ...prev, tempoEstudo: crianca.tempoEstudoMin || resp.tempoEstudo }));
        setAutoMissoes(
          crianca.autoMissoes !== undefined ? crianca.autoMissoes === true : resp.autoMissoes === true,
        );
        // Espelha o modo no doc da criança (a tela dela não lê o doc do
        // responsável) só na migração: filho sem valor próprio herda o
        // da família uma vez; depois, cada filho tem o seu.
        if (crianca.id && crianca.autoMissoes === undefined && resp.autoMissoes !== undefined) {
          try {
            const { db } = await import("../services/firebaseDb");
            const { doc, setDoc } = await import("firebase/firestore");
            await setDoc(
              doc(db, "criancas", crianca.id),
              { autoMissoes: resp.autoMissoes === true },
              { merge: true },
            );
          } catch (_) {}
        }
        if (resp.premioImagemUrl) setPremioImagemUrl(resp.premioImagemUrl);
        setConfig((prev) => ({
          ...prev,
          // A série da criança manda (é a que a geração usa); a escolha
          // no painel grava nela. Bimestre idem: manual ou automático.
          // Automático vira em 01/01 (6º/2026 -> 7º/2027); escolha
          // manual do responsável prevalece até ele voltar ao automático.
          serie: serieEfetiva(crianca),
          serieManual: serieManualValida(crianca.serieManual),
          bimestre: bimestreEfetivo(crianca.bimestreManual),
          bimestreManual: crianca.bimestreManual || null,
        }));
        const seriePromovida = serieAutomatica(crianca);
        if (crianca.id && !serieManualValida(crianca.serieManual) &&
            (seriePromovida !== crianca.serie || crianca.serieAno !== anoLetivoAtual())) {
          try {
            const { db } = await import("../services/firebaseDb");
            const { doc, setDoc } = await import("firebase/firestore");
            await setDoc(doc(db, "criancas", crianca.id),
              { serie: seriePromovida, serieAno: anoLetivoAtual() }, { merge: true });
            crianca.serie = seriePromovida;
            crianca.serieAno = anoLetivoAtual();
          } catch (_) { /* a tela já mostra a série certa; grava na próxima abertura */ }
        }
        const [missoes, qtdHoje] = await Promise.all([
          getTodasMissoes(crianca.id),
          contarMissoesHoje(crianca.id),
        ]);
        setMissoesPorDisc(missoes);
        setMissoesTodas(listaMissoes(missoes));
        setMissoesHoje(qtdHoje);
        let sessoes = [];
        let prog = null;
        try {
          sessoes = await getMissoesConcluidas(crianca.id);
          setSessoesQuiz(sessoes);
        } catch (err) {
          console.warn("Sessões quiz:", err);
        }
        try {
          prog = await getProgresso(crianca.id);
          setProgresso(prog);
        } catch (err) {
          console.warn("Progresso:", err);
        }
        // Verifica trial
        try {
          const trial = await verificarTrial(crianca.id);
          setDiasTrial(trial.trial ? trial.diasRestantes : null);
          setTrialCarregado(true);
          if (trial.tipoPlano === "pix" && trial.diasPlanoRestantes != null)
            setPixDiasRestantes(trial.diasPlanoRestantes);
        } catch (_) { setTrialCarregado(true); }

        setEtapa("painel");
        gerarMensagemIA(crianca, sessoes, {
          ...(prog || {}),
          missoesFeitas: contarMissoes(missoes).concluidas,
        });
        // Listener tempo real para sessoes de quiz
        const {
          collection: col,
          query: qry,
          where: whr,
          orderBy: oby,
          onSnapshot: ons,
        } = await import("firebase/firestore");
        const { db: dbFs } = await import("../services/firebaseDb");
        const qSessoes = qry(
          col(dbFs, "quizSessions"),
          whr("codigoAcesso", "==", crianca.id),
          oby("criadoEm", "desc"),
        );
        ons(qSessoes, (snap) => {
          const novas = snap.docs.map((d) => {
            const dt = d.data();
            const obj = { id: d.id };
            Object.keys(dt).forEach((k) => {
              obj[k] = dt[k]?.toDate ? dt[k].toDate().toISOString() : dt[k];
            });
            return obj;
          });
          setSessoesQuiz(novas);
        });

        // Listener tempo real para missoes — atualiza painel quando pai gera nova missao
        const qMissoes = qry(
          col(dbFs, "missoes", crianca.id, "geradas"),
          oby("criadoEm", "desc"),
        );
        ons(qMissoes, (snap) => {
          const todas = snap.docs.map((d) => {
            const dt = d.data();
            const obj = { id: d.id };
            Object.keys(dt).forEach((k) => {
              obj[k] = dt[k]?.toDate ? dt[k].toDate().toISOString() : dt[k];
            });
            return obj;
          });
          const porDisc = {};
          todas.forEach((m) => {
            if (!porDisc[m.disciplina]) porDisc[m.disciplina] = [];
            porDisc[m.disciplina].push(m);
          });
          setMissoesPorDisc(porDisc);
          setMissoesTodas(todas);
          const hoje = new Date().toLocaleDateString("pt-BR");
          const qtdHoje = todas.filter((m) => {
            if (!m.criadoEm) return false;
            const data = new Date(m.criadoEm).toLocaleDateString("pt-BR");
            return data === hoje;
          }).length;
          setMissoesHoje(qtdHoje);
          setPendentes(todas.filter((m) => !m.feita).length);
        });
      } catch (err) {
        // Erro de leitura NÃO é cadastro novo: cair no aceite faria um
        // responsável antigo aceitar de novo e gravar plano trial por
        // cima da conta dele. Tela de erro separada, com tentar de novo.
        console.error("Erro ao iniciar PaisPage:", err);
        setErroAbertura("Não consegui abrir seu painel agora. Seu cadastro e os dados do seu filho continuam guardados — nada foi apagado nem alterado. Confira a conexão e tente de novo.");
        setEtapa("erro");
      }
    };
    iniciar();
  }, [userPai, tentativaAbertura]);

  useEffect(() => {
    if (!filho?.id) return;
    getTodasMissoes(filho.id).then((missoes) => {
      setMissoesPorDisc(missoes);
      setMissoesTodas(listaMissoes(missoes));
    });
    contarMissoesHoje(filho.id).then(setMissoesHoje);
  }, [filho?.id, config.serie, config.bimestre]);

  useEffect(() => {
    if (!gerando) return;
    const iv = setInterval(
      () => setFraseLoading((f) => (f + 1) % FRASES_LOADING.length),
      3000,
    );
    return () => clearInterval(iv);
  }, [gerando]);

  useEffect(() => {
    if (secao !== "assinar") return;
    const t = setInterval(() => setFrasesIdx((i) => (i + 1) % 7), 4000);
    return () => clearInterval(t);
  }, [secao]);

  // ── Bloqueio por tempo + PIN parental ──
  // O limite (tempoEstudo) fica no responsável e é espelhado no documento
  // da criança (tempoEstudoMin), que é o que o aparelho dela consegue ler.
  // Ativar exige PIN definido: sem PIN padrão. Só o hash é gravado.
  const handleSalvarBloqueio = async (ativar) => {
    if (!filho?.id) return;
    setMsgBloqueio("");
    const querTrocarPin = pinNovo !== "" || pinConfirmar !== "";
    if (ativar && !filho.pinParentalHash && !filho.pinDefinido && !querTrocarPin) {
      setMsgBloqueio("Defina um PIN de 4 números para ativar o bloqueio.");
      return;
    }
    if (querTrocarPin) {
      if (!pinValido(pinNovo)) {
        setMsgBloqueio("PIN inválido: use 4 números, sem sequência (1234) nem repetidos (1111).");
        return;
      }
      if (pinNovo !== pinConfirmar) {
        setMsgBloqueio("Os PINs não conferem. Digite de novo.");
        return;
      }
    }
    setSalvandoBloqueio(true);
    try {
      const dados = {
        bloqueioTempoAtivo: ativar,
        tempoEstudoMin: config.tempoEstudo,
      };
      await atualizarCrianca(filho.id, dados);
      // PIN vai para o servidor (hash fora do documento da criança).
      if (querTrocarPin) {
        const definirPin = httpsCallable(functions, "definirPinParental");
        await definirPin({ codigoAcesso: filho.id, pin: pinNovo });
        dados.pinDefinido = true;
        delete dados.pinParentalHash;
      }
      setFilho((f) => ({ ...f, ...dados }));
      setBloqueioAtivo(ativar);
      setPinNovo("");
      setPinConfirmar("");
      setMsgBloqueio(
        ativar
          ? `Bloqueio ativado: ${config.tempoEstudo} min por dia. Ao atingir, pede o PIN.`
          : "Bloqueio por tempo desativado.",
      );
    } catch (err) {
      setMsgBloqueio("Erro ao salvar. Tente novamente.");
    } finally {
      setSalvandoBloqueio(false);
    }
  };

  const handleAceitarECA = async () => {
    if (!aceitouECA || !aceitouTermos) {
      setErroECA("Você precisa aceitar os dois termos para continuar.");
      return;
    }
    setSalvandoECA(true);
    setErroECA("");
    try {
      const emailHash = await gerarHash(userPai.email);
      const ipHash = await gerarHash(userPai.uid + Date.now());
      await salvarResponsavel(userPai.uid, {
        email: userPai.email,
        nomeResponsavel: userPai.displayName || userPai.email,
        photoURL: userPai.photoURL || "",
        aceitouTermos: true,
        aceitouECA: true,
        plano: "trial",
        status: "ativo",
      });
      await registrarConsentimentoECA(userPai.uid, {
        userId: userPai.uid,
        emailHash,
        ipHash,
        aceitouECA: true,
        versaoTermos: VERSAO_TERMOS,
      });
      setEtapa("cadastro");
    } catch (err) {
      setErroECA("Erro ao salvar. Tente novamente.");
    } finally {
      setSalvandoECA(false);
    }
  };

  const handleCadastrarFilho = async () => {
    const lista = filhosCadastro.map((f) => ({ nome: f.nome.trim(), serie: f.serie }));
    if (lista.some((f) => !f.nome)) {
      setErroFilho("Digite o nome de cada filho.");
      return;
    }
    if (qtdFilhosAtivosDe(filhos) + lista.length > 3) {
      setErroFilho("O plano família cobre até 3 filhos neste cadastro.");
      return;
    }
    setSalvandoFilho(true);
    setErroFilho("");
    try {
      const novos = [];
      for (const item of lista) {
        const codigo = gerarCodigo(item.nome);
        const dados = {
          parentId: userPai.uid,
          nome: item.nome,
          avatar: "🧑‍🚀",
          serie: item.serie,
          serieAno: anoLetivoAtual(),
          serieManual: null,
          bimestreManual: null,
          consentimentoECA: true,
          status: "ativo",
        };
        await criarCrianca(codigo, dados);
        novos.push({ id: codigo, ...dados });
      }
      // Trial é do responsável (e do e-mail dele): espelha o início já
      // existente nas crianças novas, para não ganharem 5 dias novos.
      // Aguarda a sincronização para a criança já nascer com o relógio
      // certo — inclusive quem já usou o teste com este e-mail.
      const sincronizacao = await sincronizarTrialComAparelho().catch(() => null);
      registrarTrialServidor(sincronizacao);
      if (sincronizacao?.avisoPreco) setAvisoPreco(sincronizacao.avisoPreco);
      setFilhos((prev) => [...prev, ...novos]);
      setFilho(novos[0]);
      setCodigosGerados(novos);
      setConfig((prev) => ({ ...prev, serie: novos[0].serie, serieManual: null, bimestre: bimestreAtualSP(), bimestreManual: null }));
      setEtapa("codigo");
    } catch (err) {
      setErroFilho("Erro ao salvar. Tente novamente.");
    } finally {
      setSalvandoFilho(false);
    }
  };

  // ── Diagnóstico opcional (escolha do pai) ──
  const pedirDiagnostico = async () => {
    if (!filho?.id || diagCarregando || contaPendente) return;
    setDiagCarregando(true);
    setDiagMsg("");
    try {
      await httpsCallable(functions, "solicitarDiagnostico")({ codigoAcesso: filho.id });
      setFilho((f) => ({ ...f, diagnostico: { ...(f.diagnostico || {}), status: "pendente" } }));
      // Sem mensagem de sucesso aqui: o texto de estado do card já
      // diz que foi pedida (era a frase duplicada do print).
    } catch (err) {
      setDiagMsg("Não foi possível pedir a avaliação agora. Tente de novo em instantes.");
    } finally {
      setDiagCarregando(false);
    }
  };
  const aceitarRevisaoDiagnostico = async () => {
    if (!filho?.id || diagCarregando) return;
    setDiagCarregando(true);
    setDiagMsg("");
    try {
      const res = await httpsCallable(functions, "aceitarRevisaoDiagnostico")({ codigoAcesso: filho.id });
      const dataBR = String(res.data?.dataPrevista || "").split("-").reverse().slice(0, 2).join("/");
      setFilho((f) => ({
        ...f,
        diagnostico: { ...(f.diagnostico || {}), revisaoAceita: true, revisaoDataPrevista: res.data?.dataPrevista },
        revisaoAgendada: { status: "agendada", dataPrevista: res.data?.dataPrevista, disciplinas: f.diagnostico?.dificuldades || [] },
      }));
      // Idem: o card já mostra "Revisão agendada..."; não duplicar.
      void dataBR;
    } catch (err) {
      setDiagMsg("Não foi possível agendar a revisão agora. Tente de novo em instantes.");
    } finally {
      setDiagCarregando(false);
    }
  };

  // ── Handler desativar conta ──
  const handleDesativarConta = async (emailMarketing) => {
    setDesativando(true);
    setErroDesativar("");
    try {
      await httpsCallable(functions, "desativarContaResponsavel")({ emailMarketing });
      await logout();
      navigate("/");
    } catch (err) {
      // Modal continua aberto com o erro: fechar calado fazia parecer
      // que desativou (ou que o botão não fez nada).
      console.error("Erro ao desativar conta:", err);
      setDesativando(false);
      setErroDesativar(err?.message || "Não consegui desativar sua conta agora — ela continua ativa. Confira a conexão e toque em Confirmar desativação de novo, ou fale com contato@olloapp.com.br.");
    }
  };

  const gerarMissao = async (disciplinaId, tipo = null) => {
    if (limiteAtingido || !filho) return;
    setGerando(disciplinaId);
    setMensagem(null);
    setTimeout(
      () =>
        gerandoRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        }),
      100,
    );
    try {
      const serie = config.serie;
      const temaAtual = `Conteudo do ${SERIES.find((s) => s.id === serie)?.label} - ${BIMESTRES.find((b) => b.id === config.bimestre)?.label}`;
      const titulosJaGerados = (missoesPorDisc[disciplinaId] || [])
        .map((m) => m.titulo)
        .filter(Boolean);
      const missao = await gerarMissaoIA({
        disciplina: disciplinaId,
        serie,
        bimestre: config.bimestre,
        tema: temaAtual,
        titulosJaGerados,
        codigoAcesso: filho.id,
        tipo,
      });
      await salvarMissao(
        filho.id,
        missao.disciplina || disciplinaId,
        missao,
        serie,
        config.bimestre,
      );
      setMissoesPorDisc((prev) => ({
        ...prev,
        [disciplinaId]: [
          { disciplina: disciplinaId, ...missao },
          ...(prev[disciplinaId] || []),
        ],
      }));
      setMissoesHoje((m) => m + 1);
      const topicos =
        missao.atividades?.quiz?.map((q) => q.pergunta).slice(0, 3) || [];
      setMensagem({
        tipo: "sucesso",
        titulo: `${DISCIPLINAS.find((d) => d.id === disciplinaId)?.label}: "${missao.titulo}"`,
        topicos,
      });
    } catch (err) {
      if (err?.message === "IA_INDISPONIVEL") { setPopupPausa(true); return; }
      setMensagem({
        tipo: "erro",
        titulo:
          err?.message === "ASSINATURA_EXPIRADA"
            ? "Seu período de teste ou assinatura expirou. Assine na aba Assinar para continuar gerando missões."
            : err?.message === "DESCANSO_FIM_DE_SEMANA"
              ? "Fim de semana e feriado são de descanso: as missões voltam no próximo dia de aula, às 6h."
              : err?.message === "LIMITE_PENDENTES"
              ? "Seu filho ainda tem missões pendentes. Novas missões são liberadas quando ele concluir as atuais com pelo menos 60% de acertos."
              : String(err?.message || "").includes("GERACAO_QUALIDADE")
              ? `Não consegui gerar a missão agora. Motivo: ${String(err.message).split("GERACAO_QUALIDADE:")[1]?.trim() || "controle de qualidade"}. Toque para tentar de novo.`
              : String(err?.message || "").includes("LIMITE")
              ? "Limite de geração de missões de hoje atingido. Tente amanhã."
              : "Não consegui gerar a missão agora. Confira a conexão e tente de novo.",
        topicos: [],
      });
    } finally {
      setGerando(null);
    }
  };

  const gerarSlug = (nome, id) => {
    const base = (nome || "agente")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 20);
    return base + "-" + id;
  };

  const copiarTexto = async (texto) => {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Navegador embutido/sem permissão: tenta o caminho antigo.
      try {
        const area = document.createElement("textarea");
        area.value = texto;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        return ok;
      } catch {
        return false;
      }
    }
  };
  const copiarLink = async () => {
    const ok = await copiarTexto(
      `https://eduplay.olloapp.com.br/agente/${gerarSlug(filho?.nome, filho?.id)}`,
    );
    setLinkCopiado(ok);
    setMsgAcesso(ok ? "" : "Não consegui copiar automaticamente. Segure o dedo sobre o link acima e copie manualmente, ou envie pelo WhatsApp.");
    if (ok) setTimeout(() => setLinkCopiado(false), 2500);
  };
  const copiarCodigo = async () => {
    const ok = await copiarTexto(filho?.id || "");
    setCodigoCopiado(ok);
    setMsgAcesso(ok ? "" : "Não consegui copiar automaticamente. Anote o código da tela ou envie pelo WhatsApp.");
    if (ok) setTimeout(() => setCodigoCopiado(false), 2500);
  };
  const compartilharWhatsApp = () => {
    const link = `https://eduplay.olloapp.com.br/agente/${gerarSlug(filho?.nome, filho?.id)}`;
    const nome = filho?.nome?.split(" ")[0] || "Agente";
    const opcoes = [
      `${nome}, sua missão de hoje está pronta.\n\n${link}`,
      `${nome}, o EduPlay preparou algo especial para você hoje.\n\n${link}`,
    ];
    window.open(
      `https://wa.me/?text=${encodeURIComponent(opcoes[Math.floor(Math.random() * opcoes.length)])}`,
      "_blank",
    );
  };
  const compartilharCodigoWhatsApp = () => {
    const nome = filho?.nome?.split(" ")[0] || "Agente";
    const link = `https://eduplay.olloapp.com.br/agente/${gerarSlug(filho?.nome, filho?.id)}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${nome}, criei sua conta no EduPlay! 🎉\n\n${link}\n\nCódigo: *${filho?.id}*`)}`,
      "_blank",
    );
  };
  // Pai indicando para outro pai: mensagem própria (compartilhar.js),
  // com o link do site — nunca o link/código da criança. O clique
  // abre a prévia na tela (retorno visível sempre); enviar é um
  // segundo toque, no compartilhamento do aparelho, no link do
  // WhatsApp ou copiando — nenhum caminho é silencioso.
  const compartilharOrgulhoWhatsApp = () => {
    const msg = mensagemPaiParaPai({
      nomeFilho: filho?.nome,
      diasSeguidos: sequenciaAtual(progresso, filho),
      totalMissoes: contarMissoes(missoesTodas.length ? missoesTodas : missoesPorDisc).concluidas,
    });
    setMsgCompartilhar("");
    setPreviaCompartilhar(msg);
    requestAnimationFrame(() => {
      document.getElementById("previa-compartilhar-progresso")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };
  const compartilharPreviaAgora = async () => {
    if (!previaCompartilhar || compartilhando) return;
    setCompartilhando(true);
    setMsgCompartilhar("Preparando o compartilhamento…");
    try {
      const resultado = await compartilharComCard({ publico: "pai-pai", texto: previaCompartilhar });
      if (resultado === "imagem" || resultado === "texto") {
        setMsgCompartilhar("Compartilhamento aberto. Escolha o aplicativo para enviar.");
      } else if (resultado === "cancelado") {
        setMsgCompartilhar("Compartilhamento cancelado. A mensagem continua aqui para você tentar de outro jeito.");
      } else {
        const ok = await copiarTexto(previaCompartilhar);
        setMsgCompartilhar(ok
          ? "Este aparelho não abriu o compartilhamento, então copiei a mensagem. Cole no WhatsApp ou toque em “Abrir WhatsApp”."
          : "Este aparelho não abriu o compartilhamento. Toque em “Abrir WhatsApp” ou copie a mensagem da prévia.");
      }
    } catch {
      setMsgCompartilhar("Não consegui abrir o compartilhamento agora. Toque em “Abrir WhatsApp” ou copie a mensagem da prévia.");
    } finally {
      setCompartilhando(false);
    }
  };
  const copiarPreviaCompartilhar = async () => {
    const ok = await copiarTexto(previaCompartilhar);
    setMsgCompartilhar(ok
      ? "Mensagem copiada! Cole onde quiser enviar."
      : "Não consegui copiar automaticamente. Segure o dedo sobre a mensagem da prévia e copie manualmente.");
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const totalMissoes = Object.values(missoesPorDisc).reduce(
    (acc, arr) => acc + (arr?.length || 0),
    0,
  );
  // Números do card do agente: só o que foi CONCLUÍDO (missão gerada e pendente não conta)
  const hojeSPPainel = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const todasMissoesPainel = missoesTodas.length
    ? missoesTodas
    : Object.values(missoesPorDisc).flat();
  const totalConcluidas = contarMissoes(missoesTodas.length ? missoesTodas : missoesPorDisc).concluidas;
  // Aba Missões: só a série/bimestre atual, derivado da mesma lista.
  const missoesBimestrePorDisc = {};
  todasMissoesPainel
    .filter((m) => m.serie === config.serie && m.bimestre === config.bimestre)
    .forEach((m) => {
      const disc = (m.disciplina || "outra").toLowerCase();
      if (!missoesBimestrePorDisc[disc]) missoesBimestrePorDisc[disc] = [];
      missoesBimestrePorDisc[disc].push(m);
    });
  const concluidasHoje = todasMissoesPainel.filter((m) => dataConclusaoSP(m) === hojeSPPainel).length;
  const serieAtual = filho ? serieEfetiva(filho) : config.serie;
  const ultimaSessao = sessoesQuiz?.[0] || null;
  const ultimasSessoes = sessoesQuiz?.slice(0, 3) || [];
  const discUltima = ultimaSessao
    ? DISCIPLINAS.find((d) => d.id === ultimaSessao.disciplina)
    : null;
  const perguntasPai = ultimaSessao
    ? PERGUNTAS_PAI[ultimaSessao.disciplina] || []
    : [];
  const corNivel = {
    sem_dados: c.azul,
    otimo: "#00D4AA",
    bom: "#F59E0B",
    ruim: "#EF4444",
  }[nivelDesempenho];
  const emojiNivel = { sem_dados: "📋", otimo: "🌟", bom: "📈", ruim: "💪" }[
    nivelDesempenho
  ];

  if (etapa === "verificando")
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "'Nunito', sans-serif",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "2.5rem",
              marginBottom: 12,
              animation: "girar 2s linear infinite",
            }}
          >
            🔬
          </div>
          <p style={{ color: c.textoSub, fontWeight: 700 }}>Carregando...</p>
        </div>
        <style>{`@keyframes girar { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
      </div>
    );

  if (etapa === "erro")
    return (
      <div style={{ minHeight: "100dvh", background: c.bg, fontFamily: "'Nunito', sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 20px", boxSizing: "border-box" }}>
        <div style={{ width: "100%", maxWidth: 420, background: c.card, border: `2px solid ${c.borda}`, borderRadius: 24, padding: "28px 24px", textAlign: "center", boxSizing: "border-box" }}>
          <div style={{ fontSize: "3rem", marginBottom: 12 }}>📡</div>
          <h1 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.4rem", color: c.texto, margin: "0 0 10px" }}>
            Não consegui abrir seu painel
          </h1>
          <p role="alert" style={{ fontSize: "0.88rem", color: c.textoSub, margin: "0 0 20px", lineHeight: 1.6 }}>
            {erroAbertura}
          </p>
          <button
            onClick={() => { setEtapa("verificando"); setTentativaAbertura((v) => v + 1); }}
            style={{ width: "100%", padding: "14px", borderRadius: 14, border: "none", background: `linear-gradient(135deg, ${c.accent}, #0066CC)`, color: "#fff", fontWeight: 900, fontSize: "1rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", marginBottom: 10 }}
          >
            Tentar de novo
          </button>
          <button
            onClick={handleLogout}
            style={{ width: "100%", padding: "12px", borderRadius: 14, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.textoSub, fontWeight: 800, fontSize: "0.9rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}
          >
            Sair da conta
          </button>
        </div>
      </div>
    );

  if (etapa === "eca")
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          fontFamily: "'Nunito', sans-serif",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 20px",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", top: 16, right: 16 }}>
          <button
            onClick={alternarTema}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              border: `2px solid ${c.borda}`,
              background: e ? "#1A2B3C" : "#fff",
              fontSize: "1.1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {e ? "☀️" : "🌙"}
          </button>
        </div>
        <div style={{ position: "absolute", top: 20, left: 16 }}>
          <button
            onClick={handleLogout}
            style={{
              background: "none",
              border: "none",
              color: c.textoSub,
              fontSize: "0.9rem",
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "'Nunito', sans-serif",
            }}
          >
            ← Sair
          </button>
        </div>
        <div
          style={{
            width: "100%",
            maxWidth: 420,
            animation: "fadeIn 0.4s ease",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <div style={{ fontSize: "3rem", marginBottom: 8 }}>🛡️</div>
            <h1
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1.6rem",
                color: c.accent,
                margin: "0 0 6px",
              }}
            >
              Boas-vindas ao EduPlay
            </h1>
            <p style={{ fontSize: "0.85rem", color: c.textoSub, margin: 0 }}>
              Olá,{" "}
              <strong style={{ color: c.texto }}>
                {userPai?.displayName || userPai?.email || "Responsável"}
              </strong>
              !<br />
              Antes de começar, precisamos do seu consentimento.
            </p>
          </div>
          <div
            style={{
              background: c.card,
              borderRadius: 24,
              padding: "24px",
              border: `2px solid ${c.borda}`,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                }}
              >
                <input
                  id="aceite-eca"
                  type="checkbox"
                  checked={aceitouECA}
                  onChange={(ev) => setAceitouECA(ev.target.checked)}
                  style={{
                    width: 20,
                    height: 20,
                    marginTop: 2,
                    accentColor: c.accent,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: "0.85rem",
                    color: c.texto,
                    lineHeight: 1.5,
                  }}
                >
                  <label htmlFor="aceite-eca" style={{ cursor: "pointer" }}>
                    Declaro que sou <strong>responsável legal</strong> pelo menor
                    e autorizo o uso do EduPlay em conformidade com o
                  </label>{" "}
                  <button
                    type="button"
                    onClick={() => setMostrarECA(true)}
                    style={{
                      background: "none",
                      border: "none",
                      color: c.accent,
                      fontWeight: 800,
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontFamily: "'Nunito', sans-serif",
                      fontSize: "0.85rem",
                      padding: 0,
                    }}
                  >
                    ECA Digital (Lei 15.211/2025)
                  </button>
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                }}
              >
                <input
                  id="aceite-termos"
                  type="checkbox"
                  checked={aceitouTermos}
                  onChange={(ev) => setAceitouTermos(ev.target.checked)}
                  style={{
                    width: 20,
                    height: 20,
                    marginTop: 2,
                    accentColor: c.accent,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: "0.85rem",
                    color: c.texto,
                    lineHeight: 1.5,
                  }}
                >
                  <label htmlFor="aceite-termos" style={{ cursor: "pointer" }}>
                    Li e aceito os
                  </label>{" "}
                  <button
                    type="button"
                    onClick={() => window.open("/termos", "_blank", "noopener")}
                    style={{
                      background: "none",
                      border: "none",
                      color: c.azul,
                      fontWeight: 800,
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontFamily: "'Nunito', sans-serif",
                      fontSize: "0.85rem",
                      padding: 0,
                    }}
                  >
                    Termos de Uso
                  </button>{" "}
                  <label htmlFor="aceite-termos" style={{ cursor: "pointer" }}>e a</label>{" "}
                  <button
                    type="button"
                    onClick={() => window.open("/privacidade", "_blank", "noopener")}
                    style={{
                      background: "none",
                      border: "none",
                      color: c.azul,
                      fontWeight: 800,
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontFamily: "'Nunito', sans-serif",
                      fontSize: "0.85rem",
                      padding: 0,
                    }}
                  >
                    Política de Privacidade
                  </button>
                </span>
              </div>
            </div>
            {erroECA && (
              <div
                style={{
                  background: "#EF444415",
                  border: "1.5px solid #EF444440",
                  borderRadius: 10,
                  padding: "10px 14px",
                  marginBottom: 14,
                  fontSize: "0.82rem",
                  color: "var(--danger-text)",
                  fontWeight: 700,
                }}
              >
                ⚠️ {erroECA}
              </div>
            )}
            <button
              onClick={handleAceitarECA}
              disabled={salvandoECA || !aceitouECA || !aceitouTermos}
              style={{
                width: "100%",
                padding: "14px",
                borderRadius: 14,
                border: "none",
                background:
                  !aceitouECA || !aceitouTermos || salvandoECA
                    ? c.borda
                    : `linear-gradient(135deg, ${c.accent}, #0066CC)`,
                color: !aceitouECA || !aceitouTermos ? c.textoSub : "#fff",
                fontWeight: 900,
                fontSize: "1rem",
                cursor:
                  !aceitouECA || !aceitouTermos || salvandoECA
                    ? "not-allowed"
                    : "pointer",
                fontFamily: "'Nunito', sans-serif",
              }}
            >
              {salvandoECA ? "Salvando..." : "Confirmar e continuar →"}
            </button>
          </div>
        </div>
        {mostrarECA && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 200,
              padding: 20,
            }}
          >
            <div
              style={{
                background: c.card,
                borderRadius: 24,
                padding: 28,
                maxWidth: 440,
                width: "100%",
                maxHeight: "80vh",
                overflowY: "auto",
              }}
            >
              <h2
                style={{
                  fontFamily: "'Fredoka', sans-serif",
                  fontSize: "1.3rem",
                  color: c.accent,
                  margin: "0 0 16px",
                }}
              >
                🛡️ ECA Digital — Lei 15.211/2025
              </h2>
              {[
                [
                  "Proteção de menores",
                  "Crianças e adolescentes não criam contas próprias.",
                ],
                ["Dados mínimos", "Coletamos apenas nome e série do aluno."],
                [
                  "Consentimento registrado",
                  "Seu aceite é registrado de forma imutável.",
                ],
                [
                  "Direito ao esquecimento",
                  "Você pode solicitar exclusão dos dados a qualquer momento.",
                ],
                [
                  "Sem publicidade",
                  "O EduPlay não exibe anúncios nem compartilha dados.",
                ],
              ].map(([t, txt]) => (
                <div
                  key={t}
                  style={{
                    marginBottom: 14,
                    padding: "12px 16px",
                    background: c.card2,
                    borderRadius: 12,
                    borderLeft: `4px solid ${c.accent}`,
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 800,
                      color: c.texto,
                      margin: "0 0 4px",
                    }}
                  >
                    {t}
                  </p>
                  <p
                    style={{ fontSize: "0.8rem", color: c.textoSub, margin: 0 }}
                  >
                    {txt}
                  </p>
                </div>
              ))}
              <button
                onClick={() => setMostrarECA(false)}
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: 12,
                  border: "none",
                  background: c.accent,
                  color: "#fff",
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif",
                }}
              >
                Entendido ✓
              </button>
            </div>
          </div>
        )}
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap'); @keyframes fadeIn { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }`}</style>
      </div>
    );

  if (etapa === "cadastro")
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: c.bg,
          fontFamily: "'Nunito', sans-serif",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 20px",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", top: 16, right: 16 }}>
          <button
            onClick={alternarTema}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              border: `2px solid ${c.borda}`,
              background: e ? "#1A2B3C" : "#fff",
              fontSize: "1.1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {e ? "☀️" : "🌙"}
          </button>
        </div>
        <div
          style={{
            width: "100%",
            maxWidth: 420,
            animation: "fadeIn 0.4s ease",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <div style={{ fontSize: "3rem", marginBottom: 8 }}>🧑‍🚀</div>
            <h1
              style={{
                fontFamily: "'Fredoka', sans-serif",
                fontSize: "1.6rem",
                color: c.accent,
                margin: "0 0 6px",
              }}
            >
              {qtdFilhosAtivosDe(filhos) ? "Adicionar filho" : "Cadastre seus filhos"}
            </h1>
            <p style={{ fontSize: "0.85rem", color: c.textoSub, margin: 0, lineHeight: 1.5 }}>
              Cada filho recebe um link exclusivo. Plano família:{" "}
              {tabelaPrecosTexto()}.
            </p>
            {(() => {
              const planosFamilia = filhos.filter((f) => f.status !== "inativo").map((f) => planoAtivoCliente(f));
              const avisoTrial = avisoTrialCadastro({
                temPlanoPagoOuAgendado: planosFamilia.some((plano) => plano.ativo || plano.cartaoAgendado),
                cartaoAgendado: planosFamilia.some((plano) => plano.cartaoAgendado),
                diasTrial,
                trialInicio: trialServidor.inicio,
                trialJaUsado: trialServidor.jaUsado,
                trialConhecido: trialServidor.conhecido,
              });
              return (
                <p
                  role="note"
                  style={{
                    fontSize: "0.82rem", color: c.texto, margin: "12px 0 0", lineHeight: 1.55,
                    background: c.card, border: `1.5px solid ${c.accent}`, borderRadius: 12,
                    padding: "10px 12px", textAlign: "left", boxSizing: "border-box",
                  }}
                >
                  {avisoTrial.texto}
                </p>
              );
            })()}
          </div>
          <div
            style={{
              background: c.card,
              borderRadius: 24,
              padding: "28px 24px",
              border: `2px solid ${c.borda}`,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ fontSize: "0.8rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, display: "block", marginBottom: 8 }}>
                  {qtdFilhosAtivosDe(filhos) ? "Quantos filhos adicionar?" : "Quantos filhos vão usar?"}
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  {Array.from({ length: Math.max(1, 3 - qtdFilhosAtivosDe(filhos)) }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      onClick={() => setFilhosCadastro((prev) =>
                        Array.from({ length: n }, (_, i) => prev[i] || { nome: "", serie: "6ano" }))}
                      style={{
                        flex: 1, minWidth: 0, minHeight: 52, padding: "10px 6px", borderRadius: 12, boxSizing: "border-box", overflowWrap: "anywhere",
                        border: `2px solid ${filhosCadastro.length === n ? c.accent : c.borda}`,
                        background: filhosCadastro.length === n ? `${c.accent}15` : "transparent",
                        color: filhosCadastro.length === n ? c.accent : c.textoSub,
                        fontWeight: 800, fontSize: "0.85rem", cursor: "pointer",
                        fontFamily: "'Nunito', sans-serif", lineHeight: 1.35,
                      }}
                    >
                      {rotuloAdicionarFilhos(qtdFilhosAtivosDe(filhos), n)}
                    </button>
                  ))}
                </div>
              </div>
              {filhosCadastro.map((item, idx) => (
                <div key={idx} style={{ border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: 14, display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box" }}>
                  <label style={{ fontSize: "0.8rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, display: "block" }}>
                    Nome do {qtdFilhosAtivosDe(filhos) + idx + 1}º filho
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: João Pedro"
                    value={item.nome}
                    onChange={(ev) => setFilhosCadastro((prev) =>
                      prev.map((f, i) => (i === idx ? { ...f, nome: ev.target.value } : f)))}
                    style={{
                      width: "100%", padding: "12px 16px", borderRadius: 12, boxSizing: "border-box",
                      border: `2px solid ${c.borda}`, background: c.card2, color: c.texto,
                      fontSize: "1rem", fontFamily: "'Nunito', sans-serif", outline: "none",
                    }}
                  />
                  <label style={{ fontSize: "0.8rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, display: "block" }}>
                    Série escolar
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
                    {SERIES.map((serieOpcao) => (
                      <button
                        key={serieOpcao.id}
                        onClick={() => setFilhosCadastro((prev) =>
                          prev.map((f, i) => (i === idx ? { ...f, serie: serieOpcao.id } : f)))}
                        style={{
                          padding: "10px", borderRadius: 12, boxSizing: "border-box",
                          border: `2px solid ${item.serie === serieOpcao.id ? c.accent : c.borda}`,
                          background: item.serie === serieOpcao.id ? `${c.accent}15` : "transparent",
                          color: item.serie === serieOpcao.id ? c.accent : c.textoSub,
                          fontWeight: 800, fontSize: "0.9rem", cursor: "pointer",
                          fontFamily: "'Nunito', sans-serif",
                        }}
                      >
                        {serieOpcao.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {erroFilho && (
                <div
                  style={{
                    background: "#EF444415",
                    border: "1.5px solid #EF444440",
                    borderRadius: 10,
                    padding: "10px 14px",
                    fontSize: "0.82rem",
                    color: "var(--danger-text)",
                    fontWeight: 700,
                  }}
                >
                  ⚠️ {erroFilho}
                </div>
              )}
              <button
                onClick={handleCadastrarFilho}
                disabled={salvandoFilho}
                style={{
                  width: "100%",
                  padding: "14px",
                  borderRadius: 14,
                  border: "none",
                  background: salvandoFilho
                    ? c.borda
                    : `linear-gradient(135deg, ${c.accent}, #0066CC)`,
                  color: "#fff",
                  fontWeight: 900,
                  fontSize: "1rem",
                  cursor: salvandoFilho ? "not-allowed" : "pointer",
                  fontFamily: "'Nunito', sans-serif",
                }}
              >
                {salvandoFilho ? "Salvando..." : filhosCadastro.length > 1 ? "Criar perfis dos filhos →" : "Criar perfil do filho →"}
              </button>
              {filhos.length > 0 && (
                <button
                  onClick={() => { setErroFilho(""); setEtapa("painel"); }}
                  disabled={salvandoFilho}
                  style={{
                    width: "100%", padding: "12px", borderRadius: 14,
                    border: `1.5px solid ${c.borda}`, background: "transparent",
                    color: c.textoSub, fontWeight: 800, fontSize: "0.9rem",
                    cursor: salvandoFilho ? "not-allowed" : "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  Cancelar e voltar ao painel
                </button>
              )}
            </div>
          </div>
        </div>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap'); @keyframes fadeIn { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }`}</style>
      </div>
    );

  if (etapa === "codigo") {
    const gerados = codigosGerados.length ? codigosGerados : filho ? [filho] : [];
    return (
      <div style={{ minHeight: "100dvh", background: c.bg, fontFamily: "'Nunito', sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 20px", boxSizing: "border-box" }}>
        <div style={{ width: "100%", maxWidth: 440, animation: "fadeIn 0.4s ease" }}>
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <div style={{ fontSize: "3.5rem", marginBottom: 8 }}>🎉</div>
            <h1 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.7rem", color: c.accent, margin: "0 0 6px", lineHeight: 1.3 }}>
              {gerados.length > 1 ? "Seus filhos estão prontos!" : `${gerados[0]?.nome?.split(" ")[0] || "Agente"} está pronto!`}
            </h1>
            <p style={{ fontSize: "0.85rem", color: c.textoSub, margin: 0, lineHeight: 1.5 }}>
              Envie o link de cada filho para o aparelho dele. Plano família: R$ {precoFamilia(qtdFilhosAtivosDe(filhos) || gerados.length)}/mês para {rotuloFilhos(qtdFilhosAtivosDe(filhos) || gerados.length)}.
            </p>
          </div>
          {gerados.map((f) => {
            const link = `https://eduplay.olloapp.com.br/agente/${gerarSlug(f.nome, f.id)}`;
            const nome = f.nome?.split(" ")[0] || "Agente";
            return (
              <div key={f.id} style={{ background: c.card, borderRadius: 24, padding: "24px", border: `2px solid ${c.accent}44`, marginBottom: 14, boxSizing: "border-box" }}>
                <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 8px" }}>
                  🔗 Link exclusivo de {nome}
                </p>
                <div style={{ background: c.card2, borderRadius: 12, padding: "10px 14px", fontSize: "0.78rem", color: c.textoSub, fontFamily: "monospace", marginBottom: 14, wordBreak: "break-all", border: `1.5px solid ${c.borda}` }}>
                  {link}
                </div>
                <div style={{ background: `${c.accent}12`, borderRadius: 14, padding: "16px", textAlign: "center", marginBottom: 16, border: `2px dashed ${c.accent}44`, overflowWrap: "anywhere" }}>
                  <span style={{ fontFamily: "'Fredoka', sans-serif", fontSize: "1.4rem", color: c.accent, letterSpacing: 2, fontWeight: 700, lineHeight: 1.3 }}>
                    {f.id}
                  </span>
                </div>
                <button
                  onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${nome}, criei sua conta no EduPlay! 🎉\n\n${link}\n\nCódigo: *${f.id}*`)}`, "_blank")}
                  style={{ width: "100%", padding: "14px", borderRadius: 14, border: "none", background: "#0E7A5F", color: "#fff", fontWeight: 900, fontSize: "0.95rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}
                >
                  📲 Enviar para {nome} pelo WhatsApp
                </button>
              </div>
            );
          })}
          <button
            onClick={() => window.location.reload()}
            style={{ width: "100%", padding: "14px", borderRadius: 14, border: "none", background: `linear-gradient(135deg, ${c.accent}, #0066CC)`, color: "#fff", fontWeight: 900, fontSize: "1rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}
          >
            Ir para o painel →
          </button>
        </div>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap'); @keyframes fadeIn { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }`}</style>
      </div>
    );
  }

  const resumoFamilia = resumoAssinaturaFamilia(filhos);
  const planoFamiliaAtual = resumoFamilia.plano;
  const familiaTemCartao = filhos.some((f) => {
    const plano = planoAtivoCliente(f);
    return plano.tipo === "cartao" || plano.cartaoAgendado;
  });
  const avisoRenovacao = avisoRenovacaoPix({
    plano: planoFamiliaAtual,
    nome: filho?.nome,
    nomes: resumoFamilia.nomesAtivos,
    familiaTemCartao,
  });
  const sessoesValidasCarencia = (sessoesQuiz || []).filter((x) => Number.isFinite(Number(x.percentual)));
  const avisoCarencia = avisoCarenciaCartao({ filhos, aprendizagem: {
    missoesConcluidas: totalConcluidas,
    diasEstudo: totalDiasAtivosProgresso(progresso, { missoes: missoesTodas, sessoes: sessoesQuiz }),
    media: sessoesValidasCarencia.length
      ? sessoesValidasCarencia.reduce((a, x) => a + Number(x.percentual), 0) / sessoesValidasCarencia.length : null,
    sessoes: sessoesValidasCarencia.length,
  } });

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: c.bg,
        fontFamily: "'Nunito', sans-serif",
        paddingBottom: 100,
      }}
    >
      {/* Modal excluir conta */}
      {mostrarModalExcluir && (
        <ModalExcluirConta
          c={c}
          e={e}
          onConfirmar={handleDesativarConta}
          onCancelar={() => { setMostrarModalExcluir(false); setErroDesativar(""); }}
          carregando={desativando}
          erro={erroDesativar}
          familiaTemCartao={familiaTemCartao}
          familiaTemPix={filhos.some((f) => planoAtivoCliente(f).tipo === "pix")}
        />
      )}

      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 16px",
          borderBottom: `2px solid ${c.borda}`,
          position: "sticky",
          top: 0,
          zIndex: 50,
          background: c.bg,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Sem seta de voltar: "/" para responsável logado redireciona
              de volta ao /pais — era um toque morto. */}
          <span
            style={{
              fontFamily: "'Fredoka', sans-serif",
              fontSize: "1.1rem",
              fontWeight: 700,
              color: c.accent,
            }}
          >
            Painel do Responsável
          </span>
        </div>
        <button
          onClick={alternarTema}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: `2px solid ${c.borda}`,
            background: e ? "#1A2B3C" : "#fff",
            fontSize: "1rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {e ? "☀️" : "🌙"}
        </button>
      </header>

      <main
        style={{
          maxWidth: 480,
          margin: "0 auto",
          padding: "20px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {(avisoPagamento || avisoPreco) && (
          <div role="alert" style={{ background: c.card, border: `1.5px solid ${c.accent}`, borderRadius: 16, padding: "14px 16px", boxSizing: "border-box" }}>
            <p style={{ margin: "0 0 6px", fontSize: "0.85rem", fontWeight: 900, color: c.texto }}>💳 Aviso sobre o pagamento</p>
            {avisoPagamento && <p style={{ margin: "0 0 6px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>{avisoPagamento}</p>}
            {avisoPreco && <p style={{ margin: "0 0 6px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>{avisoPreco}</p>}
            <button
              onClick={async () => {
                setAvisoPagamento("");
                setAvisoPreco("");
                try {
                  await salvarResponsavel(userPai.uid, { alertaPagamento: null });
                  await Promise.all(filhos.filter((f) => f.alertaPagamento)
                    .map((f) => atualizarCrianca(f.id, { alertaPagamento: null })));
                  setFilhos((prev) => prev.map((f) => ({ ...f, alertaPagamento: null })));
                } catch (_) { /* aviso some nesta tela; servidor tenta de novo ao recarregar */ }
              }}
              style={{ padding: "8px 14px", borderRadius: 10, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.8rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}
            >
              Entendi
            </button>
          </div>
        )}

        {/* Plano família: escolher qual filho acompanhar + adicionar.
            Conta pendente não vê nem isto: só status, mensagens e plano. */}
        {!contaPendente && (
        <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 16px", boxSizing: "border-box" }}>
          <p style={{ margin: "0 0 10px", fontSize: "0.75rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1 }}>
            👨‍👩‍👧‍👦 Minha família · R$ {precoFamilia(qtdFilhosAtivos)}/mês para {rotuloFilhos(qtdFilhosAtivos)}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {filhos.map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  if (f.id === filho?.id || f.status === "inativo") return;
                  localStorage.setItem("eduplay_filho_selecionado", f.id);
                  window.location.reload();
                }}
                style={{
                  padding: "10px 14px", borderRadius: 12, boxSizing: "border-box",
                  border: `2px solid ${f.id === filho?.id ? c.accent : c.borda}`,
                  background: f.id === filho?.id ? `${c.accent}15` : "transparent",
                  color: f.id === filho?.id ? c.accent : c.textoSub,
                  fontWeight: 800, fontSize: "0.85rem", cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif", lineHeight: 1.35,
                }}
              >
                {f.nome?.split(" ")[0] || "Filho"}
                <span style={{ display: "block", fontSize: "0.7rem", fontWeight: 700 }}>
                  {SERIES.find((x) => x.id === serieEfetiva(f))?.label || ""}
                  {f.status === "inativo" ? " · inativo" : ""}
                </span>
              </button>
            ))}
            {podeAdicionarFilho(filhos) && (
              <button
                onClick={() => { setFilhosCadastro([{ nome: "", serie: "6ano" }]); setEtapa("cadastro"); }}
                style={{
                  padding: "10px 14px", borderRadius: 12, boxSizing: "border-box",
                  border: `2px dashed ${c.borda}`, background: "transparent",
                  color: c.textoSub, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif", lineHeight: 1.35,
                }}
              >
                + Adicionar filho
                <span style={{ display: "block", fontSize: "0.7rem", fontWeight: 700 }}>
                  família vai para R$ {precoFamilia(qtdFilhosAtivos + 1)}/mês
                </span>
              </button>
            )}
          </div>
          {filhos.some((f) => f.status === "inativo") && (
            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
              {filhos.filter((f) => f.status === "inativo").map((f) => {
                const guardado = f.inativadoMotivo === "escolha_primeiro_pagamento";
                const podeReativar = podeAdicionarFilho(filhos) &&
                  (!guardado || familiaPaganteCliente);
                return (
                  <div key={f.id} style={{ border: `1px solid ${c.borda}`, borderRadius: 12, padding: 12, boxSizing: "border-box" }}>
                    <p style={{ margin: "0 0 6px", fontSize: "0.84rem", fontWeight: 900, color: c.texto, lineHeight: 1.4 }}>
                      {f.nome || "Filho"} — {guardado ? "perfil guardado" : "inativo"}
                    </p>
                    <p style={{ margin: "0 0 10px", fontSize: "0.8rem", color: c.textoSub, lineHeight: 1.55 }}>
                      {guardado
                        ? "Fora do preço e sem acesso às missões. Perfil, missões, progresso, foto e código estão preservados. Reativar não devolve o teste grátis."
                        : "Não entra no preço nem no acesso."}
                      {guardado && !familiaPaganteCliente
                        ? " Para reativar, primeiro é preciso ter um plano pago vigente."
                        : guardado
                          ? ` Ao reativar, volta com o progresso e entra no período pago vigente sem diferença agora; o preço passa para R$ ${precoFamilia(qtdFilhosAtivos + 1)}/mês ou R$ ${precoFamilia(qtdFilhosAtivos + 1, "anual")}/ano, conforme o período, na próxima cobrança do cartão ou na renovação do Pix.`
                          : ""}
                    </p>
                    <button
                      disabled={reativandoFilhoId === f.id || !podeReativar}
                      onClick={async () => {
                        setErroReativarFilho("");
                        setReativandoFilhoId(f.id);
                        try {
                          if (guardado) {
                            const r = await httpsCallable(functions, "reativarFilhoGuardado")({
                              codigoAcesso: f.id,
                            });
                            if (r.data?.avisoPreco) setAvisoPreco(r.data.avisoPreco);
                          } else {
                            await reativarFilho(f.id);
                            const sincronizacao = await sincronizarTrialComAparelho().catch(() => null);
                            registrarTrialServidor(sincronizacao);
                            if (sincronizacao?.avisoPreco) setAvisoPreco(sincronizacao.avisoPreco);
                          }
                          localStorage.setItem("eduplay_filho_selecionado", f.id);
                          window.location.reload();
                        } catch (err) {
                          setErroReativarFilho(
                            String(err?.message || "").includes("SOMENTE_PAGANTE")
                              ? "Para reativar um perfil guardado, primeiro é preciso ter um plano pago vigente."
                              : String(err?.message || "").includes("LIMITE_3")
                                ? "O plano cobre até 3 filhos ativos. Para reativar, um perfil ativo precisa sair antes, respeitando as regras do painel."
                                : "Não consegui reativar agora. Confira a conexão e tente de novo.",
                          );
                          setReativandoFilhoId("");
                        }
                      }}
                      style={{ padding: "9px 14px", borderRadius: 999, border: `1.5px solid ${c.accent}`, background: "transparent", color: c.accent, fontWeight: 900, fontSize: "0.82rem", cursor: podeReativar ? "pointer" : "not-allowed", fontFamily: "'Nunito', sans-serif", whiteSpace: "normal", lineHeight: 1.35 }}
                    >
                      {reativandoFilhoId === f.id ? "Reativando…" : `Reativar ${f.nome?.split(" ")[0] || "filho"}`}
                    </button>
                    {!podeAdicionarFilho(filhos) && (
                      <span style={{ display: "block", marginTop: 6, fontSize: "0.75rem", color: c.textoSub }}>O plano cobre até 3 filhos ativos.</span>
                    )}
                  </div>
                );
              })}
              {erroReativarFilho && <p role="alert" style={{ margin: 0, fontSize: "0.8rem", fontWeight: 700, color: "#DC2626" }}>{erroReativarFilho}</p>}
            </div>
          )}
          <p style={{ margin: "10px 0 0", fontSize: "0.75rem", color: c.textoSub, lineHeight: 1.55 }}>
            Filho adicionado ou reativado entra no plano atual sem cobrança proporcional agora. No cartão, o valor ajusta na próxima cobrança; no Pix, na renovação. Filho inativo não entra no preço.
          </p>
          {filhosAtivos.some((f) => planoAtivoCliente(f).ativo) && (
            <div style={{ marginTop: 12 }}>
              {!editarFilhoId ? (
                <button
                  onClick={() => {
                    const alvo = filhosAtivos.find((f) => f.id === filho?.id) || filhosAtivos[0];
                    setEditarFilhoId(alvo?.id || "");
                    setEditarNome(alvo?.nome || "");
                    setEditarSerie(serieEfetiva(alvo) || "6ano");
                    setErroEditarFilho(""); setMsgEditarFilho("");
                  }}
                  style={{ background: "none", border: "none", padding: 0, color: c.textoSub, fontWeight: 700, fontSize: "0.75rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", textDecoration: "underline" }}
                >
                  Editar nome ou série de um filho
                </button>
              ) : (
                <div style={{ border: `1.5px solid ${c.borda}`, borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                  <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 800, color: c.texto }}>Editar nome ou série</p>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: c.textoSub, lineHeight: 1.55 }}>
                    Corrige nome ou série errados. Não apaga acesso, missões nem progresso, e não muda o preço.
                  </p>
                  <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                    Qual filho?
                    <select value={editarFilhoId} onChange={(ev) => {
                      const alvo = filhosAtivos.find((f) => f.id === ev.target.value);
                      setEditarFilhoId(ev.target.value);
                      setEditarNome(alvo?.nome || "");
                      setEditarSerie(serieEfetiva(alvo) || "6ano");
                    }} style={{ display: "block", width: "100%", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif" }}>
                      {filhosAtivos.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                    </select>
                  </label>
                  <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                    Nome
                    <input value={editarNome} maxLength={60} onChange={(ev) => setEditarNome(ev.target.value)}
                      style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif" }} />
                  </label>
                  <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                    Série
                    <select value={editarSerie} onChange={(ev) => setEditarSerie(ev.target.value)}
                      style={{ display: "block", width: "100%", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif" }}>
                      {SERIES.map((serie) => <option key={serie.id} value={serie.id}>{serie.label}</option>)}
                    </select>
                  </label>
                  {erroEditarFilho && <p role="alert" style={{ margin: 0, fontSize: "0.8rem", fontWeight: 700, color: "#DC2626" }}>{erroEditarFilho}</p>}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      disabled={salvandoEdicaoFilho || editarNome.trim().length < 2}
                      onClick={async () => {
                        setErroEditarFilho(""); setSalvandoEdicaoFilho(true);
                        try {
                          const res = await httpsCallable(functions, "editarFilho")({
                            codigoAcesso: editarFilhoId, nome: editarNome, serie: editarSerie,
                          });
                          const dados = { nome: res.data.nome, serie: res.data.serie, serieAno: res.data.serieAno, serieManual: res.data.serie };
                          setFilhos((prev) => prev.map((f) => (f.id === editarFilhoId ? { ...f, ...dados } : f)));
                          if (filho?.id === editarFilhoId) {
                            setFilho((f) => (f ? { ...f, ...dados } : f));
                            setConfig((prev) => ({ ...prev, serie: res.data.serie, serieManual: res.data.serie }));
                          }
                          setEditarFilhoId("");
                          setMsgEditarFilho("Nome e série salvos.");
                        } catch (err) {
                          setErroEditarFilho(String(err?.message || "").includes("SOMENTE_PAGANTE")
                            ? "Editar nome ou série é para quem tem plano pago ativo."
                            : "Não consegui salvar agora. Confira o nome e tente de novo.");
                        } finally { setSalvandoEdicaoFilho(false); }
                      }}
                      style={{ padding: "10px 14px", borderRadius: 10, border: "none", background: c.accent, color: "#fff", fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}
                    >
                      {salvandoEdicaoFilho ? "Salvando…" : "Salvar nome e série"}
                    </button>
                    <button onClick={() => { setEditarFilhoId(""); setErroEditarFilho(""); }}
                      style={{ padding: "10px 14px", borderRadius: 10, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                      Voltar, não editar
                    </button>
                  </div>
                </div>
              )}
              {msgEditarFilho && <p style={{ margin: "8px 0 0", fontSize: "0.8rem", fontWeight: 700, color: c.accent }}>{msgEditarFilho}</p>}
            </div>
          )}
          {qtdFilhosAtivos > 1 && !primeiroPagamentoConhecido && (
            <div style={{ marginTop: 12 }}>
              <p style={{ margin: "0 0 8px", fontSize: "0.8rem", color: c.textoSub, lineHeight: 1.55 }}>
                Antes do primeiro pagamento, você não precisa remover ninguém aqui.
                Em Assinar, escolha quem continua: quem não for mantido só será guardado depois do pagamento confirmado, com perfil e progresso preservados.
              </p>
              <button
                onClick={() => setSecao("assinar")}
                style={{ padding: "10px 14px", borderRadius: 999, border: "none", background: c.accent, color: "#fff", fontWeight: 900, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", whiteSpace: "normal", lineHeight: 1.35 }}
              >
                Escolher quem continua em Assinar
              </button>
            </div>
          )}
          {qtdFilhosAtivos > 1 && primeiroPagamentoConhecido && (() => {
            const primeiro = primeiroPagamentoConhecido?.toDate
              ? primeiroPagamentoConhecido.toDate()
              : new Date(primeiroPagamentoConhecido);
            const libera = new Date(primeiro);
            const dia = libera.getUTCDate();
            libera.setUTCDate(1);
            libera.setUTCMonth(libera.getUTCMonth() + 1);
            const ultimo = new Date(Date.UTC(libera.getUTCFullYear(), libera.getUTCMonth() + 1, 0)).getUTCDate();
            libera.setUTCDate(Math.min(dia, ultimo));
            if (Date.now() < libera.getTime()) {
              return (
                <p style={{ margin: "12px 0 0", fontSize: "0.8rem", color: c.textoSub, lineHeight: 1.55 }}>
                  Remover definitivamente o perfil de um filho só é possível depois de 1 mês pagante.
                  Libera em {libera.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
                </p>
              );
            }
            return null;
          })()}
          {qtdFilhosAtivos > 1 && primeiroPagamentoConhecido && Date.now() >= (() => {
            const primeiro = primeiroPagamentoConhecido?.toDate
              ? primeiroPagamentoConhecido.toDate()
              : new Date(primeiroPagamentoConhecido);
            const libera = new Date(primeiro);
            const dia = libera.getUTCDate();
            libera.setUTCDate(1);
            libera.setUTCMonth(libera.getUTCMonth() + 1);
            const ultimo = new Date(Date.UTC(libera.getUTCFullYear(), libera.getUTCMonth() + 1, 0)).getUTCDate();
            libera.setUTCDate(Math.min(dia, ultimo));
            return libera.getTime();
          })() && (
            <div style={{ marginTop: 12 }}>
              {!excluirFilhoId ? (
                <button
                  onClick={() => {
                    setExcluirFilhoId(filhosAtivos[filhosAtivos.length - 1]?.id || "");
                    setExcluirEtapaFreio(true);
                    setExcluirMotivo("");
                    setExcluirMotivoTexto("");
                    setExcluirNomeDigitado("");
                    setExcluirEntendeu(false);
                    setErroExcluirFilho("");
                  }}
                  style={{ background: "none", border: "none", padding: 0, color: c.textoSub, fontWeight: 700, fontSize: "0.75rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", textDecoration: "underline" }}
                >
                  Remover o perfil de um filho
                </button>
              ) : (() => {
                const alvo = filhos.find((f) => f.id === excluirFilhoId);
                const nomeAlvo = alvo?.nome || "";
                const podeExcluir = excluirMotivo && excluirMotivoTexto.trim().length >= 20 &&
                  excluirNomeDigitado.trim().toLowerCase() === nomeAlvo.trim().toLowerCase() &&
                  excluirEntendeu && !excluindoFilho;
                const mensagemMotivacional = {
                  preco: `A gente sabe que nem sempre sobra. Mas educação é um investimento que volta em oportunidade: base forte hoje pode abrir portas amanhã para ${nomeAlvo}.`,
                  nao_usa_mais: `Às vezes a criança desanima por um tempo. Manter o perfil preserva o que ${nomeAlvo} já conquistou e deixa a porta aberta para retomar.`,
                  mudou_escola: `A rotina muda, mas aprender continua. Poucos minutos por dia podem manter ${nomeAlvo} avançando mesmo nas semanas corridas.`,
                  criado_por_engano: "Se este perfil foi criado por engano ou só para teste, continue apenas se tiver certeza de que não há progresso importante nele.",
                  outro: `Antes de apagar, pense no caminho que ${nomeAlvo} já fez. Esse progresso levou tempo para construir e não volta depois da remoção.`,
                }[excluirMotivo];
                if (excluirEtapaFreio) {
                  return (
                    <div style={{ border: `1.5px solid ${c.borda}`, borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box" }}>
                      <p style={{ margin: 0, fontSize: "0.72rem", fontWeight: 900, letterSpacing: "0.04em", color: c.accent }}>
                        ANTES DE REMOVER
                      </p>
                      <p style={{ margin: 0, fontSize: "1.05rem", fontWeight: 900, lineHeight: 1.3, color: c.texto }}>
                        Você vai apagar a caminhada de {nomeAlvo}
                      </p>
                      <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                        Qual perfil você pensou em remover?
                        <select value={excluirFilhoId} onChange={(ev) => setExcluirFilhoId(ev.target.value)}
                          style={{ display: "block", width: "100%", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
                          {filhosAtivos.map((f) => (
                            <option key={f.id} value={f.id}>{f.nome}</option>
                          ))}
                        </select>
                      </label>
                      <p style={{ margin: 0, fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
                        As missões feitas, o progresso, as medalhas e o histórico de {nomeAlvo} serão apagados de vez. Não dá para recuperar depois.
                      </p>
                      <div style={{ border: `1px solid ${c.borda}`, borderRadius: 12, padding: 14, background: c.card }}>
                        <p style={{ margin: "0 0 8px", fontSize: "0.86rem", fontWeight: 900, color: c.texto }}>
                          Sabemos que a realidade brasileira não é fácil.
                        </p>
                        <p style={{ margin: "0 0 8px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
                          Mesmo quando o dinheiro está curto, investir na educação de {nomeAlvo} é cuidar do futuro de {nomeAlvo}. Cada missão feita hoje ajuda a construir base, disciplina e confiança para os próximos anos.
                        </p>
                        <p style={{ margin: 0, fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
                          Remover o perfil apaga esse acompanhamento. Manter é continuar dando a {nomeAlvo} uma chance de avançar um pouco a cada dia.
                        </p>
                      </div>
                      <button
                        onClick={() => { setExcluirFilhoId(""); setExcluirEtapaFreio(false); setErroExcluirFilho(""); }}
                        style={{ width: "100%", padding: "13px 16px", borderRadius: 999, border: "none", background: c.accent, color: "#fff", fontWeight: 900, fontSize: "0.92rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", whiteSpace: "normal" }}
                      >
                        Manter o perfil de {nomeAlvo}
                      </button>
                      <button
                        onClick={() => setExcluirEtapaFreio(false)}
                        style={{ width: "100%", padding: "11px 16px", borderRadius: 999, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.textoSub, fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", whiteSpace: "normal" }}
                      >
                        Continuar para remover
                      </button>
                    </div>
                  );
                }
                return (
                  <div style={{ border: `1.5px solid ${c.borda}`, borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                    <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 800, color: c.texto }}>
                      Remover o perfil de um filho — leia antes
                    </p>
                    <p style={{ margin: 0, fontSize: "0.78rem", color: c.textoSub, lineHeight: 1.55 }}>
                      Isso apaga o acesso, as missões e todo o progresso do perfil removido, sem volta.
                      O teste grátis é do responsável: remover um perfil e criar outro não devolve os 5 dias grátis. Remover só é possível depois de 1 mês pagante.
                      O preço passa a ser de {rotuloFilhos(qtdFilhosAtivos - 1)} (R$ {precoFamilia(qtdFilhosAtivos - 1)}/mês),
                      ajustado na próxima cobrança do cartão ou na renovação do Pix.
                    </p>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                      Qual perfil será removido?
                      <select value={excluirFilhoId} onChange={(ev) => setExcluirFilhoId(ev.target.value)}
                        style={{ display: "block", width: "100%", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif" }}>
                        {filhosAtivos.map((f) => (
                          <option key={f.id} value={f.id}>{f.nome}</option>
                        ))}
                      </select>
                    </label>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                      Por que remover este perfil?
                      <select value={excluirMotivo} onChange={(ev) => setExcluirMotivo(ev.target.value)}
                        style={{ display: "block", width: "100%", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif" }}>
                        <option value="">Escolha um motivo</option>
                        <option value="nao_usa_mais">Não usa mais</option>
                        <option value="preco">Preço</option>
                        <option value="mudou_escola">Mudou de escola/rotina</option>
                        <option value="criado_por_engano">Perfil criado por engano/teste</option>
                        <option value="outro">Outro</option>
                      </select>
                    </label>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                      Conte com suas palavras (mínimo 20 letras)
                      <textarea value={excluirMotivoTexto} onChange={(ev) => setExcluirMotivoTexto(ev.target.value)} rows={3}
                        style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif" }} />
                      <span style={{ fontWeight: 600, color: c.textoSub }}>{excluirMotivoTexto.trim().length}/20</span>
                    </label>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: c.texto }}>
                      Digite o nome da criança para confirmar: {nomeAlvo}
                      <input value={excluirNomeDigitado} onChange={(ev) => setExcluirNomeDigitado(ev.target.value)}
                        style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 4, padding: 10, borderRadius: 10, border: `1.5px solid ${c.borda}`, background: c.card, color: c.texto, fontFamily: "'Nunito', sans-serif" }} />
                    </label>
                    <label style={{ fontSize: "0.78rem", color: c.texto, lineHeight: 1.5, display: "flex", gap: 8 }}>
                      <input type="checkbox" checked={excluirEntendeu} onChange={(ev) => setExcluirEntendeu(ev.target.checked)} />
                      Entendi que apaga acesso, missões e progresso de {nomeAlvo}, sem volta, e que o teste grátis não volta.
                    </label>
                    {mensagemMotivacional && (
                      <div style={{ border: `1px solid ${c.borda}`, borderRadius: 12, padding: 12, background: c.card }}>
                        <p style={{ margin: 0, fontSize: "0.82rem", color: c.texto, lineHeight: 1.55 }}>
                          {mensagemMotivacional}
                        </p>
                      </div>
                    )}
                    {erroExcluirFilho && <p role="alert" style={{ margin: 0, fontSize: "0.8rem", fontWeight: 700, color: "#DC2626" }}>{erroExcluirFilho}</p>}
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        disabled={!podeExcluir}
                        onClick={async () => {
                          setErroExcluirFilho("");
                          setExcluindoFilho(true);
                          try {
                            await httpsCallable(functions, "excluirFilho")({
                              codigoAcesso: excluirFilhoId,
                              motivo: excluirMotivo,
                              motivoTexto: excluirMotivoTexto,
                              nomeDigitado: excluirNomeDigitado,
                              entendeuApagaTudo: excluirEntendeu,
                            });
                            // Ajusta preço da próxima cobrança/renovação.
                            await sincronizarTrialComAparelho().catch(() => null);
                            const restante = filhosAtivos.find((f) => f.id !== excluirFilhoId);
                            if (restante) localStorage.setItem("eduplay_filho_selecionado", restante.id);
                            window.location.reload();
                          } catch (err) {
                            const msgExcl = String(err?.message || "");
                            setErroExcluirFilho(msgExcl.includes("PRAZO_1_MES:")
                              ? `Remover o perfil de um filho só é possível depois de 1 mês pagante. Libera em ${new Date(msgExcl.split("PRAZO_1_MES:")[1]).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`
                              : msgExcl.includes("SEM_PAGAMENTO_1_MES")
                                ? "Remover o perfil de um filho só é possível depois de 1 mês pagante."
                                : "Não consegui remover o perfil agora. Confira as respostas e tente de novo.");
                            setExcluindoFilho(false);
                          }
                        }}
                        style={{ padding: "10px 14px", borderRadius: 10, border: "none", background: podeExcluir ? "#DC2626" : c.borda, color: "#fff", fontWeight: 800, fontSize: "0.82rem", cursor: podeExcluir ? "pointer" : "not-allowed", fontFamily: "'Nunito', sans-serif" }}
                      >
                        {excluindoFilho ? "Removendo perfil…" : `Remover o perfil de ${nomeAlvo} definitivamente`}
                      </button>
                      <button
                        onClick={() => { setExcluirFilhoId(""); setExcluirEtapaFreio(false); setErroExcluirFilho(""); }}
                        style={{ padding: "10px 14px", borderRadius: 10, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.82rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}
                      >
                        Voltar, não remover
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
        )}

        {/* Status da conta: teste grátis ativo / conta ativa / conta pendente */}
        <CardStatusConta
          c={c}
          escuro={e}
          planoAtivo={filhos.some((f) => planoAtivoCliente(f).ativo)}
          diasTrial={trialCarregado ? (diasTrial ?? 0) : null}
          precoTexto={`R$ ${precoFamilia(qtdFilhosAtivos)}/mês para ${rotuloFilhos(qtdFilhosAtivos)}`}
          aoAssinar={() => setSecao("assinar")}
        />

        {contaPendente && perfisGuardados.length > 0 && (
          <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 16px", boxSizing: "border-box" }}>
            <p style={{ margin: "0 0 8px", fontSize: "0.9rem", fontWeight: 900, color: c.texto }}>
              Perfis guardados
            </p>
            {perfisGuardados.map((f) => (
              <p key={f.id} style={{ margin: "0 0 8px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
                <strong style={{ color: c.texto }}>{f.nome || "Filho"}</strong> está guardado, fora do preço e sem acesso.
                Perfil, missões, progresso, foto e código estão preservados. Para reativar, primeiro adquira um plano pago vigente em Assinar; reativar não devolve o teste grátis.
              </p>
            ))}
          </div>
        )}

        {/* Banner trial dia 4 — 1 dia restante */}
        {diasTrial === 1 && (
          <div
            style={{
              background: "#E1F5EE",
              border: "1px solid #5DCAA5",
              borderRadius: 16,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              animation: "fadeIn 0.3s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <span style={{ fontSize: "1.5rem", flexShrink: 0 }}>🌱</span>
              <div>
                <p
                  style={{
                    fontSize: "0.88rem",
                    fontWeight: 800,
                    color: "#085041",
                    margin: "0 0 4px",
                    lineHeight: 1.4,
                  }}
                >
                  {filho?.nome?.split(" ")[0]} tem 1 dia útil grátis
                  restante.
                </p>
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "#0F6E56",
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  O hábito que vocês construíram juntos pode continuar — por{" "}
                  {textoPorDia(qtdFilhosAtivos)} no plano família.
                </p>
              </div>
            </div>
            <button
              onClick={() => setSecao("assinar")}
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: 30,
                border: "none",
                background: "#0F6E56",
                color: "#E1F5EE",
                fontWeight: 800,
                fontSize: "0.88rem",
                cursor: "pointer",
                fontFamily: "'Nunito', sans-serif",
              }}
            >
              Assinar agora
            </button>
          </div>
        )}

        {/* Banner trial encerrado (diasRestantes 0 = acesso da criança já bloqueado) */}
        {diasTrial === 0 && !planoFamiliaAtual.cartaoAgendado && !planoFamiliaAtual.ativo && (
          <div
            style={{
              background: "#FAEEDA",
              border: "1px solid #EF9F27",
              borderRadius: 16,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              animation: "fadeIn 0.3s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <span style={{ fontSize: "1.5rem", flexShrink: 0 }}>🕯️</span>
              <div>
                <p
                  style={{
                    fontSize: "0.88rem",
                    fontWeight: 800,
                    color: "#633806",
                    margin: "0 0 4px",
                    lineHeight: 1.4,
                  }}
                >
                  Os 5 dias úteis grátis já foram usados neste e-mail ou neste aparelho.
                </p>
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "#854F0B",
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  As missões novas estão pausadas até a assinatura: R${" "}
                  {precoFamilia(qtdFilhosAtivos)}/mês para{" "}
                  {rotuloFilhos(qtdFilhosAtivos)}, no Pix ou cartão. O
                  progresso de {filho?.nome?.split(" ")[0]} continua salvo.
                </p>
              </div>
            </div>
            <button
              onClick={() => setSecao("assinar")}
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: 30,
                border: "none",
                background: "#BA7517",
                color: "#FAEEDA",
                fontWeight: 800,
                fontSize: "0.88rem",
                cursor: "pointer",
                fontFamily: "'Nunito', sans-serif",
              }}
            >
              Assinar e liberar as missões
            </button>
          </div>
        )}


        {/* Card de carência do cartão — cobrança recusada, 3 dias para
            regularizar sem interromper. Plantinha animada; botão leva
            a Assinar com cartão pré-selecionado. Some ao regularizar. */}
        {avisoCarencia && (
          <div
            style={{
              background: e ? "linear-gradient(135deg,#12352B,#1A2B3C)" : "linear-gradient(135deg,#E1F5EE,#FFF7E6)",
              border: "2px solid #5DCAA5",
              borderRadius: 18,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              animation: "fadeIn 0.3s ease",
              boxSizing: "border-box",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span
                aria-hidden="true"
                style={{
                  fontSize: "2rem", lineHeight: 1, flexShrink: 0,
                  display: "inline-block",
                  animation: "flutuar 2.4s ease-in-out infinite",
                }}
              >
                🌱
              </span>
              <div style={{ minWidth: 0 }}>
                <span style={{
                  display: "inline-block", background: "#0F6E56", color: "#E1F5EE",
                  borderRadius: 999, padding: "5px 11px", fontSize: "0.72rem",
                  fontWeight: 900, letterSpacing: 0.4, lineHeight: 1.3,
                }}>
                  {avisoCarencia.selo}
                </span>
                <p style={{
                  fontSize: "1.02rem", fontWeight: 900,
                  color: e ? "#E8F4F8" : "#085041", margin: "6px 0 0", lineHeight: 1.4,
                }}>
                  {avisoCarencia.titulo}
                </p>
              </div>
            </div>
            <p style={{
              fontSize: "0.86rem", color: e ? "#C7E8DC" : "#0F5132",
              margin: 0, lineHeight: 1.6,
            }}>
              {avisoCarencia.texto}
            </p>
            <button
              onClick={() => abrirAssinarComMetodo("cartao")}
              style={{
                width: "100%", minHeight: 52, padding: "13px 16px",
                borderRadius: 30, border: "none", background: "#0F6E56",
                color: "#E1F5EE", fontWeight: 900, fontSize: "0.94rem",
                cursor: "pointer", fontFamily: "'Nunito', sans-serif",
                lineHeight: 1.35, boxSizing: "border-box",
              }}
            >
              {avisoCarencia.botao}
            </button>
            <p style={{
              fontSize: "0.78rem", color: e ? "#9FB8C6" : "#4F6B7A",
              margin: 0, lineHeight: 1.55, textAlign: "center",
            }}>
              {avisoCarencia.nota}
            </p>
          </div>
        )}

        {/* Card de renovação do Pix — última semana, sem cartão ativo/agendado */}
        {avisoRenovacao && !pixExpirado && (
          <div
            style={{
              background: e ? "linear-gradient(135deg,#12352B,#1A2B3C)" : "linear-gradient(135deg,#E1F5EE,#FFF7E6)",
              border: "2px solid #5DCAA5",
              borderRadius: 18,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              animation: "fadeIn 0.3s ease",
              boxSizing: "border-box",
            }}
          >
            <span style={{
              alignSelf: "flex-start", background: "#0F6E56", color: "#E1F5EE",
              borderRadius: 999, padding: "5px 11px", fontSize: "0.72rem",
              fontWeight: 900, letterSpacing: 0.4, lineHeight: 1.3,
            }}>
              🌱 {avisoRenovacao.selo}
            </span>
            <p style={{
              fontSize: "1.02rem", fontWeight: 900,
              color: e ? "#E8F4F8" : "#085041", margin: 0, lineHeight: 1.4,
            }}>
              {avisoRenovacao.titulo}
            </p>
            <p style={{
              fontSize: "0.86rem", color: e ? "#C7E8DC" : "#0F5132",
              margin: 0, lineHeight: 1.6,
            }}>
              {avisoRenovacao.texto}
            </p>
            <p style={{
              fontSize: "0.86rem", color: e ? "#E8F4F8" : "#1A2B3C",
              margin: 0, lineHeight: 1.6, fontWeight: 700,
            }}>
              {avisoRenovacao.textoCartao}
            </p>
            <button
              onClick={() => abrirAssinarComMetodo("cartao")}
              style={{
                width: "100%", minHeight: 52, padding: "13px 16px",
                borderRadius: 30, border: "none", background: "#0F6E56",
                color: "#E1F5EE", fontWeight: 900, fontSize: "0.94rem",
                cursor: "pointer", fontFamily: "'Nunito', sans-serif",
                lineHeight: 1.35, boxSizing: "border-box",
              }}
            >
              {avisoRenovacao.botaoCartao}
            </button>
            <button
              onClick={() => abrirAssinarComMetodo("pix")}
              style={{
                width: "100%", minHeight: 50, padding: "12px 16px",
                borderRadius: 30, border: "2px solid #5DCAA5",
                background: "transparent", color: e ? "#A7E8D2" : "#085041",
                fontWeight: 900, fontSize: "0.9rem", cursor: "pointer",
                fontFamily: "'Nunito', sans-serif", lineHeight: 1.35,
                boxSizing: "border-box",
              }}
            >
              {avisoRenovacao.botaoPix}
            </button>
            <p style={{
              fontSize: "0.78rem", color: e ? "#9FB8C6" : "#4F6B7A",
              margin: 0, lineHeight: 1.55, textAlign: "center",
            }}>
              {avisoRenovacao.nota}
            </p>
          </div>
        )}

        {/* Banner PIX expirado */}
        {pixExpirado && (
          <div
            style={{
              background: "#E6F1FB",
              border: "1px solid #85B7EB",
              borderRadius: 16,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              animation: "fadeIn 0.3s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <span style={{ fontSize: "1.5rem", flexShrink: 0 }}>💙</span>
              <div>
                <p
                  style={{
                    fontSize: "0.88rem",
                    fontWeight: 800,
                    color: "#042C53",
                    margin: "0 0 4px",
                    lineHeight: 1.4,
                  }}
                >
                  O acesso de {filho?.nome?.split(" ")[0]} foi pausado.
                </p>
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "#185FA5",
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  Tudo que ele aprendeu está salvo, esperando por ele. Migre
                  para o cartão e garanta acesso automático todo mês — cancele
                  no Mercado Pago quando quiser, sem burocracia.
                </p>
              </div>
            </div>
            <button
              onClick={() => setSecao("assinar")}
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: 30,
                border: "none",
                background: "#185FA5",
                color: "#E6F1FB",
                fontWeight: 800,
                fontSize: "0.88rem",
                cursor: "pointer",
                fontFamily: "'Nunito', sans-serif",
              }}
            >
              💳 Reativar com cartão — R${precoFamilia(qtdFilhosAtivos)}/mês
            </button>
          </div>
        )}

        {/* Assinatura cancelada, acesso até o fim do período pago */}
        {planoAtivoCliente(filho).cancelada && (
          <div style={{ background: "#FAEEDA", border: "1px solid #EF9F27", borderRadius: 16, padding: 16, boxSizing: "border-box" }}>
            <p style={{ fontSize: "0.88rem", fontWeight: 800, color: "#633806", margin: "0 0 4px", lineHeight: 1.4 }}>
              Assinatura cancelada — sem nova cobrança.
            </p>
            <p style={{ fontSize: "0.8rem", color: "#854F0B", margin: 0, lineHeight: 1.5 }}>
              O acesso continua ativo até{" "}
              {planoAtivoCliente(filho).acessoAte?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })},
              fim do período já pago. Depois dessa data, o acesso é
              bloqueado até uma nova assinatura.
            </p>
          </div>
        )}

        {/* flexWrap: com a fonte maior as 6 abas quebram em duas
            fileiras em vez de transbordar para fora da tela (o body tem
            overflow-x clip e as últimas abas ficavam inclicáveis). */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[
            { id: "visao", label: "Visão", icone: "📊" },
            { id: "missoes", label: "Missões", icone: "🤖" },
            { id: "relatorio", label: "Relatório", icone: "📋" },
            { id: "orientacao", label: "Família", icone: "💡" },
            { id: "config", label: "Config", icone: "⚙️" },
            { id: "assinar", label: "Assinar", icone: "🚀" },
          ].filter((aba) => !contaPendente || ["visao", "assinar"].includes(aba.id)).map((aba) => (
            <button
              key={aba.id}
              onClick={() => { setSecao(aba.id); if (aba.id === "visao") { window.__eduplayAbrirMensagens = true; setTimeout(() => window.dispatchEvent(new Event("eduplay-abrir-mensagens")), 60); } }}
              style={{
                // 3 por fileira: cabe "Relatório" mesmo com fonte 22px,
                // sem cortar nem empurrar aba para fora da tela.
                flex: "1 1 30%",
                minWidth: 0,
                boxSizing: "border-box",
                padding: "10px 4px",
                borderRadius: 12,
                border: `2px solid ${secao === aba.id ? c.accent : c.borda}`,
                background: secao === aba.id ? `${c.accent}15` : "transparent",
                color: secao === aba.id ? c.accent : c.textoSub,
                fontWeight: 800,
                fontSize: "0.78rem",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
                touchAction: "manipulation",
              }}
            >
              <span style={{ fontSize: "1.2rem", lineHeight: 1.1 }}>{aba.icone}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {aba.label}
                {aba.id === "visao" && <SeloMensagensNaoLidas uid={userPai?.uid} />}
              </span>
            </button>
          ))}
        </div>

        <PopupMissoesPausa aberto={popupPausa} fechar={() => setPopupPausa(false)} />
        {secao === "visao" && !contaPendente && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
              animation: "fadeIn 0.3s ease",
            }}
          >
            {/* Card link acesso - TOPO */}
            <div
              style={{
                background: e
                  ? "linear-gradient(135deg,#0F2027,#1A3A4A)"
                  : "linear-gradient(135deg,#E8F8FF,#F0FFF8)",
                border: `2px solid ${c.azul}55`,
                borderRadius: 18,
                padding: "18px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: -10,
                  right: -10,
                  fontSize: "5rem",
                  opacity: 0.06,
                  pointerEvents: "none",
                }}
              >
                📱
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <span style={{ fontSize: "1.4rem" }}>📲</span>
                <div>
                  <p
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 900,
                      color: c.azul,
                      margin: 0,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                    }}
                  >
                    Acesso do seu filho
                  </p>
                  <p
                    style={{
                      fontSize: "0.72rem",
                      color: c.textoSub,
                      margin: "2px 0 0",
                      fontWeight: 600,
                    }}
                  >
                    Envie este link para{" "}
                    {filho?.nome?.split(" ")[0] || "sua criança"} acessar as
                    missões
                  </p>
                </div>
              </div>
              <div
                style={{
                  background: e ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                  borderRadius: 12,
                  padding: "12px 14px",
                  marginBottom: 12,
                }}
              >
                <p
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 800,
                    color: e ? "#7DD3FC" : "#0369A1",
                    margin: "0 0 8px",
                  }}
                >
                  Como funciona?
                </p>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  {[
                    {
                      n: "1",
                      txt: "Copie o link abaixo ou envie pelo WhatsApp",
                    },
                    {
                      n: "2",
                      txt: `${filho?.nome?.split(" ")[0] || "sua criança"} abre o link no celular ou computador`,
                    },
                    {
                      n: "3",
                      txt: "As missões do dia já estarão esperando por ele!",
                    },
                  ].map(({ n, txt }) => (
                    <div
                      key={n}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          minWidth: 20,
                          height: 20,
                          borderRadius: "50%",
                          background: c.azul,
                          color: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "0.65rem",
                          fontWeight: 900,
                          flexShrink: 0,
                        }}
                      >
                        {n}
                      </div>
                      <p
                        style={{
                          fontSize: "0.75rem",
                          color: c.textoSub,
                          margin: 0,
                          lineHeight: 1.4,
                          fontWeight: 600,
                        }}
                      >
                        {txt}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div
                style={{
                  background: c.card2,
                  borderRadius: 10,
                  padding: "10px 14px",
                  fontSize: "0.78rem",
                  color: c.textoSub,
                  fontFamily: "monospace",
                  marginBottom: 12,
                  wordBreak: "break-all",
                  border: `1px solid ${c.borda}`,
                }}
              >
                eduplay.olloapp.com.br/agente/
                {gerarSlug(filho?.nome, filho?.id)}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={copiarLink}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: 10,
                    border: `2px solid ${c.borda}`,
                    background: linkCopiado ? `${c.accent}15` : "transparent",
                    color: linkCopiado ? c.accent : c.textoSub,
                    fontWeight: 800,
                    fontSize: "0.82rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  {linkCopiado ? "Copiado!" : "Copiar"}
                </button>
                <button
                  onClick={compartilharWhatsApp}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: 10,
                    border: "none",
                    background: "#0E7A5F",
                    color: "#fff",
                    fontWeight: 900,
                    fontSize: "0.82rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  WhatsApp
                </button>
              </div>
              {msgAcesso && (
                <p style={{ margin: "10px 0 0", fontSize: "0.82rem", fontWeight: 700, color: c.texto, lineHeight: 1.5 }}>
                  ⚠️ {msgAcesso}
                </p>
              )}
              {/* Chave de entrada ≠ plano: as duas linhas juntas, sempre,
                  para ninguém achar que renovar a chave libera missões. */}
              {(() => {
                const chave = textoChaveEntrada(
                  acessoRenovado
                    ? new Date(Date.now() + 180 * 24 * 60 * 60 * 1000)
                    : filho?.acessoLiberado?.expiraEm,
                );
                const plano = textoPlano({
                  planoAtivo: planoAtivoCliente(filho),
                  diasTrial,
                });
                const linha = (info, destaque) => (
                  <div style={{ boxSizing: "border-box", minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 900, lineHeight: 1.45, color: destaque ? (e ? "#FCA5A5" : "#991B1B") : c.texto, overflowWrap: "break-word" }}>
                      {info.titulo}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "0.8rem", fontWeight: 600, lineHeight: 1.5, color: c.textoSub, overflowWrap: "break-word" }}>
                      {info.detalhe}
                    </p>
                  </div>
                );
                return (
                  <div
                    style={{
                      marginTop: 12,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      background: e ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                      border: `1.5px solid ${plano.bloqueado ? (e ? "#7F1D1D" : "#FECACA") : c.borda}`,
                      borderRadius: 12,
                      padding: "12px 14px",
                      boxSizing: "border-box",
                    }}
                  >
                    {linha(chave, chave.vencida)}
                    {linha(plano, plano.bloqueado)}
                    {plano.bloqueado && (
                      <button
                        onClick={() => setSecao("assinar")}
                        style={{
                          width: "100%",
                          minHeight: 44,
                          padding: "10px",
                          borderRadius: 10,
                          border: "none",
                          background: c.accent,
                          color: "#04382C",
                          fontWeight: 900,
                          fontSize: "0.85rem",
                          lineHeight: 1.3,
                          whiteSpace: "normal",
                          cursor: "pointer",
                          fontFamily: "'Nunito', sans-serif",
                        }}
                      >
                        Assinar e liberar as missões
                      </button>
                    )}
                  </div>
                );
              })()}
              <button
                onClick={async () => {
                  try {
                    await renovarAcessoLiberado(filho.id, userPai.uid);
                    setAcessoRenovado(true);
                    setMsgAcesso("");
                  } catch {
                    setAcessoRenovado(false);
                    setMsgAcesso("Não consegui renovar a chave de entrada agora. Confira a conexão e tente de novo.");
                  }
                }}
                style={{
                  width: "100%",
                  minHeight: 44,
                  marginTop: 8,
                  padding: "10px",
                  borderRadius: 10,
                  border: `2px solid ${c.borda}`,
                  background: "transparent",
                  color: c.textoSub,
                  fontWeight: 800,
                  fontSize: "0.82rem",
                  lineHeight: 1.35,
                  whiteSpace: "normal",
                  cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif",
                }}
              >
                {acessoRenovado
                  ? `🔑 Chave de entrada renovada ✓ válida até ${new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`
                  : "🔑 Renovar chave de entrada da criança (180 dias)"}
              </button>
            </div>

            {/* Banner motivacional - filho inativo hoje */}
            {missoesHoje === 0 && totalMissoes === 0 && (
              <div
                style={{
                  background: e ? "rgba(0,212,170,0.08)" : "#F0FFF8",
                  border: `1.5px solid ${c.accent}33`,
                  borderRadius: 14,
                  padding: "14px 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <span style={{ fontSize: "1.8rem" }}>👋</span>
                <div>
                  <p
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 800,
                      color: c.accent,
                      margin: 0,
                    }}
                  >
                    {filho?.nome?.split(" ")[0]} ainda não começou hoje!
                  </p>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: c.textoSub,
                      margin: "2px 0 0",
                    }}
                  >
                    Envie o link agora e inicie a primeira missão do dia juntos.
                  </p>
                </div>
                <button
                  onClick={copiarLink}
                  style={{
                    marginLeft: "auto",
                    minHeight: 44,
                    padding: "8px 12px",
                    background: c.accent,
                    color: "#04382C",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 800,
                    fontSize: "0.78rem",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  {linkCopiado ? "Link copiado!" : "Copiar link"}
                </button>
              </div>
            )}

            {/* Card do agente */}
            <div
              style={{
                background: `linear-gradient(135deg, ${e ? "#0D2137" : "#E8F7FF"}, ${e ? "#1A3A52" : "#F0FFF8"})`,
                borderRadius: 20,
                padding: "20px",
                border: `2px solid ${c.accent}33`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  marginBottom: 16,
                }}
              >
                <div style={{ position: "relative" }}>
                  <button
                    type="button"
                    aria-label="Foto ou avatar da criança"
                    aria-expanded={mostrarAvatares}
                    onClick={() => setMostrarAvatares(!mostrarAvatares)}
                    style={{
                      width: 56,
                      height: 56,
                      padding: 0,
                      borderRadius: "50%",
                      background: `${c.accent}22`,
                      border: `2px solid ${c.accent}44`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.8rem",
                      cursor: "pointer",
                      position: "relative",
                    }}
                  >
                    <AvatarCrianca fotoUrl={fotoFilhoUrl} avatar={avatarFilho} nome={filho?.nome} tamanho={52} borda="transparent" />
                    <div
                      style={{
                        position: "absolute",
                        bottom: 0,
                        right: 0,
                        background: c.accent,
                        borderRadius: "50%",
                        width: 18,
                        height: 18,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "0.6rem",
                      }}
                    >
                      ✏️
                    </div>
                  </button>
                  {mostrarAvatares && (
                    <div
                      style={{
                        position: "absolute",
                        top: 64,
                        left: 0,
                        zIndex: 99,
                        background: c.card,
                        border: `1.5px solid ${c.borda}`,
                        borderRadius: 16,
                        padding: 12,
                        display: "grid",
                        gridTemplateColumns: "repeat(4,1fr)",
                        gap: 8,
                        boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
                        width: 248,
                        maxWidth: "calc(100vw - 48px)",
                        maxHeight: "min(70dvh, 520px)",
                        overflowY: "auto",
                        boxSizing: "border-box",
                      }}
                    >
                      <div style={{ gridColumn: "1 / -1" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <p style={{ margin: 0, fontSize: "0.72rem", fontWeight: 900, color: c.texto }}>
                            Foto da criança
                          </p>
                          <button
                            type="button"
                            aria-label="Fechar foto e avatares"
                            onClick={() => setMostrarAvatares(false)}
                            style={{ width: 44, height: 44, margin: "-8px -8px -8px 0", border: "none", background: "transparent", color: c.textoSub, fontSize: "1rem", cursor: "pointer" }}
                          >
                            ✕
                          </button>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          id="fotoFilhoInput"
                          style={{ display: "none" }}
                          onChange={async (ev) => {
                            const file = ev.target.files?.[0];
                            ev.target.value = "";
                            if (!file || !filho?.id || enviandoFotoFilho) return;
                            const filhoFotoId = filho.id;
                            const problema = validarArquivoFoto(file);
                            if (problema) {
                              setMsgFotoFilho(problema);
                              return;
                            }
                            setEnviandoFotoFilho(true);
                            setMsgFotoFilho("");
                            let etapa = "ler";
                            try {
                              // Foto comprimida guardada no próprio perfil
                              // (data URL): sem depender do Storage, que
                              // era a peça que fazia o envio falhar.
                              const url = await fotoParaDataUrl(file, { lado: 256, quadrada: true });
                              etapa = "salvar";
                              const { db } = await import("../services/firebaseDb");
                              const { doc, setDoc } = await import("firebase/firestore");
                              await setDoc(doc(db, "criancas", filhoFotoId), { fotoUrl: url }, { merge: true });
                              if (filho?.id === filhoFotoId) {
                                setFotoFilhoUrl(url);
                                setMsgFotoFilho("Foto salva! Ela aparece na tela da criança.");
                                setMostrarAvatares(false);
                              }
                            } catch (err) {
                              console.error("[foto-crianca]", etapa, err?.code || err?.message);
                              setMsgFotoFilho(mensagemErroFoto(err, etapa));
                            }
                            setEnviandoFotoFilho(false);
                          }}
                        />
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            disabled={enviandoFotoFilho}
                            onClick={() => document.getElementById("fotoFilhoInput")?.click()}
                            style={{ flex: "1 1 120px", minWidth: 0, minHeight: 44, boxSizing: "border-box", padding: "9px 10px", borderRadius: 10, border: `1.5px solid ${c.accent}`, background: `${c.accent}18`, color: c.texto, fontWeight: 900, fontSize: "0.78rem", cursor: "pointer" }}
                          >
                            {enviandoFotoFilho ? "Enviando..." : fotoFilhoUrl ? "Trocar foto" : "Enviar foto"}
                          </button>
                          {fotoFilhoUrl && (
                            <button
                              type="button"
                              disabled={enviandoFotoFilho}
                              onClick={async () => {
                                setEnviandoFotoFilho(true);
                                try {
                                  const { db } = await import("../services/firebaseDb");
                                  const { doc, setDoc } = await import("firebase/firestore");
                                  await setDoc(doc(db, "criancas", filho.id), { fotoUrl: null }, { merge: true });
                                  setFotoFilhoUrl(null);
                                  setMsgFotoFilho("Foto removida.");
                                } catch (err) {
                                  setMsgFotoFilho(mensagemErroFoto(err, "salvar").replace("Não consegui salvar a foto no perfil.", "Não consegui remover a foto do perfil."));
                                }
                                setEnviandoFotoFilho(false);
                              }}
                              style={{ flex: "1 1 90px", minWidth: 0, minHeight: 44, boxSizing: "border-box", padding: "9px 10px", borderRadius: 10, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.78rem", cursor: "pointer" }}
                            >
                              Remover
                            </button>
                          )}
                        </div>
                        {msgFotoFilho && (
                          <p style={{ margin: "6px 0 0", fontSize: "0.72rem", color: c.textoSub, lineHeight: 1.45 }}>{msgFotoFilho}</p>
                        )}
                        {fotoFilhoUrl ? (
                          <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 2px" }}>
                            <AvatarCrianca fotoUrl={fotoFilhoUrl} nome={filho?.nome} tamanho={96} borda="transparent" />
                          </div>
                        ) : (
                          <p style={{ margin: "10px 0 2px", fontSize: "0.72rem", fontWeight: 900, color: c.texto }}>
                            Ou escolha um avatar ilustrado
                          </p>
                        )}
                      </div>
                      {!fotoFilhoUrl && AVATARES_SVG.map((av) => (
                        <button
                          type="button"
                          key={av.id}
                          title={av.nome}
                          aria-label={`Avatar ${av.nome}`}
                          disabled={enviandoFotoFilho}
                          onClick={async () => {
                            try {
                              const { db } = await import("../services/firebaseDb");
                              const { doc, setDoc } = await import("firebase/firestore");
                              await setDoc(doc(db, "criancas", filho.id), { avatar: av.id, fotoUrl: null }, { merge: true });
                              setAvatarFilho(av.id);
                              setFotoFilhoUrl(null);
                              setMsgFotoFilho("");
                              setMostrarAvatares(false);
                            } catch (err) {
                              setMsgFotoFilho("Não consegui salvar o avatar. Confira a conexão e toque de novo.");
                            }
                          }}
                          style={{
                            cursor: "pointer",
                            minWidth: 44,
                            minHeight: 44,
                            padding: 3,
                            borderRadius: 10,
                            background: avatarFilho === av.id && !fotoFilhoUrl ? `${c.accent}22` : "transparent",
                            border: avatarFilho === av.id && !fotoFilhoUrl ? `1.5px solid ${c.accent}` : "1.5px solid transparent",
                            display: "flex",
                            justifyContent: "center",
                          }}
                        >
                          <AvatarCrianca avatar={av.id} tamanho={42} borda="transparent" />
                        </button>
                      ))}
                      {!fotoFilhoUrl && [
                        // Sem repetir os ilustrados acima (astronauta, raposa,
                        // robô, dragão, panda e estrela já estão em SVG).
                        "🦸",
                        "🧙",
                        "👨‍💻",
                        "🧒",
                        "👧",
                        "🦁",
                        "🐯",
                        "🦋",
                        "⚡",
                        "🔥",
                      ].map((em) => (
                        <button
                          type="button"
                          key={em}
                          aria-label={`Avatar ${em}`}
                          disabled={enviandoFotoFilho}
                          onClick={async () => {
                            try {
                              const { db } =
                                await import("../services/firebaseDb");
                              const { doc, setDoc } =
                                await import("firebase/firestore");
                              await setDoc(
                                doc(db, "criancas", filho.id),
                                { avatar: em, fotoUrl: null },
                                { merge: true },
                              );
                              setAvatarFilho(em);
                              setFotoFilhoUrl(null);
                              setMsgFotoFilho("");
                              setMostrarAvatares(false);
                            } catch (err) {
                              setMsgFotoFilho("Não consegui salvar o avatar. Confira a conexão e toque de novo.");
                            }
                          }}
                          style={{
                            fontSize: "1.5rem",
                            textAlign: "center",
                            cursor: "pointer",
                            minWidth: 44,
                            minHeight: 44,
                            background: "transparent",
                            padding: 4,
                            borderRadius: 8,
                            background:
                              avatarFilho === em
                                ? `${c.accent}22`
                                : "transparent",
                            border:
                              avatarFilho === em
                                ? `1.5px solid ${c.accent}`
                                : "1.5px solid transparent",
                          }}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p
                    style={{
                      fontSize: "0.72rem",
                      color: c.accent,
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                      margin: 0,
                    }}
                  >
                    {sequenciaAtual(progresso, filho) >= 2 ? `${sequenciaAtual(progresso, filho)} dias seguidos de estudo! 🔥` : "Agente Ativo"}
                  </p>
                  <h2
                    style={{
                      fontFamily: "'Fredoka', sans-serif",
                      fontSize: "1.4rem",
                      color: c.texto,
                      margin: "2px 0 0",
                    }}
                  >
                    {filho?.nome || "Agente"}
                  </h2>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: c.textoSub,
                      margin: 0,
                    }}
                  >
                    {SERIES.find((s) => s.id === (filho ? serieEfetiva(filho) : config.serie))?.label}
                  </p>
                </div>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: 8,
                }}
              >
                {[
                  { label: "Concluídas", valor: totalConcluidas, icone: "🎯" },
                  // feitas hoje / missões do dia (geradas hoje)
                  { label: "Feitas hoje", valor: `${concluidasHoje}/${Math.max(missoesHoje, concluidasHoje)}`, icone: "📅" },
                  {
                    label: "Dias de estudo",
                    valor: totalDiasAtivosProgresso(progresso, { missoes: missoesTodas, sessoes: sessoesQuiz }),
                    icone: "🔥",
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    style={{
                      background: c.card,
                      borderRadius: 14,
                      padding: "10px 8px",
                      textAlign: "center",
                      border: `1.5px solid ${c.borda}`,
                    }}
                  >
                    <div style={{ fontSize: "1.1rem", marginBottom: 3 }}>
                      {m.icone}
                    </div>
                    <div
                      style={{
                        fontFamily: "'Fredoka', sans-serif",
                        fontSize: "1.3rem",
                        color: c.accent,
                        fontWeight: 800,
                        lineHeight: 1,
                      }}
                    >
                      {m.valor}
                    </div>
                    <div
                      style={{
                        fontSize: "0.62rem",
                        color: c.textoSub,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        marginTop: 2,
                      }}
                    >
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Resumo rápido — sempre visível, sem precisar clicar em nada */}
            <div
              style={{
                background: c.card,
                border: `1.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: "14px 16px",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              {(() => {
                const sessoesOrd = [
                  ...(Array.isArray(sessoesQuiz) ? sessoesQuiz : []),
                ].sort((a, b) => {
                  const dataA = a.criadoEm?.toDate
                    ? a.criadoEm.toDate().getTime()
                    : new Date(a.criadoEm).getTime();
                  const dataB = b.criadoEm?.toDate
                    ? b.criadoEm.toDate().getTime()
                    : new Date(b.criadoEm).getTime();
                  return dataB - dataA;
                });
                // Só as atividades desta semana (desde segunda, fuso SP) — antes eram as 7 últimas de sempre
                const segundaSP = inicioSemanaSP();
                const semana = sessoesOrd.filter((s) => {
                  const dt = s.criadoEm?.toDate ? s.criadoEm.toDate() : new Date(s.criadoEm);
                  return !isNaN(dt) && dt.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) >= segundaSP;
                });
                const mediaSemana =
                  semana.length > 0
                    ? Math.round(
                        semana.reduce((a, s) => a + (s.percentual || 0), 0) /
                          semana.length,
                      )
                    : null;
                return (
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ fontSize: "1.4rem" }}>🎯</div>
                    <div style={{ flex: 1 }}>
                      <p
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          color: c.textoSub,
                          textTransform: "uppercase",
                          letterSpacing: 1,
                          margin: "0 0 2px",
                        }}
                      >
                        Placar da semana
                      </p>
                      <p style={{ fontSize: "0.85rem", fontWeight: 700, color: c.texto, margin: 0 }}>
                        {mediaSemana !== null
                          ? `${semana.length} atividade${semana.length !== 1 ? "s" : ""} — média de ${mediaSemana}% de acertos`
                          : "Ainda sem atividades essa semana"}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {nivelDesempenho === "ruim" && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 12,
                    background: "#EF444415",
                    border: "1.5px solid #EF444433",
                  }}
                >
                  <div style={{ fontSize: "1.2rem" }}>💪</div>
                  <p style={{ fontSize: "0.8rem", color: c.texto, margin: 0, lineHeight: 1.5 }}>
                    {mensagemIA ||
                      `${filho?.nome?.split(" ")[0] || "sua criança"} está com dificuldade na atividade mais recente — vale conversar sobre isso hoje.`}
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={() => setVerDetalhesFilho((v) => !v)}
              style={{
                width: "100%",
                padding: "11px 16px",
                borderRadius: 12,
                border: `1.5px solid ${c.borda}`,
                background: "transparent",
                color: c.accent,
                fontWeight: 800,
                fontSize: "0.82rem",
                cursor: "pointer",
                fontFamily: "'Nunito', sans-serif",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              {verDetalhesFilho ? "▲ Ver menos" : "▼ Ver detalhes"}
            </button>

            {/* Indicar para outro pai: visível na Visão, sem precisar
                expandir detalhes (conferência 28/12: ninguém achava). */}
            {totalConcluidas > 0 && (
              <button
                type="button"
                aria-expanded={Boolean(previaCompartilhar)}
                onClick={compartilharOrgulhoWhatsApp}
                style={{
                  width: "100%", minHeight: 48, padding: "13px 16px", borderRadius: 14,
                  border: "none", background: "linear-gradient(135deg, #0E7A5F, #075E54)",
                  color: "#fff", fontWeight: 800, fontSize: "0.88rem", cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif", display: "flex",
                  alignItems: "center", justifyContent: "center", gap: 8,
                  boxShadow: "0 4px 14px rgba(37,211,102,0.35)",
                }}
              >
                📲 Compartilhar progresso com outro responsável
              </button>
            )}
            {previaCompartilhar && (
              <div id="previa-compartilhar-progresso" style={{
                background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16,
                padding: "14px", display: "flex", flexDirection: "column", gap: 10,
              }}>
                <p style={{ margin: 0, fontWeight: 900, color: c.texto, fontSize: "0.9rem" }}>
                  Prévia da mensagem
                </p>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: c.texto, fontSize: "0.85rem", lineHeight: 1.55, background: c.card2, border: `1px solid ${c.borda}`, borderRadius: 12, padding: "10px 12px" }}>
                  {previaCompartilhar}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button type="button" disabled={compartilhando} onClick={compartilharPreviaAgora}
                    style={{ flex: "1 1 150px", minHeight: 48, padding: "11px 12px", borderRadius: 12, border: "none", background: c.accent, color: e ? "#06231D" : "#fff", fontWeight: 900, cursor: compartilhando ? "wait" : "pointer", fontFamily: "'Nunito', sans-serif" }}>
                    {compartilhando ? "Preparando…" : "Compartilhar agora"}
                  </button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(previaCompartilhar)}`} target="_blank" rel="noopener noreferrer"
                    style={{ flex: "1 1 150px", minHeight: 48, padding: "11px 12px", borderRadius: 12, border: `1.5px solid ${c.borda}`, color: c.texto, fontWeight: 900, fontFamily: "'Nunito', sans-serif", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", boxSizing: "border-box" }}>
                    Abrir WhatsApp
                  </a>
                  <button type="button" onClick={copiarPreviaCompartilhar}
                    style={{ flex: "1 1 150px", minHeight: 48, padding: "11px 12px", borderRadius: 12, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 900, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                    Copiar mensagem
                  </button>
                  <button type="button" onClick={() => { setPreviaCompartilhar(""); setMsgCompartilhar(""); }}
                    style={{ flex: "1 1 110px", minHeight: 48, padding: "11px 12px", borderRadius: 12, border: "none", background: "transparent", color: c.textoSub, fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif" }}>
                    Fechar
                  </button>
                </div>
                {msgCompartilhar && (
                  <p role="status" aria-live="polite" style={{ margin: 0, color: c.texto, fontSize: "0.84rem", fontWeight: 700, lineHeight: 1.5 }}>
                    {msgCompartilhar}
                  </p>
                )}
              </div>
            )}

            {verDetalhesFilho && (
              <>
            {/* Missoes pendentes (conta pendente, sem plano, não cobra pendentes) */}
            {(() => {
              // Conta pendente (sem plano): não cobra missões pendentes.
              if (diasTrial === 0 && !planoAtivoCliente(filho).ativo) return null;
              const todasMissoes = Object.values(missoesPorDisc).flat();
              // Atrasadas primeiro (a mais antiga no topo), depois as de hoje
              const pendentes = todasMissoes
                .filter((m) => !m.feita)
                .sort((a, b) => String(a.data || "9").localeCompare(String(b.data || "9")));
              const qtdAtrasadas = pendentes.filter((m) => diasUteisAtraso(m.data, hojeSPPainel, feriasContinuar) > 0).length;
              const hoje = new Date().toLocaleDateString("pt-BR");
              const hojeStr = new Date().toLocaleDateString("pt-BR");
              // Concluídas hoje pela data de CONCLUSÃO (antes usava a data em que a missão foi criada)
              const feitasHoje = todasMissoes.filter((m) => dataConclusaoSP(m) === hojeSPPainel);
              const sessoesOrdenadas = [
                ...(Array.isArray(sessoesQuiz) ? sessoesQuiz : []),
              ].sort((a, b) => {
                const dataA = a.criadoEm?.toDate
                  ? a.criadoEm.toDate().getTime()
                  : new Date(a.criadoEm).getTime();
                const dataB = b.criadoEm?.toDate
                  ? b.criadoEm.toDate().getTime()
                  : new Date(b.criadoEm).getTime();
                return dataB - dataA;
              });

              const media7 =
                sessoesOrdenadas.slice(0, 7).length > 0
                  ? Math.round(
                      sessoesOrdenadas
                        .slice(0, 7)
                        .reduce((a, s) => a + (s.percentual || 0), 0) /
                        sessoesOrdenadas.slice(0, 7).length,
                    )
                  : null;
              const media7ant =
                sessoesOrdenadas.slice(7, 14).length > 0
                  ? Math.round(
                      sessoesOrdenadas
                        .slice(7, 14)
                        .reduce((a, s) => a + (s.percentual || 0), 0) /
                        sessoesOrdenadas.slice(7, 14).length,
                    )
                  : null;
              const tendencia =
                media7 !== null && media7ant !== null
                  ? media7 > media7ant
                    ? "subindo"
                    : media7 < media7ant
                      ? "caindo"
                      : "estavel"
                  : null;

              return (
                <>
                  {/* Pendentes */}
                  <div
                    style={{
                      background: c.card,
                      border: `1.5px solid ${c.borda}`,
                      borderRadius: 16,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: "12px 16px",
                        borderBottom: `1.5px solid ${c.borda}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          color: c.textoSub,
                          textTransform: "uppercase",
                          letterSpacing: 1,
                          margin: 0,
                        }}
                      >
                        📋 Missões pendentes
                      </p>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          color: e ? "#FBBF24" : "#92400E",
                          background: "#F59E0B15",
                          padding: "3px 10px",
                          borderRadius: 8,
                        }}
                      >
                        {pendentes.length} pendente
                        {pendentes.length !== 1 ? "s" : ""}
                        {qtdAtrasadas > 0 ? ` · ${qtdAtrasadas} atrasada${qtdAtrasadas !== 1 ? "s" : ""}` : ""}
                      </span>
                    </div>
                    {pendentes.length === 0 ? (
                      <div
                        style={{ padding: "20px 16px", textAlign: "center" }}
                      >
                        {totalMissoes === 0 ? (
                          <>
                            <p
                              style={{ fontSize: "1.5rem", margin: "0 0 6px" }}
                            >
                              📋
                            </p>
                            <p
                              style={{
                                fontSize: "0.85rem",
                                fontWeight: 700,
                                color: c.texto,
                                margin: "0 0 4px",
                              }}
                            >
                              Nenhuma missão gerada ainda.
                            </p>
                            <p
                              style={{
                                fontSize: "0.75rem",
                                color: c.textoSub,
                                margin: "0 0 12px",
                              }}
                            >
                              Vá à aba Missões e gere a primeira missão do dia
                              para seu filho.
                            </p>
                            <button
                              onClick={() => setSecao("missoes")}
                              style={{
                                padding: "9px 18px",
                                borderRadius: 10,
                                border: "none",
                                background: c.accent,
                                color: "#fff",
                                fontWeight: 800,
                                fontSize: "0.82rem",
                                cursor: "pointer",
                                fontFamily: "'Nunito', sans-serif",
                              }}
                            >
                              Ir para Missões →
                            </button>
                          </>
                        ) : (
                          <>
                            <p
                              style={{ fontSize: "1.5rem", margin: "0 0 6px" }}
                            >
                              🎉
                            </p>
                            <p
                              style={{
                                fontSize: "0.85rem",
                                fontWeight: 700,
                                color: c.texto,
                                margin: "0 0 4px",
                              }}
                            >
                              Tudo em dia!
                            </p>
                            <p
                              style={{
                                fontSize: "0.75rem",
                                color: c.textoSub,
                                margin: 0,
                              }}
                            >
                              Todas as missões foram concluídas.
                            </p>
                          </>
                        )}
                      </div>
                    ) : (
                      pendentes.map((m, i) => {
                        const d = DISCIPLINAS.find(
                          (dd) => dd.id === m.disciplina,
                        );
                        // Atraso em dias úteis: 3+ vermelho, 1-2 laranja, 0 (de hoje) neutro
                        const atraso = diasUteisAtraso(m.data, hojeSPPainel, feriasContinuar);
                        const corAtraso = atraso >= 3 ? "#DC2626" : atraso > 0 ? "#F59E0B" : c.textoSub;
                        const textoAtraso =
                          atraso === 0
                            ? "⏳ De hoje"
                            : `${atraso >= 3 ? "🔴" : "🟠"} Atrasada há ${atraso} ${atraso === 1 ? "dia" : "dias"}`;
                        return (
                          <div
                            key={m.id || i}
                            style={{
                              padding: "12px 16px",
                              borderBottom:
                                i < pendentes.length - 1
                                  ? `1px solid ${c.borda}`
                                  : "none",
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <span style={{ fontSize: "1.2rem" }}>
                              {d?.icone || "📚"}
                            </span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p
                                style={{
                                  fontSize: "0.85rem",
                                  fontWeight: 800,
                                  color: c.texto,
                                  margin: 0,
                                  overflowWrap: "anywhere",
                                  lineHeight: 1.35,
                                }}
                              >
                                {m.titulo || d?.label}
                              </p>
                              <p
                                style={{
                                  fontSize: "0.72rem",
                                  color: d?.cor || c.textoSub,
                                  margin: 0,
                                  fontWeight: 700,
                                }}
                              >
                                {d?.label}
                                {atraso > 0 && fmtDiaMes(m.data) ? ` · de ${fmtDiaMes(m.data)}` : ""}
                              </p>
                            </div>
                            <span
                              style={{
                                fontSize: "0.68rem",
                                fontWeight: 800,
                                color: corAtraso,
                                background: atraso > 0 ? `${corAtraso}15` : "transparent",
                                padding: "3px 8px",
                                borderRadius: 6,
                                flexShrink: 1,
                                minWidth: 0,
                                maxWidth: "42%",
                                textAlign: "center",
                                lineHeight: 1.3,
                              }}
                            >
                              {textoAtraso}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Feitas hoje */}
                  <div
                    style={{
                      background: c.card,
                      border: `1.5px solid ${c.borda}`,
                      borderRadius: 16,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: "12px 16px",
                        borderBottom: `1.5px solid ${c.borda}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          color: c.textoSub,
                          textTransform: "uppercase",
                          letterSpacing: 1,
                          margin: 0,
                        }}
                      >
                        ✅ Feitas hoje
                      </p>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          color: "var(--accent)",
                          background: "#00D4AA15",
                          padding: "3px 10px",
                          borderRadius: 8,
                        }}
                      >
                        {feitasHoje.length}{" "}
                        {feitasHoje.length === 1 ? "missão" : "missões"}
                      </span>
                    </div>
                    {feitasHoje.length === 0 ? (
                      <div
                        style={{ padding: "20px 16px", textAlign: "center" }}
                      >
                        <p
                          style={{
                            fontSize: "0.85rem",
                            color: c.textoSub,
                            margin: 0,
                          }}
                        >
                          Nenhuma missão concluída hoje ainda.
                        </p>
                      </div>
                    ) : (
                      feitasHoje.map((s, i) => {
                        const d = DISCIPLINAS.find(
                          (dd) => dd.id === s.disciplina,
                        );
                        // Sessão salva na conclusão: nota, tempo, tentativas e a explicação do aluno
                        const ses = (sessoesQuiz || []).find(
                          (x) => x.disciplina === s.disciplina && x.tituloMissao === (s.titulo || s.tituloMissao),
                        );
                        const percentual = ses?.percentual ?? s.percentual;
                        const aprovado = (percentual || 0) >= 70;
                        return (
                          <div
                            key={s.id || i}
                            style={{
                              padding: "12px 16px",
                              borderBottom:
                                i < feitasHoje.length - 1
                                  ? `1px solid ${c.borda}`
                                  : "none",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <span style={{ fontSize: "1.2rem" }}>
                              {d?.icone || "📚"}
                            </span>
                            <div style={{ flex: 1 }}>
                              <p
                                style={{
                                  fontSize: "0.85rem",
                                  fontWeight: 800,
                                  color: c.texto,
                                  margin: 0,
                                }}
                              >
                                {s.titulo || s.tituloMissao || d?.label}
                              </p>
                              <p
                                style={{
                                  fontSize: "0.72rem",
                                  color: d?.cor || c.textoSub,
                                  margin: 0,
                                  fontWeight: 700,
                                }}
                              >
                                {d?.label}
                              </p>
                            </div>
                            {percentual !== undefined &&
                            percentual !== null ? (
                              <span
                                style={{
                                  fontSize: "0.75rem",
                                  fontWeight: 800,
                                  color: aprovado ? "#00D4AA" : "#F59E0B",
                                  background: aprovado
                                    ? "#00D4AA15"
                                    : "#F59E0B15",
                                  padding: "3px 10px",
                                  borderRadius: 8,
                                }}
                              >
                                {percentual}%
                              </span>
                            ) : (
                              <span
                                style={{
                                  fontSize: "0.75rem",
                                  fontWeight: 800,
                                  color: "var(--accent)",
                                  background: "#00D4AA15",
                                  padding: "3px 10px",
                                  borderRadius: 8,
                                }}
                              >
                                ✅ Concluída
                              </span>
                            )}
                            {/* Como foi feita (missões concluídas depois desta versão) */}
                            {ses && (ses.tempoSegundos !== undefined || ses.explicacao) && (
                              <div style={{ flexBasis: "100%", display: "flex", flexDirection: "column", gap: 6, paddingLeft: 30 }}>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                  {ses.tempoSegundos !== undefined && (
                                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: c.textoSub, background: c.borda + "55", padding: "2px 8px", borderRadius: 8 }}>
                                      ⏱ {ses.tempoSegundos < 60 ? `${ses.tempoSegundos}s` : `${Math.round(ses.tempoSegundos / 60)} min`}
                                    </span>
                                  )}
                                  {ses.tentativas !== undefined && (
                                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: c.textoSub, background: c.borda + "55", padding: "2px 8px", borderRadius: 8 }}>
                                      🔁 {ses.tentativas} {ses.tentativas === 1 ? "tentativa" : "tentativas"}
                                    </span>
                                  )}
                                  {ses.notaPrimeiraTentativa !== undefined && ses.notaPrimeiraTentativa !== null && (
                                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: c.textoSub, background: c.borda + "55", padding: "2px 8px", borderRadius: 8 }}>
                                      🎯 1ª tentativa: {ses.notaPrimeiraTentativa}%
                                    </span>
                                  )}
                                  {ses.tempoSegundos !== undefined && ses.tempoSegundos < 180 && (
                                    <span style={{ fontSize: "0.68rem", fontWeight: 800, color: "#B45309", background: "#F59E0B22", padding: "2px 8px", borderRadius: 8 }}>
                                      ⚡ Feita muito rápido — vale conversar
                                    </span>
                                  )}
                                </div>
                                {ses.explicacao && (
                                  <div style={{ background: c.borda + "33", borderRadius: 10, padding: "8px 10px", fontSize: "0.75rem", color: c.texto, lineHeight: 1.5 }}>
                                    <div style={{ color: c.textoSub, fontWeight: 700, marginBottom: 2 }}>
                                      {ses.explicacaoPorVoz ? "🎤" : "✍️"} {ses.perguntaExplique || "Explicação"}
                                      {ses.notaExplicacao !== null && ses.notaExplicacao !== undefined && (
                                        <span style={{ marginLeft: 6, color: ses.notaExplicacao >= 7 ? "#00A884" : ses.notaExplicacao >= 4 ? "#B45309" : "#DC2626" }}>
                                          · nota {ses.notaExplicacao}/10
                                        </span>
                                      )}
                                    </div>
                                    "{ses.explicacao}"
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Tendencia 7 dias */}
                  {media7 !== null && (
                    <div
                      style={{
                        background: c.card,
                        border: `1.5px solid ${c.borda}`,
                        borderRadius: 16,
                        padding: "14px 16px",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <div style={{ fontSize: "1.8rem" }}>
                        {tendencia === "subindo"
                          ? "📈"
                          : tendencia === "caindo"
                            ? "📉"
                            : "➡️"}
                      </div>
                      <div style={{ flex: 1 }}>
                        <p
                          style={{
                            fontSize: "0.75rem",
                            fontWeight: 800,
                            color: c.textoSub,
                            textTransform: "uppercase",
                            letterSpacing: 1,
                            margin: "0 0 2px",
                          }}
                        >
                          Tendência — últimas 7 atividades
                        </p>
                        <p
                          style={{
                            fontSize: "0.88rem",
                            fontWeight: 700,
                            color: c.texto,
                            margin: 0,
                          }}
                        >
                          Média de{" "}
                          <span
                            style={{
                              color:
                                tendencia === "subindo"
                                  ? "#00D4AA"
                                  : tendencia === "caindo"
                                    ? (media7 >= 70 ? "#D97706" : "#EF4444")
                                    : c.accent,
                              fontWeight: 900,
                            }}
                          >
                            {media7}%
                          </span>
                          {tendencia === "subindo" && (
                            <span style={{ color: "var(--accent)" }}>
                              {" "}
                              — evoluindo ↑
                            </span>
                          )}
                          {/* Caiu, mas ainda alta (ex.: 87%): só avisa; "precisa de atenção" fica para média abaixo de 70% */}
                          {tendencia === "caindo" && (
                            <span style={{ color: media7 >= 70 ? "#D97706" : "#EF4444" }}>
                              {" "}
                              {media7 >= 70 ? "— caiu um pouco ↓" : "— precisa de atenção ↓"}
                            </span>
                          )}
                          {tendencia === "estavel" && (
                            <span style={{ color: c.textoSub }}>
                              {" "}
                              — estável
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            <div
              style={{
                background: carregandoMsg
                  ? c.card
                  : `linear-gradient(135deg, ${corNivel}12, ${corNivel}06)`,
                border: `2px solid ${corNivel}33`,
                borderRadius: 18,
                padding: "16px 18px",
                minHeight: 80,
                display: "flex",
                alignItems: "center",
                gap: 12,
                transition: "all 0.5s",
              }}
            >
              {carregandoMsg ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    width: "100%",
                  }}
                >
                  <div
                    style={{
                      fontSize: "1.6rem",
                      animation: "pulsar 1.5s ease-in-out infinite",
                    }}
                  >
                    🧠
                  </div>
                  <p
                    style={{
                      fontSize: "0.82rem",
                      color: c.textoSub,
                      margin: 0,
                      fontStyle: "italic",
                    }}
                  >
                    Analisando o desenvolvimento de {filho?.nome?.split(" ")[0]}
                    ...
                  </p>
                </div>
              ) : (
                <>
                  <div style={{ fontSize: "1.8rem", flexShrink: 0 }}>
                    {emojiNivel}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p
                      style={{
                        fontSize: "0.7rem",
                        fontWeight: 800,
                        color: corNivel,
                        margin: "0 0 4px",
                        textTransform: "uppercase",
                        letterSpacing: 1,
                      }}
                    >
                      {nivelDesempenho === "otimo"
                        ? "Ótimo desempenho"
                        : nivelDesempenho === "bom"
                          ? "Em desenvolvimento"
                          : nivelDesempenho === "ruim"
                            ? "Precisa de atenção"
                            : "Acompanhamento pedagógico"}
                    </p>
                    <p
                      style={{
                        fontSize: "0.85rem",
                        color: c.texto,
                        margin: 0,
                        lineHeight: 1.6,
                      }}
                    >
                      {mensagemIA ||
                        "Acompanhe o desenvolvimento do seu filho e converse com ele sobre o que aprendeu hoje."}
                    </p>
                  </div>
                </>
              )}
            </div>

            {ultimaSessao ? (
              <div
                style={{
                  background: c.card,
                  border: `2px solid ${discUltima?.cor || c.accent}44`,
                  borderRadius: 20,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    background: `linear-gradient(135deg, ${discUltima?.cor || c.accent}22, ${discUltima?.cor || c.accent}08)`,
                    padding: "14px 18px",
                    borderBottom: `1.5px solid ${discUltima?.cor || c.accent}22`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <span style={{ fontSize: "1.4rem" }}>
                        {discUltima?.icone || "📚"}
                      </span>
                      <div>
                        <p
                          style={{
                            fontSize: "0.7rem",
                            fontWeight: 800,
                            color: discUltima?.cor || c.accent,
                            margin: 0,
                            textTransform: "uppercase",
                            letterSpacing: 1,
                          }}
                        >
                          Última atividade
                        </p>
                        <p
                          style={{
                            fontSize: "0.9rem",
                            fontWeight: 800,
                            color: c.texto,
                            margin: 0,
                          }}
                        >
                          {ultimaSessao.tituloMissao || discUltima?.label}
                        </p>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: "0.7rem",
                        color: c.textoSub,
                        fontWeight: 600,
                      }}
                    >
                      {formatarHora(ultimaSessao.criadoEm)}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    padding: "14px 18px",
                    borderBottom: `1.5px solid ${c.borda}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        color: c.textoSub,
                      }}
                    >
                      Aproveitamento no quiz
                    </span>
                    <span
                      style={{
                        fontSize: "0.9rem",
                        fontWeight: 800,
                        color:
                          ultimaSessao.percentual >= 70
                            ? "#00D4AA"
                            : ultimaSessao.percentual >= 40
                              ? "#F59E0B"
                              : "#EF4444",
                      }}
                    >
                      {fmtPontos(ultimaSessao.acertos)}/{ultimaSessao.total} —{" "}
                      {ultimaSessao.percentual}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      background: c.borda,
                      borderRadius: 4,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${ultimaSessao.percentual}%`,
                        background:
                          ultimaSessao.percentual >= 70
                            ? "#00D4AA"
                            : ultimaSessao.percentual >= 40
                              ? "#F59E0B"
                              : "#EF4444",
                        borderRadius: 4,
                        transition: "width 1s ease",
                      }}
                    />
                  </div>
                </div>
                <div style={{ padding: "14px 18px" }}>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 800,
                      color: c.textoSub,
                      margin: "0 0 10px",
                      textTransform: "uppercase",
                      letterSpacing: 1,
                    }}
                  >
                    💬 Conversa do dia com {filho?.nome?.split(" ")[0]}
                  </p>
                  {(() => {
                    const sessao = ultimasSessoes[0];
                    if (!sessao) return null;
                    const discSessao = DISCIPLINAS.find(d => d.id === sessao.disciplina);
                    const pergsSessao = PERGUNTAS_PAI[sessao.disciplina] || [];
                    const perguntas = perguntasIA.length > 0 ? perguntasIA : pergsSessao;
                    const perguntaEscolhida = perguntas[0] || null;
                    if (!perguntaEscolhida) return null;
                    return (
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                          <span style={{ fontSize: "1rem" }}>{discSessao?.icone || "📚"}</span>
                          <span style={{ fontSize: "0.78rem", fontWeight: 800, color: discSessao?.cor || c.accent }}>
                            {sessao.tituloMissao || discSessao?.label}
                          </span>
                          <span style={{ marginLeft: "auto", fontSize: "0.68rem", color: c.textoSub }}>
                            {sessao.percentual}% acertos
                          </span>
                        </div>
                        <div style={{
                          padding: "14px 16px", background: e ? "rgba(0,212,170,0.06)" : "#F0FFF8",
                          borderRadius: 12, border: `1.5px solid ${c.accent}33`, position: "relative",
                        }}>
                          <span style={{
                            position: "absolute", top: -10, left: 14, background: c.accent, color: "#04382C",
                            fontSize: "0.62rem", fontWeight: 800, padding: "2px 8px", borderRadius: 6,
                          }}>
                            PERGUNTA DO DIA
                          </span>
                          <p style={{ fontSize: "0.88rem", color: c.texto, margin: 0, lineHeight: 1.6, fontWeight: 600 }}>
                            "{perguntaEscolhida}"
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div
                style={{
                  background: c.card,
                  border: `1.5px dashed ${c.borda}`,
                  borderRadius: 20,
                  padding: "24px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: "2.5rem", marginBottom: 8 }}>📋</div>
                <p
                  style={{
                    fontSize: "0.9rem",
                    fontWeight: 700,
                    color: c.texto,
                    margin: "0 0 6px",
                  }}
                >
                  Nenhuma atividade ainda
                </p>
                <p
                  style={{
                    fontSize: "0.78rem",
                    color: c.textoSub,
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  Quando {filho?.nome?.split(" ")[0]} concluir uma missão, você
                  verá aqui o que ele estudou.
                </p>
              </div>
            )}

            <div style={{
              background: e ? "linear-gradient(135deg, #0D1F2D, #0A1F1A)" : "linear-gradient(135deg, #F0FFF8, #E8F4FF)",
              border: `1.5px solid ${c.accent}33`, borderRadius: 18, overflow: "hidden",
            }}>
              <div style={{ padding: "16px 18px", borderBottom: `1px solid ${c.accent}22` }}>
                <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.accent, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 4px" }}>
                  Após cada missão concluída
                </p>
                <p style={{ fontSize: "0.88rem", fontWeight: 700, color: c.texto, margin: 0, lineHeight: 1.4 }}>
                  {filho?.nome?.split(" ")[0]} encontra 3 recursos para ir mais fundo no que aprendeu 📚
                </p>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {[
                  { icone: "🤖", titulo: "Assistente de dúvidas", desc: "IA especializada no assunto — ele pergunta do jeito dele, sem julgamento.", cor: c.accent },
                  { icone: "🎬", titulo: "Vídeos selecionados", desc: "Links para vídeos educacionais sobre o tema — filtrados, geralmente sem propagandas.", cor: "#FF4444" },
                  { icone: premio && premio.length > 0 ? "🏆" : "🎁", titulo: premio && premio.length > 0 ? "Premiação combinada" : "Premiação opcional", desc: premio && premio.length > 0 ? "O prêmio que você combinou aparece como motivação extra após a missão." : "Defina uma premiação em Configurações. Aparece como surpresa após a missão.", cor: "#F59E0B" },
                ].map((item, i) => (
                  <div key={i} style={{
                    display: "flex", alignItems: "flex-start", gap: 12, padding: "14px 18px",
                    borderBottom: i < 2 ? `1px solid ${c.borda}` : "none",
                  }}>
                    <div style={{
                      width: 38, height: 38, borderRadius: 12, flexShrink: 0,
                      background: `${item.cor}18`, border: `1.5px solid ${item.cor}33`,
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.2rem",
                    }}>{item.icone}</div>
                    <div>
                      <p style={{ fontSize: "0.82rem", fontWeight: 800, color: c.texto, margin: "0 0 3px" }}>{item.titulo}</p>
                      <p style={{ fontSize: "0.72rem", color: c.textoSub, margin: 0, lineHeight: 1.5 }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              {(!premio || premio.length === 0) && (
                <div style={{ padding: "12px 18px", borderTop: `1px solid ${c.borda}` }}>
                  <button onClick={() => setSecao("config")} style={{
                    width: "100%", padding: "10px", borderRadius: 10,
                    border: `1.5px solid #F59E0B44`,
                    background: e ? "rgba(245,158,11,0.08)" : "rgba(245,158,11,0.06)",
                    color: e ? "#FBBF24" : "#92400E", fontWeight: 800, fontSize: "0.8rem",
                    cursor: "pointer", fontFamily: "'Nunito', sans-serif",
                  }}>
                    Definir premiação para {filho?.nome?.split(" ")[0]}
                  </button>
                </div>
              )}
            </div>
              </>
            )}
          </div>
        )}

        {/* Mais de um filho + novidades a caminho (fim da aba Visão) */}
        {/* Diagnóstico opcional: pai pede, criança faz, relatório curto */}
        {secao === "visao" && !contaPendente && (
          <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "16px", boxSizing: "border-box" }}>
            <p style={{ margin: "0 0 6px", fontSize: "0.95rem", fontWeight: 800, color: c.texto, lineHeight: 1.4 }}>
              🩺 Avaliação diagnóstica
            </p>
            <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
              Avaliação curta das 5 disciplinas, no nível da série e do bimestre de {filho?.nome?.split(" ")[0] || "seu filho"}.
              Você recebe um resumo curto e pode agendar uma revisão na segunda-feira.
            </p>
            {filho?.diagnostico?.status === "concluido" && filho.diagnostico.relatorio ? (
              <>
                <p style={{ margin: "0 0 12px", fontSize: "0.88rem", color: c.texto, lineHeight: 1.6, background: c.card2, border: `1px solid ${c.borda}`, borderRadius: 12, padding: "12px 14px", boxSizing: "border-box" }}>
                  {filho.diagnostico.relatorio}
                </p>
                {Array.isArray(filho.diagnostico.gabarito) && filho.diagnostico.gabarito.length > 0 ? (
                  <>
                    <button onClick={() => setDiagGabaritoAberto((v) => !v)} aria-expanded={diagGabaritoAberto}
                      style={{ width: "100%", padding: "11px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", marginBottom: 8 }}>
                      {diagGabaritoAberto ? "▾ Esconder o gabarito" : "▸ Ver o que acertou e errou, questão por questão"}
                    </button>
                    {diagGabaritoAberto && (
                      <div style={{ marginBottom: 12 }}>
                        <GabaritoDiagnostico c={c} gabarito={filho.diagnostico.gabarito} />
                      </div>
                    )}
                  </>
                ) : (
                  <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.55 }}>
                    Esta avaliação foi feita antes de o gabarito ser guardado, então não dá para mostrar questão por questão dela. Na próxima avaliação, cada questão aparece aqui com a resposta dada e a certa.
                  </p>
                )}
                {filho.diagnostico.revisaoSugerida && !filho.diagnostico.revisaoAceita && (
                  <button onClick={aceitarRevisaoDiagnostico} disabled={diagCarregando}
                    style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "#0F6E56", color: "#E1F5EE", fontWeight: 800, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", marginBottom: 8 }}>
                    {diagCarregando ? "Agendando..." : "✅ Aceitar revisão na segunda-feira"}
                  </button>
                )}
                {filho.diagnostico.revisaoAceita && (
                  <p style={{ margin: "0 0 8px", fontSize: "0.82rem", color: "#0F6E56", fontWeight: 700, lineHeight: 1.5 }}>
                    Revisão agendada para segunda-feira{filho.diagnostico.revisaoDataPrevista ? ` (${String(filho.diagnostico.revisaoDataPrevista).split("-").reverse().slice(0, 2).join("/")})` : ""}, junto das missões.
                  </p>
                )}
                <button onClick={pedirDiagnostico} disabled={diagCarregando}
                  style={{ width: "100%", padding: "11px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.textoSub, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
                  Pedir nova avaliação
                </button>
              </>
            ) : filho?.diagnostico?.status === "pendente" || filho?.diagnostico?.status === "em_andamento" ? (
              <>
                <p style={{ margin: "0 0 8px", fontSize: "0.85rem", color: c.textoSub, lineHeight: 1.55 }}>
                  ⏳ Avaliação pedida — nada para tocar aqui. {filho?.nome?.split(" ")[0] || "Seu filho"} abre o aplicativo com o código dele e toca em
                  <strong style={{ color: c.texto }}> “Começar a avaliação”</strong>, no topo da tela inicial dele.
                  Fica disponível em dia de aula (segunda a sexta, das 6h às 18h de sexta); no descanso de fim de semana e feriado ela espera.
                  Quando ele terminar, o relatório aparece aqui.
                </p>
                <button onClick={async () => {
                    const ok = await copiarTexto(`https://eduplay.olloapp.com.br/agente/${gerarSlug(filho?.nome, filho?.id)}`);
                    setDiagMsg(ok
                      ? "✅ Link copiado! Envie para ele abrir e tocar em “Começar a avaliação”."
                      : "Não consegui copiar automaticamente. Use o link da criança na aba de acesso, ou envie pelo WhatsApp.");
                  }}
                  style={{ width: "100%", padding: "11px", borderRadius: 12, border: `2px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, fontSize: "0.85rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
                  🔗 Copiar link da tela de {filho?.nome?.split(" ")[0] || "seu filho"}
                </button>
              </>
            ) : (
              <button onClick={pedirDiagnostico} disabled={diagCarregando}
                style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "#0F6E56", color: "#E1F5EE", fontWeight: 800, fontSize: "0.88rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxSizing: "border-box" }}>
                {diagCarregando ? "Pedindo..." : "Pedir avaliação rápida"}
              </button>
            )}
            {diagMsg && (
              <p role="alert" style={{ margin: "10px 0 0", fontSize: "0.82rem", color: diagMsg.startsWith("✅") ? "#0F6E56" : "#EF4444", fontWeight: 700, lineHeight: 1.5 }}>{diagMsg}</p>
            )}
          </div>
        )}

        {secao === "visao" && !contaPendente && <CaixaResumos c={c} uid={userPai?.uid} filhoId={filho?.id} filhoNome={filho?.nome} totalFilhos={filhosAtivos.length} continuarNasFerias={feriasContinuar} />}
        {secao === "visao" && contaPendente && <CaixaMensagens c={c} uid={userPai?.uid} />}
        {secao === "visao" && contaPendente && <CardFlutuanteNotificacoes c={c} uid={userPai?.uid} />}
        {secao === "visao" && !contaPendente && <NovidadesPainel c={c} />}

        {secao === "missoes" && !contaPendente && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              animation: "fadeIn 0.3s ease",
            }}
          >
            {msgConfig && (
              <p role="alert" style={{ margin: 0, fontSize: "0.85rem", fontWeight: 700, color: c.texto, background: "#F59E0B18", border: "1.5px solid #F59E0B88", borderRadius: 12, padding: "10px 12px", lineHeight: 1.5 }}>
                ⚠️ {msgConfig}
              </p>
            )}
            <div
              style={{
                background: c.card,
                border: `1.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: "16px",
              }}
            >
              <p
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  color: c.textoSub,
                  margin: "0 0 10px",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Série
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: 6,
                  marginBottom: 14,
                }}
              >
                {SERIES.map((s) => (
                  <button
                    key={s.id}
                    onClick={async () => {
                      const anterior = { serie: config.serie, serieManual: config.serieManual };
                      const filhoAnterior = filho;
                      const ancora = filho ? ancoraSerieAutomatica(filho) : { serie: config.serie, serieAno: anoLetivoAtual() };
                      const dados = {
                        serie: s.id,
                        serieAno: anoLetivoAtual(),
                        serieManual: s.id,
                        serieAutomaticaBase: ancora.serie,
                        serieAutomaticaAno: ancora.serieAno,
                      };
                      setConfig({ ...config, serie: s.id, serieManual: s.id });
                      localStorage.setItem("eduplay_config_serie", s.id);
                      if (filho?.id) {
                        setFilho((f) => (f ? { ...f, ...dados } : f));
                        setFilhos((prev) => prev.map((f) => (f.id === filho.id ? { ...f, ...dados } : f)));
                      }
                      try {
                        const { db } = await import("../services/firebaseDb");
                        const { doc, setDoc } = await import("firebase/firestore");
                        // Escolha manual gravada na criança: prevalece
                        // sobre o automático até voltar ao automático.
                        if (filho?.id) {
                          await setDoc(doc(db, "criancas", filho.id), dados, { merge: true });
                        }
                        setMsgConfig("");
                      } catch (_) {
                        setConfig((prev) => ({ ...prev, ...anterior }));
                        localStorage.setItem("eduplay_config_serie", anterior.serie);
                        if (filhoAnterior) {
                          setFilho(filhoAnterior);
                          setFilhos((prev) => prev.map((f) => (f.id === filhoAnterior.id ? filhoAnterior : f)));
                        }
                        setMsgConfig("Não consegui salvar a série. Confira a conexão e tente de novo.");
                      }
                    }}
                    style={{
                      padding: "8px 4px",
                      borderRadius: 10,
                      border: `2px solid ${config.serie === s.id ? c.accent : c.borda}`,
                      background:
                        config.serie === s.id ? `${c.accent}15` : "transparent",
                      color: config.serie === s.id ? c.accent : c.textoSub,
                      fontWeight: 800,
                      fontSize: "0.78rem",
                      cursor: "pointer",
                      fontFamily: "'Nunito', sans-serif",
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <p
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  color: c.textoSub,
                  margin: "0 0 10px",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Bimestre
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: 6,
                }}
              >
                {BIMESTRES.map((b) => (
                  <button
                    key={b.id}
                    onClick={async () => {
                      const anterior = { bimestre: config.bimestre, bimestreManual: config.bimestreManual };
                      setConfig({ ...config, bimestre: b.id, bimestreManual: b.id });
                      try {
                        const { db } = await import("../services/firebaseDb");
                        const { doc, setDoc } = await import("firebase/firestore");
                        if (filho?.id) {
                          await setDoc(doc(db, "criancas", filho.id), { bimestreManual: b.id }, { merge: true });
                          setFilho((f) => (f ? { ...f, bimestreManual: b.id } : f));
                        }
                        setMsgConfig("");
                      } catch (_) {
                        setConfig((prev) => ({ ...prev, ...anterior }));
                        setMsgConfig("Não consegui salvar o bimestre. Confira a conexão e tente de novo.");
                      }
                    }}
                    style={{
                      textAlign: "center",
                      padding: "8px 4px",
                      borderRadius: 10,
                      border: `2px solid ${config.bimestre === b.id ? c.azul : c.borda}`,
                      background:
                        config.bimestre === b.id
                          ? `${c.azul}15`
                          : "transparent",
                      color: config.bimestre === b.id ? c.azul : c.textoSub,
                      fontWeight: 800,
                      fontSize: "0.78rem",
                      cursor: "pointer",
                      fontFamily: "'Nunito', sans-serif",
                    }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: "0.78rem", color: c.textoSub, margin: "10px 0 0", lineHeight: 1.55 }}>
                {(config.serieManual || config.bimestreManual)
                  ? <>🗓️ <strong>Escolha do responsável</strong> valendo: {SERIES.find((x) => x.id === config.serie)?.label} · {BIMESTRES.find((b) => b.id === config.bimestre)?.label}. Ela não muda sozinha enquanto estiver ativa.{" "}
                      <button
                        onClick={async () => {
                          const anterior = { ...config };
                          const filhoAnterior = filho;
                          const ancora = filho ? ancoraSerieAutomatica(filho) : { serie: config.serie, serieAno: anoLetivoAtual() };
                          const serieAuto = serieAutomatica({ serie: ancora.serie, serieAno: ancora.serieAno });
                          const dados = {
                            serie: serieAuto,
                            serieAno: anoLetivoAtual(),
                            serieManual: null,
                            bimestreManual: null,
                          };
                          setConfig({ ...config, serie: serieAuto, serieManual: null, bimestre: bimestreAtualSP(), bimestreManual: null });
                          localStorage.setItem("eduplay_config_serie", serieAuto);
                          if (filho?.id) {
                            setFilho((f) => (f ? { ...f, ...dados } : f));
                            setFilhos((prev) => prev.map((f) => (f.id === filho.id ? { ...f, ...dados } : f)));
                          }
                          try {
                            // Gravação no servidor: a escrita direta dos 6
                            // campos falhava nas regras em produção.
                            if (filho?.id) {
                              const res = await httpsCallable(functions, "voltarSerieAutomatico")({ criancaId: filho.id });
                              const serieServidor = res.data?.serie;
                              if (serieServidor && serieServidor !== serieAuto) {
                                const dadosServidor = { ...dados, serie: serieServidor, serieAno: res.data.serieAno };
                                setConfig((prev) => ({ ...prev, serie: serieServidor, serieManual: null, bimestreManual: null }));
                                localStorage.setItem("eduplay_config_serie", serieServidor);
                                setFilho((f) => (f ? { ...f, ...dadosServidor } : f));
                                setFilhos((prev) => prev.map((f) => (f.id === filho.id ? { ...f, ...dadosServidor } : f)));
                              }
                            }
                            setMsgConfig("");
                          } catch (err) {
                            console.error("Voltar ao automático:", err?.code || err);
                            setConfig(anterior);
                            localStorage.setItem("eduplay_config_serie", anterior.serie);
                            if (filhoAnterior) {
                              setFilho(filhoAnterior);
                              setFilhos((prev) => prev.map((f) => (f.id === filhoAnterior.id ? filhoAnterior : f)));
                            }
                            setMsgConfig("Não consegui voltar ao automático agora. Feche e abra o painel e tente de novo; se continuar, avise o suporte com esta mensagem.");
                          }
                        }}
                        style={{ background: "none", border: "none", padding: 0, color: c.azul, fontWeight: 800, fontSize: "0.78rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", textDecoration: "underline" }}
                      >
                        Voltar ao automático
                      </button></>
                  : <>🗓️ <strong>Automático</strong> valendo: {SERIES.find((x) => x.id === config.serie)?.label} · {BIMESTRES.find((b) => b.id === config.bimestre)?.label}. A série vira em 1º de janeiro e o bimestre muda pelo calendário. Toque numa série ou num bimestre para o responsável escolher.</>}
              </p>
            </div>
            <div
              style={{
                background: limiteAtingido ? "#F59E0B12" : `${c.accent}10`,
                border: `1.5px solid ${limiteAtingido ? "#F59E0B40" : `${c.accent}30`}`,
                borderRadius: 14,
                padding: "12px 18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <p
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: limiteAtingido ? "#F59E0B" : c.accent,
                    margin: 0,
                  }}
                >
                  {limiteAtingido
                    ? pendentesAtingido
                      ? "Aguardando seu filho concluir as missões"
                      : "Limite diário atingido"
                    : (() => {
                        const n = Math.min(limiteMissoes - missoesHoje, limiteMissoes - pendentes);
                        // Vaga para GERAR, não missão pronta: dizer
                        // "disponíveis" fazia parecer que já existiam
                        // 3 missões esperando a criança (Riel 30/12).
                        return `${n} ${n === 1 ? "vaga" : "vagas"} para gerar missão hoje`;
                      })()}
                </p>
                <p
                  style={{
                    fontSize: "0.7rem",
                    color: c.textoSub,
                    margin: "2px 0 0",
                  }}
                >
                  {limiteAtingido
                    ? pendentesAtingido
                      ? `${pendentes} pendente(s) de ${limiteMissoes}. Novas missões liberam quando ele concluir com pelo menos 60% de acertos.`
                      : "Volte amanhã."
                    : "Cada missão é montada para a série e o bimestre da criança."}
                </p>
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                {Array.from({ length: limiteMissoes }, (_, i) => i).map((i) => (
                  <div
                    key={i}
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: "50%",
                      background:
                        i < missoesHoje
                          ? limiteAtingido
                            ? "#F59E0B"
                            : c.accent
                          : "transparent",
                      border: `2px solid ${i < missoesHoje ? (limiteAtingido ? "#F59E0B" : c.accent) : c.borda}`,
                    }}
                  />
                ))}
              </div>
            </div>
            {gerando && (
              <div
                ref={gerandoRef}
                style={{
                  background: `${c.accent}10`,
                  border: `2px solid ${c.accent}30`,
                  borderRadius: 16,
                  padding: "20px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: "2.2rem",
                    marginBottom: 10,
                    animation: "girarIA 2s linear infinite",
                  }}
                >
                  🧠
                </div>
                <p
                  style={{
                    fontSize: "0.92rem",
                    fontWeight: 700,
                    color: c.accent,
                    margin: "0 0 6px",
                  }}
                >
                  {FRASES_LOADING[fraseLoading]}
                </p>
              </div>
            )}
            {mensagem && !gerando && (
              <div
                style={{
                  borderRadius: 16,
                  overflow: "hidden",
                  border: `1.5px solid ${mensagem.tipo === "sucesso" ? `${c.accent}40` : "#E0555540"}`,
                }}
              >
                <div
                  style={{
                    background:
                      mensagem.tipo === "sucesso"
                        ? `${c.accent}15`
                        : "#E0555515",
                    padding: "14px 18px",
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.9rem",
                      fontWeight: 800,
                      color: mensagem.tipo === "sucesso" ? c.accent : "#E05555",
                      margin: 0,
                    }}
                  >
                    {mensagem.tipo === "sucesso"
                      ? `✅ ${mensagem.titulo}`
                      : `❌ Erro ao gerar missão. ${mensagem.titulo || ""}`}
                  </p>
                </div>
              </div>
            )}
            {/* Lista de missoes ja geradas */}
            {Object.values(missoesBimestrePorDisc).flat().length > 0 && (
              <div
                style={{
                  background: c.card,
                  border: `1.5px solid ${c.borda}`,
                  borderRadius: 16,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    padding: "12px 16px",
                    borderBottom: `1.5px solid ${c.borda}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 800,
                      color: c.textoSub,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                      margin: 0,
                    }}
                  >
                    📚 Missões —{" "}
                    {SERIES.find((s) => s.id === config.serie)?.label}{" "}
                    {BIMESTRES.find((b) => b.id === config.bimestre)?.label}
                  </p>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      color: c.accent,
                      background: `${c.accent}15`,
                      padding: "3px 10px",
                      borderRadius: 8,
                    }}
                  >
                    {Object.values(missoesBimestrePorDisc).flat().length} missões neste bimestre
                  </span>
                </div>
                {DISCIPLINAS.map((d) => {
                  const lista = missoesBimestrePorDisc[d.id] || [];
                  if (lista.length === 0) return null;
                  return (
                    <div key={d.id}>
                      <div
                        style={{
                          padding: "10px 16px",
                          background: `${d.cor}10`,
                          borderBottom: `1px solid ${c.borda}`,
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <span style={{ fontSize: "1rem" }}>{d.icone}</span>
                        <span
                          style={{
                            fontSize: "0.82rem",
                            fontWeight: 800,
                            color: d.cor,
                          }}
                        >
                          {d.label}
                        </span>
                        <span
                          style={{
                            marginLeft: "auto",
                            fontSize: "0.7rem",
                            color: c.textoSub,
                            fontWeight: 700,
                          }}
                        >
                          {lista.length}{" "}
                          {lista.length === 1 ? "missão" : "missões"}
                        </span>
                      </div>
                      <style>{`details[open] .seta-missao{transform:rotate(90deg)}`}</style>
                      {(() => {
                        const expandido = !!missoesExpandidas[d.id];
                        const visiveis = expandido ? lista : lista.slice(0, 1);
                        return (
                          <>
                            {visiveis.map((m, i) => (
                        <details
                          key={m.id || i}
                          style={{
                            borderBottom:
                              i < visiveis.length - 1
                                ? `1px solid ${c.borda}`
                                : "none",
                          }}
                        >
                          <summary
                            style={{
                              padding: "12px 16px",
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              cursor: "pointer",
                              listStyle: "none",
                            }}
                          >
                            <span
                              className="seta-missao"
                              style={{
                                fontSize: "0.7rem",
                                color: c.textoSub,
                                transition: "transform 0.25s",
                                flexShrink: 0,
                              }}
                            >
                              ▶
                            </span>
                            <p
                              style={{
                                fontSize: "0.85rem",
                                fontWeight: 800,
                                color: c.texto,
                                margin: 0,
                                lineHeight: 1.3,
                                flex: 1,
                              }}
                            >
                              {m.titulo || "Missão sem título"}
                            </p>
                            <span
                              style={{
                                fontSize: "0.62rem",
                                color: c.textoSub,
                                fontWeight: 600,
                                flexShrink: 0,
                              }}
                            >
                              {m.criadoEm?.toDate
                                ? m.criadoEm
                                    .toDate()
                                    .toLocaleDateString("pt-BR", {
                                      day: "2-digit",
                                      month: "2-digit",
                                    })
                                : ""}
                            </span>
                            <span
                              style={{
                                fontSize: "0.65rem",
                                fontWeight: 800,
                                padding: "3px 8px",
                                borderRadius: 6,
                                flexShrink: 0,
                                color: m.feita ? "#2E8B57" : "#F59E0B",
                                background: m.feita ? "#2E8B5715" : "#F59E0B15",
                              }}
                            >
                              {m.feita ? "✅" : "⏳"}
                            </span>
                          </summary>
                          <div
                            style={{
                              padding: "0 16px 12px 38px",
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            {m.perguntaCentral && (
                              <p
                                style={{
                                  fontSize: "0.78rem",
                                  color: d.cor,
                                  fontWeight: 700,
                                  margin: 0,
                                  fontStyle: "italic",
                                }}
                              >
                                "{m.perguntaCentral}"
                              </p>
                            )}
                            {Array.isArray(m.topicos) &&
                              m.topicos.length > 0 && (
                                <div
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 3,
                                  }}
                                >
                                  {m.topicos.slice(0, 3).map((t, ti) => (
                                    <div
                                      key={ti}
                                      style={{
                                        display: "flex",
                                        alignItems: "flex-start",
                                        gap: 6,
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: "0.65rem",
                                          color: d.cor,
                                          fontWeight: 800,
                                          flexShrink: 0,
                                        }}
                                      >
                                        •
                                      </span>
                                      <span
                                        style={{
                                          fontSize: "0.72rem",
                                          color: c.textoSub,
                                          fontWeight: 600,
                                          lineHeight: 1.4,
                                        }}
                                      >
                                        {typeof t === "object"
                                          ? t.nome || t.descricao || ""
                                          : t}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            <p
                              style={{
                                fontSize: "0.68rem",
                                color: c.textoSub,
                                margin: 0,
                              }}
                            >
                              {m.feita ? "✅ Concluída em" : "⏳ Criada em"}{" "}
                              {m.criadoEm?.toDate
                                ? m.criadoEm
                                    .toDate()
                                    .toLocaleDateString("pt-BR")
                                : "—"}
                            </p>
                          </div>
                        </details>
                            ))}
                          </>
                        );
                      })()}
                      {lista.length > 1 && (
                        <button
                          onClick={() =>
                            setMissoesExpandidas((prev) => ({
                              ...prev,
                              [d.id]: !prev[d.id],
                            }))
                          }
                          style={{
                            width: "100%",
                            padding: "10px 16px",
                            background: "transparent",
                            border: "none",
                            borderTop: `1px solid ${c.borda}`,
                            color: d.cor,
                            fontWeight: 800,
                            fontSize: "0.75rem",
                            cursor: "pointer",
                            fontFamily: "'Nunito', sans-serif",
                          }}
                        >
                          {missoesExpandidas[d.id]
                            ? "▲ Ver menos"
                            : `▼ Ver as outras ${lista.length - 1} missões`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Revisão de sexta: pontos fracos da semana (servidor escolhe) */}
            {!gerando && !limiteAtingido && (!ehFeriasEscolaresISO(fmtDataSP()) || feriasContinuar) &&
              new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo", weekday: "short" }) === "Fri" && (
              <button
                onClick={() => gerarMissao("matematica", "revisao-sexta")}
                style={{
                  width: "100%", padding: "14px 16px", borderRadius: 16, boxSizing: "border-box",
                  border: "2px solid #5DCAA5", background: "#E1F5EE", color: "#085041",
                  fontWeight: 900, fontSize: "0.9rem", cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif", lineHeight: 1.45, textAlign: "left",
                }}
              >
                🔁 Gerar revisão de sexta-feira
                <span style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginTop: 2 }}>
                  Missão curta dos pontos fracos da semana de {filho?.nome?.split(" ")[0] || "seu filho"}, antes do descanso do fim de semana.
                </span>
              </button>
            )}

            {ehFeriasEscolaresISO(fmtDataSP()) && (
              <div style={{ background: "#F59E0B12", border: "1.5px solid #F59E0B40", borderRadius: 14, padding: "12px 18px" }}>
                <p style={{ fontSize: "0.85rem", fontWeight: 800, color: c.texto, margin: 0 }}>
                  🏖️ Férias escolares
                </p>
                <p style={{ fontSize: "0.75rem", color: c.textoSub, margin: "4px 0 10px", lineHeight: 1.5 }}>
                  {feriasContinuar
                    ? "Você ligou as missões nas férias: " + (filho?.nome?.split(" ")[0] || "seu filho") + " continua recebendo missões em dias de semana, como em período de aula. Fim de semana e feriado continuam descanso."
                    : "Sem missões novas neste período — descanso também faz parte do aprendizado. As pendentes esperam a volta às aulas, sem contar como atraso. Se preferir manter o ritmo, ligue a opção abaixo."}
                </p>
                <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", minHeight: 44 }}>
                  <input
                    type="checkbox"
                    checked={feriasContinuar}
                    disabled={salvandoFerias}
                    onChange={async (ev) => {
                      const ligar = ev.target.checked;
                      const anterior = feriasContinuar;
                      setFeriasContinuar(ligar);
                      setSalvandoFerias(true);
                      setMsgFerias("");
                      try {
                        const { db } = await import("../services/firebaseDb");
                        const { doc, setDoc } = await import("firebase/firestore");
                        await setDoc(doc(db, "criancas", filho.id), { feriasContinuarMissoes: ligar }, { merge: true });
                        localStorage.setItem("eduplay_ferias_continuar", ligar ? "1" : "0");
                        setMsgFerias(ligar
                          ? "Pronto: as missões continuam nas férias, em dias de semana."
                          : "Pronto: férias com descanso, sem missões novas até a volta às aulas.");
                      } catch (_) {
                        setFeriasContinuar(anterior);
                        setMsgFerias("Não consegui salvar essa escolha. Confira a conexão e tente de novo.");
                      }
                      setSalvandoFerias(false);
                    }}
                    style={{ width: 22, height: 22, cursor: "pointer", accentColor: "#00D4AA", flexShrink: 0 }}
                  />
                  <span style={{ fontSize: "0.82rem", fontWeight: 800, color: c.texto, lineHeight: 1.4 }}>
                    Continuar missões nas férias
                  </span>
                </label>
                {msgFerias && (
                  <p style={{ fontSize: "0.75rem", color: c.textoSub, margin: "6px 0 0", lineHeight: 1.5 }}>{msgFerias}</p>
                )}
              </div>
            )}
            {/* Botoes de gerar */}
            {!gerando && !limiteAtingido && (!ehFeriasEscolaresISO(fmtDataSP()) || feriasContinuar) && (
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                {DISCIPLINAS.map((d) => {
                  const total = (missoesBimestrePorDisc[d.id] || []).length;
                  return (
                    <button
                      key={d.id}
                      onClick={() => gerarMissao(d.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 14,
                        padding: "16px 18px",
                        background: c.card,
                        border: `2px solid ${d.cor}44`,
                        borderRadius: 16,
                        cursor: "pointer",
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 14,
                          background: `${d.cor}22`,
                          border: `2px solid ${d.cor}44`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "1.5rem",
                        }}
                      >
                        {d.icone}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontFamily: "'Fredoka', sans-serif",
                            fontSize: "1rem",
                            color: c.texto,
                            fontWeight: 600,
                          }}
                        >
                          {d.label}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: c.textoSub }}>
                          {total > 0
                            ? `${total} missões — gerar mais`
                            : "Toque para gerar uma missão"}
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: "0.78rem",
                          color: d.cor,
                          fontWeight: 700,
                          background: `${d.cor}18`,
                          padding: "4px 10px",
                          borderRadius: 8,
                        }}
                      >
                        🤖 Gerar
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {secao === "relatorio" && !contaPendente && (
          <RelatorioTab
            key={secao}
            c={c}
            e={e}
            filho={filho}
            getMissoesConcluidas={getMissoesConcluidas}
            getProgresso={getProgresso}
            missoesTodas={missoesTodas}
          />
        )}
        {secao === "orientacao" && !contaPendente && (
          <OrientacaoTab key={filho?.id || "sem-filho"} c={c} e={e} filho={filho} getMissoesConcluidas={getMissoesConcluidas} totalConcluidas={totalConcluidas} />
        )}

        {/* Já assinante: mostra o status em vez da oferta (evita assinar duas vezes).
            Pix na última semana, sem cartão ativo/agendado, volta a
            mostrar a oferta para renovar sem interrupção. */}
        {secao === "assinar" && ((cartaoAgendadoFamilia && !primeiroPagamentoConhecido) || (planoFamiliaAtual.ativo && !avisoCarencia &&
        !planoFamiliaAtual.cancelada && !avisoRenovacao &&
        !(planoFamiliaAtual.tipo === "pix" && !planoFamiliaAtual.cartaoAgendado)) ||
        (!planoFamiliaAtual.ativo && planoFamiliaAtual.cartaoAgendado)) ? (
          <>
          <div
            style={{
              background: c.card,
              border: "2px solid #5DCAA5",
              borderRadius: 20,
              padding: "24px 20px",
              textAlign: "center",
              animation: "fadeIn 0.3s ease",
            }}
          >
            <div style={{ fontSize: "2.6rem", marginBottom: 6 }}>✅</div>
            <p style={{ fontSize: "1.1rem", fontWeight: 800, color: c.texto, margin: "0 0 6px" }}>
              {planoFamiliaAtual.ativo ? "Assinatura ativa" : "Cartão agendado"}
            </p>
            <p style={{ fontSize: "0.88rem", color: c.textoSub, margin: "0 0 8px", lineHeight: 1.6 }}>
              {planoFamiliaAtual.ativo
                ? resumoFamilia.textoAcesso
                : `O cartão já está agendado para ${planoFamiliaAtual.primeiraCobrancaEm?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) || "a data combinada"}. Não é preciso assinar de novo.`}
            </p>
            <p style={{ fontSize: "0.88rem", color: c.texto, fontWeight: 800, margin: "0 0 8px", lineHeight: 1.6 }}>
              {resumoFamilia.textoPrecoAtual}
            </p>
            <p style={{ fontSize: "0.82rem", color: c.textoSub, margin: "0 0 12px", lineHeight: 1.6 }}>
              {estadoEscolhaServidor.assinaturaFamilia?.ajusteCartaoConfirmado &&
               estadoEscolhaServidor.assinaturaFamilia?.qtdFilhosAtivos === resumoFamilia.qtdFilhos
                ? `Próxima cobrança no cartão programada para R$ ${estadoEscolhaServidor.assinaturaFamilia.valorProximaCobrancaCartao}/${estadoEscolhaServidor.assinaturaFamilia.periodo === "anual" ? "ano" : "mês"} para ${rotuloFilhos(resumoFamilia.qtdFilhos)}, sem cobrança proporcional agora.`
                : planoFamiliaAtual.cartaoAgendado
                  ? textoAssinaturaAgendada(planoFamiliaAtual, diasTrial)
                  : resumoFamilia.textoRenovacao}
              {resumoFamilia.nomesInativos.length > 0
                ? ` ${nomesLista(resumoFamilia.nomesInativos)} ${resumoFamilia.nomesInativos.length === 1 ? "está guardado" : "estão guardados"}, fora do preço e sem acesso, com perfil e progresso preservados.`
                : ""}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, margin: "0 0 12px" }}>
              {resumoFamilia.tabela.map((item) => (
                <p key={item.qtdFilhos} style={{ fontSize: "0.78rem", color: item.qtdFilhos === resumoFamilia.qtdFilhos ? c.texto : c.textoSub, fontWeight: item.qtdFilhos === resumoFamilia.qtdFilhos ? 900 : 700, margin: 0, lineHeight: 1.5 }}>
                  {item.texto}{item.qtdFilhos === resumoFamilia.qtdFilhos ? " · sua família hoje" : ""}
                </p>
              ))}
            </div>
            <p style={{ fontSize: "0.78rem", color: c.textoSub, margin: 0 }}>
              Para cancelar ou pedir reembolso, use o formulário logo
              abaixo. Cancelando, não há nova cobrança e o acesso continua
              até o fim do período já pago; depois, bloqueia.
            </p>
          </div>
          {cartaoAgendadoFamilia && !primeiroPagamentoConhecido && filhosAtivos.length > 1 && (
            <div style={{ marginTop: 16 }}>
              <CardAssinaturaCompacto
                key={`agendado-${filhosAtivos.map((f) => f.id).join("-")}-${estadoEscolhaServidor.selecaoPendente?.checkoutId || ""}-${(estadoEscolhaServidor.selecaoPendente?.mantidosIds || []).join("-")}`}
                c={c}
                e={e}
                filho={filho}
                functions={functions}
                userPai={userPai}
                qtdFilhos={qtdFilhosAtivos}
                filhosAtivos={filhosAtivos}
                primeiroPagamentoEm={primeiroPagamentoConhecido}
                selecaoPendente={estadoEscolhaServidor.selecaoPendente}
                cartaoAgendado
                periodoAgendado={periodoCartaoAgendado}
                primeiraCobrancaAgendada={primeiraCobrancaAgendada}
                planoFamiliaAtual={planoFamiliaAtual}
              />
            </div>
          )}
          </>
        ) : secao === "assinar" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
              animation: "fadeIn 0.3s ease",
            }}
          >
            {/* Badge */}
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: "#E1F5EE",
                  color: "#085041",
                  border: "0.5px solid #5DCAA5",
                  borderRadius: 20,
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  padding: "4px 14px",
                }}
              >
                {`🚀 plano família — ${!primeiroPagamentoConhecido && qtdFilhosAtivos > 1 ? "escolha 1, 2 ou 3 filhos · " : ""}${tabelaPrecosTexto()}`}
              </div>
            </div>

            {/* Hero */}
            <div style={{ textAlign: "center" }}>
              <p
                style={{
                  fontSize: "1.1rem",
                  fontWeight: 800,
                  color: c.texto,
                  lineHeight: 1.4,
                  margin: "0 0 8px",
                }}
              >
                Seu filho provou que consegue.
                <br />
                Agora é a sua vez.
              </p>
              <p
                style={{
                  fontSize: "0.85rem",
                  color: c.textoSub,
                  lineHeight: 1.6,
                  margin: 0,
                }}
              >
                Garanta o acesso completo e acompanhe cada passo do
                desenvolvimento dele.
              </p>
            </div>

            {/* Card compacto pagamento — topo */}
            <CardAssinaturaCompacto
              key={`checkout-${filhosAtivos.map((f) => f.id).join("-")}-${primeiroPagamentoConhecido ? "pagante" : "antes"}-${estadoEscolhaServidor.selecaoPendente?.checkoutId || ""}`}
              c={c}
              e={e}
              filho={filho}
              functions={functions}
              userPai={userPai}
              qtdFilhos={qtdFilhosAtivos}
              metodoInicial={metodoAssinatura}
              metodoNonce={metodoAssinaturaNonce}
              filhosAtivos={filhosAtivos}
              primeiroPagamentoEm={primeiroPagamentoConhecido}
              selecaoPendente={estadoEscolhaServidor.selecaoPendente}
              planoFamiliaAtual={planoFamiliaAtual}
            />

            {/* Frases rotativas */}
            {/* Frases rotativas */}
            <div
              style={{
                background: c.card,
                border: `0.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: 20,
                minHeight: 88,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
              }}
            >
              <p
                key={frasesIdx}
                style={{
                  fontSize: "0.92rem",
                  fontWeight: 700,
                  color: c.texto,
                  lineHeight: 1.6,
                  margin: 0,
                  animation: "fadeIn 0.5s ease",
                }}
              >
                {FRASES_ASSINAR[frasesIdx].t}
                <span style={{ color: "#0F6E56" }}>
                  {FRASES_ASSINAR[frasesIdx].accent}
                </span>
                {FRASES_ASSINAR[frasesIdx].end}
              </p>
            </div>
            <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
              {FRASES_ASSINAR.map((_, i) => (
                <div
                  key={i}
                  onClick={() => setFrasesIdx(i)}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: i === frasesIdx ? "#0F6E56" : c.borda,
                    transform: i === frasesIdx ? "scale(1.4)" : "scale(1)",
                    transition: "all 0.3s",
                    cursor: "pointer",
                  }}
                />
              ))}
            </div>

            {/* Preco */}
            <div
              style={{
                background: c.card,
                border: "2px solid #5DCAA5",
                borderRadius: 16,
                padding: "24px 20px",
                textAlign: "center",
              }}
            >
              <p
                style={{
                  fontSize: "0.72rem",
                  color: c.textoSub,
                  letterSpacing: 1,
                  margin: "0 0 8px",
                }}
              >
                {!primeiroPagamentoConhecido && qtdFilhosAtivos > 1 ? "PLANO FAMÍLIA MENSAL · MANTENDO TODOS" : `PLANO FAMÍLIA MENSAL · ${rotuloFilhos(qtdFilhosAtivos)}`}
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 4,
                  justifyContent: "center",
                  marginBottom: 4,
                }}
              >
                <span
                  style={{
                    fontSize: "1rem",
                    fontWeight: 700,
                    color: "#0F6E56",
                  }}
                >
                  R$
                </span>
                <span
                  style={{
                    fontSize: "3.2rem",
                    fontWeight: 900,
                    color: "#0F6E56",
                    lineHeight: 1,
                  }}
                >
                  {precoFamilia(qtdFilhosAtivos)}
                </span>
                <span
                  style={{
                    fontSize: "1rem",
                    fontWeight: 700,
                    color: "#0F6E56",
                  }}
                >
                  /mês
                </span>
              </div>
              <p
                style={{
                  fontSize: "0.78rem",
                  color: c.textoSub,
                  margin: "6px 0 12px",
                }}
              >
                {textoPorDia(qtdFilhosAtivos)} · anual {precoTexto(qtdFilhosAtivos, "anual")}
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, margin: "0 0 12px" }}>
                {resumoFamilia.tabela.map((item) => (
                  <p key={item.qtdFilhos} style={{ fontSize: "0.78rem", color: item.qtdFilhos === qtdFilhosAtivos ? c.texto : c.textoSub, fontWeight: item.qtdFilhos === qtdFilhosAtivos ? 900 : 700, margin: 0, lineHeight: 1.5 }}>
                    {item.texto}{item.qtdFilhos === qtdFilhosAtivos ? " · sua família hoje" : ""}
                  </p>
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                {[
                  "✓ Cancele quando quiser",
                  "✓ Sem fidelidade",
                  "✓ Libera após a confirmação do pagamento",
                ].map((t) => (
                  <span
                    key={t}
                    style={{
                      fontSize: "0.72rem",
                      color: "#0F6E56",
                      fontWeight: 700,
                    }}
                  >
                    {typeof t === "object" ? t.nome || t.descricao || "" : t}
                  </span>
                ))}
              </div>
            </div>

            {/* Beneficios */}
            <div
              style={{
                background: c.card,
                border: `0.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: 20,
              }}
            >
              <p
                style={{
                  fontSize: "0.72rem",
                  color: c.textoSub,
                  letterSpacing: 1,
                  margin: "0 0 16px",
                  textTransform: "uppercase",
                }}
              >
                O que está incluído
              </p>
              {[
                {
                  icone: "🏫",
                  titulo: "Professor particular no celular",
                  sub: "Missões nos dias de aula, seguindo os assuntos da série e do bimestre.",
                },
                {
                  icone: "📱",
                  titulo: "O controle nas suas mãos",
                  sub: "Você vê as missões feitas, as matérias, os acertos e os dias de estudo.",
                },
                {
                  icone: "🧠",
                  titulo: "Orientador educacional no seu celular",
                  sub: "Tire dúvidas sobre rotina, comportamento e aprendizado — a qualquer hora.",
                },
                {
                  icone: "🏆",
                  titulo: "Reforço para os próximos passos",
                  sub: "Base nas matérias do 6º ao 9º ano, que também ajuda em vestibulinhos como o da ETEC.",
                },
                {
                  icone: "📊",
                  titulo: "Relatório completo de progresso",
                  sub: "Veja as missões, os acertos e o progresso, com histórico e PDF para guardar.",
                },
                {
                  icone: "🔄",
                  titulo: "Missões montadas a cada dia",
                  sub: "Criadas com inteligência artificial para a série e o bimestre da criança.",
                },
              ].map((b, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    marginBottom: i < 5 ? 14 : 0,
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      minWidth: 40,
                      borderRadius: 10,
                      background: "#E1F5EE",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.2rem",
                    }}
                  >
                    {b.icone}
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: "0.88rem",
                        fontWeight: 800,
                        color: c.texto,
                        margin: "0 0 2px",
                      }}
                    >
                      {b.titulo}
                    </p>
                    <p
                      style={{
                        fontSize: "0.78rem",
                        color: c.textoSub,
                        margin: 0,
                        lineHeight: 1.5,
                      }}
                    >
                      {b.sub}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Urgencia */}
            <div
              style={{
                background: "#E1F5EE",
                border: "0.5px solid #5DCAA5",
                borderRadius: 16,
                padding: 16,
                display: "flex",
                alignItems: "flex-start",
                gap: 12,
              }}
            >
              <span style={{ fontSize: "1.4rem", flexShrink: 0 }}>⏰</span>
              <p
                style={{
                  margin: 0,
                  fontSize: "0.85rem",
                  color: "#085041",
                  lineHeight: 1.5,
                  fontWeight: 600,
                }}
              >
                <strong style={{ color: "#0F6E56" }}>
                  Garantia de 30 dias
                </strong>
                , nas condições dos Termos de Uso — e 5 dias úteis grátis,
                sem cartão, para testar antes de pagar.
              </p>
            </div>

            <button
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              style={{
                width: "100%",
                padding: 16,
                borderRadius: 30,
                border: "none",
                background: "#0F6E56",
                color: "#E1F5EE",
                fontSize: "1rem",
                fontWeight: 900,
                cursor: "pointer",
                fontFamily: "'Nunito', sans-serif",
                letterSpacing: 0.5,
                boxSizing: "border-box",
              }}
            >
              🚀 Assinar no cartão ou Pix — ver opções acima ↑
            </button>
            <p
              style={{
                fontSize: "0.78rem",
                color: c.textoSub,
                textAlign: "center",
                margin: 0,
                lineHeight: 1.5,
              }}
            >
              🔒 Pagamento seguro via Mercado Pago • Cancele quando quiser •
              {`plano família ${tabelaPrecosTexto()}`}
            </p>

            {/* Contato */}
            <div
              style={{
                borderTop: `0.5px solid ${c.borda}`,
                paddingTop: 16,
                textAlign: "center",
              }}
            >
              <p
                style={{
                  fontSize: "0.78rem",
                  color: c.textoSub,
                  margin: "0 0 10px",
                  lineHeight: 1.5,
                }}
              >
                Dúvidas, sugestões ou precisa de ajuda?
                <br />
                Responderemos assim que possível.
              </p>
              <a
                href="mailto:contato@olloapp.com.br?subject=Dúvida%20EduPlay&body=Olá%2C%20tenho%20uma%20dúvida%20sobre%20o%20EduPlay%3A%0A%0A"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "13px 16px",
                  borderRadius: 14,
                  border: `0.5px solid ${c.borda}`,
                  background: "transparent",
                  color: c.textoSub,
                  fontSize: "0.85rem",
                  fontWeight: 700,
                  textDecoration: "none",
                  fontFamily: "'Nunito', sans-serif",
                }}
              >
                ✉️ Falar com a equipe — contato@olloapp.com.br
              </a>
            </div>
          </div>
        )}

        {secao === "assinar" && <PedidoFinanceiroResponsavel c={c} podePedir={familiaTemPlanoParaCancelar} />}

        {secao === "config" && !contaPendente && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
              animation: "fadeIn 0.3s ease",
            }}
          >
            {msgConfig && (
              <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 700, color: c.texto, background: "#F59E0B18", border: "1.5px solid #F59E0B88", borderRadius: 12, padding: "10px 12px", lineHeight: 1.5 }}>
                ⚠️ {msgConfig}
              </p>
            )}
            <div
              style={{
                background: c.card,
                border: `1.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: "16px 18px",
              }}
            >
              <p
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: c.textoSub,
                  margin: "0 0 12px",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                ⏱️ Rotina do Filho
              </p>

              {/* Dials — Tempo e Missoes */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    background: e ? "rgba(255,255,255,0.04)" : "#F8FBFF",
                    border: `1px solid ${c.borda}`,
                    borderRadius: 14,
                    padding: "16px 12px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.65rem",
                      color: c.textoSub,
                      letterSpacing: 1,
                      textTransform: "uppercase",
                      margin: 0,
                    }}
                  >
                    Tempo/dia
                  </p>
                  <div
                    style={{ position: "relative", width: 120, height: 120 }}
                  >
                    <svg
                      width="120"
                      height="120"
                      viewBox="0 0 120 120"
                      style={{ position: "absolute", top: 0, left: 0 }}
                    >
                      <circle
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke={e ? "#1A3347" : "#EEF2F7"}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray="242"
                        strokeDashoffset="0"
                        transform="rotate(135 60 60)"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke="#00D4AA"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray="242"
                        strokeDashoffset={Math.round(
                          242 - ((config.tempoEstudo - 30) / 90) * 242,
                        )}
                        transform="rotate(135 60 60)"
                        style={{ transition: "stroke-dashoffset 0.3s ease" }}
                      />
                    </svg>
                    <div
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%,-50%)",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "1.4rem",
                          fontWeight: 900,
                          color: c.accent,
                          lineHeight: 1,
                        }}
                      >
                        {config.tempoEstudo}
                      </div>
                      <div
                        style={{
                          fontSize: "0.6rem",
                          color: c.textoSub,
                          marginTop: 2,
                        }}
                      >
                        min
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={async () => {
                        const anterior = config.tempoEstudo;
                        const novo = Math.max(30, anterior - 15);
                        setConfig((p) => ({ ...p, tempoEstudo: novo }));
                        try {
                          if (filho?.id)
                            await atualizarCrianca(filho.id, { tempoEstudoMin: novo });
                          setMsgConfig("");
                        } catch (_) {
                          setConfig((p) => ({ ...p, tempoEstudo: anterior }));
                          setMsgConfig("Não consegui salvar o tempo de estudo. Confira a conexão e tente de novo.");
                        }
                      }}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        border: `1px solid ${c.borda}`,
                        background: "transparent",
                        color: c.texto,
                        fontSize: "1.1rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      −
                    </button>
                    <button
                      onClick={async () => {
                        const anterior = config.tempoEstudo;
                        const novo = Math.min(120, anterior + 15);
                        setConfig((p) => ({ ...p, tempoEstudo: novo }));
                        try {
                          if (filho?.id)
                            await atualizarCrianca(filho.id, { tempoEstudoMin: novo });
                          setMsgConfig("");
                        } catch (_) {
                          setConfig((p) => ({ ...p, tempoEstudo: anterior }));
                          setMsgConfig("Não consegui salvar o tempo de estudo. Confira a conexão e tente de novo.");
                        }
                      }}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        border: `1px solid ${c.borda}`,
                        background: "transparent",
                        color: c.texto,
                        fontSize: "1.1rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div
                  style={{
                    background: e ? "rgba(255,255,255,0.04)" : "#F8FBFF",
                    border: `1px solid ${c.borda}`,
                    borderRadius: 14,
                    padding: "16px 12px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.65rem",
                      color: c.textoSub,
                      letterSpacing: 1,
                      textTransform: "uppercase",
                      margin: 0,
                    }}
                  >
                    Missões/dia
                  </p>
                  <div
                    style={{ position: "relative", width: 120, height: 120 }}
                  >
                    <svg
                      width="120"
                      height="120"
                      viewBox="0 0 120 120"
                      style={{ position: "absolute", top: 0, left: 0 }}
                    >
                      <circle
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke={e ? "#1A3347" : "#EEF2F7"}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray="242"
                        strokeDashoffset="0"
                        transform="rotate(135 60 60)"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke="#5DCAA5"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray="242"
                        strokeDashoffset={Math.round(
                          242 - ((limiteMissoes - 3) / 4) * 242,
                        )}
                        transform="rotate(135 60 60)"
                        style={{ transition: "stroke-dashoffset 0.3s ease" }}
                      />
                    </svg>
                    <div
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%,-50%)",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "1.4rem",
                          fontWeight: 900,
                          color: "#5DCAA5",
                          lineHeight: 1,
                        }}
                      >
                        {limiteMissoes}
                      </div>
                      <div
                        style={{
                          fontSize: "0.6rem",
                          color: c.textoSub,
                          marginTop: 2,
                        }}
                      >
                        missões
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={async () => {
                        const anterior = limiteMissoes;
                        const novo = Math.max(3, anterior - 1);
                        setLimiteMissoes(novo);
                        try {
                          if (filho?.id)
                            await atualizarCrianca(filho.id, { limiteMissoes: novo });
                          setMsgConfig("");
                        } catch (_) {
                          setLimiteMissoes(anterior);
                          setMsgConfig("Não consegui salvar o limite de missões. Confira a conexão e tente de novo.");
                        }
                      }}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        border: `1px solid ${c.borda}`,
                        background: "transparent",
                        color: c.texto,
                        fontSize: "1.1rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      −
                    </button>
                    <button
                      onClick={async () => {
                        const anterior = limiteMissoes;
                        const novo = Math.min(7, anterior + 1);
                        setLimiteMissoes(novo);
                        try {
                          if (filho?.id)
                            await atualizarCrianca(filho.id, { limiteMissoes: novo });
                          setMsgConfig("");
                        } catch (_) {
                          setLimiteMissoes(anterior);
                          setMsgConfig("Não consegui salvar o limite de missões. Confira a conexão e tente de novo.");
                        }
                      }}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        border: `1px solid ${c.borda}`,
                        background: "transparent",
                        color: c.texto,
                        fontSize: "1.1rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div
                style={{
                  background: e
                    ? "rgba(0,212,170,0.06)"
                    : "rgba(0,212,170,0.05)",
                  border: `1px solid ${c.accent}22`,
                  borderRadius: 12,
                  padding: "12px 14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: "0.9rem" }}>🗓️</span>
                  <span
                    style={{
                      fontSize: "0.78rem",
                      color: c.texto,
                      fontWeight: 700,
                    }}
                  >
                    {config.tempoEstudo} min/dia · {limiteMissoes} missões · ~
                    {Math.round(config.tempoEstudo / limiteMissoes)} min cada
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: "0.9rem" }}>📅</span>
                  <span style={{ fontSize: "0.75rem", color: c.textoSub }}>
                    5 dias úteis = {limiteMissoes * 5} missões/semana · ~
                    {limiteMissoes * 20} missões/mês
                  </span>
                </div>
              </div>
            </div>
            {/* Bloqueio por tempo + PIN parental */}
            <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "18px 18px" }}>
              <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 10px" }}>
                ⏰ Bloqueio por tempo
              </p>
              <p style={{ fontSize: "0.82rem", color: c.textoSub, lineHeight: 1.5, margin: "0 0 12px" }}>
                {bloqueioAtivo
                  ? `Ativado: a criança usa até ${config.tempoEstudo} min por dia e depois a tela bloqueia pedindo o PIN.`
                  : "Desativado. Ao ativar, a criança usa até o tempo/dia escolhido acima e depois a tela bloqueia pedindo o PIN."}
                {(filho?.pinParentalHash || filho?.pinDefinido) ? " PIN já definido — preencha abaixo só para trocar." : " Para ativar, defina um PIN de 4 números."}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                <input type="password" inputMode="numeric" maxLength={4} placeholder="Novo PIN" aria-label="Novo PIN de 4 números"
                  value={pinNovo} onChange={(ev) => setPinNovo(ev.target.value.replace(/\D/g, ""))}
                  style={{ flex: "1 1 170px", minWidth: 0, width: "100%", minHeight: 52, boxSizing: "border-box", padding: "12px 6px", borderRadius: 12, border: `1.5px solid ${c.borda}`, background: c.card2, color: c.texto, fontSize: "0.95rem", lineHeight: 1.2, textAlign: "center", letterSpacing: 1, textIndent: 1 }} />
                <input type="password" inputMode="numeric" maxLength={4} placeholder="Confirmar PIN" aria-label="Confirmar PIN de 4 números"
                  value={pinConfirmar} onChange={(ev) => setPinConfirmar(ev.target.value.replace(/\D/g, ""))}
                  style={{ flex: "1 1 170px", minWidth: 0, width: "100%", minHeight: 52, boxSizing: "border-box", padding: "12px 6px", borderRadius: 12, border: `1.5px solid ${c.borda}`, background: c.card2, color: c.texto, fontSize: "0.95rem", lineHeight: 1.2, textAlign: "center", letterSpacing: 1, textIndent: 1 }} />
              </div>
              {msgBloqueio && (
                <p style={{ fontSize: "0.8rem", color: c.texto, margin: "0 0 10px" }}>{msgBloqueio}</p>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button disabled={salvandoBloqueio} onClick={() => handleSalvarBloqueio(true)}
                  style={{ flex: "1 1 180px", minWidth: 0, minHeight: 48, boxSizing: "border-box", padding: "13px 16px", borderRadius: 50, border: "none", background: c.accent, color: "#04382C", fontWeight: 900, lineHeight: 1.2, whiteSpace: "normal", cursor: "pointer" }}>
                  {bloqueioAtivo ? "Salvar bloqueio e PIN" : "Ativar bloqueio"}
                </button>
                {bloqueioAtivo && (
                  <button disabled={salvandoBloqueio} onClick={() => handleSalvarBloqueio(false)}
                    style={{ flex: "1 1 120px", minWidth: 0, minHeight: 48, boxSizing: "border-box", padding: "13px 16px", borderRadius: 50, border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto, fontWeight: 800, lineHeight: 1.2, whiteSpace: "normal", cursor: "pointer" }}>
                    Desativar
                  </button>
                )}
              </div>
            </div>
            {/* Resumo para os pais: diário, semanal e mensal independentes */}
            <ConfigResumo c={c} uid={userPai?.uid} />
            {/* Avisos push neste aparelho: quarta e sexta, às 20h */}
            <AvisosPush c={c} uid={userPai?.uid} />
            {/* Toggle missoes automaticas */}
            <div
              style={{
                background: c.card,
                border: `1.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: "18px 18px",
              }}
            >
              <p
                style={{
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  color: c.textoSub,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                  margin: "0 0 14px",
                }}
              >
                🤖 Missões Automáticas
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <div style={{ flex: 1 }}>
                  <p
                    style={{
                      fontSize: "0.88rem",
                      fontWeight: 800,
                      color: c.texto,
                      margin: "0 0 4px",
                    }}
                  >
                    Gerar missões automaticamente
                  </p>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: c.textoSub,
                      margin: 0,
                      lineHeight: 1.5,
                    }}
                  >
                    Se você não gerar missões, o sistema cria automaticamente
                    de madrugada, nos dias úteis.
                  </p>
                </div>
                <button
                  onClick={async () => {
                    const novo = !autoMissoes;
                    setAutoMissoes(novo);
                    try {
                      const { db } = await import("../services/firebaseDb");
                      const { doc, setDoc } =
                        await import("firebase/firestore");
                      // Por filho: grava no documento dele. No
                      // responsável fica só "algum filho ligado",
                      // que é o que o job da madrugada procura.
                      if (filho?.id) {
                        await setDoc(
                          doc(db, "criancas", filho.id),
                          { autoMissoes: novo },
                          { merge: true },
                        );
                      }
                      const algumLigado =
                        novo || filhos.some((f) => f.id !== filho?.id && f.autoMissoes === true);
                      await setDoc(
                        doc(db, "responsaveis", userPai.uid),
                        { autoMissoes: algumLigado },
                        { merge: true },
                      );
                      if (filho?.id) {
                        setFilhos((prev) =>
                          prev.map((f) => (f.id === filho.id ? { ...f, autoMissoes: novo } : f)),
                        );
                      }
                      setMsgConfig("");
                    } catch (_) {
                      setAutoMissoes(!novo);
                      setMsgConfig("Não consegui salvar as missões automáticas. Confira a conexão e tente de novo.");
                    }
                  }}
                  style={{
                    width: 50,
                    height: 28,
                    borderRadius: 14,
                    border: "none",
                    background: autoMissoes ? "#0F6E56" : c.borda,
                    cursor: "pointer",
                    position: "relative",
                    flexShrink: 0,
                    transition: "background 0.25s",
                  }}
                  aria-label="ativar missões automáticas"
                >
                  <div
                    style={{
                      position: "absolute",
                      top: 4,
                      left: autoMissoes ? 26 : 4,
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      background: "#fff",
                      transition: "left 0.25s",
                    }}
                  />
                </button>
              </div>
              <div
                style={{
                  borderRadius: 10,
                  padding: "10px 14px",
                  fontSize: "0.78rem",
                  lineHeight: 1.6,
                  fontWeight: 600,
                  background: autoMissoes
                    ? "#E1F5EE"
                    : e
                      ? "rgba(255,255,255,0.04)"
                      : "#F8FBFF",
                  color: autoMissoes ? "#085041" : c.textoSub,
                  border: `1px solid ${autoMissoes ? "#5DCAA5" : c.borda}`,
                  transition: "all 0.3s",
                }}
              >
                {autoMissoes
                  ? "✅ Ativado — Toda madrugada de dia útil (antes das 7h) o sistema gera missões automaticamente para seu filho."
                  : "⏸️ Desativado — Você gera as missões manualmente pela aba Missões."}
              </div>
            </div>

            {/* Ferias opcionais: padrao descansar; pai pode continuar */}
            <div style={{ background: c.card, border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "18px 18px" }}>
              <p style={{ fontSize: "0.72rem", fontWeight: 800, color: c.textoSub, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 14px" }}>
                🏖️ Férias escolares
              </p>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", minHeight: 44 }}>
                <input
                  type="checkbox"
                  checked={feriasContinuar}
                  disabled={salvandoFerias}
                  onChange={async (ev) => {
                    const ligar = ev.target.checked;
                    const anterior = feriasContinuar;
                    setFeriasContinuar(ligar);
                    setSalvandoFerias(true);
                    setMsgFerias("");
                    try {
                      const { db } = await import("../services/firebaseDb");
                      const { doc, setDoc } = await import("firebase/firestore");
                      await setDoc(doc(db, "criancas", filho.id), { feriasContinuarMissoes: ligar }, { merge: true });
                      localStorage.setItem("eduplay_ferias_continuar", ligar ? "1" : "0");
                      setMsgFerias(ligar
                        ? "Pronto: as missões continuam nas férias, em dias de semana."
                        : "Pronto: férias com descanso, sem missões novas até a volta às aulas.");
                    } catch (_) {
                      setFeriasContinuar(anterior);
                      setMsgFerias("Não consegui salvar essa escolha. Confira a conexão e tente de novo.");
                    }
                    setSalvandoFerias(false);
                  }}
                  style={{ width: 22, height: 22, cursor: "pointer", accentColor: "#00D4AA", flexShrink: 0, marginTop: 2 }}
                />
                <span>
                  <span style={{ display: "block", fontSize: "0.88rem", fontWeight: 800, color: c.texto, lineHeight: 1.4 }}>
                    Continuar missões nas férias
                  </span>
                  <span style={{ display: "block", fontSize: "0.75rem", color: c.textoSub, lineHeight: 1.5, marginTop: 4 }}>
                    Desligado (padrão): nas férias escolares não há missões novas nem cobrança, e as pendentes esperam a volta às aulas. Ligado: {filho?.nome?.split(" ")[0] || "seu filho"} continua recebendo missões em dias de semana durante as férias. Fim de semana e feriado continuam descanso dos dois jeitos.
                  </span>
                </span>
              </label>
              {msgFerias && (
                <p style={{ fontSize: "0.75rem", color: c.textoSub, margin: "8px 0 0", lineHeight: 1.5 }}>{msgFerias}</p>
              )}
            </div>

            {/* Aviso: pausado automaticamente por inatividade */}
            {filho?.autoPausadaPorInatividade && (
              <div
                style={{
                  background: "#EF444412",
                  border: "1.5px solid #EF444444",
                  borderRadius: 16,
                  padding: "16px 18px",
                }}
              >
                <p
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 800,
                    color: "#B91C1C",
                    margin: "0 0 6px",
                  }}
                >
                  🛑 Geração automática pausada por inatividade
                </p>
                <p
                  style={{
                    fontSize: "0.78rem",
                    color: c.textoSub,
                    margin: "0 0 12px",
                    lineHeight: 1.5,
                  }}
                >
                  {filho?.nome?.split(" ")[0] || "Sua criança"} ficou 3 dias
                  úteis ou mais sem completar nenhuma missão, então o sistema parou
                  de gerar novas automaticamente — pra não empilhar missões
                  que ninguém está fazendo. Toque abaixo para retomar.
                </p>
                <button
                  onClick={async () => {
                    setFilho((prev) => ({
                      ...prev,
                      autoPausadaPorInatividade: false,
                    }));
                    try {
                      await atualizarCrianca(filho.id, {
                        autoPausadaPorInatividade: false,
                        // Conta os 3 dias de inatividade a partir da retomada
                        retomadaEm: new Date(),
                      });
                      setMsgConfig("");
                    } catch (_) {
                      setFilho((prev) => ({
                        ...prev,
                        autoPausadaPorInatividade: true,
                      }));
                      setMsgConfig("Não consegui retomar a geração automática. Confira a conexão e tente de novo.");
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "11px",
                    borderRadius: 12,
                    border: "none",
                    background: "#DC2626",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  Retomar geração automática
                </button>
              </div>
            )}

            {/* Pausar missões */}
            <div
              style={{
                background: c.card,
                border: `1.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: "16px 18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 10,
                  gap: 12,
                }}
              >
                <div>
                  <p
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 800,
                      color: c.texto,
                      margin: "0 0 4px",
                    }}
                  >
                    ⏸️ Pausar missões
                  </p>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: c.textoSub,
                      margin: 0,
                      lineHeight: 1.5,
                    }}
                  >
                    Pausa temporariamente sem desativar a conta.{" "}
                    {filho?.nome?.split(" ")[0] || "sua criança"} vê uma
                    mensagem incentivando a aproveitar a pausa em vez das
                    missões.
                  </p>
                </div>
                <button
                  onClick={async () => {
                    const novo = !filho?.missoesPausadas;
                    setFilho((prev) => ({ ...prev, missoesPausadas: novo }));
                    try {
                      await atualizarCrianca(filho.id, {
                        missoesPausadas: novo,
                      });
                      setMsgConfig("");
                    } catch (_) {
                      setFilho((prev) => ({ ...prev, missoesPausadas: !novo }));
                      setMsgConfig("Não consegui salvar a pausa das missões. Confira a conexão e tente de novo.");
                    }
                  }}
                  style={{
                    width: 50,
                    height: 28,
                    borderRadius: 14,
                    border: "none",
                    background: filho?.missoesPausadas ? "#F59E0B" : c.borda,
                    cursor: "pointer",
                    position: "relative",
                    flexShrink: 0,
                    transition: "background 0.25s",
                  }}
                  aria-label="pausar missões"
                >
                  <div
                    style={{
                      position: "absolute",
                      top: 4,
                      left: filho?.missoesPausadas ? 26 : 4,
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      background: "#fff",
                      transition: "left 0.25s",
                    }}
                  />
                </button>
              </div>
              {filho?.missoesPausadas && (
                <div
                  style={{
                    borderRadius: 10,
                    padding: "10px 14px",
                    fontSize: "0.78rem",
                    lineHeight: 1.6,
                    fontWeight: 600,
                    background: "#F59E0B15",
                    color: "#B45309",
                    border: "1px solid #F59E0B44",
                  }}
                >
                  ⏸️ Pausado — {filho?.nome?.split(" ")[0] || "sua criança"}{" "}
                  não vê missões novas até você retomar.
                </div>
              )}
              {filho?.missoesPausadas && (
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  {[
                    { id: "descanso", label: "😌 Descanso" },
                    { id: "ferias", label: "🏖️ Recesso / Férias" },
                  ].map((op) => (
                    <button
                      key={op.id}
                      onClick={async () => {
                        setFilho((prev) => ({ ...prev, pausaMotivo: op.id }));
                        try {
                          await atualizarCrianca(filho.id, {
                            pausaMotivo: op.id,
                          });
                          setMsgConfig("");
                        } catch (_) {
                          setMsgConfig("Não consegui salvar o motivo da pausa. Confira a conexão e tente de novo.");
                        }
                      }}
                      style={{
                        flex: 1,
                        padding: "8px 10px",
                        borderRadius: 10,
                        border: `1.5px solid ${(filho?.pausaMotivo || "descanso") === op.id ? "#F59E0B" : c.borda}`,
                        background:
                          (filho?.pausaMotivo || "descanso") === op.id
                            ? "#F59E0B15"
                            : "transparent",
                        color:
                          (filho?.pausaMotivo || "descanso") === op.id
                            ? "#B45309"
                            : c.textoSub,
                        fontWeight: 700,
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        fontFamily: "'Nunito', sans-serif",
                      }}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div
              style={{
                background: `linear-gradient(135deg, ${e ? "#1A1A2E" : "#FFF8E8"}, ${e ? "#2D1B4E" : "#FFF0D4"})`,
                border: "2px solid #FFB83044",
                borderRadius: 16,
                padding: "16px 18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: "1.5rem" }}>🎁</span>
                <p
                  style={{
                    fontSize: "0.9rem",
                    fontWeight: 800,
                    color: e ? "#FFB830" : "#B07D00",
                    margin: 0,
                    textTransform: "uppercase",
                    letterSpacing: 1,
                  }}
                >
                  Contrato de Premiação
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px",
                }}
              >
                <p
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 800,
                    color: e ? "#A0B8C8" : "#8A6D3B",
                    margin: 0,
                  }}
                >
                  HABILITAR PREMIAÇÃO
                </p>
                <input
                  type="checkbox"
                  checked={premio.length > 0}
                  onChange={async (ev) => {
                    if (ev.target.checked) {
                      setPremio("Semanal| ");
                      return;
                    }
                    // Desligar também salva: antes só sumia da tela e o
                    // prêmio antigo voltava no próximo carregamento
                    // (o botão salvar só existe com premio.length > 0).
                    const anterior = premio;
                    setPremio("");
                    try {
                      const { db } = await import("../services/firebaseDb");
                      const { doc, setDoc } = await import("firebase/firestore");
                      if (!userPai?.uid) throw new Error("sem sessao");
                      await setDoc(doc(db, "responsaveis", userPai.uid), { premio: "" }, { merge: true });
                      await Promise.all(filhos.map((f) =>
                        setDoc(doc(db, "criancas", f.id), { premio: "" }, { merge: true })));
                      setPremioEditando(false);
                      setMsgPremio("Premiação desligada e salva. A foto guardada continua aqui se você religar.");
                    } catch (_) {
                      setPremio(anterior);
                      setMsgPremio("Não consegui salvar o desligamento da premiação. Confira a conexão e tente de novo.");
                    }
                  }}
                  style={{
                    width: "20px",
                    height: "20px",
                    cursor: "pointer",
                    accentColor: "#00D4AA",
                  }}
                />
              </div>

              {premio.length > 0 && (
                <div style={{ marginBottom: "14px" }}>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: e ? "#A0B8C8" : "#8A6D3B",
                      margin: "0 0 8px",
                    }}
                  >
                    Frequência da Meta:
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {["Semanal", "Quinzenal", "Mensal", "Bimestral"].map(
                      (f) => {
                        const atual = premio.includes("|")
                          ? premio.split("|")[0]
                          : "Semanal";
                        const rotulos = {
                          Semanal: "Semanal",
                          Quinzenal: "Quinzenal",
                          Mensal: "Fim do mês",
                          Bimestral: "Fim do bimestre",
                        };
                        const sel = atual === f;
                        return (
                          <button
                            key={f}
                            onClick={() => {
                              const textoAtual = premio.includes("|")
                                ? premio.split("|")[1]
                                : premio;
                              setPremio(f + "|" + textoAtual);
                            }}
                            style={{
                              flex: "1 1 calc(50% - 8px)",
                              minWidth: 120,
                              padding: "11px 8px",
                              borderRadius: 12,
                              border: `2px solid ${sel ? "#00D4AA" : e ? "#334155" : "#E2E8F0"}`,
                              background: sel ? "#00D4AA18" : "transparent",
                              color: sel
                                ? "#00D4AA"
                                : e
                                  ? "#A0B8C8"
                                  : "#64748B",
                              fontWeight: 800,
                              fontSize: "0.8rem",
                              cursor: "pointer",
                              fontFamily: "'Nunito', sans-serif",
                              transition: "all 0.15s",
                            }}
                          >
                            {sel ? "✓ " : ""}
                            {rotulos[f]}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              )}

              <p
                style={{
                  fontSize: "0.75rem",
                  color: e ? "#A0B8C8" : "#8A6D3B",
                  margin: "0 0 12px",
                  display: premio.length > 0 ? "block" : "none",
                }}
              >
                Qual será o prêmio?
              </p>
              <textarea
                value={
                  premio.includes("|")
                    ? premio.split("|")[1]?.trimStart()
                    : premio
                }
                onChange={(ev) => {
                  const freq = premio.includes("|")
                    ? premio.split("|")[0]
                    : "Semanal";
                  setPremio(freq + "| " + ev.target.value);
                }}
                placeholder="Ex: Uma noite da pizza, um passeio especial..."
                style={{
                  display: premio.length > 0 ? "block" : "none",
                  width: "100%",
                  height: "70px",
                  padding: "12px",
                  borderRadius: "12px",
                  border: "1px solid #FFB83066",
                  background: e ? "rgba(0,0,0,0.2)" : "#FFFFFF",
                  color: c.texto,
                  outline: "none",
                  resize: "none",
                  fontSize: "0.85rem",
                  fontFamily: "'Nunito', sans-serif",
                  boxSizing: "border-box",
                }}
              />
              {premio.length > 0 && (
                <button
                  onClick={async () => {
                    const textoDoPremio = premio.includes("|") ? premio.split("|").slice(1).join("|").trim() : premio.trim();
                    if (textoDoPremio.length < 3) {
                      setMsgPremio("Escreva qual será o prêmio antes de salvar — sem isso, a criança não sabe o que está conquistando.");
                      return;
                    }
                    try {
                      const { db } = await import("../services/firebaseDb");
                      const { doc, setDoc } =
                        await import("firebase/firestore");
                      if (!userPai?.uid) {
                        setMsgPremio("Sua sessão expirou. Saia da conta, entre de novo e tente salvar outra vez.");
                        return;
                      }
                      await setDoc(
                        doc(db, "responsaveis", userPai.uid),
                        {
                          premio: premio,
                          premioImagemUrl: premioImagemUrl || null,
                        },
                        { merge: true },
                      );
                      // O espelho na criança é o que ela vê: se falhar,
                      // nada de dizer que salvou.
                      await Promise.all(filhos.map((f) => setDoc(
                        doc(db, "criancas", f.id),
                        { premio: premio, premioImagemUrl: premioImagemUrl || null },
                        { merge: true },
                      )));
                      setPremioEditando(false);
                      setMsgPremio("Prêmio e regras salvos! " + (filho?.nome?.split(" ")[0] || "Seu filho") + " já vê o prêmio e o progresso na tela dele.");
                    } catch (err) {
                      setMsgPremio("Não consegui salvar o prêmio. Confira a conexão e tente de novo.");
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "13px",
                    marginTop: "10px",
                    background: "#00D4AA",
                    color: "#1E293B",
                    border: "none",
                    borderRadius: "12px",
                    fontWeight: 800,
                    cursor: "pointer",
                    fontSize: "0.95rem",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                >
                  💾 Salvar Regras do Prêmio
                </button>
              )}
            </div>

            {msgPremio && (
              <p style={{ margin: "0 0 12px", fontSize: "0.82rem", fontWeight: 700, color: c.texto, background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 12, padding: "10px 12px", lineHeight: 1.5 }}>
                {msgPremio}
              </p>
            )}

            {/* Card visualizacao premio salvo */}
            {premio.length > 0 && !premioEditando && (
              <div
                style={{ animation: "fadeIn 0.3s ease", marginBottom: "14px" }}
              >
                <div
                  style={{
                    borderRadius: "16px",
                    border: "1.5px solid #FFB83044",
                    background: e ? "rgba(0,0,0,0.2)" : "#FFFBF0",
                    padding: "14px 16px",
                  }}
                >
                  <div
                    style={{ display: "flex", gap: 14, alignItems: "center" }}
                  >
                    {premioImagemUrl && (
                      <img
                        src={premioImagemUrl}
                        alt="Premio"
                        style={{
                          width: 74,
                          height: 74,
                          objectFit: "cover",
                          borderRadius: "14px",
                          flexShrink: 0,
                          boxShadow: "0 3px 10px rgba(0,0,0,0.3)",
                        }}
                        onError={(ev) => {
                          ev.target.style.display = "none";
                        }}
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p
                        style={{
                          fontSize: "0.68rem",
                          fontWeight: 800,
                          color: "#FFB830",
                          margin: "0 0 4px",
                          textTransform: "uppercase",
                          letterSpacing: 1,
                        }}
                      >
                        🏆 Prêmio configurado
                      </p>
                      <p
                        style={{
                          fontSize: "0.88rem",
                          fontWeight: 800,
                          color: e ? "#F8FAFC" : "#1E293B",
                          margin: "0 0 4px",
                          lineHeight: 1.35,
                        }}
                      >
                        {premio.includes("|")
                          ? premio.split("|")[1]?.trim()
                          : premio}
                      </p>
                      <span
                        style={{
                          fontSize: "0.65rem",
                          fontWeight: 800,
                          color: "var(--accent)",
                          background: "#00D4AA18",
                          border: "1px solid #00D4AA44",
                          borderRadius: 8,
                          padding: "2px 8px",
                        }}
                      >
                        {premio.includes("|")
                          ? premio.split("|")[0]
                          : "Semanal"}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button
                      onClick={() => setPremioEditando(true)}
                      style={{
                        flex: 1,
                        padding: "12px",
                        borderRadius: "12px",
                        border: "1.5px solid #00D4AA44",
                        background: "#00D4AA15",
                        color: "var(--accent)",
                        fontWeight: 800,
                        cursor: "pointer",
                        fontSize: "0.9rem",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      ✏️ Editar
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirmarExcluirPremio) {
                          setConfirmarExcluirPremio(true);
                          setMsgPremio("Toque em Excluir de novo para confirmar a exclusão do prêmio salvo.");
                          return;
                        }
                        setConfirmarExcluirPremio(false);
                        try {
                          const { db } =
                            await import("../services/firebaseDb");
                          const { doc, setDoc } =
                            await import("firebase/firestore");
                          await setDoc(
                            doc(db, "responsaveis", userPai.uid),
                            { premio: "", premioImagemUrl: null },
                            { merge: true },
                          );
                          if (filho?.id) {
                            try {
                              await setDoc(
                                doc(db, "criancas", filho.id),
                                { premio: "", premioImagemUrl: null },
                                { merge: true },
                              );
                            } catch (_) {}
                          }
                          setPremio("");
                          setPremioImagemUrl(null);
                          setPremioEditando(false);
                          setMsgPremio("Prêmio excluído.");
                        } catch (err) {
                          setMsgPremio("Não consegui excluir o prêmio. Confira a conexão e tente de novo.");
                        }
                      }}
                      style={{
                        flex: 1,
                        padding: "12px",
                        borderRadius: "12px",
                        border: "1.5px solid #EF444440",
                        background: "#EF444410",
                        color: "var(--danger-text)",
                        fontWeight: 800,
                        cursor: "pointer",
                        fontSize: "0.9rem",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      🗑️ Excluir
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Formulario premio - so mostra se editando ou novo */}
            {premio.length > 0 && premioEditando && (
              <div style={{ marginBottom: "14px" }}>
                {/* Upload foto */}
                <div
                  style={{
                    padding: "12px",
                    borderRadius: "14px",
                    border: "1.5px solid #A0B8C833",
                    background: e ? "rgba(255,255,255,0.05)" : "#F8FAFC",
                    textAlign: "center",
                    marginBottom: "12px",
                  }}
                >
                  {premioImagemUrl ? (
                    <div
                      style={{
                        position: "relative",
                        display: "inline-block",
                        width: "100%",
                      }}
                    >
                      <img
                        src={premioImagemUrl}
                        alt="Premio"
                        style={{
                          width: "100%",
                          height: "170px",
                          objectFit: "cover",
                          borderRadius: "14px",
                          boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
                        }}
                      />
                      <button
                        onClick={() => setPremioImagemUrl(null)}
                        style={{
                          position: "absolute",
                          top: 5,
                          right: 5,
                          background: "#EF4444",
                          color: "white",
                          border: "none",
                          borderRadius: "50%",
                          width: 24,
                          height: 24,
                          cursor: "pointer",
                          fontWeight: "bold",
                        }}
                      >
                        X
                      </button>
                    </div>
                  ) : (
                    <>
                      <p
                        style={{
                          fontSize: "0.75rem",
                          color: c.textoSub,
                          margin: "0 0 8px",
                        }}
                      >
                        Adicionar foto do prêmio (Opcional)
                      </p>
                      <input
                        type="file"
                        accept="image/*"
                        id="fotoPremioInput"
                        style={{ display: "none" }}
                        onChange={async (ev) => {
                          const file = ev.target.files?.[0];
                          ev.target.value = "";
                          if (!file) return;
                          const problema = validarArquivoFoto(file);
                          if (problema) {
                            setMsgPremio(problema);
                            return;
                          }
                          setUploadingFoto(true);
                          setMsgPremio("");
                          let etapa = "ler";
                          try {
                            const url = await fotoParaDataUrl(file, { lado: 640, quadrada: false, limite: LIMITE_DATA_URL_PREMIO });
                            setPremioImagemUrl(url);
                            setMsgPremio("Foto do prêmio enviada! Toque em Salvar Regras do Prêmio para guardar.");
                          } catch (err) {
                            console.error("[foto-premio]", etapa, err?.code || err?.message);
                            setMsgPremio(mensagemErroFoto(err, etapa));
                          }
                          setUploadingFoto(false);
                        }}
                      />
                      <button
                        onClick={() =>
                          document.getElementById("fotoPremioInput").click()
                        }
                        disabled={uploadingFoto}
                        style={{
                          padding: "8px 16px",
                          background: "#00D4AA20",
                          color: "var(--accent)",
                          border: "1.5px solid #00D4AA",
                          borderRadius: "8px",
                          fontWeight: "bold",
                          cursor: "pointer",
                          fontSize: "0.8rem",
                        }}
                      >
                        {uploadingFoto ? "Enviando..." : "Escolher Foto"}
                      </button>
                      {msgPremio && (
                        <p style={{ margin: "10px 0 0", fontSize: "0.8rem", fontWeight: 700, color: c.texto, lineHeight: 1.5 }}>
                          {msgPremio}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <button
                  onClick={() => setPremioEditando(false)}
                  style={{
                    width: "100%",
                    padding: "9px",
                    marginTop: "6px",
                    background: "transparent",
                    color: c.textoSub,
                    border: `1px solid ${c.borda}`,
                    borderRadius: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  Cancelar
                </button>
              </div>
            )}

            {/* Preview modal premiacao */}
            {premio.length > 0 && (
              <div
                style={{
                  background: e ? "#0F1F0F" : "#FFFBEB",
                  border: "2px solid #FFD70066",
                  borderRadius: 16,
                  padding: "16px 18px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginBottom: 12,
                  }}
                >
                  <span style={{ fontSize: "1.4rem" }}>🎆</span>
                  <div>
                    <p
                      style={{
                        fontSize: "0.85rem",
                        fontWeight: 800,
                        color: "#FFD700",
                        margin: 0,
                        textTransform: "uppercase",
                        letterSpacing: 1,
                      }}
                    >
                      Visualizar Card da Criança
                    </p>
                    <p
                      style={{
                        fontSize: "0.72rem",
                        color: c.textoSub,
                        margin: "2px 0 0",
                      }}
                    >
                      Veja exatamente como seu filho verá a tela de premiação
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setMostrarPreviewPremio(true)}
                  style={{
                    width: "100%",
                    padding: "12px",
                    background: "linear-gradient(135deg,#00D4AA,#00B894)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 12,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: "0.95rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  Visualizar como a Criança Vê
                </button>
              </div>
            )}

            <ModalPremiacao
              isOpen={mostrarPreviewPremio}
              fechar={() => setMostrarPreviewPremio(false)}
              premioTexto={
                premio.includes("|") ? premio.split("|")[1]?.trim() : premio
              }
              premioImagemUrl={premioImagemUrl}
              premioFreq={
                premio.includes("|") ? premio.split("|")[0] : "Semanal"
              }
              e={e}
            />

            <div
              style={{
                background: c.card,
                border: `1.5px solid ${c.borda}`,
                borderRadius: 16,
                padding: "16px 18px",
              }}
            >
              <p
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: c.textoSub,
                  margin: "0 0 12px",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                👤 Conta
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 14,
                }}
              >
                {userPai?.photoURL ? (
                  <img
                    src={userPai.photoURL}
                    style={{ width: 40, height: 40, borderRadius: "50%" }}
                    alt=""
                  />
                ) : (
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: "50%",
                      background: `${c.azul}22`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.2rem",
                    }}
                  >
                    👤
                  </div>
                )}
                <div>
                  <p
                    style={{
                      fontSize: "0.9rem",
                      fontWeight: 700,
                      color: c.texto,
                      margin: 0,
                    }}
                  >
                    {userPai?.displayName || "Responsável"}
                  </p>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: c.textoSub,
                      margin: 0,
                    }}
                  >
                    {userPai?.email}
                  </p>
                </div>
              </div>
              {userPai?.email === "thiago.rpba@gmail.com" && (
                <button
                  onClick={() => navigate("/admin")}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: 12,
                    border: "2px solid #00D4AA",
                    background: "#00D4AA18",
                    color: c.texto,
                    fontWeight: 900,
                    fontSize: "0.88rem",
                    cursor: "pointer",
                    fontFamily: "'Nunito', sans-serif",
                    marginBottom: 10,
                    lineHeight: 1.4,
                  }}
                >
                  🧑‍🏫 Painel admin — fila de revisão pedagógica
                </button>
              )}
              <button
                onClick={handleLogout}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: 12,
                  border: "1.5px solid #EF444440",
                  background: "#EF444410",
                  color: "var(--danger-text)",
                  fontWeight: 800,
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif",
                  marginBottom: 10,
                }}
              >
                Sair da conta
              </button>

              {/* ── Botão desativar conta ── */}
              <button
                onClick={() => setMostrarModalExcluir(true)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: 12,
                  border: `1.5px solid ${c.borda}`,
                  background: "transparent",
                  color: c.textoSub,
                  fontWeight: 700,
                  fontSize: "0.82rem",
                  cursor: "pointer",
                  fontFamily: "'Nunito', sans-serif",
                }}
              >
                Desativar conta
              </button>
            </div>
          </div>
        )}
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700;800;900&display=swap');
        @keyframes fadeIn  { from{opacity:0;transform:translateY(5px)} to{opacity:1;transform:translateY(0)} }
        @keyframes girarIA { 0%{transform:rotateY(0deg)} 100%{transform:rotateY(360deg)} }
        @keyframes pulsar  { 0%,100%{transform:scale(1);opacity:0.7} 50%{transform:scale(1.2);opacity:1} }
      `}</style>
    </div>
  );
}
