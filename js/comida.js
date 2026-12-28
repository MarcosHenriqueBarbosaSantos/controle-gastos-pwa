/* ---------- O dia de comer (contas puras; testes em tests/v398.test.mjs) ----------
   O que a pessoa comeu, quanto ainda cabe na meta e a água. Valores aproximados, por porção caseira. Passar da meta não é erro: o app não dá bronca. */
/** [id, nome, porção, desenho, kcal, proteína em g, o que tem (para quem evita)] */
export const COMIDAS = [
  ["cafe", "Café com açúcar", "1 xícara", "☕", 40, 0, []],
  ["cafeleite", "Café com leite", "1 xícara", "🥛", 80, 4, ["leite"]],
  ["pao", "Pão com manteiga", "1 pão francês", "🥖", 220, 5, ["gluten", "leite"]],
  ["queijo", "Pão com queijo", "1 pão francês", "🧀", 280, 12, ["gluten", "leite"]],
  ["tapioca", "Tapioca", "1 média", "🫓", 170, 0, []],
  ["cuscuz", "Cuscuz", "1 pedaço", "🌽", 170, 4, []],
  ["ovo", "Ovos", "2 ovos", "🍳", 160, 12, ["ovo"]],
  ["banana", "Banana", "1 unidade", "🍌", 90, 1, []],
  ["maca", "Maçã", "1 unidade", "🍎", 80, 0, []],
  ["iogurte", "Iogurte", "1 potinho", "🥣", 120, 6, ["leite"]],
  ["castanha", "Castanhas ou amendoim", "1 punhado", "🥜", 170, 6, []],
  ["whey", "Whey", "1 dose", "🥤", 120, 24, ["leite"]],
  ["arrozfeijao", "Arroz e feijão", "1 prato", "🍛", 330, 11, []],
  ["frango", "Frango grelhado", "1 filé", "🍗", 200, 36, ["frango"]],
  ["carne", "Bife", "1 médio", "🥩", 240, 32, ["boi"]],
  ["peixe", "Peixe", "1 filé", "🐟", 170, 28, ["peixe"]],
  ["salada", "Salada", "1 prato", "🥗", 50, 2, []],
  ["macarrao", "Macarrão com molho", "1 prato", "🍝", 380, 12, ["gluten", "ovo"]],
  ["lanche", "Hambúrguer", "1 simples", "🍔", 450, 24, ["gluten", "boi", "leite"]],
  ["pizza", "Pizza", "1 fatia", "🍕", 280, 12, ["gluten", "leite"]],
  ["salgado", "Salgado", "1 unidade", "🥟", 290, 9, ["gluten", "frango"]],
  ["marmita", "Marmita", "1 média", "🍱", 650, 35, ["boi", "frango"]],
  ["refri", "Refrigerante", "1 lata", "🧃", 140, 0, []],
  ["suco", "Suco", "1 copo", "🍹", 120, 1, []],
  ["cerveja", "Cerveja", "1 lata", "🍺", 150, 1, ["gluten"]],
  ["doce", "Chocolate", "1 barrinha", "🍫", 140, 2, ["leite"]],
  ["sorvete", "Sorvete", "1 bola", "🍨", 130, 2, ["leite"]],
  ["bolo", "Bolo", "1 fatia", "🍰", 240, 4, ["gluten", "ovo"]],
].map(([id, nome, porcao, des, kcal, prot, tem]) => ({ id, nome, porcao, des, kcal, prot, tem }));

