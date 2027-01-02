// Conteúdo pronto da demonstração do EduPlay: missões fixas do
// 1º bimestre, escritas à mão para a amostra abrir na hora, sem
// depender de geração externa. São 2 missões por combinação de
// série (6º ao 9º ano) e disciplina, alternadas pelo índice.

export const BIMESTRE_DEMO_FIXO = "1bimestre";

const q = (pergunta, opcoes, correta, explicacao) => ({ pergunta, opcoes, correta, explicacao });
const par = (conceito, explicacao) => ({ conceito, explicacao });
const alt = (texto, correta, comentario) => ({ texto, correta, comentario });
const explique = (pergunta, pontosChave, alternativas) => ({ pergunta, pontosChave, alternativas });

// Monta a missão no formato que a tela da demonstração consome.
// O resumo chega em 3 blocos e é guardado com linha em branco
// entre eles, para a leitura aparecer separada na tela.
const missao = ({ id, titulo, perguntaCentral, tema, resumo, topicos, quiz, comoFazer, pares, explique: exp }) => ({
  id,
  titulo,
  perguntaCentral,
  resumo: resumo.join("\n\n"),
  topicos,
  tema,
  atividades: {
    quiz,
    extra: {
      tipo: "pares",
      instrucao: "Ligue cada conceito à explicação certa",
      comoFazer,
      pares,
    },
    explique: exp,
  },
});

