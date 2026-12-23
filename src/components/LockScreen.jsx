import { useState, useEffect, useRef } from "react";
import { useTema } from "../context/ThemeContext";

export default function LockScreen({ timer, lock }) {
  const [digitos, setDigitos] = useState(["", "", "", ""]);
  const senha = digitos.join("");
  const inputsRef = useRef([]);
  const [mensagem, setMensagem] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [shake, setShake] = useState(false);
  const { tema, alternarTema } = useTema();

  const c = {
    bg1: tema === "escuro" ? "#0D2137" : "#E8F7FF",
    bg2: tema === "escuro" ? "#0A1520" : "#D0EEE8",
    titulo: tema === "escuro" ? "#E2E8F0" : "#1A2B3C",
    subtitulo: tema === "escuro" ? "#A8C5C3" : "#41606E",
    card: tema === "escuro" ? "#1A2B3C" : "#FFFFFF",
    cardBorda: tema === "escuro" ? "#2A3F52" : "#DDE8F0",
    label: tema === "escuro" ? "#A8C4D4" : "#52657A",
    input: tema === "escuro" ? "#0F1923" : "#FFFFFF",
    inputBorda: tema === "escuro" ? "#2A3F52" : "#A8C5C3",
    erro: tema === "escuro" ? "#FCA5A5" : "#B42318",
    contador: tema === "escuro" ? "#00D4AA" : "#0B7A63",
    btnAtivo: "#0B7A63",
    btnInativo: tema === "escuro" ? "#2A3F52" : "#D7E3EC",
    btnTexto: "#FFFFFF",
    btnTextoInativo: tema === "escuro" ? "#A8B8C4" : "#41606E",
  };

  useEffect(() => {
    if (!lock.emCooldown) return;
    setCooldown(lock.tempoCooldown);
    const intervalo = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(intervalo);
          setMensagem("");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalo);
  }, [lock.emCooldown]);

  const handleDesbloquear = async () => {
    if (lock.emCooldown) return;
    const resultado = await lock.verificarSenha(senha);
    if (resultado.ok) {
      timer.desbloquear();
      setDigitos(["", "", "", ""]);
      setMensagem("");
    } else {
      setDigitos(["", "", "", ""]);
      inputsRef.current[0]?.focus();
      setShake(true);
      setTimeout(() => setShake(false), 500);
      if (resultado.motivo === "bloqueado") {
        setMensagem("Muitas tentativas! Aguarde 60 segundos.");
        setCooldown(60);
      } else if (resultado.motivo === "sem_pin") {
        setMensagem("O responsável precisa definir o PIN no painel dos pais.");
      } else if (resultado.motivo === "sem_conexao") {
        setMensagem("Sem conexão para conferir o PIN. Verifique a internet e tente de novo.");
      } else if (resultado.motivo === "cooldown") {
        setMensagem(`Aguarde ${cooldown} segundos para tentar novamente.`);
      } else {
        setMensagem(
          `Senha incorreta! ${resultado.tentativasRestantes} tentativa(s) restante(s).`,
        );
      }
    }
  };

  const focarCaixa = (indice) => {
    const alvo = inputsRef.current[Math.max(0, Math.min(3, indice))];
    alvo?.focus();
    alvo?.select();
  };

  const preencherAPartirDe = (indice, texto) => {
    const numeros = texto.replace(/\D/g, "").slice(0, 4 - indice);
    if (!numeros) return;
    setDigitos((prev) => {
      const proximos = [...prev];
      numeros.split("").forEach((numero, posicao) => {
        proximos[indice + posicao] = numero;
      });
      return proximos;
    });
    setMensagem("");
    focarCaixa(Math.min(3, indice + numeros.length));
  };

  const handleDigito = (indice, valor) => {
    if (!valor) {
      setDigitos((prev) => prev.map((d, i) => (i === indice ? "" : d)));
      setMensagem("");
      return;
    }
    preencherAPartirDe(indice, valor);
  };

  const handleTecla = (indice, evento) => {
    if (evento.key === "Enter") {
      handleDesbloquear();
    } else if (evento.key === "Backspace" && !digitos[indice] && indice > 0) {
      evento.preventDefault();
      setDigitos((prev) => prev.map((d, i) => (i === indice - 1 ? "" : d)));
      focarCaixa(indice - 1);
    } else if (evento.key === "ArrowLeft" && indice > 0) {
      evento.preventDefault();
      focarCaixa(indice - 1);
    } else if (evento.key === "ArrowRight" && indice < 3) {
      evento.preventDefault();
      focarCaixa(indice + 1);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: `linear-gradient(135deg, ${c.bg1} 0%, ${c.bg2} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 16px",
        overflowY: "auto",
        boxSizing: "border-box",
        fontFamily: "'Nunito', sans-serif",
        zIndex: 9999,
      }}
    >
      {/* Botão tema */}
      <button
        onClick={alternarTema}
        aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
        style={{
          position: "absolute",
          top: "16px",
          right: "16px",
          width: "44px",
          height: "44px",
          background: tema === "escuro" ? "#1A2B3C" : "#FFFFFF44",
          border: `2px solid ${tema === "escuro" ? "#2A3F52" : "#FFFFFF66"}`,
          borderRadius: "12px",
          fontSize: "1.1rem",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {tema === "escuro" ? "☀️" : "🌙"}
      </button>

      {/* Ícone */}
      <div
        style={{
          fontSize: "clamp(3.25rem, 14vw, 5rem)",
          lineHeight: 1,
          marginBottom: "12px",
          animation: "pulsar 2s ease-in-out infinite",
        }}
      >
        ⏰
      </div>

      <h2
        style={{
          fontFamily: "'Fredoka', sans-serif",
          fontSize: "clamp(1.55rem, 7vw, 1.8rem)",
          color: c.titulo,
          marginBottom: "8px",
          textAlign: "center",
        }}
      >
        Tempo Esgotado!
      </h2>

      <p
        style={{
          color: c.subtitulo,
          marginBottom: "24px",
          textAlign: "center",
          fontSize: "1rem",
          maxWidth: "280px",
        }}
      >
        Ótimo estudo hoje! Peça para um responsável digitar a senha para
        continuar.
      </p>

      {/* Card senha */}
      <div
        style={{
          background: c.card,
          borderRadius: "24px",
          padding: "24px clamp(16px, 6vw, 24px)",
          width: "100%",
          maxWidth: "340px",
          boxSizing: "border-box",
          boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
          border: `2px solid ${c.cardBorda}`,
          animation: shake ? "shake 0.5s ease" : "none",
        }}
      >
        <p
          style={{
            textAlign: "center",
            color: c.label,
            marginBottom: "16px",
            fontSize: "0.95rem",
          }}
        >
          🔒 Senha dos responsáveis
        </p>

        <div
          role="group"
          aria-label="Senha dos responsáveis, 4 números"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "clamp(8px, 3vw, 12px)",
            width: "100%",
            maxWidth: "280px",
            margin: "0 auto 12px",
            boxSizing: "border-box",
          }}
        >
          {digitos.map((digito, indice) => (
            <input
              key={indice}
              ref={(elemento) => {
                inputsRef.current[indice] = elemento;
              }}
              className="pin-caixa"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              aria-label={`Número ${indice + 1} da senha`}
              value={digito}
              onChange={(e) => handleDigito(indice, e.target.value)}
              onKeyDown={(e) => handleTecla(indice, e)}
              onPaste={(e) => {
                e.preventDefault();
                preencherAPartirDe(indice, e.clipboardData.getData("text"));
              }}
              onFocus={(e) => e.target.select()}
              placeholder="•"
              maxLength={1}
              disabled={lock.emCooldown}
              style={{
                width: "100%",
                minWidth: 0,
                height: "clamp(56px, 15vw, 64px)",
                padding: 0,
                border: `3px solid ${
                  mensagem.includes("incorreta")
                    ? c.erro
                    : digito
                      ? c.contador
                      : c.inputBorda
                }`,
                borderRadius: "16px",
                fontSize: "clamp(1.5rem, 7vw, 1.9rem)",
                lineHeight: 1,
                textAlign: "center",
                letterSpacing: 0,
                fontFamily: "'Fredoka', sans-serif",
                background: lock.emCooldown ? c.btnInativo : c.input,
                color: c.titulo,
                caretColor: c.contador,
                boxSizing: "border-box",
                appearance: "none",
                WebkitAppearance: "none",
              }}
            />
          ))}
        </div>

        {mensagem && (
          <p
            style={{
              textAlign: "center",
              color: c.erro,
              fontSize: "0.85rem",
              lineHeight: 1.4,
              overflowWrap: "anywhere",
              marginBottom: "12px",
            }}
          >
            ⚠️ {mensagem}
          </p>
        )}

        {lock.emCooldown && cooldown > 0 && (
          <p
            style={{
              textAlign: "center",
              color: c.contador,
              fontSize: "1.2rem",
              fontWeight: "700",
              fontFamily: "'Fredoka', sans-serif",
              marginBottom: "12px",
            }}
          >
            ⏱️ {cooldown}s
          </p>
        )}

        <button
          onClick={handleDesbloquear}
          disabled={lock.emCooldown || senha.length < 4}
          style={{
            width: "100%",
            minHeight: "52px",
            padding: "14px 16px",
            boxSizing: "border-box",
            lineHeight: 1.2,
            whiteSpace: "normal",
            background:
              lock.emCooldown || senha.length < 4 ? c.btnInativo : c.btnAtivo,
            color: lock.emCooldown || senha.length < 4 ? c.btnTextoInativo : c.btnTexto,
            border: "none",
            borderRadius: "16px",
            fontSize: "1.1rem",
            fontWeight: "700",
            fontFamily: "'Fredoka', sans-serif",
            cursor:
              lock.emCooldown || senha.length < 4 ? "not-allowed" : "pointer",
            transition: "all 0.2s",
          }}
        >
          🔓 Liberar
        </button>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;700&display=swap');
        @keyframes pulsar { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
        .pin-caixa::placeholder { color: ${c.label}; opacity: 0.45; }
        .pin-caixa:focus-visible { outline: 3px solid rgba(0, 212, 170, 0.35); outline-offset: 2px; }
        @keyframes shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-10px); } 40% { transform: translateX(10px); } 60% { transform: translateX(-10px); } 80% { transform: translateX(10px); } }
      `}</style>
    </div>
  );
}
