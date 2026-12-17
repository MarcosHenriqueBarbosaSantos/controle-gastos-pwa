// Mercado com preço e comparação (js/mercado.js): nomes, histórico, média e faixa, recálculo por mercado,
// comparação, centavos, quantidade, compra fechada e desfazer.
import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizaNome, nomeDoMercado, idDoMercado, centavos, arredonda, qtdValida, mudaQtd, passoDaQtd, textoDaQtd,
  dadosVazios, limpaDados, adicionaMercado, escolheMercado, registraPreco, montaBase, estatisticas, fraseDaSugestao, sugestoes,
  precoEfetivo, totaisDaLista, trocaMercado, comparaMercados, fraseDaComparacao, fraseDoItemNaComparacao, rotuloDoPreco,
  linhasDaCompra, totalDaCompra, aplicaCompra, itensAposCompra, restauraCompra, MAX_MERCADOS, MAX_REGISTROS_POR_ITEM, MAX_ITENS_NO_HISTORICO,
} from "../js/mercado.js";

const brl = (v) => "R$ " + v.toFixed(2).replace(".", ",");
const A = "mercado-a", B = "mercado-b", C = "mercado-c";
/** Dados com os três mercados cadastrados. */
function comMercados() { let d = dadosVazios(); for (const n of ["Mercado A", "Mercado B", "Mercado C"]) d = adicionaMercado(d, n).dados; return d; }
const reg = (d, nome, m, preco, data, un = "") => registraPreco(d, { nome, mercadoId: m, preco, data, unidade: un });
const item = (id, nome, extra = {}) => ({ id, nome, qtd: 1, preco: 0, pego: false, t: 1, ...extra });

/* ---------- nomes ---------- */
test("nome: minúsculas, sem acento, sem pontuação e espaço de sobra", () => {
  assert.equal(normalizaNome("  Açaí  "), "acai");
  assert.equal(normalizaNome("ACAI"), "acai");
  assert.equal(normalizaNome("Leite   Integral!"), "leite integral");
  assert.equal(normalizaNome("Pão-de-queijo"), "pao de queijo");
  assert.equal(normalizaNome(""), "");
  assert.equal(normalizaNome(null), "");
  assert.equal(normalizaNome(undefined), "");
  assert.equal(normalizaNome("   "), "");
  assert.equal(normalizaNome("!!!"), "");
});
test("nome: plural simples vira a mesma chave", () => {
  const iguais = [["tomate", "Tomates"], ["limão", "Limões"], ["pão", "Pães"], ["papel", "Papéis"], ["animal", "Animais"], ["flor", "Flores"], ["ovo", "ovos"], ["banana", "Bananas"], ["açaí", "Açaís"], ["xampu", "Xampus"], ["kiwi", "Kiwis"], ["item", "Itens"], ["arroz", "Arroz"]];
  for (const [a, b] of iguais) assert.equal(normalizaNome(a), normalizaNome(b), `${a} x ${b}`);
});
test("nome: palavras que não são plural ficam como estão", () => {
  assert.equal(normalizaNome("gás"), "gas");
  assert.equal(normalizaNome("mais"), "mais");
  assert.equal(normalizaNome("lápis"), "lapis");
  assert.equal(normalizaNome("ônibus"), "onibus");
  assert.equal(normalizaNome("grama"), "grama");
  assert.equal(normalizaNome("2L"), "2l");
  assert.equal(normalizaNome("5kg"), "5kg");
});
test("nome: itens diferentes não se misturam", () => {
  assert.notEqual(normalizaNome("leite"), normalizaNome("leite de coco"));
  assert.notEqual(normalizaNome("arroz"), normalizaNome("arroz integral"));
  assert.notEqual(normalizaNome("tomate"), normalizaNome("molho de tomate"));
});
test("nome: tem no máximo 40 letras", () => assert.ok(normalizaNome("a".repeat(80)).length <= 40));
test("mercado: o mesmo nome, com acento, caixa ou espaço diferente, é o mesmo mercado", () => {
  assert.equal(idDoMercado("Mercado do Zé"), "mercado-do-ze");
  assert.equal(idDoMercado("  MERCADO   DO ZE!! "), "mercado-do-ze");
  assert.equal(idDoMercado(""), "");
  assert.equal(idDoMercado("???"), "");
  assert.equal(nomeDoMercado("pão de açúcar"), "Pão de Açúcar");
  assert.equal(nomeDoMercado("  carrefour   bairro "), "Carrefour Bairro");
  assert.ok(nomeDoMercado("x".repeat(60)).length <= 30);
});

/* ---------- centavos ---------- */
test("centavos: 1,005 vira 101 e somas fecham", () => {
  assert.equal(centavos(1.005), 101);
  assert.equal(centavos(0.1 + 0.2), 30);
  assert.equal(centavos("12,5"), 0, "texto com vírgula não é número: a tela converte antes");
  assert.equal(centavos(undefined), 0);
  assert.equal(arredonda(2.675), 2.68);
  assert.equal(arredonda(19.999), 20);
});

/* ---------- quantidade ---------- */
test("quantidade: inteira de 1 a 99; em quilo, de meio em meio", () => {
  assert.equal(qtdValida(0), 1);
  assert.equal(qtdValida(-3), 1);
  assert.equal(qtdValida("abc"), 1);
  assert.equal(qtdValida(2.4), 2);
  assert.equal(qtdValida(500), 99);
  assert.equal(qtdValida(0.5, "kg"), 0.5);
  assert.equal(qtdValida(0.3, "kg"), 0.5);
  assert.equal(qtdValida(1.2, "kg"), 1);
  assert.equal(qtdValida(1.3, "kg"), 1.5);
  assert.equal(qtdValida(0, "kg"), 1);
  assert.equal(qtdValida(500, "kg"), 99);
  assert.equal(passoDaQtd("kg"), 0.5); assert.equal(passoDaQtd("un"), 1); assert.equal(passoDaQtd(""), 1);
});
test("quantidade: mais e menos respeitam o mínimo e o máximo", () => {
  assert.equal(mudaQtd(1, "", -1), 1);
  assert.equal(mudaQtd(1, "", 1), 2);
  assert.equal(mudaQtd(99, "", 1), 99);
  assert.equal(mudaQtd(0.5, "kg", -1), 0.5);
  assert.equal(mudaQtd(0.5, "kg", 1), 1);
  assert.equal(mudaQtd(1, "kg", 1), 1.5);
  assert.equal(mudaQtd(2, "kg", -1), 1.5);
  assert.equal(textoDaQtd(0.5), "0,5"); assert.equal(textoDaQtd(3), "3");
});

