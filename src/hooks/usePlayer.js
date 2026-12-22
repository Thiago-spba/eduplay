import { useState, useEffect } from "react";

const KEY = "eduplay_player_name";

// Firebase Auth só é baixado sob demanda: visitante da landing sem criança
// registrada neste aparelho não precisa dele no boot. Quem já tem nome salvo
// (criança retornando) ou acabou de se registrar carrega o Auth na hora.
// Import dinâmico com destructuring direto nos chamadores para o bundler
// descartar o resto do firebase/auth que o app não usa.

export function usePlayer() {
  const [playerName, setPlayerName] = useState(
    () => localStorage.getItem(KEY) || ""
  );
  const [uid, setUid] = useState(null);
  const [authPronto, setAuthPronto] = useState(false);

  const temJogador = Boolean(playerName);

  /* ── Escuta mudanças de auth (só quando há criança registrada) ── */
  useEffect(() => {
    if (!temJogador) return;
    let cancelado = false;
    let unsubscribe = null;
    import("../services/auth")
      .then(({ onAuthChange }) => {
        if (cancelado) return;
        unsubscribe = onAuthChange((user) => {
          setUid(user ? user.uid : null);
          setAuthPronto(true);
        });
      })
      .catch((err) => {
        console.error("Erro ao carregar o Auth:", err.message);
      });
    return () => {
      cancelado = true;
      if (unsubscribe) unsubscribe();
    };
  }, [temJogador]);

  /* ── Login anônimo automático se tem nome mas não tem sessão ── */
  useEffect(() => {
    if (authPronto && playerName && !uid) {
      import("../services/auth")
        .then(({ loginAnonimo }) => loginAnonimo())
        .catch((err) => {
          console.error("Erro no login anonimo:", err.message);
        });
    }
  }, [authPronto, playerName, uid]);

  const saveName = async (name) => {
    localStorage.setItem(KEY, name);
    setPlayerName(name);

    /* Login anônimo silencioso ao registrar */
    if (!uid) {
      try {
        const { loginAnonimo } = await import("../services/auth");
        await loginAnonimo();
      } catch (err) {
        console.error("Erro no login anonimo:", err.message);
      }
    }
  };

  const clearName = async () => {
    localStorage.removeItem(KEY);
    setPlayerName("");

    /* Desloga ao trocar de explorador */
    try {
      const { logout } = await import("../services/auth");
      await logout();
    } catch (err) {
      console.error("Erro no signOut:", err.message);
    }
  };

  return { playerName, saveName, clearName, uid, authPronto };
}
