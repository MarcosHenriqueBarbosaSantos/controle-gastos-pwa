import test from "node:test";
import assert from "node:assert/strict";
import { painelAtual, avisoOleo } from "../js/motorista.js";

test("painelAtual: a leitura mais recente, mais os km das jornadas depois dela (v370)", () => {
  const so = (r) => r && { odo: r.odo, em: r.em, estimado: r.estimado };
  assert.equal(painelAtual(null, []), null);
  assert.deepEqual(so(painelAtual({ odo: 84000, em: 1 }, [])), { odo: 84000, em: 1, estimado: false });
  const turnos = [{ ini: 10, fim: 20, odoIni: 84000, odoFim: 84230 }, { ini: 30, fim: 40, odoIni: 84230 }];
  assert.deepEqual(so(painelAtual({ odo: 83000, em: 5 }, turnos)), { odo: 84230, em: 30, estimado: false });
  assert.deepEqual(so(painelAtual({ odo: 90000, em: 50 }, turnos)), { odo: 90000, em: 50, estimado: false });
});

test("v370: o painel anda com os km das jornadas e a pessoa pode corrigir (inclusive para menos)", () => {
  const j = (ini, km) => ({ ini, fim: ini + 5, km });
  const turnos = [j(100, 120), j(200, 80), { ...j(300, 40), deAntes: true }];
  const p = painelAtual({ odo: 84000, em: 50 }, turnos);
  assert.equal(p.odo, 84200); assert.equal(p.base, 84000); assert.equal(p.kmDepois, 200); assert.ok(p.estimado);
  assert.equal(p.em, 50, "o dia da leitura de verdade continua sendo o da anotação");
  // jornada antes da leitura não soma de novo
  assert.equal(painelAtual({ odo: 84500, em: 250 }, turnos).odo, 84500);
  // corrigir para menos vale: a leitura mais recente manda
  assert.equal(painelAtual({ odo: 83900, em: 400 }, turnos).odo, 83900);
  // o aviso de óleo usa o km estimado
  assert.equal(avisoOleo(painelAtual({ odo: 89000, em: 50 }, [j(100, 400), j(200, 300)]).odo, { oleoKm: 80000 }).nivel, "perto");
});

test("avisoOleo avisa perto da troca e quando já passou", () => {
  assert.equal(avisoOleo(85000, null), null);
  assert.equal(avisoOleo(0, { oleoKm: 80000 }), null);
  assert.deepEqual(avisoOleo(85000, { oleoKm: 80000 }), { prox: 90000, falta: 5000, cada: 10000, nivel: "ok" });
  assert.equal(avisoOleo(89200, { oleoKm: 80000 }).nivel, "perto");
  assert.equal(avisoOleo(90100, { oleoKm: 80000 }).nivel, "passou");
  assert.equal(avisoOleo(84500, { oleoKm: 80000, oleoCada: 5000 }).nivel, "perto");
});
