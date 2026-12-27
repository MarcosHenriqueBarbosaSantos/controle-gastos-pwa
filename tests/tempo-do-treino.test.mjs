import test from "node:test";
import assert from "node:assert/strict";
import { montaTreino, montaDia, minutosDo, TIPOS_DE_DIA } from "../js/treino.js";
import { limpaPerfil } from "../js/saude.js";

test("o treino montado cabe no tempo que a pessoa pediu, em qualquer combinação", () => {
  for (const tempo of [20, 40, 60]) for (const local of ["casa", "academia"]) for (const objetivo of ["perder", "ganhar", "manter"]) for (const nivel of ["novo", "medio", "forte", "atleta"]) for (const foco of ["geral", "pernas", "cima"]) for (const dias of [1, 2, 3, 4, 5, 6]) {
    const p = limpaPerfil({ tempo, local, objetivo, nivel, dias, foco, idade: 30, sexo: "m", peso: 80, altura: 175 }), t = montaTreino(p);
    for (const d of [...t.dias, ...TIPOS_DE_DIA.map(([k]) => montaDia(p, k))]) { assert.ok(minutosDo(d, t.descanso) <= tempo, `${tempo} min virou ${minutosDo(d, t.descanso)}: ${JSON.stringify({ local, objetivo, nivel, dias })}`); assert.ok(d.ex.length >= 3); }
  }
});
