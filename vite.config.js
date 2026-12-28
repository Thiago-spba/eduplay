import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Cada publicacao gera enderecos novos para TODOS os chunks (a versao
// do build entra no nome do arquivo). Motivo:
// aparelho que guardou HTML no lugar de um .js no estoque HTTP do
// navegador (Cache-Control imutavel de 1 ano, envenenamento de
// 28/12/2026) nao tem como ser limpo por resgate nem por SW novo —
// o estoque HTTP nao e alcancavel por codigo da pagina. Endereco novo
// nao casa com a copia envenenada e vem da rede. Custo: chunks sao
// baixados de novo a cada publicacao, mesmo sem mudanca de codigo.
const versaoBuild = process.env.GITHUB_SHA || String(Date.now())

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Ícones do manifest não entram no precache (o de 512 tem 86 KB e só
      // é usado na instalação); eles são buscados sob demanda e ficam no
      // cache de runtime 'imagens'. O PWA continua instalável.
      includeManifestIcons: false,
      outDir: 'dist-eduplay',
      manifest: {
        name: 'EduPlay — Instituto do Saber',
        short_name: 'EduPlay',
        description: 'Plataforma educacional lúdica para o Ensino Fundamental',
        theme_color: '#00D4AA',
        background_color: '#0F1923',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        lang: 'pt-BR',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache enxuto: só o boot da landing (index + vendor + css).
        // Antes eram TODOS os chunks (PaisPage, AdminPage, Firebase inteiro,
        // og-image...): ~1,5 MB baixados na primeira visita de quem só veio
        // conhecer a página. Chunks lazy entram no cache de runtime abaixo
        // quando a tela é usada de verdade — e ficam para as próximas visitas.
        // Todos os chunks entram no precache: a versao nova so assume
        // depois de baixar o conjunto inteiro, sem misturar index novo
        // com chunk velho (ou o contrario) — mistura que quebrou
        // /pais, /login e /demo em 28/12/2026. Custo: ~1,5 MB na
        // primeira visita, em segundo plano.
        globPatterns: ['assets/*.js', 'assets/*.css'],
        navigateFallback: null,
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Navegação: rede primeiro (timeout curto) para a versão
            // nova substituir a antiga já na abertura — quem tinha a
            // versão velha em cache não fica preso nela (preços/textos
            // antigos). Sem rede ou rede lenta, cai para a página
            // guardada: offline básico preservado. Com autoUpdate +
            // skipWaiting + clientsClaim, o SW novo assume sem esperar
            // fechar o app.
            // Paginas de resgate nunca entram no cache de navegacao:
            // abrir /atualizar.html antes de ela existir no servidor
            // guardou a pagina inicial com esse endereco, e o resgate
            // passou a servir a copia velha (28/12/2026, reproduzido).
            urlPattern: ({ request, url }) =>
              request.mode === 'navigate' &&
              !url.pathname.endsWith('.html'),
            handler: 'NetworkFirst',
            options: {
              // v4: abandona o estoque de navegacao anterior, que pode
              // ter pagina velha guardada para /pais, /login e /demo.
              cacheName: 'paginas-v4',
              networkTimeoutSeconds: 5,
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Assets com hash no nome são imutáveis: cache-first longo.
            // É aqui que PaisPage/Admin/Firebase ficam depois do 1º uso.
            // So guarda se o tipo for JavaScript de verdade: arquivo
            // inexistente ja respondeu 200 com a pagina inicial
            // (text/html) e o estoque guardou HTML no lugar do .js,
            // quebrando estudante/painel/demo (28/12/2026). O nome do
            // cache muda (assets-v2) para abandonar qualquer copia
            // envenenada, e cache:'reload' ignora o estoque HTTP do
            // navegador na primeira busca.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin &&
              url.pathname.startsWith('/assets/') &&
              url.pathname.endsWith('.js'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'assets-v2',
              fetchOptions: { cache: 'reload' },
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [200],
                headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
              },
            },
          },
          {
            // Mesmo cuidado para o CSS: so guarda text/css de verdade.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin &&
              url.pathname.startsWith('/assets/') &&
              url.pathname.endsWith('.css'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'assets-v2',
              fetchOptions: { cache: 'reload' },
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [200],
                headers: { 'Content-Type': 'text/css; charset=utf-8' },
              },
            },
          },
          {
            // Ícones e imagem de compartilhamento (sem hash): servem do
            // cache e atualizam em segundo plano.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin &&
              (url.pathname.startsWith('/icons/') ||
                url.pathname.startsWith('/og-')),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'imagens',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // CSS das fontes: stale-while-revalidate para acompanhar
            // eventual troca de pesos/URLs do Google Fonts.
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Arquivos de fonte (woff2) têm versão na URL: cache-first.
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist-eduplay',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        entryFileNames: `assets/[name]-[hash]-${versaoBuild.slice(0, 8)}.js`,
        chunkFileNames: `assets/[name]-[hash]-${versaoBuild.slice(0, 8)}.js`,
        assetFileNames: `assets/[name]-[hash]-${versaoBuild.slice(0, 8)}[extname]`,
        manualChunks(id) {
          if (id.includes('node_modules/firebase/app') || id.includes('node_modules/@firebase/app')) {
            return 'firebase-app';
          }
          if (id.includes('node_modules/firebase/auth') || id.includes('node_modules/@firebase/auth')) {
            return 'firebase-auth';
          }
          if (id.includes('node_modules/firebase/firestore') || id.includes('node_modules/@firebase/firestore')) {
            return 'firebase-firestore';
          }
          if (id.includes('node_modules/firebase/functions') || id.includes('node_modules/@firebase/functions')) {
            return 'firebase-functions';
          }
          if (id.includes('node_modules/firebase/storage') || id.includes('node_modules/@firebase/storage')) {
            return 'firebase-storage';
          }
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase-misc';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-core';
          }
          if (id.includes('node_modules/react-router-dom')) {
            return 'router-bundle';
          }
        },
      },
    },
  },
})