// v373: reforço dos testes da v372 (relatório do auditor). Cada teste abaixo FALHA se a regra que ele guarda for quebrada
// (as quebras foram feitas de propósito numa cópia: veja a lista em cada comentário "se quebrar: ...").
// Fuso: os testes mudam o fuso do processo de propósito (São Paulo, Nova York, Tóquio) para provar horário de verão e viagem.
import { test } from "node:test";
import assert from "node:assert/strict";
import { partesDoApp, fatiasDoTurno, inicioDoDia, diaDeTrabalho, horasPorDia } from "../js/dia.js";
import {
  dividePeloCorte, trechosDoApp, turnoComGanhosRespondidos, perguntasDoFim, ganhosParaLancar, somaValores, turnoComGanhoEditado, reescalaPartes,
} from "../js/motorista.js";
import { resumoAnualDoMotorista } from "../js/anual.js";
import { montaBackup, leBackup } from "../js/extras.js";
import { eventosDaMudanca } from "../js/jornada-nuvem.js";
import { createSupabaseStore, comFila } from "../js/store.js";

const noFuso = (tz, fn) => {
  const antes = process.env.TZ; process.env.TZ = tz;
  try { return fn(); } finally { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes; }
};
const SP = (fn) => noFuso("America/Sao_Paulo", fn);
const L = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const H = 3600000;

/* ---------- 1. partesDoApp: a soma das partes precisa bater com o total (tolerância de meio centavo) ---------- */
// se quebrar: trocar "< 0.005" por "< 5" ou "< 0.015" em partesDoApp (js/dia.js)
test("partesDoApp: partes que somam 1,50 a mais que o total NÃO valem (volta para o dia do fim da jornada)", () => SP(() => {
  const t = { apps: { uber: 100 }, ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5), partes: { uber: { "2026-11-14": 50, "2026-11-15": 51.5 } } };
  assert.deepEqual(partesDoApp(t, "uber"), [{ dia: "2026-11-15", valor: 100 }]);
}));
test("partesDoApp: diferença de UM centavo também derruba as partes; centavo exato e soma de ponto flutuante valem", () => SP(() => {
  const mk = (partes, total) => ({ apps: { uber: total }, ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5), partes: { uber: partes } });
  assert.deepEqual(partesDoApp(mk({ "2026-11-14": 50, "2026-11-15": 50.01 }, 100), "uber"), [{ dia: "2026-11-15", valor: 100 }], "um centavo a mais");
  assert.deepEqual(partesDoApp(mk({ "2026-11-14": 50, "2026-11-15": 49.99 }, 100), "uber"), [{ dia: "2026-11-15", valor: 100 }], "um centavo a menos");
  assert.deepEqual(partesDoApp(mk({ "2026-11-14": 33.33, "2026-11-15": 66.67 }, 100), "uber"), [{ dia: "2026-11-14", valor: 33.33 }, { dia: "2026-11-15", valor: 66.67 }]);
  assert.deepEqual(partesDoApp(mk({ "2026-11-14": 0.1, "2026-11-15": 0.2 }, 0.3), "uber"), [{ dia: "2026-11-14", valor: 0.1 }, { dia: "2026-11-15", valor: 0.2 }], "0,1 + 0,2 é 0,3");
}));

/* ---------- 2. dia escolhido à mão (diaGanho) manda em tudo, mesmo se o turno já tinha partes ---------- */
// se quebrar: tirar a trava "diaGanho" de partesDoApp
test("turno com partes que depois ganha diaGanho (edição no formulário): vale o dia escolhido, uma parte só", () => SP(() => {
  const t = { apps: { uber: 150 }, ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5), partes: { uber: { "2026-11-14": 110, "2026-11-15": 40 } } };
  assert.equal(partesDoApp(t, "uber").length, 2, "sem diaGanho as duas partes valem");
  const escolhido = { ...t, diaGanho: "2026-11-20" };
  assert.deepEqual(partesDoApp(escolhido, "uber"), [{ dia: "2026-11-20", valor: 150 }]);
  const fatias = fatiasDoTurno(escolhido);
  assert.equal(r2(fatias.reduce((s, f) => s + somaValores(f.apps), 0)), 150, "o dinheiro não dobra nem some");
  assert.deepEqual(fatias.filter((f) => somaValores(f.apps) > 0).map((f) => f._dia), ["2026-11-20"], "só o dia escolhido recebe ganho");
}));

