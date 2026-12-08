import test from "node:test";
import assert from "node:assert/strict";
import { mundoPx, enquadraTrilha, tilesDoQuadro, quadrosDaTrilha, kmAcumulado, kmDaTrilha, bairroDaVez, fraseDoBairro, faseDoFilme, formatoDoVideo, celula } from "../js/mapa.js";

const T0 = new Date("2026-11-14T08:00:00").getTime();
// um turno de exemplo em São Paulo: anda, fica 15 min parado, anda de novo (50 min ao todo)
const trilha = [
  { t: T0, lat: -23.567, lng: -46.693 }, { t: T0 + 300000, lat: -23.561, lng: -46.656 },
  { t: T0 + 1200000, lat: -23.5611, lng: -46.6561 }, { t: T0 + 2000000, lat: -23.535, lng: -46.635 },
  { t: T0 + 3000000, lat: -23.516, lng: -46.625 },
];

test("mundoPx: o zoom dobra a distância e o Equador fica no meio", () => {
  const a = mundoPx(0, 0, 0), b = mundoPx(-23.5, -46.6, 10), c = mundoPx(-23.5, -46.6, 11);
  assert.equal(a.x, 128); assert.ok(Math.abs(a.y - 128) < 1e-9);
  assert.ok(Math.abs(c.x - 2 * b.x) < 1e-6 && Math.abs(c.y - 2 * b.y) < 1e-6);
});

test("enquadraTrilha: a trilha inteira cabe no vídeo em pé (9:16), dentro da margem", () => {
  const e = enquadraTrilha(trilha, 720, 1280);
  assert.ok(e.z > 10 && e.z <= 16);
  const ps = trilha.map((p) => e.proj(p.lat, p.lng));
  ps.forEach((p) => { assert.ok(p.x >= 720 * 0.14 - 0.5 && p.x <= 720 * 0.86 + 0.5, `x fora: ${p.x}`); assert.ok(p.y >= 1280 * 0.14 - 0.5 && p.y <= 1280 * 0.86 + 0.5, `y fora: ${p.y}`); });
  // encosta na margem em pelo menos um lado (o zoom é o maior que cabe)
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 720 * 0.72) < 1 || Math.abs(Math.max(...ys) - Math.min(...ys) - 1280 * 0.72) < 1);
  assert.equal(enquadraTrilha([], 720, 1280), null);
});

test("enquadraTrilha: com faixas para o relógio (em cima) e o bairro (embaixo), a trilha fica entre elas", () => {
  const e = enquadraTrilha(trilha, 720, 1280, { margem: 0.05, topo: 300, base: 340 });
  const ys = trilha.map((p) => e.proj(p.lat, p.lng).y);
  assert.ok(Math.min(...ys) >= 300 - 0.5 && Math.max(...ys) <= 1280 - 340 + 0.5, `y de ${Math.min(...ys)} a ${Math.max(...ys)}`);
  // e os tiles continuam cobrindo a tela toda
  const ts = tilesDoQuadro(e);
  assert.ok(Math.min(...ts.map((t) => t.dy)) <= 0 && Math.max(...ts.map((t) => t.dy + t.tam)) >= 1280);
});

test("enquadraTrilha: um ponto só (ou parado no mesmo lugar) não passa do zoom máximo", () => {
  const e = enquadraTrilha([{ t: T0, lat: -23.5, lng: -46.6 }], 720, 1280);
  assert.equal(e.z, 16);
  const p = e.proj(-23.5, -46.6);
  assert.ok(Math.abs(p.x - 360) < 1e-6 && Math.abs(p.y - 640) < 1e-6);
});

test("tilesDoQuadro: cobre a tela inteira, sem buraco, com tiles do zoom de baixo esticados", () => {
  const e = enquadraTrilha(trilha, 720, 1280), ts = tilesDoQuadro(e);
  assert.ok(ts.length >= 4 && ts.length < 80, `tiles: ${ts.length}`);
  ts.forEach((t) => { assert.equal(t.z, Math.floor(e.z)); assert.ok(t.tam >= 256 && t.tam < 512); });
  assert.ok(Math.min(...ts.map((t) => t.dx)) <= 0 && Math.min(...ts.map((t) => t.dy)) <= 0);
  assert.ok(Math.max(...ts.map((t) => t.dx + t.tam)) >= 720 && Math.max(...ts.map((t) => t.dy + t.tam)) >= 1280);
  assert.deepEqual(tilesDoQuadro(null), []);
});

