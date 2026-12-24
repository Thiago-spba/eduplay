import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resumirAprendizado } from "./resumoAprendizado.js";
import { CURRICULO_PREVIA, assuntosDaSerie } from "./curriculoPrevia.js";
import {
  ROTULOS_PAGINAS_EXPIRADO,
  TOTAL_PAGINAS_EXPIRADO,
  limitarPagina,
  paginaAposDeslize,
} from "./paginasExpirado.js";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

test("resumo do plano expirado usa só aprendizado real da criança", () => {
  const resumo = resumirAprendizado({
    crianca: { serie: "9ano" },
    missoesPorDisciplina: {
      matematica: [
        { feita: true, titulo: "Funções no dia a dia", topicos: ["função afim"] },
        { feita: true, titulo: "Funções no dia a dia", topicos: [{ nome: "gráficos" }] },
        { feita: false, titulo: "Não conta", topicos: ["não estudou"] },
      ],
      historia: [{ feita: true, titulo: "Brasil contemporâneo", topicos: [] }],
      portugues: [{ feita: false, titulo: "Pendente" }],
    },
    progresso: {
      xpBonusTotal: 13,
      diasAtivos: ["2026-12-18", "2026-12-18", "2026-12-21", "inválido"],
      historicoPercentuais: [80, 100, 999],
    },
  });

  assert.equal(resumo.serie, 9);
  assert.equal(resumo.missoesFeitas, 3);
  assert.equal(resumo.xp, 43); // 3 missões x 10 XP + 13 de bônus salvo
  assert.equal(resumo.diasEstudados, 2);
  assert.equal(resumo.mediaPercentual, 90);
  assert.deepEqual(
    resumo.disciplinas.map((d) => [d.id, d.feitas]),
    [["matematica", 2], ["historia", 1]],
  );
  assert.deepEqual(
    resumo.temas.map((t) => t.tema),
    ["Funções no dia a dia", "função afim", "gráficos", "Brasil contemporâneo"],
  );
  assert.ok(!resumo.temas.some((t) => t.tema === "Não conta"));
});

test("sem missão concluída, resumo não inventa progresso", () => {
  const resumo = resumirAprendizado({
    crianca: { serie: "6ano" },
    missoesPorDisciplina: {
      matematica: [{ feita: false, titulo: "Gerada, mas não feita" }],
    },
    progresso: { xpBonusTotal: 0, diasAtivos: [], historicoPercentuais: [] },
  });
  assert.equal(resumo.comecou, false);
  assert.equal(resumo.missoesFeitas, 0);
  assert.equal(resumo.xp, 0);
  assert.equal(resumo.mediaPercentual, null);
  assert.deepEqual(resumo.temas, []);
});

test("prévia mostra assunto atual e próximo da série, sem prometer 10º ano", () => {
  const dezembro = new Date("2026-12-23T15:00:00-03:00");
  const nono = assuntosDaSerie({ serie: 9, disciplina: "matematica", data: dezembro });
  assert.equal(nono.length, 1);
  assert.match(nono[0].rotulo, /4º bimestre do 9º ano/);
  assert.match(nono[0].titulo, /Progressões/);

  const sexto = assuntosDaSerie({ serie: 6, disciplina: "ciencias", data: dezembro });
  assert.equal(sexto.length, 2);
  assert.match(sexto[0].rotulo, /4º bimestre do 6º ano/);
  assert.match(sexto[1].rotulo, /1º bimestre do 7º ano/);

  const janeiro = new Date("2027-01-15T15:00:00-03:00");
  const inicio = assuntosDaSerie({ serie: 6, disciplina: "historia", data: janeiro });
  assert.match(inicio[0].rotulo, /1º bimestre do 6º ano/);
  assert.match(inicio[1].rotulo, /2º bimestre do 6º ano/);
});

test("currículo da prévia continua igual ao currículo do servidor", () => {
  const servidor = fs.readFileSync(
    path.join(raiz, "..", "functions", "index.js"),
    "utf8",
  );
  for (const disciplinas of Object.values(CURRICULO_PREVIA)) {
    for (const bimestres of Object.values(disciplinas)) {
      for (const assunto of Object.values(bimestres)) {
        assert.ok(servidor.includes(assunto), `assunto fora do servidor: ${assunto}`);
      }
    }
  }
});

