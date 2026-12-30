import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
test('ConfigResumo nao usa filhoId indefinido (quebrava aba Config)',()=>{
 const r=fs.readFileSync('src/components/ResumoPais.jsx','utf8');
 const config=r.slice(r.indexOf('export function ConfigResumo'), r.indexOf('export function', r.indexOf('export function ConfigResumo')+10));
 assert.doesNotMatch(config,/filhoId/);
 assert.match(config,/\[uid, recarregar\]/);
});
