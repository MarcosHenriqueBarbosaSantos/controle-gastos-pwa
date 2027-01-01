// Mercado com preço e comparação (fase 1): só os preços que a própria pessoa informou ou pagou.
// Tudo aqui é conta pura (sem tela, sem relógio, sem rede): a tela de js/app.js só monta o texto.
//
// Como os dados ficam (S.prefs.mercadoPrecos, sincronizado como as outras preferências):
//   { v: 1, mercados: [{ id, nome }], atual: "id do mercado escolhido" ou "",
//     itens: { "<nome normalizado>": { n: "Nome como foi digitado", r: [[data, preço, mercado, unidade, fonte?], ...] } } }
//   - preço é o valor de UMA unidade (um quilo, um litro ou uma peça), em reais;
//   - mercado é o id do mercado ("" = sem mercado escolhido); o id vem do nome (mesmo nome, mesmo id), então não precisa de sorteio;
//   - unidade é "", "un", "kg" ou "L" (só se compara preço da mesma unidade);
//   - fonte só aparece como "e" (externa). Hoje nada grava "e": a estrutura já está pronta para preços de fora
//     (outra fonte, outra rodada), que ficam separados e nunca se passam por "preço informado".
// Dinheiro é sempre calculado em centavos inteiros, para a lista, a comparação e o gasto lançado darem o mesmo número.

import { VALOR_MAX } from "./calc.js";
import { arrumaNumeros } from "./voz.js";

export const UNIDADES = ["", "un", "kg", "L"];
export const FONTES = ["propria", "externa"];
export const MAX_MERCADOS = 12;
export const MAX_ITENS_NO_HISTORICO = 300;
export const MAX_REGISTROS_POR_ITEM = 16;
export const QTD_MAX = 99;

/* ---------- dinheiro em centavos ---------- */
/** Reais para centavos inteiros, sem o erro de 1,005 * 100. */
export const centavos = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Number((n * 100).toPrecision(15))) : 0; };
export const reais = (c) => c / 100;
export const arredonda = (v) => reais(centavos(v));
/** Mesma regra do app todo (round2 em js/calc.js): 1,005 vira 1,01 aqui, na lista, na confirmação e no Lançar. */
/** O total (em reais) passa do maior valor que o Lançar aceita? */
export const totalAbsurdo = (total) => centavos(total) > centavos(VALOR_MAX);

