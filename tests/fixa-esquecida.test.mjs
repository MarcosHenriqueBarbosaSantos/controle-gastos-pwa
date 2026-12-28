// Conta fixa esquecida: "Você ainda paga isso?" quando uma conta fixa passa 2 meses seguidos ou mais sem pagamento.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contasEmAtraso, atrasoExplicado, fixasEsquecidas, calcMes, contasPorAba, planoDoMes, addM, DIAS_SEM_PERGUNTAR } from "../js/calc.js";

const HOJE = "2026-11-14";
const st = () => ({
  lancamentos: [], faturas: [], cartoes: [], foraDoMes: [], pagos: [],
  fixos: [
    { id: "carro", tipo: "Despesa", descricao: "carro-mãe", categoria: "Outros", dia: 10, valor: 300, desde: "2026-07-01", ate: null },
    { id: "net", tipo: "Despesa", descricao: "Internet", categoria: "Moradia", dia: 20, valor: 100, desde: "2026-09-01", ate: null },
    { id: "sal", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3000, desde: "2026-07-01", ate: null },
  ],
});
const lista = (s, resp = {}) => fixasEsquecidas(contasEmAtraso(s, HOJE), s, HOJE, resp);

test("conta com 2 meses ou mais seguidos sem pagar vira pergunta; entrada, conta em dia e só 1 mês não", () => {
  const e = lista(st());
  assert.deepEqual(e.map((x) => x.id), ["carro", "net"]);          // internet: set e out (nov vence dia 20) = 2 meses
  assert.equal(e[0].n, 5); assert.equal(e[0].encerrarEm, "2026-07"); assert.equal(e[0].total, 1500);
  const s = st(); s.fixos[1].desde = "2026-10-01";                  // internet só com out atrasado: 1 mês
  assert.deepEqual(lista(s).map((x) => x.id), ["carro"]);
});

test("com pagamento antigo: a pergunta conta só depois do último pagamento, e encerra a partir do atraso mais antigo dali", () => {
  const s = st(); s.pagos.push({ fixo_id: "carro", mes: "2026-07-01" }, { fixo_id: "carro", mes: "2026-08-01" });
  const e = lista(s).find((x) => x.id === "carro");
  assert.equal(e.ultimoPago, "2026-08"); assert.deepEqual(e.meses, ["2026-09", "2026-10", "2026-11"]); assert.equal(e.encerrarEm, "2026-09");
});

test("conta paga em dia nos últimos meses não vira pergunta, mesmo com buraco antigo", () => {
  const s = st(); ["2026-09", "2026-10", "2026-11"].forEach((m) => s.pagos.push({ fixo_id: "carro", mes: m + "-01" }));
  assert.ok(!lista(s).some((x) => x.id === "carro"));
});

test("um mês deixado de fora quebra a sequência; conta com prazo e conta de todo dia não entram", () => {
  const s = st(); s.foraDoMes.push("carro|2026-10-01");
  assert.ok(!lista(s).some((x) => x.id === "carro"), "depois do mês de fora só sobra novembro: 1 mês seguido");
  const s2 = st(); s2.foraDoMes.push("carro|2026-08-01");
  const e2 = lista(s2).find((x) => x.id === "carro");
  assert.equal(e2.n, 3);                          // set, out e nov seguidos (julho ficou separado pelo mês de fora)
  assert.equal(e2.encerrarEm, "2026-07");         // encerrar tira também o julho: tudo o que ficou sem pagamento depois do último pagamento
  const p = st(); p.fixos[0].ate = "2027-03-01"; assert.ok(!lista(p).some((x) => x.id === "carro"));
  const d = st(); d.fixos[0].repete = "diario"; assert.ok(!lista(d).some((x) => x.id === "carro"));
});

test("Sim, ainda pago: a pergunta some por 30 dias e volta no dia 30", () => {
  const hoje29 = "2026-10-16", hoje30 = "2026-10-15";
  const s = st(), at = contasEmAtraso(s, HOJE);
  assert.equal(DIAS_SEM_PERGUNTAR, 30);
  assert.ok(!fixasEsquecidas(at, s, HOJE, { carro: hoje29 }).some((x) => x.id === "carro"));   // 29 dias
  assert.ok(fixasEsquecidas(at, s, HOJE, { carro: hoje30 }).some((x) => x.id === "carro"));    // 30 dias
  assert.ok(fixasEsquecidas(at, s, HOJE, { carro: hoje29 }).some((x) => x.id === "net"), "só a conta respondida sai");
});

test("Não, encerrar: os mesmos números em Início, Extrato, Planejar e tela de atrasadas", () => {
  const s = st(), e = lista(s).find((x) => x.id === "carro");
  s.fixos[0].ate = addM(e.encerrarEm, -1) + "-01";                  // o que o "Encerrar a partir deste mês" grava
  const at = contasEmAtraso(s, HOJE), ex = atrasoExplicado(at, HOJE);
  assert.ok(!at.itens.some((x) => x.id === "carro"));
  assert.equal(ex.total, at.total); assert.equal(ex.n, at.itens.length);
  assert.equal(planoDoMes(s, "2026-11", HOJE).atraso.total, at.total);   // Planejar
  for (const m of ["2026-07", "2026-09", "2026-11"]) {
    const c = calcMes(s, m, HOJE), ab = contasPorAba(c, HOJE);       // Início e Extrato leem o mesmo calcMes
    assert.ok(!c.fx.some((o) => o.id === "carro"), `fora de ${m}`);
    assert.equal(ab.mes.falta, c.fx.filter((o) => !c.pagosSet.has(o.id + "|" + o.chave)).reduce((t, o) => t + Number(o.valor), 0));
  }
  assert.ok(!lista(s).some((x) => x.id === "carro"));
});

test("Desfazer o encerramento traz tudo de volta, igual ao começo", () => {
  const s = st(), antes = contasEmAtraso(s, HOJE).total;
  s.fixos[0].ate = "2026-06-01"; assert.ok(contasEmAtraso(s, HOJE).total < antes);
  s.fixos[0].ate = null; assert.equal(contasEmAtraso(s, HOJE).total, antes);
});

// Trava no código: a pergunta existe nas duas telas e cada botão faz o que prometeu.
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
test("a pergunta aparece em Contas e na tela de atrasadas, com os 3 botões e Desfazer", () => {
  assert.match(app, /htmlPerguntaFixa\(contasEmAtraso\(S\.data, hj, S\.prefs\.saldoDesde\)\)/);    // Contas (v412)
  assert.match(app, /<h3>Contas em atraso<\/h3>\$\{htmlPerguntaFixa\(at\)\}/);                           // atrasadas
  for (const t of ["Você ainda paga isso?", "Sim, ainda pago", "Não, encerrar", "Já paguei"]) assert.ok(app.includes(t), t);
  const i = app.indexOf("function ligaPerguntaFixa"), f = app.slice(i, i + 2200);
  assert.match(f, /toastDesfazer/); assert.match(f, /encerraFixo\(id, e\.encerrarEm\)/); assert.match(f, /mesesDaConta\(id\)/); assert.match(f, /fixaSim/);
});
