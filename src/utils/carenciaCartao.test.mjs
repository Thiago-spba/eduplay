import { test } from "node:test";
import assert from "node:assert";
import { avisoCarenciaCartao } from "./carenciaCartao.js";

const filhoCarencia = (extra = {}) => ({
  nome: "Onze Silva",
  status: "ativo",
  assinaturaAtiva: true,
  assinaturaStatus: "ativa",
  plano: "assinatura",
  cartaoCobrancaStatus: "recusada",
  cartaoUltimaCobrancaEm: { toDate: () => new Date("2027-01-10T09:00:00-03:00") },
  cartaoPeriodoPagoAte: { toDate: () => new Date("2027-01-13T09:00:00-03:00") },
  ...extra,
});
const AGORA = new Date("2027-01-10T10:00:00-03:00");

test("card de carência: aparece na janela com selo, título e texto aprovados", () => {
  const aviso = avisoCarenciaCartao({ filhos: [filhoCarencia()], agora: AGORA });
  assert.equal(aviso.dias, 3);
  assert.equal(aviso.selo, "Carência até 13/01/2027");
  assert.equal(aviso.titulo, "Onze continua no ritmo");
  assert.match(aviso.texto, /garantido por mais 3 dias/);
  assert.match(aviso.texto, /progresso já salvo/);
  assert.match(aviso.texto, /constância é o que faz a educação avançar/);
  assert.equal(aviso.botao, "Regularizar pagamento");
});

test("card de carência: gramática de 1 dia e último dia some depois do fim", () => {
  const ultimo = avisoCarenciaCartao({
    filhos: [filhoCarencia()],
    agora: new Date("2027-01-12T18:00:00-03:00"),
  });
  assert.equal(ultimo.dias, 1);
  assert.match(ultimo.texto, /por mais 1 dia\./);
  assert.equal(avisoCarenciaCartao({
    filhos: [filhoCarencia()],
    agora: new Date("2027-01-13T10:00:00-03:00"),
  }), null);
});

test("card de carência: some ao regularizar e não aparece sem recusa", () => {
  assert.equal(avisoCarenciaCartao({
    filhos: [filhoCarencia({
      plano: "pix",
      pixStatus: "pago",
      assinaturaInicio: { toDate: () => new Date("2027-01-11T09:00:00-03:00") },
      pixExpiraEm: { toDate: () => new Date("2027-02-10T09:00:00-03:00") },
    })],
    agora: new Date("2027-01-11T10:00:00-03:00"),
  }), null);
  assert.equal(avisoCarenciaCartao({
    filhos: [filhoCarencia({ cartaoCobrancaStatus: "paga" })],
    agora: AGORA,
  }), null);
  assert.equal(avisoCarenciaCartao({
    filhos: [filhoCarencia({ assinaturaStatus: "cancelled" })],
    agora: AGORA,
  }), null);
  assert.equal(avisoCarenciaCartao({ filhos: [], agora: AGORA }), null);
});

test("card de carência: nome dinâmico; vários filhos, título neutro", () => {
  const aviso = avisoCarenciaCartao({
    filhos: [filhoCarencia({ nome: "Maria Clara Souza" })],
    agora: AGORA,
  });
  assert.equal(aviso.titulo, "Maria continua no ritmo");
  const familia = avisoCarenciaCartao({
    filhos: [filhoCarencia(), filhoCarencia({ nome: "Outra Crianca" })],
    agora: AGORA,
  });
  assert.equal(familia.titulo, "As missões continuam no ritmo");
  assert.doesNotMatch(JSON.stringify(familia), /Onze|Outra/);
});

test("carência: aprendizagem real entra, zero não inventa", () => {
  const com = avisoCarenciaCartao({ filhos: [filhoCarencia()], agora: AGORA,
    aprendizagem: { missoesConcluidas: 12, diasEstudo: 5, media: 80, sessoes: 10 } });
  assert.match(com.texto, /concluiu 12 missões em 5 dias/);
  assert.match(com.texto, /média de 80% em 10 sessões/);
  const sem = avisoCarenciaCartao({ filhos: [filhoCarencia()], agora: AGORA,
    aprendizagem: { missoesConcluidas: 0 } });
  assert.doesNotMatch(sem.texto, /concluiu/);
});
