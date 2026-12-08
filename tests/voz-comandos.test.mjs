// Comandos falados: mexer nas contas, controlar a jornada e abrir telas.
import test from "node:test";
import assert from "node:assert/strict";
import { entendeComando, acharPeloNome, fixoDeLancamento, fimDeFixa, fraseDaJornada, realFalado } from "../js/voz.js";

const HOJE = "2026-11-04";
const c = (f) => entendeComando(f, HOJE);
const sem = (o) => { const { texto, ...r } = o || {}; return o ? r : o; };

test("comando: virar conta fixa", () => {
  assert.deepEqual(sem(c("a conta de luz é fixa")), { acao: "fixar", alvo: "Luz" });
  assert.deepEqual(sem(c("internet 120 todo dia 10")), { acao: "fixar", alvo: "Internet", valor: 120, dia: 10 });
  assert.deepEqual(sem(c("luz 180 todo mês")), { acao: "fixar", alvo: "Luz", valor: 180 });
  assert.deepEqual(sem(c("deixa a academia fixa")), { acao: "fixar", alvo: "Academia" });
  assert.equal(c("gasolina 20 todo dia"), null);   // todo dia sem número é diário: não é conta fixa mensal
});

test("comando: deixar de ser fixa (sem apagar)", () => {
  for (const f of ["a academia não é mais fixa", "tira a academia das contas fixas", "para de repetir a academia", "deixa a academia de ser fixa"]) assert.deepEqual(sem(c(f)), { acao: "desfixar", alvo: "Academia" }, f);
});

test("comando: apagar um gasto ou uma conta", () => {
  assert.deepEqual(sem(c("apaga o gasto do mercado de hoje")), { acao: "apagar", alvo: "Mercado", tipo: "gasto", quando: "hoje" });
  assert.deepEqual(sem(c("tira a conta de luz deste mês")), { acao: "apagar", alvo: "Luz", tipo: "conta", quando: "mes" });
  assert.deepEqual(sem(c("apaga o último gasto")), { acao: "apagar", alvo: "", tipo: "gasto", ultimo: true });
  assert.equal(sem(c("apaga a farmácia")).alvo, "Farmácia");
});

test("comando: jornada e navegação", () => {
  assert.equal(c("iniciar jornada").comando, "iniciar");
  assert.equal(c("pausar").comando, "pausar");
  assert.equal(c("continuar").comando, "continuar");
  assert.equal(c("encerrar jornada").comando, "encerrar");
  assert.equal(c("como está a jornada?").comando, "status");
  assert.equal(c("quanto eu fiz hoje?").comando, "status");
  assert.deepEqual(["abrir finanças", "abrir o mapa", "abrir o cartão"].map((f) => c(f).destino), ["inicio", "mapa", "cartoes"]);
  assert.equal(c("abrir a geladeira"), null);
});

test("comando: gasto comum não vira comando", () => {
  for (const f of ["mercado 50", "gastei 32 no mercado no débito", "tirei 100 do cofre", "paguei a luz 180", "recebi 100", "uber 20 e mercado 30", "pausa para o almoço 20"]) assert.equal(c(f), null, f);
});

test("achar a conta pelo nome: a mais parecida, ou nada", () => {
  const l = [{ id: 1, nome: "Conta de luz" }, { id: 2, nome: "Academia Smart Fit" }, { id: 3, nome: "Internet" }];
  assert.equal(acharPeloNome("luz", l).id, 1);
  assert.equal(acharPeloNome("academia", l).id, 2);
  assert.equal(acharPeloNome("inter", l).id, 3);
  assert.equal(acharPeloNome("dentista", l), null);
  assert.equal(acharPeloNome("", l), null);
});

test("fixo a partir de um lançamento e fim de uma conta fixa", () => {
  const l = { data: "2026-11-04", descricao: "Luz", categoria: "Contas da casa", valor: 180, forma: "Pix" };
  const f = fixoDeLancamento(l, HOJE);
  assert.deepEqual([f.dia, f.valor, f.desde, f.ate], [4, 180, "2026-12-01", null]);   // novembro já tem o gasto: a conta fixa começa em dezembro
  assert.equal(fixoDeLancamento({ ...l, data: "2026-08-12" }, HOJE, 10).desde, "2026-11-01");
  assert.equal(fixoDeLancamento({ ...l, data: "2026-08-12" }, HOJE, 10).dia, 10);
  assert.deepEqual(fimDeFixa({ desde: "2026-01-01" }, HOJE), { ate: "2026-11-01", aPartir: "2026-12", nomeMes: "dezembro" });
  assert.equal(fimDeFixa({ desde: "2027-02-01" }, HOJE).ate, "2027-02-01");
  assert.equal(fimDeFixa({ desde: "2026-01-01" }, "2026-12-20").nomeMes, "janeiro");
});

test("frase falada da jornada", () => {
  assert.equal(realFalado(45.9), "45 reais e 90 centavos"); assert.equal(realFalado(1), "1 real"); assert.equal(realFalado(0.5), "50 centavos");
  assert.equal(fraseDaJornada({ ganho: 180, gasto: 40, ms: 135 * 60000, ativo: true }), "A jornada está rodando, 2 horas e 15 minutos trabalhados, faturamento de 180 reais, gastos de 40 reais, lucro de 140 reais.");
  assert.match(fraseDaJornada({ ganho: 0, gasto: 0, ms: 600000, ativo: true, pausada: true }), /pausada.*10 minutos.*sem ganhos/);
  assert.equal(fraseDaJornada({}), "Você ainda não rodou hoje.");
});
