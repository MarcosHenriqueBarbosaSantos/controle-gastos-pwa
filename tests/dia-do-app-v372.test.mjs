// v372: cada valor ganho fica no dia certo do app onde foi feito (Uber vira o dia às 04:00; 99 e inDrive à meia-noite),
// mesmo quando a jornada atravessa o corte. Os mesmos números em Finanças (Início/Extrato), Jornada, Mapa e Resumo do ano.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fatiasDoTurno, partesDoApp } from "../js/dia.js";
import {
  trechosDoApp, dividePeloCorte, turnoComGanhosRespondidos, ganhosParaLancar, turnoComGanhoEditado, reescalaPartes, frasesDoDiaDoApp, perguntasDoFim,
  appsDaPergunta, naApp, textoDoCorte, perguntaDoFim, resumoTurnos, contadoNoDia, ganhoDoTurno, somaValores, ganhoNaoLancado,
} from "../js/motorista.js";
import { resumoAnualDoMotorista } from "../js/anual.js";
import { calcMes } from "../js/calc.js";
import { ganhoPorHoraDoDia } from "../js/mapa.js";

const L = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const mot = readFileSync(new URL("../js/motorista.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const base = (o) => ({ pausado: 0, apps: {}, viagensApp: {}, km: 0, comb: 0, viagens: 0, semGanho: true, ...o });

/* ---------- o caso exato do dono ---------- */
// Uber 22:00 -> 05:00 (14 para 15/11): R$ 150, R$ 40 foram depois das 04:00
const uber = base({ id: "u", ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5), parcialApps: { uber: 150 } });
// 99 23:00 -> 02:00 (20 para 21/11): R$ 90
const n99 = base({ id: "n", ini: L(2026, 11, 20, 23), fim: L(2026, 11, 21, 2), parcialApps: { 99: 90 } });
// inDrive 23:30 -> 01:00 (24 para 25/11): R$ 60
const ind = base({ id: "i", ini: L(2026, 11, 24, 23, 30), fim: L(2026, 11, 25, 1), parcialApps: { indrive: 60 } });
// virada de mês: Uber 22:00 de 30/11 -> 05:00 de 01/12; virada de ano: 99 23:00 de 31/12 -> 02:00 de 01/01
const mes = base({ id: "m", ini: L(2026, 11, 30, 22), fim: L(2026, 12, 1, 5), parcialApps: { uber: 150 } });
const ano = base({ id: "a", ini: L(2026, 12, 31, 23), fim: L(2027, 1, 1, 2), parcialApps: { 99: 90 } });

const responde = (t, o) => turnoComGanhosRespondidos(t, o);
const uberOk = responde(uber, { uber: { valor: 150, depois: 40 } });
const n99Ok = responde(n99, { 99: { valor: 90, depois: null } });          // não sabe: divide pelas horas
const indOk = responde(ind, { indrive: { valor: 60, depois: null } });
const mesOk = responde(mes, { uber: { valor: 150, depois: 40 } });
const anoOk = responde(ano, { 99: { valor: 90, depois: null } });
const todos = [uberOk, n99Ok, indOk, mesOk, anoOk];

test("Uber 22:00 às 05:00: o que ela informou (R$ 40 depois das 04:00) vai para 15/11 e o resto para 14/11", () => {
  assert.deepEqual(uberOk.partes.uber, { "2026-11-14": 110, "2026-11-15": 40 });
  assert.equal(uberOk.apps.uber, 150);
  assert.deepEqual(ganhosParaLancar(uberOk).map((g) => [g.dia, g.valor, g.descricao]), [["2026-11-14", 110, "Ganhos: Uber"], ["2026-11-15", 40, "Ganhos: Uber"]]);
});
test("Uber 22:00 às 05:00 sem saber o quanto foi depois do corte: divide pelas horas (6 h antes, 1 h depois)", () => {
  const t = responde(uber, { uber: { valor: 150, depois: null } });
  assert.deepEqual(t.partes.uber, { "2026-11-14": 128.57, "2026-11-15": 21.43 });
  assert.equal(r2(128.57 + 21.43), 150);
});
test("99 23:00 às 02:00: corta à meia-noite, 1 h e 2 h (R$ 30 no dia 20 e R$ 60 no dia 21)", () => {
  assert.deepEqual(n99Ok.partes[99], { "2026-11-20": 30, "2026-11-21": 60 });
});
test("inDrive 23:30 às 01:00: 30 min e 60 min (R$ 20 no dia 24 e R$ 40 no dia 25)", () => {
  assert.deepEqual(indOk.partes.indrive, { "2026-11-24": 20, "2026-11-25": 40 });
});
test("jornada que cabe num dia do app não guarda partes (usa o dia do corte no fim, que já é o certo)", () => {
  const curta = base({ id: "c", ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 3) });   // Uber: tudo é do dia 14
  const t = responde(curta, { uber: { valor: 80, depois: null } });
  assert.equal(t.partes, undefined);
  assert.deepEqual(ganhosParaLancar(t).map((g) => [g.dia, g.valor]), [["2026-11-14", 80]]);
  const naoSabe = dividePeloCorte({ app: "uber", total: 80, ini: curta.ini, fim: curta.fim });
  assert.deepEqual([naoSabe.cruza, naoSabe.metodo], [false, "um-dia"]);
});
test("depois = 0: nada foi depois do corte, tudo fica no primeiro dia; depois = total: tudo no segundo", () => {
  assert.deepEqual(responde(uber, { uber: { valor: 150, depois: 0 } }).partes.uber, { "2026-11-14": 150 });
  assert.deepEqual(responde(uber, { uber: { valor: 150, depois: 150 } }).partes.uber, { "2026-11-15": 150 });
  assert.deepEqual(ganhosParaLancar(responde(uber, { uber: { valor: 150, depois: 0 } })).map((g) => [g.dia, g.valor]), [["2026-11-14", 150]]);
});
test("o depois do corte maior que o total não vale: divide pelas horas", () => {
  const d = dividePeloCorte({ app: "uber", total: 100, ini: uber.ini, fim: uber.fim, depois: 130 });
  assert.equal(d.metodo, "horas");
});
test("pausa sai na mesma proporção dos dois lados e o dinheiro continua fechando", () => {
  const t = trechosDoApp("uber", uber.ini, uber.fim, 3600000);
  assert.equal(t.reduce((s, x) => s + x.ms, 0), 6 * 3600000);
  const d = dividePeloCorte({ app: "uber", total: 100.01, ini: uber.ini, fim: uber.fim, pausado: 3600000 });
  assert.equal(r2(d.partes.reduce((s, p) => s + p.valor, 0)), 100.01);
});

