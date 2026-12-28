import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { REGIOES, BAIRROS, HORARIOS, regiaoDe, boasAgora, horariosDaRegiao, minhaMelhorHora, ehHoje, textoDosEventos } from "../js/regioes.js";
import { CIDADES, comoCostumaSer } from "../js/onde-rodar.js";
import { PONTOS_DE_DEMANDA as P } from "../js/eventos.js";
const TODOS = [...P, ...BAIRROS, ...CIDADES], r = (id) => regiaoDe(TODOS.find((l) => l.id === id));
test("Regiões: cada lugar cai na região certa e nenhuma fica vazia", () => {
  const certo = { tiete: "norte", barrafunda: "oeste", pinheiros: "oeste", congonhas: "sul", guarulhos: "guarulhos", cajamar: "osasco", paulista: "centro", republica: "centro", lapa: "oeste", santana: "norte", berrini: "sul", santoamaro: "sul", tatuape: "leste", itaquera: "leste", taboao: "taboao", embu: "taboao", cotia: "taboao", saocaetano: "abc", diadema: "abc", osasco: "osasco", jandira: "osasco", mogi: "guarulhos", santos: "praia", campinas: "interior" };
  for (const [id, k] of Object.entries(certo)) assert.equal(r(id), k, id);
  for (const [k] of REGIOES.slice(1)) { assert.ok(TODOS.some((l) => regiaoDe(l) === k), k); assert.ok(HORARIOS[k]?.length, k); }
  assert.equal(new Set(TODOS.map((l) => l.id)).size, TODOS.length);
});
test("Regiões: horário bom agora, inclusive depois da meia-noite", () => {
  const k = (d, h) => boasAgora(d, h).map((x) => x.k);
  assert.ok(k(3, 18).includes("oeste")); assert.ok(k(0, 1).includes("centro"), "1h de domingo ainda é a noite de sábado"); assert.ok(!k(2, 1).includes("centro"));
  assert.equal(horariosDaRegiao("oeste", 3, 18)[0].quando, "Seg a sex, 17h às 20h"); assert.equal(horariosDaRegiao("oeste", 3, 18)[0].agora, true); assert.deepEqual(horariosDaRegiao("todas", 3, 18), []);
});
test("Regiões: a melhor hora da pessoa só aparece com dados suficientes", () => {
  const o = (h, n) => ({ t: new Date(2026, 11, 20, h).getTime(), lat: -23.5614, lng: -46.7016, n }), nota = (x) => x.n;
  assert.equal(minhaMelhorHora("oeste", [o(18, "otima")], nota), null);
  const l = [...Array(6)].map((_, i) => o(18, i < 5 ? "otima" : "ruim")).concat([...Array(6)].map(() => o(12, "ruim")));
  assert.deepEqual(minhaMelhorHora("oeste", l, nota), { h: 18, n: 6, boas: 5 }); assert.equal(minhaMelhorHora("praia", l, nota), null); assert.ok(comoCostumaSer);
});
test("Regiões: hoje e o texto para os grupos, com Waze, link e teste grátis", () => {
  const e = { nome: "Show", quando: "Hoje, 21h", lat: -23.5, lng: -46.6, de: "2026-12-31", ate: "2027-01-01T06:00" };
  assert.equal(ehHoje(e, "2026-12-30", "2026-12-30T10:00"), false); assert.equal(ehHoje(e, "2027-01-01", "2027-01-01T01:00"), true);
  const t = textoDosEventos({ titulo: "Eventos", eventos: [e] }); assert.match(t, /waze\.com\/ul\?ll=-23\.5,-46\.6/); assert.match(t, /meugastos\.com\.br\/eventos/); assert.match(t, /7 dias grátis, sem cartão/);
});
test("Página pública de eventos: sem conta, sem localização e com o convite para testar", () => {
  const h = fs.readFileSync(new URL("../eventos/index.html", import.meta.url), "utf8"), j = fs.readFileSync(new URL("../eventos/pagina.js", import.meta.url), "utf8");
  assert.match(h, /#sou-motorista/); assert.match(h, /não garantia de corrida/); assert.ok(!/geolocation|supabase|localStorage/i.test(j + h));
});
