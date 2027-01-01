import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { familiaCorrespondeBusca, normalizarBusca } from "./buscaFamilias.js";

const nomes = {
  series: { "6ano": "6º ano", "9ano": "9º ano" },
  bimestres: { "1bimestre": "1º bim.", "4bimestre": "4º bim." },
  disciplinas: { matematica: "Matemática" },
};
const familia = {
  responsavel: "Responsável", email: "pai@exemplo.com", status: "ativo", categoria: "pagantes",
  filhos: [{ nome: "Onze", serie: "6ano", bimestre: "4bimestre" }],
  interesseDemo: { serie: "9ano", bimestre: "1bimestre", disciplina: "matematica" },
};

test("busca de série aceita número puro e formatos escritos", () => {
  for (const termo of ["6", "6ano", "6 ano", "6o ano", "6º ano", "6° ano", "9º", "9o", "9 ano", "Matematica", "4º bim"]) {
    assert.equal(familiaCorrespondeBusca(familia, termo, nomes), true, termo);
  }
  assert.equal(familiaCorrespondeBusca(familia, "7º ano", nomes), false);
  assert.equal(normalizarBusca(" 6º   Ano "), "6 ano");
});

test("ressalvas responsivo, Meus pedidos vazio e garantia de 30 dias", () => {
  const ler = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  const admin = ler("src/components/AdminFamilias.jsx");
  const pedido = ler("src/components/PedidoFinanceiroResponsavel.jsx");
  const css = ler("src/index.css");
  assert.match(admin, /admin-contadores/);
  assert.match(admin, /overflowWrap: "anywhere"/);
  assert.match(pedido, /Você ainda não fez nenhum pedido/);
  assert.doesNotMatch(pedido, /\{!!pedidos\.length && \(/);
  assert.match(pedido, /<option value="estorno">Pedir reembolso<\/option>/);
  assert.match(pedido, /garantia é de 30 dias/);
  assert.match(pedido, /até 7 dias depois do fim desses 30 dias/);
  assert.doesNotMatch(css, /#root \{ padding-left: 64px; \}/); // faixa lateral removida 29/12
});

test("cards sanfona recolhidos e seleção visível todos/uma com resultado", () => {
  const admin = readFileSync(new URL("../../src/components/AdminFamilias.jsx", import.meta.url), "utf8");
  assert.match(admin, /<details key=\{f\.id\} className="admin-familia"/);
  assert.doesNotMatch(admin, /<details key=\{f\.id\}[^>]* open/);
  assert.match(admin, /toque no nome para o relatório/);
  // Seleção saiu da sanfona: passo 1 visível, Todos ou Uma família.
  assert.match(admin, /Para quem, quantas famílias e quando\?/);
  assert.match(admin, /\["todos", "Todos"\], \["teste", "Em teste"\], \["pagantes", "Pagantes"\], \["pendentes", "Pendentes"\]/);
  assert.match(admin, /Escolha a família/);
  assert.doesNotMatch(admin, /Selecionar todas visíveis/);
  assert.match(admin, /receberam no celular/);
  assert.match(admin, /familiaIds: escolhidasMensagem\.map/);
});
