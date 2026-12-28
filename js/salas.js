/* ---------- Comunidade: salas de conversa dos motoristas ----------
   Salas da cidade (Uber SP, Moto SP...), salas de ponto de demanda (Tietê, Congonhas...) e salas privadas por código (amigos, irmão).
   Texto e áudio curto (até 20 segundos): segure o botão para falar, solte para enviar, como o rádio dos caminhoneiros.
   Busca as mensagens novas a cada 4 segundos, só com a sala aberta. O banco está em supabase/salas.sql.
   O que a tela usa do app chega pelo objeto `app` (veja criaSalas). */
import { juntaMsgs, erroGeral } from "./chat.js";
import { pontoDaSala } from "./onde-rodar.js";

/** Avisos de um toque, para quem está dirigindo: viram uma mensagem de texto comum da sala. */
export const AVISOS_RAPIDOS = ["Rodízio aqui", "Corrida boa aqui", "Evitar aqui", "Sem corrida aqui", "Blitz aqui", "Trânsito parado"];
export const MAX_AUDIO_S = 20;
export const MAX_AUDIO_CHARS = 400000;

const ERROS = {
  devagar: "Calma: espere uns segundos para mandar outra.",
  longa: "Mensagem longa demais (até 280 letras).",
  vazia: "Escreva alguma coisa antes de mandar.",
  fora_da_sala: "Você não está mais nesta sala. Volte à lista e entre de novo.",
  sem_apelido: "Escreva um apelido no campo de cima para entrar.",
  sem_nome: "Dê um nome para a sala.",
  codigo_invalido: "Esse código não existe. Confira com quem te convidou.",
  sala_cheia: "Essa sala já tem 30 pessoas.",
  salas_demais: "Você já criou 5 salas privadas. Saia de uma para criar outra.",
  sala_nao_existe: "Essa sala não existe mais.",
  audio_grande: "O áudio ficou grande demais. Fale um pouco menos.",
  audio_duracao: "O áudio pode ter no máximo 20 segundos.",
  audio_invalido: "Não deu para enviar esse áudio. Tente de novo.",
  audio_sumiu: "Esse áudio já foi apagado (os áudios ficam 3 dias).",
  tente_de_novo: "Não deu para criar agora. Tente de novo.",
};

/** A frase para a pessoa a partir do erro do servidor (supabase/salas.sql). */
export function erroDaSala(e) {
  const msg = String(e?.message ?? e ?? "");
  const geral = erroGeral(e); if (geral) return geral;
  const achado = Object.entries(ERROS).find(([k]) => msg.includes(k));
  if (achado) return achado[1];
  if (msg.includes("salas_lista") || msg.includes("function") || msg.includes("does not exist")) return "As salas ainda não foram ligadas no servidor.";
  return "Não deu para falar com o servidor. Tente de novo.";
}

/** 7 segundos viram "0:07". */
export function formataDuracao(s) {
  const n = Math.max(0, Math.round(Number(s) || 0));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}

