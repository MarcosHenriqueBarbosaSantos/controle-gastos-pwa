/* ---------- Momentos do grupo: fotos que só o grupo vê e que somem em 24 horas (supabase/momentos.sql) ----------
   A foto é reduzida e redesenhada no aparelho antes de subir: assim o local e a data gravados nela não vão junto.
   Nada passa sozinho: a pessoa toca para ir à próxima. Quem recebe pode denunciar a foto e bloquear a pessoa. */
import { erroDaSala } from "./salas.js";
import { encaixaFoto } from "./encaixe.js";
import { comPrazo } from "./store.js";

export const MAX_FOTO = 290000, HORAS = 24;
const ERROS = {
  momentos_demais: "Você já postou 6 fotos em 24 horas. Espere uma sumir.", grupo_cheio_de_momentos: "O grupo já tem 60 fotos hoje. Tente mais tarde.", foto_grande: "Essa foto ficou grande demais. Tente outra.",
  foto_invalida: "Não consegui usar essa foto. Tente outra.", momento_sumiu: "Essa foto já sumiu.", momento_seu: "Essa foto é sua.", longa: "A legenda pode ter até 120 letras.",
  reacao_invalida: "Não deu para reagir. Tente de novo.", motivo_invalido: "Escolha um motivo da lista.",
};
/** O mesmo erro das salas, dito para quem está num grupo de treino e comida. */
export function erroDoGrupo(e) {
  const m = String(e?.message ?? e);
  if (m.includes("salas_demais")) return "Você já criou 5 grupos. Saia de um para criar outro.";
  if (m.includes("sala_cheia")) return "Esse grupo já tem 30 pessoas.";
  if (m.includes("fora_da_sala")) return "Você não está mais neste grupo. Peça o convite de novo.";
  if (m.includes("sala_nao_existe")) return "Esse grupo não existe mais.";
  if (m.includes("sem_nome")) return "Dê um nome para o grupo.";
  return erroDaSala(e).replace("no campo de cima ", "").replace("As salas ainda não foram ligadas", "Os grupos ainda não foram ligados");
}
export const semInternet = (e) => /^Sem internet/.test(erroDaSala(e));
export const semMomentos = (e) => /momento|bloqueio/i.test(String(e?.message ?? e)) && /function|does not exist|schema cache/i.test(String(e?.message ?? e));
export function erroDoMomento(e) {
  if (semMomentos(e)) return "Os momentos ainda não foram ligados no servidor.";
  const m = String(e?.message ?? e), k = Object.keys(ERROS).find((x) => m.includes(x)); return k ? ERROS[k] : erroDoGrupo(e);
}
/** "há 5 min", "há 2 h". */
export function faz(iso, agora) { const m = Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000)); return m < 1 ? "agora" : m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h`; }
/** Quanto falta para sumir: "some em 22 h". "" quando já passou. */
export function someEm(iso, agora) { const m = Math.ceil((new Date(iso).getTime() + HORAS * 3600000 - agora) / 60000); return m <= 0 ? "" : m < 60 ? `some em ${m} min` : `some em ${Math.floor(m / 60)} h`; }
/** Junta por pessoa: as minhas primeiro, depois quem tem foto nova, depois as mais recentes. */
export function porPessoa(lista, vistos, agora) {
  const p = new Map();
  for (const m of lista) { if (!someEm(m.criado, agora)) continue; const x = p.get(m.quem) || { quem: m.quem, apelido: m.apelido, eu: Boolean(m.eu), itens: [] }; x.itens.push(m); p.set(m.quem, x); }
  return [...p.values()].map((x) => ({ ...x, novo: !x.eu && x.itens.some((m) => !vistos.has(m.id)) })).sort((a, b) => b.eu - a.eu || b.novo - a.novo || b.itens.at(-1).id - a.itens.at(-1).id);
}
/** Reduz até caber. Devolve um JPEG em texto. */
export async function reduzFoto(arq) {
  const u = URL.createObjectURL(arq);
  try {
    const im = new Image(); await new Promise((ok, nao) => { im.onload = ok; im.onerror = () => nao(new Error("foto_invalida")); im.src = u; });
    for (const [lado, q] of [[1280, 0.8], [1280, 0.65], [1080, 0.6], [900, 0.55], [720, 0.5], [560, 0.45]]) {
      const k = Math.min(1, lado / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      const g = c.getContext("2d"); g.fillStyle = "white"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      const t = c.toDataURL("image/jpeg", q); if (t.length <= MAX_FOTO) return t;
    }
    throw new Error("foto_grande");
  } finally { URL.revokeObjectURL(u); }
}
/* As fotos que não subiram esperam neste aparelho, até 3 e por 7 dias. Nenhuma sobe sozinha: a pessoa toca para postar. */
export const MAX_ESPERA = 3;
export function limpaEspera(l, agora) { return (Array.isArray(l) ? l : []).filter((x) => x?.id && /^data:image\/jpeg;base64,/.test(x.foto || "") && agora - x.em < 7 * 86400000); }
/** Põe ou troca uma foto na espera. Devolve null quando já há 3 outras. */
export function poeNaEspera(l, x, agora) { const o = limpaEspera(l, agora).filter((y) => y.id !== x.id); return o.length >= MAX_ESPERA ? null : [...o, x]; }

const MOTIVOS = [["improprio", "Foto imprópria"], ["ofensa", "Ofende alguém"], ["outra_pessoa", "Mostra alguém sem permissão"], ["outro", "Outro motivo"]];

/** app: { $, esc, toast, toastDesfazer, armDelete, uso, store(), tela(html, volta), chave(k), nomeDaqui(), bloqueou() } · `volta` devolve à tela do grupo. */
export function criaMomentos(app) {
  const { $, esc, toast, toastDesfazer, armDelete, uso } = app, fotos = new Map(); let lista = [], sala = "", desligado = false;
  const vistos = () => { try { return new Set(JSON.parse(localStorage.getItem("cg-momentos-vistos") || "[]")); } catch { return new Set(); } };
  const viu = (id) => { try { const v = vistos(); v.add(id); localStorage.setItem("cg-momentos-vistos", JSON.stringify([...v].slice(-300))); } catch { /* nada */ } };
  const foto = async (id) => { if (!fotos.has(id)) { if (fotos.size > 30) fotos.delete(fotos.keys().next().value); fotos.set(id, await app.store().momentoFoto(id)); } return fotos.get(id); };
  const segura = (t) => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(t || "") ? t : "");

  /* a espera */
  const K = () => app.chave("cg-grupo-fotos"), leEspera = () => { try { return limpaEspera(JSON.parse(localStorage.getItem(K()) || "[]"), Date.now()); } catch { return []; } };
  const gravaEspera = (l) => { try { if (l.length) localStorage.setItem(K(), JSON.stringify(l)); else localStorage.removeItem(K()); return true; } catch { return false; } };
  const guarda = (x) => { const l = poeNaEspera(leEspera(), x, Date.now()); return Boolean(l) && gravaEspera(l); }, tiraEspera = (id) => gravaEspera(leEspera().filter((x) => x.id !== id));
  const novoId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const html = () => `<section class="mo" id="moFaixa" aria-label="Momentos do grupo" hidden></section>`;
  async function carrega(id, volta) {
    if (desligado || typeof app.store().momentosLista !== "function") return; if (sala !== id) { lista = []; fotos.clear(); } sala = id;
    try { const l = await app.store().momentosLista(id); if (sala !== id || !$("moFaixa")) return; lista = l; } catch (e) { if (semMomentos(e)) { desligado = true; return; } if (sala !== id) return; }   // sem internet o botão de postar continua: a foto espera aqui
    faixa(volta);
  }
  function faixa(volta) {
    const el = $("moFaixa"); if (!el) return; const p = porPessoa(lista, vistos(), Date.now()), esp = leEspera();
    el.hidden = false;
    el.innerHTML = `<div class="mo-fila"><button type="button" class="mo-p mo-mais" id="moNovo"><i aria-hidden="true">+</i><span>Postar foto</span></button>${esp.map((x) => `<button type="button" class="mo-p mo-esp" data-mo-g="${esc(x.id)}" aria-label="Foto guardada, falta postar"><i aria-hidden="true"></i><span>Falta postar</span></button>`).join("")}${p.map((x) => `<button type="button" class="mo-p${x.novo ? " novo" : ""}" data-mo="${x.quem}" aria-label="${x.eu ? "Suas fotos" : `Fotos de ${esc(x.apelido)}`}${x.novo ? ", tem nova" : ""}"><i data-mo-f="${x.itens.at(-1).id}" aria-hidden="true">${esc([...x.apelido][0]?.toUpperCase() || "?")}</i><span>${x.eu ? "Você" : esc(x.apelido)}</span></button>`).join("")}</div>${p.length ? "" : `<p class="hint">Só o grupo vê, e some em 24 horas.</p>`}`;
    $("moNovo").onclick = () => escolhe(volta);
    el.querySelectorAll("[data-mo-g]").forEach((b) => { const x = esp.find((y) => y.id === b.dataset.moG); b.querySelector("i").style.backgroundImage = `url("${segura(x.foto)}")`; b.onclick = () => confirma(sala, x.foto, x.legenda || "", volta, volta, x.id); });
    el.querySelectorAll("[data-mo]").forEach((b) => (b.onclick = () => { const x = p.find((y) => y.quem === Number(b.dataset.mo)), v = vistos(), i = x.itens.findIndex((m) => !v.has(m.id)); ver(p, p.indexOf(x), i < 0 || x.eu ? 0 : i, volta); }));
    el.querySelectorAll("[data-mo-f]").forEach(async (i) => { try { const t = segura(await foto(Number(i.dataset.moF))); if (t && i.isConnected) { i.style.backgroundImage = `url("${t}")`; i.textContent = ""; } } catch { /* fica a letra */ } });
  }
  /* ---------- postar ---------- */
  function escolhe(volta) {
    app.tela(`<h3>Postar foto</h3><p class="rc-info">Só o grupo vê, e some em 24 horas.</p><div class="po-fotos"><button class="btn primary" type="button" id="moCamBt">📷 Tirar foto</button><button class="btn" type="button" id="moGalBt">🖼️ Da galeria</button></div>
      <input type="file" id="moCam" accept="image/*" capture="environment" hidden><input type="file" id="moGal" accept="image/*" hidden><p class="auth-msg err" id="gpMsg" role="alert"></p>`, volta);
    $("moCamBt").onclick = () => $("moCam").click(); $("moGalBt").onclick = () => $("moGal").click();
    $("moCam").onchange = $("moGal").onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ""; if (!f) return; $("gpMsg").textContent = ""; try { const cv = await encaixaFoto(f); if (!cv) return; const t = await reduzFoto(await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.92))); if ($("moCamBt")) confirma(sala, t, "", volta, () => escolhe(volta)); } catch (e) { if ($("gpMsg")) $("gpMsg").textContent = erroDoMomento(e); } };
  }
  function confirma(id, t, legenda, depois, volta, naEspera = "") {
    const eu = naEspera || novoId();
    app.tela(`<h3>Postar em ${esc(app.nomeDaqui())}</h3><img class="mo-foto" id="moPrevia" alt="A sua foto"><label class="f">Legenda (se quiser)<input class="in" id="moLeg" maxlength="120" value="${esc(legenda)}" placeholder="Ex.: treino pago"></label>
      <p class="auth-msg err" id="gpMsg" role="alert"></p><button class="btn primary" type="button" id="moVai">Postar no grupo</button><p class="hint">Só o grupo vê, e some em 24 horas. Se aparece mais alguém, peça antes.</p>${naEspera ? `<div class="gp-fim"><button type="button" class="link" id="moJoga">Apagar esta foto</button></div>` : ""}`, volta);
    $("moPrevia").src = segura(t);
    if (naEspera) armDelete($("moJoga"), () => { tiraEspera(eu); toast("Foto apagada."); depois(); }, "Toque de novo para apagar");
    $("moVai").onclick = async () => {
      const b = $("moVai"); b.disabled = true; b.textContent = "Postando…";
      const leg = $("moLeg").value.trim(), guardou = guarda({ id: eu, foto: t, legenda: leg, em: Date.now() });   // antes de subir: se o app fechar no meio, a foto está aqui
      try { const m = await comPrazo(app.store().momentoPostar(id, t, leg), 45000); tiraEspera(eu); uso("chat_mensagem"); toastDesfazer("Postado. Some em 24 horas.", async () => { try { await app.store().momentoApagar(m.id); lista = lista.filter((x) => x.id !== m.id); if ($("moFaixa")) faixa(depois); } catch (e) { toast(erroDoMomento(e)); } }); if (b.isConnected) depois(); else if ($("moFaixa")) carrega(sala, depois); } catch (e) {
        if (/foto_invalida|foto_grande/.test(String(e?.message ?? e))) tiraEspera(eu);
        const f = `${semInternet(e) ? "Sem internet agora." : erroDoMomento(e)}${/foto_invalida|foto_grande/.test(String(e?.message ?? e)) ? "" : guardou ? " A foto está guardada no grupo, em Falta postar." : " Não coube guardar a foto. Não feche esta tela."}`;
        if (!b.isConnected) return toast(f); $("gpMsg").textContent = f; b.disabled = false; b.textContent = "Tentar de novo"; }
    };
  }
  /* ---------- ver ---------- */
  function ver(p, i, j, volta) {
    const x = p[i], m = x?.itens[j]; if (!m) return volta(); viu(m.id);
    const antes = j > 0 ? [i, j - 1] : i > 0 ? [i - 1, p[i - 1].itens.length - 1] : null, vem = j + 1 < x.itens.length ? [i, j + 1] : i + 1 < p.length ? [i + 1, 0] : null;
    const r = (k, e, n) => `<button type="button" class="btn mo-r" data-mo-r="${k}" aria-pressed="${m.minha === k}" aria-label="${n}, ${m[k]}">${e} ${m[k] || ""}</button>`;
    app.tela(`<h3>${m.eu ? "Você" : esc(m.apelido)}</h3><p class="rc-info">${faz(m.criado, Date.now())} · ${someEm(m.criado, Date.now())}${x.itens.length > 1 ? ` · ${j + 1} de ${x.itens.length}` : ""}</p>
      <div class="mo-quadro"><img class="mo-foto" id="moImg" alt="Foto de ${m.eu ? "você" : esc(m.apelido)}${m.legenda ? `: ${esc(m.legenda)}` : ""}" hidden><p class="rc-info" id="moEspera">Abrindo a foto…</p></div>${m.legenda ? `<p class="mo-leg">${esc(m.legenda)}</p>` : ""}
      ${m.eu ? `<p class="rc-info">${m.forca + m.palmas ? `💪 ${m.forca} · 👏 ${m.palmas}` : "Ninguém reagiu ainda."}</p>` : `<div class="mo-reacoes">${r("forca", "💪", "Força")}${r("palmas", "👏", "Palmas")}</div>`}
      <div class="mo-nav"><button type="button" class="btn" id="moAntes"${antes ? "" : " disabled"}>‹ Anterior</button><button type="button" class="btn primary" id="moVem">${vem ? "Próxima ›" : "Pronto"}</button></div>
      <p class="auth-msg err" id="gpMsg" role="alert"></p>
      <div class="gp-fim">${m.eu ? "" : `<button type="button" class="link" id="moDen">Denunciar foto</button><button type="button" class="link" id="moBloq">Bloquear ${esc(m.apelido)}</button>`}${m.pode_apagar ? `<button type="button" class="link" id="moApaga">Apagar foto</button>` : ""}</div>`, volta);
    foto(m.id).then((t) => { if ($("moImg")) { $("moImg").src = segura(t); $("moImg").hidden = false; $("moEspera").hidden = true; } }).catch((e) => { if ($("moEspera")) $("moEspera").textContent = erroDoMomento(e); });
    if (vem) foto(p[vem[0]].itens[vem[1]].id).catch(() => {});
    if (antes) $("moAntes").onclick = () => ver(p, ...antes, volta); $("moVem").onclick = () => (vem ? ver(p, ...vem, volta) : volta());
    const tira = () => { x.itens = x.itens.filter((y) => y.id !== m.id); lista = lista.filter((y) => y.id !== m.id); const q = p.filter((y) => y.itens.length); if (!q.length) return volta(); const n = q.includes(x) ? q.indexOf(x) : Math.min(i, q.length - 1); ver(q, n, q.includes(x) ? Math.min(j, x.itens.length - 1) : 0, volta); };
    const faz1 = async (fn) => { try { await fn(); } catch (e) { if ($("gpMsg")) $("gpMsg").textContent = erroDoMomento(e); else toast(erroDoMomento(e)); } };
    document.querySelectorAll("[data-mo-r]").forEach((b) => (b.onclick = () => faz1(async () => { const k = b.dataset.moR, novo = m.minha === k ? "" : k; b.disabled = true; try { await app.store().momentoReagir(m.id, novo); if (m.minha) m[m.minha]--; if (novo) m[novo]++; m.minha = novo || null; if ($("moImg")) document.querySelectorAll("[data-mo-r]").forEach((c) => { const y = c.dataset.moR; c.setAttribute("aria-pressed", String(m.minha === y)); c.textContent = `${y === "forca" ? "💪" : "👏"} ${m[y] || ""}`; }); } finally { b.disabled = false; } })));
    if ($("moApaga")) armDelete($("moApaga"), () => faz1(async () => { await app.store().momentoApagar(m.id); toast("Foto apagada."); if (x.itens.length > 1) tira(); else { lista = lista.filter((y) => y.id !== m.id); volta(); } }), "Toque de novo para apagar");
    if ($("moBloq")) armDelete($("moBloq"), () => faz1(async () => { await app.store().momentoBloquear(m.id); lista = lista.filter((y) => y.quem !== m.quem); app.bloqueou(); toast(`${m.apelido} não aparece mais para você.`); volta(); }), "Toque de novo para bloquear");
    if ($("moDen")) $("moDen").onclick = () => {
      app.tela(`<h3>Por que denunciar?</h3><p class="rc-info">A foto some para você na hora, e a pessoa não fica sabendo quem denunciou.</p><div class="mo-motivos">${MOTIVOS.map(([k, n]) => `<button type="button" class="btn" data-mo-m="${k}">${n}</button>`).join("")}</div><p class="auth-msg err" id="gpMsg" role="alert"></p>`, () => ver(p, i, j, volta));
      document.querySelectorAll("[data-mo-m]").forEach((b) => (b.onclick = () => faz1(async () => { document.querySelectorAll("[data-mo-m]").forEach((c) => (c.disabled = true)); try { await app.store().momentoDenunciar(m.id, b.dataset.moM); toast("Denúncia enviada. A foto sumiu para você."); tira(); } finally { document.querySelectorAll("[data-mo-m]").forEach((c) => (c.disabled = false)); } })));
    };
  }
  /** As pessoas que eu bloqueei: o botão só aparece quando existe alguém. */
  async function bloqueados(bt, volta) {
    if (desligado || typeof app.store().bloqueiosLista !== "function") return; let l; try { l = await app.store().bloqueiosLista(); } catch { return; } if (!bt.isConnected || !l.length) return;
    bt.hidden = false; bt.onclick = () => {
      app.tela(`<h3>Pessoas bloqueadas</h3><ul class="rc-pratos">${l.map((x) => `<li class="rc-prato"><span class="rc-abre"><span class="rc-tx"><b>${esc(x.apelido)}</b></span></span><button type="button" class="btn" data-mo-b="${x.id}">Desbloquear</button></li>`).join("")}</ul><p class="auth-msg err" id="gpMsg" role="alert"></p>`, volta);
      document.querySelectorAll("[data-mo-b]").forEach((b) => (b.onclick = async () => { b.disabled = true; try { await app.store().bloqueioTirar(Number(b.dataset.moB)); toast("Desbloqueado."); volta(); } catch (e) { b.disabled = false; $("gpMsg").textContent = erroDoMomento(e); } }));
    };
  }
  return { html, carrega, confirma, bloqueados, guardaFoto: (t) => guarda({ id: novoId(), foto: t, legenda: "", em: Date.now() }) };
}
