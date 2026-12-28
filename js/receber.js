/* ---------- Receber gente: diz quantos vêm, sai o prato, o doce e a compra; e dá para dividir quem leva o quê ----------
   As receitas, as contas e a compra são as de js/receitas.js. Aqui só a tela e a divisão. Nada é enviado sozinho. */
import { RECEITAS, INGREDIENTES, receitaDe, serveA, custoDaCompra, ehEspecial, nomeCurto } from "./receitas.js";
import { livro, procura, semCarne, amostra, embaralha } from "./livro.js";
import { desenhoDaReceita, desenhoDaCompra } from "./desenhos.js";

export const MAX_GENTE = 40;
const inteiro = (v, min, max, d) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.min(max, Math.max(min, Math.round(Number(v)))) : d);
export function limpaVisita(v) {
  const o = v && typeof v === "object" ? v : {}, a = inteiro(o.a, 1, MAX_GENTE, 6), c = Math.min(inteiro(o.c, 0, MAX_GENTE, 0), MAX_GENTE - a);
  return { a, c, doces: inteiro(o.doces, 0, 2, 1), semCarne: o.semCarne === true, ids: Array.isArray(o.ids) ? o.ids.slice(0, 3).filter((id) => typeof id === "string" && receitaDe(id)) : [],
    nomes: Array.isArray(o.nomes) ? [...new Set(o.nomes.map((n) => String(n).trim().slice(0, 20)).filter(Boolean))].slice(0, MAX_GENTE) : [], leva: o.leva && typeof o.leva === "object" ? Object.fromEntries(Object.entries(o.leva).filter(([k, n]) => INGREDIENTES[k] && typeof n === "string")) : {} };
}
/** Criança conta meia porção. */
export const porcoesDaVisita = (v) => v.a + v.c / 2;
/** Os pratos que servem para a mesa: os especiais primeiro, porque é dia de visita. */
export function opcoesDaVisita(v, tipo, { evitar = [], panelas, semente = 1 } = {}) {
  const ok = (r) => serveA(r, { evitar, panelas }) && (tipo === "doce" ? r.ref.includes("s") : /[aj]/.test(r.ref) && !r.ref.includes("s")) && (!v.semCarne || semCarne(r)), nossas = RECEITAS.filter(ok);
  return [...new Map([...embaralha(nossas.filter(ehEspecial), semente), ...embaralha(nossas.filter((r) => !ehEspecial(r)), semente), ...amostra(semente, { evitar, panelas }).filter(ok)].map((r) => [r.id, r])).values()];
}
/** Um prato e os doces pedidos. O que a pessoa já escolheu fica, se ainda servir. */
export function montaVisita(v, op = {}) {
  const pratos = opcoesDaVisita(v, "prato", op), doces = opcoesDaVisita(v, "doce", op), eraP = v.ids[0], eraD = v.ids.slice(1), serve = (id, tipo) => { const r = id && receitaDe(id); return r && serveA(r, op) && (tipo === "doce") === r.ref.includes("s") && (!v.semCarne || semCarne(r)); };
  const p = serve(eraP, "prato") ? eraP : pratos[0]?.id, ds = [...new Set([...eraD.filter((id) => serve(id, "doce")), ...doces.map((r) => r.id)])].slice(0, v.doces);
  return [p, ...ds].filter(Boolean);
}
/** Quem leva o quê: do mais caro para o mais barato, sempre para quem está gastando menos. O que a pessoa já trocou de mão fica. */
export function divideCompra(compra, nomes, leva = {}) {
  if (!nomes.length) return {}; const soma = new Map(nomes.map((n) => [n, 0])), o = {};
  for (const x of compra) if (soma.has(leva[x.ing])) { o[x.ing] = leva[x.ing]; soma.set(leva[x.ing], soma.get(leva[x.ing]) + x.centavos); }
  for (const x of [...compra].sort((a, b) => b.centavos - a.centavos)) if (!o[x.ing]) { const n = [...soma].sort((a, b) => a[1] - b[1])[0][0]; o[x.ing] = n; soma.set(n, soma.get(n) + x.centavos); }
  return o;
}
export const quantoDe = (x) => (x.un === "kg" ? `${String(x.qtd).replace(".", ",")} kg de ${nomeCurto(x.ing).toLowerCase()}` : `${x.qtd > 1 ? `${x.qtd} × ` : ""}${x.nome}`);
export function textoDaVisita(ids, gente, compra, leva, nomes) {
  return [`🍽️ Comida para ${gente} pessoas: ${ids.map((id) => receitaDe(id).nome).join(", ")}.`, ...nomes.map((n) => { const l = compra.filter((x) => leva[x.ing] === n); return `${n}: ${l.length ? l.map(quantoDe).join(", ") : "só a companhia"}.`; })].join("\n");
}

