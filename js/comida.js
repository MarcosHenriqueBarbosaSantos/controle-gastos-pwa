/* ---------- O dia de comer (contas puras; testes em tests/v398.test.mjs) ----------
   O que a pessoa comeu, quanto ainda cabe na meta e a água. Valores aproximados, por porção caseira. Passar da meta não é erro: o app não dá bronca. */
/** [id, nome, porção, desenho, kcal, proteína em g, o que tem (para quem evita)] */
export const COMIDAS = [
  ["cafe", "Café com açúcar", "1 xícara", "☕", 40, 0, []],
  ["cafeleite", "Café com leite", "1 xícara", "🥛", 80, 4, ["leite"]],
  ["pao", "Pão com manteiga", "1 pão francês", "🥖", 220, 5, ["gluten", "leite"]],
  ["queijo", "Pão com queijo", "1 pão francês", "🧀", 280, 12, ["gluten", "leite"]],
  ["tapioca", "Tapioca", "1 média", "🫓", 170, 0, []],
  ["cuscuz", "Cuscuz", "1 pedaço", "🌽", 170, 4, []],
  ["ovo", "Ovos", "2 ovos", "🍳", 160, 12, ["ovo"]],
  ["banana", "Banana", "1 unidade", "🍌", 90, 1, []],
  ["maca", "Maçã", "1 unidade", "🍎", 80, 0, []],
  ["iogurte", "Iogurte", "1 potinho", "🥣", 120, 6, ["leite"]],
  ["castanha", "Castanhas ou amendoim", "1 punhado", "🥜", 170, 6, []],
  ["whey", "Whey", "1 dose", "🥤", 120, 24, ["leite"]],
  ["arrozfeijao", "Arroz e feijão", "1 prato", "🍛", 330, 11, []],
  ["frango", "Frango grelhado", "1 filé", "🍗", 200, 36, ["frango"]],
  ["carne", "Bife", "1 médio", "🥩", 240, 32, ["boi"]],
  ["peixe", "Peixe", "1 filé", "🐟", 170, 28, ["peixe"]],
  ["salada", "Salada", "1 prato", "🥗", 50, 2, []],
  ["macarrao", "Macarrão com molho", "1 prato", "🍝", 380, 12, ["gluten", "ovo"]],
  ["lanche", "Hambúrguer", "1 simples", "🍔", 450, 24, ["gluten", "boi", "leite"]],
  ["pizza", "Pizza", "1 fatia", "🍕", 280, 12, ["gluten", "leite"]],
  ["salgado", "Salgado", "1 unidade", "🥟", 290, 9, ["gluten", "frango"]],
  ["marmita", "Marmita", "1 média", "🍱", 650, 35, ["boi", "frango"]],
  ["refri", "Refrigerante", "1 lata", "🧃", 140, 0, []],
  ["suco", "Suco", "1 copo", "🍹", 120, 1, []],
  ["cerveja", "Cerveja", "1 lata", "🍺", 150, 1, ["gluten"]],
  ["doce", "Chocolate", "1 barrinha", "🍫", 140, 2, ["leite"]],
  ["sorvete", "Sorvete", "1 bola", "🍨", 130, 2, ["leite"]],
  ["bolo", "Bolo", "1 fatia", "🍰", 240, 4, ["gluten", "ovo"]],
].map(([id, nome, porcao, des, kcal, prot, tem]) => ({ id, nome, porcao, des, kcal, prot, tem }));

/** O que gasta além do dia comum. [id, nome, desenho, intensidade (MET, do Compêndio de Atividades Físicas)] */
export const ATIVIDADES = [["andar", "Caminhada", "🚶", 3.5], ["correr", "Corrida", "🏃", 8], ["bike", "Bicicleta", "🚲", 6], ["bola", "Futebol", "⚽", 7], ["danca", "Dança", "💃", 5], ["nadar", "Natação", "🏊", 6], ["casa", "Faxina", "🧹", 3.3], ["passeio", "Passeio na rua", "🛍️", 2.8], ["peso", "Mudança ou obra", "📦", 5.5]].map(([id, nome, des, met]) => ({ id, nome, des, met }));
/** Só o que passa do gasto de ficar parado, porque esse já está na meta. */
export const kcalDaAtividade = (met, min, peso) => Math.round(((met - 1) * peso * min) / 600) * 10;
/** Quanto a meta de hoje sobe. Quem quer perder gordura come de volta só a metade: a conta de exercício costuma sair maior do que é. */
export const extraDoDia = (mexeu, data, objetivo = "manter") => Math.min(1000, Math.round((mexeu.filter((x) => x.data === data).reduce((t, x) => t + x.kcal, 0) * (objetivo === "perder" ? 0.5 : 1)) / 10) * 10);