/* ---------- mercados cadastrados ---------- */
test("mercados: cadastra, não repete o mesmo nome e respeita o limite", () => {
  let r = adicionaMercado(dadosVazios(), "  mercado do zé ");
  assert.equal(r.id, "mercado-do-ze"); assert.equal(r.novo, true); assert.equal(r.dados.mercados[0].nome, "Mercado do Zé");
  const r2 = adicionaMercado(r.dados, "MERCADO DO ZE");
  assert.equal(r2.novo, false); assert.equal(r2.dados.mercados.length, 1);
  assert.equal(adicionaMercado(r.dados, "   ").erro, "vazio");
  assert.equal(adicionaMercado(r.dados, "???").erro, "vazio");
  let d = dadosVazios();
  for (let i = 0; i < MAX_MERCADOS; i++) d = adicionaMercado(d, `Loja ${i}`).dados;
  assert.equal(d.mercados.length, MAX_MERCADOS);
  assert.equal(adicionaMercado(d, "Mais uma").erro, "limite");
  assert.equal(adicionaMercado(d, "Loja 3").novo, false, "um que já existe ainda entra");
});
test("mercados: escolher um que não existe volta para 'sem mercado'", () => {
  const d = comMercados();
  assert.equal(escolheMercado(d, B).atual, B);
  assert.equal(escolheMercado(d, "outro").atual, "");
  assert.equal(escolheMercado(null, B).atual, "");
});

/* ---------- guardar preços ---------- */
test("histórico vazio: nada quebra", () => {
  const base = montaBase(undefined, undefined);
  assert.equal(estatisticas(base, "arroz"), null);
  assert.deepEqual(sugestoes(base, "ar"), []);
  assert.equal(precoEfetivo(item("1", "arroz"), A, base).fonte, "nenhum");
  assert.equal(totaisDaLista([], A, base).carrinho.total, 0);
  assert.deepEqual(limpaDados(null), dadosVazios());
  assert.deepEqual(limpaDados("lixo"), dadosVazios());
  assert.deepEqual(limpaDados({ itens: { arroz: { r: "x" }, b: null, c: { r: [["ruim", 1, "", ""], ["2026-01-01", -2, "", ""], ["2026-01-01", 0, "", ""]] } } }).itens, {});
});
test("guardar: preço inválido ou data ruim não muda nada", () => {
  const d = comMercados();
  for (const preco of [0, -1, "abc", NaN, null, undefined, 1e9]) assert.equal(reg(d, "arroz", A, preco, "2026-11-01"), d);
  assert.equal(reg(d, "arroz", A, 5, "ontem"), d);
  assert.equal(reg(d, "", A, 5, "2026-11-01"), d);
});
test("guardar: não altera o objeto de entrada", () => {
  const d = reg(comMercados(), "arroz", A, 20, "2026-11-01"), antes = JSON.stringify(d);
  reg(d, "arroz", A, 22, "2026-11-02"); reg(d, "feijão", B, 8, "2026-11-02");
  assert.equal(JSON.stringify(d), antes);
});
test("guardar: o mesmo dia no mesmo mercado troca o valor; outro dia soma", () => {
  let d = reg(comMercados(), "Açaí", A, 18, "2026-11-01");
  d = reg(d, "acai", A, 19.5, "2026-11-01");
  assert.equal(d.itens.acai.r.length, 1); assert.equal(d.itens.acai.r[0][1], 19.5);
  assert.equal(d.itens.acai.n, "Açaí", "o nome é o da primeira vez");
  d = reg(d, "acai", A, 17, "2026-11-05");
  assert.equal(d.itens.acai.r.length, 2);
  d = reg(d, "acai", B, 16, "2026-11-05");
  assert.equal(d.itens.acai.r.length, 3, "outro mercado no mesmo dia não troca");
  d = reg(d, "acai", B, 16, "2026-11-05", "kg");
  assert.equal(d.itens.acai.r.length, 4, "outra unidade também não");
});
test("guardar: preço em centavos certos", () => {
  const d = reg(comMercados(), "pão", A, 1.005, "2026-11-01");
  assert.equal(d.itens.pao.r[0][1], 1.01);
});
test("guardar: guarda no máximo 16 por item, sem perder o último de cada mercado", () => {
  let d = comMercados();
  d = reg(d, "arroz", B, 21, "2026-01-01");   // o único do B, e o mais velho de todos
  for (let i = 0; i < 25; i++) d = reg(d, "arroz", A, 20 + i / 10, `2026-02-${String(i + 1).padStart(2, "0")}`);
  const r = d.itens.arroz.r;
  assert.equal(r.length, MAX_REGISTROS_POR_ITEM);
  assert.ok(r.some((x) => x[2] === B), "o preço do mercado B continua lá");
  assert.equal(r[r.length - 1][0], "2026-02-25");
});
test("guardar: no máximo 300 itens, saem os mais antigos", () => {
  let d = comMercados();
  for (let i = 0; i < MAX_ITENS_NO_HISTORICO + 20; i++) d = reg(d, `item${String.fromCharCode(97 + (i % 26))}${i}`, A, 5, "2026-11-01");
  assert.equal(Object.keys(d.itens).length, MAX_ITENS_NO_HISTORICO);
  assert.ok(!d.itens.itema0); assert.ok(d.itens[`item${String.fromCharCode(97 + ((MAX_ITENS_NO_HISTORICO + 19) % 26))}${MAX_ITENS_NO_HISTORICO + 19}`]);
});
test("guardar: dados vindos de fora são limpos (registros ruins somem, mercado atual que não existe volta a vazio)", () => {
  const sujo = { mercados: [{ nome: "Loja Um" }, { id: "loja-um", nome: "Repetida" }, { nome: "" }], atual: "nao-existe",
    itens: { arroz: { n: "Arroz", r: [["2026-02-02", 5, "loja-um", "kg"], ["2026-01-01", "7,5", "loja-um", ""], ["2026-03-03", 9, 7, "xx"]] } } };
  const d = limpaDados(sujo);
  assert.deepEqual(d.mercados, [{ id: "loja-um", nome: "Loja Um" }]);
  assert.equal(d.atual, "");
  assert.deepEqual(d.itens.arroz.r.map((x) => x[0]), ["2026-02-02", "2026-03-03"]);
  assert.equal(d.itens.arroz.r[1][2], "", "mercado que não é texto vira sem mercado");
  assert.equal(d.itens.arroz.r[1][3], "", "unidade desconhecida vira sem unidade");
});