export function criaReceber({ $, esc, brl, tela, cada, chip, emo, detalhe, le, grava, opcoes, abreReceita, compras, manda, toast, hoje, fecha, tempo = (r) => `${r.min} min` }) {
  let txt = "", vez = 0;
  const visita = () => { const v = limpaVisita(le()); return { ...v, ids: montaVisita(v, { ...opcoes(), semente: semente() }) }; };
  const semente = () => Number(hoje().replace(/-/g, "")) + vez, poe = (m) => grava({ ...visita(), ...m });
  const refaz = (fn) => { const y = $("dlg").scrollTop; fn(); $("dlg").scrollTop = y; };
  const conta = (v) => detalhe(v.ids, porcoesDaVisita(v)), pessoas = (v) => v.a + v.c;
  const passo = (k, nome, n, min, max) => `<div class="ag-quem"><button type="button" data-g="${k}" data-d="-1" aria-label="Menos ${nome.toLowerCase()}"${n > min ? "" : " disabled"}>−</button><b role="status">${n} ${n === 1 ? nome.replace(/s$/, "").toLowerCase() : nome.toLowerCase()}</b><button type="button" data-g="${k}" data-d="1" aria-label="Mais ${nome.toLowerCase()}"${pessoas(visita()) < MAX_GENTE && n < max ? "" : " disabled"}>+</button></div>`;
  function abrir() {
    const v = visita(), d = conta(v), g = pessoas(v);
    if (!v.ids.length) return tela(`<h3>Receber gente</h3><p class="rc-nota">Nenhum prato serve com o que você evita. Mude em Comida da semana.</p>`, fecha);
    tela(`<h3>Receber gente</h3>${passo("a", "Adultos", v.a, 1, MAX_GENTE)}${passo("c", "Crianças", v.c, 0, MAX_GENTE)}
      <div class="rc-chips" role="group" aria-label="Doces">${[[0, "Sem doce"], [1, "1 doce"], [2, "2 doces"]].map(([k, n]) => chip("data-doces", String(k), n, v.doces === k)).join("")}${chip("data-semc", "1", "Sem carne", v.semCarne)}</div>
      <ul class="rc-pratos">${v.ids.map((id, i) => { const r = receitaDe(id); return `<li class="rc-prato"><button type="button" class="rc-abre" data-vr="${i}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><small>${i ? "Doce" : "Prato"} · ${tempo(r)}</small><b>${esc(r.nome)}</b></span></button><button type="button" class="rc-troca" data-vt="${i}" aria-label="Trocar ${esc(r.nome)}">Trocar</button></li>`; }).join("")}</ul>
      <div class="rc-heroi"><small>Compra para ${g} ${g === 1 ? "pessoa" : "pessoas"}, preço estimado</small><b class="rc-num">${brl(d.total)}</b><p>${brl(d.total / g)} por pessoa</p></div>
      ${d.compra.length ? `<button class="btn" type="button" id="reDivide">Cada um leva uma coisa</button>` : ""}
      <div class="rc-pe"><button class="btn primary" type="button" id="reCompra">Ver o que comprar</button></div>`, fecha);
    cada("[data-g]", (b) => { const k = b.dataset.g, n = Number(b.dataset.d); poe({ [k]: v[k] + n }); refaz(abrir); $("dlgBody").querySelector(`[data-g="${k}"][data-d="${n}"]`)?.focus({ preventScroll: true }); });
    cada("[data-doces]", (b) => { poe({ doces: Number(b.dataset.doces) }); refaz(abrir); }); cada("[data-semc]", () => { poe({ semCarne: !v.semCarne }); refaz(abrir); });
    cada("[data-vr]", (b) => { poe({}); abreReceita(v.ids[Number(b.dataset.vr)], abrir, { a: v.a, c: v.c }); });
    cada("[data-vt]", (b) => { txt = ""; trocar(Number(b.dataset.vt)); });
    $("reCompra").onclick = () => { poe({}); compras(v.ids, porcoesDaVisita(v), abrir); };
    if ($("reDivide")) $("reDivide").onclick = () => { poe({}); dividir(); };
  }
  function trocar(i) {
    const v = visita(), tipo = i ? "doce" : "prato", op = opcoes(), gente = porcoesDaVisita(v);
    const acha = () => (txt.trim() ? procura(txt, { ...op, ok: (r) => (tipo === "doce") === r.ref.includes("s") && (tipo === "doce" || /[aj]/.test(r.ref)) && (!v.semCarne || semCarne(r)) }) : opcoesDaVisita(v, tipo, { ...op, semente: semente() })).filter((r) => !v.ids.includes(r.id)).slice(0, 20);
    const lista = () => { const l = acha(); return l.length ? `<ul class="rc-pratos">${l.map((r) => `<li class="rc-prato"><button type="button" class="rc-abre" data-usa="${r.id}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><b>${esc(r.nome)}</b><small>${tempo(r)} · ${brl(custoDaCompra([r.id], { pessoas: gente, casa: op.casa, precos: op.precos, despensa: op.despensa }))} na compra</small></span></button></li>`).join("")}</ul>` : `<p class="rc-nota">Não achei. Tente outra palavra.</p>`; };
    tela(`<h3>${i ? "Qual doce?" : "Qual prato?"}</h3><input class="in" id="reBusca" type="search" value="${esc(txt)}" placeholder="${i ? "Pudim, mousse, bolo…" : "Lasanha, feijoada, estrogonofe…"}" aria-label="Procurar" autocomplete="off" enterkeyhint="search"><div id="reLista">${lista()}</div>${txt ? "" : `<button class="btn" type="button" id="reOutras">Mostrar outros</button>`}`, abrir);
    const liga = () => cada("[data-usa]", (b) => { const ids = [...v.ids]; ids[i] = b.dataset.usa; poe({ ids }); abrir(); }); liga();
    let espera = 0; $("reBusca").addEventListener("input", (ev) => { txt = ev.target.value; clearTimeout(espera); espera = setTimeout(() => { if (!$("reLista")) return; $("reLista").innerHTML = lista(); if ($("reOutras")) $("reOutras").hidden = Boolean(txt.trim()); liga(); }, 160); });
    if ($("reOutras")) $("reOutras").onclick = () => { poe({}); vez++; trocar(i); };
  }
  function dividir() {
    const v = visita(), d = conta(v), leva = divideCompra(d.compra, v.nomes, v.leva), total = (n) => d.compra.filter((x) => leva[x.ing] === n).reduce((t, x) => t + x.centavos, 0) / 100;
    tela(`<h3>Cada um leva uma coisa</h3><label class="f">Quem vem?<input class="in" id="reNomes" maxlength="300" value="${esc(v.nomes.join(", "))}" placeholder="Ana, Beto, Carla" autocomplete="off" enterkeyhint="done"></label>
      ${v.nomes.length ? `<p class="rc-info">Toque no item para passar a outra pessoa.</p>${v.nomes.map((n) => { const l = d.compra.filter((x) => leva[x.ing] === n); return `<section class="re-quem"><h4><span>${esc(n)}</span><b>${brl(total(n))}</b></h4>${l.length ? `<ul class="rc-pratos">${l.map((x) => `<li class="rc-prato"><button type="button" class="rc-abre" data-passa="${x.ing}" aria-label="${esc(quantoDe(x))}. Está com ${esc(n)}. Passar a outra pessoa">${emo(desenhoDaCompra(x.nome))}<span class="rc-tx"><b>${esc(quantoDe(x))}</b></span></button></li>`).join("")}</ul>` : `<p class="hint">Ainda sem item.</p>`}</section>`; }).join("")}
      <div class="rc-pe"><button class="btn primary" type="button" id="reEnvia">Enviar a divisão</button></div>` : `<p class="rc-info">Escreva os nomes, separados por vírgula. O app divide a compra por igual.</p><button class="btn primary" type="button" id="reFaz">Dividir</button>`}`, abrir);
    const nomes = () => { const era = v.nomes.join("|"), l = limpaVisita({ nomes: $("reNomes").value.split(/,|;|\n| e /) }).nomes; if (l.join("|") === era) return false; poe({ nomes: l, leva: {} }); return true; };
    $("reNomes").onchange = () => { if (nomes()) dividir(); }; if ($("reFaz")) $("reFaz").onclick = () => { if (nomes()) dividir(); else { toast("Escreva pelo menos um nome."); $("reNomes").focus(); } };
    cada("[data-passa]", (b) => { const k = b.dataset.passa, n = v.nomes[(v.nomes.indexOf(leva[k]) + 1) % v.nomes.length]; poe({ leva: { ...leva, [k]: n } }); refaz(dividir); toast(`Agora está com ${n}.`); });
    if ($("reEnvia")) $("reEnvia").onclick = () => manda(textoDaVisita(v.ids, pessoas(v), d.compra, leva, v.nomes));
  }
  return { abrir };
}
