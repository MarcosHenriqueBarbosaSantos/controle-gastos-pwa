// Avisos do banco que o app Android manda na abertura (&nb=<JSON>): cada um vira um lançamento PARA CONFERIR.
// Funções puras (sem tela e sem banco), testadas em tests/aviso-banco.test.mjs. Nada aqui lança nada: a tela só grava depois de um toque.
//
// Aviso: { t: horaEmMs, b: "Nubank", k: "compra_credito"|"compra_debito"|"pix_enviado"|"pix_recebido"|"recebido", v: 45.9, l: "MERCADO X", c: "1234"?, p: 3? }

import { arrumaNome } from "./conta.js";
import { guessCat } from "./excel.js";
import { CARTAO, round2, VALOR_MAX } from "./calc.js";

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const pad = (n) => String(n).padStart(2, "0");

/** Quantos avisos, no máximo, entram de uma vez (um celular que ficou dias sem abrir o app). */
export const MAX_AVISOS = 40;

const TIPOS = {
  compra_credito: { tipo: "Despesa", forma: CARTAO },
  compra_debito: { tipo: "Despesa", forma: "Débito" },
  pix_enviado: { tipo: "Despesa", forma: "Pix" },
  pix_recebido: { tipo: "Receita", forma: "Pix" },
  recebido: { tipo: "Receita", forma: "" },
};

/** Lê o texto do &nb= com segurança: devolve só avisos bem formados (hora, valor e tipo conhecidos), no máximo MAX_AVISOS. */
export function leAvisos(texto) {
  let j; try { j = JSON.parse(texto); } catch { return []; }
  if (!Array.isArray(j)) return [];
  return j.filter((a) => a && typeof a === "object" && Number(a.t) > 0 && Number(a.v) > 0 && Number(a.v) <= VALOR_MAX && TIPOS[a.k]).slice(0, MAX_AVISOS);
}

/** A chave que identifica um aviso (mesma hora, valor e loja): serve para não lançar duas vezes. Guardada em import_key. */
export function chaveDoAviso(a) {
  let h = 5381;
  for (const c of `${Math.round(Number(a.t))}|${round2(Number(a.v))}|${semAcento(a.l).replace(/\s+/g, " ").trim()}`) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return "nb-" + Math.round(Number(a.t)).toString(36) + "-" + (h >>> 0).toString(36);
}

/** "MERCADO EXTRA*SP 0123 LTDA" → "Mercado Extra". Tira códigos, praças e o que o banco põe a mais. */
export function nomeBonito(l, padrao = "") {
  let s = String(l ?? "").replace(/\*+/g, " ").replace(/\b(compra aprovada|compra no debito|compra no credito|pagamento|pix|transferencia)\b/gi, " ")
    .replace(/\b\d[\d./-]{2,}\b/g, " ").replace(/\s+/g, " ").trim().replace(/\s+(br|sp|rj|mg|rs|pr|sc|ba|go|df)$/i, "").trim();
  s = arrumaNome(s);
  return s.length > 1 ? s.slice(0, 60) : padrao;
}

