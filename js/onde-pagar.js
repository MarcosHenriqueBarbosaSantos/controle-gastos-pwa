/* ---------- Onde pagar: o site oficial de cada conta, num toque ----------
   A pessoa escolhe a empresa uma vez (ou cola o link) e a conta passa a ter o botão que abre o site.
   Só entram endereços conferidos da própria empresa. O app não entra no site, não lê a conta e não paga nada.
   Contas puras em cima (tests/onde-pagar.test.mjs); as telas ficam em criaOndePagar. */
const limpa = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/* [id, nome, endereço, palavras que aparecem no nome da conta] */
export const EMPRESAS = {
  luz: [
    ["enel", "Enel", "https://www.enel.com.br/", /\benel\b/], ["cpfl", "CPFL", "https://www.cpfl.com.br/segunda-via-de-conta", /\bcpfl\b/], ["cemig", "Cemig", "https://www.cemig.com.br/atendimento/", /\bcemig\b/],
    ["light", "Light", "https://agenciavirtual.light.com.br/portal/", /^light\b|\b(luz|energia|conta) (da )?light\b/], ["neo", "Neoenergia", "https://www.neoenergia.com/", /\b(neoenergia|coelba|cosern|celpe|elektro)\b/],
    ["edp", "EDP", "https://www.edponline.com.br/para-sua-casa/segunda-via-de-conta", /\bedp\b/], ["energisa", "Energisa", "https://servicos.energisa.com.br/segunda-via", /\benergisa\b/],
    ["copel", "Copel", "https://www.copel.com/site/copel-distribuicao/atendimento/segunda-via-sem-senha/", /\bcopel\b/], ["celesc", "Celesc", "https://celesc.com.br/segunda-via", /\bcelesc\b/],
    ["eqgo", "Equatorial Goiás", "https://go.equatorialenergia.com.br/", /\bequatorial (goias|go)\b/], ["eqma", "Equatorial Maranhão", "https://ma.equatorialenergia.com.br/", /\bequatorial (maranhao|ma)\b/],
    ["eqpa", "Equatorial Pará", "https://pa.equatorialenergia.com.br/", /\bequatorial (para|pa)\b/], ["eqpi", "Equatorial Piauí", "https://pi.equatorialenergia.com.br/", /\bequatorial (piaui|pi)\b/],
    ["eqrs", "CEEE Equatorial", "https://ceee.equatorialenergia.com.br/", /\bceee\b/], ["ame", "Amazonas Energia", "https://agencia.amazonasenergia.com/", /\bamazonas energia\b/],
  ],
  agua: [
    ["sabesp", "Sabesp", "https://www.sabesp.com.br/", /\bsabesp\b/], ["copasa", "Copasa", "https://www.copasa.com.br/", /\bcopasa\b/], ["sanepar", "Sanepar", "https://www.sanepar.com.br/segunda-via", /\bsanepar\b/],
    ["cedae", "Cedae", "https://www.cedae.com.br/", /\bcedae\b/], ["aguasrio", "Águas do Rio", "https://servicosonline.aguasdorio.com.br/entrar", /\baguas do rio\b/], ["embasa", "Embasa", "https://atendimentovirtual.embasa.ba.gov.br/segunda-via", /\bembasa\b/],
    ["compesa", "Compesa", "https://servicos.compesa.com.br/", /\bcompesa\b/], ["caesb", "Caesb", "https://www.caesb.df.gov.br/", /\bcaesb\b/], ["corsan", "Corsan", "https://www.corsan.com.br/", /\bcorsan\b/],
    ["casan", "Casan", "https://www.casan.com.br/", /\bcasan\b/], ["saneago", "Saneago", "https://www.saneago.com.br/", /\bsaneago\b/], ["cagece", "Cagece", "https://www.cagece.com.br/", /\bcagece\b/],
    ["cesan", "Cesan", "https://www.cesan.com.br/", /\bcesan\b/], ["cagepa", "Cagepa", "https://www.cagepa.pb.gov.br/", /\bcagepa\b/], ["sanesul", "Sanesul", "https://www.sanesul.ms.gov.br/", /\bsanesul\b/],
    ["manaus", "Águas de Manaus", "https://www.aguasdemanaus.com.br/", /\baguas de manaus\b/],
  ],
  gas: [["comgas", "Comgás", "https://virtual.comgas.com.br/", /\bcomgas\b/], ["naturgy", "Naturgy", "https://www.naturgy.com.br/", /\bnaturgy\b/]],
  net: [
    ["vivo", "Vivo", "https://vivo.com.br/para-voce/ajuda/minha-fatura/2-via-de-fatura", /^vivo\b|\b(internet|celular|telefone|fibra|conta) (da )?vivo\b/], ["claro", "Claro", "https://www.claro.com.br/atendimento", /^claro\b|\b(internet|celular|telefone|fibra|conta) (da )?claro\b/],
    ["tim", "TIM", "https://www.tim.com.br/para-voce/atendimento/passo-a-passo/segunda-via", /^tim\b|\b(internet|celular|telefone|fibra|conta) (da )?tim\b/], ["oi", "Oi", "https://www.oi.com.br/minha-oi/segunda-via/", /^oi\b|\b(internet|celular|telefone|fibra|conta) (da )?oi\b/],
    ["sky", "SKY", "https://www.sky.com.br/minha-sky/sky-ajuda/fatura-sky", /^sky\b|\b(tv|internet|conta) (da )?sky\b/],
  ],
  cond: [["llz", "LLZ Garantidora", "https://llzgarantidora.com.br/", /\bllz\b/]],
};
export const TIPOS = [["luz", "Luz", "💡"], ["agua", "Água", "🚿"], ["gas", "Gás", "🔥"], ["net", "Internet e celular", "🌐"], ["cond", "Condomínio", "🏢"]];
const DO_TIPO = { luz: /\b(luz|energia|eletrica)\b/, agua: /\b(agua|esgoto|saneamento)\b/, gas: /\b(gas)\b/, net: /\b(internet|wifi|fibra|banda larga|celular|telefone|tv)\b/, cond: /\b(condominio|condominial)\b/ };
const TODAS = Object.entries(EMPRESAS).flatMap(([tipo, l]) => l.map(([id, nome, url, re]) => ({ id, nome, url, re, tipo })));

