/* ---------- Início por áreas: a pessoa escolhe o que quer fazer e entra naquela parte ----------
   Só o desenho das telas (texto). Os números chegam prontos de js/app.js, que também liga os botões (`data-ar`). */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const AREAS = { fin: "Finanças", comida: "Comida", treino: "Treino", mot: "Motorista" };
/** Em qual tela o app abre. "fin" e "mot" = direto em Finanças ou em Motorista. */
export const ABRE_EM = [["", "Escolher a área"], ["fin", "Direto em Finanças"], ["mot", "Direto em Motorista"], ["comida", "Direto em Comida"], ["treino", "Direto em Treino"]];
export const abreEmValido = (v) => (ABRE_EM.some(([k]) => k === v) ? v : "");
/** Com qual área o app abre: a jornada em andamento e o que a pessoa já estava vendo passam na frente. "" = Finanças ou Motorista. */
export function areaAoAbrir({ sessao = null, preferida = "", jornada = false }) {
  if (jornada) return "";
  if (sessao !== null) return ["hub", "comida", "treino"].includes(sessao) ? sessao : "";
  const p = abreEmValido(preferida); return p === "fin" || p === "mot" ? "" : p || "hub";
}

/** A marca: um coração (saúde) feito de quatro partes, uma para cada área, na mesma ordem dos blocos do início. Cores do tema: --m1 a --m4 (css/style.css). */
export const PARTES = ["M245 241H72C67.9 226.1 66 211.1 66 196A104 104 0 0 1 245 124Z", "M267 241H440C444.1 226.1 446 211.1 446 196A104 104 0 0 0 267 124Z", "M245 263V432.8C154.1 372.4 102 317.6 79.5 263Z", "M267 263V432.8C357.9 372.4 410 317.6 432.5 263Z"];
export const marca = () => `<svg class="marca-c" viewBox="58 84 396 356" aria-hidden="true">${PARTES.map((d, i) => `<path d="${d}" style="fill:var(--m${i + 1});stroke:var(--m${i + 1})"/>`).join("")}</svg>`;
const T = {   // desenhos de traço das áreas e das funções; prato e comida continuam com a figura deles
  inicio: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  ok: "M5 12.5l4.500 4.500L19 7.500",
  fin: "M12 3v18M16.8 8c-.7-1.600-2.400-2.500-4.800-2.500-2.800 0-4.700 1.200-4.700 3.200 0 4.400 9.700 2.200 9.700 6.600 0 2-2 3.200-5 3.200-2.600 0-4.500-1-5.200-2.800",
  comida: "M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 3c-2 1.5-3 4-3 7v3h3zM17 13v8",
  treino: "M3 9.5v5M6 7v10M18 7v10M21 9.5v5M6 12h12",
  mot: "M5 16v3M19 16v3M3 16h18v-4l-2-5H5l-2 5zM3 12h18M7.5 14h.01M16.5 14h.01",
  "🎤": "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  "📖": "M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13C17 4 14 4.5 12 6zM12 6v13",
  "🥫": "M5 7c0-1.7 3-3 7-3s7 1.3 7 3-3 3-7 3-7-1.3-7-3zM5 7v10c0 1.7 3 3 7 3s7-1.3 7-3V7M5 12c0 1.7 3 3 7 3s7-1.3 7-3",
  "⏰": "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M4 5l2.5-2M20 5l-2.5-2",
  "🏷️": "M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01", "✏️": "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  "💸": "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 12h.01M18 12h.01",
  "🍌": "M8 5h11a1 1 0 0 1 1 1v14H5V6a1 1 0 0 1 1-1zM9 3v4M15 3v4M9 13l2 2 4-4", "🎯": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01",
  "👥": "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.2a3.5 3.5 0 0 1 0 6.6M17.5 14.2A6.5 6.5 0 0 1 21.5 20",
  "🎉": "M4 20 9 7l8 8zM14 4v2M20 10h-2M18 5l-2 2M11 3.5l.5 2M20.5 14l-2-.5",
  "📸": "M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  "📋": "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01", "🔄": "M4 9a8 8 0 0 1 14-4l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 4l-2-2M4 20v-4h4",
  "📤": "M12 15V4M7 9l5-5 5 5M5 14v5h14v-5", "🏆": "M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11M12 13v4M8.5 20h7",
  "🚶": "M13 5.5h.01M10 21l2-6-2.5-2.5L11 8l3 2.5 3 .5M12 15l3 2 1 4M11 8l-3 1.5L7 13", "⚖️": "M4 5h16v15H4zM8 9a5.5 5.5 0 0 1 8 0l-2 2.5h-4zM12 11.5l1-2.5",
  "📏": "M3 9h18v7H3zM7 9v3M11 9v4M15 9v3M19 9v3", "📲": "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 8v7M9 12l3 3 3-3",
  "🥗": "M4 11h16a8 8 0 0 1-16 0zM8 11c0-4 3-6 7-7 .500 3-.500 5.5-3 7M9 20h6", "🍗": "M14 4a6 6 0 0 1 2 11c-3 2-6 1-7 0L5.5 18.5M7 20l-3-3M9 15c-1-1-2-4 0-7a6 6 0 0 1 5-4",
  "📅": "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10h16M8 4v4M16 4v4", "🛒": "M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L20 8H6M9 20h.01M17 20h.01",
};
export const emo = (d) => T[d] ? `<i class="emo traco" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${T[d]}"/></svg></i>` : `<i class="emo" aria-hidden="true">${d}</i>`;

