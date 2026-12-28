/* ---------- Corpo e metas (contas puras; testes em tests/v395-treino.test.mjs) ----------
   Estimativas de uso geral. Fontes: Mifflin-St Jeor e Katch-McArdle (gasto em repouso); ISSN 2017 (proteína de 1,4 a 2,0 g por kg para quem treina; creatina de 3 a 5 g por dia);
   OMS 2020 (150 minutos por semana e força em 2 dias ou mais). Não é consulta: gestante, menor de 18, quem tem doença ou está abaixo do peso não recebe meta de emagrecer. */
import { APARELHOS } from "./trocas.js";
const num = (v, min, max) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : 0; };
const um = (v, l, padrao) => (l.includes(v) ? v : padrao);
const varios = (v, l) => (Array.isArray(v) ? [...new Set(v.filter((x) => l.includes(x)))] : []);
export const OBJETIVOS = [["perder", "Perder gordura"], ["ganhar", "Ganhar músculo"], ["manter", "Manter a saúde"]];
export const FOCOS = [["geral", "Corpo todo"], ["gluteo", "Glúteos"], ["pernas", "Pernas e glúteos"], ["cima", "Peito, costas e braços"]];
/** Só o ponto de partida: a pessoa toca em outro e pronto. */
export const focoSugerido = (sexo) => ({ f: "gluteo", m: "cima" }[sexo] || "geral");
export const DORES = [["joelho", "Joelho"], ["coluna", "Coluna"], ["ombro", "Ombro"], ["punho", "Punho"]];
export const EQUIPOS = [["halter", "Halteres"], ["elastico", "Elástico"], ["barra", "Barra fixa"], ["banco", "Banco"]];
export const CUIDADOS = [["gestante", "Estou grávida ou amamento"], ["doenca", "Tenho doença do coração, rim, diabetes ou pressão alta"], ["transtorno", "Já tive transtorno alimentar"]];
export const SUPLEMENTOS = [["whey", "Whey"], ["creatina", "Creatina"]];
/** Como é o dia fora do treino: muda quanto o corpo gasta. */
export const ROTINAS = [["sentado", "Mais sentado"], ["pe", "Em pé ou andando"], ["pesado", "Trabalho pesado"]];
const GASTO_ROTINA = { sentado: 0, pe: 0.12, pesado: 0.25 };
export const NIVEIS = [["novo", "Começando"], ["medio", "Treino há 6 meses"], ["forte", "Treino há 2 anos"], ["atleta", "Sou atleta"]];

