import test from "node:test";
import assert from "node:assert/strict";
import { calorDasOfertas, MIN_OFERTAS_QUADRADO, CORES_MAPA, faixaDoQuadrado, estiloDoQuadrado, legendaDoMapa, periodoDosDados, textoDosDados, centroDaRegiao, linkDaRua, dadosDoCartaoNoMapa, htmlCartaoOferta, celula } from "../js/mapa.js";

const q = (n, nivel) => ({ n, nivel, boas: 0, ruins: 0, lat: -23.55, lng: -46.63 });

test("menos de 3 ofertas: o quadrado fica cinza, seja qual for o nível", () => {
  assert.equal(MIN_OFERTAS_QUADRADO, 3);
  assert.equal(faixaDoQuadrado(q(1, "boa")), "poucos");
  assert.equal(faixaDoQuadrado(q(2, "ruim")), "poucos");
  assert.equal(faixaDoQuadrado(q(3, "boa")), "boa");
  assert.equal(faixaDoQuadrado(q(3, "ruim")), "ruim");
  assert.equal(faixaDoQuadrado(q(5, "media")), "media");
});
test("uma cor por significado e todas diferentes", () => {
  const cores = Object.values(CORES_MAPA);
  assert.equal(new Set(cores).size, 4);
  assert.equal(estiloDoQuadrado(q(4, "boa"), 4).cor, CORES_MAPA.boa);
  assert.equal(estiloDoQuadrado(q(4, "ruim"), 4).cor, CORES_MAPA.ruim);
  assert.equal(estiloDoQuadrado(q(4, "media"), 4).cor, CORES_MAPA.media);
  assert.equal(estiloDoQuadrado(q(2, "boa"), 4).cor, CORES_MAPA.poucos);
});
test("quadrados bem visíveis: preenchimento forte, cresce com as ofertas, borda fina; cinza mais leve", () => {
  const fraco = estiloDoQuadrado(q(3, "boa"), 12), forte = estiloDoQuadrado(q(12, "boa"), 12), cinza = estiloDoQuadrado(q(1, "boa"), 12);
  assert.ok(fraco.fillOpacity >= 0.38 && forte.fillOpacity <= 0.7 && forte.fillOpacity > fraco.fillOpacity);
  assert.ok(cinza.fillOpacity < fraco.fillOpacity);
  assert.equal(forte.weight, 1);
  assert.equal(estiloDoQuadrado(q(5, "boa"), 0).fillOpacity <= 0.7, true);
});
test("a legenda tem as quatro cores com texto curto", () => {
  const l = legendaDoMapa();
  assert.deepEqual(l.map((x) => x.faixa), ["boa", "media", "ruim", "poucos"]);
  assert.equal(l[0].texto, "Mais ganho"); assert.equal(l[2].texto, "Menos");
  assert.match(l[3].texto, /menos de 3/);
  l.forEach((x) => assert.equal(x.cor, CORES_MAPA[x.faixa]));
});
test("a data dos dados: do primeiro ao último dia das ofertas com lugar", () => {
  const t = (d) => new Date(2026, 10, d, 12).getTime(), fmt = (x) => `${String(new Date(x).getDate()).padStart(2, "0")}/11`;
  const p = periodoDosDados([{ t: t(20), lat: 1, lng: 1 }, { t: t(5), lat: 1, lng: 1 }, { t: t(1) }]);
  assert.deepEqual([p.de, p.ate, p.n], [t(5), t(20), 2]);
  assert.equal(textoDosDados(p, fmt), "Dados de 05/11 a 20/11");
  assert.equal(textoDosDados(periodoDosDados([{ t: t(7), lat: 1, lng: 1 }]), fmt), "Dados de 07/11");
  assert.equal(periodoDosDados([{ valor: 3 }]), null); assert.equal(textoDosDados(null, fmt), "");
});
test("o centro de uma região: onde as ofertas tocaram; sem oferta, onde o trajeto passou", () => {
  const bz = { [celula(-23.56, -46.65)]: "Bela Vista", [celula(-23.52, -46.62)]: "Santana" };
  const of = [{ lat: -23.5601, lng: -46.6501 }, { lat: -23.5603, lng: -46.6499 }, { lat: -23.52, lng: -46.62 }];
  const c = centroDaRegiao("Bela Vista", bz, of, []);
  assert.ok(Math.abs(c.lat + 23.5602) < 1e-6 && Math.abs(c.lng + 46.65) < 1e-6);
  assert.deepEqual(centroDaRegiao("Santana", bz, [], [{ lat: -23.52, lng: -46.62 }]), { lat: -23.52, lng: -46.62 });
  assert.equal(centroDaRegiao("Lugar nenhum", bz, of, of), null);
});
test("Ver rua é só um link (nunca abre sozinho)", () => {
  assert.equal(linkDaRua(-23.55, -46.63), "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-23.55,-46.63");
});
test("cartãozinho da corrida: valor, R$/km, hora, embarque e destino com ícone e cor", () => {
  const o = { t: new Date(2026, 10, 14, 9, 5).getTime(), valor: 18.4, km: 7.2, min: 19, app: "Uber", embarque: "Rua A, 10", destino: "Av. <B>, 20", lat: -23.55, lng: -46.63 };
  const c = dadosDoCartaoNoMapa(o, { geral: "otima", porKm: 2.56, porHora: 58.1 });
  assert.equal(c.hora, "09:05");
  const h = htmlCartaoOferta(c, { esc: (t) => String(t).replace(/</g, "&lt;"), brl: (n) => `R$ ${String(n).replace(".", ",")}` });
  assert.match(h, /oc-nota otima">Boa/); assert.match(h, /R\$ 18,4/); assert.match(h, /R\$ 2,56\/km/); assert.match(h, /7,2 km/);
  assert.match(h, /oc-rota emb"><i[^>]*>●<\/i>/); assert.match(h, /oc-rota dest"><i[^>]*>▼<\/i>/);
  assert.match(h, /Av\. &lt;B>/, "o texto do destino precisa ser escapado");
  assert.match(h, /map_action=pano[^"]*" target="_blank" rel="noopener">Ver rua/);
  const sem = htmlCartaoOferta(dadosDoCartaoNoMapa({ t: o.t, valor: 10, km: 5 }, { geral: "ruim", porKm: 2, porHora: null }));
  assert.ok(!/oc-rota|Ver rua/.test(sem), "sem embarque, destino e lugar, não mostra linhas vazias nem Ver rua");
});
test("o calor continua dando o mesmo nível (a faixa cinza é só do desenho)", () => {
  const c = calorDasOfertas([{ lat: -23.55, lng: -46.63, n: "otima" }], (o) => o.n);
  assert.equal(c[0].nivel, "boa"); assert.equal(faixaDoQuadrado(c[0]), "poucos");
});

import { readFileSync } from "node:fs";
test("a tela do Mapa: legenda dentro do mapa, frase tocável, Ver mais fechado e sem Street View automático", () => {
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const mapa = app.slice(app.indexOf("function paneMapa(host)"), app.indexOf("/** Salvar vídeo"));
  assert.match(mapa, /<div class="mapa-caixa"><div class="mapa-box" id="mapaBox">[^]*\$\{legendaDentro\}<\/div>/, "a legenda precisa ficar dentro da caixa do mapa");
  assert.match(mapa, /<button type="button" class="mapa-topo-resumo" id="mapaResumoTopo"/);
  assert.match(mapa, /\$\{mapaMaisAberto \? " open" : ""\}><summary>Ver mais</);
  assert.ok(!/streetview|pano/i.test(mapa), "o Street View não pode abrir sozinho");
  assert.ok(!/mapa-legenda/.test(mapa), "a legenda de fora do mapa voltou");
});