/* ---------- média, faixa e sugestões ---------- */
test("estatísticas: último, média e faixa; preços iguais não têm faixa", () => {
  let d = comMercados();
  d = reg(d, "açaí", A, 18, "2026-10-01"); d = reg(d, "açaí", B, 16, "2026-10-10"); d = reg(d, "açaí", A, 20, "2026-11-01");
  const e = estatisticas(montaBase(d), "Acai");
  assert.equal(e.n, 3); assert.equal(e.ultimo.preco, 20); assert.equal(e.ultimo.mercadoId, A); assert.equal(e.ultimo.data, "2026-11-01");
  assert.equal(e.media, 18); assert.equal(e.min, 16); assert.equal(e.max, 20);
  assert.deepEqual(e.porMercado.map((x) => [x.mercadoId, x.preco]), [[A, 20], [B, 16]]);
  let ig = reg(comMercados(), "leite", A, 5, "2026-10-01"); ig = reg(ig, "leite", B, 5, "2026-10-02");
  const e2 = estatisticas(montaBase(ig), "leite");
  assert.equal(e2.min, e2.max); assert.equal(e2.media, 5);
  assert.match(fraseDaSugestao(e2, montaBase(ig), brl), /sempre R\$ 5,00/);
  assert.doesNotMatch(fraseDaSugestao(e2, montaBase(ig), brl), /faixa/);
});
test("estatísticas: média arredondada em centavos", () => {
  let d = comMercados();
  d = reg(d, "x", A, 1, "2026-10-01"); d = reg(d, "x", B, 1, "2026-10-02"); d = reg(d, "x", C, 1.01, "2026-10-03");
  assert.equal(estatisticas(montaBase(d), "x").media, 1);   // 3,01 / 3 = 1,0033
  d = reg(d, "y", A, 10, "2026-10-01"); d = reg(d, "y", B, 10.01, "2026-10-02");
  assert.equal(estatisticas(montaBase(d), "y").media, 10.01, "10,005 arredonda para cima");
});
test("estatísticas: só compara a mesma unidade", () => {
  let d = comMercados();
  d = reg(d, "carne", A, 40, "2026-10-01", "kg"); d = reg(d, "carne", B, 12, "2026-10-02", "un");
  const base = montaBase(d);
  assert.equal(estatisticas(base, "carne", "kg").ultimo.preco, 40);
  assert.equal(estatisticas(base, "carne", "un").ultimo.preco, 12);
  assert.equal(estatisticas(base, "carne", "kg").n, 1);
  assert.equal(estatisticas(base, "carne", "L"), null);
  assert.equal(estatisticas(base, "carne").unidade, "un", "sem unidade pedida, vale a do último registro");
  assert.equal(estatisticas(base, "carne", ""), null, "sem unidade é outra conta");
});
test("frase da sugestão: último preço, onde, média e faixa", () => {
  let d = comMercados();
  d = reg(d, "açaí", B, 16, "2026-10-10"); d = reg(d, "açaí", A, 20, "2026-11-01");
  const base = montaBase(d);
  assert.equal(fraseDaSugestao(estatisticas(base, "açaí"), base, brl), "pagou R$ 20,00 no Mercado A (último) · média R$ 18,00 · faixa R$ 16,00 a R$ 20,00");
  const um = montaBase(reg(comMercados(), "pão", A, 8, "2026-11-01", "kg"));
  assert.equal(fraseDaSugestao(estatisticas(um, "pão"), um, brl), "pagou R$ 8,00 o quilo no Mercado A (último)");
  assert.equal(fraseDaSugestao(null, um, brl), "");
});
test("sugestões: acha sem acento, plural e caixa; o mais usado vem primeiro", () => {
  let d = comMercados();
  d = reg(d, "Açaí", A, 18, "2026-10-01"); d = reg(d, "Arroz", A, 20, "2026-10-01"); d = reg(d, "arroz", B, 21, "2026-10-02"); d = reg(d, "Água", A, 3, "2026-10-01");
  const base = montaBase(d);
  assert.deepEqual(sugestoes(base, "aca").map((s) => s.nome), ["Açaí"]);
  assert.deepEqual(sugestoes(base, "AÇAÍS").map((s) => s.nome), ["Açaí"]);
  assert.deepEqual(sugestoes(base, "a").map((s) => s.nome), ["Arroz", "Açaí", "Água"], "mais registros primeiro, depois ordem de nome");
  assert.deepEqual(sugestoes(base, "zzz"), []);
  assert.deepEqual(sugestoes(base, ""), []);
  assert.deepEqual(sugestoes(base, "!!"), []);
  assert.equal(sugestoes(base, "a", 2).length, 2);
  assert.equal(sugestoes(base, "arroz")[0].stats.ultimo.preco, 21);
});

