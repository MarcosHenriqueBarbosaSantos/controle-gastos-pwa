// Dia de trabalho do motorista (funções puras, sem tela). Fuso: o do aparelho.
// Uber: o dia vai das 04:00 às 03:59 do dia seguinte. 99, inDrive e os outros: dia do calendário.
// Horas rodadas e jornada seguem o corte do Uber (04:00).
// (Não importa nada: motorista.js é quem usa este módulo.)
const pad2 = (n) => String(n).padStart(2, "0");
const isoLocal = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };

export const CORTE_UBER = 4;

/** Hora do corte do dia de cada app (0 = meia-noite). */
export const corteDoApp = (app) => (String(app || "").toLowerCase() === "uber" ? CORTE_UBER : 0);

const partes = (iso) => String(iso).split("-").map(Number);

/** Instante (ms) em que começa o dia `iso` para o corte dado (hora de relógio local, aguenta horário de verão). */
export const inicioDoDia = (iso, corte = CORTE_UBER) => { const [a, m, d] = partes(iso); return new Date(a, m - 1, d, corte, 0, 0, 0).getTime(); };

/** Dia (AAAA-MM-DD) pelo corte em horas: antes do corte ainda conta como o dia anterior. */
export const diaComCorte = (ms, corte = CORTE_UBER) => {
  const d = new Date(ms);
  if (!(corte > 0) || d.getHours() >= corte) return isoLocal(ms);
  return isoLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12).getTime());
};

/** Dia de trabalho (04:00 às 03:59) de um instante. */
export const diaDeTrabalho = (ms) => diaComCorte(ms, CORTE_UBER);

/** Dia de um ganho pelo corte do app: Uber 04h, os demais meia-noite. */
export const diaDoApp = (app, ms) => diaComCorte(ms, corteDoApp(app));

export const mesmoDiaDeTrabalho = (a, b) => diaDeTrabalho(a) === diaDeTrabalho(b);

/**
 * Divide o tempo trabalhado de um turno {ini, fim, pausado, pausaIni} entre dias de trabalho.
 * Devolve [{ dia, ms }] em ordem. A pausa não tem hora marcada (só o total em t.pausado), então
 * é descontada de forma proporcional ao tempo de cada dia. A soma dos ms é igual a duracaoMs(t, agora).
 * Turno aberto (sem fim) usa `agora` e também desconta a pausa que está rolando (pausaIni).
 */
export const horasPorDia = (t, agora = Date.now()) => {
  const ini = Number(t?.ini), fim = Number(t?.fim ?? agora);
  if (!(ini > 0) || !(fim > ini)) return [];
  const total = fim - ini;
  const pausa = Math.min(total, (Number(t.pausado) > 0 ? Number(t.pausado) : 0) + (t.fim == null && t.pausaIni ? Math.max(0, fim - t.pausaIni) : 0));
  const util = total - pausa;
  const trechos = [];
  let cur = ini;
  while (cur < fim) {
    const dia = diaDeTrabalho(cur), [a, m, d] = partes(dia);
    const prox = Math.min(fim, new Date(a, m - 1, d + 1, CORTE_UBER, 0, 0, 0).getTime());
    trechos.push({ dia, bruto: prox - cur });
    cur = prox;
  }
  let dado = 0;
  return trechos.map((x, i) => {
    const ms = i === trechos.length - 1 ? util - dado : Math.round((x.bruto * util) / total);
    dado += ms; return { dia: x.dia, ms };
  });
};

/** Soma as horas de vários turnos por dia de trabalho: Map dia -> ms (dois turnos no mesmo dia somam). */
export const horasPorDiaDosTurnos = (turnos, agora = Date.now()) => {
  const por = new Map();
  (turnos || []).forEach((t) => horasPorDia(t, agora).forEach(({ dia, ms }) => por.set(dia, (por.get(dia) || 0) + ms)));
  return por;
};

/* ---------- Turnos fatiados por dia (para as contas do Início, Jornada, Ganhos e metas) ---------- */

/** O dia de trabalho de um turno (ou de uma fatia dele): o dia em que começou, pelo corte das 04:00. */
export const diaDoTurno = (t) => t?._dia || diaDeTrabalho(t?.ini);

/** O instante em que o ganho do turno foi lançado: o fim do turno (ou `ganhoEm`, se um dia for guardado). */
export const quandoDoGanho = (t) => (Number(t?.ganhoEm) > 0 ? Number(t.ganhoEm) : Number(t?.fim) > 0 ? Number(t.fim) : Number(t?.ini));

/** O dia do ganho de um app no turno: pelo corte daquele app, no instante em que foi lançado.
 *  Turno lançado à mão para um dia escolhido ("Lançar o dia", prints) guarda `diaGanho`: aí todos os apps vão para esse dia. */
export const diaDoGanhoDoApp = (t, app) => (/^\d{4}-\d{2}-\d{2}$/.test(t?.diaGanho || "") ? t.diaGanho : diaDoApp(app, quandoDoGanho(t)));

const positivo = (v) => (Number(v) > 0 ? Number(v) : 0);
const c2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * v372: o dinheiro de um app, dia a dia. Uma jornada pode atravessar o corte do dia do app (Uber 04:00, 99 e inDrive meia-noite),
 * e aí parte do que o app pagou é de um dia e parte é de outro. Isso fica em `t.partes`: { uber: { "2026-11-14": 100, "2026-11-15": 50 } }.
 * Só vale se a soma bater com `t.apps[app]` (se alguém mexeu só em `apps`, volta a regra antiga: o dia do corte do app no fim da jornada)
 * e se o turno não tiver `diaGanho` (dia escolhido à mão manda em tudo). Devolve [{ dia, valor }] em ordem de dia; sem partes, uma só.
 */
