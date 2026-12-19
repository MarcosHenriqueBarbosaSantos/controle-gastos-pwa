// v376: lista única de contas, "Guarde R$ X até o dia Y", reserva de 25% e contas do carro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { listaDeContas, guardarAteProximaEntrada, reservaDaEntrada, reservaDoMes, mesesGuardando, sugestaoDeSubirReserva, pctReserva, contaEhDoCarro, faltaPagarNoMes, calcMes } from "../js/calc.js";

const HOJE = "2026-11-14";
const base = () => ({
  lancamentos: [],
  fixos: [
    { id: "f1", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 10, valor: 1200, desde: "2026-11-01", ate: null },
    { id: "f2", tipo: "Despesa", descricao: "Internet", categoria: "Moradia", dia: 15, valor: 100, desde: "2026-11-01", ate: null },
    { id: "f3", tipo: "Despesa", descricao: "Parcela do carro", categoria: "Parcelas e financiamentos", dia: 20, valor: 650, desde: "2026-11-01", ate: null },
    { id: "f4", tipo: "Despesa", descricao: "Academia", categoria: "Saúde", dia: 3, valor: 90, desde: "2026-11-01", ate: null },
    { id: "r1", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3000, desde: "2026-01-01", ate: null },
  ],
  faturas: [], cartoes: [], pagos: [{ fixo_id: "f4", mes: "2026-11-01" }], foraDoMes: [],
});

test("lista única: atrasadas primeiro (de qualquer mês), depois as que vencem, depois as pagas", () => {
  const st = base(); st.fixos[0].desde = "2026-10-01"; st.pagos.push({ fixo_id: "f1", mes: "2026-10-01" }); // aluguel de outubro pago; o de novembro (dia 10) está atrasado
  const l = listaDeContas(st, HOJE);
  const estados = l.itens.map((x) => x.estado);
  assert.deepEqual(estados.slice(0, estados.lastIndexOf("atrasada") + 1).every((e) => e === "atrasada"), true);
  assert.equal(l.itens[0].estado, "atrasada");
  assert.equal(l.itens.at(-1).estado, "paga");
  assert.ok(l.itens.some((x) => x.titulo === "Academia" && x.estado === "paga"));
  assert.deepEqual(l.itens.filter((x) => x.estado === "vence").map((x) => x.titulo), ["Internet", "Parcela do carro"]);
});
test("a lista bate com o Falta pagar do mês (mesmo número do Início, do Extrato e do Planejar)", () => {
  const st = base(), l = listaDeContas(st, HOJE), c = calcMes(st, "2026-11", HOJE);
  assert.equal(Math.round((l.atrasadas.total + l.aPagar.total) * 100), Math.round(faltaPagarNoMes(c) * 100));
});
test("mês passado: a lista mostra as contas daquele mês, todas em atraso", () => {
  const st = base(); st.fixos[0].desde = "2026-10-01"; const l = listaDeContas(st, HOJE, { mes: "2026-10" });
  assert.ok(l.itens.length > 0 && l.itens.filter((x) => x.estado !== "paga").every((x) => x.estado === "atrasada"));
});
test("Guarde R$ X até o dia Y: soma o que vence antes da próxima entrada", () => {
  const st = base(); st.fixos[4].dia = 25; // o salário cai dia 25
  const g = guardarAteProximaEntrada(st, HOJE);
  assert.equal(g.entrada, "2026-11-25");
  assert.equal(g.valor, 1200 + 100 + 650); // aluguel atrasado + internet + parcela
  assert.equal(g.ate, "2026-11-20");
  assert.equal(g.valorEntrada, 3000);
});
test("sem próxima entrada ou sem conta antes dela, não inventa (null)", () => {
  const st = base(); st.fixos = st.fixos.filter((f) => f.tipo !== "Receita");
  assert.equal(guardarAteProximaEntrada(st, HOJE), null);
  const st2 = base(); st2.fixos = st2.fixos.filter((f) => f.tipo === "Receita");
  assert.equal(guardarAteProximaEntrada(st2, HOJE), null);
});
test("a próxima entrada pode ser a do mês que vem", () => {
  const g = guardarAteProximaEntrada(base(), HOJE); // salário dia 5 = 05/12
  assert.equal(g.entrada, "2026-12-05");
  assert.ok(g.valor >= 1200 + 100 + 650);
});