/* ---------- 3. dividePeloCorte: "depois" não pode passar do total (nem por um centavo) ---------- */
// se quebrar: trocar "dep <= tot + 0.004" por "+ 5" (ou tirar o limite) em dividePeloCorte (js/motorista.js)
test("dividePeloCorte: depois = total + 1 centavo cai em 'horas'; depois = total, e erro de meio centavo, valem como informado", () => SP(() => {
  const j = { app: "uber", total: 100, ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5) };
  const horas = dividePeloCorte({ ...j, depois: 100.01 });
  assert.equal(horas.metodo, "horas");
  assert.deepEqual(horas.partes, [{ dia: "2026-11-14", valor: 85.71 }, { dia: "2026-11-15", valor: 14.29 }]);   // 100 x 6/7 = 85,714
  assert.equal(dividePeloCorte({ ...j, depois: 150 }).metodo, "horas");
  assert.equal(dividePeloCorte({ ...j, depois: -0.01 }).metodo, "horas", "negativo não vale");
  assert.equal(dividePeloCorte({ ...j, depois: "" }).metodo, "horas");
  const tudo = dividePeloCorte({ ...j, depois: 100 });
  assert.equal(tudo.metodo, "informado");
  assert.deepEqual(tudo.partes, [{ dia: "2026-11-15", valor: 100 }], "tudo depois do corte: só o dia 15");
  assert.deepEqual(dividePeloCorte({ ...j, depois: 100.003 }).partes, [{ dia: "2026-11-15", valor: 100 }], "meio centavo a mais é arredondamento, não erro");
  assert.deepEqual(dividePeloCorte({ ...j, depois: 40 }).partes, [{ dia: "2026-11-14", valor: 60 }, { dia: "2026-11-15", valor: 40 }]);
  assert.deepEqual(dividePeloCorte({ ...j, depois: 0 }).partes, [{ dia: "2026-11-14", valor: 100 }], "nada depois do corte: só o dia 14");
}));

/* ---------- 4. o centavo que sobra vai para o ÚLTIMO trecho, e a soma é exata ---------- */
// se quebrar: trocar "r2(tot - dado)" no último trecho por proporção simples
test("o resto vai para o último trecho: 3 trechos com R$ 0,07 fecham em 0,01 + 0,05 + 0,01", () => SP(() => {
  const j = { app: "uber", ini: L(2026, 11, 14, 22), fim: L(2026, 11, 16, 6) };   // trechos de 6 h, 24 h e 2 h
  // 0,07 x 6/32 = 0,013 -> 0,01; 0,07 x 24/32 = 0,0525 -> 0,05; o último fica com o que sobra: 0,07 - 0,06 = 0,01 (a proporção daria 0,004 -> 0,00 e a soma 0,06)
  assert.deepEqual(dividePeloCorte({ ...j, total: 0.07 }).partes, [{ dia: "2026-11-14", valor: 0.01 }, { dia: "2026-11-15", valor: 0.05 }, { dia: "2026-11-16", valor: 0.01 }]);
  assert.deepEqual(dividePeloCorte({ ...j, total: 100.01 }).partes.map((p) => p.valor), [18.75, 75.01, 6.25]);
}));
test("a soma das partes é SEMPRE o total, de 1 centavo a R$ 200 (2 e 3 trechos, Uber e 99)", () => SP(() => {
  const jornadas = [
    { app: "uber", ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5) },
    { app: "uber", ini: L(2026, 11, 14, 22), fim: L(2026, 11, 16, 6) },
    { app: "99", ini: L(2026, 11, 14, 20), fim: L(2026, 11, 16, 2), pausado: 90 * 60000 },
  ];
  for (const j of jornadas) for (let c = 1; c <= 20000; c++) {
    const tot = c / 100, soma = r2(dividePeloCorte({ ...j, total: tot }).partes.reduce((s, p) => s + p.valor, 0));
    if (soma !== tot) assert.fail(`${j.app}: ${tot} virou ${soma}`);
  }
}));