/* ---------- os mesmos números em todas as telas ---------- */
const fin = (turnos) => turnos.flatMap((t) => ganhosParaLancar(t).map((g) => ({ data: g.dia, tipo: "Receita", valor: g.valor, descricao: g.descricao, categoria: "Extra" })));
const calc = (lancs, m) => calcMes({ lancamentos: lancs, fixos: [], pagos: [], faturas: [], cartoes: [] }, m, "2027-01-15").rec;
const somaLanc = (lancs, de, ate) => r2(lancs.filter((x) => x.data >= de && x.data <= ate).reduce((s, x) => s + x.valor, 0));
const anual = (ano, ate) => resumoAnualDoMotorista({ st: { lancamentos: [], fixos: [] }, turnos: todos, ano, ate: ate || "" });

test("por dia: Jornada, Finanças (Extrato), Mapa e Resumo do ano mostram o mesmo número", () => {
  const lancs = fin(todos);
  for (const dia of ["2026-11-14", "2026-11-15", "2026-11-20", "2026-11-21", "2026-11-24", "2026-11-25", "2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"]) {
    assert.equal(resumoTurnos(todos, dia, dia).ganho, somaLanc(lancs, dia, dia), `dia ${dia}`);
  }
  assert.equal(resumoTurnos(todos, "2026-11-14", "2026-11-14").ganho, 110);
  assert.equal(resumoTurnos(todos, "2026-11-15", "2026-11-15").ganho, 40);
  assert.equal(resumoTurnos(todos, "2026-11-20", "2026-11-20").ganho, 30);
  assert.equal(resumoTurnos(todos, "2026-11-21", "2026-11-21").ganho, 60);
  assert.equal(resumoTurnos(todos, "2026-11-24", "2026-11-24").ganho, 20);
  assert.equal(resumoTurnos(todos, "2026-11-25", "2026-11-25").ganho, 40);
});
test("por mês (inclusive a virada de mês e de ano): Início (calcMes), Jornada e Resumo do ano batem", () => {
  const lancs = fin(todos), a26 = anual(2026), a27 = anual(2027);
  const esperado = { "2026-11": 110 + 40 + 30 + 60 + 20 + 40 + 110, "2026-12": 40 + 30, "2027-01": 60 };   // dez: 40 do Uber de 01/12 e 30 do 99 de 31/12
  for (const [m, v] of Object.entries(esperado)) {
    const [ay, mm] = m.split("-"), ultimo = new Date(Number(ay), Number(mm), 0).getDate(), de = `${m}-01`, ate = `${m}-${String(ultimo).padStart(2, "0")}`;
    assert.equal(calc(lancs, m), v, `Início ${m}`);
    assert.equal(resumoTurnos(todos, de, ate).ganho, v, `Jornada ${m}`);
    const ano_ = ay === "2026" ? a26 : a27;
    assert.equal(ano_.meses[Number(mm) - 1].apps, v, `Resumo do ano ${m}`);
  }
});
test("por ano: Jornada, Finanças e Resumo do ano somam o mesmo e nada se perde na virada de 31/12 para 01/01", () => {
  const lancs = fin(todos), a26 = anual(2026), a27 = anual(2027);
  assert.equal(a26.ganhoApps, resumoTurnos(todos, "2026-01-01", "2026-12-31").ganho);
  assert.equal(a27.ganhoApps, resumoTurnos(todos, "2027-01-01", "2027-12-31").ganho);
  assert.equal(a26.ganhoApps, somaLanc(lancs, "2026-01-01", "2026-12-31"));
  assert.equal(a27.ganhoApps, somaLanc(lancs, "2027-01-01", "2027-12-31"));
  assert.equal(r2(a26.ganhoApps + a27.ganhoApps), 150 + 90 + 60 + 150 + 90);   // o total de tudo o que os apps pagaram
  assert.equal(a27.ganhoApps, 60);                                            // só a parte do 99 depois da meia-noite caiu em 2027
  // por app: o 99 divide os R$ 90 entre os dois anos
  assert.equal(a26.apps.find((x) => x.app === "99").ganho, 90 + 30);   // os R$ 90 da jornada de 20/11 e os 30 de 31/12; os outros 60 são de 2027
});
test("Mapa: o ganho que ele espalha pelas horas é o mesmo ganho total das jornadas", () => {
  const total = r2(todos.reduce((s, t) => s + ganhoDoTurno(t), 0));
  assert.equal(total, 150 + 90 + 60 + 150 + 90);
  const h = ganhoPorHoraDoDia(todos.map((t) => ({ ...t })), ganhoDoTurno);
  assert.ok(h.horas.length === 24);
  // o Mapa usa o ganho inteiro de cada jornada (não divide por dia): conferido contra a soma das fatias por dia
  const porDia = todos.flatMap((t) => fatiasDoTurno(t)).reduce((s, f) => r2(s + ganhoDoTurno(f)), 0);
  assert.equal(porDia, total);
});
test("a soma das fatias de cada jornada é sempre o total do app (nenhum centavo some ou aparece)", () => {
  for (const t of todos) assert.equal(r2(fatiasDoTurno(t).reduce((s, f) => s + ganhoDoTurno(f), 0)), ganhoDoTurno(t));
});

