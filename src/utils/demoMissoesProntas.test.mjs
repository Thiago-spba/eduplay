import { test } from "node:test";
import assert from "node:assert/strict";

import {
  BIMESTRE_DEMO_FIXO,
  DEMO_MISSOES_PRONTAS,
  escolherMissaoDemoPronta,
} from "./demoMissoesProntas.js";

const SERIES = ["6ano", "7ano", "8ano", "9ano"];
const DISCIPLINAS = ["historia", "geografia", "matematica", "ciencias", "portugues"];

function textoValido(valor, minimo = 1) {
  return typeof valor === "string" && valor.trim().length >= minimo;
}

test("bimestre fixo da demonstração é o 1º bimestre", () => {
  assert.equal(BIMESTRE_DEMO_FIXO, "1bimestre");
});

test("são exatamente 40 missões: 2 por série e disciplina", () => {
  assert.deepEqual(Object.keys(DEMO_MISSOES_PRONTAS).sort(), [...SERIES].sort());

  let total = 0;
  const ids = new Set();
  for (const serie of SERIES) {
    assert.deepEqual(
      Object.keys(DEMO_MISSOES_PRONTAS[serie]).sort(),
      [...DISCIPLINAS].sort(),
      `${serie} deve ter exatamente as 5 disciplinas`,
    );
    for (const disciplina of DISCIPLINAS) {
      const missoes = DEMO_MISSOES_PRONTAS[serie][disciplina];
      assert.ok(Array.isArray(missoes), `${serie}/${disciplina} deve ser uma lista`);
      assert.equal(missoes.length, 2, `${serie}/${disciplina} deve ter exatamente 2 missões`);
      total += missoes.length;
      for (const missao of missoes) {
        assert.ok(textoValido(missao.id), `${serie}/${disciplina} com missão sem id`);
        assert.ok(!ids.has(missao.id), `id repetido: ${missao.id}`);
        ids.add(missao.id);
      }
    }
  }
  assert.equal(total, 40);
  assert.equal(ids.size, 40);
});

test("toda missão tem título, pergunta central, tema, resumo em 3 blocos e 3 tópicos", () => {
  for (const serie of SERIES) {
    for (const disciplina of DISCIPLINAS) {
      for (const missao of DEMO_MISSOES_PRONTAS[serie][disciplina]) {
        const onde = `${serie}/${disciplina}/${missao.id}`;
        assert.ok(textoValido(missao.titulo, 3), `${onde}: título inválido`);
        assert.ok(textoValido(missao.perguntaCentral, 10), `${onde}: pergunta central inválida`);
        assert.ok(textoValido(missao.tema, 10), `${onde}: tema inválido`);

        assert.ok(textoValido(missao.resumo, 80), `${onde}: resumo curto demais`);
        const blocos = missao.resumo.split("\n\n");
        assert.equal(blocos.length, 3, `${onde}: resumo deve ter exatamente 3 blocos`);
        for (const bloco of blocos) {
          assert.ok(textoValido(bloco, 40), `${onde}: bloco do resumo curto demais`);
        }

        assert.ok(Array.isArray(missao.topicos), `${onde}: tópicos devem ser uma lista`);
        assert.equal(missao.topicos.length, 3, `${onde}: deve ter exatamente 3 tópicos`);
        for (const topico of missao.topicos) {
          assert.ok(textoValido(topico, 10), `${onde}: tópico inválido`);
        }
      }
    }
  }
});

test("quiz de toda missão tem 3 perguntas válidas com 4 opções", () => {
  for (const serie of SERIES) {
    for (const disciplina of DISCIPLINAS) {
      for (const missao of DEMO_MISSOES_PRONTAS[serie][disciplina]) {
        const onde = `${serie}/${disciplina}/${missao.id}`;
        const quiz = missao.atividades?.quiz;
        assert.ok(Array.isArray(quiz), `${onde}: quiz deve ser uma lista`);
        assert.equal(quiz.length, 3, `${onde}: quiz deve ter exatamente 3 perguntas`);

        const perguntas = new Set();
        for (const pergunta of quiz) {
          assert.ok(textoValido(pergunta.pergunta, 10), `${onde}: pergunta do quiz inválida`);
          assert.ok(!perguntas.has(pergunta.pergunta), `${onde}: pergunta repetida no quiz`);
          perguntas.add(pergunta.pergunta);

          assert.ok(Array.isArray(pergunta.opcoes), `${onde}: opções devem ser uma lista`);
          assert.equal(pergunta.opcoes.length, 4, `${onde}: pergunta deve ter 4 opções`);
          for (const opcao of pergunta.opcoes) {
            assert.ok(textoValido(opcao), `${onde}: opção vazia no quiz`);
          }
          assert.equal(
            new Set(pergunta.opcoes).size,
            4,
            `${onde}: opções do quiz devem ser diferentes entre si`,
          );

          assert.ok(Number.isInteger(pergunta.correta), `${onde}: correta deve ser um índice inteiro`);
          assert.ok(
            pergunta.correta >= 0 && pergunta.correta < pergunta.opcoes.length,
            `${onde}: correta fora da faixa das opções`,
          );
          assert.ok(textoValido(pergunta.explicacao, 10), `${onde}: explicação do quiz inválida`);
        }
      }
    }
  }
});