test("quadrosDaTrilha: começa no primeiro ponto, termina no último e o relógio só anda para a frente", () => {
  const q = quadrosDaTrilha(trilha, 50);
  assert.equal(q.length, 50);
  assert.equal(q[0].t, T0); assert.equal(q[0].ate, 1);
  assert.equal(q.at(-1).t, trilha.at(-1).t); assert.equal(q.at(-1).ate, trilha.length);
  for (let i = 1; i < q.length; i++) { assert.ok(q[i].t >= q[i - 1].t); assert.ok(q[i].ate >= q[i - 1].ate); }
  // no meio do filme o relógio está no meio do turno (sem buracos)
  assert.ok(Math.abs(quadrosDaTrilha(trilha, 3)[1].t - (T0 + 1500000)) < 1000);
});

test("quadrosDaTrilha: celular sem sinal por 2 horas não gasta tempo do filme (o relógio pula)", () => {
  const com = [...trilha, { t: T0 + 3000000 + 7200000, lat: -23.50, lng: -46.62 }, { t: T0 + 3000000 + 7200000 + 600000, lat: -23.49, lng: -46.61 }];
  const q = quadrosDaTrilha(com, 3);
  // tempo útil: 50 min + 10 min; o meio (30 min) ainda está antes do buraco, e o fim está depois dele
  assert.ok(q[1].t < T0 + 3000000);
  assert.equal(q[2].t, com.at(-1).t);
  assert.deepEqual(quadrosDaTrilha([], 10), []);
  const um = quadrosDaTrilha([trilha[0]], 4);
  assert.equal(um.length, 4); assert.equal(um[0].ate, 1);
});

test("kmAcumulado: sobe a cada ponto e termina no mesmo km de kmDaTrilha", () => {
  const k = kmAcumulado(trilha);
  assert.equal(k.length, trilha.length); assert.equal(k[0], 0);
  for (let i = 1; i < k.length; i++) assert.ok(k[i] >= k[i - 1]);
  assert.equal(Math.round(k.at(-1) * 10) / 10, kmDaTrilha(trilha));
  assert.deepEqual(kmAcumulado([]), []);
});

test("bairroDaVez e fraseDoBairro: o nome do bairro e as ofertas boas que chegaram lá", () => {
  const bz = { [celula(-23.561, -46.656)]: "Bela Vista" };
  const b = bairroDaVez({ lat: -23.561, lng: -46.656 }, bz, [{ nome: "Bela Vista", boas: 3, ofertas: 5 }]);
  assert.deepEqual(b, { nome: "Bela Vista", boas: 3, ofertas: 5 });
  assert.equal(fraseDoBairro(b), "3 ofertas boas chegaram aqui");
  assert.equal(fraseDoBairro({ nome: "X", boas: 1, ofertas: 1 }), "1 oferta boa chegou aqui");
  assert.equal(fraseDoBairro({ nome: "X", boas: 0, ofertas: 2 }), "2 ofertas aqui, nenhuma boa");
  assert.equal(fraseDoBairro({ nome: "X", boas: 0, ofertas: 0 }), "de passagem");
  assert.equal(bairroDaVez({ lat: 0, lng: 0 }, bz, []), null);
  assert.equal(fraseDoBairro(null), "");
});

test("faseDoFilme: começo, desenho e fechamento em 15 segundos", () => {
  assert.deepEqual(faseDoFilme(0), { desenho: 0, final: 0 });
  assert.equal(faseDoFilme(11.8).desenho, 1);
  assert.equal(faseDoFilme(11.8).final, 0);
  assert.equal(faseDoFilme(15).final, 1);
  assert.ok(faseDoFilme(6).desenho > 0.4 && faseDoFilme(6).desenho < 0.6);
});

test("formatoDoVideo: MP4 quando dá, senão WebM, senão nada", () => {
  assert.equal(formatoDoVideo((m) => m.startsWith("video/mp4")).ext, "mp4");
  assert.equal(formatoDoVideo((m) => m === "video/webm").ext, "webm");
  assert.equal(formatoDoVideo(() => false), null);
  assert.equal(formatoDoVideo(() => { throw new Error("x"); }), null);
});