/* ---------- sem duplicar, sem contar em dobro ---------- */
test("responder duas vezes não cria lançamento a mais: o turno pede os mesmos dias e os mesmos valores", () => {
  const a = responde(uber, { uber: { valor: 150, depois: 40 } }), b = responde(a, { uber: { valor: 150, depois: 40 } });
  assert.deepEqual(ganhosParaLancar(a), ganhosParaLancar(b));
  assert.equal(ganhosParaLancar(b).length, 2);
});
test("app não respondido continua como estava; app com valor 0 sai", () => {
  const dois = responde(uber, { uber: { valor: 100, depois: null }, 99: { valor: 50, depois: null } });
  const so99 = responde(dois, { uber: { valor: 0, depois: null } });
  assert.equal(so99.apps.uber, undefined); assert.equal(so99.partes?.uber, undefined); assert.equal(so99.apps[99], 50);
  const mantem = responde(dois, { 99: { valor: 70, depois: null } });
  assert.equal(mantem.apps.uber, 100); assert.equal(mantem.apps[99], 70);
});
test("o dinheiro já anotado conta uma vez no dia do app: contadoNoDia lê as partes", () => {
  const meiaNoite = L(2026, 11, 15, 12);
  assert.deepEqual(contadoNoDia([uberOk], "2026-11-14"), { uber: 110 });
  assert.deepEqual(contadoNoDia([uberOk], "2026-11-15"), { uber: 40 });
  assert.deepEqual(contadoNoDia([uberOk], meiaNoite), { uber: 40 });
});
test("a faixa 'ainda não lançado' some quando os ganhos são lançados (e volta sem eles)", () => {
  const agora = L(2026, 11, 15, 6);
  assert.equal(ganhoNaoLancado({ turnos: [uber], ativo: null, agora }).turnoId, "u");
  assert.equal(ganhoNaoLancado({ turnos: [uberOk], ativo: null, agora }), null);
});
test("jornada com dia escolhido à mão (diaGanho) não é repartida: o dia escolhido manda", () => {
  const t = responde({ ...uber, diaGanho: "2026-11-10" }, { uber: { valor: 150, depois: 40 } });
  assert.equal(t.partes, undefined);
  assert.deepEqual(ganhosParaLancar(t).map((g) => g.dia), ["2026-11-10"]);
});

