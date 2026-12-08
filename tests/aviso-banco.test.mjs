import { test } from "node:test";
import assert from "node:assert/strict";
import { leAvisos, chaveDoAviso, nomeBonito, cartaoDoAviso, avisoParaLancamento, novosAvisos, linhaParaGravar, fraseDaFila } from "../js/aviso-banco.js";
import { CATS_PADRAO } from "../js/calc.js";

const T = new Date(2026, 10, 4, 14, 30).getTime();   // 04/11/2026 14:30, hora local
const cartoes = [{ id: "nu", nome: "Nubank roxo" }, { id: "it", nome: "Itaú" }];
const ctx = { categorias: CATS_PADRAO, cartoes };
const av = (x) => ({ t: T, b: "Nubank", k: "compra_credito", v: 45.9, l: "MERCADO EXTRA*SP 0123", ...x });

test("lê o JSON com segurança e descarta aviso malformado", () => {
  assert.deepEqual(leAvisos("não é json"), []);
  assert.deepEqual(leAvisos('{"a":1}'), []);
  const r = leAvisos(JSON.stringify([av(), { t: 0, k: "pix_enviado", v: 5 }, { t: T, k: "outro", v: 5 }, { t: T, k: "pix_enviado", v: -3 }, null]));
  assert.equal(r.length, 1);
  assert.equal(leAvisos(JSON.stringify(Array.from({ length: 100 }, (_, i) => av({ t: T + i })))).length, 40);
});

test("nome da loja fica bonito", () => {
  assert.equal(nomeBonito("MERCADO EXTRA*SP 0123"), "Mercado Extra");
  assert.equal(nomeBonito("PADARIA DO ZE LTDA"), "Padaria do Ze");
  assert.equal(nomeBonito("", "Compra"), "Compra");
});

test("compra no crédito: despesa, cartão pelo banco, data local, categoria pela loja", () => {
  const x = avisoParaLancamento(av(), ctx);
  assert.deepEqual([x.tipo, x.valor, x.descricao, x.forma, x.cartao_id, x.parcelas, x.data, x.categoria], ["Despesa", 45.9, "Mercado Extra", "Cartão de crédito", "nu", 1, "2026-11-04", "Mercado"]);
});

test("parcelas e final do cartão", () => {
  const x = avisoParaLancamento(av({ p: 3, c: "9999", b: "Banco X" }), { ...ctx, finais: { 9999: "it" } });
  assert.deepEqual([x.parcelas, x.cartao_id], [3, "it"]);
  // sem pista e com dois cartões: não chuta
  const y = avisoParaLancamento(av({ b: "Banco X" }), ctx);
  assert.equal(y.cartao_id, null); assert.equal(y.cartaoSemPista, true);
  assert.equal(cartaoDoAviso(av({ b: "Banco X" }), [cartoes[0]]), "nu");   // um cartão só
});

test("débito, pix enviado, pix recebido e recebido", () => {
  const d = avisoParaLancamento(av({ k: "compra_debito" }), ctx); assert.deepEqual([d.tipo, d.forma, d.cartao_id], ["Despesa", "Débito", null]);
  const pe = avisoParaLancamento(av({ k: "pix_enviado", l: "" }), ctx); assert.deepEqual([pe.forma, pe.descricao], ["Pix", "Pix enviado"]);
  const pr = avisoParaLancamento(av({ k: "pix_recebido", l: "Maria Silva", v: 100 }), ctx); assert.deepEqual([pr.tipo, pr.forma, pr.descricao], ["Receita", "Pix", "Maria Silva"]);
  assert.ok(CATS_PADRAO.Receita.includes(pr.categoria));
  const r = avisoParaLancamento(av({ k: "recebido", l: "" }), ctx); assert.equal(r.descricao, "Entrada");
  assert.equal(linhaParaGravar(r).forma, "");
});

test("categoria aprendida vale e categoria que o app não tem não entra", () => {
  assert.equal(avisoParaLancamento(av({ l: "LOJA QUALQUER" }), { ...ctx, aprendida: () => "Lazer" }).categoria, "Lazer");
  assert.equal(avisoParaLancamento(av({ l: "LOJA QUALQUER" }), { ...ctx, aprendida: () => "Inexistente" }).categoria, "Outros");
});

test("não duplica: mesma hora+valor+loja já lançada, na fila, já vista ou repetida na lista", () => {
  const a = av(), k = chaveDoAviso(a);
  assert.equal(k, chaveDoAviso(av({ l: "mercado extra*sp 0123" })));   // maiúscula não muda a chave
  assert.notEqual(k, chaveDoAviso(av({ v: 46 })));
  assert.equal(novosAvisos([a], { lancamentos: [{ import_key: k }] }, ctx).length, 0);
  assert.equal(novosAvisos([a], { fila: [{ chave: k }] }, ctx).length, 0);
  assert.equal(novosAvisos([a], { vistos: [k] }, ctx).length, 0);
  assert.equal(novosAvisos([a, { ...a }], {}, ctx).length, 1);
  assert.equal(novosAvisos([a, av({ t: T + 1 })], {}, ctx).length, 2);
});

test("avisa quando já existe um lançamento igual feito à mão", () => {
  const [x] = novosAvisos([av()], { lancamentos: [{ data: "2026-11-04", valor: 45.9, tipo: "Despesa", forma: "Cartão de crédito" }] }, ctx);
  assert.equal(x.talvezJaLancado, true);
});

test("linha para gravar e a frase do aviso", () => {
  const x = avisoParaLancamento(av({ p: 2 }), ctx), l = linhaParaGravar(x);
  assert.deepEqual([l.cartao_id, l.parcelas, l.import_key, l.forma], ["nu", 2, x.chave, "Cartão de crédito"]);
  assert.equal(fraseDaFila([x]), "1 gasto do banco para conferir");
  assert.equal(fraseDaFila([x, x, x]), "3 gastos do banco para conferir");
  assert.equal(fraseDaFila([x, { tipo: "Receita" }]), "2 avisos do banco para conferir");
});
