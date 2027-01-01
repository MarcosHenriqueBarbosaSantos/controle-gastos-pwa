/* ---------- Estoque da casa ----------
   O que a pessoa tem, com a quantidade. A compra paga soma a embalagem inteira; o prato feito dá baixa sozinho.
   As quantidades dos ingredientes ficam em S.prefs.despensa ({ ing: { q, em } }); aqui entram o que acabou e o que não é de receita
   (detergente, papel), em S.prefs.estoque = { acabou: [ing], outros: { nome: { nome, nivel } } }. */
import { INGREDIENTES, ingredienteDoNome, limpaDespensa, acabando, textoDaMedida, nomeCurto, ehApoio, quantoComprar } from "./receitas.js";
import { medidaDeCozinha, pesoDaMedida } from "./preparo.js";
import { entendeCozinha } from "./cozinha.js";
import { desenhoDaCompra } from "./desenhos.js";
import { emo as icone } from "./areas.js";
import { separaItens, normalizaNome } from "./mercado.js";

export const MAX_OUTROS = 200;
/** Sempre usável: ingrediente que existe, nível 0 (acabou), 1 (acabando) ou 2 (tem). */
export function limpaEstoque(e) {
  const o = e && typeof e === "object" ? e : {}, outros = {};
  for (const [k, x] of Object.entries(o.outros && typeof o.outros === "object" ? o.outros : {}).slice(0, MAX_OUTROS)) if (x?.nome) outros[k] = { nome: String(x.nome).slice(0, 40), nivel: [0, 1, 2].includes(x.nivel) ? x.nivel : 2 };
  return { acabou: [...new Set((Array.isArray(o.acabou) ? o.acabou : []).filter((k) => Object.hasOwn(INGREDIENTES, k)))], outros };
}
/** A despensa mudou: o que saiu dela acabou; o que voltou não está mais acabado. `antes` pode ter coisa fresca vencida, que também conta como acabada. */
export function depoisDaBaixa(e, antes, depois) {
  const l = limpaEstoque(e), tem = new Set(Object.keys(depois));
  return { ...l, acabou: [...new Set([...l.acabou, ...Object.keys(antes || {}).filter((k) => Object.hasOwn(INGREDIENTES, k))])].filter((k) => !tem.has(k)) };
}
/** Compra paga: o que não é ingrediente de receita entra pelo nome. */
export function guardaOutros(e, itens, ehIngrediente) {
  const l = limpaEstoque(e), outros = { ...l.outros };
  for (const x of itens) { const n = normalizaNome(x.nome); if (n && !ehIngrediente(x.nome) && (outros[n] || Object.keys(outros).length < MAX_OUTROS)) outros[n] = { nome: String(x.nome).slice(0, 40), nivel: 2 }; }
  return { ...l, outros };
}
/** O ingrediente dá para esta receita? "tem" (chega ou a pessoa disse que tem), "pouco" (tem, mas falta), "acabou" ou "" (o app não sabe). */
export function daParaReceita(k, precisa, { despensa = {}, casa = [], acabou = [] } = {}) {
  const q = despensa[k] || 0;
  if (q > 0) return q >= precisa * 0.95 ? { s: "tem", q } : { s: "pouco", q, falta: precisa - q };
  return casa.includes(k) ? { s: "tem", q: 0 } : acabou.includes(k) ? { s: "acabou", q: 0 } : { s: "", q: 0 };
}
/** O que está em casa mas não chega para `pessoas`: { ing: quanto tem }. É o que impede "você tem tudo" com 2 colheres de arroz. */
export const naoChega = (r, pessoas, despensa = {}) => Object.keys(r.ing).filter((k) => despensa[k] > 0 && despensa[k] < r.ing[k] * Math.max(0.5, pessoas) * 0.95);
/** As medidas que a pessoa pode usar para dizer quanto tem, com o tamanho de cada uma. */
export function medidasPara(k) {
  const g = INGREDIENTES[k], m = pesoDaMedida(k), l = [];
  if (g.med === "g" || g.med === "ml") l.push([g.med, g.med === "g" ? "gramas" : "ml", 1], g.med === "g" ? ["kg", "quilos", 1000] : ["L", "litros", 1000]);
  else l.push([g.med, g.med === "un" ? "unidades" : g.med === "porção" ? "porções" : `${g.med}s`, 1]);
  if (m?.xic) l.push(["xic", "xícaras", m.xic], ["cs", "colheres de sopa", m.cs]);
  return l;
}
/** O texto digitado vira ingredientes (o app sabe a quantidade) e outros itens (só tem, acabando, acabou). */
const NAO_E = /sabonete|sab[aã]o|shampoo|xampu|condicionador|detergente|papel|ra[cç][aã]o|palha|ingl[eê]s|suco|sorvete|refrigerante|molho de pimenta|^doce de|creme (dental|de barbear|para)|biscoito recheado|leite (em p[oó]|fermentado)/i;
const QTD = "(\\d+(?:\\.\\d+)?) ?(kg|quilos?|gramas?|g|ml|litros?|l)?";
/** `qtds` = quanto a pessoa disse que tem de cada um; `acabou` = o que ela disse que acabou. */
export function entendeEstoque(txt) {
  const ings = [], outros = [], qtds = {}, acabou = [], acabouOutros = [];
  for (const cru of separaItens(String(txt || "").replace(/(\d),(\d)/g, "$1.$2")).nomes) {
    const fim = /^(?:acabou|acabaram|sem|falta|faltam|faltou|n[aã]o t(?:em|enho|emos))\s+/i, zero = fim.test(cru); let n = cru.replace(fim, "").replace(/^(?:tenho|tem|temos)\s+/i, "").replace(/^(?:o|a|os|as|um|uma|mais)\s+/i, "").trim(), q = 0, un = "";
    const m = n.match(new RegExp(`^${QTD}\\s+(?:de\\s+)?(.+)$`, "i")), f = m ? null : n.match(new RegExp(`^(.+?)\\s+${QTD}$`, "i"));
    if (m) [, q, un, n] = m; else if (f) [, n, q, un] = f;
    const k = NAO_E.test(n) ? "" : ingredienteDoNome(n) || entendeCozinha(`tenho ${n}`).tenho[0];
    if (!k) { if (normalizaNome(n)) (zero ? acabouOutros : outros).push(n); continue; }
    if (zero) { if (!acabou.includes(k)) acabou.push(k); continue; }
    if (!ings.includes(k)) ings.push(k);
    const g = INGREDIENTES[k], v = Number(q), peso = ["g", "ml"].includes(g.med), certo = un ? (peso ? v * (/^(kg|q|l)/i.test(un) ? 1000 : 1) : 0) : g.un === "kg" && peso ? 0 : peso ? v * g.vem : v;
    if (certo > 0 && certo <= g.vem * 60) qtds[k] = certo;
  }
  return { ings: ings.filter((k) => !acabou.includes(k)), outros, qtds, acabou, acabouOutros };
}

