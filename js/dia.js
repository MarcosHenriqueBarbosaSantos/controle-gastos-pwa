// Dia de trabalho do motorista (funções puras, sem tela). Fuso: o do aparelho.
// Uber: o dia vai das 04:00 às 03:59 do dia seguinte. 99, inDrive e os outros: dia do calendário.
// Horas rodadas e jornada seguem o corte do Uber (04:00).
import { isoLocal } from "./motorista.js";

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
