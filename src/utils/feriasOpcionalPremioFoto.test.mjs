import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  ehDiaLetivoISO, estadoDescanso, proximoResumo, continuarNasFerias, feriasValemISO,
} from "./datas.js";
import { progressoConstancia, textoPremioValido } from "./premiacao.js";
import { fotoExibivel, LIMITE_DATA_URL_FOTO, LIMITE_DATA_URL_PREMIO } from "./fotoUpload.js";

const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const LIGADO = { continuarNasFerias: true };

test("férias opcionais: padrão descansa, opção do pai continua", () => {
  // Segunda de férias (28/12/2026)
  assert.equal(continuarNasFerias({}), false);
  assert.equal(continuarNasFerias({ feriasContinuarMissoes: true }), true);
  assert.equal(feriasValemISO("2026-12-28"), true);
  assert.equal(feriasValemISO("2026-12-28", LIGADO), false);
  assert.equal(ehDiaLetivoISO("2026-12-28"), false);
  assert.equal(ehDiaLetivoISO("2026-12-28", LIGADO), true);
  const descanso = estadoDescanso(new Date("2026-12-28T13:00:00Z")); // 10h SP
  assert.equal(descanso.bloqueado, true);
  assert.equal(descanso.motivo, "ferias");
  const aberto = estadoDescanso(new Date("2026-12-28T13:00:00Z"), LIGADO);
  assert.equal(aberto.bloqueado, false);
});

test("férias opcionais: fim de semana e feriado continuam descanso", () => {
  // Sábado de férias (02/01/2027) e Natal (feriado) com a opção ligada
  const sabado = estadoDescanso(new Date("2027-01-02T13:00:00Z"), LIGADO);
  assert.equal(sabado.bloqueado, true);
  assert.equal(sabado.motivo, "fim-de-semana");
  const natal = estadoDescanso(new Date("2026-12-25T13:00:00Z"), LIGADO);
  assert.equal(natal.bloqueado, true);
  assert.equal(natal.motivo, "feriado");
  // Sexta à noite de férias com opção ligada: descanso do fim de semana
  const sextaNoite = estadoDescanso(new Date("2027-01-01T22:00:00Z"), LIGADO); // 19h SP
  assert.equal(sextaNoite.bloqueado, true);
});

test("férias opcionais: resumo diário volta a ser no dia com a opção ligada", () => {
  const agora = new Date("2026-12-28T13:00:00Z"); // segunda 10h SP, férias
  assert.equal(proximoResumo("diario", agora).iso, "2027-02-11");
  assert.equal(proximoResumo("diario", agora, LIGADO).iso, "2026-12-28");
  assert.equal(proximoResumo("semanal", agora, LIGADO).iso, "2027-01-01");
});

test("férias opcionais valem em todo o caminho (painel, criança, servidor, regras)", () => {
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /Continuar missões nas férias/);
  assert.match(pais, /\{ feriasContinuarMissoes: ligar \}/);
  const app = ler("../App.jsx");
  assert.match(app, /estadoDescanso\(new Date\(\), \{ continuarNasFerias \}\)/);
  const index = ler("../../functions/index.js");
  assert.match(index, /hojeEhFerias && !continuarNasFerias\(criancaData\)/);
  assert.match(index, /exigirForaDoDescanso\(request, dados\)/);
  assert.match(index, /exigirForaDoDescanso\(request, criancaMissao\)/);
  assert.match(index, /continuarFeriasResumo/);
  const rules = ler("../../firestore.rules");
  assert.match(rules, /'feriasContinuarMissoes'/);
  assert.match(rules, /d\.feriasContinuarMissoes is bool/);
});

test("premiação: constância conta dias com missão concluída, não total gerado", () => {
  const missoes = [
    { data: "2026-12-21", feitaEm: "2026-12-21T12:00:00-03:00", feita: true },
    { data: "2026-12-21", feitaEm: "2026-12-21T18:00:00-03:00", feita: true },
    { data: "2026-12-22", feitaEm: "2026-12-22T12:00:00-03:00", feita: true },
    { data: "2026-12-23", feita: false },
  ];
  const p = progressoConstancia({
    hojeISO: "2026-12-23", missoes, metaDias: 24,
    ehDiaElegivel: () => true, vigenteDesde: "2026-11-01",
  });
  assert.equal(p.diasEstudo, 2);
  assert.equal(p.metaEfetiva, 24);
  assert.equal(p.faltam, 22);
});

test("premiação: texto vazio não é prêmio; Config e criança usam constância", () => {
  assert.equal(textoPremioValido("Bimestral| "), false);
  assert.equal(textoPremioValido(""), false);
  assert.equal(textoPremioValido("Bimestral| Sorvete"), true);
  const config = ler("../components/PremiacaoConfig.jsx");
  assert.match(config, /Premiação por constância/);
  assert.match(config, /Prêmio por filho/);
  assert.match(config, /Prêmio da família/);
  assert.doesNotMatch(config, /100% das missões geradas/);
  const home = ler("../pages/HomePage.jsx");
  assert.match(home, /dias de estudo neste bimestre/);
  assert.match(home, /obterPremiacaoCrianca/);
  assert.doesNotMatch(home, /progressoPremio/);
});

test("foto da criança: guardada no perfil, sem Storage, exibível nos dois formatos", () => {
  assert.equal(fotoExibivel("https://exemplo/foto.jpg"), true);
  assert.equal(fotoExibivel("data:image/jpeg;base64,/9j/abc"), true);
  assert.equal(fotoExibivel("data:text/html;base64,abc"), false);
  assert.equal(fotoExibivel(null), false);
  assert.ok(LIMITE_DATA_URL_FOTO <= 120000);
  assert.ok(LIMITE_DATA_URL_PREMIO <= 200000);
  const pais = ler("../pages/PaisPage.jsx");
  assert.match(pais, /fotoParaDataUrl\(file, \{ lado: 256, quadrada: true \}\)/);
  assert.doesNotMatch(pais, /uploadBytes/);
  const avatar = ler("../components/AvatarCrianca.jsx");
  assert.match(avatar, /fotoExibivel\(fotoUrl\)/);
  const rules = ler("../../firestore.rules");
  assert.match(rules, /imagemValida\(d\.fotoUrl, 120000\)/);
});
