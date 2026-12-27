import test from "node:test";
import assert from "node:assert/strict";
import { textoDoFeito, leFeito, textoDaReceita, leReceita, leTreino, quemFoiHoje, textoDoDiaDeTreino, placarDaSemana, conviteDoGrupo, nomeDoGrupo } from "../js/grupo.js";
import { agrupaSalas, ehGrupo } from "../js/salas.js";
import { EXERCICIOS, montaTreino, adaptaTreino, opcoesDe } from "../js/treino.js";
import { RECEITAS } from "../js/receitas.js";
import { limpaPerfil } from "../js/saude.js";

const dia = (iso) => iso.slice(0, 10), msg = (id, apelido, texto, criado, eu = false) => ({ id, apelido, texto, tipo: "texto", criado, eu });

test("o que se manda para o grupo volta inteiro na leitura", () => {
  assert.deepEqual(leFeito(textoDoFeito("treino", 3, { foco: "Corpo todo", min: 42, ex: [{ id: "leg-press", series: 3, max: 12 }] })), { tipo: "treino", n: 3 });
  assert.deepEqual(leFeito(textoDoFeito("dieta", 1)), { tipo: "dieta", n: 1 });
  assert.equal(leFeito("Treinei hoje!"), null); assert.equal(leFeito("🏋️ Treinei · 9º treino da semana"), null);
  assert.equal(leReceita(textoDaReceita("Omelete")), "Omelete");
});
test("placar: só a semana de agora, o maior número de cada pessoa e quem fez mais em cima", () => {
  const l = [msg(1, "Bia", textoDoFeito("treino", 5), "2026-11-08T10:00:00"), msg(2, "Bia", textoDoFeito("treino", 1), "2026-11-09T10:00:00"), msg(3, "Léo", textoDoFeito("treino", 2), "2026-11-11T10:00:00"), msg(4, "Eu", textoDoFeito("dieta", 4), "2026-11-14T08:00:00", true), msg(5, "Léo", "oi", "2026-11-14T08:00:00")];
  const p = placarDaSemana(l, "2026-11-14", dia);
  assert.deepEqual(p.map((x) => [x.apelido, x.treino, x.dieta]), [["Eu", 0, 4], ["Léo", 2, 0], ["Bia", 1, 0]]);
  assert.equal(p[0].hoje.dieta, true); assert.equal(p[1].hoje.treino, undefined);
});
test("qualquer dia de treino e qualquer receita cabem numa mensagem de 280 letras", () => {
  for (const local of ["casa", "academia"]) for (const dias of [2, 6]) for (const d of montaTreino(limpaPerfil({ local, dias, sexo: "m", idade: 30, peso: 80, altura: 180, objetivo: "ganhar", tempo: 60, nivel: "atleta" })).dias) assert.ok(textoDoDiaDeTreino(d).length <= 280);
  assert.ok(textoDoDiaDeTreino({ foco: "Tudo", ex: EXERCICIOS.map((e) => ({ id: e.id, series: 3, max: 12 })) }).length <= 280);
  RECEITAS.forEach((r) => assert.ok(textoDaReceita(r.nome).length <= 280));
});
test("o grupo não aparece nas salas dos motoristas, e o convite leva link e código", () => {
  const g = { id: "a", nome: "💪 Turma", tipo: "privada" }, s = { id: "b", nome: "Irmãos", tipo: "privada" };
  assert.ok(ehGrupo(g) && !ehGrupo(s)); assert.deepEqual(agrupaSalas([g, s]).privada, [s]); assert.equal(nomeDoGrupo(g), "Turma");
  assert.match(conviteDoGrupo("Turma", "ABC123"), /#grupo=ABC123.*código ABC123/);
});
test("treino compartilhado: o amigo lê os mesmos exercícios, e cabe em 280 letras", () => {
  const ex = EXERCICIOS.map((e) => ({ id: e.id, series: 3, max: 12 }));
  for (let i = 0; i + 3 <= ex.length; i += 3) assert.deepEqual(leTreino(textoDoDiaDeTreino({ foco: "Peito, costas e braços", ex: ex.slice(i, i + 3) })), { foco: "Peito, costas e braços", min: 0, ex: ex.slice(i, i + 3) });
  const cheio = textoDoFeito("treino", 7, { foco: "Peito, costas e braços", min: 240, ex }); assert.ok(cheio.length <= 280); assert.equal(leFeito(cheio).n, 7); assert.equal(leTreino(cheio).min, 240);
  assert.equal(leTreino("🏋️ Treinei · 1º treino da semana"), null); assert.equal(leTreino("📋 Treino: X · nada disso existe 3x12"), null);
});
test("treino do amigo se ajusta: em casa e com dor no joelho não entra nada de academia nem que force", () => {
  const p = limpaPerfil({ local: "casa", dias: 3, sexo: "f", idade: 40, peso: 70, altura: 165, tempo: 40, nivel: "nunca", dores: ["joelho"] }), r = adaptaTreino(["leg-press", "agachamento", "supino"], p);
  assert.ok(r.trocados >= 1); r.ex.forEach((x) => { const e = EXERCICIOS.find((y) => y.id === x.id); assert.ok(opcoesDe(e.g, p).some((y) => y.id === x.id)); }); assert.equal(new Set(r.ex.map((x) => x.id)).size, r.ex.length);
});
test("quem foi treinar hoje, em uma frase", () => {
  const p = (apelido, treino, eu = false) => ({ apelido, eu, hoje: treino ? { treino } : {} });
  assert.equal(quemFoiHoje([p("Bia", true), p("Léo", false)]), "Hoje treinou Bia"); assert.equal(quemFoiHoje([p("Eu", true, true), p("Bia", true)]), "Hoje treinaram Bia e você"); assert.equal(quemFoiHoje([p("Bia", false)]), "Ninguém treinou hoje ainda");
});
