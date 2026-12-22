// v389: Meus horários de trabalho com mais de um horário, cada um com os seus dias e o seu despertador.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { faixasDaAgenda, faixasParaAndroid, agendaEmTexto } from "../js/motorista.js";
const ler = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("O formato antigo (uma agenda só) vira uma faixa", () => {
  assert.deepEqual(faixasDaAgenda({ dias: [1, 2, 3, 4, 5], hora: "07:00", alarme: true }), [{ dias: [1, 2, 3, 4, 5], hora: "07:00", alarme: true }]);
  assert.deepEqual(faixasDaAgenda(undefined), []);
  assert.deepEqual(faixasDaAgenda({}), []);
});
test("Duas faixas: seg a qui e sex a dom; dia repetido fica só na primeira; hora ruim é ignorada", () => {
  const f = faixasDaAgenda({ faixas: [{ dias: [5, 6, 7], hora: "09:30", alarme: false }, { dias: [1, 2, 3, 4, 5], hora: "07:00", alarme: true }, { dias: [1], hora: "xx" }] });
  assert.deepEqual(f, [{ dias: [1, 2, 3, 4], hora: "07:00", alarme: true }, { dias: [5, 6, 7], hora: "09:30", alarme: false }]);
});
test("No máximo 4 faixas", () => {
  const f = faixasDaAgenda({ faixas: [1, 2, 3, 4, 5, 6, 7].map((d) => ({ dias: [d], hora: "08:00" })) });
  assert.equal(f.length, 4);
});
test("O texto do cartão e o que vai para o Android", () => {
  const f = faixasDaAgenda({ faixas: [{ dias: [1, 2, 3, 4], hora: "07:00", alarme: true }, { dias: [5, 6, 7], hora: "09:00" }] });
  assert.equal(agendaEmTexto(f), "seg a qui às 07:00 · sex a dom às 09:00");
  assert.equal(faixasParaAndroid(f), "1,2,3,4|07:00|1;5,6,7|09:00|0");
  assert.equal(faixasParaAndroid([]), "");
});
test("O Android lê a lista (faixas), aceita o formato antigo e marca o próximo aviso entre todas", () => {
  const b = ler("android/app/src/main/java/br/com/meugastos/app/BolhaActivity.java"), a = ler("android/app/src/main/java/br/com/meugastos/app/Agenda.java");
  assert.ok(b.includes('getQueryParameter("faixas")') && b.includes("Agenda.salva(this, faixas)"));
  assert.ok(a.includes("static void salva(Context c, String faixas)") && a.includes("for (int off = 0; off <= 8; off++)"));
  assert.ok(ler("js/app.js").includes("faixas: l"));
});
