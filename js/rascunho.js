/* Nada se perde: o que a pessoa começou e não terminou fica guardado neste aparelho por 24 horas.
   Duas partes: (1) a espera do Lançar (parou um gasto para lançar outro) e (2) o rascunho dos formulários com data-rascunho="nome".
   Fica só no aparelho, separado por conta, e sai quando a pessoa sai da conta. Senha e arquivo nunca são guardados. */
export const VALE_MS = 24 * 3600000, MAX_ESPERA = 6, PREFIXO = "cg-rasc-";

const texto = (v) => String(v ?? "").trim();
/** Tem alguma coisa que vale guardar? (valor ou descrição) */
export const temGasto = (r) => Boolean(r && (texto(r.valor) || texto(r.desc)));
const mesmo = (a, b) => ["tipo", "valor", "desc", "cat", "data"].every((k) => texto(a[k]) === texto(b[k]));
/** Põe o gasto na frente da fila de espera: sem repetir e no máximo seis. */
export function poeNaEspera(lista, r, agora = Date.now()) {
  if (!temGasto(r)) return lista || [];
  return [{ ...r, em: agora }, ...(lista || []).filter((x) => !mesmo(x, r))].slice(0, MAX_ESPERA);
}
/** Tira o que passou de 24 horas ou está estragado. */
export function semVelhos(dados, agora = Date.now()) {
  const novo = (r) => r && typeof r === "object" && agora - Number(r.em) < VALE_MS && agora >= Number(r.em) - 60000;
  const forms = {};
  for (const [k, r] of Object.entries(dados?.forms || {})) if (novo(r) && r.campos && Object.keys(r.campos).length) forms[k] = r;
  return { espera: (Array.isArray(dados?.espera) ? dados.espera : []).filter((r) => novo(r) && temGasto(r)).slice(0, MAX_ESPERA), forms };
}
/** O nome do campo dentro do formulário: o id, ou o data-... dos campos por app. */
export function chaveDoCampo(el) {
  if (el.id) return el.id;
  for (const k of ["app", "viag", "ag"]) if (el.dataset?.[k]) return `${k}:${el.dataset[k]}`;
  return el.name || "";
}
const guardavel = (el) => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !["password", "file", "submit", "button", "hidden"].includes(el.type) && !(el.dataset && "semRasc" in el.dataset) && chaveDoCampo(el);   // data-sem-rasc: campo que é conta de outro
const ligavel = (el) => el.type === "checkbox" || el.type === "radio";
/** Só o que a pessoa mudou: campo igual ao que a tela já trazia não entra. */
export function camposMudados(campos) {
  const r = {};
  for (const el of campos) {
    if (!guardavel(el)) continue;
    const k = chaveDoCampo(el);
    if (ligavel(el)) { if (el.checked !== el.defaultChecked) r[k] = el.checked; }
    else if (el.tagName === "SELECT") { const op = [...el.options], ini = op.find((o) => o.defaultSelected) || op[0]; if (el.value !== (ini?.value ?? "")) r[k] = el.value; }
    else if (el.value !== el.defaultValue) r[k] = el.value;
  }
  return r;
}

/** O armário deste aparelho para uma conta. Sem espaço ou em aba anônima, o app segue sem rascunho. */
export function armario(conta, { ls = globalThis.localStorage, agora = Date.now } = {}) {
  const chave = PREFIXO + (conta || "demo");
  return {
    le() { try { return semVelhos(JSON.parse(ls.getItem(chave) || "{}"), agora()); } catch { return semVelhos({}); } },
    muda(fn) { const d = this.le(); fn(d); try { if (d.espera.length || Object.keys(d.forms).length) ls.setItem(chave, JSON.stringify(d)); else ls.removeItem(chave); } catch { /* segue sem guardar */ } return d; },
  };
}
/** Saiu da conta ou excluiu a conta: nenhum rascunho fica no aparelho. */
export function apagaRascunhos(ls = globalThis.localStorage) {
  try { Object.keys(ls).filter((k) => k.startsWith(PREFIXO)).forEach((k) => ls.removeItem(k)); } catch { /* nada */ }
}

