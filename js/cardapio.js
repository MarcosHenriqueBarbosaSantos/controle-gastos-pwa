/* ---------- Receitas, dentro do Mercado ----------
   Cinco perguntas (para quem, quando, o que evitar, o que já tem, quanto) e sai a semana, com a compra pronta.
   As contas e as receitas estão em js/receitas.js; aqui é só a tela. O que a pessoa escolhe fica em S.prefs.cardapio. */
import { INGREDIENTES, REFEICOES, EVITAR, PANELAS, TEMPEROS, receitaDe, receitasQueServem, montaSemana, trocasPara, itensDaCompra, precosDosIngredientes, custoDaCompra, custoPorPessoa,
  receitasComOQueTenho, ehApoio, textoDaMedida, nomeCurto, linkMaisReceitas, faixaDaSemana, fraseDoValor, compraDetalhada, fraseDoUso, marcaDaCompra, precosDaPessoa, precosDigitados, compraDoPratoAMais } from "./receitas.js";
import { desenhoDaCompra, desenhoDaReceita } from "./desenhos.js";

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const GRUPOS = [
  ["Básico", ["arroz", "feijao", "macarrao", "oleo", "acucar", "cafe", "trigo", "fuba", "flocao", "tapioca", "mandiocaf", "aveia", "lentilha", "molho", "milho", "fermento"]],
  ["Carnes e ovos", ["ovo", "frango", "peito", "moida", "acem", "calabresa", "bisteca", "sardinha", "presunto"]],
  ["Leite e pão", ["leite", "mucarela", "requeijao", "creme", "margarina", "pao", "forma"]],
  ["Legumes e frutas", ["alho", "cebola", "tomate", "batata", "cenoura", "abobrinha", "mandioca", "repolho", "couve", "alface", "banana", "limao"]],
];
export const MERCADOS_COMUNS = ["Assaí", "Atacadão", "Carrefour", "Extra", "Pão de Açúcar", "Dia"];
const DES_REF = { c: "☕", a: "🍛", j: "🌙" }, DES_EV = { boi: "🥩", porco: "🥓", frango: "🍗", peixe: "🐟", ovo: "🥚", leite: "🥛", gluten: "🌾" }, DES_PAN = { forno: "🔥", pressao: "🍲" };
const TEMPOS = [[0, "Tanto faz"], [20, "Até 20 min"], [40, "Até 40 min"]], VEG = ["boi", "porco", "frango", "peixe"];
const emo = (d) => `<i class="emo" aria-hidden="true">${d}</i>`;
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const diaDaSemana = (iso) => new Date(iso + "T12:00:00").getDay();

/** Deixa o cardápio guardado sempre usável: receita que não existe mais e valor estranho caem fora. */
export function limpaCardapio(c) {
  const o = c && typeof c === "object" ? c : {}, lista = (v, ok) => (Array.isArray(v) ? [...new Set(v.filter(ok))] : []);
  const refeicoes = lista(o.refeicoes, (x) => REFEICOES[x]), semana = lista(o.semana, (x) => Number.isInteger(x) && x >= 0 && x <= 6);
  return {
    orcamento: Math.min(2000, Math.max(0, Math.round(Number(o.orcamento) || 0))), pessoas: Math.min(10, Math.max(1, Math.round(Number(o.pessoas) || 1))),
    criancas: Math.min(10, Math.max(0, Math.round(Number(o.criancas) || 0))), tempo: TEMPOS.some(([t]) => t === o.tempo) ? o.tempo : 0,
    refeicoes: refeicoes.length ? refeicoes : ["a", "j"], semana: semana.length ? semana : [0, 1, 2, 3, 4, 5, 6],
    evitar: lista(o.evitar, (x) => EVITAR.some(([k]) => k === x)), panelas: Array.isArray(o.panelas) ? lista(o.panelas, (x) => PANELAS.some(([k]) => k === x)) : ["forno", "pressao"],
    casa: lista(o.casa, (x) => INGREDIENTES[x]), semente: Number(o.semente) || 1, cabe: o.cabe !== false, aprovada: typeof o.aprovada === "string" ? o.aprovada.slice(0, 900) : "",
    slots: (Array.isArray(o.slots) ? o.slots : []).filter((s) => s && receitaDe(s.id) && REFEICOES[s.ref] && /^\d{4}-\d{2}-\d{2}$/.test(s.data || "")).slice(0, 21).map((s) => ({ data: s.data, ref: s.ref, id: s.id, feito: Boolean(s.feito) })),
  };
}
/** Criança conta meia porção. */
export const porcoes = (c) => c.pessoas + c.criancas / 2;
/** Os próximos 7 dias que a pessoa escolheu. Depois das 15 h, a semana começa amanhã. */
export function datasDaSemana(hojeISO, hora, semana) {
  const ini = hora >= 15 ? 1 : 0; return Array.from({ length: 7 }, (_, i) => somaDias(hojeISO, ini + i)).filter((d) => semana.includes(diaDaSemana(d)));
}

