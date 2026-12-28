import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ida, comoCostumaSer, votou, fraseDosVotos, emOrdem, foraDaRegiao, MINIMO } from "../js/onde-rodar.js";
import { PONTOS_DE_DEMANDA as P } from "../js/eventos.js";
const G = P.find((p) => p.id === "guarulhos"), C = P.find((p) => p.id === "congonhas"), SE = { lat: -23.5505, lng: -46.6333 };
const as = (h) => new Date(2026, 11, 20, h, 10).getTime(), nota = (o) => o.n;
test("Onde rodar: a ida da Sé a Guarulhos é uma estimativa plausível, com o custo do carro", () => {
  const i = ida(SE, G, 0.6);
  assert.ok(i.km >= 24 && i.km <= 34, String(i.km)); assert.ok(i.min >= 35 && i.min <= 70, String(i.min)); assert.ok(Math.abs(i.custo - i.km * 0.6) < 0.4);
  assert.equal(ida(SE, G, 0).custo, null, "sem o custo do carro não inventa valor"); assert.equal(ida(null, G, 1), null); assert.ok(ida(G, G, 1).min >= 1);
});
test("Onde rodar: com poucas ofertas diz que não sabe; com várias, conta as boas só daquele horário", () => {
  const o = (h, n) => ({ t: as(h), lat: G.lat, lng: G.lng, n });
  assert.equal(comoCostumaSer(G, [], 18, nota).sabe, false);
  assert.equal(comoCostumaSer(G, Array.from({ length: MINIMO - 1 }, () => o(18, "otima")), 18, nota).sabe, false);
  const l = [o(17, "otima"), o(18, "otima"), o(18, "otima"), o(19, "ruim"), o(18, "mediana"), o(9, "ruim"), o(9, "ruim")];
  const r = comoCostumaSer(G, l, 18, nota); assert.deepEqual([r.sabe, r.n, r.boas, r.tom], [true, 5, 3, "bom"]);
  assert.equal(comoCostumaSer(C, l, 18, nota).n, 0, "oferta de Guarulhos não conta para Congonhas");
  assert.equal(comoCostumaSer(G, Array.from({ length: 5 }, (_, i) => o(i % 2 ? 23 : 0, "ruim")), 0, nota).tom, "fraco", "23h e 0h são vizinhas");
});
test("Onde rodar: o voto da pessoa fica guardado e vira uma frase", () => {
  const a = votou(undefined, "guarulhos", true, 1), b = votou(a, "guarulhos", false, 2);
  assert.equal(a.guarulhos.length, 1); assert.equal(fraseDosVotos(a, "guarulhos"), "Na sua última ida, valeu."); assert.equal(fraseDosVotos(b, "guarulhos"), "Para você, valeu 1 de 2 vezes."); assert.equal(fraseDosVotos({}, "x"), "");
  let m = {}; for (let i = 0; i < 30; i++) m = votou(m, "x", true, i); assert.equal(m.x.length, 20);
});
test("Onde rodar: ordem por distância e aviso de quem está longe", () => {
  assert.equal(emOrdem(P, G)[0].id, "guarulhos"); assert.equal(emOrdem(P, null)[0].id, P[0].id);
  assert.equal(foraDaRegiao(P, SE), false); assert.equal(foraDaRegiao(P, { lat: -22.9, lng: -43.2 }), true); assert.equal(foraDaRegiao(P, null), false);
});
test("Onde rodar: a localização só é pedida no toque e a privacidade diz isso", () => {
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), priv = fs.readFileSync(new URL("../site/privacidade.html", import.meta.url), "utf8");
  assert.equal((app.match(/geolocation\.getCurrentPosition/g) || []).length, 1); assert.match(app, /\$\("orLoc"\)\.onclick/); assert.match(priv, /Ver a distância/);
});
import { DICAS, pontoDaSala, bairroBomPorPerto } from "../js/onde-rodar.js";
import { distM } from "../js/mapa.js";
test("Onde rodar: cada ponto tem sala no banco e os lugares próximos ficam mesmo por perto", () => {
  const sql = fs.readFileSync(new URL("../supabase/salas.sql", import.meta.url), "utf8");
  for (const p of P) { const d = DICAS[p.id]; assert.ok(sql.includes(`('${d.sala}', 'local'`), p.id); assert.equal(pontoDaSala(d.sala), p.id); for (const x of d.perto) assert.ok(distM(p, x) < 12000, x.nome); }
  assert.equal(pontoDaSala("Uber SP"), "");
});
test("Onde rodar: indica o bairro bom por perto só com três ofertas boas naquele horário", () => {
  const o = (n, h = 18) => ({ t: as(h), lat: -23.4628, lng: -46.5333, bairro: "Centro", n });
  assert.equal(bairroBomPorPerto(G, [o("otima"), o("otima"), o("ruim")], 18, nota), null);
  assert.deepEqual(bairroBomPorPerto(G, [o("otima"), o("otima"), o("otima")], 18, nota), { nome: "Centro", boas: 3 });
  assert.equal(bairroBomPorPerto(G, [o("otima", 9), o("otima", 9), o("otima", 9)], 18, nota), null);
});

