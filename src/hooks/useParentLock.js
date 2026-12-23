import { useState, useCallback, useRef } from "react";
import { verificarPin } from "../utils/pinParental";

// PIN parental sem padrão: o responsável define no painel (exigido para
// ativar o bloqueio). O hash mora no servidor (pinCriancas, só via
// Cloud Function) — não mais no documento da criança, que quem sabe o
// código consegue ler. Aqui conferimos no servidor, com cooldown após
// 3 tentativas erradas. PIN antigo ainda não migrado (hash legado no
// documento) continua conferindo localmente até migrar.
const KEY = "eduplay_parent_lock_tentativas";

export function useParentLock() {
  const [state, setState] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { tentativas: 0, bloqueadoAte: null };
    } catch {
      return { tentativas: 0, bloqueadoAte: null };
    }
  });
  const pinRef = useRef({ hash: "", codigo: "", pinDefinido: false });

  // App chama com o que veio do documento da criança: hash legado (se
  // ainda existir) e pinDefinido (PIN já guardado no servidor).
  const configurarPin = useCallback((hash, codigo, pinDefinido = false) => {
    pinRef.current = { hash: hash || "", codigo: codigo || "", pinDefinido: pinDefinido === true };
  }, []);

  const salvar = (novo) => {
    setState(novo);
    localStorage.setItem(KEY, JSON.stringify(novo));
  };

  const emCooldown = !!(state.bloqueadoAte && Date.now() < state.bloqueadoAte);
  const tempoCooldown = emCooldown
    ? Math.ceil((state.bloqueadoAte - Date.now()) / 1000)
    : 0;

  const verificarSenha = useCallback(async (digitada) => {
    if (emCooldown) return { ok: false, motivo: "cooldown" };
    const { hash, codigo, pinDefinido } = pinRef.current;
    if (!hash && !pinDefinido) return { ok: false, motivo: "sem_pin" };
    let confere = false;
    if (hash) {
      confere = await verificarPin(codigo, digitada, hash);
    } else {
      try {
        const [{ getFunctions, httpsCallable }, { app }] = await Promise.all([
          import("firebase/functions"),
          import("../services/firebaseApp"),
        ]);
        const fn = httpsCallable(getFunctions(app, "us-central1"), "verificarPinParental");
        const resp = await fn({ codigoAcesso: codigo, pin: digitada });
        confere = resp.data?.ok === true;
      } catch {
        return { ok: false, motivo: "sem_conexao" };
      }
    }
    if (confere) {
      salvar({ tentativas: 0, bloqueadoAte: null });
      return { ok: true };
    }
    const novas = state.tentativas + 1;
    if (novas >= 3) {
      salvar({ tentativas: 0, bloqueadoAte: Date.now() + 60 * 1000 });
      return { ok: false, motivo: "bloqueado" };
    }
    salvar({ tentativas: novas, bloqueadoAte: null });
    return { ok: false, motivo: "senha_errada", tentativasRestantes: 3 - novas };
  }, [state, emCooldown]);

  return { verificarSenha, configurarPin, emCooldown, tempoCooldown };
}
