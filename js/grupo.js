/* ---------- Meu grupo: quem treina e come junto ----------
   Usa as salas privadas que já existem no banco (supabase/salas.sql): entra quem tem o código, até 30 pessoas.
   O nome guardado começa com 💪, e é assim que o app separa estes grupos das salas dos motoristas.
   Nada vai sozinho: cada treino, dia de dieta ou receita só aparece no grupo quando a pessoa toca para mandar. */
import { juntaMsgs } from "./chat.js";
import { codigoLimpo, erroDaSala, ehGrupo, MARCA_GRUPO } from "./salas.js";
import { criaMomentos, erroDoMomento, reduzFoto } from "./momentos.js";
import { TODOS as EXERCICIOS, inicioDaSemana, exercicio } from "./treino.js";

export const nomeDoGrupo = (s) => String(s?.nome || "").replace(MARCA_GRUPO, "").trim() || "Meu grupo";
const listaEx = (ex, cabe) => { let t = ""; for (let i = 0; i < ex.length; i++) { const p = `${i ? "; " : ""}${exercicio(ex[i].id)?.nome || ex[i].id} ${ex[i].series}x${ex[i].max}`; if (t.length + p.length > cabe) return `${t}; e mais ${ex.length - i}`; t += p; } return t; };
/** "treino" ou "dieta" viram uma mensagem comum, que também se lê em qualquer versão do app. `f` = o treino feito e marcado no app: { foco, min, ex }. Sem ele, a pessoa só tocou no botão. */
export const textoDoFeito = (tipo, n, f = null) => (tipo === "treino" ? `🏋️ Treinei${f ? `: ${f.foco} · ${f.min || 1} min · ${listaEx(f.ex, 175)}` : ""} · ${n}º treino da semana` : `🥗 Comi bem hoje · ${n}º dia da semana`);
/** Lê a mensagem de volta: { tipo, n } ou null. O número vem na própria mensagem, então o placar vale mesmo com a conversa longa. */
export function leFeito(txt) {
  const m = /^(🏋️|🥗) .*?(\d)º (?:treino|dia) da semana$/u.exec(String(txt || "")); if (!m) return null;
  const n = Number(m[2]); return n >= 1 && n <= 7 ? { tipo: m[1] === "🥗" ? "dieta" : "treino", n } : null;
}
export const textoDaReceita = (nome) => `🍽️ Receita: ${nome}`;
export const leReceita = (txt) => /^🍽️ Receita: (.+)$/u.exec(String(txt || ""))?.[1] || "";
/** Um dia do treino em até 280 letras, o limite da mensagem. O que não couber vira "e mais N". */
export const textoDoDiaDeTreino = (d) => `📋 Treino: ${d.foco} · ${listaEx(d.ex, 215)}`;
/** Lê de volta um treino feito ou mandado: { foco, min, ex }. null quando não há exercícios que o app conheça. */
export function leTreino(txt) {
  const m = /^(?:🏋️ Treinei|📋 Treino): (.+?) · (?:(\d+) min · )?(.+?)(?: · \dº treino da semana)?$/u.exec(String(txt || "")); if (!m) return null;
  const ex = m[3].split("; ").map((p) => { const y = /^(.+) (\d+)x(\d+(?:\.\d+)?)$/.exec(p), e = y && EXERCICIOS.find((k) => k.nome === y[1]); return e ? { id: e.id, series: Number(y[2]), max: Number(y[3]) } : null; }).filter(Boolean);
  return ex.length ? { foco: m[1].slice(0, 40), min: Number(m[2]) || 0, ex } : null;
}
const juntaNomes = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);
/** "Hoje treinaram Bia e você": quem foi treinar hoje, em uma frase. */
export function quemFoiHoje(p) { const l = p.filter((x) => x.hoje.treino), n = [...l.filter((x) => !x.eu).map((x) => x.apelido), ...(l.some((x) => x.eu) ? ["você"] : [])]; return n.length ? `Hoje ${n.length === 1 ? "treinou" : "treinaram"} ${juntaNomes(n.length > 4 ? [...n.slice(0, 3), `mais ${n.length - 3}`] : n)}` : "Ninguém treinou hoje ainda"; }
/** O placar da semana: uma linha por pessoa, só com o que cada uma mandou desde segunda-feira. `diaDe(iso)` = a data no aparelho. */
export function placarDaSemana(msgs, hoje, diaDe) {
  const ini = inicioDaSemana(hoje), p = new Map();
  for (const m of msgs) {
    const f = m.tipo === "texto" && leFeito(m.texto), dia = diaDe(m.criado); if (!f || dia < ini) continue;
    const k = m.eu ? "eu" : `x:${m.apelido}`, x = p.get(k) || { apelido: m.apelido, eu: Boolean(m.eu), treino: 0, dieta: 0, hoje: {} };
    x[f.tipo] = Math.max(x[f.tipo], f.n); if (dia === hoje) x.hoje[f.tipo] = true; p.set(k, x);
  }
  return [...p.values()].sort((a, b) => b.treino + b.dieta - (a.treino + a.dieta) || b.treino - a.treino || a.apelido.localeCompare(b.apelido, "pt-BR"));
}
export const conviteDoGrupo = (nome, codigo) => `Vem treinar e comer bem comigo no grupo "${nome}" do Meus Gastos. Toque no link e pronto: https://meugastos.com.br/#grupo=${codigo} (ou abra o app, vá em Treino, Meu grupo, e digite o código ${codigo})`;

