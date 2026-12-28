// Jornada compartilhada entre celular e tablet: o estado vem de eventos com horário do servidor (js/jornada-nuvem.js).
import test from "node:test";
import assert from "node:assert/strict";
import {
  estadoDaJornada, eventosDaMudanca, criaNuvem, paraAtivoLocal, mesmaJornada, escolheDesvio, medeDesvio, paraServidor, paraLocal, limpaEvento, semTabela,
} from "../js/jornada-nuvem.js";
import { semTurnoRepetido, turnoQueJaValia, msAndamento, jornadaEsquecida, fimProvavel, turnoDaJornada } from "../js/motorista.js";
import { horasPorDia, diaDeTrabalho } from "../js/dia.js";

const H = 3600000, MIN = 60000;
const T0 = new Date("2026-11-14T10:00:00").getTime();   // "agora" dos testes, em horário real
let seq = 0;
const id = (n = seq++) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const J = "11111111-1111-4111-8111-111111111111", J2 = "22222222-2222-4222-8222-222222222222";
const ev = (tipo, em, dados = {}, o = {}) => ({ id: o.id || id(), jornada: o.jornada || J, tipo, em, ciclo: o.ciclo ?? 0, dados });
const inicia = (em, o = {}) => ev("iniciar", em, { ini: o.ini ?? em, base: o.base || {}, ...(o.extra || {}) }, o);
const baralha = (l, semente) => { const a = [...l]; let s = semente; for (let i = a.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) % 2147483648; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- um servidor e aparelhos de mentira ---------- */
function servidor(tempo) {
  const lista = [], ids = new Set(), fins = new Set();
  const s = { lista, lanc: 0, chamadas: 0, derruba: false, perdeResposta: false,
    async ler() { s.chamadas++; if (s.derruba) throw new Error("TypeError: Failed to fetch"); return { agora: tempo.t, eventos: [...lista].sort((a, b) => a.em - b.em), lanc: `${s.lanc}:` }; },
    async enviar(e) {
      s.chamadas++;
      if (s.derruba) throw new Error("TypeError: Failed to fetch");
      let r;
      if (ids.has(e.id)) r = { status: "repetido" };
      else if ((e.tipo === "encerrar" || e.tipo === "descartar") && fins.has(`${e.jornada}:${e.ciclo}`)) r = { status: "ja_encerrada" };
      else if (!(e.em > tempo.t - 7 * 24 * H) || e.em > tempo.t + 10 * MIN) r = { status: "invalido" };
      else { ids.add(e.id); if (e.tipo === "encerrar" || e.tipo === "descartar") fins.add(`${e.jornada}:${e.ciclo}`); lista.push(JSON.parse(JSON.stringify(e))); r = { status: "novo" }; }
      if (s.perdeResposta) { s.perdeResposta = false; throw new Error("TypeError: NetworkError when attempting to fetch resource."); }
      return { ...r, agora: tempo.t };
    } };
  return s;
}
const guardaFalsa = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };
/** Um aparelho: relógio com desvio (`skew`) em relação ao tempo real e uma conexão que pode cair. */
function aparelho(srv, tempo, { skew = 0, guarda = guardaFalsa(), chave = "u", disp = "A", rotulo = "celular" } = {}) {
  const cx = { ligada: true };
  const api = { ler: async () => { if (!cx.ligada) throw new Error("TypeError: Failed to fetch"); return srv.ler(); }, enviar: async (e) => { if (!cx.ligada) throw new Error("TypeError: Failed to fetch"); return srv.enviar(e); } };
  const agora = () => tempo.t + skew;
  const n = criaNuvem({ api, guarda, chave, agora, uuid: () => id(), disp, rotulo });
  return { n, cx, guarda, agora, skew };
}
/** A jornada que o app guardaria localmente ao iniciar agora. */
const ativoNovo = (ap, extra = {}) => ({ ini: ap.agora(), parcial: 0, antes: [], pausado: 0, pausaIni: null, categoria: "UberX", odoIni: null, ...extra });