export function partesDoApp(t, app) {
  const total = c2(positivo(t?.apps?.[app]));
  if (!(total > 0)) return [];
  const p = t?.partes?.[app];
  if (p && typeof p === "object" && !/^\d{4}-\d{2}-\d{2}$/.test(t?.diaGanho || "")) {
    const l = Object.entries(p).filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && positivo(v) > 0).map(([dia, v]) => ({ dia, valor: c2(v) })).sort((a, b) => (a.dia < b.dia ? -1 : 1));
    if (l.length && Math.abs(l.reduce((s, x) => s + x.valor, 0) - total) < 0.005) return l;
  }
  return [{ dia: diaDoGanhoDoApp(t, app), valor: total }];
}
const parte = (total, ms, totalMs, ultimo, dado) => (ultimo ? Math.round((total - dado) * 100) / 100 : totalMs > 0 ? Math.round((total * ms * 100) / totalMs) / 100 : 0);

/**
 * Divide um turno encerrado em fatias, uma por dia de trabalho: horas (horasPorDia), km, gasto e viagens na proporção das horas,
 * e o dinheiro de cada app no dia do corte DAQUELE app, no instante em que foi lançado.
 * Turno que cabe num dia só volta como ele mesmo (o mesmo objeto). Cada fatia tem `_dia` e `_de` (o turno de verdade);
 * ini/fim da fatia só servem para duracaoMs: o tempo da fatia é exatamente o das horas daquele dia.
 */
export function fatiasDoTurno(t) {
  if (!t || t._dia || !(Number(t.fim) > 0)) return [t];
  // Turno encerrado quase nunca muda (editar gera um objeto novo): guarda a conta por objeto. A assinatura abaixo só serve de
  // trava caso alguém mude o turno no mesmo objeto; sem mudança, o resultado é idêntico ao da conta feita do zero.
  const sig = JSON.stringify([t.ini, t.fim, t.pausado, t.ganhoEm, t.diaGanho, t.km, t.comb, t.kmPass, t.viagens, t.apps, t.viagensApp, t.partes]);
  const guardado = CACHE_FATIAS.get(t);
  if (guardado && guardado.sig === sig) return guardado.fatias;
  const fatias = calculaFatias(t);
  CACHE_FATIAS.set(t, { sig, fatias });
  return fatias;
}
const CACHE_FATIAS = new WeakMap();
/** A conta de verdade, sem guardar nada. `fatiasDoTurno` devolve sempre o mesmo que ela (os testes comparam). */
export function calculaFatias(t) {
  if (!t || t._dia || !(Number(t.fim) > 0)) return [t];
  const hs = horasPorDia(t), base = hs[0]?.dia || diaDeTrabalho(t.ini);
  const apps = Object.entries(t.apps || {}).filter(([, v]) => positivo(v) > 0), viagensApp = Object.entries(t.viagensApp || {}).filter(([, v]) => positivo(v) > 0);
  const diaApp = (k) => diaDoGanhoDoApp(t, k);
  const dias = [...new Set([...hs.map((h) => h.dia), ...apps.flatMap(([k]) => partesDoApp(t, k).map((p) => p.dia)), ...viagensApp.map(([k]) => diaApp(k))])];
  if (dias.length <= 1 && (dias[0] || base) === base) return [t];
  if (!dias.length) return [t];
  dias.sort();
  const msDe = (d) => hs.find((h) => h.dia === d)?.ms || 0, totalMs = hs.reduce((s, h) => s + h.ms, 0), comHoras = dias.filter((d) => hs.some((h) => h.dia === d)), ultimoComHoras = comHoras[comHoras.length - 1] || dias[dias.length - 1];
  const dado = { km: 0, comb: 0, kmPass: 0, viagens: 0 };
  return dias.map((dia) => {
    const ms = msDe(dia), ultimo = dia === ultimoComHoras, f = { _dia: dia, _de: t, ini: dia === hs[0]?.dia ? t.ini : inicioDoDia(dia), pausado: 0, apps: {}, viagensApp: {} };
    f.fim = f.ini + ms;
    apps.forEach(([k]) => { const v = partesDoApp(t, k).filter((p) => p.dia === dia).reduce((s2, p) => c2(s2 + p.valor), 0); if (v > 0) f.apps[k] = v; });
    viagensApp.forEach(([k, v]) => { if (diaApp(k) === dia) f.viagensApp[k] = v; });
    for (const c of ["km", "comb", "kmPass", "viagens"]) { const tot = positivo(t[c]); const v = tot > 0 ? parte(tot, ms, totalMs, ultimo, dado[c]) : (t[c] ?? 0); f[c] = v; dado[c] += tot > 0 ? v : 0; }
    return { ...t, ...f, pausado: 0 };
  });
}

/** A lista de turnos com os que cruzam o corte (ou têm ganho em dias diferentes) trocados por fatias. O resto fica igual. */
export const fatiaTurnos = (turnos) => (turnos || []).flatMap(fatiasDoTurno);

/** Os dias de trabalho em que o turno aparece (um ou mais, se cruzar o corte ou tiver ganho em dias diferentes). */
export const diasDoTurno = (t) => [...new Set(fatiasDoTurno(t).map(diaDoTurno))].sort();
