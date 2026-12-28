/* Página pública de eventos: sem conta, sem cookie e sem localização. Usa as mesmas contas do app. */
import { eventosProntos, linkWaze } from "../js/onde-rodar.js";
import { REGIOES, regiaoDe, horariosDaRegiao, boasAgora, ehHoje, textoDosEventos, nomeDaRegiao } from "../js/regioes.js";

const $ = (id) => document.getElementById(id), esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), dois = (n) => String(n).padStart(2, "0");
let dados = null;
const agora = () => { const d = new Date(); return { d, hj: `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`, hm: `${dois(d.getHours())}:${dois(d.getMinutes())}` }; };
const lista = () => { const { hj, hm } = agora(), k = $("reg").value; return eventosProntos(dados, `${hj}T${hm}`).filter((e) => k === "todas" || regiaoDe(e) === k); };
const item = (e) => `<li><b>${esc(e.nome)}</b><span>${esc(e.quando)}</span>${e.dica ? `<small>${esc(e.dica)}</small>` : ""}<a class="b" href="${linkWaze(e)}" target="_blank" rel="noopener">Ir com o Waze</a><a class="b" href="${esc(e.fonte)}" target="_blank" rel="noopener">Ver a notícia</a></li>`;
function mostra() {
  const { d, hj, hm } = agora(), k = $("reg").value, l = lista(), h = l.filter((e) => ehHoje(e, hj, `${hj}T${hm}`)), dep = l.filter((e) => !h.includes(e));
  const hs = k === "todas" ? boasAgora(d.getDay(), d.getHours()).map((x) => ({ quando: x.nome, porque: x.porque })) : horariosDaRegiao(k, d.getDay(), d.getHours());
  $("lista").innerHTML = `<h2>Hoje</h2>${h.length ? `<ul>${h.map(item).join("")}</ul>` : `<p>Nenhum evento grande confirmado hoje${k === "todas" ? "" : " nesta região"}.</p>`}${dep.length ? `<h2>Próximos dias</h2><ul>${dep.map(item).join("")}</ul>` : ""}
    ${hs.length ? `<h2>${k === "todas" ? "Costumam ser boas agora" : "Melhores horários"}</h2><ul>${hs.map((x) => `<li><b>${esc(x.quando)}</b><span>${esc(x.porque)}</span></li>`).join("")}</ul>` : ""}`;
}
$("reg").innerHTML = REGIOES.map(([k, n]) => `<option value="${k}">${n}</option>`).join(""); $("reg").onchange = mostra;
$("manda").onclick = async () => {
  const { d } = agora(), k = $("reg").value, t = textoDosEventos({ titulo: `Eventos: ${nomeDaRegiao(k)}`, eventos: lista(), horarios: k === "todas" ? [] : horariosDaRegiao(k, d.getDay(), d.getHours()) });
  try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); $("manda").textContent = "Copiado. Cole no grupo."; } } catch { /* a pessoa desistiu */ }
};
fetch(`../dados/eventos.json?h=${Math.floor(Date.now() / 36e5)}`).then((r) => r.json()).then((j) => { dados = j; mostra(); }).catch(() => { dados = {}; mostra(); });