/* ======================= estado: a soma dos eventos ======================= */
test("começar, pausar, continuar e encerrar: o estado tem as horas certas", () => {
  const e = [inicia(T0), ev("pausar", T0 + 2 * H), ev("retomar", T0 + 2 * H + 30 * MIN), ev("pausar", T0 + 5 * H)];
  const s = estadoDaJornada(e);
  assert.equal(s.ativa.ini, T0); assert.equal(s.ativa.pausado, 30 * MIN); assert.equal(s.ativa.pausaIni, T0 + 5 * H);
  const f = estadoDaJornada([...e, ev("encerrar", T0 + 6 * H, { fim: T0 + 6 * H })]);
  assert.equal(f.ativa, null); assert.equal(f.jornadas[J].aberta, false); assert.equal(f.jornadas[J].fim, T0 + 6 * H);
  assert.equal(f.jornadas[J].pausado, 30 * MIN + 1 * H, "a pausa que estava aberta conta até o fim");
});
test("a ordem em que os eventos chegam não muda o estado (todas as ordens de um conjunto com conflito)", () => {
  const e = [inicia(T0, { id: id(1) }), ev("pausar", T0 + H, {}, { id: id(2) }), ev("pausar", T0 + H + 5, {}, { id: id(3) }), ev("retomar", T0 + 2 * H, {}, { id: id(4) }), ev("retomar", T0 + 2 * H + 9, {}, { id: id(5) }),
    ev("campos", T0 + 3 * H, { campos: { parcial: 80, parcialApps: { uber: 80 }, parcialEm: T0 + 3 * H } }, { id: id(6) }), ev("campos", T0 + 4 * H, { campos: { parcial: 150, parcialApps: { uber: 100, "99": 50 }, parcialEm: T0 + 4 * H, kmAgora: 90, kmAgoraEm: T0 + 4 * H } }, { id: id(7) }),
    ev("encerrar", T0 + 5 * H, { fim: T0 + 5 * H }, { id: id(8) }), ev("encerrar", T0 + 5 * H + 1, { fim: T0 + 5 * H + 1 }, { id: id(9) })];
  const ref = JSON.stringify(estadoDaJornada(e));
  for (let k = 1; k <= 60; k++) assert.equal(JSON.stringify(estadoDaJornada(baralha(e, k))), ref, "ordem " + k);
  const s = estadoDaJornada(e);
  assert.equal(s.jornadas[J].pausado, 1 * H, "a segunda pausa e o segundo continuar não têm efeito");
  assert.equal(s.jornadas[J].fim, T0 + 5 * H, "o primeiro encerramento vale");
});
test("o mesmo evento recebido duas vezes conta uma vez", () => {
  const a = ev("pausar", T0 + H, {}, { id: id(100) }), b = ev("retomar", T0 + 2 * H, {}, { id: id(101) });
  const s = estadoDaJornada([inicia(T0), a, a, b, b, { ...a }]);
  assert.equal(s.ativa.pausado, H);
});
test("evento sem início, de formato errado ou de tipo desconhecido é ignorado, sem erro", () => {
  const s = estadoDaJornada([ev("pausar", T0), null, 5, { id: "x" }, { ...inicia(T0), tipo: "hackear" }, { ...inicia(T0), em: "abc" }, { ...inicia(T0, { id: id(777) }), ciclo: 99 }]);
  assert.equal(s.ativa, null); assert.deepEqual(s.conflitos, []);
  assert.equal(limpaEvento({ id: "curto" }), null);
  assert.deepEqual(estadoDaJornada(undefined), { ativa: null, conflitos: [], jornadas: {} });
});
test("ganho e km anotados vão para o estado, o último vale; valores ruins são limpos", () => {
  const s = estadoDaJornada([inicia(T0), ev("campos", T0 + H, { campos: { parcial: 50, parcialApps: { uber: 50 }, parcialEm: T0 + H } }), ev("campos", T0 + 2 * H, { campos: { parcial: 120.456, parcialApps: { uber: 70, "99": 50.456, "ruim chave!": 9, x: -3 }, kmAgora: 5000, kmAgoraEm: T0 + 2 * H, categoria: "Flash" } })]);
  assert.equal(s.ativa.parcial, 120.46); assert.deepEqual(s.ativa.parcialApps, { uber: 70, "99": 50.46 });
  assert.equal(s.ativa.kmAgora, null, "km acima de 3000 não vale"); assert.equal(s.ativa.categoria, "Flash");
});
test("pausa antes do começo (relógio atrasado) é puxada para o começo", () => {
  const s = estadoDaJornada([inicia(T0), ev("pausar", T0 - 40000), ev("retomar", T0 + 10 * MIN)]);
  assert.equal(s.ativa.pausado, 10 * MIN);
});
test("encerrar com horário: o fim escolhido vale, nunca antes do começo nem depois de agora", () => {
  const base = [inicia(T0)];
  assert.equal(estadoDaJornada([...base, ev("encerrar", T0 + 6 * H, { fim: T0 + 4 * H })]).jornadas[J].fim, T0 + 4 * H);
  assert.equal(estadoDaJornada([...base, ev("encerrar", T0 + 6 * H, { fim: T0 - 5 * H })]).jornadas[J].fim, T0, "antes do começo vira o começo");
  assert.equal(estadoDaJornada([...base, ev("encerrar", T0 + 6 * H, { fim: T0 + 9 * H })]).jornadas[J].fim, T0 + 6 * H + MIN, "no futuro, no máximo o momento do toque");
  assert.equal(estadoDaJornada([...base, ev("encerrar", T0 + 6 * H, {})]).jornadas[J].fim, T0 + 6 * H, "sem horário, é o momento do toque");
});
test("encerrar durante a pausa: só conta a pausa até o fim; fim antes da pausa não desconta nada", () => {
  const e = [inicia(T0), ev("pausar", T0 + 3 * H), ev("encerrar", T0 + 9 * H, { fim: T0 + 5 * H })];
  assert.equal(estadoDaJornada(e).jornadas[J].pausado, 2 * H);
  const e2 = [inicia(T0), ev("pausar", T0 + 8 * H), ev("encerrar", T0 + 9 * H, { fim: T0 + 5 * H })];
  assert.equal(estadoDaJornada(e2).jornadas[J].pausado, 0);
});
test("descartar encerra sem turno; continuar ou pausar depois não faz nada", () => {
  const s = estadoDaJornada([inicia(T0), ev("descartar", T0 + H), ev("pausar", T0 + 2 * H), ev("campos", T0 + 2 * H, { campos: { parcial: 50 } })]);
  assert.equal(s.ativa, null); assert.equal(s.jornadas[J].motivo, "descartar");
});
test("reabrir (Desfazer) volta a jornada como estava, com a pausa que estava aberta, e sobe o ciclo", () => {
  const e = [inicia(T0), ev("pausar", T0 + 2 * H), ev("encerrar", T0 + 3 * H, { fim: T0 + 3 * H }), ev("reabrir", T0 + 3 * H + 5000)];
  const s = estadoDaJornada(e);
  assert.equal(s.ativa.pausaIni, T0 + 2 * H); assert.equal(s.ativa.ciclo, 1);
  const f = estadoDaJornada([...e, ev("encerrar", T0 + 5 * H, { fim: T0 + 5 * H }, { ciclo: 1 })]);
  assert.equal(f.ativa, null); assert.equal(f.jornadas[J].fim, T0 + 5 * H); assert.equal(f.jornadas[J].pausado, 3 * H);
  assert.equal(estadoDaJornada([inicia(T0), ev("reabrir", T0 + H)]).ativa.ciclo, 0, "reabrir uma jornada que está aberta não faz nada");
  assert.equal(estadoDaJornada([...e, ev("reabrir", T0 + 4 * H)]).ativa.ciclo, 1, "dois reabrir seguidos valem um");
});
test("uma jornada ativa por conta: se duas começaram, vale a mais antiga e a outra vira conflito", () => {
  const s = estadoDaJornada([inicia(T0 + 10 * MIN, { jornada: J2 }), inicia(T0), ev("pausar", T0 + H, {}, { jornada: J2 })]);
  assert.equal(s.ativa.id, J); assert.deepEqual(s.conflitos, [J2]);
  const t = estadoDaJornada([inicia(T0), inicia(T0 + 5 * MIN, { jornada: J2 }), ev("encerrar", T0 + H, {}, { jornada: J })]);
  assert.equal(t.ativa.id, J2, "com a primeira encerrada, a outra deixa de ser conflito");
  assert.deepEqual(t.conflitos, []);
});
test("jornada que já estava pausada antes de ir para a nuvem entra com a pausa", () => {
  const s = estadoDaJornada([inicia(T0, { extra: { pausado: 20 * MIN } }), ev("pausar", T0 + H)]);
  assert.equal(s.ativa.pausado, 20 * MIN); assert.equal(s.ativa.pausaIni, T0 + H);
});

