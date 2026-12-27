// v404: o site mostra as quatro áreas, o vídeo e as fotos existem, e os termos avisam que dieta e treino são estimativas.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const url = (f) => new URL("../" + f, import.meta.url), h = fs.readFileSync(url("site/index.html"), "utf8"), t = fs.readFileSync(url("site/termos.html"), "utf8");

test("Site: as quatro áreas do app aparecem", () => {
  const b = h.slice(h.indexOf('class="areas-lista"'), h.indexOf('class="areas-video'));
  for (const n of ["Finanças", "Comida", "Treino", "Motorista"]) assert.ok(b.includes(`<h3>${n}</h3>`), "falta " + n);
});
test("Site: toda imagem e todo vídeo citados existem", () => {
  for (const [, f] of h.matchAll(/(?:src|poster)="((?:img|video)\/[^"]+)"/g)) assert.ok(fs.existsSync(url("site/" + f)), "não existe: " + f);
});
test("Site e termos: dieta e treino são estimativas e não substituem um profissional", () => {
  assert.match(h, /Dieta e treino são estimativas/);
  assert.match(t, /Não é serviço de saúde/);
  assert.match(t, /Leia sempre o rótulo/);
});
