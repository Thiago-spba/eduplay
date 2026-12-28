import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (rel) => fs.readFileSync(path.join(raiz, rel), "utf8");

test("push de renovação: trava config/push, dedupe só após sucesso, sem depender de resumos", () => {
  const index = ler("functions/index.js");
  const trecho = index.slice(
    index.indexOf("async function processarAvisoRenovacaoPix"),
    index.indexOf("exports.enviarAvisoRenovacaoPix"),
  );
  assert.match(trecho, /collection\('config'\)\.doc\('push'\)/);
  assert.match(trecho, /ativado !== true/);
  assert.match(trecho, /ultimoAvisoRenovacaoPixChave/);
  assert.match(trecho, /successCount > 0/);
  assert.match(trecho, /avisoRenovacaoPixClaim/);
  // Transacional: não consulta frequências de resumo.
  assert.doesNotMatch(trecho, /normalizarFrequencias|resumoFrequencias/);
  assert.match(index, /exports\.enviarAvisoRenovacaoPix = onSchedule/);
  assert.match(index, /HORARIOS_PUSH\['renovacao-pix'\]/);
});

test("checkout do cartão durante o Pix usa start_date do servidor e mostra a data", () => {
  const index = ler("functions/index.js");
  assert.match(index, /primeiraCobrancaCartao\(\{ criancas, agora \}\)/);
  assert.match(index, /start_date: primeiraCobrancaEm\.toISOString\(\)/);
  assert.match(index, /primeiraCobrancaEsperada/);
  const painel = ler("src/pages/PaisPage.jsx");
  assert.match(painel, /Primeira cobrança no cartão:/);
  assert.match(painel, /Você não paga duas vezes pelo mesmo período/);
  assert.match(painel, /metodoInicial=\{metodoAssinatura\}/);
  // Botões do card levam direto a Assinar com o método pré-selecionado,
  // mesmo se o método já tinha sido trocado manualmente (nonce).
  assert.match(painel, /abrirAssinarComMetodo\("cartao"\)/);
  assert.match(painel, /abrirAssinarComMetodo\("pix"\)/);
  assert.match(painel, /metodoNonce=\{metodoAssinaturaNonce\}/);
  assert.match(painel, /\[metodoInicial, metodoNonce\]/);
  // Cartão é cadastro/autorização no checkout do Mercado Pago,
  // nunca cobrança automática sem cadastro.
  assert.match(painel, /Cadastrar cartão no Mercado Pago/);
  assert.match(painel, /Gerar QR Code Pix/);
});

test("webhook decide empilhamento por filho, não copia a data de um irmão", () => {
  const index = ler("functions/index.js");
  assert.match(index, /decidirPara\(docIrmao\.data\(\)\)/);
  const pagamentos = ler("functions/pagamentos.js");
  assert.match(pagamentos, /Empilha sobre Pix vigente/);
  assert.match(pagamentos, /pixExpiraAntesUltimoPagamento/);
});

test("service worker usa a ação nomeada do aviso de renovação", () => {
  const sw = ler("scripts/gerar-push-sw.mjs");
  assert.match(sw, /dados\.acaoTitulo/);
  const push = ler("functions/push.js");
  assert.match(push, /acaoTitulo: 'Quero manter no ritmo'/);
  assert.match(push, /Não deixe o ritmo de \{nome\} parar|Não deixe o ritmo de \$\{nome\} parar/);
});

test("FAQ e Termos refletem empilhamento e primeira cobrança após o Pix", () => {
  const faq = ler("src/components/VendasResponsavel.jsx");
  assert.match(faq, /cada pagamento soma o período contratado/);
  assert.match(faq, /primeira cobrança só acontece quando esse período acabar/);
  const termos = ler("src/pages/TermosPage.jsx");
  assert.match(termos, /pagamento soma o per/);
  assert.match(termos, /sem\s+cobran[\s\S]{0,30}duplicada pelo mesmo tempo/);
});