/** O tipo da conta pelo nome: "Conta de luz" → luz. Sem pista, "". */
export function tipoDaConta(descricao) {
  const t = limpa(descricao); return TODAS.find((e) => e.re.test(t))?.tipo || Object.keys(DO_TIPO).find((k) => DO_TIPO[k].test(t)) || "";
}
/** Só link seguro (https) e sem truque de usuário no endereço. Devolve o link certo ou "". */
export function linkSeguro(texto) {
  const t = String(texto ?? "").trim(); if (!t || t.length > 400 || /\s/.test(t)) return "";
  try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[a-z0-9.-]+:\d/i.test(t) ? t : `https://${t}`); if (u.protocol === "http:") u.protocol = "https:"; return u.protocol === "https:" && !u.username && !u.password && /\.[a-z]{2,}$/i.test(u.hostname) ? u.href : ""; } catch { return ""; }
}
export const chaveDaConta = limpa;
/** Onde se paga esta conta: o que a pessoa guardou ou, se o nome da conta já diz a empresa, o site dela. */
export function lugarDaConta(descricao, guardados = {}) {
  const g = guardados?.[limpa(descricao)], cod = String(g?.cod || "").slice(0, 40);
  if (g?.e) { const e = TODAS.find((x) => x.id === g.e); if (e) return { nome: e.nome, url: e.url, cod, e: e.id }; }
  if (g?.url) { const url = linkSeguro(g.url); if (url) return { nome: String(g.nome || "").trim().slice(0, 40) || new URL(url).hostname.replace(/^www\./, ""), url, cod, e: "" }; }
  if (g?.nao) return null;
  const e = TODAS.find((x) => x.re.test(limpa(descricao))); return e ? { nome: e.nome, url: e.url, cod, e: e.id } : null;
}

