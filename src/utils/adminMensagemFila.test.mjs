import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const admin = readFileSync(new URL("../components/AdminFamilias.jsx", import.meta.url), "utf8");
const resumo = readFileSync(new URL("../components/ResumoPais.jsx", import.meta.url), "utf8");
const index = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");
const rules = readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8");

test("Admin em 3 passos simples com várias famílias, limite e programação", () => {
  assert.match(admin, /Para quem, quantas famílias e quando\?/);
  assert.match(admin, /Várias famílias/);
  assert.match(admin, /Quantidade máxima de famílias/);
  assert.match(admin, /Programar para depois/);
  assert.match(admin, /Tema automático/);
  assert.match(admin, /Frase pronta/);
  assert.match(admin, /IA só se eu pedir/);
  assert.match(admin, /Confira e envie ou programe/);
});

test("teste seguro e cancelamento aparecem sem prometer recolher push entregue", () => {
  assert.match(admin, /Modo teste seguro: enviar só para a minha família/);
  assert.match(admin, /Enviar incentivo de teste só para mim/);
  assert.match(admin, /Cancelar o que ainda não foi enviado/);
  assert.match(admin, /push já entregue não pode ser recolhido/i);
  assert.match(index, /pedido\.modoTeste \? \[request\.auth\.uid\]/);
  assert.match(index, /exports\.enviarIncentivoTesteAdmin/);
  assert.match(index, /familiaId = request\.auth\.uid/);
});

test("fila em lotes, retry, pausa e regras fechadas", () => {
  assert.match(index, /processarFilaMensagensAdmin\(\{ maxFamilias: 100 \}\)/);
  assert.match(index, /aguardando_retry/);
  assert.match(index, /incentivoAutomaticoPausado/);
  assert.match(index, /cancelarLembretesIncentivoAte/);
  assert.match(rules, /adminMensagens\/\{id\}\/\{document=\*\*\}/);
});

test("chavinha explica em tópicos curtos sem mudar funcionamento", () => {
  assert.match(resumo, /Quarta às 20h:<\/strong> incentivo e acompanhamento/);
  assert.match(resumo, /Sexta às 16h:<\/strong> resumo da semana/);
  assert.match(resumo, /Pix:<\/strong> um aviso na última semana/);
  assert.match(resumo, /Cartão em carência:<\/strong> até 2 avisos por dia/);
  assert.match(resumo, /sem apagar sua conta/);
});
