/* ---------- Vitórias da semana (contas puras; testes em tests/v395-treino.test.mjs) ----------
   A pessoa escolhe o que quer cumprir. Cumpriu tudo, o app sugere uma receita gostosa. Não é castigo nem prêmio por comer pouco: doce também cabe em semana comum. */
import { naSemana, inicioDaSemana } from "./treino.js";
import { receitasQueServem } from "./receitas.js";

export const METAS = { contas: "Contas em dia", anotar: "Anotar em 5 dias", guardar: "Guardar um dinheiro", comida: "Seguir as receitas", treino: "Fazer os treinos" };
export function limpaVitorias(o) {
  const metas = (Array.isArray(o?.metas) ? o.metas : []).filter((x) => METAS[x]);
  return { metas: [...new Set(metas)], sua: String(o?.sua || "").slice(0, 60), suaFeita: String(o?.suaFeita || ""), semanas: [...new Set((Array.isArray(o?.semanas) ? o.semanas : []).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)))].slice(-104), visto: String(o?.visto || "") };
}
/**
 * @param d { hoje, lancamentos, atrasadas, slots, feitos, treinosPorSemana }
 * @returns {{ itens: {id, nome, tem, de, ok}[], completa: boolean, semana: string }}
 */
export function vitoriasDaSemana(v, d) {
  const semana = inicioDaSemana(d.hoje), lanc = naSemana(d.lancamentos || [], d.hoje), pratos = naSemana(d.slots || [], d.hoje).filter((s) => s.ref !== "s"), itens = [];
  const poe = (id, nome, tem, de) => itens.push({ id, nome, tem: Math.min(tem, de), de, ok: de > 0 && tem >= de });
  for (const m of v.metas) {
    if (m === "contas") poe(m, METAS[m], d.atrasadas ? 0 : 1, 1);
    if (m === "anotar") poe(m, METAS[m], new Set(lanc.map((x) => x.data)).size, 5);
    if (m === "guardar") poe(m, METAS[m], lanc.some((x) => x.tipo === "Reserva" && x.forma !== "Retirada") ? 1 : 0, 1);
    if (m === "comida") poe(m, METAS[m], pratos.filter((s) => s.feito).length, Math.max(1, Math.ceil(pratos.length * 0.8)));
    if (m === "treino") poe(m, METAS[m], naSemana(d.feitos || [], d.hoje).length, Math.max(1, d.treinosPorSemana || 3));
  }
  if (v.sua) poe("sua", v.sua, v.suaFeita === semana ? 1 : 0, 1);
  // "Contas em dia" sozinha já nasce cumprida: a semana só fecha com mais de um dia de esforço.
  return { itens, semana, completa: itens.length > 0 && itens.every((x) => x.ok) && (itens.some((x) => x.id !== "contas") || new Date(d.hoje + "T12:00:00").getDay() === 0) };
}
/**
 * O dia de hoje: só o que cabia hoje. "Contas em dia" acompanha, mas sozinha não fecha o dia.
 * @param d { hoje, lancamentos, atrasadas, slots, feitos, treinoHoje }
 */
export function vitoriaDoDia(d) {
  const lanc = (d.lancamentos || []).some((x) => x.data === d.hoje), pratos = (d.slots || []).filter((s) => s.data === d.hoje && s.ref !== "s"), treinou = (d.feitos || []).some((f) => f.data === d.hoje);
  const itens = [{ id: "anotar", nome: "Anotar o dia", ok: lanc }, ...(pratos.length ? [{ id: "comida", nome: "Receitas", ok: pratos.every((s) => s.feito) }] : []), ...(d.treinoHoje || treinou ? [{ id: "treino", nome: "Treino", ok: treinou }] : []), { id: "contas", nome: "Contas em dia", ok: !d.atrasadas }];
  return { itens, completo: itens.length > 2 && itens.every((x) => x.ok) };
}
/** Semanas seguidas cumpridas, contando a atual se já fechou. */
export function seguidas(semanas, hojeISO) {
  const s = new Set(semanas), anda = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return inicioDaSemana(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`); };
  let k = inicioDaSemana(hojeISO), n = 0; if (!s.has(k)) k = anda(k, -7); while (s.has(k)) { n++; k = anda(k, -7); } return n;
}
/** A receita da comemoração: muda toda semana e respeita o que a pessoa não come. */
export function receitaDoMerito(semana, opcoes = {}) { const todas = receitasQueServem({ ...opcoes, tempo: 0, ref: "s" }), doces = todas.filter((r) => !/^Maçã/.test(r.nome)), l = doces.length ? doces : todas; return l.length ? l[Math.floor(Date.parse(semana) / 6048e5) % l.length] : null; }