export function criaOndePagar({ $, esc, ico, prefs, salva, openDlg, toast, toastDesfazer }) {
  const todos = () => prefs().ondePagar || {};
  const grava = (descricao, v) => { const m = { ...todos() }, k = limpa(descricao); if (v) m[k] = v; else delete m[k]; prefs().ondePagar = m; salva(); };
  /** O pedaço que entra no detalhe da conta. */
  function html(descricao) {
    const l = lugarDaConta(descricao, todos());
    if (!l) return `<button class="vd-ajuste op-guarda" type="button" id="opEscolhe"><span><b>Onde pago esta conta?</b><small>Guarde o site e abra num toque</small></span>${ico("chev")}</button>`;
    return `<div class="op"><a class="btn" id="opIr" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">Abrir o site: ${esc(l.nome)}</a>${l.cod ? `<button class="btn" type="button" id="opCod">Copiar meu código</button>` : ""}<button class="link link-toque" type="button" id="opEscolhe">Trocar o site</button></div>`;
  }
  /** Na lista de contas: o atalho só aparece perto do vencimento (7 dias) ou quando já atrasou. */
  const linha = (x, i) => { const l = x.tipo === "fixo" && x.estado !== "paga" && x.dias <= 7 && lugarDaConta(x.titulo, todos()); return l ? `<a class="cta-site" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" data-csite="${i}">Conferir no site: ${esc(l.nome)}</a>` : ""; };
  function liga(descricao, volta, aoAbrir) {
    if ($("opIr") && aoAbrir) $("opIr").onclick = () => setTimeout(aoAbrir, 400);
    if ($("opEscolhe")) $("opEscolhe").onclick = () => escolhe(descricao, volta);
    if ($("opCod")) $("opCod").onclick = async () => { const { cod } = lugarDaConta(descricao, todos()); try { await navigator.clipboard.writeText(cod); toast("Código copiado. Cole no site."); } catch { toast(`Seu código: ${cod}`); } };
  }
  function escolhe(descricao, volta, tipo = tipoDaConta(descricao)) {
    const atual = lugarDaConta(descricao, todos()), antes = todos()[limpa(descricao)], meu = antes?.url || "";
    openDlg(`<h3>Onde você paga?</h3><p class="hint">${esc(descricao)}</p>
      <div class="rc-chips" role="group" aria-label="Tipo de conta">${TIPOS.map(([k, n, d]) => `<button type="button" class="rc-chip" data-opt="${k}" aria-pressed="${k === tipo}"><i class="emo" aria-hidden="true">${d}</i>${n}</button>`).join("")}</div>
      ${tipo ? `<h4>Qual empresa?</h4><div class="op-lista">${EMPRESAS[tipo].map(([id, nome]) => `<button type="button" data-ope="${id}" aria-pressed="${atual?.e === id}">${esc(nome)}</button>`).join("")}</div>` : ""}
      <form id="opForm" class="dlg-form" autocomplete="off"><h4 class="wide">${tipo ? "É outra empresa?" : "Outra empresa"}</h4><label class="f wide">Nome<input class="in" id="opNome" maxlength="40" placeholder="ex.: administradora do prédio" value="${esc(antes?.nome || "")}"></label><label class="f wide">Link do site<input class="in" id="opUrl" inputmode="url" autocapitalize="none" spellcheck="false" maxlength="400" placeholder="copie do site e cole aqui" value="${esc(meu)}"></label>
      <label class="f wide">Código do cliente (se quiser)<input class="in" id="opCodigo" maxlength="40" autocapitalize="none" placeholder="está na conta de papel" value="${esc(atual?.cod || "")}"></label>
      <p class="auth-msg err wide" id="opMsg" role="alert"></p>
      <div class="actions wide"><button class="btn primary" type="submit">Guardar</button>${atual ? `<button class="btn" type="button" id="opTira">Tirar o site</button>` : ""}<button class="btn" type="button" id="opVolta">Voltar</button></div></form>`);
    const pronto = (v, msg) => { grava(descricao, v); volta(); toastDesfazer(msg, () => { grava(descricao, antes); volta(); }); }, cod = () => $("opCodigo").value.trim();
    $("dlgBody").querySelectorAll("[data-opt]").forEach((b) => (b.onclick = () => escolhe(descricao, volta, b.dataset.opt)));
    $("dlgBody").querySelectorAll("[data-ope]").forEach((b) => (b.onclick = () => pronto({ e: b.dataset.ope, cod: cod() }, `Guardado: ${b.textContent}.`)));
    $("opForm").onsubmit = (ev) => {
      ev.preventDefault(); const t = $("opUrl").value.trim(), url = linkSeguro(t);
      if (t && !url) { $("opMsg").textContent = "Esse link não parece certo. Copie de novo do site da empresa."; return; }
      if (url) return pronto({ url, nome: $("opNome").value.trim(), cod: cod() }, "Site guardado."); if (atual?.e) return pronto({ e: atual.e, cod: cod() }, "Guardado.");
      $("opMsg").textContent = $("opNome").value.trim() ? "Falta colar o link do site." : "Escolha a empresa ou cole o link.";
    };
    if ($("opTira")) $("opTira").onclick = () => pronto({ nao: 1 }, "Site tirado desta conta.");
    $("opVolta").onclick = () => volta();
  }
  return { html, liga, linha };
}
