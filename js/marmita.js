/* Marmita: cozinhar tudo num dia só. Escolhe poucos pratos que ficam bons depois de guardados e diz onde guardar cada pote. Contas puras. */
import { receitasQueServem, receitaDe, ehMarmita, misturaDe, ehEspecial, custoDaCompra } from "./receitas.js";

/** Até este dia depois de cozinhar, o pote fica na geladeira. O resto vai para o freezer. */
export const DIAS_NA_GELADEIRA = 3;
/* O que perde a textura no freezer: batata em pedaço, creme que talha, macarrão que desmancha, ovo cozido, folha e legume que solta água. */
const NAO_CONGELA = ["batata", "macarrao", "creme", "requeijao", "ricota", "iogurte", "coalho", "alface", "pepino", "tofu", "camarao", "formaint", "pao", "sirio", "hamb"];
export const vaiAoFreezer = (r) => ehMarmita(r) && !/salada|omelete|frit[oa]\b/i.test(r.nome) && !((r.ing.ovo || 0) >= 1) && !NAO_CONGELA.some((k) => r.ing[k]);
const dif = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
export const quantosPratos = (n) => (n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4);
/**
 * Troca o almoço e o jantar por poucos pratos de marmita, repetidos. `slots`: os pratos de uma semana ({ data, ref, id }).
 * Só entra prato que vai bem ao freezer quando a semana passa do que a geladeira aguenta. Devolve { slots, cabe } ou null se não há receita.
 */
export function montaLote(slots, { dia, orcamento = 0, evitar = [], semCarne = () => false, evitarNoDia = [], prefere = [], fora = [], mais = [], semente = 1, panelas, tempo = 0, ...conta } = {}) {
  const vagas = slots.filter((s) => "aj".includes(s.ref)); if (!vagas.length) return null;
  const longe = vagas.some((s) => dif(dia, s.data) > DIAS_NA_GELADEIRA), refs = [...new Set(vagas.map((s) => s.ref))], bom = longe ? vaiAoFreezer : ehMarmita;
  const acha = (ev) => refs.map((ref) => receitasQueServem({ ref, evitar: ev, panelas, tempo, mais })).reduce((a, b) => a.filter((r) => b.includes(r))).filter((r) => bom(r) && !ehEspecial(r));
  let x = Math.floor(Math.abs(semente)) % 2147483646 + 1; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647, mistura = (l) => l.map((r) => [rnd(), r]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const novos = (l) => { const n = l.filter((r) => !fora.includes(r.id)); return n.length >= 4 ? n : l; }, tudo = acha(evitar), todas = novos(tudo), sem = novos(acha([...evitar, ...evitarNoDia])), quer = prefere.length ? todas.filter((r) => prefere.includes(misturaDe(r))) : todas;
  const vSem = vagas.filter((s) => semCarne(s.data)), vCom = vagas.filter((s) => !semCarne(s.data)); if ((vCom.length && !todas.length) || (vSem.length && !sem.length)) return null;
  const varios = (l, n) => { const r = [], vistas = new Set(), s = mistura(l); for (const y of s) if (r.length < n && !vistas.has(misturaDe(y))) { r.push(y); vistas.add(misturaDe(y)); } for (const y of s) if (r.length < n && !r.includes(y)) r.push(y); return r; };
  let melhor = null;
  for (let t = 0; t < 24; t++) {
    const n = quantosPratos(vagas.length), nSem = vSem.length ? Math.max(1, Math.min(n - (vCom.length ? 1 : 0), quantosPratos(vSem.length))) : 0;
    const a = vCom.length ? varios(t < 12 && quer.length ? quer : todas, Math.max(1, n - nSem)) : [], b = nSem ? varios(sem, nSem) : [], de = new Map([...vCom.map((s, i) => [s, a[i % a.length].id]), ...vSem.map((s, i) => [s, b[i % b.length].id])]);
    const novo = slots.map((s) => (de.has(s) ? { ...s, id: de.get(s) } : s)), total = custoDaCompra(novo.map((s) => s.id), conta), cabe = !orcamento || total <= orcamento;
    if (cabe) return { slots: novo, cabe, total }; if (!melhor || total < melhor.total) melhor = { slots: novo, cabe, total };
  }
  return melhor;
}
/** O dia de cozinhar: { pratos: [{ id, potes, geladeira, freezer }], potes, min }. O que demora mais vem primeiro. `min` é aproximado: os pratos andam juntos no fogão. */
export function planoDoLote(slots, dia, gente = 1) {
  const p = new Map(); for (const s of slots) { if (!"aj".includes(s.ref) || s.feito) continue; const x = p.get(s.id) || { id: s.id, vezes: 0, geladeira: 0, freezer: 0 }; x.vezes++; x[dif(dia, s.data) > DIAS_NA_GELADEIRA ? "freezer" : "geladeira"] += gente; p.set(s.id, x); }
  const pratos = [...p.values()].map((x) => ({ ...x, potes: x.geladeira + x.freezer })).sort((a, b) => receitaDe(b.id).min - receitaDe(a.id).min || a.id.localeCompare(b.id)), m = pratos.map((x) => receitaDe(x.id).min);
  return { pratos, potes: pratos.reduce((t, x) => t + x.potes, 0), min: m.length ? Math.ceil((m[0] + m.slice(1).reduce((t, x) => t + x, 0) * 0.6) / 15) * 15 : 0 };
}
/** Os potes de amanhã que estão no freezer: passam hoje para a geladeira. */
export const paraDescongelar = (slots, dia, amanha) => (dif(dia, amanha) > DIAS_NA_GELADEIRA ? slots.filter((s) => s.data === amanha && "aj".includes(s.ref) && !s.feito) : []);
