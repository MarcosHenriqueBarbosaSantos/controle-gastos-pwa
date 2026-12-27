import test from "node:test";
import assert from "node:assert/strict";
import { ensina, tema, sinal, htmlPorque } from "../js/porque.js";
test("o quadro responde por quê, até quando e como mudar, sem deixar passar HTML", () => {
  const h = htmlPorque({ titulo: "Meta <b>", valor: "2.850 kcal", por: "É o que você gasta.", conta: [["Viver", "1.800"], ["Por dia", "2.850"]], ate: "10/03", mudar: [{ nome: "Mudar meta", fn() {} }] });
  assert.ok(h.includes("Meta &lt;b&gt;") && !h.includes("Meta <b>"));
  for (const x of ["Por quê", "Até quando", "Mudar", 'data-pqm="0"', 'class="total"']) assert.ok(h.includes(x), x);
});
test("sem prazo e sem mudança, as partes somem", () => { const h = htmlPorque({ titulo: "A", por: "B" }); assert.ok(!h.includes("Até quando") && !h.includes("Mudar")); });
test("o tema recebe o argumento e pode não abrir", () => { ensina("x", (a) => (a ? { titulo: a, por: "p" } : null)); assert.equal(tema("x", "7").titulo, "7"); assert.equal(tema("x"), null); assert.equal(tema("nada"), null); });
test("o sinal é sempre o mesmo", () => { assert.match(sinal("a"), /class="pq" data-pq="a">Entender e mudar</); assert.match(sinal("a", { muda: false, arg: "z" }), /data-pqa="z">Entender</); });