/** A tela inicial: quatro blocos. `vivo` = { fin, comida, treino, mot }: [o que importa agora, a legenda, 1 se pede atenção] (HTML já seguro); sem nada ainda, o bloco diz o que ela faz. */
export function htmlHub({ oi, nome, vivo, hoje = "", desafio = null, instalar = false }) {
  const b = (k, dica) => { const v = vivo[k]; return `<button type="button" class="ar-bloco a-${k}" data-area="${k}"><span class="ar-cab">${emo(k)}<b>${AREAS[k]}</b></span>${v ? `<span class="ar-vivo${v[2] ? " pede" : ""}"><strong>${v[0]}</strong><small>${v[1]}</small></span>` : `<small class="ar-dica">${dica}</small>`}</button>`; };
  return `<div class="ar-oi"><h1>${esc(oi)}${nome ? `, ${esc(nome)}` : ""}</h1>${Object.values(vivo).some(Boolean) ? "" : "<p>Toque em uma parte para começar.</p>"}</div>
    <div class="ar-blocos">${b("fin", "Gastos, contas e metas")}${b("comida", "Receitas, mercado e dieta")}${b("treino", "Treinos, peso e medidas")}${b("mot", "Ganhos, jornada e o carro")}</div>
    <button type="button" class="btn primary ar-lanca" data-ar="lancar">Lançar um gasto</button>
    ${hoje}${desafio ? `
    <section class="ar-desafio${desafio.feito ? " feito" : ""}" aria-label="Desafio de hoje"><span class="tx"><small>${desafio.feito ? "Feito hoje" : "Desafio de hoje"}${desafio.seguidos > 1 ? ` · ${desafio.seguidos} dias seguidos` : ""}</small><b>${esc(desafio.t)}</b></span>
      <span class="ar-d-bts">${desafio.feito ? "" : `<button type="button" class="btn primary" data-ar="dfeito">Fiz</button><button type="button" class="btn" data-ar="dtroca">Outro</button>`}<button type="button" class="btn" data-ar="dchama">Chamar amigo</button></span></section>` : ""}
    <div class="rc-dois ar-pe"><button type="button" data-ar="buscar"><span>Procurar no app</span></button><button type="button" id="arMais" data-ar="mais" data-previa aria-expanded="false"><span>⋯ Mais opções</span></button></div>${instalar ? `
    <button type="button" class="btn ar-inst" data-ar="instalar">Instalar no celular</button>` : ""}`;
}

/** Uma área por dentro: o que importa agora no alto, o filtro e os grupos. grupos = [{ id, nome, itens: [[acao, desenho, nome, dica]] }] */
export function htmlArea({ titulo, topo, grupos, filtro = "" }) {   // em "Tudo", todas as funções à vista, com ícone e nome; no filtro, cada uma com a explicação. O quinto valor do item (1) = frase de agora, que aparece sempre
  const f = grupos.some((g) => g.id === filtro) ? filtro : "", item = ([ac, des, nome, dica, vivo]) => `<button type="button" class="ar-item" data-ar="${ac}">${emo(des)}<span class="tx"><b>${esc(nome)}</b>${f || vivo ? `<small>${esc(dica)}</small>` : `<span class="so-leitor">${esc(dica)}</span>`}</span></button>`;
  return `<h1 class="so-leitor">${esc(titulo)}</h1>${topo}
    <div class="rc-chips ar-filtro" role="group" aria-label="Mostrar">${[["", "Tudo"], ...grupos.map((g) => [g.id, g.nome])].map(([k, n]) => `<button type="button" class="rc-chip" data-arf="${k}" aria-pressed="${k === f}">${n}</button>`).join("")}</div>
    ${grupos.filter((g) => !f || g.id === f).map((g) => `<section class="ar-grupo"><h2>${g.nome}</h2><div class="ar-itens${f ? " com-dica" : ""}">${g.itens.filter(Boolean).map(item).join("")}</div></section>`).join("")}`;
}
/** O cartão do alto da área: uma coisa só para fazer agora. */
export const htmlTopo = ({ peq, nome, dica = "", des = "", acao, botao, outro = null }) => `<div class="rc-heroi ar-topo">${des ? emo(des) : ""}<small>${esc(peq)}</small><b>${esc(nome)}</b>${dica ? `<p>${esc(dica)}</p>` : ""}<button type="button" class="btn primary" data-ar="${acao}">${esc(botao)}</button>${outro ? `<button type="button" class="btn ar-outro" data-ar="${outro[0]}">${esc(outro[1])}</button>` : ""}</div>`;
/** A barra de baixo das áreas: ir de uma para a outra com um toque. */
export const htmlTroca = (em) => `<nav class="ar-troca" aria-label="Áreas"><button type="button" data-areas>${emo("inicio")}<span>Áreas</span></button>${Object.entries(AREAS).map(([k, n]) => `<button type="button" data-area="${k}"${k === em ? ' aria-current="page"' : ""}>${emo(k)}<span>${n}</span></button>`).join("")}</nav>`;
