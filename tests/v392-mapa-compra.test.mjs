import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as MC from "../js/mercado.js";
import { desenhoDoGasto } from "../js/desenhos.js";
import { cameraDoFilme, estiloEscuro } from "../js/mapa3d.js";
import { compraDetalhada, custoDaCompra, fraseDoUso, marcaDaCompra, itensDaCompra, montaSemana, INGREDIENTES, RECEITAS, precosDigitados, compraDoPratoAMais, faixaDaSemana, fraseDoValor } from "../js/receitas.js";
const quadros = Array.from({ length: 600 }, (_, i) => ({ lat: -23.6 + i / 6000, lng: -46.7 + i / 6000 })), inteiro = { lng: -46.65, lat: -23.55, zoom: 11 };
test("câmera: segue o carro de perto e termina no trajeto inteiro, sem salto entre quadros", () => {
  const a = cameraDoFilme(quadros, 0.5, 0, inteiro), z = cameraDoFilme(quadros, 1, 1, inteiro);
  assert.ok(Math.abs(a.center[1] - quadros[300].lat) < 0.002 && a.zoom > 13 && a.pitch > 50);
  assert.ok(Math.abs(z.zoom - 11) < 1e-9 && Math.abs(z.center[0] + 46.65) < 1e-9 && z.bearing === 0);
  let ant = cameraDoFilme(quadros, 0, 0, inteiro); for (let i = 1; i <= 360; i++) { const c = cameraDoFilme(quadros, i / 360, 0, inteiro); assert.ok(Math.abs(c.center[0] - ant.center[0]) < 0.001 && Math.abs(c.zoom - ant.zoom) < 0.05); ant = c; }
});
test("estilo do mapa: camadas com filtro e tinta certos, crédito das ruas, sem nomes no vídeo", () => {
  const e = estiloEscuro(); for (const l of e.layers) { assert.ok(l.paint && !("minzoom" in l.paint), l.id); if (l.type === "symbol") assert.ok(l.layout["text-field"] && typeof l.layout["text-size"] !== "string"); }
  assert.match(e.sources.ruas.attribution, /OpenStreetMap/); assert.ok(!estiloEscuro({ nomes: false }).layers.some((l) => l.type === "symbol"));
});
test("motor do mapa vem do nosso site, com a licença, e o mapa antigo continua de reserva", () => {
  for (const f of ["vendor/maplibre-gl.js", "vendor/maplibre-gl.css", "vendor/LICENSE-maplibre.txt"]) assert.ok(existsSync(f), f);
  assert.match(readFileSync("js/app.js", "utf8"), /if \(dadosGl\.sempre\(\)\) mapaAntigo\(\)/); const vt = readFileSync("js/video-turno.js", "utf8");
  assert.match(vt, /if \(f && f !== "demorou"\) return f;[\s\S]{0,140}return carregaFundo\(prep, dpr\);/);   // não abriu ou demorou: o mapa parado de antes
  assert.match(vt, /canvas\.closest\("dialog"\)\?\.open === false/);   // fechou o quadro no meio: para de gravar
  assert.match(vt, /finally \{ fundo\.fecha\?\.\(\)/);   // gravação que falha não deixa o mapa 3D aberto
  assert.match(readFileSync("sw.js", "utf8"), /k !== MOTOR/);   // o motor (1 MB) não baixa de novo a cada versão
});
test("conferir a compra: o total é o da lista, usa mais sobra fecha com a embalagem, e gasto = usado + sobra", () => {
  for (const semente of [1, 5, 9]) for (const pessoas of [1, 2.5, 4]) {
    const ids = montaSemana({ orcamento: 300, pessoas, semente, refeicoes: ["c", "a", "j"] }).slots.map((s) => s.id), d = compraDetalhada(ids, { pessoas });
    assert.equal(d.total, custoDaCompra(ids, { pessoas })); assert.equal(Math.round((d.usado + d.sobra) * 100), Math.round(d.total * 100));
    for (const x of d.itens) {
      assert.equal(x.usa + x.sobra, x.vem, x.ing); assert.equal(x.vem, x.qtd * INGREDIENTES[x.ing].vem); assert.ok(x.usa > 0 && x.sobra >= 0 && x.pratos >= 1 && x.parte <= 1);
      assert.match(fraseDoUso(x), /^Usa (tudo, em \d+ pratos?|.+ em \d+ pratos? · sobra .+)$/);
    }
  }
});
test("o que já tem em casa aparece desmarcado e sai do total; a compra que vai para a lista é a mesma que foi vista", () => {
  const ids = ["strogonoff", "frango-panela", "bolo-fuba"], tudo = compraDetalhada(ids, { pessoas: 2 }), sem = compraDetalhada(ids, { pessoas: 2, casa: ["arroz"] });
  assert.equal(sem.itens.length, tudo.itens.length); assert.ok(sem.itens.find((x) => x.ing === "arroz").tem && !sem.compra.some((x) => x.ing === "arroz"));
  assert.equal(Math.round((tudo.total - sem.total) * 100), tudo.itens.find((x) => x.ing === "arroz").centavos);
  assert.deepEqual(itensDaCompra(ids, 2, ["arroz"]).map((x) => `${x.nome} ${x.qtd}`).sort(), sem.compra.map((x) => `${x.nome} ${x.qtd}`).sort());
  assert.notEqual(marcaDaCompra(tudo.compra), marcaDaCompra(sem.compra));
});
test("o exemplo do fermento: compra o pote, usa um pouco e diz o que sobra", () => {
  const f = compraDetalhada(["bolo-fuba"], { pessoas: 4 }).itens.find((x) => x.ing === "fermento");
  assert.equal(f.qtd, 1); assert.equal(fraseDoUso(f), "Usa 10 g em 1 prato · sobra 90 g");
  assert.ok(!RECEITAS.some((r) => r.passos.some((p) => /fermento/i.test(p)) && !r.ing.fermento && !r.ing.fermentobio), "receita que manda pôr fermento precisa ter o fermento na conta");
});
test("prato avulso soma na lista: a compra da semana não some", () => {
  let n = 0; const id = () => String(++n), semana = MC.juntaCompra([], itensDaCompra(["strogonoff", "frango-panela"], 2), 1, id).itens, r = MC.juntaCompra(semana, itensDaCompra(["bolo-fuba"], 2), 2, id, { somar: true });
  assert.equal(r.tirados.length, 0); assert.ok(semana.every((x) => r.itens.some((y) => y.id === x.id))); assert.ok(r.itens.some((x) => /Fub/.test(x.nome)));
  assert.ok(MC.juntaCompra(semana, itensDaCompra(["bolo-fuba"], 2), 2, id).tirados.length === semana.length);
});
test("desenho certo para nomes que enganam", () => {
  const d = (t, c = "Outros") => desenhoDoGasto(c, t);
  for (const [t, e] of [["Posto de saúde", "🏥"], ["Álcool gel", "🧴"], ["Pão de Açúcar", "🛒"], ["Mercado Livre", "📦"], ["MERCADOLIVRE*LOJA", "📦"], ["Mercado Pago", "💳"], ["Uber Eats", "🛵"], ["UBER TRIP", "🚕"], ["Água mineral", "💧"], ["Coca-Cola light", "🥤"], ["Mensalidade do carro", "🚗"], ["Salão de festa", "🎂"], ["POSTO IPIRANGA", "⛽"], ["DROGASIL", "💊"], ["Conta de luz", "💡"]]) assert.equal(d(t), e, t);
});
/* v393: o que a revisão das contas achou */
const novoIdDe = () => { let n = 0; return () => `n${++n}`; };
const lista = (...x) => x.map((i, n) => ({ id: `a${n}`, qtd: 1, un: "", preco: 0, pego: false, ...i }));
test("item anotado sem medida (Batata) ou pelo nome curto (Arroz) vira o da receita, sem duplicar", () => {
  const novos = itensDaCompra(["frango-batata"], 4), q = Object.fromEntries(novos.map((x) => [x.ing, x.qtd]));
  const r = MC.juntaCompra(lista({ nome: "batata" }, { nome: "Arroz" }), novos, 2, novoIdDe()).itens, b = r.filter((x) => /batata/i.test(x.nome)), a = r.filter((x) => /arroz/i.test(x.nome));
  assert.equal(b.length, 1); assert.equal(b[0].un, "kg"); assert.equal(b[0].qtd, q.batata); assert.equal(a.length, 1); assert.equal(a[0].nome, "Arroz 1 kg"); assert.equal(a[0].qtd, q.arroz);
  assert.equal(Math.round(MC.totaisDaLista(r, "", null).todos.total * 100), Math.round(custoDaCompra(["frango-batata"], { pessoas: 4 }) * 100));
  const dela = MC.juntaCompra(lista({ nome: "Arroz", preco: 28.9 }), novos, 2, novoIdDe()).itens.filter((x) => /arroz/i.test(x.nome));   // com preço dela, a embalagem é a dela
  assert.deepEqual(dela.map((x) => [x.nome, x.qtd, x.preco]), [["Arroz", 1, 28.9]]);
});
test("o que já está no carrinho desconta: mais gente na mesa põe na lista só o que falta", () => {
  const ids = ["frango-batata", "strogonoff"], id = novoIdDe(), a = MC.juntaCompra([], itensDaCompra(ids, 4), 1, id).itens.map((x) => ({ ...x, pego: true }));
  assert.equal(MC.juntaCompra(a, itensDaCompra(ids, 4), 2, id).itens.length, a.length);
  const b = MC.juntaCompra(a, itensDaCompra(ids, 10), 2, id).itens, soma = {}; for (const x of b) soma[x.nome] = (soma[x.nome] || 0) + x.qtd;
  for (const x of itensDaCompra(ids, 10)) assert.equal(soma[x.nome], x.qtd, x.nome);
});
test("prato a mais com a semana já na lista: aproveita a sobra e só aumenta o que não dá", () => {
  const semana = ["frango-batata", "strogonoff"], id = novoIdDe(), a = MC.juntaCompra([], itensDaCompra(semana, 2), 1, id).itens, novos = compraDoPratoAMais(semana, ["bolo-fuba"], 2), r = MC.juntaCompra(a, novos, 2, id, { somar: true }).itens;
  for (const x of itensDaCompra([...semana, "bolo-fuba"], 2)) assert.equal(r.find((y) => y.nome === x.nome)?.qtd, x.qtd, x.nome);
  assert.deepEqual(precosDigitados([{ nome: "Batata", un: "kg", preco: 9 }, { nome: "Arroz", un: "", preco: 5 }, { nome: "Batata", un: "", preco: 3 }]), { batata: 9 });
});
test("a régua e a montagem dizem o mesmo: do mínimo para cima cabe, abaixo dele não, e a conta fecha", () => {
  for (const [pessoas, refeicoes] of [[2, ["a", "j"]], [1, ["c"]], [4, ["c", "a", "j"]]]) {
    const o = { pessoas, dias: 7, refeicoes }, f = faixaDaSemana(o);
    for (const extra of [0, 3, 20]) { const m = montaSemana({ ...o, orcamento: f.minimo + extra }); assert.ok(m.cabe && m.total <= f.minimo + extra, `${pessoas} ${f.minimo + extra} ${m.total}`); assert.equal(m.total, custoDaCompra(m.slots.map((s) => s.id), { pessoas })); }
    const curto = montaSemana({ ...o, orcamento: f.minimo - 2 }); assert.equal(curto.cabe, false); assert.ok(curto.total <= f.minimo, "não coube: mostra a mais barata");
  }
  const tudo = faixaDaSemana({ pessoas: 2, dias: 7, refeicoes: ["a"], casa: Object.keys(INGREDIENTES) }); assert.equal(fraseDoValor(50, tudo).nivel, "bom"); assert.equal(fraseDoValor(50, { ha: false, minimo: 0, variado: 0 }).nivel, "nada");
});
test("quem nunca comprou lê preço de referência também na hora de confirmar", () => {
  const l = MC.linhasDaCompra([{ id: "1", nome: "Batata", un: "kg", qtd: 2, ref: 7.7, pego: true }], "", null)[0];
  assert.match(MC.rotuloDoPreco({ valor: l.preco, fonte: l.fonte, referencia: l.referencia }), /referência/);
});
