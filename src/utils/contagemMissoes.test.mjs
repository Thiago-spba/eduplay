import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contarMissoes, listaMissoes } from "./contagemMissoes.js";

test("conta concluídas só das missões marcadas feita", () => {
  const missoes = [
    { id: "1", feita: true },
    { id: "2", feita: true },
    { id: "3", feita: false },
    { id: "4" },
  ];
  assert.deepEqual(contarMissoes(missoes), { total: 4, concluidas: 2, pendentes: 2 });
});

test("aceita mapa por disciplina e não repete a mesma missão", () => {
  const porDisc = {
    matematica: [{ id: "1", feita: true }, { id: "2", feita: false }],
    historia: [{ id: "1", feita: true }, { id: "3", feita: true }],
  };
  assert.deepEqual(contarMissoes(porDisc), { total: 3, concluidas: 2, pendentes: 1 });
  assert.equal(listaMissoes(porDisc).length, 3);
});

test("vazio ou inválido conta zero, sem quebrar", () => {
  assert.deepEqual(contarMissoes([]), { total: 0, concluidas: 0, pendentes: 0 });
  assert.deepEqual(contarMissoes(null), { total: 0, concluidas: 0, pendentes: 0 });
  assert.deepEqual(contarMissoes({}), { total: 0, concluidas: 0, pendentes: 0 });
});

test("painel: botão de compartilhar pai→pai fora do 'Ver detalhes' e números da fonte única", () => {
  const pais = readFileSync(new URL("../pages/PaisPage.jsx", import.meta.url), "utf8");
  const botao = pais.indexOf("Compartilhar progresso com outro responsável");
  assert.ok(botao > 0, "botão de compartilhar existe no painel");
  // O botão não pode estar dentro do bloco recolhido de detalhes:
  // ele aparece antes da abertura desse bloco na Visão.
  const detalhes = pais.indexOf("{verDetalhesFilho && (");
  assert.ok(detalhes > 0 && botao < detalhes, "botão visível sem expandir detalhes");
  // Contagens vêm da fonte única, não de sessões de quiz nem da lista filtrada.
  assert.match(pais, /contarMissoes\(missoesTodas/);
  assert.match(pais, /totalConcluidas=\{totalConcluidas\}/);
  // A mensagem pai→pai usa concluídas de verdade, não o total gerado.
  assert.doesNotMatch(
    pais,
    /totalMissoes: Object\.values\(missoesPorDisc\)/,
  );
});
