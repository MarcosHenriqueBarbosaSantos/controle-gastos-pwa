/* Sinais de descontrole: o que um gestor financeiro olharia primeiro e que ainda não está em "O que fazer agora" (js/passos.js).
   Puro: sem DOM, não grava nada. Devolve no máximo UM passo, o mais importante. Atraso e mês no vermelho vêm antes, em passos.js. */
import { addM, catMap, comprasCartaoPorCategoria, faturasDoMes, mKey, parcelasPorMes, proximaFatura, round2, usoDosLimites } from "./calc.js";

/** Valores combinados com o agente gestor: a regra dos 50% é um dos critérios de risco do Banco Central; as outras são escolha do app. */
export const FATURA_ALTA = 1.3, PARCELA_ATENCAO = 30, PARCELA_GRAVE = 50;

/** O limite mais estourado, contando também o que já foi comprado no cartão neste mês (só vem na fatura, mas já foi gasto). */
export function limiteEstourado(c, limites = {}, extras = {}) {
  const cartao = new Map(comprasCartaoPorCategoria(c));
  return usoDosLimites(c, limites, extras).map((u) => ({ ...u, cartao: cartao.get(u.cat) || 0, passa: round2(u.gasto + (cartao.get(u.cat) || 0) - u.limite) }))
    .filter((u) => u.passa > 0).sort((a, b) => b.passa - a.passa)[0] || null;
}

/** A fatura aberta já passou do normal? Compara com a média das até 3 anteriores (precisa de 2) e só fala com R$ 50 ou mais de diferença. */
export function faturaAlta(st, hoje) {
  return (st.cartoes || []).filter((k) => k.ativo !== false).map((k) => {
    const pf = proximaFatura(st, k, hoje); if (pf.paga || !(pf.valor > 0)) return null;
    const ant = [1, 2, 3].map((n) => faturasDoMes(st, addM(pf.mes, -n)).filter((f) => f.cartao_id === k.id).reduce((t, f) => t + Number(f.valor), 0)).filter((v) => v > 0);
    if (ant.length < 2) return null;
    const media = round2(ant.reduce((a, b) => a + b, 0) / ant.length), acima = round2(pf.valor - media);
    return pf.valor >= media * FATURA_ALTA && acima >= 50 ? { cartao: k.nome, valor: pf.valor, media, acima, vencimento: pf.vencimento } : null;
  }).filter(Boolean).sort((a, b) => b.acima - a.acima)[0] || null;
}

/** Quanto da renda do mês as parcelas do mês que vem já levam, em %. Sem renda anotada, null. */
export function pesoDasParcelas(st, c, hoje) {
  const rec = Number(c.rec) || 0; if (!(rec > 0)) return null;
  const prox = parcelasPorMes(st, addM(mKey(hoje), 1), 1)[0]; if (!prox) return null;
  const total = round2(prox.itens.filter((i) => i.de > 1).reduce((t, i) => t + Number(i.valor), 0));
  return total > 0 ? { total, pct: Math.round((total / rec) * 100) } : null;
}

/** O sinal de agora, no formato dos passos, ou null. */
export function sinalDeAgora(st, c, hoje, { limites = {}, extras = {}, brl = String } = {}) {
  const passo = (id, frase, valor, rotulo, acao, dados) => ({ id, frase, valor, prazo: null, botao: { rotulo, acao, ...(dados ? { dados } : {}) } });
  const l = limiteEstourado(c, limites, extras), f = faturaAlta(st, hoje), p = pesoDasParcelas(st, c, hoje);
  if (f) return passo("fatura-alta", `A próxima fatura do ${f.cartao} já está ${brl(f.acima)} acima da média.`, f.acima, "Ver a fatura", "cartoes");
  if (l) return passo("limite", `${l.cat} passou ${brl(l.passa)} do limite${l.cartao > 0 && l.passou < l.passa ? ", contando o cartão" : ""}.`, l.passa, "Ver gastos", "categoria", { cat: l.cat });
  if (p && p.pct >= PARCELA_ATENCAO) return passo("parcelas", `${p.pct >= PARCELA_GRAVE ? "Atenção: p" : "P"}arcelas já levam ${p.pct}% do que entra no mês.`, p.total, "Ver parcelas", "cartoes");
  return null;
}

/** As categorias que mais pesam no mês: [{cat, valor, pct}]. */
export function ondePesa(c, n = 3) {
  const l = catMap(c), t = l.reduce((s, x) => s + x[1], 0);
  return t > 0 ? l.slice(0, n).map(([cat, valor]) => ({ cat, valor, pct: Math.round((valor / t) * 100) })) : [];
}
