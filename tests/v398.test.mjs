import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COMIDAS, limpaDia, lerKcal, comidoNoDia, resumoDoDia, oQueCabe, chaveDoPrato } from "../js/comida.js";
import { EVITAR } from "../js/receitas.js";
const le = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), HOJE = "2026-12-27";
const meta = { kcal: 2000, prot: 120, agua: 2.8 };

test("comidas: ids únicos, número de verdade e só marcas que a pessoa pode evitar", () => {
  assert.equal(new Set(COMIDAS.map((c) => c.id)).size, COMIDAS.length);
  const pode = new Set(EVITAR.map(([k]) => k));
  for (const c of COMIDAS) { assert.ok(c.kcal > 0 && c.prot >= 0 && c.prot * 4 <= c.kcal * 1.05, c.nome); assert.ok(c.tem.every((t) => pode.has(t)), c.nome); }
});
test("limpaDia: joga fora o que está quebrado e guarda 60 dias", () => {
  const dias = Array.from({ length: 70 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
  const l = limpaDia({ comeu: [...dias.map((data, i) => ({ id: "x" + i, data, nome: "Banana", kcal: 90 })), { data: "ontem", nome: "x", id: "1" }, null], agua: { "2026-01-01": 3, ruim: 2, "2026-01-02": -1 } });
  assert.equal(l.comeu.length, 60); assert.equal(l.comeu[0].data, dias[10]); assert.deepEqual(l.agua, { "2026-01-01": 3 });
  assert.deepEqual(limpaDia(null), { comeu: [], mexeu: [], agua: {}, tomou: [] });
});
test("prato feito em outro aparelho entra na conta, e o anotado aqui não conta duas vezes", () => {
  const s = { data: HOJE, ref: "a", id: "frango", feito: true, nome: "Frango", des: "🍗", kcal: 500, prot: 40 };
  assert.equal(comidoNoDia([], [s], HOJE).length, 1);
  assert.equal(comidoNoDia([{ id: "1", data: HOJE, nome: "Frango", kcal: 500, prot: 40, prato: chaveDoPrato(s) }], [s], HOJE).length, 1);
  assert.equal(comidoNoDia([], [{ ...s, feito: false }], HOJE).length, 0);
});
test("resumo: quanto ainda cabe, sem passar de zero, e a água em copos", () => {
  const r = resumoDoDia([{ kcal: 500, prot: 40 }, { kcal: 0, prot: 0 }], meta, 3);
  assert.deepEqual([r.falta, r.faltaP, r.pct, r.alvoC, r.copos, r.semNumero], [1500, 80, 25, 12, 3, 1]);
  const m = resumoDoDia([{ kcal: 2600, prot: 200 }], meta); assert.deepEqual([m.falta, m.pct, m.pctP], [0, 100, 100]);
});
test("quem precisa de um profissional não vê conta de calorias nem sugestão", () => {
  for (const m of [null, { kcal: 0, prot: 0, agua: 0 }]) { const r = resumoDoDia([{ kcal: 500, prot: 4 }], m); assert.equal(r.conta, false); assert.equal(r.alvo, 0); assert.deepEqual(oQueCabe(r), []); }
});
test("o que ainda cabe: respeita o que a pessoa evita e põe a proteína na frente", () => {
  const r = resumoDoDia([], meta); assert.ok(oQueCabe(r)[0].prot >= 28);
  const veg = oQueCabe(r, ["boi", "porco", "frango", "peixe", "ovo", "leite"]); assert.equal(veg.length, 3); assert.ok(veg.every((c) => !c.tem.length));
  assert.ok(oQueCabe(resumoDoDia([{ kcal: 1880, prot: 120 }], meta)).every((c) => c.kcal <= 120));
});
test("calorias digitadas: 1.200 é mil e duzentos; texto vira zero", () => { assert.deepEqual(["1.200", "350", "abc", "", "99999"].map(lerKcal), [1200, 350, 0, 0, 5000]); });
test("Lançar só anda para cima e para baixo; Contas abre também no tablet", () => {
  const css = le("css/tech.css"), app = le("js/app.js");
  assert.match(css, /\.panel\.quick\{overflow-x:hidden/); assert.match(css, /\.rapidos\{flex-wrap:wrap;overflow:visible;margin-inline:0/);
  assert.doesNotMatch(app, /S\.view === "contas" && !noCelular\(\)/); assert.match(le("sw.js"), /"js\/comida\.js"/);
});
