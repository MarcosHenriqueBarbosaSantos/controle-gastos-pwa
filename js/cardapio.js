/* ---------- Receitas, dentro do Mercado ----------
   Seis perguntas (para quem, que tipo de comida, quando, o que evitar, o que já tem, quanto) e sai a semana, com a compra pronta.
   As contas e as receitas estão em js/receitas.js; aqui é só a tela. O que a pessoa escolhe fica em S.prefs.cardapio. */
import { RECEITAS, emUnidades, emQuilos, INGREDIENTES, serveA, podeComer, REFEICOES, EVITAR, PANELAS, TEMPEROS, receitaDe, receitasQueServem, montaSemanas, trocasPara, itensDaCompra, precosDosIngredientes, custoDaCompra, custoPorPessoa,
  receitasComOQueTenho, ehApoio, textoDaMedida, nomeCurto, linkMaisReceitas, faixaDaSemana, fraseDoValor, compraDetalhada, fraseDoUso, marcaDaCompra, precosDaPessoa, precosDigitados, compraDoPratoAMais,
  NOME_REF, ordemDaRef, nutre, temWhey, temProteina, ehMarmita, ingredienteDoNome, limpaDespensa, quantoTem, guardaCompra, usaDaDespensa, devolveADespensa, acabando, somaDoDia, fatorDaPorcao, limpaHoras, agendaDasRefeicoes, avisosDeCozinhar, quantoComprar, VEZES, noPrato, MISTURAS, misturaDe, ehEspecial, emPedacos, porcoesMedias, porcaoNaDieta, pedacos } from "./receitas.js";
import { passosDe, trensDe, medidaDeCozinha, nivelDe, NIVEIS, esperaDe, comecaNaVespera } from "./preparo.js";
import { entendeCozinha, receitasParaAgora, refQueServe, ehOPrato } from "./cozinha.js";
import { criaEstoque, naoChega, daParaReceita } from "./estoque.js";
import { livro, procura, falouDePrato, amostra, embaralha, capituloDe, quantasReceitas, CAPITULOS, FILTROS } from "./livro.js";
import { desenhoDaCompra, desenhoDaReceita } from "./desenhos.js";
import { ensina, sinal } from "./porque.js";
import { criaReceber } from "./receber.js";
import { montaLote, planoDoLote, paraDescongelar, vaiAoFreezer } from "./marmita.js";

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const GRUPOS = [
  ["Básico", ["arroz", "feijao", "feijaopreto", "macarrao", "oleo", "acucar", "cafe", "trigo", "massalas", "rosca", "fuba", "flocao", "tapioca", "mandiocaf", "aveia", "lentilha", "molho", "milho", "fermento", "soja", "graobico", "pastamend", "leitecoco", "amido", "chocolate", "leitecond", "biscoito", "fermentobio", "shoyu", "dende", "whey"]],
  ["Carnes e ovos", ["ovo", "frango", "peito", "moida", "acem", "coxao", "calabresa", "bisteca", "sardinha", "atum", "tilapia", "presunto", "bacon", "costela", "lombo", "camarao", "bacalhau", "tofu"]],
  ["Leite e pão", ["leite", "mucarela", "requeijao", "parmesao", "creme", "iogurte", "margarina", "pao", "forma"]],
  ["Legumes e frutas", ["alho", "cebola", "tomate", "pimentao", "batata", "batatadoce", "cenoura", "brocolis", "abobrinha", "mandioca", "repolho", "couve", "alface", "banana", "maca", "limao"]],
  ["Mais verduras e frutas", ["abobora", "berinjela", "beterraba", "chuchu", "espinafre", "pepino", "quiabo", "vagem", "abacaxi", "laranja", "mamao", "manga", "morango"]],
  ["Outros", ["arrozint", "fradinho", "trigoquibe", "formaint", "sirio", "hamb", "coalho", "ricota", "carneseca", "salsicha", "ervilha", "cogumelo", "palmito", "azeite", "tahine", "gergelim", "mostarda", "mel", "castanha", "coco", "uvapassa", "curry", "paprica", "cominho", "oregano", "canela"]],
];
export const MERCADOS_COMUNS = ["Assaí", "Atacadão", "Carrefour", "Extra", "Pão de Açúcar", "Dia"];
const DES_REF = { c: "☕", m: "🍎", a: "🍛", l: "🥪", j: "🌙", n: "🍵", s: "🍮" }, DES_EV = { boi: "🥩", porco: "🥓", frango: "🍗", peixe: "🐟", camarao: "🦐", ovo: "🥚", leite: "🥛", gluten: "🌾" }, DES_MIS = { bife: "🥩", moida: "🍖", frango: "🍗", porco: "🥓", peixe: "🐟", ovo: "🥚", graos: "🌱" }, DES_PAN = { forno: "🔥", pressao: "🍲" };
const TEMPOS = [[0, "Tanto faz"], [20, "Até 20 min"], [40, "Até 40 min"]], VEG = ["boi", "porco", "frango", "peixe"], VEGANO = [...VEG, "ovo", "leite"];
/** Antes havia uma escolha só ("mais frango"); hoje são quantas misturas a pessoa quiser. */
const DE_ANTES = { carne: ["bife", "moida", "frango", "porco"], boi: ["bife", "moida", "porco"], frango: ["frango"] };
const MES = 28, ISO = /^\d{4}-\d{2}-\d{2}$/, entreDias = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
const todos = (l, x) => x.every((k) => l.includes(k));
const emo = (d) => `<i class="emo" aria-hidden="true">${d}</i>`;
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const diaDaSemana = (iso) => new Date(iso + "T12:00:00").getDay();

/** Deixa o cardápio guardado sempre usável: receita que não existe mais e valor estranho caem fora. */
export function limpaCardapio(c) {
  const o = c && typeof c === "object" ? c : {}, lista = (v, ok) => (Array.isArray(v) ? [...new Set(v.filter(ok))] : []);
  const refeicoes = lista(o.refeicoes, (x) => REFEICOES[x]), semana = lista(o.semana, (x) => Number.isInteger(x) && x >= 0 && x <= 6);
  return {
    orcamento: Math.min(2000, Math.max(0, Math.round(Number(o.orcamento) || 0))), pessoas: Math.min(10, Math.max(1, Math.round(Number(o.pessoas) || 1))),
    criancas: Math.min(10, Math.max(0, Math.round(Number(o.criancas) || 0))), tempo: TEMPOS.some(([t]) => t === o.tempo) ? o.tempo : 0,
    refeicoes: refeicoes.length ? refeicoes : ["a", "j"], semana: semana.length ? semana : [0, 1, 2, 3, 4, 5, 6],
    evitar: lista(o.evitar, (x) => EVITAR.some(([k]) => k === x)), naoGosto: lista(o.naoGosto, (x) => Object.hasOwn(INGREDIENTES, x)).slice(0, 30), panelas: Array.isArray(o.panelas) ? lista(o.panelas, (x) => PANELAS.some(([k]) => k === x)) : ["forno", "pressao"],
    periodo: o.periodo === "mes" ? "mes" : "semana", mes: Boolean(o.mes), inicio: ISO.test(o.inicio || "") ? o.inicio : "", gosta: Array.isArray(o.gosta) ? lista(o.gosta, (x) => MISTURAS.some(([k]) => k === x)) : [...(DE_ANTES[o.prefere] || [])], especiais: o.especiais === undefined ? [0] : lista(o.especiais, (x) => Number.isInteger(x) && x >= 0 && x <= 6),
    estilo: o.estilo === "fit" ? "fit" : "dia", soEu: Boolean(o.soEu), marmita: Boolean(o.marmita), lote: Boolean(o.lote), cozinhaEm: Number.isInteger(o.cozinhaEm) && o.cozinhaEm >= 0 && o.cozinhaEm <= 6 ? o.cozinhaEm : 0, doces: lista(o.doces, (x) => Number.isInteger(x) && x >= 0 && x <= 6), semCarne: lista(o.semCarne, (x) => Number.isInteger(x) && x >= 0 && x <= 6), peixePode: o.peixePode !== false, horas: limpaHoras(o.horas), fator: Math.min(1.7, Math.max(0.7, Number(o.fator) || 1)),
    ja: lista(o.ja, (x) => typeof x === "string" && !x.startsWith("lv.") && receitaDe(x)).slice(-120), avisar: Boolean(o.avisar), casa: lista(o.casa, (x) => INGREDIENTES[x]), semente: Number(o.semente) || 1, cabe: o.cabe !== false, aprovada: typeof o.aprovada === "string" ? o.aprovada.slice(0, 4000) : "",
    feitoLote: Boolean(o.feitoLote), slots: (Array.isArray(o.slots) ? o.slots : []).filter((s) => s && receitaDe(s.id) && NOME_REF[s.ref] && /^\d{4}-\d{2}-\d{2}$/.test(s.data || "")).slice(0, 210).map((s) => ({ data: s.data, ref: s.ref, id: s.id, feito: Boolean(s.feito), ...(s.feito && s.usou && typeof s.usou === "object" ? { usou: s.usou } : {}) })).sort((a, b) => a.data.localeCompare(b.data) || ordemDaRef(a.ref) - ordemDaRef(b.ref)),
  };
}
/** Criança conta meia porção. */
/** Quem come estes pratos: a casa toda, ou só quem faz a dieta. */
export const naMesa = (c) => (c.estilo === "fit" && c.soEu ? { pessoas: 1, criancas: 0 } : { pessoas: c.pessoas, criancas: c.criancas });
export const porcoes = (c) => naMesa(c).pessoas - 1 + (c.estilo === "fit" ? c.fator : 1) + naMesa(c).criancas / 2;
/** O que não entra num dia sem carne. */
const semCarneDe = (c) => (c.peixePode ? ["boi", "porco", "frango"] : VEG);
/** Os próximos 7 dias (ou 28, no mês) que a pessoa escolheu. Depois das 15 h, começa amanhã. */
export function datasDaSemana(hojeISO, hora, semana, n = 7) {
  const ini = hora >= 15 ? 1 : 0; return Array.from({ length: n }, (_, i) => somaDias(hojeISO, ini + i)).filter((d) => semana.includes(diaDaSemana(d)));
}