/* ---------- editar o Extrato ou o turno depois ---------- */
test("editar a entrada de 15/11 no Extrato muda só a parte do dia 15 e o total da jornada acompanha", () => {
  const t2 = turnoComGanhoEditado(uberOk, "2026-11-15", 60);
  assert.deepEqual(t2.partes.uber, { "2026-11-14": 110, "2026-11-15": 60 }); assert.equal(t2.apps.uber, 170);
  const sem = turnoComGanhoEditado(uberOk, "2026-11-15", 0);   // excluir a entrada do dia 15
  assert.equal(sem.apps.uber, 110);
  assert.deepEqual(ganhosParaLancar(sem).map((g) => [g.dia, g.valor]), [["2026-11-14", 110]]);
  const nada = turnoComGanhoEditado(sem, "2026-11-14", 0);
  assert.deepEqual([nada.apps, nada.semGanho], [{}, true]);   // sem nada sobrando volta a 'sem ganho lançado'
});
test("mudar o total no formulário do turno repartiu na mesma proporção", () => {
  const t = reescalaPartes(uberOk, { uber: 300 });
  assert.deepEqual(t.partes.uber, { "2026-11-14": 220, "2026-11-15": 80 });
  assert.equal(reescalaPartes(uberOk, {}).partes, undefined);
  assert.equal(reescalaPartes(uberOk, { uber: 150 }).partes.uber["2026-11-15"], 40);
});
test("partes que não batem com o total (alguém mexeu só em apps) são ignoradas: volta a regra do corte no fim", () => {
  const t = { ...uberOk, apps: { uber: 999 } };
  assert.deepEqual(partesDoApp(t, "uber"), [{ dia: "2026-11-15", valor: 999 }]);
});

/* ---------- a frase onde o dia difere do relógio ---------- */
test("frase: 'R$ 85 · Uber de ontem (feito hoje depois da 01:00)'", () => {
  const t = base({ id: "f", ini: L(2026, 11, 15, 1), fim: L(2026, 11, 15, 6), parcialApps: { uber: 85 } });
  const r = responde(t, { uber: { valor: 142, depois: 57 } });   // 85 de 01:00 às 04:00 (dia 14) e 57 depois
  assert.deepEqual(r.partes.uber, { "2026-11-14": 85, "2026-11-15": 57 });
  const f = frasesDoDiaDoApp(r, "2026-11-15", (n) => "R$ " + n);
  assert.equal(f.length, 1);
  assert.equal(f[0].texto, "R$ 85 · Uber de ontem (feito hoje depois da 01:00)");
});
test("frase do Uber que começou à noite: 'feito até as 04:00 de hoje'", () => {
  const f = frasesDoDiaDoApp(uberOk, "2026-11-15", (n) => "R$ " + n);
  assert.deepEqual(f.map((x) => x.texto), ["R$ 110 · Uber de ontem (feito até as 04:00 de hoje)"]);
});
test("99 e inDrive caem no dia do relógio: nenhuma frase para explicar", () => {
  assert.deepEqual(frasesDoDiaDoApp(n99Ok, "2026-11-21"), []);
  assert.deepEqual(frasesDoDiaDoApp(indOk, "2026-11-25"), []);
  assert.deepEqual(frasesDoDiaDoApp(responde(base({ id: "x", ini: L(2026, 11, 14, 9), fim: L(2026, 11, 14, 15) }), { uber: { valor: 50, depois: null } }), "2026-11-14"), []);
});
test("os dias em que a data é de outro dia são ditos pela data quando já passaram", () => {
  const f = frasesDoDiaDoApp(uberOk, "2026-11-20", (n) => "R$ " + n);
  assert.equal(f[0].texto, "R$ 110 · Uber de 14/11 (feito até as 04:00 de dia 15/11)");
});