export function limpaPerfil(p) {
  const o = p && typeof p === "object" ? p : {}, rotina = um(o.rotina, ROTINAS.map((x) => x[0]), o.ativo ? "pe" : "sentado");   // antes da v399 era só "ativo", sim ou não
  return {
    sexo: um(o.sexo, ["f", "m"], ""), idade: Math.round(num(o.idade, 12, 100)), altura: Math.round(num(o.altura, 120, 230)), peso: num(o.peso, 30, 300), gordura: num(o.gordura, 3, 65),
    objetivo: um(o.objetivo, OBJETIVOS.map((x) => x[0]), "manter"), rotina, ativo: rotina !== "sentado", cuidados: varios(o.cuidados, CUIDADOS.map((x) => x[0])),
    local: um(o.local, ["casa", "academia"], "casa"), nivel: um(o.nivel, NIVEIS.map((x) => x[0]), "novo"), dias: Math.min(6, Math.max(1, Math.round(Number(o.dias) || 3))), tempo: um(Number(o.tempo), [20, 40, 60], 40),
    foco: um(o.foco, FOCOS.map((x) => x[0]), "geral"), dores: varios(o.dores, DORES.map((x) => x[0])), equipos: varios(o.equipos, EQUIPOS.map((x) => x[0])), semAp: varios(o.semAp, APARELHOS), suplemento: um(o.suplemento, ["sim", "nao"], ""), usa: o.suplemento === "sim" ? varios(o.usa, SUPLEMENTOS.map((x) => x[0])) : [],
    kcalSua: Math.round(num(o.kcalSua, 800, 7000)), protSua: Math.round(num(o.protSua, 20, 400)),
    alvo: num(o.alvo, 30, 300), alvoDe: num(o.alvoDe, 30, 300), ajuste: Math.max(-300, Math.min(400, Math.round(Number(o.ajuste) || 0))), ajusteEm: /^\d{4}-\d{2}-\d{2}$/.test(o.ajusteEm || "") ? o.ajusteEm : "",
  };
}
export const perfilCompleto = (p) => Boolean(p && p.sexo && p.idade && p.altura && p.peso);
export const imc = (p) => (p.altura && p.peso ? Math.round((p.peso / (p.altura / 100) ** 2) * 10) / 10 : 0);
/** Por que o app não calcula emagrecimento nem carga alta para esta pessoa. "" = pode seguir. */
export function precisaDeProfissional(p) {
  if (p.idade && p.idade < 18) return "menor";
  const c = ["gestante", "transtorno", "doenca"].find((x) => p.cuidados.includes(x)); if (c) return c;   // com mais de um, vale o que pede mais cuidado
  if (imc(p) && imc(p) < 18.5) return "magro";
  return "";
}
const AVISOS = { menor: "Antes dos 18, o corpo ainda cresce: sem meta de calorias. Coma bem e treine leve, com um professor.", gestante: "Na gravidez e na amamentação, a meta vem do seu médico. Aqui ficam só as receitas.", doenca: "Com essa condição, fale com o seu médico antes de mudar a comida ou o treino. Aqui, só a meta de manter.",
  transtorno: "Sem meta de calorias, para cuidar de você. As receitas e o treino leve seguem à disposição.", magro: "Seu peso está abaixo do indicado para a altura. A meta aqui é manter ou ganhar, com um nutricionista." };
