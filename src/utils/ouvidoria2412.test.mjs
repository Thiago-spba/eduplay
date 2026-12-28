import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { proximoResumo } from "./datas.js";

// Ouvidoria em produção 24/12/2026: 5 quebrados.
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

test("criança vê nota e gabarito: onConcluir só no botão de voltar", () => {
  const fonte = ler("components/DiagnosticoCrianca.jsx");
  // O fim não desmonta sozinho (antes onConcluir no envio sumia com a tela)
  const envio = fonte.slice(fonte.indexOf('setEtapa("fim")') - 200, fonte.indexOf('setEtapa("fim")') + 50);
  assert.ok(!envio.includes("onConcluir?.()"), "onConcluir não pode rodar ao enviar");
  assert.ok(fonte.includes("Sua nota:"));
  assert.ok(fonte.includes("GabaritoDiagnostico"));
  assert.ok(fonte.includes("Voltar às missões"));
  assert.ok(fonte.includes("onClick={() => onConcluir?.()}"));
});

test("sessão do responsável sobrevive à tela da criança", () => {
  const auth = ler("services/auth.js");
  assert.ok(auth.includes("garantirSessaoCrianca"));
  assert.ok(auth.includes("authStateReady"));
  assert.ok(auth.includes("if (auth.currentUser) return auth.currentUser;"));
  // Nenhuma tela da criança/demo chama signInAnonymously direto
  // (isso substituía o login do pai no mesmo aparelho).
  for (const p of ["pages/HomePage.jsx", "pages/CodigoPage.jsx", "pages/SubjectPage.jsx",
                   "pages/AgentePage.jsx", "pages/DemoPage.jsx", "components/PlanoExpiradoCrianca.jsx"]) {
    assert.ok(!ler(p).includes("signInAnonymously"), p);
    assert.ok(ler(p).includes("garantirSessaoCrianca"), p);
  }
});

test("garantia de 30 dias aparece uma vez só na página do responsável", () => {
  const landing = ler("pages/LandingPage.jsx");
  const vendas = ler("components/VendasResponsavel.jsx");
  const blocos = (landing + vendas).match(/<strong>Garantia de 30 dias, com condições:<\/strong>/g) || [];
  assert.equal(blocos.length, 1);
  // Fora do FAQ (que pode responder sobre a garantia), a frase aparece
  // uma vez só: bloco do plano. Selo/frase solta duplicada não volta.
  const frases = (landing + vendas).match(/Garantia de 30 dias/g) || [];
  assert.equal(frases.length, 1);
});

test("Aa não cobre texto do FAQ nem de cards", () => {
  const fonte = ler("components/ControleFonte.jsx");
  assert.ok(fonte.includes("summary")); // pergunta do FAQ é <summary>
  assert.ok(fonte.includes("SHOW_TEXT")); // retângulos reais do texto
  assert.ok(fonte.includes("getClientRects"));
});

test("próximo resumo com data concreta por frequência", () => {
  const qui = new Date("2026-12-24T14:00:00Z"); // quinta 11h SP
  assert.equal(proximoResumo("diario", qui).label, "hoje, 24/12, às 20h");
  assert.equal(proximoResumo("semanal", qui).label, "amanhã, 25/12, às 20h");
  assert.equal(proximoResumo("mensal", qui).label, "quinta-feira, 31/12, às 20h");
  assert.equal(proximoResumo("desligado", qui), null);
  // Diário depois das 20h pula feriado (25) e fim de semana -> segunda 28
  assert.equal(proximoResumo("diario", new Date("2026-12-24T23:30:00Z")).iso, "2026-12-28");
  // Semanal sexta depois das 20h -> sexta seguinte
  assert.equal(proximoResumo("semanal", new Date("2026-12-25T23:30:00Z")).iso, "2027-01-01");
  // Mensal no último dia depois das 20h -> fim do mês seguinte
  assert.equal(proximoResumo("mensal", new Date("2026-12-31T23:30:00Z")).iso, "2027-01-31");
  const caixa = ler("components/ResumoPais.jsx");
  assert.ok(caixa.includes("Próximos resumos:"));
  assert.ok(caixa.includes("proximosResumos(freqs)"));
});