export function criaCardapio({ praOGrupo, $, esc, brl, ico, openDlg, voltaPasso, toast, toastDesfazer, hoje, prefs, salvaPrefs, mercado, mercados, escolheMercado, noMes, poeNaLista, naLista, daLista, uso, tiraDaLista, meta, pedeMeta, usaSuplemento, baixa, anotaNaLista, pratoFeito = () => {}, comeuReceita = () => {}, ouvir = null, postar = () => {}, resta = () => null, avisoNoApp = { pode: async () => false, liga: async () => {} } }) {
  let passo = 0, filtro = "", soTenho = false, mercadoTocado = "", diaVis = "", mesa = 0, ag = null, agTxt = "", agI = 0, igual = false, mesTodo = false, trocaMis = "", trocaTxt = "", trocaMais = false, trocaRef = false, ondeLista = 0;   // mesa = quantas pessoas vão comer agora (0 = as da semana)
  const maisAberto = new Set();
  const le = () => { const c = limpaCardapio(prefs().cardapio); return { ...c, evitar: [...c.evitar, ...c.naoGosto.map((k) => `i:${k}`), ...(todos(c.evitar, VEGANO) ? ["i:mel"] : []), ...(usaSuplemento() ? [] : ["whey"])] }; },   /* quem não usa whey não vê receita com whey */
    grava = (m) => { const c = { ...le(), ...m }; prefs().cardapio = c.avisar ? { ...c, avisos: avisosDe(c) } : c; salvaPrefs(); },
    avisosDe = (c) => avisosDeCozinhar(c.slots.filter((s) => s.data >= hoje() && !(c.feitoLote && "aj".includes(s.ref))), c.horas);   // a marmita já está pronta: não há o que cozinhar no dia
  /** Os avisos guardam só os próximos pratos: no mês, a fila anda quando a pessoa abre a comida. */
  const renovaAvisos = () => { const c = prefs().cardapio; if (c?.avisar && JSON.stringify(c.avisos) !== JSON.stringify(avisosDe(le()))) grava({}); };
  /* O mês é uma fila de semanas, contadas do primeiro dia. */
  const inicioDe = (c) => c.inicio && c.slots.length && c.inicio <= c.slots[0].data ? c.inicio : c.slots[0]?.data || hoje();
  const ehMes = (c) => c.mes && c.slots.length > 0, semanaDe = (c, d) => (!ehMes(c) ? 0 : Math.max(0, Math.floor(entreDias(inicioDe(c), d) / 7))), semanasDe = (c) => (c.slots.length ? semanaDe(c, c.slots[c.slots.length - 1].data) + 1 : 1);
  const nomeDo = (c) => (ehMes(c) ? "Comida do mês" : "Comida da semana"), fimDe = (c, n) => somaDias(inicioDe(c), n * 7 + 6);
  /** Até que dia vai a compra que está na tela: a semana escolhida, ou o mês todo. */
  const ateQuando = (c, dia) => (!ehMes(c) || mesTodo ? "" : fimDe(c, semanaDe(c, dia > hoje() ? dia : hoje())));
  /** O valor é por semana: compra que cobre três semanas pode custar três vezes. */
  const limiteDe = (c, ate) => c.orcamento * Math.max(1, (ate ? semanaDe(c, ate) : semanasDe(c) - 1) - semanaDe(c, hoje()) + 1);
  const despensa = () => limpaDespensa(prefs().despensa, hoje()), gravaDesp = (d) => estoque.poe(d);
  const evitarEm = (c, data) => (data && c.semCarne.includes(diaDaSemana(data)) ? [...new Set([...c.evitar, ...semCarneDe(c)])] : c.evitar);
  /** O que ainda vai para a panela: o que já foi feito e o que ficou para trás não entra mais na compra. */
  const porFazer = (c, ate = "") => c.slots.filter((s) => !s.feito && s.data >= hoje() && (!ate || s.data <= ate)).map((s) => s.id);
  const metaFit = (c) => (c.estilo === "fit" ? meta() : null);
  /** Quem precisa de muita comida come mais vezes: o prato fica de um tamanho que dá para comer. */
  const vezesPara = (kcal) => (kcal > 3200 ? 6 : kcal > 2600 ? 5 : 4);
  const alterna = (l, x) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  const precos = () => { const m = mercados(); return { ...precosDosIngredientes(m.atual, m.base), ...precosDigitados(daLista()) }; };
  const abas = `<div class="mot-abas rc-abas" role="group" aria-label="Mercado"><button type="button" id="rcLista" aria-pressed="false">Lista</button><button type="button" aria-pressed="true">Receitas</button></div>`;
  /** `volta`: o que o Voltar (o de cima e o do celular) faz nesta tela. Sem ele, fecha o Mercado. */
  const ateODia = (iso) => `${["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][diaDaSemana(iso)]}, ${iso.slice(8)}/${iso.slice(5, 7)}`, fimDaSemana = (c) => c.slots.map((s) => s.data).sort().pop() || "";
  let caixaDe = null;   /* a compra que está na tela: { ids, semana, casa, ver }. O quadro "por que este valor" faz a conta dela. */
  /* ---------- Entender e mudar: por que estes pratos, por que este valor, por que este tamanho (js/porque.js) ---------- */
  ensina("com-semana", () => {
    const c = le(), fim = fimDaSemana(c), ds = [...new Set(c.slots.map((s) => s.data))]; if (!fim) return null;
    const m = metaFit(c), casa = c.pessoas + c.criancas > 1, quem = c.estilo === "fit" && c.soEu ? "você" : `${c.pessoas} ${c.pessoas === 1 ? "adulto" : "adultos"}${c.criancas ? ` e ${c.criancas} ${c.criancas === 1 ? "criança" : "crianças"}` : ""}`, semIsto = EVITAR.filter(([k]) => c.evitar.includes(k)).map(([, n]) => n.toLowerCase()), pref = MISTURAS.filter(([k]) => c.gosta.includes(k)).map(([, n]) => n.toLowerCase()).join(", "), p = ehMes(c) ? "mês" : "semana", art = ehMes(c) ? "O" : "A";
    return { titulo: "Por que estes pratos?", valor: `${c.slots.length} ${c.slots.length === 1 ? "prato" : "pratos"} em ${ds.length} ${ds.length === 1 ? "dia" : "dias"}`,
      por: `O app escolheu pelas suas respostas: comida ${c.estilo === "fit" ? "fit" : "do dia a dia"} para ${quem}${pref ? `, com mais ${pref}` : ""}${semIsto.length ? `, sem ${semIsto.join(", ")}` : ""}. ${m?.kcal ? fraseDaMeta(c, m) : `Cada adulto come uma porção${c.criancas ? ", e criança, meia" : ""}.`}`,
      ate: fim < hoje() ? `Terminou ${ateODia(fim)}. Monte de novo para continuar.` : `${art} ${p} vai até ${ateODia(fim)}. Depois, você monta de novo.`,
      mudar: [...(fim >= hoje() && !($("dlg").open && $("dlgBody").querySelector(".rc-dias")) ? [{ nome: `Ver ${ehMes(c) ? "o mês" : "a semana"} e trocar pratos`, fn: () => { fora = false; inicio(); } }] : []), { nome: `Montar ${ehMes(c) ? "outro mês" : "outra semana"}`, fn: () => { if (!$("dlg").open) fora = true; comeca(); } }, ...(c.estilo === "fit" && casa ? [{ nome: c.soEu ? "Fazer para a casa toda" : "Fazer só para mim", fn: () => { grava({ soEu: !c.soEu }); fora = false; inicio(); toast(c.soEu ? "Agora a compra conta a casa toda." : "Agora a compra conta só você."); } }] : []), ...(m ? [{ nome: "Mudar a minha meta", fn: () => pedeMeta(() => { fora = false; metaMudou(); inicio(); }) }] : [])],
      nota: `Para trocar só um prato, toque em Trocar ao lado dele.${m && !m.kcal ? "" : m ? " As calorias mudam um pouco de um dia para o outro: o que vale é a semana." : ""}` };
  });
  ensina("com-compra", () => {
    if (!caixaDe) return null; const c = le(), { ids, semana } = caixaDe, d = compraDetalhada(ids, { ...opcoesDaConta(c), pessoas: caixaDe.pessoas }), fim = caixaDe.ate || fimDaSemana(c), lim = semana ? limiteDe(c, caixaDe.ate || "") : 0, oque = semana && caixaDe.ate !== undefined && ehMes(c) && !caixaDe.ate ? "O mês" : "A semana", x = d.compra.filter((y) => y.parte < 0.7).sort((a, b) => b.centavos - b.usado - a.centavos + a.usado)[0], dif = Math.round((lim - d.total) * 100) / 100; if (!d.compra.length) return null;
    return { titulo: "Por que este valor?", valor: brl(d.total), por: `O mercado vende o pacote inteiro, e é por ele que você paga.${x ? ` Exemplo: ${x.nome}. ${semana ? oque : "A receita"} ${fraseDoUso(x).replace(/^Usa/, "usa")}.` : ""} O que sobra fica para outras refeições.`,
      conta: [[semana ? `O que você usa ${oque === "O mês" ? "no mês" : "na semana"}` : "O que você usa na receita", brl(d.usado)], ["O que sobra em casa", brl(d.sobra)], ["Total no mercado", brl(d.total)]],
      ate: semana ? `Vale para os pratos de hoje até ${ateODia(fim)}.` : "Vale para esta receita, para o tanto de gente que você marcou.",
      mudar: [...(caixaDe.ver ? [{ nome: "Ver item por item", fn: caixaDe.ver }] : []), ...(semana ? [{ nome: "Mudar quanto quero gastar", fn: () => { passo = 2; perguntas(); } }] : [])],
      nota: `${semana && c.orcamento ? `Você quis gastar até ${brl(c.orcamento)}${ehMes(c) ? ` por semana${lim > c.orcamento ? `, ou ${brl(lim)} até lá` : ""}` : ""}: ${dif >= 0 ? `sobram ${brl(dif)}` : `passou ${brl(-dif)}`}. ` : ""}É uma estimativa: preço de referência de São Paulo, ou o que você já pagou. Fora da conta: ${TEMPEROS}.` };
  });
  ensina("com-prato", () => {
    const m = meta(); if (!m?.kcal || !pratoDe) return null; const { nome, kc, pr, medida, daSemana, refaz } = pratoDe;
    return { titulo: "Por que este tanto?", valor: `${kc.toLocaleString("pt-BR")} kcal`, por: `${daSemana ? "O tamanho do prato segue a sua meta e as refeições que você faz no dia." : "É o tamanho que cabe no que ainda falta comer hoje."} Aqui, ${tamanhoDoPrato(medida)} de ${nome}, com ${pr} g de proteína.`,
      ate: `Sua meta é de ${m.kcal.toLocaleString("pt-BR")} kcal por dia. A conta recomeça todo dia.`, mudar: [{ nome: "Mudar a minha meta", fn: () => pedeMeta(() => { metaMudou(); refaz(); }) }] };
  });
  ensina("com-valor", () => {
    const c = le(), v = Number($("rcOrc")?.value) || c.orcamento, ds = datasDaSemana(hoje(), new Date().getHours(), c.semana), f = faixaDe(c, ds); if (!ds.length) return null;
    return { titulo: "Quanto separar para a comida?", valor: brl(v), por: `Para o que você respondeu, o mínimo é perto de ${brl(f.minimo)}, e ${brl(f.variado)} já dão para variar os pratos. O app monta a semana dentro do valor que você escolher.`,
      ate: `Vale para a comida de ${ateODia(ds[0])} até ${ateODia(ds[ds.length - 1])}.`, mudar: [{ nome: "Mudar quem come e as refeições", fn: () => { passo = 0; perguntas(); } }], nota: noMes() > 0 ? `Este mês você já gastou ${brl(noMes())} no mercado.` : "" };
  });
  ensina("com-casa", () => ({ titulo: "Para que marcar?", por: "O que está marcado fica fora da compra da semana, e o app procura receitas com ele. O que sobra das compras entra aqui sozinho.", ate: "Fica marcado até você desmarcar, ou tocar em Acabou." }));
  let pratoDe = null;
  const tela = (html, volta = null) => { openDlg(`<div id="rcRoot" class="rcx">${volta ? `<button type="button" class="link rc-volta" id="rcVoltar">‹ Voltar</button>` : ""}${html}</div>`); voltaPasso(volta); if ($("rcVoltar")) $("rcVoltar").onclick = () => volta(); $("dlg").scrollTop = 0; if ($("rcLista")) $("rcLista").onclick = () => mercado(); };
  const estoque = criaEstoque({ $, esc, tela: (h, v) => tela(h, v), cada: (s, f) => cada(s, f), toastDesfazer, prefs, salvaPrefs, hoje, grava: (m) => grava(m), casa: () => le().casa, anotaNaLista, daLista, ouvir, sinal });
  estoque.cozinha(() => { soTenho = true; tenho(() => estoque.abrir()); });
  ensina("com-estoque", () => ({ titulo: "Como o estoque funciona?", por: "Pagou a compra da lista? A embalagem inteira entra aqui. Tocou em Já fiz na receita? O app desconta o que ela usa.", ate: "Verdura, carne e leite saem depois de 10 dias. O resto fica até acabar.", nota: "É uma conta aproximada: se não bater com o armário, toque no item e corrija." }));
  const cada = (sel, fn) => $("dlgBody").querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
  /* Receber gente (js/receber.js): os nomes de quem vem ficam só neste aparelho. */
  const receber = () => criaReceber({ $, esc, brl, emo, chip, toast, hoje, tela: (h, v) => tela(h, v), cada: (s, f) => cada(s, f), fecha: () => inicio(), le: () => { try { return JSON.parse(localStorage.getItem("cg-visita")); } catch { return null; } }, grava: (v) => { try { localStorage.setItem("cg-visita", JSON.stringify(v)); } catch { /* vale só agora */ } },
    opcoes: () => { const c = le(); return { evitar: c.evitar, panelas: c.panelas, casa: c.casa, precos: precos(), despensa: quantoTem(despensa()) }; }, tempo: (r) => tempoDe(r), detalhe: (ids, n) => compraDetalhada(ids, { ...opcoesDaConta(le()), pessoas: n }), abreReceita: (id, volta, quem) => receita(id, -1, volta, quem), compras: (ids, n, volta) => { mesa = n; confere(ids, volta, false); },
    manda: async (texto) => { try { if (navigator.share) await navigator.share({ text: texto }); else { await navigator.clipboard.writeText(texto); toast("Copiado. Cole no WhatsApp ou onde preferir."); } } catch (e) { if (e?.name !== "AbortError") toast("Não deu para enviar daqui. Tente de novo."); } } }).abrir();
  const chip = (attr, k, rot, on, des = "") => `<button type="button" class="rc-chip" ${attr}="${esc(k)}" aria-pressed="${Boolean(on)}">${des ? emo(des) : ""}${esc(rot)}</button>`;
  const quando = (d) => { const n = `${DIAS[diaDaSemana(d)]} ${d.slice(8)}/${d.slice(5, 7)}`; return d === hoje() ? `Hoje, ${n}` : d === somaDias(hoje(), 1) ? `Amanhã, ${n}` : n[0].toUpperCase() + n.slice(1); };
  /** Com doença, a meta de proteína é do médico: a semana não puxa para mais proteína. */
  const proteica = (c) => c.estilo === "fit" && (!meta() || meta().prot > 0);
  const opcoesDaConta = (c) => ({ pessoas: mesa || porcoes(c), casa: c.casa, precos: precos(), despensa: quantoTem(despensa()), proteico: proteica(c) });

  let fora = false;   /* aberto direto numa tela de dentro, pela área Comida: o Voltar dela fecha e devolve a pessoa à área */
  function inicio() {
    if (fora) { fora = false; return $("dlg").close(); }
    mesa = 0; renovaAvisos();
    const c = le(); if (!c.slots.length) { tela(`<h3>Comida da semana ou do mês</h3>${abas}${barraAgora()}
      <div class="rc-heroi"><span class="rc-pratinhos" aria-hidden="true"><i class="emo">🍛</i><i class="emo">🥗</i><i class="emo">🍗</i><i class="emo">🍮</i></span><b>O que comer?</b><p>Três perguntas, e o app monta os pratos e a compra.</p><button class="btn primary" type="button" id="rcMontar">Montar a semana ou o mês</button></div>${avisoAcabando()}${atalhos()}`); return ligaInicio(); }
    const mes = ehMes(c), todosDias = [...new Set(c.slots.map((s) => s.data))], vis = todosDias.includes(diaVis) ? diaVis : todosDias.find((d) => d >= hoje()) || todosDias[0], sem = semanaDe(c, vis), dias = mes ? todosDias.filter((d) => semanaDe(c, d) === sem) : todosDias, passou = todosDias[todosDias.length - 1] < hoje();
    const ate = ateQuando(c, vis), limite = limiteDe(c, ate), ids = porFazer(c, ate), compra = compraDetalhada(ids, opcoesDaConta(c)), total = compra.total, sobra = Math.round((limite - total) * 100) / 100, temTudo = !compra.compra.length, estaSem = sem === semanaDe(c, hoje()), velha = mes && fimDe(c, sem) < hoje();
    const jaFoi = c.aprovada && c.aprovada === marcaDaCompra(compra.compra) && naLista() > 0, m = metaFit(c), num = m?.kcal ? (d) => { const x = somaDoDia(c.slots.filter((s) => s.data === d && s.ref !== "s"), c.fator); return `<small>${x.kcal.toLocaleString("pt-BR")} kcal · ${x.prot} g de proteína</small>`; } : () => "";
    caixaDe = { ids, semana: true, ate, pessoas: opcoesDaConta(c).pessoas, ver: () => confere(porFazer(le(), ate), inicio, true, ate) };
    const paraQue = !mes ? "para a semana" : mesTodo ? "para o mês todo" : `${semanaDe(c, ate) > semanaDe(c, hoje()) ? `${semanaDe(c, ate) - semanaDe(c, hoje()) + 1} semanas, ` : ""}até ${ateODia(ate)}`, qualCompra = mes ? `<div class="rc-chips rc-quanto" role="group" aria-label="Comprar para quanto tempo">${chip("data-mt", "", "Por semana", !mesTodo)}${chip("data-mt", "1", "O mês todo", mesTodo)}</div>` : "";
    const daCompra = velha && !mesTodo ? "" : `<div class="rc-heroi">${qualCompra}<small>${temTudo ? `Compra ${paraQue}` : `Falta comprar ${paraQue}, estimado`}</small><b class="rc-num">${temTudo ? "Tudo em casa" : brl(total)}</b>
        ${temTudo ? "" : `${sobra < 0 ? `<p class="neg">${brl(-sobra)} acima dos ${brl(limite)}</p>` : ""}${jaFoi ? `<p class="rc-jafoi">${ico("ok")}Já está na sua lista</p>` : ""}
        <button class="btn primary" type="button" id="rcPor">Ver o que vou comprar</button>${sinal("com-compra")}`}</div>`;
    const dosDias = `${mes ? `<div class="rc-sems" role="group" aria-label="Semana do mês">${Array.from({ length: semanasDe(c) }, (_, n) => { const d = todosDias.filter((x) => semanaDe(c, x) === n); return d.length ? `<button type="button" data-rsem="${d.find((x) => x >= hoje()) || d[0]}" aria-pressed="${n === sem}"><b>Semana ${n + 1}</b><small>${d[0].slice(8)}/${d[0].slice(5, 7)} a ${d[d.length - 1].slice(8)}/${d[d.length - 1].slice(5, 7)}</small></button>` : ""; }).join("")}</div>` : ""}<div class="rc-dias" role="group" aria-label="Dia da semana">${dias.map((d) => { const l = c.slots.filter((s) => s.data === d); return `<button type="button" data-rdia="${d}" aria-pressed="${d === vis}" class="${l.every((s) => s.feito) ? "feito" : ""}" aria-label="${quando(d)}"><small>${d === hoje() ? "hoje" : DIAS[diaDaSemana(d)]}</small><b>${Number(d.slice(8))}</b></button>`; }).join("")}</div>
      <div class="rc-diac"><h4 class="rc-dia${vis === hoje() ? " hoje" : ""}">${quando(vis)}</h4>${c.semCarne.includes(diaDaSemana(vis)) ? `<span class="rc-tag">sem carne</span>` : ""}${num(vis)}</div><ul class="rc-pratos">${c.slots.map((s, i) => (s.data === vis ? prato(s, i) : "")).join("")}</ul>
      ${sinal("com-semana")}`;
    tela(`<div class="tre-par rc-topo"><h3>${nomeDo(c)}</h3><button class="link" type="button" id="rcCancela">Cancelar ${mes ? "o mês" : "a semana"}</button></div>${abas}
      ${passou ? `<div class="rc-heroi"><b>${mes ? "Este mês" : "Esta semana"} já passou</b><p>O que sobrou em casa já entra na conta.</p><button class="btn primary" type="button" id="rcMontar">Montar ${mes ? "outro mês" : "outra semana"}</button></div>` : `${jaFoi || temTudo ? "" : daCompra}`}
      ${avisoProibido(c)}${passou ? "" : cartaoLote(c, vis)}${c.feitoLote ? "" : avisoVespera(c)}${avisoAcabando()}
      ${dosDias}${!passou && (jaFoi || temTudo) ? daCompra : ""}${barraAgora()}
      ${passou ? "" : `${velha ? "" : `<button class="btn" type="button" id="rcOutros">Trocar todos os pratos ${mes && !estaSem ? `da semana ${sem + 1}` : "desta semana"}</button>`}<div class="rc-dois"><button type="button" id="rcLembra">${ico("agenda")}<span>Me lembrar de cozinhar</span></button><button type="button" id="rcMontar">${ico("lista")}<span>Mudar as escolhas</span></button></div>`}${atalhos()}`);
    ligaInicio();
    cada("[data-rdia]", (b) => { diaVis = b.dataset.rdia; const y = $("dlg").scrollTop; inicio(); $("dlg").scrollTop = y; $("dlgBody").querySelector(`[data-rdia="${diaVis}"]`)?.focus({ preventScroll: true }); });
    cada("[data-rsem]", (b) => { diaVis = b.dataset.rsem; const y = $("dlg").scrollTop; inicio(); $("dlg").scrollTop = y; $("dlgBody").querySelector(`[data-rsem="${diaVis}"]`)?.focus({ preventScroll: true }); });
    cada("[data-mt]", (b) => { mesTodo = Boolean(b.dataset.mt); const y = $("dlg").scrollTop; inicio(); $("dlg").scrollTop = y; });
    if ($("rcProib")) $("rcProib").onclick = trocaProibidos;
    if ($("rcVesp")) $("rcVesp").onclick = () => { const i = Number($("rcVesp").dataset.i); receita(le().slots[i].id, i); };
    if ($("rcLote")) $("rcLote").onclick = () => lote(vis);
    if ($("rcOutros")) $("rcOutros").onclick = () => trocaSemana(sem);
    if ($("rcPor")) $("rcPor").onclick = () => confere(porFazer(le(), ate), inicio, true, ate);
    if ($("rcLembra")) $("rcLembra").onclick = lembrar;
    $("rcCancela").onclick = () => cancelar();
    cada("[data-prato]", (b) => receita(c.slots[Number(b.dataset.prato)].id, Number(b.dataset.prato)));
    cada("[data-troca]", (b) => comecaTroca(Number(b.dataset.troca)));
  }
  /** Cancela a semana inteira: os pratos saem, e os itens dela que ainda não foram pegos saem da lista. Um toque desfaz tudo. */
  function cancelar() {
    const antes = prefs().cardapio, volta = antes.aprovada ? tiraDaLista() : null, oque = ehMes(le()) ? "Mês cancelado" : "Semana cancelada";
    mesTodo = false; grava({ slots: [], inicio: "", aprovada: "" }); inicio();
    toastDesfazer(volta?.n ? `${oque}. ${volta.n} ${volta.n === 1 ? "item saiu" : "itens saíram"} da lista.` : `${oque}.`, () => { prefs().cardapio = antes; volta?.desfaz(); salvaPrefs(); if ($("rcRoot")) inicio(); });
  }
  /** Pratos por fazer com algo que a pessoa passou a evitar depois de montar a semana. */
  const proibidos = (c) => c.slots.flatMap((s, i) => (!s.feito && s.data >= hoje() && !serveA(receitaDe(s.id), { evitar: evitarEm(c, s.data) }) ? [i] : []));
  const avisoProibido = (c) => { const n = proibidos(c).length; return n ? `<div class="rc-acaba"><span><b>${n === 1 ? "1 prato tem" : `${n} pratos têm`} algo que você evita</b><small>${esc(receitaDe(c.slots[proibidos(c)[0]].id).nome)}${n > 1 ? " e outros" : ""}</small></span><button type="button" class="btn sm" id="rcProib">Trocar</button></div>` : ""; };
  function trocaProibidos() {
    const c = le(), l = proibidos(c), novo = new Map(), usados = new Set(c.slots.map((s) => s.id));
    for (const i of l) { const s = c.slots[i], op = { ref: s.ref, evitar: evitarEm(c, s.data), panelas: c.panelas, tempo: c.tempo }, t = trocasPara([s], 0, { ...c, ...opcoesDaConta(c), orcamento: c.orcamento, evitar: op.evitar, mais: amostra(Number(s.data.replace(/-/g, "")) + i, { ...op, tem: temEmCasa(c) }) }).find((x) => !usados.has(x.id)); if (t) { novo.set(i, t.id); usados.add(t.id); } }
    mudaSlots(novo.size < l.length ? "Troquei o que deu. O resto saiu." : "Pratos trocados.", (x) => x.flatMap((s, i) => (novo.has(i) ? [{ data: s.data, ref: s.ref, id: novo.get(i), feito: false }] : l.includes(i) ? [] : [s])));
  }
  /** O prato de amanhã que precisa começar hoje: feijão de molho, sorvete no congelador. */
  const avisoVespera = (c) => { const s = c.slots.find((x) => !x.feito && x.data === somaDias(hoje(), 1) && comecaNaVespera(receitaDe(x.id))); return s ? `<div class="rc-acaba"><span><b>Comece hoje o prato de amanhã</b><small>${esc(receitaDe(s.id).nome)}</small></span><button type="button" class="btn sm" id="rcVesp" data-i="${c.slots.indexOf(s)}">Ver como</button></div>` : ""; };
  /* Marmita: cozinhar tudo num dia só. O dia de cozinhar é o primeiro de cada semana. */
  const diaDoLote = (c, d) => somaDias(inicioDe(c), semanaDe(c, d) * 7), potesDe = (c) => naMesa(c).pessoas + naMesa(c).criancas, doLote = (c, dia) => c.slots.filter((s) => semanaDe(c, s.data) === semanaDe(c, dia));
  const cartaoLote = (c, vis) => {
    if (!c.feitoLote) return ""; const d = diaDoLote(c, vis), p = planoDoLote(doLote(c, vis), d, potesDe(c)); if (!p.potes) return ""; const tira = paraDescongelar(c.slots, diaDoLote(c, somaDias(hoje(), 1)), somaDias(hoje(), 1));
    return `<div class="rc-acaba"><span><b>${tira.length ? "Hoje à noite, tire do freezer" : `Cozinhar tudo: ${quando(d).toLowerCase()}`}</b><small>${tira.length ? `${esc([...new Set(tira.map((s) => receitaDe(s.id).nome))].join(" e "))}. Deixe na geladeira.` : `${p.potes} ${p.potes === 1 ? "marmita" : "marmitas"}, ${p.pratos.length} ${p.pratos.length === 1 ? "prato" : "pratos"}`}</small></span><button type="button" class="btn sm" id="rcLote">Ver o plano</button></div>`;
  };
  function lote(vis) {
    const c = le(), d = diaDoLote(c, vis), l = doLote(c, vis), p = planoDoLote(l, d, potesDe(c)), pote = (n) => `${n} ${n === 1 ? "pote" : "potes"}`, hs = Math.floor(p.min / 60), mi = p.min % 60; if (!p.potes) return inicio();
    tela(`<h3>Cozinhar num dia só</h3><div class="rc-heroi"><small>${quando(d)}</small><b class="rc-num">${p.potes} ${p.potes === 1 ? "marmita" : "marmitas"}</b><p>Reserve perto de ${hs ? `${hs} h${mi ? ` ${mi}` : ""}` : `${mi} min`}.</p></div>
      <h4>Comece pelo que demora mais</h4><ul class="rc-pratos">${p.pratos.map((x) => { const r = receitaDe(x.id); return `<li class="rc-prato"><button type="button" class="rc-abre" data-lote="${esc(x.id)}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><b>${esc(r.nome)}</b><small>${[x.geladeira ? `${pote(x.geladeira)} na geladeira` : "", x.freezer ? `${pote(x.freezer)} no freezer` : ""].filter(Boolean).join(" · ")}</small></span>${ico("chev")}</button></li>`; }).join("")}</ul>
      <h4>Para ficar boa até o fim</h4><ol class="rc-lote"><li>Divida nos potes ainda morno e guarde em até 2 horas.</li><li>Geladeira: coma em até 3 dias. O resto vai para o freezer no mesmo dia.</li><li>Na noite anterior, passe o pote do freezer para a geladeira.</li><li>Esquente até sair fumaça, uma vez só. Salada e molho cru vão à parte.</li><li>Vai para longe, sem geladeira? Leve em bolsa térmica com gelo.</li></ol>`, inicio);
    cada("[data-lote]", (b) => { const x = p.pratos.find((y) => y.id === b.dataset.lote), i = c.slots.findIndex((s) => s.id === x.id && !s.feito && "aj".includes(s.ref) && l.includes(s)), seu = c.estilo === "fit" ? c.fator : 1, cr = naMesa(c).criancas * x.vezes; receita(x.id, i, () => lote(vis), { a: Math.round((x.vezes * porcoes(c) + 1 - seu - cr / 2) * 100) / 100, c: cr, potes: x.potes }); });
  }
  /** Aplica a marmita numa semana de pratos. Sem receita que sirva, a semana fica como estava. */
  const comLote = (c, l, dia, semente, fora, amostras) => montaLote(l, { ...opcoesDaConta(c), dia, orcamento: c.orcamento, evitar: c.evitar, semCarne: (d) => c.semCarne.includes(diaDaSemana(d)), evitarNoDia: semCarneDe(c), prefere: gostaDe(c), fora, mais: amostras, semente, panelas: c.panelas, tempo: c.tempo });
  /** Muda os pratos da semana com Desfazer. */
  const mudaSlots = (frase, fn, depois = inicio) => { const antes = le().slots, l = antes.map((x) => ({ ...x })); grava({ slots: fn(l) }); depois(); toastDesfazer(frase, () => { grava({ slots: antes }); if ($("rcRoot")) inicio(); }); };
  const tamanhoDoPrato = (f) => (f < 0.9 ? "um pouco menos que uma porção" : f < 1.15 ? "uma porção" : f < 1.4 ? "uma porção bem servida" : f < 1.6 ? "uma porção e meia" : "quase duas porções");
  function fraseDaMeta(c, m) {
    const dias = [...new Set(c.slots.map((s) => s.data))], prot = Math.round(dias.reduce((t, d) => t + somaDoDia(c.slots.filter((s) => s.data === d && s.ref !== "s"), c.fator).prot, 0) / dias.length), falta = m.prot - prot;
    const op = [["ovo", "ovo", "2 ovos (12 g)"], ["", "atum", "1 lata de atum (28 g)"], ["leite", "leite", "1 copo grande de leite (9 g)"], ["", "soja", "40 g de proteína de soja (20 g)"]].filter(([, k]) => podeComer(k, c.evitar)).sort((a, b) => Math.abs(Number(a[2].match(/\((\d+)/)[1]) - falta) - Math.abs(Number(b[2].match(/\((\d+)/)[1]) - falta))[0];
    if (!m.prot) return `Sua meta é de ${m.kcal.toLocaleString("pt-BR")} kcal por dia: sirva ${tamanhoDoPrato(c.fator)}. A proteína quem define é o seu médico.`;
    const poucas = new Set(c.slots.filter((s) => s.ref !== "s").map((s) => s.ref)).size < 3;   // só almoço e jantar: o app não sabe o que a pessoa come no resto do dia
    if (poucas) return `Sua meta é de ${m.kcal.toLocaleString("pt-BR")} kcal e ${m.prot} g de proteína por dia: sirva ${tamanhoDoPrato(c.fator)}. Estes pratos dão uns ${prot} g; o resto vem das outras refeições.`;
    return `Sua meta é de ${m.kcal.toLocaleString("pt-BR")} kcal e ${m.prot} g de proteína por dia: sirva ${tamanhoDoPrato(c.fator)}. ${falta > 10 ? `Faltam uns ${falta} g por dia: ${op ? op[2] : "uma porção a mais"}${usaSuplemento() && !c.evitar.includes("leite") ? " ou o seu whey" : ""} ajuda.` : "A proteína está boa."}`;
  }
  const paraRepor = () => [...estoque.est().acabou, ...acabando(despensa())].filter((k, i, l) => l.indexOf(k) === i && !le().casa.includes(k) && !daLista().some((x) => ingredienteDoNome(x.nome) === k));
  const avisoAcabando = () => { const l = paraRepor(), ac = estoque.est().acabou, n = l.filter((k) => ac.includes(k)).length; return l.length ? `<div class="rc-acaba"><span><b>${n === l.length ? "Acabou" : n ? "Acabou ou está acabando" : "Está acabando"}</b><small>${esc(l.slice(0, 4).map(nomeCurto).join(", "))}</small></span><button type="button" class="btn sm" id="rcAcaba">Pôr na lista</button></div>` : ""; };
  /** A hora de cada refeição e o arquivo para o calendário do celular, que toca mesmo com o app fechado. */
  function lembrar() {
    const c = le(), refs = [...new Set(c.slots.map((s) => s.ref))].sort((a, b) => ordemDaRef(a) - ordemDaRef(b));
    tela(`<h3>Me lembrar de cozinhar</h3><p class="rc-info">A que horas você come? O celular avisa antes, a tempo de cozinhar.</p>
      <div class="vd-form">${refs.map((r) => `<label class="f">${NOME_REF[r]}<input class="in" type="time" data-hora="${r}" value="${c.horas[r]}"></label>`).join("")}</div>
      <div class="rc-pe"><button class="btn primary" type="button" id="rcAgenda">Pôr no calendário do celular</button></div><label class="rc-avisa" id="rcAvisaL" hidden><input type="checkbox" id="rcAvisa"${c.avisar ? " checked" : ""}><span>Avisar também pelo app</span></label><p class="hint">Abra o arquivo que baixar e confirme. Mudou os pratos? Faça de novo: ele atualiza.</p>`, inicio);
    const horas = () => { const h = { ...le().horas }; $("dlgBody").querySelectorAll("[data-hora]").forEach((i) => { if (i.value) h[i.dataset.hora] = i.value; }); return h; };
    $("dlgBody").querySelectorAll("[data-hora]").forEach((i) => (i.onchange = () => grava({ horas: horas() })));
    // Só aparece quando o servidor já sabe mandar este aviso: nada de prometer o que não chega.
    avisoNoApp.pode().then((ok) => { if (ok && $("rcAvisaL")) $("rcAvisaL").hidden = false; }).catch(() => {});
    $("rcAvisa").onchange = async (e) => {
      const cx = e.target, liga = cx.checked; cx.disabled = true;
      try { if (liga) await avisoNoApp.liga(); grava({ avisar: liga, horas: horas() }); toast(liga ? "Pronto. O aviso chega cerca de 1 hora antes de comer." : "Aviso do app desligado."); }
      catch (err) { cx.checked = !liga; toast(String(err?.message || err)); }
      cx.disabled = false;
    };
    $("rcAgenda").onclick = () => { grava({ horas: horas() }); const y = le(), l = y.slots.filter((s) => !s.feito && s.data >= hoje()); if (!l.length) return toast("Não há prato por fazer."); baixa(ehMes(y) ? "receitas-do-mes.ics" : "receitas-da-semana.ics", new Blob([agendaDasRefeicoes(l, y.horas, new Date().toISOString().replace(/[-:]|\.\d+/g, ""), comecaNaVespera)], { type: "text/calendar;charset=utf-8" })); uso("cardapio_lembrete"); };
  }
  /**
   * Antes de aprovar: tudo o que vai ser comprado, com a embalagem e o preço, quanto dela é usado e quanto sobra para depois. Só daqui a compra vai para a lista.
   * Tocar num item tira (ou devolve): "já tenho em casa". O total muda na hora.
   */
  let jaTemAberto = false;
  function confere(ids, volta, semana, ate = "") {
    const c = le(), d = compraDetalhada(ids, opcoesDaConta(c)), n = d.compra.length, m = mercados(), seus = new Set([...precosDaPessoa(m.atual, m.base), ...Object.keys(precosDigitados(daLista()))]), nomeM = m.lista.find((x) => x.id === m.atual)?.nome || "";
    const pct = d.total > 0 ? Math.round((d.usado / d.total) * 100) : 0, grande = semana && ehMes(c) && !ate, periodo = !semana ? ids.length > 1 ? "nesta comida" : "nesta receita" : grande ? "no mês" : "na semana", fresco = grande && d.compra.some((x) => ["alface", "tomate", "couve", "brocolis", "banana", "maca"].includes(x.ing));
    const linha = (x) => `<li><button type="button" class="rc-item" role="checkbox" aria-checked="${!x.tem}" data-tem="${x.ing}"><span class="rc-ck" aria-hidden="true">${ico("ok")}</span>${emo(desenhoDaCompra(x.nome))}
        <span class="rc-tx"><b>${x.ing === "ovo" ? `${x.qtd} ${x.qtd > 1 ? "dúzias" : "dúzia"} de ovos` : `${x.un !== "kg" && x.qtd > 1 ? `${x.qtd} × ` : ""}${esc(x.nome)}`}${x.un === "kg" ? `, ${emQuilos(x.qtd)}` : ""}</b><small>${x.daDespensa ? "Sobrou da última compra" : x.tem ? "Você já tem" : `${x.un === "kg" && emUnidades(x.ing, x.qtd) ? `${emUnidades(x.ing, x.qtd).replace(/^u/, "U")}. ` : ""}${esc(fraseDoUso(x))}`}</small>${x.tem ? "" : `<span class="rc-uso" aria-hidden="true"><i style="width:${Math.max(4, Math.round(x.parte * 100))}%"></i></span>`}</span>
        <span class="rc-preco"><b>${brl(x.centavos / 100)}</b>${x.un !== "kg" && x.qtd > 1 && !x.tem ? `<small>${brl(x.centavos / 100 / x.qtd)} cada</small>` : ""}${seus.has(x.ing) && !x.tem ? "<small>seu preço</small>" : ""}</span></button></li>`;
    caixaDe = { ids, semana, ate, pessoas: opcoesDaConta(c).pessoas };
    tela(`<h3>O que você vai comprar</h3>${fresco ? `<p class="rc-info">Verdura e fruta estragam: compre aos poucos. Carne, congele.</p>` : ""}
      <div class="rc-heroi"><small>${n} ${n === 1 ? "item" : "itens"}${nomeM ? ` no ${esc(nomeM)}` : ""}, preço estimado</small><b class="rc-num">${brl(d.total)}</b>
        <div class="rc-divide" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <div class="rc-divide-leg"><span><b>${brl(d.usado)}</b>você usa ${periodo}</span><span><b>${brl(d.sobra)}</b>sobra em casa</span></div>${n ? sinal("com-compra", { muda: semana }) : ""}</div>
      ${n ? `<p class="rc-info">Já tem algum? Toque para tirar.</p><ul class="rc-compra">${d.itens.filter((x) => !x.tem).map(linha).join("")}</ul>` : ""}
      ${n < d.itens.length ? `<details class="rc-mais" id="rcJaTem"${jaTemAberto ? " open" : ""}><summary><span><b>Você já tem (${d.itens.length - n})</b><small>Fora da conta. Toque para pôr de volta.</small></span></summary><ul class="rc-compra">${d.itens.filter((x) => x.tem).map(linha).join("")}</ul></details>` : ""}
      <div class="rc-pe"><button class="btn primary" type="button" id="rcAprova"${n ? "" : " disabled"}>${n ? `Aprovar e pôr na lista · ${brl(d.total)}` : "Você já tem tudo"}</button></div>`, volta);
    if ($("rcJaTem")) $("rcJaTem").ontoggle = (ev) => { jaTemAberto = ev.target.open; };
    cada("[data-tem]", (b) => { const y = $("dlg").scrollTop, k = b.dataset.tem; if (d.itens.find((x) => x.ing === k)?.daDespensa && !le().casa.includes(k)) { const era = despensa(), y2 = { ...era }; delete y2[k]; gravaDesp(y2); toastDesfazer(`${nomeCurto(k)} entrou na compra.`, () => { gravaDesp(era); if ($("rcAprova")) confere(ids, volta, semana, ate); }); } else grava({ casa: alterna(le().casa, k) }); confere(ids, volta, semana, ate); $("dlg").scrollTop = y; $("dlgBody").querySelector(`[data-tem="${k}"]`)?.focus({ preventScroll: true }); });
    $("rcAprova").onclick = () => {
      const antes = le().aprovada, foi = poeNaLista(semana ? itensDaCompra(ids, porcoes(c), c.casa, quantoTem(despensa())) : compraDoPratoAMais(c.aprovada && naLista() > 0 ? porFazer(c, ateQuando(c, hoje())) : [], ids, porcoes(c), c.casa, quantoTem(despensa()), mesa || porcoes(c)), semana ? limiteDe(c, ate) : 0, () => { if (semana) grava({ aprovada: antes }); }, !semana);
      if (foi && semana) { grava({ aprovada: marcaDaCompra(d.compra) }); uso("cardapio_na_lista"); }
    };
  }
  const prato = (s, i) => { const r = receitaDe(s.id); return `<li class="rc-prato${s.feito ? " feito" : ""}"><button type="button" class="rc-abre" data-prato="${i}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><small>${NOME_REF[s.ref]} · ${tempoDe(r)}${s.feito ? " · feito" : ""}</small><b>${esc(r.nome)}</b></span></button>${s.feito ? "" : `<button type="button" class="rc-troca" data-troca="${i}" aria-label="Trocar ${esc(r.nome)}">Trocar</button>`}</li>`; };
  const atalhos = () => `<div class="rc-dois"><button type="button" id="rcTenho">${ico("casa")}<span>Estoque de casa</span></button><button type="button" id="rcTodas">${ico("talher")}<span>Todas as receitas</span></button></div>`;
  const comeca = () => { if (!prefs().cardapio?.estilo && meta()?.kcal) grava({ estilo: "fit", refeicoes: VEZES[vezesPara(meta().kcal)] }); mesa = 0; passo = 0; perguntas(); };
  const ligaInicio = () => { $("rcAgora").onclick = () => agora(); $("rcMontar").onclick = comeca; $("rcTenho").onclick = () => estoque.abrir(inicio); if ($("rcAcaba")) $("rcAcaba").onclick = () => { const l = paraRepor(); anotaNaLista(l.map((k) => ({ ing: k, nome: INGREDIENTES[k].nome, un: INGREDIENTES[k].un, qtd: quantoComprar(k, INGREDIENTES[k].vem * 0.5), ref: INGREDIENTES[k].preco }))); inicio(); }; $("rcTodas").onclick = () => { filtro = busca = dific = refT = tipoT = ""; todas(); }; };

  /* As três perguntas. O que é detalhe fica em "Mais opções", fechado. O valor vem por último: aí o app já sabe tudo e responde na hora, enquanto o dedo arrasta. */
  const menor = (f) => Math.max(50, Math.ceil(f.minimo / 5) * 5);   // o passo da régua é de R$ 5
  function perguntas() {
    const c = le(), m = mercados(), nomes = [...new Set([...m.lista.map((x) => x.nome), ...MERCADOS_COMUNS])].slice(0, 12), nomeAtual = m.lista.find((x) => x.id === m.atual)?.nome || "", veg = todos(c.evitar, VEG) && !todos(c.evitar, VEGANO), vegano = todos(c.evitar, VEGANO), dsem = datasDaSemana(hoje(), new Date().getHours(), c.semana), noM = c.periodo === "mes";
    const faixa = passo === 2 ? faixaDe(c, dsem) : null;
    const orc = passo === 2 ? c.orcamento || indicado(faixa) : 0, max = passo === 2 ? Math.max(300, Math.ceil((faixa.variado * 2) / 50) * 50, orc) : 0;
    const conta = (attr, n, rot, dica, des, min) => `<div class="rc-quem">${emo(des)}<b>${rot}</b><small>${dica}</small><div><button type="button" ${attr}="-1" aria-label="Menos: ${rot}"${n <= min ? " disabled" : ""}>−</button><output>${n}</output><button type="button" ${attr}="1" aria-label="Mais: ${rot}"${n >= 10 ? " disabled" : ""}>+</button></div></div>`;
    const dias7 = (attr, on) => `<div class="rc-chips rc-7">${[1, 2, 3, 4, 5, 6, 0].map((d) => chip(attr, d, DIAS[d], on(d))).join("")}</div>`, mais = (id, oque, html) => `<details class="rc-mais" data-mais-op="${id}"${maisAberto.has(id) ? " open" : ""}><summary><span><b>Mais opções</b><small>${oque}</small></span></summary>${html}</details>`;
    const corpo = [
      () => `<h3>Quem vai comer?</h3><div class="rc-quens">${conta("data-pess", c.pessoas, "Adultos", "porção inteira", "🧑", 1)}${conta("data-cri", c.criancas, "Crianças", "meia porção", "🧒", 0)}</div>
        <h4>Para quanto tempo?</h4><div class="rc-chips grande rc-par" role="group" aria-label="Para quanto tempo">${chip("data-per", "semana", "1 semana", !noM, "📅")}${chip("data-per", "mes", "O mês", noM, "🗓️")}</div>
        <h4>Quantas vezes por dia?</h4><div class="rc-chips rc-vezes">${Object.keys(VEZES).map((n) => chip("data-vezes", n, `${n}×`, c.refeicoes.length === Number(n))).join("")}</div>
        ${indicadas() ? `<p class="hint rc-indica">${c.refeicoes.length === indicadas() ? `Para a sua meta, ${indicadas()} vezes é o indicado.` : `Para a sua meta, o indicado são ${indicadas()} vezes.`}</p>` : ""}<h4>Quais refeições?</h4><div class="rc-chips">${Object.entries(REFEICOES).map(([k, n]) => chip("data-ref", k, n, c.refeicoes.includes(k), DES_REF[k])).join("")}</div>
        <h4>Como você quer cozinhar?</h4><div class="rc-chips grande rc-par">${chip("data-lote-s", "", "Cada dia", !c.lote, "🍳")}${chip("data-lote-s", "1", "Tudo num dia", c.lote, "🍱")}</div>${c.lote ? `<h4>Em que dia você cozinha?</h4><div class="rc-chips rc-7">${[1, 2, 3, 4, 5, 6, 0].map((d) => chip("data-loted", d, DIAS[d], c.cozinhaEm === d)).join("")}</div><p class="hint">Almoço e jantar viram marmita, só com pratos que ficam bons depois de guardados.</p>` : ""}
        ${mais("a", "Dias, tempo, marmita, prato especial e mercado", `<h4>Em quais dias?</h4>${dias7("data-dia", (d) => c.semana.includes(d))}
        <h4>Quanto tempo para cozinhar?</h4><div class="rc-chips">${TEMPOS.map(([t, n]) => chip("data-tempo", t, n, c.tempo === t)).join("")}</div>
        ${c.lote ? "" : `<h4>Leva o almoço de casa?</h4><div class="rc-chips">${chip("data-marm", "1", "Sim, marmita", c.marmita, "🍱")}${chip("data-marm", "", "Não", !c.marmita)}</div>`}
        <h4>Dia de prato especial</h4><p class="hint">Lasanha, estrogonofe, feijoada…</p>${dias7("data-esp", (d) => c.especiais.includes(d))}
        <h4>Dia de sobremesa</h4>${dias7("data-doce", (d) => c.doces.includes(d))}
        <h4>Em qual mercado?</h4><div class="rc-chips">${nomes.map((n) => chip("data-merc", n, n, n === (mercadoTocado || nomeAtual))).join("")}</div>`)}`,
      () => { const m = metaFit(c), misPode = misturasDe(c); return `<h3>Que tipo de comida?</h3><div class="rc-chips grande rc-par">${chip("data-est", "dia", "Do dia a dia", c.estilo === "dia", "🍛")}${chip("data-est", "fit", "Fit", c.estilo === "fit", "💪")}</div>
        ${c.estilo === "fit" ? `<div class="rc-acaba"><span><b>${m?.kcal ? `${m.kcal.toLocaleString("pt-BR")} kcal e ${m.prot} g de proteína por dia` : m ? "Sem meta de calorias" : "Quer bater uma meta?"}</b><small>${m ? "O tamanho do seu prato segue a sua meta." : "Emagrecer, ganhar músculo ou manter."}</small></span><button type="button" class="btn sm" id="rcMeta">${m ? "Mudar a meta" : "Calcular"}</button></div>` : ""}
        ${c.estilo === "fit" && c.pessoas + c.criancas > 1 ? `<h4>A dieta é para quem?</h4><div class="rc-chips">${chip("data-so", "1", "Só para mim", c.soEu, "🙋")}${chip("data-so", "", "A casa come junto", !c.soEu, "👨‍👩‍👧")}</div><p class="hint">${c.soEu ? "Os pratos e a compra contam só você." : "Todos comem o mesmo prato. Só o seu tamanho muda."}</p>` : ""}
        ${(m?.kcal || 0) >= 2600 && c.refeicoes.length < vezesPara(m.kcal) ? `<div class="rc-acaba"><span><b>Sua meta é alta</b><small>Comendo ${vezesPara(m.kcal)} vezes, o prato fica menor.</small></span><button type="button" class="btn sm" id="rcCinco">Pôr ${vezesPara(m.kcal)} vezes</button></div>` : ""}
        <h4>É vegetariano ou vegano?</h4><div class="rc-chips">${chip("data-veg", "v", "Vegetariano", veg, "🥦")}${chip("data-veg", "g", "Vegano", vegano, "🌱")}</div>
        <h4>O que não pode ter?</h4><div class="rc-chips">${EVITAR.map(([k, n]) => chip("data-ev", k, n, c.evitar.includes(k), DES_EV[k])).join("")}</div>
        <div class="rc-chips">${c.naoGosto.map((k) => `<button type="button" class="rc-chip on" data-ngtira="${k}" aria-label="Tirar ${esc(nomeCurto(k))}">Sem ${esc(nomeCurto(k).toLowerCase())} ✕</button>`).join("")}</div><div class="rc-ng"><input class="in" id="rcNg" placeholder="Não gosto de… Ex.: abobrinha" aria-label="Do que você não gosta" maxlength="60" enterkeyhint="done" autocomplete="off"><button type="button" class="btn sm" id="rcNgOk">Pôr</button></div>
        ${misPode.length > 1 ? `<h4>Qual mistura você prefere?</h4><div class="rc-chips">${chip("data-pref", "", "De tudo um pouco", !c.gosta.length, "🍽️")}${misPode.map(([k, n]) => chip("data-pref", k, n, c.gosta.includes(k), DES_MIS[k])).join("")}</div>${c.gosta.length ? `<p class="hint">Pode escolher mais de uma. ${c.gosta.length === 1 ? "Com uma só, ela vem quase todo dia." : ""}</p>` : ""}` : ""}
        <p class="hint">Tem alergia? Confira sempre o rótulo: o app não vê traços nem a marca.</p>
        ${todos(c.evitar, VEG) ? "" : `<h4>Tem dia sem carne?</h4>${dias7("data-semc", (d) => c.semCarne.includes(d))}${c.semCarne.length && !c.evitar.includes("peixe") ? `<div class="rc-chips">${chip("data-peixe", "1", "Nesses dias, peixe pode", c.peixePode, "🐟")}</div>` : ""}`}
        ${mais("b", "O que você tem na cozinha e em casa", `<h4>Além do fogão, o que tem na cozinha?</h4><div class="rc-chips">${PANELAS.map(([k, n]) => chip("data-pan", k, n, c.panelas.includes(k), DES_PAN[k])).join("")}</div>
        <h4>O que já tem em casa?</h4><p class="hint">Marque só o que dá para a semana. Isso fica fora da compra.</p>${marcaCasa(c.casa)}`)}`; },
      () => `<h3>Quanto quer gastar${noM ? " por semana" : ""}?</h3><output class="rc-num centro" id="rcOrcV">${brl(orc)}</output>${noM ? `<p class="rc-info centro" id="rcOrcM"></p>` : ""}
        <input type="range" id="rcOrc" min="50" max="${max}" step="5" value="${orc}" aria-label="Quanto quer gastar na semana">
        <p class="rc-diz" id="rcDiz" role="status"></p>${faixa.ha && faixa.variado > 0 ? `<div class="rc-acaba"><span><b>Indicado: ${brl(indicado(faixa))}</b><small>Perto de ${brl(indicado(faixa) / Math.max(1, dsem.length) / (naMesa(c).pessoas + naMesa(c).criancas / 2))} por adulto, por dia. O que tem em casa já saiu da conta.</small></span><button type="button" class="btn sm" id="rcIndica">Usar</button></div>${menor(faixa) < indicado(faixa) ? `<button type="button" class="btn" id="rcMenor">Gastar o mínimo: ${brl(menor(faixa))}</button>` : ""}` : ""}
        ${sinal("com-valor")}`,
    ];
    tela(`<div class="rc-prog" role="img" aria-label="Pergunta ${passo + 1} de 3">${corpo.map((_, i) => `<i class="${i <= passo ? "on" : ""}"></i>`).join("")}</div>${corpo[passo]()}
      <div class="rc-pe"><button class="btn primary" type="button" id="rcSegue">${passo < 2 ? "Continuar" : noM ? "Montar o mês" : "Montar a semana"}</button></div>`, () => { if (passo) { passo--; perguntas(); } else inicio(); });
    const de = (attr, fn) => cada(`[${attr}]`, (b) => { fn(b.getAttribute(attr)); const y = $("dlg").scrollTop; perguntas(); $("dlg").scrollTop = y; });
    $("dlgBody").querySelectorAll("[data-mais-op]").forEach((d) => (d.ontoggle = () => { if (d.open) maisAberto.add(d.dataset.maisOp); else maisAberto.delete(d.dataset.maisOp); }));
    if ($("rcOrc")) {
      const r = $("rcOrc"), diz = () => { const v = Number(r.value), f = fraseDoValor(v, faixa); $("rcOrcV").textContent = brl(v); if ($("rcOrcM")) $("rcOrcM").textContent = `No mês, até ${brl(v * 4)}.`; $("rcDiz").textContent = f.texto + (f.nivel === "falta" ? ` O mínimo é perto de ${brl(faixa.minimo)}.` : ""); $("rcDiz").dataset.nivel = f.nivel; };
      if ($("rcIndica")) $("rcIndica").onclick = () => { r.value = indicado(faixa); grava({ orcamento: Number(r.value) }); diz(); };
      if ($("rcMenor")) $("rcMenor").onclick = () => { r.value = menor(faixa); grava({ orcamento: Number(r.value) }); diz(); };
      r.oninput = diz; r.onchange = () => grava({ orcamento: Number(r.value) }); diz(); if (c.orcamento !== orc) grava({ orcamento: orc });
    }
    de("data-pess", (v) => grava({ pessoas: Math.min(10, Math.max(1, c.pessoas + Number(v))) })); de("data-cri", (v) => grava({ criancas: Math.min(10, Math.max(0, c.criancas + Number(v))) })); de("data-merc", (v) => { mercadoTocado = v; });
    de("data-ref", (v) => { const n = alterna(c.refeicoes, v); if (n.length) grava({ refeicoes: n }); else toast("Escolha ao menos uma refeição."); });
    de("data-vezes", (v) => grava({ refeicoes: VEZES[v] }));
    de("data-dia", (v) => { const n = alterna(c.semana, Number(v)); if (n.length) grava({ semana: n }); else toast("Escolha ao menos um dia."); });
    de("data-tempo", (v) => grava({ tempo: Number(v) })); de("data-veg", (v) => { const l = v === "g" ? VEGANO : VEG, tem = v === "g" ? vegano : veg, fora = c.evitar.filter((x) => !VEGANO.includes(x)); grava({ evitar: tem ? fora : [...fora, ...l] }); });
    de("data-lote-s", (v) => grava({ lote: Boolean(v) })); de("data-loted", (v) => grava({ cozinhaEm: Number(v) }));
    de("data-per", (v) => grava({ periodo: v })); de("data-pref", (v) => grava({ gosta: v ? alterna(c.gosta, v) : [] })); de("data-esp", (v) => grava({ especiais: alterna(c.especiais, Number(v)) })); de("data-est", (v) => grava({ estilo: v })); de("data-so", (v) => grava({ soEu: Boolean(v) })); de("data-marm", (v) => grava({ marmita: Boolean(v) })); de("data-doce", (v) => grava({ doces: alterna(c.doces, Number(v)) })); de("data-semc", (v) => grava({ semCarne: alterna(c.semCarne, Number(v)) })); de("data-peixe", () => grava({ peixePode: !c.peixePode }));
    if ($("rcCinco")) $("rcCinco").onclick = () => { grava({ refeicoes: VEZES[vezesPara(metaFit(le())?.kcal)] }); perguntas(); };
    if ($("rcMeta")) $("rcMeta").onclick = () => pedeMeta(() => perguntas());
    if ($("rcNg")) {
      const poe = () => { const l = entendeCozinha(`tenho ${$("rcNg").value}`).tenho.filter((k) => !ehApoio(k)); if (!l.length) return toast("Não conheço esse. Escreva um ingrediente, como abobrinha."); grava({ naoGosto: [...new Set([...le().naoGosto, ...l])] }); perguntas(); };
      $("rcNgOk").onclick = poe; $("rcNg").onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); poe(); } }; cada("[data-ngtira]", (b) => { grava({ naoGosto: le().naoGosto.filter((k) => k !== b.dataset.ngtira) }); perguntas(); });
    }
    de("data-ev", (v) => grava({ evitar: alterna(c.evitar, v) })); de("data-pan", (v) => grava({ panelas: alterna(c.panelas, v) })); de("data-casa", (v) => grava({ casa: alterna(c.casa, v) }));
    $("rcSegue").onclick = () => { if (mercadoTocado && mercadoTocado !== nomeAtual) escolheMercado(mercadoTocado); mercadoTocado = ""; if (passo < 2) { passo++; if (passo === 2) acertaFator(); return perguntas(); } grava({ orcamento: Number($("rcOrc").value) }); monta(); };
  }
  /** A régua do valor. Na marmita são poucos pratos em quantidade: a conta é a dela, não a de um prato diferente por dia. */
  const faixaDe = (c, ds) => {
    const o = { ...c, ...opcoesDaConta(c) }, f = faixaDaSemana({ ...o, ...pedido(c, ds) }); if (!c.lote || !f.ha || !ds.length) return f;
    const t = [1, 2, 3].map((semente) => { const m = montaSemanas({ ...o, orcamento: 1e6, semente }, [pedido(c, ds)]); return comLote({ ...c, orcamento: 0 }, m.slots.map((s) => ({ data: ds[s.dia], ref: s.ref, id: s.id })), ds[0], semente, [], [])?.total; }).filter(Boolean).sort((a, b) => a - b);
    return t.length ? { ...f, variado: Math.max(f.minimo, t[t.length - 1]) } : f;
  };
  /** O valor que o app indica: dá para variar, sem repetir muito. */
  const indicado = (f) => Math.max(50, Math.ceil((f.variado || 200) / 10) * 10);
  /** Quantas vezes comer, pela meta de calorias: meta maior, mais vezes, para o prato não ficar enorme. 0 = sem meta. */
  const indicadas = () => (meta()?.kcal ? vezesPara(meta().kcal) : 0);
  /** As misturas que não têm nada do que a pessoa evita. */
  const misturasDe = (c) => MISTURAS.filter(([, , , tem]) => !tem.some((t) => c.evitar.includes(t)));
  const marcaCasa = (casa) => GRUPOS.map(([g, l]) => `<h4>${g}</h4><div class="rc-chips">${l.map((k) => chip("data-casa", k, nomeCurto(k), casa.includes(k), desenhoDaCompra(INGREDIENTES[k].nome))).join("")}</div>`).join("");
  /** As escolhas no formato do motor: quantos dias, quais sem carne e quais com sobremesa. */
  const pedido = (c, datas) => ({ dias: datas.length, diasSem: datas.flatMap((d, i) => (c.semCarne.includes(diaDaSemana(d)) ? [i] : [])), evitarNoDia: semCarneDe(c), prefere: gostaDe(c), especiais: datas.flatMap((d, i) => (c.especiais.includes(diaDaSemana(d)) ? [i] : [])), doces: datas.flatMap((d, i) => (c.doces.includes(diaDaSemana(d)) ? [i] : [])) });
  /** As misturas escolhidas, sem as que a pessoa passou a evitar. */
  const gostaDe = (c) => { const p = misturasDe(c).map(([k]) => k); return c.gosta.filter((k) => p.includes(k)); };
  /** Mudou a meta no Corpo: o prato da semana montada acompanha, e a compra é refeita junto. */
  const metaMudou = () => { if (le().estilo === "fit") acertaFator(); };
  /** O tamanho do prato de quem tem meta, antes de fazer a conta. */
  const acertaFator = () => { const c = le(), m = metaFit(c), f = m?.kcal ? fatorDaPorcao(m.kcal, c.refeicoes, { evitar: c.evitar, panelas: c.panelas, tempo: c.tempo, proteico: proteica(c), marmita: c.marmita }) : 1; if (f !== c.fator) grava({ fator: f }); };
  /** Um toque: a semana na medida da meta, sem perguntas. Usa as escolhas que a pessoa já fez; o que falta entra com o mais comum. */
  /** Vindo do treino, a primeira vez pergunta para quem é: a dieta de um não precisa ser a da casa. */
  function montaPelaMeta(para = "", periodo = "") {   // `periodo` = "semana" ou "mes", quando quem chama já perguntou
    if (periodo) grava({ periodo });
    const nova = !prefs().cardapio?.slots?.length && !prefs().cardapio?.orcamento;
    if (nova && !para) {
      tela(`<h3>A dieta é para quem?</h3><div class="stack" style="gap:10px"><button type="button" class="btn primary full" data-dieta="eu">Só para mim</button><button type="button" class="btn full" data-dieta="casa">Para a casa toda</button></div><p class="hint">Dá para trocar depois.</p>`);
      cada("[data-dieta]", (b) => montaPelaMeta(b.dataset.dieta)); return;
    }
    if (para === "casa") { grava({ estilo: "fit", soEu: false }); comeca(); return; }
    if (para) grava({ soEu: true });
    mesa = 0; grava({ estilo: "fit", ...(nova ? { refeicoes: VEZES[vezesPara(meta()?.kcal)] } : {}) }); wheyEmCasa(); acertaFator();
    if (!le().orcamento) { const c = le(), f = faixaDe(c, datasDaSemana(hoje(), new Date().getHours(), c.semana)); grava({ orcamento: Math.max(50, Math.ceil((f.variado || 200) / 10) * 10) }); }
    monta();
  }
  /** Quem toma whey já tem o pote: ele fica fora da compra. Para comprar, é só desmarcar na lista. */
  const wheyEmCasa = () => { const c = le(); if (usaSuplemento() && !c.casa.includes("whey")) grava({ casa: [...c.casa, "whey"] }); };
  const temEmCasa = (c) => [...c.casa, ...Object.keys(despensa())];
  function monta() {
    wheyEmCasa(); const c = le(), noM = c.periodo === "mes", h = new Date().getHours(), espera = c.lote ? (c.cozinhaEm - diaDaSemana(hoje()) + 7) % 7 : 0, ini = c.lote ? somaDias(hoje(), espera) : somaDias(hoje(), h >= 15 ? 1 : 0), datas = datasDaSemana(ini, 0, c.semana, noM ? MES : 7).filter((d) => d !== hoje() || h < 15), semente = Date.now() % 1e9, velho = { slots: c.slots, mes: c.mes, inicio: c.inicio, aprovada: c.aprovada, ja: c.ja, feitoLote: c.feitoLote }, antes = c.slots;
    const semanas = Array.from({ length: noM ? 4 : 1 }, (_, n) => pedido(c, datas.filter((d) => Math.floor(entreDias(ini, d) / 7) === n)));
    const r = montaSemanas({ ...c, ...opcoesDaConta(c), mais: (n) => amostra(semente + n * 31, { evitar: c.evitar, panelas: c.panelas, tempo: c.tempo, tem: temEmCasa(c) }), recentes: antes.map((s) => s.id), vistos: c.ja, semente }, semanas);
    if (!r.slots.length) { passo = 1; perguntas(); return void toast("Com essas escolhas não sobrou receita. Tire alguma."); }
    let slots = r.slots.map((s) => ({ data: datas[s.dia], ref: s.ref, id: s.id, feito: false })), fezLote = false;
    if (c.lote) for (let n = 0; n < semanas.length; n++) {
      const daSem = slots.filter((s) => Math.floor(entreDias(ini, s.data) / 7) === n), foraDaSem = slots.filter((s) => !daSem.includes(s)); if (!daSem.length) continue;
      const x = comLote(c, daSem, somaDias(ini, n * 7), semente + n, [...c.ja.slice(-40), ...foraDaSem.filter((s) => entreDias(ini, s.data) < n * 7).map((s) => s.id)], amostra(semente + n * 31, { evitar: c.evitar, panelas: c.panelas, tempo: c.tempo, tem: temEmCasa(c) }));
      if (x) { fezLote = true; slots = [...foraDaSem, ...x.slots]; r.cabe &&= x.cabe; }
    }
    if (c.lote && !fezLote) toast("Não achei prato de marmita com essas escolhas. Montei para cozinhar cada dia.");
    grava({ feitoLote: fezLote, slots, mes: noM, inicio: ini, cabe: r.cabe, semente, ja: [...c.ja.filter((x) => !slots.some((s) => s.id === x)), ...new Set(slots.map((s) => s.id))] }); mesTodo = false; uso("cardapio_montado"); fora = false; diaVis = ""; inicio();   // a semana pronta aparece, mesmo para quem veio da área Comida
    const falta = r.falta.map((x) => NOME_REF[x].toLowerCase()).join(" e ");
    if (!falta && r.cedeu) toast(`Com ${brl(c.orcamento)}, nem todo prato pôde ser do jeito que você prefere.`);
    else if (falta) toast(`Não achei receita de ${falta} com essas escolhas.`);
    else if (antes.length) toastDesfazer(noM ? "Mês montado." : "Semana nova montada.", () => { grava(velho); if ($("rcRoot")) inicio(); });
  }

  /** Outros pratos para uma semana só, sem perguntar nada: o que já foi feito e os outros dias ficam como estão. */
  function trocaSemana(n) {
    const c = le(), muda = (s) => !s.feito && s.data >= hoje() && (!ehMes(c) || semanaDe(c, s.data) === n), l = c.slots.filter(muda), refs = [...new Set(l.map((s) => s.ref))].filter((x) => x !== "s"); if (!l.length) return toast("Não há prato por fazer nesta semana.");
    const datas = [...new Set(l.map((s) => s.data))], base = pedido(c, datas), doces = datas.flatMap((d, i) => (l.some((s) => s.data === d && s.ref === "s") ? [i] : [])), semente = Date.now() % 1e9;
    const r = montaSemanas({ ...c, ...opcoesDaConta(c), mais: () => amostra(semente, { evitar: c.evitar, panelas: c.panelas, tempo: c.tempo, tem: temEmCasa(c) }), refeicoes: refs, recentes: c.slots.map((s) => s.id), semente }, [{ ...base, doces }]), prontos = r.slots.map((s) => ({ data: datas[s.dia], ref: s.ref, id: s.id })), x = c.feitoLote && prontos.length ? comLote(c, prontos, diaDoLote(c, prontos[0].data), semente, c.slots.map((s) => s.id), amostra(semente, { evitar: c.evitar, panelas: c.panelas, tempo: c.tempo, tem: temEmCasa(c) })) : null, novo = new Map((x?.slots || prontos).map((s) => [`${s.data}${s.ref}`, s.id]));
    mudaSlots("Pratos trocados.", (x) => x.map((s) => (muda(s) && novo.has(s.data + s.ref) ? { data: s.data, ref: s.ref, id: novo.get(s.data + s.ref), feito: false } : s)));
  }

  /* Trocar um prato e ver a receita */
  const comecaTroca = (i) => { trocaMis = trocaTxt = ""; trocaMais = trocaRef = false; trocar(i); };
  function trocar(i) {
    const c = le(), s = c.slots[i]; if (!s) return inicio();
    const ate = ehMes(c) ? fimDe(c, semanaDe(c, s.data)) : "", limpo = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), base = c.slots.filter((x) => !x.feito && x.data >= hoje() && (!ate || x.data <= ate)), k = base.indexOf(s), antes = custoDaCompra((k < 0 ? [s] : base).map((x) => x.id), opcoesDaConta(c));
    const junto = c.feitoLote && "aj".includes(s.ref) ? c.slots.flatMap((x, j) => (x.id === s.id && !x.feito && "aj".includes(x.ref) && semanaDe(c, x.data) === semanaDe(c, s.data) ? [j] : [])) : [];   // na marmita, o prato é um só para vários dias
    const op = { ref: s.ref, evitar: junto.length > 1 ? [...new Set(junto.flatMap((j) => evitarEm(c, c.slots[j].data)))] : evitarEm(c, s.data), panelas: c.panelas, tempo: c.tempo }, sempre = amostra(Number(s.data.replace(/-/g, "")) + i, op);
    const trocas = (mais) => trocasPara(k < 0 ? [s] : base, Math.max(0, k), { ...c, ...opcoesDaConta(c), prefere: gostaDe(c), orcamento: limiteDe(c, ate), evitar: op.evitar, mais }).filter((x) => junto.length < 2 || vaiAoFreezer(receitaDe(x.id))), tudo = trocas(sempre), mis = "aj".includes(s.ref) ? MISTURAS.filter(([m]) => tudo.some((x) => misturaDe(receitaDe(x.id)) === m)) : [];
    // Escreveu alguma coisa ou escolheu a mistura: procura no banco inteiro, e o preço é feito só para os primeiros.
    const acha = () => { if (!trocaTxt.trim() && !trocaMis) return tudo; const l = procura(trocaTxt, { ...op, ref: trocaRef ? "" : op.ref, ok: (r) => r.id !== s.id && (!trocaMis || misturaDe(r) === trocaMis) }), ids = new Map((trocaTxt.trim() ? l : [...l.filter((r) => !r.livro), ...embaralha(l.filter((r) => r.livro), i + 1)]).slice(0, 60).map((r, n) => [r.id, n])); return trocas([...ids.keys()].map(receitaDe).filter((r) => r.livro)).filter((x) => ids.has(x.id)).sort((a, b) => Number(b.cabe) - Number(a.cabe) || ids.get(a.id) - ids.get(b.id)); };
    const linha = (x) => { const r = receitaDe(x.id), d = Math.round((x.total - antes) * 100) / 100; return `<li class="rc-prato"><button type="button" class="rc-abre" data-usa="${r.id}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><b>${esc(r.nome)}</b><small>${tempoDe(r)} · ${d === 0 ? "mesmo valor" : `${brl(Math.abs(d))} a ${d > 0 ? "mais" : "menos"} na compra`}${x.cabe ? "" : " · passa do valor"}</small></span></button></li>`; };
    const lista = () => { const l = acha(); return l.length ? `<ul class="rc-pratos">${l.slice(0, trocaMais ? 200 : 12).map(linha).join("")}</ul>${!trocaMais && l.length > 12 ? `<button class="btn" type="button" id="rcMaisT">Ver mais ${l.length - 12}</button>` : ""}` : `<p class="rc-nota">${tudo.length ? `Não achei para ${s.ref === "j" ? "o jantar" : s.ref === "a" ? "o almoço" : "esta refeição"}. Tente outra palavra.` : "Não há outra receita com as suas escolhas."}</p>${tudo.length && trocaTxt.trim() && !trocaRef ? `<button class="btn" type="button" id="rcQualquer">Procurar em todas as refeições</button>` : ""}`; };
    tela(`<h3>Trocar ${esc(receitaDe(s.id).nome)}</h3><p class="rc-info">${NOME_REF[s.ref]} de ${quando(s.data).toLowerCase()}. Toque no prato que você quer.</p>
      ${tudo.length > 6 ? `<input class="in" id="rcTq" type="search" value="${esc(trocaTxt)}" placeholder="Procurar prato ou ingrediente" aria-label="Procurar prato ou ingrediente" autocomplete="off" enterkeyhint="search">` : ""}
      ${mis.length > 1 ? `<select class="in" id="rcTm" aria-label="Qual mistura"><option value="">Qualquer mistura</option>${mis.map(([m, n]) => `<option value="${m}">${DES_MIS[m]} ${n}</option>`).join("")}</select>` : ""}
      <div id="rcTl">${lista()}</div><button class="btn vd-apaga" type="button" id="rcTira">Tirar este prato</button>`, inicio);
    const liga = () => { if ($("rcQualquer")) $("rcQualquer").onclick = () => { trocaRef = true; $("rcTl").innerHTML = lista(); liga(); }; if ($("rcMaisT")) $("rcMaisT").onclick = () => { trocaMais = true; $("rcTl").innerHTML = lista(); liga(); }; cada("[data-usa]", (b) => { mudaSlots(junto.length > 1 ? `Trocado nas ${junto.length} marmitas.` : "Prato trocado.", (l2) => l2.map((x, j) => (j === i || junto.includes(j) ? { data: x.data, ref: x.ref, id: b.dataset.usa, feito: false } : x))); }); };
    liga(); $("rcTira").onclick = () => tiraPrato(i);
    if ($("rcTq")) $("rcTq").addEventListener("input", (ev) => { trocaTxt = ev.target.value; $("rcTl").innerHTML = lista(); liga(); });
    if ($("rcTm")) $("rcTm").onchange = (ev) => { trocaMis = ev.target.value; trocaMais = false; $("rcTl").innerHTML = lista(); liga(); };
  }
  const tiraPrato = (i) => { const n = receitaDe(le().slots[i]?.id)?.nome || "Prato"; mudaSlots(`${n} saiu.`, (l) => l.filter((_, j) => j !== i)); };
  /** Mudar de dia: se lá já tem essa refeição, os dois trocam de lugar. */
  function mudaDia(i, data) {
    const c = le(), s = c.slots[i]; if (!s || s.data === data) return; const r = receitaDe(s.id);
    if (r && Object.keys(r.ing).some((k) => INGREDIENTES[k].tem.some((t) => evitarEm(c, data).includes(t)))) return toast("Esse prato tem carne, e o dia é sem carne.");
    const o = c.slots.findIndex((x) => x.data === data && x.ref === s.ref), ro = o >= 0 && receitaDe(c.slots[o].id);
    if (ro && Object.keys(ro.ing).some((k) => INGREDIENTES[k].tem.some((t) => evitarEm(c, s.data).includes(t)))) return toast("O prato de lá tem carne, e este dia é sem carne.");
    mudaSlots(o >= 0 ? "Os dois pratos trocaram de dia." : "Prato mudou de dia.", (l) => l.map((x, j) => (j === i ? { ...x, data } : j === o ? { ...x, data: s.data } : x)));
  }
  /** Os dias para onde o prato pode ir: os da semana dele no mês, ou os próximos sete. */
  const diasPara = (c, s) => (ehMes(c) ? Array.from({ length: 7 }, (_, n) => somaDias(inicioDe(c), semanaDe(c, s.data) * 7 + n)).filter((d) => d >= hoje()) : datasDaSemana(hoje(), 0, [0, 1, 2, 3, 4, 5, 6]));
  /** Põe uma receita avulsa num dia da semana. */
  function poeNaSemana(id, volta) {
    const r = receitaDe(id), c = le(), refs = [...r.ref], ds = datasDaSemana(hoje(), 0, [0, 1, 2, 3, 4, 5, 6]); let ref = refs[0];
    const mostra = () => { tela(`<h3>Pôr na semana</h3><p class="rc-info">${esc(r.nome)}</p>${refs.length > 1 ? `<h4>Em qual refeição?</h4><div class="rc-chips">${refs.map((x) => chip("data-pr", x, NOME_REF[x], ref === x)).join("")}</div>` : ""}<h4>Em qual dia?</h4><div class="rc-chips grande">${ds.map((d) => { const t = c.slots.find((s) => s.data === d && s.ref === ref); return `<button type="button" class="rc-chip" data-pd="${d}">${quando(d)}${t ? `<small class="rc-no-lugar"> no lugar de ${esc(receitaDe(t.id).nome)}</small>` : ""}</button>`; }).join("")}</div>`, volta);
      cada("[data-pr]", (b) => { ref = b.dataset.pr; mostra(); });
      cada("[data-pd]", (b) => { const d = b.dataset.pd; mudaSlots(serveA(r, { evitar: evitarEm(c, d) }) ? "Receita na semana." : "Atenção: este prato tem algo que você evita.", (l) => [...l.filter((s) => !(s.data === d && s.ref === ref)), { data: d, ref, id, feito: false }]); }); };
    mostra();
  }
  /** O prato com o que a tela Hoje precisa: nome, desenho e a porção da pessoa. */
  const comNome = (s, i) => { const r = receitaDe(s.id), c = le(), n = nutre(r), f = c.estilo === "fit" ? c.fator : 1; return { ...s, i, nome: r.nome, min: r.min, refNome: NOME_REF[s.ref], hora: c.horas[s.ref], des: desenhoDaReceita(r.nome), kcal: Math.round(n.kcal * f), prot: Math.round(n.prot * f) }; };
  /** Fez: sai da despensa o que o prato usa. Desmarcou: volta exatamente o que saiu. */
  function marca(i, tanto = 0, parte = null) {
    const c = le(), s = c.slots[i]; if (!s) return;
    const d = despensa(), u = s.feito ? null : usaDaDespensa(d, s.id, tanto || porcoes(c)); gravaDesp(u ? u.despensa : devolveADespensa(d, s.usou, hoje()));
    grava({ slots: c.slots.map((x, j) => (j !== i ? x : u ? { ...x, feito: true, usou: u.usou } : { data: x.data, ref: x.ref, id: x.id, feito: false })) }); pratoFeito({ ...comNome(s, i), ...(parte || {}) }, Boolean(u));
  }
  /** Os passos que a pessoa já marcou na receita aberta. Só valem enquanto ela cozinha. */
  let jaFez = { id: "", passos: new Set() };
  /** Molho de um dia para o outro e horas de geladeira não cabem no "55 min": o app avisa antes. */
  const nivel = (r) => NIVEIS.find(([k]) => k === nivelDe(r))[1], tempoDe = (r) => `${r.min < 90 ? `${r.min} min` : `${Math.floor(r.min / 60)} h${r.min % 60 ? ` ${r.min % 60}` : ""}`}${esperaDe(r) ? ` · ${esperaDe(r)}` : ""}`;
  /** Ao lado de cada ingrediente: se o que tem em casa chega para esta receita. */
  const temNoEstoque = (k, q) => {
    const x = daParaReceita(k, q, { despensa: quantoTem(despensa()), casa: le().casa, acabou: estoque.est().acabou });
    return x.s === "tem" ? `<em class="es-tag tem">✓ tem em casa</em>` : x.s === "pouco" ? `<em class="es-tag pouco">só tem ${esc(medidaDeCozinha(k, x.q) || textoDaMedida(k, x.q))}</em>` : x.s === "acabou" ? `<em class="es-tag acabou">acabou</em>` : "";
  };
  const emCasa = (k, q) => { const m = medidaDeCozinha(k, q); return m ? `<small>${esc(m)}</small>` : ""; };
  /** `quantos` = para quantos adultos (0 = os da semana). Quem tem meta vê o próprio prato separado do prato dos outros. */
  /** A receita como imagem para postar: o que leva e como faz, igual à tela, sem preço nem calorias. */
  const cartao = (r, tanto = 1, gente = 1) => ({ rotulo: "Eu que fiz", emoji: desenhoDaReceita(r.nome), titulo: r.nome, frase: "Receita feita por mim.", info: `${tempoDe(r)} · ${nivel(r)}${gente > 1 ? ` · para ${gente} pessoas` : ""}`, numeros: [[`${r.min}`, "minutos"], [String(passosDe(r, tanto).length), "passos"]],
    ingredientes: Object.keys(r.ing).map((k) => [desenhoDaCompra(INGREDIENTES[k].nome), nomeCurto(k)]), passos: passosDe(r, tanto).map((p) => p.titulo), estilo: "app", pedeFoto: true });
  function receita(id, i = -1, volta = inicio, quantos = 0) {
    const c = le(), r = receitaDe(id), s = c.slots[i], nomes = Object.keys(r.ing).filter((k) => !ehApoio(k)).slice(0, 3).map(nomeCurto);
    const mesaJa = naMesa(c), quem = !quantos ? { a: mesaJa.pessoas, c: mesaJa.criancas } : typeof quantos === "object" ? quantos : { a: quantos, c: 0 }, n = quem.a + quem.c / 2, gente = Math.ceil(quem.a) + quem.c, nu = nutre(r), dieta = r.ref === "s" || s?.ref === "s" || !meta()?.kcal ? null : resta(), ref = s?.ref || (r.ref.includes("a") && r.ref.includes("j") ? (new Date().getHours() < 16 ? "a" : "j") : r.ref[0]);
    // Na semana Fit, o prato já foi medido junto com a compra. Fora dela, o tamanho é o que cabe hoje.
    const medida = !dieta ? 1 : s && c.estilo === "fit" ? c.fator : porcaoNaDieta(r, { kcal: dieta.kcal, resta: s && s.data !== hoje() || s?.feito ? dieta.kcal : dieta.resta, ref, refeicoes: c.refeicoes }), seu = igual ? 1 : medida, tanto = Math.max(0, n - 1) + seu;
    if (jaFez.id !== id) jaFez = { id, passos: new Set() };
    const passos = passosDe(r, tanto), trens = trensDe(r);
    mesa = tanto; const serve = dieta ? noPrato(r, seu) : [], corte = emPedacos(r) ? pedacos(seu, tanto) : null, caixa = compraDetalhada([id], { ...opcoesDaConta(c), casa: c.casa }), kc = seu === 1 ? nu.kcal : Math.round((nu.kcal * seu) / 10) * 10, pr = Math.round(nu.prot * seu), denovo = (q = quantos) => { const y = $("dlg").scrollTop; receita(id, i, volta, q); $("dlg").scrollTop = y; };
    const doForno = emPedacos(r) ? serve.filter((x) => ["arroz", "feijao"].includes(x.ing)) : serve, cabe = dieta && (!s || s.data === hoje()) && !s?.feito ? dieta.resta - kc : null;
    pratoDe = dieta ? { nome: r.nome, kc, pr, medida: seu, daSemana: Boolean(s && c.estilo === "fit"), refaz: () => receita(id, i, volta, quantos) } : null; if (!s) caixaDe = { ids: [id], semana: false, pessoas: tanto, ver: () => { mesa = tanto; confere([id], () => receita(id, i, volta, quantos), false); } };
    const pm = porcoesMedias(r, quem.a, quem.c), media = pm.linhas.length || pm.corte ? `<section class="rc-porc" aria-label="Porção média"><h4>${dieta ? "Porção média de cada um" : "Quanto servir para cada um"}</h4><table><thead><tr><td></td><th scope="col">Adulto</th><th scope="col">Criança</th></tr></thead><tbody>${pm.corte ? `<tr><th scope="row">Corte em ${pm.corte}</th><td>2 pedaços</td><td>1 pedaço</td></tr>` : pm.linhas.map((x) => `<tr><th scope="row">${esc(nomeCurto(x.ing))}</th><td>${esc(x.adulto)}</td><td>${esc(x.crianca)}</td></tr>`).join("")}${meta() && !meta().kcal ? "" : `<tr><th scope="row">Calorias</th><td>${pm.kcal}</td><td>${pm.meia}</td></tr>`}</tbody></table><p class="hint">Já pronto, em média. Criança de 4 a 10 anos: siga a fome dela.</p></section>` : "";
    tela(`<div class="rc-capa">${emo(desenhoDaReceita(r.nome))}</div><h3>${esc(r.nome)}</h3><p class="rc-info">${tempoDe(r)} · ${nivel(r)}${ehMarmita(r) ? " · boa de marmita" : ""}</p>
      <div class="ag-quem"><button type="button" id="rcMenosG" aria-label="Menos uma pessoa"${quem.a > 1 ? "" : " disabled"}>−</button><b role="status">${quem.potes ? `Para ${quem.potes} ${quem.potes === 1 ? "marmita" : "marmitas"}` : `Para ${gente} ${gente === 1 ? "pessoa" : "pessoas"}`}${quem.c && !quem.potes ? `<small> (${quem.c} ${quem.c === 1 ? "criança" : "crianças"})</small>` : ""}</b><button type="button" id="rcMaisG" aria-label="Mais uma pessoa"${gente < 40 ? "" : " disabled"}>+</button></div>
      ${dieta ? `<section class="rc-seu" aria-label="No seu prato"><b>No seu prato, já pronto: ${kc.toLocaleString("pt-BR")} kcal</b>${corte ? `<p>Corte em ${corte.n} pedaços iguais. ${corte.k === 1 ? "1 é seu" : `${corte.k} são seus`}.</p>` : ""}${doForno.length ? `<ul>${doForno.map((x) => `<li>${emo(desenhoDaCompra(INGREDIENTES[x.ing].nome))}<span>${esc(nomeCurto(x.ing))}</span><b>${esc(x.texto)}</b></li>`).join("")}</ul>` : ""}<small>${pr} g de proteína${cabe === null ? "" : cabe >= -50 ? " · cabe na sua dieta hoje" : ` · passa ${(-cabe).toLocaleString("pt-BR")} kcal da meta de hoje`}</small>
        ${medida !== 1 || igual ? `<div class="rc-chips">${chip("data-igual", "", "Na minha dieta", !igual)}${chip("data-igual", "1", gente > 1 ? "Igual aos outros" : "Porção normal", igual)}</div>` : ""}${gente > 1 && !igual && medida !== 1 ? `<small>Os outros comem a porção normal.</small>` : ""}${sinal("com-prato")}</section>` : meta() && !meta().kcal ? "" : `<p class="rc-info">${kc} kcal · ${pr} g de proteína por porção</p>`}
      ${s ? "" : `<p class="rc-info">${caixa.compra.length ? `<b>${brl(custoPorPessoa(r, precos()))} por pessoa.</b> No mercado, ${brl(caixa.total)}: os pacotes vêm inteiros.` : "<b>Você já tem tudo</b>"}</p>${caixa.compra.length ? sinal("com-compra") : ""}`}
      ${media}
      <h4>Ingredientes, antes de cozinhar</h4><ul class="rc-ing">${Object.entries(r.ing).map(([k, q]) => `<li><button type="button" data-acaba="${k}"${s?.feito ? " disabled" : ""}><span>${emo(desenhoDaCompra(INGREDIENTES[k].nome))}${esc(nomeCurto(k))}</span><b>${esc(textoDaMedida(k, q * tanto))}${emCasa(k, q * tanto)}</b>${s?.feito ? "" : temNoEstoque(k, q * tanto)}</button></li>`).join("")}</ul><p class="hint">Mais ${TEMPEROS}.${s?.feito ? "" : " Acabou algum? Toque nele e ele vai para a lista de mercado."}</p>
      <h4>Como fazer</h4>${trens.length ? `<p class="rc-info"><b>Separe:</b> ${esc(trens.join(", "))}.</p>` : ""}<p class="hint">Toque no passo que já fez.</p><ol class="rc-passos">${passos.map((p, x) => `<li><button type="button" data-passo="${x}" aria-pressed="${jaFez.passos.has(x)}"><span class="n" aria-hidden="true">${x + 1}</span><span><b>${esc(p.titulo)}</b><span>${esc(p.texto)}</span></span></button></li>`).join("")}</ol>
      ${s ? `<button class="btn primary" type="button" id="rcFeito">${s.feito ? "Desmarcar como feito" : "Já fiz"}</button>${s.feito ? "" : `<h4>Mudar o dia</h4><div class="rc-chips">${diasPara(c, s).map((d) => chip("data-muda", d, `${DIAS[diaDaSemana(d)]} ${d.slice(8)}`, d === s.data)).join("")}</div>`}${s.feito ? "" : `<div class="rc-dois vd-nav">${quantos ? `<button type="button" id="rcUma"><span>Ver o que comprar</span></button>` : ""}<button type="button" id="rcTroca2"><span>Trocar este prato</span></button><button type="button" id="rcTira2"><span>Tirar este prato</span></button></div>`}` : `<button class="btn primary" type="button" id="rcFiz">Fiz esta</button><div class="rc-dois vd-nav"><button type="button" id="rcUma"><span>Ver o que comprar</span></button><button type="button" id="rcSem"><span>Pôr na semana</span></button></div>`}
      <button class="btn" type="button" id="rcPosta">Postar este prato</button><button class="btn" type="button" id="rcGrupo">Mandar para o grupo</button>
      <a class="rc-web" href="${esc(linkMaisReceitas(nomes))}" target="_blank" rel="noopener">Ver parecidas na internet</a>`, () => { igual = false; volta(); });
    $("rcMenosG").onclick = () => denovo({ a: Math.max(1, Math.ceil(quem.a) - 1), c: quem.c }); $("rcMaisG").onclick = () => denovo({ a: Math.ceil(quem.a) + 1, c: quem.c }); cada("[data-igual]", (b) => { igual = Boolean(b.dataset.igual); denovo(); });
    cada("[data-passo]", (b) => { const x = Number(b.dataset.passo), on = !jaFez.passos.has(x); if (on) jaFez.passos.add(x); else jaFez.passos.delete(x); b.setAttribute("aria-pressed", String(on)); });
    cada("[data-acaba]", (b) => {
      const k = b.dataset.acaba, desfaz = estoque.acabou(k), g = INGREDIENTES[k], tira = anotaNaLista([{ ing: k, nome: g.nome, un: g.un, qtd: quantoComprar(k, Math.max(r.ing[k] * tanto, g.vem * 0.5)), ref: g.preco }], true); denovo();
      toastDesfazer(`${nomeCurto(k)} acabou e está na lista.`, () => { desfaz(); tira?.(); if ($("rcGrupo")) denovo(); });
    });
    $("rcGrupo").onclick = async () => { const b = $("rcGrupo"); b.disabled = true; const foi = await praOGrupo(r.nome); if (!b.isConnected) return; b.disabled = foi; if (foi) b.textContent = "✓ Mandada para o grupo"; };
    $("rcPosta").onclick = () => postar(cartao(r, tanto, gente), () => receita(id, i, volta, quantos));
    if ($("rcFeito")) $("rcFeito").onclick = () => {
      const foi = !s.feito; marca(i, quantos ? tanto : 0, dieta ? { kcal: kc, prot: pr } : null); igual = false; volta(); if (foi) toastDesfazer("Feito. O estoque já foi atualizado.", () => { const k = le().slots.findIndex((x) => x.data === s.data && x.ref === s.ref && x.id === s.id && x.feito); if (k >= 0) marca(k); volta(); });
    };
    if ($("rcTroca2")) { $("rcTroca2").onclick = () => comecaTroca(i); $("rcTira2").onclick = () => tiraPrato(i); } if (s) { cada("[data-muda]", (b) => mudaDia(i, b.dataset.muda)); }
    if ($("rcSem")) $("rcSem").onclick = () => poeNaSemana(id, () => receita(id, i, volta, quantos));
    if ($("rcUma")) $("rcUma").onclick = () => { mesa = tanto; confere([id], () => receita(id, i, volta, quantos), false); };
    if ($("rcFiz")) $("rcFiz").onclick = () => { const antes = despensa(); gravaDesp(usaDaDespensa(antes, id, tanto).despensa); const tira = comeuReceita({ nome: r.nome, des: desenhoDaReceita(r.nome), kcal: kc, prot: pr }); igual = false; volta(); toastDesfazer("Anotado no seu dia.", () => { gravaDesp(antes); tira?.(); }); };
  }

  /* ---------- O que dá para fazer agora: a pessoa fala ou escreve, e sai uma receita pronta para o tanto de gente ---------- */
  const barraAgora = () => `<button type="button" class="rc-agora" id="rcAgora">${ico(ouvir ? "mic" : "talher")}<span><b>O que dá para fazer?</b><small>“Como faz esfiha?” “Tenho ovo e pão”</small></span>${ico("chev")}</button>`;
  function agora(txt = null) {
    mesa = 0; const c = le(), opc = { evitar: evitarEm(c, hoje()), panelas: c.panelas, casa: [...c.casa, ...Object.keys(despensa())], hora: new Date().getHours(), mais: ag || txt !== null ? livro() : [], pouco: (r) => poucoPara(ag?.pessoas ? ag.pessoas + ag.criancas / 2 : porcoes(c))(r) };
    if (txt !== null) { agTxt = txt; agI = 0; ag = entendeCozinha(txt); if (!ag.pessoas) { ag.pessoas = c.pessoas; ag.criancas ||= c.criancas; } if (!ag.ref) ag.ref = refQueServe(ag, opc); uso?.("cozinha_agora"); }
    const pediu = ag && agTxt && falouDePrato(agTxt) ? procura(agTxt.replace(/\b(somos|estamos em)?\s*\d+ ?(pessoas?|adultos?|crian[cç]as?)?/gi, " "), { evitar: [...opc.evitar, ...ag.evitar, ...ag.sem.map((k) => `i:${k}`)], panelas: opc.panelas }).slice(0, 12).map((r) => { const f = Object.keys(r.ing).filter((k) => !ag.tenho.includes(k) && !opc.casa.includes(k)); return { r, faltam: f, pesa: f.filter((k) => !ehApoio(k)).length }; }) : [], achouNome = pediu.length > 0;
    const l = achouNome ? pediu : ag ? receitasParaAgora(ag, opc) : [], y = l[agI % (l.length || 1)], tanto = ag ? ag.pessoas + ag.criancas / 2 : 0, achouPrato = achouNome || Boolean(ag?.prato && y && ehOPrato(y.r, ag.prato));
    const falta = (x) => (x.faltam.length ? `Falta ${x.faltam.map(nomeCurto).join(", ").toLowerCase()}` : "Você tem tudo"), grupos = ag ? ag.tenho.filter((k) => !(k === "frango" && ag.tenho.includes("peito")) && !(k === "moida" && ag.tenho.includes("acem")) && !(k === "forma" && ag.tenho.includes("pao")) && !(k === "fermentobio" && ag.tenho.includes("fermento"))) : [];
    const rotulo = { peito: ag?.tenho.includes("frango") ? "Frango" : "", acem: ag?.tenho.includes("moida") ? "Carne" : "", pao: ag?.tenho.includes("forma") ? "Pão" : "", fermento: ag?.tenho.includes("fermentobio") ? "Fermento" : "" };
    tela(`<h3>O que dá para fazer?</h3>
      <form id="agForm" class="ag-form" autocomplete="off"><input class="in" id="agTxt" value="${esc(agTxt)}" placeholder="Como faz esfiha? Tenho ovo e pão" aria-label="O prato que você quer, ou o que você tem" enterkeyhint="search">${ouvir ? `<button type="button" class="ag-mic" id="agMic" aria-label="Falar">${ico("mic")}</button>` : ""}<button class="btn primary" type="submit" id="agVai"${y ? " hidden" : ""}>Achar receita</button></form>
      <p class="ml-voz" id="agOuve" role="status" aria-live="polite" hidden>${ico("mic")}<span id="agOuveTxt">Ouvindo… diga quantas pessoas e o que você tem.</span></p>
      ${ag?.prato && y && !achouPrato ? `<p class="rc-info">Ainda não tenho essa receita (${esc(ag.prato)}). Com o que você tem, dá para fazer:</p>` : ""}
      ${!ag ? "" : y ? `<div class="rc-heroi ag-uma" role="status">${emo(desenhoDaReceita(y.r.nome))}<b>${esc(y.r.nome)}</b><p>${tempoDe(y.r)} · ${esc(falta(y))}</p><button class="btn primary" type="button" id="agFazer">Ver como faz</button>${l.length > 1 ? `<button class="btn" type="button" id="agOutra">Outra ideia</button>` : ""}</div>` : `<p class="rc-nota">Com isso não achei uma receita. Diga mais uma coisa que você tem, ou troque a refeição.</p>`}
      ${ag ? "<h4>Mudar</h4>" : ""}
      ${ag ? `<div class="ag-quem"><button type="button" id="agMenos" aria-label="Menos uma pessoa"${ag.pessoas > 1 ? "" : " disabled"}>−</button><b role="status">${ag.pessoas} ${ag.pessoas === 1 ? "pessoa" : "pessoas"}${ag.criancas ? ` e ${ag.criancas} ${ag.criancas === 1 ? "criança" : "crianças"}` : ""}</b><button type="button" id="agMais" aria-label="Mais uma pessoa"${ag.pessoas < 10 ? "" : " disabled"}>+</button></div>` : `<p class="rc-info">Ou toque na refeição:</p>`}
      <div class="rc-chips">${["c", "a", "l", "j", "s"].map((k) => chip("data-agref", k, NOME_REF[k], ag?.ref === k && !achouPrato)).join("")}</div>
      ${grupos.length || ag?.sem.length || ag?.evitar.length ? `<div class="rc-chips ag-tem" aria-label="O que o app entendeu">${grupos.map((k) => `<button type="button" class="rc-chip" data-agtira="${k}" aria-label="Tirar ${esc(rotulo[k] || nomeCurto(k))}">${emo(desenhoDaCompra(INGREDIENTES[k].nome))}${esc(rotulo[k] || nomeCurto(k))} <span aria-hidden="true">✕</span></button>`).join("")}</div>${ag.sem.length || ag.evitar.length ? `<p class="hint">Sem ${esc([...(ag.evitar.includes("boi") ? ["carne"] : []), ...[["gluten", "glúten"], ["ovo", "ovo"], ["leite", "leite"], ...(ag.evitar.includes("boi") ? [] : [["porco", "porco"], ["frango", "frango"], ["peixe", "peixe"], ["camarao", "camarão"]])].flatMap(([k, n]) => (ag.evitar.includes(k) ? [n] : [])), ...ag.sem.filter((k) => !INGREDIENTES[k].tem.some((x) => ag.evitar.includes(x))).map(nomeCurto)].join(", ").toLowerCase())}.</p>` : ""}` : ""}
      ${ag?.estranhas.length && !achouNome ? `<p class="hint">Não achei receita com: ${esc(ag.estranhas.join(", "))}.</p>` : ""}`, () => { ag = null; agTxt = ""; inicio(); });
    $("agTxt").addEventListener("input", () => { $("agVai").hidden = false; });
    $("agForm").addEventListener("submit", (ev) => { ev.preventDefault(); const v = $("agTxt").value.trim(); if (!v) return $("agTxt").focus(); agora(v); });
    if ($("agMic")) $("agMic").onclick = () => ouvir({ mostra: (on) => { if ($("agOuve")) { $("agOuve").hidden = !on; $("agMic").classList.toggle("ativo", on); } }, parcial: (t) => { if ($("agOuveTxt")) $("agOuveTxt").textContent = `“${t}”`; }, texto: (t) => { if ($("agForm")) agora(t); } });
    const muda = (m) => { ag = { ...ag, ...m }; const s = $("dlg").scrollTop; agora(); $("dlg").scrollTop = s; };
    if (ag) { $("agMenos").onclick = () => muda({ pessoas: Math.max(1, ag.pessoas - 1) }); $("agMais").onclick = () => muda({ pessoas: Math.min(10, ag.pessoas + 1) }); }
    cada("[data-agref]", (b) => { if (!ag) { ag = { ...entendeCozinha(""), pessoas: c.pessoas, criancas: c.criancas }; } agI = 0; agTxt = achouNome ? "" : agTxt; muda({ ref: b.dataset.agref, prato: "" }); });
    cada("[data-agtira]", (b) => { const par = { peito: ["frango"], acem: ["moida"], pao: ["forma"], fermento: ["fermentobio"] }, k = b.dataset.agtira, fora = [k, ...(par[k] || [])]; agI = 0; agTxt = ""; muda({ tenho: ag.tenho.filter((x) => !fora.includes(x)) }); });
    if ($("agFazer")) $("agFazer").onclick = () => receita(y.r.id, -1, () => agora(), tanto);
    if ($("agOutra")) $("agOutra").onclick = () => { agI = (agI + 1) % l.length; muda({}); };
  }

  /* Com o que eu tenho, e todas */
  const linhaR = (r, extra = "") => `<li class="rc-prato"><button type="button" class="rc-abre" data-rcver="${r.id}">${emo(desenhoDaReceita(r.nome))}<span class="rc-tx"><b>${esc(r.nome)}</b><small>${tempoDe(r)} · ${nivel(r)}${extra ? ` · ${esc(extra)}` : ""}</small></span></button></li>`;
  const poucoPara = (n) => (r) => naoChega(r, n, quantoTem(despensa()));
  let voltaTenho = null;
  function tenho(volta = voltaTenho) {
    voltaTenho = volta;
    const c = le(), desp = despensa(), todosQ = [...new Set([...c.casa, ...Object.keys(desp)])], x = receitasComOQueTenho(todosQ, { ...c, pouco: poucoPara(porcoes(c)) }), conta = (n) => ["c", "a", "j"].map((k) => `<div><b>${n[k]}</b><small>${REFEICOES[k]}</small></div>`).join("");
    const sel = todosQ.filter((k) => !ehApoio(k)), nd = Object.keys(desp), falta = (y) => (y.faltam.length ? `falta ${y.faltam.map(nomeCurto).join(", ").toLowerCase()}` : "você tem tudo");
    tela(`<h3>O que tenho em casa</h3>
      ${sel.length ? `<div class="rc-conta" role="status">${conta(x.n)}</div><p class="rc-info">${x.prontas.length ? "Receitas que dá para fazer agora." : "Ainda não dá para fechar uma receita. Veja o que falta."}</p>` : `<p class="rc-info">Marque o que tem em casa e veja o que dá para fazer.</p>`}${sinal("com-casa", { muda: false })}
      ${sel.length ? `<button class="btn primary" type="button" id="rcVer">Ver as receitas (${x.prontas.length + x.quase.length})</button>` : ""}
      ${soTenho && sel.length ? `<div id="rcRes">${x.prontas.length ? `<h4>Dá para fazer</h4><ul class="rc-pratos">${x.prontas.map((y) => linhaR(y.r, falta(y))).join("")}</ul>` : ""}${x.quase.length ? `<h4>Falta pouco</h4><ul class="rc-pratos">${x.quase.slice(0, 20).map((y) => linhaR(y.r, falta(y))).join("")}</ul>` : ""}
        <a class="rc-web" href="${esc(linkMaisReceitas(sel.slice(0, 4).map(nomeCurto)))}" target="_blank" rel="noopener">Procurar mais na internet</a></div>` : `${nd.length ? `<h4>Sobrou das compras</h4><ul class="rc-ing">${nd.map((k) => `<li><span>${emo(desenhoDaCompra(INGREDIENTES[k].nome))}${esc(nomeCurto(k))} · ${esc(textoDaMedida(k, desp[k].q))}${acabando({ [k]: desp[k] }).length ? ` <b class="rc-tag">acabando</b>` : ""}</span><button type="button" class="link" data-dx="${k}" aria-label="Acabou: ${esc(nomeCurto(k))}">Acabou</button></li>`).join("")}</ul>` : ""}${marcaCasa(c.casa)}`}`, () => { if (voltaTenho) { const v = voltaTenho; voltaTenho = null; soTenho = false; v(); } else if (soTenho) { soTenho = false; tenho(); } else inicio(); });
    if ($("rcVer")) { if (soTenho) $("rcVer").textContent = "Mudar o que eu tenho"; $("rcVer").onclick = () => { soTenho = !soTenho; tenho(); }; }
    cada("[data-casa]", (b) => { const y = $("dlg").scrollTop; grava({ casa: alterna(le().casa, b.dataset.casa) }); tenho(); $("dlg").scrollTop = y; });
    cada("[data-rcver]", (b) => { const v = voltaTenho; receita(b.dataset.rcver, -1, () => { soTenho = true; tenho(v); }); });
    cada("[data-dx]", (b) => { const antes = despensa(), d = { ...antes }; delete d[b.dataset.dx]; gravaDesp(d); tenho(); toastDesfazer(`${nomeCurto(b.dataset.dx)} saiu de casa.`, () => { gravaDesp(antes); if ($("rcRoot")) tenho(); }); });
  }
  let busca = "", dific = "", refT = "", tipoT = "", vejo = 24;
  /** O banco inteiro: a pessoa procura pelo nome, pelo ingrediente ou pergunta "como faz esfiha". */
  let filtrosT = false;   // os filtros abertos continuam abertos
  function todas() {
    const c = le(), p = precos(), GRUPO = Object.fromEntries([["esp", ehEspecial], ...FILTROS.map(([k, , f]) => [k, f])]), dia = Number(hoje().replace(/-/g, ""));
    const TIPOS = [["esp", "Especiais"], ...FILTROS.filter(([k]) => k !== "whey" || usaSuplemento()).map(([k, n]) => [k, n])];
    const acha = () => {
      const l = procura(busca, { ref: refT, evitar: c.evitar, panelas: c.panelas, ok: (r) => (!GRUPO[filtro] || GRUPO[filtro](r)) && (!tipoT || capituloDe(r) === tipoT) && (!dific || nivelDe(r) === dific) });
      if (busca.trim()) return l; const nossas = l.filter((r) => !r.livro).map((r) => [custoPorPessoa(r, p), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); return [...nossas, ...embaralha(l.filter((r) => r.livro), dia)];
    };
    let l = acha();
    const lista = () => `<p class="rc-info" role="status">${l.length.toLocaleString("pt-BR")} ${l.length === 1 ? "receita" : "receitas"}</p>${l.length ? `<ul class="rc-pratos">${l.slice(0, vejo).map((r) => linhaR(r, ["fit", "leve"].includes(filtro) ? `${nutre(r).kcal} kcal · ${nutre(r).prot} g de proteína` : `${brl(custoPorPessoa(r, p))} por pessoa`)).join("")}</ul>${l.length > vejo ? `<button class="btn" type="button" id="rcMais">Mostrar mais</button>` : ""}` : `<p class="rc-nota">Não achei aqui.${dific || filtro || refT || tipoT ? " Tente sem os filtros." : " Tente o nome do prato ou um ingrediente."}</p>`}${busca.trim() && l.length < 12 ? `<a class="rc-web" href="${esc(linkMaisReceitas([busca.trim()]))}" target="_blank" rel="noopener">Procurar na internet</a>` : ""}`;
    tela(`<h3>Todas as receitas</h3><input class="in" id="rcBusca" type="search" value="${esc(busca)}" placeholder="Esfiha, camarão, vegano…" aria-label="Procurar receita por nome ou ingrediente" autocomplete="off" enterkeyhint="search">
      <details class="rc-mais" id="rcFiltros"${filtrosT || dific || refT || tipoT ? " open" : ""}><summary><span><b>Filtros</b><small>Tipo, refeição e dificuldade</small></span></summary><div class="rcx"><select class="in" id="rcCap" aria-label="Tipo de comida"><option value="">Todo tipo de comida</option>${CAPITULOS.map(([k, n, e]) => `<option value="${k}"${tipoT === k ? " selected" : ""}>${e} ${n}</option>`).join("")}</select>
      <select class="in" id="rcTipo" aria-label="Qual refeição">${[["", "Qualquer refeição"], ...Object.entries(NOME_REF)].map(([k, n]) => `<option value="${k}"${refT === k ? " selected" : ""}>${n}</option>`).join("")}</select>
      <div class="rc-chips" role="group" aria-label="Dificuldade">${NIVEIS.map(([k, n]) => chip("data-nv", k, n, dific === k)).join("")}</div></div></details>
      <div class="rc-chips cm-tipo" role="group" aria-label="Tipo de receita">${TIPOS.map(([k, n]) => chip("data-tipo", k, n, filtro === k)).join("")}</div>
      <div id="rcAchei">${lista()}</div>`, () => { vejo = 24; ondeLista = 0; filtrosT = false; inicio(); });
    if (ondeLista) { $("dlg").scrollTop = ondeLista; ondeLista = 0; } $("rcFiltros").ontoggle = (ev) => { filtrosT = ev.target.open; };
    const liga = () => { cada("[data-rcver]", (b) => { const y = $("dlg").scrollTop; receita(b.dataset.rcver, -1, () => { ondeLista = y; todas(); }); }); if ($("rcMais")) $("rcMais").onclick = () => { vejo += 24; $("rcAchei").innerHTML = lista(); liga(); }; }; liga();
    let espera = 0; const refaz = () => { vejo = 24; todas(); };
    $("rcBusca").addEventListener("input", (ev) => { busca = ev.target.value; clearTimeout(espera); espera = setTimeout(() => { if (!$("rcAchei")) return; vejo = 24; l = acha(); $("rcAchei").innerHTML = lista(); liga(); }, 160); });
    $("rcTipo").onchange = (ev) => { refT = ev.target.value; refaz(); }; $("rcCap").onchange = (ev) => { tipoT = ev.target.value; refaz(); }; cada("[data-tipo]", (b) => { filtro = filtro === b.dataset.tipo ? "" : b.dataset.tipo; refaz(); }); cada("[data-nv]", (b) => { dific = dific === b.dataset.nv ? "" : b.dataset.nv; refaz(); });
  }
  return {
    /** Receita que chegou pelo nome (grupo): as nossas primeiro, depois as do livro. */
    peloNome: (n) => RECEITAS.find((r) => r.nome === n) || livro().find((r) => r.nome === n) || null,
    nome: () => nomeDo(le()), abrir: () => { fora = false; inicio(); }, deFora: (fn) => { renovaAvisos(); fora = true; fn(); }, fechou: () => { fora = false; }, comeca: () => comeca(), tenho: () => tenho(null), estoque: () => estoque.abrir(inicio), receber: () => receber(), temEmCasa: (nome) => estoque.temEmCasa(nome), lembrar: () => lembrar(), comProteina: () => { filtro = "fit"; busca = dific = refT = tipoT = ""; todas(); }, agora: (txt) => { ag = null; agTxt = ""; agora(txt ?? null); }, todas: () => { filtro = busca = dific = refT = tipoT = ""; todas(); }, especiais: () => { filtro = "esp"; busca = dific = refT = tipoT = ""; todas(); }, receita: (id, volta) => receita(id, -1, volta), evitar: () => le().evitar, precos, slots: () => le().slots,
    /** A compra da lista foi paga: o que é das receitas entra na despensa, embalagem inteira. */
    comprou: (itens) => { estoque.comprou(itens, (n) => Boolean(ingredienteDoNome(n))); gravaDesp(guardaCompra(despensa(), itens, hoje())); },
    protPorDia: () => { const c = le(); if (new Set(c.slots.filter((s) => s.ref !== "s").map((s) => s.ref)).size < 3) return 0; const ds = [...new Set(c.slots.map((s) => s.data))]; return ds.length ? Math.round(ds.reduce((t, d) => t + somaDoDia(c.slots.filter((s) => s.data === d), c.estilo === "fit" ? c.fator : 1).prot, 0) / ds.length) : 0; },
    /** Os pratos de hoje, para o Início. */
    metaMudou, montaPelaMeta, usaWhey: () => usaSuplemento(), comWhey: () => { filtro = "whey"; busca = dific = refT = tipoT = ""; todas(); },
    /** Uma receita com whey que cabe no que falta hoje, uma por dia. null = não usa, ou não cabe. */
    ideiaWhey: (falta) => { if (!usaSuplemento()) return null; const l = receitasQueServem({ evitar: evitarEm(le(), hoje()) }).filter((r) => temWhey(r) && nutre(r).kcal <= falta); if (!l.length) return null; const r = l[Number(hoje().slice(8)) % l.length]; return { cartao: (r) => cartao(r), id: r.id, nome: r.nome, des: desenhoDaReceita(r.nome), ...nutre(r) }; },
    hoje: () => le().slots.map((s, i) => ({ ...s, i })).filter((s) => s.data === hoje()).map((s) => comNome(s, s.i)), marca, evitarHoje: () => evitarEm(le(), hoje()),
    abrirPrato: (i, volta = inicio) => { const s = le().slots[i]; if (s) receita(s.id, i, volta); else volta(); },
  };
}