/* ---------- as perguntas ---------- */
test("a pergunta é uma por app usado, preenchida com o ganho anotado, e só pergunta o corte quando a jornada o atravessou", () => {
  const p = perguntasDoFim(uber);
  assert.deepEqual(p.map((q) => [q.app, q.valor, q.cruza, q.pergunta]), [["uber", 150, true, "Quanto disso foi depois das 04:00?"]]);
  const p2 = perguntasDoFim(base({ id: "z", ini: L(2026, 11, 14, 9), fim: L(2026, 11, 14, 15), parcialApps: { uber: 90, 99: 40 } }));
  assert.deepEqual(p2.map((q) => [q.app, q.valor, q.cruza]), [["uber", 90, false], ["99", 40, false]]);
  assert.equal(perguntasDoFim(n99)[0].pergunta, "Quanto disso foi depois da meia-noite?");
});
test("sem ganho anotado: pergunta pelo app da categoria ou, sem categoria, pelos apps de corrida do perfil", () => {
  assert.deepEqual(appsDaPergunta(base({ categoria: "99Pop" })), ["99"]);
  assert.deepEqual(appsDaPergunta(base({}), { veiculo: "carro" }), ["uber", "99", "indrive"]);
});
test("o texto das perguntas: na Uber, na 99, no inDrive", () => {
  assert.deepEqual(["uber", "99", "indrive"].map(naApp), ["na Uber", "na 99", "no inDrive"]);
  assert.equal(textoDoCorte("uber"), "depois das 04:00"); assert.equal(textoDoCorte("99"), "depois da meia-noite");
});

/* ---------- jornada de ontem aberta ---------- */
test("abriu o app com a jornada de ontem aberta: avisa e oferece Encerrar às HH:MM (a última atividade) ou Continuar", () => {
  const ativo = { ini: L(2026, 11, 14, 22), parcialEm: L(2026, 11, 15, 1, 20), parcialApps: { uber: 90 } };
  const p = perguntaDoFim({ ativo, origem: "ontem", agora: L(2026, 11, 15, 9) });
  assert.equal(p.titulo, "Sua jornada de ontem ainda está aberta");
  assert.equal(p.botaoEncerra, "Encerrar às 01:20"); assert.equal(p.botaoSegue, "Continuar");
  assert.equal(p.fim, L(2026, 11, 15, 1, 20)); assert.equal(p.agora, false);
});
test("jornada de ontem sem nada anotado: Encerrar agora; recém-anotada ou do mesmo dia de trabalho: não pergunta", () => {
  const sem = perguntaDoFim({ ativo: { ini: L(2026, 11, 14, 20) }, origem: "ontem", agora: L(2026, 11, 15, 9) });
  assert.equal(sem.botaoEncerra, "Encerrar agora"); assert.equal(sem.agora, true);
  assert.equal(perguntaDoFim({ ativo: { ini: L(2026, 11, 14, 22), parcialEm: L(2026, 11, 15, 3, 50) }, origem: "ontem", agora: L(2026, 11, 15, 4, 10) }), null);   // anotou há 20 min
  assert.equal(perguntaDoFim({ ativo: { ini: L(2026, 11, 14, 22), parcialEm: L(2026, 11, 14, 23) }, origem: "ontem", agora: L(2026, 11, 15, 2) }), null);   // ainda é o dia de trabalho de ontem às 02:00? não: é o mesmo dia, então não pergunta
  assert.equal(perguntaDoFim({ ativo: { ini: L(2026, 11, 15, 8), parcialEm: L(2026, 11, 15, 9) }, origem: "ontem", agora: L(2026, 11, 15, 14) }), null);   // é de hoje
});
test("não pergunta de novo na mesma abertura nem em menos de 2 horas", () => {
  const ativo = { ini: L(2026, 11, 14, 22), parcialEm: L(2026, 11, 15, 1) }, agora = L(2026, 11, 15, 9);
  assert.equal(perguntaDoFim({ ativo, origem: "ontem", agora, jaPerguntouNestaAbertura: true }), null);
  assert.equal(perguntaDoFim({ ativo, origem: "ontem", agora, ultimaPergunta: agora - 3600000 }), null);
  assert.ok(perguntaDoFim({ ativo, origem: "ontem", agora, ultimaPergunta: agora - 3 * 3600000 }));
});