export function criaCardapio({ $, esc, brl, ico, openDlg, voltaPasso, toast, toastDesfazer, hoje, prefs, salvaPrefs, mercado, mercados, escolheMercado, noMes, poeNaLista, naLista, daLista, uso }) {
  let passo = 0, filtro = "", soTenho = false, mercadoTocado = "";
  const le = () => limpaCardapio(prefs().cardapio), grava = (m) => { prefs().cardapio = { ...le(), ...m }; salvaPrefs(); };
  const alterna = (l, x) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  const precos = () => { const m = mercados(); return { ...precosDosIngredientes(m.atual, m.base), ...precosDigitados(daLista()) }; };
  const abas = `<div class="mot-abas rc-abas" role="group" aria-label="Mercado"><button type="button" id="rcLista" aria-pressed="false">Lista</button><button type="button" aria-pressed="true">Receitas</button></div>`;
  /** `volta`: o que o Voltar (o de cima e o do celular) faz nesta tela. Sem ele, fecha o Mercado. */
  const tela = (html, volta = null) => { openDlg(`<div id="rcRoot" class="rcx">${volta ? `<button type="button" class="link rc-volta" id="rcVoltar">‹ Voltar</button>` : ""}${html}</div>`); voltaPasso(volta); if ($("rcVoltar")) $("rcVoltar").onclick = () => volta(); $("dlg").scrollTop = 0; if ($("rcLista")) $("rcLista").onclick = () => mercado(); };
  const cada = (sel, fn) => $("dlgBody").querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
  const chip = (attr, k, rot, on, des = "") => `<button type="button" class="rc-chip" ${attr}="${esc(k)}" aria-pressed="${Boolean(on)}">${des ? emo(des) : ""}${esc(rot)}</button>`;
  const quando = (d) => { const n = `${DIAS[diaDaSemana(d)]} ${d.slice(8)}/${d.slice(5, 7)}`; return d === hoje() ? `Hoje, ${n}` : d === somaDias(hoje(), 1) ? `Amanhã, ${n}` : n[0].toUpperCase() + n.slice(1); };
  const opcoesDaConta = (c) => ({ pessoas: porcoes(c), casa: c.casa, precos: precos() });
  const totalDe = (c) => custoDaCompra(c.slots.map((s) => s.id), opcoesDaConta(c));

  function inicio() {
    const c = le(); if (!c.slots.length) { tela(`<h3>Mercado</h3>${abas}
      <div class="rc-heroi"><b>O que comer esta semana?</b><p>Diga quanto quer gastar e o app sugere as receitas.</p><button class="btn primary" type="button" id="rcMontar">Montar minha semana</button></div>${atalhos()}`); return ligaInicio(); }
    const compra = compraDetalhada(c.slots.map((s) => s.id), opcoesDaConta(c)), total = compra.total, sobra = Math.round((c.orcamento - total) * 100) / 100, dias = [...new Set(c.slots.map((s) => s.data))], passou = dias[dias.length - 1] < hoje();
    const jaFoi = c.aprovada && c.aprovada === marcaDaCompra(compra.compra) && naLista() > 0;
    tela(`<h3>Mercado</h3>${abas}
      <div class="rc-heroi"><small>Compra da semana, estimada</small><b class="rc-num">${brl(total)}</b>
        <p class="${sobra < 0 ? "neg" : ""}">${sobra >= 0 ? `${brl(sobra)} abaixo dos ${brl(c.orcamento)}` : `${brl(-sobra)} acima dos ${brl(c.orcamento)}. Foi a semana mais barata que achei.`}</p>
        <button class="btn primary" type="button" id="rcPor">Ver o que vou comprar</button>${jaFoi ? `<p class="rc-jafoi">${ico("ok")}Já está na sua lista</p>` : ""}</div>
      ${passou ? `<p class="rc-nota">Esta semana já passou. Monte outra.</p>` : ""}
      ${dias.map((d) => `<h4 class="rc-dia${d === hoje() ? " hoje" : ""}">${quando(d)}</h4><ul class="rc-pratos">${c.slots.map((s, i) => (s.data === d ? prato(s, i) : "")).join("")}</ul>`).join("")}
      <button class="btn" type="button" id="rcMontar">Montar outra semana</button>${atalhos()}
      <p class="hint">Preço de referência de São Paulo, ou o que você já pagou. Conta a embalagem inteira. Fora da conta: ${TEMPEROS}.</p>`);
    ligaInicio();
    $("rcPor").onclick = () => confere(le().slots.map((s) => s.id), inicio, true);
    cada("[data-prato]", (b) => receita(c.slots[Number(b.dataset.prato)].id, Number(b.dataset.prato)));
    cada("[data-troca]", (b) => trocar(Number(b.dataset.troca)));
  }
  /**
   * Antes de aprovar: tudo o que vai ser comprado, com a embalagem e o preço, quanto dela é usado e quanto sobra para depois. Só daqui a compra vai para a lista.
   * Tocar num item tira (ou devolve): "já tenho em casa". O total muda na hora.
   */
  function confere(ids, volta, semana) {
    const c = le(), d = compraDetalhada(ids, opcoesDaConta(c)), n = d.compra.length, m = mercados(), seus = new Set([...precosDaPessoa(m.atual, m.base), ...Object.keys(precosDigitados(daLista()))]), nomeM = m.lista.find((x) => x.id === m.atual)?.nome || "";
    const pct = d.total > 0 ? Math.round((d.usado / d.total) * 100) : 0, periodo = semana ? "na semana" : "nesta receita";
    const linha = (x) => `<li><button type="button" class="rc-item" role="checkbox" aria-checked="${!x.tem}" data-tem="${x.ing}"><span class="rc-ck" aria-hidden="true">${ico("ok")}</span>${emo(desenhoDaCompra(x.nome))}
        <span class="rc-tx"><b>${x.un !== "kg" && x.qtd > 1 ? `${x.qtd} × ` : ""}${esc(x.nome)}${x.un === "kg" ? `, ${String(x.qtd).replace(".", ",")} kg` : ""}</b><small>${x.tem ? "Você já tem: fora da conta" : esc(fraseDoUso(x))}</small>${x.tem ? "" : `<span class="rc-uso" aria-hidden="true"><i style="width:${Math.max(4, Math.round(x.parte * 100))}%"></i></span>`}</span>
        <span class="rc-preco"><b>${brl(x.centavos / 100)}</b>${seus.has(x.ing) && !x.tem ? "<small>seu preço</small>" : ""}</span></button></li>`;
    tela(`<h3>O que você vai comprar</h3>
      <div class="rc-heroi"><small>${n} ${n === 1 ? "item" : "itens"}${nomeM ? ` no ${esc(nomeM)}` : ""}, preço estimado</small><b class="rc-num">${brl(d.total)}</b>
        <div class="rc-divide" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <div class="rc-divide-leg"><span><b>${brl(d.usado)}</b>você usa ${periodo}</span><span><b>${brl(d.sobra)}</b>sobra em casa</span></div></div>
      <p class="rc-info">Toque no que você já tem para tirar da conta.</p>
      <ul class="rc-compra">${d.itens.map(linha).join("")}</ul>
      <div class="rc-pe"><button class="btn primary" type="button" id="rcAprova"${n ? "" : " disabled"}>${n ? `Aprovar e pôr na lista · ${brl(d.total)}` : "Você já tem tudo"}</button></div>`, volta);
    cada("[data-tem]", (b) => { const y = $("dlg").scrollTop, k = b.dataset.tem; grava({ casa: alterna(le().casa, k) }); confere(ids, volta, semana); $("dlg").scrollTop = y; $("dlgBody").querySelector(`[data-tem="${k}"]`)?.focus({ preventScroll: true }); });
    $("rcAprova").onclick = () => {
      const antes = le().aprovada, foi = poeNaLista(semana ? itensDaCompra(ids, porcoes(c), c.casa) : compraDoPratoAMais(c.aprovada && naLista() > 0 ? c.slots.map((s) => s.id) : [], ids, porcoes(c), c.casa), semana ? c.orcamento : 0, () => { if (semana) grava({ aprovada: antes }); }, !semana);
      if (foi && semana) { grava({ aprovada: marcaDaCompra(d.compra) }); uso("cardapio_na_lista"); }
    };
  }
  const prato = (s, i) => { const r = receitaDe(s.id); return `<li class="rc-prato${s.feito ? " feito" : ""}"><button type="button" class="rc-abre" data-prato="${i}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><small>${REFEICOES[s.ref]}${s.feito ? " · feito" : ""}</small><b>${esc(r.nome)}</b><small>${r.min} min</small></span></button><button type="button" class="rc-troca" data-troca="${i}" aria-label="Trocar ${esc(r.nome)}">Trocar</button></li>`; };
  const atalhos = () => `<div class="rc-dois"><button type="button" id="rcTenho">${ico("casa")}<span>Com o que eu tenho</span></button><button type="button" id="rcTodas">${ico("talher")}<span>Todas as receitas</span></button></div>`;
  const ligaInicio = () => { $("rcMontar").onclick = () => { passo = 0; perguntas(); }; $("rcTenho").onclick = tenho; $("rcTodas").onclick = () => { filtro = ""; todas(); }; };

  /* As cinco perguntas. O valor vem por último: aí o app já sabe tudo e responde na hora, enquanto o dedo arrasta. */
  function perguntas() {
    const c = le(), m = mercados(), nomes = [...new Set([...m.lista.map((x) => x.nome), ...MERCADOS_COMUNS])].slice(0, 12), nomeAtual = m.lista.find((x) => x.id === m.atual)?.nome || "", veg = VEG.every((x) => c.evitar.includes(x));
    const faixa = passo === 4 ? faixaDaSemana({ ...c, ...opcoesDaConta(c), dias: datasDaSemana(hoje(), new Date().getHours(), c.semana).length }) : null;
    const orc = passo === 4 ? c.orcamento || Math.max(50, Math.ceil((faixa.variado || 200) / 10) * 10) : 0, max = passo === 4 ? Math.max(300, Math.ceil((faixa.variado * 2) / 50) * 50, orc) : 0;
    const conta = (attr, n, rot, dica, des, min) => `<div class="rc-quem">${emo(des)}<b>${rot}</b><small>${dica}</small><div><button type="button" ${attr}="-1" aria-label="Menos: ${rot}"${n <= min ? " disabled" : ""}>−</button><output>${n}</output><button type="button" ${attr}="1" aria-label="Mais: ${rot}"${n >= 10 ? " disabled" : ""}>+</button></div></div>`;
    const corpo = [
      () => `<h3>Para quem vamos cozinhar?</h3><div class="rc-quens">${conta("data-pess", c.pessoas, "Adultos", "porção inteira", "🧑", 1)}${conta("data-cri", c.criancas, "Crianças", "meia porção", "🧒", 0)}</div>
        <h4>Em qual mercado?</h4><div class="rc-chips">${nomes.map((n) => chip("data-merc", n, n, n === (mercadoTocado || nomeAtual))).join("")}</div>`,
      () => `<h3>Quais refeições?</h3><div class="rc-chips grande">${Object.entries(REFEICOES).map(([k, n]) => chip("data-ref", k, n, c.refeicoes.includes(k), DES_REF[k])).join("")}</div>
        <h4>Em quais dias?</h4><div class="rc-chips">${[1, 2, 3, 4, 5, 6, 0].map((d) => chip("data-dia", d, DIAS[d], c.semana.includes(d))).join("")}</div>
        <h4>Quanto tempo para cozinhar?</h4><div class="rc-chips">${TEMPOS.map(([t, n]) => chip("data-tempo", t, n, c.tempo === t)).join("")}</div>`,
      () => `<h3>O que não pode ter?</h3><div class="rc-chips">${chip("data-veg", "1", "Vegetariano", veg, "🥦")}${EVITAR.map(([k, n]) => chip("data-ev", k, n, c.evitar.includes(k), DES_EV[k])).join("")}</div>
        <p class="hint">Tem alergia? Confira sempre o rótulo: o app não vê traços nem a marca.</p>
        <h4>O que tem na cozinha, além do fogão?</h4><div class="rc-chips">${PANELAS.map(([k, n]) => chip("data-pan", k, n, c.panelas.includes(k), DES_PAN[k])).join("")}</div>`,
      () => `<h3>O que já tem em casa?</h3><p class="hint">Marque só o que dá para a semana. Isso fica fora da compra.</p>${marcaCasa(c.casa)}`,
      () => `<h3>Quanto quer gastar?</h3><output class="rc-num centro" id="rcOrcV">${brl(orc)}</output>
        <input type="range" id="rcOrc" min="50" max="${max}" step="5" value="${orc}" aria-label="Quanto quer gastar na semana">
        <p class="rc-diz" id="rcDiz" role="status"></p>
        ${noMes() > 0 ? `<p class="hint">Este mês você já gastou ${brl(noMes())} no mercado.</p>` : ""}`,
    ];
    tela(`<div class="rc-prog" role="img" aria-label="Pergunta ${passo + 1} de 5">${corpo.map((_, i) => `<i class="${i <= passo ? "on" : ""}"></i>`).join("")}</div>${corpo[passo]()}
      <div class="rc-pe"><button class="btn primary" type="button" id="rcSegue">${passo < 4 ? "Continuar" : "Montar a semana"}</button></div>`, () => { if (passo) { passo--; perguntas(); } else inicio(); });
    const de = (attr, fn) => cada(`[${attr}]`, (b) => { fn(b.getAttribute(attr)); const y = $("dlg").scrollTop; perguntas(); $("dlg").scrollTop = y; });
    if ($("rcOrc")) {
      const r = $("rcOrc"), diz = () => { const v = Number(r.value), f = fraseDoValor(v, faixa); $("rcOrcV").textContent = brl(v); $("rcDiz").textContent = f.texto + (f.nivel === "falta" ? ` O mínimo é perto de ${brl(faixa.minimo)}.` : ""); $("rcDiz").dataset.nivel = f.nivel; };
      r.oninput = diz; r.onchange = () => grava({ orcamento: Number(r.value) }); diz(); if (c.orcamento !== orc) grava({ orcamento: orc });
    }
    de("data-pess", (v) => grava({ pessoas: Math.min(10, Math.max(1, c.pessoas + Number(v))) })); de("data-cri", (v) => grava({ criancas: Math.min(10, Math.max(0, c.criancas + Number(v))) })); de("data-merc", (v) => { mercadoTocado = v; });
    de("data-ref", (v) => { const n = alterna(c.refeicoes, v); if (n.length) grava({ refeicoes: n }); else toast("Escolha ao menos uma refeição."); });
    de("data-dia", (v) => { const n = alterna(c.semana, Number(v)); if (n.length) grava({ semana: n }); else toast("Escolha ao menos um dia."); });
    de("data-tempo", (v) => grava({ tempo: Number(v) })); de("data-veg", () => grava({ evitar: veg ? c.evitar.filter((x) => !VEG.includes(x)) : [...new Set([...c.evitar, ...VEG])] }));
    de("data-ev", (v) => grava({ evitar: alterna(c.evitar, v) })); de("data-pan", (v) => grava({ panelas: alterna(c.panelas, v) })); de("data-casa", (v) => grava({ casa: alterna(c.casa, v) }));
    $("rcSegue").onclick = () => { if (mercadoTocado && mercadoTocado !== nomeAtual) escolheMercado(mercadoTocado); mercadoTocado = ""; if (passo < 4) { passo++; return perguntas(); } grava({ orcamento: Number($("rcOrc").value) }); monta(); };
  }
  const marcaCasa = (casa) => GRUPOS.map(([g, l]) => `<h4>${g}</h4><div class="rc-chips">${l.map((k) => chip("data-casa", k, nomeCurto(k), casa.includes(k), desenhoDaCompra(INGREDIENTES[k].nome))).join("")}</div>`).join("");
  function monta() {
    const c = le(), datas = datasDaSemana(hoje(), new Date().getHours(), c.semana), semente = Date.now() % 1e9, antes = prefs().cardapio?.slots || [];
    const r = montaSemana({ ...c, ...opcoesDaConta(c), dias: datas.length, semente });
    if (!r.slots.length) { passo = 2; perguntas(); return void toast("Com essas escolhas não sobrou receita. Tire alguma."); }
    grava({ slots: r.slots.map((s) => ({ data: datas[s.dia], ref: s.ref, id: s.id, feito: false })), cabe: r.cabe, semente }); uso("cardapio_montado"); inicio();
    const falta = r.falta.map((x) => REFEICOES[x].toLowerCase()).join(" e ");
    if (falta) toast(`Não achei receita de ${falta} com essas escolhas.`);
    else if (antes.length) toastDesfazer("Semana nova montada.", () => { grava({ slots: antes }); if ($("rcRoot")) inicio(); });
  }

  /* Trocar um prato e ver a receita */
  function trocar(i) {
    const c = le(), s = c.slots[i]; if (!s) return inicio();
    const antes = totalDe(c), l = trocasPara(c.slots, i, { ...c, ...opcoesDaConta(c) }).slice(0, 12);
    tela(`<h3>Trocar ${esc(receitaDe(s.id).nome)}</h3>${l.length ? `<ul class="rc-pratos">${l.map((x) => { const r = receitaDe(x.id), d = Math.round((x.total - antes) * 100) / 100; return `<li class="rc-prato"><button type="button" class="rc-abre" data-usa="${r.id}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><b>${esc(r.nome)}</b><small>${r.min} min · ${d === 0 ? "mesmo valor" : `${brl(Math.abs(d))} a ${d > 0 ? "mais" : "menos"} na compra`}${x.cabe ? "" : " · passa do valor"}</small></span></button></li>`; }).join("")}</ul>` : `<p class="rc-nota">Não há outra receita com as suas escolhas.</p>`}`, inicio);
    cada("[data-usa]", (b) => { grava({ slots: c.slots.map((x, j) => (j === i ? { ...x, id: b.dataset.usa, feito: false } : x)) }); inicio(); toastDesfazer("Prato trocado.", () => { grava({ slots: c.slots }); if ($("rcRoot")) inicio(); }); });
  }
  function receita(id, i = -1, volta = inicio) {
    const c = le(), r = receitaDe(id), s = c.slots[i], nomes = Object.keys(r.ing).filter((k) => !ehApoio(k)).slice(0, 3).map(nomeCurto);
    const gente = c.pessoas + c.criancas;
    tela(`<div class="rc-capa">${emo(desenhoDaReceita(r.nome))}</div><h3>${esc(r.nome)}</h3><p class="rc-info">${r.min} min · ${gente} ${gente === 1 ? "pessoa" : "pessoas"} · custa cerca de ${brl(custoPorPessoa(r, precos()) * porcoes(c))} para fazer</p>
      <h4>Ingredientes</h4><ul class="rc-ing">${Object.entries(r.ing).map(([k, q]) => `<li><span>${emo(desenhoDaCompra(INGREDIENTES[k].nome))}${esc(nomeCurto(k))}</span><b>${esc(textoDaMedida(k, q * porcoes(c)))}</b></li>`).join("")}</ul><p class="hint">Mais ${TEMPEROS}.</p>
      <h4>Como fazer</h4><ol class="rc-modo">${r.passos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
      ${s ? `<button class="btn primary" type="button" id="rcFeito">${s.feito ? "Desmarcar como feito" : "Já fiz"}</button>` : `<button class="btn primary" type="button" id="rcUma">Ver o que comprar</button>`}
      <a class="rc-web" href="${esc(linkMaisReceitas(nomes))}" target="_blank" rel="noopener">Ver parecidas na internet</a>`, volta);
    if ($("rcFeito")) $("rcFeito").onclick = () => { grava({ slots: c.slots.map((x, j) => (j === i ? { ...x, feito: !x.feito } : x)) }); inicio(); };
    if ($("rcUma")) $("rcUma").onclick = () => confere([id], () => receita(id, i, volta), false);
  }

  /* Com o que eu tenho, e todas */
  const linhaR = (r, extra = "") => `<li class="rc-prato"><button type="button" class="rc-abre" data-rcver="${r.id}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><b>${esc(r.nome)}</b><small>${r.min} min${extra ? ` · ${esc(extra)}` : ""}</small></span></button></li>`;
  function tenho() {
    const c = le(), x = receitasComOQueTenho(c.casa, c), conta = (n) => ["c", "a", "j"].map((k) => `<div><b>${n[k]}</b><small>${REFEICOES[k]}</small></div>`).join("");
    const sel = c.casa.filter((k) => !ehApoio(k)), falta = (y) => (y.faltam.length ? `falta ${y.faltam.map(nomeCurto).join(", ").toLowerCase()}` : "você tem tudo");
    tela(`<h3>Com o que eu tenho</h3>
      ${sel.length ? `<div class="rc-conta" role="status">${conta(x.n)}</div><p class="rc-info">${x.prontas.length ? "Receitas que dá para fazer agora." : "Ainda não dá para fechar uma receita. Veja o que falta."}</p>` : `<p class="rc-info">Marque o que tem em casa e veja o que dá para fazer.</p>`}
      ${sel.length ? `<button class="btn primary" type="button" id="rcVer">Ver as receitas (${x.prontas.length + x.quase.length})</button>` : ""}
      ${soTenho && sel.length ? `<div id="rcRes">${x.prontas.length ? `<h4>Dá para fazer</h4><ul class="rc-pratos">${x.prontas.map((y) => linhaR(y.r, falta(y))).join("")}</ul>` : ""}${x.quase.length ? `<h4>Falta pouco</h4><ul class="rc-pratos">${x.quase.slice(0, 20).map((y) => linhaR(y.r, falta(y))).join("")}</ul>` : ""}
        <a class="rc-web" href="${esc(linkMaisReceitas(sel.slice(0, 4).map(nomeCurto)))}" target="_blank" rel="noopener">Procurar mais na internet</a></div>` : marcaCasa(c.casa)}`, () => { if (soTenho) { soTenho = false; tenho(); } else inicio(); });
    if ($("rcVer")) { if (soTenho) $("rcVer").textContent = "Mudar o que eu tenho"; $("rcVer").onclick = () => { soTenho = !soTenho; tenho(); }; }
    cada("[data-casa]", (b) => { const y = $("dlg").scrollTop; grava({ casa: alterna(le().casa, b.dataset.casa) }); tenho(); $("dlg").scrollTop = y; });
    cada("[data-rcver]", (b) => receita(b.dataset.rcver, -1, tenho));
  }
  function todas() {
    const c = le(), p = precos(), l = receitasQueServem({ ref: filtro, evitar: c.evitar, panelas: c.panelas }).map((r) => ({ r, v: custoPorPessoa(r, p) })).sort((a, b) => a.v - b.v);
    tela(`<h3>Todas as receitas</h3><div class="rc-chips">${chip("data-f", "", "Todas", !filtro)}${Object.entries(REFEICOES).map(([k, n]) => chip("data-f", k, n, filtro === k)).join("")}</div>
      <p class="rc-info">${l.length} receitas, da mais barata para a mais cara.</p><ul class="rc-pratos">${l.map(({ r, v }) => linhaR(r, `cerca de ${brl(v)} por pessoa`)).join("")}</ul>`, inicio);
    cada("[data-f]", (b) => { filtro = b.dataset.f; todas(); }); cada("[data-rcver]", (b) => receita(b.dataset.rcver, -1, todas));
  }
  return { abrir: inicio };
}
