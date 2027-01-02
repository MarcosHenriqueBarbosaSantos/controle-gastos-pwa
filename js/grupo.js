/* ---------- Meu grupo: quem treina e come junto ----------
   Usa as salas privadas que já existem no banco (supabase/salas.sql): entra quem tem o código, até 30 pessoas.
   O nome guardado começa com 💪, e é assim que o app separa estes grupos das salas dos motoristas.
   Nada vai sozinho: cada treino, dia de dieta ou receita só aparece no grupo quando a pessoa toca para mandar. */
import { juntaMsgs } from "./chat.js";
import { codigoLimpo, ehGrupo, MARCA_GRUPO } from "./salas.js";
import { criaMomentos, erroDoGrupo, erroDoMomento, reduzFoto, semInternet } from "./momentos.js";
import { comPrazo } from "./store.js";
import { TODOS as EXERCICIOS, TIPOS_DE_DIA, inicioDaSemana, exercicio } from "./treino.js";

export const nomeDoGrupo = (s) => String(s?.nome || "").replace(MARCA_GRUPO, "").trim() || "Meu grupo";
const listaEx = (ex, cabe) => { let t = ""; for (let i = 0; i < ex.length; i++) { const p = `${i ? "; " : ""}${exercicio(ex[i].id)?.nome || ex[i].id} ${ex[i].series}x${ex[i].max}`; if (t.length + p.length > cabe) return `${t}; e mais ${ex.length - i}`; t += p; } return t; };
/** O combinado do dia: três coisas simples, cada uma num toque. */
export const COMBINADO = [["treino", "🏋️", "Treinei", "Treino contado no grupo.", "treino", "treinos"], ["dieta", "🥗", "Comi bem", "Dia contado no grupo.", "dia comendo bem", "dias comendo bem"], ["agua", "💧", "Bebi água", "Água contada no grupo.", "dia com água", "dias com água"]];
/* O ✅ depois do nome do treino = fez todas as séries, sem pular exercício. */
const TUDO = "✅";
/** "treino" ou "dieta" viram uma mensagem comum, que também se lê em qualquer versão do app. `f` = o treino feito e marcado no app: { foco, min, ex }. Sem ele, a pessoa só tocou no botão. */
export const textoDoFeito = (tipo, n, f = null) => (tipo === "treino" ? `🏋️ Treinei${f ? `: ${f.foco}${f.tudo ? ` ${TUDO}` : ""} · ${f.min || 1} min · ${listaEx(f.ex, 175)}` : ""} · ${n}º treino da semana` : `${tipo === "agua" ? "💧 Bebi água hoje" : "🥗 Comi bem hoje"} · ${n}º dia da semana`);
/** Lê a mensagem de volta: { tipo, n } ou null. O número vem na própria mensagem, então o placar vale mesmo com a conversa longa. */
export function leFeito(txt) {
  const m = /^(🏋️|🥗|💧) .*?(\d)º (?:treino|dia) da semana$/u.exec(String(txt || "")); if (!m) return null;
  const n = Number(m[2]); return n >= 1 && n <= 7 ? { tipo: { "🥗": "dieta", "💧": "agua" }[m[1]] || "treino", n, ...(/^🏋️ Treinei: [^·]+ ✅ · /u.test(txt) ? { tudo: true } : {}) } : null;
}
export const textoDaReceita = (nome) => `🍽️ Receita: ${nome}`;
export const leReceita = (txt) => /^🍽️ Receita: (.+)$/u.exec(String(txt || ""))?.[1] || "";
/** Um dia do treino em até 280 letras, o limite da mensagem. O que não couber vira "e mais N". */
export const textoDoDiaDeTreino = (d) => `📋 Treino: ${d.foco} · ${listaEx(d.ex, 215)}`;
/** Lê de volta um treino feito ou mandado: { foco, min, ex }. null quando não há exercícios que o app conheça. */
export function leTreino(txt) {
  const m = /^(?:🏋️ Treinei|📋 Treino): (.+?) · (?:(\d+) min · )?(.+?)(?: · \dº treino da semana)?$/u.exec(String(txt || "")); if (!m) return null;
  const ex = m[3].split("; ").map((p) => { const y = /^(.+) (\d+)x(\d+(?:\.\d+)?)$/.exec(p), e = y && EXERCICIOS.find((k) => k.nome === y[1]); return e ? { id: e.id, series: Number(y[2]), max: Number(y[3]) } : null; }).filter(Boolean);
  return ex.length ? { foco: m[1].replace(` ${TUDO}`, "").slice(0, 40), ...(m[1].endsWith(TUDO) ? { tudo: true } : {}), min: Number(m[2]) || 0, ex } : null;
}
/* Treinar juntos: um dia marcado e quem vai. São mensagens comuns, que qualquer versão do app mostra. */
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"], diaMes = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`, diaDoIso = (iso) => SEMANA[new Date(iso + "T12:00:00").getDay()];
export const textoDoEncontro = ({ data, hora = "", tipo }) => `📅 Treino juntos: ${diaDoIso(data)}, ${diaMes(data)}${hora ? `, às ${hora}` : ""} · ${TIPOS_DE_DIA.find((x) => x[0] === tipo)[1]}`;
export const textoDoVou = (data) => `✅ Vou treinar junto ${diaDoIso(data)}, ${diaMes(data)}`;
/** O ano não vai na mensagem: é o primeiro dia assim depois de ela ser escrita. */
const comAno = (dm, criado) => { const [d, m] = dm.split("/"), a = Number(criado.slice(0, 4)), iso = `${a}-${m}-${d}`, x = iso < criado ? `${a + 1}-${m}-${d}` : iso, t = new Date(x + "T12:00:00"); return t.getDate() === Number(d) && t.getMonth() + 1 === Number(m) ? x : ""; };
/** Lê o convite de volta: { data, hora, tipo, nome } ou null. `criado` = o dia (AAAA-MM-DD) da mensagem. */
export function leEncontro(txt, criado) {
  const m = /^📅 Treino juntos: \S+, (\d\d\/\d\d)(?:, às (\d\d:\d\d))? · (.+)$/u.exec(String(txt || "")), t = m && TIPOS_DE_DIA.find((x) => x[1] === m[3]), data = t ? comAno(m[1], criado) : ""; return data ? { data, hora: m[2] || "", tipo: t[0], nome: t[1] } : null;
}
export const leVou = (txt, criado) => { const m = /^✅ Vou treinar junto \S+, (\d\d\/\d\d)$/u.exec(String(txt || "")); return m ? comAno(m[1], criado) : ""; };
/** Guarda no aparelho os convites que ainda valem, como o placar: a conversa longa não some com eles. */
export function juntaEncontros(guardados, msgs, hoje, diaDe) {
  const vale = (m) => { if (m.tipo !== "texto") return false; const d = diaDe(m.criado), x = leEncontro(m.texto, d)?.data || leVou(m.texto, d); return Boolean(x) && x >= hoje; }, de = msgs.length ? msgs[0].id : Infinity, p = new Map();
  for (const m of guardados || []) if (m.id < de && vale(m)) p.set(m.id, m);
  for (const m of msgs) if (vale(m)) p.set(m.id, { id: m.id, apelido: m.apelido, tipo: "texto", texto: m.texto, criado: m.criado, eu: Boolean(m.eu), ...(m.quem ? { quem: m.quem } : {}) });
  return [...p.values()].sort((a, b) => a.id - b.id);
}
/** Os próximos treinos juntos, um por dia (vale o último convite do dia), com quem vai. Quem marcou já conta. */
export function encontros(l, diaDe) {
  const p = new Map(), quem = quemE(l), nome = nomesDe(l);
  for (const m of l) { const e = leEncontro(m.texto, diaDe(m.criado)); if (e) p.set(e.data, { ...e, id: m.id, meu: Boolean(m.eu), vao: [{ eu: Boolean(m.eu), apelido: nome(m), quem: quem(m), id: 0 }] }); }
  for (const m of l) { const e = p.get(leVou(m.texto, diaDe(m.criado))); if (e) e.vao.push({ eu: Boolean(m.eu), apelido: nome(m), quem: quem(m), id: m.id }); }
  for (const e of p.values()) { const v = new Map(); for (const { quem: q, ...x } of e.vao) { const k = x.eu ? "eu" : `x:${q}`; v.set(k, { ...x, id: x.id || v.get(k)?.id || 0 }); } e.vao = [...v.values()]; e.eu = v.get("eu") || null; }
  return [...p.values()].sort((a, b) => a.data.localeCompare(b.data));
}
const BOTAO = { treino: "gpTreinei", dieta: "gpComi", agua: "gpAgua" };
const juntaNomes = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);
/** "Hoje treinaram Bia e você": quem foi treinar hoje, em uma frase. */
export function quemFoiHoje(p) { const l = p.filter((x) => x.hoje.treino), n = [...l.filter((x) => !x.eu).map((x) => x.apelido), ...(l.some((x) => x.eu) ? ["você"] : [])]; return n.length === 1 && n[0] === "você" ? "Hoje você treinou" : n.length ? `Hoje ${n.length === 1 ? "treinou" : "treinaram"} ${juntaNomes(n.length > 4 ? [...n.slice(0, 3), `mais ${n.length - 3}`] : n)}` : "Ninguém treinou hoje ainda"; }
/** Quem é a pessoa da mensagem. O banco manda um código por pessoa (`quem`); sem ele, vale o apelido. A mensagem guardada antes de o código existir conta para a única pessoa com aquele apelido. */
export function quemE(msgs) { const p = new Map(); for (const m of msgs) if (m.quem && !m.eu) p.set(m.apelido, (p.get(m.apelido) || new Set()).add(m.quem)); return (m) => m.quem || (p.get(m.apelido)?.size === 1 ? [...p.get(m.apelido)][0] : m.apelido); }
/** O nome na tela. Duas pessoas com o mesmo apelido viram "Ana" e "Ana 2", igual para todo o grupo. */
export function nomesDe(msgs) {
  const p = new Map(), quem = quemE(msgs); for (const m of msgs) if (m.quem) p.set(m.apelido, (p.get(m.apelido) || new Set()).add(m.quem));
  return (m) => { const i = [...(p.get(m.apelido) || [])].sort().indexOf(quem(m)); return i > 0 ? `${m.apelido} ${i + 1}` : m.apelido; };
}
/** O placar da semana: uma linha por pessoa, só com o que cada uma mandou desde segunda-feira. `diaDe(iso)` = a data no aparelho. */
export function placarDaSemana(msgs, hoje, diaDe) {
  const ini = inicioDaSemana(hoje), p = new Map(), quem = quemE(msgs), nome = nomesDe(msgs);
  for (const m of msgs) {
    const f = m.tipo === "texto" && leFeito(m.texto), dia = diaDe(m.criado); if (!f || dia < ini) continue;
    const k = m.eu ? "eu" : `x:${quem(m)}`, x = p.get(k) || { apelido: m.eu ? m.apelido : nome(m), eu: Boolean(m.eu), treino: 0, dieta: 0, agua: 0, tudo: 0, hoje: {} };
    x[f.tipo] = Math.max(x[f.tipo], f.n); if (f.tudo) x.tudo = Math.min(7, x.tudo + 1); if (dia === hoje) x.hoje[f.tipo] = true; p.set(k, x);
  }
  return [...p.values()].sort((a, b) => b.treino - a.treino || b.tudo - a.tudo || b.dieta + b.agua - (a.dieta + a.agua) || a.apelido.localeCompare(b.apelido, "pt-BR"));
}
/** O servidor só devolve as últimas 50 mensagens. O que já contou na semana fica guardado no aparelho, para o placar não diminuir quando a conversa cresce. O que foi apagado sai. */
export function juntaFeitos(guardados, msgs, hoje, diaDe) {
  const ini = inicioDaSemana(hoje), vale = (m) => m.tipo === "texto" && leFeito(m.texto) && diaDe(m.criado) >= ini, de = msgs.length ? msgs[0].id : Infinity, p = new Map();
  if (msgs.length) for (const m of guardados || []) if (m.id < de && vale(m)) p.set(m.id, m);
  for (const m of msgs) if (vale(m)) p.set(m.id, { id: m.id, apelido: m.apelido, tipo: "texto", texto: m.texto, criado: m.criado, eu: Boolean(m.eu), ...(m.quem ? { quem: m.quem } : {}) });
  return [...p.values()].sort((a, b) => a.id - b.id);
}
/** O lugar no ranking. Quem empata em tudo divide o mesmo lugar. */
export const lugar = (p, i) => { const c = (x) => [x.treino, x.tudo, x.dieta + x.agua].join(); return p.findIndex((x) => c(x) === c(p[i])) + 1; };
/** Quantas das três coisas do combinado a pessoa já contou hoje. */
export const feitasHoje = (x) => COMBINADO.filter(([k]) => x.hoje[k]).length;
export const parabens = (apelido) => `👏 Boa, ${apelido}!`;
/** Dá para bater palma? Só para o que outra pessoa fez hoje, e uma vez por feito. */
export const podeParabens = (m, msgs, hoje, diaDe) => !m.eu && m.tipo === "texto" && Boolean(leFeito(m.texto)) && diaDe(m.criado) === hoje && !msgs.some((x) => x.eu && x.id > m.id && x.texto === parabens(m.apelido));
export const conviteDoGrupo = (nome, codigo) => `Vem treinar e comer bem comigo no grupo "${nome}" do Meus Gastos. Toque no link, crie a sua conta e você já entra: https://meugastos.com.br/#grupo=${codigo} (ou abra o app em Treino, Meu grupo, e use o código ${codigo})`;

