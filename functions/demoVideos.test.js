const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { VIDEOS_DEMO_PRONTOS, videoDemoPronto } = require('./demoVideos');

test('vídeo demo: lista fechada cobre exatamente as 40 amostras prontas', () => {
  const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'utils', 'demoMissoesProntas.js'), 'utf8');
  const ids = [...fonte.matchAll(/id: "(demo-[^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 40);
  assert.deepEqual(Object.keys(VIDEOS_DEMO_PRONTOS).sort(), [...ids].sort());
  for (const item of Object.values(VIDEOS_DEMO_PRONTOS)) {
    assert.match(item.serie, /^[6-9]ano$/);
    assert.ok(item.busca.length >= 10 && item.busca.length <= 120);
    assert.doesNotMatch(item.busca, /ingl[eê]s/i);
  }
});

test('vídeo demo: id desconhecido ou Inglês não abre busca pública', () => {
  assert.equal(videoDemoPronto('demo-6-ingles-qualquer'), null);
  assert.equal(videoDemoPronto('busca livre'), null);
  assert.equal(videoDemoPronto(null), null);
});
