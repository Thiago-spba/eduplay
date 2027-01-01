// ─────────────────────────────────────────────────────────────
// Seções de venda da página inicial (aba "Sou responsável"):
// como funciona, por dentro do app, preço + garantia, revisão pedagógica,
// demonstração grátis, perguntas frequentes e novidades a caminho.
// ─────────────────────────────────────────────────────────────

import { precoFamilia, precoTexto, tabelaPrecosTexto } from "../utils/precos";

const CONTATO_EMAIL = "contato@olloapp.com.br";

function paleta(tema) {
  const e = tema === "escuro";
  return {
    e,
    card: e ? "rgba(26,43,60,0.78)" : "rgba(255,255,255,0.9)",
    texto: e ? "#E8F4F8" : "#1A2B3C",
    sub: e ? "#A8C4D4" : "#3E5C6B",
    borda: e ? "#1F3448" : "#DCE8F2",
    azul: e ? "#93C5FD" : "#2563EB",
    verde: e ? "#00D4AA" : "#0A7C66",
  };
}

function Secao({ titulo, children, p }) {
  return (
    <section
      style={{
        width: "100%", boxSizing: "border-box", background: p.card, borderRadius: 18, padding: "16px 18px",
        border: `2px solid ${p.borda}`, backdropFilter: "blur(8px)",
      }}
    >
      <p style={{ fontSize: "0.72rem", fontWeight: 800, color: p.azul, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 12px" }}>
        {titulo}
      </p>
      {children}
    </section>
  );
}

// Mini "tela de celular" ilustrando o app (feito em código, sem imagem)
function MiniTela({ titulo, children, p }) {
  return (
    <div style={{ flex: "1 1 0", minWidth: 0, background: p.e ? "#0D141C" : "#F0F4F8", border: `2px solid ${p.borda}`, borderRadius: 16, padding: 8 }}>
      <div style={{ width: 28, height: 4, borderRadius: 2, background: p.borda, margin: "0 auto 6px" }} />
      <div style={{ fontSize: "0.62rem", fontWeight: 800, color: p.texto, textAlign: "center", marginBottom: 6 }}>{titulo}</div>
      {children}
    </div>
  );
}

const linha = (cor, w = "100%") => <div style={{ height: 5, width: w, background: cor, borderRadius: 3, margin: "4px 0" }} />;

const PERGUNTAS = [
  ["Para qual série é o EduPlay?", "Do 6º ao 9º ano do Ensino Fundamental, seguindo o Currículo Paulista de cada série e bimestre — o bimestre muda sozinho pelo calendário escolar."],
  ["Quanto tempo por dia?", "Cerca de 30 minutos por dia de aula: 3 missões de aproximadamente 10 minutos. Na sexta, uma delas revisa os pontos fracos da semana. A partir das 18h de sexta, no fim de semana e em feriados nacionais, o EduPlay pausa para descanso e volta às 6h do próximo dia de aula."],
  ["Preciso montar as missões?", "Não. As você gera as missões no painel ou liga as missões automáticas em Configurações para gerar em cada dia de aula. Você também pode gerar outras pelo painel do responsável."],
  ["Como acompanho se meu filho está aprendendo?", "Além do quiz, ele explica o conteúdo escrevendo ou falando, e a inteligência artificial (IA) avalia essa explicação. No painel, você vê o tempo, as tentativas, a nota e o que ele escreveu ou falou."],
  ["Funciona no celular?", "Sim. Funciona no navegador do celular, do tablet ou do computador. Também dá para colocar um atalho na tela inicial, como um aplicativo, sem baixar de uma loja de aplicativos."],
  ["Tenho mais de um filho. E agora?", `O plano é da família para até 3 filhos ativos: ${tabelaPrecosTexto()}. Cada um recebe o próprio link, num painel só. O teste grátis é uma única vez por responsável e cobre até 3 filhos cadastrados durante os mesmos 5 dias úteis; por isso, cadastre todos nesse período. Filho adicionado depois do fim do teste entra somente com o plano pago da família, sem novo teste grátis. Antes do primeiro pagamento aprovado, quem tem 2 ou 3 filhos ativos escolhe em Assinar quem continua no plano pago (1, 2 ou 3). Quem não for mantido só é inativado depois da confirmação do pagamento — no cartão agendado durante o teste, só depois da primeira cobrança aprovada, e a escolha pode mudar até lá. Esse perfil fica guardado, fora do preço e sem acesso, com perfil, missões, progresso, foto e código preservados; não é exclusão definitiva. Depois, com plano pago vigente, ele pode ser reativado com o progresso, sem novo teste grátis e sem diferença do período já pago: o preço ajusta na próxima cobrança do cartão ou na renovação do Pix. Depois do primeiro pagamento aprovado, remover definitivamente um perfil só é possível após 1 mês pagante. Filho adicionado ou reativado depois entra no plano atual sem cobrança proporcional agora: no cartão o valor ajusta na próxima cobrança e no Pix na renovação. Filho inativo não entra no preço.`],
  ["O e-mail do Mercado Pago pode ser diferente do login?", "Sim. No cartão, informe o e-mail da conta do Mercado Pago onde o cartão será cadastrado; ele pode ser diferente do e-mail usado para entrar no EduPlay."],
  ["Se eu cadastrar o cartão durante os 5 dias úteis grátis, perco o teste?", "Não. O teste continua até o fim e a primeira cobrança fica agendada para depois dele, sem sobrepor os dias gratuitos. Cancelar o cartão agendado também não apaga os dias grátis restantes."],
  ["Como cancelo?", "Sem fidelidade e sem multa. O pedido de cancelamento é feito no painel do responsável, aba Assinar, em “Cancelar plano ou pedir reembolso”, respondendo algumas perguntas rápidas para a equipe entender o motivo e analisar o pedido. Aprovado o cancelamento no cartão, não há nova cobrança e o acesso continua até o fim do período já pago. No Pix, não há renovação automática: cada pagamento soma o período contratado (30 dias no mensal, 365 no anual) ao que ainda resta, e você renova somente se quiser. Se ativar o cartão durante o teste grátis, o Pix ou outro período já pago, a primeira cobrança só acontece quando esse período acabar, sem pagar duas vezes pelo mesmo tempo. Desativar a conta cancela a assinatura no cartão no Mercado Pago; dias de Pix já pagos continuam correndo durante a desativação. Pagando durante os 5 dias úteis grátis, o período pago só começa depois do teste. Se uma cobrança no cartão for recusada, há 3 dias de carência para regularizar; depois o acesso pausa até o pagamento ser confirmado. Se você ativar os avisos no celular, lembramos no máximo duas vezes por dia (10h e 18h) durante a carência, e paramos assim que regularizar."],
  ["Renovei a chave de entrada por 180 dias. Já está liberado para estudar?", "Não. A chave de entrada é só o código/link que abre o aplicativo, por segurança — ela não libera missões. Quem libera missões novas é o plano: o período grátis de 5 dias úteis ou a assinatura. Sem plano ativo, as missões novas ficam bloqueadas até assinar, mesmo com a chave válida."],
  ["Preciso dar um prêmio para meu filho estudar?", "Não. A premiação é opcional. Se você quiser, em Config dá para combinar um prêmio por filho ou um prêmio para a família toda, com meta de 24, 32 ou 40 dias de estudo no bimestre. Um dia conta quando a criança conclui pelo menos 1 missão; não exige nota perfeita nem 100% das missões. Fim de semana, feriado e férias sem missão não prejudicam. A entrega do prêmio é combinada por você, fora do EduPlay."],
  ["Como funciona a garantia?", "Se cada filho mantido no plano fizer as 3 missões diárias em todos os dias úteis dos primeiros 30 dias corridos após o primeiro pagamento e você não notar evolução, peça o reembolso em até 7 dias corridos após o fim desse período, no painel, em Assinar: devolvemos o valor pago nesse período em até 10 dias úteis, pelo mesmo meio de pagamento. Condições completas nos Termos de Uso."],
];

const EM_BREVE = [
  ["🎨", "Desenhos interativos", "Figuras, mapas e linhas do tempo interativos para ajudar a visualizar o conteúdo."],
];

export default function VendasResponsavel({ tema, onComecar, onDemo }) {
  const p = paleta(tema);
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14, marginTop: 8, animation: "fadeInUp 0.3s ease" }}>
      {/* Como funciona */}
      <Secao titulo="Como funciona" p={p}>
        {[
          ["1", "Cadastre seu filho", "Você recebe um link exclusivo para enviar a ele pelo WhatsApp."],
          ["2", "Seu filho faz 3 missões por dia de aula", "Leitura ou áudio, quiz, uma atividade e, no fim, ele explica o conteúdo com as próprias palavras."],
          ["3", "Você acompanha o progresso", "Painel para acompanhar na hora, resumo do dia e resumo da semana — você escolhe quais receber."],
        ].map(([n, t, d]) => (
          <div key={n} style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 10 }}>
            <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: "50%", background: p.azul, color: "#fff", fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
            <div>
              <p style={{ margin: "0 0 2px", fontSize: "0.86rem", fontWeight: 800, color: p.texto }}>{t}</p>
              <p style={{ margin: 0, fontSize: "0.76rem", color: p.sub, lineHeight: 1.45 }}>{d}</p>
            </div>
          </div>
        ))}
      </Secao>

      {/* Por dentro do app */}
      <Secao titulo="Por dentro do app" p={p}>
        <div style={{ display: "flex", gap: 8 }}>
          <MiniTela titulo="🎯 Missão" p={p}>
            <div style={{ background: "#9B7BFF33", borderRadius: 8, padding: 5, fontSize: "0.55rem", color: p.texto, marginBottom: 4 }}>Quanto é o perímetro?</div>
            {["40 cm", "32 cm", "20 cm"].map((o, i) => (
              <div key={o} style={{ border: `1.5px solid ${i === 0 ? "#0F6E56" : p.borda}`, background: i === 0 ? "#0F6E5622" : "transparent", borderRadius: 6, padding: "3px 5px", fontSize: "0.52rem", color: p.texto, marginBottom: 3 }}>{i === 0 ? "✅ " : "○ "}{o}</div>
            ))}
          </MiniTela>
          <MiniTela titulo="✍️ Explique" p={p}>
            <div style={{ fontSize: "0.52rem", color: p.sub, marginBottom: 4 }}>"Os lados iguais deixam medir uma vez só..."</div>
            <div style={{ background: "#FFD70022", border: "1.5px solid #FFD70088", borderRadius: 6, padding: "3px 5px", fontSize: "0.55rem", fontWeight: 800, color: p.texto }}>⭐ Nota 9/10</div>
            <div style={{ fontSize: "0.5rem", color: p.sub, marginTop: 4 }}>🎤 pode falar também</div>
          </MiniTela>
          <MiniTela titulo="📊 Painel" p={p}>
            <div style={{ display: "flex", gap: 3, marginBottom: 4 }}>
              {["3/3", "🔥4", "92%"].map((v) => (
                <div key={v} style={{ flex: 1, background: "#00C89622", borderRadius: 5, fontSize: "0.5rem", fontWeight: 800, color: p.texto, textAlign: "center", padding: "3px 0" }}>{v}</div>
              ))}
            </div>
            {linha("#00C89666", "90%")}{linha("#3B82F655", "70%")}{linha("#FFB83066", "80%")}
          </MiniTela>
        </div>
      </Secao>

      {/* Preço + garantia */}
      <Secao titulo="Plano" p={p}>
        <div style={{ textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: "0.8rem", color: p.sub }}>5 dias úteis grátis, sem cartão. Depois, a partir de</p>
          <p style={{ margin: "2px 0", fontSize: "2.2rem", fontWeight: 900, color: p.texto, fontFamily: "'Fredoka', sans-serif" }}>
            R$ {precoFamilia(1)}<span style={{ fontSize: "1rem", color: p.sub }}>/mês</span>
          </p>
          <p style={{ margin: "0 0 10px", fontSize: "0.8rem", color: p.sub, lineHeight: 1.55 }}>Para 1 filho · Cartão ou Pix · Sem fidelidade<br />Plano família: 2 filhos {precoTexto(2)} · 3 filhos {precoTexto(3)}<br />Anual: {precoTexto(1, "anual")} (1 filho) · {precoTexto(2, "anual")} (2) · {precoTexto(3, "anual")} (3)</p>
          <div style={{ background: "#FFD70018", border: "1.5px solid #FFD70066", borderRadius: 12, padding: "8px 10px", fontSize: "0.78rem", color: p.texto, lineHeight: 1.5 }}>
            🛡️ <strong>Garantia de 30 dias, com condições:</strong> se cada filho
            mantido no plano fizer as 3 missões diárias em todos os dias úteis
            dos primeiros 30 dias corridos após o primeiro pagamento e você
            não notar evolução, peça o reembolso em até 7 dias corridos após
            o fim desse período e devolvemos o valor pago nesse período em
            até 10 dias úteis.{" "}
            <a href="/termos" style={{ color: "inherit", fontWeight: 800 }}>
              Condições nos Termos de Uso
            </a>
            .
          </div>
        </div>
      </Secao>

      {/* Revisão pedagógica */}
      <Secao titulo="Quem cuida do conteúdo" p={p}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: "2rem" }}>👩‍🏫</span>
          <p style={{ margin: 0, fontSize: "0.82rem", color: p.texto, lineHeight: 1.5 }}>
            As missões são criadas com inteligência artificial e passam por revisão de <strong>professores especialistas e pedagogos</strong> nos itens que o sistema marca para conferir.
          </p>
        </div>
      </Secao>

      {/* Demonstração */}
      {onDemo && (
        <button
          onClick={onDemo}
          style={{
            width: "100%", padding: "13px", borderRadius: 50, border: `2px solid ${p.verde}`, background: "transparent",
            color: p.verde, fontWeight: 900, fontSize: "0.95rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif",
          }}
        >
          🎯 Experimentar uma mini-missão agora — sem cadastro
        </button>
      )}

      {/* Perguntas frequentes */}
      <Secao titulo="Perguntas frequentes" p={p}>
        {PERGUNTAS.map(([q, r]) => (
          <details key={q} style={{ borderTop: `1px solid ${p.borda}`, padding: "9px 0" }}>
            <summary style={{ cursor: "pointer", fontSize: "0.84rem", fontWeight: 800, color: p.texto, listStyle: "none" }}>
              ▸ {q}
            </summary>
            <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: p.sub, lineHeight: 1.5 }}>{r}</p>
          </details>
        ))}
      </Secao>

      {/* Em breve */}
      <Secao titulo="🚀 Novidades a caminho" p={p}>
        {EM_BREVE.map(([ic, t, d]) => (
          <div key={t} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 10 }}>
            <span style={{ fontSize: "1.2rem", flexShrink: 0 }}>{ic}</span>
            <div>
              <p style={{ margin: "0 0 2px", fontSize: "0.82rem", fontWeight: 800, color: p.texto }}>
                {t} <span style={{ display: "inline-block", marginLeft: 6, whiteSpace: "nowrap", verticalAlign: "middle", fontSize: "0.62rem", fontWeight: 800, color: "#3A2500", background: "#F5A623", borderRadius: 6, padding: "1px 6px" }}>EM BREVE</span>
              </p>
              <p style={{ margin: 0, fontSize: "0.74rem", color: p.sub, lineHeight: 1.4 }}>{d}</p>
            </div>
          </div>
        ))}
      </Secao>

      {/* Chamada final */}
      <button
        onClick={onComecar}
        style={{
          width: "100%", padding: "15px", borderRadius: 50, border: "none", background: `linear-gradient(135deg, ${p.azul}, #1D4ED8)`,
          color: "#fff", fontWeight: 900, fontSize: "1rem", cursor: "pointer", fontFamily: "'Nunito', sans-serif", boxShadow: `0 6px 24px ${p.azul}40`,
        }}
      >
        Começar 5 dias úteis grátis, sem cartão →
      </button>
      <p style={{ margin: "0 0 70px", fontSize: "0.74rem", color: p.sub, textAlign: "center" }}>
        Dúvidas? Escreva para {CONTATO_EMAIL}
      </p>
    </div>
  );
}
