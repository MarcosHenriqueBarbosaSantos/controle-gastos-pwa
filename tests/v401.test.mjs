import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/comida.js";
test("no Lançar: comida falada vai para o dia; frase com preço continua sendo gasto", () => {
  for (const f of ["comi 2 ovos e pão", "tomei café com leite", "eu almocei arroz e feijão com frango", "já jantei pizza", "comi 200 gramas de frango"]) assert.equal(C.ehComidaFalada(f), true, f);
  for (const f of ["almocei 25", "comi um lanche de 20", "tomei uma cerveja 8 reais", "comi pizza 32,50", "comi pizza no cartão", "gastei 30 com pizza", "pão 5", "mercado 50", "comi fora", "tomei um táxi", "paguei o que comi de pizza", ""]) assert.equal(C.ehComidaFalada(f), false, f);
});
test("a comida que a pessoa ensinou é lembrada e entendida, na frente da comum", () => {
  const comeu = [{ id: "1", data: "2026-12-20", nome: "Açaí da esquina", des: "🍽️", kcal: 520, prot: 8 }, { id: "2", data: "2026-12-21", nome: "Ovos", des: "🍽️", kcal: 1, prot: 0 }, { id: "3", data: "2026-12-21", nome: "Quiabo", des: "🍽️", kcal: 0, prot: 0 }, { id: "4", data: "2026-12-22", nome: "2 × Torta (minha)", des: "🍽️", kcal: 9, prot: 0 }], m = C.minhasComidas(comeu);
  assert.deepEqual(m.map((x) => x.nome), ["Açaí da esquina"]); const r = C.entendeComida("comi 2 açaí da esquina e uma banana", m); assert.deepEqual(r.itens.map((x) => [x.nome, x.q, x.kcal]), [["Açaí da esquina", 2, 1040], ["Banana", 1, 90]]);
  assert.doesNotThrow(() => C.entendeComida("a+b (c)", [{ nome: "a+b (c", des: "x", kcal: 10, prot: 0 }]));
});
test("a semana da dieta: 7 dias, dia vazio não conta, e o de fora aparece", () => {
  const s = C.semanaDaDieta([{ data: "2026-12-26", kcal: 1500 }, { data: "2026-12-25", kcal: 2600 }, { data: "2026-12-20", kcal: 2050 }, { data: "2026-12-19", kcal: 900 }], "2026-12-26", () => 2000);
  assert.equal(s.dias.length, 7); assert.equal(s.dias[0].data, "2026-12-20"); assert.deepEqual([s.n, s.dentro], [3, 2]); assert.equal(s.dias[5].estado, "passou"); assert.equal(s.dias[1].estado, "vazio");
});
