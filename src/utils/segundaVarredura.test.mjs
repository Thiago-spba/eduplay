import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validarEmailPagamento } from "./emailPagamento.js";
import { filhosAtivosDe, qtdFilhosAtivosDe, podeAdicionarFilho } from "./familia.js";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ler = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

test("e-mail Mercado Pago: normaliza e rejeita inválido", () => {
  assert.deepEqual(validarEmailPagamento("  Pessoa@Exemplo.COM "), {
    ok: true,
    email: "pessoa@exemplo.com",
  });
  assert.equal(validarEmailPagamento("sem-arroba").ok, false);
  assert.equal(validarEmailPagamento("").ok, false);
  assert.equal(validarEmailPagamento("a@b").ok, false);
});

test("família: inativo não conta, legado sem status conta", () => {
  const filhos = [
    { id: "a", status: "ativo" },
    { id: "b", status: "inativo" },
    { id: "c" },
    null,
  ];
  assert.deepEqual(filhosAtivosDe(filhos).map((f) => f.id), ["a", "c"]);
  assert.equal(qtdFilhosAtivosDe(filhos), 2);
  assert.equal(podeAdicionarFilho(filhos), true);
  assert.equal(podeAdicionarFilho([...filhos, { id: "d", status: "ativo" }]), false);
});

test("painel: saldo real, alertas, reativar e regra de preço visíveis", () => {
  const pais = ler("src/pages/PaisPage.jsx");
  assert.ok(pais.includes('"saldoOrientacaoFamiliar"'));
  assert.ok(pais.includes("Conferindo quantas orientações restam hoje"));
  assert.ok(!pais.includes("useState(10)"));
  assert.ok(pais.includes("avisoPagamento"));
  assert.ok(pais.includes("avisoPreco"));
  assert.ok(pais.includes("Reativar ${f.nome"));
  assert.ok(pais.includes("sem cobrança proporcional agora"));
  assert.ok(pais.includes("E-mail da sua conta Mercado Pago"));
});

test("textos legais e FAQ coerentes com pagamentos e orientação", () => {
  const privacidade = ler("src/pages/PrivacidadePage.jsx");
  const termos = ler("src/pages/TermosPage.jsx");
  const faq = ler("src/components/VendasResponsavel.jsx");
  assert.ok(!privacidade.includes("exigido\n              para emiss"));
  assert.ok(privacidade.includes("n&#227;o coleta nem armazena CPF"));
  assert.ok(privacidade.includes("enviados ao\n              provedor de IA"));
  assert.ok(termos.includes("at&#233; 3 filhos ativos"));
  assert.ok(termos.includes("Desativar a conta tamb&#233;m cancela"));
  assert.ok(faq.includes("e-mail do Mercado Pago pode ser diferente"));
  assert.ok(faq.includes("perco o teste"));
});

test("publicação roda testes depois do build e antes de publicar", () => {
  const workflow = ler(".github/workflows/publicar.yml");
  const build = workflow.indexOf("npm run build");
  const testes = workflow.indexOf("node --test src/utils/*.test.mjs functions/*.test.js");
  const chave = workflow.indexOf("Preparar a chave");
  const deploy = workflow.indexOf("firebase-tools@13 deploy");
  assert.ok(build >= 0 && testes > build && chave > testes && deploy > chave);
});

test("coleções só do servidor negadas ao cliente", () => {
  const regras = ler("firestore.rules");
  assert.ok(regras.includes("match /checkoutCriacao/{id} { allow read, write: if false; }"));
  assert.ok(regras.includes("match /pagamentosRevisao/{id} { allow read, write: if false; }"));
});