/* ======================= relógio ======================= */
test("os dois aparelhos mostram o mesmo cronômetro mesmo com relógios diferentes", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { skew: +47000, disp: "cel" }), tab = aparelho(srv, tempo, { skew: -31000, disp: "tab", rotulo: "tablet" });
  await cel.n.sincroniza(); await tab.n.sincroniza();
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1);   // o celular começa a jornada (id novo vai para a1)
  await cel.n.sincroniza();
  tempo.t += 2 * H;
  await tab.n.sincroniza();
  const aTab = tab.n.ativoLocal(tab.n.estado().ativa);
  assert.ok(aTab, "o tablet vê a jornada");
  assert.equal(aTab.id, a1.id);
  // no mesmo instante real, cada um calcula pelo próprio relógio: dá o mesmo tempo (a diferença é só o erro da medida)
  const msCel = msAndamento(cel.n.ativoLocal(cel.n.estado().ativa), cel.agora()), msTab = msAndamento(aTab, tab.agora());
  assert.ok(Math.abs(msCel - 2 * H) < 2000 && Math.abs(msTab - 2 * H) < 2000, `celular ${msCel} tablet ${msTab}`);
  assert.ok(Math.abs(msCel - msTab) < 2000);
});
test("pausa no tablet (relógio atrasado) e continuar no celular (relógio adiantado): o tempo parado bate nos dois", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { skew: +90000, disp: "cel" }), tab = aparelho(srv, tempo, { skew: -120000, disp: "tab", rotulo: "tablet" });
  await cel.n.sincroniza(); await tab.n.sincroniza();
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza();
  tempo.t += H; await tab.n.sincroniza();
  const atab = tab.n.ativoLocal(tab.n.estado().ativa);
  const pausada = { ...atab, pausaIni: tab.agora() }; tab.n.mudou(atab, pausada); await tab.n.sincroniza();
  tempo.t += 30 * MIN; await cel.n.sincroniza();
  const acel = cel.n.ativoLocal(cel.n.estado().ativa);
  assert.ok(acel.pausaIni, "o celular vê a pausa");
  const continua = { ...acel, pausado: acel.pausado + (cel.agora() - acel.pausaIni), pausaIni: null }; cel.n.mudou(acel, continua); await cel.n.sincroniza();
  await tab.n.sincroniza();
  const sCel = cel.n.estado().ativa, sTab = tab.n.estado().ativa;
  assert.equal(sCel.pausado, sTab.pausado);
  assert.ok(Math.abs(sCel.pausado - 30 * MIN) < 2500, `pausa ${sCel.pausado}`);
  assert.equal(sTab.pausaIni, null);
});
test("medir o desvio: meio do caminho; só troca quando a diferença passa do erro possível", () => {
  assert.equal(medeDesvio(1000, 1200, 5000), 1100 - 5000);
  const d1 = escolheDesvio(null, 10000, 10100, 8050); assert.equal(d1.valor, 10050 - 8050);
  assert.equal(escolheDesvio(d1, 20000, 20100, 18070), d1, "uma diferença pequena mantém o desvio (o cronômetro não balança)");
  const d2 = escolheDesvio(d1, 30000, 30100, 20000); assert.equal(d2.valor, 30050 - 20000, "mudou o relógio do aparelho: acerta");
  assert.equal(escolheDesvio(d1, 1000, 20000, 500), d1, "resposta lenta demais não serve");
  assert.equal(escolheDesvio(d1, 1000, 1100, 0), d1, "sem hora do servidor, mantém");
  assert.equal(paraLocal(paraServidor(123456, 4000), 4000), 123456);
});

