import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { areaSobreposicao, escolherPosicaoControle } from "./sobreposicao.js";
import { textoComparacaoEvolucao } from "./textoEvolucao.js";
import { formatarVersaoPublicada } from "./versaoPublicada.js";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");
const retangulo = (alturaTela) => (baixo, largura = 47) => ({
  left: 12, right: 12 + largura,
  top: alturaTela - baixo - 47, bottom: alturaTela - baixo,
});

test("Aa inteiro na tela e na posição que cobre menos texto", () => {
  // Fonte máxima/tela densa: título na posição baixa, trecho livre acima.
  const altura = 700;
  const titulo = { left: 16, right: 220, top: altura - 88 - 40, bottom: altura - 88 + 10 };
  const escolhido = escolherPosicaoControle({
    candidatos: [88, 150, 212], interativos: [], textos: [titulo],
    retangulo: retangulo(altura),
  });
  assert.notEqual(escolhido, 88);
  assert.equal(areaSobreposicao(retangulo(altura)(escolhido), titulo), 0);
  // Nunca sobre botão/link/campo, nem expandido.
  const botao = { left: 0, right: 360, top: altura - 150 - 47, bottom: altura - 150 };
  assert.equal(escolherPosicaoControle({
    candidatos: [88, 150], interativos: [botao], textos: [],
    retangulo: retangulo(altura),
  }), 88);
  assert.equal(escolherPosicaoControle({
    candidatos: [88], interativos: [{ left: 0, right: 360, top: 0, bottom: altura }],
    textos: [], retangulo: retangulo(altura),
  }), null);
  const fonte = ler("components/ControleFonte.jsx");
  assert.ok(fonte.includes('left: "max(12px, env(safe-area-inset-left))"'));
  assert.ok(fonte.includes('maxWidth: "calc(100vw - 24px)"'));
  assert.ok(fonte.includes("escolherPosicaoControle"));
  assert.ok(fonte.includes('"scroll", esconder')); // some ao rolar
  assert.ok(fonte.includes("setTimeout(conferirVisibilidade, 700)")); // volta ao parar
});

test("Evolução: gramática dinâmica de período e número", () => {
  const comp = { diferencaMedia: 0, amostraPequena: true, missoesAtual: 3, missoesAnterior: 1 };
  assert.match(textoComparacaoEvolucao(comp, "semana"), /3 missões nesta semana e 1 missão na anterior/);
  assert.match(textoComparacaoEvolucao(comp, "mes"), /3 missões neste mês e 1 missão no anterior/);
  assert.match(textoComparacaoEvolucao(comp, "bimestre"), /neste bimestre/);
  assert.ok(!textoComparacaoEvolucao(comp, "semana").includes("neste semana"));
  const subiu = { diferencaMedia: 1, amostraPequena: false, missoesAtual: 6, missoesAnterior: 5 };
  assert.match(textoComparacaoEvolucao(subiu, "semana"), /subiu 1 ponto em relação à semana anterior/);
  assert.match(textoComparacaoEvolucao(subiu, "mes"), /em relação ao mês anterior/);
});

test("compartilhar progresso sempre mostra prévia e caminhos de envio", () => {
  const pais = ler("pages/PaisPage.jsx");
  assert.ok(pais.includes('id="previa-compartilhar-progresso"'));
  assert.ok(pais.includes("Prévia da mensagem"));
  assert.ok(pais.includes("Compartilhar agora"));
  assert.ok(pais.includes("Abrir WhatsApp"));
  assert.ok(pais.includes("Copiar mensagem"));
  assert.ok(pais.includes('aria-live="polite"'));
  // Sem janela aberta depois de espera assíncrona (bloqueio silencioso).
  const trecho = pais.slice(pais.indexOf("compartilharOrgulhoWhatsApp"), pais.indexOf("handleLogout"));
  assert.ok(!trecho.includes("window.open"));
});

test("versão publicada discreta no rodapé a partir do marcador", () => {
  assert.equal(formatarVersaoPublicada({ versao: "8e258532afde" }), "Versão 8e25853");
  assert.equal(formatarVersaoPublicada({ versao: "desenvolvimento" }), "Versão desenvolvimento");
  assert.equal(formatarVersaoPublicada({ versao: "<script>" }), null);
  assert.equal(formatarVersaoPublicada(null), null);
  const rodape = ler("components/FooterEduPlay.jsx");
  assert.ok(rodape.includes('fetch("/version.json", { cache: "no-store" })'));
  assert.ok(rodape.includes("{versaoPublicada}"));
});
