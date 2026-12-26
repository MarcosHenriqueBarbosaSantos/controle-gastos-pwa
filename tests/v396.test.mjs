import test from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/saude.js";
import * as T from "../js/treino.js";
import * as V from "../js/vitorias.js";
import { avisosDeCozinhar, HORAS_PADRAO, RECEITAS } from "../js/receitas.js";
import { lembreteDeCozinhar, avisoDeCozinhar } from "../supabase/functions/avisos/mensagem.js";
const P = (x) => H.limpaPerfil({ sexo: "m", idade: 28, altura: 178, peso: 80, dias: 5, ...x });

test("minha meta: vale o que a pessoa digitou, dentro do que é seguro, e some quando volta para a calculada", () => {
  const c = H.metaCalculada(P({})), l = H.limitesDaMeta(P({})), m = H.metaDoDia(P({ kcalSua: 3000, protSua: 170 }));
  assert.deepEqual([m.kcal, m.prot, m.sua], [3000, 170, true]); assert.equal(H.metaDoDia(P({})).kcal, c.kcal); assert.ok(!H.metaDoDia(P({})).sua);
  assert.equal(H.metaDoDia(P({ kcalSua: 800 })).kcal, l.kcal[0]); assert.equal(H.metaDoDia(P({ protSua: 400 })).prot, l.prot[1]); assert.ok(l.kcal[0] >= 1500);
});
test("minha meta: quem precisa de um profissional não digita, e quem está magro não fica abaixo do gasto", () => {
  for (const x of [{ idade: 16 }, { cuidados: ["gestante"] }, { cuidados: ["transtorno"] }]) { assert.equal(H.limitesDaMeta(P(x)), null); assert.equal(H.metaDoDia(P({ ...x, kcalSua: 1500, protSua: 200 })).kcal, 0); }
  const doente = P({ cuidados: ["doenca"], kcalSua: 1500, protSua: 200 }); assert.equal(H.limitesDaMeta(doente), null); assert.equal(H.metaDoDia(doente).prot, 0);
  const magro = P({ peso: 55, kcalSua: 1500 }); assert.ok(H.metaDoDia(magro).kcal >= H.metaCalculada(magro).gasto);
});
test("a faixa segura sempre cabe a meta calculada", () => {
  for (const sexo of ["f", "m"]) for (const peso of [48, 70, 110, 180]) for (const idade of [18, 45, 80]) for (const objetivo of ["perder", "ganhar", "manter"]) for (const nivel of ["novo", "atleta"]) for (const dias of [1, 6]) {
    const p = P({ sexo, peso, idade, objetivo, nivel, dias, altura: 160 }), m = H.metaCalculada(p), l = H.limitesDaMeta(p); if (!l) continue;
    assert.ok(m.kcal >= l.kcal[0] && m.kcal <= l.kcal[1] && m.prot >= l.prot[0] && m.prot <= l.prot[1], JSON.stringify([p, m, l]));
  }
});
test("atleta: come e treina mais, no mesmo tempo, menos quando a saúde pede calma", () => {
  const a = P({ nivel: "atleta", objetivo: "ganhar", local: "academia" }), f = P({ nivel: "forte", objetivo: "ganhar", local: "academia" });
  assert.ok(H.metaDoDia(a).kcal > H.metaDoDia(f).kcal && H.metaDoDia(a).prot > H.metaDoDia(f).prot); assert.equal(H.metaDoDia(a).prot, Math.round((80 * 2) / 5) * 5);
  for (const tempo of [40, 60]) { const pa = T.montaTreino({ ...a, tempo }), pf = T.montaTreino({ ...f, tempo }); assert.ok(pa.dias[0].ex[0].series > pf.dias[0].ex[0].series);
    for (const d of pa.dias) { assert.ok(d.ex.length >= 3); assert.ok(T.minutosDo(d, pa.descanso) <= T.minutosDo(pf.dias[0], pf.descanso) + 10, `${tempo}: ${T.minutosDo(d, pa.descanso)}`); } }
  assert.equal(T.volume(P({ nivel: "atleta", cuidados: ["doenca"] })).series, 2); assert.equal(H.metaDoDia(P({ nivel: "atleta", cuidados: ["doenca"] })).prot, 0);
});
test("dia completo: só o que cabia hoje conta, e contas em dia sozinha não fecha", () => {
  const h = "2026-12-26", d = { hoje: h, lancamentos: [{ data: h }], atrasadas: 0, slots: [{ data: h, ref: "a", feito: true }], feitos: [], treinoHoje: false };
  assert.equal(V.vitoriaDoDia(d).completo, true); assert.equal(V.vitoriaDoDia({ ...d, treinoHoje: true }).completo, false); assert.equal(V.vitoriaDoDia({ ...d, atrasadas: 1 }).completo, false);
  assert.equal(V.vitoriaDoDia({ ...d, slots: [] }).completo, false); assert.equal(V.vitoriaDoDia({ hoje: h }).completo, false);
});
test("aviso de cozinhar: cada hora de comer cai em uma passada só, e o texto diz o prato", () => {
  const r = RECEITAS[0], l = avisosDeCozinhar([{ data: "2026-12-26", ref: "a", id: r.id, feito: false }, { data: "2026-12-26", ref: "j", id: r.id, feito: true }], HORAS_PADRAO);
  assert.equal(l.length, 1); assert.deepEqual([l[0].hora, l[0].nome], ["12:00", r.nome]);
  for (let t = 100; t < 1440; t += 5) { const hora = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`, c = { avisar: true, avisos: [{ ...l[0], hora }] };
    let n = 0; for (let h = 0; h < 24; h++) if (lembreteDeCozinhar(c, "2026-12-26", h * 60 + 15)) n++; assert.equal(n, 1, hora); }
  const x = lembreteDeCozinhar({ avisar: true, avisos: l }, "2026-12-26", 675), a = avisoDeCozinhar(x, "https://app.exemplo/"); assert.equal(a.titulo, "Hora de preparar o almoço"); assert.ok(a.corpo.includes(r.nome) && a.url.includes("atalho=cozinhar"));
  assert.equal(lembreteDeCozinhar({ avisar: false, avisos: l }, "2026-12-26", 675), null); assert.equal(lembreteDeCozinhar({ avisar: true, avisos: l }, "2026-12-27", 675), null);
});

test("perna nunca some do treino, nem para quem quer foco em cima; e o dia de descanso existe", () => {
  for (const local of ["casa", "academia"]) for (const foco of ["geral", "cima", "pernas"]) for (const dias of [1, 2, 3, 4, 5, 6]) for (const tempo of [20, 40, 60]) for (const objetivo of ["perder", "ganhar"]) for (const nivel of ["novo", "medio", "atleta"]) {
    const pl = T.montaTreino(P({ local, foco, dias, tempo, objetivo, nivel })), g = pl.dias.flatMap((d) => d.ex.map((x) => T.exercicio(x.id).g)), n = g.filter((x) => ["agacha", "perna1", "posterior"].includes(x)).length;
    assert.ok(n >= Math.min(2, dias), JSON.stringify([local, foco, dias, tempo, objetivo, nivel, n])); assert.ok(g.includes("empurra") && g.includes("puxa") || dias === 1, JSON.stringify([local, foco, dias, tempo]));
    assert.equal(new Set(pl.dias.map((d) => d.dia)).size, dias);
  }
});
test("treino tem prazo: 3 meses para quem começa, 2 para os outros, e o próximo muda exercícios", () => {
  const p = P({ local: "academia" }), a = { ...T.montaTreino(p), desde: "2026-10-01" };
  assert.deepEqual(T.validade(a, p, "2026-12-01"), { meses: 3, fim: "2026-12-30", venceu: false }); assert.equal(T.validade(a, { ...p, nivel: "medio" }, "2026-12-01").venceu, true); assert.equal(T.validade({ dias: [] }, p, "2026-12-01"), null);
  const b = T.montaTreino(p, a), ids = (x) => new Set(x.dias.flatMap((d) => d.ex.map((y) => y.id))), novos = [...ids(b)].filter((x) => !ids(a).has(x)); assert.ok(novos.length >= 4, novos.join()); assert.equal(b.dias.length, a.dias.length);
  assert.equal(T.limpaTreinos({ plano: a }).plano.desde, "2026-10-01"); assert.equal(T.limpaTreinos({ plano: { ...a, desde: "x" } }).plano.desde, "");
});
test("voltar depois de 3 semanas parado: carga menor; o próximo dia de treino é dito certo", () => {
  const p = P({ local: "academia", nivel: "medio" }), x = { id: "supino-maquina", series: 3, min: 8, max: 12 }, f = [{ data: "2026-11-01", ex: [{ id: x.id, s: [[40, 12], [40, 12], [40, 12]] }] }];
  assert.equal(T.proxima(f, x, p, "2026-11-04").carga, 42.5); assert.equal(T.proxima(f, x, p, "2026-12-01").carga, 32.5);
  const pl = { dias: [{ dia: 1 }, { dia: 4 }] }; assert.deepEqual(T.diaDeTreinar(pl, "2026-12-26"), { falta: 2, dia: 1 }); assert.equal(T.diaDeTreinar(pl, "2026-12-28").falta, 0);
});