/* ======================= de uma jornada local para eventos ======================= */
const ctx = (o = {}) => ({ desvio: 0, agora: T0 + H, uuid: (() => { let i = 5000; return () => id(i++); })(), estado: { jornadas: {} }, turnos: [], disp: "A", rotulo: "celular", ...o });
test("começar uma jornada gera o evento de início (com o desvio do relógio)", () => {
  const d = { ini: T0 + 5000, parcial: 0, antes: ["l1"], pausado: 0, pausaIni: null, categoria: "UberX", odoIni: 12000 };
  const e = eventosDaMudanca(null, d, ctx({ desvio: 5000 }));
  assert.equal(e.length, 1); assert.equal(e[0].tipo, "iniciar"); assert.equal(e[0].dados.ini, T0); assert.equal(e[0].jornada, d.id, "a jornada ganha um id");
  assert.deepEqual(e[0].dados.base.antes, ["l1"]); assert.equal(e[0].dados.base.odoIni, 12000);
});
test("pausar, continuar (com a hora certa do continuar) e anotar ganho viram eventos", () => {
  const a = { id: J, ini: T0, parcial: 0, antes: [], pausado: 0, pausaIni: null, categoria: "" };
  const estado = { jornadas: { [J]: { aberta: true, ciclo: 0 } } };
  let e = eventosDaMudanca(a, { ...a, pausaIni: T0 + H }, ctx({ estado }));
  assert.deepEqual(e.map((x) => [x.tipo, x.em]), [["pausar", T0 + H]]);
  const p = { ...a, pausaIni: T0 + H };
  e = eventosDaMudanca(p, { ...a, pausado: 25 * MIN, pausaIni: null }, ctx({ estado, agora: T0 + 3 * H }));
  assert.deepEqual(e.map((x) => [x.tipo, x.em]), [["retomar", T0 + H + 25 * MIN]]);
  e = eventosDaMudanca(a, { ...a, parcial: 90, parcialApps: { uber: 90 }, parcialEm: T0 + 2 * H, kmAgora: 40, kmAgoraEm: T0 + 2 * H }, ctx({ estado, desvio: 1000 }));
  assert.equal(e.length, 1); assert.equal(e[0].tipo, "campos");
  assert.deepEqual(e[0].dados.campos, { parcial: 90, parcialApps: { uber: 90 }, parcialEm: T0 + 2 * H - 1000, kmAgora: 40, kmAgoraEm: T0 + 2 * H - 1000 });
  assert.deepEqual(eventosDaMudanca(a, { ...a }, ctx({ estado })), [], "nada mudou: nada a enviar");
});
test("encerrar (virou turno) manda encerrar com o fim do turno; sem turno é descartar; Desfazer é reabrir", () => {
  const a = { id: J, ini: T0, parcial: 0, antes: [], pausado: 0, pausaIni: null };
  const aberto = { jornadas: { [J]: { aberta: true, ciclo: 0 } } }, fechado = { jornadas: { [J]: { aberta: false, ciclo: 0 } } };
  let e = eventosDaMudanca(a, null, ctx({ estado: aberto, turnos: [{ id: J, ini: T0, fim: T0 + 4 * H }] }));
  assert.deepEqual(e.map((x) => [x.tipo, x.dados.fim]), [["encerrar", T0 + 4 * H]]);
  e = eventosDaMudanca(a, null, ctx({ estado: aberto, turnos: [] })); assert.equal(e[0].tipo, "descartar");
  e = eventosDaMudanca(null, a, ctx({ estado: fechado })); assert.deepEqual(e.map((x) => x.tipo), ["reabrir"]);
  e = eventosDaMudanca(a, null, ctx({ estado: aberto, turnos: [], jaTemFim: () => true })); assert.deepEqual(e, [], "o encerramento já foi reservado: não manda de novo");
  e = eventosDaMudanca(a, null, ctx({ estado: fechado, turnos: [] })); assert.deepEqual(e, [], "já terminou na nuvem");
});
test("mudar uma jornada que já terminou na nuvem não gera nada", () => {
  const a = { id: J, ini: T0, parcial: 0, antes: [], pausado: 0, pausaIni: null };
  assert.deepEqual(eventosDaMudanca(a, { ...a, parcial: 10 }, ctx({ estado: { jornadas: { [J]: { aberta: false, ciclo: 0 } } } })), []);
});
test("a ponte de volta: o estado vira a jornada local, nos horários do aparelho, e dá o mesmo cronômetro", () => {
  const s = estadoDaJornada([inicia(T0, { base: { antes: ["a"], odoIni: 500, categoria: "99Pop" } }), ev("pausar", T0 + H), ev("retomar", T0 + H + 10 * MIN), ev("campos", T0 + 2 * H, { campos: { parcial: 60, parcialApps: { uber: 60 }, parcialEm: T0 + 2 * H } }), ev("pausar", T0 + 3 * H)]);
  const l = paraAtivoLocal(s.ativa, 7000);
  assert.equal(l.ini, T0 + 7000); assert.equal(l.pausaIni, T0 + 3 * H + 7000); assert.equal(l.pausado, 10 * MIN); assert.equal(l.parcialEm, T0 + 2 * H + 7000);
  assert.deepEqual(l.antes, ["a"]); assert.equal(l.categoria, "99Pop");
  assert.equal(msAndamento(l, T0 + 5 * H + 7000), 5 * H - 10 * MIN - 2 * H);
  assert.ok(mesmaJornada(l, { ...l, antes: [] })); assert.ok(!mesmaJornada(l, { ...l, parcial: 1 })); assert.ok(mesmaJornada(null, null)); assert.ok(!mesmaJornada(l, null));
  assert.equal(paraAtivoLocal(null), null);
});

