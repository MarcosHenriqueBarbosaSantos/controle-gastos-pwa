import test from "node:test"; import assert from "node:assert/strict";
import { quadroDaFoto } from "../js/postal.js";
import { lugarDaFoto, menorTamanho } from "../js/encaixe.js";
test("ajuste da foto: cheia por padrão, nunca abre buraco, e cabe inteira", () => {
  const a = lugarDaFoto(1600, 1200, 1080, 1920); assert.equal(Math.round(a.h), 1920); assert.ok(a.w > 1080 && a.x < 0);
  const puxou = lugarDaFoto(1600, 1200, 1080, 1920, { z: 1, x: 9, y: 9 }); assert.equal(Math.round(puxou.x), 0); assert.equal(Math.round(puxou.y), 0);
  const zoom = lugarDaFoto(1600, 1200, 1080, 1920, { z: 2, x: -9, y: -9 }); assert.equal(Math.round(zoom.x + zoom.w), 1080); assert.equal(Math.round(zoom.y + zoom.h), 1920);
  const inteira = lugarDaFoto(1600, 1200, 1080, 1920, { z: menorTamanho(1600, 1200, 1080, 1920) }); assert.equal(Math.round(inteira.w), 1080); assert.equal(Math.round(inteira.h), 810);
  assert.equal(lugarDaFoto(1600, 1200, 1080, 1920, { z: 99 }).z, 4);
});
test("ajuste da foto: o quadro é o da capa na Tela do app e a imagem toda na Foto inteira", () => {
  assert.deepEqual(quadroDaFoto({}, "foto", "story"), [1080, 1920]); assert.ok(quadroDaFoto({ ingredientes: [["", "a"]] }, "app", "story")[1] < 800);
});