/* ---------- histórico antigo do app ---------- */
test("histórico antigo: entra como 'sem mercado' e só para o item que ainda não tem histórico novo", () => {
  const legado = { historicoPrecos: { arroz: [["2026-09-03", 20], ["2026-10-10", 22.4]], feijao: [["2026-10-01", 8]] }, precosMercado: { arroz: 22.4, leite: 5 } };
  let d = reg(comMercados(), "feijão", A, 9, "2026-11-01");
  const base = montaBase(d, legado);
  assert.equal(estatisticas(base, "arroz").n, 2);
  assert.equal(estatisticas(base, "arroz").ultimo.mercadoId, "");
  assert.equal(estatisticas(base, "feijão").n, 1, "o novo vale; o antigo do feijão é ignorado");
  assert.equal(estatisticas(base, "feijão").ultimo.preco, 9);
  assert.equal(estatisticas(base, "leite").ultimo.preco, 5, "só o último preço, sem data");
  assert.equal(estatisticas(base, "leite").ultimo.data, "");
  assert.equal(estatisticas(base, "tomates"), null);
  assert.equal(montaBase(null, { historicoPrecos: { x: "lixo", y: [null, 3, ["ruim", "abc"]] }, precosMercado: { z: "q" } }).itens.size, 0);
});

/* ---------- preço do item em cada mercado ---------- */
test("preço no mercado: informado, depois último ali, depois média dos outros, depois nada", () => {
  let d = comMercados();
  d = reg(d, "carne", A, 40, "2026-11-01"); d = reg(d, "carne", B, 36, "2026-11-02");
  const base = montaBase(d);
  const it = item("1", "carne");
  assert.deepEqual([precoEfetivo(it, A, base).valor, precoEfetivo(it, A, base).fonte], [40, "ultimo"]);
  assert.deepEqual([precoEfetivo(it, B, base).valor, precoEfetivo(it, B, base).fonte], [36, "ultimo"]);
  const c = precoEfetivo(it, C, base);
  assert.deepEqual([c.valor, c.fonte], [36, "estimado"], "v367: vale o último preço pago em outro mercado (o do dia 02, no B), não a média");
  assert.equal(precoEfetivo(item("2", "queijo"), A, base).fonte, "nenhum");
  const dig = precoEfetivo({ ...it, preco: 33.9, mp: C }, C, base);
  assert.deepEqual([dig.valor, dig.fonte], [33.9, "informado"]);
  assert.equal(precoEfetivo({ ...it, preco: 33.9, mp: B }, C, base).fonte, "estimado", "digitado em outro mercado não vale aqui");
  assert.equal(precoEfetivo({ ...it, preco: 33.9 }, C, base).fonte, "informado", "digitado sem saber o mercado (versão antiga) vale em qualquer um");
});
test("preço no mercado: a estimativa é o último preço pago em outro mercado, o mais recente, e não todos os registros", () => {
  let d = comMercados();
  for (let i = 1; i <= 5; i++) d = reg(d, "café", A, 10, `2026-10-0${i}`);
  d = reg(d, "café", B, 16, "2026-11-01"); d = reg(d, "café", A, 12, "2026-11-02");
  const e = precoEfetivo(item("1", "café"), C, montaBase(d));
  assert.equal(e.valor, 12, "o último de todos (A, dia 02) e não a média de 12 e 16");
});
test("preço no mercado: outra unidade não serve de estimativa", () => {
  const d = reg(comMercados(), "carne", A, 40, "2026-11-01", "kg");
  assert.equal(precoEfetivo(item("1", "carne"), B, montaBase(d)).fonte, "nenhum");
  assert.equal(precoEfetivo(item("1", "carne", { un: "kg" }), B, montaBase(d)).fonte, "estimado");
});
test("preço no mercado: o item com nome no plural acha o preço do singular", () => {
  const d = reg(comMercados(), "tomate", A, 8, "2026-11-01");
  assert.equal(precoEfetivo(item("1", "Tomates"), A, montaBase(d)).valor, 8);
});
test("preço sem mercado escolhido: o digitado, ou o último pago em qualquer lugar", () => {
  let d = comMercados(); d = reg(d, "arroz", A, 20, "2026-10-01"); d = reg(d, "arroz", B, 22, "2026-11-01");
  const base = montaBase(d);
  assert.deepEqual([precoEfetivo(item("1", "arroz"), "", base).valor, precoEfetivo(item("1", "arroz"), "", base).fonte], [22, "ultimo"]);
  assert.equal(precoEfetivo({ ...item("1", "arroz"), preco: 9, mp: "" }, "", base).fonte, "informado");
  assert.equal(precoEfetivo({ ...item("1", "arroz"), preco: 9, mp: A }, "", base).fonte, "ultimo", "digitado em um mercado não vale em 'nenhum'");
});
test("preços iguais em mercados diferentes: tudo igual", () => {
  let d = comMercados(); d = reg(d, "sal", A, 3, "2026-11-01"); d = reg(d, "sal", B, 3, "2026-11-01");
  const base = montaBase(d);
  assert.equal(precoEfetivo(item("1", "sal"), C, base).valor, 3);
  const c = comparaMercados([item("1", "sal")], base, [{ id: A, nome: "Mercado A" }, { id: B, nome: "Mercado B" }], A);
  assert.deepEqual(c.itens, [], "sem diferença não há 'mais barato'");
  assert.equal(c.economia, null); assert.equal(c.empateTotal, true);
  assert.match(fraseDaComparacao(c, brl), /mesmo/);
});