/* ======================= dois aparelhos, conflito e fila ======================= */
test("duas ações quase juntas dos dois aparelhos: as duas pausas viram uma, sem duplicar nem perder", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { disp: "cel" }), tab = aparelho(srv, tempo, { disp: "tab", rotulo: "tablet" });
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza(); await tab.n.sincroniza();
  tempo.t += H;
  const lc = cel.n.ativoLocal(cel.n.estado().ativa), lt = tab.n.ativoLocal(tab.n.estado().ativa);
  cel.n.mudou(lc, { ...lc, pausaIni: cel.agora() });
  tempo.t += 800; tab.n.mudou(lt, { ...lt, pausaIni: tab.agora() });
  await Promise.all([cel.n.sincroniza(), tab.n.sincroniza()]); await cel.n.sincroniza(); await tab.n.sincroniza();
  assert.equal(srv.lista.filter((e) => e.tipo === "pausar").length, 2, "os dois eventos existem no servidor");
  const sc = cel.n.estado().ativa, st = tab.n.estado().ativa;
  assert.equal(sc.pausaIni, T0 + H, "vale a primeira pausa"); assert.deepEqual(sc, st, "os dois aparelhos têm o mesmo estado");
  // continuar nos dois ao mesmo tempo: vale o primeiro
  tempo.t += 20 * MIN;
  const pc = cel.n.ativoLocal(cel.n.estado().ativa), pt = tab.n.ativoLocal(tab.n.estado().ativa);
  cel.n.mudou(pc, { ...pc, pausado: pc.pausado + (cel.agora() - pc.pausaIni), pausaIni: null });
  tempo.t += 1000; tab.n.mudou(pt, { ...pt, pausado: pt.pausado + (tab.agora() - pt.pausaIni), pausaIni: null });
  await cel.n.sincroniza(); await tab.n.sincroniza(); await cel.n.sincroniza();
  assert.equal(cel.n.estado().ativa.pausado, 20 * MIN + 800, "vale o primeiro continuar"); assert.deepEqual(cel.n.estado().ativa, tab.n.estado().ativa);
});
test("encerrar nos dois ao mesmo tempo: o banco aceita um, o outro é avisado, e o estado fecha igual", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { disp: "cel" }), tab = aparelho(srv, tempo, { disp: "tab", rotulo: "tablet" });
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza(); await tab.n.sincroniza();
  tempo.t += 5 * H;
  const lc = cel.n.ativoLocal(cel.n.estado().ativa), lt = tab.n.ativoLocal(tab.n.estado().ativa);
  cel.n.mudou(lc, null, { turnos: [{ id: lc.id, ini: lc.ini, fim: cel.agora() }] });
  tempo.t += 2000; tab.n.mudou(lt, null, { turnos: [{ id: lt.id, ini: lt.ini, fim: tab.agora() }] });
  const [rc, rt] = await Promise.all([cel.n.sincroniza(), tab.n.sincroniza()]);
  assert.equal(srv.lista.filter((e) => e.tipo === "encerrar").length, 1, "um encerramento só no banco");
  assert.equal(rc.conflitos.length + rt.conflitos.length, 1, "um dos dois foi avisado");
  await cel.n.sincroniza(); await tab.n.sincroniza();
  assert.equal(cel.n.estado().ativa, null); assert.equal(tab.n.estado().ativa, null);
  assert.deepEqual(cel.n.estado().jornadas, tab.n.estado().jornadas, "o mesmo fim nos dois");
  assert.equal(cel.n._eventos().filter((e) => e.tipo === "encerrar").length, 1); assert.equal(tab.n._eventos().filter((e) => e.tipo === "encerrar").length, 1);
});
test("reservar o encerramento: o segundo aparelho recebe 'ja_encerrada' e não lança de novo", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { disp: "cel" }), tab = aparelho(srv, tempo, { disp: "tab" });
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza(); await tab.n.sincroniza();
  tempo.t += 4 * H;
  assert.equal(await cel.n.reservaEncerrar(a1.id, { fim: cel.agora() }), "ok");
  assert.equal(await cel.n.reservaEncerrar(a1.id, { fim: cel.agora() }), "ja_encerrada", "o próprio aparelho já sabe que terminou");
  assert.equal(await tab.n.reservaEncerrar(a1.id, { fim: tab.agora() }), "ja_encerrada", "o outro aparelho, que ainda não tinha lido, também");
  assert.equal(tab.n.estado().ativa, null, "e já fica com o estado certo");
  assert.equal(srv.lista.filter((e) => e.tipo === "encerrar").length, 1);
  assert.equal(await tab.n.reservaEncerrar("99999999-9999-4999-8999-999999999999"), "ok", "jornada que a nuvem não conhece: segue");
});
test("reservar o encerramento sem internet: fica na fila, e ao voltar a rede entrega sem duplicar", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo);
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza();
  cel.cx.ligada = false; tempo.t += 3 * H;
  assert.equal(await cel.n.reservaEncerrar(a1.id, { fim: cel.agora() }), "fila");
  assert.equal(cel.n.pendentes(), 1); assert.equal(cel.n.sinal().semConexao, true);
  cel.cx.ligada = true; const r = await cel.n.sincroniza();
  assert.equal(r.pendentes, 0); assert.equal(r.semConexao, false);
  assert.equal(srv.lista.filter((e) => e.tipo === "encerrar").length, 1);
});
test("sem internet: as ações ficam na fila e o estado local já muda; ao voltar, manda tudo, na ordem, sem duplicar", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { disp: "cel" }), tab = aparelho(srv, tempo, { disp: "tab", rotulo: "tablet" });
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza(); await tab.n.sincroniza();
  tab.cx.ligada = false;
  tempo.t += H; let l = tab.n.ativoLocal(tab.n.estado().ativa);
  const p = { ...l, pausaIni: tab.agora() }; tab.n.mudou(l, p);
  tempo.t += 20 * MIN; const c = { ...p, pausado: 20 * MIN, pausaIni: null }; tab.n.mudou(p, c);
  tempo.t += 10 * MIN; const g = { ...c, parcial: 70, parcialApps: { uber: 70 }, parcialEm: tab.agora() }; tab.n.mudou(c, g);
  await tab.n.sincroniza();
  assert.equal(tab.n.pendentes(), 3); assert.equal(tab.n.sinal().semConexao, true);
  assert.equal(tab.n.estado().ativa.pausado, 20 * MIN, "o aparelho sem rede já mostra o que fez");
  assert.equal(srv.lista.length, 1, "o servidor ainda não sabe");
  // enquanto isso o celular anota km
  const lc = cel.n.ativoLocal(cel.n.estado().ativa); cel.n.mudou(lc, { ...lc, kmAgora: 33, kmAgoraEm: cel.agora() }); await cel.n.sincroniza();
  tab.cx.ligada = true; tempo.t += 5000;
  await tab.n.sincroniza(); await cel.n.sincroniza(); await tab.n.sincroniza();
  assert.equal(tab.n.pendentes(), 0); assert.equal(srv.lista.length, 5);
  const sc = cel.n.estado().ativa, st = tab.n.estado().ativa;
  assert.deepEqual(sc, st); assert.equal(st.pausado, 20 * MIN); assert.equal(st.parcial, 70); assert.equal(st.kmAgora, 33, "os dois lançamentos aparecem nos dois aparelhos");
});
test("a resposta se perdeu no caminho: o reenvio dá 'repetido' e nada duplica", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo), cel = aparelho(srv, tempo);
  srv.perdeResposta = true;
  cel.n.mudou(null, ativoNovo(cel));
  await cel.n.sincroniza();
  assert.equal(srv.lista.length, 1, "o servidor guardou");
  assert.equal(cel.n.pendentes(), 1, "o aparelho acha que não foi");
  await cel.n.sincroniza();
  assert.equal(srv.lista.length, 1); assert.equal(cel.n.pendentes(), 0);
});
test("o app fecha com ações na fila: ao abrir de novo, a fila e os eventos continuam e são enviados", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo), guarda = guardaFalsa();
  const um = aparelho(srv, tempo, { guarda }); um.cx.ligada = false;
  const a1 = ativoNovo(um); um.n.mudou(null, a1); tempo.t += H; um.n.mudou(a1, { ...a1, pausaIni: um.agora() });
  await um.n.sincroniza(); assert.equal(um.n.pendentes(), 2);
  const dois = aparelho(srv, tempo, { guarda });   // outro "abrir do app", mesmo aparelho
  assert.equal(dois.n.pendentes(), 2); assert.equal(dois.n.estado().ativa.pausaIni, T0 + H, "abre offline já com a jornada pausada");
  await dois.n.sincroniza(); assert.equal(srv.lista.length, 2); assert.equal(dois.n.pendentes(), 0);
});
test("servidor recusa o encerramento (já encerrado): o evento local sai e o estado fica o do servidor", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo), tab = aparelho(srv, tempo);
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza(); await tab.n.sincroniza();
  tab.cx.ligada = false; tempo.t += 6 * H;
  const lt = tab.n.ativoLocal(tab.n.estado().ativa); tab.n.mudou(lt, null, { turnos: [{ id: lt.id, ini: lt.ini, fim: tab.agora() }] });   // o tablet encerra sem internet
  tempo.t += 10 * MIN;
  const lc = cel.n.ativoLocal(cel.n.estado().ativa); cel.n.mudou(lc, null, { turnos: [{ id: lc.id, ini: lc.ini, fim: cel.agora() }] }); await cel.n.sincroniza();   // o celular encerra depois, com internet
  tab.cx.ligada = true; const r = await tab.n.sincroniza();
  assert.deepEqual(r.conflitos, [{ jornada: a1.id, tipo: "encerrar" }]);
  assert.equal(tab.n._eventos().filter((e) => e.tipo === "encerrar").length, 1, "só o encerramento do servidor");
  assert.equal(tab.n.estado().jornadas[a1.id].fim, cel.n.estado().jornadas[a1.id].fim);
  assert.equal(tab.n.pendentes(), 0);
});
test("Desfazer o encerramento: a jornada volta nos dois aparelhos e pode ser encerrada de novo uma vez", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo), tab = aparelho(srv, tempo);
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza();
  tempo.t += 3 * H; const l = cel.n.ativoLocal(cel.n.estado().ativa);
  cel.n.mudou(l, null, { turnos: [{ id: l.id, ini: l.ini, fim: cel.agora() }] }); await cel.n.sincroniza();
  tempo.t += 5000; cel.n.mudou(null, l); await cel.n.sincroniza();   // Desfazer
  await tab.n.sincroniza();
  assert.equal(tab.n.estado().ativa?.id, a1.id); assert.equal(tab.n.estado().ativa.ciclo, 1);
  tempo.t += H; const lt = tab.n.ativoLocal(tab.n.estado().ativa);
  tab.n.mudou(lt, null, { turnos: [{ id: lt.id, ini: lt.ini, fim: tab.agora() }] }); await tab.n.sincroniza(); await cel.n.sincroniza();
  assert.equal(cel.n.estado().ativa, null); assert.equal(srv.lista.filter((e) => e.tipo === "encerrar").length, 2, "um por ciclo");
});
test("iniciar nos dois aparelhos sem internet: ao conectar fica a jornada mais antiga e o outro é avisado", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { disp: "cel" }), tab = aparelho(srv, tempo, { disp: "tab", rotulo: "tablet" });
  cel.cx.ligada = false; tab.cx.ligada = false;
  const ac = ativoNovo(cel); cel.n.mudou(null, ac);
  tempo.t += 7 * MIN; const at = ativoNovo(tab); tab.n.mudou(null, at);
  tab.n.mudou(at, { ...at, parcial: 40, parcialApps: { uber: 40 }, parcialEm: tab.agora() });
  cel.cx.ligada = true; tab.cx.ligada = true;
  await cel.n.sincroniza(); await tab.n.sincroniza(); await cel.n.sincroniza();
  const sc = cel.n.estado(), st = tab.n.estado();
  assert.equal(sc.ativa.id, ac.id); assert.equal(st.ativa.id, ac.id); assert.deepEqual(st.conflitos, [at.id]); assert.deepEqual(sc.ativa, st.ativa);
  assert.equal(st.ativa.parcial, 0, "o ganho da jornada que perdeu não entra na que ficou");
});
test("tabela inexistente no banco: a nuvem se desliga sem erro e o app segue só local", async () => {
  const tempo = { t: T0 }, guarda = guardaFalsa();
  const api = { ler: async () => { throw { code: "PGRST202", message: "Could not find the function public.jornada_ler without parameters in the schema cache" }; }, enviar: async () => { throw { code: "42883", message: "function public.jornada_enviar(json) does not exist" }; } };
  const n = criaNuvem({ api, guarda, chave: "u", agora: () => tempo.t, uuid: () => id(), disp: "A" });
  const r = await n.sincroniza();
  assert.equal(r.indisponivel, true); assert.equal(r.leu, false);
  assert.deepEqual(n.mudou(null, ativoNovo({ agora: () => T0 })), [], "nada é gravado");
  assert.equal(await n.reservaEncerrar(J), "ok", "encerrar segue como sempre");
  assert.equal(n.adota({ ini: T0 }), null);
  assert.ok(semTabela({ message: 'relation "public.jornada_eventos" does not exist' })); assert.ok(!semTabela(new Error("Failed to fetch")));
  const r2 = await n.sincroniza(); assert.equal(r2.indisponivel, true);
});
test("um erro do servidor que não passa não trava a fila: depois de 5 tentativas o evento sai", async () => {
  const tempo = { t: T0 };
  let chamadas = 0;
  const api = { ler: async () => ({ agora: tempo.t, eventos: [], lanc: "0:" }), enviar: async () => { chamadas++; throw { code: "XX000", message: "erro estranho" }; } };
  const n = criaNuvem({ api, guarda: guardaFalsa(), chave: "u", agora: () => tempo.t, uuid: () => id() });
  n.mudou(null, { ini: T0, parcial: 0, antes: [], pausado: 0, pausaIni: null });
  for (let i = 0; i < 6; i++) await n.sincroniza();
  assert.equal(n.pendentes(), 0); assert.equal(chamadas, 5);
});
test("o sinal de lançamento novo avisa só quando muda (e não na primeira leitura)", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo), cel = aparelho(srv, tempo);
  let r = await cel.n.sincroniza(); assert.equal(r.lancMudou, false);
  r = await cel.n.sincroniza(); assert.equal(r.lancMudou, false);
  srv.lanc = 1; r = await cel.n.sincroniza(); assert.equal(r.lancMudou, true);
  r = await cel.n.sincroniza(); assert.equal(r.lancMudou, false);
});
test("adotar uma jornada que já rodava antes da nuvem: entra com ganho, km e pausa que ela tinha", async () => {
  const tempo = { t: T0 + 4 * H }, srv = servidor(tempo), cel = aparelho(srv, tempo, { skew: 3000 });
  const velha = { ini: T0 + 3000, parcial: 55, parcialApps: { uber: 55 }, parcialEm: T0 + H + 3000, antes: ["x"], pausado: 15 * MIN, pausaIni: T0 + 3 * H + 3000, categoria: "UberX", kmAgora: 20, kmAgoraEm: T0 + H + 3000, odoIni: null };
  await cel.n.sincroniza();
  const nid = cel.n.adota(velha); assert.ok(nid);
  await cel.n.sincroniza();
  const l = cel.n.ativoLocal(cel.n.estado().ativa);
  assert.equal(l.id, nid); assert.equal(l.ini, velha.ini); assert.equal(l.pausado, 15 * MIN); assert.equal(l.pausaIni, velha.pausaIni); assert.equal(l.parcial, 55); assert.equal(l.kmAgora, 20); assert.deepEqual(l.antes, ["x"]);
  assert.ok(mesmaJornada(l, { ...velha, id: nid }), "idêntica ao que o aparelho tinha");
});