/** Entrou uma conta: o que está à mão é de outra? Guarda no nome dela e traz de volta o desta. Ninguém vê nem perde o do outro. */
export function trocaDeDono(chaves, uid, ls = globalThis.localStorage) {
  try {
    const dono = ls.getItem("cg-dono");
    if (dono && dono !== uid) for (const k of chaves) {
      const dela = ls.getItem(k), desta = ls.getItem(`${k}@${uid}`);
      ls.removeItem(k); ls.removeItem(`${k}@${uid}`);   // primeiro abre espaço, depois grava
      if (dela !== null) ls.setItem(`${k}@${dono}`, dela);
      if (desta !== null) ls.setItem(k, desta);
    }
    ls.setItem("cg-dono", uid);
  } catch { /* sem armazenamento: não há o que guardar */ }
}

/** Liga o rascunho a todo <form data-rascunho="nome"> dentro de `raiz`, inclusive aos que a tela refaz. */
export function ligaRascunhos({ raiz, armario: arm, agora = Date.now }) {
  let pondo = false;
  const campos = (f) => [...f.querySelectorAll("input,select,textarea")];
  const limpa = (nome) => arm().muda((d) => { delete d.forms[nome]; });
  const guarda = (e) => {
    const f = !pondo && e.target.closest?.("form[data-rascunho]"); if (!f || e.target.closest("[data-rasc-zera]")) return;
    // Um toque num botão ("8h") muda o campo sem avisar: espera o botão terminar e olha o formulário.
    setTimeout(() => { if (!f.isConnected) return; const c = camposMudados(campos(f)), nome = f.dataset.rascunho; if (Object.keys(c).length) arm().muda((d) => { d.forms[nome] = { em: agora(), campos: c }; }); else if (e.type !== "click") limpa(nome); }, 0);
  };
  ["input", "change", "click"].forEach((ev) => raiz.addEventListener(ev, guarda));
  const avisa = (el, ev) => el.dispatchEvent(new Event(ev, { bubbles: true }));
  const volta = (f, quieto) => {
    const r = arm().le().forms[f.dataset.rascunho]; if (!r) return;
    pondo = true;
    try {
      for (const el of campos(f)) {
        const k = guardavel(el) && chaveDoCampo(el); if (!k || !(k in r.campos)) continue;
        if (ligavel(el)) el.checked = Boolean(r.campos[k]); else el.value = r.campos[k];
        avisa(el, "input"); avisa(el, "change");
      }
    } finally { pondo = false; }
    for (let d = f.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
    if (quieto) return;
    const p = document.createElement("p"); p.className = "rasc-aviso"; p.setAttribute("role", "status");
    p.innerHTML = `<span>Continuando de onde você parou.</span><button type="button" class="link" data-rasc-zera>Começar do zero</button>`;
    p.querySelector("button").onclick = () => { limpa(f.dataset.rascunho); pondo = true; try { f.reset(); campos(f).forEach((el) => { avisa(el, "input"); avisa(el, "change"); }); } finally { pondo = false; } p.remove(); };
    f.prepend(p);
  };
  const forms = (nos) => nos.flatMap((n) => (n.nodeType !== 1 ? [] : [...(n.matches("form[data-rascunho]") ? [n] : []), ...n.querySelectorAll("form[data-rascunho]")]));
  new MutationObserver((ms) => {
    const saiu = new Set(forms(ms.flatMap((m) => [...m.removedNodes])).map((f) => f.dataset.rascunho));
    for (const f of new Set(forms(ms.flatMap((m) => [...m.addedNodes])))) if (f.isConnected && !f.dataset.rascOk) { f.dataset.rascOk = "1"; volta(f, saiu.has(f.dataset.rascunho)); }   // a tela só se refez: volta sem aviso
  }).observe(raiz, { childList: true, subtree: true });
  return { limpa };
}
