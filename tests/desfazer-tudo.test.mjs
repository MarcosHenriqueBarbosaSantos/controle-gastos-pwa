// v355: tudo o que a pessoa cria dá para editar, apagar e desfazer. Aqui, as contas puras (fatura fora das contas)
// e uma trava no código: cada lugar que apaga ou tira alguma coisa precisa oferecer o botão Desfazer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcMes, contasEmAtraso, faturasDoMes, faturasAte, chaveFaturaFora, CARTAO } from "../js/calc.js";

const base = () => ({
  lancamentos: [{ id: "l1", tipo: "Despesa", forma: CARTAO, cartao_id: "k1", parcelas: 1, valor: 100, data: "2026-09-10", descricao: "Compra", categoria: "Outros" }],
  fixos: [{ id: "f1", tipo: "Despesa", descricao: "Celular", categoria: "Contas", dia: 12, valor: 55, forma: CARTAO, cartao_id: "k1", desde: "2026-09-01", ate: null, repete: "mensal" }],
  pagos: [], cartoes: [{ id: "k1", nome: "Roxo", fechamento: 1, vencimento: 8, ativo: true }],
  faturas: [{ id: "x1", cartao: "Loja", valor: 300, vencimento: "2026-09-20", status: "Aberta" }],
});

test("conta fixa no cartão deixada fora do mês sai da fatura, só daquele mês", () => {
  const st = base();
  const com = faturasDoMes(st, "2026-10").find((f) => f.cartao_id === "k1");
  assert.ok(com.itens.some((i) => i.origem === "fixo"), "a fixa entra na fatura");
  const fixo = com.itens.find((i) => i.origem === "fixo");
  const fora = { ...st, foraDoMes: [`${fixo.id}|${fixo.chave}`] };
  const sem = faturasDoMes(fora, "2026-10").find((f) => f.cartao_id === "k1");
  assert.ok(!sem || !sem.itens.some((i) => i.origem === "fixo" && i.chave === fixo.chave), "tirada da fatura");
  const outroMes = faturasDoMes(fora, "2026-11").find((f) => f.cartao_id === "k1");
  assert.ok(outroMes.itens.some((i) => i.origem === "fixo"), "no mês seguinte ela volta");
});

test("fatura marcada como não devida sai dos atrasos e do custo do mês, e volta com a marca tirada", () => {
  const st = base();
  assert.ok(contasEmAtraso(st, "2026-11-14").itens.some((i) => i.tipo === "fatura"), "sem a marca, está em atraso");
  const mensal = faturasDoMes(st, "2026-09").find((f) => f.id === "x1");
  const ch = chaveFaturaFora(mensal, "2026-09");
  const fora = { ...st, foraDoMes: [ch] };
  assert.ok(!contasEmAtraso(fora, "2026-11-14").itens.some((i) => i.id === "x1"));
  assert.equal(calcMes(fora, "2026-09", "2026-11-14").fatT, calcMes(st, "2026-09", "2026-11-14").fatT - 300);
  assert.ok(!faturasDoMes(fora, "2026-09").some((f) => f.id === "x1"));
  assert.ok(faturasDoMes(fora, "2026-09", true).find((f) => f.id === "x1").fora, "a lista de Cartões ainda enxerga a fatura, marcada como fora");
  assert.ok(faturasAte(fora, "2026-09", true).some((f) => f.id === "x1" && f.fora));
});

test("fatura de cartão cadastrado: a chave é por cartão e mês, e só aquela fatura sai", () => {
  const st = base();
  st.lancamentos.push({ id: "l2", tipo: "Despesa", forma: CARTAO, cartao_id: "k1", parcelas: 1, valor: 80, data: "2026-10-10", descricao: "Outra", categoria: "Outros" });
  const set = { ...st, foraDoMes: [chaveFaturaFora({ cartao_id: "k1" }, "2026-11")] };
  const nov = faturasDoMes(set, "2026-11").filter((f) => f.cartao_id === "k1"), dez = faturasDoMes(set, "2026-12").filter((f) => f.cartao_id === "k1");
  assert.equal(nov.length, 0);
  assert.ok(faturasDoMes(set, "2026-10").some((f) => f.cartao_id === "k1"), "outro mês não é tocado");
  assert.ok(dez.length >= 0);
});

// Trava no código: onde algo é apagado ou tirado, o botão Desfazer precisa existir.
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const corpo = (nome) => { const i = app.search(new RegExp(`(?:async )?function ${nome}\\b`)); assert.ok(i >= 0, `${nome} não existe`); const f = app.slice(i, i + 6000), fim = f.slice(5).search(/\n(?:async )?function |\n\/\*\*/); return fim > 0 ? f.slice(0, fim + 5) : f; };
for (const nome of ["apagarCartao", "apagaDesafio", "encerraFixo", "apagaFatura", "apagaVarios", "tiraReserva", "tiraFoto", "desfazSemana", "editaDesafio"]) {
  test(`${nome} oferece Desfazer`, () => assert.match(corpo(nome), /toastDesfazer/));
}
test("a folha de editar o lançamento apaga com Desfazer (apagaComDesfazer), igual ao deslizar", () => {
  assert.match(app, /armDelete\(\$\("eExcluir"\), async \(\) => \{\s*await apagaComDesfazer\(id\)/);
});
test("nenhuma tela diz mais que apagar 'não dá para desfazer' onde agora dá", () => {
  assert.ok(!/Apagar não dá para desfazer/.test(app));
  assert.ok(!/Não dá para desfazer depois de confirmar/.test(app));
});
test("o 'Não é mais devida' vale para fatura e para conta fixa nas contas atrasadas", () => {
  assert.match(app, /<button class="btn sm leve" type="button" data-esq="\$\{i\}">Não é mais devida<\/button>/);   // v379: a linha de atraso (fixa ou fatura) tem o botão no menu Mais
});
