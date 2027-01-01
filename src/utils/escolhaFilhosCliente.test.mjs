import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  alternarFilhoSelecionado,
  nomesLista,
  resumoSelecao,
  selecaoInicialPrimeiroPagamento,
} from "./escolhaFilhosCliente.js";

const filhos = [
  { id: "a", nome: "Ana", status: "ativo" },
  { id: "b", nome: "Beto", status: "ativo" },
  { id: "c", nome: "Caio", status: "ativo" },
];

test("todos começam marcados e pendente do cartão agendado pré-seleciona", () => {
  assert.deepEqual(
    selecaoInicialPrimeiroPagamento({ filhosAtivos: filhos }),
    { aplicavel: true, selecionadosIds: ["a", "b", "c"] },
  );
  assert.deepEqual(
    selecaoInicialPrimeiroPagamento({
      filhosAtivos: filhos,
      selecaoPendente: { mantidosIds: ["a", "c"] },
    }).selecionadosIds,
    ["a", "c"],
  );
  assert.equal(
    selecaoInicialPrimeiroPagamento({
      filhosAtivos: filhos,
      primeiroPagamentoEm: "2027-01-01T00:00:00Z",
    }).aplicavel,
    false,
  );
});

test("não desmarca o último e resumo separa mantidos/guardados", () => {
  assert.deepEqual(alternarFilhoSelecionado(["a"], "a"), ["a"]);
  assert.deepEqual(alternarFilhoSelecionado(["a", "b"], "b"), ["a"]);
  const resumo = resumoSelecao(filhos, ["a", "c"]);
  assert.deepEqual(resumo.mantidosNomes, ["Ana", "Caio"]);
  assert.deepEqual(resumo.naoMantidosNomes, ["Beto"]);
  assert.equal(nomesLista(["Ana", "Beto", "Caio"]), "Ana, Beto e Caio");
});

test("interface: script, uma confirmação, checkout antigo e cartão agendado", () => {
  const pais = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
  assert.match(pais, /Quem vai continuar no EduPlay\?/);
  assert.match(pais, /Manter todos — R\$/);
  assert.match(pais, /Continuar só com \{nomesMantidos\}/);
  assert.match(pais, /realidade brasileira não é fácil/);
  assert.match(pais, /Guardado não é excluído/);
  assert.match(pais, /Não pague o QR Code ou link anterior/);
  assert.match(pais, /atualizarSelecaoCartaoAgendado/);
  assert.match(pais, /filhosSelecionadosIds: filhosAtivos\.length \? selecionadosIds : undefined/);
  assert.match(pais, /Escolher quem continua em Assinar/);
  assert.match(pais, /perfil guardado/);
  assert.match(pais, /reativarFilhoGuardado/);
  assert.doesNotMatch(pais, /precoFamilia\(qtdFilhos, periodo\)/);
});

test("Termos, FAQ e Privacidade explicam guardado sem prazo inventado", () => {
  const termos = readFileSync(new URL("../pages/TermosPage.jsx", import.meta.url), "utf8");
  const privacidade = readFileSync(new URL("../pages/PrivacidadePage.jsx", import.meta.url), "utf8");
  const vendas = readFileSync(new URL("../components/VendasResponsavel.jsx", import.meta.url), "utf8");
  for (const texto of [termos, privacidade, vendas]) {
    assert.match(texto, /guardado/);
    assert.match(texto, /não é exclusão definitiva|não é excluído/);
  }
  assert.match(termos, /1 mês pagante/);
  assert.match(termos, /primeira cobrança/);
  assert.doesNotMatch(privacidade, /perfil guardado[^<]{0,160}(30|60|90|180|365) dias/);
});