/** Abaixo disto o app não calcula emagrecimento: IMC 20, ou 22 a partir dos 60 anos. */
export const imcMinimo = (p) => (p.idade >= 60 ? 22 : 20);
const jaMagro = (p) => p.objetivo === "perder" && imc(p) > 0 && imc(p) < imcMinimo(p);
export const avisoDeSaude = (p) => AVISOS[precisaDeProfissional(p)] || (jaMagro(p) ? "Seu peso já está bom para a sua altura. Aqui a meta é manter." : "");
/** Meta do dia: { kcal, prot, agua, gasto, objetivo } ou null quando falta dado. kcal = 0 quando não é caso de contar calorias. */
export function metaDoDia(p) {
  const m = metaCalculada(p), l = limitesDaMeta(p, m); if (!l) return m;
  const kcal = p.kcalSua ? Math.min(l.kcal[1], Math.max(l.kcal[0], p.kcalSua)) : m.kcal, prot = p.protSua ? Math.min(l.prot[1], Math.max(l.prot[0], p.protSua)) : m.prot;
  return { ...m, kcal, prot, sua: Boolean(p.kcalSua || p.protSua) };
}
/** Até onde a pessoa pode mexer na meta com segurança: { kcal: [min, max], prot: [min, max] }. null = aqui quem define é um profissional. */
export function limitesDaMeta(p, m = metaCalculada(p)) {
  if (!m || (m.motivo && m.motivo !== "magro")) return null;
  const base = Math.min(p.peso, 27 * (p.altura / 100) ** 2), min = m.motivo === "magro" ? m.gasto : Math.min(m.kcal, Math.ceil(Math.max(m.repouso, p.sexo === "m" ? 1500 : 1200, jaMagro(p) ? m.gasto : m.gasto * 0.75) / 50) * 50);
  return { kcal: [min, Math.max(min, Math.round((m.gasto * 1.4) / 50) * 50)], prot: [Math.round((base * 0.8) / 5) * 5, Math.round((base * 2.5) / 5) * 5] };
}
/** A meta que o app calcula, sem o que a pessoa escolheu. */
export function metaCalculada(p) {
  if (!perfilCompleto(p)) return null;
  const motivo = precisaDeProfissional(p), semConta = ["menor", "gestante", "transtorno"].includes(motivo);
  const objetivo = motivo === "doenca" ? "manter" : (motivo === "magro" && p.objetivo === "perder") || jaMagro(p) ? "manter" : p.objetivo;
  const atleta = p.nivel === "atleta" && !motivo;
  const repouso = p.gordura ? 370 + 21.6 * p.peso * (1 - p.gordura / 100) : 10 * p.peso + 6.25 * p.altura - 5 * p.idade + (p.sexo === "m" ? 5 : -161);
  const gasto = repouso * ((p.dias >= 6 ? 1.6 : p.dias >= 4 ? 1.5 : p.dias >= 2 ? 1.4 : 1.3) + (GASTO_ROTINA[p.rotina] ?? (p.ativo ? 0.12 : 0)) + (atleta ? 0.15 : 0));
  const piso = Math.max(repouso, p.sexo === "m" ? 1500 : 1200);
  // `ajuste`: o que a revisão da semana mudou, com o aceite da pessoa. Nunca passa do piso seguro nem de um quarto acima do gasto.
  const mexe = (v) => (p.ajuste && !motivo ? Math.min(gasto * 1.25, Math.max(piso, v + p.ajuste)) : v);
  const kcal = semConta ? 0 : Math.round(mexe(objetivo === "perder" ? Math.max(piso, gasto - Math.min(500, gasto * 0.18)) : objetivo === "ganhar" ? gasto * 1.1 : gasto) / 50) * 50;
  // Com muito peso, a proteína conta sobre o peso de referência da altura, não sobre o total.
  const base = Math.min(p.peso, 27 * (p.altura / 100) ** 2), teto = p.idade >= 60 && !atleta ? 1.5 : 9, porKg = motivo === "doenca" || semConta ? 0 : Math.min(teto, atleta ? (objetivo === "manter" ? 1.7 : 2) : objetivo === "manter" ? (p.dias >= 2 ? 1.4 : p.idade >= 60 ? 1.2 : 1) : objetivo === "perder" ? 1.8 : 1.7);
  return { kcal, prot: porKg ? Math.round((base * porKg) / 5) * 5 : 0, agua: semConta || motivo === "doenca" ? 0 : Math.min(3.5, Math.round(p.peso * 0.35) / 10), gasto: Math.round(gasto / 50) * 50, repouso: Math.round(repouso), objetivo, motivo };
}
/** De onde vem o número da meta: { viver, mexer, objetivo, kcal, exame }. As três partes somam a meta. null quando não é caso de contar calorias. */
export function partesDaMeta(p) {
  const m = metaDoDia(p); if (!m?.kcal) return null;
  return { viver: m.repouso, mexer: m.gasto - m.repouso, objetivo: m.kcal - m.gasto, kcal: m.kcal, exame: Boolean(p.gordura) };
}
/** Usa (ou quer usar) este suplemento? Quem disse só "sim", antes de o app perguntar qual, conta como whey. Quem precisa de médico não recebe sugestão. */
export const usaSupl = (p, qual) => p.suplemento === "sim" && !["menor", "gestante", "doenca", "transtorno"].includes(precisaDeProfissional(p)) && (p.usa.length ? p.usa.includes(qual) : qual === "whey");
/** Suplemento só depois da comida: diz quando faz sentido e quando não. `comida` = proteína que a semana montada já dá por dia (0 = não sei). */
export function sobreSuplementos(p, comida = 0) {
  const m = metaDoDia(p); if (!m) return [];
  if (m.motivo && m.motivo !== "magro") return [{ nome: "Sem suplemento por aqui", texto: "No seu caso, quem indica é o médico ou o nutricionista." }];
  const falta = comida && m.prot ? m.prot - comida : 0;
  return [
    { nome: "Whey", texto: !comida ? "É só proteína em pó. Se a comida já bate a sua meta, não precisa." : falta <= 10 ? "Você já bate a proteína com a comida. Dá para economizar esse dinheiro." : `Faltam uns ${falta} g de proteína por dia. Uma dose tem perto de 20 a 25 g. Ovo, frango e soja fazem o mesmo.`, lanca: true },
    ...(p.dias >= 2 && p.objetivo !== "manter" ? [{ nome: "Creatina", texto: "De 3 a 5 g por dia, todo dia, ajuda na força de quem treina. Quem tem problema no rim não deve usar.", lanca: true }] : []),
    { nome: "O resto", texto: "Queimador e pré-treino não fazem falta. Sono, comida e treino resolvem mais." },
  ];
}

