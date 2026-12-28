// Marcador de versão do site publicado: a publicação confere
// /version.json no ar contra o commit, para nunca mais "publicou"
// sem o site ter mudado de verdade (28/12/2026).
import { writeFileSync } from 'node:fs';

const versao = process.env.GITHUB_SHA || 'desenvolvimento';
writeFileSync(
  new URL('../public/version.json', import.meta.url),
  JSON.stringify({ versao, publicadoEm: new Date().toISOString() }) + '\n',
);
console.log('version.json:', versao);
