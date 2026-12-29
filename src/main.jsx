import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import ControleFonte from "./components/ControleFonte";
import "./index.css";

// Atualização do app: procura versão nova ao abrir e ao voltar para
// a aba, para ninguém ficar preso numa tela antiga em cache (o login
// velho apareceu num piscar depois da publicação de 28/12/2026).
// Com autoUpdate + skipWaiting, achando versão nova o app recarrega
// sozinho já atualizado.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.ready
    .then((registro) => {
      const conferir = () => registro.update().catch(() => {});
      conferir();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") conferir();
      });
      setInterval(conferir, 60 * 60 * 1000);
    })
    .catch(() => {});
  // SW novo assumiu (versão nova publicada): recarrega uma vez para
  // ninguém ficar com tela velha misturada com arquivo novo.
  let jaRecarregou = false;
  // Clique na notificação push: o service worker de push roda em
  // escopo próprio e não controla esta janela, então ele foca a aba
  // e manda o destino por mensagem; quem navega é a própria página.
  // Sem isto, clicar no aviso não direcionava para lugar nenhum
  // (relato do Thiago em 28/12/2026).
  navigator.serviceWorker.addEventListener("message", (event) => {
    const dados = event.data || {};
    if (dados.tipoMensagem !== "eduplay-push-clique") return;
    const url = typeof dados.url === "string" ? dados.url : "";
    if (/^\/pais(\?|$)/.test(url)) window.location.assign(url);
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (jaRecarregou) return;
    jaRecarregou = true;
    window.location.reload();
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <App />
          <ControleFonte />
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);