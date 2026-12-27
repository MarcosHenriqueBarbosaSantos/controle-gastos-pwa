import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AREAS, areaAoAbrir, abreEmValido, htmlHub, htmlArea } from "../js/areas.js";
import { limpaPerfil, metaDoDia, partesDaMeta } from "../js/saude.js";
import { kcalDaAtividade, extraDoDia } from "../js/comida.js";
import { VEZES, noPrato, receitaDe } from "../js/receitas.js";
import { entendePrecos, melhorParaALista } from "../js/mercado.js";
const le = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("abrir o app: quatro áreas, a menos que a pessoa escolha outra ou esteja rodando", () => {
  assert.equal(areaAoAbrir({}), "hub");
  assert.equal(areaAoAbrir({ preferida: "fin" }), ""); assert.equal(areaAoAbrir({ preferida: "mot" }), "");
  assert.equal(areaAoAbrir({ preferida: "comida" }), "comida");
  assert.equal(areaAoAbrir({ jornada: true, preferida: "treino" }), "");
  assert.equal(areaAoAbrir({ sessao: "treino" }), "treino", "recarregar volta onde estava");
  assert.equal(areaAoAbrir({ sessao: "" }), "");
  assert.equal(abreEmValido("lixo"), "");
});
test("a tela inicial tem os quatro blocos e não deixa entrar código no nome", () => {
  const h = htmlHub({ oi: "Bom dia", nome: "<img src=x>", vivo: {} });
  assert.deepEqual([...h.matchAll(/data-area="(\w+)"/g)].map((m) => m[1]).sort(), Object.keys(AREAS).sort());
  assert.ok(!h.includes("<img"));
});
test("o filtro da área mostra só o grupo escolhido", () => {
  const grupos = [{ id: "a", nome: "Um", itens: [["x", "1", "Xis", ""]] }, { id: "b", nome: "Dois", itens: [["y", "2", "Ípsilon", ""]] }];
  const tudo = htmlArea({ titulo: "T", topo: "", grupos }), so = htmlArea({ titulo: "T", topo: "", grupos, filtro: "b" });
  assert.ok(tudo.includes('data-ar="x"') && tudo.includes('data-ar="y"'));
  assert.ok(!so.includes('data-ar="x"') && so.includes('data-ar="y"'));
});
test("areas.js funciona sem internet e a Jornada tem o caminho de volta", () => {
  assert.match(le("sw.js"), /js\/areas\.js/);
  assert.match(le("js/app.js"), /#modoAreas, \[data-areas\]/);
});
test("a meta explicada soma o mesmo número da meta", () => {
  const p = limpaPerfil({ sexo: "m", idade: 28, altura: 178, peso: 78, objetivo: "ganhar", dias: 5, rotina: "pe" });
  assert.ok(metaDoDia(p).kcal > metaDoDia({ ...p, rotina: "sentado" }).kcal, "quem anda mais gasta mais");
  assert.ok(partesDaMeta(p));
});
test("mexer-se além do treino soma só no dia, pela metade para quem quer perder, com limite", () => {
  const k = kcalDaAtividade(7, 60, 78), l = [{ data: "2026-12-26", kcal: k }, { data: "2026-12-25", kcal: 300 }];
  assert.equal(k, 470);
  assert.equal(extraDoDia(l, "2026-12-26"), 470);
  assert.equal(extraDoDia(l, "2026-12-26", "perder"), 240);
  assert.equal(extraDoDia([{ data: "d", kcal: 5000 }], "d"), 1000);
});
test("de 2 a 6 refeições por dia, sem repetir, e a porção cresce com o prato", () => {
  for (const n of [2, 3, 4, 5, 6]) { assert.equal(VEZES[n].length, n); assert.equal(new Set(VEZES[n]).size, n); }
  const r = receitaDe("frango-panela"), a = noPrato(r, 1), b = noPrato(r, 1.5);
  assert.ok(a.length > 0 && a.length === b.length); assert.notDeepEqual(a, b);
});
test("preço dito vira preço; quantidade continua sendo item", () => {
  assert.deepEqual(entendePrecos("arroz 5,90 no Assaí e feijão 8 reais").map((x) => [x.nome, x.preco, x.mercado]), [["Arroz", 5.9, "Assaí"], ["Feijão", 8, "Assaí"]]);
  assert.equal(entendePrecos("leite 5 e 90 no assaí")[0].preco, 5.9);
  for (const f of ["5 leites", "leite 5 e 10 ovos", "arroz, feijão e leite"]) assert.deepEqual(entendePrecos(f), [], f);
});
test("sem preço em dois mercados, o app não inventa um vencedor", () => {
  assert.ok(!melhorParaALista([{ id: "1", nome: "Arroz", qtd: 1 }], { itens: new Map(), mercados: new Map() }, [{ id: "a", nome: "A" }, { id: "b", nome: "B" }]));
  assert.ok(!melhorParaALista([], null, []));
});
