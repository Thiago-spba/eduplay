import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
test('resumos por filho, sem misturar irmaos',()=>{
 const f=fs.readFileSync('functions/index.js','utf8'), r=fs.readFileSync('src/components/ResumoPais.jsx','utf8'), p=fs.readFileSync('src/pages/PaisPage.jsx','utf8');
 assert.match(f,/for \(const crianca of criancaSnap\.docs/); assert.match(f,/criancaId: crianca\.id/);
 assert.match(r,/selecionarResumosDoFilho\(todos, \{ filhoId, totalFilhos/); const u=fs.readFileSync('src/utils/resumosFilho.js','utf8'); assert.match(u,/r\?\.criancaId === filhoId/); assert.match(p,/filhoId=\{filho\?\.id\}/);
 assert.match(p,/eduplay_filho_selecionado/);
});
