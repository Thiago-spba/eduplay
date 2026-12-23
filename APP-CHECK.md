# App Check — como ligar (sem derrubar o site)

O código já está pronto, mas **desligado de propósito**: ligar a exigência
antes de a chave existir no site publicado bloqueia todo mundo.

## Ordem segura

1. **Console do Firebase** → projeto `eduplay-saber` → **App Check** →
   registrar o app web com **reCAPTCHA Enterprise** e copiar a **chave do site**.
2. Colocar a chave no build do site como `VITE_APPCHECK_SITE_KEY`
   (variável do GitHub Actions, igual às `VITE_FIREBASE_*`) e **publicar o site**.
   O cliente já inicializa o App Check quando a chave existe
   (`src/services/firebaseApp.js`).
3. Abrir o site publicado, usar normalmente (login, missão, demo) e conferir
   no console do Firebase → App Check → **métricas**: os pedidos devem
   aparecer como **verificados**.
4. Só então ligar a exigência nas funções: definir
   `EXIGIR_APP_CHECK=true` no ambiente que executa o deploy
   (variável passada ao passo de publicação) e publicar as functions.
   Todas as funções chamáveis já leem essa flag (`enforceAppCheck`).
   **Não** voltar a usar `defineBoolean` para ela: em 23/12/2026 isso fez o
   deploy não-interativo exigir valor de todos os parâmetros (inclusive os
   segredos) e quebrou a publicação. Depois de publicar, conferir que a
   exigência entrou de verdade (pedido sem token do App Check deve ser
   recusado); se o ambiente do deploy não repassar a variável, trocar o
   padrão em `functions/appcheck.js` numa alteração revisada.
5. No console → App Check, ligar **enforcement** também para
   **Cloud Firestore** e **Cloud Storage**.
6. Testar de novo: site, demo, painel e missão. Se algo quebrar, tirar o
   `EXIGIR_APP_CHECK=true` do ambiente do deploy e republicar as functions
   (o site continua no ar).

## Junto, no mesmo dia

- **Alerta de orçamento** no Google Cloud (Billing → Budgets) e na Anthropic,
  para ser avisado se o custo disparar.
- Conferir as métricas do App Check por alguns dias antes de abrir venda.
