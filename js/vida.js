/* ---------- Treino, corpo e vitórias: a tela ----------
   As contas estão em js/treino.js, js/saude.js e js/vitorias.js. Tudo o que a pessoa conta sobre o corpo fica só neste aparelho (le/grava), nunca nas preferências da nuvem. */
import * as SA from "./saude.js";
import * as T from "./treino.js";
import * as V from "./vitorias.js";
import { proteinaBarata, nomeCurto, textoDaMedida } from "./receitas.js";
import { desenhoDaReceita } from "./desenhos.js";

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const f1 = (v) => String(v).replace(".", ",");
/** O boneco do exercício, indo de uma posição à outra. Quem pediu menos movimento vê as duas paradas. */
function boneco(des, parado) {
  const [a, b, obj] = T.POSES[des] || T.POSES.agacha, linha = (p) => `M${p[1]}L${p[2]}L${p[3]}L${p[4]}M${p[1]}L${p[5]}L${p[6]}`.replace(/,/g, " ");
  const cena = `${obj ? `<path class="obj" d="${obj}"/>` : ""}<path class="chao" d="M6 67H94"/>`;
  if (parado) return `<svg class="vd-bon" viewBox="0 0 100 70" aria-hidden="true">${cena}<g opacity=".35"><circle cx="${a[0][0]}" cy="${a[0][1]}" r="5"/><path d="${linha(a)}"/></g><circle cx="${b[0][0]}" cy="${b[0][1]}" r="5"/><path d="${linha(b)}"/></svg>`;
  const anima = (attr, x, y) => `<animate attributeName="${attr}" values="${x};${y};${y};${x};${x}" keyTimes="0;.4;.5;.9;1" dur="3s" repeatCount="indefinite"/>`;
  return `<svg class="vd-bon" viewBox="0 0 100 70" aria-hidden="true">${cena}<circle cx="${a[0][0]}" cy="${a[0][1]}" r="5">${anima("cx", a[0][0], b[0][0])}${anima("cy", a[0][1], b[0][1])}</circle><path d="${linha(a)}">${anima("d", linha(a), linha(b))}</path></svg>`;
}

