// Gera public/firebase-messaging-sw.js (service worker dos avisos push)
// a partir das variáveis VITE_FIREBASE_* do ambiente de publicação.
// A configuração do Firebase aqui é identificação pública do app (a
// mesma que vai no pacote do site), não é segredo.
//
// Sem as variáveis, grava um service worker vazio: o site publica igual
// e os avisos simplesmente não ativam (o painel explica). Este arquivo
// é gerado no build e não vai para o repositório.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const destino = path.join(raiz, "public", "firebase-messaging-sw.js");

const cfg = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

if (!cfg.apiKey || !cfg.projectId || !cfg.messagingSenderId || !cfg.appId) {
  fs.writeFileSync(
    destino,
    "// Avisos push ainda não configurados neste ambiente.\n",
  );
  console.log("[push-sw] sem configuração do Firebase; service worker vazio");
  process.exit(0);
}

const conteudo = `// Gerado no build por scripts/gerar-push-sw.mjs — não editar à mão.
// Service worker dos avisos push (Firebase Cloud Messaging). Roda em
// escopo próprio, sem mexer no cache do app (service worker do PWA).
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp(${JSON.stringify(cfg, null, 2)});

const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const dados = payload.data || {};
  const titulo = dados.title || "EduPlay";
  self.registration.showNotification(titulo, {
    body: dados.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: dados.url || "/pais" },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = (event.notification.data && event.notification.data.url) || "/pais";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const janela of janelas) {
        if ("focus" in janela) {
          janela.navigate(destino);
          return janela.focus();
        }
      }
      return clients.openWindow(destino);
    }),
  );
});
`;

fs.writeFileSync(destino, conteudo);
console.log("[push-sw] firebase-messaging-sw.js gerado");
