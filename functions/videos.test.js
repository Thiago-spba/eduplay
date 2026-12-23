const { test } = require('node:test')
const assert = require('node:assert')
const { seriesCitadas, pontuarVideoSerie, ordenarVideosPorSerie } = require('./videos')

test('seriesCitadas: formatos comuns e faixa', () => {
  assert.deepEqual(seriesCitadas('Simetria de Reflexão | Matemática – 6º ano'), [6])
  assert.deepEqual(seriesCitadas('Aula 6 ano simetria'), [6])
  assert.deepEqual(seriesCitadas('Sexto ano: frações'), [6])
  assert.deepEqual(seriesCitadas('Matemática do 6º ao 9º ano'), [6, 7, 8, 9])
  assert.deepEqual(seriesCitadas('Aula de simetria para crianças'), [])
})

test('pontuarVideoSerie: exata > genérica > vizinha > distante descartada', () => {
  assert.equal(pontuarVideoSerie({ titulo: 'Simetria – 6º ano' }, '6ano'), 100)
  assert.equal(pontuarVideoSerie({ titulo: 'Simetria – anos finais' }, '6ano'), 60)
  assert.equal(pontuarVideoSerie({ titulo: 'Simetria explicada' }, '6ano'), 40)
  assert.equal(pontuarVideoSerie({ titulo: 'Simetria – 7º ano' }, '6ano'), 20)
  // Caso real: vídeo de 8º ano indicado para aluno de 6º
  assert.equal(pontuarVideoSerie({ titulo: '8º Ano - Simetria de Reflexão' }, '6ano'), -1)
  assert.equal(pontuarVideoSerie({ titulo: 'Simetria – 5º ano' }, '9ano'), -1)
  assert.equal(pontuarVideoSerie({ titulo: 'Simetria – anos iniciais' }, '6ano'), -1)
})

test('ordenarVideosPorSerie: principal é da série e distante sai', () => {
  const videos = [
    { videoId: 'oito', titulo: '8º Ano - Simetria de Reflexão' },
    { videoId: 'generico', titulo: 'Simetria de reflexão explicada' },
    { videoId: 'seis', titulo: 'Simetria de Reflexão | Matemática – 6º ano' },
    { videoId: 'sete', titulo: 'Simetria – 7º ano' },
  ]
  assert.deepEqual(
    ordenarVideosPorSerie(videos, '6ano').map((v) => v.videoId),
    ['seis', 'generico', 'sete'],
  )
  // Sem série válida, mantém a ordem do YouTube (compatibilidade)
  assert.deepEqual(
    ordenarVideosPorSerie(videos, null).map((v) => v.videoId),
    ['oito', 'generico', 'seis'],
  )
})