export function criaVida({ $, esc, brl, ico, openDlg, voltaPasso, toast, toastDesfazer, hoje, ddmm, le: leBruto, grava: gravaBruto, lerFoto, vibra, dados, precos, evitar, abreReceita, lancaSuplemento }) {
  let aba = "treino", passo = 0, soMeta = null, rasc = null, relogio = null;
  const le = () => { const o = leBruto() || {}; return { perfil: SA.limpaPerfil(o.perfil), temPerfil: SA.perfilCompleto(SA.limpaPerfil(o.perfil)), medidas: (Array.isArray(o.medidas) ? o.medidas : []).map(SA.limpaMedida).filter((m) => m.data && m.peso).slice(-120), ...T.limpaTreinos(o), vit: V.limpaVitorias(o.vit) }; };
  const grava = (m) => { const { temPerfil, ...o } = { ...le(), ...m }; if (!gravaBruto(o)) toast("Sem espaço neste aparelho para guardar."); };
  const calmo = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const naTela = () => Boolean($("vdRoot"));
  const tela = (html, volta = null) => { clearInterval(relogio); openDlg(`<div id="vdRoot" class="rcx vdx">${volta ? `<button type="button" class="link rc-volta" id="vdVoltar">‹ Voltar</button>` : ""}${html}</div>`); voltaPasso(volta); if ($("vdVoltar")) $("vdVoltar").onclick = () => volta(); $("dlg").scrollTop = 0; };
  const cada = (sel, fn) => $("dlgBody").querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
  const fica = (fn) => { const y = $("dlg").scrollTop; fn(); $("dlg").scrollTop = y; };
  const chip = (attr, k, rot, on) => `<button type="button" class="rc-chip" ${attr}="${esc(k)}" aria-pressed="${Boolean(on)}">${esc(rot)}</button>`;
  const chips = (attr, lista, on) => `<div class="rc-chips">${lista.map(([k, n]) => chip(attr, k, n, on(k))).join("")}</div>`;
  const abas = () => `<div class="mot-abas rc-abas vd-abas" role="group" aria-label="Treino">${[["treino", "Treino"], ["corpo", "Corpo e metas"], ["vitorias", "Vitórias"]].map(([k, n]) => `<button type="button" data-vaba="${k}" aria-pressed="${aba === k}">${n}</button>`).join("")}</div>`;
  const inicio = () => ({ treino, corpo, vitorias }[aba] || treino)();
  const ligaAbas = () => cada("[data-vaba]", (b) => { aba = b.dataset.vaba; inicio(); });
  /** Apagar com volta: guarda o de antes e oferece o Desfazer. */
  const tira = (frase, muda, refaz = inicio) => { const antes = JSON.parse(JSON.stringify(leBruto() || {})); muda(); refaz(); toastDesfazer(frase, () => { gravaBruto(antes); if (naTela()) refaz(); }); };
  const seguro = `Isto fica só neste aparelho. Não vai para a nuvem.`;

  /* ---------- Treino ---------- */
  function treino() {
    const o = le(), p = o.plano;
    if (!p) { tela(`<h3>Treino</h3>${abas()}<div class="rc-heroi">${boneco("agacha", calmo())}<b>Um treino do seu tamanho</b><p>Em casa ou na academia. Cinco perguntas e está pronto.</p><button class="btn primary" type="button" id="vdMonta">Montar meu treino</button></div>${historico(o)}`); ligaAbas(); $("vdMonta").onclick = () => perguntas(); return ligaHistorico(); }
    const vez = T.treinoDaVez(p, o.feitos), d = p.dias[o.andando ? o.andando.i : vez], n = T.naSemana(o.feitos, hoje()).length, fezHoje = o.feitos.some((f) => f.data === hoje());
    tela(`<h3>Treino</h3>${abas()}
      <div class="rc-heroi vd-heroi"><small>${o.andando ? "Você parou no meio" : fezHoje ? "Treino de hoje feito. O próximo é" : "O treino de agora"}</small><b class="rc-num">${esc(d.nome)}</b><p>${esc(d.foco)} · ${d.ex.length} exercícios · uns ${T.minutosDo(d, p.descanso)} min</p>
        <div class="vd-semana" role="img" aria-label="${n} de ${p.dias.length} treinos nesta semana">${p.dias.map((_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div><small>${n} de ${p.dias.length} nesta semana</small>
        <button class="btn primary" type="button" id="vdVai">${o.andando ? "Continuar" : "Começar"}</button>${o.andando ? `<button class="btn" type="button" id="vdLarga">Cancelar este treino</button>` : ""}</div>
      <h4>Seus treinos</h4><ul class="rc-pratos">${p.dias.map((x, i) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vdia="${i}"><span class="vd-dia">${DIAS[x.dia]}</span><span class="rc-tx"><b>${esc(x.nome)}</b><small>${esc(x.foco)} · ${T.minutosDo(x, p.descanso)} min</small></span>${ico("chev")}</button></li>`).join("")}</ul>
      ${historico(o)}
      <button class="btn" type="button" id="vdMonta">Mudar o treino</button><button class="btn vd-apaga" type="button" id="vdApaga">Apagar o treino</button>`);
    ligaAbas(); ligaHistorico();
    $("vdVai").onclick = () => { const x = le(); if (!x.andando) { grava({ andando: { i: vez, ini: Date.now(), s: {} } }); } fazendo(0, true); };
    if ($("vdLarga")) $("vdLarga").onclick = () => tira("Treino cancelado.", () => grava({ andando: null }));
    $("vdMonta").onclick = () => perguntas(); $("vdApaga").onclick = () => tira("Treino apagado. O que você já fez continua no histórico.", () => grava({ plano: null, andando: null }));
    cada("[data-vdia]", (b) => dia(Number(b.dataset.vdia)));
  }
  const historico = (o) => (o.feitos.length ? `<details class="vd-hist"><summary>O que você já fez (${o.feitos.length})</summary><ul class="rc-ing">${[...o.feitos].reverse().slice(0, 40).map((f) => `<li><span>${ddmm(f.data)} · ${esc(f.nome)}${f.min ? ` · ${f.min} min` : ""}</span><button type="button" class="link" data-vfx="${esc(f.id)}" aria-label="Apagar ${esc(f.nome)} de ${ddmm(f.data)}">Apagar</button></li>`).join("")}</ul></details>` : "");
  const ligaHistorico = () => cada("[data-vfx]", (b) => tira("Treino tirado do histórico.", () => grava({ feitos: le().feitos.filter((f) => f.id !== b.dataset.vfx) })));
  const alvoTxt = (x) => { const e = T.exercicio(x.id); return e.conta === "m" ? `${x.min} a ${x.max} minutos` : `${x.series} × ${x.min} a ${x.max}${e.conta === "s" ? " segundos" : ""}`; };
  const mudaDia = (i, fn) => { const o = le(), dias = o.plano.dias.map((d, j) => (j === i ? { ...d, ex: [...d.ex] } : d)); fn(dias[i]); grava({ plano: { ...o.plano, dias } }); };
  function dia(i) {
    const o = le(), d = o.plano?.dias[i]; if (!d) return inicio();
    tela(`<h3>${esc(d.nome)}</h3><p class="rc-info">${esc(d.foco)} · ${T.minutosDo(d, o.plano.descanso)} min</p><h4>Que dia?</h4><div class="rc-chips">${[1, 2, 3, 4, 5, 6, 0].map((x) => chip("data-vmd", x, DIAS[x], d.dia === x)).join("")}</div>
      <h4>Exercícios</h4><ul class="rc-pratos">${d.ex.map((x, j) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vex="${j}">${boneco(T.exercicio(x.id).des, true)}<span class="rc-tx"><small>${T.NOME_GRUPO[T.exercicio(x.id).g]}</small><b>${esc(T.exercicio(x.id).nome)}</b><small>${alvoTxt(x)}</small></span></button></li>`).join("")}</ul>
      <button class="btn" type="button" id="vdMais">Pôr um exercício</button>`, inicio);
    cada("[data-vmd]", (b) => fica(() => { mudaDia(i, (y) => { y.dia = Number(b.dataset.vmd); }); dia(i); }));
    cada("[data-vex]", (b) => detalhe(i, Number(b.dataset.vex), () => dia(i))); $("vdMais").onclick = () => escolhe(i, -1, () => dia(i));
  }
  const como = (e) => `<ol class="rc-modo">${e.como.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
  function detalhe(i, j, volta) {
    const o = le(), x = o.plano?.dias[i]?.ex[j]; if (!x) return volta(); const e = T.exercicio(x.id), v = T.proxima(o.feitos, x, o.perfil);
    tela(`<div class="rc-capa">${boneco(e.des, calmo())}</div><h3>${esc(e.nome)}</h3><p class="rc-info">${T.NOME_GRUPO[e.g]} · ${alvoTxt(x)}${v.carga ? ` · ${f1(v.carga)} kg` : ""}</p>${como(e)}
      ${e.conta === "m" ? "" : `<h4>Quantas séries?</h4><div class="rc-chips">${[1, 2, 3, 4, 5].map((n) => chip("data-vser", n, n, x.series === n)).join("")}</div>`}
      <button class="btn" type="button" id="vdTroca">Trocar por outro</button><button class="btn vd-apaga" type="button" id="vdTiraEx">Tirar do treino</button>`, volta);
    cada("[data-vser]", (b) => fica(() => { mudaDia(i, (d) => { d.ex[j] = { ...x, series: Number(b.dataset.vser) }; }); detalhe(i, j, volta); }));
    $("vdTroca").onclick = () => escolhe(i, j, volta);
    $("vdTiraEx").onclick = () => { if (o.plano.dias[i].ex.length < 2) return toast("O treino precisa de ao menos um exercício."); tira(`${e.nome} saiu do treino.`, () => mudaDia(i, (d) => { d.ex.splice(j, 1); }), volta); };
  }
  /** Troca o exercício `j` por outro do mesmo grupo; com j = -1, põe um a mais, de qualquer grupo. */
  function escolhe(i, j, volta) {
    const o = le(), d = o.plano.dias[i], atual = j >= 0 ? T.exercicio(d.ex[j].id) : null, tem = new Set(d.ex.map((x) => x.id));
    const gs = atual ? [atual.g] : Object.keys(T.NOME_GRUPO), l = gs.flatMap((g) => T.opcoesDe(g, o.perfil)).filter((e) => !tem.has(e.id));
    tela(`<h3>${atual ? `Trocar ${esc(atual.nome)}` : "Pôr um exercício"}</h3>${l.length ? `<ul class="rc-pratos">${l.map((e) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vusa="${e.id}">${boneco(e.des, true)}<span class="rc-tx"><small>${T.NOME_GRUPO[e.g]}</small><b>${esc(e.nome)}</b></span></button></li>`).join("")}</ul>` : `<p class="rc-nota">Não há outro para este músculo com o que você tem. Em "Mudar o treino", conte se tem halter ou elástico.</p>`}`, volta);
    cada("[data-vusa]", (b) => { const e = T.exercicio(b.dataset.vusa), v = T.volume(o.perfil), novo = e.conta === "m" ? { id: e.id, series: 1, min: 8, max: 10 } : e.conta === "s" ? { id: e.id, series: v.series, min: 20, max: 40 } : { id: e.id, series: v.series, min: v.min, max: v.max };
      tira(atual ? "Exercício trocado." : "Exercício posto.", () => mudaDia(i, (y) => { if (atual) y.ex[j] = novo; else y.ex.push(novo); }), volta); });
  }

  /* Fazendo o treino: um exercício por vez. Cada série marcada é guardada na hora: dá para sair, lançar uma água e voltar. */
  function fazendo(j, procura = false) {
    const o = le(), a = o.andando; if (!a) return inicio(); const d = o.plano.dias[a.i];
    if (procura) { const k = d.ex.findIndex((x) => (a.s[x.id] || []).length < x.series); j = k < 0 ? d.ex.length - 1 : k; }
    const x = d.ex[j], e = T.exercicio(x.id), feitas = a.s[x.id] || [], v = T.proxima(o.feitos, x, o.perfil), n = Math.max(x.series, feitas.length), peso = Boolean(e.carga) || feitas.some((s) => s[0]) || v.carga > 0 || e.id.includes("mochila");
    const un = e.conta === "s" ? "segundos" : e.conta === "m" ? "minutos" : "repetições", ult = T.ultimaVez(o.feitos, x.id);
    tela(`<div class="rc-prog vd-prog" role="img" aria-label="Exercício ${j + 1} de ${d.ex.length}">${d.ex.map((y, k) => `<i class="${(a.s[y.id] || []).length >= y.series ? "on" : k === j ? "ag" : ""}"></i>`).join("")}</div>
      <div class="rc-capa vd-capa">${boneco(e.des, calmo())}</div><h3>${esc(e.nome)}</h3>
      <p class="rc-info">${alvoTxt(x)}${ult ? ` · da última vez ${ult.map((s) => `${s[0] ? f1(s[0]) + " kg × " : ""}${f1(s[1])}`).slice(0, 4).join(", ")}` : ""}</p>${v.nota ? `<p class="vd-dica">${esc(v.nota)}</p>` : ""}
      <ul class="vd-series">${Array.from({ length: n }, (_, k) => { const s = feitas[k], ant = feitas[k - 1] || feitas[feitas.length - 1]; return `<li class="${s ? "ok" : ""}"><b>${k + 1}</b>${peso ? `<label><input class="in" inputmode="decimal" data-kg="${k}" value="${f1(s ? s[0] : ant ? ant[0] : v.carga) || ""}" aria-label="Carga da série ${k + 1}, em kg"><span>kg</span></label>` : ""}<label><input class="in" inputmode="decimal" data-rp="${k}" value="${f1(s ? s[1] : v.alvo)}" aria-label="Série ${k + 1}: ${un}"><span>${e.conta === "r" ? "vezes" : e.conta === "s" ? "seg" : "min"}</span></label><button type="button" class="vd-ok" data-vok="${k}" aria-pressed="${Boolean(s)}" aria-label="Série ${k + 1} ${s ? "feita: desmarcar" : "feita"}">${ico("ok")}</button></li>`; }).join("")}</ul>
      <p class="vd-pausa" id="vdPausa" role="timer" hidden></p>
      <details class="vd-hist"><summary>Como fazer</summary>${como(e)}</details>
      <div class="rc-dois vd-nav"><button type="button" id="vdAnt"${j ? "" : " disabled"}><span>Anterior</span></button><button type="button" id="vdProx"><span>${j < d.ex.length - 1 ? "Próximo" : "Terminar"}</span></button></div>
      <p class="hint">Dor forte, tontura ou falta de ar? Pare.</p>`, inicio);
    const campo = (attr, k) => { const el = $("dlgBody").querySelector(`[${attr}="${k}"]`), n2 = Number(String(el?.value || "").replace(",", ".")); return Number.isFinite(n2) && n2 >= 0 && n2 < 1000 ? n2 : 0; };
    const guardaS = (l) => { const y = le(); if (y.andando) grava({ andando: { ...y.andando, s: { ...y.andando.s, [x.id]: l } } }); };
    cada("[data-vok]", (b) => {
      const k = Number(b.dataset.vok), l = [...(le().andando?.s[x.id] || [])];
      if (k < l.length) { l.splice(k, 1); guardaS(l); return fica(() => fazendo(j)); }
      const rp = campo("data-rp", k); if (!rp) return toast(`Quantas ${un === "repetições" ? "vezes" : un} você fez?`);
      l.push([campo("data-kg", k), rp]); guardaS(l); vibra?.(); fica(() => fazendo(j));
      if (l.length < x.series && e.conta !== "m") descansa(o.plano.descanso); else if (l.length >= x.series) $("vdProx")?.classList.add("vd-vai");
    });
    $("dlgBody").querySelectorAll("[data-kg],[data-rp]").forEach((i) => (i.onchange = () => { const k = Number(i.dataset.kg ?? i.dataset.rp), l = [...(le().andando?.s[x.id] || [])]; if (k < l.length && campo("data-rp", k)) { l[k] = [campo("data-kg", k), campo("data-rp", k)]; guardaS(l); } }));
    $("vdAnt").onclick = () => fazendo(j - 1); $("vdProx").onclick = () => (j < d.ex.length - 1 ? fazendo(j + 1) : termina());
  }
  function descansa(seg) {
    const fim = Date.now() + seg * 1000, mostra = () => { const h = $("vdPausa"); if (!h) return clearInterval(relogio); const r = Math.ceil((fim - Date.now()) / 1000); h.hidden = false; if (r <= 0) { clearInterval(relogio); h.textContent = "Vamos para a próxima."; h.classList.add("ja"); vibra?.(); return; } h.innerHTML = `Descanse <b>${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}</b>`; };
    clearInterval(relogio); mostra(); relogio = setInterval(mostra, 500);
  }
  function termina() {
    const o = le(), a = o.andando; if (!a) return inicio(); const d = o.plano.dias[a.i], ex = d.ex.filter((x) => a.s[x.id]?.length).map((x) => ({ id: x.id, s: a.s[x.id] }));
    if (!ex.length) return toast("Marque ao menos uma série feita.");
    const min = Math.min(240, Math.max(1, Math.round((Date.now() - a.ini) / 60000))), f = { id: String(a.ini), data: hoje(), i: a.i, nome: d.nome, min, ex }, subiu = ex.filter((x) => { const u = T.ultimaVez(o.feitos, x.id); return u && Math.max(...x.s.map((s) => s[0])) > Math.max(...u.map((s) => s[0])); }).length;
    grava({ feitos: [...o.feitos, f], andando: null }); const n = T.naSemana(le().feitos, hoje()).length, series = ex.reduce((t, x) => t + x.s.length, 0);
    tela(`<div class="rc-capa vd-festa"><i class="emo" aria-hidden="true">💪</i></div><h3>Treino feito</h3><div class="rc-conta"><div><b>${min}</b><small>${min === 1 ? "minuto" : "minutos"}</small></div><div><b>${series}</b><small>${series === 1 ? "série" : "séries"}</small></div><div><b>${n}/${o.plano.dias.length}</b><small>na semana</small></div></div>
      ${subiu ? `<p class="rc-info">Você subiu a carga em ${subiu} ${subiu === 1 ? "exercício" : "exercícios"}.</p>` : ""}<button class="btn primary" type="button" id="vdFim">Pronto</button><button class="btn vd-apaga" type="button" id="vdNao">Foi teste: apagar</button>`, inicio);
    $("vdFim").onclick = inicio; $("vdNao").onclick = () => tira("Treino apagado.", () => grava({ feitos: le().feitos.filter((y) => y.id !== f.id) }));
  }

  /* As perguntas. `soMeta` = veio das receitas: só o que muda a comida. */
  function perguntas(depois = null) { soMeta = depois; passo = 0; rasc = { ...le().perfil }; pergunta(); }
  function pergunta() {
    const p = rasc, campo = (id, rot, v, un) => `<label class="f">${rot}<span class="vd-un"><input class="in" id="${id}" inputmode="decimal" value="${v ? f1(v) : ""}"><i>${un}</i></span></label>`;
    const telas = [
      () => `<h3>Sobre você</h3><div class="rc-chips grande vd-dois">${chip("data-psexo", "f", "Mulher", p.sexo === "f")}${chip("data-psexo", "m", "Homem", p.sexo === "m")}</div><div class="vd-tres">${campo("pIdade", "Idade", p.idade, "anos")}${campo("pPeso", "Peso", p.peso, "kg")}${campo("pAltura", "Altura", p.altura, "cm")}</div>
        <p class="hint">${seguro} Ao continuar, você deixa o app guardar aqui para fazer as contas.</p>`,
      () => `<h3>Alguma coisa para cuidar?</h3><p class="rc-info">Se não, é só continuar.</p>${chips("data-pcui", SA.CUIDADOS, (k) => p.cuidados.includes(k))}<h4>Dói em algum lugar?</h4>${chips("data-pdor", SA.DORES, (k) => p.dores.includes(k))}`,
      () => `<h3>O que você quer?</h3><div class="rc-chips grande">${SA.OBJETIVOS.map(([k, n]) => chip("data-pobj", k, n, p.objetivo === k)).join("")}</div>${soMeta ? "" : `<h4>Foco do treino</h4>${chips("data-pfoco", SA.FOCOS, (k) => p.foco === k)}`}`,
      () => `<h3>Onde vai treinar?</h3><div class="rc-chips grande vd-dois">${chip("data-plocal", "casa", "Em casa", p.local === "casa")}${chip("data-plocal", "academia", "Na academia", p.local === "academia")}</div>${p.local === "casa" ? `<h4>O que você tem em casa?</h4><p class="hint">Não tem nada? Funciona também.</p>${chips("data-pequi", SA.EQUIPOS, (k) => p.equipos.includes(k))}` : ""}`,
      () => `<h3>Quantos dias por semana?</h3><div class="rc-chips">${[1, 2, 3, 4, 5, 6].map((n) => chip("data-pdias", n, n, p.dias === n)).join("")}</div><h4>Quanto tempo por dia?</h4>${chips("data-ptempo", [[20, "20 min"], [40, "40 min"], [60, "1 hora"]], (k) => p.tempo === k)}<h4>Você já treina?</h4>${chips("data-pnivel", SA.NIVEIS, (k) => p.nivel === k)}<h4>Trabalha em pé ou andando?</h4>${chips("data-pativo", [["1", "Sim"], ["", "Não"]], (k) => p.ativo === Boolean(k))}`,
    ], n = soMeta ? 3 : 5;
    const guardaCampos = () => { if (!$("pPeso")) return; const l = SA.limpaPerfil({ ...rasc, idade: $("pIdade").value, peso: $("pPeso").value, altura: Number($("pAltura").value.replace(",", ".")) < 3 ? Number($("pAltura").value.replace(",", ".")) * 100 : $("pAltura").value }); rasc = l; };
    tela(`<div class="rc-prog vd-prog" role="img" aria-label="Pergunta ${passo + 1} de ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i <= passo ? "on" : ""}"></i>`).join("")}</div>${telas[passo]()}<div class="rc-pe"><button class="btn primary" type="button" id="pSegue">${passo < n - 1 ? "Continuar" : soMeta ? "Ver minha meta" : "Montar o treino"}</button></div>`, () => { guardaCampos(); if (passo) { passo--; pergunta(); } else if (soMeta) soMeta(false); else inicio(); });
    const de = (attr, fn) => cada(`[${attr}]`, (b) => { guardaCampos(); fn(b.getAttribute(attr)); fica(pergunta); }), alt = (l, x) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
    de("data-psexo", (v) => { rasc.sexo = v; }); de("data-pcui", (v) => { rasc.cuidados = alt(rasc.cuidados, v); }); de("data-pdor", (v) => { rasc.dores = alt(rasc.dores, v); }); de("data-pobj", (v) => { rasc.objetivo = v; }); de("data-pfoco", (v) => { rasc.foco = v; });
    de("data-plocal", (v) => { rasc.local = v; }); de("data-pequi", (v) => { rasc.equipos = alt(rasc.equipos, v); }); de("data-pdias", (v) => { rasc.dias = Number(v); }); de("data-ptempo", (v) => { rasc.tempo = Number(v); }); de("data-pnivel", (v) => { rasc.nivel = v; }); de("data-pativo", (v) => { rasc.ativo = Boolean(v); });
    $("pSegue").onclick = () => {
      guardaCampos();
      if (!passo && !SA.perfilCompleto(rasc)) return toast(!rasc.sexo ? "Escolha mulher ou homem: muda a conta." : !rasc.idade ? "Digite a sua idade, de 12 a 100." : !rasc.peso ? "Digite o seu peso, em kg." : "Digite a sua altura, em centímetros.");
      if (passo < n - 1) { passo++; return pergunta(); }
      const o = le(), medidas = o.medidas.some((m) => m.data === hoje()) || o.medidas[o.medidas.length - 1]?.peso === rasc.peso ? o.medidas : [...o.medidas, SA.limpaMedida({ data: hoje(), peso: rasc.peso })];
      if (soMeta) { grava({ perfil: rasc, medidas }); const f = soMeta; soMeta = null; return f(true); }
      tira(o.plano ? "Treino novo montado." : "Treino montado.", () => grava({ perfil: rasc, medidas, plano: T.montaTreino(rasc), andando: null }), () => { aba = "treino"; inicio(); });
      const av = SA.avisoDeSaude(rasc); if (av) toast(av);
    };
  }

  /* ---------- Corpo e metas ---------- */
  function corpo() {
    const o = le(), m = SA.metaDoDia(o.perfil), d = SA.mudouDesde(o.medidas), av = SA.avisoDeSaude(o.perfil), com = dados().protPorDia || 0, sinal = (v, un) => (v === null || !v ? "" : `<div><b>${v > 0 ? "+" : "−"}${f1(Math.abs(v))}</b><small>${un}</small></div>`), mud = [sinal(d.peso, "kg de peso"), sinal(d.gordura, "% de gordura"), sinal(d.musculo, "kg de músculo")].join("");
    tela(`<h3>Corpo e metas</h3>${abas()}
      ${!m ? `<div class="rc-heroi"><b>Quanto comer por dia?</b><p>Conte seu peso, altura e idade e veja a sua meta.</p><button class="btn primary" type="button" id="vdMeta">Calcular minha meta</button></div>`
        : `<div class="rc-heroi"><small>Sua meta por dia${m.kcal ? `, para ${SA.OBJETIVOS.find((x) => x[0] === m.objetivo)[1].toLowerCase()}` : ""}</small>${m.kcal ? `<b class="rc-num">${m.kcal.toLocaleString("pt-BR")} kcal</b><p>${m.prot ? `<b>${m.prot} g</b> de proteína · ` : ""}<b>${f1(m.agua)} L</b> de água</p>` : ""}${av ? `<p>${esc(av)}</p>` : ""}<button class="btn" type="button" id="vdMeta">Mudar meus dados</button></div><p class="hint">É uma estimativa. Não substitui nutricionista, médico ou professor.</p>`}
      <h4>Medidas</h4>${mud ? `<p class="rc-info">Desde ${ddmm(d.desde)}</p><div class="rc-conta">${mud}</div>` : ""}
      <button class="btn" type="button" id="vdMedir">Anotar peso ou bioimpedância</button><p class="hint">A bioimpedância é o exame que separa gordura e músculo. Muitas academias e farmácias fazem. A cada 3 meses já basta.</p>
      ${o.medidas.length ? `<details class="vd-hist"><summary>Todas as medidas (${o.medidas.length})</summary><ul class="rc-ing">${[...o.medidas].reverse().map((x) => `<li><span>${ddmm(x.data)} · ${f1(x.peso)} kg${x.gordura ? ` · ${f1(x.gordura)}% gordura` : ""}${x.musculo ? ` · ${f1(x.musculo)} kg músculo` : ""}</span><button type="button" class="link" data-vmx="${x.data}" aria-label="Apagar a medida de ${ddmm(x.data)}">Apagar</button></li>`).join("")}</ul></details>` : ""}
      ${m && (!m.motivo || m.motivo === "magro") ? `<h4>Você usa suplemento?</h4>${chips("data-vsup", [["sim", "Uso ou quero usar"], ["nao", "Não"]], (k) => o.perfil.suplemento === k)}${o.perfil.suplemento === "sim" ? `<ul class="vd-sup">${SA.sobreSuplementos(o.perfil, com).map((x) => `<li><b>${x.nome}</b><p>${esc(x.texto)}</p>${x.lanca ? `<button type="button" class="link" data-vlanca="${x.nome}">Comprei: lançar o valor</button>` : ""}</li>`).join("")}</ul>` : ""}` : ""}
      ${m?.prot ? `<h4>Proteína gastando pouco</h4><p class="hint">Quanto custam 20 g de proteína.</p><ul class="rc-ing">${proteinaBarata(precos(), evitar()).slice(0, 5).map((x) => `<li><span>${esc(nomeCurto(x.ing))} · ${esc(textoDaMedida(x.ing, x.qtd))}</span><b>${brl(x.preco)}</b></li>`).join("")}</ul>` : ""}
      ${o.temPerfil || o.medidas.length ? `<button class="btn vd-apaga" type="button" id="vdZera">Apagar meus dados do corpo</button>` : ""}`);
    ligaAbas(); $("vdMeta").onclick = () => perguntas(() => { aba = "corpo"; inicio(); }); $("vdMedir").onclick = medir;
    cada("[data-vmx]", (b) => tira("Medida apagada.", () => grava({ medidas: le().medidas.filter((x) => x.data !== b.dataset.vmx) })));
    cada("[data-vsup]", (b) => fica(() => { grava({ perfil: { ...le().perfil, suplemento: b.dataset.vsup } }); corpo(); })); cada("[data-vlanca]", (b) => lancaSuplemento(b.dataset.vlanca));
    if ($("vdZera")) $("vdZera").onclick = () => tira("Dados do corpo apagados.", () => grava({ perfil: SA.limpaPerfil({}), medidas: [] }));
  }
  function medir() {
    const u = le().medidas.slice(-1)[0], c = (id, rot, un, v = "") => `<label class="f">${rot}<span class="vd-un"><input class="in" id="${id}" inputmode="decimal" value="${v}"><i>${un}</i></span></label>`;
    tela(`<h3>Anotar medidas</h3><button class="btn" type="button" id="mFoto">${ico("camera")}Ler a foto da bioimpedância</button><p class="hint">A foto é lida no seu aparelho e não é guardada. Confira os números antes de salvar.</p>
      <form id="mForm" class="vd-form" autocomplete="off">${c("mPeso", "Peso", "kg", u ? f1(u.peso) : "")}${c("mGord", "Gordura (se souber)", "%")}${c("mMusc", "Músculo (se souber)", "kg")}<div class="rc-pe"><button class="btn primary" type="submit">Salvar</button></div></form>`, inicio);
    $("mFoto").onclick = () => { const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.onchange = async () => { if (!f.files?.[0]) return; toast("Lendo a foto…"); try { const r = SA.leBioimpedancia(await lerFoto(f.files[0])); if (!$("mForm")) return; const poe = (id, v) => { if (v) $(id).value = f1(v); }; poe("mPeso", r.peso); poe("mGord", r.gordura); poe("mMusc", r.musculo); toast(r.peso || r.gordura || r.musculo ? "Li o que consegui. Confira antes de salvar." : "Não consegui ler. Digite os números."); } catch { toast("Não consegui ler a foto agora. Digite os números."); } }; f.click(); };
    $("mForm").addEventListener("submit", (ev) => {
      ev.preventDefault(); const m = SA.limpaMedida({ data: hoje(), peso: $("mPeso").value, gordura: $("mGord").value, musculo: $("mMusc").value });
      if (!m.peso) { $("mPeso").focus(); return toast("Digite o peso, de 30 a 300 kg."); } if ($("mGord").value.trim() && !m.gordura) { $("mGord").focus(); return toast("A gordura vai de 3 a 65%."); } if ($("mMusc").value.trim() && !m.musculo) { $("mMusc").focus(); return toast("O músculo vai de 10 a 120 kg."); }
      const o = le(); aba = "corpo"; tira("Medida salva.", () => grava({ medidas: [...o.medidas.filter((x) => x.data !== m.data), m], perfil: { ...o.perfil, peso: m.peso, gordura: m.gordura || o.perfil.gordura } }));
    });
  }

  /* ---------- Vitórias ---------- */
  const situacao = () => { const o = le(), r = V.vitoriasDaSemana(o.vit, { ...dados(), hoje: hoje(), feitos: o.feitos, treinosPorSemana: o.plano?.dias.length || 3 }); if (r.completa && !o.vit.semanas.includes(r.semana)) grava({ vit: { ...o.vit, semanas: [...o.vit.semanas, r.semana] } }); return { ...r, vit: le().vit }; };
  function vitorias() {
    const r = situacao(), n = V.seguidas(r.vit.semanas, hoje()), rec = r.completa ? V.receitaDoMerito(r.semana, { evitar: evitar() }) : null;
    tela(`<h3>Vitórias</h3>${abas()}
      ${r.completa ? `<div class="rc-heroi vd-merito"><small>Semana cumprida</small><b>Você se organizou e merece um gostinho.</b>${rec ? `<button type="button" class="rc-abre vd-doce" id="vdDoce"><i class="emo" aria-hidden="true">${desenhoDaReceita(rec.nome)}</i><span class="rc-tx"><b>${esc(rec.nome)}</b><small>${rec.min} min</small></span>${ico("chev")}</button>` : ""}</div>`
        : r.itens.length ? `<div class="rc-heroi"><small>Nesta semana</small><b class="rc-num">${r.itens.filter((x) => x.ok).length} de ${r.itens.length}</b><p>${r.itens.every((x) => x.ok) ? "Tudo em dia. No domingo sai a sua receita especial." : "Cumpra tudo e ganhe uma receita especial."}</p></div>` : `<div class="rc-heroi"><b>O que você quer cumprir na semana?</b><p>Escolha abaixo. Ao cumprir, o app sugere uma receita especial.</p></div>`}
      ${n > 1 ? `<p class="rc-info">${ico("fogo")} ${n} semanas seguidas.</p>` : ""}
      ${r.itens.length ? `<ul class="vd-vits">${r.itens.map((x) => `<li class="${x.ok ? "ok" : ""}"><span class="rc-ck" aria-hidden="true">${ico("ok")}</span><span class="rc-tx"><b>${esc(x.nome)}</b>${x.de > 1 ? `<small>${x.tem} de ${x.de}</small>` : ""}</span>${x.id === "sua" ? `<button type="button" class="link" id="vdSuaOk">${x.ok ? "Desmarcar" : "Cumpri"}</button>` : ""}</li>`).join("")}</ul>` : ""}
      <h4>Escolha as suas</h4><div class="rc-chips">${Object.entries(V.METAS).map(([k, t]) => chip("data-vmeta", k, t, r.vit.metas.includes(k))).join("")}</div>
      <form id="vdSuaF" class="vd-linha" autocomplete="off"><input class="in" id="vdSua" maxlength="60" placeholder="Outra, com as suas palavras" aria-label="Uma meta com as suas palavras" value="${esc(r.vit.sua)}"><button class="btn" type="submit">${r.vit.sua ? "Mudar" : "Pôr"}</button></form>${r.vit.sua ? `<button type="button" class="link" id="vdSuaX">Tirar "${esc(r.vit.sua)}"</button>` : ""}`);
    ligaAbas(); const vit = (m) => grava({ vit: { ...le().vit, ...m } });
    cada("[data-vmeta]", (b) => fica(() => { const l = le().vit.metas, k = b.dataset.vmeta; vit({ metas: l.includes(k) ? l.filter((x) => x !== k) : [...l, k] }); vitorias(); }));
    $("vdSuaF").addEventListener("submit", (ev) => { ev.preventDefault(); vit({ sua: $("vdSua").value.trim(), suaFeita: "" }); vitorias(); });
    if ($("vdSuaOk")) $("vdSuaOk").onclick = () => { vit({ suaFeita: le().vit.suaFeita === r.semana ? "" : r.semana }); vitorias(); };
    if ($("vdSuaX")) $("vdSuaX").onclick = () => tira("Meta tirada.", () => vit({ sua: "", suaFeita: "" }));
    if ($("vdDoce")) $("vdDoce").onclick = () => abreReceita(rec.id, vitorias);
  }

  return {
    abrir: (qual = "") => { if (qual) aba = qual; inicio(); },
    meta: () => { const o = le(); return o.temPerfil ? SA.metaDoDia(o.perfil) : null; },
    pedeMeta: (depois) => perguntas(depois), usaSuplemento: () => le().perfil.suplemento === "sim",
    /** Para o Início: o treino marcado para hoje (ou parado no meio) e a semana cumprida que a pessoa ainda não viu. */
    hoje: () => { const o = le(), p = o.plano, fez = o.feitos.some((f) => f.data === hoje()), marcado = p && p.dias.some((d) => d.dia === new Date(hoje() + "T12:00:00").getDay()), r = situacao(); return { treino: o.andando ? { nome: p.dias[o.andando.i].nome, andando: true } : marcado && !fez ? { nome: p.dias[T.treinoDaVez(p, o.feitos)].nome, andando: false } : null, vitoria: r.completa && r.vit.visto !== r.semana, semana: r.semana }; },
    viuVitoria: (s) => grava({ vit: { ...le().vit, visto: s } }),
  };
}
