import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { cameraDoFilme, estiloEscuro } from "../js/mapa3d.js";
import { compraDetalhada, custoDaCompra, fraseDoUso, marcaDaCompra, itensDaCompra, montaSemana, INGREDIENTES, RECEITAS } from "../js/receitas.js";
const quadros = Array.from({ length: 600 }, (_, i) => ({ lat: -23.6 + i / 6000, lng: -46.7 + i / 6000 })), inteiro = { lng: -46.65, lat: -23.55, zoom: 11 };
test("câmera: segue o carro de perto e termina no trajeto inteiro, sem salto entre quadros", () => {
  const a = cameraDoFilme(quadros, 0.5, 0, inteiro), z = cameraDoFilme(quadros, 1, 1, inteiro);
  assert.ok(Math.abs(a.center[1] - quadros[300].lat) < 0.002 && a.zoom > 13 && a.pitch > 50);
  assert.ok(Math.abs(z.zoom - 11) < 1e-9 && Math.abs(z.center[0] + 46.65) < 1e-9 && z.bearing === 0);
  let ant = cameraDoFilme(quadros, 0, 0, inteiro); for (let i = 1; i <= 360; i++) { const c = cameraDoFilme(quadros, i / 360, 0, inteiro); assert.ok(Math.abs(c.center[0] - ant.center[0]) < 0.001 && Math.abs(c.zoom - ant.zoom) < 0.05); ant = c; }
});
test("estilo do mapa: camadas com filtro e tinta certos, crédito das ruas, sem nomes no vídeo", () => {
  const e = estiloEscuro(); for (const l of e.layers) { assert.ok(l.paint && !("minzoom" in l.paint), l.id); if (l.type === "symbol") assert.ok(l.layout["text-field"] && typeof l.layout["text-size"] !== "string"); }
  assert.match(e.sources.ruas.attribution, /OpenStreetMap/); assert.ok(!estiloEscuro({ nomes: false }).layers.some((l) => l.type === "symbol"));
});
test("motor do mapa vem do nosso site, com a licença, e o mapa antigo continua de reserva", () => {
  for (const f of ["vendor/maplibre-gl.js", "vendor/maplibre-gl.css", "vendor/LICENSE-maplibre.txt"]) assert.ok(existsSync(f), f);
  assert.match(readFileSync("js/app.js", "utf8"), /if \(dadosGl\.sempre\(\)\) mapaAntigo\(\)/); assert.match(readFileSync("js/video-turno.js", "utf8"), /return f \|\| carregaFundo/);
});
test("conferir a compra: o total é o da lista, usa mais sobra fecha com a embalagem, e gasto = usado + sobra", () => {
  for (const semente of [1, 5, 9]) for (const pessoas of [1, 2.5, 4]) {
    const ids = montaSemana({ orcamento: 300, pessoas, semente, refeicoes: ["c", "a", "j"] }).slots.map((s) => s.id), d = compraDetalhada(ids, { pessoas });
    assert.equal(d.total, custoDaCompra(ids, { pessoas })); assert.equal(Math.round((d.usado + d.sobra) * 100), Math.round(d.total * 100));
    for (const x of d.itens) {
      assert.equal(x.usa + x.sobra, x.vem, x.ing); assert.equal(x.vem, x.qtd * INGREDIENTES[x.ing].vem); assert.ok(x.usa > 0 && x.sobra >= 0 && x.pratos >= 1 && x.parte <= 1);
      assert.match(fraseDoUso(x), /^Usa (tudo, em \d+ pratos?|.+ em \d+ pratos? · sobra .+)$/);
    }
  }
});
test("o que já tem em casa aparece desmarcado e sai do total; a compra que vai para a lista é a mesma que foi vista", () => {
  const ids = ["strogonoff", "frango-panela", "bolo-fuba"], tudo = compraDetalhada(ids, { pessoas: 2 }), sem = compraDetalhada(ids, { pessoas: 2, casa: ["arroz"] });
  assert.equal(sem.itens.length, tudo.itens.length); assert.ok(sem.itens.find((x) => x.ing === "arroz").tem && !sem.compra.some((x) => x.ing === "arroz"));
  assert.equal(Math.round((tudo.total - sem.total) * 100), tudo.itens.find((x) => x.ing === "arroz").centavos);
  assert.deepEqual(itensDaCompra(ids, 2, ["arroz"]).map((x) => `${x.nome} ${x.qtd}`).sort(), sem.compra.map((x) => `${x.nome} ${x.qtd}`).sort());
  assert.notEqual(marcaDaCompra(tudo.compra), marcaDaCompra(sem.compra));
});
test("o exemplo do fermento: compra o pote, usa um pouco e diz o que sobra", () => {
  const f = compraDetalhada(["bolo-fuba"], { pessoas: 4 }).itens.find((x) => x.ing === "fermento");
  assert.equal(f.qtd, 1); assert.equal(fraseDoUso(f), "Usa 10 g em 1 prato · sobra 90 g");
  assert.ok(!RECEITAS.some((r) => r.passos.some((p) => /fermento/i.test(p)) && !r.ing.fermento), "receita que manda pôr fermento precisa ter o fermento na conta");
});