/* ======================= casos do dia a dia ======================= */
test("pausa longa: pausar de manhã e continuar à noite não conta essas horas, e o fim em pausa também", async () => {
  const e = [inicia(T0), ev("pausar", T0 + 2 * H), ev("retomar", T0 + 11 * H)];
  const a = paraAtivoLocal(estadoDaJornada(e).ativa);
  assert.equal(msAndamento(a, T0 + 12 * H), 12 * H - 9 * H);
  const f = estadoDaJornada([...e, ev("pausar", T0 + 13 * H), ev("encerrar", T0 + 20 * H, { fim: T0 + 20 * H })]);
  assert.equal(f.jornadas[J].pausado, 9 * H + 7 * H);
});
test("jornada que passa da meia-noite continua uma só, e as horas por dia batem com as do app", () => {
  const ini = new Date("2026-11-14T22:00:00").getTime(), fim = new Date("2026-11-15T03:00:00").getTime();
  const s = estadoDaJornada([inicia(ini), ev("pausar", ini + 2 * H), ev("retomar", ini + 2 * H + 30 * MIN), ev("encerrar", fim, { fim })]);
  const j = s.jornadas[J];
  assert.equal(j.fim, fim); assert.equal(j.pausado, 30 * MIN);
  const turno = turnoDaJornada({ ini, parcial: 0, parcialApps: {} }, { id: J, fim: j.fim, pausado: j.pausado });
  const porDia = horasPorDia(turno), total = porDia.reduce((t, x) => t + x.ms, 0);
  assert.equal(total, 5 * H - 30 * MIN); assert.equal(diaDeTrabalho(ini), "2026-11-14"); assert.equal(diaDeTrabalho(fim), "2026-11-14", "o Uber só vira o dia às 04:00");
});
test("jornada esquecida aberta desde ontem: aparece nos dois aparelhos como esquecida e dá para encerrar do outro na hora do último ganho", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo);
  const cel = aparelho(srv, tempo, { skew: 20000, disp: "cel" }), tab = aparelho(srv, tempo, { skew: -15000, disp: "tab", rotulo: "tablet" });
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza();
  tempo.t += H; const l = cel.n.ativoLocal(cel.n.estado().ativa);
  cel.n.mudou(l, { ...l, parcial: 120, parcialApps: { uber: 120 }, parcialEm: cel.agora() }); await cel.n.sincroniza();
  const ultimo = cel.agora();
  tempo.t += 20 * H;   // fica 21 horas aberta
  await tab.n.sincroniza();
  const aT = tab.n.ativoLocal(tab.n.estado().ativa);
  assert.equal(jornadaEsquecida(aT, tab.agora()).tipo, "aberta");
  const fp = fimProvavel(aT, tab.agora());
  assert.ok(fp && Math.abs(fp.fim - (ultimo - 35000)) < 2500, "a hora provável do fim é a do último ganho, no relógio do tablet (35 s atrás do celular)");
  assert.equal(await tab.n.reservaEncerrar(aT.id, { fim: fp.fim }), "ok");
  await cel.n.sincroniza();
  assert.equal(cel.n.estado().ativa, null);
  assert.ok(Math.abs(cel.n.estado().jornadas[a1.id].fim - (ultimo - 20000)) < 2500, "o fim é o mesmo nos dois, no horário do servidor");
});
test("a nuvem guarda só o que precisa: pouca coisa por evento", () => {
  const e = eventosDaMudanca(null, { ini: T0, parcial: 0, antes: [], pausado: 0, pausaIni: null, categoria: "UberX", odoIni: null }, ctx());
  assert.ok(JSON.stringify(e[0]).length < 600);
  assert.deepEqual(Object.keys(e[0].dados).sort(), ["base", "disp", "ini", "pausado", "rotulo"]);
});