export function criaEstoque({ $, esc, tela, cada, toastDesfazer, prefs, salvaPrefs, hoje, grava, casa, anotaNaLista, daLista, ouvir, sinal }) {
  const crua = () => prefs().despensa || {}, desp = () => limpaDespensa(crua(), hoje()), est = () => depoisDaBaixa(prefs().estoque, crua(), desp());
  /** O único lugar que grava a despensa: cuida também do que acabou e do "tenho" sem quantidade. */
  const poe = (d) => {
    const antes = crua(), novo = limpaDespensa(d, hoje()); prefs().estoque = depoisDaBaixa(prefs().estoque, antes, novo); prefs().despensa = novo;
    const c = casa(), resto = c.filter((k) => !novo[k]); if (resto.length !== c.length) grava({ casa: resto }); else salvaPrefs();
  };
  const foto = () => JSON.stringify([crua(), prefs().estoque || null, casa()]), volta = (f) => { const [d, e, c] = JSON.parse(f); prefs().despensa = d; if (e) prefs().estoque = e; else delete prefs().estoque; grava({ casa: c }); };
  const muda = (msg, fn, depois) => { const f = foto(); fn(); depois(); toastDesfazer(msg, () => { volta(f); if ($("esRoot")) abrir(sai); }); };
  let sai = () => {};
  const emo = (n) => `<i class="emo" aria-hidden="true">${desenhoDaCompra(n)}</i>`, naLista = (nome) => { const i = ingredienteDoNome(nome); return daLista().some((x) => normalizaNome(x.nome) === normalizaNome(nome) || (i && ingredienteDoNome(x.nome) === i)); };
  const itemLista = (k) => ({ ing: k, nome: INGREDIENTES[k].nome, un: INGREDIENTES[k].un, qtd: quantoComprar(k, INGREDIENTES[k].vem * 0.5), ref: INGREDIENTES[k].preco });

  function abrir(voltar = sai) {
    sai = voltar; const d = desp(), e = est(), c = casa().filter((k) => !d[k] && !ehApoio(k)), pouco = acabando(d), tem = Object.keys(d).filter((k) => !pouco.includes(k)).sort((a, b) => nomeCurto(a).localeCompare(nomeCurto(b), "pt-BR")), O = Object.entries(e.outros);
    const zero = e.acabou.filter((k) => !c.includes(k)), oz = O.filter(([, x]) => x.nivel === 0), op = O.filter(([, x]) => x.nivel === 1), ot = O.filter(([, x]) => x.nivel === 2);
    const compra = [...[...zero, ...pouco].filter((k) => !naLista(INGREDIENTES[k].nome)).map(itemLista), ...[...oz, ...op].filter(([, x]) => !naLista(x.nome)).map(([, x]) => ({ nome: x.nome, un: "", qtd: 1 }))];
    const barra = (k) => `<span class="es-barra" aria-hidden="true"><i style="width:${Math.max(5, Math.min(100, Math.round((100 * d[k].q) / INGREDIENTES[k].vem)))}%"></i></span>`;
    const li = (k, txt, cls = "") => `<li><button type="button" class="es-item ${cls}" data-es="${k}">${emo(INGREDIENTES[k].nome)}<span><b>${esc(nomeCurto(k))}</b><small>${esc(txt)}</small>${d[k] ? barra(k) : ""}</span></button></li>`;
    const lo = ([k, x], cls = "") => `<li><button type="button" class="es-item ${cls}" data-eo="${esc(k)}">${emo(x.nome)}<span><b>${esc(x.nome)}</b><small>${["Acabou", "Acabando", "Tem"][x.nivel]}</small></span></button></li>`;
    const quanto = (k) => { const m = medidaDeCozinha(k, d[k].q); return `${textoDaMedida(k, d[k].q)}${m && d[k].q < INGREDIENTES[k].vem * 0.5 ? ` (${m})` : ""}`; };
    const grupo = (t, h, cls = "") => (h ? `<section class="es-grupo ${cls}"><h4>${t}</h4><ul>${h}</ul></section>` : "");
    const nada = !zero.length && !pouco.length && !tem.length && !c.length && !O.length;
    tela(`<div id="esRoot"><h3>Estoque de casa</h3><p class="rc-info">${nada ? "Escreva o que você tem. Depois, o app soma o que você compra e desconta o que cozinha." : "Toque em um item para mudar quanto tem."}${sinal("com-estoque")}</p>
      <form id="esForm" class="ag-form" autocomplete="off"><input class="in" id="esTxt" placeholder="Arroz, ovo, detergente" aria-label="O que você tem em casa" enterkeyhint="done" maxlength="3000">${ouvir ? `<button type="button" class="ag-mic" id="esMic" aria-label="Falar o que tem">${icone("🎤")}</button>` : ""}<button class="btn${compra.length ? "" : " primary"}" type="submit">Pôr no estoque</button></form><p class="ml-voz" id="esOuve" role="status" aria-live="polite" hidden><span>Ouvindo… diga o que você tem.</span></p>
      ${compra.length ? `<button class="btn primary es-compra" type="button" id="esLista">Pôr ${compra.length === 1 ? "1 item" : `${compra.length} itens`} na lista de mercado</button>` : ""}
      ${grupo("Acabou", zero.map((k) => li(k, naLista(INGREDIENTES[k].nome) ? "Já está na lista" : "Acabou", "zero")).join("") + oz.map((x) => lo(x, "zero")).join(""), "mal")}
      ${grupo("Está acabando", pouco.map((k) => li(k, quanto(k), "pouco")).join("") + op.map((x) => lo(x, "pouco")).join(""))}
      ${grupo("Quanto tem?", c.map((k) => li(k, "Toque e diga quanto")).join(""))}
      ${grupo("Em casa", tem.map((k) => li(k, quanto(k))).join("") + ot.map((x) => lo(x)).join(""))}
      ${nada ? "" : `<button class="btn" type="button" id="esCozinha">O que dá para cozinhar com isso</button>`}</div>`, sai);
    const entra = (t) => {
      const { ings, outros, qtds, acabou, acabouOutros } = entendeEstoque(t), n = ings.length + outros.length, z = acabou.length + acabouOutros.length; if (!n && !z) return $("esTxt")?.focus();
      if (ings.length === 1 && n === 1 && !z && !qtds[ings[0]]) return folha(ings[0]);
      muda([n ? `${n} ${n === 1 ? "item" : "itens"} no estoque` : "", z ? `${z} ${z === 1 ? "acabou" : "acabaram"}` : ""].filter(Boolean).join(" · ") + ".", () => {
        const d = { ...desp() }; for (const [k, q] of Object.entries(qtds)) d[k] = { q, em: hoje() }; for (const k of acabou) delete d[k]; poe(d);
        const l = limpaEstoque(prefs().estoque), o = { ...l.outros }; for (const n of outros) if (Object.keys(o).length < MAX_OUTROS) o[normalizaNome(n)] = { nome: n.slice(0, 40), nivel: 2 }; for (const n of acabouOutros) if (o[normalizaNome(n)] || Object.keys(o).length < MAX_OUTROS) o[normalizaNome(n)] = { nome: n.slice(0, 40), nivel: 0 };
        prefs().estoque = { acabou: [...new Set([...l.acabou.filter((k) => !ings.includes(k)), ...acabou])], outros: o }; grava({ casa: [...new Set([...casa(), ...ings.filter((k) => !desp()[k])])].filter((k) => !acabou.includes(k)) });
      }, () => abrir());
    };
    $("esTxt").addEventListener("paste", (ev) => { const t = ev.clipboardData?.getData("text") || ""; if (!/\n/.test(t.trim())) return; ev.preventDefault(); $("esTxt").value = t.split(/\n/).map((x) => x.replace(/^[\s\-–•*·]+|[\s:;,]+$/g, "")).filter(Boolean).join(", "); });   // v421: lista colada entra inteira
    $("esForm").addEventListener("submit", (ev) => { ev.preventDefault(); entra($("esTxt").value.trim().replace(/\bmeia d[uú]zia( de)?\b/gi, "6").replace(/\b(uma )?d[uú]zia( de)?\b/gi, "12")); });
    if ($("esMic")) $("esMic").onclick = () => ouvir({ mostra: (on) => { if ($("esOuve")) { $("esOuve").hidden = !on; $("esMic").classList.toggle("ativo", on); } }, parcial: (t) => { if ($("esOuve")) $("esOuve").firstElementChild.textContent = `“${t}”`; }, texto: (t) => { if ($("esForm")) entra(t); } });
    if ($("esLista")) $("esLista").onclick = () => { anotaNaLista(compra); abrir(); };
    if ($("esCozinha")) $("esCozinha").onclick = () => cozinhar();
    cada("[data-es]", (b) => folha(b.dataset.es)); cada("[data-eo]", (b) => folhaOutro(b.dataset.eo));
  }
  let cozinhar = () => {};
  /** Quanto tem deste ingrediente: quatro toques, ou a quantidade exata na medida que a pessoa preferir. */
  function folha(k) {
    const g = INGREDIENTES[k], q = desp()[k]?.q || 0, emb = textoDaMedida(k, g.vem), ops = [["0", "Acabou", ""], ["0.15", "Só um pouco", textoDaMedida(k, g.vem * 0.15)], ["0.5", "Metade", textoDaMedida(k, g.vem * 0.5)], ["1", "Cheio", emb], ["2", "2 cheios", textoDaMedida(k, g.vem * 2)]].filter(([f]) => g.vem >= 4 || f === "0" || Number(f) >= 1), ms = medidasPara(k);
    tela(`<div id="esRoot"><h3>${emo(g.nome)} ${esc(nomeCurto(k))}</h3><p class="rc-info">${q ? `Agora: ${esc(textoDaMedida(k, q))}` : "Quanto você tem?"}</p>
      <div class="es-ops">${ops.map(([f, n, t]) => `<button type="button" class="btn" data-eq="${f}"><b>${n}</b>${t ? `<small>${esc(t)}</small>` : ""}</button>`).join("")}</div>
      <form id="esQ" class="es-q" autocomplete="off"><label for="esNum">Ou a quantidade certa</label><div><input class="in" id="esNum" inputmode="decimal" placeholder="Ex.: 2" maxlength="7"><select class="in" id="esMed" aria-label="Medida">${ms.map(([v, n], i) => `<option value="${i}"${ms.length > 3 ? (v === "xic" ? " selected" : "") : ""}>${n}</option>`).join("")}</select></div><p class="form-msg" id="esMsg" role="alert"></p><button class="btn primary" type="submit">Guardar</button></form>
      ${q || est().acabou.includes(k) || casa().includes(k) ? `<button class="link" type="button" id="esTira">Tirar do estoque</button>` : ""}</div>`, () => abrir());
    const guarda = (v) => muda(v > 0 ? `${nomeCurto(k)}: ${textoDaMedida(k, v)}.` : `${nomeCurto(k)} acabou.`, () => {
      const d = { ...desp() }; if (v > 0) { d[k] = { q: v, em: hoje() }; poe(d); }
      else { delete d[k]; poe(d); const l = limpaEstoque(prefs().estoque); prefs().estoque = { ...l, acabou: [...new Set([...l.acabou, k])] }; grava({ casa: casa().filter((x) => x !== k) }); }
    }, () => abrir());
    cada("[data-eq]", (b) => guarda(Number(b.dataset.eq) * g.vem));
    $("esQ").addEventListener("submit", (ev) => { ev.preventDefault(); const n = Number($("esNum").value.trim().replace(",", ".")), v = n * ms[Number($("esMed").value)][2]; if (!(n > 0) || v > g.vem * 60) { $("esMsg").textContent = n > 0 ? "Quantidade grande demais. Confira a medida." : "Escreva um número, como 2 ou 1,5."; return $("esNum").focus(); } guarda(Math.max(v, g.vem * 0.021)); });
    if ($("esTira")) $("esTira").onclick = () => muda(`${nomeCurto(k)} saiu do estoque.`, () => { const d = { ...desp() }; delete d[k]; poe(d); const l = limpaEstoque(prefs().estoque); prefs().estoque = { ...l, acabou: l.acabou.filter((x) => x !== k) }; grava({ casa: casa().filter((x) => x !== k) }); }, () => abrir());
  }
  function folhaOutro(k) {
    const x = est().outros[k]; if (!x) return abrir();
    tela(`<div id="esRoot"><h3>${emo(x.nome)} ${esc(x.nome)}</h3><p class="rc-info">Como está?</p><div class="es-ops">${[[2, "Tem"], [1, "Está acabando"], [0, "Acabou"]].map(([n, t]) => `<button type="button" class="btn" data-en="${n}" aria-pressed="${x.nivel === n}"><b>${t}</b></button>`).join("")}</div><button class="link" type="button" id="esTira">Tirar do estoque</button></div>`, () => abrir());
    const poeO = (v, msg) => muda(msg, () => { const l = est(), o = { ...l.outros }; if (v === null) delete o[k]; else o[k] = { ...x, nivel: v }; prefs().estoque = { ...l, outros: o }; salvaPrefs(); }, () => abrir());
    cada("[data-en]", (b) => poeO(Number(b.dataset.en), `${x.nome}: ${["acabou", "acabando", "tem"][Number(b.dataset.en)]}.`)); $("esTira").onclick = () => poeO(null, `${x.nome} saiu do estoque.`);
  }
  /** Acabou no meio da receita: sai do estoque e fica marcado. Devolve o desfazer. */
  const acabou = (k) => { const f = foto(), d = { ...desp() }; delete d[k]; poe(d); const l = limpaEstoque(prefs().estoque); prefs().estoque = { ...l, acabou: [...new Set([...l.acabou, k])] }; grava({ casa: casa().filter((x) => x !== k) }); return () => volta(f); };
  return { abrir, acabou, poe, folha, est, desp, cozinha: (fn) => { cozinhar = fn; },
    comprou: (itens, ehIng) => { prefs().estoque = guardaOutros(prefs().estoque, itens, ehIng); },
    /** Para a lista de mercado: "Tem em casa: 800 g". "" quando não tem ou o app não sabe. */
    temEmCasa: (nome) => { const n = normalizaNome(nome), d = desp(), k = ingredienteDoNome(nome); if (d[k]) return textoDaMedida(k, d[k].q); return est().outros[n]?.nivel === 2 ? "sim" : ""; } };
}