/** Só letras e números, em maiúsculas, até 6: o que a pessoa digita ou cola vira o código da sala. */
export function codigoLimpo(txt) {
  return String(txt || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

/** Os grupos de treino e comida (js/grupo.js) são salas privadas com esta marca no nome: não aparecem na Comunidade dos motoristas. */
export const MARCA_GRUPO = "💪";
export const ehGrupo = (s) => s?.tipo === "privada" && String(s.nome || "").startsWith(MARCA_GRUPO);

/** Separa a lista do servidor nos três grupos da tela, cada um na ordem do servidor. */
export function agrupaSalas(lista) {
  const g = { cidade: [], local: [], privada: [] };
  for (const s of Array.isArray(lista) ? lista : []) if (g[s.tipo] && !ehGrupo(s)) g[s.tipo].push(s);
  return g;
}

/** "agora", "há 5 min", "há 3 h", "ontem" ou a data: quando foi a última mensagem da sala. */
export function haQuanto(iso, agora = Date.now()) {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const min = Math.floor((agora - t) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.floor(min / 60)} h`;
  if (min < 2880) return "ontem";
  return `há ${Math.floor(min / 1440)} dias`;
}

/** O melhor formato de gravação que o aparelho sabe fazer (o iPhone grava mp4, o Android grava webm). Vazio = deixa o aparelho escolher. */
export function tipoDeGravacao(MR) {
  if (!MR || typeof MR.isTypeSupported !== "function") return "";
  return ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"].find((t) => { try { return MR.isTypeSupported(t); } catch { return false; } }) || "";
}

/** A mensagem que a pessoa manda aos amigos para entrarem numa sala privada. */
export function textoDoConvite(nome, codigo) {
  return `Entra na minha sala "${nome}" no Meus Gastos: toque no link e pronto. https://meugastos.com.br/#sala=${codigo} (se preferir, abra o app, vá em Comunidade e digite o código ${codigo})`;
}

/**
 * app: { $, esc, ico, toast, armDelete, uso, hhmm, ddmm, isoLocal, hoje, store(), Reconhecedor?, apelido(), guardaApelido(a), ativa(), voltar() }.
 * Devolve { tela(host) }. A tela cuida sozinha de ir da lista para a sala e de voltar.
 */
export function criaSalas(app) {
  const { $, esc, ico, toast, armDelete, uso, hhmm, ddmm, isoLocal, hoje } = app;
  let vista = "lista", lista = null, erroLista = "", atual = null, msgs = [], timer = 0, erro = "";
  let falar = false, tocarSozinho = false, querSala = "";
  let rec = null, fluxo = null, partes = [], t0 = 0, contador = 0, parar = 0, segurando = false, gravando = false;
  const cacheAudio = new Map(), fila = [];
  let tocando = null;
  try { falar = localStorage.getItem("cg-sala-falar") === "1"; tocarSozinho = localStorage.getItem("cg-sala-auto") === "1"; } catch { /* nada */ }

  const hora = (iso) => { const d = new Date(iso); return isoLocal(d.getTime()) === hoje() ? hhmm(d.getTime()) : `${ddmm(isoLocal(d.getTime()))} ${hhmm(d.getTime())}`; };
  const fala = (m) => { try { if (!falar || m.eu || m.tipo === "audio" || !("speechSynthesis" in window)) return; const u = new SpeechSynthesisUtterance(`${m.apelido} disse: ${m.texto}`); u.lang = "pt-BR"; speechSynthesis.speak(u); } catch { /* sem voz no aparelho */ } };
  const para = () => { clearInterval(timer); timer = 0; soltaMicrofone(); pausaAudio(); };

  /* ---------- áudio: tocar ---------- */
  function pausaAudio() { try { tocando?.pause(); } catch { /* nada */ } tocando = null; fila.length = 0; document.querySelectorAll(".sala-play.tocando").forEach((b) => b.classList.remove("tocando")); }
  async function toca(id, botao) {
    try {
      let url = cacheAudio.get(id);
      if (!url) { botao?.classList.add("carregando"); url = await app.store().salaAudio(id); cacheAudio.set(id, url); }
      return await new Promise((ok, falhou) => {
        try { tocando?.pause(); } catch { /* nada */ }
        document.querySelectorAll(".sala-play.tocando").forEach((b) => b.classList.remove("tocando"));
        const a = new Audio(url); tocando = a; botao?.classList.remove("carregando"); botao?.classList.add("tocando");
        a.onended = () => { botao?.classList.remove("tocando"); if (tocando === a) tocando = null; ok(); };
        a.onerror = () => { botao?.classList.remove("tocando"); falhou(new Error("audio_invalido")); };
        a.play().catch(falhou);
      });
    } catch (e) { botao?.classList.remove("carregando", "tocando"); toast(erroDaSala(e)); }
  }
  async function tocaFila() { if (tocando) return; const id = fila.shift(); if (!id) return; await toca(id, document.querySelector(`[data-play="${id}"]`)); tocaFila(); }

  /* ---------- áudio: gravar (segurar para falar) ---------- */
  function soltaMicrofone() {
    clearInterval(contador); clearTimeout(parar); segurando = false; gravando = false;
    try { if (rec && rec.state !== "inactive") { rec.onstop = null; rec.stop(); } } catch { /* nada */ }
    try { fluxo?.getTracks().forEach((t) => t.stop()); } catch { /* nada */ }
    rec = null; fluxo = null; partes = [];
    const b = $("slFalar"); if (b) { b.classList.remove("gravando"); b.textContent = "Segure para falar"; }
  }
  async function comecaGravar() {
    if (gravando || !atual) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { segurando = false; return toast("Este aparelho não grava áudio aqui. Use o texto."); }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { segurando = false; return toast("Libere o microfone para falar nas salas."); }
    if (!segurando || !$("slFalar")) { stream.getTracks().forEach((t) => t.stop()); return; }   // soltou o botão enquanto o aparelho pedia licença
    fluxo = stream;
    const tipo = tipoDeGravacao(window.MediaRecorder);
    try { rec = new MediaRecorder(stream, tipo ? { mimeType: tipo, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }); }
    catch { stream.getTracks().forEach((t) => t.stop()); segurando = false; return toast("Não deu para gravar neste aparelho. Use o texto."); }
    partes = []; t0 = Date.now(); gravando = true;
    rec.ondataavailable = (e) => { if (e.data?.size) partes.push(e.data); };
    const sala = atual, formato = rec.mimeType || tipo || "audio/webm";
    rec.onstop = () => envia(sala, formato);
    rec.start(); try { navigator.vibrate?.(25); } catch { /* nada */ }
    const b = $("slFalar"); b.classList.add("gravando");
    const mostra = () => { const s = Math.floor((Date.now() - t0) / 1000); b.textContent = `Gravando ${formataDuracao(s)} · solte para enviar`; };
    mostra(); contador = setInterval(mostra, 250); parar = setTimeout(terminaGravar, MAX_AUDIO_S * 1000);
  }
  function terminaGravar() {
    segurando = false; if (!gravando) return;
    clearInterval(contador); clearTimeout(parar); gravando = false;
    const b = $("slFalar"); if (b) { b.classList.remove("gravando"); b.textContent = "Enviando…"; }
    try { rec.stop(); } catch { soltaMicrofone(); }
  }
  async function envia(sala, formato) {
    const dur = Math.min(MAX_AUDIO_S, Math.round((Date.now() - t0) / 1000)), blob = new Blob(partes, { type: formato });
    try { fluxo?.getTracks().forEach((t) => t.stop()); } catch { /* nada */ }
    rec = null; fluxo = null; partes = [];
    const b = $("slFalar"); const volta = () => { const x = $("slFalar"); if (x) x.textContent = "Segure para falar"; };
    if (dur < 1 || blob.size < 500) { volta(); return toast("Segure um pouco mais para gravar."); }
    try {
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error("audio_invalido")); r.readAsDataURL(blob); });
      if (url.length > MAX_AUDIO_CHARS) throw new Error("audio_grande");
      const m = await app.store().salaAudioEnviar(sala.id, url, dur);
      cacheAudio.set(m.id, url);
      if (atual?.id === sala.id) { msgs = juntaMsgs(msgs.filter((x) => x.id !== m.id), [m]); desenha(true); }
      uso("chat_mensagem");
    } catch (e) { const el = $("slMsg"); if (el) el.textContent = erroDaSala(e); toast(erroDaSala(e)); }
    volta(); if (b) b.disabled = false;
  }

  /* ---------- a sala aberta ---------- */
  const htmlMsg = (m) => {
    const quem = `<span class="quem">${m.eu ? "Você" : esc(m.apelido)} · ${hora(m.criado)}</span>`;
    const corpo = m.tipo === "audio"
      ? `<button type="button" class="sala-play" data-play="${m.id}" aria-label="Ouvir o áudio de ${m.eu ? "você" : esc(m.apelido)}, ${formataDuracao(m.duracao)}"><span class="sala-play-ic" aria-hidden="true"></span><span class="sala-play-barra" aria-hidden="true"></span><b>${formataDuracao(m.duracao)}</b></button>`
      : `<p>${esc(m.texto)}</p>`;
    return `<li class="chat-m${m.eu ? " eu" : ""}">${quem}${corpo}${m.pode_apagar ? `<button type="button" class="chat-x" data-sala-x="${m.id}" aria-label="Apagar a mensagem">Apagar</button>` : ""}</li>`;
  };
  function desenha(rolar) {
    const ul = $("slLista"); if (!ul) return;
    const perto = ul.scrollHeight - ul.scrollTop - ul.clientHeight < 80;
    ul.innerHTML = msgs.length ? msgs.map(htmlMsg).join("") : `<li class="chat-vazio">Ninguém falou nada ainda. Mande um oi ou segure o botão e fale.</li>`;
    if (rolar || perto) ul.scrollTop = ul.scrollHeight;
    ul.querySelectorAll("[data-play]").forEach((b) => (b.onclick = () => { if (b.classList.contains("tocando")) return pausaAudio(); fila.length = 0; toca(Number(b.dataset.play), b); }));
    ul.querySelectorAll("[data-sala-x]").forEach((b) => armDelete(b, async () => {
      const id = Number(b.dataset.salaX);
      try { await app.store().salaMsgApagar(id); msgs = msgs.filter((m) => m.id !== id); cacheAudio.delete(id); desenha(); } catch (e) { toast(erroDaSala(e)); }
    }, "Toque de novo"));
  }
  async function busca(primeira) {
    if (!atual || !$("slLista")) return para();
    if (document.hidden) return;
    try {
      const depois = primeira ? 0 : msgs.at(-1)?.id || 0, novas = await app.store().salaMsgs(atual.id, depois);
      if (primeira) msgs = novas;
      else {
        novas.forEach(fala);
        if (tocarSozinho) novas.filter((m) => !m.eu && m.tipo === "audio").forEach((m) => fila.push(m.id));
        msgs = juntaMsgs(msgs, novas);
      }
      erro = ""; const el = $("slMsg"); if (el) el.textContent = "";
      if (primeira || novas.length) desenha(primeira);
      if (!primeira && tocarSozinho && fila.length) tocaFila();
    } catch (e) { erro = erroDaSala(e); const el = $("slMsg"); if (el) el.textContent = erro; }
  }
  function telaSala(host) {
    const s = atual, privada = s.tipo === "privada";
    host.innerHTML = `<div id="motRoot" class="chat sala">
    <button class="mot-voltar" type="button" id="slVolta"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Salas</button>
    <h2 class="chat-tit">${esc(s.nome)}</h2>
    ${privada && s.codigo ? `<div class="sala-convite"><span>Código para os amigos<b>${esc(s.codigo)}</b></span><button type="button" class="btn" id="slConvida">Convidar</button></div>` : `<p class="hint sala-aberta">Sala aberta a quem usa o app. Fale só do trabalho e seja gentil.</p>`}
    ${pontoDaSala(s.nome) ? `<button type="button" class="btn sala-onde" id="slOnde">Compensa ir? Ver onde parar</button>` : ""}
    <details class="sala-opcoes"><summary>Opções para quem está dirigindo</summary>
      <label class="check sm"><input type="checkbox" id="slAuto"${tocarSozinho ? " checked" : ""}> Tocar os áudios novos sozinho (bom com fone)</label>
      <label class="check sm"><input type="checkbox" id="slFalarTxt"${falar ? " checked" : ""}> Ler os textos novos em voz alta</label>
    </details>
    <ul class="chat-lista" id="slLista" aria-live="polite"><li class="chat-vazio">Carregando a sala…</li></ul>
    <p class="auth-msg err" id="slMsg" role="alert">${esc(erro)}</p>
    <div class="sala-rapidos" role="group" aria-label="Avisos rápidos">${AVISOS_RAPIDOS.map((t) => `<button type="button" class="chip-av" data-aviso="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    <button type="button" class="sala-falar" id="slFalar" aria-label="Segure para falar. Solte para enviar o áudio.">Segure para falar</button>
    <form class="chat-form sala-form" id="slForm" autocomplete="off">
      <input class="in" id="slTxt" maxlength="280" placeholder="Ou escreva aqui" aria-label="Mensagem">
      ${app.Reconhecedor ? `<button type="button" class="chat-mic" id="slMic" aria-label="Ditar a mensagem">${ico("mic")}</button>` : ""}
      <button type="submit" class="btn primary chat-env">Enviar</button></form>
    <button type="button" class="link link-toque sala-sair" id="slSair">Sair desta sala</button></div>`;
    $("slVolta").onclick = () => { para(); vista = "lista"; lista = null; tela(host); };
    if ($("slOnde")) $("slOnde").onclick = () => { para(); app.onde(pontoDaSala(s.nome)); };
    $("slAuto").onchange = (e) => { tocarSozinho = e.target.checked; try { localStorage.setItem("cg-sala-auto", tocarSozinho ? "1" : "0"); } catch { /* nada */ } if (tocarSozinho) toast("Os áudios novos vão tocar sozinhos."); };
    $("slFalarTxt").onchange = (e) => { falar = e.target.checked; try { localStorage.setItem("cg-sala-falar", falar ? "1" : "0"); } catch { /* nada */ } };
    if ($("slConvida")) $("slConvida").onclick = async () => {
      const t = textoDoConvite(s.nome, s.codigo);
      try { if (navigator.share) return await navigator.share({ text: t }); } catch (e) { if (e?.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(t); toast("Convite copiado. Cole no WhatsApp."); } catch { toast(`Código: ${s.codigo}`); }
    };
    armDelete($("slSair"), async () => { try { await app.store().salaSair(s.id); para(); vista = "lista"; lista = null; atual = null; tela(host); } catch (e) { toast(erroDaSala(e)); } }, "Toque de novo para sair");
    $("slForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const t = $("slTxt").value.trim(); if (!t) return $("slTxt").focus();
      const bt = host.querySelector(".chat-env"); bt.disabled = true;
      try { const m = await app.store().salaMsgEnviar(s.id, t); msgs = juntaMsgs(msgs.filter((x) => x.id !== m.id), [m]); $("slTxt").value = ""; $("slMsg").textContent = ""; desenha(true); uso("chat_mensagem"); }
      catch (er) { $("slMsg").textContent = erroDaSala(er); }
      bt.disabled = false;
    });
    host.querySelectorAll("[data-aviso]").forEach((b) => (b.onclick = async () => {
      const t = b.dataset.aviso; host.querySelectorAll("[data-aviso]").forEach((x) => (x.disabled = true));
      try { const m = await app.store().salaMsgEnviar(s.id, t); msgs = juntaMsgs(msgs.filter((x) => x.id !== m.id), [m]); $("slMsg").textContent = ""; desenha(true); uso("chat_mensagem"); toast(`Avisado: ${t}.`); }
      catch (er) { $("slMsg").textContent = erroDaSala(er); }
      host.querySelectorAll("[data-aviso]").forEach((x) => (x.disabled = false));
    }));
    if ($("slMic")) $("slMic").onclick = () => {
      try {
        const r = new app.Reconhecedor(); r.lang = "pt-BR"; r.interimResults = false; r.maxAlternatives = 1;
        $("slMic").classList.add("ouvindo"); r.onresult = (ev) => { $("slTxt").value = ($("slTxt").value + " " + ev.results[0][0].transcript).trim(); };
        r.onend = () => $("slMic")?.classList.remove("ouvindo"); r.onerror = () => $("slMic")?.classList.remove("ouvindo"); r.start();
      } catch { toast("O microfone não está disponível agora."); }
    };
    const falarBt = $("slFalar");
    falarBt.addEventListener("pointerdown", (e) => { e.preventDefault(); if (segurando) return; segurando = true; try { falarBt.setPointerCapture(e.pointerId); } catch { /* nada */ } comecaGravar(); });
    ["pointerup", "pointercancel"].forEach((n) => falarBt.addEventListener(n, () => { if (gravando) terminaGravar(); else segurando = false; }));
    falarBt.addEventListener("contextmenu", (e) => e.preventDefault());
    falarBt.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); if (gravando) terminaGravar(); else { segurando = true; comecaGravar(); } } });
    msgs = []; busca(true); clearInterval(timer); timer = setInterval(() => busca(false), 4000);
  }

  /* ---------- a lista de salas ---------- */
  const linha = (s) => {
    const sub = [`${s.pessoas} ${s.pessoas === 1 ? "pessoa" : "pessoas"}`, s.ultima ? `última ${haQuanto(s.ultima)}` : "sem mensagens"].join(" · ");
    return `<button type="button" class="sala-linha" data-sala="${esc(s.id)}"><span class="ic-box">${ico(s.tipo === "local" ? "alvo" : s.tipo === "privada" ? "casa" : "carro")}</span><span class="tx"><b>${esc(s.nome)}</b><small>${esc(sub)}${s.entrei ? " · você está nela" : ""}</small></span><span class="ir" aria-hidden="true">›</span></button>`;
  };
  async function abreSala(host, s) {
    const ap = ($("slApelido")?.value || app.apelido() || "").trim();
    if (!s.entrei || ($("slApelido") && ap !== app.apelido())) {
      if (!ap) { $("slMsgLista").textContent = erroDaSala(new Error("sem_apelido")); return $("slApelido")?.focus(); }
      try { await app.store().salaEntrar(s.id, ap); app.guardaApelido(ap); } catch (e) { $("slMsgLista").textContent = erroDaSala(e); return; }
    }
    atual = { id: s.id, nome: s.nome, tipo: s.tipo, codigo: s.codigo || "", dono: !!s.dono }; vista = "sala"; erro = ""; tela(host);
  }
  function telaLista(host) {
    if (lista === null) {
      host.innerHTML = `<div id="motRoot" class="sala"><p class="mot-ver">${erroLista ? esc(erroLista) : "Carregando as salas…"}</p></div>`;
      (async () => {
        try { lista = await app.store().salasLista(); erroLista = ""; } catch (e) { lista = []; erroLista = erroDaSala(e); }
        const h = $("pane-mot"); if (vista !== "lista" || !h || !app.ativa()) return;
        telaLista(h);
        const s = querSala && lista.find((x) => x.nome === querSala); querSala = "";   // veio de "Onde rodar": abre a sala daquele ponto (sem apelido, para no campo dele)
        if (s) abreSala(h, s);
      })();
      return;
    }
    const g = agrupaSalas(lista), CONV = app.codigoConvite?.() || "", NOVO = `    <section class="sala-amigos"><h3 class="mot-h">Conversar só com amigos</h3><p class="${CONV ? "sala-convidou-txt" : "hint"}">${CONV ? "Você foi convidado para uma sala. Escreva seu apelido ali em cima e toque em Entrar." : "Crie uma sala ou entre com o código de um amigo."}</p>
    <form class="sala-novo" id="slCria" autocomplete="off"><input class="in" id="slNome" maxlength="40" placeholder="Nome da sala" aria-label="Nome da sala privada" enterkeyhint="done"><button class="btn primary" type="submit">Criar sala</button></form>
    <form class="sala-novo" id="slCod" autocomplete="off"><input class="in" id="slCodigo" maxlength="8" placeholder="Código do convite" aria-label="Código da sala" autocapitalize="characters" value="${esc(app.codigoConvite?.() || "")}"><button class="btn" type="submit">Entrar</button></form></section>
`;
    host.innerHTML = `<div id="motRoot" class="sala">
    <button class="mot-voltar" type="button" id="slSai"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Voltar</button>
    <p class="hint">Escreva seu apelido e toque numa sala para conversar.</p>
    ${erroLista ? `<p class="auth-msg err" role="alert">${esc(erroLista)}</p>` : ""}
    <label class="f">Seu apelido nas salas<input class="in" id="slApelido" maxlength="24" value="${esc(app.apelido())}" placeholder="Como os outros vão te chamar" autocomplete="nickname"></label>
    <p class="auth-msg err" id="slMsgLista" role="alert"></p>
    ${NOVO}${g.privada.length ? `<h3 class="mot-h">Minhas salas privadas</h3>${g.privada.map(linha).join("")}` : ""}
    <h3 class="mot-h">Pontos de demanda</h3><button type="button" class="btn sala-onde" id="slOndeL">Onde rodar: veja se compensa ir</button>${g.local.map(linha).join("") || `<p class="chat-vazio">Nenhuma sala ainda.</p>`}
    <h3 class="mot-h">Salas da cidade</h3>${g.cidade.map(linha).join("") || `<p class="chat-vazio">Nenhuma sala ainda.</p>`}
</div>`;
    $("slOndeL").onclick = () => { para(); app.onde(""); };
    $("slSai").onclick = () => { para(); lista = null; app.voltar(); };
    if (CONV && !$("slApelido").value) setTimeout(() => $("slApelido")?.focus({ preventScroll: true }), 300);
    $("slApelido").addEventListener("change", () => app.guardaApelido($("slApelido").value));
    host.querySelectorAll("[data-sala]").forEach((b) => (b.onclick = () => abreSala(host, lista.find((s) => s.id === b.dataset.sala))));
    const ocupado = (f, v) => f.querySelectorAll("button, input").forEach((x) => (x.disabled = v));
    const apelidoOuErro = () => { const ap = $("slApelido").value.trim(); if (!ap) { $("slMsgLista").textContent = erroDaSala(new Error("sem_apelido")); $("slApelido").focus(); return ""; } $("slMsgLista").textContent = ""; return ap; };
    $("slCria").addEventListener("submit", async (e) => {
      e.preventDefault(); const ap = apelidoOuErro(); if (!ap) return; const nome = $("slNome").value.trim();
      if (!nome) { $("slMsgLista").textContent = erroDaSala(new Error("sem_nome")); return $("slNome").focus(); }
      ocupado($("slCria"), true);
      try { const r = await app.store().salaCriar(nome, ap); app.guardaApelido(ap); atual = { id: r.id, nome: r.nome, tipo: "privada", codigo: r.codigo, dono: true }; vista = "sala"; erro = ""; lista = null; tela(host); }
      catch (er) { $("slMsgLista").textContent = erroDaSala(er); ocupado($("slCria"), false); }
    });
    $("slCod").addEventListener("submit", async (e) => {
      e.preventDefault(); const ap = apelidoOuErro(); if (!ap) return; const cod = codigoLimpo($("slCodigo").value);
      if (cod.length < 6) { $("slMsgLista").textContent = erroDaSala(new Error("codigo_invalido")); return $("slCodigo").focus(); }
      ocupado($("slCod"), true);
      try { const r = await app.store().salaEntrarCodigo(cod, ap); app.guardaApelido(ap); app.limpaConvite?.(); atual = { id: r.id, nome: r.nome, tipo: "privada", codigo: r.codigo, dono: false }; vista = "sala"; erro = ""; lista = null; tela(host); }
      catch (er) { $("slMsgLista").textContent = erroDaSala(er); ocupado($("slCod"), false); }
    });
  }

  function tela(host) { return vista === "sala" && atual ? telaSala(host) : telaLista(host); }
  /** Quem chama de fora (o app) quer sempre começar pela lista. */
  function abre() { para(); querSala = ""; vista = "lista"; lista = null; atual = null; msgs = []; erroLista = ""; }
  /** Abre direto a sala com este nome, assim que a lista chegar. */
  function irPara(nome) { querSala = nome; }
  return { tela, abre, para, irPara };
}