/* ---------- bioimpedância ---------- */
export const limpaMedida = (m) => ({ data: /^\d{4}-\d{2}-\d{2}$/.test(m?.data || "") ? m.data : "", peso: num(m?.peso, 30, 300), gordura: num(m?.gordura, 3, 65), musculo: num(m?.musculo, 10, 120), visceral: num(m?.visceral, 1, 60), agua: num(m?.agua, 10, 90) });
/** Lê o texto da foto da bioimpedância. Só devolve o que achou com o nome do lado; a pessoa confere antes de salvar. */
export function leBioimpedancia(texto) {
  const t = String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/(\d)\s*[.,]\s*(\d)/g, "$1.$2");
  const acha = (nomes, min, max, un = "") => { for (const n of nomes) { const r = new RegExp(`${n}[^\\d\\n]{0,28}(\\d{1,3}(?:\\.\\d{1,2})?)${un}`, "g"); let m; while ((m = r.exec(t))) { const v = num(m[1], min, max); if (v) return v; } } return 0; };
  return { peso: acha(["peso corporal", "peso atual", "\\bpeso\\b", "weight"], 30, 300), gordura: acha(["percentual de gordura", "gordura corporal(?: relativa)?", "\\bpgc\\b", "% ?gordura", "body fat", "\\bpbf\\b"], 3, 65, "\\s*(?!\\.?\\d|\\s*kg)"), musculo: acha(["massa muscular(?: esqueletica)?", "musculo esqueletico", "\\bmme\\b", "\\bsmm\\b"], 10, 120, "\\s*(?!\\.?\\d|\\s*%)"), visceral: acha(["gordura visceral", "nivel visceral", "visceral fat"], 1, 60), agua: acha(["agua corporal(?: total)?", "total body water"], 10, 90) };
}
/** Apagou a última medida (digitou errado): o peso e a gordura da conta voltam para a medida que sobrou, senão a meta seguia pelo número errado. */
export function semAMedida(p, antes, depois) {
  const u = antes[antes.length - 1], v = depois[depois.length - 1]; if (!u || depois.includes(u) || !v) return p;
  const g = (l) => [...l].reverse().find((m) => m.gordura)?.gordura || 0;
  return { ...p, ...(p.peso === u.peso ? { peso: v.peso } : {}), ...(u.gordura && p.gordura === u.gordura ? { gordura: g(depois) } : {}) };
}
/** Apaga o corpo, mas não o jeito de treinar: sem isto, quem treina na academia passava a ver trocas de casa. */
export const semCorpo = (p) => limpaPerfil(Object.fromEntries(["local", "objetivo", "nivel", "dias", "tempo", "foco", "equipos", "semAp"].map((k) => [k, p[k]])));
/** Do primeiro para o último: { peso, gordura, musculo } com o quanto mudou (null = não dá para comparar). */
export function mudouDesde(medidas) {
  const l = [...medidas].sort((a, b) => a.data.localeCompare(b.data)), dif = (k) => { const c = l.filter((x) => x[k] > 0); return c.length > 1 ? Math.round((c[c.length - 1][k] - c[0][k]) * 10) / 10 : null; };
  return { peso: dif("peso"), gordura: dif("gordura"), musculo: dif("musculo"), desde: l[0]?.data || "" };
}
