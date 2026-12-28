/* ---------- "Somos 4, quero café da manhã, tenho ovo e pão" (puro; testes em tests/v398-cozinha.test.mjs) ----------
   Entende o pedido falado ou escrito e escolhe as receitas que dão para fazer. A tela está em js/cardapio.js. */
import { comecaNaVespera } from "./preparo.js";
import { INGREDIENTES, receitasQueServem, ehApoio, temProteina, ehMarmita, temWhey } from "./receitas.js";
const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const limpa = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.;!?\n]/g, ",").replace(/[^a-z0-9, ]+/g, " ").replace(/,/g, " , ").replace(/\s+/g, " ").trim().split(" ").map((x) => (NUM[x] && !["um", "uma"].includes(x) ? String(NUM[x]) : x)).join(" ");
/* Do nome mais comprido para o mais curto: "batata-doce" antes de "batata", "leite de coco" antes de "leite". */
const COMIDA = [
  [/arroz integral/, "arrozint"], [/pao integral/, "formaint"], [/pao sirio|pao arabe/, "sirio"], [/pao de hamburguer/, "hamb"], [/feijao fradinho|feijao de corda/, "fradinho"], [/trigo para quibe|trigo de quibe/, "trigoquibe"], [/carne seca|charque|jaba/, "carneseca"], [/salsichas?/, "salsicha"],
  [/queijo coalho/, "coalho"], [/ricota/, "ricota"], [/cogumelos?|champignon/, "cogumelo"], [/palmito/, "palmito"], [/berinjelas?/, "berinjela"], [/pepinos?/, "pepino"], [/beterrabas?/, "beterraba"], [/aboboras?|jerimum/, "abobora"], [/vagens|vagem/, "vagem"], [/quiabos?/, "quiabo"], [/chuchus?/, "chuchu"], [/espinafre/, "espinafre"], [/ervilhas?/, "ervilha"],
  [/tahine|tahini/, "tahine"], [/gergelim/, "gergelim"], [/azeite(?: de oliva)?(?! de dende)/, "azeite"], [/mostarda/, "mostarda"], [/mel/, "mel"], [/curry/, "curry"], [/paprica/, "paprica"], [/cominho/, "cominho"], [/oregano/, "oregano"], [/canela/, "canela"], [/coco(?: ralado)?/, "coco"], [/uvas? passas?|passas/, "uvapassa"], [/castanhas?/, "castanha"], [/morangos?/, "morango"], [/mangas?/, "manga"], [/abacaxis?/, "abacaxi"], [/mamao|mamoes/, "mamao"], [/laranjas?/, "laranja"],
  [/batatas? doces?/, "batatadoce"], [/pao de forma|pao de sanduiche/, "forma"], [/leite condensado/, "leitecond"], [/leite de coco/, "leitecoco"], [/creme de leite/, "creme"], [/pasta de amendoim|amendoim/, "pastamend"],
  [/farinha de mandioca|farofa/, "mandiocaf"], [/biscoitos?|bolachas?/, "biscoito"], [/amido( de milho)?|maisena|maizena/, "amido"], [/farinha de milho|flocao|cuscuz/, "flocao"], [/massa de lasanha/, "massalas"], [/farinha de rosca/, "rosca"], [/farinha( de trigo)?|trigo/, "trigo"], [/goma( de tapioca)?|tapioca/, "tapioca"], [/fuba/, "fuba"],
  [/feijao preto/, "feijaopreto"], [/(molho )?shoyu|molho de soja/, "shoyu"], [/(azeite de )?dende/, "dende"], [/(queijo )?(parmesao|ralado)/, "parmesao"], [/camarao|camaroes/, "camarao"], [/bacalhau/, "bacalhau"], [/costelas?/, "costela"], [/lombo( de porco)?/, "lombo"], [/bacon/, "bacon"], [/pimentao|pimentoes/, "pimentao"],
  [/molho( de tomate)?|extrato( de tomate)?/, "molho"], [/tomates?/, "tomate"], [/graos? de bico/, "graobico"], [/(proteina|carne) de soja|soja/, "soja"], [/feijao|feijoes/, "feijao"], [/arroz/, "arroz"], [/macarrao|massa|espaguete/, "macarrao"], [/ovos?/, "ovo"],
  [/peito de frango|file de frango/, "peito"], [/coxas?( de frango)?|sobrecoxas?/, "frango"], [/frango|galinha/, "peito frango"], [/carne moida/, "moida"], [/coxao mole|patinho|alcatra/, "coxao"], [/carne de porco|bistecas?|porco/, "bisteca"], [/calabresa|linguicas?/, "calabresa"], [/carnes?( de boi)?|bifes?|acem|musculo/, "acem moida"],
  [/sardinhas?/, "sardinha"], [/atum/, "atum"], [/file de peixe|peixes?|tilapia/, "tilapia"], [/presunto/, "presunto"], [/requeijao/, "requeijao"], [/queijos?|mucarela|mussarela/, "mucarela"], [/iogurtes?/, "iogurte"], [/margarina|manteiga/, "margarina"], [/aveia/, "aveia"], [/lentilhas?/, "lentilha"], [/milho/, "milho"],
  [/batatas?/, "batata"], [/cebolas?/, "cebola"], [/alho/, "alho"], [/cenouras?/, "cenoura"], [/abobrinhas?/, "abobrinha"], [/mandiocas?|aipim|macaxeira/, "mandioca"], [/repolho/, "repolho"], [/couve/, "couve"], [/alface|salada/, "alface"], [/brocolis/, "brocolis"], [/bananas?/, "banana"], [/limao|limoes/, "limao"], [/macas?/, "maca"],
  [/chocolate|achocolatado|cacau/, "chocolate"], [/acucar/, "acucar"], [/oleo|azeite/, "oleo"], [/fermento biologico|fermento de pao/, "fermentobio"], [/fermento (?:em po|quimico)/, "fermento"], [/fermento/, "fermento fermentobio"], [/pao|paes|paozinho/, "pao forma"], [/leite/, "leite"], [/cafe( em po)?/, "cafe"], [/tofu/, "tofu"], [/whey/, "whey"],
];
/* O prato que a pessoa pediu pelo nome: [como ela fala, o que o nome da receita tem]. "Fazer um pão" é a receita do pão, não um sanduíche. */
const PRATO = [["pao", /pa(?:o|ozinho|es)/, /^pao (de (frigideira|aveia|queijo)|caseiro)/], ["bolo", /bolos?/, /\bbolo\b/], ["bolinho", /bolinhos?/, /bolinho/], ["panqueca", /panquecas?/, /panqueca/], ["torta", /tortas?/, /\btorta/], ["sopa", /sopas?|caldos?/, /sopa|caldo|canja/], ["omelete", /omeletes?/, /omelete/], ["vitamina", /vitaminas?/, /vitamina/], ["mingau", /mingaus?/, /mingau/],
  ["cuscuz", /cuscuz/, /cuscuz/], ["tapioca", /tapiocas?/, /tapioca/], ["macarrão", /macarrao|macarronada/, /macarrao/], ["pudim", /pudim/, /pudim/], ["brigadeiro", /brigadeiros?/, /brigadeiro/], ["sorvete", /sorvetes?/, /sorvete/], ["mousse", /mousses?|musses?/, /mousse/], ["escondidinho", /escondidinho/, /escondidinho/], ["pizza", /pizzas?/, /pizza/], ["hambúrguer", /hamburguer(?:es)?/, /hamburguer/], ["lasanha", /lasanhas?/, /lasanha/], ["parmegiana", /parmegianas?/, /parmegiana/], ["estrogonofe", /estrogonofes?|strogonoffs?/, /estrogonofe/], ["nhoque", /nhoques?/, /nhoque/], ["fricassê", /fricasses?/, /fricasse/], ["rocambole", /rocamboles?/, /rocambole/], ["risoto", /risotos?/, /risoto/], ["feijoada", /feijoadas?/, /feijoada/], ["moqueca", /moquecas?/, /moqueca/], ["bobó", /bobo/, /bobo/], ["paella", /paellas?|paelha/, /paella/], ["yakisoba", /yakisobas?|yakissoba/, /yakisoba/], ["carbonara", /carbonara/, /carbonara/], ["coxinha", /coxinhas?/, /coxinha/], ["empadão", /empadao|empadoes/, /empadao/], ["quiche", /quiches?/, /quiche/], ["bacalhoada", /bacalhoada/, /bacalhoada/], ["vaca atolada", /vaca atolada/, /vaca atolada/], ["banoffee", /banoffees?|banofe/, /banoffee/], ["sanduíche", /sanduiches?/, /sanduiche|misto/]];
