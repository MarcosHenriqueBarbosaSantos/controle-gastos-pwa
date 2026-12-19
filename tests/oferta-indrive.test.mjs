import test from "node:test";
import assert from "node:assert/strict";
import { leituraDaOferta } from "../js/oferta.js";

// textos montados à mão, sem dado pessoal (formato do print de 03/12 com Uber e 99 lado a lado no tablet)
const uber = ["UberX", "R$ 32,09", "38 min • 11.5 km • Est. de R$2,79/km", "★ 4,87 (232)", "Verificado", "+R$ 7,00 incluído", "8 min (2 km)", "Avenida Exemplo, São Paulo", "30 minutos (9.5 km)", "Rua Teste, 239, São Paulo", "Tenho interesse"];
const n99 = ["Negocia · Pgto. no app", "R$11,13 1,5x", "R$1,97/km", "★ 5,00 · 87 corridas", "Perfil Premium", "9min (2,5km)", "Rua A", "12min (3,2km)", "Rua B, 175, Vila Yara", "Aceitar por R$11,13", "R$11,69 R$12,24 R$12,80"];

test("tablet com Uber e 99 lado a lado: o app é o do cartão lido (Uber), não 99", () => {
  assert.equal(leituraDaOferta([...uber, ...n99]).app, "Uber");
  assert.equal(leituraDaOferta([...uber, ...n99]).valor, 32.09);
  assert.equal(leituraDaOferta(uber).app, "Uber");
  assert.equal(leituraDaOferta(n99).app, "99");
});
test("tablet com 99 antes do Uber: o app continua sendo o do cartão lido (Uber)", () => {
  assert.equal(leituraDaOferta([...n99, ...uber]).app, "Uber");
});
test("a janela do app continua mandando", () => {
  assert.equal(leituraDaOferta([...uber, ...n99], [], "99").app, "99");
});
test("inDrive: preço com uma casa (R$ 20,5) vale, saldo acima não vira preço", () => {
  const r = leituraDaOferta(["inDrive", "Saldo R$ 85", "R$ 20,5", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive");
  assert.equal(r.valor, 20.5);
});
test("inDrive: faixa de preço sugerido não é o preço", () => {
  const r = leituraDaOferta(["inDrive", "R$ 20", "Preço justo R$ 16 - R$ 24", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive");
  assert.equal(r.valor, 20);
});
test("inDrive: preço sugerido sozinho na linha não é o preço", () => {
  const r = leituraDaOferta(["inDrive", "R$ 20", "Preço recomendado R$ 24", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive");
  assert.equal(r.valor, 20);
});
test("ganhos do dia na tela não viram preço", () => {
  const r = leituraDaOferta(["Ganhos de hoje R$ 140,00", ...uber]);
  assert.equal(r.valor, 32.09);
});
