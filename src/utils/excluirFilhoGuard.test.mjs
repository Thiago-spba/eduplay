import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pais = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
const index = readFileSync(new URL("../../functions/index.js", import.meta.url), "utf8");

test("gerar missão: erro mostra a causa, vagas não fingem missão pronta", () => {
  assert.match(pais, /Erro ao gerar missão\. \$\{mensagem\.titulo/);
  assert.match(pais, /vagas.*para gerar missão hoje/);
  assert.doesNotMatch(pais, /missões disponíveis.*hoje/);
});

test("remover perfil de filho: obstáculos na tela e no servidor, trial não apaga", () => {
  assert.match(pais, /Remover o perfil de um filho/);
  assert.match(pais, /Remover o perfil de um filho — leia antes/);
  assert.match(pais, /Remover o perfil de \$\{nomeAlvo\} definitivamente/);
  assert.doesNotMatch(pais, /Excluir um filho|Por que excluir\?|Voltar, não excluir/);
  assert.match(pais, /teste grátis não volta/);
  assert.match(pais, /httpsCallable\(functions, "excluirFilho"\)/);
  const trecho = index.slice(index.indexOf("exports.excluirFilho"), index.indexOf("exports.definirPinParental"));
  assert.match(trecho, /validarExclusaoFilho/);
  assert.match(trecho, /ULTIMO_FILHO/);
  assert.match(trecho, /exclusoesFilhos/);
  assert.doesNotMatch(trecho, /testesGratisUsados|testesGratisAparelhos|trialInicio/);
});

test("remover perfil: freio persuasivo sem IA e mensagens por motivo", () => {
  assert.match(pais, /excluirEtapaFreio/);
  assert.match(pais, /ANTES DE REMOVER/);
  assert.match(pais, /Você vai apagar a caminhada de \{nomeAlvo\}/);
  assert.match(pais, /Sabemos que a realidade brasileira não é fácil/);
  assert.match(pais, /investir na educação de \{nomeAlvo\} é cuidar do futuro de \{nomeAlvo\}/);
  assert.match(pais, /Manter o perfil de \{nomeAlvo\}/);
  assert.match(pais, /Continuar para remover/);
  assert.match(pais, /educação é um investimento que volta em oportunidade/);
  assert.match(pais, /Às vezes a criança desanima por um tempo/);
  assert.match(pais, /A rotina muda, mas aprender continua/);
  assert.match(pais, /criado por engano ou só para teste/);
  assert.match(pais, /pense no caminho que \$\{nomeAlvo\} já fez/);
  assert.match(pais, /mensagemMotivacional/);
  assert.match(pais, /Conte com suas palavras \(mínimo 20 letras\)/);
  assert.match(pais, /Digite o nome da criança para confirmar/);
  assert.match(pais, /Entendi que apaga acesso, missões e progresso/);
});

test("criança nova sem espelho: gerar missão espelha do irmão e confere de novo", () => {
  const trecho = index.slice(index.indexOf("async function exigirAcessoValido"), index.indexOf("async function exigirVagaDeMissao"));
  assert.match(trecho, /camposPlanoFamilia\(irmaos/);
  assert.match(trecho, /ASSINATURA_EXPIRADA/);
});

test("editar filho: pagante corrige nome/série no servidor, sem apagar nada", () => {
  assert.match(pais, /Editar nome ou série de um filho/);
  assert.match(pais, /httpsCallable\(functions, "editarFilho"\)/);
  const trecho = index.slice(index.indexOf("exports.editarFilho"), index.indexOf("exports.definirPinParental"));
  assert.match(trecho, /validarEdicaoFilho/);
  assert.match(trecho, /SOMENTE_PAGANTE/);
  assert.match(trecho, /parentId !== request\.auth\.uid/);
  assert.doesNotMatch(trecho, /\.delete\(|testesGratisUsados|trialInicio/);
});
