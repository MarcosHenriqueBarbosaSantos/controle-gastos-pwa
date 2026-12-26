/* ---------- Início por áreas: a pessoa escolhe o que quer fazer e entra naquela parte ----------
   Só o desenho das telas (texto). Os números chegam prontos de js/app.js, que também liga os botões (`data-ar`). */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const AREAS = { fin: "Finanças", comida: "Comida", treino: "Treino", mot: "Motorista" };
/** Em qual tela o app abre. "fin" = direto no lado Finanças ou Motorista, como era antes. */
export const ABRE_EM = [["", "Escolher a área"], ["fin", "Direto em Finanças ou Motorista"], ["comida", "Direto em Comida"], ["treino", "Direto em Treino"]];
export const abreEmValido = (v) => (ABRE_EM.some(([k]) => k === v) ? v : "");
/** Com qual área o app abre: a jornada em andamento e o que a pessoa já estava vendo passam na frente. "" = Finanças ou Motorista. */
export function areaAoAbrir({ sessao = null, preferida = "", jornada = false }) {
  if (jornada) return "";
  if (sessao !== null) return ["hub", "comida", "treino"].includes(sessao) ? sessao : "";
  const p = abreEmValido(preferida); return p === "fin" ? "" : p || "hub";
}

const emo = (d) => `<i class="emo" aria-hidden="true">${d}</i>`;

/** A tela inicial: quatro blocos. `vivo` = { fin, comida, treino, mot }: a frase de agora de cada um (HTML já seguro). */
export function htmlHub({ oi, nome, vivo, hoje = "" }) {
  const b = (k, des, dica) => `<button type="button" class="ar-bloco" data-area="${k}">${emo(des)}<b>${AREAS[k]}</b><small>${dica}</small><span class="ar-vivo">${vivo[k] || ""}</span></button>`;
  return `<div class="ar-oi"><h1>${esc(oi)}${nome ? `, ${esc(nome)}` : ""}</h1><p>O que você quer fazer?</p></div>
    <div class="ar-blocos">${b("fin", "💰", "Gastos, contas e metas")}${b("comida", "🍽️", "Receitas, mercado e dieta")}${b("treino", "🏋️", "Treinos, peso e medidas")}${b("mot", "🚗", "Ganhos, jornada e o carro")}</div>
    <button type="button" class="btn primary ar-lanca" data-ar="lancar">Lançar um gasto</button>
    ${hoje}
    <div class="rc-dois ar-pe"><button type="button" data-ar="buscar"><span>Procurar no app</span></button><button type="button" id="arMais" data-ar="mais" data-previa aria-expanded="false"><span>⋯ Mais opções</span></button></div>`;
}

/** Uma área por dentro: o que importa agora no alto, o filtro e os grupos. grupos = [{ id, nome, itens: [[acao, desenho, nome, dica]] }] */
export function htmlArea({ titulo, topo, grupos, filtro = "" }) {   // em "Tudo", todas as funções à vista, com ícone e nome; no filtro, cada uma com a explicação. O quinto valor do item (1) = frase de agora, que aparece sempre
  const f = grupos.some((g) => g.id === filtro) ? filtro : "", item = ([ac, des, nome, dica, vivo]) => `<button type="button" class="ar-item" data-ar="${ac}">${emo(des)}<span class="tx"><b>${esc(nome)}</b>${f || vivo ? `<small>${esc(dica)}</small>` : `<span class="so-leitor">${esc(dica)}</span>`}</span></button>`;
  return `<h1 class="so-leitor">${esc(titulo)}</h1>${topo}
    <div class="rc-chips ar-filtro" role="group" aria-label="Mostrar">${[["", "Tudo"], ...grupos.map((g) => [g.id, g.nome])].map(([k, n]) => `<button type="button" class="rc-chip" data-arf="${k}" aria-pressed="${k === f}">${n}</button>`).join("")}</div>
    ${grupos.filter((g) => !f || g.id === f).map((g) => `<section class="ar-grupo"><h2>${g.nome}</h2><div class="ar-itens${f ? " com-dica" : ""}">${g.itens.filter(Boolean).map(item).join("")}</div></section>`).join("")}`;
}
/** O cartão do alto da área: uma coisa só para fazer agora. */
export const htmlTopo = ({ peq, nome, dica = "", des = "", acao, botao }) => `<div class="rc-heroi ar-topo">${des ? emo(des) : ""}<small>${esc(peq)}</small><b>${esc(nome)}</b>${dica ? `<p>${esc(dica)}</p>` : ""}<button type="button" class="btn primary" data-ar="${acao}">${esc(botao)}</button></div>`;