/** O banco de verdade só devolve os últimos 3 dias das jornadas encerradas (jornada_ler). */
function soTresDias(srv, tempo) { const ler = srv.ler; srv.ler = async () => { const r = await ler(); return { ...r, eventos: r.eventos.filter((e) => e.em > tempo.t - 72 * H || !srv.lista.some((f) => f.jornada === e.jornada && ["encerrar", "descartar"].includes(f.tipo))) }; }; return srv; }
for (const como of ["encerrar", "descartar"]) test(`jornada encerrada há dias no outro aparelho: ${como} aqui fecha de vez e ela não volta`, async () => {
  const tempo = { t: T0 }, srv = soTresDias(servidor(tempo), tempo), cel = aparelho(srv, tempo), tab = aparelho(srv, tempo, { disp: "B" });
  const a1 = ativoNovo(cel); cel.n.mudou(null, a1); await cel.n.sincroniza(); await tab.n.sincroniza();
  tempo.t += 8 * H; const lc = cel.n.ativoLocal(cel.n.estado().ativa); cel.n.mudou(lc, null, { turnos: [{ id: lc.id, ini: lc.ini, fim: cel.agora() }] }); await cel.n.sincroniza();
  tempo.t += 5 * 24 * H; await tab.n.sincroniza(); assert.equal(tab.n.estado().ativa?.id, a1.id, "o tablet, fechado esse tempo, ainda acha que ela roda");
  const lt = tab.n.ativoLocal(tab.n.estado().ativa); tab.n.mudou(lt, null, { turnos: como === "encerrar" ? [{ id: lt.id, ini: lt.ini, fim: tab.agora() }] : [] }); await tab.n.sincroniza();
  assert.equal(tab.n.estado().ativa, null); tempo.t += 60000; await tab.n.sincroniza(); assert.equal(tab.n.estado().ativa, null, "voltou"); assert.equal(tab.n.pendentes(), 0);
  assert.equal(aparelho(srv, tempo, { disp: "B", guarda: tab.guarda }).n.estado().ativa, null, "voltou ao abrir de novo"); assert.equal(srv.lista.filter((e) => ["encerrar", "descartar"].includes(e.tipo)).length, 1);
});
test("fechar só aqui: não manda nada ao banco e não mexe em jornada que não existe", async () => {
  const tempo = { t: T0 }, srv = servidor(tempo), cel = aparelho(srv, tempo), a = ativoNovo(cel); cel.n.mudou(null, a); await cel.n.sincroniza(); tempo.t += 2 * H; const n = srv.lista.length;
  assert.equal(cel.n.fechaAqui(J2, tempo.t), false); assert.equal(cel.n.fechaAqui(a.id, tempo.t - H), true); assert.equal(cel.n.estado().ativa, null); await cel.n.sincroniza(); assert.equal(srv.lista.length, n); assert.equal(cel.n.fechaAqui(a.id, tempo.t), false);
});
test("turno repetido vira um só, o mais curto; jornada de dias não troca o fim que já valia", () => {
  const t = (fim, id = "a") => ({ id, ini: 0, fim }), l = [t(9 * H), t(5 * H, "b")]; assert.equal(semTurnoRepetido(l), l);
  assert.deepEqual(semTurnoRepetido([t(140 * H), t(5 * H, "b"), t(8 * H), t(141 * H)]), [t(8 * H), t(5 * H, "b")]);
  assert.deepEqual(turnoQueJaValia([t(8 * H)], t(140 * H)), t(8 * H)); assert.equal(turnoQueJaValia([t(8 * H)], t(10 * H)), null, "reaberta no mesmo dia vale o fim novo"); assert.equal(turnoQueJaValia([], t(140 * H)), null);
});
