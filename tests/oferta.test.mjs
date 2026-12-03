import test from "node:test";
import assert from "node:assert/strict";
import { leituraDaOferta, linkDoDestino } from "../js/oferta.js";

test("oferta da Uber: valor, busca, viagem e destino", () => {
  const o = leituraDaOferta(["UberX", "R$ 42,11", "R$ 2,11/km aprox.", "4,91 (71)", "6 min (3,0 km)", "Av. Prefeito Dulcídio Cardoso, Barra Da Tijuca,", "Rio de Janeiro", "38 minutos (17,0 km)", "Rua Xavier da Silveira, 46, Copacabana, Rio de", "Janeiro", "Selecionar"], ["Uber", "99"]);
  assert.equal(o.valor, 42.11); assert.equal(o.buscaKm, 3); assert.equal(o.viagemKm, 17); assert.equal(o.km, 20); assert.equal(o.min, 44);
  assert.equal(o.destino, "Rua Xavier da Silveira, 46, Copacabana, Rio de, Janeiro"); assert.equal(o.app, "Uber");
});
test("oferta com um par só: é a viagem; o valor por km não é confundido com o valor", () => {
  const o = leituraDaOferta(["99Pop", "R$ 1,80/km", "R$ 22,08", "24 min · 12,3 km", "Av. Paulista, 1000"], ["Uber", "99"]);
  assert.equal(o.valor, 22.08); assert.equal(o.buscaKm, 0); assert.equal(o.viagemKm, 12.3); assert.equal(o.destino, "Av. Paulista, 1000"); assert.equal(o.app, "99");
});
test("sem valor ou sem km: não é uma oferta", () => {
  assert.equal(leituraDaOferta(["R$ 223,48", "Hoje", "5 viagens concluídas"]), null);
});
test("link do destino abre o Google Maps no endereço", () => {
  assert.equal(linkDoDestino("Av. Paulista, 1000"), "https://www.google.com/maps/search/?api=1&query=Av.%20Paulista%2C%201000");
});

test("Uber 2026: o total vem antes da busca e da viagem e não é somado de novo", async () => {
  const { leituraDaOferta } = await import("../js/oferta.js");
  const linhas = ["UberX Exclusivo", "R$ 20,02", "31 min · 8,7 km · Est. de R$2,30/km", "★ 4,94 (781) · +R$2,50 incluído", "5 min (2,0 km)", "Avenida Dracena, Jaguaré, São Paulo", "26 minutos (6,7 km)", "Rua Bergamota, 388, Alto de", "Pinheiros, São Paulo", "Aceitar"];
  const o = leituraDaOferta(linhas, ["uber", "99"]);
  assert.equal(o.valor, 20.02); assert.equal(o.km, 8.7); assert.equal(o.min, 31);
  assert.equal(o.buscaKm, 2); assert.equal(o.viagemKm, 6.7);
  assert.match(o.destino, /Rua Bergamota/);
});

test("99: preço com R$/km e busca em metros", () => {
  const o = leituraDaOferta(["99Pop", "R$ 15,40", "R$ 1,48/km", "4,92 · 230 corridas", "3 min (800 m)", "Rua Corinto, 100, Vila Sônia", "17 min (9,6 km)", "Av. Rebouças, 1000, Pinheiros", "Aceitar"], ["uber", "99"]);
  assert.equal(o.valor, 15.4); assert.equal(o.buscaKm, 0.8); assert.equal(o.viagemKm, 9.6); assert.equal(o.km, 10.4); assert.equal(o.min, 20);
  assert.match(o.destino, /Rebouças/);
});
test("Uber: estimativa por hora e adicional não são o preço; inDrive sem centavos", () => {
  const u = leituraDaOferta(["UberX", "Est. de R$ 38,00/h", "R$ 19,00", "+R$ 2,50 incluído", "4 min (1,2 km)", "Rua A, 1", "26 min (8,8 km)", "Rua B, 2"], ["uber"]);
  assert.equal(u.valor, 19);
  const d = leituraDaOferta(["inDrive", "R$ 20", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], ["indrive"]);
  assert.equal(d.valor, 20); assert.equal(d.km, 8);
});

test("tela inteira da Uber: ignora R$ 0,00 dos ganhos e +R$ da dinâmica no mapa", () => {
  const o = leituraDaOferta(["R$ 0,00", "+R$ 3,25", "+R$ 2", "VILA LEOPOLDINA", "+R$ 10,25", "UberX Exclusivo", "R$ 20,02", "31 min · 8,7 km · Est. de R$2,30/km", "★ 4,94 (781) · +R$2,50 incluído", "5 min (2,0 km)", "Avenida Dracena, Jaguaré, São Paulo", "26 minutos (6,7 km)", "Rua Bergamota, 388, Alto de", "Pinheiros, São Paulo", "Aceitar"], ["uber"]);
  assert.equal(o.valor, 20.02); assert.equal(o.km, 8.7); assert.equal(o.min, 31);
});