/** Um número escrito como a pessoa digita: "1.234,56", "1234.5", "7". Duas vírgulas ou dois pontos fora de lugar ("1,2,3", "1.2.3") não valem. NaN se não vale. */
export function numeroEstrito(texto) {
  const s = String(texto ?? "").replace(/R\$|\s/g, "");
  if (!s || !/^\d[\d.,]*$/.test(s)) return NaN;
  const vir = (s.match(/,/g) || []).length, pon = (s.match(/\./g) || []).length;
  const milhar = (t, sep) => new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`).test(t);   // 1.234.567 ou 1,234,567
  if (vir && pon) {   // o último separador é o decimal; o outro só pode separar milhar e só aparece uma vez antes dele
    const dec = s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : ".", mil = dec === "," ? "." : ",", [inteiro, frac, ...sobra] = s.split(dec);
    if (sobra.length || !/^\d+$/.test(frac) || !milhar(inteiro, mil)) return NaN;
    return Number(inteiro.split(mil).join("") + "." + frac);
  }
  if (vir > 1) return milhar(s, ",") ? Number(s.replace(/,/g, "")) : NaN;
  if (pon > 1) return milhar(s, ".") ? Number(s.replace(/\./g, "")) : NaN;
  if (vir) return /^\d+,\d+$/.test(s) ? Number(s.replace(",", ".")) : NaN;
  if (pon) return /^\d{1,3}\.\d{3}$/.test(s) ? Number(s.replace(".", "")) : /^\d+\.\d+$/.test(s) ? Number(s) : NaN;   // "1.200" é mil e duzentos; "12.5" é doze e meio
  return Number(s);
}
/**
 * O preço que a pessoa digitou. `avalia` (opcional) faz a conta "12+8,50" ou "45x2".
 * { vazio: true } (campo em branco) | { erro: "invalido" | "pequeno" | "grande" } | { valor } em reais com 2 casas.
 * Menos de R$ 0,01 não é preço (arredondaria para zero).
 */
export function lePreco(texto, avalia = null) {
  const cru = String(texto ?? "").trim();
  if (!cru) return { vazio: true };
  let v = typeof avalia === "function" ? avalia(cru) : null;
  if (!(typeof v === "number" && Number.isFinite(v))) v = numeroEstrito(cru);
  if (!Number.isFinite(v) || v <= 0) return { erro: "invalido" };
  const c = centavos(v);
  if (c < 1) return { erro: "pequeno" };
  if (c > centavos(VALOR_MAX)) return { erro: "grande" };
  return { valor: reais(c) };
}

/* ---------- nomes ---------- */
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "");
// Palavras que terminam em "s" mas não são plural (ou que não mudam): ficam como estão.
const NAO_PLURAL = new Set(["mais", "pais", "gas", "cais", "lapis", "tenis", "onibus", "bonus", "lotus", "virus", "campus", "status", "atlas", "menos", "ananas", "cuscus", "tonus", "ois", "pires"]);
/** Uma palavra no singular, do jeito mais simples: tomates → tomate, limões → limao, pães → pao, papéis → papel. */
function singular(p) {
  if (p.length <= 3 || /^\d/.test(p) || NAO_PLURAL.has(p)) return p;
  if (p.endsWith("oes") || p.endsWith("aes")) return p.slice(0, -3) + "ao";
  if (p.length >= 6 && (p.endsWith("ais") || p.endsWith("eis"))) return p.slice(0, -2) + "l";
  if (p.length >= 5 && p.endsWith("ens")) return p.slice(0, -3) + "em";
  if (p.length >= 5 && (p.endsWith("res") || p.endsWith("zes"))) return p.slice(0, -2);
  if (p.endsWith("ss")) return p;
  return p.endsWith("s") ? p.slice(0, -1) : p;
}
/** O nome do item como chave: minúsculas, sem acento, sem pontuação, plural simples. "Açaís", "acai" e " ACAI " dão a mesma chave. */
export function normalizaNome(nome) {
  const t = semAcento(nome).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return t ? t.split(" ").map(singular).join(" ").slice(0, 40).trim() : "";
}
const PEQUENAS = new Set(["de", "da", "do", "das", "dos", "e"]);
/** O nome do mercado para mostrar: espaços arrumados e cada palavra com inicial maiúscula ("pão de açúcar" → "Pão de Açúcar"). */
export function nomeDoMercado(nome) {
  const t = String(nome ?? "").replace(/\s+/g, " ").trim().slice(0, 30).trim();
  return t.split(" ").map((w, i) => (i > 0 && PEQUENAS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}
/** O código do mercado, só pelo nome: "Mercado do Zé", "mercado do ze" e "MERCADO  DO ZE" são o mesmo. */
export function idDoMercado(nome) {
  return semAcento(nome).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/g, "");
}

/* ---------- unidade e quantidade ---------- */
export const unidadeValida = (u) => (UNIDADES.includes(u) ? u : "");
/** Quantidade que a lista aceita: inteira de 1 a 99; em quilo, de meio em meio quilo (0,5 a 99). */
export function qtdValida(q, un = "") {
  const n = Number(q);
  if (un === "kg") { if (!(n > 0)) return 1; return Math.min(QTD_MAX, Math.max(0.5, Math.round(n * 2) / 2)); }
  if (!(n > 0)) return 1;
  return Math.min(QTD_MAX, Math.max(1, Math.round(n)));
}
export const passoDaQtd = (un) => (un === "kg" ? 0.5 : 1);
/** Mais um (delta 1) ou menos um (delta -1): nunca passa de 99 nem fica abaixo do mínimo. */
export function mudaQtd(q, un, delta) {
  const base = qtdValida(q, un), passo = passoDaQtd(un), minimo = un === "kg" ? 0.5 : 1;
  return qtdValida(Math.max(minimo, base + (delta >= 0 ? passo : -passo)), un);
}
/** "1", "0,5", "12" */
export const textoDaQtd = (q) => String(Number(q)).replace(".", ",");

/* ---------- vários itens de uma vez ---------- */
export const MAX_LETRAS_DO_ITEM = 40;
export const MAX_LETRAS_DO_CAMPO = 400;
export const MAX_ITENS_NA_LISTA = 300;
/**
 * "arroz, feijão; leite e ovos" (ou um por linha) → { nomes, cortados, repetidos }.
 * Separa por vírgula, ponto e vírgula, quebra de linha e " e ". Tira palavras de comando do começo ("preciso de", "comprar"),
 * vazios e repetidos. Cada nome fica com até 40 letras; `cortados` diz quantos tinham mais que isso (para a tela avisar).
 */
export function separaItens(texto) {
  const vistos = new Set(), nomes = []; let cortados = 0, repetidos = 0;
  for (let nome of String(texto || "").split(/[,;\n]|\s+e\s+/i)) {
    nome = nome.trim().replace(/^(preciso de|precisamos de|comprar|compra|põe|poe|põem|coloca|adiciona|adicionar|anota|anotar|quero)\s+/i, "").replace(/^(o|a|os|as|um|uma)\s+/i, "").replace(/[.!?]+$/, "").trim();
    if (!nome) continue;
    const corte = nome.length > MAX_LETRAS_DO_ITEM; if (corte) nome = nome.slice(0, MAX_LETRAS_DO_ITEM).trim();
    const k = normalizaNome(nome) || nome.toLowerCase();
    if (vistos.has(k)) { repetidos++; continue; }
    vistos.add(k); nomes.push(nome); if (corte) cortados++;
  }
  return { nomes, cortados, repetidos };
}
/** A frase que avisa o que a lista não guardou inteiro (ou "" se nada foi cortado). */
export function avisoDeCorte({ cortados = 0, excedentes = 0 } = {}) {
  const p = [];
  if (cortados) p.push(`${cortados === 1 ? "1 nome tinha" : `${cortados} nomes tinham`} mais de ${MAX_LETRAS_DO_ITEM} letras e ${cortados === 1 ? "foi cortado" : "foram cortados"}`);
  if (excedentes) p.push(`${excedentes === 1 ? "1 item ficou de fora" : `${excedentes} itens ficaram de fora`}: a lista cabe ${MAX_ITENS_NA_LISTA}`);
  return p.length ? p.join("; ") + "." : "";
}
/**
 * O gasto que está sendo lançado veio da compra do mercado? Pela origem (a tela de confirmar abriu o Lançar), não pelo texto:
 * mudar o nome ou o valor não corta o laço. Só despesa conta (uma receita lançada por cima não esvazia a lista).
 */
export const compraDoLancamento = (finalizando, lancado) => (finalizando && (lancado?.tipo ?? "Despesa") === "Despesa" ? finalizando : null);

/* ---------- dados guardados ---------- */
export const dadosVazios = () => ({ v: 1, mercados: [], atual: "", itens: {} });
const ehData = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const ordenaPorData = (rs) => rs.map((r, i) => [r, i]).sort((a, b) => (a[0][0] < b[0][0] ? -1 : a[0][0] > b[0][0] ? 1 : a[1] - b[1])).map((x) => x[0]);
/** Aceita qualquer coisa que veio das preferências e devolve dados sempre bem formados (sem mudar o original). */
export function limpaDados(d) {
  const out = dadosVazios();
  if (!d || typeof d !== "object") return out;
  const vistos = new Set();
  for (const m of Array.isArray(d.mercados) ? d.mercados : []) {
    const nome = nomeDoMercado(m?.nome), id = idDoMercado(m?.id || nome);
    if (!nome || !id || vistos.has(id) || out.mercados.length >= MAX_MERCADOS) continue;
    vistos.add(id); out.mercados.push({ id, nome });
  }
  out.atual = vistos.has(d.atual) ? d.atual : "";
  const itens = d.itens && typeof d.itens === "object" ? d.itens : {};
  for (const [k, it] of Object.entries(itens)) {
    if (!k || !it || !Array.isArray(it.r)) continue;
    const r = it.r.filter((x) => Array.isArray(x) && ehData(x[0]) && Number(x[1]) > 0 && Number(x[1]) < 1e7)
      .map((x) => { const reg = [x[0], arredonda(x[1]), typeof x[2] === "string" ? x[2] : "", unidadeValida(x[3] || "")]; if (x[4] === "e") reg.push("e"); return reg; });
    if (r.length) out.itens[k] = { n: String(it.n || k).slice(0, 40), r: ordenaPorData(r).slice(-MAX_REGISTROS_POR_ITEM) };
  }
  return out;
}

/** Cadastra um mercado (ou acha o que já existe com o mesmo nome). Devolve { dados, id, novo } ou { erro }. */
export function adicionaMercado(dados, nome) {
  const d = limpaDados(dados), nomeOk = nomeDoMercado(nome), id = idDoMercado(nomeOk);
  if (!id) return { erro: "vazio", dados: d };
  const ja = d.mercados.find((m) => m.id === id);
  if (ja) return { dados: d, id, novo: false };
  if (d.mercados.length >= MAX_MERCADOS) return { erro: "limite", dados: d };
  return { dados: { ...d, mercados: [...d.mercados, { id, nome: nomeOk }] }, id, novo: true };
}
/** Escolhe o mercado de agora. Um código que não existe vira "sem mercado". */
export function escolheMercado(dados, id) {
  const d = limpaDados(dados);
  return { ...d, atual: d.mercados.some((m) => m.id === id) ? id : "" };
}
export const nomeDoMercadoPorId = (dados, id) => (dados?.mercados || []).find((m) => m.id === id)?.nome || "";

/**
 * Guarda um preço pago ou informado. Mesmo item, mercado, unidade e dia: o último valor digitado vale.
 * Preço zero, negativo ou data ruim: nada muda (devolve os mesmos dados). Não altera o objeto de entrada.
 */
export function registraPreco(dados, { nome, mercadoId = "", preco, data, unidade = "", fonte = "propria" }) {
  const chave = normalizaNome(nome), p = arredonda(preco);
  if (!chave || !(p > 0) || p >= 1e7 || !ehData(data)) return dados;
  const d = limpaDados(dados), antigo = d.itens[chave], un = unidadeValida(unidade), ext = fonte === "externa";
  const reg = [data, p, String(mercadoId || ""), un]; if (ext) reg.push("e");
  let r = [...(antigo?.r || [])];
  const i = r.findIndex((x) => x[0] === data && x[2] === reg[2] && x[3] === un && (x[4] === "e") === ext);
  if (i >= 0) r[i] = reg; else r.push(reg);
  r = ordenaPorData(r);
  while (r.length > MAX_REGISTROS_POR_ITEM) {
    // tira o mais velho de um mercado que tem mais de um registro; só se cada mercado tem um, tira o mais velho de todos
    const cont = new Map(); r.forEach((x) => { const g = `${x[2]}|${x[3]}|${x[4] || ""}`; cont.set(g, (cont.get(g) || 0) + 1); });
    const j = r.findIndex((x) => cont.get(`${x[2]}|${x[3]}|${x[4] || ""}`) > 1);
    r.splice(j >= 0 ? j : 0, 1);
  }
  const itens = { ...d.itens }; delete itens[chave]; itens[chave] = { n: antigo?.n || String(nome).trim().slice(0, 40), r };
  const ks = Object.keys(itens); for (const k of ks.slice(0, Math.max(0, ks.length - MAX_ITENS_NO_HISTORICO))) delete itens[k];
  return { ...d, itens };
}

/* ---------- a base de consulta ---------- */
/**
 * Junta o histórico novo com o antigo do app (historicoPrecos e precosMercado, que não sabiam o mercado).
 * O antigo só entra para o item que ainda não tem nada no histórico novo, como preço de "sem mercado".
 * Devolve { itens: Map(chave → { nome, r: [{ d, p, m, u, e }] }), mercados: Map(id → nome) }.
 */
export function montaBase(dados, legado = {}) {
  const d = limpaDados(dados), itens = new Map(), mercados = new Map(d.mercados.map((m) => [m.id, m.nome]));
  for (const [k, it] of Object.entries(d.itens)) itens.set(k, { nome: it.n, r: it.r.map(([dt, p, m, u, f]) => ({ d: dt, p, m, u, e: f === "e" })) });
  const velho = new Map();
  const poe = (k, d0, p) => {
    const chave = normalizaNome(k); if (!chave || itens.has(chave) || !(Number(p) > 0)) return;
    if (!velho.has(chave)) velho.set(chave, { nome: String(k).slice(0, 40), r: [] });
    velho.get(chave).r.push({ d: ehData(d0) ? d0 : "", p: arredonda(p), m: "", u: "", e: false });
  };
  for (const [k, l] of Object.entries(legado?.historicoPrecos || {})) if (Array.isArray(l)) for (const x of l) if (Array.isArray(x)) poe(k, x[0], x[1]);
  for (const [k, p] of Object.entries(legado?.precosMercado || {})) { const c = normalizaNome(k); if (c && !velho.has(c)) poe(k, "", p); }
  for (const [c, v] of velho) { v.r.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); itens.set(c, v); }
  return { itens, mercados };
}
/** A unidade que a pessoa mais usou por último nesse item (para a sugestão achar o preço certo). */
export function unidadeUsual(base, nome) {
  const it = base?.itens?.get(normalizaNome(nome)); if (!it) return "";
  const r = it.r.filter((x) => !x.e); return r.length ? r[r.length - 1].u : "";
}
function registrosDe(base, nome, unidade, incluiExterna = false) {
  const it = base?.itens?.get(normalizaNome(nome)); if (!it) return [];
  return it.r.filter((x) => (x.u || "") === (unidade || "") && (incluiExterna || !x.e));
}
/** O último registro de cada mercado (o mais novo; no mesmo dia, o digitado por último). */
function ultimoPorMercado(rs) {
  const m = new Map();
  rs.forEach((r, i) => { const o = m.get(r.m); if (!o || r.d >= o.d) m.set(r.m, { ...r, i }); });
  return m;
}
const mediaEmCentavos = (cs) => (cs.length ? Math.round(cs.reduce((t, c) => t + c, 0) / cs.length) : 0);

/**
 * O que a pessoa já pagou nesse item: último preço (e onde), média, faixa e o último de cada mercado. null se nunca pagou.
 * Sem `unidade`, vale a unidade do último registro. Preço de fonte externa só entra com { externa: true }.
 */
export function estatisticas(base, nome, unidade, { externa = false } = {}) {
  const un = unidade === undefined ? unidadeUsual(base, nome) : unidade, rs = registrosDe(base, nome, un, externa);
  if (!rs.length) return null;
  const cs = rs.map((r) => centavos(r.p)), ult = rs[rs.length - 1];
  const porMercado = [...ultimoPorMercado(rs).values()].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.i - a.i)).map((r) => ({ mercadoId: r.m, preco: r.p, data: r.d }));
  return { n: rs.length, unidade: un, ultimo: { preco: ult.p, mercadoId: ult.m, data: ult.d }, media: reais(mediaEmCentavos(cs)), min: reais(Math.min(...cs)), max: reais(Math.max(...cs)), porMercado };
}

/**
 * Texto da sugestão. Sem `entra`: "pagou R$ 9,00 no Mercado A (último) · média R$ 9,50 · faixa R$ 8,00 a R$ 11,00".
 * Com `entra` (o precoEfetivo do item neste mercado): começa por qual preço vai entrar na lista, que é o mesmo que o item vai mostrar:
 * "entra com R$ 9,00 (último pago no Mercado A) · média R$ 9,50 · faixa R$ 8,00 a R$ 11,00". `fmt` formata dinheiro.
 */
export function fraseDaSugestao(est, base, fmt, entra = null) {
  if (!est) return "";
  const nome = base?.mercados?.get(est.ultimo.mercadoId) || "", un = est.unidade === "L" ? " o litro" : est.unidade === "kg" ? " o quilo" : est.unidade === "un" ? " cada" : "";
  const partes = [entra && entra.valor > 0 ? `entra com ${fmt(entra.valor)}${un} (${origemDoPreco(entra, base)})` : `pagou ${fmt(est.ultimo.preco)}${un}${nome ? ` no ${nome}` : ""} (último)`];
  if (est.n > 1) partes.push(est.min === est.max ? `sempre ${fmt(est.min)}` : `média ${fmt(est.media)}`);
  if (est.n > 1 && est.min !== est.max) partes.push(`faixa ${fmt(est.min)} a ${fmt(est.max)}`);
  return partes.join(" · ");
}

/** Sugestões ao digitar: itens do histórico que combinam com o que foi digitado (sem acento, sem ligar para plural). */
export function sugestoes(base, consulta, max = 5, mercadoId = null) {
  const q = normalizaNome(consulta), cru = semAcento(consulta).toLowerCase().trim();
  if (!q) return [];
  const saida = [];
  for (const [chave, it] of base?.itens || []) {
    const r = it.r.filter((x) => !x.e); if (!r.length) continue;
    const pals = chave.split(" "), comeca = chave.startsWith(q) || chave.startsWith(cru) || pals.some((p) => p.startsWith(q) || (cru && p.startsWith(cru))), tem = chave.includes(q) || (cru && semAcento(it.nome).toLowerCase().includes(cru));
    if (!comeca && !tem) continue;
    saida.push({ chave, nome: it.nome, pontos: (chave === q ? 1000 : 0) + (chave.startsWith(q) ? 100 : comeca ? 50 : 0) + r.length * 2 + (r[r.length - 1].d > "" ? 1 : 0), ultima: r[r.length - 1].d });
  }
  return saida.sort((a, b) => b.pontos - a.pontos || (a.ultima < b.ultima ? 1 : a.ultima > b.ultima ? -1 : 0) || (a.nome < b.nome ? -1 : 1)).slice(0, max)
    .map((s) => { const stats = estatisticas(base, s.nome); return { chave: s.chave, nome: s.nome, stats, ...(mercadoId === null ? {} : { entra: precoEfetivo({ nome: s.nome, un: stats?.unidade || "" }, mercadoId, base) }) }; });
}

/* ---------- o preço de cada item, no mercado escolhido ---------- */
/**
 * Que preço vale para o item neste mercado (a lista, a sugestão e a confirmação usam esta mesma regra):
 *   informado — digitado pela pessoa neste mercado (ou digitado antes de existir mercado escolhido);
 *   ultimo    — o último que ela pagou neste mesmo mercado;
 *   estimado  — não pagou aqui: vale o último preço pago em outro mercado (o mais recente, de um mercado marcado);
 *   nenhum    — nada para usar (o item fica fora do total e avisa).
 * Sem mercado escolhido (""), vale o digitado ou o último preço pago em qualquer lugar.
 * Devolve { valor, fonte, mercadoId, data, origemId, origemNome } (valor em reais, 0 se nenhum); origem* só no estimado.
 */
export function precoEfetivo(item, mercadoId, base) {
  const M = mercadoId || "", un = unidadeValida(item?.un || ""), digitado = Number(item?.preco);
  if (digitado > 0 && (item.mp === undefined || item.mp === null || (item.mp || "") === M)) return { valor: arredonda(digitado), fonte: "informado", mercadoId: M, data: "" };
  const rs = registrosDe(base, item?.nome, un), ult = ultimoPorMercado(rs);
  const ref = Number(item?.ref) || (rs.length ? 0 : Number(base?.partida?.(item?.nome)) || 0);   // v421: sem preço da pessoa, vale o preço médio (js/precos.js)
  if (!rs.length) return ref > 0 ? { valor: arredonda(ref), fonte: "estimado", referencia: true, mercadoId: "", data: "" } : { valor: 0, fonte: "nenhum", mercadoId: M, data: "" };   // v391: item vindo do cardápio traz um preço de referência
  const maisNovo = (lista) => lista.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.i - a.i))[0];
  if (!M) { const r = maisNovo([...ult.values()]); return { valor: r.p, fonte: "ultimo", mercadoId: r.m, data: r.d }; }
  const aqui = ult.get(M);
  if (aqui) return { valor: aqui.p, fonte: "ultimo", mercadoId: M, data: aqui.d };
  const outros = [...ult.values()], marcados = outros.filter((r) => r.m);   // preço sem mercado só serve quando não há nenhum de mercado marcado
  const r = outros.length ? maisNovo(marcados.length ? marcados : outros) : null;
  return r ? { valor: r.p, fonte: "estimado", mercadoId: "", data: r.d, origemId: r.m, origemNome: base?.mercados?.get(r.m) || "" } : { valor: 0, fonte: "nenhum", mercadoId: M, data: "" };
}
/** Em centavos, quanto custa a linha (preço × quantidade). */
export const centavosDaLinha = (preco, qtd, un = "") => Math.round(centavos(preco) * qtdValida(qtd, un));

const somaVazia = () => ({ centavos: 0, informado: 0, ultimo: 0, media: 0, semPreco: 0, n: 0 });
const fechaSoma = (s) => ({ total: reais(s.centavos), informado: reais(s.informado), ultimo: reais(s.ultimo), media: reais(s.media), naoInformado: reais(s.ultimo + s.media), semPreco: s.semPreco, n: s.n });
/**
 * Os totais da lista no mercado escolhido, todos pelo mesmo cálculo (é a conta que a lista, a compra e o gasto usam).
 * Devolve { n, pegos, todos, carrinho, linhas } em que `todos` é a lista inteira e `carrinho` só o que está no carrinho;
 * cada um com { total, informado, ultimo, media, naoInformado (= ultimo + media, o "estimado"), semPreco, n }.
 * `linhas` é um Map id → { preco (o precoEfetivo), qtd, centavos } para a tela mostrar a mesma conta item a item.
 */
/** v421: no carrinho só vale preço da pessoa. O preço médio da pesquisa serve para prever a lista, nunca para fechar a compra. */
const soPrecoDaPessoa = (base) => (base?.partida ? { ...base, partida: null } : base);
export function totaisDaLista(itens, mercadoId, base) {
  const todos = somaVazia(), car = somaVazia(), linhas = new Map(); let pegos = 0, n = 0;
  for (const it of itens || []) {
    if (!it || it.apagado) continue;
    const un = unidadeValida(it.un || ""), qtd = qtdValida(it.qtd, un), pe = precoEfetivo(it, mercadoId, base), c = pe.valor > 0 ? centavosDaLinha(pe.valor, qtd, un) : 0;
    const real = it.pego && pe.referencia ? precoEfetivo(it, mercadoId, soPrecoDaPessoa(base)) : pe;
    linhas.set(it.id, { preco: real, qtd, centavos: real.valor > 0 ? c : 0 });
    n++; if (it.pego) pegos++;
    for (const s of it.pego ? [todos, car] : [todos]) {
      s.n++;
      if (!((s === car ? real : pe).valor > 0)) { s.semPreco++; continue; }
      s.centavos += c;
      if (pe.fonte === "informado") s.informado += c; else if (pe.fonte === "ultimo") s.ultimo += c; else s.media += c;
    }
  }
  return { n, pegos, todos: fechaSoma(todos), carrinho: fechaSoma(car), linhas };
}

/** Ao trocar de mercado: o preço digitado que ainda não sabia de que mercado era vira preço do mercado de antes (e fica no histórico). */
export function trocaMercado(itens, dados, deId, paraId, dataISO) {
  let d = limpaDados(dados); const mudados = [];
  const novos = (itens || []).map((it) => {
    if (it && Number(it.preco) > 0 && (it.mp === undefined || it.mp === null)) {
      d = registraPreco(d, { nome: it.nome, mercadoId: deId || "", preco: it.preco, data: dataISO, unidade: it.un || "" });
      mudados.push(it.id); return { ...it, mp: deId || "" };
    }
    return it;
  });
  return { itens: novos, dados: escolheMercado(d, paraId), mudados };
}

/* ---------- comparar mercados ---------- */
/** O preço que a pessoa tem de um item num mercado específico (digitado ali ou último pago ali), em reais, ou null. Nunca estimado. */
export function precoReal(item, mercadoId, atualId, base) {
  const un = unidadeValida(item?.un || ""), dig = Number(item?.preco);
  if (dig > 0 && (item.mp === mercadoId || ((item.mp === undefined || item.mp === null) && mercadoId === atualId))) return arredonda(dig);
  const r = ultimoPorMercado(registrosDe(base, item?.nome, un)).get(mercadoId);
  return r ? r.p : null;
}
/**
 * Compara a mesma lista em cada mercado cadastrado. Só vale preço real (digitado ou pago ali), nunca estimativa.
 *   mercados: [{ id, nome, total (em reais, só se completo), completo, faltam, atual }]  (completos primeiro, do mais barato ao mais caro)
 *   itens:    [{ id, nome, qtd, precos: { [mercadoId]: reais }, melhor: { mercadoId, nome, preco }, contra: { mercadoId, nome, preco }, economia, empate }]
 *             só itens com preço em 2 ou mais mercados; "economia" é em reais já multiplicada pela quantidade
 *   melhor: o mercado completo mais barato; economia: { mercadoId, nome, valor } contra o mercado atual (ambos completos)
 */
export function comparaMercados(itens, base, mercados, atualId = "") {
  const lista = (itens || []).filter((i) => i && !i.apagado), ms = (mercados || []).filter((m) => m?.id);
  const preco = new Map(); // item.id → { mercado → centavos }
  for (const it of lista) { const o = {}; for (const m of ms) { const p = precoReal(it, m.id, atualId, base); if (p > 0) o[m.id] = centavos(p); } preco.set(it.id, o); }
  const qtdDe = (it) => qtdValida(it.qtd, unidadeValida(it.un || ""));
  const linhasM = ms.map((m) => {
    let total = 0, tem = 0;
    for (const it of lista) { const c = preco.get(it.id)[m.id]; if (c > 0) { total += Math.round(c * qtdDe(it)); tem++; } }
    const faltam = lista.length - tem;
    return { id: m.id, nome: m.nome, completo: lista.length > 0 && faltam === 0, faltam, tem, total: faltam === 0 && lista.length > 0 ? reais(total) : null, atual: m.id === atualId, _c: total };
  });
  const ordem = [...linhasM].sort((a, b) => (a.completo === b.completo ? (a.completo ? a._c - b._c || (b.atual ? 1 : 0) - (a.atual ? 1 : 0) : a.faltam - b.faltam) : a.completo ? -1 : 1));
  const completos = ordem.filter((m) => m.completo), atual = linhasM.find((m) => m.atual) || null;
  const barato = completos[0] || null, empateTotal = completos.length > 1 && completos[0]._c === completos[1]._c;
  const nomeDe = (id) => ms.find((m) => m.id === id)?.nome || "";
  const porItem = [];
  for (const it of lista) {
    const p = preco.get(it.id), ids = Object.keys(p); if (ids.length < 2) continue;
    const min = Math.min(...ids.map((i) => p[i])), max = Math.max(...ids.map((i) => p[i]));
    if (min === max) continue;
    const baratos = ids.filter((i) => p[i] === min), melhorId = baratos.includes(atualId) ? atualId : baratos[0];
    const contraId = atualId && p[atualId] > min ? atualId : ids.filter((i) => p[i] === max)[0];
    porItem.push({ id: it.id, nome: it.nome, qtd: qtdDe(it), precos: Object.fromEntries(ids.map((i) => [i, reais(p[i])])),
      melhor: { mercadoId: melhorId, nome: nomeDe(melhorId), preco: reais(min) }, contra: { mercadoId: contraId, nome: nomeDe(contraId), preco: reais(p[contraId]) },
      economia: reais(Math.round((p[contraId] - min) * qtdDe(it))), empate: baratos.length > 1 });
  }
  porItem.sort((a, b) => b.economia - a.economia || (a.nome < b.nome ? -1 : 1));
  let economia = null;
  if (atual?.completo && barato && barato.id !== atual.id && barato._c < atual._c) economia = { mercadoId: barato.id, nome: barato.nome, valor: reais(atual._c - barato._c) };
  const tira = ({ _c, ...m }) => m;
  return { n: lista.length, mercados: ordem.map(tira), itens: porItem, melhor: barato ? tira(barato) : null, empateTotal, economia, atual: atual ? tira(atual) : null };
}
/** A frase de cima da comparação, simples. `fmt` formata dinheiro. */
export function fraseDaComparacao(c, fmt) {
  if (!c || !c.n) return "A lista está vazia. Adicione itens para comparar.";
  const completos = c.mercados.filter((m) => m.completo);
  if (c.economia) return `No ${c.economia.nome} você economiza ${fmt(c.economia.valor)} nesta lista.`;
  if (completos.length >= 2) {
    if (c.atual?.completo && c.melhor?.id === c.atual.id) return c.empateTotal ? "Os mercados com todos os preços cobram o mesmo por esta lista." : `O ${c.atual.nome} já é o mais barato para esta lista.`;
    if (c.empateTotal) return "Os mercados com todos os preços cobram o mesmo por esta lista.";
    return `O ${c.melhor.nome} é o mais barato para esta lista: ${fmt(c.melhor.total)}.`;
  }
  if (completos.length === 1) return `Só o ${completos[0].nome} tem o preço de todos os itens (${fmt(completos[0].total)}). Anote os preços em outro mercado para comparar.`;
  return "Nenhum mercado tem o preço de todos os itens ainda. Digite o preço uma vez; o app lembra nas próximas compras.";
}
/** "Carne: mais barata no Mercado B (R$ 32,90). No Mercado A: R$ 36,00." */
export function fraseDoItemNaComparacao(x, fmt) {
  return `${x.nome}: mais barato no ${x.melhor.nome} (${fmt(x.melhor.preco)}). No ${x.contra.nome}: ${fmt(x.contra.preco)}.`;
}

/** Quem ganha entre os mercados, só pelos itens com preço nos dois. `linhas` = [{ mercado: centavos }]; `minimo` = quantos itens em comum para valer. */
function disputa(linhas, ids, minimo, atualId = "") {
  const duelo = (a, b) => { let sa = 0, sb = 0, n = 0; for (const l of linhas) if (l[a] > 0 && l[b] > 0) { sa += l[a]; sb += l[b]; n++; } return { a, b, sa, sb, n }; };
  let m = null;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const d = duelo(ids[i], ids[j]); if (d.n >= minimo && d.n > 0 && (!m || d.n > m.n || (d.n === m.n && Math.abs(d.sa - d.sb) > Math.abs(m.sa - m.sb)))) m = d; }
  if (!m) return null;
  let ganha = m.sa <= m.sb ? m.a : m.b, perde = ganha === m.a ? m.b : m.a;
  for (let volta = 0; volta < ids.length; volta++) { const z = ids.find((x) => { if (x === ganha) return false; const d = duelo(x, ganha); return d.n >= m.n && d.sa < d.sb; }); if (!z) break; perde = ganha; ganha = z; }
  if (atualId && atualId !== ganha && duelo(ganha, atualId).n >= minimo) perde = atualId;   // o que interessa é a diferença para onde a pessoa está
  let f = duelo(ganha, perde); if (atualId && f.sa === f.sb && perde === atualId) f = duelo(perde, ganha);
  return { id: f.a, contraId: f.b, centavos: f.sb - f.sa, contraCentavos: f.sb, n: f.n };
}
/**
 * Qual mercado sai melhor para ESTA compra, mesmo sem ter todos os preços: compara só o que tem preço de verdade nos dois, e diz quantos itens entraram.
 * Vale quando ao menos metade da lista, ou 10 itens numa lista grande, entra na conta. null = ainda faltam preços.
 */
export const itensParaComparar = (n) => Math.min(10, Math.ceil(n / 2));
export function melhorParaALista(itens, base, mercados, atualId = "") {
  const lista = (itens || []).filter((i) => i && !i.apagado), ms = (mercados || []).filter((m) => m?.id), nome = (id) => ms.find((m) => m.id === id)?.nome || "";
  const linhas = lista.map((it) => Object.fromEntries(ms.map((m) => [m.id, Math.round(centavos(precoReal(it, m.id, atualId, base) || 0) * qtdValida(it.qtd, unidadeValida(it.un || "")))])));
  const d = lista.length ? disputa(linhas, ms.map((m) => m.id), itensParaComparar(lista.length), atualId) : null;
  return d && { id: d.id, nome: nome(d.id), contra: nome(d.contraId), valor: reais(d.centavos), n: d.n, de: lista.length, aqui: d.id === atualId, empate: d.centavos === 0 };
}
/** Onde a pessoa costuma pagar menos em cada tipo de compra (carnes, limpeza...), pelo último preço que ela mesma pagou ou anotou. Só tipos com 2 itens ou mais em comum. */
export function melhorPorTipo(base, mercados, tipoDe) {
  const ms = (mercados || []).filter((m) => m?.id), nome = (id) => ms.find((m) => m.id === id)?.nome || "", tipos = new Map();
  for (const [, it] of base?.itens || []) {
    const ult = ultimoPorMercado(registrosDe(base, it.nome, unidadeUsual(base, it.nome))), l = Object.fromEntries(ms.map((m) => [m.id, centavos(ult.get(m.id)?.p || 0)])); if (Object.values(l).filter((v) => v > 0).length < 2) continue;
    const t = tipoDe(it.nome); if (!tipos.has(t)) tipos.set(t, []); tipos.get(t).push(l);
  }
  return [...tipos].map(([tipo, linhas]) => { const d = disputa(linhas, ms.map((m) => m.id), 2); return d && d.centavos > 0 ? { tipo, id: d.id, nome: nome(d.id), contra: nome(d.contraId), pct: Math.round((d.centavos / d.contraCentavos) * 100), n: d.n } : null; }).filter((x) => x && x.pct > 0).sort((a, b) => b.pct - a.pct);
}
/**
 * "arroz 5,90 no Assaí e feijão 8 reais" → preços para anotar. Só vale quando a frase fala de dinheiro ("5,90", "8 reais", "R$ 8"): "5 leites" continua sendo item.
 * Um mercado dito uma vez vale para a frase toda. Devolve [] quando não é preço, ou [{ nome, preco, un, mercado }] (mercado "" = o de agora).
 */
export function entendePrecos(texto) {
  const t = String(texto || "").replace(/(\d+) e (\d0)(?=\s*(?:$|[,;]|(?:no|na|em|e)\s))/gi, "$1,$2"); if (!/r\$|\breais\b|\breal\b|\bcentavos?\b|\d[,.]\d{2}(?!\d)/i.test(t)) return [];
  const partes = arrumaNumeros(t).replace(/\s+/g, " ").split(/\s*[;,]\s+|\s+e\s+(?=\D*\d)/i).map((x) => x.trim()).filter(Boolean), out = [];
  let comeco = "";
  for (let p of partes) {
    const ini = p.match(/^(?:no|na)\s+(\S+)\s+(.+\d.*)$/i); if (ini) { comeco = ini[1]; p = ini[2]; }
    const m = p.match(/^(.+?)\s+(?:(?:está|esta|tá|ta|custa|custou|sai|saiu|por|a|é|foi|de)\s+)*(\d[\d.]*(?:,\d{1,2})?)(?:\s*(?:reais|real))?(?:\s+(?:o|a|por)?\s*(quilo|kg|litro|l|unidade))?(?:\s+(?:no|na|em|do|da)\s+(.+))?$/i); if (!m) return [];
    const preco = numeroEstrito(m[2]), nome = m[1].replace(/^(?:o|a|os|as|qtd1)\s+/i, "").trim(), u = (m[3] || "").toLowerCase(); if (!(preco > 0) || !nome || /\d/.test(nome)) return [];
    out.push({ nome: (nome[0].toUpperCase() + nome.slice(1)).slice(0, MAX_LETRAS_DO_ITEM), preco: arredonda(preco), un: /^(quilo|kg)$/.test(u) ? "kg" : /^l/.test(u) ? "L" : "", mercado: nomeDoMercado((m[4] || "").replace(/^mercado\s+/i, "")) });
  }
  const dito = out.map((x) => x.mercado).filter(Boolean), unico = dito.length === 1 ? dito[0] : !dito.length && comeco ? nomeDoMercado(comeco) : "";
  return out.map((x) => ({ ...x, mercado: x.mercado || unico }));
}

/** Alguns teclados e campos juntam tudo numa linha só ("- Pão - Café - 2 leites"): com três marcadores ou mais, cada um volta a ser uma linha. */
const umaPorLinha = (texto) => { const t = String(texto || "").replace(/\r\n?|[\u2028\u2029]/g, "\n"), m = /(?:^|\s|(?<=[^\s\d]))[-–•*·▪✅☑✔]\uFE0F?\s+(?=[\p{L}\d])/gu; return t.split("\n").map((l) => ((l.match(m) || []).length >= 3 ? l.replace(m, "\n- ") : l)).join("\n"); };
/** Isto é uma lista (várias linhas ou vários marcadores), e não o nome de um item só? */
export const ehListaColada = (texto) => umaPorLinha(texto).split("\n").filter((l) => l.trim()).length > 1;
/**
 * A lista colada de outro lugar (mensagem, bloco de notas), uma linha por item, com ou sem preço. Tira marcadores ("-", "•", "1.", "[ ]").
 * Uma linha só com o nome do mercado e dois-pontos ("Assaí:") vale para os preços de baixo. Devolve { nomes, precos, cortados }.
 */
export function leListaColada(texto) {
  const nomes = [], precos = [], vistos = new Set(); let cortados = 0, onde = "";
  const linhas = umaPorLinha(texto).split(/\n+/).filter((x) => x.trim()), marca = /^\s*(?:[-–—•*·▪✅☑✔]|\[|\d{1,3}[.)]\s)/u;
  for (const [i, bruta] of linhas.entries()) {
    const l = bruta.replace(/^\s*(?:[-–—•*·▪✅☑✔]\uFE0F?|\[[ xX]?\]|\d{1,3}[.)](?=\s))\s*/u, "").trim(); if (!l) continue;
    // Sem marcador e com preço logo abaixo é o nome do mercado; sem preço é só um título ("Limpeza:"). Com marcador ("- Temperos:") é item.
    const t = /^([^\d,;:]{2,30}):$/.exec(l); if (t && !marca.test(bruta)) { onde = /\d,\d{2}|R\$/.test(linhas[i + 1] || "") && !/^(lista|compras?|mercado|itens)( d[aeo]s? .*)?$/i.test(t[1].trim()) ? nomeDoMercado(t[1]) : ""; continue; }
    let ps = entendePrecos(l);
    // "Arroz 5kg - R$ 25,90" e "2 leites 5,49": o nome tem número, mas o preço é o do fim da linha.
    if (!ps.length || (ps.length === 1 && /\d.*\d+,\d{2}/.test(l.replace(ps[0].nome, "")) && /\d\D+\d/.test(l))) { const m = /^(\D*\d?[^,]*?[^\d,.\s$])\s*(?:R\$\s*)?\s(\d[\d.]*,\d{2})(?:\s+(?:no|na|em)\s+(\D+))?$/i.exec(l), v = m ? Number(m[2].replace(/\./g, "").replace(",", ".")) : 0; if (v > 0) ps = [{ nome: m[1].replace(/\s*R\$?$/i, ""), preco: arredonda(v), un: "", mercado: nomeDoMercado(m[3] || "") }]; }
    if (ps.length) { precos.push(...ps.map((p) => ({ ...p, nome: p.nome.replace(/[\s:–—-]+$/, "").slice(0, MAX_LETRAS_DO_ITEM), mercado: p.mercado || onde }))); continue; }
    const s = separaItens(l.replace(/(\d),(\d)/g, "$1\u2024$2").replace(/:$/, "")); cortados += s.cortados;
    for (const x of s.nomes) { const n = x.replace(/\u2024/g, ","), k = normalizaNome(n) || n.toLowerCase(); if (!vistos.has(k)) { vistos.add(k); nomes.push(n); } }
  }
  return { nomes, precos, cortados };
}

/* ---------- o texto do preço de cada item ---------- */
/** O que aparece embaixo do item: de onde vem o preço. `ddmm` formata a data; `nomeDe` acha o nome do mercado. */
export function rotuloDoPreco(pe, { ddmm = (d) => d, comMercado = false } = {}) {
  if (!pe || !(pe.valor > 0)) return "sem preço";
  if (pe.fonte === "informado") return "preço informado";
  if (pe.fonte === "ultimo") return `${comMercado ? "último preço pago" : "último preço aqui"}${pe.data ? ` em ${ddmm(pe.data)}` : ""}`;
  if (pe.referencia) return "estimado, preço de referência";
  return pe.origemNome ? `estimado, último preço no ${pe.origemNome}` : "estimado, preço de outro mercado";
}
/** Em poucas palavras, de onde vem o preço que entra: "último pago no Mercado A" ou "estimado, último preço no Mercado B". */
export function origemDoPreco(pe, base) {
  if (!pe || !(pe.valor > 0)) return "";
  if (pe.fonte === "informado") return "preço informado";
  if (pe.fonte === "ultimo") { const nome = base?.mercados?.get(pe.mercadoId) || ""; return `último pago${nome ? ` no ${nome}` : ""}`; }
  return rotuloDoPreco(pe);
}

/* ---------- fechar a compra ---------- */
/** As linhas da tela de confirmar: o que está no carrinho, com o preço que valia na lista (a pessoa pode editar). */
export function linhasDaCompra(itens, mercadoId, base) {
  const out = [];
  for (const it of itens || []) {
    if (!it || it.apagado || !it.pego) continue;
    const un = unidadeValida(it.un || ""), pe = precoEfetivo(it, mercadoId, soPrecoDaPessoa(base));
    out.push({ id: it.id, nome: it.nome, qtd: qtdValida(it.qtd, un), un, preco: pe.valor, fonte: pe.fonte, ...(pe.referencia ? { referencia: true } : {}), editado: false });
  }
  return out;
}
/** Total real da compra: só as linhas com preço. É o valor do gasto que vai para o Lançar. */
export function totalDaCompra(linhas) {
  let c = 0, sem = 0, com = 0, inf = 0, nao = 0;
  for (const l of linhas || []) {
    if (!(Number(l.preco) > 0)) { sem++; continue; }
    const v = centavosDaLinha(l.preco, l.qtd, l.un); c += v; com++;
    if (l.fonte === "informado" || l.editado) inf += v; else nao += v;
  }
  return { total: reais(c), semPreco: sem, comPreco: com, informado: reais(inf), naoInformado: reais(nao) };
}
/**
 * Guarda no histórico os preços confirmados, no mercado da compra. Preço que era só estimativa e a pessoa não mexeu
 * não vira histórico (não foi visto em lugar nenhum); o que ela digitou, mexeu ou já era de lá, vira.
 */
export function aplicaCompra(dados, linhas, mercadoId, dataISO) {
  let d = limpaDados(dados);
  for (const l of linhas || []) {
    if (!(Number(l.preco) > 0)) continue;
    if (!l.editado && (l.fonte === "estimado" || (l.fonte === "ultimo" && !mercadoId))) continue;   // sem mercado escolhido, "último" pode ser de outro lugar
    d = registraPreco(d, { nome: l.nome, mercadoId: mercadoId || "", preco: l.preco, data: dataISO, unidade: l.un || "" });
  }
  return d;
}
/** Depois do gasto lançado: os itens com preço saem da lista; os sem preço continuam nela, fora do carrinho. */
export function itensAposCompra(itens, linhas, agora) {
  const com = new Set((linhas || []).filter((l) => Number(l.preco) > 0).map((l) => l.id)), sem = new Set((linhas || []).filter((l) => !(Number(l.preco) > 0)).map((l) => l.id));
  return {
    restantes: (itens || []).filter((i) => !com.has(i.id)).map((i) => (sem.has(i.id) ? { ...i, pego: false, t: agora } : i)),
    saiu: [...com],
  };
}
/**
 * Desfazer a compra: os itens como estavam antes voltam (o que já existe na lista é trocado; o que saiu volta com código novo,
 * porque o outro aparelho já pode ter recebido o aviso de que o antigo saiu).
 */
export function restauraCompra(atuais, antes, agora, novoId) {
  const por = new Map((antes || []).map((i) => [i.id, i])), usados = new Set();
  const saida = (atuais || []).map((i) => { if (por.has(i.id)) { usados.add(i.id); return { ...por.get(i.id), t: agora }; } return i; });
  for (const i of antes || []) if (!usados.has(i.id)) saida.push({ ...i, id: novoId(), t: agora });
  return saida.slice(0, 300);
}

/** Quanto o preço mudou desde a primeira vez que a pessoa o anotou neste mercado (sem mercado escolhido, em qualquer um). Só conta 3% ou mais. */
export function variacaoNoMercado(base, nome, unidade, mercadoId, precoAtual) {
  const rs = registrosDe(base, nome, unidade || "").filter((r) => r.d && (!mercadoId || r.m === mercadoId)), atual = Number(precoAtual);
  if (rs.length < 2 || !(atual > 0) || !(rs[0].p > 0)) return null;
  const pct = Math.round(((atual - rs[0].p) / rs[0].p) * 100);
  return Math.abs(pct) >= 3 ? { pct, desde: rs[0].d, antes: rs[0].p } : null;
}

/**
 * v391: junta a compra do cardápio à lista. O que veio de um cardápio anterior e ainda não foi pego sai (não dobra a compra).
 * `somar`: a compra é de um prato avulso; nada do que já está na lista sai.
 * Item que a pessoa já tinha anotado ("Batata", "Arroz") é o mesmo da receita ("Batata em kg", "Arroz 1 kg", pelo nome ou pelo `curto`): fica um só, com a medida
 * da receita e a quantidade maior das duas. Se ela anotou o nome curto com preço dela, a embalagem é outra: vale a dela, sem mexer.
 * O que já está no carrinho não muda; se a receita pede mais, entra uma linha só com o que falta.
 */
export function juntaCompra(itens, novos, agora, novoId, { somar = false } = {}) {
  const tirados = somar ? [] : (itens || []).filter((x) => x.card && !x.pego).map((x) => x.id), fica = (itens || []).filter((x) => !tirados.includes(x.id)).map((x) => ({ ...x }));
  for (const n of novos || []) {
    const k = normalizaNome(n.nome), c = normalizaNome(n.curto || ""), cheio = (x) => normalizaNome(x.nome) === k, curto = (x) => Boolean(c) && normalizaNome(x.nome) === c;
    const ja = fica.find((x) => !x.pego && cheio(x)) || fica.find((x) => !x.pego && curto(x)); let falta = n.qtd;
    if (!ja) {   // o que já foi para o carrinho desconta; sem a mesma medida não dá para comparar, e o item já está comprado
      const pegos = fica.filter((x) => x.pego && (cheio(x) || curto(x)));
      if (pegos.some((x) => unidadeValida(x.un || "") !== n.un)) continue;
      falta = Math.round((n.qtd - pegos.reduce((t, x) => t + qtdValida(x.qtd, n.un), 0)) * 2) / 2; if (!(falta > 0)) continue;
    }
    if (ja) {
      if (!cheio(ja) && Number(ja.preco) > 0) continue;
      const mesma = unidadeValida(ja.un || "") === n.un, qtd = mesma ? Math.max(qtdValida(ja.qtd, n.un), n.qtd) : n.qtd, ref = Number(ja.ref) > 0 && cheio(ja) ? ja.ref : n.ref;
      if (!mesma || !cheio(ja) || qtd !== ja.qtd || ref !== ja.ref) Object.assign(ja, { nome: cheio(ja) ? ja.nome : n.nome.slice(0, MAX_LETRAS_DO_ITEM), un: n.un, qtd, ref, t: agora });
      continue;
    }
    fica.push({ id: novoId(), nome: n.nome.slice(0, MAX_LETRAS_DO_ITEM), qtd: falta, un: n.un, preco: 0, ref: n.ref, card: true, pego: false, t: agora });
  }
  return { itens: fica, tirados };
}