/** app: { $, esc, ico, openDlg, voltaPasso, toast, toastDesfazer, armDelete, uso, hoje, isoLocal, hhmm, ddmm, store(), temConta(), criarConta(), apelido(), guardaApelido(a), dias(), feitosNaSemana(), treinoDeHoje(), abreReceita(nome, volta), receitas(), convite(), limpaConvite() } */
export function criaGrupo(app) {
  const { $, esc, ico, openDlg, voltaPasso, toast, toastDesfazer, armDelete, uso, hoje, isoLocal, hhmm, ddmm } = app;
  let grupos = null, atual = null, msgs = [], timer = 0, vez = 0;
  const lembra = (id) => { try { if (id) localStorage.setItem("cg-grupo", id); else localStorage.removeItem("cg-grupo"); } catch { /* nada */ } }, lembrado = () => { try { return localStorage.getItem("cg-grupo") || ""; } catch { return ""; } };
  const para = () => { clearInterval(timer); timer = 0; }, diaDe = (iso) => isoLocal(new Date(iso).getTime());
  const tela = (html, volta = null) => { para(); openDlg(`<div id="gpRoot" class="rcx vdx gp">${volta ? `<button type="button" class="link rc-volta" id="gpVolta">‹ Voltar</button>` : ""}${html}</div>`); voltaPasso(volta); if ($("gpVolta")) $("gpVolta").onclick = volta; $("dlg").scrollTop = 0; };
  const erro = (e) => { const m = String(e?.message ?? e), t = m.includes("salas_demais") ? "Você já criou 5 grupos. Saia de um para criar outro." : m.includes("sala_cheia") ? "Esse grupo já tem 30 pessoas." : erroDaSala(e).replace("nesta sala", "neste grupo").replace("da sala", "do grupo").replace("Essa sala", "Esse grupo").replace("As salas ainda não foram ligadas", "Os grupos ainda não foram ligados"); if ($("gpMsg")) $("gpMsg").textContent = t; else toast(t); };

  const momentos = criaMomentos({ $, esc, toast, toastDesfazer, armDelete, uso, store: () => app.store(), tela: (h, v) => tela(h, v) });

  async function abrir() {
    if (!app.temConta()) return semConta();
    const eu = ++vez; tela(`<h3>Meu grupo</h3><p class="rc-info">Abrindo o seu grupo…</p>`);
    try { grupos = (await app.store().salasLista()).filter(ehGrupo); } catch (e) { if (eu !== vez || !$("gpRoot")) return; tela(`<h3>Meu grupo</h3><p class="auth-msg err" id="gpMsg" role="alert"></p><button class="btn primary" type="button" id="gpDeNovo">Tentar de novo</button>`); $("gpDeNovo").onclick = abrir; return erro(e); }
    if (eu !== vez || !$("gpRoot")) return;   // a pessoa fechou enquanto carregava
    if (app.convite() || !grupos.length) return entrada(grupos.length > 0);
    atual = grupos.find((g) => g.id === lembrado()) || grupos[0]; dentro();
  }
  function semConta() {
    tela(`<div class="rc-heroi"><i class="emo" aria-hidden="true">👥</i><b>Treine e coma bem junto</b><p>Para ter um grupo, você precisa de uma conta. É assim que o app sabe quem é quem.</p><button class="btn primary" type="button" id="gpConta">Criar minha conta</button></div>`);
    $("gpConta").onclick = () => { $("dlg").close(); app.criarConta(); };
  }
  function entrada(temOutro) {
    const cod = app.convite();
    tela(`<h3>${cod ? "Você foi convidado" : "Treine e coma bem junto"}</h3><p class="rc-info">${cod ? "Diga como quer ser chamado e entre." : "Chame quem treina ou cuida da alimentação com você."}</p>
      <label class="f">Seu apelido<input class="in" id="gpAp" maxlength="24" value="${esc(app.apelido())}" placeholder="Como o grupo vai te ver" autocomplete="nickname"></label>
      <p class="auth-msg err" id="gpMsg" role="alert"></p>
      ${cod ? "" : `<form id="gpCria" class="vd-form" autocomplete="off"><label class="f">Nome do grupo<input class="in" id="gpNome" maxlength="30" placeholder="Ex.: Turma das 6h"></label><button class="btn primary" type="submit">Criar grupo</button></form>`}
      <form id="gpEntra" class="vd-form" autocomplete="off"><label class="f">${cod ? "Código do convite" : "Já tem um código?"}<input class="in" id="gpCod" maxlength="8" value="${esc(cod)}" placeholder="6 letras e números" autocapitalize="characters"></label><button class="btn${cod ? " primary" : ""}" type="submit">Entrar no grupo</button></form>
      <p class="hint">O grupo vê só o que você mandar. Peso, calorias e dinheiro não vão.</p>`, temOutro ? () => { app.limpaConvite(); atual = grupos[0]; dentro(); } : null);
    const ap = () => { const a = $("gpAp").value.trim(); if (!a) { $("gpMsg").textContent = "Escreva o seu apelido."; $("gpAp").focus(); } return a; };
    const vai = async (form, fn) => {
      const bs = form.querySelectorAll("button"); bs.forEach((b) => (b.disabled = true));
      try { const r = await fn(); app.limpaConvite(); if (!ehGrupo({ ...r, tipo: "privada" })) { bs.forEach((b) => (b.disabled = false)); $("gpMsg").textContent = "Esse código é de uma sala de motoristas. Ela está em Motorista, Comunidade."; return; } atual = { ...r, tipo: "privada" }; lembra(r.id); if ($("gpRoot")) { grupos = [...(grupos || []).filter((g) => g.id !== r.id), atual]; dentro(); } } catch (e) { erro(e); bs.forEach((b) => (b.disabled = false)); }
    };
    if ($("gpCria")) $("gpCria").addEventListener("submit", (ev) => { ev.preventDefault(); const a = ap(), n = $("gpNome").value.trim(); if (!a) return; if (!n) { $("gpMsg").textContent = "Dê um nome para o grupo."; return $("gpNome").focus(); } app.guardaApelido(a); vai(ev.target, () => app.store().salaCriar(`${MARCA_GRUPO} ${n}`, a)); });
    $("gpEntra").addEventListener("submit", (ev) => { ev.preventDefault(); const a = ap(), c = codigoLimpo($("gpCod").value); if (!a) return; if (c.length < 6) { $("gpMsg").textContent = "O código tem 6 letras e números."; return $("gpCod").focus(); } app.guardaApelido(a); vai(ev.target, () => app.store().salaEntrarCodigo(c, a)); });
  }

  /* ---------- dentro do grupo ---------- */
  const minha = () => placarDaSemana(msgs, hoje(), diaDe).find((x) => x.eu) || { treino: 0, dieta: 0, hoje: {} };
  const quando = (iso) => (diaDe(iso) === hoje() ? hhmm(new Date(iso).getTime()) : ddmm(diaDe(iso)));
  function dentro() {
    lembra(atual.id); msgs = [];
    tela(`<h3>${esc(nomeDoGrupo(atual))}</h3>${grupos.length > 1 ? `<div class="rc-chips">${grupos.map((g) => `<button type="button" class="rc-chip" data-gp-id="${esc(g.id)}" aria-pressed="${g.id === atual.id}">${esc(nomeDoGrupo(g))}</button>`).join("")}</div>` : ""}
      ${momentos.html()}
      <section class="gp-placar" id="gpPlacar" aria-live="polite"><p class="rc-info">Carregando…</p></section>
      <div class="gp-feitos"><button type="button" class="btn primary" id="gpTreinei">🏋️ Treinei hoje</button><button type="button" class="btn primary" id="gpComi">🥗 Comi bem hoje</button></div>
      <button type="button" class="btn" id="gpConvida">Convidar gente · ${esc(atual.codigo || "")}</button>
      <p class="auth-msg err" id="gpMsg" role="alert"></p>
      <h4>Conversa</h4><ul class="chat-lista gp-lista" id="gpLista" aria-live="polite"></ul>
      <form class="ag-form" id="gpForm" autocomplete="off"><input class="in" id="gpTxt" maxlength="280" placeholder="Escreva para o grupo" aria-label="Mensagem para o grupo" enterkeyhint="send"><button class="btn primary" type="submit">Enviar</button></form>
      <div class="rc-dois"><button type="button" id="gpMandaT"><span>📋 Mandar meu treino</span></button><button type="button" id="gpMandaR"><span>🍽️ Mandar receita</span></button></div>
      <div class="gp-fim"><button type="button" class="link" id="gpOutro">Criar ou entrar em outro</button><button type="button" class="link" id="gpBloq" hidden>Pessoas bloqueadas</button><button type="button" class="link" id="gpSai">Sair do grupo</button></div>`);
    $("dlgBody").querySelectorAll("[data-gp-id]").forEach((b) => (b.onclick = () => { atual = grupos.find((g) => g.id === b.dataset.gpId); dentro(); }));
    $("gpTreinei").onclick = () => feito("treino"); $("gpComi").onclick = () => feito("dieta");
    $("gpForm").addEventListener("submit", async (ev) => { ev.preventDefault(); const t = $("gpTxt").value.trim(); if (!t) return $("gpTxt").focus(); if (await envia(t)) $("gpTxt").value = ""; });
    $("gpMandaT").onclick = mandaTreino; $("gpMandaR").onclick = () => { toast("Abra uma receita e toque em Mandar para o grupo."); app.receitas(); };
    $("gpConvida").onclick = async () => { const t = conviteDoGrupo(nomeDoGrupo(atual), atual.codigo); try { if (navigator.share) return await navigator.share({ text: t }); } catch { return; } try { await navigator.clipboard.writeText(t); toast("Convite copiado. Cole no WhatsApp."); } catch { toast(`Código: ${atual.codigo}`); } };
    $("gpOutro").onclick = () => entrada(true);
    armDelete($("gpSai"), async () => { try { await app.store().salaSair(atual.id); lembra(""); abrir(); } catch (e) { erro(e); } }, "Toque de novo para sair");
    momentos.bloqueados($("gpBloq"), dentro); momentos.carrega(atual.id, dentro); let volta = 0;
    busca(true); timer = setInterval(() => { busca(false); if (++volta % 10 === 0 && !document.hidden && $("moFaixa")) momentos.carrega(atual.id, dentro); }, 6000);
  }
  async function busca(primeira) {
    if (!$("gpLista") || !$("dlg").open) return para(); if (document.hidden) return;
    const id = atual.id;
    try { const novas = await app.store().salaMsgs(id, primeira ? 0 : msgs.at(-1)?.id || 0); if (atual?.id !== id || !$("gpLista")) return; msgs = primeira ? novas : juntaMsgs(msgs, novas); $("gpMsg").textContent = ""; if (primeira || novas.length) desenha(primeira); } catch (e) { if ($("gpLista")) { erro(e); if (primeira) $("gpPlacar").innerHTML = ""; } }
  }
  function desenha(rolar) {
    const ul = $("gpLista"); if (!ul) return; const p = placarDaSemana(msgs, hoje(), diaDe), eu = minha(), perto = ul.scrollHeight - ul.scrollTop - ul.clientHeight < 80;
    $("gpPlacar").innerHTML = p.length ? `<b class="gp-hoje">${esc(quemFoiHoje(p))}</b><h4>Na semana</h4><ol>${p.map((x) => `<li${x.eu ? ' class="eu"' : ""}><b>${x.eu ? "Você" : esc(x.apelido)}</b><span aria-label="${x.treino} ${x.treino === 1 ? "treino" : "treinos"}">🏋️ ${x.treino}</span><span aria-label="${x.dieta} ${x.dieta === 1 ? "dia" : "dias"} comendo bem">🥗 ${x.dieta}</span></li>`).join("")}</ol>` : `<p class="gp-zero"><b>Quem começa a semana?</b> Toque embaixo quando treinar ou comer bem.</p>`;
    [["gpTreinei", "treino", "🏋️ Treinei hoje", "✓ Treino contado"], ["gpComi", "dieta", "🥗 Comi bem hoje", "✓ Dia contado"]].forEach(([id, k, a, b]) => { $(id).disabled = Boolean(eu.hoje[k]); $(id).textContent = eu.hoje[k] ? b : a; });
    ul.innerHTML = msgs.length ? msgs.map((m) => { const r = m.tipo === "texto" ? leReceita(m.texto) : "", t = m.tipo === "texto" ? leTreino(m.texto) : null; return `<li class="chat-m${m.eu ? " eu" : ""}"><span class="quem">${m.eu ? "Você" : esc(m.apelido)} · ${quando(m.criado)}</span><p>${m.tipo !== "texto" ? "Mandou um áudio. Ouça em Comunidade." : t ? `<b>${m.texto.startsWith("📋") ? "📋 Treino" : "🏋️ Treinei"}: ${esc(t.foco)}</b><small>${t.min ? `${t.min} min · marcado no app` : m.texto.startsWith("📋") ? "Para quem quiser fazer" : ""}</small><small>${t.ex.map((x) => esc(exercicio(x.id).nome)).join(", ")}</small>` : esc(m.texto)}</p>${t && !m.eu ? `<button type="button" class="link" data-gp-t="${m.id}">Fazer este treino</button>` : ""}${r && app.temReceita(r) ? `<button type="button" class="link" data-gp-r="${esc(r)}">Ver a receita</button>` : ""}${m.pode_apagar ? `<button type="button" class="chat-x" data-gp-x="${m.id}" aria-label="Apagar a mensagem">Apagar</button>` : ""}</li>`; }).join("") : `<li class="chat-vazio">Ninguém escreveu ainda. Convide a turma e mande um oi.</li>`;
    if (rolar || perto) ul.scrollTop = ul.scrollHeight;
    ul.querySelectorAll("[data-gp-r]").forEach((b) => (b.onclick = () => { para(); app.abreReceita(b.dataset.gpR, dentro); }));
    ul.querySelectorAll("[data-gp-t]").forEach((b) => (b.onclick = () => { const m = msgs.find((x) => x.id === Number(b.dataset.gpT)); para(); app.recebeTreino(leTreino(m.texto), m.apelido, dentro); }));
    ul.querySelectorAll("[data-gp-x]").forEach((b) => armDelete(b, () => apaga(Number(b.dataset.gpX)), "Toque de novo"));
  }
  async function apaga(id) { try { await app.store().salaMsgApagar(id); msgs = msgs.filter((m) => m.id !== id); desenha(); } catch (e) { erro(e); } }
  async function envia(t) {
    try { const m = await app.store().salaMsgEnviar(atual.id, t); msgs = juntaMsgs(msgs.filter((x) => x.id !== m.id), [m]); if ($("gpMsg")) $("gpMsg").textContent = ""; desenha(true); uso("chat_mensagem"); return m; } catch (e) { erro(e); return null; }
  }
  async function feito(tipo) {
    const eu = minha(); if (eu.hoje[tipo]) return;
    const n = Math.min(7, Math.max(eu[tipo] + 1, tipo === "treino" ? app.feitosNaSemana() : 0)), b = $(tipo === "treino" ? "gpTreinei" : "gpComi"); b.disabled = true;
    const m = await envia(textoDoFeito(tipo, n, tipo === "treino" ? app.treinoDeHoje() : null)); if (!m) { if (b.isConnected) b.disabled = false; return; }
    toastDesfazer(tipo === "treino" ? "Treino contado no grupo." : "Dia contado no grupo.", () => apaga(m.id));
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
      const l = (await app.store().salasLista()).filter(ehGrupo); if (!l.length) { grupos = []; entrada(false); return false; }
      const g = l.find((x) => x.id === lembrado()) || l[0], m = await app.store().salaMsgEnviar(g.id, t); uso("chat_mensagem");
      toastDesfazer(`Mandado para ${nomeDoGrupo(g)}.`, async () => { try { await app.store().salaMsgApagar(m.id); if ($("gpLista")) { msgs = msgs.filter((x) => x.id !== m.id); desenha(); } } catch (e) { toast(erroDaSala(e)); } }); return true;
    } catch (e) { toast(erroDaSala(e)); return false; }
  }
  /** O treino que acabou de terminar vai para o placar, uma vez por dia. */
  async function mandarTreino() {
    if (!app.temConta()) { semConta(); return false; }
    try {
      const l = (await app.store().salasLista()).filter(ehGrupo); if (!l.length) { grupos = []; entrada(false); return false; }
      const g = l.find((x) => x.id === lembrado()) || l[0], eu = placarDaSemana(await app.store().salaMsgs(g.id, 0), hoje(), diaDe).find((x) => x.eu);
      if (eu?.hoje.treino) { toast("O treino de hoje já está contado no grupo."); return true; }
      return mandar(textoDoFeito("treino", Math.min(7, Math.max((eu?.treino || 0) + 1, app.feitosNaSemana())), app.treinoDeHoje()));
    } catch (e) { toast(erroDaSala(e)); return false; }
  }
  /** Uma imagem pronta (a tela Postar) vai para os momentos do grupo, depois de a pessoa conferir. */
  async function mandarFoto(arq, volta) {
    if (!app.temConta()) return semConta();
    try {
      const l = (await app.store().salasLista()).filter(ehGrupo); if (!l.length) { grupos = []; return entrada(false); }
      grupos = l; atual = l.find((x) => x.id === lembrado()) || l[0]; momentos.confirma(atual.id, await reduzFoto(arq), "", dentro, volta);
    } catch (e) { toast(erroDoMomento(e)); }
  }
  return { abrir, mandar, mandarTreino, mandarFoto, receita: (nome) => mandar(textoDaReceita(nome)), fechou: () => { vez++; para(); } };
}
