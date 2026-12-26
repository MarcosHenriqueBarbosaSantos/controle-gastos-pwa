// Falar para lançar: cada número da frase tem um papel (preço, centavos, medida, quantidade ou o app 99). Ver arrumaNumeros em js/voz.js.
import test from "node:test";
import assert from "node:assert/strict";
import { entendeFala, entendeVarios, entendeComando } from "../js/voz.js";
import { guessCat, AGUA_ATE } from "../js/excel.js";
import { desenhoDoGasto } from "../js/desenhos.js";

const H = "2026-12-25";
/** O que a tela mostraria: um gasto (formulário) ou vários (prévia). */
const le = (f) => { const v = entendeVarios(f, H); return (v ? v.itens : [entendeFala(f, H)]).map((x) => [x.descricao || "", x.valor ?? null]); };
const um = (f, desc, valor) => assert.deepEqual(le(f), [[desc, valor]], f);

test("centavos falados sem a palavra 'centavos' são um valor só", () => {
  um("gastei 4 e 50 numa água", "Água", 4.5);
  um("almoço vinte e dois e noventa", "Almoço", 22.9);
  um("almoço 22 e 90 no débito", "Almoço", 22.9);
  um("almoço 22 e 90 no cartão roxo", "Almoço", 22.9);
  um("gastei 32 reais e 50 no mercado", "Mercado", 32.5);
  um("cinco reais e meio de pão", "Pão", 5.5);
  um("café 4:50", "Café", 4.5);          // é assim que muitos celulares escrevem "quatro e cinquenta"
  um("bala 50 centavos", "Bala", 0.5);
  assert.deepEqual(le("almoço 22 e 90 e café 7 e 50 no débito"), [["Almoço", 22.9], ["Café", 7.5]]);
  assert.deepEqual(le("gastei 30 no almoço e 12 e 50 no café"), [["Almoço", 30], ["Café", 12.5]]);
});

test("dois gastos continuam dois quando há um nome para cada valor, e a prévia oferece a outra leitura", () => {
  assert.deepEqual(le("mercado 50 e 30 na farmácia"), [["Mercado", 50], ["Farmácia", 30]]);
  const r = entendeVarios("almoço 22 e 90 no shopping", H);
  assert.equal(r.itens.length, 2);
  assert.deepEqual([r.um.descricao, r.um.valor], ["Almoço no shopping", 22.9]);
  assert.equal(entendeVarios("mercado 50, farmácia 30 e uber 20", H).um, undefined);
});

test("medida nunca é o preço", () => {
  um("água de 1,5 litro por 4 reais", "Água", 4);
  um("2 kg de carne 40 reais", "Carne", 40);
  um("refri 2l 9,90", "Refri", 9.9);
  um("estacionamento 2 horas 15 reais", "Estacionamento", 15);
  um("um litro e meio de leite 7 reais", "Leite", 7);
  um("uber 12 km 25 reais", "Uber", 25);
  um("jantar para 2 pessoas 80 reais", "Jantar", 80);
  um("comprei 2 litros de leite", "Leite", null);   // o preço não foi dito: o app pergunta, não inventa
});

test("quantidade: 'de' e 'cada' são o preço de um; sem isso, é o total", () => {
  const f = entendeFala("duas águas de 3 reais", H);
  assert.deepEqual([f.valor, f.qtd, f.cada], [6, 2, 3]);
  assert.equal(entendeFala("3 coxinhas de 5 reais cada", H).valor, 15);
  um("3 coxinhas 15 reais", "Coxinhas", 15);
  um("duas águas por 5 reais", "Águas", 5);
  um("cerveja 3 por 10", "Cerveja", 10);
  um("gastei 20 em 2 cervejas", "Cervejas", 20);
  um("2 águas e 1 café 8 reais", "Águas e café", 8);
  um("comprei 2 águas", "Águas", null);
  const p = entendeFala("comprei 3 camisetas de 40 reais no cartão em 3 vezes", H);
  assert.deepEqual([p.descricao, p.valor, p.parcelas, p.forma], ["Camisetas", 120, 3, "Cartão de crédito"]);
  assert.deepEqual(le("gastei 50 mercado 30 farmácia"), [["Mercado", 50], ["Farmácia", 30]]);
  assert.deepEqual(le("pão e leite 10 e café 5"), [["Pão e leite", 10], ["Café", 5]]);
});

test("motorista: a 99 é o app, não o preço, e 'fiz 280 na uber' é ganho", () => {
  const v = entendeVarios("fiz 280 na uber e 90 na 99", H);
  assert.deepEqual(v.itens.map((x) => [x.descricao, x.valor, x.tipo]), [["Uber", 280, "Receita"], ["99", 90, "Receita"]]);
  assert.deepEqual(entendeVarios("recebi da uber 200 e da 99 150", H).itens.map((x) => [x.descricao, x.valor, x.tipo]), [["Uber", 200, "Receita"], ["99", 150, "Receita"]]);
  const g = entendeFala("ganhei 150 na 99", H); assert.deepEqual([g.descricao, g.valor, g.tipo], ["99", 150, "Receita"]);
  um("99 pop 25 reais", "99 pop", 25);
  um("paguei 99 no tênis", "Tênis", 99);      // aqui 99 é o preço
  um("paguei 99 e 90 na internet", "Internet", 99.9);
  assert.equal(entendeFala("tirei 100 da reserva", H).tipo, "Reserva");
  um("abasteci 100 reais", "Combustível", 100);
  um("abasteci 30 litros por 180 reais", "Combustível", 180);
  um("lavei o carro 40 reais", "Lavagem do carro", 40);
});