/* ---------- totais ---------- */
test("totais: informado x estimado, sem preço fica de fora e é contado", () => {
  let d = comMercados(); d = reg(d, "carne", A, 40, "2026-11-01"); d = reg(d, "leite", B, 5, "2026-11-01");
  const base = montaBase(d);
  const itens = [item("1", "carne", { pego: true }), item("2", "leite", { pego: true, qtd: 3 }), item("3", "pilha", { pego: true }), item("4", "arroz", { preco: 20, mp: A }), item("5", "ovo", { preco: 11.5, mp: A, pego: true, qtd: 2 })];
  const t = totaisDaLista(itens, A, base);
  assert.equal(t.n, 5); assert.equal(t.pegos, 4);
  assert.equal(t.carrinho.total, 40 + 15 + 23);   // carne 40 (último), leite 5 (média de B) × 3, ovo 23 (informado)
  assert.equal(t.carrinho.informado, 23); assert.equal(t.carrinho.ultimo, 40); assert.equal(t.carrinho.media, 15); assert.equal(t.carrinho.naoInformado, 55);
  assert.equal(t.carrinho.semPreco, 1);
  assert.equal(t.todos.total, 78 + 20); assert.equal(t.todos.semPreco, 1);
  assert.equal(t.carrinho.informado + t.carrinho.naoInformado, t.carrinho.total, "as partes fecham o total");
  assert.equal(t.linhas.get("2").centavos, 1500);
  assert.equal(t.linhas.get("3").preco.fonte, "nenhum");
});
test("totais: centavos fecham mesmo com preços quebrados e quantidades", () => {
  let d = comMercados();
  const itens = [];
  for (let i = 0; i < 30; i++) { itens.push(item(`i${i}`, `produto${i}`, { pego: true, qtd: (i % 7) + 1, preco: 1.005 + i * 0.337, mp: A })); }
  const t = totaisDaLista(itens, A, montaBase(d));
  let c = 0; for (const it of itens) c += Math.round(centavos(it.preco) * it.qtd);
  assert.equal(centavos(t.carrinho.total), c);
  assert.equal(t.carrinho.total, Math.round(t.carrinho.total * 100) / 100);
});
test("totais: quantidade fracionada em quilo", () => {
  const d = reg(comMercados(), "carne", A, 39.9, "2026-11-01", "kg");
  const t = totaisDaLista([item("1", "carne", { un: "kg", qtd: 0.5, pego: true })], A, montaBase(d));
  assert.equal(t.carrinho.total, 19.95);
  const t2 = totaisDaLista([item("1", "carne", { un: "kg", qtd: 1.5, pego: true })], A, montaBase(d));
  assert.equal(t2.carrinho.total, 59.85);
});
test("totais: quantidade ruim vira 1 e item apagado não conta", () => {
  const d = reg(comMercados(), "leite", A, 5, "2026-11-01");
  const t = totaisDaLista([item("1", "leite", { qtd: 0, pego: true }), item("2", "leite", { qtd: "x", pego: true }), item("3", "leite", { apagado: true, pego: true })], A, montaBase(d));
  assert.equal(t.carrinho.total, 10); assert.equal(t.n, 2);
});
test("item duplicado na lista (tomate e tomates): cada linha conta, com o mesmo preço", () => {
  const d = reg(comMercados(), "tomate", A, 8, "2026-11-01");
  const t = totaisDaLista([item("1", "tomate", { pego: true }), item("2", "Tomates", { pego: true, qtd: 2 })], A, montaBase(d));
  assert.equal(t.carrinho.total, 24);
});

/* ---------- trocar de mercado ---------- */
test("trocar de mercado: tudo recalcula com os preços do novo mercado", () => {
  let d = comMercados();
  d = reg(d, "carne", A, 40, "2026-11-01"); d = reg(d, "carne", B, 36, "2026-11-02");
  d = reg(d, "leite", A, 5, "2026-11-01");
  d = escolheMercado(d, A);
  const itens = [item("1", "carne", { pego: true }), item("2", "leite", { pego: true, qtd: 2 }), item("3", "pilha", { pego: true })];
  const naA = totaisDaLista(itens, A, montaBase(d)), naB = totaisDaLista(itens, B, montaBase(d));
  assert.equal(naA.carrinho.total, 50);
  assert.equal(naB.carrinho.total, 36 + 10, "carne do B; leite pela média dos outros (só o A: 5)");
  assert.equal(naB.linhas.get("2").preco.fonte, "estimado");
  assert.equal(naB.carrinho.semPreco, 1, "a pilha continua sem preço");
});
test("trocar de mercado: o preço digitado de antes, sem mercado, vai para o histórico do mercado de antes", () => {
  const d = escolheMercado(comMercados(), A);
  const itens = [item("1", "arroz", { preco: 20 }), item("2", "feijão", { preco: 8, mp: A }), item("3", "sal")];
  const r = trocaMercado(itens, d, A, B, "2026-11-10");
  assert.deepEqual(r.mudados, ["1"]);
  assert.equal(r.itens[0].mp, A);
  assert.equal(r.dados.atual, B);
  const base = montaBase(r.dados);
  assert.equal(estatisticas(base, "arroz").ultimo.mercadoId, A);
  assert.equal(precoEfetivo(r.itens[0], B, base).fonte, "estimado", "em B o arroz virou estimativa");
  assert.equal(precoEfetivo(r.itens[0], A, base).fonte, "informado", "voltando para A, continua informado");
  assert.equal(itens[0].mp, undefined, "a lista original não muda");
  const sem = trocaMercado([item("1", "arroz", { preco: 20 })], dadosVazios(), "", A, "2026-11-10");
  assert.equal(sem.itens[0].mp, ""); assert.equal(estatisticas(montaBase(sem.dados), "arroz").ultimo.mercadoId, "");
});
test("trocar de mercado: ida e volta dá o mesmo total", () => {
  let d = comMercados(); d = reg(d, "carne", A, 40, "2026-11-01"); d = reg(d, "carne", B, 36, "2026-11-02");
  const itens = [item("1", "carne", { pego: true, preco: 38, mp: A })];
  const a1 = totaisDaLista(itens, A, montaBase(d)).carrinho.total;
  const b = totaisDaLista(itens, B, montaBase(d)).carrinho.total;
  const a2 = totaisDaLista(itens, A, montaBase(d)).carrinho.total;
  assert.deepEqual([a1, b, a2], [38, 36, 38]);
});