export const COPO = 0.25, MAX_COPOS = 40;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const num = (v, max) => { const n = Math.round(Number(String(v ?? "").replace(",", "."))); return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0; };
/** Digitou "350" ou "1.200": número inteiro. Vazio ou texto = 0. */
export const lerKcal = (t) => num(String(t || "").replace(/\.(?=\d{3}\b)/g, ""), 5000);
/** `prato` liga a anotação à receita da semana: marcar e desmarcar mexem na mesma linha. */
export function limpaDia(o) {
  const comeu = (Array.isArray(o?.comeu) ? o.comeu : []).filter((x) => x && DATA.test(x.data || "") && x.nome && x.id)
    .map((x) => ({ id: String(x.id).slice(0, 60), data: x.data, nome: String(x.nome).slice(0, 60), des: String(x.des || "🍽️").slice(0, 8), kcal: num(x.kcal, 5000), prot: num(x.prot, 400), ...(x.prato ? { prato: String(x.prato).slice(0, 60) } : {}) }));
  const dias = [...new Set(comeu.map((x) => x.data))].sort().slice(-60);
  const agua = Object.fromEntries(Object.entries(o?.agua && typeof o.agua === "object" ? o.agua : {}).filter(([d, n]) => DATA.test(d) && Number(n) > 0).sort().slice(-60).map(([d, n]) => [d, num(n, MAX_COPOS)]));
  const tomou = (Array.isArray(o?.tomou) ? o.tomou : []).filter((d) => DATA.test(d)); // os dias em que tomou a creatina
  const mexeu = (Array.isArray(o?.mexeu) ? o.mexeu : []).filter((x) => x && DATA.test(x.data || "") && x.id && x.nome).map((x) => ({ id: String(x.id).slice(0, 60), data: x.data, nome: String(x.nome).slice(0, 40), des: String(x.des || "🏃").slice(0, 8), min: num(x.min, 600), kcal: num(x.kcal, 3000) })).slice(-200);
  return { comeu: comeu.filter((x) => dias.includes(x.data)), mexeu, agua, tomou: [...new Set(tomou)].sort().slice(-60) };
}
export const chaveDoPrato = (s) => `${s.data}|${s.ref}|${s.id}`;
/** Tudo o que foi comido no dia: o anotado e as receitas feitas em outro aparelho (feitas na semana, mas sem anotação aqui). */
export function comidoNoDia(comeu, pratos, data) {
  const l = comeu.filter((x) => x.data === data), ja = new Set(l.map((x) => x.prato).filter(Boolean));
  return [...l, ...pratos.filter((s) => s.feito && s.data === data && !ja.has(chaveDoPrato(s))).map((s) => ({ id: "", data, nome: s.nome, des: s.des, kcal: s.kcal, prot: s.prot, prato: chaveDoPrato(s) }))];
}
/** @param meta { kcal, prot, agua } ou null. Sem kcal na meta, não há conta de calorias: quem cuida disso é um profissional. */
export function resumoDoDia(lista, meta, copos = 0, extra = 0) {
  const kcal = lista.reduce((t, x) => t + x.kcal, 0), prot = lista.reduce((t, x) => t + x.prot, 0), conta = Boolean(meta?.kcal);
  const alvo = conta ? meta.kcal + extra : 0, alvoP = conta ? meta.prot || 0 : 0, alvoC = meta?.agua ? Math.ceil(Math.round((meta.agua / COPO) * 100) / 100) : 0;
  return { conta, extra: conta ? extra : 0, kcal, prot, alvo, alvoP, falta: Math.max(0, alvo - kcal), faltaP: Math.max(0, alvoP - prot), pct: alvo ? Math.min(100, Math.round((kcal / alvo) * 100)) : 0, pctP: alvoP ? Math.min(100, Math.round((prot / alvoP) * 100)) : 0, copos, alvoC, semNumero: lista.filter((x) => !x.kcal).length };
}
/** O que a pessoa anotou por conta própria no último dia com comida, até 7 dias atrás: serve para repetir em um toque. */
export function ultimoDia(comeu, hoje) {
  const min = new Date(Date.parse(hoje + "T12:00:00Z") - 7 * 864e5).toISOString().slice(0, 10), l = comeu.filter((x) => !x.prato && x.data < hoje && x.data >= min), d = l.map((x) => x.data).sort().pop();
  return d ? l.filter((x) => x.data === d) : [];
}
/** Três ideias do que ainda cabe. Falta proteína: ela vem primeiro. Bebida, doce e fritura não são sugeridos, mas podem ser anotados. */
const FORA = new Set(["cafe", "refri", "cerveja", "doce", "sorvete", "bolo", "lanche", "pizza", "salgado", "suco", "whey", "marmita"]);
export function oQueCabe(r, evitar = []) {
  if (!r.conta || r.falta < 80) return [];
  const l = COMIDAS.filter((c) => !FORA.has(c.id) && c.kcal <= r.falta && !c.tem.some((t) => evitar.includes(t)));
  return l.map((c) => ({ c, p: r.faltaP > 10 ? c.prot / c.kcal : Math.min(c.kcal, 400) / 400 })).sort((a, b) => b.p - a.p).slice(0, 3).map((x) => x.c);
}
