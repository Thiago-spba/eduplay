import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
import { previaProgressoPremiacao } from "./premiacao.js";

test("UI premiação: opcional, individual/família, metas e linguagem sem punição", () => {
  const config = ler("../components/PremiacaoConfig.jsx");
  assert.match(config, /Opcional: você pode não dar prêmio nenhum/);
  assert.match(config, /Prêmio por filho/);
  assert.match(config, /Prêmio da família/);
  assert.match(config, /METAS_DIAS/);
  assert.match(config, /sem exigir nota perfeita nem 100% das missões/);
  assert.match(config, /entrega do prêmio é\s+combinada por você, fora do EduPlay/);
  assert.match(config, /Prêmios conquistados/);
  const home = ler("../pages/HomePage.jsx");
  assert.match(home, /dias de estudo neste bimestre/);
  assert.match(home, /Um dia conta com pelo menos 1 missão concluída/);
  assert.match(home, /Quando todos da família alcançarem/);
  assert.doesNotMatch(home, /ranking|pior|vergonha/i);
  const modal = ler("../components/ModalPremiacao.jsx");
  assert.match(modal, /estudou com constância neste bimestre/);
  assert.doesNotMatch(modal, /concluiu todas as missões/);
});

test("mesmo aparelho: festa registrada por criança e servidor confirma", () => {
  const home = ler("../pages/HomePage.jsx");
  assert.match(home, /const chaveLocal = `\$\{codigoAcesso\}:\$\{premioConfig\.celebracao\.chave\}`/);
  assert.match(home, /registrarPremioVistoServidor/);
  const index = ler("../../functions/index.js");
  assert.match(index, /exports\.registrarPremioVistoServidor/);
  assert.match(index, /avaliarFamiliaPremiacao\(uid\)/);
});

test("segurança premiação: responsável dono, criança não altera meta", () => {
  const index = ler("../../functions/index.js");
  assert.match(index, /exports\.obterPremiacaoResponsavel/);
  assert.match(index, /exports\.salvarPremiacaoResponsavel/);
  assert.match(index, /validarConfigPremiacao\(/);
  assert.match(index, /exigirCriancaPremiacao/);
  const rules = ler("../../firestore.rules");
  // Config/histórico/espelho são escritos pelo servidor (Admin SDK);
  // cliente não ganha campo novo de escrita direta.
  assert.doesNotMatch(rules, /'premiacaoConfig'|'premiacaoHistorico'|'premiacaoDiasSemOportunidade'/);
});

test("missão manual grava data de geração e conclusão separadas", () => {
  const db = ler("../services/db.js");
  assert.match(db, /data: fmtDataSP\(\)/);
  assert.match(db, /criadoEm: serverTimestamp\(\)/);
  assert.match(db, /feitaEm: serverTimestamp\(\)/);
  const rules = ler("../../firestore.rules");
  assert.match(rules, /'data'/);
  assert.match(rules, /request\.resource\.data\.data\.matches/);
});

test("marketing/legal da premiação é verdadeiro e sem promessa de aprendizagem", () => {
  const faq = ler("../components/VendasResponsavel.jsx");
  assert.match(faq, /Preciso dar um prêmio/);
  assert.match(faq, /24, 32 ou 40 dias de estudo no bimestre/);
  assert.match(faq, /entrega do prêmio é combinada por você, fora do EduPlay/);
  const landing = ler("../pages/LandingPage.jsx");
  assert.match(landing, /Constância que a família pode premiar/);
  assert.match(landing, /Premiação opcional por filho ou para todos juntos/);
  assert.doesNotMatch(landing, /garante.*aprendizagem|aprendizagem garantida/i);
  const termos = ler("../pages/TermosPage.jsx");
  assert.match(termos, /Premiação opcional por constância/);
  assert.match(termos, /não garante aprendizagem, nota ou/);
  assert.match(termos, /responsabilidade exclusiva do responsável legal/);
});

test("prévia da meta usa dias reais sem alterar progresso salvo", () => {
  const salvo = { diasEstudo: 22, metaEscolhida: 32, metaEfetiva: 32, metaAjustada: false, maximoPossivel: 44, faltam: 10, atingiu: false };
  assert.deepEqual(
    (({ diasEstudo, metaEscolhida, metaEfetiva, faltam, atingiu, alterada }) =>
      ({ diasEstudo, metaEscolhida, metaEfetiva, faltam, atingiu, alterada }))(
      previaProgressoPremiacao(salvo, 24)),
    { diasEstudo: 22, metaEscolhida: 24, metaEfetiva: 24, faltam: 2, atingiu: false, alterada: true },
  );
  assert.equal(previaProgressoPremiacao(salvo, 40).faltam, 18);
  assert.equal(previaProgressoPremiacao(salvo, 32).alterada, false);
  assert.equal(salvo.metaEscolhida, 32);
  const ajustada = previaProgressoPremiacao({ ...salvo, maximoPossivel: 30 }, 40);
  assert.equal(ajustada.metaEfetiva, 30);
  assert.equal(ajustada.metaAjustada, true);
  const config = ler("../components/PremiacaoConfig.jsx");
  assert.match(config, /textoProgresso\(filho\.id, draft\.familia\.metaDias\)/);
  assert.match(config, /textoProgresso\(filhoId, item\.metaDias\)/);
  assert.match(config, /Prévia com a meta selecionada \(ainda não salva\)/);
  assert.match(config, /previaFamilia\(\) \|\| familiaAtual/);
});

test("histórico vazio aparece quando premiação está habilitada", () => {
  const config = ler("../components/PremiacaoConfig.jsx");
  assert.match(config, /draft\.ativa \|\| historico\.length > 0/);
  assert.match(config, /Nenhum prêmio conquistado ainda\./);
});

test("meta ajustada explica férias e dias possíveis sem parecer troca sem motivo", () => {
  const config = ler("../components/PremiacaoConfig.jsx");
  const home = ler("../pages/HomePage.jsx");
  assert.match(config, /Meta combinada:.*Neste bimestre só há.*férias escolares.*não punir a criança/s);
  assert.match(home, /meta combinada é.*só há.*férias escolares.*não punir você/s);
});