/* ---------- comparação ---------- */
function cenario() {
  let d = comMercados();
  d = reg(d, "carne", A, 36, "2026-11-01"); d = reg(d, "carne", B, 32.9, "2026-11-02");
  d = reg(d, "arroz", A, 20, "2026-11-01"); d = reg(d, "arroz", B, 22, "2026-11-02");
  d = reg(d, "leite", A, 5, "2026-11-01"); d = reg(d, "leite", B, 5, "2026-11-02");
  d = reg(d, "ovo", A, 12, "2026-11-01");                                  // só no A
  d = reg(d, "café", C, 18, "2026-11-03");                                 // só no C
  return { d: escolheMercado(d, A), base: montaBase(d), ms: d.mercados };
}
test("comparação: total por mercado com preço de todos os itens, e quanto se economiza", () => {
  const { base, ms } = cenario();
  const itens = [item("1", "carne"), item("2", "arroz", { qtd: 2 }), item("3", "leite")];
  const c = comparaMercados(itens, base, ms, A);
  const por = Object.fromEntries(c.mercados.map((m) => [m.id, m]));
  assert.equal(por[A].total, 36 + 40 + 5); assert.equal(por[B].total, 32.9 + 44 + 5);
  assert.equal(por[A].completo, true); assert.equal(por[B].completo, true);
  assert.equal(por[C].completo, false); assert.equal(por[C].faltam, 3); assert.equal(por[C].total, null);
  assert.equal(c.melhor.id, A);
  assert.equal(c.economia, null, "o A já é o mais barato");
  assert.equal(fraseDaComparacao(c, brl), "O Mercado A já é o mais barato para esta lista.");
  assert.deepEqual(c.mercados.map((m) => m.id), [A, B, C], "completos do mais barato ao mais caro; depois os incompletos");
});
test("comparação: frase 'No Mercado B você economiza R$ 12,40'", () => {
  let d = comMercados();
  d = reg(d, "carne", A, 50, "2026-11-01"); d = reg(d, "carne", B, 40, "2026-11-02");
  d = reg(d, "arroz", A, 20, "2026-11-01"); d = reg(d, "arroz", B, 17.6, "2026-11-02");
  const itens = [item("1", "carne"), item("2", "arroz")];
  const c = comparaMercados(itens, montaBase(d), d.mercados, A);
  assert.equal(c.economia.nome, "Mercado B"); assert.equal(c.economia.valor, 12.4);
  assert.equal(fraseDaComparacao(c, brl), "No Mercado B você economiza R$ 12,40 nesta lista.");
  assert.equal(c.melhor.total + c.economia.valor, c.atual.total, "os números batem");
});
test("comparação: item a item, quem é mais barato em cada mercado e quanto", () => {
  const { base, ms } = cenario();
  const c = comparaMercados([item("1", "carne", { qtd: 2 }), item("2", "arroz"), item("3", "leite")], base, ms, A);
  assert.deepEqual(c.itens.map((x) => x.nome), ["carne", "arroz"], "o leite igual nos dois não aparece");
  const carne = c.itens[0];
  assert.equal(carne.melhor.mercadoId, B); assert.equal(carne.melhor.preco, 32.9); assert.equal(carne.contra.mercadoId, A); assert.equal(carne.contra.preco, 36);
  assert.equal(carne.economia, 6.2, "(36 − 32,90) × 2");
  assert.equal(fraseDoItemNaComparacao(carne, brl), "carne: mais barato no Mercado B (R$ 32,90). No Mercado A: R$ 36,00.");
  const arroz = c.itens[1]; assert.equal(arroz.melhor.mercadoId, A); assert.equal(arroz.contra.mercadoId, B);
});
test("comparação: mercado sem dados suficientes diz quantos itens faltam", () => {
  const { base, ms } = cenario();
  const c = comparaMercados([item("1", "carne"), item("2", "ovo"), item("3", "café")], base, ms, A);
  const por = Object.fromEntries(c.mercados.map((m) => [m.id, m]));
  assert.equal(por[A].faltam, 1); assert.equal(por[B].faltam, 2); assert.equal(por[C].faltam, 2);
  assert.equal(c.melhor, null);
  assert.match(fraseDaComparacao(c, brl), /Nenhum mercado tem o preço de todos os itens/);
  assert.match(fraseDaComparacao(c, brl), /Digite o preço uma vez/);
});
test("comparação: só um mercado completo pede preço em outro", () => {
  const { base, ms } = cenario();
  const c = comparaMercados([item("1", "carne"), item("2", "ovo")], base, ms, A);
  assert.equal(c.melhor.id, A);
  assert.match(fraseDaComparacao(c, brl), /Só o Mercado A tem o preço de todos os itens \(R\$ 48,00\)/);
});
test("comparação: estimativa não conta (só preço real)", () => {
  const { base, ms } = cenario();
  const c = comparaMercados([item("1", "ovo")], base, ms, B);   // ovo só foi pago no A; no B só seria estimado
  assert.equal(c.mercados.find((m) => m.id === B).completo, false);
  assert.equal(c.mercados.find((m) => m.id === A).completo, true);
});
test("comparação: preço digitado agora no mercado atual conta nele", () => {
  const { base, ms } = cenario();
  const c = comparaMercados([item("1", "ovo", { preco: 10, mp: B })], base, ms, B);
  assert.equal(c.mercados.find((m) => m.id === B).total, 10);
  const velho = comparaMercados([item("1", "ovo", { preco: 10 })], base, ms, B);
  assert.equal(velho.mercados.find((m) => m.id === B).total, 10, "digitado sem mercado conta no atual");
  assert.equal(velho.mercados.find((m) => m.id === C).completo, false);
});
test("comparação: mercado atual mais caro que outro completo, mesmo preço, lista vazia e sem mercados", () => {
  let d = comMercados(); d = reg(d, "a", A, 10, "2026-11-01"); d = reg(d, "a", B, 10, "2026-11-01");
  const c = comparaMercados([item("1", "a")], montaBase(d), d.mercados, B);
  assert.equal(c.economia, null); assert.equal(c.empateTotal, true); assert.equal(c.melhor.id, B, "empate: o mercado atual vem primeiro");
  assert.match(fraseDaComparacao(comparaMercados([], montaBase(d), d.mercados, A), brl), /vazia/);
  assert.match(fraseDaComparacao(comparaMercados([item("1", "a")], montaBase(d), [], A), brl), /Nenhum mercado/);
  const d2 = reg(reg(comMercados(), "a", A, 10, "2026-11-01"), "a", B, 8, "2026-11-01");
  assert.equal(comparaMercados([item("1", "a")], montaBase(d2), d2.mercados, "").economia, null, "sem mercado atual não há 'economia'");
  assert.match(fraseDaComparacao(comparaMercados([item("1", "a")], montaBase(d2), d2.mercados, ""), brl), /O Mercado B é o mais barato para esta lista: R\$ 8,00/);
});
test("comparação: a quantidade multiplica no total e na economia, em centavos", () => {
  let d = comMercados(); d = reg(d, "carne", A, 39.9, "2026-11-01", "kg"); d = reg(d, "carne", B, 37.45, "2026-11-01", "kg");
  const c = comparaMercados([item("1", "carne", { un: "kg", qtd: 1.5 })], montaBase(d), d.mercados, A);
  assert.equal(c.mercados.find((m) => m.id === A).total, 59.85);
  assert.equal(c.mercados.find((m) => m.id === B).total, 56.18, "56,175 arredonda para cima");
  assert.equal(c.economia.valor, 3.67);
});
test("comparação: o total do mercado atual é igual ao total da lista na tela", () => {
  const { base, ms } = cenario();
  const itens = [item("1", "carne", { qtd: 2 }), item("2", "arroz"), item("3", "leite", { qtd: 3 })];
  const c = comparaMercados(itens, base, ms, A), t = totaisDaLista(itens, A, base);
  assert.equal(c.atual.total, t.todos.total);
  assert.equal(c.mercados.find((m) => m.id === B).total, totaisDaLista(itens, B, base).todos.total, "no B todos os preços são reais, então batem também");
});
test("comparação: não altera os itens nem os dados", () => {
  const { base, ms } = cenario(), itens = [item("1", "carne")], a = JSON.stringify(itens), b = JSON.stringify(ms);
  comparaMercados(itens, base, ms, A);
  assert.equal(JSON.stringify(itens), a); assert.equal(JSON.stringify(ms), b);
});