export const DEMO_MISSOES_PRONTAS = {
  "6ano": {
    historia: [
      missao({
        id: "demo-6-historia-pre-historia",
        titulo: "Os primeiros humanos",
        perguntaCentral: "Como viviam os primeiros seres humanos?",
        tema: "Pré-História: origem da humanidade, nômades e domínio do fogo",
        resumo: [
          "A Pré-História é o período mais longo da história humana e vai do surgimento dos primeiros hominídeos até a invenção da escrita. Nossa espécie, o Homo sapiens, surgiu na África há cerca de 300 mil anos. Como não havia escrita, conhecemos esse tempo por vestígios, como ossos, ferramentas de pedra e pinturas em cavernas.",
          "Os primeiros grupos eram nômades: não tinham moradia fixa e se deslocavam em busca de água, plantas e animais. Eles viviam da caça, da pesca e da coleta de frutos, raízes e sementes. As ferramentas de pedra lascada ajudavam a cortar, raspar e caçar.",
          "Dominar o fogo mudou a vida desses grupos. O fogo aquecia, iluminava, afastava animais perigosos e permitia cozinhar alimentos, o que facilitava a digestão. Com o tempo, os humanos também desenvolveram linguagem, roupas e abrigos, vivendo em grupos que cooperavam para sobreviver.",
        ],
        topicos: [
          "Pré-História: período anterior à invenção da escrita",
          "Grupos nômades que viviam de caça, pesca e coleta",
          "Domínio do fogo e suas vantagens para a sobrevivência",
        ],
        quiz: [
          q("O que marca o fim da Pré-História?", ["O domínio do fogo", "A invenção da escrita", "O surgimento do Homo sapiens", "A construção das cidades"], 1, "A Pré-História termina com a invenção da escrita; antes dela, o passado é conhecido por vestígios materiais."),
          q("Por que os primeiros grupos humanos eram nômades?", ["Porque gostavam de viajar", "Porque fugiam das cidades", "Porque buscavam água e alimento", "Porque não sabiam construir nada"], 2, "Sem agricultura nem criação de animais, era preciso se deslocar atrás de água, plantas e caça."),
          q("Qual vantagem o fogo trouxe para os primeiros humanos?", ["Cozinhar alimentos e se aquecer", "Fabricar máquinas de metal", "Escrever nas paredes das cavernas", "Plantar grandes lavouras"], 0, "O fogo servia para cozinhar, aquecer, iluminar e afastar animais perigosos."),
        ],
        comoFazer: "Leia um conceito de cada vez e pergunte: isso é um período, um modo de vida, uma espécie ou uma descoberta? Comece pelo par de que você tem mais certeza e elimine as explicações já usadas.",
        pares: [
          par("Pré-História", "Período anterior à invenção da escrita"),
          par("Nômades", "Grupos sem moradia fixa, em busca de alimento"),
          par("Homo sapiens", "Espécie humana atual, surgida na África"),
          par("Fogo", "Usado para cozinhar, aquecer e se proteger"),
        ],
        explique: explique(
          "Por que os primeiros humanos viviam se deslocando de um lugar para outro?",
          ["Eram nômades, sem moradia fixa", "Dependiam da caça, da pesca e da coleta"],
          [
            alt("Porque ainda não existiam estradas nem mapas para eles seguirem.", false, "A falta de estradas não era o motivo do deslocamento."),
            alt("Porque eram nômades: sem plantar nem criar animais, precisavam buscar água e alimento em novos lugares.", true, "Isso mesmo: o deslocamento era uma estratégia de sobrevivência."),
            alt("Porque as cavernas desabavam sempre depois de alguns dias.", false, "Eles usavam abrigos variados, e esse não era o motivo principal."),
            alt("Porque procuravam cidades onde pudessem trocar mercadorias.", false, "Ainda não existiam cidades nesse período."),
          ],
        ),
      }),
      missao({
        id: "demo-6-historia-pinturas-agricultura",
        titulo: "Pinturas nas cavernas e as primeiras aldeias",
        perguntaCentral: "Como os humanos deixaram registros e passaram a morar em um só lugar?",
        tema: "Pré-História: pinturas rupestres, agricultura e sedentarização",
        resumo: [
          "As pinturas rupestres são desenhos feitos em paredes de rocha e cavernas, com pigmentos naturais como carvão e argila colorida. Elas mostram animais, caçadas e cenas do cotidiano. Para os historiadores, são fontes históricas: vestígios que ajudam a reconstruir como aqueles grupos viviam e pensavam.",
          "Há cerca de 10 mil anos, alguns grupos começaram a plantar sementes e a domesticar animais, como cabras e ovelhas. Essa mudança é chamada de Revolução Agrícola ou Neolítica. Produzir o próprio alimento era mais seguro do que depender apenas da caça e da coleta.",
          "Com a agricultura, as pessoas se tornaram sedentárias: passaram a morar em aldeias fixas, perto das plantações e da água. Quando a produção superava o consumo, sobrava excedente, que podia ser guardado ou trocado. Nas aldeias surgiram também a cerâmica, a tecelagem e novas divisões de tarefas.",
        ],
        topicos: [
          "Pinturas rupestres como fonte histórica do período",
          "Agricultura e domesticação de animais no Neolítico",
          "Sedentarização, aldeias fixas e produção de excedente",
        ],
        quiz: [
          q("Por que as pinturas rupestres são importantes para os historiadores?", ["Porque enfeitam as cavernas", "Porque são fontes sobre a vida da época", "Porque foram feitas com tinta moderna", "Porque mostram cidades antigas"], 1, "Sem escrita, as pinturas são vestígios que revelam cenas e crenças daqueles grupos."),
          q("O que mudou com a Revolução Agrícola?", ["As pessoas passaram a plantar e criar animais", "Os humanos aprenderam a escrever livros", "Surgiram as primeiras máquinas a vapor", "Os grupos voltaram a viver só de caça"], 0, "Plantar e domesticar animais permitiu produzir o próprio alimento."),
          q("O que significa dizer que um grupo se tornou sedentário?", ["Que ele viajava o ano inteiro", "Que ele morava em lugar fixo", "Que ele vivia dentro de cavernas", "Que ele não trabalhava mais"], 1, "Sedentário é quem se fixa em um lugar, como nas primeiras aldeias agrícolas."),
        ],
        comoFazer: "Pense na ordem das mudanças: primeiro os registros nas paredes, depois a produção de alimento e a moradia fixa. Ligue primeiro o conceito que você reconhece com certeza.",
        pares: [
          par("Pinturas rupestres", "Desenhos em rochas feitos com pigmentos naturais"),
          par("Fonte histórica", "Vestígio usado para conhecer o passado"),
          par("Domesticação", "Criar animais adaptados ao convívio humano"),
          par("Excedente", "Produção que sobra além do consumo do grupo"),
        ],
        explique: explique(
          "Como a agricultura mudou o modo de vida dos grupos humanos?",
          ["Passaram a produzir o próprio alimento", "Tornaram-se sedentários, em aldeias fixas"],
          [
            alt("Eles abandonaram as aldeias e voltaram a viver só da caça.", false, "Aconteceu o contrário: eles se fixaram em aldeias."),
            alt("Eles começaram a plantar e criar animais, e por isso puderam morar em aldeias fixas.", true, "Exato: produzir alimento permitiu a sedentarização."),
            alt("Eles passaram a comprar alimentos em mercados de outras aldeias.", false, "Ainda não havia mercados como os de hoje."),
            alt("Eles deixaram de trabalhar porque a comida aparecia sozinha.", false, "A agricultura exigia trabalho constante de plantar e cuidar."),
          ],
        ),
      }),
    ],
    geografia: [
      missao({
        id: "demo-6-geografia-orientacao",
        titulo: "Encontrando o caminho no mapa",
        perguntaCentral: "Como saber onde estamos e para onde ir?",
        tema: "Orientação e localização: pontos cardeais e coordenadas geográficas",
        resumo: [
          "Para se orientar, usamos os pontos cardeais: norte, sul, leste e oeste. O Sol nasce aproximadamente no leste e se põe no oeste; de frente para o leste, o norte fica à esquerda e o sul, à direita. Nos mapas, em geral o norte fica na parte de cima, indicado pela rosa dos ventos.",
          "Entre os pontos cardeais ficam os pontos colaterais: nordeste, sudeste, sudoeste e noroeste. Eles ajudam a indicar direções com mais precisão. Por exemplo, quem sai de São Paulo em direção ao Rio de Janeiro segue, de modo geral, para nordeste.",
          "Para localizar qualquer lugar da Terra, usamos as coordenadas geográficas. A latitude mede a distância até a linha do Equador, para norte ou para sul. A longitude mede a distância até o meridiano de Greenwich, para leste ou para oeste. Juntas, elas formam um endereço único para cada ponto do planeta.",
        ],
        topicos: [
          "Pontos cardeais e colaterais na orientação pelo Sol",
          "Latitude medida a partir da linha do Equador",
          "Longitude medida a partir do meridiano de Greenwich",
        ],
        quiz: [
          q("O Sol nasce aproximadamente em qual direção?", ["Norte", "Sul", "Leste", "Oeste"], 2, "O Sol nasce no leste e se põe no oeste, por causa da rotação da Terra."),
          q("Qual ponto colateral fica entre o norte e o leste?", ["Sudeste", "Nordeste", "Sudoeste", "Noroeste"], 1, "Nordeste é a direção intermediária entre norte e leste."),
          q("A latitude de um lugar é medida a partir de qual linha?", ["Meridiano de Greenwich", "Trópico de Capricórnio", "Linha do Equador", "Círculo Polar Ártico"], 2, "A latitude vai de 0° no Equador até 90° nos polos, para norte ou para sul."),
        ],
        comoFazer: "Imagine a rosa dos ventos: norte em cima, sul embaixo, leste à direita e oeste à esquerda. Depois, separe o que é direção do que é medida de localização.",
        pares: [
          par("Norte", "Ponto cardeal indicado na parte de cima dos mapas"),
          par("Nordeste", "Ponto colateral entre o norte e o leste"),
          par("Latitude", "Distância até a linha do Equador"),
          par("Longitude", "Distância até o meridiano de Greenwich"),
        ],
        explique: explique(
          "Por que latitude e longitude juntas localizam qualquer lugar da Terra?",
          ["Cada uma mede uma distância de referência", "A combinação forma um endereço único"],
          [
            alt("Porque os mapas são desenhados sempre com o norte para cima.", false, "Isso ajuda a ler o mapa, mas não localiza o ponto sozinho."),
            alt("Porque a latitude indica a posição em relação ao Equador e a longitude, em relação a Greenwich; juntas, formam um endereço único.", true, "Perfeito: são duas medidas que se cruzam em um único ponto."),
            alt("Porque todos os lugares ficam sobre a linha do Equador.", false, "A maioria dos lugares está fora da linha do Equador."),
            alt("Porque o Sol nasce no leste em todos os lugares do planeta.", false, "Isso serve para orientação, não para dar coordenadas."),
          ],
        ),
      }),
      missao({
        id: "demo-6-geografia-fusos-escalas",
        titulo: "Que horas são do outro lado do mundo?",
        perguntaCentral: "Por que os horários mudam de um lugar para outro?",
        tema: "Fusos horários e escalas dos mapas",
        resumo: [
          "A Terra gira em torno do próprio eixo e completa uma volta de 360° em cerca de 24 horas. Por isso, cada faixa de 15° de longitude corresponde a aproximadamente 1 hora de diferença. Essas faixas são os fusos horários: enquanto é meio-dia em um lugar, pode ser noite em outro.",
          "Quem viaja para leste adianta o relógio, porque o Sol nasce mais cedo naquela direção. Quem viaja para oeste atrasa o relógio. O Brasil, por ser muito largo no sentido leste-oeste, tem quatro fusos horários oficiais.",
          "Nos mapas, a escala mostra quantas vezes o tamanho real foi reduzido. Na escala 1:100.000, 1 centímetro no mapa representa 100.000 centímetros na realidade, ou seja, 1 quilômetro. Escalas com números menores, como 1:10.000, mostram áreas menores com mais detalhes.",
        ],
        topicos: [
          "Fusos horários ligados à rotação da Terra",
          "Viagem para leste adianta e para oeste atrasa o relógio",
          "Escala como relação entre o mapa e o tamanho real",
        ],
        quiz: [
          q("Cada fuso horário corresponde a quantos graus de longitude?", ["5 graus", "15 graus", "30 graus", "45 graus"], 1, "A Terra gira 360° em 24 horas; 360 dividido por 24 resulta em 15° por hora."),
          q("Ao viajar para leste, o que acontece com o relógio?", ["É adiantado", "É atrasado", "Não muda nunca", "Para de funcionar"], 0, "Para leste o Sol nasce mais cedo, então o horário local é mais adiantado."),
          q("Num mapa de escala 1:100.000, 1 cm representa quanto na realidade?", ["100 metros", "1 quilômetro", "10 quilômetros", "100 quilômetros"], 1, "100.000 centímetros equivalem a 1.000 metros, ou seja, 1 quilômetro."),
        ],
        comoFazer: "Separe os conceitos de tempo dos conceitos de mapa. Para os de tempo, lembre do giro da Terra; para os de mapa, pense na redução do tamanho real.",
        pares: [
          par("Fuso horário", "Faixa da Terra com o mesmo horário oficial"),
          par("Rotação", "Giro da Terra em torno do próprio eixo"),
          par("Escala", "Relação entre o tamanho no mapa e o real"),
          par("Meridiano", "Linha imaginária que liga os dois polos"),
        ],
        explique: explique(
          "Por que não é meio-dia ao mesmo tempo no mundo inteiro?",
          ["A Terra gira e o Sol ilumina só parte dela", "Cada faixa de longitude tem seu horário"],
          [
            alt("Porque cada país escolhe o horário que acha mais bonito.", false, "Os horários seguem a posição do lugar em relação ao Sol."),
            alt("Porque o Sol gira em volta da Terra uma vez por dia.", false, "É a Terra que gira em torno do próprio eixo."),
            alt("Porque a Terra gira: o Sol ilumina apenas uma parte dela, e cada faixa de longitude vive um momento diferente do dia.", true, "Isso mesmo: a rotação cria os fusos horários."),
            alt("Porque os relógios atrasam quando viajam de avião.", false, "O relógio é ajustado ao horário do lugar de destino."),
          ],
        ),
      }),
    ],
    matematica: [
      missao({
        id: "demo-6-matematica-sistema-decimal",
        titulo: "O valor de cada algarismo",
        perguntaCentral: "Por que o mesmo algarismo vale mais em uma posição do que em outra?",
        tema: "Números naturais: sistema de numeração decimal e operações",
        resumo: [
          "Usamos o sistema de numeração decimal, formado por dez algarismos: 0, 1, 2, 3, 4, 5, 6, 7, 8 e 9. Nele, o valor de um algarismo depende da posição que ele ocupa. No número 3.405, o 3 vale 3.000, o 4 vale 400, o 0 vale 0 e o 5 vale 5.",
          "Cada posição vale dez vezes a posição à sua direita: 10 unidades formam 1 dezena, 10 dezenas formam 1 centena e 10 centenas formam 1 milhar. Por isso escrevemos 3.405 como 3.000 + 400 + 0 + 5, que é a decomposição do número.",
          "As operações se relacionam: a subtração desfaz a adição e a divisão desfaz a multiplicação; são operações inversas. Para conferir uma conta, podemos usar a inversa: se 47 + 28 = 75, então 75 − 28 deve dar 47. Em expressões, resolvemos primeiro multiplicações e divisões, depois adições e subtrações.",
        ],
        topicos: [
          "Valor posicional dos algarismos no sistema decimal",
          "Decomposição de um número em ordens e classes",
          "Operações inversas para conferir resultados",
        ],
        quiz: [
          q("No número 5.728, qual é o valor do algarismo 7?", ["7", "70", "700", "7.000"], 2, "O 7 está na casa das centenas, então vale 700."),
          q("Qual é a decomposição correta de 4.036?", ["4.000 + 300 + 6", "4.000 + 30 + 6", "400 + 30 + 6", "4.000 + 36 + 0"], 1, "4.036 = 4.000 + 0 centenas + 30 + 6."),
          q("Para conferir se 96 ÷ 8 = 12 está certo, qual conta usar?", ["12 + 8", "96 − 12", "12 × 8", "96 × 8"], 2, "A multiplicação é a operação inversa da divisão: 12 × 8 = 96."),
        ],
        comoFazer: "Pense no que cada palavra mede: posição, agrupamento de dez em dez ou operação que desfaz outra. Comece pelo conceito que você consegue exemplificar com um número.",
        pares: [
          par("Algarismo", "Símbolo usado para escrever os números"),
          par("Valor posicional", "Valor que depende da posição no número"),
          par("Decomposição", "Escrita do número como soma das ordens"),
          par("Operação inversa", "Operação que desfaz o efeito de outra"),
        ],
        explique: explique(
          "Por que o algarismo 2 vale valores diferentes em 2.345 e em 3.245?",
          ["O valor depende da posição ocupada", "Cada casa vale dez vezes a da direita"],
          [
            alt("Porque o número 2.345 é menor que o número 3.245.", false, "O tamanho do número não explica o valor do algarismo."),
            alt("Porque no sistema decimal o valor do algarismo depende da posição: em 2.345 ele vale 2.000 e em 3.245 vale 200.", true, "Exato: é o valor posicional em ação."),
            alt("Porque algarismos pares valem mais no começo do número.", false, "Não existe essa regra para algarismos pares."),
            alt("Porque a vírgula muda o valor dos algarismos.", false, "Nesses números não há vírgula decimal."),
          ],
        ),
      }),
      missao({
        id: "demo-6-matematica-potencias-raizes",
        titulo: "Potências e raízes quadradas",
        perguntaCentral: "Como escrever multiplicações repetidas de forma curta?",
        tema: "Números naturais: potenciação e radiciação",
        resumo: [
          "A potenciação é uma forma curta de escrever uma multiplicação de fatores iguais. Em 5², o 5 é a base e o 2 é o expoente: ele indica quantas vezes a base se repete. Assim, 5² = 5 × 5 = 25, e 2³ = 2 × 2 × 2 = 8. Cuidado: 5² não é 5 × 2.",
          "Algumas potências têm nomes especiais: expoente 2 é chamado de quadrado e expoente 3, de cubo. Todo número elevado a 1 é ele mesmo, e todo número diferente de zero elevado a 0 resulta em 1, como em 7⁰ = 1.",
          "A raiz quadrada é a operação inversa de elevar ao quadrado. Como 7² = 49, a raiz quadrada de 49 é 7, e escrevemos √49 = 7. Para achar a raiz de um número, procuramos qual número multiplicado por ele mesmo produz aquele resultado, como √81 = 9, pois 9 × 9 = 81.",
        ],
        topicos: [
          "Base e expoente na escrita de uma potência",
          "Quadrado e cubo como potências de expoente 2 e 3",
          "Raiz quadrada como operação inversa do quadrado",
        ],
        quiz: [
          q("Quanto vale 3⁴?", ["12", "64", "81", "27"], 2, "3⁴ = 3 × 3 × 3 × 3 = 81."),
          q("Em 6³, qual número é o expoente?", ["6", "3", "18", "216"], 1, "O expoente é o número pequeno, que indica quantas vezes a base se repete."),
          q("Qual é a raiz quadrada de 64?", ["6", "8", "16", "32"], 1, "8 × 8 = 64, logo √64 = 8."),
        ],
        comoFazer: "Reescreva mentalmente cada potência como multiplicação repetida. Se a palavra falar de desfazer o quadrado, ela se liga à raiz.",
        pares: [
          par("Base", "Fator que se repete na multiplicação"),
          par("Expoente", "Indica quantas vezes a base se repete"),
          par("Quadrado", "Potência com expoente igual a 2"),
          par("Raiz quadrada", "Número que, ao quadrado, dá o valor dado"),
        ],
        explique: explique(
          "Por que 4² é igual a 16, e não a 8?",
          ["O expoente indica repetições da base", "4² significa 4 × 4"],
          [
            alt("Porque 4 + 4 + 4 + 4 também resulta em 16.", false, "A soma repetida dá 16 por coincidência, mas não é o significado da potência."),
            alt("Porque o expoente 2 manda multiplicar a base por ela mesma: 4² = 4 × 4 = 16.", true, "Isso mesmo: potência é multiplicação de fatores iguais."),
            alt("Porque todo número elevado ao quadrado dobra de valor.", false, "Elevar ao quadrado não é dobrar: 5² = 25, e não 10."),
            alt("Porque 4 é um número par e números pares crescem mais.", false, "Ser par não muda a regra da potenciação."),
          ],
        ),
      }),
    ],
    ciencias: [
      missao({
        id: "demo-6-ciencias-sistema-solar",
        titulo: "Nossa vizinhança no espaço",
        perguntaCentral: "O que existe no Sistema Solar além da Terra?",
        tema: "Universo e Terra: Sistema Solar, planetas e satélites",
        resumo: [
          "O Sistema Solar é formado pelo Sol e por tudo o que gira ao redor dele atraído pela gravidade: oito planetas, satélites naturais, asteroides e cometas. O Sol é uma estrela, ou seja, um corpo que produz a própria luz e calor. Os planetas não têm luz própria; eles refletem a luz do Sol.",
          "Na ordem a partir do Sol, os planetas são Mercúrio, Vênus, Terra, Marte, Júpiter, Saturno, Urano e Netuno. Os quatro primeiros são rochosos e menores; os quatro últimos são gigantes gasosos ou de gelo. Júpiter é o maior planeta, e Saturno é conhecido pelos anéis bem visíveis.",
          "Satélites naturais são corpos que giram ao redor de um planeta, como a Lua ao redor da Terra. Já os satélites artificiais são equipamentos construídos por pessoas e colocados em órbita para comunicação, previsão do tempo e observação da Terra.",
        ],
        topicos: [
          "Sol como estrela e centro do Sistema Solar",
          "Ordem e tipos dos oito planetas",
          "Diferença entre satélites naturais e artificiais",
        ],
        quiz: [
          q("Por que o Sol é considerado uma estrela?", ["Porque é o maior planeta", "Porque produz luz e calor próprios", "Porque gira ao redor da Terra", "Porque tem anéis ao redor"], 1, "Estrelas produzem a própria luz; planetas apenas refletem a luz que recebem."),
          q("Qual é a ordem correta dos três primeiros planetas a partir do Sol?", ["Vênus, Terra e Marte", "Mercúrio, Vênus e Terra", "Terra, Marte e Júpiter", "Mercúrio, Terra e Vênus"], 1, "A sequência começa com Mercúrio, depois Vênus e então a Terra."),
          q("A Lua é um exemplo de quê?", ["Satélite artificial", "Planeta gasoso", "Satélite natural", "Estrela pequena"], 2, "A Lua gira ao redor da Terra e não foi construída por pessoas: é um satélite natural."),
        ],
        comoFazer: "Classifique cada conceito: ele produz luz, gira ao redor do Sol ou gira ao redor de um planeta? Essa pergunta separa os quatro pares.",
        pares: [
          par("Estrela", "Corpo que produz a própria luz e calor"),
          par("Planeta", "Corpo que gira ao redor de uma estrela"),
          par("Satélite natural", "Corpo que gira ao redor de um planeta"),
          par("Gravidade", "Força que mantém os corpos em órbita"),
        ],
        explique: explique(
          "Por que os planetas não caem no Sol nem escapam para o espaço?",
          ["A gravidade do Sol os atrai", "O movimento orbital equilibra essa atração"],
          [
            alt("Porque existe uma corda invisível ligando cada planeta ao Sol.", false, "Não há corda: quem atua é a gravidade."),
            alt("Porque a gravidade do Sol atrai os planetas, e o movimento deles ao redor equilibra essa atração, formando a órbita.", true, "Exato: atração e movimento se equilibram na órbita."),
            alt("Porque os planetas não têm massa e por isso flutuam.", false, "Os planetas têm massa e sofrem a atração do Sol."),
            alt("Porque o espaço não tem ar e nada se move sem ar.", false, "Corpos se movem no espaço mesmo sem ar."),
          ],
        ),
      }),
      missao({
        id: "demo-6-ciencias-movimentos-terra",
        titulo: "Dia, noite e as estações do ano",
        perguntaCentral: "Por que temos dia e noite e estações diferentes?",
        tema: "Movimentos da Terra: rotação, translação e estações do ano",
        resumo: [
          "A Terra realiza dois movimentos principais. A rotação é o giro em torno do próprio eixo e dura cerca de 24 horas. É ela que causa o dia e a noite: a parte voltada para o Sol fica iluminada, enquanto a parte oposta fica no escuro.",
          "A translação é o movimento da Terra ao redor do Sol e dura cerca de 365 dias, ou seja, um ano. Durante esse percurso, o eixo da Terra permanece inclinado em relação ao plano da órbita, sempre apontando para a mesma direção.",
          "As estações do ano acontecem por causa dessa inclinação combinada com a translação. Quando o hemisfério sul está mais voltado para o Sol, recebe luz mais direta e vive o verão, enquanto o hemisfério norte vive o inverno. Não é a distância até o Sol que causa as estações.",
        ],
        topicos: [
          "Rotação de 24 horas causando dia e noite",
          "Translação de cerca de 365 dias ao redor do Sol",
          "Inclinação do eixo como causa das estações do ano",
        ],
        quiz: [
          q("Qual movimento da Terra causa o dia e a noite?", ["Translação", "Rotação", "Precessão", "Órbita da Lua"], 1, "O giro em torno do próprio eixo, em cerca de 24 horas, alterna luz e escuridão."),
          q("Quanto tempo dura a translação da Terra?", ["24 horas", "30 dias", "Cerca de 365 dias", "10 anos"], 2, "A volta completa ao redor do Sol leva cerca de um ano."),
          q("O que causa as estações do ano?", ["A distância da Terra ao Sol", "A inclinação do eixo da Terra", "As fases da Lua", "O vento solar"], 1, "Com o eixo inclinado, cada hemisfério recebe luz mais ou menos direta ao longo do ano."),
        ],
        comoFazer: "Associe cada conceito ao seu efeito: giro rápido gera dia e noite; volta ao redor do Sol gera o ano. Depois ligue o que resta.",
        pares: [
          par("Rotação", "Giro da Terra em torno do próprio eixo"),
          par("Translação", "Movimento da Terra ao redor do Sol"),
          par("Eixo inclinado", "Inclinação que produz as estações do ano"),
          par("Hemisfério", "Metade da Terra dividida pela linha do Equador"),
        ],
        explique: explique(
          "Quando é verão no Brasil, por que costuma ser inverno na Europa?",
          ["Os hemisférios recebem luz de forma oposta", "O eixo inclinado volta um hemisfério mais ao Sol"],
          [
            alt("Porque a Europa fica mais longe do Sol que o Brasil o ano todo.", false, "A distância não é a causa das estações."),
            alt("Porque o eixo da Terra é inclinado: quando o hemisfério sul recebe luz mais direta, o norte recebe luz mais inclinada.", true, "Isso mesmo: os hemisférios vivem estações opostas."),
            alt("Porque as nuvens cobrem a Europa durante o verão brasileiro.", false, "Nuvens não definem as estações do ano."),
            alt("Porque a Lua bloqueia o Sol no hemisfério norte.", false, "A Lua não bloqueia o Sol por uma estação inteira."),
          ],
        ),
      }),
    ],
    portugues: [
      missao({
        id: "demo-6-portugues-generos",
        titulo: "Cada texto tem um trabalho",
        perguntaCentral: "Como reconhecer para que um texto foi feito?",
        tema: "Leitura e interpretação: gêneros textuais e inferências",
        resumo: [
          "Gêneros textuais são os tipos de texto que usamos no dia a dia, como notícia, receita, bilhete, conto, poema e anúncio. Cada gênero tem uma finalidade: a notícia informa sobre um fato, a receita ensina um preparo e o anúncio tenta convencer alguém a comprar ou participar de algo.",
          "Reconhecemos um gênero pela finalidade, pela estrutura e pela linguagem. Uma receita, por exemplo, traz ingredientes e modo de preparo, com verbos no imperativo, como misture e leve ao forno. Já um conto apresenta personagens, um conflito e um desfecho.",
          "Nem tudo está escrito de forma direta. Fazer uma inferência é concluir algo que o texto sugere, juntando as pistas dele com o que já sabemos. Se um texto diz que Marina pegou o guarda-chuva e calçou botas, inferimos que provavelmente estava chovendo ou ia chover.",
        ],
        topicos: [
          "Gêneros textuais e a finalidade de cada um",
          "Estrutura e linguagem como pistas do gênero",
          "Inferência a partir de pistas deixadas pelo texto",
        ],
        quiz: [
          q("Qual é a finalidade principal de uma notícia?", ["Ensinar um preparo", "Informar sobre um fato", "Contar uma história inventada", "Vender um produto"], 1, "A notícia informa o leitor sobre acontecimentos reais."),
          q("Um texto com ingredientes e modo de preparo é provavelmente:", ["Um poema", "Um bilhete", "Uma receita", "Uma notícia"], 2, "Ingredientes e modo de preparo são a estrutura típica da receita."),
          q("Fazer uma inferência significa:", ["Copiar uma frase do texto", "Concluir algo a partir das pistas", "Decorar o texto inteiro", "Trocar o título do texto"], 1, "Inferir é deduzir o que o texto sugere sem dizer diretamente."),
        ],
        comoFazer: "Pergunte o que cada conceito nomeia: um tipo de texto, o objetivo dele, a forma como é organizado ou uma conclusão do leitor.",
        pares: [
          par("Gênero textual", "Tipo de texto usado em uma situação social"),
          par("Finalidade", "Objetivo para o qual o texto foi produzido"),
          par("Estrutura", "Forma como as partes do texto se organizam"),
          par("Inferência", "Conclusão tirada das pistas do texto"),
        ],
        explique: explique(
          "Como você descobre a finalidade de um texto que nunca viu antes?",
          ["Observando estrutura e linguagem", "Pensando em quem escreve e para quem"],
          [
            alt("Contando quantas palavras o texto tem no total.", false, "O tamanho não revela a finalidade do texto."),
            alt("Observando a estrutura, a linguagem e a situação em que o texto circula.", true, "Exato: essas pistas mostram o gênero e sua finalidade."),
            alt("Procurando a palavra mais difícil do texto.", false, "Uma palavra isolada não define a finalidade."),
            alt("Lendo apenas a última palavra do texto.", false, "É preciso considerar o texto como um todo."),
          ],
        ),
      }),
      missao({
        id: "demo-6-portugues-vocabulario",
        titulo: "O sentido mora no contexto",
        perguntaCentral: "Como uma mesma palavra pode ter sentidos diferentes?",
        tema: "Leitura e interpretação: vocabulário em contexto",
        resumo: [
          "Muitas palavras têm mais de um sentido, e é o contexto que mostra qual deles está sendo usado. Na frase O banco da praça estava quebrado, banco é um assento. Em Ele guardou o dinheiro no banco, banco é uma instituição financeira. Ler as palavras ao redor resolve a dúvida.",
          "Quando encontramos uma palavra desconhecida, podemos usar pistas do texto: exemplos, explicações logo depois dela ou palavras de sentido parecido, os sinônimos. Sinônimos têm significados semelhantes, como feliz e contente. Antônimos têm sentidos opostos, como rápido e lento.",
          "Também usamos palavras em sentido figurado, diferente do sentido literal. Em Ele tem um coração de pedra, ninguém tem pedra no peito: a expressão significa que a pessoa é fria ou insensível. Perceber o sentido figurado ajuda a entender poemas, músicas e conversas do dia a dia.",
        ],
        topicos: [
          "Contexto decidindo o sentido de palavras com vários significados",
          "Sinônimos e antônimos como pistas de vocabulário",
          "Sentido literal e sentido figurado das expressões",
        ],
        quiz: [
          q("Na frase A manga da camisa rasgou, a palavra manga significa:", ["Uma fruta", "Parte da roupa", "Um tipo de tecido", "Uma árvore"], 1, "O contexto da camisa mostra que manga é a parte da roupa que cobre o braço."),
          q("Qual par de palavras é formado por antônimos?", ["Feliz e contente", "Grande e enorme", "Quente e frio", "Casa e moradia"], 2, "Quente e frio têm sentidos opostos, logo são antônimos."),
          q("Na expressão coração de pedra, o sentido é:", ["Literal", "Figurado", "Científico", "Estrangeiro"], 1, "É figurado: significa pessoa fria ou insensível, não um coração de pedra de verdade."),
        ],
        comoFazer: "Teste cada conceito em uma frase curta inventada por você. Se a frase fizer sentido com aquela explicação, o par está certo.",
        pares: [
          par("Contexto", "Palavras e situação ao redor de um termo"),
          par("Sinônimo", "Palavra com significado parecido com outra"),
          par("Antônimo", "Palavra com significado oposto ao de outra"),
          par("Sentido figurado", "Significado diferente do sentido literal"),
        ],
        explique: explique(
          "O que você faz ao encontrar uma palavra desconhecida em um texto?",
          ["Lê as palavras ao redor em busca de pistas", "Testa um sentido que combine com a frase"],
          [
            alt("Para de ler e abandona o texto na mesma hora.", false, "As pistas do texto geralmente permitem continuar."),
            alt("Escolhe o primeiro sentido que aparece no dicionário, sem olhar a frase.", false, "O sentido certo depende do contexto da frase."),
            alt("Lê as palavras ao redor, procura pistas e testa um sentido que combine com o contexto.", true, "Isso mesmo: o contexto é a primeira ferramenta do leitor."),
            alt("Troca a palavra por outra qualquer e segue a leitura.", false, "Trocar sem critério pode mudar o sentido do texto."),
          ],
        ),
      }),
    ],
  },
  "7ano": {
    historia: [
      missao({
        id: "demo-7-historia-feudalismo",
        titulo: "A vida nos feudos",
        perguntaCentral: "Como era organizada a sociedade medieval europeia?",
        tema: "Idade Média: feudalismo, vida no feudo, servos e senhores",
        resumo: [
          "Na Europa medieval, depois da queda do Império Romano do Ocidente, o poder se fragmentou. Em vez de um governo central forte, surgiram muitos territórios governados por senhores locais. Esse sistema é chamado de feudalismo e predominou entre os séculos IX e XIII.",
          "O feudo era a terra concedida por um senhor mais poderoso a um vassalo, em troca de fidelidade e ajuda militar. Dentro do feudo havia o castelo do senhor, a igreja, as casas dos camponeses e as terras de cultivo. A economia era quase só agrícola e voltada para o consumo local.",
          "A sociedade feudal era dividida em três ordens: os que rezavam (clero), os que lutavam (nobreza) e os que trabalhavam (camponeses). Os servos cultivavam a terra do senhor, pagavam tributos em produtos ou trabalho e não podiam deixar o feudo sem permissão, mas não eram escravizados: tinham casa e um lote para a família.",
        ],
        topicos: [
          "Feudalismo como sistema de poder fragmentado na Europa medieval",
          "Feudo concedido em troca de fidelidade e serviço militar",
          "Três ordens sociais e a condição dos servos",
        ],
        quiz: [
          q("O que era um feudo?", ["Uma cidade comercial", "Uma terra concedida a um vassalo", "Um imposto pago em moedas", "Um exército de cavaleiros"], 1, "O feudo era a terra entregue em troca de fidelidade e ajuda militar."),
          q("Quais eram as três ordens da sociedade feudal?", ["Reis, mercadores e artesãos", "Clero, nobreza e camponeses", "Soldados, juízes e escravos", "Bispos, prefeitos e operários"], 1, "Os que rezavam, os que lutavam e os que trabalhavam formavam as três ordens."),
          q("Como viviam os servos no feudo?", ["Eram donos das terras do senhor", "Cultivavam a terra e pagavam tributos", "Viajavam vendendo mercadorias", "Moravam dentro do castelo"], 1, "Os servos trabalhavam na terra, pagavam tributos e não podiam sair do feudo sem permissão."),
        ],
        comoFazer: "Separe o que é o sistema, o que é a terra, quem manda e quem trabalha. Comece pelo conceito que você consegue situar no mapa do feudo.",
        pares: [
          par("Feudalismo", "Sistema de poder dividido entre senhores locais"),
          par("Vassalo", "Quem recebia terra em troca de fidelidade"),
          par("Servo", "Camponês preso à terra, pagando tributos"),
          par("Clero", "Ordem dos que rezavam na sociedade feudal"),
        ],
        explique: explique(
          "Por que o poder na Europa medieval ficou dividido entre muitos senhores?",
          ["Não havia um governo central forte", "A proteção era buscada junto aos senhores locais"],
          [
            alt("Porque os reis decidiram dividir o reino em partes iguais para todos.", false, "Não houve uma divisão planejada e igualitária."),
            alt("Porque, sem um governo central forte, as pessoas buscavam proteção dos senhores locais, que governavam seus feudos.", true, "Exato: a fragmentação do poder é a marca do feudalismo."),
            alt("Porque as cidades proibiram a existência de reis na Europa.", false, "As cidades eram fracas nesse período."),
            alt("Porque a Igreja distribuiu todas as terras aos camponeses.", false, "As terras ficaram concentradas nas mãos dos senhores."),
          ],
        ),
      }),
      missao({
        id: "demo-7-historia-igreja-cruzadas",
        titulo: "A Igreja e as Cruzadas",
        perguntaCentral: "Qual era o poder da Igreja Católica na Idade Média?",
        tema: "Idade Média: Igreja Católica e Cruzadas",
        resumo: [
          "A Igreja Católica era a instituição mais poderosa da Europa medieval. Ela possuía muitas terras, cobrava o dízimo, uma parte da produção dos fiéis, e influenciava reis e nobres. O papa, chefe da Igreja, podia até excomungar um governante, afastando-o da comunidade cristã.",
          "A Igreja também cuidava da educação e da cultura: os monges copiavam livros à mão nos mosteiros, preservando textos antigos. As catedrais eram centros da vida das cidades, e o calendário, as festas e os costumes eram marcados pela religião.",
          "As Cruzadas foram expedições militares organizadas por cristãos europeus entre os séculos XI e XIII, com o objetivo declarado de retomar Jerusalém, considerada terra santa. Elas envolveram também interesses por terras e comércio, causaram muitas mortes e, ao final, ampliaram o contato entre a Europa e o Oriente.",
        ],
        topicos: [
          "Poder político e econômico da Igreja Católica medieval",
          "Mosteiros e catedrais na preservação da cultura",
          "Cruzadas: objetivos religiosos, interesses e consequências",
        ],
        quiz: [
          q("O que era o dízimo cobrado pela Igreja?", ["Um imposto sobre navios", "Uma parte da produção dos fiéis", "Um pagamento dos reis ao papa", "Uma multa para quem faltava à missa"], 1, "O dízimo era a entrega de parte da produção ou da renda à Igreja."),
          q("Qual era o objetivo declarado das Cruzadas?", ["Descobrir a América", "Retomar Jerusalém para os cristãos", "Construir catedrais na Europa", "Acabar com o feudalismo"], 1, "As Cruzadas buscavam retomar a Terra Santa, especialmente Jerusalém."),
          q("Como os monges ajudaram a preservar a cultura medieval?", ["Imprimindo jornais", "Copiando livros à mão nos mosteiros", "Construindo universidades em cada aldeia", "Traduzindo textos para o rádio"], 1, "Sem imprensa, a cópia manual nos mosteiros manteve muitos textos vivos."),
        ],
        comoFazer: "Pense em quem cobra, quem copia, quem comanda e qual é a expedição. Ligue primeiro o conceito ligado a uma pessoa ou instituição.",
        pares: [
          par("Papa", "Chefe da Igreja Católica na Idade Média"),
          par("Dízimo", "Parte da produção entregue pelos fiéis"),
          par("Mosteiro", "Local onde monges viviam e copiavam livros"),
          par("Cruzadas", "Expedições cristãs para retomar Jerusalém"),
        ],
        explique: explique(
          "Por que a Igreja tinha tanto poder sobre a vida medieval?",
          ["Possuía terras e cobrava o dízimo", "Influenciava governantes, cultura e costumes"],
          [
            alt("Porque ela comandava todos os exércitos dos feudos.", false, "Os exércitos pertenciam aos senhores feudais."),
            alt("Porque unia riqueza, terras e autoridade religiosa, influenciando reis, a educação e os costumes.", true, "Isso mesmo: poder econômico e espiritual ao mesmo tempo."),
            alt("Porque os camponeses votavam nos bispos a cada ano.", false, "Não havia eleições populares para bispos."),
            alt("Porque ela controlava as rotas de navegação para a América.", false, "A América ainda não era conhecida pelos europeus."),
          ],
        ),
      }),
    ],
    geografia: [
      missao({
        id: "demo-7-geografia-america-latina",
        titulo: "Conhecendo a América Latina",
        perguntaCentral: "O que une e o que diferencia os países latino-americanos?",
        tema: "América Latina: localização, países e diversidade cultural",
        resumo: [
          "A América Latina reúne os países americanos colonizados principalmente por Espanha e Portugal, onde predominam línguas derivadas do latim: espanhol, português e, em menor escala, francês. Ela inclui o México, os países da América Central e do Caribe e toda a América do Sul.",
          "É uma região muito diversa. Há países enormes, como o Brasil, e pequenos, como El Salvador. As populações misturam origens indígenas, africanas e europeias, o que aparece nas línguas, nas comidas, nas festas e nas religiões de cada lugar.",
          "Apesar da diversidade, muitos países latino-americanos compartilham desafios parecidos, herdados do período colonial: desigualdade social, concentração de terras e dependência da exportação de produtos primários, como minérios e alimentos. Ao mesmo tempo, possuem grandes riquezas naturais e culturais.",
        ],
        topicos: [
          "América Latina definida pela colonização ibérica e línguas latinas",
          "Diversidade cultural de origem indígena, africana e europeia",
          "Desafios comuns herdados do período colonial",
        ],
        quiz: [
          q("Por que a região é chamada de América Latina?", ["Porque fica ao sul do Equador", "Pelas línguas derivadas do latim", "Porque foi colonizada pela Itália", "Porque todos falam a mesma língua"], 1, "Espanhol, português e francês derivam do latim, língua dos colonizadores ibéricos."),
          q("Quais origens se misturam na formação dos povos latino-americanos?", ["Indígena, africana e europeia", "Asiática, europeia e australiana", "Apenas europeia", "Apenas indígena"], 0, "A mistura dessas três origens marca a cultura da região."),
          q("Qual desafio é comum a muitos países da América Latina?", ["Falta total de recursos naturais", "Desigualdade social herdada da colonização", "Ausência de cidades grandes", "Clima igual em todos os países"], 1, "A concentração de terras e de renda vem desde o período colonial."),
        ],
        comoFazer: "Separe o que define a região, o que forma seu povo e o que é um problema herdado. Comece pelo conceito que explica o nome América Latina.",
        pares: [
          par("Línguas latinas", "Espanhol, português e francês na região"),
          par("Colonização ibérica", "Domínio de Espanha e Portugal na América"),
          par("Diversidade cultural", "Mistura de origens indígenas, africanas e europeias"),
          par("Produtos primários", "Minérios e alimentos exportados sem industrializar"),
        ],
        explique: explique(
          "Por que o Brasil faz parte da América Latina, mesmo falando português?",
          ["Foi colonizado por Portugal, país ibérico", "O português também deriva do latim"],
          [
            alt("Porque o Brasil fica na América do Sul, e só isso define a região.", false, "A localização sozinha não é o critério principal."),
            alt("Porque foi colonizado por Portugal e o português, como o espanhol, deriva do latim.", true, "Exato: o critério é histórico e linguístico."),
            alt("Porque os brasileiros também falam espanhol no dia a dia.", false, "A língua oficial do Brasil é o português."),
            alt("Porque o Brasil foi colonizado pela Espanha junto com os vizinhos.", false, "O Brasil foi colonizado por Portugal."),
          ],
        ),
      }),
      missao({
        id: "demo-7-geografia-relevo-clima-latina",
        titulo: "Montanhas, florestas e desertos",
        perguntaCentral: "Como a natureza da América Latina é tão variada?",
        tema: "América Latina: relevo, clima e paisagens",
        resumo: [
          "O relevo latino-americano é marcado pela Cordilheira dos Andes, a maior cadeia de montanhas das Américas, que atravessa a América do Sul de norte a sul junto ao oceano Pacífico. Nela ficam picos altíssimos, como o Aconcágua, e cidades em grandes altitudes, como La Paz.",
          "A leste dos Andes estão grandes planícies e planaltos, como a Planície Amazônica, cortada pelo rio Amazonas, e o Planalto Brasileiro. A bacia Amazônica abriga a maior floresta tropical do mundo, com clima quente e chuvas abundantes o ano todo.",
          "Os climas variam conforme latitude e altitude. Perto do Equador predomina o clima equatorial, quente e úmido. Em áreas como o deserto do Atacama, no Chile, quase não chove. Nas montanhas altas, mesmo perto do Equador, faz frio, porque a temperatura diminui com a altitude.",
        ],
        topicos: [
          "Cordilheira dos Andes ao longo da costa do Pacífico",
          "Planície Amazônica e a maior floresta tropical do mundo",
          "Climas variados por latitude e altitude",
        ],
        quiz: [
          q("Onde fica a Cordilheira dos Andes?", ["Na costa do Atlântico", "Junto ao oceano Pacífico", "No centro do Brasil", "Na América Central apenas"], 1, "Os Andes acompanham a costa oeste da América do Sul, junto ao Pacífico."),
          q("Qual é a característica do clima equatorial?", ["Frio e seco o ano todo", "Quente e úmido, com muita chuva", "Quatro estações bem marcadas", "Neve durante o inverno"], 1, "Perto do Equador, o calor e as chuvas são constantes."),
          q("Por que faz frio no topo de montanhas próximas ao Equador?", ["Porque a temperatura cai com a altitude", "Porque o Sol não chega às montanhas", "Porque lá chove neve o ano inteiro", "Porque o Equador é uma região fria"], 0, "Quanto maior a altitude, menor a temperatura do ar."),
        ],
        comoFazer: "Localize cada conceito no mapa mental: montanha no oeste, floresta no norte, deserto seco e clima da linha do Equador. Elimine os pares já ligados.",
        pares: [
          par("Andes", "Cordilheira ao longo da costa do Pacífico"),
          par("Bacia Amazônica", "Região do rio Amazonas e da floresta tropical"),
          par("Atacama", "Deserto muito seco localizado no Chile"),
          par("Altitude", "Altura de um lugar em relação ao nível do mar"),
        ],
        explique: explique(
          "Como a América Latina pode ter floresta úmida e deserto ao mesmo tempo?",
          ["A região é extensa, com latitudes diferentes", "Altitude e posição influenciam chuva e temperatura"],
          [
            alt("Porque as estações do ano mudam a floresta em deserto.", false, "Floresta e deserto ocupam lugares diferentes, não estações."),
            alt("Porque é uma região muito extensa: latitude, altitude e posição fazem o clima variar da Amazônia úmida ao Atacama seco.", true, "Isso mesmo: extensão e relevo explicam a variedade."),
            alt("Porque os rios mudam de lugar todos os anos.", false, "Os grandes rios seguem cursos estáveis."),
            alt("Porque metade da região fica em outro planeta.", false, "Toda a região fica na Terra, entre os trópicos e além deles."),
          ],
        ),
      }),
    ],
    matematica: [
      missao({
        id: "demo-7-matematica-racionais",
        titulo: "Frações e decimais no dia a dia",
        perguntaCentral: "Como calcular com partes de um todo?",
        tema: "Números racionais: operações com frações e decimais",
        resumo: [
          "Números racionais são aqueles que podem ser escritos como fração, com numerador e denominador inteiros e denominador diferente de zero. Entram aí as frações, os decimais exatos, como 0,75, e as dízimas periódicas, como 0,333..., que é o mesmo que 1/3.",
          "Para somar ou subtrair frações com denominadores diferentes, primeiro igualamos os denominadores usando frações equivalentes. Por exemplo, 1/2 + 1/3 vira 3/6 + 2/6 = 5/6. Na multiplicação, multiplicamos numerador com numerador e denominador com denominador: 2/3 × 3/4 = 6/12 = 1/2.",
          "Dividir por uma fração é o mesmo que multiplicar pelo inverso dela: 1/2 ÷ 1/4 = 1/2 × 4 = 2, porque cabem dois quartos em um meio. Com decimais, alinhamos a vírgula nas somas e subtrações e contamos as casas decimais na multiplicação.",
        ],
        topicos: [
          "Números racionais escritos como fração ou decimal",
          "Soma de frações com denominadores igualados",
          "Divisão por fração usando o inverso multiplicativo",
        ],
        quiz: [
          q("Quanto vale 1/4 + 1/2?", ["2/6", "3/4", "1/6", "2/4"], 1, "1/2 equivale a 2/4; somando com 1/4, obtemos 3/4."),
          q("Quanto vale 2/5 × 5/3?", ["10/15, que simplifica para 2/3", "7/8", "10/8, que simplifica para 5/4", "2/15"], 0, "Multiplicando numeradores e denominadores: 10/15 = 2/3."),
          q("Qual número é racional?", ["√2", "0,75", "π", "Nenhum decimal é racional"], 1, "0,75 pode ser escrito como 75/100, logo é racional."),
        ],
        comoFazer: "Pense no papel de cada parte da fração e no que a operação faz com as partes. Se a palavra falar de inverter, ela se liga à divisão.",
        pares: [
          par("Numerador", "Indica quantas partes foram tomadas"),
          par("Denominador", "Indica em quantas partes o todo foi dividido"),
          par("Frações equivalentes", "Representam a mesma quantidade, como 1/2 e 2/4"),
          par("Inverso de uma fração", "Troca numerador e denominador de lugar"),
        ],
        explique: explique(
          "Por que não somamos 1/2 + 1/3 como 2/5?",
          ["As partes têm tamanhos diferentes", "É preciso igualar os denominadores antes"],
          [
            alt("Porque frações nunca podem ser somadas.", false, "Frações podem ser somadas, com o cuidado certo."),
            alt("Porque meios e terços são partes de tamanhos diferentes; igualando os denominadores, 1/2 + 1/3 = 3/6 + 2/6 = 5/6.", true, "Exato: só somamos partes do mesmo tamanho."),
            alt("Porque o resultado de uma soma é sempre maior que 1.", false, "5/6 é menor que 1 e é o resultado correto."),
            alt("Porque numeradores só se somam quando são pares.", false, "Não existe essa regra para numeradores."),
          ],
        ),
      }),
      missao({
        id: "demo-7-matematica-notacao-cientifica",
        titulo: "Escrevendo números gigantes",
        perguntaCentral: "Como escrever números muito grandes ou muito pequenos sem se perder nos zeros?",
        tema: "Potências de base 10 e notação científica",
        resumo: [
          "Potências de base 10 são fáceis de calcular: 10¹ = 10, 10² = 100 e 10³ = 1.000. O expoente indica quantos zeros vêm depois do 1. Com expoente negativo, o número fica menor que 1: 10⁻¹ = 0,1 e 10⁻³ = 0,001.",
          "A notação científica usa essas potências para escrever números muito grandes ou muito pequenos. Um número está em notação científica quando é escrito como um valor entre 1 e 10 multiplicado por uma potência de 10. Por exemplo, 45.000 = 4,5 × 10⁴.",
          "Para converter, deslocamos a vírgula até deixar um único algarismo antes dela e contamos as casas deslocadas: esse é o expoente. Se a vírgula anda para a esquerda, o expoente é positivo; para a direita, negativo. Assim, 0,00032 = 3,2 × 10⁻⁴.",
        ],
        topicos: [
          "Potências de base 10 e a contagem de zeros",
          "Notação científica com fator entre 1 e 10",
          "Deslocamento da vírgula definindo o expoente",
        ],
        quiz: [
          q("Como se escreve 7.200 em notação científica?", ["72 × 10²", "7,2 × 10³", "7,2 × 10²", "0,72 × 10⁴"], 1, "Deslocando a vírgula 3 casas para a esquerda: 7,2 × 10³."),
          q("Quanto vale 10⁻²?", ["100", "0,1", "0,01", "−100"], 2, "Expoente negativo indica casas depois da vírgula: 10⁻² = 0,01."),
          q("Qual número está em notação científica?", ["45 × 10³", "0,45 × 10⁵", "4,5 × 10⁴", "4,5 × 5⁴"], 2, "O fator precisa estar entre 1 e 10, multiplicado por potência de 10."),
        ],
        comoFazer: "Conte as casas que a vírgula anda e observe a direção. Número grande pede expoente positivo; número pequeno, expoente negativo.",
        pares: [
          par("Base 10", "Potência usada para contar zeros e casas decimais"),
          par("Expoente positivo", "Indica número maior, com vírgula andando à esquerda"),
          par("Expoente negativo", "Indica número menor que 1, com vírgula à direita"),
          par("Notação científica", "Fator entre 1 e 10 vezes potência de 10"),
        ],
        explique: explique(
          "Por que cientistas usam notação científica?",
          ["Facilita escrever números extremos", "Evita erros na contagem de zeros"],
          [
            alt("Porque ela deixa os números maiores do que realmente são.", false, "O valor continua exatamente o mesmo."),
            alt("Porque resume números muito grandes ou pequenos e evita erros ao contar muitos zeros.", true, "Isso mesmo: é uma escrita curta e segura."),
            alt("Porque só funciona com números de astronomia.", false, "Ela serve para qualquer número muito grande ou pequeno."),
            alt("Porque dispensa o uso de multiplicação nas contas.", false, "A multiplicação continua presente na escrita."),
          ],
        ),
      }),
    ],
    ciencias: [
      missao({
        id: "demo-7-ciencias-origem-vida",
        titulo: "De onde veio a vida?",
        perguntaCentral: "Como os cientistas explicam o surgimento da vida na Terra?",
        tema: "Vida e evolução: teorias da origem da vida",
        resumo: [
          "A Terra se formou há cerca de 4,6 bilhões de anos, e os primeiros seres vivos surgiram nos oceanos primitivos há pelo menos 3,5 bilhões de anos. Naquela época, a atmosfera era muito diferente da atual e ainda não tinha oxigênio livre em grande quantidade.",
          "Uma explicação antiga era a geração espontânea, a ideia de que seres vivos nasciam de matéria sem vida, como larvas surgindo da carne. Experimentos de cientistas como Pasteur, no século XIX, mostraram que microrganismos vêm de outros microrganismos, derrubando essa ideia.",
          "A hipótese mais aceita hoje é a da evolução química: substâncias simples dos oceanos primitivos, com energia de raios, calor e radiação, formaram moléculas orgânicas cada vez mais complexas. Com o tempo, surgiram estruturas capazes de se reproduzir, dando origem às primeiras células.",
        ],
        topicos: [
          "Primeiros seres vivos nos oceanos primitivos",
          "Geração espontânea refutada por experimentos",
          "Evolução química formando moléculas orgânicas",
        ],
        quiz: [
          q("Onde surgiram os primeiros seres vivos, segundo as evidências?", ["Nas florestas", "Nos oceanos primitivos", "Nas montanhas mais altas", "No deserto"], 1, "Os fósseis mais antigos de vida foram encontrados em rochas de antigos oceanos."),
          q("O que os experimentos de Pasteur mostraram?", ["Que a vida nasce da carne podre", "Que microrganismos vêm de outros microrganismos", "Que a Terra tem 6 mil anos", "Que células surgem do nada"], 1, "Pasteur refutou a geração espontânea com experimentos controlados."),
          q("Na hipótese da evolução química, o que formou as primeiras moléculas orgânicas?", ["Substâncias simples com energia do ambiente", "Plantas que faziam fotossíntese", "Animais que respiravam oxigênio", "Máquinas construídas por humanos"], 0, "Raios, calor e radiação forneceram energia para as reações nos oceanos primitivos."),
        ],
        comoFazer: "Separe a ideia antiga, o cientista que a testou, o ambiente primitivo e a hipótese atual. Comece pelo par ligado ao experimento.",
        pares: [
          par("Geração espontânea", "Ideia de que a vida nascia de matéria sem vida"),
          par("Pasteur", "Cientista que refutou a geração espontânea"),
          par("Oceanos primitivos", "Ambiente onde a vida surgiu na Terra"),
          par("Evolução química", "Formação gradual de moléculas orgânicas complexas"),
        ],
        explique: explique(
          "Por que a ciência abandonou a ideia da geração espontânea?",
          ["Experimentos controlados a refutaram", "Microrganismos vêm de outros microrganismos"],
          [
            alt("Porque ela era uma ideia muito antiga e cansativa.", false, "Ideias são abandonadas por evidências, não por idade."),
            alt("Porque experimentos, como os de Pasteur, mostraram que microrganismos surgem de outros microrganismos, e não da matéria sem vida.", true, "Exato: a evidência experimental decidiu a questão."),
            alt("Porque ninguém mais observava larvas na carne.", false, "Larvas continuam aparecendo, vindas de ovos de moscas."),
            alt("Porque a Igreja proibiu essa explicação.", false, "A mudança veio de experimentos científicos."),
          ],
        ),
      }),
      missao({
        id: "demo-7-ciencias-selecao-natural",
        titulo: "Darwin e a seleção natural",
        perguntaCentral: "Como as espécies mudam ao longo do tempo?",
        tema: "Vida e evolução: Darwin e seleção natural",
        resumo: [
          "Charles Darwin, naturalista inglês do século XIX, propôs que as espécies mudam ao longo de muitas gerações. Em sua viagem no navio Beagle, ele observou animais semelhantes, mas com diferenças entre ilhas vizinhas, como os tentilhões das Galápagos, cujos bicos variavam conforme o alimento de cada ilha.",
          "A explicação de Darwin é a seleção natural. Dentro de uma espécie, os indivíduos nascem com variações. Aqueles cujas características ajudam a sobreviver e a se reproduzir no ambiente deixam mais descendentes, e essas características se tornam mais comuns nas gerações seguintes.",
          "É importante entender: a seleção natural não é uma escolha consciente da natureza, nem os indivíduos mudam durante a vida para passar a mudança aos filhos. Quem muda é a população, ao longo de muitas gerações. Fósseis e semelhanças entre espécies são evidências desse processo.",
        ],
        topicos: [
          "Observações de Darwin e os tentilhões das Galápagos",
          "Seleção natural agindo sobre variações dos indivíduos",
          "Mudança da população ao longo de muitas gerações",
        ],
        quiz: [
          q("O que Darwin observou nos tentilhões das Galápagos?", ["Bicos diferentes conforme o alimento", "Todos os bicos exatamente iguais", "Aves que não voavam nem comiam", "Espécies criadas em laboratório"], 0, "Os bicos variavam entre as ilhas, combinando com os alimentos disponíveis."),
          q("Na seleção natural, quais indivíduos deixam mais descendentes?", ["Os maiores em qualquer ambiente", "Os com características vantajosas no ambiente", "Os que nascem primeiro", "Os que mudam o corpo durante a vida"], 1, "Características que ajudam a sobreviver e reproduzir se espalham na população."),
          q("Quem muda ao longo do tempo, na evolução?", ["Cada indivíduo durante a vida", "A população, ao longo de gerações", "Apenas os fósseis", "Nenhuma espécie muda"], 1, "A evolução é a mudança das características da população entre gerações."),
        ],
        comoFazer: "Pense no processo em etapas: variação entre indivíduos, vantagem no ambiente, mais descendentes. Ligue primeiro quem propôs a ideia.",
        pares: [
          par("Darwin", "Naturalista que propôs a seleção natural"),
          par("Variação", "Diferenças entre indivíduos da mesma espécie"),
          par("Seleção natural", "Vantagem de quem sobrevive e se reproduz mais"),
          par("Fóssil", "Resto de ser vivo antigo preservado em rochas"),
        ],
        explique: explique(
          "Por que as girafas de pescoço mais longo se tornaram comuns?",
          ["Alcançavam mais alimento nas árvores", "Deixaram mais descendentes com essa característica"],
          [
            alt("Porque cada girafa esticou o pescoço durante a vida e passou isso aos filhos.", false, "Mudanças do corpo durante a vida não são herdadas assim."),
            alt("Porque girafas com pescoço mais longo alcançavam mais folhas, sobreviviam e deixavam mais descendentes com essa característica.", true, "Isso mesmo: é a seleção natural em ação."),
            alt("Porque as árvores cresceram para acompanhar as girafas.", false, "As árvores não crescem com essa intenção."),
            alt("Porque pescoços curtos foram proibidos pela natureza.", false, "A natureza não proíbe: o ambiente seleciona."),
          ],
        ),
      }),
    ],
    portugues: [
      missao({
        id: "demo-7-portugues-artigo-opiniao",
        titulo: "Defendendo um ponto de vista",
        perguntaCentral: "Como um texto tenta convencer o leitor?",
        tema: "Gêneros argumentativos: artigo de opinião e argumentação",
        resumo: [
          "O artigo de opinião é um texto em que o autor defende um ponto de vista sobre um tema polêmico, como o uso de celular na escola. A ideia principal defendida é a tese. Diferente da notícia, que informa fatos, o artigo de opinião apresenta a posição de quem escreve.",
          "Para sustentar a tese, o autor usa argumentos: razões, exemplos, dados e comparações que mostram por que sua posição faz sentido. Um bom argumento não é só dizer eu acho; é apresentar motivos que o leitor possa avaliar.",
          "A estrutura costuma ter introdução, que apresenta o tema e a tese; desenvolvimento, com os argumentos; e conclusão, que retoma a posição e pode propor uma solução. Palavras como portanto, além disso e por outro lado ligam as ideias e mostram a relação entre elas.",
        ],
        topicos: [
          "Artigo de opinião e a tese defendida pelo autor",
          "Argumentos como razões, exemplos e dados",
          "Estrutura com introdução, desenvolvimento e conclusão",
        ],
        quiz: [
          q("O que é a tese de um artigo de opinião?", ["O título do texto", "A ideia principal defendida", "Um exemplo citado", "A assinatura do autor"], 1, "A tese é o ponto de vista que o autor defende ao longo do texto."),
          q("Qual trecho é um argumento, e não só uma opinião solta?", ["Eu acho celular ótimo.", "Dados mostram que o celular distrai nas aulas.", "Celular é legal demais.", "Todo mundo gosta de celular."], 1, "Dados e razões sustentam a tese; o restante é só gosto pessoal."),
          q("Na estrutura do artigo, onde ficam os argumentos?", ["Na introdução apenas", "No desenvolvimento", "No título", "Na assinatura"], 1, "O desenvolvimento apresenta e sustenta os argumentos."),
        ],
        comoFazer: "Identifique o papel de cada conceito no texto: a ideia defendida, o motivo que a sustenta, a parte final e as palavras que ligam ideias.",
        pares: [
          par("Tese", "Ideia principal defendida pelo autor"),
          par("Argumento", "Razão, exemplo ou dado que sustenta a tese"),
          par("Conclusão", "Parte final que retoma a posição defendida"),
          par("Conectivos", "Palavras que ligam ideias, como portanto"),
        ],
        explique: explique(
          "Qual é a diferença entre dizer eu acho e argumentar?",
          ["Argumentar apresenta razões avaliáveis", "Eu acho expressa só uma preferência"],
          [
            alt("Argumentar é falar mais alto que os outros.", false, "Argumentar tem a ver com razões, não com volume."),
            alt("Argumentar é apresentar razões, exemplos ou dados que sustentam a tese; eu acho sozinho é só uma preferência.", true, "Exato: argumento precisa de sustentação."),
            alt("Não há diferença: toda opinião é um argumento.", false, "Opinião sem razões não convence do mesmo jeito."),
            alt("Argumentar só acontece em textos de jornal.", false, "Argumentamos também em conversas e cartas."),
          ],
        ),
      }),
      missao({
        id: "demo-7-portugues-carta-leitor",
        titulo: "Escrevendo para ser ouvido",
        perguntaCentral: "Como um leitor participa do debate público?",
        tema: "Gêneros argumentativos: carta de leitor",
        resumo: [
          "A carta de leitor é um texto curto enviado a jornais, revistas ou sites para comentar uma notícia, elogiar, criticar ou pedir providências. Quem escreve é um cidadão comum, e o objetivo é participar do debate sobre assuntos de interesse público.",
          "Como o espaço é pequeno, a carta precisa ser direta: apresenta o assunto logo no início, expõe a opinião com argumentos breves e termina com um pedido ou uma proposta. A linguagem costuma ser respeitosa, mesmo quando critica, porque o texto pode ser publicado.",
          "Para argumentar bem na carta, o leitor pode citar fatos da própria experiência, dados conhecidos e consequências do problema. Também é comum responder a outra carta ou a uma reportagem, citando a edição ou a data em que ela saiu.",
        ],
        topicos: [
          "Carta de leitor como participação no debate público",
          "Texto curto, direto e respeitoso para publicação",
          "Argumentos com experiência, dados e consequências",
        ],
        quiz: [
          q("Qual é o objetivo principal de uma carta de leitor?", ["Contar uma história inventada", "Comentar e opinar sobre temas públicos", "Ensinar uma receita", "Anunciar um produto"], 1, "A carta de leitor opina sobre notícias e problemas da comunidade."),
          q("Por que a carta de leitor costuma ser curta e direta?", ["Porque o espaço de publicação é pequeno", "Porque leitores não sabem escrever", "Porque cartas longas são proibidas por lei", "Porque o jornal não lê cartas"], 0, "O espaço reservado aos leitores é limitado, então o texto vai ao ponto."),
          q("Qual elemento fortalece uma carta de leitor?", ["Ameaças ao jornal", "Fatos e consequências do problema", "Muitas exclamações", "Assinatura falsa"], 1, "Fatos e consequências tornam o pedido mais convincente."),
        ],
        comoFazer: "Pense em quem escreve, para onde envia, o que pede e como sustenta o pedido. Comece pelo conceito ligado ao autor da carta.",
        pares: [
          par("Leitor", "Cidadão que escreve comentando uma publicação"),
          par("Debate público", "Discussão de temas de interesse da comunidade"),
          par("Proposta", "Pedido ou solução apresentada no fim da carta"),
          par("Publicação", "Divulgação da carta em jornal, revista ou site"),
        ],
        explique: explique(
          "Por que uma carta de leitor precisa de argumentos, e não só de reclamação?",
          ["Argumentos mostram razões do pedido", "Aumentam a chance de publicação e de resposta"],
          [
            alt("Porque reclamações são proibidas nos jornais.", false, "Reclamar é permitido; argumentar torna o texto mais forte."),
            alt("Porque os argumentos mostram as razões do pedido e aumentam a chance de a carta ser publicada e respondida.", true, "Isso mesmo: razões convencem mais que queixas soltas."),
            alt("Porque toda carta precisa ter exatamente dez linhas.", false, "Não existe uma regra fixa de dez linhas."),
            alt("Porque o editor só lê cartas com desenhos.", false, "O que importa é a clareza e a sustentação do texto."),
          ],
        ),
      }),
    ],
  },
  "8ano": {
    historia: [
      missao({
        id: "demo-8-historia-iluminismo",
        titulo: "As ideias que abalaram os reis",
        perguntaCentral: "Por que pensadores do século XVIII criticavam o poder absoluto?",
        tema: "Iluminismo: razão, direitos e crítica ao absolutismo",
        resumo: [
          "No século XVIII, pensadores europeus defenderam que a sociedade deveria ser guiada pela razão e pela ciência, e não apenas pela tradição ou pela autoridade. Esse movimento ficou conhecido como Iluminismo. Seus defensores criticavam o absolutismo, sistema em que o rei concentrava todos os poderes.",
          "Montesquieu propôs a separação dos poderes em Executivo, Legislativo e Judiciário, para que nenhum governante mandasse sozinho. Rousseau defendeu que o poder vem do povo, por meio de um contrato social. Voltaire criticou a intolerância religiosa e defendeu a liberdade de expressão.",
          "As ideias iluministas valorizavam direitos naturais, como liberdade e igualdade perante a lei, e inspiraram mudanças profundas. Elas influenciaram a independência dos Estados Unidos, em 1776, e a Revolução Francesa, a partir de 1789, espalhando-se depois por muitos países.",
        ],
        topicos: [
          "Iluminismo e a defesa da razão contra o absolutismo",
          "Separação dos poderes e contrato social",
          "Direitos naturais inspirando revoluções",
        ],
        quiz: [
          q("O que os iluministas criticavam no absolutismo?", ["A existência de leis", "A concentração de poder no rei", "O uso da razão", "A liberdade de expressão"], 1, "No absolutismo, o rei concentrava todos os poderes sem limites claros."),
          q("Quem propôs a separação dos poderes em Executivo, Legislativo e Judiciário?", ["Voltaire", "Rousseau", "Montesquieu", "Luís XVI"], 2, "Montesquieu defendeu dividir o poder para evitar abusos."),
          q("Segundo Rousseau, de onde vem o poder de governar?", ["De Deus, dado aos reis", "Do povo, por um contrato social", "Dos exércitos mais fortes", "Das famílias mais ricas"], 1, "Para Rousseau, a autoridade legítima nasce da vontade do povo."),
        ],
        comoFazer: "Associe cada conceito à sua função: quem pensa, qual ideia limita o rei e qual ideia coloca o povo no centro. Elimine os pares certos primeiro.",
        pares: [
          par("Iluminismo", "Movimento que valorizava razão e ciência"),
          par("Absolutismo", "Sistema em que o rei concentrava os poderes"),
          par("Separação dos poderes", "Divisão entre Executivo, Legislativo e Judiciário"),
          par("Contrato social", "Acordo pelo qual o poder vem do povo"),
        ],
        explique: explique(
          "Por que separar os poderes ajuda a evitar abusos de um governante?",
          ["Nenhum poder manda sozinho", "Um poder fiscaliza e limita o outro"],
          [
            alt("Porque três governantes sempre concordam entre si.", false, "Eles podem discordar, e é isso que equilibra o sistema."),
            alt("Porque, dividindo o poder, cada parte fiscaliza e limita a outra, dificultando decisões arbitrárias.", true, "Exato: é o freio mútuo entre os poderes."),
            alt("Porque o rei passa a governar com mais força.", false, "A separação reduz a força de um único governante."),
            alt("Porque as leis deixam de ser necessárias.", false, "As leis continuam essenciais nesse sistema."),
          ],
        ),
      }),
      missao({
        id: "demo-8-historia-revolucoes",
        titulo: "Revoluções que mudaram o mundo",
        perguntaCentral: "Como a França e as fábricas transformaram a sociedade?",
        tema: "Revolução Francesa, Revolução Industrial e direitos humanos",
        resumo: [
          "A Revolução Francesa começou em 1789, quando a população, cansada dos privilégios da nobreza e do clero e dos impostos pesados, exigiu mudanças. Seu lema era liberdade, igualdade e fraternidade. A Declaração dos Direitos do Homem e do Cidadão afirmou que todos nascem livres e iguais em direitos.",
          "Ao mesmo tempo, a Revolução Industrial, iniciada na Inglaterra, trocou o trabalho manual e artesanal pela produção em fábricas com máquinas a vapor. As cidades cresceram rapidamente, e muitos camponeses se mudaram para trabalhar nas indústrias.",
          "As duas revoluções trouxeram avanços e problemas. A Francesa espalhou ideias de cidadania e direitos humanos, mas também viveu períodos de violência. A Industrial aumentou a produção, mas impôs jornadas longas, salários baixos e trabalho infantil, o que levou trabalhadores a se organizarem por direitos.",
        ],
        topicos: [
          "Revolução Francesa e a Declaração dos Direitos do Homem",
          "Revolução Industrial e a produção em fábricas",
          "Avanços e problemas sociais das duas revoluções",
        ],
        quiz: [
          q("Qual era o lema da Revolução Francesa?", ["Ordem e progresso", "Liberdade, igualdade e fraternidade", "Pão e circo", "Deus, pátria e família"], 1, "O lema resumia os ideais revolucionários de 1789."),
          q("O que mudou com a Revolução Industrial?", ["A produção passou para fábricas com máquinas", "As pessoas voltaram ao campo", "O comércio acabou na Europa", "As máquinas foram proibidas"], 0, "Máquinas a vapor e fábricas substituíram grande parte do trabalho manual."),
          q("Qual problema acompanhou o crescimento das fábricas?", ["Jornadas longas e trabalho infantil", "Falta de produtos no mercado", "Salários altos demais", "Cidades vazias"], 0, "As condições de trabalho eram duras e geraram lutas por direitos."),
        ],
        comoFazer: "Separe o que pertence à política e aos direitos do que pertence às fábricas e às máquinas. Comece pelo conceito que você reconhece pelo lema ou pela data.",
        pares: [
          par("Revolução Francesa", "Movimento de 1789 contra privilégios e absolutismo"),
          par("Direitos humanos", "Direitos de todas as pessoas, como liberdade e igualdade"),
          par("Fábrica", "Local de produção com máquinas e muitos operários"),
          par("Máquina a vapor", "Invenção que moveu a Revolução Industrial"),
        ],
        explique: explique(
          "Como as Revoluções Francesa e Industrial mudaram a vida das pessoas comuns?",
          ["Espalharam ideias de cidadania e direitos", "Criaram trabalho fabril, cidades grandes e novos conflitos"],
          [
            alt("Elas devolveram todos os privilégios à nobreza.", false, "A Revolução Francesa combateu os privilégios."),
            alt("A Francesa espalhou ideias de direitos e cidadania; a Industrial levou multidões às fábricas e cidades, com novos problemas e lutas.", true, "Isso mesmo: mudanças políticas e econômicas profundas."),
            alt("Elas acabaram com as cidades e com o comércio.", false, "As cidades cresceram muito nesse período."),
            alt("Nada mudou para as pessoas comuns.", false, "A vida cotidiana foi profundamente transformada."),
          ],
        ),
      }),
    ],
    geografia: [
      missao({
        id: "demo-8-geografia-asia",
        titulo: "O maior continente do planeta",
        perguntaCentral: "Por que a Ásia concentra tanta gente e tanta diversidade?",
        tema: "Ásia: localização, países e diversidade",
        resumo: [
          "A Ásia é o maior continente em área e também o mais populoso: nela vive mais da metade da população mundial. Estende-se do oceano Ártico, ao norte, até o oceano Índico, ao sul, e faz fronteira com a Europa, com a qual forma um mesmo bloco de terras, a Eurásia.",
          "A diversidade asiática é enorme. Há países gigantes em população, como Índia e China, e pequenos Estados, como Singapura. As paisagens vão das florestas tropicais do sudeste aos desertos da Ásia Central e às montanhas do Himalaia, onde fica o monte Everest, o ponto mais alto da Terra.",
          "Também são muitas as culturas e religiões nascidas ou presentes no continente, como hinduísmo, budismo, islamismo e confucionismo. Grandes rios, como o Ganges, o Mekong e o Yangtzé, sustentam agricultura e cidades há milhares de anos.",
        ],
        topicos: [
          "Ásia como maior continente em área e população",
          "Diversidade de paisagens, do Himalaia às florestas tropicais",
          "Culturas, religiões e grandes rios asiáticos",
        ],
        quiz: [
          q("Qual é o continente mais populoso do mundo?", ["África", "Europa", "Ásia", "América"], 2, "Mais da metade da população mundial vive na Ásia."),
          q("Onde fica o monte Everest, ponto mais alto da Terra?", ["Nos Andes", "No Himalaia", "Nos Alpes", "No Kilimanjaro"], 1, "O Everest fica na cordilheira do Himalaia, na Ásia."),
          q("Qual rio asiático é importante para a agricultura e as cidades?", ["Rio Amazonas", "Rio Nilo", "Rio Ganges", "Rio Danúbio"], 2, "O Ganges sustenta milhões de pessoas na Índia e em Bangladesh."),
        ],
        comoFazer: "Localize cada conceito: cordilheira, religião, rio ou bloco de terras. Comece pelo que você consegue apontar no mapa da Ásia.",
        pares: [
          par("Himalaia", "Cordilheira onde fica o monte Everest"),
          par("Eurásia", "Bloco de terras formado por Europa e Ásia"),
          par("Budismo", "Religião nascida na Ásia, ligada a Buda"),
          par("Rio Mekong", "Grande rio do sudeste asiático"),
        ],
        explique: explique(
          "Por que a Ásia é considerada um continente tão diverso?",
          ["É muito extensa, com climas e paisagens variados", "Reúne muitos povos, línguas e religiões"],
          [
            alt("Porque todos os países asiáticos têm a mesma cultura.", false, "As culturas asiáticas são muito diferentes entre si."),
            alt("Porque sua enorme extensão reúne climas, paisagens, povos, línguas e religiões muito diferentes.", true, "Exato: tamanho e história explicam a diversidade."),
            alt("Porque ela fica isolada dos outros continentes.", false, "A Ásia se liga à Europa e interage com o mundo todo."),
            alt("Porque só existem países pequenos no continente.", false, "Há países enormes, como China, Índia e Rússia asiática."),
          ],
        ),
      }),
      missao({
        id: "demo-8-geografia-tigres-china-india",
        titulo: "Os tigres asiáticos e os gigantes",
        perguntaCentral: "Como países asiáticos se tornaram potências econômicas?",
        tema: "Ásia: tigres asiáticos, China e Índia",
        resumo: [
          "Os tigres asiáticos são Coreia do Sul, Taiwan, Hong Kong e Singapura. A partir dos anos 1960, eles cresceram rápido investindo em educação, tecnologia e indústria voltada para exportação, especialmente produtos eletrônicos. O apelido vem da velocidade e da agressividade desse crescimento.",
          "A China tornou-se a segunda maior economia do mundo, com indústria gigantesca e grande participação no comércio global. Ao mesmo tempo, enfrenta desafios como poluição, envelhecimento da população e desigualdade entre regiões costeiras ricas e áreas do interior.",
          "A Índia ultrapassou a China em população e se destaca em tecnologia da informação e serviços, com muitos profissionais de informática. Porém, ainda convive com pobreza, problemas de saneamento e desigualdades sociais profundas, o que mostra que crescimento econômico não resolve tudo sozinho.",
        ],
        topicos: [
          "Tigres asiáticos e o crescimento baseado em exportações",
          "China como potência industrial e seus desafios",
          "Índia populosa, forte em tecnologia e com desigualdades",
        ],
        quiz: [
          q("Quais países formam os tigres asiáticos?", ["China, Índia, Japão e Coreia do Sul", "Coreia do Sul, Taiwan, Hong Kong e Singapura", "Tailândia, Vietnã, Malásia e Indonésia", "Japão, China, Mongólia e Nepal"], 1, "Esses quatro cresceram rapidamente com indústria de exportação."),
          q("Em que a China se destaca na economia mundial?", ["Na indústria e no comércio global", "Apenas na agricultura de subsistência", "Na produção de café", "No turismo espacial"], 0, "A China é uma potência industrial e comercial."),
          q("Qual setor é destaque na economia da Índia?", ["Tecnologia da informação", "Indústria automobilística de luxo", "Extração de petróleo", "Pesca oceânica"], 0, "A Índia é reconhecida por profissionais e empresas de informática."),
        ],
        comoFazer: "Associe cada conceito ao país ou grupo correspondente: crescimento rápido, indústria gigante, população enorme ou produto exportado.",
        pares: [
          par("Tigres asiáticos", "Economias que cresceram rápido exportando tecnologia"),
          par("China", "Segunda maior economia e potência industrial"),
          par("Índia", "País mais populoso, forte em informática"),
          par("Exportação", "Venda de produtos de um país para outros"),
        ],
        explique: explique(
          "O que os tigres asiáticos fizeram para crescer tão rápido?",
          ["Investiram em educação e tecnologia", "Produziram para exportar ao mundo todo"],
          [
            alt("Fecharam as fronteiras e pararam de comerciar.", false, "O crescimento veio justamente do comércio exterior."),
            alt("Investiram em educação, tecnologia e indústria voltada para exportação.", true, "Isso mesmo: qualificação e exportações puxaram o crescimento."),
            alt("Dependeram apenas da venda de produtos agrícolas.", false, "O destaque foi a indústria, sobretudo eletrônica."),
            alt("Reduziram os anos de escola da população.", false, "A educação foi um dos pilares do crescimento."),
          ],
        ),
      }),
    ],
    matematica: [
      missao({
        id: "demo-8-matematica-reais-potencias",
        titulo: "Raízes e potências sem mistério",
        perguntaCentral: "Como calcular com raízes quadradas e potências?",
        tema: "Números reais: raízes quadradas e potências",
        resumo: [
          "Os números reais reúnem racionais e irracionais. Irracionais, como √2 e π, têm infinitas casas decimais sem repetição e não podem ser escritos como fração. A raiz quadrada de um número é o valor que, elevado ao quadrado, reproduz esse número: √36 = 6, porque 6² = 36.",
          "Nem toda raiz é exata. √50 não é um número inteiro, pois 7² = 49 e 8² = 64; logo, √50 está entre 7 e 8, mais perto de 7. Estimar entre quais inteiros uma raiz se encontra ajuda a conferir cálculos e a localizar o número na reta numérica.",
          "Nas potências de mesma base, multiplicar significa somar os expoentes: 2³ × 2² = 2⁵. Dividir significa subtrair: 2⁵ ÷ 2² = 2³. E elevar uma potência a outra potência multiplica os expoentes: (2³)² = 2⁶. Essas regras valem porque a potência é uma multiplicação repetida.",
        ],
        topicos: [
          "Números reais reunindo racionais e irracionais",
          "Estimativa de raízes quadradas não exatas",
          "Regras de multiplicação e divisão de potências de mesma base",
        ],
        quiz: [
          q("Entre quais números inteiros está √30?", ["4 e 5", "5 e 6", "6 e 7", "29 e 31"], 1, "5² = 25 e 6² = 36; como 30 está entre 25 e 36, √30 está entre 5 e 6."),
          q("Quanto vale 3² × 3³?", ["3⁵", "3⁶", "9⁵", "3¹"], 0, "Na multiplicação de mesma base, somam-se os expoentes: 2 + 3 = 5."),
          q("Qual número é irracional?", ["0,5", "√9", "√2", "−3"], 2, "√2 tem infinitas casas decimais sem período e não vira fração."),
        ],
        comoFazer: "Compare quadrados conhecidos para situar a raiz e lembre que potência é multiplicação repetida. Comece pelo conceito que você sabe exemplificar.",
        pares: [
          par("Número irracional", "Decimal infinito sem período, como √2"),
          par("Raiz quadrada", "Valor que, ao quadrado, reproduz o número"),
          par("Mesma base", "Condição para somar expoentes ao multiplicar"),
          par("Reta numérica", "Linha onde cada número real tem um ponto"),
        ],
        explique: explique(
          "Como você sabe que √50 está entre 7 e 8?",
          ["7² = 49 e 8² = 64", "50 está entre 49 e 64"],
          [
            alt("Porque 50 dividido por 7 é aproximadamente 8.", false, "A comparação correta usa os quadrados."),
            alt("Porque 7² = 49 e 8² = 64, e 50 está entre 49 e 64; logo, √50 está entre 7 e 8.", true, "Exato: comparar quadrados situa a raiz."),
            alt("Porque toda raiz fica entre o número e o seu dobro.", false, "Não existe essa regra para raízes."),
            alt("Porque 50 é um número par.", false, "Ser par não determina a posição da raiz."),
          ],
        ),
      }),
      missao({
        id: "demo-8-matematica-produtos-notaveis",
        titulo: "Produtos notáveis",
        perguntaCentral: "Como expandir quadrados de somas e diferenças sem errar?",
        tema: "Números reais: produtos notáveis",
        resumo: [
          "Produtos notáveis são multiplicações que aparecem tanto que vale conhecer o resultado de cor. O quadrado da soma é (a + b)² = a² + 2ab + b². Por exemplo, (x + 3)² = x² + 6x + 9. Repare: não é só x² + 9, porque existe o termo do meio, 2ab.",
          "O quadrado da diferença segue a mesma ideia, com sinal trocado no meio: (a − b)² = a² − 2ab + b². Assim, (x − 5)² = x² − 10x + 25. O último termo continua positivo, porque (−5) × (−5) = +25.",
          "O produto da soma pela diferença é (a + b)(a − b) = a² − b². Por exemplo, (x + 4)(x − 4) = x² − 16. Esses padrões aparecem em áreas de quadrados: um quadrado de lado a + b tem área formada por a², b² e dois retângulos de área ab.",
        ],
        topicos: [
          "Quadrado da soma com o termo do meio 2ab",
          "Quadrado da diferença com sinal negativo no meio",
          "Produto da soma pela diferença resultando em a² − b²",
        ],
        quiz: [
          q("Quanto vale (x + 2)²?", ["x² + 4", "x² + 2x + 4", "x² + 4x + 4", "x² + 4x + 2"], 2, "(x + 2)² = x² + 2·x·2 + 4 = x² + 4x + 4."),
          q("Quanto vale (x − 3)²?", ["x² − 6x + 9", "x² + 6x + 9", "x² − 9", "x² − 3x + 9"], 0, "Quadrado da diferença: x² − 2·x·3 + 9 = x² − 6x + 9."),
          q("Quanto vale (x + 5)(x − 5)?", ["x² + 25", "x² − 10x + 25", "x² − 25", "x² + 10x − 25"], 2, "Produto da soma pela diferença: x² − 5² = x² − 25."),
        ],
        comoFazer: "Observe os sinais dentro dos parênteses: soma com soma, diferença com diferença ou soma com diferença. Cada caso tem um padrão próprio.",
        pares: [
          par("Quadrado da soma", "(a + b)² = a² + 2ab + b²"),
          par("Quadrado da diferença", "(a − b)² = a² − 2ab + b²"),
          par("Soma pela diferença", "(a + b)(a − b) = a² − b²"),
          par("Termo do meio", "O 2ab que muita gente esquece ao expandir"),
        ],
        explique: explique(
          "Por que (x + 3)² não é igual a x² + 9?",
          ["Existe o termo do meio 2ab", "(x + 3)² significa (x + 3)(x + 3)"],
          [
            alt("Porque 3² não é igual a 9.", false, "3² é igual a 9; o erro está em outro lugar."),
            alt("Porque (x + 3)² = (x + 3)(x + 3) = x² + 6x + 9; falta o termo do meio, 6x.", true, "Isso mesmo: o termo 2ab não pode ser esquecido."),
            alt("Porque x não pode ser elevado ao quadrado.", false, "x² é perfeitamente válido."),
            alt("Porque somas nunca podem ser elevadas ao quadrado.", false, "Podem, usando o padrão do quadrado da soma."),
          ],
        ),
      }),
    ],
    ciencias: [
      missao({
        id: "demo-8-ciencias-puberdade",
        titulo: "O corpo em transformação",
        perguntaCentral: "O que acontece com o corpo durante a puberdade?",
        tema: "Reprodução humana: sistema reprodutor e puberdade",
        resumo: [
          "A puberdade é a fase em que o corpo da criança se transforma e amadurece para a vida adulta, geralmente entre os 8 e os 14 anos. Ela é comandada por hormônios, substâncias produzidas por glândulas que viajam pelo sangue e avisam o corpo para mudar.",
          "Nos meninos, os testículos passam a produzir espermatozoides e o hormônio testosterona; a voz engrossa, surgem pelos e o corpo cresce rápido. Nas meninas, os ovários amadurecem óvulos e produzem estrogênio e progesterona; surgem os seios, os pelos e a primeira menstruação, chamada menarca.",
          "A fecundação acontece quando um espermatozoide encontra um óvulo, geralmente nas tubas uterinas, formando uma célula que pode se desenvolver no útero. As mudanças da puberdade variam de pessoa para pessoa: cada corpo tem seu ritmo, e dúvidas podem ser levadas a um profissional de saúde.",
        ],
        topicos: [
          "Puberdade comandada por hormônios",
          "Mudanças no corpo de meninos e meninas",
          "Fecundação como encontro de espermatozoide e óvulo",
        ],
        quiz: [
          q("O que comanda as mudanças da puberdade?", ["Os hormônios", "A alimentação apenas", "O clima da cidade", "Os exercícios físicos"], 0, "Hormônios como testosterona e estrogênio coordenam as mudanças."),
          q("Onde os espermatozoides são produzidos?", ["Nos ovários", "Nos testículos", "No útero", "Nas tubas uterinas"], 1, "Os testículos produzem espermatozoides e testosterona."),
          q("O que é a fecundação?", ["A primeira menstruação", "O encontro do espermatozoide com o óvulo", "O crescimento dos ossos", "A produção de hormônios"], 1, "Na fecundação, espermatozoide e óvulo se unem formando uma nova célula."),
        ],
        comoFazer: "Separe o que é substância, o que é órgão e o que é processo. Comece pelo conceito que você localiza no corpo com certeza.",
        pares: [
          par("Hormônios", "Substâncias que comandam mudanças no corpo"),
          par("Testículos", "Órgãos que produzem espermatozoides"),
          par("Ovários", "Órgãos onde os óvulos amadurecem"),
          par("Menarca", "Nome da primeira menstruação"),
        ],
        explique: explique(
          "Por que adolescentes da mesma idade podem estar em fases diferentes da puberdade?",
          ["Cada corpo tem seu ritmo de maturação", "Hormônios atuam em tempos diferentes"],
          [
            alt("Porque alguns adolescentes comem mais que os outros.", false, "A alimentação influencia a saúde, mas o ritmo é individual."),
            alt("Porque a puberdade é comandada por hormônios e cada corpo amadurece no seu ritmo, dentro de uma faixa normal de idades.", true, "Exato: variação de ritmo é esperada e normal."),
            alt("Porque a puberdade só começa aos 18 anos.", false, "Ela costuma começar bem antes, entre 8 e 14 anos."),
            alt("Porque o clima quente acelera todas as mudanças.", false, "O clima não comanda a puberdade."),
          ],
        ),
      }),
      missao({
        id: "demo-8-ciencias-prevencao-ists",
        titulo: "Prevenção e saúde",
        perguntaCentral: "Como evitar gravidez não planejada e infecções?",
        tema: "Reprodução humana: métodos contraceptivos e ISTs",
        resumo: [
          "Métodos contraceptivos evitam a gravidez. A camisinha, masculina ou feminina, cria uma barreira que impede o encontro do espermatozoide com o óvulo. Pílulas, injeções, implantes e o DIU atuam principalmente impedindo a ovulação ou dificultando a fecundação, e devem ser escolhidos com orientação de um profissional de saúde.",
          "As ISTs são infecções sexualmente transmissíveis, como sífilis, gonorreia, HPV e HIV. Algumas têm cura com medicamentos; outras, como o HIV, têm tratamento que controla o vírus. Muitas ISTs podem não dar sintomas no início, por isso testagem e acompanhamento de saúde são importantes.",
          "Entre os métodos, só a camisinha protege ao mesmo tempo contra gravidez e contra ISTs, porque funciona como barreira física. Pílula e DIU evitam gravidez, mas não protegem contra infecções. Informação correta e conversa com profissionais de saúde fazem parte do cuidado com o próprio corpo.",
        ],
        topicos: [
          "Métodos contraceptivos de barreira e hormonais",
          "ISTs, sintomas nem sempre visíveis e tratamento",
          "Camisinha como proteção dupla contra gravidez e ISTs",
        ],
        quiz: [
          q("Qual método protege contra gravidez e ISTs ao mesmo tempo?", ["Pílula anticoncepcional", "DIU", "Camisinha", "Injeção hormonal"], 2, "A camisinha é barreira física: impede gravidez e reduz o risco de ISTs."),
          q("O que significa a sigla IST?", ["Infecção sexualmente transmissível", "Inflamação simples temporária", "Infecção sem tratamento", "Irritação superficial da pele"], 0, "IST é infecção sexualmente transmissível, como sífilis e HPV."),
          q("Por que a testagem para ISTs é importante?", ["Porque toda IST dá sintomas fortes", "Porque algumas ISTs não dão sintomas no início", "Porque substitui o uso de camisinha", "Porque cura qualquer infecção"], 1, "Sem sintomas, a pessoa pode transmitir sem saber; o teste detecta a infecção."),
        ],
        comoFazer: "Pergunte o que cada conceito faz: impede a gravidez, é uma infecção, detecta o problema ou orienta a escolha. Comece pelo método de barreira.",
        pares: [
          par("Camisinha", "Barreira que protege contra gravidez e ISTs"),
          par("DIU", "Dispositivo colocado no útero para evitar gravidez"),
          par("IST", "Infecção transmitida principalmente por via sexual"),
          par("Testagem", "Exame que detecta infecções mesmo sem sintomas"),
        ],
        explique: explique(
          "Por que pílula e DIU não substituem a camisinha na prevenção de ISTs?",
          ["Eles evitam gravidez, mas não são barreira", "Infecções se transmitem pelo contato sem proteção"],
          [
            alt("Porque pílula e DIU não funcionam para evitar gravidez.", false, "Eles são eficazes contra gravidez quando usados corretamente."),
            alt("Porque eles evitam a gravidez, mas não criam barreira física contra vírus e bactérias transmitidos no contato sexual.", true, "Isso mesmo: só a camisinha faz a proteção dupla."),
            alt("Porque ISTs só acontecem em quem usa pílula.", false, "ISTs podem atingir qualquer pessoa sem proteção de barreira."),
            alt("Porque a camisinha também é um remédio hormonal.", false, "A camisinha é um método de barreira, sem hormônios."),
          ],
        ),
      }),
    ],
    portugues: [
      missao({
        id: "demo-8-portugues-variedades",
        titulo: "Muitos jeitos de falar português",
        perguntaCentral: "Por que o português muda de região para região e de situação para situação?",
        tema: "Variedades linguísticas: dialetos e registros",
        resumo: [
          "A língua portuguesa não é falada do mesmo jeito em todos os lugares. As variedades linguísticas são as diferentes formas de usar a língua conforme a região, a idade, o grupo social e a situação. No Brasil, por exemplo, o mesmo alimento pode ser chamado de mandioca, aipim ou macaxeira, dependendo da região.",
          "Também mudamos o jeito de falar conforme a situação: é o registro. Com amigos, usamos linguagem informal, com gírias e frases curtas. Em uma entrevista de emprego ou em um texto escolar, usamos a variedade padrão, mais formal e cuidada. Saber alternar os registros é uma habilidade importante.",
          "Nenhuma variedade é melhor ou mais correta que outra do ponto de vista linguístico: cada uma funciona na sua comunidade e situação. A variedade padrão é ensinada na escola porque é a usada em documentos, provas e textos oficiais, e dominá-la amplia as oportunidades de participação social.",
        ],
        topicos: [
          "Variedades linguísticas por região, idade e grupo",
          "Registro formal e informal conforme a situação",
          "Variedade padrão e seu papel social",
        ],
        quiz: [
          q("Mandioca, aipim e macaxeira são exemplos de quê?", ["Erros de português", "Variedades regionais da língua", "Palavras estrangeiras", "Gírias de internet"], 1, "São nomes regionais diferentes para o mesmo alimento."),
          q("Quando usamos o registro formal?", ["Numa conversa com amigos próximos", "Numa entrevista de emprego", "Num bilhete para o irmão", "Numa mensagem de brincadeira"], 1, "Situações oficiais pedem linguagem mais formal e cuidada."),
          q("Por que a escola ensina a variedade padrão?", ["Porque as outras variedades são erradas", "Porque ela é usada em textos oficiais e provas", "Porque é a única forma de falar", "Porque as gírias são proibidas"], 1, "Dominar a variedade padrão amplia o acesso a documentos e oportunidades."),
        ],
        comoFazer: "Pense no que cada conceito descreve: o conjunto de formas da língua, o nível de formalidade, a forma oficial ou a fala de uma região.",
        pares: [
          par("Variedade linguística", "Forma de usar a língua conforme região e situação"),
          par("Registro formal", "Linguagem cuidada, usada em situações oficiais"),
          par("Registro informal", "Linguagem descontraída, usada com pessoas próximas"),
          par("Variedade padrão", "Forma da língua usada em textos oficiais e provas"),
        ],
        explique: explique(
          "Por que a mesma pessoa fala diferente com amigos e numa entrevista?",
          ["A situação pede registros diferentes", "Alternar registros é uma habilidade social"],
          [
            alt("Porque ela esquece o português correto com os amigos.", false, "Com amigos, o registro informal é adequado, não um esquecimento."),
            alt("Porque cada situação pede um registro: informal com amigos e formal na entrevista, e saber alternar é uma habilidade.", true, "Exato: adequação à situação é o ponto central."),
            alt("Porque na entrevista é proibido falar português.", false, "Na entrevista fala-se português, em registro formal."),
            alt("Porque amigos só entendem gírias.", false, "Amigos entendem vários registros; o informal é o mais natural ali."),
          ],
        ),
      }),
      missao({
        id: "demo-8-portugues-preconceito-linguistico",
        titulo: "Respeito também se fala",
        perguntaCentral: "Por que rir do jeito de falar de alguém é um problema?",
        tema: "Variedades linguísticas: preconceito linguístico",
        resumo: [
          "Preconceito linguístico é julgar uma pessoa como inferior, ignorante ou incapaz por causa do seu jeito de falar. Isso acontece quando alguém é ridicularizado pelo sotaque, por palavras regionais ou por construções comuns na fala popular, como nóis vai em vez de nós vamos.",
          "A linguística mostra que toda variedade tem regras próprias e consegue comunicar tudo o que seus falantes precisam. O que chamamos de erro muitas vezes é apenas diferença em relação à variedade padrão. A fala popular não é português quebrado: é uma variedade com lógica própria.",
          "Combater o preconceito linguístico não significa abandonar o ensino da variedade padrão. Significa ensinar a forma padrão como uma ferramenta a mais, sem humilhar a fala que o aluno traz de casa. Respeitar as variedades é respeitar as pessoas e suas origens.",
        ],
        topicos: [
          "Preconceito linguístico como julgamento pelo jeito de falar",
          "Variedades populares com regras próprias de funcionamento",
          "Ensino da variedade padrão sem humilhação",
        ],
        quiz: [
          q("O que é preconceito linguístico?", ["Corrigir um texto escolar", "Julgar alguém pelo jeito de falar", "Aprender a variedade padrão", "Usar gírias com amigos"], 1, "É tratar a pessoa como inferior por causa da sua variedade de fala."),
          q("O que a linguística afirma sobre a fala popular?", ["É português quebrado, sem regras", "Tem regras próprias e comunica bem", "Deve ser proibida na escola", "Só serve para brincadeiras"], 1, "Toda variedade tem sistema e lógica próprios."),
          q("Como a escola deve ensinar a variedade padrão?", ["Ridicularizando a fala dos alunos", "Como ferramenta a mais, com respeito", "Proibindo qualquer outra variedade", "Apenas para alunos de certas regiões"], 1, "Ensinar a forma padrão não exige humilhar a fala de origem."),
        ],
        comoFazer: "Separe o julgamento, a forma de falar, a ciência que estuda a língua e a ferramenta ensinada na escola. Comece pelo conceito ligado ao respeito.",
        pares: [
          par("Preconceito linguístico", "Julgar a pessoa pelo seu jeito de falar"),
          par("Sotaque", "Modo de pronunciar típico de uma região"),
          par("Linguística", "Ciência que estuda as línguas e suas variedades"),
          par("Variedade padrão", "Forma ensinada para textos oficiais e provas"),
        ],
        explique: explique(
          "Por que dizer que a fala popular é português errado é um equívoco?",
          ["Ela tem regras próprias de funcionamento", "Diferença em relação ao padrão não é ausência de lógica"],
          [
            alt("Porque ninguém fala de forma popular no Brasil.", false, "Milhões de pessoas usam variedades populares todos os dias."),
            alt("Porque a fala popular segue regras próprias e comunica bem; ser diferente da variedade padrão não significa ser sem lógica.", true, "Isso mesmo: diferença não é deficiência."),
            alt("Porque a variedade padrão não existe.", false, "Ela existe e é ensinada para usos oficiais."),
            alt("Porque erros de escrita são sempre aceitos em provas.", false, "Em provas, espera-se a variedade padrão escrita."),
          ],
        ),
      }),
    ],
  },
  "9ano": {
    historia: [
      missao({
        id: "demo-9-historia-causas-guerra",
        titulo: "A Europa à beira da guerra",
        perguntaCentral: "Por que uma crise nos Bálcãs virou uma guerra mundial?",
        tema: "Primeira Guerra Mundial: causas",
        resumo: [
          "No início do século XX, as potências europeias disputavam colônias, mercados e influência. Essa rivalidade, chamada de imperialismo, vinha acompanhada de uma corrida armamentista: cada país investia pesado em exércitos e marinhas, temendo ficar para trás dos rivais.",
          "A Europa se dividiu em dois blocos de alianças militares. De um lado, a Tríplice Aliança, com Alemanha, Império Austro-Húngaro e Itália. Do outro, a Tríplice Entente, com França, Reino Unido e Rússia. Um conflito entre dois países podia arrastar todos os aliados para a guerra.",
          "O estopim foi o assassinato do arquiduque Francisco Ferdinando, herdeiro do trono austro-húngaro, em Sarajevo, em junho de 1914. A Áustria-Hungria declarou guerra à Sérvia, as alianças foram acionadas e, em poucas semanas, a Europa estava em guerra, que logo envolveria países de outros continentes.",
        ],
        topicos: [
          "Imperialismo e corrida armamentista entre potências",
          "Blocos de alianças militares na Europa",
          "Assassinato em Sarajevo como estopim da guerra",
        ],
        quiz: [
          q("O que foi a corrida armamentista?", ["Uma competição esportiva entre exércitos", "O investimento crescente em armas pelos países", "A disputa por medalhas olímpicas", "A construção de estradas militares"], 1, "As potências aumentavam exércitos e marinhas umas contra as outras."),
          q("Quais países formavam a Tríplice Entente?", ["Alemanha, Itália e Áustria-Hungria", "França, Reino Unido e Rússia", "Espanha, Portugal e Holanda", "Sérvia, Grécia e Romênia"], 1, "França, Reino Unido e Rússia formavam a Tríplice Entente."),
          q("Qual fato deu início à Primeira Guerra Mundial?", ["A invasão da Polônia", "O assassinato do arquiduque em Sarajevo", "O ataque a Pearl Harbor", "A queda do Muro de Berlim"], 1, "O assassinato de Francisco Ferdinando, em 1914, acionou as alianças."),
        ],
        comoFazer: "Ordene as ideias: disputa por colônias, acúmulo de armas, blocos aliados e o fato que acendeu o conflito. Comece pelo estopim.",
        pares: [
          par("Imperialismo", "Disputa das potências por colônias e mercados"),
          par("Corrida armamentista", "Aumento contínuo de exércitos e armas"),
          par("Tríplice Aliança", "Bloco de Alemanha, Áustria-Hungria e Itália"),
          par("Sarajevo", "Cidade onde o arquiduque foi assassinado"),
        ],
        explique: explique(
          "Como o assassinato de uma pessoa levou a uma guerra entre tantos países?",
          ["As alianças militares arrastaram os aliados", "As rivalidades já deixavam a Europa tensa"],
          [
            alt("Porque todos os países queriam vingar o arquiduque.", false, "Os interesses e alianças é que espalharam o conflito."),
            alt("Porque a Europa já estava dividida em alianças rivais; ao declarar guerra à Sérvia, a Áustria-Hungria acionou os blocos e arrastou os aliados.", true, "Exato: o estopim caiu num barril de pólvora de rivalidades."),
            alt("Porque a Sérvia invadiu todos os países europeus.", false, "A Sérvia era um país pequeno, sem essa capacidade."),
            alt("Porque a guerra foi decidida numa votação mundial.", false, "Não houve votação: as declarações de guerra se sucederam."),
          ],
        ),
      }),
      missao({
        id: "demo-9-historia-trincheiras-versalhes",
        titulo: "Trincheiras e um tratado duro",
        perguntaCentral: "Como foi lutar na Primeira Guerra e como ela terminou?",
        tema: "Primeira Guerra Mundial: trincheiras, consequências e Tratado de Versalhes",
        resumo: [
          "Na frente ocidental, a guerra travou nas trincheiras: valas escavadas onde os soldados viviam e lutavam, separados por uma faixa de terra destruída. Metralhadoras, artilharia pesada, tanques e gases venenosos tornaram os ataques mortais, e as frentes avançavam poucos metros por meses.",
          "A guerra envolveu milhões de soldados e também a população civil, com fome, bombardeios e trabalho nas fábricas de armas. Em 1917, a Rússia saiu do conflito após sua revolução, e os Estados Unidos entraram ao lado da Entente, o que pesou para a derrota da Alemanha em 1918.",
          "O Tratado de Versalhes, de 1919, impôs à Alemanha a culpa pela guerra, pesadas indenizações, perda de territórios e limites ao seu exército. Muitos historiadores consideram que a humilhação e a crise que se seguiram ajudaram a criar o clima para a ascensão do nazismo e para a Segunda Guerra Mundial.",
        ],
        topicos: [
          "Guerra de trincheiras e novas armas mortais",
          "Saída da Rússia e entrada dos Estados Unidos em 1917",
          "Tratado de Versalhes e suas imposições à Alemanha",
        ],
        quiz: [
          q("O que caracterizou a guerra de trincheiras?", ["Batalhas rápidas em campo aberto", "Soldados em valas, com frentes quase paradas", "Combates apenas no mar", "Uso exclusivo de cavalos"], 1, "As trincheiras travaram o avanço e prolongaram o sofrimento dos soldados."),
          q("O que aconteceu em 1917 e mudou o rumo da guerra?", ["A Alemanha venceu a França", "A Rússia saiu e os EUA entraram no conflito", "O Brasil declarou guerra à Inglaterra", "As trincheiras foram abandonadas"], 1, "A saída russa e a entrada americana alteraram o equilíbrio de forças."),
          q("O que o Tratado de Versalhes impôs à Alemanha?", ["A culpa pela guerra e pesadas indenizações", "A liderança da Europa", "A devolução de todas as colônias", "O fim de qualquer exército europeu"], 0, "Versalhes culpou a Alemanha e exigiu reparações e perdas territoriais."),
        ],
        comoFazer: "Separe o cenário da luta, a arma nova, o acordo de paz e o país punido. Comece pelo conceito que descreve onde os soldados viviam.",
        pares: [
          par("Trincheiras", "Valas onde os soldados viviam e lutavam"),
          par("Gás venenoso", "Arma química usada nas frentes de batalha"),
          par("Tratado de Versalhes", "Acordo de 1919 que puniu a Alemanha"),
          par("Indenizações", "Pagamentos exigidos como reparação de guerra"),
        ],
        explique: explique(
          "Por que o Tratado de Versalhes é ligado ao início da Segunda Guerra?",
          ["Humilhou e enfraqueceu a Alemanha", "A crise ajudou o nazismo a crescer"],
          [
            alt("Porque ele proibiu a Alemanha de existir como país.", false, "A Alemanha continuou existindo, mas punida e limitada."),
            alt("Porque a culpa, as indenizações e a humilhação alimentaram crise e ressentimento, clima em que o nazismo cresceu.", true, "Isso mesmo: Versalhes plantou sementes do conflito seguinte."),
            alt("Porque ele entregou a França ao domínio alemão.", false, "Aconteceu o contrário: a Alemanha perdeu territórios."),
            alt("Porque os Estados Unidos assinaram o tratado sozinhos.", false, "O tratado foi negociado entre vários países vencedores."),
          ],
        ),
      }),
    ],
    geografia: [
      missao({
        id: "demo-9-geografia-urbanizacao",
        titulo: "Um país de cidades",
        perguntaCentral: "Como o Brasil se tornou um país urbano?",
        tema: "Urbanização brasileira: metrópoles e crescimento das cidades",
        resumo: [
          "Urbanização é o crescimento da população que vive nas cidades em relação à do campo. No Brasil, esse processo acelerou a partir dos anos 1950, com a industrialização: fábricas e serviços atraíram milhões de pessoas, sobretudo para o Sudeste, em busca de emprego e melhores condições de vida.",
          "Hoje, mais de 85% dos brasileiros vivem em áreas urbanas. As maiores cidades formam metrópoles, como São Paulo e Rio de Janeiro, que concentram empregos, universidades, hospitais e também grandes problemas. Ao redor delas crescem municípios ligados no dia a dia, formando regiões metropolitanas.",
          "O crescimento rápido, sem planejamento suficiente, gerou moradias precárias, ocupações em áreas de risco e serviços públicos sobrecarregados. Ao mesmo tempo, as cidades concentram oportunidades de estudo, trabalho e cultura, o que explica por que continuam atraindo população.",
        ],
        topicos: [
          "Urbanização acelerada pela industrialização brasileira",
          "Metrópoles e regiões metropolitanas concentrando população",
          "Crescimento sem planejamento e seus efeitos nas cidades",
        ],
        quiz: [
          q("O que é urbanização?", ["O crescimento da população do campo", "O crescimento da população nas cidades", "A construção de estradas rurais", "A saída das fábricas do país"], 1, "Urbanização é o aumento da parcela da população que vive em cidades."),
          q("O que impulsionou a urbanização brasileira a partir dos anos 1950?", ["A industrialização e os empregos urbanos", "A proibição de morar no campo", "O fim das cidades do interior", "A chegada de imigrantes europeus apenas"], 0, "Fábricas e serviços atraíram multidões para as cidades."),
          q("O que é uma região metropolitana?", ["Uma cidade sem vizinhos", "Conjunto de municípios ligados a uma metrópole", "Uma área rural próxima à capital", "Um bairro planejado"], 1, "Municípios ao redor da metrópole funcionam integrados a ela."),
        ],
        comoFazer: "Distinga o processo, a cidade grande, o conjunto de municípios e o problema do crescimento rápido. Comece pelo conceito que nomeia o processo.",
        pares: [
          par("Urbanização", "Crescimento da população que vive nas cidades"),
          par("Metrópole", "Cidade grande que concentra empregos e serviços"),
          par("Região metropolitana", "Municípios integrados ao redor de uma metrópole"),
          par("Área de risco", "Local sujeito a enchentes ou deslizamentos"),
        ],
        explique: explique(
          "Por que milhões de brasileiros deixaram o campo rumo às cidades?",
          ["Buscavam emprego nas fábricas e serviços", "Procuravam estudo e melhores condições de vida"],
          [
            alt("Porque o campo foi proibido por lei nos anos 1950.", false, "Não houve proibição de morar no campo."),
            alt("Porque a industrialização oferecia empregos e as cidades prometiam estudo, saúde e melhores condições de vida.", true, "Exato: atração econômica e social puxou a migração."),
            alt("Porque as cidades pagavam para cada novo morador.", false, "Não havia esse pagamento aos migrantes."),
            alt("Porque a agricultura acabou no Brasil.", false, "A agricultura continua forte, com menos trabalhadores."),
          ],
        ),
      }),
      missao({
        id: "demo-9-geografia-problemas-urbanos",
        titulo: "Desafios da vida na metrópole",
        perguntaCentral: "Quais problemas as grandes cidades brasileiras enfrentam?",
        tema: "Urbanização brasileira: problemas urbanos e mobilidade",
        resumo: [
          "Nas grandes cidades brasileiras, um dos maiores problemas é a mobilidade: milhões de pessoas passam horas em ônibus, trens e carros para ir ao trabalho ou à escola. Congestionamentos, transporte público lotado e longas distâncias entre moradia e emprego afetam a qualidade de vida, especialmente de quem mora na periferia.",
          "Outro desafio é a moradia. Como o preço dos imóveis nas áreas centrais é alto, muitas famílias vivem em favelas ou loteamentos precários, às vezes em encostas e margens de rios, expostas a enchentes e deslizamentos. Falta de saneamento básico, com esgoto sem tratamento, também adoece a população.",
          "Enfrentar esses problemas pede planejamento: transporte público de qualidade, como metrô e corredores de ônibus; moradia digna perto dos empregos; coleta e tratamento de esgoto; e áreas verdes que reduzam calor e enchentes. São Paulo, maior metrópole do país, convive com todos esses desafios em escala gigante.",
        ],
        topicos: [
          "Mobilidade urbana e longos deslocamentos diários",
          "Moradia precária, áreas de risco e falta de saneamento",
          "Planejamento urbano como resposta aos problemas",
        ],
        quiz: [
          q("O que é mobilidade urbana?", ["A mudança de cidade das famílias", "A facilidade de se deslocar pela cidade", "A construção de prédios altos", "O crescimento da população"], 1, "Mobilidade é a capacidade de circular pela cidade com qualidade."),
          q("Por que muitas famílias moram em áreas de risco?", ["Porque preferem morar perto de rios", "Porque a moradia nas áreas centrais é cara", "Porque o governo obriga", "Porque lá o transporte é melhor"], 1, "O preço alto da moradia empurra famílias para áreas precárias e arriscadas."),
          q("Qual medida melhora a mobilidade nas metrópoles?", ["Ampliar só as vias para carros", "Investir em metrô e corredores de ônibus", "Proibir o transporte público", "Afastar empregos das moradias"], 1, "Transporte público de qualidade move mais gente com menos congestionamento."),
        ],
        comoFazer: "Associe cada conceito ao problema ou à solução: deslocamento, esgoto, moradia precária e organização da cidade. Comece pelo problema do trânsito.",
        pares: [
          par("Mobilidade", "Facilidade de deslocamento dentro da cidade"),
          par("Saneamento básico", "Água tratada, esgoto e coleta de lixo adequados"),
          par("Periferia", "Áreas afastadas do centro, com menos serviços"),
          par("Planejamento urbano", "Organização do crescimento e dos serviços da cidade"),
        ],
        explique: explique(
          "Por que quem mora na periferia costuma gastar mais tempo no transporte?",
          ["Mora longe dos empregos e serviços", "Depende de transporte público demorado"],
          [
            alt("Porque prefere passear de ônibus pela cidade.", false, "O tempo longo é uma imposição, não uma escolha de lazer."),
            alt("Porque a moradia mais barata fica longe dos empregos, e o transporte público nem sempre é rápido e frequente.", true, "Isso mesmo: distância e transporte precário se combinam."),
            alt("Porque na periferia não existem ruas.", false, "Existem ruas, mas o deslocamento até o centro é longo."),
            alt("Porque os empregos ficam todos na periferia.", false, "Os empregos se concentram mais nas áreas centrais."),
          ],
        ),
      }),
    ],
    matematica: [
      missao({
        id: "demo-9-matematica-funcao-afim",
        titulo: "Funções que aparecem na conta",
        perguntaCentral: "Como a matemática descreve valores que dependem de outros?",
        tema: "Funções: definição e função afim",
        resumo: [
          "Uma função relaciona duas grandezas de modo que cada valor de entrada tem um único valor de saída. Por exemplo, numa corrida de aplicativo com tarifa fixa de 5 reais mais 2 reais por quilômetro, o preço depende da distância: escrevemos f(x) = 2x + 5, em que x é a distância em quilômetros.",
          "Essa é uma função afim, da forma f(x) = ax + b. O coeficiente a indica quanto a saída muda a cada unidade de entrada: no exemplo, cada quilômetro a mais aumenta o preço em 2 reais. O coeficiente b é o valor inicial, quando x = 0: os 5 reais da tarifa fixa.",
          "O gráfico de uma função afim é sempre uma reta. Se a é positivo, a reta sobe da esquerda para a direita, pois a função é crescente. Se a é negativo, a reta desce e a função é decrescente. Para f(x) = 2x + 5, quando x = 10, temos f(10) = 25 reais.",
        ],
        topicos: [
          "Função como relação com saída única para cada entrada",
          "Função afim f(x) = ax + b e o papel dos coeficientes",
          "Gráfico em reta e funções crescente e decrescente",
        ],
        quiz: [
          q("Na função f(x) = 3x + 4, quanto vale f(2)?", ["9", "10", "14", "24"], 1, "f(2) = 3 × 2 + 4 = 10."),
          q("Em f(x) = ax + b, o que o coeficiente b representa?", ["A inclinação da reta", "O valor inicial, quando x = 0", "O maior valor da função", "O número de raízes"], 1, "Quando x = 0, f(0) = b: é o ponto onde a reta cruza o eixo y."),
          q("Quando uma função afim é decrescente?", ["Quando a é positivo", "Quando a é negativo", "Quando b é zero", "Quando b é positivo"], 1, "Com a negativo, a saída diminui conforme x aumenta."),
        ],
        comoFazer: "Pense no exemplo da corrida: o que é a entrada, o que é a saída, o que é o valor fixo e o que muda por unidade. Ligue nessa ordem.",
        pares: [
          par("Função", "Relação em que cada entrada tem uma única saída"),
          par("Coeficiente a", "Quanto a saída muda por unidade de entrada"),
          par("Coeficiente b", "Valor inicial da função, quando x é zero"),
          par("Função crescente", "Aquela em que a saída aumenta com a entrada"),
        ],
        explique: explique(
          "Num plano de celular de 30 reais fixos mais 1 real por giga extra, qual é a função do custo?",
          ["f(x) = x + 30, com x em gigas extras", "O valor fixo é o coeficiente b"],
          [
            alt("f(x) = 30x + 1, porque o fixo multiplica os gigas.", false, "O valor fixo entra somando, não multiplicando."),
            alt("f(x) = x + 30: cada giga extra soma 1 real aos 30 reais fixos.", true, "Exato: a = 1 por giga e b = 30 de valor inicial."),
            alt("f(x) = 31, porque o custo nunca muda.", false, "O custo muda conforme os gigas extras usados."),
            alt("Não é possível escrever esse custo como função.", false, "É uma função afim clássica do dia a dia."),
          ],
        ),
      }),
      missao({
        id: "demo-9-matematica-funcao-quadratica",
        titulo: "A curva da parábola",
        perguntaCentral: "Como descrever trajetórias e áreas que crescem ao quadrado?",
        tema: "Funções: função quadrática e gráficos",
        resumo: [
          "A função quadrática tem a forma f(x) = ax² + bx + c, com a diferente de zero. Ela aparece, por exemplo, na área de um quadrado de lado x, que é x², e na trajetória de uma bola lançada para cima, que sobe, atinge um ponto máximo e depois desce.",
          "O gráfico de uma função quadrática é uma curva chamada parábola. Se a é positivo, a parábola tem a abertura para cima e possui um ponto mínimo. Se a é negativo, a abertura é para baixo e existe um ponto máximo. Esse ponto extremo é o vértice da parábola.",
          "As raízes da função são os valores de x em que f(x) = 0, ou seja, onde a parábola cruza o eixo x. Em f(x) = x² − 4, as raízes são x = 2 e x = −2, porque 2² − 4 = 0 e (−2)² − 4 = 0. Uma parábola pode cruzar o eixo x em dois pontos, tocar em um só ou não cruzar.",
        ],
        topicos: [
          "Função quadrática na forma f(x) = ax² + bx + c",
          "Parábola, abertura e vértice como ponto extremo",
          "Raízes como pontos em que a função vale zero",
        ],
        quiz: [
          q("Qual função é quadrática?", ["f(x) = 2x + 1", "f(x) = x² − 3x", "f(x) = 5", "f(x) = 1/x"], 1, "A presença do termo x² caracteriza a função quadrática."),
          q("Se a é negativo numa função quadrática, a parábola:", ["Abre para cima", "Abre para baixo", "Vira uma reta", "Desaparece do gráfico"], 1, "Com a negativo, a abertura é para baixo e há um ponto máximo."),
          q("Quais são as raízes de f(x) = x² − 9?", ["3 e −3", "9 e −9", "Apenas 3", "Apenas 9"], 0, "x² = 9 tem duas soluções: x = 3 e x = −3."),
        ],
        comoFazer: "Imagine o desenho da curva: o nome dela, o ponto mais alto ou mais baixo, onde ela cruza o eixo e o termo que a caracteriza.",
        pares: [
          par("Parábola", "Curva que é o gráfico da função quadrática"),
          par("Vértice", "Ponto máximo ou mínimo da parábola"),
          par("Raízes", "Valores de x em que a função vale zero"),
          par("Coeficiente a", "Define se a parábola abre para cima ou para baixo"),
        ],
        explique: explique(
          "Por que a trajetória de uma bola lançada para cima lembra uma parábola?",
          ["Ela sobe, atinge um máximo e desce", "A altura varia com o quadrado do tempo"],
          [
            alt("Porque a bola gira e desenha um círculo no ar.", false, "A trajetória não é um círculo."),
            alt("Porque a altura aumenta até um ponto máximo e depois diminui, comportamento descrito por uma função quadrática.", true, "Isso mesmo: subir, atingir o vértice e descer é o desenho da parábola."),
            alt("Porque a bola sobe em linha reta até cair.", false, "O movimento forma uma curva, não retas."),
            alt("Porque o vento sempre empurra a bola para baixo.", false, "Quem puxa a bola de volta é a gravidade."),
          ],
        ),
      }),
    ],
    ciencias: [
      missao({
        id: "demo-9-ciencias-atomos-tabela",
        titulo: "Dentro da matéria",
        perguntaCentral: "Do que tudo ao nosso redor é feito?",
        tema: "Química: átomos e tabela periódica",
        resumo: [
          "Toda matéria é formada por átomos, partículas tão pequenas que não vemos nem com microscópios comuns. Cada átomo tem um núcleo, com prótons de carga positiva e nêutrons sem carga, e elétrons de carga negativa girando ao redor do núcleo. Num átomo neutro, o número de prótons é igual ao de elétrons.",
          "O que define um elemento químico é o número de prótons do átomo, chamado número atômico. O hidrogênio tem 1 próton, o carbono tem 6 e o oxigênio tem 8. Átomos do mesmo elemento podem ter números diferentes de nêutrons: são os isótopos.",
          "A tabela periódica organiza os elementos em ordem crescente de número atômico e agrupa em colunas os que têm propriedades parecidas, como os metais e os gases nobres. Cada quadrinho traz o símbolo do elemento, como H para hidrogênio, O para oxigênio e Fe para ferro.",
        ],
        topicos: [
          "Estrutura do átomo: núcleo, prótons, nêutrons e elétrons",
          "Número atômico definindo o elemento químico",
          "Tabela periódica organizada por número atômico e propriedades",
        ],
        quiz: [
          q("O que define um elemento químico?", ["O número de nêutrons", "O número de prótons", "O número de elétrons livres", "O tamanho do átomo"], 1, "O número de prótons, ou número atômico, identifica o elemento."),
          q("Onde ficam os elétrons no átomo?", ["No núcleo", "Ao redor do núcleo", "Dentro dos prótons", "Fora do átomo sempre"], 1, "Os elétrons se movimentam ao redor do núcleo."),
          q("Qual é o símbolo do ferro na tabela periódica?", ["F", "Fe", "Fr", "Fo"], 1, "Fe vem do nome latino do ferro, ferrum."),
        ],
        comoFazer: "Localize cada parte do átomo: o centro, a carga positiva, a carga negativa e a partícula sem carga. Comece pelo núcleo.",
        pares: [
          par("Próton", "Partícula do núcleo com carga positiva"),
          par("Nêutron", "Partícula do núcleo sem carga elétrica"),
          par("Elétron", "Partícula de carga negativa ao redor do núcleo"),
          par("Número atômico", "Quantidade de prótons que define o elemento"),
        ],
        explique: explique(
          "Por que dois átomos com o mesmo número de prótons são do mesmo elemento?",
          ["O número de prótons define o elemento", "Nêutrons diferentes geram apenas isótopos"],
          [
            alt("Porque átomos iguais têm sempre o mesmo tamanho.", false, "O tamanho pode variar; o que define é o número de prótons."),
            alt("Porque o elemento é definido pelo número de prótons; mudar os nêutrons cria isótopos do mesmo elemento.", true, "Exato: prótons definem o elemento, nêutrons definem o isótopo."),
            alt("Porque elétrons nunca mudam de quantidade.", false, "Átomos podem ganhar ou perder elétrons e virar íons."),
            alt("Porque a tabela periódica proíbe elementos repetidos.", false, "A tabela apenas organiza os elementos existentes."),
          ],
        ),
      }),
      missao({
        id: "demo-9-ciencias-ligacoes-reacoes",
        titulo: "Átomos que se unem e se transformam",
        perguntaCentral: "Como se formam as substâncias e o que acontece numa reação química?",
        tema: "Química: ligações químicas e reações",
        resumo: [
          "Átomos se unem por ligações químicas para formar substâncias. Na ligação iônica, um átomo perde elétrons e outro ganha, formando íons de cargas opostas que se atraem, como no sal de cozinha, o cloreto de sódio. Na ligação covalente, os átomos compartilham elétrons, como na molécula de água, H₂O.",
          "Uma reação química transforma substâncias iniciais, os reagentes, em novas substâncias, os produtos. Na queima do gás de cozinha, metano e oxigênio reagem formando gás carbônico e água, liberando energia. Sinais de reação incluem mudança de cor, liberação de gás, formação de sólido e variação de temperatura.",
          "Numa reação, os átomos não somem nem aparecem do nada: eles apenas se rearranjam. Por isso a massa total dos reagentes é igual à massa total dos produtos, como mostrou Lavoisier. Equilibrar uma equação química é garantir o mesmo número de cada átomo dos dois lados.",
        ],
        topicos: [
          "Ligações iônica e covalente formando substâncias",
          "Reagentes e produtos numa reação química",
          "Conservação da massa e equilíbrio das equações",
        ],
        quiz: [
          q("Na ligação covalente, o que acontece com os elétrons?", ["São compartilhados entre átomos", "São destruídos", "Passam todos para um átomo só", "Viram prótons"], 0, "Compartilhar elétrons é a marca da ligação covalente, como na água."),
          q("Numa reação química, as substâncias iniciais são chamadas de:", ["Produtos", "Reagentes", "Catalisadores", "Íons"], 1, "Reagentes são as substâncias que participam do início da reação."),
          q("O que afirma a lei da conservação da massa?", ["A massa some durante a reação", "A massa dos reagentes iguala a dos produtos", "Produtos pesam sempre mais", "Só gases conservam a massa"], 1, "Os átomos se rearranjam sem sumir, então a massa total se mantém."),
        ],
        comoFazer: "Pergunte o que cada conceito faz com os elétrons ou com as substâncias: perder e ganhar, compartilhar, começar a reação ou resultar dela.",
        pares: [
          par("Ligação iônica", "Transferência de elétrons formando íons opostos"),
          par("Ligação covalente", "Compartilhamento de elétrons entre átomos"),
          par("Reagentes", "Substâncias iniciais de uma reação química"),
          par("Produtos", "Novas substâncias formadas na reação"),
        ],
        explique: explique(
          "Por que uma vela acesa não faz a matéria desaparecer?",
          ["Os átomos se rearranjam em novas substâncias", "A massa total se conserva na reação"],
          [
            alt("Porque a cera derretida volta a endurecer depois.", false, "A queima é uma reação, não só derretimento."),
            alt("Porque a queima transforma cera e oxigênio em gás carbônico e água; os átomos se rearranjam e a massa total se conserva.", true, "Isso mesmo: nada some, tudo se transforma."),
            alt("Porque o fogo não é uma reação química.", false, "A combustão é uma reação química clássica."),
            alt("Porque a fumaça pesa o mesmo que a vela inteira.", false, "É preciso contar também o oxigênio que participou da reação."),
          ],
        ),
      }),
    ],
    portugues: [
      missao({
        id: "demo-9-portugues-redacao-enem",
        titulo: "A redação que vale mil",
        perguntaCentral: "Como se estrutura a redação do ENEM?",
        tema: "Redação: estrutura e competências do ENEM",
        resumo: [
          "A redação do ENEM é um texto dissertativo-argumentativo: o candidato defende um ponto de vista sobre um tema social, com argumentos organizados, e apresenta uma proposta de intervenção para o problema. O texto tem no máximo 30 linhas e deve ser escrito na variedade padrão da língua.",
          "A estrutura clássica tem introdução, com a tese; desenvolvimento, geralmente em dois parágrafos de argumentação; e conclusão, com a proposta de intervenção. A proposta precisa indicar agente, ação, meio, finalidade e um detalhamento: quem faz, o que faz, como faz, para quê e um detalhe a mais.",
          "A correção avalia cinco competências: domínio da escrita formal, compreensão do tema e estrutura do texto, seleção e organização dos argumentos, uso dos mecanismos de coesão e a proposta de intervenção respeitando os direitos humanos. Fugir do tema ou escrever outro gênero zera a redação.",
        ],
        topicos: [
          "Texto dissertativo-argumentativo com tese e proposta",
          "Proposta de intervenção com agente, ação, meio e finalidade",
          "Cinco competências avaliadas na correção",
        ],
        quiz: [
          q("Qual é o gênero da redação do ENEM?", ["Narrativo", "Dissertativo-argumentativo", "Poético", "Jornalístico"], 1, "O candidato defende uma tese e propõe intervenção para o problema."),
          q("O que a proposta de intervenção precisa indicar?", ["Apenas um desejo genérico", "Agente, ação, meio, finalidade e detalhamento", "Um poema sobre o tema", "A opinião de um famoso"], 1, "Esses cinco elementos tornam a proposta completa e avaliável."),
          q("O que acontece se o candidato fugir totalmente do tema?", ["Perde apenas alguns pontos", "A redação recebe nota zero", "Ganha uma segunda chance no mesmo dia", "A nota é dobrada"], 1, "Fuga ao tema é um dos critérios de nota zero."),
        ],
        comoFazer: "Pense nas partes da redação em ordem: a ideia defendida, os motivos, a solução proposta e a forma cuidada de escrever.",
        pares: [
          par("Tese", "Ponto de vista defendido na introdução"),
          par("Argumentação", "Razões e exemplos que sustentam a tese"),
          par("Proposta de intervenção", "Solução detalhada para o problema do tema"),
          par("Coesão", "Ligação entre ideias por conectivos e retomadas"),
        ],
        explique: explique(
          "Por que a proposta de intervenção precisa de agente, ação, meio e finalidade?",
          ["Mostra uma solução concreta e viável", "Atende à competência avaliada na correção"],
          [
            alt("Para deixar o texto mais longo e encher as 30 linhas.", false, "O objetivo é concretude, não enchimento."),
            alt("Porque assim a solução fica concreta: sabe-se quem faz, o que faz, como e para quê, como pede a competência de intervenção.", true, "Exato: proposta completa é proposta avaliável."),
            alt("Porque o ENEM proíbe propostas simples.", false, "Propostas simples podem funcionar, se forem detalhadas."),
            alt("Para repetir a tese com outras palavras.", false, "A proposta apresenta uma solução, não uma repetição."),
          ],
        ),
      }),
      missao({
        id: "demo-9-portugues-repertorio",
        titulo: "Repertório que fortalece o texto",
        perguntaCentral: "Como usar conhecimentos de outras áreas na redação?",
        tema: "Redação: repertório sociocultural e argumentação",
        resumo: [
          "Repertório sociocultural é o conjunto de conhecimentos que o candidato traz de outras áreas para sustentar a argumentação: fatos históricos, dados, leis, obras de arte, conceitos de filosofia ou sociologia. No ENEM, repertório produtivo é aquele ligado ao tema e usado para fortalecer um argumento, não apenas citado solto.",
          "Um bom repertório precisa ser pertinente, ou seja, ter relação clara com o assunto. Ao escrever sobre educação, citar a Constituição, que garante educação como direito de todos, reforça a tese. Já citar uma frase famosa sem conexão com o tema não ajuda e pode parecer enfeite.",
          "Para usar bem o repertório, o candidato apresenta a referência, explica a ligação com o problema e tira uma conclusão dela. Também é importante variar as fontes ao longo do texto e evitar dados inventados: números falsos ou citações erradas enfraquecem a credibilidade da redação.",
        ],
        topicos: [
          "Repertório sociocultural como apoio à argumentação",
          "Pertinência da referência em relação ao tema",
          "Uso produtivo: apresentar, relacionar e concluir",
        ],
        quiz: [
          q("O que é repertório sociocultural produtivo?", ["Citação famosa sem relação com o tema", "Conhecimento ligado ao tema que sustenta o argumento", "Lista de dados inventados", "Repetição da tese em outras palavras"], 1, "Produtivo é o repertório pertinente e conectado à argumentação."),
          q("Ao citar a Constituição num texto sobre educação, o candidato deve:", ["Apenas mencionar o nome da lei", "Explicar a ligação da lei com o problema", "Copiar vários artigos inteiros", "Esconder a fonte da informação"], 1, "Relacionar a referência ao tema é o que a torna produtiva."),
          q("Por que inventar dados enfraquece a redação?", ["Porque dados são proibidos no ENEM", "Porque prejudica a credibilidade do texto", "Porque aumenta o número de linhas", "Porque a correção ignora números"], 1, "Dados falsos comprometem a confiança nos argumentos."),
        ],
        comoFazer: "Separe o conhecimento trazido, a relação dele com o tema, a fonte confiável e o efeito sobre quem lê. Comece pelo conceito central da missão.",
        pares: [
          par("Repertório sociocultural", "Conhecimentos de outras áreas usados no texto"),
          par("Pertinência", "Relação clara entre a referência e o tema"),
          par("Credibilidade", "Confiança que o texto transmite ao leitor"),
          par("Argumento de autoridade", "Apoio em lei, dado ou especialista reconhecido"),
        ],
        explique: explique(
          "Por que citar uma frase famosa qualquer não garante boa nota?",
          ["O repertório precisa ser pertinente ao tema", "Ele deve sustentar um argumento, não enfeitar"],
          [
            alt("Porque frases famosas são proibidas na redação.", false, "Citações são permitidas e bem-vindas quando pertinentes."),
            alt("Porque o repertório só conta quando é pertinente ao tema e ajuda a sustentar um argumento, em vez de ser um enfeite solto.", true, "Isso mesmo: pertinência e uso produtivo são o critério."),
            alt("Porque o corretor não conhece nenhuma frase famosa.", false, "Corretores reconhecem referências comuns."),
            alt("Porque toda citação precisa estar em outro idioma.", false, "Citações em português são perfeitamente aceitas."),
          ],
        ),
      }),
    ],
  },
};

/**
 * Escolhe uma das duas missões prontas da combinação série/disciplina,
 * alternando pelo índice (0, 2, 4... devolvem a primeira; 1, 3, 5...
 * devolvem a segunda). Retorna uma cópia profunda, já com série,
 * disciplina e bimestre, para a tela poder usar sem alterar o
 * conteúdo guardado. Combinação desconhecida retorna null.
 */
export function escolherMissaoDemoPronta(serie, disciplina, indice = 0) {
  const opcoes = DEMO_MISSOES_PRONTAS[serie]?.[disciplina];
  if (!Array.isArray(opcoes) || opcoes.length === 0) return null;
  const numero = Number.isFinite(Number(indice)) ? Math.trunc(Number(indice)) : 0;
  const posicao = ((numero % opcoes.length) + opcoes.length) % opcoes.length;
  const copia = JSON.parse(JSON.stringify(opcoes[posicao]));
  return { ...copia, serie, disciplina, bimestre: BIMESTRE_DEMO_FIXO };
}