/* "Não como porco" vale para tudo o que tem porco, não só para a bisteca. */
const PROIBE = { bisteca: ["porco"], tilapia: ["peixe"], peito: ["frango"], leite: ["leite"], ovo: ["ovo"], camarao: ["camarao"] }, QUEIJOS = ["coalho", "ricota", "parmesao", "requeijao"];
export const ehOPrato = (r, prato) => Boolean(PRATO.find((x) => x[0] === prato)?.[2].test(limpa(r.nome)));
const REF = [[/cafe da manha|desjejum|hoje de manha/, "c"], [/cafe da tarde|lanche( da tarde)?|merenda/, "l"], [/almoco|almocar/, "a"], [/janta|jantar/, "j"], [/ceia/, "n"], [/sobremesas?|doces?/, "s"]];
const NADA = new Set("a o as os um uma uns umas de da do das dos e em na no nas nos com sem para pra pro por que eu nos a gente ai aqui la casa geladeira armario dispensa despensa so tambem mais muito muita pouco pouca algum alguma alguns algumas quero queria preciso fazer faz faca comer comida cozinhar receita receitas algo alguma coisa coisas tenho tem temos ter kg quilo quilos g gramas litro litros lata latas pacote pacotes caixa duzia resto sobrou sobra to estou estamos somos pessoas pessoa hoje agora me ajuda ajude sugere sugira monta monte por favor tudo todo toda tipo resto manha noite rapido rapida simples facil pode ser e ou mas nem nao".split(" "));
/** { pessoas, criancas, ref, tenho, sem, evitar, rapido, fit, marmita, estranhas } — o que não foi dito volta 0, "" ou vazio. */
export function entendeCozinha(txt) {
  let t = ` ${limpa(txt)} `; const r = { pessoas: 0, criancas: 0, ref: "", tenho: [], sem: [], evitar: [], prato: "", rapido: false, fit: false, marmita: false, estranhas: [] };
  const tira = (re, fn) => { t = t.replace(re, (...m) => { fn(...m); return " "; }); }, gente = (n) => { if (!r.pessoas) r.pessoas = Math.min(10, Math.max(1, Number(n))); };
  tira(/ (\d+) criancas? /, (_, n) => { r.criancas = Math.min(10, Number(n)); }); tira(/ uma crianca /, () => { r.criancas = 1; });
  tira(/ eu e (?:mais )?(\d+)(?: pessoas| amigos| filhos)? /, (_, n) => gente(Number(n) + 1)); tira(/ eu e (?:mais )?(?:a |o )?(?:minha|meu|uma|um) [a-z]+ /, () => gente(2));
  tira(/ (?:(?:nos )?somos|estamos em|(?:to|estou|estamos) com|tenho|tem|com|para|pra|em|e|sao)? ?(\d+) (?:adultos?|pessoas?|visitas?|convidados?|amigos?|amigas?|bocas) /, (_, n) => gente(n));
  tira(/ (?:somos|estamos em) (\d+) /, (_, n) => gente(n)); tira(/ (?:para|pra) (\d+)(?= (?:,|com|e|que|tenho|quero|$))/, (_, n) => gente(n)); tira(/ (?:to|estou) com (\d+)(?= (?:aqui|,|em|$))/, (_, n) => gente(n));
  tira(/ (?:so eu|sozinh[oa]|(?:so )?(?:para|pra) mim) /, () => gente(1));
  tira(/ vegan[oa]s?(?= )/, () => { r.evitar.push("boi", "porco", "frango", "peixe", "ovo", "leite"); r.sem.push("mel"); }); tira(/ vegetarian[oa]s?(?= )/, () => { r.evitar.push(...["boi", "porco", "frango", "peixe"].filter((x) => !r.evitar.includes(x))); });
  t = t.replace(/ (?:alergi[a-z]*|intoleran[a-z]*) (?:a |ao |com )?/g, " alergia ");
  tira(/ rapid[oa]s?| com pressa| pouco tempo| correndo/, () => { r.rapido = true; }); tira(/ fit | saudavel | dieta | (?:com |mais |muita )+proteina(?! de soja) /, () => { r.fit = true; }); tira(/ marmitas? /, () => { r.marmita = true; });
  t = t.replace(/batatas? doces?/g, "batata§doce"); for (const [re, k] of REF) { if (r.ref) break; tira(new RegExp(` (?:${re.source}) `), () => { r.ref = k; }); } t = t.replace(/§/g, " ");
  for (const [k, re] of PRATO) { if (r.prato) break; tira(new RegExp(` (?:${k === "pao" ? "" : "quero|queria|comer|"}fazer|faco|preparar|assar|receita de)(?: comer| fazer)?(?: um| uma| uns| umas)? (?:${re.source})(?= (?:,|e|${k === "pao" ? "" : "com|"}de|eu|tenho|mas|que|para|pra|algo|hoje|agora|$)|$)`), () => { r.prato = k; }); }
  t = ` ${t.replace(/\s+/g, " ").trim()} `;
  for (const [re, k] of COMIDA) t = t.replace(new RegExp(` (?:${re.source})(?= )`, "g"), ` #${k.replace(/ /g, "+")}`);
  t = t.replace(/ (?:lactose|laticinios?)(?= )/g, " !leite").replace(/ gluten(?= )/g, " !gluten");
  let nega = "", ant = "", falta = false, alergia = false;   // falta = "não tenho carne": só não tem; "sem carne" e "não quero carne": não come
  for (const p of t.trim().split(" ")) {
    if (p === "alergia") { nega = "sem"; falta = false; alergia = true; } else if (["nao", "nem"].includes(p)) { if (!nega) falta = false; nega = "nao"; } else if (["sem", "acabou", "falta", "faltou"].includes(p)) { nega = "sem"; falta = p !== "sem"; } else if (["tenho", "tem", "temos"].includes(p) && ant === "nao") falta = true; else if (["mas", "tenho", "tem", "temos", "com", "quero", "so"].includes(p) && !["nao", "nem"].includes(ant)) nega = ""; else if (p === "," && nega === "sem") nega = "";
    else if (p[0] === "#") { const l = p.slice(1).split("+"), onde = nega ? r.sem : r.tenho; if (nega && !falta && l.includes("acem")) { r.evitar.push("boi", "porco", "frango", "peixe"); ant = p; continue; } l.forEach((k) => { if (!onde.includes(k)) onde.push(k); if (nega && !falta) { const g = [...(PROIBE[k] || []), ...(alergia ? INGREDIENTES[k].tem : [])]; g.forEach((x) => { if (!r.evitar.includes(x)) r.evitar.push(x); }); if (k === "mucarela") r.sem.push(...QUEIJOS.filter((x) => !r.sem.includes(x))); } }); }
    else if (p[0] === "!") { if (nega && !r.evitar.includes(p.slice(1))) r.evitar.push(p.slice(1)); }
    else if (!nega && p.length > 3 && !NADA.has(p) && !/\d/.test(p) && r.estranhas.length < 3) r.estranhas.push(p);
    ant = p;
  }
  r.tenho = r.tenho.filter((k) => !r.sem.includes(k)); if (!r.tenho.length) r.estranhas = [];
  return r;
}
/** No Lançar, a pessoa também pode falar da comida. Só vale quando não há sinal de dinheiro nem de lista. */
export function ehPedidoDeCozinha(txt) {
  const t = ` ${limpa(txt)} `; if (/ (gast\w+|pag\w+|compr\w+|receb\w+|ganh\w+|reais|real|centavos|pix|debito|credito|cartao|lista|conta|custou|deu|vale) /.test(t) || /r\$|\d+[.,]\d{2}/i.test(String(txt))) return false;
  if (/ \d+ $/.test(t) && !/ (para|pra|somos|em|com) \d+ $/.test(t)) return false;   // termina em número solto: é valor
  const r = entendeCozinha(txt), pede = / (quero|queria|fazer|faco|cozinhar|comer|receitas?|preparar|sugere|sugira) /.test(t);
  return (pede && (Boolean(r.ref) || Boolean(r.prato) || r.tenho.length > 0)) || (/ (tenho|temos) /.test(t) && r.tenho.length > 1) || (r.pessoas > 0 && (Boolean(r.ref) || r.tenho.length > 0));
}
export const refDaHora = (h) => (h < 10 ? "c" : h < 15 ? "a" : h < 18 ? "l" : "j");
/** As receitas para agora, da que mais serve para a que menos serve: { r, faltam }. `casa` = o que o app já sabe que tem. */
export function receitasParaAgora(p, { evitar = [], panelas, casa = [], hora = 12, pouco = () => [], mais = [] } = {}) {   // pouco(r) = o que tem em casa mas não chega (o que a pessoa acabou de dizer que tem não entra)
  const ref = p.ref || refDaHora(hora), sem = new Set(p.sem), tem = new Set([...p.tenho, ...casa].filter((k) => !sem.has(k))), disse = new Set(p.tenho);
  const qual = p.prato && receitasQueServem({ mais, evitar: [...new Set([...evitar, ...p.evitar])], panelas }).filter((r) => ehOPrato(r, p.prato) && !Object.keys(r.ing).some((k) => sem.has(k)));
  const l = (qual?.length ? qual : receitasQueServem({ mais, ref, evitar: [...new Set([...evitar, ...p.evitar])], panelas, tempo: p.rapido ? 20 : 0 })).filter((r) => !Object.keys(r.ing).some((k) => sem.has(k)) && (!p.fit || temProteina(r)) && (!p.marmita || ehMarmita(r)) && (!temWhey(r) || tem.has("whey")))
    .map((r) => { const ks = Object.keys(r.ing), curto = new Set(pouco(r)), faltam = ks.filter((k) => !tem.has(k) || (curto.has(k) && !disse.has(k))); return { r, faltam, pesa: faltam.filter((k) => !ehApoio(k)).length, usa: ks.filter((k) => disse.has(k) && !ehApoio(k)).length }; });
  const bons = tem.size && !qual?.length ? l.filter((x) => x.pesa <= 2 && (x.usa || !p.tenho.some((k) => !ehApoio(k)))) : l;
  const todos = bons.sort((a, b) => (!tem.size ? 0 : qual?.length ? b.usa - a.usa || a.pesa - b.pesa : a.pesa - b.pesa || b.usa - a.usa) || a.r.min - b.r.min), cedo = qual?.length ? [] : todos.filter((x) => comecaNaVespera(x.r)).slice(0, 3);   // é para agora: o que fica de molho de um dia para o outro vem no fim
  return [...todos.filter((x) => qual?.length || !comecaNaVespera(x.r)).slice(0, 12 - cedo.length), ...cedo].map(({ r, faltam, pesa }) => ({ r, faltam, pesa }));
}
/** A pessoa não disse a refeição: vale a da hora, a não ser que outra feche só com o que ela tem. */
export function refQueServe(p, o) {
  const da = refDaHora(o.hora); if (!p.tenho.length) return da;
  const nota = (ref) => receitasParaAgora({ ...p, ref }, o)[0]?.pesa ?? 9; return [da, ...["c", "a", "l", "j"].filter((x) => x !== da)].reduce((m, x) => (nota(x) < nota(m) ? x : m), da);
}