/* ---------- fonte externa (estrutura pronta, nada usa ainda) ---------- */
test("fonte externa: fica separada e só entra se pedirem", () => {
  let d = reg(comMercados(), "arroz", A, 20, "2026-11-01");
  d = registraPreco(d, { nome: "arroz", mercadoId: "", preco: 15, data: "2026-11-05", fonte: "externa" });
  const base = montaBase(d);
  assert.equal(d.itens.arroz.r.length, 2); assert.equal(d.itens.arroz.r[1][4], "e");
  assert.equal(estatisticas(base, "arroz").n, 1);
  assert.equal(estatisticas(base, "arroz").ultimo.preco, 20);
  assert.equal(estatisticas(base, "arroz", "", { externa: true }).n, 2);
  assert.equal(precoEfetivo(item("1", "arroz"), B, base).valor, 20, "preço de fora não vira estimativa nem informado");
  assert.equal(sugestoes(montaBase(registraPreco(dadosVazios(), { nome: "x", preco: 3, data: "2026-11-01", fonte: "externa" })), "x").length, 0);
  assert.equal(limpaDados(d).itens.arroz.r[1][4], "e", "a marca sobrevive à limpeza");
});

/* ---------- rótulos ---------- */
test("rótulo do preço", () => {
  const f = { ddmm: (d) => d.slice(8) + "/" + d.slice(5, 7) };
  assert.equal(rotuloDoPreco({ valor: 0, fonte: "nenhum" }), "sem preço");
  assert.equal(rotuloDoPreco(null), "sem preço");
  assert.equal(rotuloDoPreco({ valor: 5, fonte: "informado" }), "preço informado");
  assert.equal(rotuloDoPreco({ valor: 5, fonte: "ultimo", data: "2026-11-03" }, f), "último preço aqui em 03/11");
  assert.equal(rotuloDoPreco({ valor: 5, fonte: "ultimo", data: "" }, f), "último preço aqui");
  assert.equal(rotuloDoPreco({ valor: 5, fonte: "estimado" }), "estimado, preço de outro mercado");
  assert.equal(rotuloDoPreco({ valor: 5, fonte: "estimado", origemNome: "Mercado B" }), "estimado, último preço no Mercado B");
});

