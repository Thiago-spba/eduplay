import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
const pais=fs.readFileSync(new URL("../pages/PaisPage.jsx",import.meta.url),"utf8");
const resumo=fs.readFileSync(new URL("../components/ResumoPais.jsx",import.meta.url),"utf8");
test("clique Visao abre caixa mensagens",()=>{assert.match(pais,/eduplay-abrir-mensagens/);assert.match(resumo,/eduplay-abrir-mensagens/);assert.match(resumo,/scrollIntoView/);});
test("sem trial apos carregar vira pendente, nao null eterno",()=>{assert.match(pais,/trialCarregado \? \(diasTrial \?\? 0\) : null/);assert.match(pais,/setTrialCarregado\(true\)/);});