/* ---------- 5. a pausa é descontada de cada dia na proporção das horas ---------- */
// se quebrar: passar `pausado` errado (ou 0) para trechosDoApp / horasPorDia / dividePeloCorte / perguntasDoFim
test("pausa de 1 h numa jornada de 7 h (6 h + 1 h): cada dia perde a sua parte e o total útil é 6 h", () => SP(() => {
  const ini = L(2026, 11, 14, 22), fim = L(2026, 11, 15, 5), pausado = H;
  const tr = trechosDoApp("uber", ini, fim, pausado);
  assert.deepEqual(tr.map((x) => [x.dia, x.ms]), [["2026-11-14", 18514286], ["2026-11-15", 3085714]]);   // 6 h x 6/7 e o resto
  assert.equal(tr[0].ms + tr[1].ms, 6 * H);
  assert.deepEqual([6 * H - tr[0].ms, 1 * H - tr[1].ms], [3085714, 514286], "da pausa, 3085714 ms saem do dia 14 e 514286 ms do dia 15");
  assert.deepEqual(horasPorDia({ ini, fim, pausado }).map((x) => x.ms), [18514286, 3085714], "o Extrato e o Resumo contam as mesmas horas");
  assert.deepEqual(dividePeloCorte({ app: "uber", total: 150, ini, fim, pausado }).trechos.map((x) => x.ms), [18514286, 3085714]);
  assert.deepEqual(perguntasDoFim({ ini, fim, pausado, apps: { uber: 150 } })[0].trechos.map((x) => x.ms), [18514286, 3085714], "a pergunta do fim usa a pausa do turno");
  assert.notDeepEqual(trechosDoApp("uber", ini, fim, 0).map((x) => x.ms), tr.map((x) => x.ms), "sem pausa os trechos são outros (6 h e 1 h)");
}));
test("pausa que ocupa o turno quase todo não deixa hora negativa em nenhum dia", () => SP(() => {
  const ini = L(2026, 11, 14, 22), fim = L(2026, 11, 15, 5);
  const tr = trechosDoApp("uber", ini, fim, 10 * H);
  assert.ok(tr.every((x) => x.ms >= 0));
  assert.equal(tr.reduce((s, x) => s + x.ms, 0), 0);
  assert.equal(dividePeloCorte({ app: "uber", total: 100, ini, fim, pausado: 10 * H }).partes.reduce((s, p) => r2(s + p.valor), 0), 100, "sem hora útil o dinheiro não some: fica inteiro no último dia");
}));

/* ---------- 6. jornada com mais de 24 horas (3 trechos) ---------- */
test("jornada de 32 h (Uber 22:00 de 14/11 às 06:00 de 16/11): 3 dias, 'depois' informado não vale e a divisão é pelas horas", () => SP(() => {
  const turno = { id: "t", ini: L(2026, 11, 14, 22), fim: L(2026, 11, 16, 6), pausado: 0, apps: {}, viagensApp: {} };
  assert.deepEqual(trechosDoApp("uber", turno.ini, turno.fim).map((x) => [x.dia, x.ms / H]), [["2026-11-14", 6], ["2026-11-15", 24], ["2026-11-16", 2]]);
  const d = dividePeloCorte({ app: "uber", total: 100, ini: turno.ini, fim: turno.fim, depois: 40 });
  assert.equal(d.metodo, "horas", "com 3 trechos 'quanto foi depois' não diz de qual dia: divide pelas horas");
  assert.deepEqual(d.partes, [{ dia: "2026-11-14", valor: 18.75 }, { dia: "2026-11-15", valor: 75 }, { dia: "2026-11-16", valor: 6.25 }]);
  const feito = turnoComGanhosRespondidos(turno, { uber: { valor: 100, depois: 40 } });
  assert.deepEqual(feito.partes.uber, { "2026-11-14": 18.75, "2026-11-15": 75, "2026-11-16": 6.25 });
  assert.deepEqual(partesDoApp(feito, "uber").map((p) => p.valor), [18.75, 75, 6.25]);
  const fatias = fatiasDoTurno(feito);
  assert.deepEqual(fatias.map((f) => f._dia), ["2026-11-14", "2026-11-15", "2026-11-16"]);
  assert.equal(r2(fatias.reduce((s, f) => s + somaValores(f.apps), 0)), 100, "o dinheiro das 3 fatias soma o total");
  assert.equal(fatias.reduce((s, f) => s + (f.fim - f.ini), 0), 32 * H, "e as horas somam 32 h");
  assert.deepEqual(ganhosParaLancar(feito).map((g) => [g.dia, g.valor]), [["2026-11-14", 18.75], ["2026-11-15", 75], ["2026-11-16", 6.25]], "um lançamento por dia");
  assert.equal(perguntasDoFim({ ...turno, apps: { uber: 100 } })[0].trechos.length, 3);
  assert.equal(perguntasDoFim({ ...turno, apps: { uber: 100 } })[0].cruza, true);
}));
test("jornada de 30 h no 99 (corte à meia-noite): também 3 dias, e editar um dia mantém o total dos outros", () => SP(() => {
  const turno = { id: "n", ini: L(2026, 11, 14, 20), fim: L(2026, 11, 16, 2), pausado: 0, apps: {}, viagensApp: {} };
  const feito = turnoComGanhosRespondidos(turno, { 99: { valor: 130 } });
  assert.deepEqual(trechosDoApp("99", turno.ini, turno.fim).map((x) => [x.dia, x.ms / H]), [["2026-11-14", 4], ["2026-11-15", 24], ["2026-11-16", 2]]);
  assert.deepEqual(partesDoApp(feito, "99").map((p) => p.valor), [17.33, 104, 8.67]);
  assert.equal(r2(partesDoApp(feito, "99").reduce((s, p) => s + p.valor, 0)), 130);
  const editado = turnoComGanhoEditado(feito, "2026-11-15", 100);
  assert.deepEqual(partesDoApp(editado, "99").map((p) => [p.dia, p.valor]), [["2026-11-14", 17.33], ["2026-11-15", 100], ["2026-11-16", 8.67]]);
  assert.equal(editado.apps["99"], 126);
  const reescalado = reescalaPartes(editado, { 99: 252 });
  assert.equal(r2(partesDoApp({ ...editado, ...reescalado, apps: { 99: 252 } }, "99").reduce((s, p) => s + p.valor, 0)), 252, "ao mudar o total, as partes seguem juntas");
}));

