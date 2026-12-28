import { test } from "node:test"; import assert from "node:assert/strict";
import * as T from "../js/treino.js"; import * as SA from "../js/saude.js"; import { corpo } from "../js/corpo.js";
const P = (o) => SA.limpaPerfil({ idade: 30, peso: 65, altura: 165, sexo: "f", ...o });
const perna = (d) => d.ex.filter((x) => ["agacha", "posterior", "perna1"].includes(T.exercicio(x.id).g)).length;
test("foco em glúteos: um dia só para eles, sem repetir exercício no dia e sem largar a parte de cima", () => {
  for (const local of ["casa", "academia"]) for (const dias of [1, 2, 3, 4, 5, 6]) for (const tempo of [20, 40, 60]) for (const nivel of ["novo", "medio", "atleta"]) for (const objetivo of ["ganhar", "perder"]) for (const dores of [[], ["joelho", "coluna"]]) {
    const p = P({ local, dias, tempo, nivel, objetivo, dores, foco: "gluteo" }), t = T.montaTreino(p); assert.equal(t.dias.length, dias);
    if (dias > 2) assert.ok(t.dias.some((d) => d.foco === "Glúteos") && t.dias.some((d) => d.foco === "Peito, costas e braços"));
    for (const d of t.dias) { assert.equal(new Set(d.ex.map((x) => x.id)).size, d.ex.length); assert.ok(d.ex.length >= 3, JSON.stringify([local, dias, tempo, d])); assert.ok(T.minutosDo(d, t.descanso) <= tempo); if (d.foco === "Glúteos") assert.ok(perna(d) >= 2, JSON.stringify(d)); for (const x of d.ex) assert.ok(!T.exercicio(x.id).dor.some((k) => dores.includes(k))); }
  }
});
test("cada foco monta um treino diferente, e a sugestão muda com quem treina", () => {
  assert.equal(new Set(SA.FOCOS.map(([foco]) => JSON.stringify(T.montaTreino(P({ foco, dias: 4, local: "academia" }))))).size >= 3, true);
  assert.deepEqual(["f", "m", ""].map(SA.focoSugerido), ["gluteo", "cima", "geral"]);
});
test("dias indicados pelo nível, com teto para quem precisa de cuidado", () => {
  assert.deepEqual(["novo", "medio", "forte", "atleta"].map((nivel) => T.diasIndicados(P({ nivel }))), [3, 4, 4, 5]); assert.equal(T.diasIndicados(P({ nivel: "atleta", idade: 65 })), 3);
  for (let n = 1; n < 7; n++) assert.ok(T.porDosDias(n).length > 20 && T.DIAS_BONS[n].length === n);
});
test("um dia a mais não repete a parte da véspera", () => {
  const t = T.montaTreino(P({ foco: "gluteo", dias: 3, local: "academia" }));   // seg glúteos, qua cima, sex pernas
  assert.equal(T.combinaCom(t, 6, "gluteo").tipo, "cima"); assert.equal(T.combinaCom(t, 0, "gluteo").tipo, "cima");
  const so = { dias: [{ dia: 3, foco: "Peito, costas e braços", ex: [] }] }; assert.deepEqual(T.combinaCom(so, 4, "gluteo"), { tipo: "gluteo", dia: 3 }); assert.equal(T.combinaCom(so, 6).tipo, "todo");
});
test("o corpo acende a parte escolhida", () => { const n = (f) => (corpo("f", f).match(/cp-z on/g) || []).length; assert.ok(n("geral") > n("pernas") && n("pernas") > n("gluteo") && n("gluteo") === 1 && n("cima") === 2); });
test("prazo do treino: em casa até o dia 2, e da academia em diante", () => {
  const p = P({ local: "casa" }), pl = { ...T.montaTreino(p), desde: "2026-12-28", ate: "2027-01-02", depois: "academia" }, g = T.limpaTreinos({ plano: pl }).plano;
  assert.equal(g.ate, "2027-01-02"); assert.equal(g.depois, "academia");
  assert.equal(T.validade(g, p, "2027-01-02").venceu, false); assert.deepEqual(T.validade(g, p, "2027-01-03"), { fim: "2027-01-02", venceu: true, meu: true, depois: "academia" });
  assert.equal(T.validade(g, { ...p, local: "academia" }, "2027-01-03").depois, "", "já está na academia");
  const o = T.prazos(g, p, "2026-12-28", "2027-04-10"); assert.deepEqual(o.map((x) => x[2]), ["2027-01-03", "2027-01-27", "2027-03-28", "2027-04-10"]); assert.equal(T.prazos(g, p, "2027-01-03")[0][2], "2027-01-03");
  assert.equal(T.limpaTreinos({ plano: { ...pl, ate: "xx", depois: "lua" } }).plano.ate, undefined);
});
test("treinar junto: a pessoa troca os dias de lugar antes de montar outro", () => {
  const p = P({ dias: 4, foco: "cima", local: "academia" }), t = T.montaTreino(p), c = t.dias[0], b = t.dias[1]; assert.notEqual(c.foco, b.foco); assert.equal(T.encaixaDia(t, p, b.dia, "baixo").jeito, "igual");
  const r = T.encaixaDia(t, p, c.dia, "baixo"); assert.equal(r.jeito, "trocou"); assert.equal(r.plano.dias.find((d) => d.dia === c.dia).foco, "Pernas e glúteos"); assert.equal(new Set(r.plano.dias.map((d) => d.dia)).size, 4);
  assert.equal(T.encaixaDia(t, p, 6, "baixo").jeito, "mudou"); assert.equal(T.encaixaDia(t, p, 6, "todo").jeito, "pos"); assert.equal(T.encaixaDia(t, p, 6, "todo").plano.dias.length, 5); assert.equal(T.encaixaDia(t, p, c.dia, "todo").jeito, "montou");
});
test("convite de treino juntos: vai e volta como texto, vira o ano e conta quem vai", async () => {
  const G = await import("../js/grupo.js"), dia = (x) => x.slice(0, 10), t = G.textoDoEncontro({ data: "2027-01-07", hora: "19:00", tipo: "baixo" }); assert.equal(t, "📅 Treino juntos: quinta, 07/01, às 19:00 · Pernas e glúteos");
  assert.deepEqual(G.leEncontro(t, "2026-12-31"), { data: "2027-01-07", hora: "19:00", tipo: "baixo", nome: "Pernas e glúteos" }); assert.equal(G.leEncontro("📅 Treino juntos: x, 31/02 · Corpo todo", "2026-12-31"), null); assert.equal(G.leEncontro("oi", "2026-12-31"), null);
  const m = (id, apelido, texto, eu = false) => ({ id, apelido, texto, eu, tipo: "texto", criado: "2026-12-31T10:00:00" }), l = [m(1, "Ana", t), m(2, "Bia", "oi"), m(3, "Bia", G.textoDoVou("2027-01-07"), true), m(4, "Bia", G.textoDoVou("2027-01-07"), true)];
  const g = G.juntaEncontros([], l, "2026-12-31", dia); assert.equal(g.length, 3); const [e] = G.encontros(g, dia); assert.deepEqual(e.vao.map((x) => x.apelido), ["Ana", "Bia"]); assert.ok(e.eu.id); assert.equal(e.meu, false);
  assert.equal(G.juntaEncontros(g, [m(9, "Ana", "oi")], "2026-12-31", dia).length, 3, "a conversa longa não apaga"); assert.equal(G.juntaEncontros(g, l, "2027-01-08", dia).length, 0, "passou o dia, sai");
});
test("ranking da semana: mais treinos ganha; no empate, quem não pulou exercício", async () => {
  const G = await import("../js/grupo.js"), dia = (x) => x.slice(0, 10), f = { foco: "Glúteos", min: 40, ex: [{ id: "hip-thrust", series: 3, max: 12 }] }, m = (id, apelido, texto) => ({ id, apelido, texto, tipo: "texto", criado: "2026-12-29T10:00:00" });
  const cheio = G.textoDoFeito("treino", 1, { ...f, tudo: true }); assert.deepEqual(G.leFeito(cheio), { tipo: "treino", n: 1, tudo: true }); assert.equal(G.leTreino(cheio).foco, "Glúteos"); assert.equal(G.leTreino(cheio).tudo, true);
  const p = G.placarDaSemana([m(1, "Ana", G.textoDoFeito("treino", 1, f)), m(2, "Bia", cheio), m(3, "Caio", G.textoDoFeito("treino", 2)), m(4, "Duda", G.textoDoFeito("treino", 1, f)), m(5, "Eva", G.textoDoFeito("agua", 5))], "2026-12-30", dia);
  assert.deepEqual(p.map((x) => x.apelido), ["Caio", "Bia", "Ana", "Duda", "Eva"]); assert.deepEqual(p.map((_, i) => G.lugar(p, i)), [1, 2, 3, 3, 5]);
});
