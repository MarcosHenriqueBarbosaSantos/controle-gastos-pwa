import test from "node:test";
import assert from "node:assert/strict";
import { passosDeAgora } from "../js/passos.js";
import { demoSeed } from "../js/store.js";

const base = (x = {}) => ({ lancamentos: [], fixos: [], pagos: [], faturas: [], cartoes: [], ...x });
const fixo = (id, descricao, dia, valor, extra = {}) => ({ id, tipo: "Despesa", descricao, categoria: "Moradia", dia, valor, forma: "Boleto", desde: "2027-01-01", ate: null, ...extra });
const sal = (valor, dia = 5) => fixo("sal", "Salário", dia, valor, { tipo: "Receita", forma: "" });
const lan = (data, valor, x = {}) => ({ id: data + valor, data, descricao: "Gasto", tipo: "Despesa", categoria: "Outros", forma: "Pix", valor, parcelas: 1, cartao_id: null, ...x });
const ids = (p) => p.map((x) => x.id);
const frases = (p) => p.map((x) => x.frase.replace(/\s/g, " "));
const ver = (p) => { assert.ok(p.length <= 3); for (const x of p) { assert.ok(x.botao.acao && x.botao.rotulo); assert.doesNotMatch(x.frase, /NaN|undefined|null/); } };

test("sem dados: só pede dados, sem número", () => {
  const p = passosDeAgora(base(), "2027-01-10"); ver(p);
  assert.deepEqual(ids(p), ["pedir-renda", "pedir-contas"]);
  assert.ok(p.every((x) => x.valor === null));
});
test("sem renda: pede a renda e não manda guardar nem gastar por dia", () => {
  const p = passosDeAgora(base({ fixos: [fixo("a", "Luz", 20, 182)] }), "2027-01-10"); ver(p);
  assert.equal(p[0].id, "pedir-renda");
  assert.ok(!ids(p).some((i) => ["guardar", "por-dia", "vermelho"].includes(i)));
});
test("conta atrasada vem primeiro", () => {
  const p = passosDeAgora(base({ fixos: [fixo("a", "Luz", 7, 182), sal(3000)] }), "2027-01-10"); ver(p);
  assert.equal(frases(p)[0], "Pague Luz hoje ou marque como paga: R$ 182,00, venceu há 3 dias.");
  assert.equal(p[0].botao.acao, "paguei");
  assert.ok(!ids(p).includes("guardar"));
});
test("atraso de outro mês: total soma tudo e não diz quanto gastar por dia", () => {
  const p = passosDeAgora(base({ fixos: [fixo("a", "Aluguel", 10, 1000), sal(3000)] }), "2027-02-12"); ver(p);
  assert.match(frases(p)[0], /2 contas atrasadas: R\$ 2\.000,00/);
  assert.ok(!ids(p).includes("por-dia"));
});
test("mês no vermelho: diz quanto falta", () => {
  const p = passosDeAgora(base({ fixos: [fixo("a", "Aluguel", 25, 1500), sal(1000)] }), "2027-01-10"); ver(p);
  assert.equal(p[0].id, "vermelho"); assert.equal(p[0].valor, 500);
});
test("parcela de cartão: separa só a parcela da fatura", () => {
  const cartoes = [{ id: "c", nome: "Roxo", fechamento: 1, vencimento: 15, ativo: true }];
  const st = base({ cartoes, fixos: [sal(3000)], lancamentos: [lan("2026-12-20", 360, { forma: "Cartão de crédito", cartao_id: "c", parcelas: 3 })] });
  const p = passosDeAgora(st, "2027-01-10"); ver(p);
  const x = p.find((y) => y.id === "proxima"); assert.equal(x.valor, 120); assert.equal(x.prazo, "2027-01-15");
});
test("motorista (renda variável): valor por dia rodado, sem pedir salário", () => {
  const p = passosDeAgora(base({ fixos: [fixo("a", "Parcela do carro", 20, 900)] }), "2027-01-10", { motorista: { diasSemana: 6 } }); ver(p);
  assert.equal(p[0].id, "motorista"); assert.ok(p[0].valor > 0 && p[0].valor < 900);
  assert.ok(!ids(p).includes("pedir-renda"));
});
test("mês com sobra: guarda o que a meta pede, só com dinheiro na mão", () => {
  const st = base({ fixos: [sal(3000), fixo("a", "Luz", 20, 200)], pagos: [] });
  const p = passosDeAgora(st, "2027-01-10"); ver(p);
  const g = p.find((x) => x.id === "guardar"); assert.equal(g.valor, 750);   // 25% de 3000
  assert.equal(g.botao.acao, "guardar");
  assert.ok(!ids(passosDeAgora(st, "2027-01-02")).includes("guardar"));   // salário ainda não caiu
});
test("demonstração 01/01: os números batem com os da tela", () => {
  let i = 0; const st = demoSeed("2027-01-01")(() => "id" + i++);
  const p = passosDeAgora(st, "2027-01-01"); ver(p);
  assert.match(frases(p)[0], /faltam R\$ 92,63 até o dia 05/);
  const q = passosDeAgora(st, "2027-01-01", { sobraAnterior: 1199.6 });
  assert.equal(q[0].id, "conferir-saldo");
});
test("não muda os dados", () => {
  const st = base({ fixos: [sal(3000), fixo("a", "Luz", 7, 182)] }), antes = JSON.stringify(st);
  passosDeAgora(st, "2027-01-10"); assert.equal(JSON.stringify(st), antes);
});
test("parte de hoje bate com o alto do Início, já descontado o que gastou hoje", () => {
  const st = base({ fixos: [sal(3100, 1)], lancamentos: [lan("2027-01-10", 40)] });
  const x = passosDeAgora(st, "2027-01-10").find((y) => y.id === "por-dia");
  assert.equal(x.valor, 100.91);   // (3060 + 40) / 22 dias = 140,91; menos os 40 de hoje
});