const dataLocal = (t) => { const d = new Date(Number(t)); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/**
 * O cartão certo: pelo final dito pelo banco (finais = { "1234": idDoCartao }, aprendido quando a pessoa escolhe), senão pelo nome do banco
 * no nome do cartão ("Nubank" em "Nubank roxo"), senão o único cartão. Com mais de um cartão e sem pista, devolve null (a pessoa escolhe em Corrigir).
 */
export function cartaoDoAviso(a, cartoes = [], finais = {}) {
  const ativos = cartoes.filter((c) => c.ativo !== false);
  if (a.c && finais[String(a.c)] && ativos.some((c) => c.id === finais[String(a.c)])) return finais[String(a.c)];
  const banco = semAcento(a.b).trim();
  if (banco.length >= 3) { const achou = ativos.filter((c) => semAcento(c.nome).includes(banco) || banco.includes(semAcento(c.nome).split(/\s+/)[0] || "§§")); if (achou.length === 1) return achou[0].id; }
  return ativos.length === 1 ? ativos[0].id : null;
}

/**
 * Um aviso vira um lançamento para conferir.
 * @param {object} a    o aviso
 * @param {{categorias?:{Despesa?:string[],Receita?:string[]}, cartoes?:object[], finais?:object, aprendida?:(desc:string,tipo:string)=>string}} ctx
 *   categorias = as que o app usa; aprendida = a categoria que a pessoa já escolheu para essa loja (opcional)
 * @returns {{chave:string, t:number, banco:string, tipo:"Despesa"|"Receita", valor:number, descricao:string, categoria:string, forma:string, cartao_id:string|null, final:string, parcelas:number, data:string, cartaoSemPista:boolean}}
 */
export function avisoParaLancamento(a, ctx = {}) {
  const { tipo, forma } = TIPOS[a.k], lista = ctx.categorias?.[tipo] || [];
  const descricao = nomeBonito(a.l, tipo === "Receita" ? (forma === "Pix" ? "Pix recebido" : "Entrada") : forma === "Pix" ? "Pix enviado" : "Compra");
  const aprendida = ctx.aprendida ? ctx.aprendida(descricao, tipo) : "", chute = guessCat(descricao, tipo);
  const quer = [aprendida, chute].find((c) => c && c !== "Outros" && (!lista.length || lista.includes(c)));
  const categoria = quer || (lista.includes("Outros") ? "Outros" : lista[0] || "Outros");
  const cartao_id = forma === CARTAO ? cartaoDoAviso(a, ctx.cartoes || [], ctx.finais || {}) : null;
  const p = Math.round(Number(a.p));
  return { chave: chaveDoAviso(a), t: Math.round(Number(a.t)), banco: String(a.b || "").slice(0, 30), tipo, valor: round2(Number(a.v)), descricao, categoria, forma, cartao_id,
    final: a.c ? String(a.c).slice(0, 8) : "", parcelas: forma === CARTAO && p >= 2 && p <= 60 ? p : 1, data: dataLocal(a.t), cartaoSemPista: forma === CARTAO && !cartao_id && (ctx.cartoes || []).some((c) => c.ativo !== false) };
}

/**
 * Os avisos que ainda não viraram nada: tira o que já foi lançado (import_key igual), o que já está na fila e o que a pessoa já ignorou ou lançou antes.
 * Também tira repetidos dentro da própria lista. Marca `talvezJaLancado` quando já existe um lançamento igual (mesmo dia, valor e forma) feito à mão.
 * @param {object[]} avisos     já lidos por leAvisos
 * @param {{lancamentos?:object[], fila?:{chave:string}[], vistos?:string[]}} ja
 */
export function novosAvisos(avisos, ja = {}, ctx = {}) {
  const tem = new Set([...(ja.lancamentos || []).map((x) => x.import_key).filter(Boolean), ...(ja.fila || []).map((x) => x.chave), ...(ja.vistos || [])]);
  const out = [];
  for (const a of avisos || []) {
    const item = avisoParaLancamento(a, ctx);
    if (tem.has(item.chave)) continue;
    tem.add(item.chave);
    const igual = (ja.lancamentos || []).some((x) => x.data === item.data && Math.abs(Number(x.valor) - item.valor) < 0.005 && x.tipo === item.tipo && (item.tipo === "Receita" || x.forma === item.forma));
    out.push(igual ? { ...item, talvezJaLancado: true } : item);
  }
  return out.sort((x, y) => x.t - y.t);
}

/** A linha que o app grava quando a pessoa toca em Lançar (a forma de receita fica vazia, como no resto do app). */
export function linhaParaGravar(it) {
  return { data: it.data, descricao: it.descricao, tipo: it.tipo, categoria: it.categoria, forma: it.tipo === "Despesa" ? it.forma : "", valor: it.valor, import_key: it.chave,
    ...(it.tipo === "Despesa" && it.forma === CARTAO && it.cartao_id ? { cartao_id: it.cartao_id, parcelas: it.parcelas || 1 } : {}) };
}

/** "1 gasto do banco para conferir" / "3 gastos do banco para conferir" (entradas contam junto: "3 avisos do banco para conferir"). */
export function fraseDaFila(fila) {
  const n = fila.length, soGasto = fila.every((x) => x.tipo === "Despesa");
  return `${n} ${soGasto ? (n === 1 ? "gasto" : "gastos") : (n === 1 ? "aviso" : "avisos")} do banco para conferir`;
}
