import { Component } from "react";

/**
 * Pega qualquer erro inesperado de renderização em qualquer tela do app
 * e mostra uma mensagem amigável em vez de deixar a tela em branco.
 *
 * Caso especial: quando o erro é "arquivo desatualizado" (aconteceu um
 * deploy novo enquanto a pessoa estava com o app aberto), limpa o
 * Service Worker e o cache do navegador, e recarrega a página sozinho,
 * uma única vez, em vez de mostrar a tela de erro.
 */
const CHAVE_RELOAD = "eduplay_auto_reload_tentado";

function ehErroDeArquivoDesatualizado(error) {
  const msg = String(error?.message || "");
  return (
    msg.includes("Failed to fetch dynamically imported module") ||
    msg.includes("Importing a module script failed") ||
    msg.includes("error loading dynamically imported module") ||
    // Chunk antigo que nao existe mais: o servidor devolve o index.html
    // no lugar do .js e o navegador reclama do tipo (MIME) — foi o que
    // deixou /pais, /login e /demo na tela de erro em 28/12/2026.
    msg.includes("Failed to load module script") ||
    msg.includes("MIME type") ||
    // Falha de rede ao baixar o chunk (SW trocando de versão no meio
    // do clique): mesma recuperação — limpar estoque e recarregar.
    (msg.includes("Failed to fetch") && msg.includes("/assets/")) ||
    msg.includes("Loading chunk") ||
    msg.includes("Loading CSS chunk") ||
    (msg.includes("Unexpected token") && msg.includes("<"))
  );
}

// Joga fora o "estoque velho" (Service Worker + Cache Storage) antes de
// recarregar, garantindo que a página nova de verdade seja buscada do
// servidor — sem isso, um reload comum pode continuar servindo arquivos
// antigos guardados pelo Service Worker.
async function limparCacheEForcarReload() {
  try {
    if ("serviceWorker" in navigator) {
      const registros = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registros.map((r) => r.unregister()));
    }
    if ("caches" in window) {
      const nomes = await caches.keys();
      await Promise.all(nomes.map((n) => caches.delete(n)));
    }
  } catch (_) {
    // Mesmo se a limpeza falhar, segue pro reload — melhor tentar do
    // que ficar parado na tela de erro
  } finally {
    window.location.reload();
  }
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { temErro: false };
  }

  componentDidMount() {
    // Só libera a trava depois de 15s sem erro: apagar no mount fazia
    // o auto-reload repetir em loop (monta, apaga, quebra, recarrega).
    this._liberarTrava = setTimeout(() => {
      try { sessionStorage.removeItem(CHAVE_RELOAD); } catch (_) {}
    }, 15000);
  }

  componentWillUnmount() {
    clearTimeout(this._liberarTrava);
  }

  static getDerivedStateFromError() {
    return { temErro: true };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error("💥 Erro não tratado capturado pelo ErrorBoundary:", error, info);

    if (ehErroDeArquivoDesatualizado(error)) {
      const jaTentou = sessionStorage.getItem(CHAVE_RELOAD);
      if (!jaTentou) {
        sessionStorage.setItem(CHAVE_RELOAD, "1");
        limparCacheEForcarReload();
      }
    }
  }

  render() {
    if (this.state.temErro) {
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            height: "100dvh",
            background: "#0F1923",
            color: "#fff",
            fontFamily: "sans-serif",
            textAlign: "center",
            padding: 24,
          }}
        >
          <div style={{ fontSize: 40 }}>😕</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 600 }}>
            Ops! Algo deu errado.
          </div>
          <div style={{ fontSize: "0.95rem", opacity: 0.8, maxWidth: 320 }}>
            Recarregue a página para tentar de novo. Se continuar, feche e abra o EduPlay.
          </div>
          <button
            onClick={limparCacheEForcarReload}
            style={{
              marginTop: 8,
              padding: "10px 20px",
              borderRadius: 8,
              border: "none",
              background: "#00D4AA",
              color: "#0F1923",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}