/* ---------- 7. horário de verão e mudança de fuso ---------- */
test("horário de verão (Nova York, 08/03/2026: a madrugada perde 1 h): Uber 22:00 às 05:00 tem 5 h + 1 h de verdade", () => noFuso("America/New_York", () => {
  const ini = L(2026, 3, 7, 22), fim = L(2026, 3, 8, 5);
  assert.equal(fim - ini, 6 * H, "o relógio marca 7 h, mas passaram 6 h");
  assert.deepEqual(trechosDoApp("uber", ini, fim).map((x) => [x.dia, x.ms / H]), [["2026-03-07", 5], ["2026-03-08", 1]]);
  assert.deepEqual(horasPorDia({ ini, fim }).map((x) => [x.dia, x.ms / H]), [["2026-03-07", 5], ["2026-03-08", 1]]);
  assert.deepEqual(dividePeloCorte({ app: "uber", total: 100, ini, fim }).partes, [{ dia: "2026-03-07", valor: 83.33 }, { dia: "2026-03-08", valor: 16.67 }]);
  assert.equal(new Date(inicioDoDia("2026-03-08", 4)).getHours(), 4, "o dia de trabalho de 08/03 começa às 04:00 do relógio, não às 03:00 nem às 05:00");
  assert.equal(diaDeTrabalho(L(2026, 3, 8, 3, 30)), "2026-03-07", "03:30 de 08/03 (já depois do salto) ainda é o dia anterior");
  assert.equal(diaDeTrabalho(L(2026, 3, 8, 4, 0)), "2026-03-08");
}));
test("fim do horário de verão (Nova York, 01/11/2026: a madrugada ganha 1 h): o dia de trabalho de 31/10 (04:00 às 04:00) tem 25 h", () => noFuso("America/New_York", () => {
  const ini = L(2026, 10, 30, 22), fim = L(2026, 11, 1, 6);
  assert.deepEqual(trechosDoApp("uber", ini, fim).map((x) => [x.dia, x.ms / H]), [["2026-10-30", 6], ["2026-10-31", 25], ["2026-11-01", 2]]);
  const d = dividePeloCorte({ app: "uber", total: 330, ini, fim });
  assert.deepEqual(d.partes, [{ dia: "2026-10-30", valor: 60 }, { dia: "2026-10-31", valor: 250 }, { dia: "2026-11-01", valor: 20 }]);
  assert.equal(new Date(inicioDoDia("2026-11-01", 4)).getHours(), 4);
  assert.equal(horasPorDia({ ini, fim }).reduce((s, x) => s + x.ms, 0), fim - ini, "as horas somam o tempo real");
}));
test("viagem (mudou o fuso do aparelho): o mesmo turno cai em outro dia, mas em cada fuso a soma continua exata", () => {
  const instantes = SP(() => ({ ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5) }));   // 22:00 de 14/11 às 05:00 de 15/11 em São Paulo
  const sp = SP(() => dividePeloCorte({ app: "uber", total: 150, ...instantes }));
  const toquio = noFuso("Asia/Tokyo", () => dividePeloCorte({ app: "uber", total: 150, ...instantes }));
  assert.equal(sp.trechos.length, 2);
  assert.equal(toquio.trechos.length, 1, "em Tóquio (12 h à frente) a jornada toda cabe no dia 15 (10:00 às 17:00)");
  assert.deepEqual(toquio.partes, [{ dia: "2026-11-15", valor: 150 }]);
  for (const d of [sp, toquio]) assert.equal(r2(d.partes.reduce((s, p) => s + p.valor, 0)), 150);
  assert.equal(sp.trechos.reduce((s, x) => s + x.ms, 0), instantes.fim - instantes.ini);
});

