/* ---------- "Entender e mudar": um quadro curto, igual no app inteiro ----------
   A tela mostra só o número. Quem quer saber mais toca, e o quadro responde três coisas: por que existe, até quando vale e como mudar.
   Uso: `ensina("meta-dia", () => ({ titulo, valor, por, conta, base, ate, mudar, nota }))` uma vez, e `sinal("meta-dia")` (ou data-pq="meta-dia") no HTML da tela. */
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const temas = new Map();
/** Guarda quem responde por um número. A função roda na hora do toque (dados de agora) e pode devolver null: nada abre. */
export const ensina = (id, fn) => temas.set(id, fn);
export const tema = (id, arg = "") => temas.get(id)?.(arg) || null;
/** O sinal único de que dá para tocar. `muda` = false quando só explica. `arg` vai para a função (ex.: o id de uma meta). */
export const sinal = (id, { muda = true, arg = "", rotulo = "" } = {}) => `<button type="button" class="pq" data-pq="${esc(id)}"${arg === "" ? "" : ` data-pqa="${esc(arg)}"`}>${esc(rotulo || (muda ? "Entender e mudar" : "Entender"))}</button>`;
/** Com os valores escondidos (o olho), o dinheiro dentro das frases também some. */
const frase = (t) => esc(t).replace(/R\$\s?[\d.]+(,\d+)?/g, (v) => `<span class="pq-din">${v}</span>`);
/** O miolo do quadro (texto puro; tudo é escapado aqui). `conta` = [[nome, valor]], a última linha é o total. */
export function htmlPorque(t) {
  const li = ([n, v], i, l) => `<li${i === l.length - 1 ? ' class="total"' : ""}><span>${frase(n)}</span><b>${esc(v)}</b></li>`;
  return `<h3 id="pqTitulo" tabindex="-1" autofocus>${esc(t.titulo)}</h3>${t.valor ? `<p class="pq-valor">${esc(t.valor)}</p>` : ""}
    <h4>Por quê</h4><p>${frase(t.por)}</p>${t.conta?.length ? `<ul class="pq-conta">${t.conta.map(li).join("")}</ul>` : ""}
    ${t.base ? `<h4>De onde vem</h4><p>${frase(t.base)}</p>` : ""}
    ${t.ate ? `<h4>Até quando</h4><p>${frase(t.ate)}</p>` : ""}
    ${t.mudar?.length ? `<h4>Mudar</h4><div class="pq-mudar">${t.mudar.map((m, i) => `<button type="button" class="btn${i ? "" : " primary"}" data-pqm="${i}">${esc(m.nome)}</button>`).join("")}</div>` : ""}
    ${t.nota ? `<p class="pq-nota">${frase(t.nota)}</p>` : ""}`;
}
/** Liga o quadro na página. `historia` = { entra(), sai(depois) }: quem cuida do botão Voltar do celular é o app. */
export function ligaPorque(d, historia) {
  let atual = null;
  const fecha = (depois = null) => { if (!d.open) return depois?.(); d.close(); atual = null; historia.sai(depois); };
  const abre = (id, arg = "") => {
    const t = tema(id, arg); if (!t) return false; atual = t;
    d.innerHTML = `<div class="pq-barra"><button type="button" class="pq-x" data-pqx aria-label="Fechar"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${htmlPorque(t)}`;
    if (!d.open) { d.showModal(); historia.entra(); } d.scrollTop = 0; return true;
  };
  document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-pq]"); if (b) { e.preventDefault(); e.stopPropagation(); abre(b.dataset.pq, b.dataset.pqa || ""); } }, true);   // antes do cartão em volta, que pode ter o seu próprio toque
  d.addEventListener("click", (e) => { const m = e.target.closest("[data-pqm]"); if (m) return fecha(atual?.mudar[Number(m.dataset.pqm)]?.fn); if (e.target === d || e.target.closest("[data-pqx]")) fecha(); });
  d.addEventListener("cancel", (e) => { e.preventDefault(); fecha(); });
  return { abre, fecha, aberto: () => d.open, peloVoltar: () => { d.close(); atual = null; } };
}