test("conversa antes do gasto não entra no nome", () => {
  um("deu vontade de beber uma garrafinha de água três reais", "Garrafinha de água", 3);
  um("parei no posto e coloquei 100 de gasolina", "Gasolina", 100);
  um("fui no mercado e gastei 80", "Mercado", 80);
  um("então gastei 50 no mercado", "Mercado", 50);
  um("uma aguinha, três e cinquenta", "Aguinha", 3.5);
  um("almocei no shopping 40", "Almoço no shopping", 40);
  um("Gastei R$ 50 no mercado.", "Mercado", 50);
});

test("água de beber é Alimentação; a conta de água é da casa", () => {
  assert.equal(entendeFala("bebi uma água 3 reais", H).paraBeber, true);
  assert.equal(entendeFala("paguei a água 92 reais", H).paraBeber, undefined);
  for (const [d, v] of [["Água", 3], ["Águas", 6], ["Garrafinha de água", 0], ["Água mineral", 0], ["Água para beber", 0], ["Galão de água", 18]]) assert.equal(guessCat(d, "Despesa", v), "Alimentação", d);
  for (const [d, v] of [["Água", 92], ["Água", 0], ["Conta de água", 12], ["Sabesp", 10], ["Água", AGUA_ATE + 1]]) assert.equal(guessCat(d, "Despesa", v), "Contas da casa", d);
  assert.equal(desenhoDoGasto("Alimentação", "Água"), "💧");
  assert.equal(desenhoDoGasto("Contas da casa", "Água"), "🚿");
});

test("gastos do dia a dia têm categoria, sem palavra solta pegar o que não é", () => {
  const casos = { "Almoço": "Alimentação", "Café": "Alimentação", "Coxinha": "Alimentação", "Pão de queijo": "Alimentação", "Remédio": "Saúde", "Ônibus": "Transporte", "Barbeiro": "Beleza", "Tênis": "Roupas", "Feira": "Mercado", "Combustível": "Transporte",
    "Pão de Açúcar": "Mercado", "Cafeteira": "Outros", "São Paulo": "Outros", "Presente da família": "Outros" };
  for (const [d, c] of Object.entries(casos)) assert.equal(guessCat(d, "Despesa"), c, d);
  assert.equal(guessCat("Uber", "Receita"), "Renda extra");
});

test("frase comum não vira comando", () => { for (const f of ["fiz 280 na uber", "bebi uma água 3 reais", "duas águas de 3 reais"]) assert.equal(entendeComando(f, H), null, f); });

test("fiz, tirei e rodei com app só viram entrada quando o valor vem logo depois do verbo", () => {
  const tipo = (f) => { const r = entendeFala(f, "2026-11-14"); return [r.tipo, r.valor, Boolean(r.retirada)]; };
  for (const [f, v] of [["fiz uma corrida de uber 25 reais", 25], ["fiz um pedido no ifood de 45 reais", 45], ["fiz compras no rappi 120", 120], ["rodei de uber e gastei 40", 40]]) assert.deepEqual(tipo(f), ["Despesa", v, false], f);
  assert.deepEqual(tipo("tirei 100 da reserva pra uber"), ["Reserva", 100, true]);
  for (const [f, v] of [["fiz 280 na uber", 280], ["tirei 90 na 99", 90], ["faturei 300 no ifood", 300]]) assert.deepEqual(tipo(f), ["Receita", v, false], f);
});
test("o segundo item só é entrada quando não tem nome de gasto", () => {
  const tipos = (f) => entendeVarios(f, "2026-11-14").itens.map((i) => i.tipo[0]).join("");
  assert.equal(tipos("recebi 2000 de salário e 150 da luz"), "RD");
  assert.equal(tipos("recebi 100 da uber, 40 do almoço e 30 da gasolina"), "RDD");
  assert.equal(tipos("recebi 80 da 99 e 120 da uber"), "RR");
});
test("mês, semana e ano depois do valor não apagam o preço", () => {
  for (const [f, v] of [["luz 120 mês passado", 120], ["netflix 55 mês que vem", 55], ["mercado 200 semana passada", 200], ["academia 90 mês", 90], ["aluguel 1200 mês de dezembro", 1200]]) assert.equal(entendeFala(f, "2026-11-14").valor, v, f);
});
test("preço por quilo, litro ou pessoa multiplica; a garrafa de 1,5 litro não", () => {
  for (const [f, v] of [["2 quilos de carne a 40 reais", 80], ["20 litros de gasolina a 6 reais", 120], ["rodízio 3 pessoas 60 reais cada", 180], ["água de 1,5 litro a 4 reais", 4], ["2 quilos de carne 40 reais", 40]]) assert.equal(entendeFala(f, "2026-11-14").valor, v, f);
});
test("25 e 18 são dois gastos; 4 e 50 é R$ 4,50", () => {
  assert.equal(entendeVarios("uber 25 e 18", "2026-11-14")?.itens.length, 2);
  assert.equal(entendeFala("água 4 e 50", "2026-11-14").valor, 4.5);
});
