import { test } from "node:test";
import assert from "node:assert/strict";
import { enderecoParaWaze, linkDoWaze } from "../js/oferta.js";

test("Waze recebe rua, número e cidade, sem bairro", () => {
  assert.equal(enderecoParaWaze("Rua das Violetas, 158, Parque do Horto, Hortolândia"), "Rua das Violetas, 158, Hortolândia");
  assert.equal(enderecoParaWaze("Av. Anita Garibaldi, 750, Cabral, Curitiba"), "Av. Anita Garibaldi, 750, Curitiba");
  assert.equal(enderecoParaWaze("R. Delfim, 239, Guaturinho, Cajamar"), "R. Delfim, 239, Cajamar");
  assert.equal(enderecoParaWaze("Avenida Bom Jardim, 83, Pari"), "Avenida Bom Jardim, 83, Pari");
});
test("Waze: número junto da rua com hífen e bairro", () => {
  assert.equal(enderecoParaWaze("Shopping Center Norte, Avenida Otto Baumgart, 245 - Vila Guilherme"), "Avenida Otto Baumgart, 245");
});
test("Waze: sem rua (terminal, aeroporto) vai o texto inteiro", () => {
  assert.equal(enderecoParaWaze("Terminal Santo Amaro, Santo Amaro, São Paulo"), "Terminal Santo Amaro, Santo Amaro, São Paulo");
  assert.match(linkDoWaze("Rua A, 10, São Paulo"), /^https:\/\/waze\.com\/ul\?q=Rua%20A%2C%2010%2C%20S%C3%A3o%20Paulo&navigate=yes$/);
});
