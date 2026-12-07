import test from "node:test";
import assert from "node:assert/strict";
import { saudeDoCarro, PECAS_DO_CARRO, pecasDoVeiculo, fichaDoCarro, fichaEmTexto, COMBUSTIVEIS } from "../js/motorista.js";

test("barra de quanto já rodou: rodou e usado desde a troca; contagem de em dia, perto e passou", () => {
  const s = saudeDoCarro(85000, { oleoKm: 80000, oleoCada: 10000, pecas: { pneus: { km: 30000 }, filtroCabine: { km: 84000 } } });
  const oleo = s.itens.find((x) => x.id === "oleo"), pneus = s.itens.find((x) => x.id === "pneus"), cab = s.itens.find((x) => x.id === "filtroCabine");
  assert.deepEqual([oleo.rodou, oleo.usado], [5000, 0.5]);
  assert.deepEqual([pneus.rodou, pneus.usado, pneus.nivel], [55000, 1, "passou"]);
  assert.deepEqual([cab.rodou, cab.falta, cab.nivel], [1000, 14000, "ok"]);
  assert.deepEqual([s.emDia, s.perto, s.passou, s.atencao], [2, 0, 1, 1]);
  // troca anotada num km acima do painel (painel velho): rodou não fica negativo
  assert.equal(saudeDoCarro(85000, { oleoKm: 85500 }).itens.find((x) => x.id === "oleo").rodou, 0);
});
test("carro elétrico não acompanha óleo, velas, correia nem filtros do motor", () => {
  const ids = pecasDoVeiculo("eletrico").map((p) => p.id);
  assert.ok(!ids.includes("oleo") && !ids.includes("velas") && !ids.includes("correia") && !ids.includes("filtroComb") && !ids.includes("filtroAr"));
  assert.ok(ids.includes("pneus") && ids.includes("pastilhas") && ids.includes("filtroCabine"));
  assert.equal(pecasDoVeiculo("flex").length, PECAS_DO_CARRO.length);
  const s = saudeDoCarro(85000, { oleoKm: 80000 }, "eletrico");
  assert.equal(s.itens.length, ids.length); assert.equal(s.geral, null);
});
test("ficha do carro: limpa o que veio errado e vira uma linha", () => {
  assert.deepEqual(fichaDoCarro({ marca: "  Fiat ", modelo: "Argo   Drive", ano: "2021", combustivel: "flex" }, 2026), { marca: "Fiat", modelo: "Argo Drive", ano: 2021, combustivel: "flex" });
  assert.deepEqual(fichaDoCarro({ ano: 1890, combustivel: "diesel" }, 2026), { marca: "", modelo: "", ano: null, combustivel: "" });
  assert.equal(fichaDoCarro({ ano: 2028 }, 2026).ano, null);
  assert.equal(fichaDoCarro({ ano: 2027 }, 2026).ano, 2027);
  assert.equal(fichaEmTexto({ marca: "Fiat", modelo: "Argo", ano: 2021, combustivel: "flex" }), "Fiat Argo 2021 · Flex");
  assert.equal(fichaEmTexto({ combustivel: "eletrico" }), "Elétrico");
  assert.equal(fichaEmTexto({}), "");
  assert.deepEqual(COMBUSTIVEIS.map(([, n]) => n), ["Flex", "Gasolina", "Etanol", "GNV", "Híbrido", "Elétrico"]);
});

test("sem km do painel ou sem nada anotado, nenhuma peça tem conta e a saúde geral fica vazia", () => {
  const s = saudeDoCarro(0, {});
  assert.equal(s.itens.length, PECAS_DO_CARRO.length); assert.equal(s.geral, null); assert.ok(s.itens.every((x) => x.nivel === "sem"));
});
test("óleo vem da troca já anotada; pastilhas do registro novo; a geral é a média do que sobra", () => {
  const s = saudeDoCarro(85000, { oleoKm: 80000, oleoCada: 10000, pecas: { pastilhas: { km: 60000, cada: 30000 } } });
  const oleo = s.itens.find((x) => x.id === "oleo"), past = s.itens.find((x) => x.id === "pastilhas");
  assert.equal(oleo.falta, 5000); assert.equal(oleo.resta, 0.5); assert.equal(oleo.nivel, "ok");
  assert.equal(past.falta, 5000); assert.equal(past.resta, 0.17);
  assert.equal(s.geral, 34); assert.equal(s.atencao, 0);
});
test("perto com 10% ou 1.000 km; passou quando o km já passou", () => {
  const s = saudeDoCarro(89500, { oleoKm: 80000, pecas: { pneus: { km: 30000 }, correia: { km: 20000, cada: 60000 } } });
  assert.equal(s.itens.find((x) => x.id === "oleo").nivel, "perto");
  assert.equal(s.itens.find((x) => x.id === "pneus").nivel, "passou");
  assert.equal(s.itens.find((x) => x.id === "correia").nivel, "passou");
  assert.equal(s.atencao, 3);
});
