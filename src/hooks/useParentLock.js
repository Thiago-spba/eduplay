import { useState, useCallback, useRef } from "react";
import { hashPin } from "../utils/pinParental";

// PIN parental sem padrão: o responsável define no painel (exigido para
// ativar o bloqueio) e só o hash fica guardado, no documento da criança.
// Aqui, no aparelho da criança, conferimos o PIN digitado contra esse
// hash, com cooldown após 3 tentativas erradas. Tentativas/cooldown
// ficam no localStorage (sem o PIN).
const KEY = "eduplay_parent_lock_tentativas";

export function useParentLock() {
  const [state, setState] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { tentativas: 0, bloqueadoAte: null };
    } catch {
      return { tentativas: 0, bloqueadoAte: null };
    }
  });
  const pinRef = useRef({ hash: "", codigo: "" });

  // App chama com o hash vindo do documento da criança
  const configurarPin = useCallback((hash, codigo) => {
    pinRef.current = { hash: hash || "", codigo: codigo || "" };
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
    const { hash, codigo } = pinRef.current;
    if (!hash) return { ok: false, motivo: "sem_pin" };
    const digitadaHash = await hashPin(codigo, digitada);
    if (digitadaHash === hash) {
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
