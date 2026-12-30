import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (rel) => fs.readFileSync(path.join(raiz, rel), "utf8");

test("push de carência: trava config/push, dedupe só após sucesso, sem depender de resumos", () => {
  const index = ler("functions/index.js");
  const trecho = index.slice(
    index.indexOf("async function processarAvisoCarenciaCartao"),
    index.indexOf("exports.enviarAvisoCarenciaCartao"),
  );
  assert.match(trecho, /collection\('config'\)\.doc\('push'\)/);
  assert.match(trecho, /ativado !== true/);
  assert.match(trecho, /avisosCarenciaCartaoEnviados/);
  assert.match(trecho, /avisoCarenciaCartaoClaim/);
  assert.match(trecho, /successCount > 0/);
  // Recheca a carência depois da reserva: regularizou, não envia.
  assert.match(trecho, /decisaoFinal/);
  // Transacional: não consulta frequências de resumo.
  assert.doesNotMatch(trecho, /normalizarFrequencias|resumoFrequencias/);
  assert.match(index, /exports\.enviarAvisoCarenciaCartao = onSchedule/);
  assert.match(index, /HORARIOS_PUSH\['carencia-cartao'\]/);
  const push = ler("functions/push.js");
  assert.match(push, /'carencia-cartao': '0 10,18 \* \* \*'/);
  assert.match(push, /acaoTitulo: 'Regularizar agora'/);
});

test("card de carência no painel: plantinha animada e Assinar no cartão", () => {
  const painel = ler("src/pages/PaisPage.jsx");
  assert.match(painel, /avisoCarenciaCartao\(\{ filhos, aprendizagem:/);
  assert.match(painel, /avisoCarencia\.selo/);
  assert.match(painel, /avisoCarencia\.titulo/);
  assert.match(painel, /animation: "flutuar 2\.4s ease-in-out infinite"/);
  const trecho = painel.slice(
    painel.indexOf("Card de carência do cartão"),
    painel.indexOf("Card de renovação do Pix"),
  );
  assert.match(trecho, /abrirAssinarComMetodo\("cartao"\)/);
  assert.match(trecho, /avisoCarencia\.botao/);
  assert.match(trecho, /avisoCarencia\.nota/);
});

test("consentimento, Privacidade e FAQ dizem frequência máxima e finalidade", () => {
  const resumo = ler("src/components/ResumoPais.jsx");
  assert.match(resumo, /no máximo duas vezes por dia \(10h e 18h\) durante os 3 dias de carência/);
  const privacidade = ler("src/pages/PrivacidadePage.jsx");
  assert.match(privacidade, /dois avisos por dia \(10h e 18h\) durante os 3 dias de/);
  const faq = ler("src/components/VendasResponsavel.jsx");
  assert.match(faq, /no máximo duas vezes por dia \(10h e 18h\) durante a carência/);
});