test("tela expirada é clara, honesta e só oferece as saídas permitidas", () => {
  const tela = ler("components/PlanoExpiradoCrianca.jsx");
  for (const trecho of [
    "PLANO EXPIRADO — MISSÕES EM PAUSA",
    "Os 5 dias grátis terminaram",
    "não começam de novo nesta conta",
    "Depois que o pagamento for confirmado",
    "O que",
    "já aprendeu",
    "pode aprender",
    "Vídeos do assunto, dentro do EduPlay",
    "proteção rigorosa e filtro pela série",
    "assistir com um adulto por perto",
    "Sou o responsável — assinar e liberar",
    "Avisar meu responsável pelo WhatsApp",
    "Sair / trocar de usuário",
    "prefers-reduced-motion",
  ]) {
    assert.ok(tela.includes(trecho), `faltou: ${trecho}`);
  }

  // Preço só pela tabela única; nenhum valor escrito na mão.
  assert.ok(tela.includes("precoTexto(1)"));
  assert.ok(tela.includes("tabelaPrecosTexto()"));
  assert.ok(!/R\$\s*\d/.test(tela));

  // Nenhuma navegação para o resto do app a partir da tela bloqueada.
  for (const rota of ["/mapa", "/conquistas", "/demo", "/matematica", "/historia"]) {
    assert.ok(!tela.includes(`navigate("${rota}")`), `rota escapando: ${rota}`);
    assert.ok(!tela.includes(`href="${rota}"`), `link escapando: ${rota}`);
  }
  assert.ok(tela.includes('navigate("/login")'));
  assert.ok(tela.includes("https://wa.me/?text="));
});

test("portão do App fecha home, missão, mapa, conquistas e demonstração", () => {
  const app = ler("App.jsx");
  assert.ok(app.includes("protegerRotaCrianca && planoExpirado === true"));
  assert.ok(app.includes("protegerRotaCrianca && planoExpirado === null"));
  assert.ok(app.includes('protegerRotaCrianca && planoExpirado === "erro"'));
  assert.ok(app.includes("if (isRotaDemo && !playerName && !codigoParaDemo)"));
  assert.ok(!app.includes('planoExpirado === true && pathname !== "/"'));

  const portao = app.indexOf("Portão total do plano expirado");
  const onboarding = app.indexOf("Onboarding da criança");
  const rotasCrianca = app.indexOf('path="/conquistas"');
  assert.ok(portao > 0 && portao < onboarding && portao < rotasCrianca);
});

test("link da criança usa a mesma tela de plano expirado", () => {
  const agente = ler("pages/AgentePage.jsx");
  assert.ok(agente.includes("<PlanoExpiradoCrianca"));
  assert.ok(agente.includes("codigo={codigo}"));
  assert.ok(!agente.includes("function TrialExpirado"));
});

test("páginas tipo stories: deslize curto não troca, deslize firme troca", () => {
  assert.equal(TOTAL_PAGINAS_EXPIRADO, 4);
  assert.equal(ROTULOS_PAGINAS_EXPIRADO.length, 4);

  // Deslize curto: assenta de volta na mesma página.
  assert.equal(paginaAposDeslize(1, -30), 1);
  assert.equal(paginaAposDeslize(1, 30), 1);
  assert.equal(paginaAposDeslize(1, 0), 1);
  assert.equal(paginaAposDeslize(1, Number.NaN), 1);

  // Dedo para a esquerda avança; para a direita volta.
  assert.equal(paginaAposDeslize(0, -120), 1);
  assert.equal(paginaAposDeslize(2, 120), 1);

  // Bordas: não passa da primeira nem da última.
  assert.equal(paginaAposDeslize(0, 200), 0);
  assert.equal(paginaAposDeslize(3, -200), 3);
  assert.equal(limitarPagina(-5), 0);
  assert.equal(limitarPagina(99), 3);
  assert.equal(limitarPagina("x"), 0);
});

test("tela expirada é página única em 4 páginas, sem rolagem longa", () => {
  const tela = ler("components/PlanoExpiradoCrianca.jsx");
  for (const trecho of [
    // Uma tela só, páginas curtas deslizando.
    "height: 100dvh",
    "overflow: hidden",
    "touchAction: \"pan-y\"",
    "onTouchStart={aoTocar}",
    "onTouchMove={aoMoverToque}",
    "onTouchEnd={aoSoltarToque}",
    "paginaAposDeslize(pagina, inicio.dx)",
    "translateX(calc(",
    // Barrinha tocável + Anterior/Próxima + teclado.
    "Ir para a página",
    "Anterior",
    "Próxima",
    "Rever",
    "ArrowRight",
    "ArrowLeft",
    // Assinar sempre visível no rodapé fixo.
    "Rodapé fixo: navegar + assinar sempre visível",
    // Página fora da vista não recebe foco nem leitura duplicada.
    "elemento.inert = indice !== pagina",
    "aria-hidden={indice !== pagina}",
    // Números reais contando ao abrir a página 2.
    "function NumeroAnimado",
    "requestAnimationFrame",
    "ativo={pagina === 1}",
    // Desenho aprovado, página a página.
    "Deslize para ver o que já aprendeu",
    "A jornada ainda está esperando para começar",
    "Vídeos do tema e plano da família",
  ]) {
    assert.ok(tela.includes(trecho), `faltou: ${trecho}`);
  }

  // Fonte no máximo não corta: cada página rola por dentro.
  assert.ok(tela.includes("overflow-y: auto"));

  // Redução de movimento desliga deslize animado e contagem.
  assert.ok(tela.includes('matchMedia("(prefers-reduced-motion: reduce)")'));
  assert.ok(tela.includes("arrasto !== null || reduzirMovimento"));
});