test("atividade extra de toda missão é de pares, com 4 pares válidos", () => {
  for (const serie of SERIES) {
    for (const disciplina of DISCIPLINAS) {
      for (const missao of DEMO_MISSOES_PRONTAS[serie][disciplina]) {
        const onde = `${serie}/${disciplina}/${missao.id}`;
        const extra = missao.atividades?.extra;
        assert.ok(extra && typeof extra === "object", `${onde}: extra ausente`);
        assert.equal(extra.tipo, "pares", `${onde}: extra deve ser do tipo pares`);
        assert.ok(textoValido(extra.instrucao, 10), `${onde}: instrução do extra inválida`);
        assert.ok(textoValido(extra.comoFazer, 20), `${onde}: comoFazer do extra inválido`);

        assert.ok(Array.isArray(extra.pares), `${onde}: pares devem ser uma lista`);
        assert.equal(extra.pares.length, 4, `${onde}: extra deve ter exatamente 4 pares`);

        const conceitos = new Set();
        const explicacoes = new Set();
        for (const par of extra.pares) {
          assert.ok(textoValido(par.conceito), `${onde}: conceito do par inválido`);
          assert.ok(textoValido(par.explicacao, 10), `${onde}: explicação do par inválida`);
          assert.ok(!conceitos.has(par.conceito), `${onde}: conceito repetido nos pares`);
          assert.ok(!explicacoes.has(par.explicacao), `${onde}: explicação repetida nos pares`);
          conceitos.add(par.conceito);
          explicacoes.add(par.explicacao);
        }
      }
    }
  }
});

test("explique de toda missão tem 2 pontos-chave e 4 alternativas com 1 correta", () => {
  for (const serie of SERIES) {
    for (const disciplina of DISCIPLINAS) {
      for (const missao of DEMO_MISSOES_PRONTAS[serie][disciplina]) {
        const onde = `${serie}/${disciplina}/${missao.id}`;
        const explique = missao.atividades?.explique;
        assert.ok(explique && typeof explique === "object", `${onde}: explique ausente`);
        assert.ok(textoValido(explique.pergunta, 10), `${onde}: pergunta do explique inválida`);

        assert.ok(Array.isArray(explique.pontosChave), `${onde}: pontosChave deve ser uma lista`);
        assert.equal(explique.pontosChave.length, 2, `${onde}: explique deve ter 2 pontos-chave`);
        for (const ponto of explique.pontosChave) {
          assert.ok(textoValido(ponto, 10), `${onde}: ponto-chave inválido`);
        }

        assert.ok(Array.isArray(explique.alternativas), `${onde}: alternativas devem ser uma lista`);
        assert.equal(explique.alternativas.length, 4, `${onde}: explique deve ter 4 alternativas`);

        const textos = new Set();
        let corretas = 0;
        for (const alternativa of explique.alternativas) {
          assert.ok(textoValido(alternativa.texto, 10), `${onde}: texto da alternativa inválido`);
          assert.ok(!textos.has(alternativa.texto), `${onde}: alternativa repetida no explique`);
          textos.add(alternativa.texto);
          assert.equal(
            typeof alternativa.correta,
            "boolean",
            `${onde}: correta da alternativa deve ser booleano`,
          );
          if (alternativa.correta) corretas += 1;
          assert.ok(textoValido(alternativa.comentario, 10), `${onde}: comentário da alternativa inválido`);
        }
        assert.equal(corretas, 1, `${onde}: explique deve ter exatamente 1 alternativa correta`);
      }
    }
  }
});

test("escolherMissaoDemoPronta alterna entre as duas missões pelo índice", () => {
  for (const serie of SERIES) {
    for (const disciplina of DISCIPLINAS) {
      const [primeira, segunda] = DEMO_MISSOES_PRONTAS[serie][disciplina];

      assert.equal(escolherMissaoDemoPronta(serie, disciplina).id, primeira.id);
      assert.equal(escolherMissaoDemoPronta(serie, disciplina, 0).id, primeira.id);
      assert.equal(escolherMissaoDemoPronta(serie, disciplina, 1).id, segunda.id);
      assert.equal(escolherMissaoDemoPronta(serie, disciplina, 2).id, primeira.id);
      assert.equal(escolherMissaoDemoPronta(serie, disciplina, 3).id, segunda.id);
      assert.equal(escolherMissaoDemoPronta(serie, disciplina, -1).id, segunda.id);
      assert.equal(escolherMissaoDemoPronta(serie, disciplina, -2).id, primeira.id);
    }
  }
});

test("escolherMissaoDemoPronta devolve cópia profunda com série, disciplina e bimestre", () => {
  const escolhida = escolherMissaoDemoPronta("7ano", "matematica", 1);
  assert.equal(escolhida.serie, "7ano");
  assert.equal(escolhida.disciplina, "matematica");
  assert.equal(escolhida.bimestre, BIMESTRE_DEMO_FIXO);
  assert.equal(escolhida.id, DEMO_MISSOES_PRONTAS["7ano"].matematica[1].id);

  // Mexer na cópia não pode alterar o conteúdo guardado.
  escolhida.titulo = "Título alterado";
  escolhida.atividades.quiz[0].opcoes[0] = "Opção alterada";
  escolhida.atividades.extra.pares[0].conceito = "Conceito alterado";
  escolhida.topicos[0] = "Tópico alterado";

  const original = DEMO_MISSOES_PRONTAS["7ano"].matematica[1];
  assert.notEqual(original.titulo, "Título alterado");
  assert.notEqual(original.atividades.quiz[0].opcoes[0], "Opção alterada");
  assert.notEqual(original.atividades.extra.pares[0].conceito, "Conceito alterado");
  assert.notEqual(original.topicos[0], "Tópico alterado");
});

test("escolherMissaoDemoPronta retorna null para combinação desconhecida", () => {
  assert.equal(escolherMissaoDemoPronta("5ano", "historia"), null);
  assert.equal(escolherMissaoDemoPronta("6ano", "ingles"), null);
  assert.equal(escolherMissaoDemoPronta(), null);
});