import { CIDADES, recadoDaEpoca, contaDeIr } from "../js/onde-rodar.js";
test("Onde rodar: cidades, época e a conta da volta vazia", () => {
  assert.equal(new Set([...P, ...CIDADES].map((c) => c.id)).size, P.length + CIDADES.length);
  const km = (id) => ida(SE, CIDADES.find((c) => c.id === id), 0.6).km;
  assert.ok(km("santos") > 60 && km("santos") < 90, String(km("santos"))); assert.ok(km("campinas") > 85 && km("campinas") < 120, String(km("campinas"))); assert.ok(km("jandira") < 45);
  assert.match(recadoDaEpoca("praia", "2026-12-28"), /costuma encher/); assert.equal(recadoDaEpoca("praia", "2026-08-12"), ""); assert.match(recadoDaEpoca("interior", "2026-08-15"), /Fim de semana/); assert.equal(recadoDaEpoca("perto", "2026-12-28"), "");
  assert.deepEqual(contaDeIr({ km: 70 }, 0.6, 2), { vazio: 84, corrida: 182 }); assert.equal(contaDeIr(null, 1, 2), null); assert.equal(contaDeIr({ km: 70 }, 0, 2), null);
});

import { tempoDeIda } from "../js/onde-rodar.js";
test("Onde rodar: tempo em horas quando passa de uma", () => assert.deepEqual([50, 60, 65, 220].map(tempoDeIda), ["50 min", "1 h", "1 h 05", "3 h 40"]));

import { eventosProntos } from "../js/onde-rodar.js";
test("Onde rodar: os eventos prontos estão completos, com fonte, e somem quando acabam", () => {
  const d = JSON.parse(fs.readFileSync(new URL("../dados/eventos.json", import.meta.url), "utf8"));
  assert.equal(new Set(d.eventos.map((e) => e.id)).size, d.eventos.length);
  for (const e of d.eventos) assert.equal(eventosProntos({ eventos: [e] }, `${e.de}T00:00`).length, 1, `evento incompleto: ${e.id}`);
  const e = { id: "a", nome: "A", g: "praia", lat: -23, lng: -46, quando: "x", de: "2026-12-31", ate: "2027-01-01T06:00", fonte: "https://x.y" }, n = (x, t) => eventosProntos({ eventos: [x] }, t).length;
  assert.equal(n(e, "2026-12-26T10:00"), 0); assert.equal(n(e, "2026-12-27T10:00"), 1); assert.equal(n(e, "2027-01-01T06:01"), 0);
  assert.equal(n({ ...e, fonte: "javascript:1" }, "2026-12-31T10:00"), 0); assert.equal(n({ ...e, lat: "x" }, "2026-12-31T10:00"), 0); assert.deepEqual(eventosProntos(null, "2026-12-31T10:00"), []);
});

import { costumeDaHora, ideiaParaAgora } from "../js/onde-rodar.js";
test("Onde rodar: a ideia para agora segue evento, depois o histórico da pessoa, depois o costume da hora", () => {
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) assert.ok(P.some((p) => p.id === costumeDaHora(d, h)[0]), `${d} ${h}`);
  assert.equal(costumeDaHora(6, 2)[0], "pinheiros", "2h de sábado é noite de sexta");
  const pontos = P, data = new Date(2026, 11, 31, 23, 50), ev = { id: "e", nome: "Fogos", g: "praia", lat: -23.97, lng: -46.333, quando: "Meia-noite", pico: "2027-01-01T00:20" }, santos = { lat: -23.96, lng: -46.33 };
  assert.equal(ideiaParaAgora({ de: santos, data, eventos: [ev], pontos }).id, "e"); assert.notEqual(ideiaParaAgora({ de: SE, data, eventos: [ev], pontos }).id, "e", "evento a 70 km não é ideia para agora");
  const of = Array.from({ length: 6 }, () => ({ t: as(23), lat: C.lat, lng: C.lng, n: "otima" }));
  assert.equal(ideiaParaAgora({ de: SE, data, ofertas: of, nota, pontos }).id, "congonhas");
  assert.equal(ideiaParaAgora({ de: { lat: -22.9, lng: -43.2 }, data, pontos }), null);
});