test("reserva: 25% por padrão, percentual editável e sem valores absurdos", () => {
  assert.equal(reservaDaEntrada(1000), 250);
  assert.equal(reservaDaEntrada(1000, 30), 300);
  assert.equal(reservaDaEntrada(-5), 0);
  assert.equal(pctReserva(undefined), 25); assert.equal(pctReserva(0), 25); assert.equal(pctReserva(120), 25); assert.equal(pctReserva(10), 10);
});
test("reserva do mês: meta = 25% do que entrou; guardar a mais num mês não diminui a meta do seguinte", () => {
  const st = base();
  st.lancamentos.push({ id: "g1", data: "2026-10-06", tipo: "Reserva", categoria: "Reserva de emergência", forma: "", valor: 5000, descricao: "Guardei" });
  const out = reservaDoMes(st, "2026-10", HOJE), nov = reservaDoMes(st, "2026-11", HOJE);
  assert.equal(out.meta, 750); assert.ok(out.feito);
  assert.equal(nov.meta, 750); assert.equal(nov.guardado, 0); assert.equal(nov.falta, 750); assert.equal(nov.feito, false);
});
test("retirar da reserva é avisado (retirou) e o guardado não fica negativo", () => {
  const st = base();
  st.lancamentos.push({ id: "r", data: "2026-11-02", tipo: "Reserva", categoria: "Reserva de emergência", forma: "Retirada", valor: 200, descricao: "Retirei" });
  const r = reservaDoMes(st, "2026-11", HOJE);
  assert.equal(r.retirou, true); assert.equal(r.guardado, 0);
});
test("subir para 30%: só depois de 12 meses seguidos guardando 25%", () => {
  const st = base(); st.fixos[0].desde = "2025-01-01"; st.fixos[1].desde = "2025-01-01";
  st.fixos[3].desde = "2025-01-01"; st.fixos[2].desde = "2025-01-01"; st.fixos[4].desde = "2025-01-01";
  const guarda = (m) => st.lancamentos.push({ id: "g" + m, data: m + "-06", tipo: "Reserva", categoria: "Reserva de emergência", forma: "", valor: 750, descricao: "Guardei" });
  ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09"].forEach(guarda); // 11 meses
  assert.equal(mesesGuardando(st, HOJE), 0); // outubro (mês passado) ficou sem guardar: a fila quebra
  guarda("2026-10");
  assert.equal(mesesGuardando(st, HOJE), 12);
  assert.equal(sugestaoDeSubirReserva(st, HOJE, 25), 30);
  assert.equal(sugestaoDeSubirReserva(st, HOJE, 20), null);
  st.lancamentos = st.lancamentos.filter((x) => x.id !== "g2026-03");
  assert.equal(sugestaoDeSubirReserva(st, HOJE, 25), null);
});

test("conta do carro: pela categoria, pelo nome ou pela marca da pessoa (a marca vale mais)", () => {
  assert.equal(contaEhDoCarro({ descricao: "Parcela do carro", categoria: "Parcelas e financiamentos" }), true);
  assert.equal(contaEhDoCarro({ descricao: "Sem Parar", categoria: "Outros" }), true);
  assert.equal(contaEhDoCarro({ descricao: "Troca", categoria: "Manutenção" }), true);
  assert.equal(contaEhDoCarro({ descricao: "Aluguel", categoria: "Moradia" }), false);
  assert.equal(contaEhDoCarro({ id: "x", descricao: "Oficina do Zé", categoria: "Outros" }, { x: true }), true);
  assert.equal(contaEhDoCarro({ id: "x", descricao: "IPVA", categoria: "Outros" }, { x: false }), false);
});