/** Outras comidas comuns: não ficam nos botões, mas o app entende quando a pessoa escreve ou fala. */
export const MAIS_COMIDAS = [
  ["arroz", "Arroz", "4 colheres de sopa", "🍚", 130, 3, []], ["feijao", "Feijão", "1 concha", "🫘", 80, 5, []], ["lasanha", "Lasanha", "1 pedaço", "🍝", 450, 24, ["gluten", "leite", "boi", "ovo"]],
  ["estrogonofe", "Estrogonofe com arroz", "1 prato", "🍛", 600, 35, ["leite"]], ["feijoada", "Feijoada", "1 prato", "🍲", 600, 32, ["porco"]], ["churrasco", "Churrasco", "3 pedaços", "🥩", 400, 38, ["boi"]], ["parmegiana", "Parmegiana", "1 filé", "🍛", 480, 36, ["gluten", "leite"]],
  ["fritas", "Batata frita", "1 porção pequena", "🍟", 310, 4, []], ["batata", "Batata cozida", "1 média", "🥔", 90, 2, []], ["batatadoce", "Batata-doce", "1 média", "🍠", 130, 1, []], ["pure", "Purê de batata", "3 colheres de sopa", "🥔", 130, 2, ["leite"]], ["farofa", "Farofa", "2 colheres de sopa", "🥣", 130, 1, []], ["mandioca", "Mandioca cozida", "2 pedaços", "🍠", 150, 1, []],
  ["cachorro", "Cachorro-quente", "1 unidade", "🌭", 400, 14, ["gluten", "porco"]], ["pastel", "Pastel", "1 unidade", "🥟", 330, 9, ["gluten"]], ["paoqueijo", "Pão de queijo", "1 unidade", "🧀", 130, 3, ["leite"]], ["sanduiche", "Sanduíche natural", "1 unidade", "🥪", 300, 16, ["gluten"]], ["misto", "Misto-quente", "1 unidade", "🥪", 320, 17, ["gluten", "leite", "porco"]],
  ["sushi", "Sushi", "8 peças", "🍣", 320, 14, ["peixe"]], ["sopa", "Sopa", "1 prato", "🍲", 180, 8, []], ["linguica", "Linguiça", "1 gomo", "🌭", 260, 14, ["porco"]], ["atum", "Atum", "1 lata", "🐟", 140, 28, ["peixe"]], ["fatiaqueijo", "Queijo", "1 fatia", "🧀", 80, 5, ["leite"]], ["presunto", "Presunto", "2 fatias", "🥓", 30, 5, ["porco"]],
  ["acai", "Açaí com granola", "1 copo de 300 ml", "🫐", 400, 5, []], ["mamao", "Mamão", "1 fatia", "🍈", 60, 1, []], ["laranja", "Laranja", "1 unidade", "🍊", 60, 1, []], ["manga", "Manga", "1 unidade", "🥭", 130, 1, []], ["melancia", "Melancia", "1 fatia", "🍉", 70, 1, []], ["uva", "Uva", "1 cacho pequeno", "🍇", 90, 1, []],
  ["leite", "Leite", "1 copo", "🥛", 120, 6, ["leite"]], ["vitamina", "Vitamina de fruta", "1 copo", "🥤", 200, 7, ["leite"]], ["aveia", "Aveia", "2 colheres de sopa", "🥣", 80, 3, []], ["granola", "Granola", "3 colheres de sopa", "🥣", 130, 3, []], ["panqueca", "Panqueca", "1 unidade", "🥞", 200, 8, ["gluten", "ovo", "leite"]],
  ["biscoito", "Biscoito", "4 unidades", "🍪", 130, 2, ["gluten"]], ["pipoca", "Pipoca", "1 pote", "🍿", 150, 3, []], ["brigadeiro", "Brigadeiro", "1 unidade", "🍫", 70, 1, ["leite"]], ["pudim", "Pudim", "1 fatia", "🍮", 230, 6, ["leite", "ovo"]], ["vinho", "Vinho", "1 taça", "🍷", 125, 0, []], ["cafepuro", "Café sem açúcar", "1 xícara", "☕", 5, 0, []], ["cocoagua", "Água de coco", "1 copo", "🥥", 50, 0, []], ["amendoim", "Pasta de amendoim", "1 colher de sopa", "🥜", 90, 4, []],
].map(([id, nome, porcao, des, kcal, prot, tem]) => ({ id, nome, porcao, des, kcal, prot, tem }));
const TODAS = new Map([...COMIDAS, ...MAIS_COMIDAS].map((c) => [c.id, c]));
/* Como a pessoa fala, do mais comprido para o mais curto. O último número é quantas unidades tem a porção (padrão 1). */
const FALA = [
  [/caldos? de cana|garapas?/, "suco"], [/pas(?:tel|teis)(?: de [a-z]+)?/, "pastel"], [/(?:marmitas?|marmitex|pratos? feitos?)(?: (?:com|de) (?:arroz (?:e )?)?(?:feijao (?:e )?)?[a-z]+)?/, "marmita"],
  [/cafe com leite|pingado/, "cafeleite"], [/cafe (?:sem acucar|puro|preto)/, "cafepuro"], [/cafezinhos?|cafes?/, "cafe"], [/arroz (?:e|com) feijao|feijao com arroz/, "arrozfeijao"], [/agua de coco/, "cocoagua"], [/pao de queijo|paes de queijo/, "paoqueijo"], [/pa(?:o|es)(?: frances(?:es)?| de forma)? com queijo/, "queijo"], [/pa(?:o|es)(?: frances(?:es)?| de forma)?(?: com (?:manteiga|margarina)| na chapa)?|paozinho/, "pao"],
  [/pasta de amendoim/, "amendoim"], [/castanhas?|amendoim|nozes/, "castanha"], [/batatas? fritas?|fritas/, "fritas"], [/batatas? doces?/, "batatadoce"], [/pure(?: de batata)?/, "pure"], [/batatas?/, "batata"], [/cachorros? quentes?|hot ?dogs?/, "cachorro"], [/mistos? quentes?|mistos?/, "misto"], [/sanduiches?(?: natura(?:l|is))?/, "sanduiche"],
  [/hamburguer(?:es)?|x (?:burguer|salada|tudo|bacon)|lanches?/, "lanche"], [/coxinhas?|esfihas?|esfirras?|empadas?|kibes?|quibes?|salgad(?:o|os|inhos?)/, "salgado"], [/pas(?:tel|teis)/, "pastel"], [/pizzas?/, "pizza"], [/lasanhas?/, "lasanha"], [/(?:strogonoff?|estrogonofe)(?: de (?:frango|carne))?(?: com arroz)?/, "estrogonofe"], [/feijoadas?/, "feijoada"], [/churrascos?/, "churrasco"], [/(?:frango|bife|file)? ?(?:a )?parmegiana/, "parmegiana"], [/marmitas?|pratos? feitos?/, "marmita"],
  [/arroz/, "arroz"], [/feijao/, "feijao"], [/macarrao|macarronada|espaguete|miojo/, "macarrao"], [/farofa/, "farofa"], [/mandiocas?|aipim|macaxeira/, "mandioca"], [/ovos?(?: (?:cozidos?|fritos?|mexidos?))?/, "ovo", 2], [/omeletes?/, "ovo"], [/(?:peitos? de |files? de |bifes? de )?frango(?: grelhados?| assados?)?/, "frango"], [/linguicas?|calabresas?/, "linguica"], [/atum/, "atum"], [/sushis?/, "sushi", 8], [/peixes?|tilapias?|salmao|sardinhas?/, "peixe"], [/bifes?|carnes?(?: moida| assada| de panela)?/, "carne"],
  [/presunto/, "presunto", 2], [/queijos?/, "fatiaqueijo"], [/saladas?|alface/, "salada"], [/sopas?|caldos?|canja/, "sopa"], [/tapiocas?/, "tapioca"], [/cuscuz/, "cuscuz"], [/panquecas?/, "panqueca"], [/aveia/, "aveia"], [/granola/, "granola"], [/vitaminas?/, "vitamina"], [/whey/, "whey"], [/iogurtes?/, "iogurte"], [/leite/, "leite"], [/acai/, "acai"],
  [/bananas?/, "banana"], [/macas?/, "maca"], [/mamao/, "mamao"], [/sucos?(?: de [a-z]+)?/, "suco"], [/laranjas?/, "laranja"], [/mangas?/, "manga"], [/melancias?/, "melancia"], [/uvas?/, "uva"], [/refri(?:gerante)?s?|coca(?: cola)?|guarana/, "refri"], [/cervejas?|chopp?s?/, "cerveja"], [/vinhos?/, "vinho"],
  [/brigadeiros?/, "brigadeiro"], [/pudi(?:m|ns)/, "pudim"], [/sorvetes?(?: de [a-z]+)?/, "sorvete"], [/bolos?(?: de [a-z]+)?/, "bolo"], [/chocolates?|bombo(?:m|ns)|doces?/, "doce"], [/biscoitos?|bolachas?/, "biscoito", 4], [/pipocas?/, "pipoca"],
];
/* Quanto pesa (g) ou mede (ml) a porção, para quem fala em gramas ou ml. */
const PESA = { arroz: 100, feijao: 100, arrozfeijao: 250, frango: 120, carne: 120, peixe: 130, macarrao: 230, batata: 130, batatadoce: 110, mandioca: 100, lasanha: 250, churrasco: 150, iogurte: 170, whey: 30, aveia: 20, castanha: 28, acai: 300, leite: 200, cafeleite: 200, suco: 250, refri: 350, cerveja: 350, vinho: 150, fatiaqueijo: 25, amendoim: 15, salada: 100, pure: 120, linguica: 90, fritas: 100, cocoagua: 200, granola: 30, sorvete: 60, bolo: 70 };
/* Porção com mais de uma unidade: "1 ovo" é meia porção, mas a pessoa vê "Ovos (1)". */
export const UNIDADES = { ovo: 2, sushi: 8, biscoito: 4, presunto: 2 };
const NUMERO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, meio: 0.5, meia: 0.5 };
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const MEDIDA = "(?:pratos?|copos?|xicaras?|fatias?|pedacos?|unidades?|colher(?:es)?(?: de sopa)?|conchas?|potes?|potinhos?|latas?|files?|doses?|taças?|tacas?|bolas?|porcao|porcoes|scoops?)";
const ENCHE = new Set("eu comi bebi tomei almocei jantei lanchei hoje no na de da do das dos com sem mais tambem um uma uns umas o a os as e foi depois muito pouco cafe manha almoco janta jantar lanche tarde noite grelhado frito cozido assado pequeno pequena grande medio media acucar".split(" "));
/** "comi 2 ovos, arroz e feijão e um refri" → { itens: [{ id, nome, des, kcal, prot, q }], sobrou: ["o que não conheço"] }. `q` = quantas porções. */
export function entendeComida(txt, minhas = []) {
  let t = ` ${semAcento(txt).replace(/(\d),(\d)/g, "$1.$2").replace(/[^a-z0-9. ,;+/\n-]+/g, " ").replace(/-/g, " ").replace(/\.(?!\d)/g, ",").replace(/[;+/\n,]/g, " , ").replace(/(\d)(g|gr|gramas|ml|kg)\b/g, "$1 $2").replace(/\s+/g, " ")} `;
  t = t.replace(/ (?:(?:no|de|para o|pro) )?(?:cafe da manha|cafe da tarde|lanche da tarde|lanche da manha)(?= )| (?:no|de|para o|pro) (?:almoco|jantar|lanche)(?= )| (?:na|da) (?:janta|ceia)(?= )/g, " ,").replace(/ meia pizza(?= )/g, " 4 fatias de pizza").replace(/ (?:uma |1 )?pizza inteira(?= )/g, " 8 fatias de pizza");
  const achados = [];
  // As que a pessoa já ensinou vêm antes de tudo: "açaí da esquina" é a dela, não o açaí comum.
  for (const c of [...minhas].sort((a, b) => b.nome.length - a.nome.length)) {
    const nome = semAcento(c.nome).replace(/[^a-z0-9]+/g, " ").trim(); if (nome.length < 3) continue;
    t = t.replace(new RegExp(` (?:(\\d+(?:\\.\\d+)?|um|uma|dois|duas|tres|quatro|cinco) )?${nome}(?= )`, "g"), (tudo, n, pos) => { achados.push({ pos, id: "minha", nome: c.nome, des: c.des, porcao: "porção", q: Math.min(20, Math.max(0.5, n ? NUMERO[n] ?? Number(n) : 1)), kcal: c.kcal, prot: c.prot, base: { kcal: c.kcal, prot: c.prot } }); return ` ${"#".repeat(Math.max(1, tudo.length - 1))}`; });
  }
  for (const [re, id, un = 1] of FALA) {
    const m = new RegExp(` (?:(\\d+(?:\\.\\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|meio|meia) )?(?:(kg|quilos?|g|gr|gramas|ml) )?(?:(${MEDIDA}) )?(?:de |do |da )?(?:${re.source})(?= )`, "g");
    t = t.replace(m, (tudo, n, peso, med, pos) => {
      const v = n ? NUMERO[n] ?? Number(n) : 0, c = TODAS.get(id); let q = 1;
      if (peso) { const g = v * (/^k|^q/.test(peso) ? 1000 : 1); q = PESA[id] && g ? g / PESA[id] : 1; } else if (v) q = med ? v : v / un;
      achados.push({ pos, id, nome: c.nome, des: c.des, porcao: c.porcao, q: Math.min(20, Math.max(0.1, Math.round(q * 100) / 100)), kcal: c.kcal, prot: c.prot }); return ` ${"#".repeat(Math.max(1, tudo.length - 1))}`;
    });
  }
  const itens = achados.sort((a, b) => a.pos - b.pos).map(({ pos, ...x }) => ({ ...x, kcal: Math.round((x.kcal * x.q) / 5) * 5, prot: Math.round(x.prot * x.q) }));
  const sobrou = t.replace(/#+/g, ",").split(/,| e /).map((p) => p.trim().split(" ").filter((w) => w && !ENCHE.has(w) && !/^[\d.]+$/.test(w) && w.length > 2).join(" ")).filter(Boolean).slice(0, 3);
  return { itens, sobrou };
}
/** As comidas que a pessoa pôs pelo nome, com calorias: da mais recente para a mais antiga. Ela ensina uma vez e o app lembra. */
export function minhasComidas(comeu) {
  const sabe = new Set([...COMIDAS, ...MAIS_COMIDAS].map((c) => semAcento(c.nome))), m = new Map();
  for (const x of [...comeu].reverse()) { const k = semAcento(x.nome).trim(); if (!x.prato && x.des === "🍽️" && x.kcal && !sabe.has(k) && !/ × |\(/.test(x.nome) && !m.has(k)) m.set(k, { nome: x.nome, des: x.des, kcal: x.kcal, prot: x.prot }); }
  return [...m.values()].slice(0, 12);
}
/** "Comi 2 ovos e pão", dito no Lançar. Com preço na frase, é gasto; sem comida conhecida, também não é daqui. */
export function ehComidaFalada(txt) {
  const t = ` ${semAcento(txt).replace(/[^a-z0-9$ ]+/g, " ").replace(/\s+/g, " ").trim()} `;
  if (!/^ (?:eu )?(?:ja |hoje )*(?:eu )?(?:comi|bebi|tomei|almocei|jantei|lanchei) /.test(t) || / (reais|real|centavos|pix|debito|credito|cartao|gast\w+|pag\w+|custou|paguei) |r\$/.test(t) || /\d+[.,]\d{2}(?!\d)/.test(String(txt)) || / \d+ $/.test(t)) return false;
  return entendeComida(txt).itens.length > 0;
}
/** Os últimos 7 dias, para ver a semana de uma vez. alvo(data) = a meta daquele dia. Dia sem nada anotado não conta como falha. */
export function semanaDaDieta(comeu, hoje, alvo) {
  const dias = Array.from({ length: 7 }, (_, i) => { const data = new Date(Date.parse(hoje + "T12:00:00Z") - (6 - i) * 864e5).toISOString().slice(0, 10), kcal = comeu.filter((x) => x.data === data).reduce((t, x) => t + x.kcal, 0), a = alvo(data); return { data, kcal, pct: a > 0 ? Math.min(130, Math.round((kcal / a) * 100)) : 0, estado: !kcal ? "vazio" : kcal > a * 1.05 ? "passou" : "dentro" }; });
  const tem = dias.filter((d) => d.estado !== "vazio"); return { dias, n: tem.length, dentro: tem.filter((d) => d.estado === "dentro").length };
}
/** "Ovos", "3 × Pizza", "Arroz (meia porção)". */
export const nomeComQtd = (x) => (UNIDADES[x.id] && x.q !== 1 ? `${x.nome} (${Math.max(1, Math.round(x.q * UNIDADES[x.id]))})` : x.q === 1 ? x.nome : x.q === 0.5 ? `${x.nome} (meia porção)` : `${String(Math.round(x.q * 10) / 10).replace(".", ",")} × ${x.nome}`);

/** O que gasta além do dia comum. [id, nome, desenho, intensidade (MET, do Compêndio de Atividades Físicas)] */
export const ATIVIDADES = [["andar", "Caminhada", "🚶", 3.5], ["correr", "Corrida", "🏃", 8], ["bike", "Bicicleta", "🚲", 6], ["bola", "Futebol", "⚽", 7], ["danca", "Dança", "💃", 5], ["nadar", "Natação", "🏊", 6], ["casa", "Faxina", "🧹", 3.3], ["passeio", "Passeio na rua", "🛍️", 2.8], ["peso", "Mudança ou obra", "📦", 5.5]].map(([id, nome, des, met]) => ({ id, nome, des, met }));
/** Só o que passa do gasto de ficar parado, porque esse já está na meta. */
export const kcalDaAtividade = (met, min, peso) => Math.round(((met - 1) * peso * min) / 600) * 10;
/** Quanto a meta de hoje sobe. Quem quer perder gordura come de volta só a metade: a conta de exercício costuma sair maior do que é. */
export const extraDoDia = (mexeu, data, objetivo = "manter") => Math.min(1000, Math.round((mexeu.filter((x) => x.data === data).reduce((t, x) => t + x.kcal, 0) * (objetivo === "perder" ? 0.5 : 1)) / 10) * 10);

export const COPO = 0.25, MAX_COPOS = 40;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const num = (v, max) => { const n = Math.round(Number(String(v ?? "").replace(",", "."))); return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0; };
/** Digitou "350" ou "1.200": número inteiro. Vazio ou texto = 0. */
export const lerKcal = (t) => num(String(t || "").replace(/\.(?=\d{3}\b)/g, ""), 5000);
/** `prato` liga a anotação à receita da semana: marcar e desmarcar mexem na mesma linha. */
export function limpaDia(o) {
  const comeu = (Array.isArray(o?.comeu) ? o.comeu : []).filter((x) => x && DATA.test(x.data || "") && x.nome && x.id)
    .map((x) => ({ id: String(x.id).slice(0, 60), data: x.data, nome: String(x.nome).slice(0, 60), des: String(x.des || "🍽️").slice(0, 8), kcal: num(x.kcal, 5000), prot: num(x.prot, 400), ...(x.prato ? { prato: String(x.prato).slice(0, 60) } : {}) }));
  const dias = [...new Set(comeu.map((x) => x.data))].sort().slice(-60);
  const agua = Object.fromEntries(Object.entries(o?.agua && typeof o.agua === "object" ? o.agua : {}).filter(([d, n]) => DATA.test(d) && Number(n) > 0).sort().slice(-60).map(([d, n]) => [d, num(n, MAX_COPOS)]));
  const tomou = (Array.isArray(o?.tomou) ? o.tomou : []).filter((d) => DATA.test(d)); // os dias em que tomou a creatina
  const mexeu = (Array.isArray(o?.mexeu) ? o.mexeu : []).filter((x) => x && DATA.test(x.data || "") && x.id && x.nome).map((x) => ({ id: String(x.id).slice(0, 60), data: x.data, nome: String(x.nome).slice(0, 40), des: String(x.des || "🏃").slice(0, 8), min: num(x.min, 600), kcal: num(x.kcal, 3000) })).slice(-200);
  return { comeu: comeu.filter((x) => dias.includes(x.data)), mexeu, agua, tomou: [...new Set(tomou)].sort().slice(-60) };
}
export const chaveDoPrato = (s) => `${s.data}|${s.ref}|${s.id}`;
/** Tudo o que foi comido no dia: o anotado e as receitas feitas em outro aparelho (feitas na semana, mas sem anotação aqui). */
export function comidoNoDia(comeu, pratos, data) {
  const l = comeu.filter((x) => x.data === data), ja = new Set(l.map((x) => x.prato).filter(Boolean));
  return [...l, ...pratos.filter((s) => s.feito && s.data === data && !ja.has(chaveDoPrato(s))).map((s) => ({ id: "", data, nome: s.nome, des: s.des, kcal: s.kcal, prot: s.prot, prato: chaveDoPrato(s) }))];
}
/** @param meta { kcal, prot, agua } ou null. Sem kcal na meta, não há conta de calorias: quem cuida disso é um profissional. */
export function resumoDoDia(lista, meta, copos = 0, extra = 0) {
  const kcal = lista.reduce((t, x) => t + x.kcal, 0), prot = lista.reduce((t, x) => t + x.prot, 0), conta = Boolean(meta?.kcal);
  const alvo = conta ? meta.kcal + extra : 0, alvoP = conta ? meta.prot || 0 : 0, alvoC = meta?.agua ? Math.ceil(Math.round((meta.agua / COPO) * 100) / 100) : 0;
  return { conta, extra: conta ? extra : 0, kcal, prot, alvo, alvoP, falta: Math.max(0, alvo - kcal), faltaP: Math.max(0, alvoP - prot), pct: alvo ? Math.min(100, Math.round((kcal / alvo) * 100)) : 0, pctP: alvoP ? Math.min(100, Math.round((prot / alvoP) * 100)) : 0, copos, alvoC, semNumero: lista.filter((x) => !x.kcal).length };
}
/** Dentro da dieta ou não, em palavras e sem bronca. Até 5% a mais ainda é dentro: as calorias são aproximadas. */
export function situacaoDaDieta(r) {
  if (!r.conta || !r.alvo) return null; const passou = Math.round((r.kcal - r.alvo) / 10) * 10;
  if (!r.kcal) return { id: "nada", passou: 0, dentro: true, texto: "Anote o que comer para acompanhar" };
  if (r.kcal > r.alvo * 1.05) return { id: "passou", passou, dentro: false, texto: "Passou um pouco. Amanhã segue normal" };
  if (r.kcal >= r.alvo * 0.9) return { id: "completa", passou: 0, dentro: true, texto: "Dentro da dieta, dia completo" };
  return { id: "dentro", passou: 0, dentro: true, texto: "Dentro da dieta" };
}
/** O que a pessoa anotou por conta própria no último dia com comida, até 7 dias atrás: serve para repetir em um toque. */
export function ultimoDia(comeu, hoje) {
  const min = new Date(Date.parse(hoje + "T12:00:00Z") - 7 * 864e5).toISOString().slice(0, 10), l = comeu.filter((x) => !x.prato && x.data < hoje && x.data >= min), d = l.map((x) => x.data).sort().pop();
  return d ? l.filter((x) => x.data === d) : [];
}
/** Três ideias do que ainda cabe. Falta proteína: ela vem primeiro. Bebida, doce e fritura não são sugeridos, mas podem ser anotados. */
const E_O = { queijo: "mucarela", frango: "peito", carne: "coxao", peixe: "tilapia", arrozfeijao: "feijao" };   // a comida e o ingrediente que a pessoa pode ter dito que não gosta
const FORA = new Set(["cafe", "refri", "cerveja", "doce", "sorvete", "bolo", "lanche", "pizza", "salgado", "suco", "whey", "marmita"]);
export function oQueCabe(r, evitar = []) {
  if (!r.conta || r.falta < 80) return [];
  const l = COMIDAS.filter((c) => !FORA.has(c.id) && c.kcal <= r.falta && !c.tem.some((t) => evitar.includes(t)) && !evitar.includes(`i:${E_O[c.id] || c.id}`));
  return l.map((c) => ({ c, p: r.faltaP > 10 ? c.prot / c.kcal : Math.min(c.kcal, 400) / 400 })).sort((a, b) => b.p - a.p).slice(0, 3).map((x) => x.c);
}
