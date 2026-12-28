import { test } from "node:test";
import assert from "node:assert";
import { validarArquivoFoto, mensagemErroFoto, fotoExibivel } from "./fotoUpload.js";

test("validação da foto: aceita imagem, barra não-imagem e grande demais com motivo", () => {
  assert.equal(validarArquivoFoto({ type: "image/jpeg", size: 2_000_000, name: "foto.jpg" }), null);
  // Android sem type, com extensão de imagem: aceita
  assert.equal(validarArquivoFoto({ type: "", size: 2_000_000, name: "IMG_1234.JPG" }), null);
  assert.match(validarArquivoFoto({ type: "application/pdf", size: 1000, name: "doc.pdf" }), /não é uma foto/);
  assert.match(
    validarArquivoFoto({ type: "image/jpeg", size: 14 * 1024 * 1024, name: "foto.jpg" }),
    /14,0 MB.*limite é 10 MB/,
  );
  assert.match(validarArquivoFoto(null), /Nenhuma foto/);
});

test("erro da foto diz a causa e o que fazer, por etapa", () => {
  assert.match(mensagemErroFoto(new Error("decodificar"), "ler"), /HEIC.*JPG ou PNG/);
  assert.match(mensagemErroFoto({ code: "storage/unauthorized" }, "enviar"), /Saia da conta, entre de novo/);
  assert.match(mensagemErroFoto({ code: "permission-denied" }, "salvar"), /Não consegui salvar a foto no perfil/);
  assert.match(mensagemErroFoto({ code: "storage/retry-limit-exceeded" }), /conexão falhou/);
  assert.match(mensagemErroFoto({ code: "storage/quota-exceeded" }), /limite/);
  // Nunca mais a mensagem genérica antiga sem motivo
  assert.doesNotMatch(mensagemErroFoto(new Error("x")), /Tente outra imagem/);
});

test("foto exibível só data URL de imagem ou https sem espaços", () => {
  assert.equal(fotoExibivel("data:image/jpeg;base64,abc123+/="), true);
  assert.equal(fotoExibivel("https://exemplo/foto.jpg"), true);
  assert.equal(fotoExibivel("texto qualquer"), false);
  assert.equal(fotoExibivel("https://exemplo/foto .jpg"), false);
  assert.equal(fotoExibivel("data:text/html;base64,abc"), false);
});
