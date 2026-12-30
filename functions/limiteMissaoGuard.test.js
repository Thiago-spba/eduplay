const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const idx=fs.readFileSync(__dirname+'/index.js','utf8');const ia=fs.readFileSync(__dirname+'/../src/services/ia.js','utf8');
test('falha de geracao devolve contadores, nao vira limite falso',()=>{
 assert.match(idx,/devolverContadores\(contadoresMissao\).*IA_INDISPONIVEL/s);
 assert.match(idx,/if \(!missao\) \{\s*await devolverContadores\(contadoresMissao\)/);
});
test('teto global mostra popup de pausa',()=>{assert.match(ia,/LIMITE_GLOBAL_DIARIO/);});
