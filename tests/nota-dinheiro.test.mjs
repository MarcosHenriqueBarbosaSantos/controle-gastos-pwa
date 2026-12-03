import test from "node:test";
import assert from "node:assert/strict";
import { notaDoDinheiro } from "../js/calc.js";

test("mês com folga, contas em dia, no ritmo e 3 meses guardados: nota 100", () => {
  const n = notaDoDinheiro({ entra: 5000, projSobra: 1200, atrasadas: 0, usadoPct: 40, tempoPct: 50, guardado: 9000, custoMes: 3000 });
  assert.equal(n.nota, 100); assert.equal(n.nivel, "boa"); assert.match(n.dica, /Continue assim/);
});

test("conta atrasada e mês no vermelho derrubam a nota e a dica fala da conta", () => {
  const n = notaDoDinheiro({ entra: 3000, projSobra: -600, atrasadas: 2, usadoPct: 80, tempoPct: 50, guardado: 0, custoMes: 3000 });
  assert.equal(n.nota, 0); assert.equal(n.nivel, "ruim"); assert.match(n.dica, /vermelho|atrasada/);
});

test("sem entrada lançada, a parte da sobra fica zerada e a dica pede a entrada", () => {
  const n = notaDoDinheiro({ entra: 0, projSobra: 0, atrasadas: 0, usadoPct: null, tempoPct: null, guardado: 0, custoMes: 1000 });
  assert.equal(n.partes.find((p) => p.k === "sobra").pts, 0);
  assert.equal(n.nota, 40); assert.match(n.dica, /recebe/);
});

test("as partes somam a nota e cada uma respeita o máximo", () => {
  const n = notaDoDinheiro({ entra: 4000, projSobra: 200, atrasadas: 0, usadoPct: 65, tempoPct: 50, guardado: 1500, custoMes: 3000 });
  for (const p of n.partes) assert.ok(p.pts >= 0 && p.pts <= p.max);
  assert.ok(Math.abs(n.partes.reduce((s, p) => s + p.pts, 0) - n.nota) <= 2);
  assert.equal(n.nivel, "atencao");
});

test("pouca folga, mas tudo em dia: nota boa com dica para guardar ou segurar gasto", () => {
  const n = notaDoDinheiro({ entra: 4000, projSobra: 400, atrasadas: 0, usadoPct: 50, tempoPct: 50, guardado: 3000, custoMes: 3000 });
  assert.equal(n.nivel, "boa"); assert.ok(n.nota >= 75 && n.nota < 100);
});
