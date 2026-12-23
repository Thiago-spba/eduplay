import { useState, useEffect, useRef, useCallback } from "react";
import { fmtDataSP } from "../utils/datas";

// Timer de estudo da criança. O limite e a ativação vêm do painel do
// responsável (campos bloqueioTempoAtivo/tempoEstudoMin no documento da
// criança, espelhados do tempoEstudo do responsável). A contagem do dia
// fica no aparelho da criança (localStorage, por código + data em SP):
// fechar e reabrir o app não zera o tempo, e no dia seguinte recomeça.
const STORAGE_KEY = "eduplay_timer";

function lerSalvo() {
  try {
    const salvo = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return salvo && typeof salvo === "object" ? salvo : {};
  } catch {
    return {};
  }
}

const comoMinutos = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(120, Math.max(0, n)) : 0;
};

export function useTimer() {
  const [config, setConfig] = useState({ ativo: false, limite: 0, codigo: "" });
  const [tempoRestante, setTempoRestante] = useState(0);
  const [bloqueado, setBloqueado] = useState(false);
  const intervalRef = useRef(null);
  const configRef = useRef(config);

  const semLimite = !config.ativo || config.limite === 0;

  // Recebe a configuração vinda do Firestore (App busca o documento da
  // criança). Restaura a contagem de hoje se for do mesmo código/dia;
  // se o pai mudou o limite, ajusta o restante pela diferença.
  const aplicarConfig = useCallback(({ ativo, limiteMin, codigo }) => {
    const limite = ativo ? comoMinutos(limiteMin) : 0;
    const prev = configRef.current;
    if (prev.ativo === !!ativo && prev.limite === limite && prev.codigo === codigo)
      return;
    const hoje = fmtDataSP();
    const salvo = lerSalvo();
    let restante;
    if (salvo.codigo === codigo && salvo.data === hoje && limite > 0) {
      const restanteSalvo = Number.isFinite(Number(salvo.restante))
        ? Number(salvo.restante)
        : limite * 60;
      restante = Math.max(
        0,
        Math.min(limite * 60, restanteSalvo + (limite - comoMinutos(salvo.limite ?? limite)) * 60),
      );
    } else {
      restante = limite * 60;
    }
    const nova = { ativo: !!ativo, limite, codigo };
    configRef.current = nova;
    setConfig(nova);
    setTempoRestante(restante);
    setBloqueado(limite > 0 && restante <= 0);
  }, []);

  useEffect(() => {
    if (!config.codigo) return;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        codigo: config.codigo,
        data: fmtDataSP(),
        limite: config.limite,
        restante: tempoRestante,
      }),
    );
  }, [config, tempoRestante]);

  useEffect(() => {
    if (semLimite || bloqueado) {
      clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setTempoRestante((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current);
          setBloqueado(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [semLimite, bloqueado, config.codigo]);

  // Pai desbloqueou com o PIN: libera mais um período igual ao limite
  const desbloquear = useCallback(() => {
    setBloqueado(false);
    setTempoRestante(config.limite * 60);
  }, [config.limite]);

  const tempoFormatado = (() => {
    if (semLimite) return "livre";
    const min = Math.floor(tempoRestante / 60);
    const seg = tempoRestante % 60;
    return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
  })();

  const percentual = semLimite
    ? 100
    : Math.round((tempoRestante / (config.limite * 60)) * 100);
  const alertaProximo = !semLimite && tempoRestante <= 300 && tempoRestante > 0;

  return {
    tempoLimite: config.limite,
    tempoRestante,
    tempoFormatado,
    percentual,
    bloqueado,
    alertaProximo,
    semLimite,
    aplicarConfig,
    desbloquear,
  };
}
