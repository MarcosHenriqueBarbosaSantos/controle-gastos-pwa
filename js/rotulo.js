/* Rótulo: lê a tabela nutricional da foto e diz se cabe hoje. Contas puras. */
const num = (v, max) => { const n = Number(String(v ?? "").replace(",", ".")); return n > 0 && n <= max ? Math.round(n * 10) / 10 : 0; };
const CAMPOS = [["kcal", /valor energ|energia|calorias/, 1200], ["acucar", /acucares adicionados/, 200], ["carb", /carboidrato/, 200], ["prot", /protein/, 150], ["sat", /gorduras? saturada/, 100], ["gord", /gorduras? tota/, 150], ["sodio", /sodio/, 9000]];
const VAZIO = { porcao: 0, liquido: false, kcal: 0, prot: 0, carb: 0, acucar: null, gord: 0, sat: null, sodio: null };
/** O que a foto diz: { porcao (g ou ml), liquido, kcal, prot, carb, acucar, gord, sat, sodio } por porção. null = não achei esse número; 0 no açúcar, na gordura ruim e no sódio quer dizer zero mesmo. */
export function leRotulo(texto) {
  const t = String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/(\d)\s*[.,]\s*(\d)/g, "$1.$2"), r = { ...VAZIO }, linhas = t.split("\n");
  const por = /porcao[^\n]{0,24}?(\d+(?:\.\d+)?)\s*(g|ml)\b/.exec(t.replace(/porcoes por embalagem[^\n]*/g, "")); if (por) { r.porcao = num(por[1], 1000); r.liquido = por[2] === "ml"; }
  // Rótulo novo: a primeira coluna é de 100 g ou 100 ml, e a segunda, da porção.
  const cem = linhas.some((l) => /^\W*100\s*(g|ml)\b.*\d+\s*(g|ml)\b/.test(l) || (/\b100\s*(g|ml)\b/.test(l) && /%\s*vd/.test(l)));
  for (const l of linhas) for (const [k, re, max] of CAMPOS) {
    const m = re.exec(l); if (!m) continue; let resto = l.slice(m.index + m[0].length).replace(/\((?:g|mg|kcal|kj)\)/g, " ").replace(/\d+(?:\.\d+)?\s*(?:%|kj)/g, " ").replace(/\*+/g, " "); if (k === "kcal") { const c = /(\d+(?:\.\d+)?)\s*kcal/.exec(resto); if (c && !cem) resto = c[1]; }
    const ns = [...resto.matchAll(/\d+(?:\.\d+)?/g)].map((x) => Number(x[0])), v = ns[cem && ns.length > 1 ? 1 : 0]; if (v === undefined || v > max) break;
    if (!r[k]) r[k] = Math.round(v * 10) / 10; break;
  }
  return r;
}
/** As calorias batem com o resto? Se não batem, algum número foi lido errado. true também quando não dá para saber. */
export const contaBate = (r) => { if (!r.kcal || !(r.carb || r.gord)) return true; const c = r.carb * 4 + r.prot * 4 + r.gord * 9; return Math.abs(c - r.kcal) <= Math.max(25, r.kcal * 0.3); };
/** O que é muito, pelo limite da lupa da Anvisa, por 100 g ou 100 ml (líquido é a metade). */
export function altoEm(r) {
  if (!r.porcao) return []; const f = 100 / r.porcao, m = r.liquido ? 0.5 : 1;
  return [["açúcar", r.acucar, 15], ["gordura saturada", r.sat, 6], ["sódio", r.sodio, 600]].filter(([, v, lim]) => v !== null && v * f >= lim * m).map(([n]) => n);
}
/** Dá boa proteína quando pelo menos um quinto das calorias vem dela. */
export const boaProteina = (r) => r.kcal > 0 && r.prot >= 5 && (r.prot * 4) / r.kcal >= 0.2;
const junta = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
/**
 * Entra na alimentação de hoje? `falta` = kcal que ainda cabem, ou null quando não há meta de calorias.
 * nivel: "cabe" | "pouco" (cabe, mas é alto em algo) | "sai" | "semmeta".
 */
export function cabeHojeORotulo(r, q, falta) {
  const kcal = Math.round(r.kcal * q), prot = Math.round(r.prot * q), altos = altoEm(r), alto = altos.length ? `É alto em ${junta(altos)}. Deixe para de vez em quando.` : "";
  if (falta === null) return { nivel: altos.length ? "pouco" : "semmeta", kcal, prot, titulo: altos.length ? "Coma pouco" : "Sem excesso no rótulo", frase: alto || "Não passa do limite de açúcar, gordura saturada e sódio que li." };
  const passa = kcal - falta;
  if (passa > Math.max(20, falta * 0.05)) { const cabem = [2, 1, 0.5].find((x) => x < q && r.kcal * x <= falta); return { nivel: "sai", kcal, prot, titulo: "Sai da sua dieta hoje", frase: `Passa ${passa.toLocaleString("pt-BR")} kcal da meta.${cabem ? ` ${cabem === 0.5 ? "Meia porção cabe" : cabem === 1 ? "Uma porção cabe" : "Duas porções cabem"}.` : ""}` }; }
  if (altos.length) return { nivel: "pouco", kcal, prot, titulo: "Cabe, mas coma pouco", frase: alto };
  return { nivel: "cabe", kcal, prot, titulo: "Cabe na sua dieta", frase: boaProteina(r) ? "E ajuda na proteína do dia." : `Depois dele, ainda cabem ${Math.max(0, falta - kcal).toLocaleString("pt-BR")} kcal hoje.` };
}
