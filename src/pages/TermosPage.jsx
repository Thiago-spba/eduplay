import { Link } from "react-router-dom";
import { useTema } from "../context/ThemeContext";
import { precoFamilia } from "../utils/precos";

export default function TermosPage() {
  const { tema } = useTema();
  const escuro = tema === "escuro";

  const cor = {
    bg: escuro ? "#0D1820" : "#F5F9FF",
    card: escuro ? "#1A2B3C" : "#FFFFFF",
    borda: escuro ? "#1A3347" : "#EEF5FF",
    titulo: escuro ? "#E0F0FF" : "#1A2B3C",
    texto: escuro ? "#8AAABB" : "#4A6070",
    destaque: "#00D4AA",
    link: "#4A90E2",
    alerta: escuro ? "#2A1A0A" : "#FFF8F0",
    alertaBorda: "#F59E0B",
  };

  const Section = ({ titulo, badge, children }) => (
    <section style={{ marginBottom: "32px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          marginBottom: "12px",
          borderBottom: `1px solid ${cor.borda}`,
          paddingBottom: "8px",
        }}
      >
        <h2
          style={{
            fontSize: "1rem",
            fontWeight: 700,
            color: cor.destaque,
            margin: 0,
          }}
        >
          {titulo}
        </h2>
        {badge && (
          <span
            style={{
              padding: "2px 10px",
              background: escuro ? "#0A1A2F" : "#F0F4FF",
              border: "1px solid #4A90E2",
              borderRadius: "999px",
              fontSize: "0.72rem",
              fontWeight: 700,
              color: escuro ? "#93C5FD" : "#1D4ED8",
            }}
          >
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  );

  const P = ({ children }) => (
    <p
      style={{
        fontSize: "0.9rem",
        color: cor.texto,
        lineHeight: "1.75",
        marginBottom: "12px",
      }}
    >
      {children}
    </p>
  );

  const Li = ({ children }) => (
    <li
      style={{
        fontSize: "0.9rem",
        color: cor.texto,
        lineHeight: "1.75",
        marginBottom: "6px",
      }}
    >
      {children}
    </li>
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        background: cor.bg,
        fontFamily: "sans-serif",
        paddingBottom: "100px",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: escuro ? "#0A1520" : "#E8F4FF",
          borderBottom: `1px solid ${cor.borda}`,
          padding: "20px 16px",
        }}
      >
        <div style={{ maxWidth: "720px", margin: "0 auto" }}>
          <Link
            to="/"
            style={{
              fontSize: "0.85rem",
              color: cor.link,
              textDecoration: "none",
              display: "inline-block",
              marginBottom: "12px",
            }}
          >
            &#8592; Voltar ao In&#237;cio
          </Link>
          <h1
            style={{
              fontSize: "1.3rem",
              fontWeight: 800,
              color: cor.titulo,
              marginBottom: "6px",
            }}
          >
            Termos de Uso
          </h1>
          <p style={{ fontSize: "0.85rem", color: cor.texto }}>
            EduPlay &#8212; Instituto do Saber &#183; &#218;ltima
            atualiza&#231;&#227;o: dezembro de 2026
          </p>
        </div>
      </div>

      {/* Conteudo */}
      <div
        style={{ maxWidth: "720px", margin: "0 auto", padding: "32px 16px" }}
      >
        {/* Aviso */}
        <div
          style={{
            background: cor.alerta,
            border: `1px solid ${cor.alertaBorda}`,
            borderRadius: "12px",
            padding: "16px",
            marginBottom: "32px",
          }}
        >
          <p
            style={{
              fontSize: "0.85rem",
              color: escuro ? "#F59E0B" : "#92400E",
              fontWeight: 700,
              marginBottom: "4px",
            }}
          >
            &#9888;&#65039; Documento dirigido ao respons&#225;vel legal.
          </p>
          <p style={{ fontSize: "0.85rem", color: cor.texto, margin: 0 }}>
            A contrata&#231;&#227;o, gest&#227;o e cancelamento da assinatura
            s&#227;o de responsabilidade exclusiva do respons&#225;vel legal.
            Menores de idade n&#227;o podem contratar por conta pr&#243;pria.
          </p>
        </div>

        {/* ── SEÇÃO 1 — ATUALIZADA ── */}
        <Section titulo="1. Sobre a plataforma e modelo de acesso">
          <P>
            O EduPlay &#233; uma plataforma educacional gamificada do Instituto
            do Saber, destinada a estudantes do Ensino Fundamental II (6&#186;
            ao 9&#186; ano). Seu prop&#243;sito &#233; acompanhar a vida escolar
            da crian&#231;a do in&#237;cio ao fim do Ensino Fundamental,
            auxiliando na aprendizagem e fixa&#231;&#227;o dos conte&#250;dos
            por meio de miss&#245;es geradas por Intelig&#234;ncia Artificial,
            baseadas no Curr&#237;culo Paulista. A plataforma
            prepara o aluno para processos seletivos de escolas de
            excel&#234;ncia, como o{" "}
            <strong style={{ color: cor.titulo }}>Vestibulinho da ETEC</strong>,{" "}
            <strong style={{ color: cor.titulo }}>IFSP</strong>,{" "}
            <strong style={{ color: cor.titulo }}>
              Liceu de Artes e Of&#237;cios
            </strong>
            , <strong style={{ color: cor.titulo }}>SENAI Aprendizagem</strong>{" "}
            e{" "}
            <strong style={{ color: cor.titulo }}>
              concursos de bolsas por m&#233;rito
            </strong>
            . Ao criar a conta, o respons&#225;vel legal declara ter lido e
            concordado com estes Termos.
          </P>
          <P>
            O EduPlay funciona assim: primeiro há um período de teste
            gratuito de{" "}
            <strong style={{ color: cor.titulo }}>5 dias úteis</strong>,
            uma única vez por responsável, iniciado quando o primeiro
            perfil de filho é criado — sem exigência de cartão de crédito.
            O mesmo teste cobre até 3 filhos cadastrados durante esse
            período, todos com o mesmo vencimento; filho adicionado depois
            do fim do teste não ganha um novo teste grátis e entra somente
            com o plano pago da família. A continuidade do
            acesso depois do teste exige uma{" "}
            <strong style={{ color: cor.titulo }}>
              assinatura paga, mensal ou anual
            </strong>
            , contratada e gerenciada exclusivamente pelo respons&#225;vel
            legal. O pre&#231;o vigente e as condi&#231;&#245;es de
            cobran&#231;a e cancelamento est&#227;o na se&#231;&#227;o 3
            destes Termos.
          </P>
        </Section>

        {/* Seção 2 — inalterada */}
        <Section titulo="2. Responsabilidade do respons&#225;vel legal">
          <P>Por ser destinada a menores de idade, exigimos que:</P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>
              O cadastro seja realizado pelo{" "}
              <strong style={{ color: cor.titulo }}>
                respons&#225;vel legal
              </strong>
              .
            </Li>
            <Li>
              O respons&#225;vel configure a{" "}
              <strong style={{ color: cor.titulo }}>
                senha de controle parental
              </strong>
              .
            </Li>
            <Li>
              O respons&#225;vel gerencie e cancele a assinatura quando
              necess&#225;rio.
            </Li>
            <Li>
              O respons&#225;vel acompanhe periodicamente o uso da plataforma
              pelo aluno.
            </Li>
          </ul>
          <P>
            O EduPlay n&#227;o se responsabiliza por cobran&#231;as decorrentes
            de n&#227;o cancelamento dentro do prazo pelo respons&#225;vel.
          </P>
        </Section>

        {/* Seção 3 — inalterada */}
        <Section titulo="3. Assinatura e cancelamento">
          <P>
            A assinatura &#233; do plano fam&#237;lia e custa{" "}
            <strong style={{ color: cor.titulo }}>R$ {precoFamilia(1)},00 por m&#234;s para 1 filho, R$ {precoFamilia(2)},00 por m&#234;s para 2 filhos e R$ {precoFamilia(3)},00 por m&#234;s para 3 filhos</strong>
            {" "}no plano mensal, ou{" "}
            <strong style={{ color: cor.titulo }}>R$ {precoFamilia(1, "anual")},00, R$ {precoFamilia(2, "anual")},00 e R$ {precoFamilia(3, "anual")},00 por ano</strong>
            {" "}no plano anual, respectivamente, valores
            exibidos ao respons&#225;vel antes da contrata&#231;&#227;o.
            O plano cobre at&#233; 3 filhos ativos; filho inativo n&#227;o
            entra no pre&#231;o nem no acesso. O pre&#231;o segue a quantidade
            de filhos ativos na contrata&#231;&#227;o. Filho adicionado,
            reativado ou inativado depois entra ou sai do plano sem
            cobran&#231;a ou reembolso proporcional no meio do per&#237;odo:
            no cart&#227;o, o valor ajusta na pr&#243;xima cobran&#231;a; no
            Pix, na renova&#231;&#227;o.
            Antes do primeiro pagamento aprovado, o responsável com 2 ou
            3 filhos ativos escolhe em Assinar quem continua no plano
            pago: 1, 2 ou 3 filhos, pelo preço correspondente. Quem não
            for mantido só é inativado depois da confirmação do
            pagamento; desistência, Pix vencido ou cartão não autorizado
            não inativa ninguém. Se o cartão for agendado durante o
            teste grátis, a escolha pode ser alterada até a primeira
            cobrança e só é aplicada se essa cobrança for aprovada; até
            lá, vale o restante do teste. O perfil não mantido fica
            guardado — não é exclusão definitiva — com perfil, missões,
            progresso, foto e código preservados, fora do preço e sem
            acesso às missões enquanto estiver guardado. Com plano pago
            vigente, o responsável pode reativá-lo: ele volta com o
            progresso, entra no período pago vigente sem cobrança da
            diferença desse período e sem novo teste grátis; o preço
            ajusta na próxima cobrança do cartão ou na renovação do
            Pix. Depois do primeiro pagamento aprovado (Pix aprovado ou
            primeira cobrança do cartão aprovada; apenas autorizar ou
            agendar o cartão não conta), remover definitivamente o
            perfil de um filho só é possível depois de 1 mês pagante,
            pelos obstáculos de confirmação do painel.
            No cart&#227;o, a assinatura &#233;{" "}
            <strong style={{ color: cor.titulo }}>
              renovada automaticamente
            </strong>{" "}
            ao fim de cada per&#237;odo (mensal ou anual); no Pix, cada
            pagamento soma o per&#237;odo contratado (30 dias no mensal,
            365 dias no anual) ao tempo ainda restante, sem renova&#231;&#227;o
            autom&#225;tica. Se a assinatura no cart&#227;o for ativada
            durante o teste gr&#225;tis, um per&#237;odo j&#225; pago no Pix
            ou outro per&#237;odo j&#225; pago, a primeira cobran&#231;a no
            cart&#227;o &#233; agendada para o fim desse per&#237;odo, sem
            cobran&#231;a duplicada pelo mesmo tempo e sem interromper o
            teste ou o per&#237;odo vigente.
            Pagamento feito durante o teste gratuito come&#231;a a contar
            depois do fim do teste, sem sobrepor os dias gratuitos. Se uma
            cobran&#231;a no cart&#227;o for recusada, h&#225; 3 dias de
            car&#234;ncia para regularizar; depois o acesso pausa at&#233; a
            confirma&#231;&#227;o do pagamento. Reembolso parcial reduz o
            per&#237;odo proporcionalmente ao valor devolvido.
            O cancelamento pode ser feito quando o respons&#225;vel
            legal quiser, no painel do responsável, aba Assinar, em “Cancelar plano ou pedir reembolso”, ou pelo Mercado Pago, sem fidelidade e sem multa. Ao
            cancelar a assinatura paga no cart&#227;o, nenhuma nova cobran&#231;a &#233;
            feita e o acesso continua ativo at&#233; o fim do per&#237;odo
            j&#225; pago; encerrado esse per&#237;odo, o acesso &#233;
            bloqueado at&#233; nova contrata&#231;&#227;o. Cancelar uma
            assinatura no cart&#227;o ainda agendada, antes da primeira
            cobran&#231;a, n&#227;o gera cobran&#231;a nem per&#237;odo
            extra: vale apenas o teste gr&#225;tis ou o tempo j&#225; pago
            que j&#225; estava vigente. Desativar a conta tamb&#233;m cancela
            a assinatura no cart&#227;o no Mercado Pago, inclusive a
            agendada, e voltar depois n&#227;o restaura a assinatura
            cancelada; dias de Pix j&#225; pagos continuam correndo durante
            a desativa&#231;&#227;o. Reembolso integral ou chargeback de
            cobran&#231;a no cart&#227;o cancela as cobran&#231;as futuras da
            assinatura. Se um QR Pix antigo for pago depois de o cart&#227;o
            ter sido agendado, o EduPlay pode cancelar o cart&#227;o agendado
            para n&#227;o cobrar dentro do per&#237;odo j&#225; pago no Pix e
            avisar no painel. No Pix, como
            n&#227;o h&#225; renova&#231;&#227;o autom&#225;tica, basta
            n&#227;o pagar novamente: o acesso vale at&#233; o fim do
            per&#237;odo pago (incluindo dias somados em renova&#231;&#245;es
            antecipadas) e depois &#233; bloqueado. Pagamentos s&#227;o
            processados pelo{" "}
            <strong style={{ color: cor.titulo }}>Mercado Pago</strong>, sujeito
            aos seus pr&#243;prios termos de servi&#231;o.
          </P>
          <P>
            O período de{" "}
            <strong style={{ color: cor.titulo }}>5 dias úteis gratuitos</strong>{" "}
            é uma única vez por responsável, começa quando o primeiro
            perfil de filho é criado e cobre até 3 filhos cadastrados
            durante esse mesmo período, todos com o mesmo vencimento.
            Filho adicionado depois do fim do teste não ganha um novo
            teste grátis. O teste não exige cadastro de cartão e a
            cobrança só ocorre após contratação expressa pelo responsável.
          </P>
          <P>
            <strong style={{ color: cor.titulo }}>
              Garantia de 30 dias:
            </strong>{" "}
            se, nos primeiros 30 dias corridos ap&#243;s o primeiro pagamento,
            cada filho mantido no plano pago concluir as 3 miss&#245;es di&#225;rias em todos
            os dias &#250;teis desse per&#237;odo e o respons&#225;vel n&#227;o
            notar evolu&#231;&#227;o, ele pode pedir o reembolso integral do
            valor pago nesse per&#237;odo. O pedido deve ser feito em
            at&#233; 7 dias corridos ap&#243;s o fim dos 30 dias, no painel
            do respons&#225;vel, em Assinar (cancelar plano ou pedir
            reembolso), marcando a garantia de 30 dias. A conclus&#227;o das miss&#245;es
            &#233; conferida nos registros da plataforma. Confirmadas as
            condi&#231;&#245;es, o reembolso &#233; feito pelo mesmo meio de
            pagamento, em at&#233; 10 dias &#250;teis, e a assinatura &#233;
            cancelada. Esta garantia n&#227;o limita os direitos do consumidor
            previstos em lei, incluindo o direito de arrependimento em
            compras online.
          </P>
        </Section>

        <Section titulo="3.1 Premiação opcional por constância">
          <P>
            O responsável pode, se quiser, configurar uma premiação no painel.
            Não é obrigatório dar prêmio. A premiação pode ser individual,
            com prêmio e meta separados por filho, ou da família, com um
            prêmio para todos juntos. A meta é de constância no bimestre
            calendário: 24, 32 ou 40 dias de estudo, contando um dia quando
            a criança conclui pelo menos uma missão naquele dia. Não exige
            nota perfeita nem concluir todas as missões geradas.
          </P>
          <P>
            No prêmio da família, cada filho ativo precisa alcançar a
            constância combinada; filho inativo/guardado não bloqueia os
            demais. Fim de semana, feriado e férias sem missão não contam
            contra a criança. Se férias ou falha registrada do sistema
            reduzirem os dias possíveis abaixo da meta escolhida, a meta
            efetiva pode ser ajustada para o máximo possível, com aviso no
            painel e na tela da criança. A celebração aparece no fim do
            bimestre, com tolerância de até 7 dias depois do fim do
            calendário para concluir ou abrir a tela.
          </P>
          <P>
            O EduPlay apenas registra o combinado, mostra o progresso e a
            celebração. A escolha, compra e entrega do prêmio são
            responsabilidade exclusiva do responsável legal, fora da
            plataforma. A premiação não garante aprendizagem, nota ou
            aprovação; ela é um recurso opcional de motivação pelo esforço
            e pela constância.
          </P>
        </Section>

        {/* Seção 4 — inalterada */}
        <Section titulo="4. Propriedade intelectual" badge="Lei 9.610/1998">
          <P>
            Todo o conte&#250;do pedag&#243;gico, textos, atividades e recursos
            s&#227;o propriedade do Instituto do Saber, protegidos pela{" "}
            <strong style={{ color: cor.titulo }}>
              Lei 9.610/1998 (Direitos Autorais)
            </strong>
            . &#201; vedada a reprodu&#231;&#227;o para fins comerciais sem
            autoriza&#231;&#227;o escrita.
          </P>
        </Section>

        {/* Seção 5 — inalterada */}
        <Section
          titulo="5. Prote&#231;&#227;o de crian&#231;as e seguran&#231;a"
          badge="ECA + Lei 14.811/2024"
        >
          <P>
            O EduPlay opera em conformidade com o{" "}
            <strong style={{ color: cor.titulo }}>ECA (Lei 8.069/1990)</strong>{" "}
            e com a{" "}
            <strong style={{ color: cor.titulo }}>Lei 14.811/2024</strong>, que
            criminalizou o cyberbullying e tornou hediondos crimes digitais
            praticados contra menores.
          </P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>
              Conte&#250;do exclusivamente educacional, sem publicidade para
              crian&#231;as.
            </Li>
            <Li>
              Sem comunica&#231;&#227;o direta entre usu&#225;rios na
              plataforma.
            </Li>
            <Li>
              Controle parental com senha gerenciada pelo respons&#225;vel.
            </Li>
            <Li>
              Nenhum dado do aluno compartilhado com terceiros para fins
              comerciais.
            </Li>
          </ul>
          <P>
            Do ponto de vista t&#233;cnico, adotamos{" "}
            <strong style={{ color: cor.titulo }}>hashing SHA-256</strong> (uma codifica&#231;&#227;o que n&#227;o permite ler o dado original) para
            proteger a identidade digital dos usu&#225;rios e mantemos{" "}
            <strong style={{ color: cor.titulo }}>
              registros de consentimento que n&#227;o podem ser alterados
            </strong>{" "}
            conforme exigido pela legisla&#231;&#227;o vigente.
          </P>
        </Section>

        {/* ── SEÇÃO 6 — ATUALIZADA ── */}
        <Section titulo="6. Conte&#250;do e Intelig&#234;ncia Artificial">
          <P>
            O EduPlay utiliza{" "}
            <strong style={{ color: cor.titulo }}>
              Intelig&#234;ncia Artificial
            </strong>{" "}
            para auxiliar na cria&#231;&#227;o de miss&#245;es pedag&#243;gicas
            baseadas no{" "}
            <strong style={{ color: cor.titulo }}>
              Curr&#237;culo Paulista
            </strong>
            . O conte&#250;do passa por uma valida&#231;&#227;o autom&#225;tica de coer&#234;ncia; os itens sinalizados por ela passam por{" "}
            <strong style={{ color: cor.titulo }}>
              revis&#227;o e curadoria t&#233;cnica
            </strong>{" "}
            por professores especialistas e pedagogos, nas
            disciplinas de{" "}
            <strong style={{ color: cor.titulo }}>
              Hist&#243;ria, Geografia, Matem&#225;tica, Ci&#234;ncias e
              L&#237;ngua Portuguesa
            </strong>
            , para cuidar da qualidade, da adequa&#231;&#227;o &#224; idade e da
            precis&#227;o pedag&#243;gica.
          </P>
        </Section>

        {/* Seção 7 — inalterada */}
        <Section titulo="7. Privacidade e dados" badge="LGPD Art. 14">
          <P>
            O tratamento de dados segue nossa{" "}
            <Link
              to="/privacidade"
              style={{
                color: cor.destaque,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Pol&#237;tica de Privacidade
            </Link>
            , em conformidade com a{" "}
            <strong style={{ color: cor.titulo }}>
              LGPD (Lei 13.709/2018)
            </strong>
            , aplicando o <strong style={{ color: cor.titulo }}>Art. 14</strong>{" "}
            para dados do aluno e o{" "}
            <strong style={{ color: cor.titulo }}>Art. 7&#186;</strong> para
            dados do respons&#225;vel legal.
          </P>
        </Section>

        {/* Seção 8 — inalterada */}
        <Section titulo="8. Disponibilidade do servi&#231;o">
          <P>
            O EduPlay est&#225; em desenvolvimento cont&#237;nuo. Podemos
            atualizar ou interromper funcionalidades visando a melhoria
            educacional. N&#227;o garantimos disponibilidade ininterrupta
            durante manuten&#231;&#245;es programadas.
          </P>
        </Section>

        {/* ── SEÇÃO 9 — ATUALIZADA ── */}
        <Section titulo="9. Limita&#231;&#227;o de responsabilidade">
          <P>O Instituto do Saber n&#227;o se responsabiliza por:</P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>Falhas de conectividade no dispositivo do usu&#225;rio.</Li>
            <Li>
              <strong style={{ color: cor.titulo }}>
                Perda de acesso por desvincula&#231;&#227;o de conta:
              </strong>{" "}
              o progresso do aluno &#233; armazenado com seguran&#231;a na nuvem
              (Firestore), vinculado &#224; conta do respons&#225;vel. Em caso
              de exclus&#227;o de conta, os dados associados ser&#227;o
              removidos conforme nossa Pol&#237;tica de Privacidade.
            </Li>
            <Li>
              Cobran&#231;as por n&#227;o cancelamento da assinatura pelo
              respons&#225;vel legal.
            </Li>
            <Li>
              Uso inadequado por terceiros n&#227;o autorizados pelo
              respons&#225;vel.
            </Li>
          </ul>
        </Section>

        {/* Seção 10 — inalterada */}
        <Section titulo="10. Altera&#231;&#245;es nos termos">
          <P>
            Estes termos podem ser atualizados. O respons&#225;vel ser&#225;
            notificado no painel do responsável, em Assinar em caso de altera&#231;&#245;es relevantes. A
            data ser&#225; sempre indicada no topo desta p&#225;gina.
          </P>
        </Section>

        {/* Seção 11 — inalterada */}
        <Section titulo="11. Contato e foro">
          <P>
            D&#250;vidas:{" "}
            <a
              href="mailto:contato@olloapp.com.br"
              style={{ color: cor.destaque }}
            >
              contato@olloapp.com.br
            </a>
          </P>
          <P>
            Regido pela legisla&#231;&#227;o brasileira. Foro: comarca de
            S&#227;o Paulo/SP.
          </P>
        </Section>

        <div
          style={{
            background: cor.card,
            border: `1px solid ${cor.borda}`,
            borderRadius: "12px",
            padding: "20px",
            marginTop: "8px",
          }}
        >
          <p
            style={{
              fontSize: "0.85rem",
              color: cor.texto,
              lineHeight: "1.6",
              margin: 0,
            }}
          >
            D&#250;vidas sobre estes termos?{" "}
            <a
              href="mailto:contato@olloapp.com.br"
              style={{ color: cor.destaque, fontWeight: 700 }}
            >
              contato@olloapp.com.br
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
