/* ---------- Treino, corpo e vitórias: a tela ----------
   As contas estão em js/treino.js, js/saude.js e js/vitorias.js. Tudo o que a pessoa conta sobre o corpo fica só neste aparelho (le/grava), nunca nas preferências da nuvem. */
import { leRotulo, contaBate, cabeHojeORotulo } from "./rotulo.js";
import * as SA from "./saude.js";
import * as T from "./treino.js";
import { AP, NUNCA_FALTA, tipoDoAp, trocasDe } from "./trocas.js";
import * as V from "./vitorias.js";
import * as C from "./comida.js";
import * as PL from "./plano.js";
import { proteinaBarata, nomeCurto, textoDaMedida } from "./receitas.js";
import { desenhoDaReceita } from "./desenhos.js";
import { corpo as desenhaCorpo } from "./corpo.js";
import { emo as icone } from "./areas.js";
import { ensina, sinal } from "./porque.js";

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

export function criaVida({ $, esc, brl, ico, openDlg, voltaPasso, toast, toastDesfazer, hoje, ddmm, le: leBruto, grava: gravaBruto, lerFoto, vibra, dados, precos, evitar, abreReceita, lancaSuplemento, metaMudou = () => {}, semana, ouvir = null, postar = () => {}, praOGrupo = null }) {
  let semCorpo = false, mexeuDias = false;   // "Prefiro não dizer": monta o treino sem peso, idade e altura
  let aba = "dia", passo = 0, soMeta = null, rasc = null, relogio = null, fimPausa = 0, luz = null, treinando = false;
  /* `pessoa` = o id de quem o treino é, quando não é da própria pessoa. Vazio = o seu. Só vale com o quadro aberto: ao fechar, volta a ser o seu. */
  let pessoa = "";
  const limpo = (o) => ({ perfil: SA.limpaPerfil(o.perfil), temPerfil: SA.perfilCompleto(SA.limpaPerfil(o.perfil)), medidas: (Array.isArray(o.medidas) ? o.medidas : []).map(SA.limpaMedida).filter((m) => m.data && m.peso).slice(-120), ...T.limpaTreinos(o), vit: V.limpaVitorias(o.vit), ...C.limpaDia(o) });
  const outros = () => T.limpaOutros(leBruto()?.outros), quem = () => (pessoa ? outros().find((x) => x.id === pessoa) || null : null), nomeDela = () => quem()?.nome || "";
  const le = () => limpo(quem() || leBruto() || {});
  const salva = (o) => { const { temPerfil, ...r } = o; if (!gravaBruto(r)) toast("Sem espaço neste aparelho para guardar."); };
  const guardaOutros = (l) => salva({ ...limpo(leBruto() || {}), outros: l });
  const grava = (m) => {
    if (quem()) { const { temPerfil, vit, comeu, agua, mexeu, ...o } = { ...le(), ...m }; return guardaOutros(outros().map((x) => (x.id === pessoa ? { ...o, id: x.id, nome: x.nome } : x))); }
    salva({ ...le(), outros: outros(), ...m }); if (m.perfil) metaMudou();
  };
  const calmo = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  /** Falta uma resposta: o recado aparece ao lado dela, e a tela vai até lá. */
  const erra = (el, msg) => { if (!el) return toast(msg); $("dlgBody").querySelectorAll(".vd-erro").forEach((x) => x.remove()); el.insertAdjacentHTML("afterend", `<p class="vd-erro" role="alert">${esc(msg)}</p>`); el.scrollIntoView({ block: "center" }); vibra?.(); const c = el.matches("input") ? el : el.querySelector("[aria-invalid=true]") || el.querySelector("button,input"); c?.focus({ preventScroll: true }); };
  const naTela = () => Boolean($("vdRoot"));
  const tela = (html, volta = null) => { clearInterval(relogio); treinando = false; apagaLuz(); openDlg(`<div id="vdRoot" class="rcx vdx">${volta ? `<button type="button" class="link rc-volta" id="vdVoltar">‹ Voltar</button>` : ""}${html}</div>`); voltaPasso(volta); if ($("vdVoltar")) $("vdVoltar").onclick = () => volta(); $("dlg").scrollTop = 0; };
  /* A tela fica acesa enquanto a pessoa treina: o celular no banco não apaga no meio da série. */
  const apagaLuz = () => { luz?.release?.().catch(() => {}); luz = null; };
  const acendeLuz = async () => { if (luz || !globalThis.navigator?.wakeLock) return; try { const l = await navigator.wakeLock.request("screen"); if (treinando && $("dlg").open) { luz = l; l.addEventListener("release", () => { if (luz === l) luz = null; }); } else l.release(); } catch { /* sem bateria ou sem permissão: segue sem */ } };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && treinando && $("dlg")?.open) acendeLuz(); });
  /** O plano muda com um treino pela metade: as séries já marcadas vão para o histórico. */
  const encerra = (o) => { const f = T.parteFeita(o.plano, o.andando, diaDe); return { andando: null, ...(f ? { feitos: [...o.feitos.filter((x) => x.id !== f.id), f] } : {}) }; };
  const guardou = (o, frase) => (T.parteFeita(o.plano, o.andando, diaDe) ? `${frase} O que você já fez hoje foi guardado.` : frase);
  const cada = (sel, fn) => $("dlgBody").querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
  const fica = (fn) => { const y = $("dlg").scrollTop; fn(); $("dlg").scrollTop = y; };
  const chip = (attr, k, rot, on) => `<button type="button" class="rc-chip" ${attr}="${esc(k)}" aria-pressed="${Boolean(on)}">${esc(rot)}</button>`;
  const chips = (attr, lista, on) => `<div class="rc-chips">${lista.map(([k, n]) => chip(attr, k, n, on(k))).join("")}</div>`;
  const abas = () => `<div class="mot-abas rc-abas vd-abas" role="group" aria-label="Meu dia">${[["dia", "Hoje"], ["treino", "Treino"], ["corpo", "Corpo"], ["vitorias", "Vitórias"]].map(([k, n]) => `<button type="button" data-vaba="${k}" aria-pressed="${aba === k}">${n}</button>`).join("")}</div>`;
  let fora = false;   // aberto direto numa tela de dentro, pela área: o Voltar dela fecha e devolve a pessoa à área
  const inicio = () => { if (quem()) return treino(); if (fora) { fora = false; return $("dlg").close(); } return telaDaAba(); };
  const telaDaAba = () => ({ dia: diaDeHoje, treino, corpo, vitorias }[aba] || diaDeHoje)();
  const ligaAbas = () => cada("[data-vaba]", (b) => { aba = b.dataset.vaba; inicio(); });
  /** O perfil novo com o treino acertado para ele: comida e treino nunca apontam para lados diferentes. */
  const comTreino = (perfil) => { const o = le(); return { perfil, ...(o.plano ? { plano: T.mudaObjetivo(o.plano, o.perfil, perfil) } : {}), ...(o.plano && o.andando ? { andando: { ...o.andando, ex: diaFeito(o).ex } } : {}) }; };   // o treino que está aberto agora termina como começou
  /** Apagar com volta: guarda o de antes e oferece o Desfazer. */
  const tira = (frase, muda, refaz = inicio) => { const antes = JSON.parse(JSON.stringify(leBruto() || {})); muda(); refaz(); toastDesfazer(frase, () => { gravaBruto(antes); metaMudou(); if (naTela()) refaz(); }); };
  const seguro = `Isto fica só neste aparelho. Não vai para a nuvem.`;

  /* ---------- Hoje: o que comer, quanto ainda cabe, a água e o treino ---------- */
  const milhar = (n) => n.toLocaleString("pt-BR");
  /** O dia em números. Quem precisa de um profissional não vê calorias. */
  const numerosDoDia = () => { const o = le(), pratos = semana.hoje(), lista = C.comidoNoDia(o.comeu, pratos, hoje()), m = o.temPerfil ? SA.metaDoDia(o.perfil) : null; return { o, pratos, lista, m, r: C.resumoDoDia(lista, m, o.agua[hoje()] || 0, C.extraDoDia(o.mexeu, hoje(), o.perfil.objetivo)) }; };
  const anel = (pct, dentro, classe = "") => `<span class="dia-anel ${classe}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="fundo" cx="60" cy="60" r="52"/><circle class="cheio${pct ? "" : " zero"}" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${pct} 100"/></svg><span>${dentro}</span></span>`;
  /** Uma comida entra ou sai do dia. `p` = { nome, des, kcal, prot, prato? } */
  const anota = (p, data = hoje()) => { const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`; grava({ comeu: [...le().comeu, { id, data, ...p }] }); return id; };
  const semEssa = (id) => grava({ comeu: le().comeu.filter((x) => x.id !== id) });
  /** O prato da semana foi feito ou desmarcado: a anotação acompanha. */
  const pratoFeito = (s, feito) => { const k = C.chaveDoPrato(s), l = le().comeu.filter((x) => x.prato !== k); grava({ comeu: l }); if (feito) anota({ nome: s.nome, des: s.des, kcal: s.kcal, prot: s.prot, prato: k }, s.data); };
  function diaDeHoje() {
    const { o, pratos, lista, m, r } = numerosDoDia(), chaves = new Set(pratos.filter((s) => s.feito).map(C.chaveDoPrato)), fora = lista.filter((x) => !chaves.has(x.prato)), t = treinoDeHoje(o), sit = C.situacaoDaDieta(r), cabe = C.oQueCabe(r, semana.evitarHoje()), repete = C.ultimoDia(o.comeu, hoje()), whey = r.conta ? semana.ideiaWhey(r.falta) : null;
    const mostraNum = !m || r.conta, kc = (x) => (r.conta && x.kcal ? `${milhar(x.kcal)} kcal${x.prot && r.alvoP ? ` · ${x.prot} g de proteína` : ""}` : "");
    const topo = r.conta ? `<div class="rc-heroi dia-topo">${anel(r.pct, sit.passou ? `<b>+${milhar(sit.passou)}</b><small>kcal além da meta</small>` : `<b>${milhar(r.falta)}</b><small>${r.falta ? "kcal ainda cabem" : "meta do dia completa"}</small>`)}
        <div class="dia-nums">${r.kcal ? `<p class="dia-sit${sit.dentro ? " ok" : ""}" role="status">${sit.dentro ? ico("ok") : ""}${sit.texto}</p>` : ""}${sinal("tre-kcal")}${r.alvoP ? `<button type="button" class="tre-lin" data-pq="tre-prot"><span><b>${r.prot} g</b> de ${r.alvoP} g de proteína</span>${ico("chev")}<span class="dia-barra" aria-hidden="true"><i style="width:${r.pctP}%"></i></span></button>` : ""}</div>
        <button class="btn primary" type="button" id="diaComi">Anotar o que comi</button></div>`
      : m ? "" : `<div class="rc-heroi"><b>Quanto comer hoje?</b><p>Conte peso, altura e idade. O app mostra quanto ainda cabe no dia.</p><button class="btn primary" type="button" id="diaMeta">Calcular minha meta</button></div>`;
    const feitoBt = (on, attr, rot) => `<button type="button" class="vd-ok dia-ok" ${attr} aria-pressed="${on}" aria-label="${esc(rot)}">${ico("ok")}</button>`;
    tela(`<h3>Meu dia</h3>${abas()}${topo}
      <div class="dia-agua"><button type="button" id="diaMenos" aria-label="Tirar um copo"${r.copos ? "" : " disabled"}>−</button><div role="status"><b>${r.copos}${r.alvoC ? ` de ${r.alvoC}` : ""} ${(r.alvoC || r.copos) === 1 ? "copo" : "copos"}</b><small>${r.alvoC ? `de água. Meta: ${f1(m.agua)} litros` : "de água hoje"}</small>${r.alvoC ? `<span class="dia-barra" aria-hidden="true"><i style="width:${Math.min(100, Math.round((r.copos / r.alvoC) * 100))}%"></i></span>` : ""}</div><button type="button" id="diaMais" aria-label="Bebi um copo">+</button>${r.alvoC ? sinal("tre-agua") : m ? "" : `<button type="button" class="pq" id="diaQuanto">Quanto devo beber?</button>`}</div>
      ${lista.length ? `<button class="vd-ajuste" type="button" id="diaPosta"><span><b>Postar o meu dia</b><small>Com a sua foto, pronta para o Instagram</small></span>${ico("chev")}</button>` : ""}
      ${o.temPerfil ? linhaDoPlano(o) : ""}
      ${r.conta && pratos.length ? `<button class="vd-ajuste" type="button" id="diaAgora"><span><b>O que dá para cozinhar agora?</b></span>${ico("chev")}</button>` : `<div class="dia-rap"><button type="button" id="diaAgora">${icone("comida")}<b>O que dá para cozinhar?</b></button>${r.conta ? `<button type="button" id="diaSemana">${icone("📅")}<b>Montar a comida da semana</b></button>` : `<button type="button" id="diaComi"><i class="emo" aria-hidden="true">🍽️</i><b>Anotar o que comi</b></button>`}</div>`}
      ${pratos.length || fora.length ? "<h4>Comida de hoje</h4>" : ""}
      ${pratos.length ? `<ul class="rc-pratos">${pratos.map((s) => `<li class="rc-prato${s.feito ? " feito" : ""}"><button type="button" class="rc-abre" data-dprato="${s.i}"><i class="emo" aria-hidden="true">${s.des}</i><span class="rc-tx"><small>${esc(s.refNome)}${r.conta ? ` · ${milhar(s.kcal)} kcal` : ` · ${s.min} min`}</small><b>${esc(s.nome)}</b></span></button>${feitoBt(s.feito, `data-dfeito="${s.i}"`, `${s.feito ? "Desmarcar" : "Já comi"}: ${s.nome}`)}</li>`).join("")}</ul>` : ""}
      ${fora.length ? `<ul class="rc-pratos">${fora.map((x) => `<li class="rc-prato"><span class="rc-abre"><i class="emo" aria-hidden="true">${esc(x.des)}</i><span class="rc-tx"><b>${esc(x.nome)}</b>${kc(x) ? `<small>${kc(x)}</small>` : ""}</span></span>${x.id ? `<button type="button" class="rc-troca" data-dtira="${esc(x.id)}" aria-label="Tirar ${esc(x.nome)}">Tirar</button>` : ""}</li>`).join("")}</ul>` : ""}
      ${repete.length && !fora.length ? `<button class="vd-ajuste" type="button" id="diaRepete"><span><b>Repetir ${repete[0].data === ontem() ? "ontem" : ddmm(repete[0].data)}</b><small>${esc(repete.map((x) => x.nome).join(", ").slice(0, 60))}</small></span>${ico("mais")}</button>` : ""}
      ${pratos.length || r.conta ? "" : `<button class="vd-ajuste" type="button" id="diaSemana"><span><b>Não sabe o que comer?</b><small>O app monta a semana e a compra</small></span>${ico("chev")}</button>`}
      ${cabe.length ? `<details class="vd-hist" id="diaIdeias"><summary>Ideias do que ainda cabe</summary><div class="rc-chips">${whey ? `<button type="button" class="rc-chip" id="diaWhey"><i class="emo" aria-hidden="true">${whey.des}</i>${esc(whey.nome)}</button>` : ""}${cabe.map((c) => `<button type="button" class="rc-chip" data-dcomida="${c.id}"><i class="emo" aria-hidden="true">${c.des}</i>${esc(c.nome)}</button>`).join("")}</div></details>` : ""}
      ${r.conta ? semanaHtml(o) : ""}
      ${SA.usaSupl(o.perfil, "creatina") ? `<div class="dia-agua dia-crea"><div><b>Creatina</b><small>3 a 5 g, todo dia</small></div>${feitoBt(o.tomou.includes(hoje()), `id="diaCrea"`, "Tomei a creatina hoje")}</div>` : ""}
      <button class="vd-ajuste" type="button" id="diaTreino"><span><b>${esc(t.nome)}</b><small>${o.plano ? "Treino · " : ""}${esc(t.dica)}</small></span>${ico(t.feito ? "ok" : "chev")}</button>
      ${r.conta ? `${mexeuHoje(o).map((x) => `<div class="rc-prato dia-mx"><span class="rc-abre"><i class="emo" aria-hidden="true">${esc(x.des)}</i><span class="rc-tx"><b>${esc(x.nome)}</b><small>${x.min} min</small></span></span><button type="button" class="rc-troca" data-mxtira="${esc(x.id)}" aria-label="Tirar ${esc(x.nome)}">Tirar</button></div>`).join("")}<button class="vd-ajuste" type="button" id="diaMexi"><span><b>Me mexi além do treino</b><small>Caminhada, futebol, faxina</small></span>${ico("mais")}</button>` : ""}
      ${mostraNum ? `<p class="hint">É uma estimativa. Não substitui nutricionista.</p>` : `<p class="hint">Aqui o app não conta calorias: siga o seu médico ou nutricionista.</p>`}`);
    ligaAbas();
    const volta = () => { aba = "dia"; inicio(); }, copo = (n) => { grava({ agua: { ...le().agua, [hoje()]: Math.min(C.MAX_COPOS, Math.max(0, (le().agua[hoje()] || 0) + n)) } }); fica(diaDeHoje); $(n > 0 ? "diaMais" : $("diaMenos").disabled ? "diaMais" : "diaMenos").focus({ preventScroll: true }); };
    if ($("diaMexi")) $("diaMexi").onclick = () => mexi();
    cada("[data-mxtira]", (b) => tira("Tirado do dia.", () => grava({ mexeu: le().mexeu.filter((x) => x.id !== b.dataset.mxtira) }), () => fica(diaDeHoje)));
    if ($("diaPosta")) $("diaPosta").onclick = () => postar({ rotulo: "Alimentação", emoji: "🥗", estilo: "app", lista: [...new Set(lista.map((x) => x.nome))], titulo: sit?.id === "completa" ? "Comi bem o dia inteiro" : "O que eu comi hoje", frase: "Cuidando do que eu como.", numeros: [[String(lista.length), lista.length === 1 ? "refeição" : "refeições"], ...(r.copos ? [[String(r.copos), r.copos === 1 ? "copo de água" : "copos de água"]] : []), ...(t.feito ? [["1", "treino"]] : [])] }, volta);
    if ($("diaQuanto")) $("diaQuanto").onclick = () => perguntas(volta);
    if ($("diaMeta")) $("diaMeta").onclick = () => perguntas(volta);
    if ($("diaSemana")) $("diaSemana").onclick = () => (r.conta ? semana.montaPelaMeta() : semana.abrir());
    $("diaAgora").onclick = () => semana.agora();
    if ($("diaPlano")) $("diaPlano").onclick = () => meuPlano();
    if ($("diaRepete")) $("diaRepete").onclick = () => tira("Repetido no seu dia.", () => repete.forEach(({ id, data, ...x }) => anota(x)));
    if ($("diaWhey")) $("diaWhey").onclick = () => abreReceita(whey.id, volta);
    if ($("diaCrea")) $("diaCrea").onclick = () => { const t = le().tomou; vibra(); grava({ tomou: t.includes(hoje()) ? t.filter((d) => d !== hoje()) : [...t, hoje()] }); fica(diaDeHoje); $("diaCrea").focus({ preventScroll: true }); };
    $("diaComi").onclick = () => comi(); $("diaMais").onclick = () => { vibra(); copo(1); }; $("diaMenos").onclick = () => copo(-1); $("diaTreino").onclick = () => { aba = "treino"; inicio(); };
    cada("[data-dprato]", (b) => semana.abrirPrato(Number(b.dataset.dprato), volta));
    cada("[data-dfeito]", (b) => { vibra(); semana.marca(Number(b.dataset.dfeito)); fica(diaDeHoje); $("dlgBody").querySelector(`[data-dfeito="${b.dataset.dfeito}"]`)?.focus({ preventScroll: true }); });
    cada("[data-dtira]", (b) => { const y = $("dlg").scrollTop; tira("Tirado do dia.", () => semEssa(b.dataset.dtira)); $("dlg").scrollTop = y; });
    cada("[data-dcomida]", (b) => { const c = C.COMIDAS.find((x) => x.id === b.dataset.dcomida); tira(`${c.nome} no seu dia.`, () => anota({ nome: c.nome, des: c.des, kcal: c.kcal, prot: c.prot }), () => fica(diaDeHoje)); });
  }
  const ontem = () => { const d = new Date(hoje() + "T12:00:00"); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  /* ---------- Meu plano: o peso que a pessoa quer, com a comida e o treino juntos ---------- */
  function linhaDoPlano(o) {
    const c = PL.caminho(o.perfil, hoje()), pesar = PL.horaDePesar(o.medidas, hoje()), rv = PL.revisao(o.perfil, o.medidas, hoje());
    const dica = pesar ? "Hora de se pesar" : rv && rv.tipo !== "bom" ? "Tem uma sugestão para você" : c ? (c.chegou ? "Você chegou lá" : `Faltam ${f1(c.falta)} kg`) : "Comida e treino no mesmo lugar";
    return `<button class="vd-ajuste dia-plano" type="button" id="diaPlano"><span><b>${c ? `Minha meta de peso: ${f1(c.alvo)} kg` : "Minha meta de peso"}</b><small>${dica}</small></span>${ico("chev")}</button>`;
  }
  function meuPlano() {
    const o = le(), p = o.perfil, m = SA.metaDoDia(p), c = PL.caminho(p, hoje()), pesar = PL.horaDePesar(o.medidas, hoje()), rv = pesar && !c?.chegou ? null : PL.revisao(p, o.medidas, hoje()), l = PL.limitesDoAlvo(p), av = SA.avisoDeSaude(p), prox = dados().slots.filter((s) => s.data >= hoje());
    const variar = o.plano && !o.andando && PL.diasDesde(o.plano.desde, hoje()) >= 28, bt = (id, b, s, i = "chev") => `<button class="vd-ajuste" type="button" id="${id}"><span><b>${esc(b)}</b><small>${esc(s)}</small></span>${ico(i)}</button>`;
    tela(`<h3>Minha meta de peso</h3>
      ${c ? `<div class="rc-heroi"><small>De ${f1(c.de)} para ${f1(c.alvo)} kg</small><b class="rc-num">${c.chegou ? "Você chegou!" : `Faltam ${f1(c.falta)} kg`}</b><span class="dia-barra" role="img" aria-label="${c.pct}% do caminho"><i style="width:${c.pct}%"></i></span>${c.data && rv?.tipo !== "parado" ? `<p>Sem pressa: por volta de ${ddmm(c.data)}${c.data.slice(0, 4) !== hoje().slice(0, 4) ? `/${c.data.slice(0, 4)}` : ""}</p>` : ""}<div class="tre-par">${sinal("tre-plano", { muda: false })}<button class="link" type="button" id="plAlvo">Mudar o peso que eu quero</button></div></div>`
        : l ? `<div class="rc-heroi"><b>Com quanto quer ficar?</b><p>Diga o peso, e a comida e o treino vão na mesma direção.</p><button class="btn primary" type="button" id="plAlvo">Escolher o peso</button></div>` : av ? `<p class="rc-nota">${esc(av)}</p>` : ""}
      ${pesar ? `<div class="rc-acaba"><span><b>Peso da semana</b><small>Sempre no mesmo dia, de manhã</small></span><button type="button" class="btn sm" id="plPesa">Anotar</button></div>` : ""}
      ${rv ? `<div class="rc-acaba pl-rev"><span><b>${rv.tipo === "bom" ? "Tudo certo" : rv.tipo === "chegou" ? "Meta batida" : "Ajuste da semana"}</b><small>${esc(rv.texto)}</small></span>${rv.mais ? `<button type="button" class="btn sm" id="plAjusta">${rv.mais > 0 ? "Comer" : "Tirar"} ${Math.abs(rv.mais)} kcal${rv.mais > 0 ? " a mais" : ""}</button>` : rv.tipo === "chegou" ? `<button type="button" class="btn sm" id="plManter">Manter</button>` : ""}</div>` : ""}
      ${m?.kcal ? `<div class="tre-par"><h4>Comida</h4>${sinal("tre-kcal", { arg: "plano" })}</div>` : "<h4>Comida</h4>"}${m?.kcal ? `<p class="rc-info"><b>${milhar(m.kcal)} kcal</b>${m.prot ? ` e <b>${m.prot} g</b> de proteína por dia` : " por dia"}</p>` : ""}
      ${prox.length ? bt("plVer", "Ver a comida da semana", `${prox.length} ${prox.length === 1 ? "prato" : "pratos"} pela frente`) : ""}${m?.kcal ? bt("plSemana", prox.length ? "Trocar a semana inteira" : "Montar a comida da semana", prox.length ? "Pratos diferentes, mesma meta" : "Na medida da sua meta, em um toque") : prox.length ? "" : bt("plVer", "Montar a comida da semana", "O app monta a semana e a compra")}
      ${semana.usaWhey() ? bt("plWhey", "Receitas com whey", "Vitamina, panqueca, mingau e mais") : ""}
      <h4>Treino</h4>${o.plano ? bt("plTreino", `${o.plano.dias.length} ${o.plano.dias.length === 1 ? "treino" : "treinos"} por semana`, p.local === "casa" ? "Em casa" : "Na academia") : bt("plTreino", "Montar meu treino", "Em casa ou na academia")}${variar ? bt("plVaria", "Variar os exercícios", "Mesmos dias, movimentos novos") : ""}
      <p class="hint">É uma estimativa. Não substitui nutricionista, médico ou professor.</p>`, () => { aba = "dia"; inicio(); });
    if ($("plAlvo")) $("plAlvo").onclick = () => escolheAlvo(); if ($("plPesa")) $("plPesa").onclick = () => medir(meuPlano);
    if ($("plAjusta")) $("plAjusta").onclick = () => tira("Meta ajustada.", () => { const y = le().perfil; grava({ perfil: { ...y, ajuste: y.ajuste + rv.mais, ajusteEm: hoje() } }); }, meuPlano);
    if ($("plManter")) $("plManter").onclick = () => tira("Agora a meta é manter.", () => grava(comTreino({ ...le().perfil, objetivo: "manter", alvo: 0, alvoDe: 0, ajuste: 0, ajusteEm: "" })), meuPlano);
    if ($("plVer")) $("plVer").onclick = () => semana.abrir(); if ($("plSemana")) $("plSemana").onclick = () => semana.montaPelaMeta(); if ($("plWhey")) $("plWhey").onclick = () => semana.comWhey();
    $("plTreino").onclick = () => { if (le().plano) { aba = "treino"; inicio(); } else perguntas(); };
    if ($("plVaria")) $("plVaria").onclick = () => tira("Exercícios novos no treino.", () => { const y = le(); grava({ plano: { ...T.montaTreino(y.perfil, y.plano), desde: hoje() } }); }, meuPlano);
  }
  function escolheAlvo(volta = meuPlano) {
    const p = le().perfil, [a, b] = PL.limitesDoAlvo(p);
    tela(`<h3>Com quanto quer ficar?</h3><p class="rc-info">Hoje você pesa ${f1(p.peso)} kg.</p><form id="alForm" class="vd-form" autocomplete="off"><label class="f">Peso que eu quero<span class="vd-un"><input class="in" id="alPeso" inputmode="decimal" value="${p.alvo ? f1(p.alvo) : ""}" aria-describedby="alD"><i>kg</i></span><small id="alD">De ${f1(a)} a ${f1(b)} kg, para a sua altura</small></label><div class="rc-pe"><button class="btn primary" type="submit">Usar este peso</button></div></form>${p.alvo ? `<button class="btn vd-apaga" type="button" id="alTira">Tirar o peso desejado</button>` : ""}`, volta);
    $("alForm").addEventListener("submit", (ev) => { ev.preventDefault(); const v = SA.limpaMedida({ peso: $("alPeso").value }).peso; if (!v || v < a || v > b) { $("alPeso").focus(); return toast(`Escolha de ${f1(a)} a ${f1(b)} kg.`); } if (Math.abs(v - p.peso) < 0.5) return toast("Você já está nesse peso."); const novo = PL.comAlvo(p, v); tira(novo.objetivo === p.objetivo ? "Plano ajustado." : `Plano ajustado. Agora a meta é ${novo.objetivo === "ganhar" ? "ganhar músculo" : "perder gordura"}.`, () => grava(comTreino(novo)), volta); });
    if ($("alTira")) $("alTira").onclick = () => tira("Peso desejado tirado.", () => grava({ perfil: { ...le().perfil, alvo: 0, alvoDe: 0, ajuste: 0, ajusteEm: "" } }), volta);
  }
  const mexeuHoje = (o) => o.mexeu.filter((x) => x.data === hoje());
  /** O que gastou além do dia comum. O treino da semana já está na meta, então não entra aqui de novo. */
  function mexi(id = "", min = 30) {
    const p = le().perfil, a = C.ATIVIDADES.find((x) => x.id === id), kcal = a ? C.kcalDaAtividade(a.met, min, p.peso) : 0, metade = p.objetivo === "perder";
    tela(`<h3>O que você fez?</h3><p class="rc-info">O treino da semana já está na conta.</p><div class="dia-grade">${C.ATIVIDADES.map((x) => `<button type="button" data-mx="${x.id}" aria-pressed="${x.id === id}"${x.id === id ? ` class="tem"` : ""}><i class="emo" aria-hidden="true">${x.des}</i><b>${x.nome}</b></button>`).join("")}</div>
      ${a ? `<h4>Por quanto tempo?</h4><div class="rc-chips">${[15, 30, 45, 60, 90, 120].map((n) => chip("data-mxmin", n, n < 60 ? `${n} min` : n === 90 ? "1h30" : `${n / 60} h`, n === min)).join("")}</div><p class="rc-info" role="status">Gastou uns <b>${milhar(kcal)} kcal</b>.${metade ? " Metade volta para o prato, porque você quer perder gordura." : ""}</p><div class="rc-pe"><button class="btn primary" type="button" id="mxOk">Pôr no meu dia</button></div>` : ""}`, () => { aba = "dia"; inicio(); });
    cada("[data-mx]", (b) => { fica(() => mexi(b.dataset.mx, min)); $("mxOk")?.scrollIntoView({ block: "nearest" }); }); cada("[data-mxmin]", (b) => fica(() => mexi(id, Number(b.dataset.mxmin))));
    if ($("mxOk")) $("mxOk").onclick = () => { aba = "dia"; tira(`${a.nome} no seu dia.`, () => grava({ mexeu: [...le().mexeu, { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`, data: hoje(), nome: a.nome, des: a.des, min, kcal }] })); };
  }
  /* ---------- "Entender e mudar": por que cada número existe, até quando vale e como mudar (js/porque.js). Só contas que o app já faz. ---------- */
  const NOTA = "É uma estimativa. Não substitui nutricionista, médico ou professor.";
  /** A mudança abre a tela que já existe e volta para onde a pessoa estava: o Meu plano, a aba, ou a área, se nada estava aberto. */
  const muda = (nome, fn, de = "") => { const a = aba, volta = de === "plano" ? meuPlano : () => { aba = a; inicio(); }; return { nome, fn: () => { if (!$("dlg").open) { fora = true; pessoa = ""; } fn(volta); } }; };
  const dataCheia = (iso) => `${ddmm(iso)}/${iso.slice(0, 4)}`, mudaMeta = (p, de) => [...(SA.limitesDaMeta(p) ? [muda("Mudar a meta", suaMeta, de)] : []), muda("Mudar meus dados", (v) => perguntas(v), de)];
  const ateDaMeta = (p, c = PL.caminho(p, hoje()), fixa = p.kcalSua) => (fixa ? "Vale todo dia, até você mudar." : c?.data ? `Vale todo dia, até você chegar aos ${f1(c.alvo)} kg, por volta de ${dataCheia(c.data)}. Quando você anota o peso, a conta é refeita.` : "Vale todo dia. Quando você anota o peso, a conta é refeita.");
  ensina("tre-kcal", (de) => {
    const { o, m, r } = numerosDoDia(), p = o.perfil, x = m && SA.partesDaMeta(p); if (!x) return null;
    const mais = de ? 0 : r.extra, sobe = x.objetivo > 0, segue = x.objetivo && sobe === (m.objetivo === "ganhar"),
      rumo = segue ? (sobe ? "um pouco mais, para ganhar músculo" : "um pouco menos, para perder gordura") : "", parte = p.kcalSua ? "A sua escolha" : segue ? (sobe ? "Para ganhar músculo" : "Para perder gordura") : m.objetivo === "perder" ? "Para não comer pouco demais" : "Ajuste da semana";
    return { titulo: mais ? "Quanto comer hoje" : "Quanto comer por dia", valor: `${milhar(x.kcal + mais)} kcal`, por: p.kcalSua ? "É o número que você escolheu. Comer perto dele leva ao seu objetivo." : `É o que o seu corpo gasta em um dia${rumo ? `, ${rumo}` : m.objetivo === "manter" ? ". Assim o peso fica onde está" : ", com o ajuste que é seguro para você"}.`,
      conta: [["Só para viver, parado", milhar(x.viver)], ["Seu dia e o treino", `+ ${milhar(x.mexer)}`], ...(x.objetivo ? [[parte, `${x.objetivo > 0 ? "+" : "−"} ${milhar(Math.abs(x.objetivo))}`]] : []), ...(mais ? [["O que você se mexeu hoje", `+ ${milhar(mais)}`]] : []), [mais ? "Hoje" : "Por dia", `${milhar(x.kcal + mais)} kcal`]],
      base: x.exame ? "Da fórmula de Katch-McArdle, que usa a gordura do corpo." : "Da fórmula de Mifflin-St Jeor, uma das mais certeiras para adultos. Na maioria das pessoas ela erra menos de 10%; em algumas, mais. Por isso o app corrige pelo seu peso.",
      ate: mais ? `Só hoje. Amanhã volta para ${milhar(x.kcal)} kcal.` : ateDaMeta(p), mudar: mudaMeta(p, de), nota: `${NOTA} ${x.exame ? "Conta feita com a gordura do seu exame." : "Com a bioimpedância a conta fica mais certa."}` };
  });
  ensina("tre-prot", (de) => {
    const p = le().perfil, m = SA.metaDoDia(p); if (!m?.kcal || !m.prot) return null;
    return { titulo: "Proteína por dia", valor: `${m.prot} g`, por: `Ela constrói e protege o músculo. ${p.protSua ? "Este é o número que você escolheu:" : "Para o seu objetivo e o seu treino, são"} uns ${f1(Math.round((m.prot / p.peso) * 10) / 10)} g para cada quilo seu.`, base: p.protSua ? "" : "Da Sociedade Internacional de Nutrição Esportiva (2017): de 1,4 a 2 g por quilo para a maioria de quem treina. Para quem treina pouco, tem 60 anos ou mais ou está bem acima do peso, o app usa menos.", ate: ateDaMeta(p, undefined, p.protSua), mudar: mudaMeta(p, de), nota: NOTA };
  });
  ensina("tre-agua", (de) => {
    const p = le().perfil, m = SA.metaDoDia(p); if (!m?.agua) return null; const n = Math.ceil(Math.round((m.agua / C.COPO) * 100) / 100);
    return { titulo: "Água por dia", valor: `${n} copos`, por: `${m.agua < 3.5 ? "São 35 ml para cada quilo seu" : "É o máximo que o app sugere"}: ${f1(m.agua)} litros, em copos de 250 ml.`, base: `É uma regra prática, não uma lei. A autoridade europeia de alimentos indica perto de ${p.sexo === "m" ? "2 litros" : "1,6 litro"} em bebidas; no calor e no treino, o corpo pede mais.`, ate: "Vale por hoje. Amanhã a contagem começa do zero.", mudar: [muda("Anotar meu peso", medir, de)], nota: NOTA };
  });
  ensina("tre-plano", () => {
    const p = le().perfil, c = PL.caminho(p, hoje()); if (!c) return null; const v = c.desce ? "perder" : "ganhar";
    return { titulo: "O peso que eu quero", valor: `${f1(c.alvo)} kg`, por: c.chegou ? "Você escolheu este peso e chegou lá." : `Você escolheu este peso. ${c.ritmo >= 0.05 ? `Com a sua meta de comida, dá para ${v} uns ${f1(c.ritmo < 0.1 ? c.ritmo : Math.round(c.ritmo * 10) / 10)} kg por semana. ` : ""}${c.desce ? "Devagar, o músculo fica." : "Devagar, vem mais músculo e menos gordura."}`,
      conta: c.chegou ? null : [["Seu peso agora", `${f1(p.peso)} kg`], [`Falta ${v}`, `${c.desce ? "−" : "+"} ${f1(c.falta)} kg`], ["O peso que eu quero", `${f1(c.alvo)} kg`]],
      ate: c.chegou ? "Agora é manter." : c.data ? `Por volta de ${dataCheia(c.data)}. A data muda quando você anota o peso.` : "Ainda sem data certa. Anote o peso toda semana.", mudar: [muda("Mudar o peso que eu quero", escolheAlvo, "plano"), muda("Anotar meu peso", medir, "plano")], nota: NOTA };
  });
  ensina("tre-medidas", () => ({ titulo: "Peso e bioimpedância", por: "O peso novo refaz a sua meta. A bioimpedância é o exame que separa gordura e músculo: muitas academias e farmácias fazem.", ate: "Peso, uma vez por semana. Bioimpedância, a cada 3 meses já basta.", mudar: [muda("Anotar peso ou bioimpedância", medir)], nota: seguro }));
  /** Por que esta quantidade: as mesmas respostas que T.volume usa. */
  const leveNele = (p) => p.nivel === "novo" || Boolean(SA.precisaDeProfissional(p)) || p.idade >= 60;
  const porVolume = (p) => { const v = T.volume(p); return `${series(v.series)} de ${v.min} a ${v.max} vezes ${leveNele(p) ? "é um começo leve, para o corpo se acostumar" : p.objetivo === "ganhar" ? "é o que faz o músculo crescer" : "dá força e fôlego"}`; };
  const NO_LUGAR = { casa: "em casa", academia: "na academia" };
  /** Montou de novo sem mudar de lugar: o prazo que a pessoa escolheu continua. */
  const mesmoPrazo = (o, p) => (o.plano?.ate >= hoje() && o.perfil.local === p.local ? { ate: o.plano.ate, depois: o.plano.depois || "" } : {});
  const ateDoTreino = (o) => { const v = T.validade(o.plano, o.perfil, hoje()); return !v ? "Sem data: troque quando quiser." : v.meu ? `Até ${dataCheia(v.fim)}, como você escolheu.${v.depois ? ` Depois, ${NO_LUGAR[v.depois]}.` : ""}` : v.venceu ? `Você já fez ${v.meses} meses com este. É hora de trocar.` : `Até ${dataCheia(v.fim)}: ${v.meses} meses. Depois o app sugere um treino novo.`; };
  ensina("tre-semana", () => {
    const o = le(), l = o.plano?.dias; if (!l) return null; const n = l.length, todo = l.every((d) => d.foco === "Corpo todo");
    return { titulo: nomeDela() ? `O treino de ${nomeDela()}` : "O seu treino", valor: `${n} ${n === 1 ? "dia" : "dias"} por semana`, por: `${todo && n > 1 ? "Cada dia trabalha o corpo todo. " : ""}${T.porDosDias(n)} ${porVolume(o.perfil)}.${SA.precisaDeProfissional(o.perfil) && o.perfil.dias > n ? ` Você pediu ${o.perfil.dias} dias; no seu caso, o app começa com ${n}.` : ""}`, base: `A Organização Mundial da Saúde pede força em 2 dias ou mais por semana.${n < 2 ? " Com mais um dia, você chega lá." : ""} O Colégio Americano de Medicina do Esporte indica de 8 a 12 vezes para quem começa.${T.volume(o.perfil).max > 12 ? " Aqui vão algumas a mais, com carga mais leve." : ""}`, ate: ateDoTreino(o),
      mudar: [...(n < 7 ? [muda("Treinar mais um dia", maisDia)] : []), muda("Mudar até quando vale", prazo), muda("Mudar os dias, o tempo ou o lugar", (v) => { rasc = { ...le().perfil }; ajustar(v); }), muda("Mudar outra coisa no treino", mudar)], nota: "Este treino saiu das suas respostas. Não substitui um professor." };
  });
  ensina("tre-dia", (i) => {
    const o = le(), d = o.plano?.dias[i]; if (!d) return null; const min = T.minutosDo(d, o.plano.descanso), n = d.ex.length, gs = [...new Set(d.ex.map((x) => T.NOME_GRUPO[T.exercicio(x.id).g].toLowerCase()))];
    return { titulo: d.foco, valor: `${min} minutos`, por: `${o.perfil.tempo ? `Você pediu treinos de até ${o.perfil.tempo} minutos. ` : ""}Trabalha ${gs.length > 1 ? `${gs.slice(0, -1).join(", ")} e ${gs[gs.length - 1]}` : gs[0]}.`, conta: [["Aquecer", "5 min"], [`${n} ${n === 1 ? "exercício" : "exercícios"}, com o descanso`, `${min - 5} min`], ["Total", `${min} min`]], base: `Conta do app: 40 segundos em cada série e ${o.plano.descanso} de descanso. Se você descansa mais, demora mais.`, ate: ateDoTreino(o),
      mudar: [{ nome: "Mudar o tempo, os dias ou o lugar", fn: () => { rasc = { ...le().perfil }; ajustar(() => dia(Number(i), diaVolta)); } }] };
  });
  /** O exercício: `arg` = "dia:posição". A carga e o conselho vêm de T.proxima, os mesmos da tela do treino. */
  let exVolta = null, diaVolta;
  ensina("tre-ex", (arg) => {
    const [i, j] = arg.split(":").map(Number), o = le(), p = o.perfil, no = treinando && o.andando?.i === i, d = no ? diaFeito(o) : o.plano?.dias[i], x = d?.ex[j]; if (!x) return null;
    const e = T.exercicio(x.id), v = T.proxima(o.feitos, x, p, hoje()), dor = SA.DORES.filter(([k]) => p.dores.includes(k) && !e.dor.includes(k)).map((y) => y[1].toLowerCase()), volta = exVolta || inicio;
    return { titulo: e.nome, valor: v.carga ? `${f1(v.carga)} kg` : alvoTxt(x), por: `${{ folego: "Trabalha o coração e o fôlego" }[e.g] || `Trabalha ${T.NOME_GRUPO[e.g].toLowerCase()}`}. ${dor.length ? `Não força o que dói: ${dor.join(" e ")}. ` : ""}${v.carga && !T.ultimaVez(o.feitos, x.id) ? "A carga é uma sugestão, pelo seu peso e experiência. " : ""}${v.nota}`.trim(),
      base: v.carga ? (T.ultimaVez(o.feitos, x.id) ? "Do que você marcou da última vez neste exercício." : "É uma estimativa do app, leve de propósito. O que vale é o que você sente: se ficou pesado, baixe.") : "",
      ate: e.conta === "m" ? `Até conseguir ${x.max} minutos. Aí o app sugere um pouco mais.` : `Até fazer ${x.max}${e.conta === "s" ? " segundos" : " vezes"} em todas as séries. Aí o app sugere ${v.carga ? "mais peso" : "um pouco mais"}.`,
      mudar: [{ nome: "Trocar por outro exercício", fn: () => { soHoje = true; escolhe(i, j, volta, no); } }, ...(no && x.series < 8 ? [{ nome: "Fazer mais uma série", fn: () => { const y = le(), ex = [...diaFeito(y).ex]; ex[j] = { ...x, series: x.series + 1 }; grava({ andando: { ...y.andando, ex } }); volta(); } }] : [])], nota: "Dor forte, tontura ou falta de ar? Pare." };
  });
  ensina("tre-vit", () => {
    const r = situacao(), dom = new Date(r.semana + "T12:00:00"); dom.setDate(dom.getDate() + 6); if (!r.itens.length) return null;
    return { titulo: "A sua semana", valor: `${r.itens.filter((x) => x.ok).length} de ${r.itens.length}`, por: "São as metas que você escolheu. Cumprindo todas, o app sugere uma receita especial.", ate: `Até domingo, ${String(dom.getDate()).padStart(2, "0")}/${String(dom.getMonth() + 1).padStart(2, "0")}. Na segunda, a contagem começa de novo.`,
      mudar: [{ nome: "Escolher outras metas", fn: () => { if (!$("vdMetas")) { aba = "vitorias"; vitorias(); } $("vdMetas").scrollIntoView({ block: "start" }); $("dlgBody").querySelector("[data-vmeta]")?.focus({ preventScroll: true }); } }] };
  });
  ensina("tre-dados", () => ({ titulo: "Por que perguntamos", por: "O sexo, a idade, o peso e a altura dizem quanto o corpo gasta por dia e com quanto peso começar o treino.", ate: "A idade e a altura, uma vez só. O peso, sempre que mudar.", nota: seguro }));
  function treinoDeHoje(o) {
    const p = o.plano; if (!p) return { nome: "Montar meu treino", dica: "Em casa ou na academia" };
    if (o.andando) return { nome: p.dias[o.andando.i].foco, dica: diaDe(o.andando.ult || o.andando.ini) !== hoje() ? "Você parou no meio: toque para continuar" : "Em andamento: toque para continuar" };
    const vl = T.validade(p, o.perfil, hoje()); if (vl?.meu && vl.venceu) return { nome: vl.depois ? `Agora é ${NO_LUGAR[vl.depois]}` : "Hora de um treino novo", dica: "Toque para montar" };
    const f = o.feitos.find((x) => x.data === hoje()); if (f) return { nome: "Treino feito", dica: f.nome, feito: true };
    const v = T.treinoMarcado(p, o.feitos, hoje()), d = p.dias[v.i]; return !v.falta ? { nome: d.foco, dica: `Hoje · uns ${T.minutosDo(d, p.descanso)} min` } : { nome: "Hoje é descanso", dica: `O próximo: ${d.foco}` };
  }
  /** Sete barras: a linha é a meta. Só aparece com dois dias ou mais anotados. */
  function semanaHtml(o) {
    const m = SA.metaDoDia(o.perfil), s = C.semanaDaDieta(o.comeu, hoje(), (d) => m.kcal + C.extraDoDia(o.mexeu, d, o.perfil.objetivo)); if (s.n < 2) return "";
    return `<h4>Os últimos 7 dias</h4><div class="dia-sem"><p><b>${s.dentro} de ${s.n}</b> ${s.n === 1 ? "dia" : "dias"} dentro da dieta</p><div class="dia-barras" aria-hidden="true">${s.dias.map((d) => `<span class="${d.estado}${d.data === hoje() ? " hj" : ""}"><i><em style="height:${Math.round(d.pct / 1.3)}%"></em></i><small>${DIAS[new Date(d.data + "T12:00:00").getDay()]}</small></span>`).join("")}</div><small>A linha é a sua meta. Dia sem anotação não conta.</small></div>`;
  }
  /** Um toque anota uma porção. O que não está na lista entra pelo nome. */
  /** Pode comer? A foto da tabela do rótulo vira números, a pessoa confere, e o app diz se cabe hoje. */
  function rotulo(volta = null) {
    let r = null, q = 1, nome = ""; const { r: d } = numerosDoDia(), falta = d.conta ? d.falta : null, sai = volta || (() => { aba = "dia"; inicio(); });
    const campos = [["porcao", "Porção", "g", 1000], ["kcal", "Calorias", "kcal", 1200], ["prot", "Proteína", "g", 150], ["acucar", "Açúcar adicionado", "g", 200], ["sat", "Gordura saturada", "g", 100], ["sodio", "Sódio", "mg", 9000]];
    const pede = (aviso = "") => {
      const v = r || {}; tela(`<h3>Ler o rótulo</h3>${r ? "" : `<p class="rc-info">Tire uma foto da tabela que fica atrás da embalagem.</p>`}<button class="btn${r ? "" : " primary"}" type="button" id="roFoto">${ico("camera")}${r ? "Tirar outra foto" : "Tirar foto"}</button>${aviso ? `<p class="dia-sit">${aviso}</p>` : ""}
        <h4>${r ? "Confira com a embalagem" : "Ou digite"}</h4><form id="roForm" class="vd-form" autocomplete="off"><div class="ro-campos">${campos.map(([k, n, un]) => `<label class="f">${n}<span class="vd-un"><input class="in" id="ro_${k}" inputmode="decimal" value="${v[k] || v[k] === 0 && !["porcao", "kcal"].includes(k) && r ? f1(v[k]) : ""}"><i>${k === "porcao" && v.liquido ? "ml" : un}</i></span></label>`).join("")}</div><p class="hint">Use a coluna da porção. A foto é lida no seu aparelho e não é guardada.</p><div class="rc-pe"><button class="btn primary" type="submit">Posso comer?</button></div></form>`, sai);
      $("roFoto").onclick = () => { const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.onchange = async () => { if (!f.files?.[0]) return; toast("Lendo a foto…"); try { const l = leRotulo(await lerFoto(f.files[0])); if (!$("roForm")) return; if (!l.kcal && !l.prot && !l.carb) return toast("Não consegui ler. Chegue mais perto da tabela ou digite."); r = l; pede(!l.kcal ? "Não achei as calorias. Digite." : contaBate(l) ? "" : "Algum número não parece certo. Confira bem."); } catch { toast("Não consegui ler a foto agora. Digite os números."); } }; f.click(); };
      $("roForm").addEventListener("submit", (ev) => { ev.preventDefault(); const n = { ...(r || { carb: 0, gord: 0, liquido: false }) }; for (const [k, , , max] of campos) { const t = $(`ro_${k}`).value.trim().replace(",", "."), x = Number(t); if (t && !(x >= 0 && x <= max)) { $(`ro_${k}`).focus(); return toast("Confira este número."); } n[k] = t ? x : ["acucar", "sat", "sodio"].includes(k) ? null : 0; } if (!n.kcal) { $("ro_kcal").focus(); return toast("Digite as calorias da porção."); } r = n; q = 1; mostra(); });
    };
    const mostra = () => {
      const x = cabeHojeORotulo(r, q, falta), num = (v) => String(v).replace(".", ",");
      tela(`<h3>Posso comer?</h3><div class="rc-heroi ro-${x.nivel}"><b>${x.titulo}</b><p>${x.frase}</p></div>
        <h4>Quantas porções${r.porcao ? ` de ${num(r.porcao)} ${r.liquido ? "ml" : "g"}` : ""}?</h4><div class="rc-chips">${[[0.5, "Meia"], [1, "1"], [2, "2"], [3, "3"]].map(([k, n]) => chip("data-roq", k, n, q === k)).join("")}</div>
        <p class="rc-info"><b>${milhar(x.kcal)} kcal</b> e <b>${x.prot} g</b> de proteína.${r.porcao ? "" : " Sem o tamanho da porção, não dá para dizer se é alto em açúcar ou sódio."}</p>
        <form id="roComi" class="vd-form" autocomplete="off"><label class="f">O que é?<input class="in" id="roNome" maxlength="50" placeholder="Ex.: Iogurte" value="${esc(nome)}"></label><div class="rc-pe"><button class="btn primary" type="submit">Comi, anotar</button></div></form>${falta === null ? `<button class="link" type="button" id="roMeta">Calcular a minha meta</button>` : ""}<p class="hint">Tem alergia? Leia os ingredientes na embalagem: aqui só entra a tabela.</p>`, () => pede());
      cada("[data-roq]", (b) => { nome = $("roNome").value; q = Number(b.dataset.roq); const y = $("dlg").scrollTop; mostra(); $("dlg").scrollTop = y; });
      if ($("roMeta")) $("roMeta").onclick = () => { aba = "corpo"; inicio(); };
      $("roComi").addEventListener("submit", (ev) => { ev.preventDefault(); nome = $("roNome").value.trim(); if (!nome) { $("roNome").focus(); return toast("Escreva o nome do produto."); } aba = "dia"; tira(`${nome} no seu dia.`, () => anota({ nome: q === 1 ? nome : `${nome} (${q === 0.5 ? "meia porção" : `${q} porções`})`, des: "🏷️", kcal: x.kcal, prot: x.prot }), sai); });
    };
    pede();
  }
  function comi() {
    const { r, lista, o } = numerosDoDia(), sit = C.situacaoDaDieta(r), minhas = C.minhasComidas(o.comeu), n = (nome) => lista.filter((x) => x.nome === nome && !x.prato).length;
    tela(`<h3>O que você comeu?</h3>
      <form id="diaFrase" class="ag-form" autocomplete="off"><input class="in" id="diaTxt" maxlength="200" placeholder="2 ovos, arroz e feijão" aria-label="Escreva o que você comeu" enterkeyhint="done">${ouvir ? `<button type="button" class="ag-mic" id="diaMic" aria-label="Falar o que comi">${ico("mic")}</button>` : ""}<button class="btn primary" type="submit" id="diaVai" hidden>Anotar</button></form>
      <p class="ml-voz" id="diaOuve" role="status" aria-live="polite" hidden>${ico("mic")}<span id="diaOuveTxt">Ouvindo… diga o que você comeu.</span></p>
      ${sit ? `<p class="dia-sit${sit.dentro ? " ok" : ""}">${sit.passou ? `${milhar(sit.passou)} kcal além da meta de hoje` : `Ainda cabem ${milhar(r.falta)} kcal hoje`}</p>` : ""}${minhas.length ? `<h4>As suas</h4><div class="rc-chips">${minhas.slice(0, 6).map((x, i) => chip("data-minha", i, x.nome, false)).join("")}</div>` : ""}<button class="btn" type="button" id="diaRot">${ico("camera")}Ler o rótulo</button><p class="rc-info">Ou toque. Comeu dois? Toque duas vezes.</p>
      <div class="dia-grade">${C.COMIDAS.map((c) => { const q = n(c.nome); return `<button type="button" data-dcomida="${c.id}" aria-label="${esc(c.nome)}, ${c.porcao}${q ? `, anotado ${q}` : ""}"${q ? ` class="tem"` : ""}><i class="emo" aria-hidden="true">${c.des}</i><b>${esc(c.nome)}</b><small>${c.porcao}${r.conta ? ` · ${c.kcal} kcal` : ""}</small>${q ? `<em>${q}</em>` : ""}</button>`; }).join("")}</div>
      <h4>Não achou?</h4><form id="diaOutro" class="vd-form" autocomplete="off"><label class="f">O que foi<input class="in" id="diaNome" maxlength="60" placeholder="Ex.: Açaí"></label>${r.conta ? `<label class="f">Calorias, se souber<input class="in" id="diaKcal" inputmode="numeric" maxlength="5" placeholder="Está na embalagem"></label>` : ""}<button class="btn" type="submit">Anotar</button></form>
      <div class="rc-pe"><button class="btn primary" type="button" id="diaPronto">Pronto</button></div>`, () => { aba = "dia"; inicio(); });
    cada("[data-dcomida]", (b) => { const c = C.COMIDAS.find((x) => x.id === b.dataset.dcomida); vibra(); tira(`${c.nome} no seu dia.`, () => anota({ nome: c.nome, des: c.des, kcal: c.kcal, prot: c.prot }), () => { const nome = $("diaNome")?.value || "", k = $("diaKcal")?.value || ""; fica(comi); $("diaNome").value = nome; if ($("diaKcal")) $("diaKcal").value = k; $("dlgBody").querySelector(`[data-dcomida="${c.id}"]`)?.focus({ preventScroll: true }); }); });
    $("diaOutro").addEventListener("submit", (ev) => { ev.preventDefault(); const nome = $("diaNome").value.trim(); if (!nome) return toast("Escreva o que você comeu."); const kcal = C.lerKcal($("diaKcal")?.value); aba = "dia"; tira(`${nome} no seu dia.`, () => anota({ nome, des: "🍽️", kcal, prot: 0 })); });
    cada("[data-minha]", (b) => { const x = minhas[Number(b.dataset.minha)]; vibra(); tira(`${x.nome} no seu dia.`, () => anota({ ...x }), () => fica(comi)); });
    $("diaRot").onclick = () => rotulo(() => fica(comi));
    $("diaTxt").addEventListener("input", () => { $("diaVai").hidden = !$("diaTxt").value.trim(); });
    $("diaFrase").addEventListener("submit", (ev) => { ev.preventDefault(); frase($("diaTxt").value); });
    if ($("diaMic")) $("diaMic").onclick = () => ouvir({ mostra: (on) => { if ($("diaOuve")) { $("diaOuve").hidden = !on; $("diaMic").classList.toggle("ativo", on); } }, parcial: (t) => { if ($("diaOuveTxt")) $("diaOuveTxt").textContent = `“${t}”`; }, texto: (t) => { if ($("diaFrase")) frase(t); } });
    $("diaPronto").onclick = () => { if ($("diaTxt").value.trim()) return frase($("diaTxt").value); if ($("diaNome").value.trim()) return $("diaOutro").requestSubmit(); aba = "dia"; inicio(); };   // o que foi digitado nunca se perde
  }

  /** A frase vira uma lista para conferir. Nada entra no dia sem o toque em "Pôr no meu dia". */
  function frase(txt) {
    const y = C.entendeComida(txt, C.minhasComidas(le().comeu)); if (!y.itens.length) { if (y.sobrou.length) { $("diaNome").value = String(txt).trim().slice(0, 60); $("diaNome").scrollIntoView({ block: "center" }); toast(numerosDoDia().r.conta ? "Não conheço essa. Ponha as calorias, se souber, e toque em Anotar." : "Não conheço essa. Toque em Anotar para guardar só o nome."); } else toast("Escreva o que você comeu."); return; }
    confereComida(y.itens, y.sobrou);
  }
  function confereComida(itens, sobrou) {
    const { r } = numerosDoDia(), kcal = itens.reduce((t, x) => t + x.kcal, 0), dep = r.conta ? r.alvo - r.kcal - kcal : 0, base = (x) => { const c = x.base || [...C.COMIDAS, ...C.MAIS_COMIDAS].find((y) => y.id === x.id); return { ...x, kcal: Math.round((c.kcal * x.q) / 5) * 5, prot: Math.round(c.prot * x.q) }; };
    tela(`<h3>Foi isso?</h3><ul class="rc-pratos">${itens.map((x, i) => `<li class="rc-prato dia-conf"><span class="rc-abre"><i class="emo" aria-hidden="true">${x.des}</i><span class="rc-tx"><b>${esc(x.nome)}</b><small>${esc(x.q === 1 ? x.porcao : C.UNIDADES[x.id] ? `${Math.max(1, Math.round(x.q * C.UNIDADES[x.id]))} un.` : `${f1(Math.round(x.q * 10) / 10)} × ${x.porcao}`)}${r.conta ? ` · ${milhar(x.kcal)} kcal` : ""}</small></span></span><span class="dia-qt"><button type="button" data-cmenos="${i}" aria-label="Menos ${esc(x.nome)}">−</button><button type="button" data-cmais="${i}" aria-label="Mais ${esc(x.nome)}">+</button></span></li>`).join("")}</ul>
      ${r.conta ? `<div class="rc-heroi"><b class="rc-num">${milhar(kcal)} kcal</b><p>${dep >= 0 ? `Cabe na dieta. Depois disso, ainda sobram ${milhar(dep)} kcal.` : `Passa ${milhar(-dep)} kcal da meta de hoje. Tudo bem: é só anotar.`}</p></div>` : ""}
      ${sobrou.length ? `<p class="rc-nota">Não conheço: ${esc(sobrou.join(", "))}. Dá para pôr em "Não achou?".</p>` : ""}
      <div class="rc-pe"><button class="btn primary" type="button" id="cfOk"${itens.length ? "" : " disabled"}>Pôr no meu dia</button></div>`, comi);
    const muda = (i, d) => fica(() => confereComida(itens.flatMap((x, j) => { if (j !== i) return [x]; const u = C.UNIDADES[x.id], q = u ? Math.round(x.q * u + d) / u : Math.round((x.q <= 1 && d < 0 ? x.q - 0.5 : x.q < 1 ? x.q + 0.5 : x.q + d) * 10) / 10; return q > 0 ? [base({ ...x, q: Math.min(20, q) })] : []; }), sobrou));
    cada("[data-cmenos]", (b) => muda(Number(b.dataset.cmenos), -1)); cada("[data-cmais]", (b) => muda(Number(b.dataset.cmais), 1));
    $("cfOk").onclick = () => { aba = "dia"; tira(itens.length === 1 ? `${itens[0].nome} no seu dia.` : `${itens.length} comidas no seu dia.`, () => itens.forEach((x) => anota({ nome: C.nomeComQtd(x), des: x.des, kcal: x.kcal, prot: x.prot })), sobrou.length ? comi : inicio); };
  }

  /* ---------- Treino ---------- */
  const DIA_CHEIO = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"], DS = ["D", "S", "T", "Q", "Q", "S", "S"], series = (n) => `${n} ${n === 1 ? "série" : "séries"}`;
  /** A semana em sete bolinhas: cheia = treinou, com contorno = dia de treino. */
  function semanaEmBolinhas(o) {
    const ini = T.inicioDaSemana(hoje()), feitos = new Set(T.naSemana(o.feitos, hoje()).map((f) => f.data)), n = feitos.size;
    return `<div class="vd-7" role="img" aria-label="${n} de ${o.plano.dias.length} treinos nesta semana">${[1, 2, 3, 4, 5, 6, 0].map((w, k) => { const d = new Date(ini + "T12:00:00"); d.setDate(d.getDate() + k); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, fez = feitos.has(iso); return `<i class="${fez ? "fez" : o.plano.dias.some((x) => x.dia === w) ? "tem" : ""}${iso === hoje() ? " hj" : ""}">${fez ? ico("ok") : DS[w]}</i>`; }).join("")}</div>`;
  }
  /** Os dias na ordem da semana, de segunda a domingo, com o número de cada um. */
  const naOrdem = (l) => l.map((x, j) => [x, j]).sort((a, b) => ((a[0].dia + 6) % 7) - ((b[0].dia + 6) % 7) || a[1] - b[1]);
  const diaDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  /** O dia que está sendo feito, com os exercícios de quando começou: mexer no plano no meio não perde série. */
  const diaFeito = (o) => ({ ...o.plano.dias[o.andando.i], ex: o.andando.ex || o.plano.dias[o.andando.i].ex });
  const comecaTreino = (i, ex = null) => { fimPausa = 0; const o = le(); grava({ andando: { i, ini: Date.now(), ex: ex || o.plano.dias[i].ex, s: {} } }); fazendo(0, true); };
  /** Dia sem vontade: os dois primeiros exercícios, com duas séries. Conta como treino, e no fim dá para fazer o resto. */
  const comecaCurto = (i) => { const ex = le().plano.dias[i].ex.slice(0, 2).map((x) => ({ ...x, series: Math.min(2, x.series) })); comecaTreino(i, ex); grava({ andando: { ...le().andando, curto: true } }); };
  const faltaNele = (d, a) => d.ex.findIndex((x) => (a.s[x.id] || []).length < x.series);
  function treino() {
    const o = le(), p = o.plano;
    const dela = nomeDela(), alto = dela ? `<h3>Treino de ${esc(dela)}</h3>` : `<h3>Meu dia</h3>${abas()}`, atras = dela ? pessoas : null;
    if (!p) { tela(`${alto}<div class="rc-heroi">${boneco("agacha", calmo())}<b>${dela ? `Vamos montar o treino de ${esc(dela)}?` : "Seu treino em poucos toques"}</b><p>O app monta, mostra como faz e marca o que já foi feito.</p><button class="btn primary" type="button" id="vdMonta">${dela ? "Montar o treino" : "Montar meu treino"}</button></div>${dela ? "" : `<button class="vd-ajuste" type="button" id="vdOutra"><span><b>Montar para outra pessoa</b><small>Filho, amiga, aluno</small></span>${ico("chev")}</button>`}${historico(o)}`, atras); ligaAbas(); $("vdMonta").onclick = () => perguntas(); if ($("vdOutra")) $("vdOutra").onclick = () => pessoas(); return ligaHistorico(); }
    const quando = T.treinoMarcado(p, o.feitos, hoje()), vez = quando.i, i = o.andando ? o.andando.i : vez, d = o.andando ? diaFeito(o) : p.dias[i], parado = o.andando && diaDe(o.andando.ult || o.andando.ini) !== hoje(), fezHoje = o.feitos.some((f) => f.data === hoje()), k = o.andando ? Math.max(0, faltaNele(d, o.andando)) : 0, val = T.validade(p, o.perfil, hoje());
    tela(`${alto}
      <div class="rc-heroi vd-heroi"><small>${parado ? "Você parou este treino no meio" : o.andando ? "Treino em andamento" : fezHoje ? "Treino de hoje feito. O próximo é" : quando.falta ? `Hoje é descanso. O próximo é ${quando.falta === 1 ? "amanhã" : DIA_CHEIO[d.dia]}` : "O treino de hoje"}</small><b class="vd-foco">${esc(d.foco)}</b>
        <div class="vd-fila">${d.ex.slice(0, 5).map((x) => boneco(T.exercicio(x.id).des, true)).join("")}</div>
        <p>${o.andando ? `Você está no exercício <b>${k + 1} de ${d.ex.length}</b>` : `${d.ex.length} exercícios · uns ${T.minutosDo(d, p.descanso)} min`}</p>
        <button class="btn primary" type="button" id="vdVai">${o.andando ? "Continuar" : quando.falta || fezHoje ? "Treinar mesmo assim" : "Começar"}</button>${!o.andando && !fezHoje && !quando.falta && d.ex.length > 2 ? `<button class="btn" type="button" id="vdCurto">Sem vontade? Só 10 min</button>` : ""}${parado && Object.values(o.andando.s).some((l) => l.length) ? `<button class="btn" type="button" id="vdGuarda">Guardar o que fiz</button>` : ""}${o.andando ? `<button class="link" type="button" id="vdLarga">Cancelar este treino</button>` : ""}</div>
      ${val?.venceu && !o.andando ? `<div class="rc-acaba"><span><b>${val.depois ? `Agora é ${NO_LUGAR[val.depois]}` : "Hora de um treino novo"}</b><small>${val.meu ? `Este valeu até ${ddmm(val.fim)}.` : `Você já fez ${val.meses} meses com este.`}</small></span><button type="button" class="btn sm" id="vdNovo">${val.depois ? "Montar" : "Trocar"}</button></div>${val.meu ? `<button type="button" class="link" id="vdFica">Continuar com este treino</button>` : ""}` : ""}
      <div class="tre-sem">${semanaEmBolinhas(o)}<div class="tre-par">${val && !val.venceu ? `<button type="button" class="link vd-ate" id="vdAte"><span>Vale até <b>${ddmm(val.fim)}</b>${val.depois ? `, depois ${NO_LUGAR[val.depois]}` : ""}</span></button>` : ""}${sinal("tre-semana")}</div></div>
      <h4>${dela ? "Os treinos" : "Seus treinos"}</h4><ul class="rc-pratos">${naOrdem(p.dias).map(([x, j]) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vdia="${j}"><span class="vd-dia">${DIAS[x.dia]}</span><span class="rc-tx"><b>${esc(x.foco)}</b><small>${esc(x.nome)} · ${T.minutosDo(x, p.descanso)} min</small></span>${ico("chev")}</button></li>`).join("")}</ul>${p.dias.length < 7 ? `<button class="btn" type="button" id="vdMaisDia">Treinar mais um dia</button>` : ""}
      <button class="vd-ajuste" type="button" id="vdAjusta"><span><b>Mudar o treino</b><small>${o.perfil.local === "casa" ? "Em casa" : "Academia"} · ${p.dias.length} ${p.dias.length === 1 ? "dia" : "dias"} · ${o.perfil.tempo === 60 ? "1 hora" : o.perfil.tempo + " min"}</small></span>${ico("chev")}</button>
      ${dela ? `<button class="btn" type="button" id="vdEnvia">Enviar para ${esc(dela)}</button>` : ""}<div class="rc-dois"><button type="button" id="vdOutroT"><span>Montar outro treino</span></button><button type="button" id="vdApagaJa"><span>Apagar o treino</span></button></div>${historico(o)}`, atras);
    ligaAbas(); ligaHistorico(); if ($("vdEnvia")) $("vdEnvia").onclick = () => envia();
    $("vdVai").onclick = () => (le().andando ? fazendo(0, true) : comecaTreino(vez)); if ($("vdCurto")) $("vdCurto").onclick = () => comecaCurto(vez); if ($("vdGuarda")) $("vdGuarda").onclick = () => termina(true);
    if ($("vdLarga")) $("vdLarga").onclick = () => tira("Treino cancelado.", () => grava({ andando: null }));
    if ($("vdNovo")) $("vdNovo").onclick = () => tira(val.depois ? `Treino ${NO_LUGAR[val.depois]} montado.` : "Treino novo montado.", () => { const y = le(), pf = val.depois ? { ...y.perfil, local: val.depois } : y.perfil; grava({ perfil: pf, plano: { ...T.montaTreino(pf, y.plano), desde: hoje() }, andando: null }); });
    if ($("vdAte")) $("vdAte").onclick = () => prazo(inicio); if ($("vdFica")) $("vdFica").onclick = () => tira("Você continua com este treino.", () => grava({ plano: { ...le().plano, ate: "", depois: "", desde: hoje() } }));
    $("vdApagaJa").onclick = () => apagaTreino(); $("vdOutroT").onclick = () => perguntas(null, inicio); $("vdAjusta").onclick = () => mudar(inicio); if ($("vdMaisDia")) $("vdMaisDia").onclick = () => maisDia(inicio);
    cada("[data-vdia]", (b) => dia(Number(b.dataset.vdia)));
  }
  const linhaMuda = (id, des, nome, dica) => `<li class="rc-prato"><button type="button" class="rc-abre" id="${id}"><i class="emo" aria-hidden="true">${des}</i><span class="rc-tx"><b>${nome}</b><small>${dica}</small></span>${ico("chev")}</button></li>`;
  /** Tudo o que dá para mudar, uma linha para cada vontade. */
  function mudar(volta = inicio) {
    const o = le(); if (!o.plano) return perguntas();
    const eu = !quem(), p7 = o.plano.dias.length > 6;
    tela(`<h3>O que você quer mudar?</h3><ul class="rc-pratos">${linhaMuda("muDia", "📅", "Só um dia", "O que treinar, exercícios ou a data")}${linhaMuda("muDor", "🩹", eu ? "Estou com dor" : "Está com dor", "Troca só o que força o lugar")}${linhaMuda("muNovo", "🔄", "O treino todo", "O app monta outro, com exercícios diferentes")}${p7 ? "" : linhaMuda("muMais", "➕", "Treinar mais um dia", "Você escolhe o dia e o app monta")}${linhaMuda("muAte", "🗓️", "Até quando vale", ateCurto(o))}${linhaMuda("muFoco", "🍑", "A parte que treina mais", SA.FOCOS.find((x) => x[0] === o.perfil.foco)[1])}${linhaMuda("muAjusta", "⏱️", "Dias, tempo ou lugar", "Quantas vezes por semana, casa ou academia")}${linhaMuda("muEu", "🎯", eu ? "Meu peso, objetivo ou dores" : "Peso, objetivo ou dores", "Responder às perguntas de novo")}${eu ? linhaMuda("muOutra", "👥", "Montar para outra pessoa", "O seu treino não muda") : ""}${linhaMuda("muEnvia", "📤", "Enviar este treino", "Por mensagem, em texto")}</ul>
      <button class="btn vd-apaga" type="button" id="vdApaga">Apagar o treino</button>`, volta);
    const aqui = () => mudar(volta);
    if ($("muMais")) $("muMais").onclick = () => maisDia(aqui); $("muAte").onclick = () => prazo(aqui); $("muFoco").onclick = () => mudaFoco(aqui); $("muDor").onclick = () => comDor(aqui); $("muDia").onclick = () => dias(aqui); $("muAjusta").onclick = () => { rasc = { ...le().perfil }; ajustar(aqui); }; $("muEu").onclick = () => perguntas(null, aqui); $("muEnvia").onclick = () => envia(); if ($("muOutra")) $("muOutra").onclick = () => pessoas(aqui);
    $("muNovo").onclick = () => { fora = false; aba = "treino"; tira(guardou(le(), "Treino novo montado."), () => { const y = le(); grava({ plano: { ...T.montaTreino(y.perfil, y.plano), desde: hoje() }, ...encerra(y) }); }); };
    $("vdApaga").onclick = apagaTreino;
  }
  function apagaTreino() {
    fora = false; aba = "treino"; tira("Treino apagado. O que já foi feito continua no histórico.", () => grava({ plano: null, ...encerra(le()) }));
  }
  const ateCurto = (o) => { const v = T.validade(o.plano, o.perfil, hoje()); return !v ? "Só esta semana, um mês ou o dia que quiser" : `${v.venceu ? "Valeu" : "Vale"} até ${ddmm(v.fim)}${v.depois ? `, depois ${NO_LUGAR[v.depois]}` : ""}`; };
  /** Até quando vale, e o que vem depois. Ex.: em casa até o dia 2, e da academia em diante. */
  function prazo(volta) {
    const o = le(); if (!o.plano) return volta(); const outro = o.perfil.local === "casa" ? "academia" : "casa", dela = nomeDela(), op = T.prazos(o.plano, o.perfil, hoje(), PL.caminho(o.perfil, hoje())?.data || "");
    let ate = o.plano.ate >= hoje() ? o.plano.ate : "", depois = o.plano.depois || "", qual = ate ? op.find((x) => x[2] === ate)?.[0] || "dia" : "app";
    const mostra = () => {
      const fim = qual === "app" ? op.find((x) => x[0] === "app")[2] : ate;
      tela(`<h3>Até quando vale este treino?</h3>${chips("data-pzo", [...op, ["dia", "Escolher o dia"]], (k) => k === qual)}${qual === "dia" ? `<label class="f">Último dia deste treino<input class="in" type="date" id="pzDia" min="${hoje()}" value="${ate}"></label>` : ""}
        <h4>E depois?</h4>${chips("data-pzd", [["", "Treino novo, no mesmo lugar"], [outro, outro === "academia" ? "Vou para a academia" : "Vou treinar em casa"]], (k) => k === depois)}
        <p class="rc-info">${fim ? `Vale até <b>${dataCheia(fim)}</b>. Depois, ${dela ? "o app chama para montar" : "você abre o app e monta"} o treino ${depois ? NO_LUGAR[depois] : "novo"} com um toque.` : "Escolha o último dia."}</p>
        <div class="rc-pe"><button class="btn primary" type="button" id="pzOk">Guardar</button></div>`, volta);
      cada("[data-pzo]", (b) => { qual = b.dataset.pzo; ate = qual === "dia" ? ate : op.find((x) => x[0] === qual)[2]; fica(mostra); }); cada("[data-pzd]", (b) => { depois = b.dataset.pzd; fica(mostra); });
      if ($("pzDia")) $("pzDia").onchange = () => { ate = $("pzDia").value; fica(mostra); };
      $("pzOk").onclick = () => { if (!ate && qual !== "app") return erra($("pzDia"), "Escolha o último dia."); const f = fim; if (f < hoje()) return erra($("pzDia") || $("dlgBody").querySelector(".rc-chips"), "Escolha de hoje em diante."); const meu = qual !== "app" || depois; tira(`Vale até ${ddmm(f)}${depois ? `. Depois, ${NO_LUGAR[depois]}` : ""}.`, () => grava({ plano: { ...le().plano, ate: meu ? f : "", depois } }), volta); };
    };
    mostra();
  }
  /** Trocar a parte que treina mais: toca no corpo e o app monta de novo. */
  function mudaFoco(volta) {
    const o = le(); let f = o.perfil.foco;
    const mostra = () => {
      tela(`<h3>Qual parte treinar mais?</h3><p class="rc-info">${DIZ_FOCO[f]}</p>${desenhaCorpo(o.perfil.sexo, f)}${chips("data-pfoco", SA.FOCOS, (k) => f === k).replace("rc-chips", "rc-chips cp-op")}<div class="rc-pe"><button class="btn primary" type="button" id="fcOk">Montar assim</button></div>`, volta);
      cada("[data-pfoco]", (b) => { f = b.dataset.pfoco; fica(mostra); }); cada("[data-pzona]", (z) => { f = z.dataset.pzona; fica(mostra); });
      $("fcOk").onclick = () => { if (f === o.perfil.foco) return volta(); const p = { ...o.perfil, foco: f }; fora = false; aba = "treino"; tira(guardou(o, "Treino montado com o foco novo."), () => grava({ perfil: p, plano: { ...T.montaTreino(p), desde: hoje(), ...mesmoPrazo(o, p) }, ...encerra(o) })); };
    };
    mostra();
  }
  /** Mais um dia na semana: a pessoa diz quando, e o app monta o que combina com a véspera e o dia seguinte. */
  function maisDia(volta) {
    const o = le(), p = o.plano; if (!p || p.dias.length > 6) return volta(); const livres = [1, 2, 3, 4, 5, 6, 0].filter((d) => !p.dias.some((x) => x.dia === d)), agora = new Date(hoje() + "T12:00:00").getDay();
    let d = livres.includes(agora) ? agora : livres[0], tipo = "";
    const mostra = () => {
      const c = T.combinaCom(p, d, o.perfil.foco), t = tipo || c.tipo, nome = (k) => T.TIPOS_DE_DIA.find((x) => x[0] === k)[1], viz = c.dia === null ? null : p.dias.find((x) => x.dia === c.dia);
      const diz = SA.precisaDeProfissional(o.perfil) ? "No seu caso, fale com o médico antes de treinar mais dias." : livres.length === 1 ? "Assim não sobra folga. Se cansar, tire este dia." : tipo && tipo !== c.tipo ? "Se ficar cansado, troque por outra parte." : viz ? `Você treina ${viz.foco.toLowerCase()} ${[0, 6].includes(viz.dia) ? "no" : "na"} ${DIA_CHEIO[viz.dia]}. Aqui, a outra parte.` : c.seguido ? "Vai ser um dia seguido do outro. Pegue mais leve." : "É um dia de folga dos outros: dá para treinar tudo.";
      tela(`<h3>Treinar mais um dia</h3><h4>Que dia?</h4><div class="rc-chips">${livres.map((x) => chip("data-mdd", x, DIAS[x], x === d)).join("")}</div><h4>O que treinar?</h4>${chips("data-mdt", T.TIPOS_DE_DIA, (k) => k === t)}<p class="rc-info">${diz}</p><div class="rc-pe"><button class="btn primary" type="button" id="mdOk">Montar para mim</button></div>`, volta);
      cada("[data-mdd]", (b) => { d = Number(b.dataset.mdd); tipo = ""; fica(mostra); }); cada("[data-mdt]", (b) => { tipo = b.dataset.mdt; fica(mostra); });
      $("mdOk").onclick = () => { const i = p.dias.length, k = "ABCDEFG".split("").find((l) => !p.dias.some((x) => x.nome === `Treino ${l}`)) || "G"; tira(`Mais um dia: ${DIA_CHEIO[d]}, ${nome(t).toLowerCase()}.`, () => grava({ perfil: { ...o.perfil, dias: Math.min(6, i + 1) }, plano: { ...p, dias: [...p.dias, { dia: d, nome: `Treino ${k}`, ...T.montaDia(o.perfil, t, p.dias.flatMap((x) => x.ex)) }] } }), () => (le().plano?.dias[i] ? dia(i, volta) : volta())); };
    };
    mostra();
  }
  /** Contou uma dor: só os exercícios que forçam o lugar mudam. */
  function comDor(volta) {
    const o = le(), era = o.perfil.dores; let l = [...era];
    const mostra = () => {
      tela(`<h3>Onde dói?</h3><div class="rc-chips grande">${SA.DORES.map(([k, n]) => chip("data-cdor", k, n, l.includes(k))).join("")}</div><p class="rc-info">Vou trocar só o que usa mais esse lugar.</p><button class="btn primary" type="button" id="cdOk">Ajustar o treino</button><p class="hint">Se a dor continuar, procure um profissional de saúde.</p>`, volta);
      cada("[data-cdor]", (b) => { const k = b.dataset.cdor; l = l.includes(k) ? l.filter((x) => x !== k) : [...l, k]; fica(mostra); });
      $("cdOk").onclick = () => { const p = { ...o.perfil, dores: l }, r = T.trocaSo(o.plano, p, (e) => e.dor.some((d) => l.includes(d))); fora = false; aba = "treino"; tira(r.n ? `Troquei ${r.n} ${r.n === 1 ? "exercício" : "exercícios"}. O resto ficou igual.` : "Nada precisou mudar.", () => grava({ perfil: p, plano: r.plano })); };
    };
    mostra();
  }
  /** Os dias do treino: escolhe qual mudar, ou põe mais um. */
  function dias(volta = inicio) {
    const o = le(); if (!o.plano) return volta(); const p = o.plano, aqui = () => dias(volta);
    tela(`<h3>Qual dia?</h3><ul class="rc-pratos">${naOrdem(p.dias).map(([x, j]) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vdia="${j}"><span class="vd-dia">${DIAS[x.dia]}</span><span class="rc-tx"><b>${esc(x.foco)}</b><small>${x.ex.length} exercícios · ${T.minutosDo(x, p.descanso)} min</small></span>${ico("chev")}</button></li>`).join("")}</ul>${p.dias.length < 7 ? `<button class="btn" type="button" id="vdMaisDia">Pôr mais um dia</button>` : ""}`, volta);
    cada("[data-vdia]", (b) => dia(Number(b.dataset.vdia), aqui));
    if ($("vdMaisDia")) $("vdMaisDia").onclick = () => maisDia(aqui);
  }
  /** Para quem mais o treino é: cada pessoa tem o dela, separado do seu. */
  function pessoas(volta = null) {
    pessoa = ""; const l = outros(), sai = volta || inicio;
    tela(`<h3>Treino para outra pessoa</h3>${l.length ? `<ul class="rc-pratos">${l.map((x) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vpe="${esc(x.id)}"><i class="emo" aria-hidden="true">🏋️</i><span class="rc-tx"><b>${esc(x.nome)}</b><small>${x.plano ? `${x.plano.dias.length} ${x.plano.dias.length === 1 ? "dia" : "dias"} por semana` : "Falta montar"}</small></span></button><button type="button" class="rc-troca" data-vpx="${esc(x.id)}" aria-label="Tirar ${esc(x.nome)}">Tirar</button></li>`).join("")}</ul>` : `<p class="rc-info">O seu treino não muda. Este fica separado.</p>`}
      ${l.length < 20 ? `<form id="vpF" class="vd-form" autocomplete="off"><label class="f">${l.length ? "Mais alguém? Escreva o nome" : "Para quem é?"}<input class="in" id="vpNome" maxlength="30" placeholder="Ex.: Ana" enterkeyhint="next"></label><button class="btn primary" type="submit">Montar o treino</button></form>` : ""}<p class="hint">${seguro}</p>`, sai);
    cada("[data-vpe]", (b) => { pessoa = b.dataset.vpe; treino(); });
    cada("[data-vpx]", (b) => { const x = l.find((y) => y.id === b.dataset.vpx); tira(`Treino de ${x.nome} tirado.`, () => guardaOutros(outros().filter((y) => y.id !== x.id)), () => pessoas(volta)); });
    if ($("vpF")) $("vpF").addEventListener("submit", (ev) => { ev.preventDefault(); const nome = $("vpNome").value.trim(); if (!nome) return erra($("vpNome"), "Escreva o nome de quem vai treinar."); const id = globalThis.crypto?.randomUUID?.() || String(Date.now()); guardaOutros([...outros(), { id, nome }]); pessoa = id; perguntas(); });
  }
  async function envia() {
    const p = le().plano; if (!p) return; const texto = T.textoDoTreino(p, nomeDela(), alvoTxt);
    try { if (navigator.share) await navigator.share({ text: texto }); else { await navigator.clipboard.writeText(texto); toast("Treino copiado. Cole no WhatsApp ou onde preferir."); } } catch { /* a pessoa desistiu */ }
  }
  /** O que é detalhe fica aqui, fora do caminho de quem só quer começar. */
  function ajustar(volta = inicio) {
    const p = rasc, refaz = (attr, fn) => cada(`[${attr}]`, (b) => { fn(b.getAttribute(attr)); fica(() => ajustar(volta)); }), alt = (l, x) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
    tela(`<h3>Dias, tempo ou lugar</h3><h4>Onde?</h4>${chips("data-plocal", [["casa", "Em casa"], ["academia", "Na academia"]], (k) => p.local === k)}${p.local === "casa" ? `<h4>O que você tem em casa?</h4>${chips("data-pequi", SA.EQUIPOS, (k) => p.equipos.includes(k))}` : ""}
      ${quantosDias(p)}<h4>Quanto tempo por dia?</h4>${chips("data-ptempo", [[20, "20 min"], [40, "40 min"], [60, "1 hora"]], (k) => p.tempo === k)}
      <h4>Você já treina?</h4>${chips("data-pnivel", SA.NIVEIS, (k) => p.nivel === k)}
      ${p.local === "academia" && p.semAp.length ? `<h4>Não tem na sua academia</h4><p class="rc-info">Passou a ter? Toque para voltar a sugerir.</p><div class="rc-chips">${p.semAp.map((x) => `<button type="button" class="rc-chip on" data-psem="${esc(x)}">${esc(x[0].toUpperCase() + x.slice(1))} ✕</button>`).join("")}</div>` : ""}
      <div class="rc-pe"><button class="btn primary" type="button" id="ajuOk">Montar assim</button></div>`, volta);
    refaz("data-psem", (v) => { p.semAp = p.semAp.filter((x) => x !== v); });
    refaz("data-plocal", (v) => { p.local = v; }); refaz("data-pequi", (v) => { p.equipos = alt(p.equipos, v); }); refaz("data-pdias", (v) => { p.dias = Number(v); }); refaz("data-ptempo", (v) => { p.tempo = Number(v); }); refaz("data-pnivel", (v) => { p.nivel = v; }); 
    $("ajuOk").onclick = () => {
      fora = false; aba = "treino"; const o = le(), igual = (k) => JSON.stringify(o.perfil[k]) === JSON.stringify(p[k]), soTempo = o.plano && ["local", "equipos", "dias", "nivel", "foco"].every(igual);
      if (soTempo) return tira(igual("tempo") ? "Pronto. O treino ficou igual." : "Tempo ajustado. Seus exercícios continuam.", () => grava({ perfil: p, plano: igual("tempo") ? o.plano : T.mudaTempo(o.plano, p) }));
      tira(guardou(o, "Treino ajustado."), () => grava({ perfil: p, plano: { ...T.montaTreino(p), desde: hoje(), ...mesmoPrazo(o, p) }, ...encerra(o) }));
    };
  }
  const historico = (o) => (o.feitos.length ? `<details class="vd-hist"><summary>O que você já fez (${o.feitos.length})</summary><ul class="rc-ing">${[...o.feitos].reverse().slice(0, 40).map((f) => `<li><button type="button" class="link vd-hv" data-vfv="${esc(f.id)}">${ddmm(f.data)} · ${esc(f.foco || f.nome)}${f.min ? ` · ${f.min} min` : ""}</button><span class="vd-hb"><button type="button" class="link" data-vfp="${esc(f.id)}" aria-label="Postar ${esc(f.nome)} de ${ddmm(f.data)}">Postar</button><button type="button" class="link" data-vfx="${esc(f.id)}" aria-label="Apagar ${esc(f.nome)} de ${ddmm(f.data)}">Apagar</button></span></li>`).join("")}</ul></details>` : "");
  /** Um treino já feito: dá para ver, corrigir um número e repetir. */
  function verFeito(id) {
    const o = le(), f = o.feitos.find((x) => x.id === id); if (!f) return inicio(); const muda = (fn) => grava({ feitos: le().feitos.map((x) => (x.id === id ? fn(JSON.parse(JSON.stringify(x))) : x)) });
    tela(`<h3>${esc(f.foco || f.nome)}</h3><p class="rc-info">${ddmm(f.data)}${f.min ? ` · ${f.min} min` : ""}. Errou um número? Toque nele e corrija.</p>${f.ex.map((x, j) => { const e = T.exercicio(x.id); return `<h4>${esc(e.nome)}</h4><ul class="vd-series vd-feitas">${x.s.map((s, k) => `<li class="ok"><b>${k + 1}ª</b>${s[0] || e.carga ? `<label><input class="in" inputmode="decimal" data-fk="${j}:${k}:0" value="${f1(s[0]) || ""}" aria-label="${esc(e.nome)}, série ${k + 1}, carga em kg"><span>kg</span></label>` : ""}<label><input class="in" inputmode="decimal" data-fk="${j}:${k}:1" value="${f1(s[1])}" aria-label="${esc(e.nome)}, série ${k + 1}, quantas"><span>${e.conta === "r" ? "vezes" : e.conta === "s" ? "seg" : "min"}</span></label></li>`).join("")}</ul>`; }).join("")}
      ${o.plano && !o.andando ? `<button class="btn primary" type="button" id="vfRep">Repetir este treino</button>` : ""}`, inicio);
    $("dlgBody").querySelectorAll("[data-fk]").forEach((el) => (el.onchange = () => { const [j, k, c] = el.dataset.fk.split(":").map(Number), v = Number(el.value.replace(",", ".")); if (!(v >= (c ? 1 : 0)) || v > (c ? 999 : CARGA_MAX)) { el.value = f1(le().feitos.find((x) => x.id === id).ex[j].s[k][c]); return toast(c ? "Confira o número." : `Confira a carga: até ${CARGA_MAX} kg.`); } muda((x) => { x.ex[j].s[k][c] = v; return x; }); toast("Corrigido."); }));
    if ($("vfRep")) $("vfRep").onclick = () => { const i = Math.max(0, Math.min(o.plano.dias.length - 1, f.i)); comecaTreino(i, f.ex.map((x) => ({ ...T.noLugar(x.id, null, o.perfil), series: Math.min(8, x.s.length || 1) }))); };
  }
  const CARGA_MAX = 500; let confirmou = "";
  const ligaHistorico = () => { cada("[data-vfv]", (b) => verFeito(b.dataset.vfv)); cada("[data-vfp]", (b) => { const f = le().feitos.find((x) => x.id === b.dataset.vfp); if (!f) return; const nS = f.ex.reduce((t, x) => t + x.s.length, 0); postar({ rotulo: "Treino feito", emoji: "💪", estilo: "app", lista: f.ex.map((x) => T.exercicio(x.id).nome), ...(f.min ? { numero: String(f.min), unidade: f.min === 1 ? "minuto" : "minutos" } : {}), titulo: f.foco || f.nome, frase: "Mais um para a conta.", numeros: [[String(f.ex.length), f.ex.length === 1 ? "exercício" : "exercícios"], [String(nS), nS === 1 ? "série" : "séries"]] }, inicio); }); cada("[data-vfx]", (b) => tira("Treino tirado do histórico.", () => grava({ feitos: le().feitos.filter((f) => f.id !== b.dataset.vfx) }))); };
  const alvoTxt = (x) => { const e = T.exercicio(x.id); return e.conta === "m" ? `${x.min} a ${x.max} minutos` : `${series(x.series)} de ${x.min} a ${x.max}${e.conta === "s" ? " segundos" : " vezes"}`; };
  const mudaDia = (i, fn) => { const o = le(), dias = o.plano.dias.map((d, j) => (j === i ? { ...d, ex: [...d.ex] } : d)); fn(dias[i]); grava({ plano: { ...o.plano, dias } }); };
  function dia(i, volta = inicio) {
    const o = le(), d = o.plano?.dias[i]; if (!d) return volta(); const aqui = () => dia(i, volta); diaVolta = volta;
    tela(`<h3>${esc(d.foco)}</h3>${o.andando ? "" : `<button class="btn primary" type="button" id="vdEste">Fazer este hoje</button>`}<div class="tre-par"><span>${esc(d.nome)} · ${T.minutosDo(d, o.plano.descanso)} min</span>${sinal("tre-dia", { arg: i })}</div><h4>Em que dia?</h4><div class="rc-chips">${[1, 2, 3, 4, 5, 6, 0].map((x) => chip("data-vmd", x, DIAS[x], d.dia === x)).join("")}</div>
      <h4>O que treinar?</h4>${chips("data-vtipo", T.TIPOS_DE_DIA, (k) => T.TIPOS_DE_DIA.find((x) => x[0] === k)[1] === d.foco)}
      <h4>Exercícios</h4><ul class="rc-pratos">${d.ex.map((x, j) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vex="${j}">${boneco(T.exercicio(x.id).des, true)}<span class="rc-tx"><small>${T.NOME_GRUPO[T.exercicio(x.id).g]}</small><b>${esc(T.exercicio(x.id).nome)}</b><small>${alvoTxt(x)}</small></span></button></li>`).join("")}</ul>
      <button class="btn" type="button" id="vdMais">Pôr um exercício</button><button class="btn" type="button" id="vdOutros">Trocar todos os exercícios</button>${o.plano.dias.length > 1 ? `<button class="btn vd-apaga" type="button" id="vdTiraDia">Tirar este dia</button>` : ""}`, volta);
    if ($("vdEste")) $("vdEste").onclick = () => comecaTreino(i);
    cada("[data-vmd]", (b) => { const n = Number(b.dataset.vmd), k = o.plano.dias.findIndex((x, y) => y !== i && x.dia === n); if (n === d.dia) return; fica(() => tira(k < 0 ? `Agora é ${DIA_CHEIO[n]}.` : `Troquei de dia com ${o.plano.dias[k].nome}.`, () => { const y = le(); grava({ plano: { ...y.plano, dias: y.plano.dias.map((x, j) => (j === i ? { ...x, dia: n } : j === k ? { ...x, dia: d.dia } : x)) } }); }, aqui)); });
    const meio = o.andando?.i === i, refaz = (tipo, frase) => tira(meio ? guardou(o, frase) : frase, () => { mudaDia(i, (y) => Object.assign(y, T.montaDia(o.perfil, tipo, d.ex))); if (meio) grava(encerra(o)); }, aqui);
    cada("[data-vtipo]", (b) => { if (b.getAttribute("aria-pressed") !== "true") refaz(b.dataset.vtipo, "Dia trocado."); });
    $("vdOutros").onclick = () => refaz(T.TIPOS_DE_DIA.find((x) => x[1] === d.foco)?.[0] || "todo", "Exercícios trocados.");
    if ($("vdTiraDia")) $("vdTiraDia").onclick = () => tira(o.andando?.i === i ? guardou(o, "Dia tirado do treino.") : "Dia tirado do treino.", () => { const y = le(), a = y.andando; if (a?.i === i) Object.assign(y, encerra(y)); grava({ perfil: { ...y.perfil, dias: Math.max(1, y.plano.dias.length - 1) }, feitos: y.feitos.map((f) => (f.i === i ? { ...f, i: -1 } : f.i > i ? { ...f, i: f.i - 1 } : f)), plano: { ...y.plano, dias: y.plano.dias.filter((_, k) => k !== i) }, andando: !a || a.i === i ? null : a.i > i ? { ...a, i: a.i - 1 } : a }); }, volta);
    cada("[data-vex]", (b) => detalhe(i, Number(b.dataset.vex), aqui)); $("vdMais").onclick = () => escolhe(i, -1, aqui);
  }
  const como = (e) => `<ol class="rc-modo">${e.como.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
  function detalhe(i, j, volta) {
    const o = le(), x = o.plano?.dias[i]?.ex[j]; if (!x) return volta(); const e = T.exercicio(x.id), v = T.proxima(o.feitos, x, o.perfil, hoje()), ev = T.evolucao(o.feitos, x.id), ap = AP[x.id]; exVolta = volta;
    tela(`<div class="rc-capa">${boneco(e.des, calmo())}</div><h3>${esc(e.nome)}</h3><div class="tre-par"><span>${alvoTxt(x)}${v.carga ? ` · ${f1(v.carga)} kg` : ""}</span>${sinal("tre-ex", { muda: false, arg: `${i}:${j}` })}</div>${ev && ev.para !== ev.de ? `<p class="rc-info">De ${f1(ev.de)} para <b>${f1(ev.para)} kg</b> em ${ev.semanas} ${ev.semanas === 1 ? "semana" : "semanas"}.</p>` : ""}${como(e)}
      ${e.conta === "m" ? "" : `<h4>Quantas séries?</h4><div class="rc-chips">${[1, 2, 3, 4, 5].map((n) => chip("data-vser", n, n, x.series === n)).join("")}</div>`}
      <button class="btn" type="button" id="vdTroca">Trocar por outro</button>${o.perfil.local === "academia" && ap && !NUNCA_FALTA.has(ap) ? `<button class="btn" type="button" id="vdSemAp">Não tem na minha academia</button>` : ""}<button class="btn vd-apaga" type="button" id="vdTiraEx">Tirar do treino</button>`, volta);
    cada("[data-vser]", (b) => fica(() => { mudaDia(i, (d) => { d.ex[j] = { ...x, series: Number(b.dataset.vser) }; }); detalhe(i, j, volta); }));
    $("vdTroca").onclick = () => escolhe(i, j, volta); if ($("vdSemAp")) $("vdSemAp").onclick = () => faltaAparelho(ap, volta);
    $("vdTiraEx").onclick = () => { if (o.plano.dias[i].ex.length < 2) return toast("O treino precisa de ao menos um exercício."); tira(`${e.nome} saiu do treino.`, () => mudaDia(i, (d) => { d.ex.splice(j, 1); }), volta); };
  }
  /** O aparelho não existe na academia da pessoa: o app aprende, troca em todos os dias e não sugere mais. */
  function faltaAparelho(ap, volta) {
    const o = le(), p = { ...o.perfil, semAp: [...new Set([...o.perfil.semAp, ap])] }, falta = (e) => AP[e.id] === ap, r = T.trocaSo(o.plano, p, falta), a = o.andando;
    let and = a; if (a) { const f = T.trocaSo({ ...o.plano, dias: [{ ...diaFeito(o), ex: diaFeito(o).ex.filter((x) => !(a.s[x.id] || []).length) }] }, p, falta).plano.dias[0].ex, novos = [...f]; and = { ...a, ex: diaFeito(o).ex.map((x) => ((a.s[x.id] || []).length ? x : novos.shift())).filter(Boolean) }; }
    tira(`Não sugiro mais: ${ap}. ${r.n ? `Troquei ${r.n} ${r.n === 1 ? "exercício" : "exercícios"}.` : ""}`.trim(), () => grava({ perfil: p, plano: r.plano, andando: and }), volta);
  }
  /**
   * Troca o exercício `j` por um que faz o mesmo trabalho, com o aparelho embaixo do nome; com j = -1, põe um a mais.
   * `no` = veio do treino em andamento: a troca pode valer só hoje, e as séries já feitas ficam guardadas.
   */
  let soHoje = true;
  function escolhe(i, j, volta, no = false, mais = false) {
    const o = le(), d = no && o.andando ? diaFeito(o) : o.plano.dias[i], x = j >= 0 ? d.ex[j] : null, atual = x && T.exercicio(x.id), tem = new Set(d.ex.map((y) => y.id)), p = o.perfil, ap = atual && AP[atual.id], onde = p.dores.map((k) => SA.DORES.find((y) => y[0] === k)[1].toLowerCase()).join(" e ");
    const linha = (e) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vusa="${e.id}">${boneco(e.des, true)}<span class="rc-tx"><b>${esc(e.nome)}</b>${tipoDoAp(AP[e.id]) === e.nome ? "" : `<small>${esc(tipoDoAp(AP[e.id] || "corpo"))}</small>`}</span></button></li>`, ul = (l) => `<ul class="rc-pratos">${l.map(linha).join("")}</ul>`;
    const t = atual ? trocasDe(atual.id, p, T.exercicio, tem) : null, cabe = 6;
    const corpo = atual ? `${t.serve.length ? ul(mais ? t.serve : t.serve.slice(0, cabe)) : ""}${t.serve.length > cabe && !mais ? `<button class="btn" type="button" id="vdVerMais">Ver mais ${t.serve.length - cabe}</button>` : ""}${t.forca.length ? `<h4>Estes usam mais o lugar que dói (${esc(onde)})</h4>${ul(t.forca)}` : ""}${t.serve.length || t.forca.length ? "" : `<p class="rc-nota">Não achei outro com o que você tem. Dá para tirar este do treino.</p>`}`
      : Object.keys(T.NOME_GRUPO).filter((g, k, l) => l.findIndex((y) => T.NOME_GRUPO[y] === T.NOME_GRUPO[g]) === k).map((g) => { const l = Object.keys(T.NOME_GRUPO).filter((y) => T.NOME_GRUPO[y] === T.NOME_GRUPO[g]).flatMap((y) => T.opcoesDe(y, p, true)).filter((e) => !tem.has(e.id)); return l.length ? `<details class="vd-hist"><summary>${T.NOME_GRUPO[g]} (${l.length})</summary>${ul(l)}</details>` : ""; }).join("");
    tela(`<h3>${atual ? `Trocar ${esc(atual.nome)}` : "Pôr um exercício"}</h3>${atual ? `<p class="rc-info">Fazem o mesmo trabalho.</p>` : `<p class="rc-info">Escolha o músculo.</p>`}${no ? `<div class="rc-chips">${chip("data-vso", "1", "Só hoje", soHoje)}${chip("data-vso", "", "Sempre", !soHoje)}</div>` : ""}${corpo}${atual && p.local === "academia" && !NUNCA_FALTA.has(ap) ? `<button class="btn" type="button" id="vdSemAp">Não tem na minha academia</button>` : ""}`, volta);
    cada("[data-vso]", (b) => { soHoje = Boolean(b.dataset.vso); fica(() => escolhe(i, j, volta, no, mais)); });
    if ($("vdVerMais")) $("vdVerMais").onclick = () => fica(() => escolhe(i, j, volta, no, true));
    if ($("vdSemAp")) $("vdSemAp").onclick = () => faltaAparelho(ap, volta);
    cada("[data-vusa]", (b) => {
      const novo = T.noLugar(b.dataset.vusa, x, p), noDia = (y) => { const k = atual ? y.ex.findIndex((z) => z.id === atual.id) : -1; if (k >= 0) y.ex[k] = novo; else if (!atual) y.ex.push(novo); };
      tira(atual ? (no && soHoje ? "Trocado só para hoje." : "Exercício trocado.") : "Exercício posto.", () => {
        if (!no || !soHoje) mudaDia(i, noDia);
        if (no) { const a = le().andando, ex = diaFeito(le()).ex.flatMap((z) => { const n = (a.s[z.id] || []).length; return z.id !== atual.id ? [z] : n ? [{ ...z, series: n }, novo] : [novo]; }); grava({ andando: { ...a, ex } }); }
      }, volta);
    });
  }

  /** O número da carga se lê de dois jeitos: um halter ou os dois, com a barra ou sem. */
  const qualPeso = (id) => { const t = { halter: "Conte o peso de um halter só.", "barra livre": "Conte a barra junto: ela pesa de 10 a 20 kg." }[AP[id]]; return t ? `<p class="hint">${t}</p>` : ""; };
  /* Fazendo o treino: um exercício por vez, com o mapa em cima (feito, agora, falta). Cada série marcada é guardada na hora: dá para sair, lançar uma água e voltar. */
  function fazendo(j, procura = false) {
    const o = le(), a = o.andando; if (!a) return inicio(); const d = diaFeito(o), total = d.ex.length, cheio = (y) => (a.s[y.id] || []).length >= y.series;
    if (procura) { const k = faltaNele(d, a); j = k < 0 ? total - 1 : k; }
    j = Math.min(j, total - 1);
    const x = d.ex[j], e = T.exercicio(x.id), feitas = a.s[x.id] || [], v = T.proxima(o.feitos, x, o.perfil, hoje()), n = Math.max(x.series, feitas.length), peso = Boolean(e.carga) || feitas.some((s) => s[0]) || v.carga > 0 || e.id.includes("mochila"), pronto = feitas.length >= x.series, prox = [...d.ex.keys()].map((k) => (j + 1 + k) % total).find((k) => k !== j && !cheio(d.ex[k]));
    const un = e.conta === "s" ? "segundos" : e.conta === "m" ? "minutos" : "repetições", ult = T.ultimaVez(o.feitos, x.id), min = T.minutosFeitos({ ...a, pausa: (a.pausa || 0) + (Date.now() - (a.ult || a.ini) > 18e5 ? Date.now() - (a.ult || a.ini) : 0), ult: 0 }, Date.now()), estado = (y, k) => (cheio(y) ? "feito" : k === j ? "agora" : (a.s[y.id] || []).length ? "começado" : "falta");
    tela(`<div class="vd-topo"><b>Exercício ${j + 1} de ${total}</b><span>${min < 600 ? `${min} min` : ""}</span></div>
      <div class="vd-mapa" role="group" aria-label="Exercícios do treino">${d.ex.map((y, k) => `<button type="button" data-vir="${k}" class="${cheio(y) ? "ok" : ""}${k === j ? " ag" : ""}"${k === j ? ' aria-current="step"' : ""} aria-label="${k + 1}, ${esc(T.exercicio(y.id).nome)}: ${estado(y, k)}">${cheio(y) && k !== j ? ico("ok") : k + 1}</button>`).join("")}</div>
      <div class="rc-capa vd-capa">${boneco(e.des, calmo())}</div><h3>${esc(e.nome)}</h3>
      <div class="tre-par"><span>${alvoTxt(x)}</span>${sinal("tre-ex", { arg: `${a.i}:${j}` })}</div>${ult ? `<p class="rc-info">Da última vez: ${ult.map((s) => `${s[0] ? f1(s[0]) + " kg × " : ""}${f1(s[1])}`).slice(0, 4).join(", ")}</p>` : ""}${v.nota && !feitas.length ? `<p class="vd-dica">${esc(v.nota)}</p>` : ""}
      <ul class="vd-series">${Array.from({ length: n }, (_, k) => { const s = feitas[k], ant = feitas[k - 1] || feitas[feitas.length - 1]; return `<li class="${s ? "ok" : k === feitas.length ? "ag" : ""}"><b>${k + 1}ª</b>${peso ? `<label><input class="in" inputmode="decimal" data-kg="${k}" value="${f1(s ? s[0] : ant ? ant[0] : v.carga) || ""}" aria-label="Carga da série ${k + 1}, em kg"><span>kg</span></label>` : ""}<label><input class="in" inputmode="decimal" data-rp="${k}" value="${f1(s ? s[1] : v.alvo)}" aria-label="Série ${k + 1}: ${un}"><span>${e.conta === "r" ? "vezes" : e.conta === "s" ? "seg" : "min"}</span></label><button type="button" class="vd-ok" data-vok="${k}" aria-pressed="${Boolean(s)}" aria-label="Série ${k + 1} ${s ? "feita: desmarcar" : "feita"}">${ico("ok")}</button></li>`; }).join("")}</ul>${qualPeso(x.id)}
      <div class="rc-pe vd-pe"><div class="vd-pausa" id="vdPausa" hidden><span role="timer" id="vdPausaT"></span><button type="button" id="vdMais15">+15 s</button><button type="button" id="vdPulaP">Pular</button></div>
        <button class="btn primary" type="button" id="vdFaz">${!pronto ? (e.conta === "m" ? "Fiz este" : `Fiz a ${feitas.length + 1}ª série`) : prox === undefined ? "Terminar o treino" : "Próximo exercício"}</button></div>
      <div class="vd-links">${pronto || prox === undefined ? "" : `<button class="link" type="button" id="vdPula">Pular por agora</button>`}<button class="link" type="button" id="vdTrocaJa">Trocar</button>${prox === undefined && pronto ? "" : `<button class="link" type="button" id="vdAcaba">Terminar</button>`}</div>
      <details class="vd-hist"><summary>Como fazer</summary>${como(e)}</details>
      <p class="hint">Dor forte, tontura ou falta de ar? Pare.</p>`, inicio);
    treinando = true; exVolta = () => fazendo(j); acendeLuz(); $("dlg").addEventListener("close", apagaLuz, { once: true });
    const campo = (attr, k) => { const el = $("dlgBody").querySelector(`[${attr}="${k}"]`), n2 = Number(String(el?.value || "").replace(",", ".")); return Number.isFinite(n2) && n2 >= 0 && n2 < 1000 ? n2 : 0; };
    const guardaS = (l) => { const y = le(); if (y.andando) grava({ andando: { ...T.andou(y.andando, Date.now()), s: { ...y.andando.s, [x.id]: l } } }); };
    /** Carga que não existe não entra; a que dobrou de repente pede um segundo toque. */
    const cargaOk = (k) => { const kg = Number(String($("dlgBody").querySelector(`[data-kg="${k}"]`)?.value || "0").replace(",", ".")), ref = Math.max(v.carga || 0, ...feitas.map((s) => s[0])); if (kg > CARGA_MAX) { toast(`Confira a carga: até ${CARGA_MAX} kg.`); return false; } if (ref >= 5 && kg > ref * 2 && confirmou !== `${x.id}:${kg}`) { confirmou = `${x.id}:${kg}`; toast(`${f1(kg)} kg mesmo? Toque de novo para confirmar.`); return false; } return true; };
    const marca = (k) => {
      const l = [...(le().andando?.s[x.id] || [])];
      if (k < l.length) { l.splice(k, 1); fimPausa = 0; guardaS(l); return fica(() => fazendo(j)); }
      k = Math.max(k, l.length); const rp = campo("data-rp", k); if (!rp) return toast(`Quantas ${un === "repetições" ? "vezes" : un} você fez?`);
      if (!cargaOk(k)) return;
      l.push([campo("data-kg", k), rp]); guardaS(l); vibra?.();
      if (e.conta !== "m" && !(l.length >= x.series && prox === undefined)) fimPausa = Date.now() + o.plano.descanso * 1000;
      fica(() => fazendo(j));
    };
    cada("[data-vok]", (b) => marca(Number(b.dataset.vok))); cada("[data-vir]", (b) => fazendo(Number(b.dataset.vir)));
    $("dlgBody").querySelectorAll("[data-kg],[data-rp]").forEach((i) => (i.onchange = () => { const k = Number(i.dataset.kg ?? i.dataset.rp), l = [...(le().andando?.s[x.id] || [])]; if (k >= l.length) return; if (!campo("data-rp", k) || !cargaOk(k)) { if (!campo("data-rp", k)) { i.value = f1(l[k][1]); toast("Confira o número."); } return; } { l[k] = [campo("data-kg", k), campo("data-rp", k)]; guardaS(l); } }));
    $("vdFaz").onclick = () => (!pronto ? marca(feitas.length) : prox === undefined ? termina() : fazendo(prox));
    if ($("vdPula")) $("vdPula").onclick = () => { fimPausa = 0; fazendo(prox); };
    if ($("vdTrocaJa")) $("vdTrocaJa").onclick = () => { soHoje = true; escolhe(a.i, j, () => fazendo(0, true), true); };
    if ($("vdAcaba")) $("vdAcaba").onclick = () => termina();
    $("vdMais15").onclick = () => { fimPausa = Math.max(fimPausa, Date.now()) + 15000; descansa(); }; $("vdPulaP").onclick = () => { fimPausa = 0; clearInterval(relogio); $("vdPausa").hidden = true; };
    if (fimPausa > Date.now()) descansa();
  }
  function descansa() {
    const mostra = () => { const h = $("vdPausa"); if (!h) return clearInterval(relogio); const r = Math.ceil((fimPausa - Date.now()) / 1000); h.hidden = false; h.classList.toggle("ja", r <= 0); if (r <= 0) { clearInterval(relogio); $("vdPausaT").textContent = "Pode ir!"; vibra?.(); return; } $("vdPausaT").innerHTML = `Descanse <b>${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}</b>`; };
    clearInterval(relogio); mostra(); if (fimPausa > Date.now()) relogio = setInterval(mostra, 500);
  }
  /** Marcou de treinar junto: a pessoa escolhe se o treino dela muda para a mesma parte do corpo. */
  function junto({ data, tipo }, volta) {
    pessoa = ""; const o = le(), dia = new Date(data + "T12:00:00").getDay(), nome = T.TIPOS_DE_DIA.find((x) => x[0] === tipo)[1], cap = (t) => t[0].toUpperCase() + t.slice(1), na = [0, 6].includes(dia) ? "No" : "Na";
    if (!o.plano) { tela(`<h3>${cap(DIA_CHEIO[dia])}, ${ddmm(data)}: ${nome}</h3><p class="rc-info">Você vai. Falta montar o seu treino.</p><div class="rc-pe"><button class="btn primary" type="button" id="jtMonta">Montar meu treino</button><button class="link" type="button" id="jtNao">Agora não</button></div>`, volta); $("jtMonta").onclick = () => perguntas(null, volta); $("jtNao").onclick = volta; return; }
    const r = T.encaixaDia(o.plano, o.perfil, dia, tipo); if (r.jeito === "igual") { volta(); return toast(`${na} ${DIA_CHEIO[dia]} você já treina ${nome.toLowerCase()}.`); }
    const agora = o.plano.dias.find((d) => d.dia === dia), diz = r.jeito === "trocou" ? `${cap(agora.foco)} vai para ${DIA_CHEIO[r.de]}.` : r.jeito === "mudou" ? `Sai de ${DIA_CHEIO[r.de]} e vem para ${DIA_CHEIO[dia]}.` : r.jeito === "montou" ? `Entra no lugar de ${agora.foco.toLowerCase()}.` : `Vira mais um dia na sua semana.`;
    tela(`<h3>Treinar igual ao grupo?</h3><div class="rc-heroi"><small>${cap(DIA_CHEIO[dia])}</small><b>${nome}</b><p>${diz} As séries continuam as do seu nível.</p></div><div class="rc-pe"><button class="btn primary" type="button" id="jtSim">Ajustar meu treino</button><button class="btn" type="button" id="jtNao">Deixar como está</button></div>`, volta);
    $("jtNao").onclick = volta;
    $("jtSim").onclick = () => { if (o.andando) return toast("Termine o treino que está em andamento primeiro."); tira(`${na} ${DIA_CHEIO[dia]}: ${nome.toLowerCase()}, toda semana.`, () => grava({ perfil: { ...o.perfil, dias: Math.min(6, r.plano.dias.length) }, plano: r.plano }), volta); };
  }
  /** Um treino que chegou pelo grupo: a pessoa vê, e escolhe em que dia ele entra. */
  function recebe(t, de, volta) {
    pessoa = ""; const o = le(), r = T.adaptaTreino(t.ex.map((x) => x.id), o.perfil), dias = o.plano?.dias || []; if (!r.ex.length) return toast("Esse treino não serve no lugar onde você treina.");
    const pronto = () => { aba = "treino"; inicio(); };
    tela(`<h3>Treino de ${esc(de)}</h3><p class="rc-info">${esc(t.foco)}. ${r.trocados ? `Mudei ${r.trocados} ${r.trocados === 1 ? "exercício" : "exercícios"} para servir para você.` : "As séries são as do seu nível."}</p>
      <ul class="rc-pratos">${r.ex.map((x) => `<li class="rc-prato"><span class="rc-abre">${boneco(T.exercicio(x.id).des, true)}<span class="rc-tx"><b>${esc(T.exercicio(x.id).nome)}</b><small>${alvoTxt(x)}</small></span></span></li>`).join("")}</ul>
      ${dias.length ? `<h4>Em que dia ele entra?</h4><p class="rc-info">Ele fica no lugar do treino que está nesse dia.</p><div class="vd-form">${dias.map((d, i) => `<button type="button" class="btn" data-vrec="${i}">${DIA_CHEIO[d.dia][0].toUpperCase()}${DIA_CHEIO[d.dia].slice(1)} · ${esc(d.foco)}</button>`).join("")}</div>` : `<div class="rc-pe"><button type="button" class="btn primary" id="vdRec">Usar este treino</button></div>`}`, volta);
    cada("[data-vrec]", (b) => { const i = Number(b.dataset.vrec); if (o.andando?.i === i) return toast("Termine o treino que está em andamento primeiro."); tira(`Treino de ${de} posto na ${DIA_CHEIO[dias[i].dia]}.`, () => mudaDia(i, (y) => { y.ex = r.ex; y.foco = t.foco; }), pronto); });
    if ($("vdRec")) $("vdRec").onclick = () => tira(`Treino de ${de} pronto para usar.`, () => grava({ plano: { dias: [{ dia: new Date(hoje() + "T12:00:00").getDay(), nome: "Treino A", foco: t.foco, ex: r.ex }], descanso: T.volume(o.perfil).descanso, desde: hoje() } }), pronto);
  }
  function termina(assim = false) {
    const o = le(), a = o.andando; if (!a) return inicio(); const d = diaFeito(o), resta = d.ex.filter((x) => (a.s[x.id] || []).length < x.series), ex = d.ex.filter((x) => a.s[x.id]?.length).map((x) => ({ id: x.id, s: a.s[x.id] }));
    if (!ex.length) { tela(`<h3>Nada marcado ainda</h3><p class="rc-info">Toque no ✓ da série que você fez.</p><button class="btn primary" type="button" id="vdVolta">Continuar o treino</button><button class="btn" type="button" id="vdCanc">Cancelar o treino</button>`, () => fazendo(0, true)); $("vdVolta").onclick = () => fazendo(0, true); $("vdCanc").onclick = () => tira("Treino cancelado.", () => grava({ andando: null })); return; }
    if (resta.length && !assim) { tela(`<h3>${resta.length === 1 ? "Falta 1 exercício" : `Faltam ${resta.length} exercícios`}</h3><ul class="rc-pratos">${resta.map((x) => `<li class="rc-prato"><button type="button" class="rc-abre" data-vir="${d.ex.indexOf(x)}">${boneco(T.exercicio(x.id).des, true)}<span class="rc-tx"><b>${esc(T.exercicio(x.id).nome)}</b><small>${(a.s[x.id] || []).length} de ${series(x.series)}</small></span>${ico("chev")}</button></li>`).join("")}</ul><button class="btn primary" type="button" id="vdVolta">Voltar ao treino</button><button class="btn" type="button" id="vdAssim">Terminar assim mesmo</button>`, () => fazendo(0, true)); cada("[data-vir]", (b) => fazendo(Number(b.dataset.vir))); $("vdVolta").onclick = () => fazendo(0, true); $("vdAssim").onclick = () => termina(true); return; }
    fimPausa = 0;
    const min = T.minutosFeitos(a, Date.now()), f = { id: String(a.ini), data: diaDe(a.ult || Date.now()), i: a.i, nome: d.nome, foco: d.foco, min, ...(!resta.length && !a.curto ? { tudo: true } : {}), ex }, subiu = ex.filter((x) => { const u = T.ultimaVez(o.feitos, x.id); return u && Math.max(...x.s.map((s) => s[0])) > Math.max(...u.map((s) => s[0])); }).length;
    grava({ feitos: [...o.feitos, f], andando: null }); const n = T.naSemana(le().feitos, hoje()).length, nSer = ex.reduce((t, x) => t + x.s.length, 0);
    const parcial = !a.curto && nSer * 2 < d.ex.reduce((t, x) => t + x.series, 0), feito = parcial ? "Treino parcial" : "Treino feito";   // v426: menos da metade das séries não se anuncia como treino inteiro
    tela(`<div class="rc-capa vd-festa"><i class="emo" aria-hidden="true">💪</i></div><h3>${feito}</h3><div class="rc-conta"><div><b>${min}</b><small>${min === 1 ? "minuto" : "minutos"}</small></div><div><b>${nSer}</b><small>${nSer === 1 ? "série" : "séries"}</small></div><div><b>${n}/${o.plano.dias.length}</b><small>na semana</small></div></div>
      ${subiu ? `<p class="rc-info">Você subiu a carga em ${subiu} ${subiu === 1 ? "exercício" : "exercícios"}.</p>` : ""}${a.curto ? `<p class="rc-info">Você veio mesmo sem vontade. Já conta na semana.</p>` : ""}<button class="btn primary" type="button" id="vdFim">Pronto</button>${a.curto ? `<button class="btn" type="button" id="vdResto">Animei: fazer o resto</button>` : ""}${quem() ? "" : `<button class="btn" type="button" id="vdPosta">Postar o meu treino</button>${praOGrupo ? `<button class="btn" type="button" id="vdGrupo">👥 Contar no meu grupo</button>` : ""}`}<button class="btn vd-apaga" type="button" id="vdNao">Foi teste: apagar</button>`, inicio);
    if ($("vdPosta")) $("vdPosta").onclick = () => postar({ rotulo: feito, emoji: "💪", estilo: "app", lista: ex.map((x) => T.exercicio(x.id).nome), numero: String(min), unidade: min === 1 ? "minuto" : "minutos", titulo: d.foco, frase: subiu ? "E hoje eu subi a carga." : "Mais um para a conta.", numeros: [[String(ex.length), ex.length === 1 ? "exercício" : "exercícios"], [String(nSer), nSer === 1 ? "série" : "séries"], [`${n}/${o.plano.dias.length}`, "na semana"]] }, inicio);
    if ($("vdGrupo")) $("vdGrupo").onclick = async () => { const b = $("vdGrupo"); b.disabled = true; const foi = await praOGrupo(); if (!b.isConnected) return; if (foi) b.textContent = "✓ Contado no grupo"; else b.disabled = false; };
    if ($("vdResto")) $("vdResto").onclick = () => { const y = le(), { curto: _, ...resto } = a; grava({ feitos: y.feitos.filter((z) => z.id !== f.id), andando: { ...resto, ult: Date.now(), ex: y.plano.dias[a.i].ex } }); fazendo(0, true); };
    $("vdFim").onclick = inicio; $("vdNao").onclick = () => tira("Treino apagado.", () => grava({ feitos: le().feitos.filter((y) => y.id !== f.id) }));
  }

  /* As perguntas: uma coisa por tela, e nas duas primeiras um toque já leva adiante. O que falta aparece ao lado do campo. `soMeta` = veio das receitas: só o que muda a comida. */
  let voltaP = null;
  const CUIDADO_DELA = { gestante: "Grávida ou amamentando", doenca: "Doença do coração, rim, diabetes ou pressão alta", transtorno: "Já teve transtorno alimentar" };
  function perguntas(depois = null, volta = null) { soMeta = depois; voltaP = volta; passo = 0; semCorpo = false; mexeuDias = le().temPerfil && Boolean(le().plano); rasc = { ...le().perfil }; pergunta(); }
  const DIZ_FOCO = { geral: "Tudo por igual.", gluteo: "Um dia só para os glúteos, e o resto do corpo também treina.", pernas: "Mais dias de perna, e o resto do corpo também treina.", cima: "Mais dias de peito, costas e braços. A perna continua." };
  /** Quantos dias: o indicado marcado, a semana desenhada e o motivo em uma frase. */
  const quantosDias = (p) => { const bom = T.diasIndicados(p), n = SA.precisaDeProfissional(p) ? Math.min(3, p.dias) : p.dias, l = T.DIAS_BONS[n]; return `<h4 class="vd-h4s">Quantos dias por semana? ${sinal("tre-dias", { muda: false, arg: `${bom}:${n}` })}</h4><div class="rc-chips vd-dias">${[1, 2, 3, 4, 5, 6].map((k) => `<button type="button" class="rc-chip" data-pdias="${k}" aria-pressed="${p.dias === k}">${k}${k === bom ? "<small>indicado</small>" : ""}</button>`).join("")}</div><div class="vd-semana" role="img" aria-label="Treino: ${l.map((d) => DIA_CHEIO[d]).join(", ")}">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<span class="${l.includes(d) ? "on" : ""}">${DIAS[d]}</span>`).join("")}</div><p class="rc-info">${p.dias > bom + 1 ? "Dá para fazer. Se o cansaço apertar, tire um dia." : T.porDosDias(n)}</p>`; };
  ensina("tre-dias", (a) => { const [bom, n] = String(a || "3:3").split(":").map(Number); return { titulo: "Quantos dias treinar", valor: `${bom} dias por semana`, por: `${T.porDosDias(n)} Constância vale mais que quantidade: ${bom} dias toda semana rendem mais que 6 em uma semana e nenhum na outra.`, base: "Colégio Americano de Medicina do Esporte: 2 a 3 dias para quem começa, 3 a 4 para quem já treina e 4 a 5 para quem treina há anos.", ate: "Quando ficar fácil fechar todas as semanas, dá para pôr mais um dia.", nota: "Quer treinar mais? Pode. Só não deixe a mesma parte do corpo sem descanso." }; });
  /** Treino pronto, falta a comida: um toque monta a semana ou o mês pela meta que saiu das mesmas respostas. Quem já tem comida montada segue direto para o treino. */
  function agoraComida() {
    const o = le(), m = o.temPerfil && SA.perfilCompleto(o.perfil) ? SA.metaDoDia(o.perfil) : null; if (quem() || !m?.kcal || dados().slots.some((s) => s.data >= hoje())) return false;
    tela(`<div class="rc-heroi">${boneco("agacha", calmo())}<small>Treino pronto</small><b>E a comida?</b><p>O app monta os pratos para a sua meta: <b>${milhar(m.kcal)} kcal</b> e <b>${m.prot} g</b> de proteína por dia.</p><button class="btn primary" type="button" id="acSem">Montar a comida da semana</button><button class="btn" type="button" id="acMes">Montar a do mês</button><button class="link" type="button" id="acNao">Agora não, ver o treino</button></div>`, inicio);
    const vai = (per) => { $("toast").hidden = true; semana.montaPelaMeta("", per); };   // o aviso do treino não cobre a próxima pergunta
    $("acSem").onclick = () => vai("semana"); $("acMes").onclick = () => vai("mes"); $("acNao").onclick = () => inicio(); return true;
  }
  function pergunta() {
    const p = rasc, dela = nomeDela(), nome = esc(dela), campo = (id, rot, v, un) => `<label class="f">${rot}<span class="vd-un"><input class="in" id="${id}" inputmode="decimal" enterkeyhint="next" value="${v ? f1(v) : ""}"><i>${un}</i></span></label>`;
    const cartao = (attr, k, rot, dica, des, on) => `<button type="button" class="vd-cartao" ${attr}="${k}" aria-pressed="${Boolean(on)}"><i class="emo" aria-hidden="true">${des}</i><b>${rot}</b><small>${dica}</small></button>`, sabe = le().temPerfil;
    const onde = () => `<h3>Onde ${dela ? nome : "você"} vai treinar?</h3><div class="vd-cartoes">${cartao("data-plocal", "casa", "Em casa", "Sem precisar de aparelho", "🏠", sabe && p.local === "casa")}${cartao("data-plocal", "academia", "Na academia", "Com máquinas e pesos", "🏋️", sabe && p.local === "academia")}</div>`;
    const quer = () => `<h3>O que ${dela ? nome : "você"} quer?</h3><div class="vd-cartoes um">${SA.OBJETIVOS.map(([k, n]) => cartao("data-pobj", k, n, { perder: "Queimar mais, sem perder força", ganhar: "Ficar mais forte e maior", manter: "Ter disposição todo dia" }[k], { perder: "🔥", ganhar: "💪", manter: "❤️" }[k], sabe && p.objetivo === k)).join("")}</div>`;
    const corpoDela = () => `<h3>Sobre ${dela ? nome : "você"}</h3><div class="rc-chips grande vd-dois" id="pSexo">${chip("data-psexo", "f", "Mulher", p.sexo === "f")}${chip("data-psexo", "m", "Homem", p.sexo === "m")}</div><div class="vd-tres" id="pCampos">${campo("pIdade", "Idade", p.idade, "anos")}${campo("pPeso", "Peso", p.peso, "kg")}${campo("pAltura", "Altura", p.altura, "cm")}</div>${sinal("tre-dados", { muda: false })}${soMeta || le().temPerfil ? "" : `<button class="link" type="button" id="pPula">Prefiro não dizer</button>`}`;
    const oFoco = () => `<h3>Qual parte ${dela ? `${nome} quer` : "você quer"} treinar mais?</h3><p class="rc-info" id="cpDiz">${DIZ_FOCO[p.foco]}</p>${desenhaCorpo(p.sexo, p.foco)}${chips("data-pfoco", SA.FOCOS, (k) => p.foco === k).replace("rc-chips", "rc-chips cp-op")}`;
    const jeito = () => `<h3>${dela ? `A semana de ${nome}` : "Sua semana"}</h3>
        ${soMeta ? (le().plano ? "" : `<h4>Quantos dias você treina?</h4>${chips("data-pdias", [[1, "Quase nada"], [3, "3 dias"], [4, "4 ou 5"], [6, "6 ou mais"]], (k) => (k === 1 ? p.dias <= 1 : k === 3 ? p.dias === 2 || p.dias === 3 : k === 4 ? p.dias === 4 || p.dias === 5 : p.dias >= 6))}`) : `<h4>Já treina?</h4>${chips("data-pnivel", SA.NIVEIS.map(([k, n]) => [k, { medio: "Há 6 meses", forte: "Há 2 anos", atleta: "É atleta" }[k] || n]), (k) => p.nivel === k)}${quantosDias(p)}`}
        ${dela ? "" : `<h4>Como é o seu dia?</h4>${chips("data-prot", SA.ROTINAS, (k) => p.rotina === k)}`}`;
    const cuida = () => `<h3>Para ser seguro</h3><h4>Algum destes é o caso?</h4><div class="rc-chips">${SA.CUIDADOS.map(([k, n]) => chip("data-pcui", k, dela ? CUIDADO_DELA[k] || n : n, p.cuidados.includes(k))).join("")}${chip("data-pcui", "", "Nenhum", !p.cuidados.length)}</div>
        ${soMeta ? "" : `<h4>Sente dor em algum lugar?</h4><div class="rc-chips">${SA.DORES.map(([k, n]) => chip("data-pdor", k, n, p.dores.includes(k))).join("")}${chip("data-pdor", "", "Não", !p.dores.length)}</div>`}
        ${dela ? "" : `${p.objetivo === "manter" || semCorpo || !PL.limitesDoAlvo(p) ? "" : `<h4>Com quanto quer ficar?</h4>${campo("pAlvo", "Se quiser, escreva o peso", p.alvo, "kg")}`}
        <h4>Vai usar suplemento?</h4><div class="rc-chips">${SA.SUPLEMENTOS.map(([k, n]) => chip("data-pusa", k, n, p.usa.includes(k))).join("")}${chip("data-pusa", "", "Não", p.suplemento === "nao")}</div>${p.usa.includes("creatina") ? `<p class="hint">Quem tem problema no rim não deve usar creatina.</p>` : ""}`}
        <p class="hint">${seguro} Ao continuar, você deixa o app guardar aqui para fazer as contas.</p>`;
    const telas = soMeta ? [quer, corpoDela, jeito, cuida] : [onde, quer, corpoDela, oFoco, jeito, cuida], n = telas.length, agora = telas[passo], fim = passo === n - 1;
    const num = (id) => Number(String($(id)?.value || "").replace(",", "."));
    const guardaCampos = () => { const m = {}; if ($("pPeso")) Object.assign(m, { idade: $("pIdade").value, peso: $("pPeso").value, altura: num("pAltura") > 0 && num("pAltura") < 3 ? num("pAltura") * 100 : $("pAltura").value }); if ($("pAlvo")) m.alvo = $("pAlvo").value; rasc = SA.limpaPerfil({ ...rasc, ...m }); };
    tela(`<div class="vd-passo"><small>Passo ${passo + 1} de ${n}</small><div class="rc-prog vd-prog" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i <= passo ? "on" : ""}"></i>`).join("")}</div></div>${agora()}${agora === onde || agora === quer ? "" : `<div class="rc-pe"><button class="btn primary" type="button" id="pSegue">${!fim ? "Continuar" : soMeta ? "Ver minha meta" : "Montar o treino"}</button></div>`}`, () => { guardaCampos(); if (passo) { passo--; pergunta(); } else if (soMeta) soMeta(false); else if (voltaP) voltaP(); else inicio(); });
    const de = (attr, fn) => cada(`[${attr}]`, (b) => { guardaCampos(); fn(b.getAttribute(attr)); fica(pergunta); $("dlgBody").querySelector(`[${attr}="${b.getAttribute(attr)}"]`)?.focus({ preventScroll: true }); }), alt = (l, x) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
    de("data-prot", (v) => { rasc.rotina = v; }); de("data-pdias", (v) => { rasc.dias = Number(v); mexeuDias = true; }); de("data-pnivel", (v) => { rasc.nivel = v; if (!mexeuDias) rasc.dias = T.diasIndicados(rasc); }); de("data-pfoco", (v) => { rasc.foco = v; }); cada("[data-pzona]", (z) => { rasc.foco = z.dataset.pzona; fica(pergunta); }); de("data-pusa", (v) => { rasc.usa = v ? alt(rasc.usa, v) : []; rasc.suplemento = v ? (rasc.usa.length ? "sim" : "") : "nao"; }); de("data-pcui", (v) => { rasc.cuidados = v ? alt(rasc.cuidados, v) : []; }); de("data-pdor", (v) => { rasc.dores = v ? alt(rasc.dores, v) : []; });
    // Marca sem redesenhar: o que já foi digitado fica como está.
    cada("[data-psexo]", (b) => { if (rasc.foco === SA.focoSugerido(rasc.sexo)) rasc.foco = SA.focoSugerido(b.dataset.psexo); rasc.sexo = b.dataset.psexo; $("dlgBody").querySelectorAll("[data-psexo]").forEach((x) => x.setAttribute("aria-pressed", x === b)); $("pSexo").nextElementSibling?.matches(".vd-erro") && $("pSexo").nextElementSibling.remove(); });
    cada("[data-plocal]", (b) => { rasc.local = b.dataset.plocal; passo++; pergunta(); }); cada("[data-pobj]", (b) => { if (rasc.objetivo !== b.dataset.pobj) rasc.alvo = 0; rasc.objetivo = b.dataset.pobj; passo++; pergunta(); });
    if (!$("pSegue")) return;
    const campos = [...$("dlgBody").querySelectorAll(".vd-un input")]; campos.forEach((c, i) => { c.oninput = () => c.removeAttribute("aria-invalid"); c.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); campos[i + 1] ? campos[i + 1].focus() : $("pSegue").click(); } }; });
    if ($("pPula")) $("pPula").onclick = () => { if (rasc.foco === SA.focoSugerido(rasc.sexo)) rasc.foco = "geral"; rasc = { ...rasc, sexo: "", idade: 0, peso: 0, altura: 0, alvo: 0 }; semCorpo = true; passo++; pergunta(); };
    $("pSegue").onclick = () => {
      guardaCampos(); if (agora === corpoDela) semCorpo = false;
      if (agora === corpoDela) {
        if (!rasc.sexo) return erra($("pSexo"), "Toque em Mulher ou Homem.");
        const ruim = [["pIdade", rasc.idade, "a idade, de 12 a 100 anos"], ["pPeso", rasc.peso, "o peso, em kg"], ["pAltura", rasc.altura, "a altura, em centímetros"]].filter((x) => !x[1]); campos.forEach((c) => c.toggleAttribute("aria-invalid", false));
        if (ruim.length) { ruim.forEach((x) => $(x[0]).setAttribute("aria-invalid", "true")); return erra($("pCampos"), ruim.length > 1 ? "Preencha os campos marcados." : `Confira ${ruim[0][2]}.`); }
      }
      if (!fim) { passo++; return pergunta(); }
      if (!semCorpo && !SA.perfilCompleto(rasc)) { passo = telas.indexOf(corpoDela); pergunta(); return $("pSegue").click(); }
      const o = le(), medidas = !rasc.peso || o.medidas[o.medidas.length - 1]?.peso === rasc.peso ? o.medidas : [...o.medidas.filter((m) => m.data !== hoje()), SA.limpaMedida({ ...o.medidas.find((m) => m.data === hoje()), data: hoje(), peso: rasc.peso })];
      const quero = rasc.objetivo === "manter" ? 0 : rasc.alvo, lim = PL.limitesDoAlvo(rasc); if (quero && lim && (quero < lim[0] || quero > lim[1])) { $("pAlvo")?.setAttribute("aria-invalid", "true"); return erra($("pAlvo")?.closest("label"), `Para esta altura, escolha de ${f1(lim[0])} a ${f1(lim[1])} kg.`); }
      if (quero && lim && (rasc.objetivo === "ganhar" ? quero <= rasc.peso : quero >= rasc.peso)) { $("pAlvo")?.setAttribute("aria-invalid", "true"); return erra($("pAlvo")?.closest("label"), `Para ${rasc.objetivo === "ganhar" ? "ganhar músculo, escolha mais" : "perder gordura, escolha menos"} que ${f1(rasc.peso)} kg.`); }   // senão o objetivo virava o contrário sem avisar
      { const y = o.perfil; rasc = PL.comAlvo({ ...rasc, alvo: y.alvo, alvoDe: y.alvoDe }, quero); }
      if (rasc.objetivo !== o.perfil.objetivo) rasc.kcalSua = 0;   // mudou o objetivo: o número antigo não serve mais
      if (!soMeta && SA.precisaDeProfissional(rasc) === "gestante") return tira(SA.avisoDeSaude(rasc), () => grava({ perfil: rasc, medidas, plano: null, andando: null }), () => { if (!quem()) aba = "corpo"; inicio(); });
      if (soMeta) { grava({ ...comTreino(rasc), medidas }); const f = soMeta; soMeta = null; return f(true); }
      fora = false; tira(guardou(o, o.plano ? "Treino novo montado." : "Treino montado."), () => grava({ perfil: rasc, medidas, plano: { ...T.montaTreino(rasc), desde: hoje() }, ...encerra(o) }), () => { aba = "treino"; if (!le().plano || !agoraComida()) inicio(); });
      const av = SA.avisoDeSaude(rasc); if (av) toast(av);
    };
  }

  /* ---------- Corpo e metas ---------- */
  let supAberto = false;
  /** O peso que a pessoa salvou, grande e com a data. Sem ele aqui, parecia que o app não tinha guardado. */
  const pesoAgora = (o) => {
    const u = o.medidas[o.medidas.length - 1], kg = u?.peso || o.perfil.peso; if (!kg) return ""; const ult = (k) => [...o.medidas].reverse().find((m) => m[k])?.[k];
    const g = ult("gordura"), mu = ult("musculo");
    return `<div class="rc-conta" id="vdPeso"><div><b>${f1(kg)}</b><small>${!u ? "kg" : u.data === hoje() ? "kg hoje" : `kg em ${ddmm(u.data)}`}</small></div>${g ? `<div><b>${f1(g)}%</b><small>de gordura</small></div>` : ""}${mu ? `<div><b>${f1(mu)}</b><small>kg de músculo</small></div>` : ""}</div>`;
  };
  function corpo() {
    const o = le(), m = SA.metaDoDia(o.perfil), d = SA.mudouDesde(o.medidas), av = SA.avisoDeSaude(o.perfil), com = dados().protPorDia || 0, mudou = (v, un) => (v === null || !v ? "" : `<div><b>${v > 0 ? "+" : "−"}${f1(Math.abs(v))}</b><small>${un}</small></div>`), mud = [mudou(d.peso, "kg de peso"), mudou(d.gordura, "% de gordura"), mudou(d.musculo, "kg de músculo")].join("");
    tela(`<h3>Meu dia</h3>${abas()}
      ${!m ? `<div class="rc-heroi"><b>Quanto comer por dia?</b><p>Conte seu peso, altura e idade e veja a sua meta.</p><button class="btn primary" type="button" id="vdMeta">Calcular minha meta</button></div>`
        : `<div class="rc-heroi"><small>${m.sua ? "A meta que você escolheu" : "Sua meta por dia"}${m.kcal && !m.sua ? `, para ${SA.OBJETIVOS.find((x) => x[0] === m.objetivo)[1].toLowerCase()}` : ""}</small>${m.kcal ? `<b class="rc-num">${m.kcal.toLocaleString("pt-BR")} kcal</b>` : ""}${av ? `<p>${esc(av)}</p>` : ""}<button class="btn" type="button" id="vdMeta">Mudar meus dados</button><div class="tre-par">${m.kcal ? sinal("tre-kcal", { arg: "corpo", muda: false }) : ""}${SA.limitesDaMeta(o.perfil) ? `<button class="link" type="button" id="vdSuaMeta">${m.sua ? "Mudar os meus números" : "Já tenho a minha meta"}</button>` : ""}</div></div>
          ${m.kcal && m.prot ? `<div class="tre-dois"><button type="button" data-pq="tre-prot"><b>${m.prot} g</b><small>de proteína</small>${ico("chev")}</button>${m.agua ? `<button type="button" data-pq="tre-agua"><b>${f1(m.agua)} L</b><small>de água</small>${ico("chev")}</button>` : ""}</div>` : ""}${m.kcal ? `<p class="hint">${NOTA}</p>` : ""}`}
      <div class="tre-par"><h4>Meu peso</h4>${sinal("tre-medidas", { muda: false })}</div>${pesoAgora(o)}${mud ? `<p class="rc-info">Desde ${ddmm(d.desde)}</p><div class="rc-conta">${mud}</div>` : ""}
      <button class="btn" type="button" id="vdMedir">Anotar peso ou bioimpedância</button>
      ${o.medidas.length ? `<details class="vd-hist"><summary>Todas as medidas (${o.medidas.length})</summary><ul class="rc-ing">${[...o.medidas].reverse().map((x) => `<li><span>${ddmm(x.data)} · ${f1(x.peso)} kg${x.gordura ? ` · ${f1(x.gordura)}% gordura` : ""}${x.musculo ? ` · ${f1(x.musculo)} kg músculo` : ""}</span><button type="button" class="link" data-vmx="${x.data}" aria-label="Apagar a medida de ${ddmm(x.data)}">Apagar</button></li>`).join("")}</ul></details>` : ""}
      ${m && (!m.motivo || m.motivo === "magro") ? `<details class="vd-hist" id="vdSup"${supAberto || o.perfil.suplemento === "sim" ? " open" : ""}><summary>Whey e creatina</summary><p>Você usa?</p>${chips("data-vsup", [["sim", "Uso ou quero usar"], ["nao", "Não"]], (k) => o.perfil.suplemento === k)}${o.perfil.suplemento === "sim" ? `${chips("data-vusa", SA.SUPLEMENTOS, (k) => SA.usaSupl(o.perfil, k))}<ul class="vd-sup">${SA.sobreSuplementos(o.perfil, com).map((x) => `<li><b>${x.nome}</b><p>${esc(x.texto)}</p>${x.lanca ? `<button type="button" class="link" data-vlanca="${x.nome}">Comprei: lançar o valor</button>` : ""}</li>`).join("")}</ul>` : ""}</details>` : ""}
      ${m?.prot ? `<details class="vd-hist"><summary>Proteína gastando pouco</summary><p>Quanto custam 20 g de proteína.</p><ul class="rc-ing">${proteinaBarata(precos(), evitar()).slice(0, 5).map((x) => `<li><span>${esc(nomeCurto(x.ing))} · ${esc(textoDaMedida(x.ing, x.qtd))}</span><b>${brl(x.preco)}</b></li>`).join("")}</ul></details>` : ""}
      ${o.temPerfil || o.medidas.length ? `<button class="btn vd-apaga" type="button" id="vdZera">Apagar meus dados do corpo</button>` : ""}`);
    ligaAbas(); $("vdMeta").onclick = () => perguntas(() => { aba = "corpo"; inicio(); }); if ($("vdSuaMeta")) $("vdSuaMeta").onclick = () => suaMeta(); $("vdMedir").onclick = () => medir();
    cada("[data-vmx]", (b) => tira("Medida apagada.", () => { const y = le(), l = y.medidas.filter((x) => x.data !== b.dataset.vmx); grava({ medidas: l, perfil: SA.semAMedida(y.perfil, y.medidas, l) }); }));
    cada("[data-vsup]", (b) => fica(() => { supAberto = true; grava({ perfil: { ...le().perfil, suplemento: b.dataset.vsup } }); corpo(); })); cada("[data-vusa]", (b) => fica(() => { const y = le().perfil, l = SA.SUPLEMENTOS.map((x) => x[0]).filter((k) => SA.usaSupl(y, k)), k = b.dataset.vusa, n = l.includes(k) ? l.filter((x) => x !== k) : [...l, k]; grava({ perfil: { ...y, suplemento: n.length ? "sim" : "nao", usa: n } }); corpo(); })); cada("[data-vlanca]", (b) => lancaSuplemento(b.dataset.vlanca));
    if ($("vdZera")) $("vdZera").onclick = () => tira("Dados do corpo apagados.", () => grava({ perfil: SA.semCorpo(le().perfil), medidas: [] }));
  }
  /** Quem já tem os números (do nutricionista, do treinador) põe aqui. Fora do que é seguro, o app diz até onde vai. */
  function suaMeta(volta = () => { aba = "corpo"; inicio(); }) {
    const p = le().perfil, m = SA.metaDoDia(p), c = SA.metaCalculada(p), l = SA.limitesDaMeta(p); if (!l) return volta(); const mil = (v) => v.toLocaleString("pt-BR");
    const campo = (id, rot, v, un, [a, b]) => `<label class="f">${rot}<span class="vd-un"><input class="in" id="${id}" inputmode="numeric" value="${v}" aria-describedby="${id}D"><i>${un}</i></span><small id="${id}D">De ${mil(a)} a ${mil(b)}</small></label>`;
    tela(`<h3>A sua meta</h3><p class="rc-info">Tem os números do nutricionista? Ponha aqui.</p>
      <form id="smForm" class="vd-form" autocomplete="off">${campo("smKcal", "Calorias por dia", m.kcal, "kcal", l.kcal)}${campo("smProt", "Proteína por dia", m.prot, "g", l.prot)}<div class="rc-pe"><button class="btn primary" type="submit">Usar estes números</button></div></form>
      ${m.sua ? `<button class="btn" type="button" id="smVolta">Voltar para a calculada: ${mil(c.kcal)} kcal</button>` : ""}`, volta);
    const poe = (frase, x) => tira(frase, () => { grava({ perfil: { ...le().perfil, ...x } }); }, volta);
    if ($("smVolta")) $("smVolta").onclick = () => poe("Meta calculada de volta.", { kcalSua: 0, protSua: 0 });
    $("smForm").addEventListener("submit", (ev) => {
      ev.preventDefault(); const n = (id) => Number($(id).value.replace(/\D/g, "")), k = n("smKcal"), g = n("smProt"), fora = (v, [a, b]) => v < a || v > b;
      if (fora(k, l.kcal)) { $("smKcal").focus(); return toast(`Para o seu corpo, use de ${mil(l.kcal[0])} a ${mil(l.kcal[1])} kcal.`); }
      if (fora(g, l.prot)) { $("smProt").focus(); return toast(`Para o seu corpo, use de ${l.prot[0]} a ${l.prot[1]} g de proteína.`); }
      poe("Meta guardada.", { kcalSua: k === c.kcal ? 0 : k, protSua: g === c.prot ? 0 : g });
    });
  }
  function medir(volta = null) {
    let certeza = 0; const u = le().medidas.slice(-1)[0], c = (id, rot, un, v = "") => `<label class="f">${rot}<span class="vd-un"><input class="in" id="${id}" inputmode="decimal" value="${v}"><i>${un}</i></span></label>`;
    tela(`<h3>Anotar medidas</h3><button class="btn" type="button" id="mFoto">${ico("camera")}Ler a foto da bioimpedância</button><p class="hint">A foto é lida no seu aparelho e não é guardada. Confira os números antes de salvar.</p>
      <form id="mForm" class="vd-form" autocomplete="off">${c("mPeso", "Peso", "kg", u ? f1(u.peso) : "")}${c("mGord", "Gordura (se souber)", "%")}${c("mMusc", "Músculo (se souber)", "kg")}<div class="rc-pe"><button class="btn primary" type="submit">Salvar</button></div></form>`, volta || inicio);
    $("mFoto").onclick = () => { const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.onchange = async () => { if (!f.files?.[0]) return; toast("Lendo a foto…"); try { const r = SA.leBioimpedancia(await lerFoto(f.files[0])); if (!$("mForm")) return; const poe = (id, v) => { if (v) $(id).value = f1(v); }; poe("mPeso", r.peso); poe("mGord", r.gordura); poe("mMusc", r.musculo); toast(r.peso || r.gordura || r.musculo ? "Li o que consegui. Confira antes de salvar." : "Não consegui ler. Digite os números."); } catch { toast("Não consegui ler a foto agora. Digite os números."); } }; f.click(); };
    $("mForm").addEventListener("submit", (ev) => {
      ev.preventDefault(); const m = SA.limpaMedida({ data: hoje(), peso: $("mPeso").value, gordura: $("mGord").value, musculo: $("mMusc").value });
      if (!m.peso) { $("mPeso").focus(); return toast("Digite o peso, de 30 a 300 kg."); } if ($("mGord").value.trim() && !m.gordura) { $("mGord").focus(); return toast("A gordura vai de 3 a 65%."); } if ($("mMusc").value.trim() && !m.musculo) { $("mMusc").focus(); return toast("O músculo vai de 10 a 120 kg."); }
      const era = u?.peso || le().perfil.peso; if (era && Math.abs(m.peso - era) > era * 0.15 && certeza !== m.peso) { certeza = m.peso; return toast(`${f1(m.peso)} kg mesmo? Antes eram ${f1(era)} kg. Toque em Salvar de novo.`); }   // 180 no lugar de 80 dobrava a meta
      const o = le(), kcal = SA.metaDoDia(o.perfil)?.kcal, nova = SA.metaDoDia({ ...o.perfil, peso: m.peso, gordura: m.gordura || o.perfil.gordura })?.kcal; if (!volta) { aba = "corpo"; fora = false; } tira(`Peso salvo: ${f1(m.peso)} kg.${kcal && nova && nova !== kcal ? ` Sua meta agora é ${milhar(nova)} kcal.` : ""}`, () => grava({ medidas: [...o.medidas.filter((x) => x.data !== m.data), m], perfil: { ...o.perfil, peso: m.peso, gordura: m.gordura || o.perfil.gordura } }), volta || inicio);
    });
  }

  /* ---------- Vitórias ---------- */
  const situacao = () => { const o = le(), r = V.vitoriasDaSemana(o.vit, { ...dados(), hoje: hoje(), feitos: o.feitos, treinosPorSemana: o.plano?.dias.length || 3 }); if (r.completa && !o.vit.semanas.includes(r.semana)) grava({ vit: { ...o.vit, semanas: [...o.vit.semanas, r.semana] } }); return { ...r, vit: le().vit }; };
  const marcadoHoje = (o) => Boolean(o.plano?.dias.some((d) => d.dia === new Date(hoje() + "T12:00:00").getDay()));
  const doDia = () => { const o = le(); return V.vitoriaDoDia({ ...dados(), hoje: hoje(), feitos: o.feitos, treinoHoje: marcadoHoje(o) }); };
  function vitorias() {
    const dd = doDia(), r = situacao(), n = V.seguidas(r.vit.semanas, hoje()), rec = r.completa ? V.receitaDoMerito(r.semana, { evitar: evitar() }) : null;
    tela(`<h3>Vitórias</h3>${abas()}
      ${r.completa ? `<div class="rc-heroi vd-merito"><small>Semana cumprida</small><b>Você se organizou e merece um gostinho.</b>${rec ? `<button type="button" class="rc-abre vd-doce" id="vdDoce"><i class="emo" aria-hidden="true">${desenhoDaReceita(rec.nome)}</i><span class="rc-tx"><b>${esc(rec.nome)}</b><small>${rec.min} min</small></span>${ico("chev")}</button>` : ""}<button class="btn" type="button" id="vdPostaS">Postar a minha semana</button></div>`
        : r.itens.length ? `<div class="rc-heroi"><small>Nesta semana</small><b class="rc-num">${r.itens.filter((x) => x.ok).length} de ${r.itens.length}</b><p>${r.itens.every((x) => x.ok) ? "Tudo em dia. No domingo sai a sua receita especial." : "Cumpra tudo até domingo e ganhe uma receita especial."}</p>${sinal("tre-vit")}</div>` : `<div class="rc-heroi"><b>O que você quer cumprir na semana?</b><p>Escolha abaixo. Ao cumprir, o app sugere uma receita especial.</p></div>`}
      <section class="vd-hoje${dd.completo ? " ok" : ""}" aria-label="Hoje"><b>${dd.completo ? "Hoje: dia completo" : "Hoje"}</b><ul>${dd.itens.map((x) => `<li class="${x.ok ? "ok" : ""}">${x.ok ? ico("ok") : ""}${x.nome}<span class="so-leitor">${x.ok ? ": feito" : ": falta"}</span></li>`).join("")}</ul></section>
      ${n > 1 ? `<p class="rc-info">${ico("fogo")} ${n} semanas seguidas.</p>` : ""}
      ${r.itens.length ? `<ul class="vd-vits">${r.itens.map((x) => `<li class="${x.ok ? "ok" : ""}"><span class="rc-ck" aria-hidden="true">${ico("ok")}</span><span class="rc-tx"><b>${esc(x.nome)}</b>${x.de > 1 ? `<small>${x.tem} de ${x.de}</small>` : ""}</span>${x.id === "sua" ? `<button type="button" class="link" id="vdSuaOk">${x.ok ? "Desmarcar" : "Cumpri"}</button>` : ""}</li>`).join("")}</ul>` : ""}
      <h4 id="vdMetas">Escolha as suas</h4><div class="rc-chips">${Object.entries(V.METAS).map(([k, t]) => chip("data-vmeta", k, t, r.vit.metas.includes(k))).join("")}</div>
      <form id="vdSuaF" class="vd-linha" autocomplete="off"><input class="in" id="vdSua" maxlength="60" placeholder="Outra, com as suas palavras" aria-label="Uma meta com as suas palavras" value="${esc(r.vit.sua)}"><button class="btn" type="submit">${r.vit.sua ? "Mudar" : "Pôr"}</button></form>${r.vit.sua ? `<button type="button" class="link" id="vdSuaX">Tirar "${esc(r.vit.sua)}"</button>` : ""}`);
    ligaAbas(); const vit = (m) => grava({ vit: { ...le().vit, ...m } });
    cada("[data-vmeta]", (b) => fica(() => { const l = le().vit.metas, k = b.dataset.vmeta; vit({ metas: l.includes(k) ? l.filter((x) => x !== k) : [...l, k] }); vitorias(); }));
    $("vdSuaF").addEventListener("submit", (ev) => { ev.preventDefault(); vit({ sua: $("vdSua").value.trim(), suaFeita: "" }); vitorias(); });
    if ($("vdSuaOk")) $("vdSuaOk").onclick = () => { vit({ suaFeita: le().vit.suaFeita === r.semana ? "" : r.semana }); vitorias(); };
    if ($("vdSuaX")) $("vdSuaX").onclick = () => tira("Meta tirada.", () => vit({ sua: "", suaFeita: "" }));
    if ($("vdPostaS")) $("vdPostaS").onclick = () => postar({ rotulo: "Semana cumprida", emoji: "🏆", ...(n > 1 ? { numero: String(n), unidade: "semanas" } : {}), titulo: n > 1 ? `${n} semanas seguidas em dia` : "Cumpri a minha semana", frase: "Fiz tudo o que combinei comigo." }, vitorias);
    if ($("vdDoce")) $("vdDoce").onclick = () => abreReceita(rec.id, vitorias);
  }

  return {
    deFora: (fn) => { fora = true; fn(); }, fechou: () => { fora = false; pessoa = ""; },
    abrir: (qual = "") => { fora = false; pessoa = ""; if (qual) aba = qual; inicio(); },
    meta: () => { const o = le(); return o.temPerfil ? SA.metaDoDia(o.perfil) : null; },
    junto, rotulo: () => rotulo(), pedeMeta: (depois) => perguntas(depois), usaSuplemento: () => SA.usaSupl(le().perfil, "whey"),
    /** Para o Início: o treino marcado para hoje (ou parado no meio) e a semana cumprida que a pessoa ainda não viu. */
    hoje: () => { const o = le(), p = o.plano, fez = o.feitos.some((f) => f.data === hoje()), marcado = marcadoHoje(o), r = situacao(); return { treino: o.andando ? (() => { const d = diaFeito(o), k = Math.max(0, faltaNele(d, o.andando)); return { nome: `${k + 1} de ${d.ex.length}: ${T.exercicio(d.ex[k].id).nome}`, andando: true }; })() : marcado && !fez && !T.treinoMarcado(p, o.feitos, hoje()).falta ? { nome: p.dias[T.treinoMarcado(p, o.feitos, hoje()).i].foco, andando: false } : null, vitoria: r.completa && r.vit.visto !== r.semana, semana: r.semana, diaCompleto: doDia().completo }; },
    comi: () => comi(), comiFalado: (txt) => { const y = C.entendeComida(txt, C.minhasComidas(le().comeu)); confereComida(y.itens, y.sobrou); }, mexi: () => mexi(), medir: () => { aba = "corpo"; medir(); }, plano: () => meuPlano(), monta: () => { aba = "treino"; mudar(); }, pessoas: () => { aba = "treino"; pessoas(); }, temPlano: () => Boolean(le().plano), temMeta: () => Boolean(le().temPerfil), treinoDia: () => treinoDeHoje(le()), peso: () => le().medidas.slice(-1)[0] || null, feitos: () => le().feitos.length, dias: () => le().plano?.dias || [], naSemana: () => new Set(T.naSemana(le().feitos, hoje()).map((f) => f.data)).size, comidasDeHoje: () => [...new Map(numerosDoDia().lista.map((x) => [x.nome, x])).values()], recebe: (t, de, volta) => recebe(t, de, volta), /** O treino de hoje, feito e marcado no app: null se não houve. */
    feitoHoje: () => { const o = le(), f = o.feitos.filter((x) => x.data === hoje()).pop(); return f ? { tudo: Boolean(f.tudo), foco: f.foco || o.plano?.dias[f.i]?.foco || f.nome, min: f.min, ex: f.ex.map((x) => ({ id: x.id, series: x.s.length, max: Math.max(...x.s.map((s) => s[1])) })) } : null; }, contaCalorias: () => numerosDoDia().r.conta,
    /** Quanto ainda cabe hoje, para o tamanho do prato nas receitas. null = sem conta de calorias. */
    resta: () => { const { r } = numerosDoDia(); return r.conta ? { kcal: r.alvo, resta: r.falta } : null; },
    pratoFeito, comeuReceita: (x) => { const id = anota(x); return () => semEssa(id); },
    /** Para o Início: o anel do dia. Só para quem já tem a meta calculada. */
    anelDoDia: () => { const { r } = numerosDoDia(); return r.conta ? { html: anel(r.pct, `<b>${r.pct}%</b>`, "mini"), frase: C.situacaoDaDieta(r).passou ? `Passou ${milhar(C.situacaoDaDieta(r).passou)} kcal da meta` : r.falta ? `Ainda cabem ${milhar(r.falta)} kcal` : "Meta do dia completa", dica: [r.alvoP ? `${r.prot} de ${r.alvoP} g de proteína` : "", r.alvoC ? `${r.copos} de ${r.alvoC} copos` : ""].filter(Boolean).join(" · ") } : null; },
    viuVitoria: (s) => grava({ vit: { ...le().vit, visto: s } }),
  };
}
