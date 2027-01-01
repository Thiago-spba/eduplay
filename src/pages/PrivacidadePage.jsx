import { Link } from "react-router-dom";
import { useTema } from "../context/ThemeContext";

export default function PrivacidadePage() {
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
              color: "#4A90E2",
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
            Pol&#237;tica de Privacidade
          </h1>
          <p
            style={{ fontSize: "0.85rem", color: cor.texto, marginBottom: "12px" }}
          >
            EduPlay &#8212; Instituto do Saber &#183; &#218;ltima
            atualiza&#231;&#227;o: dezembro de 2026
          </p>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <span
              style={{
                padding: "4px 12px",
                background: escuro ? "#0A2A1F" : "#F0FFF8",
                border: "1px solid #00D4AA",
                borderRadius: "999px",
                fontSize: "0.72rem",
                fontWeight: 700,
                color: escuro ? "#00D4AA" : "#0A7C66",
              }}
            >
              LGPD &#183; Lei 13.709/2018
            </span>
            <span
              style={{
                padding: "4px 12px",
                background: escuro ? "#0A1A2F" : "#F0F4FF",
                border: "1px solid #4A90E2",
                borderRadius: "999px",
                fontSize: "0.72rem",
                fontWeight: 700,
                color: escuro ? "#93C5FD" : "#1D4ED8",
              }}
            >
              ECA &#183; Lei 8.069/1990
            </span>
            <span
              style={{
                padding: "4px 12px",
                background: escuro ? "#1A0A2F" : "#F8F0FF",
                border: "1px solid #9B59B6",
                borderRadius: "999px",
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#9B59B6",
              }}
            >
              Marco Civil &#183; Lei 12.965/2014
            </span>
          </div>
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
            &#9888;&#65039; Esta pol&#237;tica &#233; dirigida aos pais e
            respons&#225;veis legais.
          </p>
          <p style={{ fontSize: "0.85rem", color: cor.texto, margin: 0 }}>
            O EduPlay &#233; um produto educacional voltado a menores de idade.
            A contrata&#231;&#227;o, gest&#227;o da assinatura e
            responsabilidade pelo uso cabem exclusivamente ao respons&#225;vel
            legal.
          </p>
        </div>

        {/* ── SEÇÃO 1 — ATUALIZADA ── */}
        <Section titulo="1. Quem somos">
          <P>
            O EduPlay &#233; uma plataforma educacional de miss&#245;es de estudo do Instituto
            do Saber. As miss&#245;es s&#227;o criadas com ajuda de Intelig&#234;ncia Artificial, a partir do Curr&#237;culo Paulista, e os itens sinalizados pela valida&#231;&#227;o autom&#225;tica s&#227;o revisados por
            professores especialistas e pedagogos, nas disciplinas de{" "}
            <strong style={{ color: cor.titulo }}>
              Hist&#243;ria, Geografia, Matem&#225;tica, Ci&#234;ncias e
              L&#237;ngua Portuguesa
            </strong>
            . Nosso objetivo &#233; oferecer um ambiente seguro e estimulante
            para estudantes do Ensino Fundamental II.
          </P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>
              <strong style={{ color: cor.titulo }}>Controlador dos dados:</strong>{" "}
Thiago Fernando, respons&#225;vel pelo EduPlay (eduplay.olloapp.com.br)
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>
                Encarregado pelo tratamento de dados (DPO):
              </strong>{" "}
              Thiago Fernando
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>
                Contato do encarregado:
              </strong>{" "}
              <a
                href="mailto:contato@olloapp.com.br"
                style={{ color: cor.destaque }}
              >
                contato@olloapp.com.br
              </a>
            </Li>
          </ul>
        </Section>

        {/* Seção 2 — inalterada */}
        <Section
          titulo="2. Seus dados (Respons&#225;vel Legal)"
          badge="LGPD Art. 7&#186;"
        >
          <P>
            Para a cria&#231;&#227;o de conta e gest&#227;o da assinatura,
            coletamos os seguintes dados do respons&#225;vel legal:
          </P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>
              <strong style={{ color: cor.titulo }}>Nome completo</strong>{" "}
              &#8212; identifica&#231;&#227;o do titular da conta.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Foto de perfil do Google</strong>{" "}
              &#8212; se a sua conta Google tiver foto, o endereço dela pode
              ficar guardado para mostrar no painel. O login é feito pelo
              Google/Firebase: o EduPlay não recebe nem guarda sua senha do
              Google.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>CPF e dados do cart&#227;o</strong> &#8212; o EduPlay
              n&#227;o coleta nem armazena CPF ou dados do cart&#227;o. Se o
              Mercado Pago pedir identifica&#231;&#227;o, ela &#233; informada
              somente no ambiente do Mercado Pago.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>E-mail da conta Mercado Pago</strong> &#8212; no
              pagamento com cart&#227;o, voc&#234; pode informar um e-mail
              diferente do login do EduPlay. Ele &#233; enviado ao Mercado
              Pago para criar a assinatura e n&#227;o fica armazenado pelo
              EduPlay.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Orienta&#231;&#227;o Familiar</strong> &#8212; sua
              pergunta e um resumo agregado das miss&#245;es (mat&#233;rias,
              m&#233;dias e quantidade de sess&#245;es) s&#227;o enviados ao
              provedor de IA para gerar a resposta. N&#227;o envie dados
              sens&#237;veis, documentos ou informa&#231;&#245;es de
              sa&#250;de detalhadas.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>E-mail</strong> &#8212;
              comunica&#231;&#245;es sobre a conta e assinatura.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>
                C&#243;digo do aparelho para avisos (push)
              </strong>{" "}
              &#8212; s&#243; se voc&#234; ligar a chavinha &#8220;Aceitar
              mensagens do EduPlay&#8221; no painel e autorizar o
              navegador. Guardamos tamb&#233;m essa escolha e a data em
              que ela foi ligada ou desligada. &#201;
              um c&#243;digo gerado pelo navegador para entregar a
              notifica&#231;&#227;o naquele aparelho (resumos na quarta
              &#224;s 20h e na sexta &#224;s 16h e, se o plano for Pix, um
              aviso na &#250;ltima semana antes do vencimento; se uma
              cobran&#231;a no cart&#227;o for recusada, no m&#225;ximo
              dois avisos por dia (10h e 18h) durante os 3 dias de
              car&#234;ncia, para regularizar o pagamento). N&#227;o revela sua
              localiza&#231;&#227;o nem seus contatos. Voc&#234; pode
              desligar a qualquer momento em Painel &#8594; Config
              &#8594; Aceitar mensagens do EduPlay: isso para as
              mensagens em todos os aparelhos, sem apagar sua conta, e
              os c&#243;digos dos aparelhos s&#227;o removidos.
              C&#243;digos que param de funcionar tamb&#233;m s&#227;o
              removidos automaticamente.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Dados de pagamento</strong>{" "}
              &#8212; processados exclusivamente pelo{" "}
              <strong style={{ color: cor.titulo }}>Mercado Pago</strong>. O
              EduPlay n&#227;o armazena n&#250;meros de cart&#227;o ou dados
              banc&#225;rios. Para liberar e conferir o plano, guardamos os
              identificadores que o Mercado Pago devolve (assinatura e
              pagamento), o valor, o período, as datas e a situação
              (ativo, agendado, recusado, cancelado ou reembolsado). O
              EduPlay não envia recibo de compra por e-mail; qualquer
              e-mail do Mercado Pago é enviado por ele, nas regras dele.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Mensagens, resumos e pedidos</strong>{" "}
              &#8212; as mensagens do EduPlay na caixa do painel (e se foram
              lidas), os resumos gerados por filho, suas escolhas de
              frequência de resumo e de mensagens, e — se você pedir
              cancelamento ou reembolso — suas respostas ao questionário
              desse pedido e a situação da análise.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Configurações da família</strong>{" "}
              &#8212; série/bimestre escolhidos, missões automáticas,
              continuar nas férias, limite de missões, bloqueio por tempo
              (o PIN fica guardado só de forma codificada, nunca o número
              em si), premiação combinada e foto do prêmio que você enviar.
            </Li>
          </ul>
          <P>
            Base legal:{" "}
            <strong style={{ color: cor.titulo }}>
              LGPD, Art. 7&#186;, inciso V
            </strong>{" "}
            &#8212; execu&#231;&#227;o de contrato de assinatura com o
            respons&#225;vel legal.
          </P>
          <P>
            Na demonstra&#231;&#227;o, o e-mail do respons&#225;vel &#233;
            opcional: ele s&#243; &#233; pedido para gerar uma
            mini-miss&#227;o nova e, com consentimento, fica guardado na
            lista de interessados para receber novidades do EduPlay, junto
            da s&#233;rie, do bimestre e da disciplina escolhidos. Para
            pedir a remo&#231;&#227;o desse e-mail, escreva para{" "}
            <a href="mailto:contato@olloapp.com.br" style={{ color: cor.destaque }}>
              contato@olloapp.com.br
            </a>.
          </P>
        </Section>

        {/* ── SEÇÃO 3 — ATUALIZADA ── */}
        <Section
          titulo="3. Dados do Estudante (Menor de Idade)"
          badge="LGPD Art. 14"
        >
          <P>
            O tratamento de dados do aluno segue o{" "}
            <strong style={{ color: cor.titulo }}>Art. 14 da LGPD</strong>, que
            exige que qualquer dado de crian&#231;a ou adolescente seja tratado
            em seu{" "}
            <strong style={{ color: cor.titulo }}>melhor interesse</strong>, com
            consentimento espec&#237;fico do respons&#225;vel legal.
          </P>
          <P>
            Coletamos o{" "}
            <strong style={{ color: cor.titulo }}>
              m&#237;nimo necess&#225;rio
            </strong>
            :
          </P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>
              <strong style={{ color: cor.titulo }}>Nome ou apelido, série e bimestre</strong>{" "}
              &#8212; identificação dentro da plataforma e escolha do
              conteúdo. Cada filho tem um código de acesso próprio, que
              funciona como chave de entrada dele.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Avatar e fotos enviadas pelo responsável</strong>{" "}
              &#8212; o avatar escolhido e, se o responsável quiser, a foto
              da criança e a foto do prêmio. O EduPlay não pede foto
              diretamente à criança.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Missões, respostas e progresso</strong>{" "}
              &#8212; missões geradas e concluídas, respostas do quiz e das
              atividades, acertos, notas, tentativas, tempo, dias de
              estudo, sequência, XP, medalhas, avaliação diagnóstica e o
              texto da explicação com as próprias palavras (escrito ou
              falado e transcrito — veja o item de voz abaixo), guardados
              na nuvem (<strong style={{ color: cor.titulo }}>Firebase Firestore</strong>),
              vinculados à conta do responsável legal, para o painel, os
              resumos e o relatório.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Perguntas ao assistente da missão</strong>{" "}
              &#8212; a pergunta (escrita ou falada e transcrita), junto do
              tema e de um trecho do conteúdo da missão, é enviada ao
              provedor de IA para gerar a resposta. A conversa do assistente
              não fica guardada como histórico no EduPlay; contadores de
              uso por dia podem ser registrados para limitar abuso e custo.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Voz e transcrição</strong>{" "}
              &#8212; em algumas atividades a criança pode responder falando,
              se o aparelho permitir e o microfone for autorizado. Quem
              reconhece a voz é o navegador/aparelho, não o EduPlay: conforme
              o navegador, o áudio pode ser processado no aparelho ou enviado
              ao serviço de reconhecimento do fornecedor do navegador para
              virar texto, nas regras desse fornecedor. O EduPlay recebe só
              o texto transcrito — não recebe nem guarda a gravação da voz.
              Esse texto pode ser enviado ao provedor de IA para avaliação e
              fica guardado junto da sessão da missão, marcado como
              explicação por voz, para o responsável ver no painel. Escrever
              continua sempre possível, sem usar o microfone.
            </Li>
            <Li>
              <strong style={{ color: cor.titulo }}>Registros técnicos e de uso</strong>{" "}
              &#8212; datas e horários de acesso e de conclusão, contadores
              de limite de uso e, na demonstração, um código derivado do
              endereço de internet (hash do IP) para limitar gerações
              repetidas. Não usamos localização precisa nem publicidade
              direcionada à criança.
            </Li>
          </ul>
          <P>
            <strong style={{ color: cor.titulo }}>Não pedimos</strong> ao aluno:
            e-mail, telefone, endereço, documento ou localização. A voz só é
            usada se a criança tocar no microfone e o aparelho autorizar, do
            jeito explicado acima; o EduPlay não guarda gravação de voz.
          </P>
        </Section>

        {/* Seção 4 — inalterada */}
        <Section titulo="4. Assinatura e per&#237;odo gratuito">
          <P>
            O EduPlay oferece{" "}
            <strong style={{ color: cor.titulo }}>5 dias &#250;teis gratuitos</strong>{" "}
            para que o respons&#225;vel avalie a plataforma antes de
            contratar.
          </P>
          <P>
            Ap&#243;s o per&#237;odo gratuito, o acesso completo requer{" "}
            <strong style={{ color: cor.titulo }}>assinatura mensal ou anual</strong>,
            contratada e gerenciada exclusivamente pelo respons&#225;vel legal.
            &#201; responsabilidade do respons&#225;vel realizar o cancelamento
            antes da renova&#231;&#227;o, caso n&#227;o deseje continuar. O
            EduPlay n&#227;o se responsabiliza por cobran&#231;as decorrentes de
            n&#227;o cancelamento.
          </P>
          <P>
            Pagamentos s&#227;o processados pelo{" "}
            <strong style={{ color: cor.titulo }}>Mercado Pago</strong>, sujeito
            aos termos e pol&#237;tica de privacidade pr&#243;prios. Se o
            cart&#227;o for cadastrado durante o teste gr&#225;tis, o Pix ou
            outro per&#237;odo j&#225; pago, a primeira cobran&#231;a fica
            agendada para o fim desse per&#237;odo. Desativar a conta cancela
            a assinatura no cart&#227;o no Mercado Pago; os dias de Pix
            j&#225; pagos continuam correndo durante a desativa&#231;&#227;o.
          </P>
        </Section>

        {/* Seção 5 — inalterada */}
        <Section
          titulo="5. Prote&#231;&#227;o de Crian&#231;as"
          badge="ECA + Lei 14.811/2024"
        >
          <P>
            O EduPlay opera em conformidade com o{" "}
            <strong style={{ color: cor.titulo }}>ECA (Lei 8.069/1990)</strong>{" "}
            e com a{" "}
            <strong style={{ color: cor.titulo }}>Lei 14.811/2024</strong>, que
            criminalizou o cyberbullying e tornou hediondos crimes digitais
            contra menores.
          </P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>
              Conte&#250;do exclusivamente educacional, sem publicidade
              direcionada a crian&#231;as.
            </Li>
            <Li>
              Sem comunica&#231;&#227;o direta entre usu&#225;rios na
              plataforma.
            </Li>
            <Li>
              Controle parental com senha gerenciada pelo respons&#225;vel.
            </Li>
            <Li>
              Nenhum dado do aluno &#233; compartilhado com terceiros para fins
              comerciais.
            </Li>
          </ul>
        </Section>

        {/* Seção 6 — inalterada */}
        <Section titulo="6. Registros de Acesso" badge="Marco Civil Art. 15">
          <P>
            Em conformidade com o{" "}
            <strong style={{ color: cor.titulo }}>
              Marco Civil da Internet (Lei 12.965/2014)
            </strong>
            , o EduPlay pode manter registros de acesso pelo prazo legal de 6
            meses, exclusivamente para cumprimento de obriga&#231;&#245;es
            legais ou ordens judiciais.
          </P>
        </Section>

        {/* ── SEÇÃO 7 — ATUALIZADA ── */}
        <Section titulo="7. Armazenamento e Seguran&#231;a">
          <P>
            O progresso do aluno &#233; armazenado com seguran&#231;a na{" "}
            <strong style={{ color: cor.titulo }}>
              nuvem (Firebase Firestore)
            </strong>
            , vinculado &#224; conta do respons&#225;vel legal — garantindo que
            o hist&#243;rico escolar seja preservado independentemente do
            dispositivo utilizado. Dados do respons&#225;vel s&#227;o
            armazenados em servidores protegidos. N&#227;o utilizamos
            rastreadores, cookies de publicidade ou ferramentas de perfilamento
            comportamental.
          </P>
          <P>
            Para funcionar, o EduPlay usa estes provedores, cada um recebendo
            só o necessário para a sua parte:{" "}
            <strong style={{ color: cor.titulo }}>Google/Firebase</strong>{" "}
            (login do responsável, banco de dados, arquivos, funções do
            servidor, notificações push, voz gerada por computador para
            ouvir a explicação e vídeos do YouTube exibidos dentro da
            missão);{" "}
            <strong style={{ color: cor.titulo }}>Anthropic</strong>{" "}
            (inteligência artificial que cria missões, avalia a explicação
            escrita ou transcrita, responde ao assistente da missão e à
            Orientação Familiar — recebe o conteúdo da missão/pergunta e,
            na Orientação, a pergunta como você escreveu e um resumo
            agregado de matérias, médias e quantidade de sessões, que não
            inclui o nome da criança);{" "}
            <strong style={{ color: cor.titulo }}>Mercado Pago</strong>{" "}
            (pagamentos Pix e cartão); e, somente se o envio de e-mail
            estiver configurado, um provedor de e-mail para os resumos que
            você ligar. Ao abrir o site, o navegador também busca as fontes
            de letra no Google Fonts. Não vendemos dados nem compartilhamos
            dados do aluno com terceiros para fins comerciais.
          </P>
          <P>
            Neste aparelho, o navegador guarda preferências e o funcionamento
            do site (tema, tamanho da letra, código de acesso da criança,
            filho selecionado e a marca do teste grátis explicada abaixo),
            além da sessão de login do Firebase. Isso fica no aparelho e pode
            ser apagado nas configurações do navegador; apagar pode exigir
            entrar de novo e pode apagar a marca local do teste grátis, mas a
            trava por e-mail no servidor continua valendo.
          </P>
          <P>
            Se, antes do primeiro pagamento aprovado, o responsável
            escolher manter apenas parte dos filhos no plano pago, o
            perfil não mantido é inativado e guardado após a confirmação
            do pagamento: perfil, missões, progresso, foto e código
            continuam armazenados para uma possível reativação futura,
            fora do preço e sem acesso às missões enquanto estiver
            guardado. Isso não é exclusão definitiva. O responsável pode
            pedir acesso, correção ou exclusão dos dados pelos canais
            desta Política.
          </P>
          <P>
            Para que o per&#237;odo gratuito de 5 dias &#250;teis seja usado uma
            &#250;nica vez por fam&#237;lia, mantemos um registro da data em que ele
            come&#231;ou, vinculado ao e-mail do respons&#225;vel (guardado de forma
            codificada) e a uma marca no aparelho: um identificador
            aleat&#243;rio, sem nenhum dado pessoal, guardado no navegador. Essa
            marca serve s&#243; para n&#227;o repetir o per&#237;odo gratuito no mesmo
            aparelho; ela n&#227;o acompanha a navega&#231;&#227;o nem &#233; usada para
            publicidade. Assinar o plano continua poss&#237;vel a qualquer
            momento, com ou sem a marca.
          </P>
        </Section>

        {/* Seção 8 — inalterada */}
        <Section titulo="8. Direitos do Respons&#225;vel Legal">
          <P>Nos termos da LGPD, o respons&#225;vel tem direito a:</P>
          <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
            <Li>Acessar, corrigir ou excluir os dados cadastrados;</Li>
            <Li>
              Revogar o consentimento para tratamento de dados do aluno a
              qualquer momento;
            </Li>
            <Li>
              Pedir o cancelamento da assinatura no painel, em Assinar,
              respondendo às perguntas do pedido (sem fidelidade nem multa);
            </Li>
            <Li>
              Solicitar a exclus&#227;o completa da conta e dados associados.
            </Li>
          </ul>
          <P>
            Solicita&#231;&#245;es:{" "}
            <a
              href="mailto:contato@olloapp.com.br"
              style={{ color: cor.destaque }}
            >
              contato@olloapp.com.br
            </a>{" "}
            &#8212; respondemos em at&#233;{" "}
            <strong style={{ color: cor.titulo }}>15 dias &#250;teis</strong>.
          </P>
        </Section>

        {/* Seção 9 — inalterada */}
        <Section titulo="9. Altera&#231;&#245;es nesta Pol&#237;tica">
          <P>
            Esta pol&#237;tica pode ser atualizada. O respons&#225;vel ser&#225;
            avisado no painel do respons&#225;vel ou nesta p&#225;gina em caso de altera&#231;&#245;es relevantes. A
            data de atualiza&#231;&#227;o ser&#225; sempre indicada no topo
            desta p&#225;gina.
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
            D&#250;vidas?{" "}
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