/** app: { $, esc, ico, openDlg, voltaPasso, toast, toastDesfazer, armDelete, uso, hoje, isoLocal, hhmm, ddmm, store(), temConta(), criarConta(), apelido(), guardaApelido(a), dias(), feitosNaSemana(), treinoDeHoje(), abreReceita(nome, volta), receitas(), convite(), limpaConvite(), demo(), copos(), comeuHoje() } */
export function criaGrupo(app) {
  const { $, esc, ico, openDlg, voltaPasso, toast, toastDesfazer, armDelete, uso, hoje, isoLocal, hhmm, ddmm } = app;
  let grupos = null, atual = null, msgs = [], timer = 0, vez = 0, chegou = false, feitos = [], juntos = [];
  const lembra = (id) => { try { if (id) localStorage.setItem("cg-grupo", id); else localStorage.removeItem("cg-grupo"); } catch { /* nada */ } }, lembrado = () => { try { return localStorage.getItem("cg-grupo") || ""; } catch { return ""; } };
  const para = () => { clearInterval(timer); timer = 0; }, diaDe = (iso) => isoLocal(new Date(iso).getTime());
  const tela = (html, volta = null) => { para(); openDlg(`<div id="gpRoot" class="rcx vdx gp">${volta ? `<button type="button" class="link rc-volta" id="gpVolta">‹ Voltar</button>` : ""}${html}</div>`); voltaPasso(volta); if ($("gpVolta")) $("gpVolta").onclick = volta; $("dlg").scrollTop = 0; };
  const erro = (e) => { const t = erroDoGrupo(e); if ($("gpMsg")) $("gpMsg").textContent = t; else toast(t); };
  const chave = (k) => (app.demo() ? `${k}-demo` : k), le = (k, d) => { try { return JSON.parse(localStorage.getItem(chave(k))) ?? d; } catch { return d; } }, grava = (k, v) => { try { localStorage.setItem(chave(k), JSON.stringify(v)); } catch { /* sem espaço */ } };
  /** Os meus grupos. Sem internet, os da última vez. */
  async function meusGrupos() {
    try { const l = (await comPrazo(app.store().salasLista(), 12000)).filter(ehGrupo); grava("cg-grupo-lista", l); return l; } catch (e) { const l = le("cg-grupo-lista", []); if (semInternet(e) && l.length) return l; throw e; }
  }
  const guardaFeitos = () => { juntos = juntaEncontros(juntos, msgs, hoje(), diaDe); const g = le("cg-grupo-junto", {}); g[atual.id] = juntos; grava("cg-grupo-junto", g); feitos = juntaFeitos(feitos, msgs, hoje(), diaDe); const t = le("cg-grupo-placar", {}); t[atual.id] = feitos; grava("cg-grupo-placar", t); };
  const esqueceFeitos = () => { try { localStorage.removeItem(chave("cg-grupo-placar")); localStorage.removeItem(chave("cg-grupo-junto")); } catch { /* nada */ } feitos = []; juntos = []; };
  /** Duas mensagens em menos de 2 segundos o servidor recusa: espera e manda de novo, uma vez. */
  async function manda(id, t) {
    const vai = () => comPrazo(app.store().salaMsgEnviar(id, t), 15000);
    try { return await vai(); } catch (e) { if (!String(e?.message ?? e).includes("devagar")) throw e; await new Promise((r) => setTimeout(r, 2200)); return vai(); }
  }

  const momentos = criaMomentos({ $, esc, toast, toastDesfazer, armDelete, uso, store: () => app.store(), tela: (h, v) => tela(h, v), chave, nomeDaqui: () => nomeDoGrupo(atual), bloqueou: esqueceFeitos });

  async function abrir() {
    if (!app.temConta() || (app.demo() && app.convite())) return semConta();
    const eu = ++vez; tela(`<h3>Meu grupo</h3><p class="rc-info">Abrindo o seu grupo…</p>`);
    try { grupos = await meusGrupos(); } catch (e) { if (eu !== vez || !$("gpRoot")) return; tela(`<h3>Meu grupo</h3><p class="auth-msg err" id="gpMsg" role="alert"></p><button class="btn primary" type="button" id="gpDeNovo">Tentar de novo</button>`); $("gpDeNovo").onclick = abrir; return erro(e); }
    if (eu !== vez || !$("gpRoot")) return;   // a pessoa fechou enquanto carregava
    const ja = app.convite() && grupos.find((g) => g.codigo === codigoLimpo(app.convite())); if (ja) { app.limpaConvite(); atual = ja; return dentro(); }   // tocou no link de um grupo onde já está
    if (app.convite() || !grupos.length) return entrada(grupos.length > 0);
    atual = grupos.find((g) => g.id === lembrado()) || grupos[0]; dentro();
  }
  function semConta() {
    tela(`<div class="rc-heroi"><i class="emo" aria-hidden="true">👥</i><b>${app.convite() ? "Você foi convidado" : "Treine e coma bem junto"}</b><p>${app.convite() ? "Crie a sua conta e entre no grupo." : "Para ter um grupo, você precisa de uma conta. É assim que o app sabe quem é quem."}</p><button class="btn primary" type="button" id="gpConta">Criar minha conta</button></div>`);
    $("gpConta").onclick = () => { $("dlg").close(); app.criarConta(); };
  }
  function entrada(temOutro) {
    const cod = app.convite();
    tela(`<h3>${cod ? "Você foi convidado" : "Treine e coma bem junto"}</h3><p class="rc-info">${cod ? "Diga como quer ser chamado e entre." : "Chame quem treina ou cuida da alimentação com você."}</p>
      <label class="f">Seu apelido<input class="in" id="gpAp" maxlength="24" value="${esc(app.apelido())}" placeholder="Como o grupo vai te ver" autocomplete="nickname"></label>
      <p class="auth-msg err" id="gpMsg" role="alert"></p>
      ${cod ? "" : `<form id="gpCria" class="vd-form" autocomplete="off"><label class="f">Nome do grupo<input class="in" id="gpNome" maxlength="30" placeholder="Ex.: Turma das 6h"></label><button class="btn primary" type="submit">Criar grupo</button></form>`}
      <form id="gpEntra" class="vd-form" autocomplete="off"><label class="f">${cod ? "Código do convite" : "Já tem um código?"}<input class="in" id="gpCod" maxlength="8" value="${esc(cod)}" placeholder="6 letras e números" autocapitalize="characters"></label><button class="btn${cod ? " primary" : ""}" type="submit">Entrar no grupo</button></form>
      <p class="hint">O grupo vê só o que você mandar. Peso, calorias e dinheiro não vão.</p>${cod && !temOutro ? `<div class="gp-fim"><button type="button" class="link" id="gpSemConv">Criar o meu grupo</button></div>` : ""}`, temOutro ? () => { app.limpaConvite(); atual = grupos[0]; dentro(); } : null);
    if ($("gpSemConv")) $("gpSemConv").onclick = () => { app.limpaConvite(); entrada(false); };
    const ap = () => { const a = $("gpAp").value.trim(); if (!a) { $("gpMsg").textContent = "Escreva o seu apelido."; $("gpAp").focus(); } return a; };
    const vai = async (form, fn) => {
      const bs = form.querySelectorAll("button"); bs.forEach((b) => (b.disabled = true));
      try { const r = await fn(); app.limpaConvite(); if (!ehGrupo({ ...r, tipo: "privada" })) { bs.forEach((b) => (b.disabled = false)); $("gpMsg").textContent = "Esse código é de uma sala de motoristas. Ela está em Motorista, Comunidade."; return; } atual = { ...r, tipo: "privada" }; lembra(r.id); if ($("gpRoot")) { grupos = [...(grupos || []).filter((g) => g.id !== r.id), atual]; chegou = form.id === "gpEntra"; dentro(); } } catch (e) { erro(e); bs.forEach((b) => (b.disabled = false)); }
    };
    if ($("gpCria")) $("gpCria").addEventListener("submit", (ev) => { ev.preventDefault(); const a = ap(), n = $("gpNome").value.trim(); if (!a) return; if (!n) { $("gpMsg").textContent = "Dê um nome para o grupo."; return $("gpNome").focus(); } app.guardaApelido(a); vai(ev.target, () => app.store().salaCriar(`${MARCA_GRUPO} ${n}`, a)); });
    $("gpEntra").addEventListener("submit", (ev) => { ev.preventDefault(); const a = ap(), c = codigoLimpo($("gpCod").value); if (!a) return; if (c.length < 6) { $("gpMsg").textContent = "O código tem 6 letras e números."; return $("gpCod").focus(); } app.guardaApelido(a); vai(ev.target, () => app.store().salaEntrarCodigo(c, a)); });
  }

  /* ---------- dentro do grupo ---------- */
  /** v427: o ranking e a conversa em abas; a tela deixou de ser uma tira comprida. */
  let aba = "r";
  function mostra(qual) {
    aba = qual; $("dlgBody").querySelectorAll("[data-gp-parte]").forEach((x) => (x.hidden = x.dataset.gpParte !== aba));
    $("dlgBody").querySelectorAll("[data-gp-aba]").forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.gpAba === aba)); if (b.dataset.gpAba === "c" && aba === "c") b.textContent = "Conversa"; });
    if (aba === "c" && $("gpLista")) $("gpLista").scrollTop = $("gpLista").scrollHeight;
  }
  const minha = () => placarDaSemana(feitos, hoje(), diaDe).find((x) => x.eu) || { treino: 0, dieta: 0, agua: 0, hoje: {} };
  const quando = (iso) => (diaDe(iso) === hoje() ? hhmm(new Date(iso).getTime()) : ddmm(diaDe(iso)));
  function dentro() {
    lembra(atual.id); msgs = []; feitos = le("cg-grupo-placar", {})[atual.id] || []; juntos = le("cg-grupo-junto", {})[atual.id] || [];
    tela(`<h3>${esc(nomeDoGrupo(atual))}</h3>${grupos.length > 1 ? `<div class="rc-chips">${grupos.map((g) => `<button type="button" class="rc-chip" data-gp-id="${esc(g.id)}" aria-pressed="${g.id === atual.id}">${esc(nomeDoGrupo(g))}</button>`).join("")}</div>` : ""}
      <section class="gp-gente" id="gpGente" hidden></section>
      <div class="mot-abas gp-abas" role="group" aria-label="Mostrar"><button type="button" data-gp-aba="r">Ranking</button><button type="button" data-gp-aba="c">Conversa</button></div>
      <div data-gp-parte="r">${momentos.html()}
      <section class="gp-junto" id="gpJunto"></section>
      <section class="gp-placar" id="gpPlacar" aria-live="polite"><p class="rc-info">Carregando…</p></section>
      <section class="gp-comb"><h4>Combinado de hoje <span id="gpQuantos"></span></h4><p class="hint" id="gpDica" hidden></p>
        <div class="gp-feitos">${COMBINADO.map(([k, e, n]) => `<button type="button" class="btn primary" id="${BOTAO[k]}"><i aria-hidden="true">${e}</i><span>${n}</span></button>`).join("")}</div></section>
      <div class="gp-chama" id="gpChama"><button type="button" class="btn" id="gpConvida">Chamar um amigo · ${esc(atual.codigo || "")}</button></div></div>
      <p class="auth-msg err" id="gpMsg" role="alert"></p>
      <div data-gp-parte="c"><ul class="chat-lista gp-lista" id="gpLista" aria-live="polite"></ul>
      <form class="ag-form" id="gpForm" autocomplete="off"><input class="in" id="gpTxt" maxlength="280" placeholder="Escreva para o grupo" aria-label="Mensagem para o grupo" enterkeyhint="send"><button class="btn primary" type="submit">Enviar</button></form>
      <div class="rc-dois"><button type="button" id="gpMandaT"><span>📋 Mandar meu treino</span></button><button type="button" id="gpMandaR"><span>🍽️ Mandar receita</span></button></div></div>
      <div class="gp-fim"><button type="button" class="link" id="gpOutro">Criar ou entrar em outro</button><button type="button" class="link" id="gpAvisa" hidden></button><button type="button" class="link" id="gpBloq" hidden>Pessoas bloqueadas</button><button type="button" class="link" id="gpSai">Sair do grupo</button></div>`);
    $("dlgBody").querySelectorAll("[data-gp-id]").forEach((b) => (b.onclick = () => { atual = grupos.find((g) => g.id === b.dataset.gpId); dentro(); }));
    $("dlgBody").querySelectorAll("[data-gp-aba]").forEach((b) => (b.onclick = () => mostra(b.dataset.gpAba))); mostra(aba);
    COMBINADO.forEach(([k]) => ($(BOTAO[k]).onclick = () => feito(k)));
    $("gpForm").addEventListener("submit", async (ev) => { ev.preventDefault(); const t = $("gpTxt").value.trim(); if (!t) return $("gpTxt").focus(); const b = ev.target.querySelector("button"); if (b.disabled) return; b.disabled = true; const foi = await envia(t); b.disabled = false; if (foi && $("gpTxt")) $("gpTxt").value = ""; });
    $("gpMandaT").onclick = mandaTreino; $("gpMandaR").onclick = () => { toast("Abra uma receita e toque em Mandar para o grupo."); app.receitas(); };
    $("gpConvida").onclick = async () => { const t = conviteDoGrupo(nomeDoGrupo(atual), atual.codigo); try { if (navigator.share) return await navigator.share({ text: t }); } catch (e) { if (e?.name === "AbortError") return; } try { await navigator.clipboard.writeText(t); toast("Convite copiado. Cole no WhatsApp."); } catch { toast(`Código: ${atual.codigo}`); } };
    $("gpOutro").onclick = () => entrada(true);
    armDelete($("gpSai"), async () => { try { await app.store().salaSair(atual.id); lembra(""); esqueceFeitos(); abrir(); } catch (e) { erro(e); } }, "Toque de novo para sair");
    pintaAviso(); momentos.bloqueados($("gpBloq"), dentro); momentos.carrega(atual.id, dentro); pintaGente(); gente(); let volta = 0;
    busca(true); timer = setInterval(() => { busca(false); if (++volta % 10 === 0 && !document.hidden && $("moFaixa")) { momentos.carrega(atual.id, dentro); gente(); } }, 6000);
  }
  /** Avisar no celular quando um amigo postar. Só aparece quando o servidor já sabe fazer isso, e só avisa quem ligou. */
  async function pintaAviso() {
    const a = app.avisos; if (!a) return; let on; try { if (!(await a.pode())) return; on = await a.ligado(); } catch { return; }
    const b = $("gpAvisa"); if (!b) return; b.hidden = false; b.textContent = on ? "Parar de me avisar" : "Me avisar quando postarem";
    b.onclick = async () => { b.disabled = true; try { await a.muda(!on); toast(on ? "Pronto. Você não recebe mais avisos do grupo." : "Pronto. Você recebe até um aviso por hora, e nenhum à noite."); } catch (e) { toast(String(e?.message || e)); } if (b.isConnected) { b.disabled = false; pintaAviso(); } };
  }
  /** Quantas pessoas estão no grupo. Sozinha, a pessoa vê primeiro o botão de chamar. */
  function pintaGente() {
    const el = $("gpGente"); if (!el) return; const n = Number(atual.pessoas) || 0, so = n === 1, bt = $("gpConvida"), oi = chegou && !so; el.hidden = !so && !oi;
    el.innerHTML = so ? `<b>Só você está aqui</b><p>Chame quem treina ou come bem com você.</p>` : oi ? `<b>Você entrou no grupo</b><button type="button" class="btn primary" id="gpOi">👋 Dizer oi</button>` : "";
    bt.classList.toggle("primary", so); (so ? el : $("gpChama")).append(bt); if (!so && n) { const p = document.createElement("p"); p.className = "hint"; p.id = "gpN"; p.textContent = `${n} pessoas no grupo.`; $("gpN")?.remove(); $("gpChama").append(p); }
    if ($("gpOi")) $("gpOi").onclick = async () => { const b = $("gpOi"); b.disabled = true; if (await envia("👋 Oi! Cheguei no grupo.")) { chegou = false; pintaGente(); } else if (b.isConnected) b.disabled = false; };
  }
  async function gente() {
    const id = atual.id, era = Number(atual.pessoas) || 0; let l; try { l = await meusGrupos(); } catch { return; }
    const g = l.find((x) => x.id === id); if (!g || atual?.id !== id || !$("gpGente")) return; grupos = l; atual = g; if (era && g.pessoas > era) toast("Entrou mais gente no grupo."); if (g.pessoas !== era) pintaGente();
  }
  async function busca(primeira) {
    if (!$("gpLista") || !$("dlg").open) return para(); if (document.hidden) return;
    const id = atual.id;
    try { const novas = await app.store().salaMsgs(id, primeira ? 0 : msgs.at(-1)?.id || 0); if (atual?.id !== id || !$("gpLista")) return; msgs = primeira ? novas : juntaMsgs(msgs, novas); guardaFeitos(); if (atual.pessoas === 1 && novas.some((m) => !m.eu)) gente(); $("gpMsg").textContent = ""; if (primeira || novas.length) desenha(primeira); if (!primeira && aba === "r" && novas.some((m) => !m.eu && m.tipo === "texto")) { const b = $("dlgBody").querySelector('[data-gp-aba="c"]'); if (b) b.textContent = "Conversa (nova)"; } } catch (e) { if ($("gpLista")) { erro(e); if (primeira) desenha(true); } }
  }
  function desenha(rolar) {
    const ul = $("gpLista"); if (!ul) return; pintaJunto(); const p = placarDaSemana(feitos, hoje(), diaDe), eu = minha(), nome = nomesDe(juntaMsgs(feitos, msgs)), perto = ul.scrollHeight - ul.scrollTop - ul.clientHeight < 80;
    $("gpPlacar").innerHTML = p.length ? `<b class="gp-hoje">${esc(quemFoiHoje(p))}</b><h4>Ranking da semana</h4><ol>${p.map((x, i) => `<li${x.eu ? ' class="eu"' : ""}><i class="gp-lug" aria-label="${lugar(p, i)}º lugar">${["", "🥇", "🥈", "🥉"][lugar(p, i)] || `${lugar(p, i)}º`}</i><b>${x.eu ? "Você" : esc(x.apelido)}<small${feitasHoje(x) === 3 ? ' class="tudo"' : ""}>${feitasHoje(x) === 3 ? "Fechou o dia" : `${feitasHoje(x)} de 3 combinados hoje`}${x.tudo ? ` · ${x.tudo} ${x.tudo === 1 ? "treino completo" : "treinos completos"}` : ""}</small></b>${COMBINADO.map(([k, e, , , um, mais]) => `<span aria-label="${x[k]} ${x[k] === 1 ? um : mais}">${e} ${x[k]}</span>`).join("")}</li>`).join("")}</ol><p class="hint">Ganha quem treina mais dias. No empate, quem não pulou exercício. Recomeça na segunda.</p>` : `<p class="gp-zero"><b>Quem começa a semana?</b> Toque embaixo no que você já fez hoje.</p>`;
    COMBINADO.forEach(([k, e, n]) => { const b = $(BOTAO[k]); if (!b) return; if (!b.dataset.vai) b.disabled = Boolean(eu.hoje[k]); b.innerHTML = `<i aria-hidden="true">${eu.hoje[k] ? "✓" : e}</i><span>${n}</span>`; });
    const q = feitasHoje(eu), falta = [["treino", "O treino", () => app.treinoDeHoje()], ["dieta", "O que você comeu", () => app.comeuHoje()], ["agua", "A água", () => app.copos()]].filter(([k, , f]) => !eu.hoje[k] && f()).map(([, n]) => n);
    $("gpQuantos").textContent = q === 3 ? "· dia fechado" : `· ${q} de 3`; $("gpDica").hidden = !falta.length; $("gpDica").textContent = falta.length ? `${falta[0]} de hoje já está no app. Toque para contar ao grupo.` : "";
    ul.innerHTML = msgs.length ? msgs.map((m) => { const r = m.tipo === "texto" ? leReceita(m.texto) : "", t = m.tipo === "texto" ? leTreino(m.texto) : null; return `<li class="chat-m${m.eu ? " eu" : ""}"><span class="quem">${m.eu ? "Você" : esc(nome(m))} · ${quando(m.criado)}</span><p>${m.tipo !== "texto" ? "Mandou um áudio. Ouça em Comunidade." : t ? `<b>${m.texto.startsWith("📋") ? "📋 Treino" : "🏋️ Treinei"}: ${esc(t.foco)}</b><small>${t.min ? `${t.min} min · marcado no app` : m.texto.startsWith("📋") ? "Para quem quiser fazer" : ""}</small><small>${t.ex.map((x) => esc(exercicio(x.id).nome)).join(", ")}</small>` : esc(m.texto)}</p>${t && !m.eu ? `<button type="button" class="link" data-gp-t="${m.id}">Fazer este treino</button>` : ""}${r && app.temReceita(r) ? `<button type="button" class="link" data-gp-r="${esc(r)}">Ver a receita</button>` : ""}${podeParabens(m, msgs, hoje(), diaDe) ? `<button type="button" class="link" data-gp-p="${m.id}">👏 Parabéns</button>` : ""}${m.pode_apagar ? `<button type="button" class="chat-x" data-gp-x="${m.id}" aria-label="Apagar a mensagem">Apagar</button>` : ""}</li>`; }).join("") : `<li class="chat-vazio">Ninguém escreveu ainda. Mande um oi.</li>`;
    if (rolar || perto) ul.scrollTop = ul.scrollHeight;
    ul.querySelectorAll("[data-gp-r]").forEach((b) => (b.onclick = () => { para(); app.abreReceita(b.dataset.gpR, dentro); }));
    ul.querySelectorAll("[data-gp-p]").forEach((b) => (b.onclick = async () => { b.disabled = true; const m = msgs.find((x) => x.id === Number(b.dataset.gpP)), r = await envia(parabens(m.apelido)); if (r) toastDesfazer("Parabéns mandado.", () => apaga(r.id)); else if (b.isConnected) b.disabled = false; }));
    ul.querySelectorAll("[data-gp-t]").forEach((b) => (b.onclick = () => { const m = msgs.find((x) => x.id === Number(b.dataset.gpT)); para(); app.recebeTreino(leTreino(m.texto), m.apelido, dentro); }));
    ul.querySelectorAll("[data-gp-x]").forEach((b) => armDelete(b, () => apaga(Number(b.dataset.gpX)), "Toque de novo"));
  }
  /** O próximo treino juntos, com um toque para dizer que vai. Sem nenhum, só o botão de marcar. */
  function pintaJunto() {
    const el = $("gpJunto"); if (!el) return; const l = encontros(juntos, diaDe), html = l.map((e) => { const n = [...e.vao.filter((x) => !x.eu).map((x) => esc(x.apelido)), ...(e.eu ? ["você"] : [])], d = diaDoIso(e.data);
      return `<div class="gp-enc"><small>Treino juntos · ${e.data === hoje() ? "hoje" : `${d}, ${diaMes(e.data)}`}${e.hora ? `, às ${e.hora}` : ""}</small><b>${esc(e.nome)}</b><p>${n.length === 1 ? "Vai" : "Vão"}: ${juntaNomes(n)}</p>${e.eu ? `<button type="button" class="link" data-gp-nv="${e.data}">${e.meu ? "Desmarcar" : "Não vou mais"}</button>` : `<button type="button" class="btn primary" data-gp-v="${e.data}">Eu vou</button>`}</div>`; }).join("") + `<button type="button" class="btn" id="gpMarca">📅 Marcar um treino juntos</button>`;
    if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html; $("gpMarca").onclick = marca;
    el.querySelectorAll("[data-gp-v]").forEach((b) => (b.onclick = async () => { b.disabled = true; const e = l.find((x) => x.data === b.dataset.gpV); if (await envia(textoDoVou(e.data))) { para(); app.treinarJunto(e, dentro); } else if (b.isConnected) b.disabled = false; }));
    el.querySelectorAll("[data-gp-nv]").forEach((b) => { const e = l.find((x) => x.data === b.dataset.gpNv); armDelete(b, () => apaga(e.meu ? e.id : e.eu.id), "Toque de novo"); });
  }
  function marca() {
    const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(hoje() + "T12:00:00"); d.setDate(d.getDate() + i); return isoLocal(d.getTime()); }); let data = dias[1], tipo = "todo", hora = "";
    const ch = (at, k, n, on) => `<button type="button" class="rc-chip" ${at}="${k}" aria-pressed="${on}">${n}</button>`, mostra = () => {
      tela(`<h3>Marcar um treino juntos</h3><h4>Que dia?</h4><div class="rc-chips">${dias.map((d, i) => ch("data-mj", d, i === 0 ? "hoje" : i === 1 ? "amanhã" : `${diaDoIso(d).slice(0, 3)} ${diaMes(d)}`, d === data)).join("")}</div><label class="f">Que horas? (se quiser)<input class="in" type="time" id="mjHora" value="${hora}"></label>
        <h4>O que treinar?</h4><div class="rc-chips">${TIPOS_DE_DIA.map(([k, n]) => ch("data-mt", k, n, k === tipo)).join("")}</div><p class="rc-info">Cada um faz no seu nível, com a sua carga.</p><p class="auth-msg err" id="gpMsg" role="alert"></p><div class="rc-pe"><button type="button" class="btn primary" id="mjVai">Chamar o grupo</button></div>`, dentro);
      const de = (s, f) => $("dlgBody").querySelectorAll(s).forEach((b) => (b.onclick = () => { hora = $("mjHora").value; f(b); const y = $("dlg").scrollTop; mostra(); $("dlg").scrollTop = y; })); de("[data-mj]", (b) => { data = b.dataset.mj; }); de("[data-mt]", (b) => { tipo = b.dataset.mt; });
      $("mjVai").onclick = async () => { const b = $("mjVai"); b.disabled = true; hora = $("mjHora").value; if (await envia(textoDoEncontro({ data, hora, tipo }))) app.treinarJunto({ data, tipo }, dentro); else if (b.isConnected) b.disabled = false; };
    }; mostra();
  }
  async function apaga(id) { try { await app.store().salaMsgApagar(id); msgs = msgs.filter((m) => m.id !== id); feitos = feitos.filter((m) => m.id !== id); juntos = juntos.filter((m) => m.id !== id); guardaFeitos(); desenha(); } catch (e) { erro(e); } }
  async function envia(t) {
    const id = atual.id;
    try { const m = await manda(id, t); uso("chat_mensagem"); if (atual.id !== id) return m; msgs = juntaMsgs(msgs.filter((x) => x.id !== m.id), [m]); guardaFeitos(); if ($("gpMsg")) $("gpMsg").textContent = ""; desenha(true); return m; } catch (e) { erro(e); return null; }
  }
  async function feito(tipo) {
    const eu = minha(); if (eu.hoje[tipo]) return;
    const n = Math.min(7, Math.max(eu[tipo] + 1, tipo === "treino" ? app.feitosNaSemana() : 0)), b = $(BOTAO[tipo]); if (b.dataset.vai) return; b.dataset.vai = "1"; b.disabled = true;
    const m = await envia(textoDoFeito(tipo, n, tipo === "treino" ? app.treinoDeHoje() : null)); delete b.dataset.vai; if (!m) { if (b.isConnected) b.disabled = false; return; }
    toastDesfazer(feitasHoje(minha()) === 3 ? "Dia fechado. Você fez as 3." : COMBINADO.find(([k]) => k === tipo)[3], () => apaga(m.id));
  }
  function mandaTreino() {
    const d = app.dias(); if (!d.length) return toast("Monte o seu treino primeiro, em Treino.");
    tela(`<h3>Que treino mandar?</h3><ul class="rc-pratos">${d.map((x, i) => `<li class="rc-prato"><button type="button" class="rc-abre" data-gp-d="${i}"><span class="rc-tx"><b>${esc(x.foco)}</b><small>${x.ex.length} exercícios</small></span>${ico("chev")}</button></li>`).join("")}</ul>`, dentro);
    $("dlgBody").querySelectorAll("[data-gp-d]").forEach((b) => (b.onclick = async () => { b.disabled = true; if (await mandar(textoDoDiaDeTreino(d[Number(b.dataset.gpD)]))) dentro(); else b.disabled = false; }));
  }
  /** Manda de outra tela (fim do treino, receita). Sem grupo, abre a entrada. Devolve se foi. */
  async function mandar(t) {
    if (!app.temConta()) { semConta(); return false; }
    try {
      const l = await meusGrupos(); if (!l.length) { grupos = []; entrada(false); return false; }
      const g = l.find((x) => x.id === lembrado()) || l[0], m = await manda(g.id, t); uso("chat_mensagem");
      toastDesfazer(`Mandado para ${nomeDoGrupo(g)}.`, async () => { try { await app.store().salaMsgApagar(m.id); if ($("gpLista")) { msgs = msgs.filter((x) => x.id !== m.id); desenha(); } } catch (e) { toast(erroDoGrupo(e)); } }); return true;
    } catch (e) { toast(erroDoGrupo(e)); return false; }
  }
  /** O treino que acabou de terminar vai para o placar, uma vez por dia. */
  async function mandarTreino() {
    if (!app.temConta()) { semConta(); return false; }
    try {
      const l = await meusGrupos(); if (!l.length) { grupos = []; entrada(false); return false; }
      const g = l.find((x) => x.id === lembrado()) || l[0], eu = placarDaSemana(juntaFeitos(le("cg-grupo-placar", {})[g.id], await app.store().salaMsgs(g.id, 0), hoje(), diaDe), hoje(), diaDe).find((x) => x.eu);
      if (eu?.hoje.treino) { toast("O treino de hoje já está contado no grupo."); return true; }
      return mandar(textoDoFeito("treino", Math.min(7, Math.max((eu?.treino || 0) + 1, app.feitosNaSemana())), app.treinoDeHoje()));
    } catch (e) { toast(erroDoGrupo(e)); return false; }
  }
  /** Uma imagem pronta (a tela Postar) vai para os momentos do grupo, depois de a pessoa conferir. */
  async function mandarFoto(arq, volta) {
    if (!app.temConta()) return semConta();
    try {
      const t = await reduzFoto(arq), l = await meusGrupos(); if (!l.length) { grupos = []; const ok = momentos.guardaFoto(t); entrada(false); if (ok) toast("A foto ficou guardada. Crie o grupo para postar."); return; }
      grupos = l; atual = l.find((x) => x.id === lembrado()) || l[0]; momentos.confirma(atual.id, t, "", dentro, volta);
    } catch (e) { toast(erroDoMomento(e)); }
  }
  return { abrir, mandar, mandarTreino, mandarFoto, receita: (nome) => mandar(textoDaReceita(nome)), fechou: () => { vez++; para(); chegou = false; } };
}
