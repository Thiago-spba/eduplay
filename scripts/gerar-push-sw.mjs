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
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || String(process.env.VITE_FIREBASE_APP_ID || "").match(/^1:(\d+):/)?.[1],
  appId: process.env.VITE_FIREBASE_APP_ID,
};

if (!cfg.apiKey || !cfg.projectId || !cfg.messagingSenderId || !cfg.appId) {
  // Publicar SW vazio faz o botão existir e falhar no celular sem
  // explicação (28/12/2026). Melhor o build parar aqui.
  console.error("[push-sw] ERRO: faltam VITE_FIREBASE_API_KEY/PROJECT_ID/APP_ID (sender deriva do appId). Nada foi gerado.");
  process.exit(1);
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
  // Apresentação com a cara do EduPlay (pedido do Thiago, 28/12/2026).
  // Quem desenha é o sistema: Android/Chrome mostra ícone, badge,
  // imagem grande ao expandir e o botão de ação; iPhone mostra só
  // título, texto e ícone do app instalado.
  // Devolver a promessa é obrigatório: o FCM envolve o retorno em
  // event.waitUntil. Sem return, o Android pode suspender o service
  // worker antes de a notificação aparecer, mesmo com o FCM tendo
  // aceitado o envio.
  return self.registration.showNotification(titulo, {
    body: dados.body || "",
    icon: dados.icon || "/icons/icon-push-512.png",
    badge: dados.badge || "/icons/badge-96.png",
    image: dados.image || "/push/resumo-sexta.jpg",
    tag: dados.tag || "eduplay-aviso",
    renotify: true,
    requireInteraction: true,
    lang: "pt-BR",
    dir: "ltr",
    vibrate: [120, 60, 120],
    // Aviso de renovação do Pix: ação direta, sem "receber depois"
    // (é um aviso único por ciclo). Push de teste do admin também
    // nunca oferece adiar, para não agendar lembrete real. Resumos
    // reais mantêm as duas ações.
    actions: dados.acaoTitulo
      ? [{ action: "abrir", title: dados.acaoTitulo }]
      : dados.teste === "true"
        ? [{ action: "abrir", title: "Ver no EduPlay" }]
        : [{ action: "abrir", title: "Ver no EduPlay" }, { action: "adiar", title: "Receber depois" }],
    data: { url: dados.url || "/pais?secao=visao", tipo: dados.tipo || "" },
  }).catch(() => self.registration.showNotification(titulo, {
    // Imagem/badge/ação recusados não podem engolir o aviso.
    body: dados.body || "",
    icon: "/icons/icon-512.png",
    tag: dados.tag || "eduplay-aviso",
    renotify: true,
    requireInteraction: true,
    lang: "pt-BR",
    data: { url: dados.url || "/pais?secao=visao", tipo: dados.tipo || "" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // "Receber depois": agenda UM lembrete em 2 horas no servidor.
  // O token sai da inscrição push deste aparelho (prova de posse).
  if (event.action === "adiar") {
    const tipo = (event.notification.data && event.notification.data.tipo) || "";
    event.waitUntil(
      self.registration.pushManager.getSubscription().then((inscricao) => {
        const endpoint = inscricao && inscricao.endpoint ? inscricao.endpoint : "";
        const token = endpoint.split("/").pop();
        return fetch("https://us-central1-eduplay-saber.cloudfunctions.net/adiarPush", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: token, tipo: tipo }),
        });
      }).then((r) => {
        if (r && r.ok) {
          return self.registration.showNotification("Combinado 🌱", {
            body: "Te lembro de novo em 2 horas.",
            icon: "/icons/icon-push-512.png", tag: "eduplay-adiado", lang: "pt-BR",
          });
        }
        return self.registration.showNotification("Não consegui adiar", {
          body: "Toque para abrir o EduPlay e ver agora.",
          icon: "/icons/icon-push-512.png", tag: "eduplay-adiado", lang: "pt-BR",
          data: { url: "/pais?secao=visao" },
        });
      }).catch(() => {}),
    );
    return;
  }
  // Destino conferido: só caminho interno do painel; sem URL válida,
  // o tipo do aviso decide a seção. Endereço absoluto para o
  // openWindow não depender do escopo deste service worker.
  const dadosClique = event.notification.data || {};
  const destinos = {
    teste: "/pais?secao=config",
    "lembrete-quarta": "/pais?secao=visao",
    "resumo-sexta": "/pais?secao=relatorio",
    "renovacao-pix": "/pais?secao=assinar&metodo=cartao",
    "carencia-cartao": "/pais?secao=assinar&metodo=cartao",
    "manual-admin": "/pais?secao=visao&mensagem=ultima",
  };
  const caminho = /^\\/pais(\\?|$)/.test(dadosClique.url || "")
    ? dadosClique.url
    : destinos[dadosClique.tipo] || "/pais?secao=visao";
  const destino = new URL(caminho, self.location.origin).href;
  event.waitUntil((async () => {
    const janelas = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const janela = janelas.find((j) => {
      try { return new URL(j.url).origin === self.location.origin; } catch (_) { return false; }
    });
    if (janela) {
      // Este SW roda em escopo próprio e NÃO controla a janela do
      // painel: navegar a janela é recusado e o clique morria sem
      // direcionar (relato do Thiago em 28/12/2026). Focamos a aba
      // e mandamos o destino por mensagem; a página navega. Se a
      // mensagem não for possível, abrir a URL é a reserva.
      try {
        await janela.focus();
        janela.postMessage({ tipoMensagem: "eduplay-push-clique", url: caminho });
        return;
      } catch (_) { /* cai para o openWindow abaixo */ }
    }
    await clients.openWindow(destino);
  })());
});
`;

fs.writeFileSync(destino, conteudo);
console.log("[push-sw] firebase-messaging-sw.js gerado");
