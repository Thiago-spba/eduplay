// Opções da notificação mostrada quando a mensagem chega com o
// painel aberto (primeiro plano). O FCM entrega esse caso para
// onMessage na página, não para onBackgroundMessage no service
// worker; sem mostrar aqui, o servidor diz "enviado" e nada aparece
// no celular (relato do Thiago em 28/12/2026, testando pelo painel).
import { destinoPush } from "./pushDestino.js";
export function opcoesNotificacaoPush(dados = {}) {
  return {
    body: dados.body || "",
    icon: dados.icon || "/icons/icon-push-512.png",
    badge: dados.badge || "/icons/badge-96.png",
    image: dados.image || "/push/resumo-sexta.jpg",
    tag: dados.tag || "eduplay-aviso",
    // Mesma tag em outra aba substitui em vez de duplicar, mas
    // renotify garante que a substituição também avise.
    renotify: true,
    requireInteraction: true,
    lang: "pt-BR",
    dir: "ltr",
    vibrate: [120, 60, 120],
    actions: dados.acaoTitulo
      ? [{ action: "abrir", title: dados.acaoTitulo }]
      : dados.teste === "true"
        ? [{ action: "abrir", title: "Ver no EduPlay" }]
        : [
            { action: "abrir", title: "Ver no EduPlay" },
            { action: "adiar", title: "Receber depois" },
          ],
    data: { url: destinoPush(dados), tipo: dados.tipo || "" },
  };
}

export function opcoesNotificacaoSimples(dados = {}) {
  return {
    body: dados.body || "",
    icon: "/icons/icon-512.png",
    tag: dados.tag || "eduplay-aviso",
    renotify: true,
    requireInteraction: true,
    lang: "pt-BR",
    data: { url: destinoPush(dados), tipo: dados.tipo || "" },
  };
}
