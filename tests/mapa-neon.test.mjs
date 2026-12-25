import test from "node:test";
import assert from "node:assert/strict";
import { NEON, camadasNeon, filtroEscuro } from "../js/mapa.js";

const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("neon: o trajeto tem 3 brilhos largos e translúcidos e um traço fino claro por cima", () => {
  const c = camadasNeon();
  assert.equal(c.length, 4);
  const brilhos = c.slice(0, 3), traco = c[3];
  assert.ok(brilhos.every((b) => b.cor === NEON.ciano && b.opacidade < 0.5));
  assert.ok(brilhos[0].peso > brilhos[1].peso && brilhos[1].peso > brilhos[2].peso && brilhos[2].peso > traco.peso);
  assert.equal(traco.opacidade, 1); assert.equal(traco.cor, NEON.nucleo);
  assert.ok(lum(traco.cor) > lum(NEON.ciano), "o centro é mais claro que o ciano");
});
test("neon: a escala muda só a largura; escala ruim volta para 1", () => {
  assert.equal(camadasNeon(2)[3].peso, 4.4);
  assert.deepEqual(camadasNeon(NaN), camadasNeon(1));
  assert.deepEqual(camadasNeon(2).map((x) => x.opacidade), camadasNeon(1).map((x) => x.opacidade));
});
test("neon: o ciano é o da marca e a parada não é verde nem vermelha", () => {
  assert.equal(NEON.ciano, "#7ab8ff");   // o azul-céu do logo
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(NEON.parada.slice(i, i + 2), 16));
  assert.ok(b > g && r > g, "magenta: azul e vermelho acima do verde");
});
test("neon: ciano, centro e parada têm contraste forte com o fundo preto", () => {
  for (const c of [NEON.ciano, NEON.nucleo, NEON.parada]) assert.ok(contraste(c, NEON.fundo) >= 7, c + " " + contraste(c, NEON.fundo));
});
test("neon: o filtro escuro é um só para a tela e o vídeo", () => {
  assert.match(filtroEscuro(), /grayscale\(1\) invert\(1\) brightness\(1\.45\) contrast\(1\.05\)/);
});
