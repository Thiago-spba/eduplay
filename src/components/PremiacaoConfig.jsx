import { useEffect, useMemo, useState } from "react";
import { httpsCallable } from "firebase/functions";
import ModalPremiacao from "./ModalPremiacao";
import {
  validarArquivoFoto, mensagemErroFoto, fotoParaDataUrl, LIMITE_DATA_URL_PREMIO,
} from "../utils/fotoUpload";
import { METAS_DIAS, META_PADRAO, previaProgressoPremiacao, podeEditarPremiacao } from "../utils/premiacao";

const itemVazio = () => ({ texto: "", imagemUrl: null, metaDias: META_PADRAO, vigenteDesde: null });
const configVazia = () => ({
  versao: 2, ativa: false, modo: "individual", familia: itemVazio(), individuais: {}, vigenteDesde: null,
});

function normalizarDraft(config, filhosAtivos) {
  const base = config ? { ...configVazia(), ...config } : configVazia();
  base.familia = { ...itemVazio(), ...(base.familia || {}) };
  base.individuais = { ...(base.individuais || {}) };
  for (const filho of filhosAtivos) {
    if (!base.individuais[filho.id]) base.individuais[filho.id] = itemVazio();
  }
  return base;
}

export default function PremiacaoConfig({ c, e, filhos = [], functions, onResumoChange }) {
  const filhosAtivos = useMemo(
    () => filhos.filter((f) => f && f.status !== "inativo"),
    [filhos],
  );
  const [draft, setDraft] = useState(() => normalizarDraft(null, filhosAtivos));
  const [progressos, setProgressos] = useState({});
  const [familiaAtual, setFamiliaAtual] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [recarregar, setRecarregar] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState("");
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);
  const [preview, setPreview] = useState(null);
  const [enviandoFoto, setEnviandoFoto] = useState("");

  const aplicarResposta = (dados) => {
    const cfg = normalizarDraft(dados?.config, filhosAtivos);
    setDraft(cfg);
    const mapa = {};
    for (const filho of dados?.filhos || []) mapa[filho.id] = filho;
    setProgressos(mapa);
    setFamiliaAtual(dados?.familiaAtual || null);
    setHistorico(Array.isArray(dados?.historico) ? dados.historico : []);
    onResumoChange?.(cfg.ativa);
  };

  useEffect(() => {
    let vivo = true;
    setCarregando(true);
    setErroCarga(false);
    (async () => {
      try {
        const res = await httpsCallable(functions, "obterPremiacaoResponsavel")({});
        if (vivo) aplicarResposta(res.data);
      } catch (_) {
        // Falha de carga: o rascunho vazio NÃO é a configuração real.
        // Edição fica bloqueada (podeEditarPremiacao) para não apagar
        // prêmio/foto já combinados salvando por cima do vazio.
        if (vivo) {
          setErroCarga(true);
          setMsg("Não consegui carregar a premiação agora, então a edição está bloqueada para não apagar o combinado que já existe. Confira a conexão e toque em Tentar de novo.");
        }
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => { vivo = false; };
    // Carrega ao abrir Config e no retry; filhosAtivos só completa o rascunho.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recarregar]);

  const editavel = podeEditarPremiacao({ carregando, erroCarga, salvando });

  useEffect(() => {
    setDraft((prev) => normalizarDraft(prev, filhosAtivos));
  }, [filhosAtivos]);

  const atualizarItem = (alvo, campo, valor) => {
    if (!editavel) return;
    setDraft((prev) => {
      if (alvo === "familia") return { ...prev, familia: { ...prev.familia, [campo]: valor } };
      return {
        ...prev,
        individuais: {
          ...prev.individuais,
          [alvo]: { ...itemVazio(), ...(prev.individuais[alvo] || {}), [campo]: valor },
        },
      };
    });
  };

  const enviarFoto = async (alvo, file) => {
    if (!file || !editavel) return;
    const problema = validarArquivoFoto(file);
    if (problema) { setMsg(problema); return; }
    setEnviandoFoto(alvo);
    try {
      const url = await fotoParaDataUrl(file, {
        lado: 640, quadrada: false, limite: LIMITE_DATA_URL_PREMIO,
      });
      atualizarItem(alvo, "imagemUrl", url);
      setMsg("Foto adicionada. Toque em Salvar premiação para guardar.");
    } catch (err) {
      setMsg(mensagemErroFoto(err, "ler"));
    } finally {
      setEnviandoFoto("");
    }
  };

  const salvar = async (configSalvar = draft, excluir = false) => {
    if (!podeEditarPremiacao({ carregando, erroCarga, salvando: false })) {
      setMsg("A premiação ainda não carregou, então não vou salvar nem excluir nada agora. Toque em Tentar de novo.");
      return;
    }
    if (configSalvar.ativa && configSalvar.modo === "familia" &&
        (configSalvar.familia?.texto || "").trim().length < 3) {
      setMsg("Escreva qual será o prêmio da família antes de salvar.");
      return;
    }
    if (configSalvar.ativa && configSalvar.modo === "individual" &&
        !filhosAtivos.some((f) => (configSalvar.individuais[f.id]?.texto || "").trim().length >= 3)) {
      setMsg("Escreva o prêmio de pelo menos um filho antes de salvar.");
      return;
    }
    setSalvando(true);
    setMsg("");
    try {
      const res = await httpsCallable(functions, "salvarPremiacaoResponsavel")(
        excluir ? { excluir: true } : { config: configSalvar },
      );
      aplicarResposta(res.data);
      setConfirmarExcluir(false);
      setMsg(excluir
        ? "Premiação excluída para todos os filhos."
        : configSalvar.ativa
          ? "Premiação salva. Cada filho vê o combinado e os dias de estudo na tela dele."
          : "Premiação desligada e salva. Nenhum filho vê prêmio agora.");
    } catch (err) {
      setMsg(err?.message && !String(err.message).includes("internal")
        ? err.message
        : "Não consegui salvar a premiação. Confira a conexão e tente de novo.");
    } finally {
      setSalvando(false);
    }
  };

  const botaoMeta = (alvo, item) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} role="group" aria-label="Meta de dias de estudo no bimestre">
      {METAS_DIAS.map((meta) => {
        const sel = item.metaDias === meta;
        const rotulo = meta === 24 ? "leve" : meta === 32 ? "constante" : "desafio";
        return (
          <button
            key={meta}
            type="button"
            disabled={!editavel}
            onClick={() => atualizarItem(alvo, "metaDias", meta)}
            style={{
              flex: "1 1 96px", minWidth: 0, padding: "10px 8px", borderRadius: 12,
              border: `2px solid ${sel ? "#00D4AA" : c.borda}`,
              background: sel ? "#00D4AA18" : "transparent",
              color: sel ? c.accent : c.textoSub,
              fontWeight: 800, fontSize: "0.8rem", cursor: "pointer",
              fontFamily: "'Nunito', sans-serif", lineHeight: 1.35,
            }}
          >
            {sel ? "✓ " : ""}{meta} dias<br />
            <span style={{ fontWeight: 700, fontSize: "0.72rem" }}>{rotulo}</span>
          </button>
        );
      })}
    </div>
  );

  const campoFoto = (alvo, item) => (
    <div style={{ marginTop: 10 }}>
      {item.imagemUrl ? (
        <div style={{ position: "relative" }}>
          <img
            src={item.imagemUrl}
            alt="Foto do prêmio"
            style={{ width: "100%", maxHeight: 170, objectFit: "cover", borderRadius: 14, display: "block" }}
          />
          <button
            type="button"
            disabled={!editavel}
            aria-label="Remover foto do prêmio"
            onClick={() => atualizarItem(alvo, "imagemUrl", null)}
            style={{
              position: "absolute", top: 8, right: 8, width: 30, height: 30,
              borderRadius: "50%", border: "none", background: "#EF4444", color: "#fff",
              fontWeight: 900, cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
      ) : (
        <label
          style={{
            display: "block", textAlign: "center", padding: "11px 12px", borderRadius: 12,
            border: `1.5px dashed ${c.borda}`, color: c.textoSub, fontWeight: 800,
            fontSize: "0.82rem", cursor: "pointer", boxSizing: "border-box",
          }}
        >
          {enviandoFoto === alvo ? "Enviando foto..." : "Adicionar foto do prêmio (opcional)"}
          <input
            type="file"
            disabled={!editavel}
            accept="image/*"
            style={{ display: "none" }}
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              ev.target.value = "";
              enviarFoto(alvo, file);
            }}
          />
        </label>
      )}
    </div>
  );

  const previaFilho = (filhoId, metaSelecionada) =>
    previaProgressoPremiacao(progressos[filhoId]?.atual, metaSelecionada);

  const textoProgresso = (filhoId, metaSelecionada) => {
    const p = previaFilho(filhoId, metaSelecionada);
    if (!p) return "Progresso aparece depois de salvar.";
    const prefixo = p.alterada
      ? "Prévia com a meta selecionada (ainda não salva): "
      : "";
    const ajuste = p.metaAjustada
      ? ` Meta combinada: ${p.metaEscolhida} dias. Neste bimestre só há ${p.maximoPossivel ?? p.metaEfetiva} dia(s) possível(is) de missão por causa das férias escolares (e de eventual falha do sistema), então a meta deste bimestre é ${p.metaEfetiva} dias para não punir a criança.`
      : "";
    return p.atingiu
      ? `${prefixo}${p.diasEstudo} de ${p.metaEfetiva} dias de estudo — meta alcançada; a celebração aparece no fim do bimestre.${ajuste}`
      : `${prefixo}${p.diasEstudo} de ${p.metaEfetiva} dias de estudo neste bimestre — faltam ${p.faltam} dia(s).${ajuste}`;
  };

  const previaFamilia = () => {
    const previas = filhosAtivos.map((filho) => previaFilho(filho.id, draft.familia.metaDias));
    if (!previas.length || previas.some((p) => !p)) return null;
    const filhosQueAtingiram = previas.filter((p) => p.atingiu).length;
    return {
      filhosAtivos: previas.length,
      filhosQueAtingiram,
      atingiu: filhosQueAtingiram === previas.length,
      alterada: previas.some((p) => p.alterada),
    };
  };

  const cardItem = (alvo, titulo, item, filhoId = null) => (
    <div
      key={alvo}
      style={{
        border: `1.5px solid ${c.borda}`, borderRadius: 16, padding: "14px 14px 16px",
        background: e ? "rgba(0,0,0,0.16)" : "#FFFFFF", boxSizing: "border-box", minWidth: 0,
      }}
    >
      <p style={{ margin: "0 0 8px", fontWeight: 900, color: c.texto, fontSize: "0.92rem", lineHeight: 1.35 }}>
        {titulo}
      </p>
      <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 800, color: c.textoSub, marginBottom: 6 }}>
        Qual será o prêmio?
      </label>
      <textarea
        disabled={!editavel}
        value={item.texto || ""}
        onChange={(ev) => atualizarItem(alvo, "texto", ev.target.value)}
        placeholder={alvo === "familia" ? "Ex.: noite da pizza em família" : "Ex.: sorvete no fim do bimestre"}
        maxLength={500}
        style={{
          width: "100%", minHeight: 58, padding: 12, borderRadius: 12,
          border: `1px solid ${c.borda}`, background: e ? "rgba(0,0,0,0.2)" : "#FFFFFF",
          color: c.texto, outline: "none", resize: "vertical", fontSize: "0.9rem",
          fontFamily: "'Nunito', sans-serif", boxSizing: "border-box", lineHeight: 1.45,
        }}
      />
      <p style={{ margin: "12px 0 8px", fontSize: "0.78rem", fontWeight: 800, color: c.textoSub }}>
        Meta de constância no bimestre
      </p>
      {botaoMeta(alvo, item)}
      {campoFoto(alvo, item)}
      {filhoId && (
        <p style={{ margin: "12px 0 0", fontSize: "0.82rem", fontWeight: 700, color: c.textoSub, lineHeight: 1.5 }}>
          {textoProgresso(filhoId, item.metaDias)}
        </p>
      )}
      <button
        type="button"
        onClick={() => setPreview({ ...item, modo: draft.modo })}
        disabled={(item.texto || "").trim().length < 3}
        style={{
          width: "100%", marginTop: 12, padding: "11px 12px", borderRadius: 12,
          border: `1.5px solid ${c.borda}`, background: "transparent", color: c.texto,
          fontWeight: 800, cursor: "pointer", fontFamily: "'Nunito', sans-serif",
          opacity: (item.texto || "").trim().length < 3 ? 0.55 : 1,
        }}
      >
        Visualizar celebração
      </button>
    </div>
  );

  return (
    <div
      style={{
        background: `linear-gradient(135deg, ${e ? "#1A1A2E" : "#FFF8E8"}, ${e ? "#2D1B4E" : "#FFF0D4"})`,
        border: "2px solid #FFB83044", borderRadius: 16, padding: "16px 18px",
        boxSizing: "border-box", minWidth: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: "1.5rem" }} aria-hidden="true">🎁</span>
        <p style={{
          fontSize: "0.9rem", fontWeight: 800, color: e ? "#FFB830" : "#92400E",
          margin: 0, textTransform: "uppercase", letterSpacing: 1, lineHeight: 1.35,
        }}>
          Premiação por constância
        </p>
      </div>
      <p style={{ margin: "0 0 14px", fontSize: "0.86rem", fontWeight: 700, color: c.textoSub, lineHeight: 1.55 }}>
        Opcional: você pode não dar prêmio nenhum. Se quiser, combine um prêmio por filho
        ou um prêmio para a família toda. Vale a constância no bimestre — estudar em dias
        diferentes, sem exigir nota perfeita nem 100% das missões. A entrega do prêmio é
        combinada por você, fora do EduPlay.
      </p>

      <label style={{
        display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14,
        marginBottom: 14, cursor: "pointer",
      }}>
        <span style={{ fontSize: "0.85rem", fontWeight: 900, color: c.texto, lineHeight: 1.4 }}>
          HABILITAR PREMIAÇÃO
        </span>
        <input
          type="checkbox"
          checked={draft.ativa}
          disabled={!editavel}
          onChange={(ev) => {
            const ativa = ev.target.checked;
            const proximo = normalizarDraft({ ...draft, ativa }, filhosAtivos);
            setDraft(proximo);
            if (!ativa) salvar(proximo);
          }}
          style={{ width: 22, height: 22, flexShrink: 0, cursor: "pointer", accentColor: "#00D4AA" }}
        />
      </label>

      {carregando && (
        <p style={{ margin: 0, color: c.textoSub, fontWeight: 700, fontSize: "0.86rem" }}>
          Carregando premiação...
        </p>
      )}

      {!carregando && erroCarga && (
        <button
          type="button"
          onClick={() => setRecarregar((v) => v + 1)}
          style={{
            width: "100%", padding: "11px 12px", borderRadius: 12,
            border: `1.5px solid ${c.borda}`, background: "transparent",
            color: c.texto, fontWeight: 800, cursor: "pointer",
            fontFamily: "'Nunito', sans-serif",
          }}
        >
          Tentar de novo
        </button>
      )}

      {!carregando && !erroCarga && draft.ativa && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }} role="group" aria-label="Modo da premiação">
            {[
              ["individual", "Prêmio por filho", "Cada um com seu prêmio e sua meta"],
              ["familia", "Prêmio da família", "Todos juntos, pelo esforço de cada um"],
            ].map(([modo, titulo, desc]) => {
              const sel = draft.modo === modo;
              return (
                <button
                  key={modo}
                  type="button"
                  disabled={!editavel}
                  onClick={() => setDraft((prev) => normalizarDraft({ ...prev, modo }, filhosAtivos))}
                  style={{
                    flex: "1 1 180px", minWidth: 0, padding: "12px", borderRadius: 14,
                    border: `2px solid ${sel ? "#00D4AA" : c.borda}`,
                    background: sel ? "#00D4AA18" : "transparent", color: c.texto,
                    cursor: "pointer", fontFamily: "'Nunito', sans-serif", textAlign: "left",
                  }}
                >
                  <strong style={{ display: "block", fontSize: "0.88rem", lineHeight: 1.35 }}>
                    {sel ? "✓ " : ""}{titulo}
                  </strong>
                  <span style={{ display: "block", marginTop: 4, fontSize: "0.78rem", color: c.textoSub, lineHeight: 1.45 }}>
                    {desc}
                  </span>
                </button>
              );
            })}
          </div>

          {draft.modo === "familia" ? (
            <>
              {cardItem("familia", "Prêmio para todos juntos", draft.familia)}
              <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                {filhosAtivos.map((filho) => (
                  <p key={filho.id} style={{
                    margin: 0, padding: "10px 12px", borderRadius: 12,
                    border: `1px solid ${c.borda}`, color: c.textoSub,
                    fontSize: "0.82rem", fontWeight: 700, lineHeight: 1.5,
                  }}>
                    <strong style={{ color: c.texto }}>{filho.nome?.split(" ")[0] || "Filho"}:</strong>{" "}
                    {textoProgresso(filho.id, draft.familia.metaDias)}
                  </p>
                ))}
                {(() => {
                  const familiaPrevia = previaFamilia() || familiaAtual;
                  if (!familiaPrevia) return null;
                  const prefixo = familiaPrevia.alterada
                    ? "Prévia com a meta selecionada (ainda não salva): "
                    : "";
                  return (
                    <p style={{ margin: 0, fontSize: "0.84rem", fontWeight: 800, color: c.texto, lineHeight: 1.5 }}>
                      {prefixo}{familiaPrevia.atingiu
                        ? "Todos alcançaram a constância combinada. A celebração da família aparece no fim do bimestre."
                        : `${familiaPrevia.filhosQueAtingiram} de ${familiaPrevia.filhosAtivos} filho(s) já alcançaram a meta. O prêmio da família libera quando todos alcançarem.`}
                    </p>
                  );
                })()}
              </div>
            </>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {filhosAtivos.length === 0 && (
                <p style={{ margin: 0, color: c.textoSub, fontWeight: 700, lineHeight: 1.5 }}>
                  Cadastre um filho ativo para configurar a premiação.
                </p>
              )}
              {filhosAtivos.map((filho) => cardItem(
                filho.id,
                `Prêmio de ${filho.nome?.split(" ")[0] || "filho"}`,
                draft.individuais[filho.id] || itemVazio(),
                filho.id,
              ))}
            </div>
          )}

          <p style={{ margin: "14px 0 0", fontSize: "0.8rem", fontWeight: 700, color: c.textoSub, lineHeight: 1.55 }}>
            Um dia conta quando a criança conclui pelo menos 1 missão. Fim de semana,
            feriado e férias sem missão não prejudicam. Se uma falha do sistema deixar o
            dia sem missão disponível, esse dia sai da conta da meta.
          </p>
          <button
            type="button"
            disabled={!editavel}
            onClick={() => salvar()}
            style={{
              width: "100%", padding: 14, marginTop: 14, background: "#00D4AA",
              color: "#12312A", border: "none", borderRadius: 12, fontWeight: 900,
              cursor: "pointer", fontSize: "0.95rem", fontFamily: "'Nunito', sans-serif",
              opacity: salvando ? 0.65 : 1,
            }}
          >
            {salvando ? "Salvando..." : "Salvar premiação"}
          </button>
        </>
      )}

      {!carregando && !erroCarga && (
        <button
          type="button"
          disabled={!editavel}
          onClick={() => {
            if (!confirmarExcluir) {
              setConfirmarExcluir(true);
              setMsg("Toque em Excluir premiação de novo para apagar o combinado de todos os filhos.");
              return;
            }
            salvar(draft, true);
          }}
          style={{
            width: "100%", padding: "11px 12px", marginTop: 10, borderRadius: 12,
            border: "1.5px solid #EF444440", background: "transparent",
            color: e ? "#FCA5A5" : "#B91C1C", fontWeight: 800, cursor: "pointer",
            fontFamily: "'Nunito', sans-serif",
          }}
        >
          Excluir premiação
        </button>
      )}

      {msg && (
        <p style={{
          margin: "12px 0 0", fontSize: "0.84rem", fontWeight: 700, color: c.texto,
          background: c.card2, border: `1.5px solid ${c.borda}`, borderRadius: 12,
          padding: "10px 12px", lineHeight: 1.55,
        }}>
          {msg}
        </p>
      )}

      {!carregando && !erroCarga && (draft.ativa || historico.length > 0) && (
        <div style={{ marginTop: 16 }}>
          <p style={{ margin: "0 0 8px", fontSize: "0.8rem", fontWeight: 900, color: c.texto, textTransform: "uppercase", letterSpacing: 0.8 }}>
            Prêmios conquistados
          </p>
          {historico.length === 0 ? (
            <p style={{
              margin: 0, padding: "10px 12px", borderRadius: 12,
              border: `1px solid ${c.borda}`, color: c.textoSub,
              fontSize: "0.82rem", fontWeight: 700, lineHeight: 1.5,
            }}>
              Nenhum prêmio conquistado ainda.
            </p>
          ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {[...historico].reverse().slice(0, 12).map((item) => (
              <p key={item.chave} style={{
                margin: 0, padding: "10px 12px", borderRadius: 12,
                border: `1px solid ${c.borda}`, color: c.textoSub,
                fontSize: "0.82rem", fontWeight: 700, lineHeight: 1.5,
              }}>
                🏆 {item.modo === "familia" ? "Família" : item.nome || "Filho"} — {item.texto}
                {" "}({item.periodoInicio?.slice(5, 7)}/{item.periodoInicio?.slice(0, 4)} a{" "}
                {item.periodoFim?.slice(5, 7)}/{item.periodoFim?.slice(0, 4)})
              </p>
            ))}
          </div>
          )}
        </div>
      )}

      <ModalPremiacao
        isOpen={!!preview}
        fechar={() => setPreview(null)}
        premioTexto={preview?.texto || ""}
        premioImagemUrl={preview?.imagemUrl || null}
        modo={preview?.modo || draft.modo}
        metaDias={preview?.metaDias || META_PADRAO}
        e={e}
      />
    </div>
  );
}
