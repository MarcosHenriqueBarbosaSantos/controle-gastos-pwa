/* ---------- Meu plano: o peso que a pessoa quer, ligado à comida e ao treino (contas puras; testes em tests/v398-plano.test.mjs) ----------
   O app diz o ritmo, revê uma vez por semana pelo peso e só muda a meta se a pessoa aceitar. Mudança pequena de cada vez. Quem precisa de profissional não recebe meta de peso. */
import { imcMinimo, metaDoDia, precisaDeProfissional, perfilCompleto } from "./saude.js";
const DIA = 864e5, ms = (iso) => Date.parse(iso + "T12:00:00Z"), soma = (iso, n) => new Date(ms(iso) + n * DIA).toISOString().slice(0, 10), dif = (a, b) => Math.round((ms(b) - ms(a)) / DIA);
const meio = (v) => Math.round(v * 2) / 2, um = (v) => Math.round(v * 10) / 10;
/** Até onde o peso desejado pode ir: [mínimo, máximo] em kg. null = quem define é um profissional. */
export function limitesDoAlvo(p) {
  if (!perfilCompleto(p) || precisaDeProfissional(p)) return null;
  const h2 = (p.altura / 100) ** 2; return [Math.min(p.peso, Math.ceil(imcMinimo(p) * h2 * 2) / 2), meio(Math.max(p.peso, Math.min(p.peso * 1.2, (p.nivel === "atleta" ? 32 : 30) * h2)))];
}
/** Põe o peso desejado no perfil: ele decide se é para perder ou ganhar. `de` guarda de onde a pessoa saiu. */
export function comAlvo(p, alvo) {
  const l = limitesDoAlvo(p); if (!l || !alvo || alvo < l[0] || alvo > l[1] || Math.abs(alvo - p.peso) < 0.5) return { ...p, alvo: 0, alvoDe: 0, ajuste: 0, ajusteEm: "" };
  return { ...p, alvo, ...(p.alvo === alvo ? {} : { alvoDe: p.peso, ajuste: 0, ajusteEm: "" }), objetivo: alvo < p.peso ? "perder" : "ganhar", ...((alvo < p.peso ? "perder" : "ganhar") !== p.objetivo ? { kcalSua: 0 } : {}) };
}
/** O caminho até o peso: { de, alvo, falta, pct, ritmo (kg por semana), data, chegou }. Sem peso desejado: null. */
export function caminho(p, hoje) {
  if (!p.alvo || !limitesDoAlvo(p)) return null;
  const m = metaDoDia(p), de = p.alvoDe || p.peso, desce = p.alvo < de, falta = um(Math.max(0, desce ? p.peso - p.alvo : p.alvo - p.peso)), chegou = falta < 0.3;
  const conta = ((desce ? m.gasto - m.kcal : m.kcal - m.gasto) * 7) / 7700, ritmo = Math.min(p.peso * (desce ? 0.01 : 0.005), conta), semanas = ritmo >= 0.05 ? Math.ceil(falta / ritmo) : 0;
  return { de, alvo: p.alvo, desce, falta, chegou, pct: Math.max(0, Math.min(100, Math.round(((de - p.peso) / (de - p.alvo)) * 100))), ritmo: Math.round(ritmo * 100) / 100, semanas, data: semanas && !chegou && !p.ajuste ? soma(hoje, semanas * 7) : "" };
}
const SUA = "O peso parou. A meta é a que você escolheu: reveja os números com quem passou.";
/** Passou uma semana sem pesar? */
export const horaDePesar = (medidas, hoje) => { const u = medidas[medidas.length - 1]; return !u || dif(u.data, hoje) >= 7; };
/** Quanto o peso muda por semana nas últimas 6 semanas (reta pelos pontos, para um dia inchado não enganar). null = ainda não dá para dizer. */
export function ritmoReal(medidas, hoje, desde = "") {
  const l = medidas.filter((m) => m.peso && dif(m.data, hoje) <= 42 && m.data >= desde); if (l.length < 3 || dif(l[0].data, l[l.length - 1].data) < 14) return null;
  const x = l.map((m) => dif(l[0].data, m.data)), mx = x.reduce((a, b) => a + b, 0) / l.length, my = l.reduce((a, m) => a + m.peso, 0) / l.length, den = x.reduce((a, v) => a + (v - mx) ** 2, 0);
  return Math.round(((x.reduce((a, v, i) => a + (v - mx) * (l[i].peso - my), 0) / den) * 7) * 100) / 100;
}
/** A conversa da semana: { tipo, texto, mais } — `mais` = kcal a somar na meta, só se a pessoa aceitar. null = nada a dizer. */
export function revisao(p, medidas, hoje) {
  const c = caminho(p, hoje); if (!c) return null;
  if (c.chegou) return { tipo: "chegou", texto: `Você chegou aos ${String(p.alvo).replace(".", ",")} kg. Agora é manter.`, mais: 0 };
  const r = ritmoReal(medidas, hoje, p.ajusteEm); if (r === null) return null;
  const m = metaDoDia(p), pct = (r / p.peso) * 100, pode = (n) => { const x = metaDoDia({ ...p, ajuste: p.ajuste + n }); return !m.sua && x.kcal !== m.kcal; };
  if (c.desce) {
    if (pct < -1) return { tipo: "rapido", texto: "Você está perdendo rápido demais, e isso leva músculo junto.", mais: pode(150) ? 150 : 0 };
    if (pct > -0.1) return m.sua ? { tipo: "parado", texto: SUA, mais: 0 } : pode(-100) ? { tipo: "parado", texto: "O peso parou nas últimas semanas.", mais: -100 } : { tipo: "parado", texto: "O peso parou, e a sua meta já está no mínimo seguro. Ande mais ou fale com um nutricionista.", mais: 0 };
  } else {
    if (pct > 0.6) return { tipo: "rapido", texto: "Você está ganhando rápido demais, e boa parte vira gordura.", mais: pode(-100) ? -100 : 0 };
    if (pct < 0.05) return m.sua ? { tipo: "parado", texto: SUA, mais: 0 } : pode(150) ? { tipo: "parado", texto: "O peso não subiu nas últimas semanas.", mais: 150 } : null;
  }
  return { tipo: "bom", texto: "No ritmo certo. Continue assim.", mais: 0 };
}
export const diasDesde = (iso, hoje) => (iso ? dif(iso, hoje) : 0);