/* ---------- a tela ---------- */
test("a tela: pergunta por app, Lançar grande, Depois, 'Não sei: dividir pelas horas', Desfazer completo", () => {
  for (const t of ["Você fez R$", "fj-lanca", ">Lançar</button>", ">Depois</button>", "Não sei: dividir pelas horas", "lancaGanhosDoFim", "desfazGanhosDoFim", "turnoComGanhosRespondidos", "perguntasDoFim", "resumoDoEncerrar(turno)"]) assert.ok(app.includes(t), t);
  assert.match(app, /toastDesfazer\(`Lançado: \$\{brl\(somaValores\(novo\?\.apps\)\)\}/);
  assert.match(app, /sincronizaGanhoDoTurno\(\{ \.\.\.base, rid: atual\.rid, rids: atual\.rids \}\)/);   // desfazer apaga as entradas que o lançamento criou
  assert.ok(!/id="fjData"|type="date"[^>]*fj/.test(app), "a pessoa não escolhe data");
});
test("encerrar de qualquer jeito (botão, aviso, notificação, jornada esquecida) abre a pergunta dos ganhos", () => {
  assert.match(app, /\n  resumoDoEncerrar\(turno\);/);                       // encerraJornada
  assert.match(app, /resumoDoEncerrar\(turno, \{ reabre \}\)/);                // encerramento automático
  assert.match(app, /motEsqEncerra"\)\.onclick = \(\) => \{ encerraJornada\(\); \}/);   // jornada esquecida (antes ia direto ao formulário)
  assert.match(app, /origem: "ontem"/);                                        // aviso da jornada de ontem
});
test("a frase do dia do app aparece na Jornada (cartões e lista de ganhos) e no Extrato", () => {
  assert.match(app, /frasesDoDia\(t\)/); assert.match(app, /frasesDoDia\(t, "small"\)/); assert.match(app, /\$\{fraseDiaDoApp\(x\)\}/);
  assert.match(css, /\.dia-app\{/);
});
test("botões e campos têm 44 px ou mais", () => {
  assert.match(css, /\.fj-bts \.btn\{min-height:56px/); assert.match(css, /input\.fj-v\{[^}]*min-height:48px/); assert.match(css, /\.fj-corte-l \.btn\{min-height:48px/);
});
test("ponto de extensão documentado: o app não lê nem inventa o 'total do dia' dos apps de corrida", () => {
  assert.match(mot, /PONTO DE EXTENSÃO \(futuro, NÃO implementado\)/);
  assert.match(mot, /Hoje nada aqui lê, adivinha ou inventa o total do dia dos apps/);
});
test("versão 372 (ou mais nova) no ar e na tela Novidades", () => {
  assert.ok(Number(readFileSync(new URL("../js/config.js", import.meta.url), "utf8").match(/APP_VERSAO = "(\d+)"/)[1]) >= 372);
  assert.ok(Number(readFileSync(new URL("../sw.js", import.meta.url), "utf8").match(/meus-gastos-v(\d+)/)[1]) >= 372);
  assert.match(readFileSync(new URL("../js/novidades.js", import.meta.url), "utf8"), /\{ versao: "372"/);
});
test("somaValores continua exata com centavos das partes", () => {
  assert.equal(somaValores({ a: 128.57, b: 21.43 }), 150);
});