/* ---------- fechar a compra ---------- */
test("compra: o total confirmado é o total do carrinho na lista, e o gasto leva esse número", () => {
  let d = comMercados(); d = reg(d, "carne", A, 36, "2026-11-01"); d = reg(d, "leite", B, 5, "2026-11-01"); d = escolheMercado(d, A);
  const base = montaBase(d), itens = [item("1", "carne", { pego: true, qtd: 2 }), item("2", "leite", { pego: true, qtd: 3 }), item("3", "ovo", { pego: true, preco: 11.9, mp: A }), item("4", "sal")];
  const lista = totaisDaLista(itens, A, base).carrinho, linhas = linhasDaCompra(itens, A, base), compra = totalDaCompra(linhas);
  assert.equal(linhas.length, 3);
  assert.equal(compra.total, lista.total);
  assert.equal(compra.total, 72 + 15 + 11.9);
  assert.equal(compra.informado, 11.9); assert.equal(compra.naoInformado, 87);
});
test("compra: editar um preço muda o total e conta como informado", () => {
  const d = reg(comMercados(), "carne", A, 36, "2026-11-01"), base = montaBase(d);
  const linhas = linhasDaCompra([item("1", "carne", { pego: true })], A, base);
  linhas[0] = { ...linhas[0], preco: 34.5, editado: true };
  const t = totalDaCompra(linhas);
  assert.equal(t.total, 34.5); assert.equal(t.informado, 34.5); assert.equal(t.naoInformado, 0);
});
test("compra: linha sem preço fica de fora do total e é contada", () => {
  const linhas = linhasDaCompra([item("1", "pilha", { pego: true }), item("2", "sal", { pego: true, preco: 3, mp: A })], A, montaBase(comMercados()));
  const t = totalDaCompra(linhas);
  assert.equal(t.semPreco, 1); assert.equal(t.comPreco, 1); assert.equal(t.total, 3);
  assert.equal(totalDaCompra([]).total, 0);
  assert.equal(totalDaCompra(null).total, 0);
});
test("compra: grava o histórico dos preços confirmados e ignora o que era só estimativa", () => {
  let d = comMercados(); d = reg(d, "carne", B, 36, "2026-11-01"); d = reg(d, "leite", A, 5, "2026-10-20");
  const base = montaBase(d), itens = [item("1", "carne", { pego: true }), item("2", "leite", { pego: true }), item("3", "ovo", { pego: true, preco: 12, mp: A }), item("4", "pilha", { pego: true })];
  const linhas = linhasDaCompra(itens, A, base);
  assert.deepEqual(linhas.map((l) => l.fonte), ["estimado", "ultimo", "informado", "nenhum"]);
  const novo = aplicaCompra(d, linhas, A, "2026-11-10"), b2 = montaBase(novo);
  assert.equal(estatisticas(b2, "carne").n, 1, "a carne era só estimativa (média de fora): não entra");
  assert.equal(estatisticas(b2, "leite").n, 2, "o leite era o último preço daqui: o dia novo entra");
  assert.equal(estatisticas(b2, "ovo").ultimo.mercadoId, A); assert.equal(estatisticas(b2, "ovo").ultimo.data, "2026-11-10");
  assert.equal(estatisticas(b2, "pilha"), null, "sem preço não vira histórico");
  const editada = linhas.map((l) => (l.id === "1" ? { ...l, preco: 33, editado: true } : l));
  assert.equal(estatisticas(montaBase(aplicaCompra(d, editada, A, "2026-11-10")), "carne").ultimo.preco, 33, "estimativa editada vira preço de verdade");
  assert.equal(estatisticas(montaBase(aplicaCompra(d, editada, A, "2026-11-10")), "carne").ultimo.mercadoId, A);
});
test("compra: sem mercado escolhido, o 'último' de outro lugar não é copiado para 'sem mercado'", () => {
  let d = reg(comMercados(), "arroz", B, 20, "2026-11-01");
  const linhas = linhasDaCompra([item("1", "arroz", { pego: true })], "", montaBase(d));
  assert.equal(linhas[0].fonte, "ultimo");
  assert.equal(estatisticas(montaBase(aplicaCompra(d, linhas, "", "2026-11-10")), "arroz").n, 1);
});
test("compra: item duplicado na compra grava o último valor do dia e o total soma as duas linhas", () => {
  const base = montaBase(comMercados());
  const linhas = linhasDaCompra([item("1", "tomate", { pego: true, preco: 8, mp: A }), item("2", "tomates", { pego: true, preco: 9, mp: A, qtd: 2 })], A, base);
  assert.equal(totalDaCompra(linhas).total, 26);
  const d = aplicaCompra(comMercados(), linhas, A, "2026-11-10");
  assert.equal(d.itens.tomate.r.length, 1); assert.equal(d.itens.tomate.r[0][1], 9);
});
test("compra: quem tinha preço sai da lista; quem não tinha continua, fora do carrinho", () => {
  const itens = [item("1", "carne", { pego: true }), item("2", "pilha", { pego: true }), item("3", "sal")];
  const linhas = [{ id: "1", preco: 36, qtd: 1 }, { id: "2", preco: 0, qtd: 1 }];
  const r = itensAposCompra(itens, linhas, 999);
  assert.deepEqual(r.saiu, ["1"]);
  assert.deepEqual(r.restantes.map((i) => [i.id, i.pego]), [["2", false], ["3", false]]);
  assert.equal(r.restantes[0].t, 999); assert.equal(r.restantes[1].t, 1, "o que não mudou fica como está");
  assert.equal(itens[1].pego, true, "a lista de entrada não muda");
});
test("desfazer a compra: os itens voltam como estavam e o histórico antigo volta com eles", () => {
  let d = escolheMercado(reg(comMercados(), "leite", A, 5, "2026-10-20"), A);
  const antes = [item("1", "carne", { pego: true, preco: 36, mp: A }), item("2", "pilha", { pego: true }), item("3", "sal", { qtd: 2 })];
  const linhas = linhasDaCompra(antes, A, montaBase(d));
  const dadosDepois = aplicaCompra(d, linhas, A, "2026-11-10"), r = itensAposCompra(antes, linhas, 500);
  assert.notDeepEqual(dadosDepois, d);
  // o gasto foi desfeito: guardamos os dados de antes (cópia), e a lista volta
  let n = 0; const volta = restauraCompra([...r.restantes, item("9", "feijão", { t: 700 })], antes, 800, () => `novo${++n}`);
  const porNome = Object.fromEntries(volta.map((i) => [i.nome, i]));
  assert.equal(porNome.carne.pego, true); assert.equal(porNome.carne.preco, 36); assert.equal(porNome.carne.id, "novo1", "o que saiu volta com código novo");
  assert.equal(porNome.pilha.pego, true, "o item sem preço volta marcado");
  assert.equal(porNome.pilha.id, "2", "o que ficou na lista mantém o código");
  assert.equal(porNome.sal.qtd, 2);
  assert.ok(porNome["feijão"], "o que foi adicionado depois continua");
  assert.ok(volta.every((i) => i.t === 800 || i.id === "9"));
  assert.equal(JSON.stringify(limpaDados(d)), JSON.stringify(d), "os dados de antes, guardados, são os mesmos de agora");
});
test("desfazer: registrar de novo o mesmo preço é seguro (não duplica)", () => {
  let d = reg(comMercados(), "leite", A, 5, "2026-11-10");
  const d2 = reg(d, "leite", A, 5, "2026-11-10");
  assert.deepEqual(d2, d);
});

/* ---------- variação ---------- */
import { variacaoNoMercado } from "../js/mercado.js";
test("variação: compara com a primeira vez no mesmo mercado e só aparece a partir de 3%", () => {
  let d = comMercados(); d = reg(d, "arroz", A, 20, "2026-09-03"); d = reg(d, "arroz", B, 30, "2026-09-04"); d = reg(d, "arroz", A, 22.4, "2026-10-10");
  const base = montaBase(d);
  assert.deepEqual(variacaoNoMercado(base, "arroz", "", A, 22.4), { pct: 12, desde: "2026-09-03", antes: 20 });
  assert.equal(variacaoNoMercado(base, "arroz", "", B, 30), null, "um registro só no B");
  assert.equal(variacaoNoMercado(base, "arroz", "", A, 20.4), null, "2% é ignorado");
  assert.equal(variacaoNoMercado(base, "arroz", "", A, 0), null);
  assert.equal(variacaoNoMercado(base, "tomate", "", A, 5), null);
  assert.equal(variacaoNoMercado(base, "arroz", "", "", 24).antes, 20, "sem mercado escolhido vale o primeiro de todos");
});
