import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../js/treino.js";
import * as H from "../js/saude.js";
import * as V from "../js/vitorias.js";
const P = (x) => H.limpaPerfil({ sexo: "f", idade: 30, altura: 165, peso: 70, ...x });

test("todo plano fecha: nada repetido no dia, só com o que a pessoa tem, e nada que dói", () => {
  for (const local of ["casa", "academia"]) for (const dias of [1, 2, 3, 4, 5, 6]) for (const tempo of [20, 40, 60]) for (const dores of [[], ["joelho"], ["joelho", "coluna", "ombro", "punho"]]) for (const foco of ["geral", "pernas", "cima"]) for (const equipos of [[], ["halter", "elastico"]]) for (const objetivo of ["ganhar", "perder"]) {
    const p = P({ local, dias, tempo, dores, foco, equipos, objetivo, nivel: "medio" }), pl = T.montaTreino(p); assert.equal(pl.dias.length, dias);
    for (const d of pl.dias) { assert.ok(d.ex.length >= 3, JSON.stringify([local, dias, tempo, dores, foco, d.ex.length])); assert.equal(new Set(d.ex.map((x) => x.id)).size, d.ex.length);
      for (const x of d.ex) { const e = T.exercicio(x.id); assert.ok(!e.dor.some((y) => dores.includes(y)), e.id); if (local === "casa") assert.ok(e.onde.includes("c") && e.eq.split(" ").filter(Boolean).every((y) => equipos.includes(y)), e.id); } }
  }
});
test("todo exercício tem desenho que existe, com as duas posições completas", () => { for (const e of T.EXERCICIOS) { const p = T.POSES[e.des]; assert.ok(p, e.id); assert.ok(p[0].length === 7 && p[1].length === 7 && [...p[0], ...p[1]].flat().every((n) => n >= 0 && n <= 100), e.id); assert.ok(e.como.length === 3); } });
test("a carga sobe quando completa tudo, baixa quando não dá e repete no meio", () => {
  const p = P({ local: "academia", nivel: "medio" }), x = { id: "supino-maquina", series: 3, min: 8, max: 12 }, com = (s) => T.proxima([{ ex: [{ id: x.id, s }] }], x, p).carga;
  assert.equal(com([[20, 12], [20, 12], [20, 12]]), 22.5); assert.equal(com([[20, 6], [20, 5], [20, 8]]), 17.5); assert.equal(com([[20, 10], [20, 9], [20, 9]]), 20);
  assert.ok(T.cargaInicial("leg-press", P({ idade: 65 })) < T.cargaInicial("leg-press", P({}))); assert.equal(T.cargaInicial("agachamento", p), 0);
});
test("pular um dia não perde o treino: o da vez é o seguinte ao último feito", () => { const pl = T.montaTreino(P({ dias: 3 })); assert.equal(T.treinoDaVez(pl, []), 0); assert.equal(T.treinoDaVez(pl, [{ i: 0 }]), 1); assert.equal(T.treinoDaVez(pl, [{ i: 2 }]), 0); });
test("saúde: quem precisa de cuidado não recebe meta de emagrecer, e ninguém fica abaixo do piso", () => {
  assert.equal(H.metaDoDia(P({ idade: 16, objetivo: "perder" })).kcal, 0); assert.equal(H.metaDoDia(P({ cuidados: ["gestante"], objetivo: "perder" })).kcal, 0); assert.equal(H.metaDoDia(P({ cuidados: ["transtorno"] })).prot, 0);
  assert.equal(H.metaDoDia(P({ cuidados: ["doenca"], objetivo: "perder" })).objetivo, "manter"); assert.equal(H.metaDoDia(P({ peso: 46, objetivo: "perder" })).objetivo, "manter");
  for (const peso of [50, 70, 120, 200]) for (const idade of [18, 40, 80]) for (const sexo of ["f", "m"]) { const m = H.metaDoDia(P({ peso, idade, sexo, objetivo: "perder" })); assert.ok(m.kcal >= (sexo === "m" ? 1500 : 1200), `${peso} ${idade} ${sexo} ${m.kcal}`); assert.ok(m.prot <= 200); }
  assert.equal(H.metaDoDia(P({ peso: 0 })), null); assert.ok(!H.sobreSuplementos(P({ cuidados: ["doenca"] })).some((x) => x.lanca));
});
test("bioimpedância: lê o que tem nome do lado e não inventa", () => {
  const r = H.leBioimpedancia("Peso 82,4 kg\nPercentual de gordura: 24,3 %\nMassa muscular esquelética 35,1 kg\nGordura visceral 9"); assert.deepEqual([r.peso, r.gordura, r.musculo, r.visceral], [82.4, 24.3, 35.1, 9]);
  const n = H.leBioimpedancia("Cupom fiscal total 82,40"); assert.deepEqual([n.peso, n.gordura, n.musculo], [0, 0, 0]);
});
test("vitórias: conta pratos, treinos e dias; a semana fecha e a receita respeita o que a pessoa evita", () => {
  const v = V.limpaVitorias({ metas: ["contas", "treino", "comida", "nada"] }), d = { hoje: "2026-12-25", atrasadas: 0, slots: [{ data: "2026-12-22", ref: "a", feito: true }], feitos: [{ data: "2026-12-21" }, { data: "2026-12-23" }], treinosPorSemana: 2 };
  assert.equal(V.vitoriasDaSemana(v, d).completa, true); assert.equal(V.vitoriasDaSemana(v, { ...d, atrasadas: 1 }).completa, false); assert.equal(V.vitoriasDaSemana(V.limpaVitorias({}), d).completa, false);
  assert.equal(V.seguidas(["2026-12-14", "2026-12-07"], "2026-12-25"), 2); assert.ok(!Object.keys(V.receitaDoMerito("2026-12-21", { evitar: ["leite", "ovo"] }).ing).includes("leitecond"));
});
test("dado guardado estranho não quebra; o que é do corpo fica só no aparelho", () => {
  assert.deepEqual(T.limpaTreinos(null), { plano: null, feitos: [], andando: null }); assert.equal(T.limpaTreinos({ plano: { dias: [{ ex: [{ id: "nao-existe" }] }] }, andando: { i: 4, ini: 1 } }).andando, null);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), vida = readFileSync(new URL("../js/vida.js", import.meta.url), "utf8");
  assert.match(app, /SO_DO_APARELHO = \[[^\]]*"cg-saude"/); assert.ok(!/salvaPrefs|S\.prefs|uso\(/.test(vida));
});
