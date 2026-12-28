import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { textoChaveEntrada, textoPlano, EXPLICACAO_CHAVE_PLANO } from "./textoAcesso.js";

const agora = new Date("2026-12-23T21:00:00-03:00");

test("chave válida: nomeia chave de entrada, com data, e nega liberar missões", () => {
  const r = textoChaveEntrada(new Date("2027-06-21T21:26:22-03:00"), agora);
  assert.match(r.titulo, /Chave de entrada da criança válida até 21\/06\/2027/);
  assert.match(r.detalhe, /Não libera missões novas/);
  assert.equal(r.vencida, false);
});

test("chave vencida: diz vencida e que renovar não libera missões", () => {
  const r = textoChaveEntrada(new Date("2026-01-10T12:00:00-03:00"), agora);
  assert.match(r.titulo, /vencida/);
  assert.match(r.detalhe, /não libera missões novas/i);
  assert.equal(r.vencida, true);
});

test("chave sem data (Timestamp simulado): não inventa validade", () => {
  const r = textoChaveEntrada({ toDate: () => new Date("2027-06-21T12:00:00-03:00") }, agora);
  assert.match(r.titulo, /válida até 21\/06\/2027/);
  assert.match(textoChaveEntrada(null, agora).detalhe, /Não libera missões novas/);
});

test("plano expirado: bloqueado até assinar, mesmo com chave válida", () => {
  const r = textoPlano({ planoAtivo: { ativo: false }, diasTrial: 0 });
  assert.match(r.titulo, /Plano expirado — missões novas bloqueadas até assinar/);
  assert.match(r.detalhe, /chave de entrada válida/);
  assert.equal(r.bloqueado, true);
});

test("plano ativo, trial e cancelado têm textos próprios; desconhecido não afirma expirado", () => {
  assert.match(textoPlano({ planoAtivo: { ativo: true } }).titulo, /Plano ativo/);
  assert.match(textoPlano({ diasTrial: 3 }).titulo, /Período grátis ativo — 3 dias úteis/);
  assert.match(textoPlano({ diasTrial: 1 }).titulo, /1 dia útil restante/);
  assert.match(textoPlano({ planoAtivo: { ativo: true, cancelada: true } }).titulo, /cancelado/);
  const desc = textoPlano({});
  assert.doesNotMatch(desc.titulo, /expirado/i);
  assert.equal(desc.bloqueado, false);
});

test("nenhuma tela volta a chamar os 180 dias de 'acesso renovado/liberado'", () => {
  const raiz = new URL("..", import.meta.url).pathname;
  const arquivos = [];
  const andar = (dir) => {
    for (const nome of readdirSync(dir)) {
      const p = join(dir, nome);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(jsx|js)$/.test(nome) && !/\.test\./.test(nome)) arquivos.push(p);
    }
  };
  andar(raiz);
  const proibido = /Acesso renovado por 180 dias|Renovar acesso da criança/i;
  for (const p of arquivos) {
    assert.doesNotMatch(readFileSync(p, "utf8"), proibido, p);
  }
  assert.match(EXPLICACAO_CHAVE_PLANO, /só abre o aplicativo/);
});

test("assinatura agendada nunca mostra null dias nem chama trial de Pix", async () => {
  const { textoAssinaturaAgendada } = await import("./textoAcesso.js");
  const data = new Date("2027-01-04T15:00:00Z");
  const trial = textoAssinaturaAgendada({ ponteTipo: "trial", diasRestantes: null, primeiraCobrancaEm: data }, 3);
  assert.match(trial, /teste grátis continua por 3 dias úteis/);
  assert.doesNotMatch(trial, /null|Pix vale/);
  assert.match(textoAssinaturaAgendada({ ponteTipo: "pix", diasRestantes: 5, primeiraCobrancaEm: data }), /Pix vale por mais 5 dias/);
  assert.match(textoAssinaturaAgendada({ ponteTipo: "cartao_pago", diasRestantes: 1, primeiraCobrancaEm: data }), /período já pago vale por mais 1 dia/);
  assert.doesNotMatch(textoAssinaturaAgendada({ primeiraCobrancaEm: data }), /null/);
});
