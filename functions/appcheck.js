// A flag do App Check NAO usa defineBoolean de proposito: com um parametro
// novo (mesmo com default false), o firebase-tools em modo nao-interativo
// passou a exigir valor para TODOS os parametros no deploy, incluindo os
// segredos que ja existem no Secret Manager, e a publicacao quebrou
// (23/12/2026). Lendo do ambiente com fallback, o padrao e desligado e o
// deploy nao pede nada. Para ligar um dia: EXIGIR_APP_CHECK=true no
// ambiente que executa o deploy (ver APP-CHECK.md) e conferir que a
// exigencia entrou de verdade antes de considerar o App Check ativo.
function exigirAppCheck(env = process.env) {
  return env.EXIGIR_APP_CHECK === 'true'
}

module.exports = { exigirAppCheck }
