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