/* ---------- 8. o campo `partes` do turno não se perde: sincronia, cópia de segurança, resumo do ano ---------- */
const turnoComPartes = () => SP(() => turnoComGanhosRespondidos(
  { id: "11111111-1111-4111-8111-111111111111", ini: L(2026, 11, 14, 22), fim: L(2026, 11, 15, 5), pausado: 0, apps: {}, viagensApp: { uber: 8 }, km: 90, gastos: {}, viagens: 8 },
  { uber: { valor: 150, depois: 40 } }));
test("o turno tem mesmo as partes antes de viajar (ponto de partida dos testes de ida e volta)", () => {
  assert.deepEqual(turnoComPartes().partes, { uber: { "2026-11-14": 110, "2026-11-15": 40 } });
});
test("ajustes na conta (Supabase): salvar e ler de volta mantém partes, com ou sem a cópia do aparelho", async () => {
  const guardado = new Map(); let servidor = null;
  globalThis.localStorage = { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) };
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u1" } } } }) },
    from: () => ({ upsert: async (row) => { servidor = JSON.parse(JSON.stringify(row.dados)); return { error: null }; }, select: () => ({ maybeSingle: async () => ({ data: servidor ? { dados: JSON.parse(JSON.stringify(servidor)) } : null, error: null }) }) }),
  };
  const turno = turnoComPartes(), prefs = { motorista: { usa: true, turnos: [turno] } };
  const base = createSupabaseStore(client);
  await base.savePrefs(prefs);
  assert.deepEqual(servidor.motorista.turnos[0].partes, turno.partes, "o que subiu para o servidor");
  assert.deepEqual((await base.loadPrefs()).motorista.turnos[0].partes, turno.partes, "lido de volta (com a cópia do aparelho)");
  guardado.clear();   // outro aparelho: só o servidor
  assert.deepEqual((await base.loadPrefs()).motorista.turnos[0].partes, turno.partes, "lido de volta num aparelho novo");
  const fila = comFila(base, { chave: "cg-u1", guarda: globalThis.localStorage });
  guardado.clear();
  assert.deepEqual((await fila.loadPrefs()).motorista.turnos[0].partes, turno.partes, "pela loja com fila (o que o app usa)");
  delete globalThis.localStorage;
});
test("cópia de segurança (arquivo .json): o turno com partes sai e entra igual; o resumo do ano não muda", () => {
  const turno = turnoComPartes();
  const arquivo = montaBackup({ lancamentos: [], fixos: [], faturas: [], cartoes: [], pagos: [] }, { motorista: { turnos: [turno] } }, "373", "2026-12-19T10:00:00Z");
  const lido = JSON.parse(JSON.stringify(arquivo));
  assert.deepEqual(lido.prefs.motorista.turnos[0], turno, "o turno inteiro, campo por campo");
  assert.equal(leBackup(JSON.stringify(arquivo)).ok, true);
  const resumo = (turnos) => SP(() => resumoAnualDoMotorista({ st: { lancamentos: [], fixos: [] }, turnos, ano: 2026, ate: "2026-12-19" }));
  assert.deepEqual(resumo([lido.prefs.motorista.turnos[0]]), resumo([turno]));
  const doAno = resumo([turno]);
  assert.equal(JSON.stringify(doAno).includes("150"), true, "o resumo do ano enxerga os R$ 150");
});
test("jornada na nuvem: os eventos não carregam nem apagam o dinheiro do turno (partes só viaja com os ajustes)", () => SP(() => {
  const turno = turnoComPartes(), a = { id: turno.id, ini: turno.ini, parcial: 150, parcialApps: { uber: 150 }, antes: [], pausado: 0 };
  const eventos = eventosDaMudanca(a, null, { agora: turno.fim, uuid: () => "e1", estado: { jornadas: { [turno.id]: { aberta: true, ciclo: 0 } } }, turnos: [turno] });
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].tipo, "encerrar");
  assert.deepEqual(Object.keys(eventos[0].dados).sort(), ["disp", "fim"], "só o horário do fim e o aparelho");
}));
test("Excel/relatório e recibo não leem turnos do motorista (nada a perder lá)", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["excel.js", "recibo.js"]) assert.equal(/\bturnos?\b/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), false, f);
});
