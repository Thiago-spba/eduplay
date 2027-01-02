// Amostras fixas da demo que podem buscar vídeos sem login.
// A lista fechada impede transformar a demo em buscador público:
// só as 40 mini-missões prontas, sempre com a mesma busca e cache
// de 30 dias do núcleo de vídeos. Não usa IA nem token de IA.
const VIDEOS_DEMO_PRONTOS = {
  "demo-6-historia-pre-historia": { serie: "6ano", busca: "Pré-História História 6º ano aula" },
  "demo-6-historia-pinturas-agricultura": { serie: "6ano", busca: "Pinturas rupestres e agricultura História 6º ano aula" },
  "demo-6-geografia-orientacao": { serie: "6ano", busca: "Orientação e localização Geografia 6º ano aula" },
  "demo-6-geografia-fusos-escalas": { serie: "6ano", busca: "Fusos horários e escalas dos mapas Geografia 6º ano aula" },
  "demo-6-matematica-sistema-decimal": { serie: "6ano", busca: "Números naturais Matemática 6º ano aula" },
  "demo-6-matematica-potencias-raizes": { serie: "6ano", busca: "Potências e raízes quadradas Matemática 6º ano aula" },
  "demo-6-ciencias-sistema-solar": { serie: "6ano", busca: "Sistema Solar Ciências 6º ano aula" },
  "demo-6-ciencias-movimentos-terra": { serie: "6ano", busca: "Movimentos da Terra Ciências 6º ano aula" },
  "demo-6-portugues-generos": { serie: "6ano", busca: "Gêneros textuais Português 6º ano aula" },
  "demo-6-portugues-vocabulario": { serie: "6ano", busca: "Sentido das palavras no contexto Português 6º ano aula" },
  "demo-7-historia-feudalismo": { serie: "7ano", busca: "Feudalismo História 7º ano aula" },
  "demo-7-historia-igreja-cruzadas": { serie: "7ano", busca: "Igreja Católica e Cruzadas História 7º ano aula" },
  "demo-7-geografia-america-latina": { serie: "7ano", busca: "América Latina Geografia 7º ano aula" },
  "demo-7-geografia-relevo-clima-latina": { serie: "7ano", busca: "Relevo e clima da América Latina Geografia 7º ano aula" },
  "demo-7-matematica-racionais": { serie: "7ano", busca: "Números racionais Matemática 7º ano aula" },
  "demo-7-matematica-notacao-cientifica": { serie: "7ano", busca: "Potências de base 10 e notação científica Matemática 7º ano aula" },
  "demo-7-ciencias-origem-vida": { serie: "7ano", busca: "Origem da vida Ciências 7º ano aula" },
  "demo-7-ciencias-selecao-natural": { serie: "7ano", busca: "Seleção natural Darwin Ciências 7º ano aula" },
  "demo-7-portugues-artigo-opiniao": { serie: "7ano", busca: "Artigo de opinião Português 7º ano aula" },
  "demo-7-portugues-carta-leitor": { serie: "7ano", busca: "Carta de leitor Português 7º ano aula" },
  "demo-8-historia-iluminismo": { serie: "8ano", busca: "Iluminismo História 8º ano aula" },
  "demo-8-historia-revolucoes": { serie: "8ano", busca: "Revolução Francesa, Revolução Industrial e direitos humanos História 8º ano aula" },
  "demo-8-geografia-asia": { serie: "8ano", busca: "Ásia Geografia 8º ano aula" },
  "demo-8-geografia-tigres-china-india": { serie: "8ano", busca: "Tigres asiáticos China e Índia Geografia 8º ano aula" },
  "demo-8-matematica-reais-potencias": { serie: "8ano", busca: "Números reais Matemática 8º ano aula" },
  "demo-8-matematica-produtos-notaveis": { serie: "8ano", busca: "Produtos notáveis Matemática 8º ano aula" },
  "demo-8-ciencias-puberdade": { serie: "8ano", busca: "Puberdade Ciências 8º ano aula" },
  "demo-8-ciencias-prevencao-ists": { serie: "8ano", busca: "Prevenção ISTs Ciências 8º ano aula" },
  "demo-8-portugues-variedades": { serie: "8ano", busca: "Variedades linguísticas Português 8º ano aula" },
  "demo-8-portugues-preconceito-linguistico": { serie: "8ano", busca: "Preconceito linguístico Português 8º ano aula" },
  "demo-9-historia-causas-guerra": { serie: "9ano", busca: "Causas da Primeira Guerra Mundial História 9º ano aula" },
  "demo-9-historia-trincheiras-versalhes": { serie: "9ano", busca: "Trincheiras e Tratado de Versalhes História 9º ano aula" },
  "demo-9-geografia-urbanizacao": { serie: "9ano", busca: "Urbanização brasileira Geografia 9º ano aula" },
  "demo-9-geografia-problemas-urbanos": { serie: "9ano", busca: "Problemas urbanos Geografia 9º ano aula" },
  "demo-9-matematica-funcao-afim": { serie: "9ano", busca: "Função afim Matemática 9º ano aula" },
  "demo-9-matematica-funcao-quadratica": { serie: "9ano", busca: "Função quadrática Matemática 9º ano aula" },
  "demo-9-ciencias-atomos-tabela": { serie: "9ano", busca: "Átomos e tabela periódica Ciências 9º ano aula" },
  "demo-9-ciencias-ligacoes-reacoes": { serie: "9ano", busca: "Ligações químicas Ciências 9º ano aula" },
  "demo-9-portugues-redacao-enem": { serie: "9ano", busca: "Redação Português 9º ano aula" },
  "demo-9-portugues-repertorio": { serie: "9ano", busca: "Repertório sociocultural redação Português 9º ano aula" },
};

function videoDemoPronto(missaoId) {
  if (typeof missaoId !== 'string') return null;
  return VIDEOS_DEMO_PRONTOS[missaoId] || null;
}

module.exports = { VIDEOS_DEMO_PRONTOS, videoDemoPronto };
