/* ---------- Receitas e cardápio da semana (contas puras; testes em tests/v391-receitas.test.mjs) ----------
   A pessoa diz quanto quer gastar, para quantos e em que dias; o app escolhe as receitas que cabem e monta a compra.
   A conta é a do CAIXA: embalagem inteira (1 kg de arroz, dúzia de ovos), não só a colher que vai na panela.
   Receitas escritas para o app (comida comum do dia a dia). Texto e foto de sites de receita não entram aqui.
   Preços: referência de São Paulo, de setembro a novembro de 2026 (Procon-SP/DIEESE e Plano e Compra) onde fonte = "p";
   fonte = "e" é estimativa nossa. O preço que a pessoa já pagou vale sempre mais que a referência. */
import { normalizaNome, qtdValida, centavosDaLinha, precoEfetivo, reais, centavos } from "./mercado.js";

/* id: [nome na lista, unidade da lista ("" = embalagem, "kg"), quanto vem (g, ml ou unidades), medida da receita, preço, fonte, marcas do que tem dentro, nome curto] */
const I = (nome, un, vem, med, preco, fonte, tem = "", curto = "") => ({ nome, un, vem, med, preco, fonte, tem: tem ? tem.split(" ") : [], curto: curto || nome });
export const INGREDIENTES = {
  arroz: I("Arroz 1 kg", "", 1000, "g", 5.2, "p", "", "Arroz"),
  feijao: I("Feijão carioca 1 kg", "", 1000, "g", 8.4, "p", "", "Feijão"),
  oleo: I("Óleo de soja 900 ml", "", 900, "ml", 7.7, "p", "", "Óleo"),
  macarrao: I("Macarrão 500 g", "", 500, "g", 3.3, "p", "gluten ovo", "Macarrão"),
  ovo: I("Ovos (dúzia)", "", 12, "un", 10.2, "p", "ovo", "Ovos"),
  frango: I("Coxa e sobrecoxa de frango", "kg", 1000, "g", 12, "e", "frango", "Coxa de frango"),
  peito: I("Peito de frango", "kg", 1000, "g", 19, "e", "frango"),
  moida: I("Carne moída", "kg", 1000, "g", 33.9, "p", "boi"),
  acem: I("Acém", "kg", 1000, "g", 33.9, "p", "boi", "Acém ou músculo"),
  calabresa: I("Linguiça calabresa", "kg", 1000, "g", 28, "e", "porco"),
  bisteca: I("Bisteca de porco", "kg", 1000, "g", 20, "e", "porco"),
  sardinha: I("Sardinha em lata", "", 1, "lata", 6.5, "e", "peixe"),
  leite: I("Leite 1 litro", "", 1000, "ml", 5.7, "p", "leite", "Leite"),
  mucarela: I("Queijo muçarela 200 g", "", 200, "g", 11.3, "p", "leite", "Muçarela"),
  presunto: I("Presunto 200 g", "", 200, "g", 6.5, "p", "porco", "Presunto"),
  requeijao: I("Requeijão 200 g", "", 200, "g", 6.9, "e", "leite", "Requeijão"),
  creme: I("Creme de leite 200 g", "", 200, "g", 3.8, "e", "leite", "Creme de leite"),
  margarina: I("Margarina 250 g", "", 250, "g", 4, "p", "leite", "Margarina"),
  forma: I("Pão de forma", "", 20, "fatia", 6.8, "p", "gluten leite"),
  pao: I("Pão francês", "kg", 20, "un", 20.5, "p", "gluten"),
  trigo: I("Farinha de trigo 1 kg", "", 1000, "g", 5, "p", "gluten", "Farinha de trigo"),
  fuba: I("Fubá 500 g", "", 500, "g", 3.5, "e", "", "Fubá"),
  flocao: I("Flocão de milho 500 g", "", 500, "g", 3.5, "e", "", "Flocão (cuscuz)"),
  tapioca: I("Goma de tapioca 500 g", "", 500, "g", 6.5, "e", "", "Goma de tapioca"),
  mandiocaf: I("Farinha de mandioca 500 g", "", 500, "g", 5, "e", "", "Farinha de mandioca"),
  aveia: I("Aveia 200 g", "", 200, "g", 4.5, "e", "gluten", "Aveia"),
  fermento: I("Fermento em pó 100 g", "", 100, "g", 4.5, "e", "", "Fermento em pó"),
  acucar: I("Açúcar 1 kg", "", 1000, "g", 3.7, "p", "", "Açúcar"),
  cafe: I("Café em pó 500 g", "", 500, "g", 24, "p", "", "Café"),
  molho: I("Molho de tomate 340 g", "", 340, "g", 4.5, "e", "", "Molho de tomate"),
  milho: I("Milho em lata", "", 170, "g", 3, "e"),
  lentilha: I("Lentilha 500 g", "", 500, "g", 8.5, "e", "", "Lentilha"),
  batata: I("Batata", "kg", 1000, "g", 7.7, "p"),
  cebola: I("Cebola", "kg", 1000, "g", 7.7, "p"),
  alho: I("Alho 100 g", "", 100, "g", 3.1, "p", "", "Alho"),
  tomate: I("Tomate", "kg", 1000, "g", 22.6, "p"),
  cenoura: I("Cenoura", "kg", 1000, "g", 6, "e"),
  abobrinha: I("Abobrinha", "kg", 1000, "g", 7, "e"),
  mandioca: I("Mandioca", "kg", 1000, "g", 8, "e"),
  repolho: I("Repolho", "", 1000, "g", 6, "e"),
  couve: I("Couve (maço)", "", 200, "g", 4, "e", "", "Couve"),
  alface: I("Alface", "", 6, "porção", 4, "e"),
  banana: I("Banana (dúzia)", "", 12, "un", 12.7, "p", "", "Banana"),
  limao: I("Limão", "kg", 12, "un", 7.5, "e"),
  atum: I("Atum em lata", "", 1, "lata", 9.5, "e", "peixe", "Atum"),
  tilapia: I("Filé de tilápia", "kg", 1000, "g", 45, "e", "peixe", "Tilápia"),
  soja: I("Proteína de soja 400 g", "", 400, "g", 9, "e", "", "Proteína de soja"),
  tofu: I("Tofu 250 g", "", 250, "g", 12, "e", "", "Tofu"),
  graobico: I("Grão-de-bico 500 g", "", 500, "g", 9.5, "e", "", "Grão-de-bico"),
  batatadoce: I("Batata-doce", "kg", 1000, "g", 6, "e"),
  brocolis: I("Brócolis", "", 300, "g", 7, "e"),
  iogurte: I("Iogurte natural 170 g", "", 1, "pote", 3.5, "e", "leite", "Iogurte natural"),
  pastamend: I("Pasta de amendoim 450 g", "", 450, "g", 18, "e", "", "Pasta de amendoim"),
  maca: I("Maçã", "kg", 7, "un", 11, "e"),
  leitecond: I("Leite condensado 395 g", "", 395, "g", 7, "e", "leite", "Leite condensado"),
  chocolate: I("Chocolate em pó 200 g", "", 200, "g", 10, "e", "", "Chocolate em pó"),
  leitecoco: I("Leite de coco 200 ml", "", 200, "ml", 4.5, "e", "", "Leite de coco"),
  amido: I("Amido de milho 200 g", "", 200, "g", 5, "e", "", "Amido de milho"),
  biscoito: I("Biscoito maisena 170 g", "", 170, "g", 4, "e", "gluten leite", "Biscoito maisena"),
  fermentobio: I("Fermento biológico seco 10 g", "", 10, "g", 2, "e", "", "Fermento biológico"),
  massalas: I("Massa de lasanha 500 g", "", 500, "g", 8, "e", "gluten ovo", "Massa de lasanha"),
  coxao: I("Coxão mole", "kg", 1000, "g", 45, "e", "boi", "Coxão mole ou patinho"),
  rosca: I("Farinha de rosca 500 g", "", 500, "g", 6, "e", "gluten", "Farinha de rosca"),
  feijaopreto: I("Feijão-preto 1 kg", "", 1000, "g", 8.5, "e", "", "Feijão-preto"),
  camarao: I("Camarão descascado 400 g", "", 400, "g", 32, "e", "peixe camarao", "Camarão descascado"),
  costela: I("Costela de boi", "kg", 1000, "g", 30, "e", "boi"),
  lombo: I("Lombo de porco", "kg", 1000, "g", 27, "e", "porco"),
  bacon: I("Bacon", "kg", 1000, "g", 40, "e", "porco"),
  bacalhau: I("Bacalhau dessalgado 500 g", "", 500, "g", 45, "e", "peixe", "Bacalhau dessalgado"),
  pimentao: I("Pimentão", "kg", 1000, "g", 9, "e"),
  parmesao: I("Queijo parmesão ralado 100 g", "", 100, "g", 9, "e", "leite", "Parmesão ralado"),
  dende: I("Azeite de dendê 200 ml", "", 200, "ml", 9, "e", "", "Azeite de dendê"),
  shoyu: I("Molho shoyu 150 ml", "", 150, "ml", 5, "e", "gluten", "Molho shoyu"),
  arrozint: I("Arroz integral 1 kg", "", 1000, "g", 8.5, "e", "", "Arroz integral"),
  formaint: I("Pão de forma integral", "", 20, "fatia", 9, "e", "gluten leite", "Pão integral"),
  sirio: I("Pão sírio (5 unidades)", "", 5, "un", 9, "e", "gluten", "Pão sírio"),
  hamb: I("Pão de hambúrguer (4 unidades)", "", 4, "un", 8, "e", "gluten leite", "Pão de hambúrguer"),
  salsicha: I("Salsicha 500 g", "", 10, "un", 9, "e", "porco frango boi", "Salsicha"),
  carneseca: I("Carne-seca 500 g", "", 500, "g", 32, "e", "boi", "Carne-seca"),
  coalho: I("Queijo coalho 350 g", "", 350, "g", 20, "e", "leite", "Queijo coalho"),
  ricota: I("Ricota 400 g", "", 400, "g", 14, "e", "leite", "Ricota"),
  cogumelo: I("Cogumelo em conserva 100 g", "", 100, "g", 8, "e", "", "Cogumelo"),
  palmito: I("Palmito em conserva 300 g", "", 300, "g", 20, "e", "", "Palmito"),
  berinjela: I("Berinjela", "kg", 1000, "g", 7, "e"),
  pepino: I("Pepino", "kg", 1000, "g", 6, "e"),
  beterraba: I("Beterraba", "kg", 1000, "g", 6, "e"),
  abobora: I("Abóbora", "kg", 1000, "g", 5, "e"),
  vagem: I("Vagem", "kg", 1000, "g", 14, "e"),
  quiabo: I("Quiabo", "kg", 1000, "g", 12, "e"),
  chuchu: I("Chuchu", "kg", 1000, "g", 5, "e"),
  espinafre: I("Espinafre (maço)", "", 250, "g", 5, "e", "", "Espinafre"),
  ervilha: I("Ervilha em lata", "", 170, "g", 3.5, "e", "", "Ervilha"),
  fradinho: I("Feijão-fradinho 500 g", "", 500, "g", 7, "e", "", "Feijão-fradinho"),
  trigoquibe: I("Trigo para quibe 500 g", "", 500, "g", 6, "e", "gluten", "Trigo para quibe"),
  tahine: I("Tahine 200 g", "", 200, "g", 18, "e", "", "Tahine"),
  gergelim: I("Gergelim 100 g", "", 100, "g", 5, "e", "", "Gergelim"),
  azeite: I("Azeite de oliva 500 ml", "", 500, "ml", 38, "e", "", "Azeite de oliva"),
  mostarda: I("Mostarda 200 g", "", 200, "g", 5, "e", "", "Mostarda"),
  mel: I("Mel 280 g", "", 280, "g", 18, "e", "", "Mel"),
  curry: I("Curry 30 g", "", 30, "g", 5, "e", "", "Curry"),
  paprica: I("Páprica 30 g", "", 30, "g", 5, "e", "", "Páprica"),
  cominho: I("Cominho 30 g", "", 30, "g", 4, "e", "", "Cominho"),
  oregano: I("Orégano 10 g", "", 10, "g", 3, "e", "", "Orégano"),
  canela: I("Canela em pó 30 g", "", 30, "g", 5, "e", "", "Canela"),
  coco: I("Coco ralado 100 g", "", 100, "g", 6, "e", "", "Coco ralado"),
  uvapassa: I("Uva-passa 100 g", "", 100, "g", 5, "e", "", "Uva-passa"),
  castanha: I("Castanha 100 g", "", 100, "g", 12, "e", "", "Castanha"),
  morango: I("Morango 250 g", "", 250, "g", 9, "e", "", "Morango"),
  manga: I("Manga", "", 1, "un", 4, "e"),
  abacaxi: I("Abacaxi", "", 1000, "g", 8, "e"),
  mamao: I("Mamão", "kg", 1000, "g", 9, "e"),
  laranja: I("Laranja", "kg", 6, "un", 6, "e"),
  whey: I("Whey 900 g", "", 900, "g", 110, "e", "leite whey", "Whey"),   // a marca "whey" tira estas receitas de quem não usa suplemento
};
/* Energia e proteína do alimento cru, valores aproximados de tabelas de alimentos: [kcal, g de proteína] por 100 g ou 100 ml; nos contados (ovo, fatia, lata, pote), por unidade.
   Carne com osso já desconta o osso. Serve para comparar e somar o dia, não para dieta de tratamento. */
const NUT = { arroz: [358, 7.2], feijao: [329, 20], oleo: [800, 0], macarrao: [371, 10], ovo: [72, 6.3], frango: [120, 11.5], peito: [119, 21.5], moida: [137, 19.4], acem: [144, 20.8], calabresa: [300, 15], bisteca: [130, 17], sardinha: [200, 20],
  leite: [60, 3.1], mucarela: [330, 22.6], presunto: [94, 14], requeijao: [257, 9.6], creme: [221, 1.5], margarina: [596, 0], forma: [63, 2.3], pao: [150, 4], trigo: [360, 9.8], fuba: [353, 7.2], flocao: [351, 7.2], tapioca: [240, 0], mandiocaf: [365, 1.2],
  aveia: [394, 13.9], fermento: [90, 0], acucar: [387, 0], cafe: [10, 0], molho: [38, 1.4], milho: [98, 3.2], lentilha: [339, 23], batata: [64, 1.8], cebola: [39, 1.7], alho: [113, 7], tomate: [15, 1.1], cenoura: [34, 1.3], abobrinha: [19, 1.1],
  mandioca: [151, 1.1], repolho: [17, 0.9], couve: [27, 2.9], alface: [3, 0.3], banana: [65, 1], limao: [10, 0.3], atum: [140, 28], tilapia: [96, 20], soja: [350, 50], tofu: [64, 6.6], graobico: [355, 21], batatadoce: [118, 1.3], brocolis: [25, 3.6],
  iogurte: [87, 7], pastamend: [600, 24], maca: [73, 0.4], leitecond: [313, 7.7], chocolate: [380, 7], leitecoco: [166, 1], amido: [361, 0.6], biscoito: [443, 8], whey: [390, 78], fermentobio: [325, 40],
  massalas: [355, 11], coxao: [169, 21.2], rosca: [371, 11.4],
  feijaopreto: [324, 21], camarao: [80, 17], costela: [230, 11], lombo: [176, 22], bacon: [450, 13], bacalhau: [100, 23], pimentao: [23, 1], parmesao: [420, 36], dende: [800, 0], shoyu: [60, 6],
  arrozint: [360, 7.3], formaint: [62, 2.5], sirio: [165, 5.5], hamb: [150, 4.8], salsicha: [115, 6], carneseca: [313, 19.7], coalho: [330, 23], ricota: [140, 12], cogumelo: [25, 2], palmito: [25, 2], berinjela: [20, 1.2], pepino: [10, 0.9], beterraba: [49, 1.9], abobora: [39, 1.8], vagem: [25, 1.8], quiabo: [30, 1.9], chuchu: [17, 0.7], espinafre: [16, 2],
  ervilha: [74, 4.6], fradinho: [339, 20.2], trigoquibe: [342, 12.3], tahine: [595, 17], gergelim: [584, 21], azeite: [800, 0], mostarda: [66, 4], mel: [309, 0], curry: [325, 14], paprica: [282, 14], cominho: [375, 18], oregano: [265, 9], canela: [247, 4], coco: [600, 6.5], uvapassa: [299, 3], castanha: [570, 18], morango: [30, 0.9], manga: [160, 1.2], abacaxi: [48, 0.9], mamao: [40, 0.5], laranja: [60, 1.3] };
/** Energia (kcal) e proteína (g) de uma porção de adulto. */
export function nutre(r) {
  let kcal = 0, prot = 0;
  for (const [k, q] of Object.entries(r.ing)) { const n = NUT[k], f = ["g", "ml"].includes(INGREDIENTES[k].med) ? q / 100 : q; kcal += n[0] * f; prot += n[1] * f; }
  return { kcal: Math.round(kcal / 10) * 10, prot: Math.round(prot) };
}
export const temNutricao = (k) => Boolean(NUT[k]);
/** O ingrediente não é nada do que a pessoa evita (grupo, como "leite", ou ele mesmo: "i:soja"). */
export const podeComer = (k, evitar = []) => !evitar.includes(`i:${k}`) && !INGREDIENTES[k].tem.some((t) => evitar.includes(t));
/** O preço de 20 g de proteína em cada alimento, do mais barato para o mais caro: bater a meta gastando pouco. */
export function proteinaBarata(precos = PRECOS_REF, evitar = []) {
  return ["soja", "ovo", "peito", "leite", "frango", "lentilha", "atum", "sardinha", "iogurte", "tofu", "moida"].filter((k) => podeComer(k, evitar)).map((k) => {
    const g = INGREDIENTES[k], porUn = ["g", "ml"].includes(g.med) ? NUT[k][1] / 100 : NUT[k][1], qtd = 20 / porUn;
    return { ing: k, qtd, preco: Math.round((precos[k] / g.vem) * qtd * 100) / 100 };
  }).sort((a, b) => a.preco - b.preco);
}
/** O que quase toda cozinha tem e não entra na conta. */
export const TEMPEROS = "sal, pimenta, vinagre e água";
export const REFEICOES = { c: "Café da manhã", m: "Lanche da manhã", a: "Almoço", l: "Lanche da tarde", j: "Jantar", n: "Ceia" };
/** Quantas vezes a pessoa come por dia, e quais refeições isso costuma dar. */
export const VEZES = { 2: ["a", "j"], 3: ["c", "a", "j"], 4: ["c", "a", "l", "j"], 5: ["c", "m", "a", "l", "j"], 6: ["c", "m", "a", "l", "j", "n"] };
/** A sobremesa tem os dias dela, fora das refeições. */
export const NOME_REF = { ...REFEICOES, s: "Sobremesa" };
const ORDEM = ["c", "m", "a", "l", "j", "n", "s"];
export const ordemDaRef = (r) => ORDEM.indexOf(r);

/* id, nome, refeições (c, a, j), minutos, panela ("" fogão, "forno", "pressao"), ingredientes por pessoa, modo de preparo */
const R = (id, nome, ref, min, usa, ing, passos) => ({ id, nome, ref, min, usa, ing: Object.fromEntries(ing.split(" ").map((x) => { const [k, q] = x.split(":"); return [k, Number(q)]; })), passos });
const AF = "arroz:75 feijao:45 oleo:12 alho:3 cebola:25";   // arroz e feijão, a base do prato
const FAZ_AF = "Cubra o feijão com água, sem passar da metade da panela de pressão, e cozinhe por 25 a 30 minutos depois que pegar pressão. Espere a pressão sair para abrir. Tempere com alho e cebola refogados e faça o arroz.";
export const RECEITAS = [
  /* café da manhã */
  R("pao-ovo", "Pão com ovo mexido e café", "c", 10, "", "pao:1 ovo:1 margarina:5 cafe:8 acucar:8", ["Passe o café.", "Derreta a margarina, junte o ovo batido com sal e mexa em fogo baixo.", "Recheie o pão."]),
  R("cuscuz-ovo", "Cuscuz com ovo", "c", 15, "", "flocao:60 ovo:1 margarina:5 cafe:8 acucar:8", ["Molhe o flocão com água e sal e espere 5 minutos.", "Cozinhe no vapor por 8 minutos.", "Sirva com a margarina e o ovo frito ou cozido."]),
  R("tapioca-queijo", "Tapioca com queijo", "c", 10, "", "tapioca:70 mucarela:25 cafe:8 acucar:8", ["Aqueça a frigideira e espalhe a goma.", "Quando firmar, ponha o queijo e dobre.", "Sirva quente com café."]),
  R("misto", "Misto-quente", "c", 10, "", "forma:2 mucarela:20 presunto:20 margarina:5 leite:150 cafe:5", ["Monte o pão com queijo e presunto.", "Passe margarina por fora e doure dos dois lados na frigideira.", "Sirva com café com leite."]),
  R("mingau", "Mingau de aveia com banana", "c", 10, "", "aveia:30 leite:200 banana:1 acucar:8", ["Cozinhe a aveia no leite, mexendo, até engrossar.", "Adoce e cubra com a banana em rodelas."]),
  R("panqueca-banana", "Panqueca de banana", "c", 12, "", "banana:1 ovo:1 aveia:20 oleo:3", ["Amasse a banana e misture com o ovo e a aveia.", "Faça discos pequenos na frigideira untada.", "Vire quando soltar do fundo."]),
  R("vitamina", "Vitamina de banana e torrada", "c", 8, "", "banana:1 leite:200 acucar:5 forma:2 margarina:8", ["Bata a banana, o leite e o açúcar.", "Toste o pão na frigideira com a margarina."]),
  R("pao-manteiga", "Pão na chapa e café com leite", "c", 8, "", "pao:1 margarina:10 leite:150 cafe:6 acucar:8", ["Abra o pão, passe a margarina e doure na frigideira.", "Sirva com o café com leite."]),
  R("bolo-fuba", "Bolo de fubá", "c", 50, "forno", "fuba:30 trigo:25 ovo:0.5 leite:50 acucar:30 oleo:12 fermento:2.5", ["Bata os ovos, o leite, o óleo e o açúcar.", "Junte o fubá e a farinha e, por último, o fermento.", "Asse em forno médio por 35 minutos."]),
  R("bolinho-chuva", "Bolinho de chuva", "c", 25, "", "trigo:50 ovo:0.5 leite:50 acucar:20 oleo:30 fermento:2", ["Misture tudo, menos o óleo, até a massa cair pesada da colher.", "Frite às colheradas em óleo quente.", "Escorra em papel."]),
  R("banana-aveia", "Banana amassada com aveia", "c", 5, "", "banana:1.5 aveia:25 leite:50", ["Amasse a banana.", "Misture a aveia e o leite."]),
  R("mandioca-manteiga", "Mandioca cozida com ovo e café", "c", 30, "", "mandioca:200 margarina:8 ovo:1 cafe:8 acucar:8", ["Cozinhe a mandioca com sal até ficar macia. Tire o fio do meio e passe a margarina.", "Frite ou cozinhe o ovo.", "Passe o café e sirva junto."]),
  /* pratos com arroz e feijão */
  R("frango-panela", "Frango de panela com arroz e feijão", "aj", 50, "pressao", `${AF} frango:250 molho:30`, [FAZ_AF, "Doure o frango temperado com alho e sal.", "Junte cebola, molho e um copo de água e cozinhe tampado por 30 minutos."]),
  R("frango-batata", "Frango assado com batata e arroz", "aj", 70, "forno", "frango:250 batata:200 arroz:75 oleo:12 alho:4 cebola:25", ["Tempere o frango com alho, sal e vinagre.", "Ponha na assadeira com a batata e a cebola em pedaços e o óleo.", "Asse por 50 minutos em forno alto, virando uma vez, até não ficar rosado perto do osso. Faça o arroz."]),
  R("bife-moido", "Carne moída com batata, arroz e feijão", "aj", 40, "pressao", `${AF} moida:110 batata:100`, [FAZ_AF, "Refogue a cebola e o alho, junte a carne e deixe secar.", "Ponha a batata em cubos e um copo de água. Cozinhe por 15 minutos."]),
  R("ovo-frito", "Arroz, feijão, ovo e couve", "aj", 35, "pressao", `${AF} ovo:2 couve:40`, [FAZ_AF, "Refogue a couve fatiada bem fina com alho.", "Frite os ovos e sirva na hora."]),
  R("bisteca", "Bisteca com arroz, feijão e couve", "aj", 40, "pressao", `${AF} bisteca:180 couve:40 limao:0.5`, [FAZ_AF, "Tempere a bisteca com alho, limão e sal.", "Frite 4 minutos de cada lado, até não ficar rosada por dentro. Refogue a couve."]),
  R("carne-panela", "Carne de panela com mandioca e arroz", "a", 60, "pressao", "acem:140 mandioca:180 arroz:75 oleo:10 alho:4 cebola:30 molho:20", ["Doure a carne em cubos com alho e cebola.", "Cubra com água e cozinhe na pressão por 30 minutos.", "Espere a pressão sair e abra. Junte a mandioca e o molho e cozinhe com a panela aberta até a mandioca ficar macia. Faça o arroz."]),
  R("feijao-tropeiro", "Feijão-tropeiro com arroz", "a", 50, "pressao", "feijao:55 calabresa:50 ovo:1 mandiocaf:35 couve:30 arroz:75 oleo:10 alho:3 cebola:25", ["Cozinhe o feijão sem desmanchar e escorra.", "Frite a calabresa, junte cebola, alho e os ovos mexidos.", "Misture o feijão, a couve e a farinha. Sirva com arroz."]),
  R("feijoada-simples", "Feijão gordo com calabresa e arroz", "a", 60, "pressao", "feijao:70 calabresa:80 arroz:75 couve:40 oleo:8 alho:4 cebola:25", ["Cozinhe o feijão na pressão por 25 minutos.", "Frite a calabresa com cebola e alho e junte ao feijão.", "Deixe engrossar por 15 minutos. Sirva com arroz e couve."]),
  R("strogonoff", "Estrogonofe de frango com arroz", "aj", 30, "", "peito:130 creme:50 molho:40 arroz:75 oleo:10 alho:3 cebola:25", ["Doure o frango em cubos com cebola e alho.", "Junte o molho e cozinhe 5 minutos.", "Desligue o fogo e misture o creme de leite. Sirva com arroz."]),
  R("frango-abobrinha", "Frango com abobrinha e arroz", "aj", 30, "", "peito:120 abobrinha:150 arroz:75 oleo:10 alho:3 cebola:25", ["Doure o frango em tiras.", "Junte cebola, alho e a abobrinha em meia-lua.", "Refogue 6 minutos em fogo alto. Sirva com arroz."]),
  R("picadinho", "Picadinho de carne com cenoura e arroz", "aj", 55, "pressao", "acem:130 cenoura:80 batata:80 arroz:75 oleo:10 alho:3 cebola:25 molho:20", ["Doure a carne picada com cebola e alho.", "Junte o molho e água até cobrir. Pressão por 25 minutos.", "Espere a pressão sair e abra. Ponha os legumes e cozinhe mais 10 minutos com a panela aberta. Faça o arroz."]),
  R("almondega", "Almôndega ao molho com arroz", "aj", 45, "", "moida:110 trigo:15 ovo:0.25 molho:85 arroz:75 oleo:10 alho:3 cebola:25", ["Misture a carne com cebola, alho, ovo, farinha e sal e faça bolinhas.", "Doure na panela.", "Junte o molho com meio copo de água e cozinhe 15 minutos. Sirva com arroz."]),
  R("bife-acebolado", "Carne acebolada com arroz e feijão", "a", 40, "pressao", `${AF} acem:130 cebola:60`, [FAZ_AF, "Corte a carne em tiras bem finas e tempere com sal e alho.", "Frite em fogo alto e junte a cebola em rodelas no final."]),
  R("lentilha-calabresa", "Lentilha com calabresa e arroz", "aj", 40, "", "lentilha:60 calabresa:50 cenoura:50 arroz:75 oleo:8 alho:3 cebola:25", ["Frite a calabresa com cebola e alho.", "Junte a lentilha, a cenoura e água. Cozinhe 25 minutos.", "Sirva com arroz."]),
  R("lentilha-legumes", "Lentilha com legumes e arroz", "aj", 40, "", "lentilha:70 cenoura:60 batata:80 arroz:75 oleo:10 alho:3 cebola:25", ["Refogue cebola e alho.", "Junte a lentilha, os legumes picados e água. Cozinhe 25 minutos.", "Sirva com arroz."]),
  R("baiao", "Baião de dois", "aj", 50, "pressao", "arroz:75 feijao:45 calabresa:50 mucarela:20 oleo:8 alho:3 cebola:25", ["Cozinhe o feijão sem desmanchar e guarde o caldo.", "Frite a calabresa com cebola e alho, junte o arroz e o caldo.", "Quando secar, misture o feijão e o queijo em cubos."]),
  R("galinhada", "Galinhada", "aj", 45, "", "frango:220 arroz:85 cenoura:50 milho:30 oleo:10 alho:4 cebola:30", ["Doure bem o frango em pedaços.", "Junte cebola, alho, cenoura e o arroz e refogue.", "Cubra com água quente e cozinhe até secar. Misture o milho."]),
  R("arroz-carreteiro", "Arroz de carreteiro com calabresa", "aj", 30, "", "arroz:85 calabresa:80 oleo:6 alho:3 cebola:30 ovo:1", ["Frite a calabresa picada com cebola e alho.", "Junte o arroz, refogue e cubra com água quente.", "Quando secar, misture o ovo, cozido antes por 10 minutos e picado."]),
  R("arroz-forno", "Arroz de forno com frango", "aj", 45, "forno", "arroz:75 peito:80 mucarela:30 molho:40 milho:30 creme:30 oleo:8 alho:2 cebola:20", ["Faça o arroz. Cozinhe o frango em água até não ficar rosado, desfie e refogue com o molho e o milho.", "Misture tudo com o creme de leite.", "Cubra com o queijo e leve ao forno até dourar."]),
  R("sardinha-arroz", "Arroz com sardinha e salada de repolho", "aj", 25, "", "arroz:80 sardinha:0.5 repolho:80 cebola:25 alho:2 oleo:8 limao:0.5", ["Faça o arroz.", "Refogue cebola e alho e junte a sardinha em pedaços.", "Misture ao arroz. Sirva com o repolho fino temperado com limão."]),
  R("frango-xadrez", "Frango com legumes e arroz", "aj", 30, "", "peito:120 cenoura:60 repolho:60 arroz:75 oleo:10 alho:4 cebola:35", ["Doure o frango em cubos em fogo alto.", "Junte cebola, cenoura e repolho em tiras.", "Mexa por 5 minutos, para os legumes ficarem firmes. Sirva com arroz."]),
  R("virado", "Virado de feijão com ovo e couve", "a", 45, "pressao", "feijao:60 mandiocaf:30 ovo:1 couve:40 arroz:75 bisteca:120 oleo:12 alho:4 cebola:25", ["Cozinhe o feijão, tempere e junte a farinha aos poucos até engrossar.", "Frite a bisteca até não ficar rosada por dentro. Frite o ovo e refogue a couve.", "Sirva com arroz."]),
  /* massas */
  R("macarrao-bolonhesa", "Macarrão à bolonhesa", "aj", 30, "", "macarrao:100 moida:80 molho:85 oleo:6 alho:3 cebola:25", ["Refogue cebola e alho, junte a carne e deixe secar.", "Ponha o molho e cozinhe 10 minutos.", "Misture ao macarrão cozido."]),
  R("macarrao-alho", "Macarrão alho e óleo com ovo", "aj", 20, "", "macarrao:110 alho:8 oleo:15 ovo:1", ["Cozinhe o macarrão e guarde meia xícara da água.", "Doure o alho no óleo em fogo baixo.", "Misture tudo com a água e sirva com o ovo."]),
  R("macarrao-sardinha", "Macarrão com sardinha", "aj", 25, "", "macarrao:100 sardinha:0.5 molho:85 oleo:6 alho:3 cebola:25", ["Refogue cebola e alho.", "Junte o molho e a sardinha e cozinhe 5 minutos.", "Misture ao macarrão cozido."]),
  R("macarrao-frango", "Macarrão com frango cremoso", "aj", 30, "", "macarrao:100 peito:100 creme:50 milho:30 oleo:8 alho:3 cebola:20", ["Doure o frango em cubos com cebola e alho.", "Junte o milho e o creme de leite.", "Misture ao macarrão cozido."]),
  R("macarrao-panela", "Macarrão de uma panela só com calabresa", "aj", 25, "", "macarrao:100 calabresa:60 molho:85 alho:3 cebola:25", ["Frite a calabresa com cebola e alho.", "Junte o molho, o macarrão cru e água até cobrir.", "Cozinhe mexendo até o molho engrossar."]),
  R("macarrao-legumes", "Macarrão com abobrinha e cenoura", "aj", 25, "", "macarrao:110 abobrinha:120 cenoura:50 oleo:12 alho:5 cebola:20", ["Cozinhe o macarrão.", "Refogue alho, cebola e os legumes em tiras finas.", "Misture tudo com um pouco da água do cozimento."]),
  /* jantar leve ou de forno */
  R("sopa-legumes", "Sopa de legumes com macarrão", "j", 35, "", "batata:120 cenoura:60 repolho:50 macarrao:30 oleo:6 alho:3 cebola:25", ["Refogue cebola e alho.", "Junte os legumes e água e cozinhe 20 minutos.", "Ponha o macarrão e cozinhe até ficar macio."]),
  R("sopa-feijao", "Sopa de feijão com macarrão", "j", 40, "pressao", "feijao:60 macarrao:35 cenoura:40 oleo:6 alho:3 cebola:25", ["Cozinhe o feijão e bata com o caldo.", "Refogue cebola e alho e junte o feijão e a cenoura.", "Ponha o macarrão e cozinhe até ficar macio."]),
  R("canja", "Canja de frango", "j", 40, "", "peito:90 arroz:40 cenoura:60 batata:60 oleo:5 alho:3 cebola:25", ["Refogue cebola, alho e o frango.", "Cubra com água e cozinhe 15 minutos. Desfie o frango.", "Junte o arroz e os legumes e cozinhe mais 15 minutos."]),
  R("caldo-mandioca", "Caldo de mandioca com carne moída", "j", 45, "pressao", "mandioca:200 moida:70 oleo:6 alho:4 cebola:25", ["Cozinhe a mandioca na pressão por 20 minutos e bata com a água.", "Refogue a carne com cebola e alho.", "Junte tudo e ferva 5 minutos."]),
  R("caldo-verde", "Caldo de batata com calabresa e couve", "j", 35, "", "batata:220 calabresa:50 couve:40 oleo:5 alho:3 cebola:25", ["Cozinhe a batata e bata com a água.", "Frite a calabresa com cebola e alho.", "Junte tudo e ponha a couve fina no final."]),
  R("omelete", "Omelete de queijo com salada", "j", 15, "", "ovo:2 mucarela:25 alface:1 tomate:60 oleo:5 cebola:15", ["Bata os ovos com sal e cebola picada.", "Despeje na frigideira e ponha o queijo.", "Dobre quando firmar. Sirva com a salada."]),
  R("omelete-legumes", "Omelete de abobrinha com arroz", "j", 20, "", "ovo:2 abobrinha:80 arroz:60 oleo:8 cebola:20 alho:2", ["Refogue a abobrinha com cebola e alho.", "Junte os ovos batidos e cozinhe tampado em fogo baixo.", "Sirva com arroz."]),
  R("panqueca-carne", "Panqueca de carne moída", "aj", 40, "", "trigo:50 leite:100 ovo:0.5 moida:80 molho:60 oleo:8 alho:2 cebola:20", ["Bata a farinha, o leite, o ovo e o sal e faça os discos.", "Refogue a carne com cebola e alho.", "Recheie, enrole e cubra com o molho quente."]),
  R("escondidinho", "Escondidinho de carne moída", "aj", 50, "forno", "mandioca:220 moida:90 mucarela:20 margarina:8 leite:30 alho:3 cebola:25 oleo:4", ["Cozinhe a mandioca e amasse com margarina e leite.", "Refogue a carne com cebola e alho.", "Monte em camadas, cubra com queijo e leve ao forno até dourar."]),
  R("pure-frango", "Purê de batata com frango desfiado", "aj", 40, "", "batata:250 peito:110 molho:50 margarina:8 leite:40 alho:3 cebola:25 oleo:4", ["Cozinhe e amasse a batata com margarina e leite.", "Cozinhe e desfie o frango.", "Refogue com cebola, alho e molho e sirva por cima."]),
  R("polenta", "Polenta com carne moída", "aj", 35, "", "fuba:60 moida:80 molho:60 oleo:6 alho:3 cebola:25", ["Dissolva o fubá em água fria e cozinhe mexendo por 20 minutos.", "Refogue a carne com cebola e alho e junte o molho.", "Sirva a carne sobre a polenta."]),
  R("polenta-ovo", "Polenta com ovo e couve", "j", 30, "", "fuba:60 ovo:1 couve:40 oleo:8 alho:3", ["Dissolva o fubá em água fria e cozinhe mexendo por 20 minutos.", "Refogue a couve com alho.", "Sirva com o ovo frito."]),
  R("cuscuz-calabresa", "Cuscuz com calabresa e ovo", "j", 20, "", "flocao:80 calabresa:50 ovo:1 cebola:25 oleo:4", ["Molhe o flocão com água e sal e cozinhe no vapor.", "Frite a calabresa com cebola e mexa o ovo junto.", "Misture ao cuscuz."]),
  R("sanduiche-frango", "Sanduíche de frango desfiado", "j", 25, "", "pao:2 peito:80 requeijao:25 cenoura:30 alface:0.5", ["Cozinhe e desfie o frango.", "Misture o requeijão e a cenoura ralada.", "Recheie os pães com a alface."]),
  R("batata-forno", "Batata de forno com calabresa e queijo", "j", 50, "forno", "batata:280 calabresa:50 mucarela:30 cebola:25 oleo:8", ["Cozinhe a batata em rodelas por 8 minutos.", "Monte na assadeira com calabresa, cebola e óleo.", "Cubra com o queijo e asse por 25 minutos."]),
  R("torta-sardinha", "Torta de sardinha de liquidificador", "j", 55, "forno", "trigo:55 leite:90 ovo:0.75 oleo:25 sardinha:0.4 molho:20 cebola:25 milho:20 fermento:2.5", ["Bata o leite, os ovos, o óleo e a farinha e misture o fermento no fim.", "Refogue a sardinha com cebola, molho e milho.", "Ponha metade da massa, o recheio e o resto. Asse 35 minutos."]),
  R("tapioca-frango", "Tapioca recheada com frango", "j", 25, "", "tapioca:100 peito:80 requeijao:20 cebola:15 alho:2 oleo:3", ["Cozinhe, desfie e refogue o frango com cebola e alho.", "Faça a tapioca na frigideira.", "Recheie com o frango e o requeijão."]),
  R("arroz-ovo-legumes", "Arroz mexido com ovo e legumes", "j", 20, "", "arroz:80 ovo:1.5 cenoura:50 milho:30 oleo:8 alho:3 cebola:20", ["Refogue cebola, alho e cenoura ralada.", "Junte os ovos e mexa.", "Misture o arroz pronto e o milho."]),
  /* bem simples: com o que quase sempre tem em casa */
  R("ovo-mexido", "Ovos mexidos com café", "c", 8, "", "ovo:2 margarina:5 cafe:8 acucar:8", ["Passe o café.", "Derreta a margarina e mexa os ovos com sal em fogo baixo, até firmar."]),
  R("arroz-feijao-ovo", "Arroz, feijão e ovo frito", "aj", 35, "pressao", `${AF} ovo:2`, [FAZ_AF, "Frite os ovos e sirva na hora."]),
  R("frango-frito", "Frango frito com arroz e feijão", "aj", 45, "pressao", `${AF} frango:250 oleo:25`, [FAZ_AF, "Tempere o frango com alho, sal e vinagre.", "Frite em fogo médio, virando, até dourar e não sair líquido rosado."]),
  R("bife-frango", "Bife de frango com arroz e feijão", "aj", 35, "pressao", `${AF} peito:130`, [FAZ_AF, "Corte o frango em bifes finos e tempere com alho e sal.", "Grelhe 4 minutos de cada lado, até ficar branco por dentro."]),
  R("macarrao-molho", "Macarrão ao molho de tomate", "aj", 20, "", "macarrao:110 molho:100 oleo:6 alho:3 cebola:25", ["Cozinhe o macarrão.", "Refogue cebola e alho e junte o molho por 5 minutos.", "Misture e sirva."]),
  R("farofa-ovo", "Farofa de ovo com arroz e feijão", "aj", 35, "pressao", `${AF} ovo:1.5 mandiocaf:30`, [FAZ_AF, "Mexa os ovos com cebola no óleo.", "Junte a farinha aos poucos e torre por 3 minutos."]),
  R("mexido", "Mexidão de arroz, feijão e ovo", "j", 15, "pressao", "arroz:70 feijao:40 ovo:1.5 oleo:10 alho:3 cebola:25", ["Refogue cebola e alho e mexa os ovos.", "Junte o arroz e o feijão já prontos (sobra do almoço serve).", "Mexa até secar e dourar um pouco."]),
  /* mais proteína, vegetarianas, veganas e de marmita */
  R("omelete-aveia", "Omelete de aveia com queijo", "cln", 10, "", "ovo:2 aveia:20 mucarela:20 oleo:3", ["Bata os ovos com a aveia e uma pitada de sal.", "Despeje na frigideira untada e ponha o queijo.", "Dobre quando firmar."]),
  R("iogurte-aveia", "Iogurte com aveia e banana", "cln", 5, "", "iogurte:1 aveia:30 banana:1", ["Corte a banana.", "Misture o iogurte e a aveia e ponha a banana por cima."]),
  R("crepioca", "Crepioca de frango", "cl", 20, "", "ovo:1 tapioca:30 peito:70 requeijao:15 oleo:3", ["Cozinhe e desfie o frango.", "Bata o ovo com a goma e faça o disco na frigideira.", "Recheie com o frango e o requeijão e dobre."]),
  R("sanduiche-atum", "Sanduíche de atum", "cln", 10, "", "forma:2 atum:0.5 requeijao:15 alface:0.5 cenoura:20", ["Escorra o atum e misture com o requeijão e a cenoura ralada.", "Monte o pão com a alface."]),
  R("vitamina-amendoim", "Vitamina de banana e amendoim", "cln", 5, "", "leite:250 banana:1 aveia:20 pastamend:15", ["Bata tudo no liquidificador.", "Beba na hora."]),
  R("banana-amendoim", "Banana com pasta de amendoim", "cln", 3, "", "banana:1 pastamend:20", ["Corte a banana ao meio.", "Passe a pasta de amendoim e sirva."]),
  R("maca-iogurte", "Maçã com iogurte", "ln", 4, "", "maca:1 iogurte:1", ["Lave e pique a maçã.", "Misture ao iogurte."]),
  R("ovo-cozido", "Dois ovos cozidos e uma fruta", "ln", 12, "", "ovo:2 maca:1", ["Cozinhe os ovos por 10 minutos depois que a água ferver.", "Descasque e coma com a fruta. Os ovos cozidos duram até 5 dias na geladeira, com casca."]),
  R("cuscuz-tofu", "Cuscuz com tofu mexido", "cj", 15, "", "flocao:60 tofu:100 tomate:40 cebola:15 oleo:6", ["Molhe o flocão com água e sal, espere 5 minutos e cozinhe no vapor.", "Refogue a cebola e o tomate e junte o tofu amassado.", "Sirva sobre o cuscuz."]),
  R("tapioca-amendoim", "Tapioca com banana e pasta de amendoim", "cl", 8, "", "tapioca:60 banana:1 pastamend:15", ["Espalhe a goma na frigideira quente até firmar.", "Passe a pasta de amendoim, ponha a banana e dobre."]),
  R("mingau-coco", "Mingau de fubá com leite de coco", "cn", 12, "", "fuba:30 leitecoco:60 banana:1 acucar:8", ["Dissolva o fubá em água fria.", "Cozinhe mexendo por 8 minutos e junte o leite de coco e o açúcar.", "Cubra com a banana."]),
  R("frango-doce", "Frango grelhado, batata-doce e brócolis", "aj", 35, "", "peito:170 batatadoce:200 brocolis:100 oleo:6 alho:4", ["Cozinhe a batata-doce em rodelas até ficar macia. Cozinhe o brócolis no vapor por 5 minutos.", "Tempere o frango com alho e sal.", "Grelhe 4 minutos de cada lado, até ficar branco por dentro."]),
  R("frango-arroz-brocolis", "Frango com arroz e brócolis", "aj", 30, "", "peito:160 arroz:70 brocolis:100 oleo:6 alho:4 cebola:20", ["Faça o arroz.", "Doure o frango em cubos com alho e cebola, até não ficar rosado.", "Junte o brócolis cozido e misture."]),
  R("tilapia-legumes", "Tilápia com arroz e legumes", "aj", 30, "", "tilapia:170 arroz:65 cenoura:60 abobrinha:100 oleo:8 alho:3 limao:0.5", ["Tempere o peixe com limão, alho e sal.", "Faça o arroz e refogue os legumes em tiras.", "Grelhe o peixe 3 minutos de cada lado, até soltar em lascas."]),
  R("atum-macarrao", "Macarrão com atum e tomate", "aj", 20, "", "macarrao:90 atum:1 molho:60 tomate:50 oleo:4 alho:3 cebola:20", ["Cozinhe o macarrão.", "Refogue cebola, alho e tomate e junte o molho e o atum escorrido.", "Misture ao macarrão."]),
  R("carne-moida-fit", "Carne moída com batata-doce e couve", "aj", 35, "", "moida:150 batatadoce:180 couve:50 oleo:5 alho:4 cebola:25", ["Cozinhe a batata-doce em cubos.", "Refogue a carne com cebola e alho até secar.", "Refogue a couve por 2 minutos e sirva junto."]),
  R("omelete-forte", "Omelete de 3 ovos com frango e salada", "j", 25, "", "ovo:3 peito:80 tomate:60 alface:1 oleo:5 cebola:15", ["Cozinhe e desfie o frango.", "Bata os ovos com sal e cebola e despeje na frigideira.", "Ponha o frango, dobre quando firmar e sirva com a salada."]),
  R("soja-bolonhesa", "Macarrão à bolonhesa de soja", "aj", 30, "", "macarrao:90 soja:40 molho:90 oleo:8 alho:4 cebola:25", ["Hidrate a soja em água quente por 10 minutos e esprema.", "Refogue com cebola e alho e junte o molho por 5 minutos.", "Misture ao macarrão."]),
  R("soja-arroz-feijao", "Proteína de soja acebolada com arroz e feijão", "aj", 40, "pressao", `${AF} soja:40 molho:30`, [FAZ_AF, "Hidrate a soja em água quente por 10 minutos e esprema bem.", "Doure com cebola e alho e junte o molho."]),
  R("grao-curry", "Grão-de-bico com leite de coco e arroz", "aj", 45, "pressao", "graobico:70 leitecoco:60 molho:40 arroz:65 oleo:8 alho:4 cebola:25", ["Deixe o grão-de-bico de molho de um dia para o outro. Cozinhe na pressão por 25 minutos e espere a pressão sair para abrir.", "Refogue cebola e alho e junte o molho e o leite de coco.", "Misture o grão, ferva 5 minutos e sirva com arroz."]),
  R("grao-salada", "Salada de grão-de-bico com batata", "aj", 40, "pressao", "graobico:70 batata:120 cenoura:50 tomate:60 cebola:20 oleo:10 limao:0.5", ["Deixe o grão-de-bico de molho de um dia para o outro e cozinhe na pressão por 25 minutos. Espere a pressão sair para abrir.", "Cozinhe a batata e a cenoura em cubos.", "Misture tudo e tempere com limão e óleo."]),
  R("tofu-legumes", "Tofu dourado com legumes e arroz", "aj", 25, "", "tofu:180 arroz:70 brocolis:80 cenoura:50 oleo:12 alho:4 cebola:20", ["Seque o tofu, corte em cubos e doure no óleo.", "Junte alho, cebola e os legumes em tiras por 5 minutos.", "Sirva com arroz."]),
  R("lentilha-soja", "Lentilha reforçada com batata-doce", "aj", 40, "", "lentilha:80 soja:20 batatadoce:120 cenoura:50 oleo:8 alho:4 cebola:25", ["Hidrate a soja em água quente e esprema.", "Refogue cebola e alho, junte a lentilha, a cenoura e água e cozinhe 20 minutos.", "Junte a soja e a batata-doce em cubos e cozinhe até ficar macia."]),
  R("marmita-frango", "Marmita de frango desfiado, arroz e cenoura", "aj", 40, "", "peito:150 arroz:75 cenoura:80 molho:40 oleo:6 alho:4 cebola:25", ["Cozinhe o frango e desfie. Refogue com cebola, alho e molho.", "Faça o arroz e cozinhe a cenoura em rodelas.", "Monte os potes ainda mornos e ponha na geladeira em até 2 horas. Dura 3 dias na geladeira ou 1 mês no congelador."]),
  /* sobremesas */
  R("brigadeiro", "Brigadeiro de colher", "s", 15, "", "leitecond:65 chocolate:8 margarina:4", ["Ponha tudo na panela em fogo baixo.", "Mexa sem parar até desgrudar do fundo.", "Espere amornar e sirva de colher."]),
  R("bolo-caneca", "Bolo de chocolate na frigideira", "s", 20, "", "trigo:35 chocolate:12 acucar:25 ovo:0.5 leite:40 oleo:10 fermento:2", ["Misture tudo, com o fermento por último.", "Despeje na frigideira pequena untada, tampe e deixe em fogo bem baixo por 12 minutos.", "Vire com um prato e doure 1 minuto."]),
  R("pudim-panela", "Pudim de leite condensado", "s", 70, "forno", "leitecond:65 leite:65 ovo:0.5 acucar:25", ["Derreta o açúcar na forma até virar calda.", "Bata o leite condensado, o leite e os ovos e despeje.", "Asse em banho-maria por 50 minutos. Gele antes de desenformar."]),
  R("pave", "Pavê de biscoito", "s", 25, "", "biscoito:35 leite:100 leitecond:50 amido:6 chocolate:6", ["Cozinhe o leite, o leite condensado e o amido, mexendo, até engrossar.", "Monte camadas de creme e biscoito molhado no leite.", "Polvilhe o chocolate e gele por 2 horas."]),
  R("banana-caramelo", "Banana caramelada", "s", 10, "", "banana:1.5 acucar:15 margarina:6", ["Derreta a margarina com o açúcar em fogo baixo.", "Doure a banana cortada ao comprido, 2 minutos de cada lado."]),
  R("maca-assada", "Maçã assada com aveia", "s", 35, "forno", "maca:1 aveia:20 acucar:10 margarina:5", ["Corte a maçã ao meio e tire o miolo.", "Misture a aveia, o açúcar e a margarina e ponha por cima.", "Asse por 25 minutos."]),
  R("sorvete-banana", "Sorvete de banana com chocolate", "s", 10, "", "banana:2 chocolate:8", ["Congele a banana em rodelas de um dia para o outro.", "Bata até virar creme e misture o chocolate."]),
  R("mousse-iogurte", "Mousse leve de iogurte e limão", "s", 10, "", "iogurte:1 leitecond:30 limao:0.5", ["Bata o iogurte com o leite condensado.", "Junte o suco do limão aos poucos, mexendo até firmar.", "Gele por 1 hora."]),
  R("beijinho-coco", "Creme de coco", "s", 15, "", "leitecoco:80 amido:8 acucar:18", ["Dissolva o amido no leite de coco frio.", "Junte o açúcar e cozinhe mexendo até engrossar.", "Gele por 1 hora."]),
  /* quando falta pão em casa */
  R("fazer-pao-frigideira", "Pão de frigideira", "cl", 20, "", "trigo:70 ovo:0.5 fermento:4 oleo:5 acucar:2", ["Misture a farinha, o fermento em pó, o açúcar e uma pitada de sal.", "Junte o ovo, o óleo e água aos poucos, até a massa desgrudar da mão.", "Faça discos de um dedo de altura.", "Asse na frigideira tampada, em fogo baixo, uns 4 minutos de cada lado."]),
  R("fazer-pao-forno", "Pão caseiro de forno", "cl", 120, "forno", "trigo:90 fermentobio:2 acucar:4 oleo:6", ["Misture o fermento biológico, o açúcar e água morna, e espere 10 minutos.", "Junte a farinha, o óleo e o sal e sove por 10 minutos.", "Cubra e deixe crescer por 1 hora, até dobrar.", "Modele e asse a 200 graus por uns 30 minutos, até dourar."]),
  R("fazer-pao-aveia", "Pão de aveia de frigideira", "cl", 10, "", "aveia:40 ovo:1 fermento:2 oleo:2", ["Bata o ovo com a aveia, o fermento em pó, uma pitada de sal e 1 colher de água.", "Despeje na frigideira untada e tampe.", "Fogo baixo, uns 3 minutos de cada lado."]),
  R("fazer-pao-queijo", "Pão de queijo de frigideira", "cl", 10, "", "tapioca:50 ovo:1 mucarela:30", ["Misture a goma de tapioca, o ovo, o queijo e uma pitada de sal.", "Despeje na frigideira untada, em fogo baixo.", "Vire quando firmar e deixe dourar."]),
  R("panqueca-simples", "Panqueca simples", "cl", 15, "", "trigo:50 leite:80 ovo:0.5 fermento:2 acucar:5 oleo:3", ["Misture tudo até ficar liso.", "Despeje uma concha na frigideira untada, em fogo baixo.", "Vire quando aparecerem furinhos."]),
  R("bolo-simples", "Bolo simples", "cl", 50, "forno", "trigo:55 acucar:35 ovo:0.75 leite:55 oleo:15 fermento:3", ["Bata os ovos, o açúcar, o óleo e o leite.", "Misture a farinha e, por último, o fermento em pó.", "Asse em forma untada a 180 graus por uns 35 minutos."]),
  /* café e lanche sem nada de origem animal, com proteína */
  R("pao-soja", "Pão com soja refogada", "cl", 15, "", "pao:1 soja:30 tomate:40 cebola:15 oleo:5", ["Hidrate a soja em água quente por 10 minutos e esprema bem.", "Refogue a cebola e o tomate no óleo e junte a soja.", "Recheie o pão."]),
  R("tapioca-soja", "Tapioca com recheio de soja", "clj", 20, "", "tapioca:60 soja:30 tomate:30 cebola:15 oleo:4", ["Hidrate a soja em água quente por 10 minutos e esprema bem.", "Refogue a cebola, o tomate e a soja.", "Faça a tapioca na frigideira e recheie."]),
  R("cuscuz-soja", "Cuscuz com soja refogada", "cj", 20, "", "flocao:50 soja:30 tomate:40 cebola:15 oleo:6", ["Molhe o flocão com água e sal, espere 5 minutos e cozinhe no vapor.", "Hidrate a soja, esprema e refogue com a cebola e o tomate.", "Sirva a soja por cima."]),
  R("tofu-batatadoce", "Tofu mexido com batata-doce", "cl", 20, "", "tofu:200 batatadoce:100 tomate:30 oleo:5", ["Cozinhe a batata-doce em cubos até ficar macia.", "Amasse o tofu com um garfo e doure no óleo.", "Junte o tomate e sirva com a batata-doce."]),
  R("bolinho-soja", "Bolinho de soja na frigideira", "l", 25, "", "soja:35 aveia:20 cebola:15 oleo:6", ["Hidrate a soja em água quente por 10 minutos e esprema bem.", "Misture com a aveia, a cebola e um pouco de água até dar liga.", "Faça bolinhos achatados e doure dos dois lados."]),
  R("homus-pao", "Pão com pasta de grão-de-bico", "cl", 40, "pressao", "graobico:50 pao:1 limao:0.25 alho:2 oleo:5", ["Deixe o grão-de-bico de molho por 8 horas e cozinhe na pressão por 25 minutos.", "Amasse com o limão, o alho, o óleo e um pouco da água do cozimento.", "Passe no pão."]),
  /* com whey (30 g = 1 dose): só para quem disse que usa */
  R("whey-vitamina", "Vitamina de whey com banana", "cln", 5, "", "whey:30 leite:200 banana:1 aveia:15", ["Ponha o leite, a banana e a aveia no liquidificador e bata.", "Junte o whey e bata só mais 10 segundos, para não espumar."]),
  R("whey-panqueca", "Panqueca de whey", "cl", 12, "", "whey:30 ovo:2 banana:1 aveia:20 oleo:3", ["Amasse a banana e misture com os ovos, a aveia e o whey.", "Faça discos pequenos em fogo baixo: o whey queima rápido.", "Vire quando soltar do fundo."]),
  R("whey-mingau", "Mingau de aveia com whey", "cn", 10, "", "whey:30 aveia:35 leite:200 banana:0.5", ["Cozinhe a aveia no leite até engrossar.", "Tire do fogo e espere 2 minutos.", "Misture o whey aos poucos e cubra com a banana."]),
  R("whey-iogurte", "Iogurte com whey e fruta", "cln", 5, "", "whey:20 iogurte:1 maca:1 aveia:10", ["Misture o whey no iogurte até ficar liso.", "Cubra com a maçã picada e a aveia."]),
  R("whey-pasta", "Pão com pasta de amendoim e whey", "cl", 5, "", "whey:15 forma:2 pastamend:20 leite:20", ["Misture a pasta de amendoim, o whey e o leite até dar ponto.", "Passe no pão."]),
  R("whey-caneca", "Bolo de caneca de whey", "ls", 5, "", "whey:25 ovo:1 aveia:20 chocolate:8 leite:40 fermento:3", ["Misture tudo em uma caneca grande.", "Leve ao micro-ondas por 1 minuto. Se o meio estiver mole, mais 15 segundos.", "Espere esfriar um pouco: sai muito quente."]),
  R("whey-mousse", "Mousse de whey com chocolate", "s", 10, "", "whey:25 iogurte:1 chocolate:6", ["Misture o whey e o chocolate no iogurte até ficar liso.", "Gele por 30 minutos."]),
  R("whey-sorvete", "Sorvete de banana com whey", "s", 10, "", "whey:20 banana:2 leite:30", ["Congele a banana em rodelas de um dia para o outro.", "Bata com o leite e o whey até virar creme."]),
  R("batata-ovo", "Batata dourada com ovo", "j", 30, "", "batata:250 ovo:2 oleo:15 alho:3 cebola:25", ["Cozinhe a batata em cubos por 8 minutos e escorra.", "Doure no óleo com cebola e alho.", "Quebre os ovos por cima e tampe até firmar."]),
  R("bolo-cenoura", "Bolo de cenoura com chocolate", "s", 65, "forno", "cenoura:35 ovo:0.4 oleo:20 acucar:30 trigo:32 fermento:1.5 chocolate:6 margarina:4 leite:8", ["Bata a cenoura com o ovo e o óleo.", "Misture o açúcar, a farinha e o fermento e asse por 40 minutos.", "Cubra com a calda de chocolate."]),
  R("torta-limao", "Torta de limão", "s", 40, "forno", "biscoito:22 margarina:11 leitecond:45 creme:25 limao:0.35", ["Faça a base de biscoito e asse por 10 minutos.", "Misture o recheio com o limão.", "Gele por 3 horas."]),
  R("banoffee", "Banoffee", "s", 45, "", "biscoito:22 margarina:11 leitecond:45 banana:0.5 creme:25", ["Faça a base de biscoito e gele.", "Cozinhe o leite condensado até virar doce.", "Monte com banana e creme e gele por 2 horas."]),
];
/* Pratos especiais: os que a pessoa não faz todo dia. Entram na semana só no dia que ela escolher. */
const ESPECIAIS = [
  R("lasanha-carne", "Lasanha de carne moída", "aj", 75, "forno", "massalas:80 moida:110 molho:100 mucarela:50 creme:35 oleo:5 alho:3 cebola:25", ["Refogue a cebola e o alho, junte a carne e deixe secar. Ponha o molho e meio copo de água e cozinhe por 10 minutos.", "Veja na embalagem se a massa precisa ferver antes. Se precisar, cozinhe em água com sal e escorra.", "Na forma, faça camadas: molho, massa, creme de leite e queijo. Repita e termine com molho e queijo.", "Cubra com papel-alumínio e asse por 25 minutos em forno médio. Tire o papel e doure por mais 10.", "Espere 10 minutos antes de cortar: assim ela não desmonta."]),
  R("lasanha-frango", "Lasanha de frango cremosa", "aj", 80, "forno", "massalas:80 peito:120 molho:70 requeijao:40 mucarela:40 milho:20 oleo:5 alho:3 cebola:25", ["Cozinhe o frango em água com sal por 20 minutos e desfie.", "Refogue a cebola e o alho, junte o frango, o molho e o milho. Desligue e misture o requeijão.", "Veja na embalagem se a massa precisa ferver antes.", "Monte camadas de frango, massa e queijo. Termine com queijo.", "Asse coberta por 25 minutos em forno médio e descoberta por mais 10. Espere 10 minutos para cortar."]),
  R("lasanha-abobrinha", "Lasanha de abobrinha com carne", "aj", 60, "forno", "abobrinha:250 moida:130 molho:90 mucarela:50 oleo:5 alho:3 cebola:25", ["Corte a abobrinha em fatias finas e compridas. Doure numa frigideira seca, para não soltar água.", "Refogue cebola, alho e carne. Junte o molho e cozinhe por 10 minutos.", "Monte camadas de abobrinha, carne e queijo.", "Asse por 25 minutos em forno médio, até dourar."]),
  R("lasanha-legumes", "Lasanha de legumes", "aj", 70, "forno", "massalas:80 abobrinha:100 cenoura:40 brocolis:50 molho:100 mucarela:50 requeijao:30 oleo:5 alho:3 cebola:25", ["Refogue a cebola, o alho e os legumes picados até ficarem macios.", "Veja na embalagem se a massa precisa ferver antes.", "Monte camadas de molho, massa, legumes, requeijão e queijo.", "Asse coberta por 25 minutos em forno médio e descoberta por mais 10."]),
  R("parmegiana-frango", "Frango à parmegiana com arroz", "aj", 55, "forno", "peito:150 trigo:12 ovo:0.5 rosca:20 oleo:14 molho:80 mucarela:35 arroz:65 alho:3", ["Tempere os filés com alho e sal. Passe na farinha de trigo, no ovo batido e na farinha de rosca.", "Frite em óleo quente até dourar dos dois lados e escorra em papel.", "Ponha na forma, cubra com molho e queijo e asse por 15 minutos em forno alto. Faça o arroz.", "Corte um filé no meio: por dentro não pode estar rosado."]),
  R("parmegiana-carne", "Bife à parmegiana com arroz", "aj", 55, "forno", "coxao:140 trigo:12 ovo:0.5 rosca:20 oleo:14 molho:80 mucarela:35 arroz:65 alho:3", ["Peça os bifes finos no mercado. Tempere com alho e sal.", "Passe na farinha de trigo, no ovo batido e na farinha de rosca. Frite até dourar.", "Ponha na forma, cubra com molho e queijo e asse por 15 minutos em forno alto. Faça o arroz."]),
  R("estrogonofe-carne", "Estrogonofe de carne com arroz", "aj", 35, "", "coxao:140 creme:50 molho:30 arroz:75 oleo:8 alho:3 cebola:30", ["Corte a carne em tiras. Doure aos poucos em panela bem quente, para não juntar água.", "Junte a cebola, o alho e o molho e cozinhe por 5 minutos. Faça o arroz.", "Desligue o fogo e só então misture o creme de leite."]),
  R("fricasse-frango", "Fricassê de frango com arroz", "aj", 60, "forno", "peito:130 milho:35 requeijao:35 creme:35 mucarela:30 arroz:75 oleo:5 alho:3 cebola:25", ["Cozinhe o frango em água com sal por 20 minutos e desfie. Faça o arroz.", "Bata metade do milho com o requeijão e o creme de leite.", "Refogue cebola e alho, junte o frango, o creme e o resto do milho.", "Cubra com o queijo e asse por 15 minutos, até dourar."]),
  R("frango-recheado", "Frango recheado com batata assada", "aj", 60, "forno", "peito:170 mucarela:30 presunto:20 batata:220 oleo:10 alho:4", ["Corte a batata em gomos, tempere com sal e metade do óleo e ponha para assar em forno alto.", "Abra cada filé como um livro. Tempere, recheie com queijo e presunto e feche com palitos.", "Doure o frango na frigideira, junte à batata e asse por 25 minutos.", "Corte no meio para conferir: não pode estar rosado. Tire os palitos antes de servir."]),
  R("rocambole-carne", "Rocambole de carne com arroz", "aj", 65, "forno", "moida:140 ovo:0.25 rosca:15 presunto:20 mucarela:30 arroz:75 molho:30 alho:3 cebola:20", ["Misture a carne, o ovo, a farinha de rosca, o alho e a cebola picada, com sal.", "Abra a massa sobre papel-alumínio. Cubra com presunto e queijo e enrole com a ajuda do papel.", "Asse por 35 minutos em forno médio. Abra o papel, regue com molho e asse por mais 10. Faça o arroz."]),
  R("nhoque-carne", "Nhoque de batata com molho de carne", "aj", 70, "", "batata:250 trigo:60 ovo:0.25 moida:100 molho:90 oleo:5 alho:3 cebola:25", ["Cozinhe a batata com casca, descasque e amasse. Espere esfriar.", "Misture o ovo e a farinha aos poucos, até a massa não grudar muito. Faça rolinhos e corte.", "Refogue cebola, alho e carne. Junte o molho e cozinhe por 10 minutos.", "Ponha o nhoque em água fervendo com sal. Quando subir, está pronto. Sirva com o molho."]),
  R("hamburguer-caseiro", "Hambúrguer caseiro com batata assada", "aj", 45, "forno", "moida:140 pao:1 mucarela:25 alface:1 tomate:30 cebola:15 batata:200 oleo:8", ["Corte a batata em palitos, misture com o óleo e o sal e asse em forno alto por 35 minutos.", "Faça bolas de carne com sal, sem apertar muito, e achate.", "Frite uns 4 minutos de cada lado, até não ficar rosado por dentro. Ponha o queijo no final.", "Monte no pão com a salada."]),
  R("pizza-caseira", "Pizza caseira de calabresa", "j", 100, "forno", "trigo:110 fermentobio:2.5 acucar:3 oleo:8 molho:50 mucarela:70 calabresa:35 cebola:15", ["Misture a farinha, o fermento, o açúcar e o sal. Junte o óleo e água morna aos poucos e sove por 8 minutos.", "Cubra com um pano e deixe crescer por 50 minutos.", "Abra a massa e asse só com o molho por 8 minutos, em forno alto.", "Cubra com queijo, calabresa e cebola e asse até derreter e dourar."]),
  R("torta-frango", "Torta de frango de liquidificador", "aj", 70, "forno", "trigo:60 leite:90 ovo:0.75 oleo:18 fermento:3 peito:100 milho:25 molho:30 cebola:20 alho:2", ["Cozinhe e desfie o frango. Refogue com cebola, alho, molho e milho.", "Bata no liquidificador o leite, os ovos, o óleo, a farinha e o sal. Misture o fermento por último.", "Ponha metade da massa na forma untada, o recheio e o resto da massa.", "Asse por 40 minutos em forno médio, até dourar e o palito sair limpo."]),
  R("escondidinho-soja", "Escondidinho vegano de soja", "aj", 60, "forno", "mandioca:250 soja:40 molho:50 leitecoco:30 oleo:10 alho:4 cebola:30", ["Deixe a soja em água quente por 10 minutos e esprema bem.", "Cozinhe a mandioca até ficar bem macia. Tire o fio e amasse com o leite de coco e sal.", "Refogue cebola, alho e soja. Junte o molho e cozinhe por 5 minutos.", "Ponha a soja na forma, cubra com a mandioca e asse por 20 minutos."]),
  R("lasanha-branca", "Lasanha à bolonhesa com molho branco", "aj", 95, "forno", "massalas:80 moida:100 molho:90 leite:100 trigo:8 margarina:8 mucarela:40 parmesao:8 oleo:5 alho:3 cebola:25", ["Faça o molho de carne e deixe apurar.", "Faça o molho branco com margarina, farinha e leite.", "Monte as camadas e asse por 40 minutos."]),
  R("estrogonofe-camarao", "Estrogonofe de camarão com arroz", "aj", 35, "", "camarao:130 creme:50 molho:30 arroz:75 oleo:8 alho:3 cebola:30", ["Faça o arroz. Frite o camarão 1 a 2 minutos de cada lado.", "Faça o molho, volte o camarão e misture o creme com o fogo desligado."]),
  R("bobo-camarao", "Bobó de camarão com arroz", "aj", 60, "", "mandioca:180 camarao:120 leitecoco:60 dende:6 pimentao:30 tomate:40 arroz:65 oleo:5 alho:4 cebola:30", ["Cozinhe a mandioca e bata com o leite de coco.", "Frite o camarão e refogue os temperos.", "Junte tudo e termine com o dendê."]),
  R("moqueca-peixe", "Moqueca de peixe com arroz", "aj", 45, "", "tilapia:170 leitecoco:70 dende:8 pimentao:40 tomate:60 cebola:40 alho:4 limao:0.5 arroz:65 oleo:5", ["Tempere o peixe por 10 minutos.", "Monte camadas de legumes e peixe.", "Cozinhe com leite de coco por 15 minutos e termine com o dendê."]),
  R("risoto-camarao", "Risoto de camarão", "aj", 45, "", "arroz:80 camarao:110 margarina:12 parmesao:12 alho:3 cebola:25", ["Frite o camarão e reserve.", "Cozinhe o arroz com água quente aos poucos, mexendo.", "Junte o camarão e o queijo e sirva na hora."]),
  R("paella-simples", "Paella simples", "aj", 60, "", "arroz:80 peito:70 camarao:60 calabresa:30 pimentao:40 tomate:40 milho:20 oleo:8 alho:4 cebola:25", ["Doure as carnes e o camarão.", "Refogue os legumes e junte o arroz e a água.", "Cozinhe sem mexer e termine com o camarão."]),
  R("feijoada-completa", "Feijoada completa", "a", 110, "pressao", "feijaopreto:75 lombo:70 calabresa:40 bacon:20 arroz:70 couve:40 oleo:8 alho:5 cebola:30", ["Deixe o feijão de molho na véspera.", "Doure as carnes e cozinhe com o feijão na pressão por 35 minutos.", "Engrosse o caldo e sirva com arroz e couve."]),
  R("costela-forno", "Costela no forno com mandioca", "aj", 240, "forno", "costela:280 mandioca:180 cebola:40 alho:6 limao:0.5", ["Tempere a costela e feche em papel-alumínio.", "Asse por 3 horas a 180 graus.", "Junte a mandioca cozida e doure."]),
  R("vaca-atolada", "Vaca atolada", "aj", 100, "pressao", "costela:200 mandioca:150 tomate:50 arroz:55 oleo:5 alho:4 cebola:30", ["Doure a costela e cozinhe na pressão por 40 minutos.", "Junte a mandioca e cozinhe até engrossar.", "Sirva com arroz."]),
  R("lombo-assado", "Lombo assado com batata e farofa", "aj", 120, "forno", "lombo:180 batata:180 mandiocaf:25 bacon:15 margarina:6 cebola:25 alho:5 limao:0.5", ["Tempere o lombo e deixe na geladeira.", "Asse coberto por 40 minutos, junte a batata e asse mais 40.", "Faça a farofa com o bacon."]),
  R("macarrao-carbonara", "Macarrão à carbonara", "aj", 25, "", "macarrao:95 bacon:30 ovo:1 parmesao:15", ["Bata o ovo com o queijo e frite o bacon.", "Cozinhe o macarrão.", "Misture tudo fora do fogo, mexendo rápido."]),
  R("yakisoba", "Yakisoba de frango", "aj", 40, "", "macarrao:80 peito:110 cenoura:40 repolho:40 brocolis:40 shoyu:18 amido:4 oleo:8 alho:3 cebola:25", ["Doure o frango em tiras.", "Mexa os legumes em fogo alto.", "Junte o molho e o macarrão."]),
  R("bife-role", "Bife à rolê com arroz", "aj", 75, "pressao", "coxao:150 cenoura:30 bacon:15 molho:60 arroz:65 oleo:10 alho:4 cebola:30", ["Recheie, enrole e prenda os bifes.", "Doure e cozinhe na pressão por 25 minutos.", "Engrosse o molho e sirva com arroz."]),
  R("bacalhoada", "Bacalhoada de forno", "aj", 80, "forno", "bacalhau:150 batata:200 ovo:0.5 pimentao:30 tomate:50 cebola:50 alho:5 oleo:15 arroz:50", ["Confira o sal do bacalhau e cozinhe a batata e o ovo.", "Monte as camadas e regue com óleo ou azeite.", "Asse por 45 minutos."]),
  R("quiche-queijo", "Quiche de queijo e presunto", "ajl", 80, "forno", "trigo:50 margarina:25 ovo:0.75 creme:50 mucarela:30 presunto:20", ["Faça a massa e gele por 20 minutos.", "Asse a massa por 10 minutos.", "Junte o recheio e asse por mais 30."]),
  R("empadao-frango", "Empadão de frango", "ajl", 95, "forno", "trigo:80 margarina:35 ovo:0.5 peito:100 milho:20 molho:25 requeijao:25 cebola:20 alho:3", ["Faça o recheio de frango e deixe esfriar.", "Faça a massa e forre a forma.", "Recheie, cubra e asse por 40 minutos."]),
  R("coxinha-frango", "Coxinha de frango", "lj", 90, "", "trigo:60 margarina:6 peito:80 requeijao:15 ovo:0.25 rosca:20 oleo:25 cebola:15 alho:2", ["Faça o recheio e deixe esfriar.", "Cozinhe a massa no caldo do frango e sove.", "Modele, empane e frite."]),
  R("pao-recheado", "Pão recheado de calabresa e queijo", "lj", 150, "forno", "trigo:70 fermentobio:1.5 acucar:3 leite:40 margarina:7 ovo:0.15 calabresa:30 mucarela:30", ["Faça a massa e deixe crescer por 1 hora.", "Recheie, enrole e deixe crescer mais 30 minutos.", "Asse por 30 minutos."]),
];
const IDS_ESPECIAIS = new Set(ESPECIAIS.map((r) => r.id)); RECEITAS.push(...ESPECIAIS);
export const ehEspecial = (r) => IDS_ESPECIAIS.has(r.id);
/* mais variedade (v406): carne, porco, frango, peixe, ovo e sem carne, para o mês não repetir */
const MAIS = [
  R("bife-salada", "Bife com arroz, feijão e salada", "aj", 40, "pressao", `${AF} coxao:130 alface:1 tomate:50`, ["Cozinhe o feijão e o arroz.", "Frite os bifes em fogo alto.", "Sirva com a salada."]),
  R("iscas-pimentao", "Iscas de carne com pimentão e arroz", "aj", 30, "", "coxao:130 pimentao:60 arroz:75 oleo:10 alho:4 cebola:40", ["Faça o arroz.", "Frite a carne em tiras.", "Junte o pimentão e a cebola."]),
  R("cozido-carne", "Cozido de carne com legumes e arroz", "a", 65, "pressao", "acem:130 batata:80 cenoura:50 repolho:60 mandioca:60 arroz:55 oleo:8 alho:4 cebola:30", ["Cozinhe a carne na pressão.", "Junte os legumes.", "Sirva com arroz."]),
  R("moida-repolho", "Carne moída com repolho e arroz", "aj", 30, "", "moida:110 repolho:100 cenoura:40 arroz:75 oleo:8 alho:3 cebola:25", ["Faça o arroz.", "Refogue a carne.", "Junte o repolho e a cenoura."]),
  R("moida-arroz-panela", "Arroz com carne moída de uma panela", "aj", 30, "", "arroz:80 moida:90 milho:25 cenoura:40 molho:30 oleo:6 alho:3 cebola:25", ["Refogue a carne.", "Junte o arroz e os legumes.", "Cozinhe até secar."]),
  R("kafta-frigideira", "Kafta de frigideira com arroz e salada", "aj", 35, "", "moida:130 rosca:8 arroz:70 alface:1 tomate:60 oleo:8 alho:4 cebola:30", ["Tempere e modele a carne.", "Doure na frigideira.", "Sirva com arroz e salada."]),
  R("bolo-carne", "Bolo de carne com purê de batata", "aj", 65, "forno", "moida:130 aveia:12 ovo:0.25 molho:30 batata:220 leite:30 margarina:6 alho:3 cebola:25", ["Misture e modele a carne.", "Asse por 40 minutos.", "Faça o purê."]),
  R("pimentao-recheado", "Pimentão recheado com carne e arroz", "aj", 55, "forno", "pimentao:160 moida:100 arroz:55 molho:50 mucarela:20 oleo:6 alho:3 cebola:25", ["Refogue a carne e faça o arroz.", "Recheie os pimentões.", "Asse por 25 minutos."]),
  R("lombo-acebolado", "Bife de porco acebolado com arroz e feijão", "aj", 40, "pressao", `${AF} lombo:140 cebola:60 limao:0.25`, ["Cozinhe o feijão e o arroz.", "Frite os bifes de porco.", "Junte a cebola."]),
  R("bisteca-batata", "Bisteca com batata dourada e salada", "aj", 40, "", "bisteca:190 batata:220 alface:1 tomate:50 oleo:14 alho:4 limao:0.25", ["Cozinhe e doure a batata.", "Frite a bisteca.", "Sirva com salada."]),
  R("porco-couve", "Arroz com porco e couve", "aj", 35, "", "lombo:120 arroz:80 couve:50 oleo:8 alho:4 cebola:30", ["Doure o porco em cubos.", "Cozinhe o arroz na mesma panela.", "Junte a couve."]),
  R("calabresa-mandioca", "Calabresa acebolada com mandioca", "aj", 40, "", "calabresa:90 mandioca:250 cebola:50 oleo:5 couve:40 alho:2", ["Cozinhe a mandioca.", "Frite a calabresa com cebola.", "Sirva com couve."]),
  R("frango-limao", "Frango assado no limão com batata-doce", "aj", 70, "forno", "frango:270 batatadoce:200 limao:0.5 oleo:8 alho:5 cebola:40", ["Tempere o frango.", "Asse com a batata-doce por 50 minutos."]),
  R("frango-milho", "Frango com creme de milho e arroz", "aj", 35, "", "peito:130 milho:60 leite:70 amido:4 margarina:5 arroz:70 oleo:6 alho:3 cebola:25", ["Faça o arroz.", "Grelhe o frango.", "Bata e engrosse o creme de milho."]),
  R("frango-mandioca", "Frango ensopado com mandioca", "aj", 55, "", "frango:240 mandioca:180 tomate:60 pimentao:30 arroz:50 oleo:8 alho:4 cebola:30", ["Doure o frango.", "Cozinhe com a mandioca.", "Sirva com arroz."]),
  R("frango-coco", "Frango ao leite de coco com arroz", "aj", 35, "", "peito:130 leitecoco:60 pimentao:40 tomate:40 arroz:70 oleo:7 alho:4 cebola:30", ["Faça o arroz.", "Doure o frango.", "Cozinhe no leite de coco."]),
  R("frango-empanado-forno", "Frango empanado de forno com arroz e salada", "aj", 45, "forno", "peito:140 ovo:0.5 rosca:22 oleo:8 arroz:65 repolho:60 cenoura:30 alho:3 limao:0.25", ["Empane o frango.", "Asse por 25 minutos.", "Faça o arroz e a salada."]),
  R("panqueca-frango", "Panqueca de frango com queijo", "aj", 45, "", "trigo:50 leite:100 ovo:0.5 peito:90 molho:60 mucarela:20 oleo:8 alho:2 cebola:20", ["Cozinhe e desfie o frango.", "Faça os discos de massa.", "Recheie e cubra com molho."]),
  R("cuscuz-frango", "Cuscuz recheado com frango", "j", 35, "", "flocao:75 peito:90 requeijao:20 tomate:40 oleo:5 alho:2 cebola:20", ["Cozinhe e desfie o frango.", "Faça o cuscuz.", "Recheie e sirva."]),
  R("peixe-molho", "Peixe ao molho de tomate com arroz", "aj", 30, "", "tilapia:170 tomate:80 molho:40 pimentao:30 arroz:70 oleo:7 alho:4 cebola:35 limao:0.25", ["Tempere o peixe.", "Faça o molho.", "Cozinhe o peixe no molho."]),
  R("peixe-empanado", "Peixe empanado com arroz, feijão e salada", "aj", 45, "pressao", `${AF} tilapia:150 trigo:12 ovo:0.5 rosca:18 oleo:22 tomate:50 limao:0.25`, ["Cozinhe o feijão e o arroz.", "Empane o peixe.", "Frite e sirva com salada."]),
  R("peixe-forno", "Peixe assado com batata", "aj", 50, "forno", "tilapia:180 batata:220 tomate:60 pimentao:30 cebola:40 oleo:10 alho:4 limao:0.5", ["Cozinhe a batata.", "Monte em camadas.", "Asse por 25 minutos."]),
  R("atum-arroz", "Arroz cremoso com atum e milho", "aj", 25, "", "arroz:80 atum:0.75 milho:30 requeijao:20 tomate:40 oleo:6 alho:3 cebola:25", ["Faça o arroz.", "Aqueça o atum com milho.", "Misture o requeijão."]),
  R("sardinha-batata", "Batata assada com sardinha e queijo", "aj", 50, "forno", "batata:260 sardinha:0.6 leite:40 margarina:6 mucarela:25 tomate:40 cebola:25 alho:2 oleo:4", ["Faça o purê.", "Refogue a sardinha.", "Monte e gratine."]),
  R("ovos-molho", "Ovos no molho de tomate com arroz", "aj", 30, "", "ovo:2 molho:80 tomate:60 pimentao:30 arroz:75 oleo:8 alho:4 cebola:35", ["Faça o arroz.", "Faça o molho.", "Cozinhe os ovos no molho."]),
  R("torta-legumes", "Torta de legumes de liquidificador", "aj", 60, "forno", "trigo:55 leite:90 ovo:0.75 oleo:18 fermento:3 abobrinha:70 cenoura:40 milho:25 mucarela:25 cebola:20", ["Bata a massa.", "Misture os legumes.", "Asse por 40 minutos."]),
  R("bolinho-lentilha", "Bolinho de lentilha com arroz e salada", "aj", 50, "", "lentilha:60 aveia:20 arroz:65 tomate:60 cenoura:30 oleo:14 alho:4 cebola:30", ["Cozinhe a lentilha.", "Modele e doure os bolinhos.", "Sirva com arroz e salada."]),
  R("chili-soja", "Feijão apimentado com soja e arroz", "aj", 50, "pressao", "feijao:55 soja:30 molho:60 pimentao:30 arroz:65 oleo:9 alho:4 cebola:30", ["Cozinhe o feijão.", "Refogue a soja no molho.", "Junte tudo e sirva com arroz."]),
  R("macarrao-grao", "Macarrão com grão-de-bico e tomate", "aj", 45, "pressao", "macarrao:80 graobico:50 molho:60 tomate:60 oleo:9 alho:5 cebola:25", ["Cozinhe o grão-de-bico.", "Faça o molho.", "Junte o macarrão."]),
  R("cuscuz-queijo", "Cuscuz com queijo e café", "c", 15, "", "flocao:60 mucarela:30 margarina:5 cafe:8 acucar:8", ["Faça o cuscuz.", "Ponha o queijo.", "Passe o café."]),
  R("pao-tomate", "Pão na frigideira com queijo e tomate", "cl", 10, "", "pao:1 mucarela:25 tomate:40 margarina:4", ["Recheie o pão.", "Doure na frigideira tampada."]),
  R("bolo-banana", "Bolo de banana com aveia", "cl", 50, "forno", "banana:0.75 aveia:20 trigo:20 ovo:0.5 acucar:15 oleo:8 fermento:2", ["Amasse a banana e misture os líquidos.", "Junte os secos.", "Asse por 35 minutos."]),
  R("bolo-milho", "Bolo cremoso de milho", "cl", 55, "forno", "milho:45 leite:50 ovo:0.5 fuba:15 acucar:22 oleo:10 fermento:2", ["Bata tudo no liquidificador.", "Asse por 40 minutos."]),
  R("salada-frutas", "Salada de frutas com aveia", "clmn", 10, "", "banana:0.75 maca:0.75 limao:0.25 aveia:15", ["Pique as frutas.", "Regue com limão e cubra com aveia."]),
  R("arroz-doce", "Arroz-doce cremoso", "s", 40, "", "arroz:25 leite:150 leitecond:25 acucar:5", ["Cozinhe o arroz em água.", "Junte o leite aos poucos.", "Adoce e engrosse."]),
  R("mousse-chocolate", "Mousse simples de chocolate", "s", 15, "", "creme:50 leitecond:35 chocolate:10", ["Bata tudo.", "Gele por 3 horas."]),
];
RECEITAS.push(...MAIS);
const POR_ID = new Map(RECEITAS.map((r) => [r.id, r]));
/* Os pratos do livro (js/livro.js) nascem do código deles, um por um, quando alguém pede. */
let doLivro = null; const DO_LIVRO = new Map();
export const ligaLivro = (fn) => { doLivro = fn; };
export function receitaDe(id) {
  const r = POR_ID.get(id) || DO_LIVRO.get(id); if (r || !doLivro || typeof id !== "string" || !id.startsWith("lv.")) return r || null;
  const n = doLivro(id); if (n) DO_LIVRO.set(id, n); return n;
}
/* Quem já servia no café da manhã e também cai bem à tarde. */
for (const id of ["pao-ovo", "tapioca-queijo", "misto", "mingau", "panqueca-banana", "vitamina", "pao-manteiga", "bolo-fuba", "bolinho-chuva", "banana-aveia", "ovo-mexido"]) POR_ID.get(id).ref += "l";
for (const r of RECEITAS) if (r.ref.includes("l")) r.ref += "m";   // o que serve de lanche da tarde serve de manhã
for (const id of ["mingau", "vitamina", "banana-aveia"]) POR_ID.get(id).ref += "n";
export const temWhey = (r) => Boolean(r.ing.whey);
/** Pelo menos 1 em cada 5 calorias vem de proteína. */
export const temProteina = (r) => { const n = nutre(r); return n.kcal > 0 && (n.prot * 4) / n.kcal >= 0.2; };
/* Boas de levar: aguentam a geladeira e esquentam bem. Fritura, ovo mole e salada crua ficam de fora. */
const LEVA = new Set(["marmita-frango", "frango-panela", "frango-batata", "bife-moido", "carne-panela", "strogonoff", "frango-abobrinha", "picadinho", "almondega", "lentilha-calabresa", "lentilha-legumes", "galinhada", "arroz-carreteiro", "arroz-forno", "frango-xadrez", "macarrao-bolonhesa", "macarrao-frango", "macarrao-legumes",
  "escondidinho", "pure-frango", "frango-doce", "frango-arroz-brocolis", "carne-moida-fit", "soja-bolonhesa", "soja-arroz-feijao", "grao-curry", "grao-salada", "tofu-legumes", "lentilha-soja", "atum-macarrao", "bife-frango",
  "lasanha-carne", "lasanha-frango", "lasanha-abobrinha", "lasanha-legumes", "estrogonofe-carne", "fricasse-frango", "rocambole-carne", "nhoque-carne", "escondidinho-soja", "lasanha-branca", "feijoada-completa", "vaca-atolada", "bife-role", "yakisoba", "empadao-frango",
  "iscas-pimentao", "cozido-carne", "moida-repolho", "moida-arroz-panela", "kafta-frigideira", "bolo-carne", "lombo-acebolado", "porco-couve", "frango-limao", "frango-mandioca", "frango-coco", "panqueca-frango", "atum-arroz", "chili-soja", "bolinho-lentilha", "macarrao-grao"]);
export const ehMarmita = (r) => LEVA.has(r.id) || Boolean(r.leva);

/** O que a pessoa não quer ou não pode comer. Cada marca olha os ingredientes da receita. */
export const EVITAR = [["boi", "Carne de boi"], ["porco", "Carne de porco"], ["frango", "Frango"], ["peixe", "Peixe"], ["camarao", "Camarão"], ["ovo", "Ovo"], ["leite", "Leite e queijo"], ["gluten", "Trigo e glúten"]];
export const PANELAS = [["forno", "Forno"], ["pressao", "Panela de pressão"]];
const marcasDe = (r) => new Set(Object.keys(r.ing).flatMap((k) => [...INGREDIENTES[k].tem, `i:${k}`]));   // "i:abobrinha" = a pessoa não gosta deste ingrediente
/** As misturas: o que acompanha o arroz e o feijão. A pessoa escolhe quantas quiser; sem escolha, vem de tudo. */
export const MISTURAS = [["bife", "Carne", ["acem", "coxao", "costela", "carneseca"], ["boi"]], ["moida", "Carne moída", ["moida"], ["boi"]], ["frango", "Frango", ["frango", "peito"], ["frango"]], ["porco", "Porco e linguiça", ["calabresa", "bisteca", "lombo", "bacon", "presunto", "salsicha"], ["porco"]],
  ["peixe", "Peixe", ["sardinha", "atum", "tilapia", "camarao", "bacalhau"], ["peixe"]], ["ovo", "Ovo", ["ovo"], ["ovo"]], ["graos", "Soja, lentilha e grão-de-bico", ["soja", "lentilha", "graobico", "tofu", "fradinho"], []]];
/** A mistura principal do prato: a que mais põe proteína nele. "" = nenhuma (o ovo da massa não conta). */
export function misturaDe(r) {
  let m = "", maior = 0;
  for (const [k, , ings] of MISTURAS) { const p = ings.reduce((t, i) => { const q = r.ing[i] || 0; return t + (i === "ovo" && q < 1 ? 0 : (NUT[i][1] * q) / (["g", "ml"].includes(INGREDIENTES[i].med) ? 100 : 1)); }, 0); if (p > maior) { maior = p; m = k; } }
  return m;
}
/** Preferência é preferência: se faltar receita ou dinheiro, entram os outros pratos. Aceita a lista de misturas ou um dos grupos antigos. */
const CARNES = { carne: ["boi", "porco", "frango", "peixe"], boi: ["boi", "porco"], frango: ["frango"] };
export const ehDaPreferencia = (r, prefere) => (Array.isArray(prefere) ? !prefere.length || prefere.includes(misturaDe(r)) : !CARNES[prefere] || CARNES[prefere].some((m) => marcasDe(r).has(m)));
const temPreferencia = (p) => (Array.isArray(p) ? p.length > 0 : Boolean(CARNES[p]));
/** Esta receita serve para a refeição, o tempo, as panelas e o que a pessoa come? */
export const serveA = (r, { ref = "", evitar = [], panelas = ["forno", "pressao"], tempo = 0 } = {}) => (!tempo || r.min <= tempo) && (!ref || r.ref.includes(ref)) && (!r.usa || panelas.includes(r.usa)) && !(evitar.length && evitar.some((e) => (e.startsWith("i:") ? r.ing[e.slice(2)] : Object.keys(r.ing).some((k) => INGREDIENTES[k].tem.includes(e)))));
/** `mais` = pratos do banco (js/livro.js) que entram junto. */
export function receitasQueServem({ ref = "", evitar = [], panelas = ["forno", "pressao"], tempo = 0, proteico = false, marmita = false, mais = [] } = {}) {
  const o = { ref, evitar, panelas, tempo }, l = [...RECEITAS, ...mais].filter((r) => serveA(r, o));
  // Preferência não é proibição: só vale quando ainda sobra variedade.
  const prefere = (lista, ok) => { const b = lista.filter(ok); return b.length >= 4 ? b : lista; };
  let r = l; if (proteico && ref !== "s") r = prefere(r, temProteina); if (marmita && ref === "a") r = prefere(r, ehMarmita);
  return r;
}

/* ---------- da receita para a compra ---------- */
const PASSO = { kg: 0.5, "": 1 };
/** Quanto comprar para ter `precisa` (na medida da receita): embalagem inteira, ou de meio em meio quilo. */
export function quantoComprar(ingId, precisa) {
  const g = INGREDIENTES[ingId], passo = PASSO[g.un] || 1;
  return qtdValida(Math.max(passo, Math.ceil(precisa / g.vem / passo - 0.02) * passo), g.un);
}
/** Soma o que as receitas pedem, sem repetir ingrediente. `casa` = o que já tem em casa e fica fora. */
export function precisaDe(ids, pessoas = 1, casa = [], despensa = {}) {
  const t = {}, fora = new Set(casa), p = Math.max(0.5, Number(pessoas) || 1);
  for (const id of ids) { const r = receitaDe(id); if (!r) continue; for (const [k, q] of Object.entries(r.ing)) if (!fora.has(k)) t[k] = (t[k] || 0) + q * p; }
  for (const [k, q] of Object.entries(despensa || {})) if (t[k]) { t[k] -= q; if (t[k] <= INGREDIENTES[k].vem * 0.02) delete t[k]; }   // o que sobrou da compra passada é usado antes
  return t;
}
/** Os itens da compra, prontos para a lista de mercado: `ref` é o preço de referência, usado só quando a pessoa ainda não tem o dela. */
export const itensDaCompra = (ids, pessoas = 1, casa = [], despensa = {}) => Object.entries(precisaDe(ids, pessoas, casa, despensa)).map(([k, q]) => { const g = INGREDIENTES[k]; return { ing: k, nome: g.nome, curto: g.curto, un: g.un, qtd: quantoComprar(k, q), ref: g.preco }; });
/** O preço (em reais) de cada ingrediente neste mercado: o da pessoa, se houver, ou a referência. */
export const precosDosIngredientes = (mercadoId = "", base = null) => Object.fromEntries(Object.entries(INGREDIENTES).map(([k, g]) => [k, precoEfetivo({ nome: g.nome, un: g.un, ref: g.preco }, mercadoId, base).valor]));
const PRECOS_REF = Object.fromEntries(Object.entries(INGREDIENTES).map(([k, g]) => [k, g.preco]));
const centavosDaCompra = (ids, pessoas, casa, precos, despensa) => Object.entries(precisaDe(ids, pessoas, casa, despensa)).reduce((s, [k, q]) => s + centavosDaLinha(precos[k], quantoComprar(k, q), INGREDIENTES[k].un), 0);
/** Quanto a compra dá no caixa, em reais. */
export const custoDaCompra = (ids, { pessoas = 1, casa = [], precos = PRECOS_REF, despensa = {} } = {}) => reais(centavosDaCompra(ids, pessoas, casa, precos, despensa));
/** Quanto a receita gasta por pessoa, só da parte usada (para comparar receitas; não é o que se paga no caixa). */
export const custoPorPessoa = (r, precos = PRECOS_REF) => reais(Math.round(Object.entries(r.ing).reduce((s, [k, q]) => s + (centavos(precos[k]) * q) / INGREDIENTES[k].vem, 0)));

/* ---------- montar a semana ---------- */
const sorteio = (semente) => { let a = (Number(semente) || 1) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Contas rápidas da compra: `t` é o total de cada ingrediente; `muda` diz quanto o caixa muda ao trocar um prato, olhando só os ingredientes dos dois. Em centavos. */
function contador(receitas, pessoas, casa, precos, despensa = {}) {
  const fora = new Set(casa), p = Math.max(0.5, Number(pessoas) || 1), ings = Object.keys(INGREDIENTES), pos = new Map(ings.map((k, i) => [k, i]));
  const vet = new Map(receitas.map((r) => [r.id, Object.entries(r.ing).filter(([k]) => !fora.has(k)).map(([k, q]) => [pos.get(k), q * p])]));
  const ja = ings.map((k) => (despensa?.[k] ? despensa[k] + INGREDIENTES[k].vem * 0.02 : 0));
  const paga = (i, q0) => { const q = q0 <= ja[i] ? 0 : q0 - (despensa?.[ings[i]] || 0); return pagaQ(i, q); }, pagaQ = (i, q) => (q > 1e-9 ? centavosDaLinha(precos[ings[i]], quantoComprar(ings[i], q), INGREDIENTES[ings[i]].un) : 0);
  return {
    soma: (ids) => { const t = new Float64Array(ings.length); for (const id of ids) for (const [i, q] of vet.get(id)) t[i] += q; return t; },
    total: (t) => { let c = 0; for (let i = 0; i < t.length; i++) c += paga(i, t[i]); return c; },
    muda: (t, a, b) => { const d = new Map(); for (const [i, q] of vet.get(a)) d.set(i, -q); for (const [i, q] of vet.get(b)) d.set(i, (d.get(i) || 0) + q); let c = 0; for (const [i, q] of d) c += paga(i, t[i] + q) - paga(i, t[i]); return c; },
    troca: (t, a, b) => { for (const [i, q] of vet.get(a)) t[i] -= q; for (const [i, q] of vet.get(b)) t[i] += q; },
  };
}
/**
 * A semana mais barata que dá para achar, em centavos. Parte de um prato só por refeição (as 12 combinações mais baratas) e troca prato a prato
 * enquanto a compra diminuir: misturar receitas aproveita o que sobra da embalagem. Não depende de sorteio, então a régua e a montagem dizem o mesmo.
 */
function maisBarata(vagas, opcoes, k) {
  const refs = [...new Set(vagas.map((v) => v.k))];
  let combos = [{}]; for (const r of refs) combos = combos.flatMap((b) => opcoes[r].map((o) => ({ ...b, [r]: o.id }))).map((b) => ({ b, c: k.total(k.soma(vagas.filter((v) => b[v.k]).map((v) => b[v.k]))) })).sort((x, y) => x.c - y.c).slice(0, 40).map((x) => x.b);
  let melhor = null;
  for (const b of combos.slice(0, vagas.length > 14 ? 4 : 12)) {
    const ids = vagas.map((v) => b[v.k]), t = k.soma(ids); let c = k.total(t);
    for (let volta = 0; volta < 60; volta++) {
      let ganho = 0, troca = null;
      for (let i = 0; i < ids.length; i++) for (const o of opcoes[vagas[i].k]) { if (o.id === ids[i]) continue; const d = -k.muda(t, ids[i], o.id); if (d > ganho) { ganho = d; troca = [i, o.id]; } }
      if (!troca) break;
      k.troca(t, ids[troca[0]], troca[1]); ids[troca[0]] = troca[1]; c -= ganho;
    }
    if (!melhor || c < melhor.total) melhor = { ids, total: c };
  }
  return melhor;
}
/**
 * Escolhe as receitas de cada dia e refeição sem passar do valor. Começa variado e troca o prato que mais economiza até caber.
 * Se não couber, parte da semana mais barata e varia enquanto der. Nem assim: devolve uma barata, com cabe = false.
 * @returns {{ slots: {dia:number, ref:string, id:string}[], total:number, cabe:boolean, falta:string[] }}
 */
export function montaSemana(o = {}) {
  const pref = temPreferencia(o.prefere) ? o.prefere : "", esp = o.especiais?.length ? o.especiais : [];
  // Do que a pessoa mais quer para o que mais economiza. Só o que ela escolheu cai fora quando o dinheiro não dá, e o app avisa.
  const tent = [[pref, 1, esp], [pref, 1, []], [pref, 0.5, []], ["", 0, []]].filter(([p, f, e], i, l) => i === 0 || p !== l[i - 1][0] || (p && f !== l[i - 1][1]) || e.length !== l[i - 1][2].length);
  let r; for (const [prefere, forca, especiais] of Number(o.orcamento) > 0 ? tent : tent.slice(-1)) { r = monta1({ ...o, prefere, forca, especiais }); if (r.cabe) return { ...r, cedeu: Boolean((pref && forca < 1) || (esp.length && !especiais.length)) }; }
  return { ...r, cedeu: false };
}
function monta1({ orcamento = 0, pessoas = 1, dias = 7, refeicoes = ["a", "j"], evitar = [], panelas, tempo = 0, casa = [], precos = PRECOS_REF, semente = 1, despensa = {}, proteico = false, marmita = false, diasSem = [], evitarNoDia = [], doces = [], prefere = "", forca = 1, especiais = [], recentes = [], vistos = [], mais = [] } = {}) {
  const rnd = sorteio(semente), refs = ORDEM.filter((x) => refeicoes.includes(x) || (x === "s" && doces.length)), limite = centavos(orcamento);
  // Dia com restrição ("sexta sem carne") tem a sua própria lista de receitas: a chave da vaga é a refeição mais um asterisco.
  // "+" é a vaga da preferência (carne ou frango); "!" é a do prato especial. Sem 3 receitas para variar, vale a lista comum.
  const opcoes = {}, vagas = [], falta = [], refEsp = refs.includes("a") ? "a" : "j";
  for (const r of refs) for (const s of ["", "*"]) {
    const l = receitasQueServem({ ref: r, evitar: s ? [...evitar, ...evitarNoDia] : evitar, panelas, tempo, proteico, marmita, mais }), comum = l.filter((x) => !ehEspecial(x)); opcoes[r + s] = comum.length ? comum : l;
    if (r === refEsp) { const e = receitasQueServem({ ref: r, evitar: s ? [...evitar, ...evitarNoDia] : evitar, panelas }).filter(ehEspecial), ep = e.filter((x) => ehDaPreferencia(x, prefere)); if (e.length) opcoes[r + s + "!"] = ep.length ? ep : e; }
    if (prefere && "aj".includes(r)) { const p = opcoes[r + s].filter((x) => ehDaPreferencia(x, prefere)), p2 = opcoes[r + s].filter((x) => ehDaPreferencia(x, "carne")); if (p.length >= 3) opcoes[r + s + "+"] = p; else if (!Array.isArray(prefere) && p2.length >= 3) opcoes[r + s + "+"] = p2; }
  }
  for (let d = 0; d < dias; d++) for (const r of refs) { if (r === "s" && !doces.includes(d)) continue; const b = diasSem.includes(d) ? r + "*" : r, quer = forca >= 1 || (d + (r === "j" ? 1 : 0)) % 2 === 0, k = r === refEsp && especiais.includes(d) && opcoes[b + "!"] ? b + "!" : quer && opcoes[b + "+"] ? b + "+" : b; if (opcoes[k].length) vagas.push({ dia: d, ref: r, k }); else if (!falta.includes(r)) falta.push(r); }
  if (!vagas.length) return { slots: [], total: 0, cabe: false, falta, minimo: 0 };
  const k = contador([...new Set(Object.values(opcoes).flat())], pessoas, casa, precos, despensa);
  // Ovo é barato e rende proteína: sem um freio, ele tomava a semana. Até 3 por adulto no dia, se houver outra receita.
  const ovosDe = new Map(), ovos = (id) => { if (!ovosDe.has(id)) ovosDe.set(id, receitaDe(id).ing.ovo || 0); return ovosDe.get(id); }, ovoCabe = (ids, id, i) => { const n = ovos(id); if (!n) return true; let t = n; for (let j = 0; j < vagas.length; j++) if (j !== i && vagas[j].dia === vagas[i].dia && ids[j]) t += ovos(ids[j]); return t <= 3; };
  const fecha = (ids, total, cabe) => ({ slots: vagas.map((v, i) => ({ dia: v.dia, ref: v.ref, id: ids[i] })), total: reais(total), cabe, falta });
  const vizinha = (ids, id, i) => vagas.some((v, j) => j !== i && ids[j] === id && Math.abs(v.dia - vagas[i].dia) <= 1);
  // 1) variado e trocando o que mais economiza
  for (let tent = 0; tent < (limite > 0 ? 3 : 0); tent++) {
    // Nas duas primeiras tentativas, nada do que foi servido há pouco volta. Almoço e jantar procuram uma mistura diferente da refeição anterior.
    const velhas = new Set(tent < 2 ? [...recentes, ...vistos] : []), ids = [], usos = new Map(), pode = (id, i) => (usos.get(id) || 0) < 2 && !vizinha(ids, id, i) && !velhas.has(id) && ovoCabe(ids, id, i); let ultima = "";
    vagas.forEach((v, i) => {
      const l = opcoes[v.k], novas = l.filter((r) => !usos.get(r.id)), frescas = novas.filter((r) => !velhas.has(r.id)), boas = frescas.length ? frescas : novas.length ? novas : l.filter((r) => pode(r.id, i)); let de = boas.length ? boas : l; const semOvo = de.filter((r) => ovoCabe(ids, r.id, i)); if (semOvo.length) de = semOvo;
      if ("aj".includes(v.ref)) {   // sorteia primeiro a mistura e depois o prato: a que tem mais receitas não toma a semana
        const ms = [...new Set(de.map(misturaDe))].filter((m) => m !== ultima); if (ms.length) { const m = ms[Math.floor(rnd() * ms.length)]; de = de.filter((r) => misturaDe(r) === m); }
      }
      const id = de[Math.floor(rnd() * de.length)].id; ids[i] = id; if ("aj".includes(v.ref)) ultima = misturaDe(receitaDe(id)); usos.set(id, (usos.get(id) || 0) + 1);
    });
    const t = k.soma(ids); let total = k.total(t);
    for (let volta = 0; volta < 40 && total > limite; volta++) {
      let ganho = 0, troca = null;
      for (let i = 0; i < ids.length; i++) for (const r of opcoes[vagas[i].k]) {
        if (r.id === ids[i] || !pode(r.id, i)) continue;
        const d = -k.muda(t, ids[i], r.id); if (d > ganho) { ganho = d; troca = [i, r.id]; }
      }
      if (!troca) break;
      k.troca(t, ids[troca[0]], troca[1]); usos.set(ids[troca[0]], usos.get(ids[troca[0]]) - 1); ids[troca[0]] = troca[1]; usos.set(troca[1], (usos.get(troca[1]) || 0) + 1); total -= ganho;
    }
    if (total <= limite) return fecha(ids, total, true);
  }
  // 2) dinheiro curto: parte da semana mais barata e vai variando enquanto couber
  const { ids, total: minimo } = maisBarata(vagas, opcoes, k), cabe = minimo <= limite, teto = Math.max(limite, minimo);   // não coube: fica a mais barata, só variando o que não encarece
  const t = k.soma(ids); let total = minimo;
  for (let i = 0; i < ids.length; i++) {
    const usos = (id) => ids.filter((x) => x === id).length; if (usos(ids[i]) < 2) continue;
    let melhor = null;
    for (const r of opcoes[vagas[i].k]) { if (r.id === ids[i]) continue; const u = usos(r.id), viz = vizinha(ids, r.id, i) ? 1 : 0; if (u + 1 >= usos(ids[i])) continue; const c = total + k.muda(t, ids[i], r.id); if (c > teto) continue; const nota = u * 1e6 + viz * 1e5 + c; if (!melhor || nota < melhor.nota) melhor = { nota, id: r.id, c }; }
    if (melhor) { k.troca(t, ids[i], melhor.id); ids[i] = melhor.id; total = melhor.c; }
  }
  return { ...fecha(ids, total, cabe), minimo: reais(minimo) };
}
/** O que fica em casa depois da compra e dos pratos: a semana seguinte usa isso antes de comprar de novo. */
function sobraDepois(ids, { pessoas = 1, casa = [], despensa = {} } = {}) {
  const d = { ...despensa }; for (const x of compraDetalhada(ids, { pessoas, casa, despensa }).itens) { const s = x.vem - x.usa; if (!casa.includes(x.ing)) { if (s > 1e-6) d[x.ing] = s; else delete d[x.ing]; } } return d;
}
/**
 * Várias semanas de uma vez. O valor é por semana. Cada semana aproveita a sobra da anterior e foge dos pratos das duas últimas.
 * `semanas`: uma lista de pedidos ({ dias, diasSem, doces, especiais }); o `dia` de cada prato é contado do começo de tudo.
 */
export function montaSemanas(o, semanas) {
  let despensa = { ...(o.despensa || {}) }, antes = [...(o.recentes || [])], ini = 0; const r = { slots: [], total: 0, cabe: true, falta: [], cedeu: false };
  semanas.forEach((s, n) => {
    if (!s.dias) return;
    const m = montaSemana({ ...o, ...s, mais: typeof o.mais === "function" ? o.mais(n) : o.mais, despensa, recentes: antes, semente: (Number(o.semente) || 1) + n * 7919 }), ids = m.slots.map((x) => x.id);
    r.slots.push(...m.slots.map((x) => ({ ...x, dia: x.dia + ini }))); r.total += m.total; r.cabe &&= m.cabe; r.cedeu ||= m.cedeu; for (const f of m.falta) if (!r.falta.includes(f)) r.falta.push(f);
    despensa = sobraDepois(ids, { ...o, despensa }); antes = [...(n ? r.slots.filter((x) => x.dia >= ini - semanas[n - 1].dias).map((x) => x.id) : [...antes, ...ids])]; ini += s.dias;
  });
  return { ...r, total: Math.round(r.total * 100) / 100 };
}
/** Para a régua do valor: a semana mais barata possível (repetindo bastante) e uma semana bem variada. Em reais, o mínimo arredondado para cima. */
export function faixaDaSemana(o) {
  const m = montaSemana({ ...o, orcamento: 0 }), v = [1, 2, 3].map((semente) => montaSemana({ ...o, orcamento: 1e6, semente }).total).sort((a, b) => a - b)[1], minimo = Math.ceil(m.minimo || 0);
  return { ha: m.slots.length > 0, minimo, variado: Math.max(minimo, v) };
}
export function fraseDoValor(valor, { ha, minimo, variado }) {
  if (ha === false) return { nivel: "nada", texto: "Com essas escolhas não há receita." };
  if (!(variado > 0)) return { nivel: "bom", texto: "Você já tem tudo em casa." };
  if (valor < minimo) return { nivel: "falta", texto: "Não fecha a semana com esse valor." };
  if (valor < variado) return { nivel: "justo", texto: "Dá, mas alguns pratos vão repetir." };
  return { nivel: "bom", texto: "Dá para comer bem e variar." };
}
/** Outras receitas para um prato da semana: primeiro as que cabem no valor e ainda não estão na semana, da mais barata para a mais cara no caixa. */
export function trocasPara(slots, indice, { orcamento = 0, pessoas = 1, casa = [], evitar = [], panelas, tempo = 0, precos = PRECOS_REF, despensa = {}, proteico = false, prefere = "", mais = [] } = {}) {
  const s = slots[indice]; if (!s) return [];
  const usadas = new Set(slots.map((x) => x.id)), ids = slots.map((x) => x.id);
  return receitasQueServem({ ref: s.ref, evitar, panelas, tempo, proteico, mais }).filter((r) => r.id !== s.id).map((r) => {
    const n = [...ids]; n[indice] = r.id; const total = custoDaCompra(n, { pessoas, casa, precos, despensa });
    return { id: r.id, total, cabe: total <= orcamento, repete: usadas.has(r.id), gosta: !"aj".includes(s.ref) || ehDaPreferencia(r, prefere) };
  }).sort((a, b) => Number(b.cabe) - Number(a.cabe) || Number(a.repete) - Number(b.repete) || Number(b.gosta) - Number(a.gosta) || a.total - b.total);
}

/* ---------- "o que dá para fazer com o que eu tenho" ---------- */
/** Óleo, alho, cebola, açúcar, margarina e fermento não travam a receita: contam como faltando só para avisar. */
const APOIO = new Set(["oleo", "alho", "cebola", "acucar", "margarina", "fermento"]);
export const ehApoio = (k) => APOIO.has(k);
/** Receitas com o que a pessoa tem: `prontas` (não falta nada de principal) e `quase` (falta um ingrediente só), contadas por refeição. */
export function receitasComOQueTenho(tenho, { evitar = [], panelas, pouco = () => [] } = {}) {   // pouco(r) = o que tem em casa mas não chega para esta receita
  const t = new Set(tenho), prontas = [], quase = [];
  if (t.size) for (const r of receitasQueServem({ evitar, panelas })) {
    const curto = new Set(pouco(r)), faltam = Object.keys(r.ing).filter((k) => !t.has(k) || curto.has(k)), principais = faltam.filter((k) => !APOIO.has(k)), usa = Object.keys(r.ing).some((k) => t.has(k) && !APOIO.has(k));
    if (!usa) continue;
    if (!principais.length) prontas.push({ r, faltam }); else if (principais.length === 1) quase.push({ r, faltam });
  }
  const conta = (l) => Object.fromEntries(ORDEM.map((x) => [x, l.filter((y) => y.r.ref.includes(x)).length]));
  return { prontas, quase, n: conta(prontas), nQuase: conta(quase) };
}

/** "250 g", "1 un", "1,5 lata" */
export function textoDaMedida(k, qtd) {
  const m = INGREDIENTES[k].med, n = Math.round(qtd * 100) / 100, t = m === "g" || m === "ml" ? (qtd >= 1000 ? `${String(Math.round(qtd / 100) / 10).replace(".", ",")} ${m === "g" ? "kg" : "L"}` : `${qtd > 30 ? Math.round(qtd / 5) * 5 : Math.max(1, Math.round(qtd))} ${m}`) : "";
  if (t) return t;
  const f = String(Math.ceil(n * 2) / 2).replace(".", ",");
  return m === "un" ? f : `${f} ${m === "porção" && n > 1 ? "porções" : n > 1 ? `${m}s` : m}`;
}
export const nomeCurto = (k) => INGREDIENTES[k].curto;
/** Busca de mais receitas na internet com esses ingredientes (abre fora do app; o texto dos sites fica nos sites). */
export const linkMaisReceitas = (nomes, ref = "") => `https://www.google.com/search?q=${encodeURIComponent(["receita", REFEICOES[ref]?.toLowerCase(), nomes.length ? `com ${nomes.join(" ")}` : "barata"].filter(Boolean).join(" "))}`;
/* ---------- conferir a compra antes de aprovar ---------- */
/** Arredonda para a pessoa ler (e para "usa" mais "sobra" fechar com o que vem na embalagem). */
function redonda(k, qtd) {
  const m = INGREDIENTES[k].med;
  if (m === "g" || m === "ml") return qtd >= 1000 ? Math.round(qtd / 100) * 100 : qtd > 100 ? Math.round(qtd / 10) * 10 : qtd > 30 ? Math.round(qtd / 5) * 5 : Math.max(1, Math.round(qtd));
  return m === "lata" ? Math.ceil(qtd * 2 - 1e-6) / 2 : Math.ceil(qtd - 1e-6);
}
/**
 * A compra item por item, para a pessoa ver antes de aprovar: o que vem na embalagem, o preço, quanto dela é usado, em quantos pratos, e quanto sobra em casa.
 * Quem está em `casa` vem com `tem` e fica fora do total. O total é o mesmo que vai para a lista de mercado.
 * @returns {{ itens: object[], compra: object[], total: number, usado: number, sobra: number }}
 */
export function compraDetalhada(ids, { pessoas = 1, casa = [], precos = PRECOS_REF, despensa = {} } = {}) {
  const emCasa = new Set(casa);
  const itens = Object.entries(precisaDe(ids, pessoas)).map(([k, q]) => {
    const g = INGREDIENTES[k], jaTem = despensa?.[k] || 0, falta = q - jaTem, daDespensa = jaTem > 0 && falta <= g.vem * 0.02, qtd = quantoComprar(k, daDespensa ? q : falta), vem = daDespensa ? jaTem : qtd * g.vem + jaTem, usa = Math.min(vem, redonda(k, q)), c = centavosDaLinha(precos[k], qtd, g.un), parte = Math.min(1, q / vem);
    return { ing: k, nome: g.nome, un: g.un, qtd, ref: g.preco, preco: precos[k], centavos: c, vem, usa, sobra: vem - usa, parte, usado: Math.round(c * parte), pratos: ids.filter((id) => receitaDe(id)?.ing[k]).length, tem: emCasa.has(k) || daDespensa, daDespensa };
  }).sort((a, b) => b.centavos - a.centavos || a.nome.localeCompare(b.nome, "pt-BR"));
  const compra = itens.filter((x) => !x.tem), soma = (f) => compra.reduce((t, x) => t + x[f], 0), total = soma("centavos"), usado = soma("usado");
  return { itens, compra, total: reais(total), usado: reais(usado), sobra: reais(total - usado) };
}
/** "Usa 250 g em 2 pratos · sobra 750 g" */
export function fraseDoUso(x) {
  const onde = `em ${x.pratos} ${x.pratos === 1 ? "prato" : "pratos"}`;
  return x.sobra < x.vem * 0.03 ? `Usa tudo, ${onde}` : `Usa ${textoDaMedida(x.ing, x.usa)}${x.ing === "ovo" ? (x.usa > 1 ? " ovos" : " ovo") : ""}, sobra ${textoDaMedida(x.ing, x.sobra)}`;
}
/** O que muda quando a compra muda: serve para saber se a que está na lista ainda é esta. */
export const marcaDaCompra = (itens) => itens.map((x) => `${x.ing}${x.qtd}`).sort().join(" ");
/** Os ingredientes que já têm um preço da própria pessoa neste mercado (o resto usa a média). */
export const precosDaPessoa = (mercadoId = "", base = null) => new Set(Object.entries(INGREDIENTES).filter(([, g]) => { const p = precoEfetivo({ nome: g.nome, un: g.un, ref: g.preco }, mercadoId, base); return p.valor > 0 && !p.referencia; }).map(([k]) => k));
export const chaveDoIngrediente = (nome) => { const n = normalizaNome(nome); return Object.keys(INGREDIENTES).find((k) => normalizaNome(INGREDIENTES[k].nome) === n) || ""; };
/* O jeito que a pessoa escreve na lista. "Carne" e "Frango" ficam de fora: não dá para saber qual corte é. */
const APELIDO = { linguica: "calabresa", queijo: "mucarela", mussarela: "mucarela", cuscuz: "flocao", flocao: "flocao", fermento: "fermento", manteiga: "margarina", aipim: "mandioca", macaxeira: "mandioca", peixe: "tilapia", maizena: "amido", maisena: "amido", biscoito: "biscoito", bisteca: "bisteca", costela: "costela", lombo: "lombo", camarao: "camarao", bacalhau: "bacalhau", patinho: "coxao", musculo: "acem", sardinha: "sardinha", atum: "atum", pao: "pao", "pao france": "pao", tapioca: "tapioca", goma: "tapioca", trigo: "trigo", farinha: "trigo", chocolate: "chocolate", iogurte: "iogurte", milho: "milho", molho: "molho", parmesao: "parmesao", feijao: "feijao", "cafe em po": "cafe", azeite: "azeite", "carne seca": "carneseca", jaba: "carneseca", charque: "carneseca", champignon: "cogumelo", "arroz integral": "arrozint", "feijao de corda": "fradinho", jerimum: "abobora", tahini: "tahine", "proteina de soja": "soja", grao: "graobico", shoyu: "shoyu", dende: "dende" };
const TAMANHO = /\b(\d+(?:[.,]\d+)?) ?(kg|quilos?|g|gramas?|ml|l|litros?)\b/i;
const semTamanho = (nome) => normalizaNome(String(nome || "").replace(TAMANHO, " ").replace(/\((?:d[uú]zia|ma[cç]o)\)|\b(?:d[uú]zias? de|pacotes? de|em lata|em kg|d[uú]zia|bandeja de|caixas? de)\b/gi, " "));
const PELO_NOME = new Map(); for (const [k, g] of Object.entries(INGREDIENTES)) for (const n of [g.curto, g.nome]) if (!PELO_NOME.has(semTamanho(n))) PELO_NOME.set(semTamanho(n), k);
/* Quanto pesa um, em média: no mercado a pessoa pega por unidade, não por grama. */
const PESA = { tomate: 120, cebola: 130, pepino: 250, cenoura: 100, batata: 150, maca: 140, banana: 110, abobrinha: 250, chuchu: 280, beterraba: 150, batatadoce: 250, berinjela: 280, pimentao: 150, laranja: 170, manga: 350, limao: 80 };
/** "umas 2 unidades" para meio quilo de pepino. "" quando não se compra por unidade. */
export function emUnidades(k, kg) { const p = PESA[k]; if (!p || !(kg > 0)) return ""; const n = Math.max(1, Math.round((kg * 1000) / p)); return n === 1 ? "1 unidade" : `umas ${n} unidades`; }
/** 0,5 kg vira "500 g": ninguém pede "zero vírgula cinco". */
export const emQuilos = (q) => (q < 1 ? `${Math.round(q * 1000)} g` : `${String(Math.round(q * 1000) / 1000).replace(".", ",")} kg`);
/** O ingrediente pelo jeito que a pessoa escreveu: "Arroz", "Arroz 5 kg" e "Arroz 1 kg" são o mesmo. "" quando não é de receita ou não dá para saber. */
export const ingredienteDoNome = (nome) => { const n = semTamanho(nome); return n ? chaveDoIngrediente(nome) || PELO_NOME.get(n) || (Object.hasOwn(APELIDO, n) ? APELIDO[n] : "") : ""; };
/** Quanto uma embalagem traz, na medida da receita: o tamanho escrito no nome ("5 kg" = 5000) ou a embalagem comum. */
export function tamanhoDoNome(nome, k) {
  const g = INGREDIENTES[k], m = String(nome || "").match(TAMANHO); if (!m || !["g", "ml"].includes(g.med)) return g.vem;
  const q = Number(m[1].replace(",", ".")) * (/^(kg|q|l)/i.test(m[2]) ? 1000 : 1); return q > 0 && q <= g.vem * 60 ? q : g.vem;
}
/** Os preços que a pessoa digitou na própria lista (mesmo item e mesma medida): a conferência usa o mesmo número que a lista mostra. */
export function precosDigitados(itens) {
  const o = {}; for (const x of itens || []) { const k = Number(x.preco) > 0 ? chaveDoIngrediente(x.nome) : ""; if (k && (x.un || "") === INGREDIENTES[k].un) o[k] = Number(x.preco); } return o;
}
/** Um prato a mais quando a compra da semana já está na lista: soma o que os dois pedem e devolve só os ingredientes do prato (o que sobra da semana é aproveitado). */
export function compraDoPratoAMais(idsDaSemana, ids, pessoas = 1, casa = [], despensa = {}, gente = pessoas) {   // gente = para quantos é este prato (a visita não muda a semana)
  const semana = precisaDe(idsDaSemana, pessoas, casa), dele = precisaDe(ids, gente, casa);
  return Object.keys(dele).map((k) => { const g = INGREDIENTES[k], q = dele[k] + (semana[k] || 0) - (Number(despensa?.[k]) || 0); return q > g.vem * 0.02 ? { ing: k, nome: g.nome, curto: g.curto, un: g.un, qtd: quantoComprar(k, q), ref: g.preco } : null; }).filter(Boolean);
}

/* ---------- a despensa: o que foi comprado inteiro e ainda não acabou ---------- */
const DURA_POUCO = new Set(["camarao", "costela", "lombo", "bacalhau", "pimentao", "frango", "peito", "moida", "acem", "bisteca", "tilapia", "leite", "presunto", "salsicha", "coalho", "ricota", "sirio", "hamb", "formaint", "berinjela", "pepino", "vagem", "quiabo", "chuchu", "espinafre", "morango", "manga", "abacaxi", "mamao", "mucarela", "requeijao", "iogurte", "tofu", "forma", "pao", "tomate", "abobrinha", "couve", "alface", "banana", "brocolis", "repolho", "cenoura"]);
/** { ing: { q, em } } sempre usável: o que é fresco sai sozinho depois de 10 dias. */
export function limpaDespensa(d, hojeISO) {
  const o = {}; for (const [k, x] of Object.entries(d && typeof d === "object" ? d : {})) {
    const g = INGREDIENTES[k], q = Number(x?.q); if (!g || !(q > g.vem * 0.02)) continue;
    const em = /^\d{4}-\d{2}-\d{2}$/.test(x.em || "") ? x.em : hojeISO;
    if (DURA_POUCO.has(k) && (Date.parse(hojeISO) - Date.parse(em)) / 864e5 > 10) continue;
    o[k] = { q: Math.min(q, g.vem * 60), em };
  }
  return o;
}
export const quantoTem = (d) => Object.fromEntries(Object.entries(d).map(([k, x]) => [k, x.q]));
/** A compra foi paga: a embalagem inteira entra na despensa. Item que não é das receitas fica de fora. */
export function guardaCompra(d, itens, hojeISO) {
  const o = { ...d }; for (const x of itens) { const k = ingredienteDoNome(x.nome), g = INGREDIENTES[k]; if (!g) continue; const n = Number(x.qtd) || 1, un = x.un || "";
    // Medida diferente da nossa: o quilo vale o peso; "Batata" sem medida vale uma embalagem comum, nunca some.
    const q = un === g.un ? n * (un ? g.vem : tamanhoDoNome(x.nome, k)) : un === "kg" && g.med === "g" ? n * 1000 : g.un ? g.vem : n * g.vem;
    o[k] = { q: (o[k]?.q || 0) + q, em: hojeISO }; } return o;
}
/** Fez o prato: desconta o que ele usa. `usou` diz o que saiu de verdade, para o desmarcar devolver igual. */
export function usaDaDespensa(d, id, pessoas) {
  const o = { ...d }, usou = {}; for (const [k, q] of Object.entries(precisaDe([id], pessoas))) if (o[k]) { const s = Math.min(o[k].q, q); usou[k] = Math.round(s * 100) / 100; o[k] = { ...o[k], q: o[k].q - s }; } return { despensa: o, usou };
}
export function devolveADespensa(d, usou, hojeISO) { const o = { ...d }; for (const [k, q] of Object.entries(usou || {})) if (INGREDIENTES[k] && q > 0) o[k] = { q: (o[k]?.q || 0) + q, em: o[k]?.em || hojeISO }; return o; }
/** Menos de um quinto da embalagem: hora de pôr na lista. */
export const acabando = (d) => Object.keys(d).filter((k) => !DURA_POUCO.has(k) && d[k].q < INGREDIENTES[k].vem * 0.2);

/* ---------- o dia em números ---------- */
/** kcal e proteína de um dia da semana montada, para uma porção (`fator` = tamanho do prato da pessoa). */
export function somaDoDia(slots, fator = 1) { return slots.reduce((t, s) => { const n = nutre(receitaDe(s.id)); return { kcal: t.kcal + Math.round(n.kcal * fator), prot: t.prot + Math.round(n.prot * fator) }; }, { kcal: 0, prot: 0 }); }
const PESO_REF = { c: 0.22, m: 0.1, a: 0.33, l: 0.12, j: 0.28, n: 0.05 };
/** O tamanho do prato para chegar perto da meta de calorias: compara a meta com a média das receitas dessas refeições. De 0,7 a 1,7 porção. */
export function fatorDaPorcao(kcalMeta, refeicoes, o = {}) {
  if (!(kcalMeta > 0)) return 1;
  const refs = refeicoes.filter((r) => PESO_REF[r]), parte = Math.min(1, refs.reduce((t, r) => t + PESO_REF[r], 0)), alvo = kcalMeta * (refs.length >= 3 ? Math.max(parte, 0.9) : parte);
  const media = refs.reduce((t, r) => { const l = receitasQueServem({ ...o, ref: r }); return t + (l.length ? l.reduce((x, y) => x + nutre(y).kcal, 0) / l.length : 0); }, 0);
  return media > 0 ? Math.min(1.7, Math.max(0.7, Math.round((alvo / media) * 20) / 20)) : 1;
}

/* O prato pronto, em medida de casa: [quanto rende depois de cozido, gramas da medida, nome, plural]. Sem medida, vai em gramas. */
const PRONTO = { arroz: [2.5, 25, "colher de sopa", "colheres de sopa"], feijao: [2.3, 100, "concha", "conchas"], lentilha: [2.3, 100, "concha", "conchas"], graobico: [2.3, 100, "concha", "conchas"], macarrao: [2.4, 110, "pegador", "pegadores"],
  soja: [2.5, 25, "colher de sopa", "colheres de sopa"], tofu: [0.95], brocolis: [0.95], abobrinha: [0.85],
  peito: [0.75], moida: [0.75], acem: [0.65], bisteca: [0.75], tilapia: [0.8], calabresa: [0.85], frango: [0.75], batata: [0.95], batatadoce: [0.95], mandioca: [1.1],
  feijaopreto: [2.3, 100, "concha", "conchas"], camarao: [0.8], costela: [0.6], lombo: [0.75], bacalhau: [0.85], arrozint: [2.4, 25, "colher de sopa", "colheres de sopa"], fradinho: [2.3, 100, "concha", "conchas"], carneseca: [0.8], berinjela: [0.8], abobora: [0.9], vagem: [0.95], quiabo: [0.9], chuchu: [0.9], trigoquibe: [2.2, 25, "colher de sopa", "colheres de sopa"] };
/** Quanto servir para uma pessoa: [{ ing, texto }]. Só o que dá para ver no prato; tempero e o que some na massa ficam de fora. */
export function noPrato(r, fator = 1) {
  return Object.entries(r.ing).flatMap(([k, q]) => {
    const p = PRONTO[k], g = INGREDIENTES[k]; if (!p) return ["un", "fatia", "lata"].includes(g.med) && q >= 1 ? [{ ing: k, texto: textoDaMedida(k, q * fator) }] : [];
    const pronto = q * fator * p[0]; if (!p[1]) return [{ ing: k, texto: `${Math.max(10, Math.round(pronto / 10) * 10)} g` }];
    const bruto = pronto / p[1], n = bruto >= 3 ? Math.round(bruto) : Math.max(0.5, Math.round(bruto * 2) / 2); return [{ ing: k, texto: `${n === 0.5 ? "meia" : String(n).replace(".", ",")} ${n > 1 ? p[3] : p[2]}` }];
  });
}

/** A porção média de cada um: criança come perto da metade do adulto. Prato de forma vai em pedaços: 2 do adulto, 1 da criança. */
export function porcoesMedias(r, adultos = 1, criancas = 0) {
  const kcal = nutre(r).kcal, meia = Math.round(kcal / 20) * 10, forma = emPedacos(r);
  const linhas = forma ? [] : noPrato(r, 1).map((x) => ({ ing: x.ing, adulto: x.texto, crianca: noPrato({ ing: { [x.ing]: r.ing[x.ing] } }, 0.5)[0]?.texto || "" })).filter((x) => x.crianca);
  return { kcal, meia, linhas, corte: forma ? Math.max(2, Math.round(adultos) * 2 + criancas) : 0 };
}

/* ---------- comer com mais gente, sem sair da dieta ---------- */
/** O que vai para a mesa numa forma só: a parte da pessoa é em pedaços. */
const DE_FORMA = /^(lasanha|quiche|empadao|banoffee|torta|pizza|escondidinho|fricasse|rocambole|bolo|pudim|pave)/;
export const emPedacos = (r) => r.livro ? r.forma : DE_FORMA.test(r.id);
/** Quanto da refeição cabe na dieta de hoje: a parte normal dessa refeição, sem passar do que ainda resta. Nunca menos de meia porção. */
export function porcaoNaDieta(r, { kcal, resta = kcal, ref = "", refeicoes = ["c", "a", "j"] }) {
  const n = nutre(r).kcal; if (!(kcal > 0) || !n) return 1;
  const refs = [...new Set([...refeicoes, ref])].filter((x) => PESO_REF[x]), soma = refs.reduce((t, x) => t + PESO_REF[x], 0), alvo = PESO_REF[ref] ? (kcal * PESO_REF[ref]) / Math.max(soma, 0.9) : n;
  return Math.min(1.7, Math.max(0.5, Math.round((Math.min(alvo, Math.max(0, resta)) / n) * 20) / 20));
}
/** "Corte em 8 e pegue 3": a menor divisão que chega perto da parte da pessoa. */
export function pedacos(minha, total) {
  if (!(total > minha)) return null; const f = minha / total, ini = Math.max(2, Math.ceil(total)); let m = null;
  for (let n = ini; n <= Math.max(12, ini * 3); n++) { const k = Math.max(1, Math.round(f * n)), e = Math.abs(k / n - f) / f; if (!m || e < m.e - 0.03) m = { n, k, e }; }
  return { n: m.n, k: m.k };
}

/* ---------- lembrete no calendário do celular ---------- */
export const HORAS_PADRAO = { c: "07:00", m: "10:00", a: "12:00", l: "16:00", j: "19:30", n: "21:30", s: "20:00" };
const horaValida = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h || "");
export const limpaHoras = (h) => Object.fromEntries(Object.entries(HORAS_PADRAO).map(([k, v]) => [k, horaValida(h?.[k]) ? h[k] : v]));
const icsTexto = (t) => String(t).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
const dobra = (l) => { const p = []; let r = l; while (new TextEncoder().encode(r).length > 73) { let n = 60; while (new TextEncoder().encode(r.slice(0, n)).length > 73) n--; if (/[\uD800-\uDBFF]/.test(r[n - 1])) n--; p.push(r.slice(0, n)); r = " " + r.slice(n); } return [...p, r].join("\r\n"); };
/** Um evento por prato, na hora de comer, com alarme na hora de começar a cozinhar. Hora do próprio celular (sem fuso). */
/** O que o servidor precisa para avisar a hora de cozinhar com o app fechado: só o que falta fazer, com nome, hora e tempo. */
export const avisosDeCozinhar = (slots, horas) => { const H = limpaHoras(horas); return slots.filter((s) => !s.feito).slice(0, 56).map((s) => ({ data: s.data, ref: s.ref, hora: H[s.ref], nome: receitaDe(s.id)?.nome || "", min: receitaDe(s.id)?.min || 0 })); };
export function agendaDasRefeicoes(slots, horas, carimbo = "20260101T000000Z", naVespera = () => false) {   // naVespera(r) = precisa começar um dia antes: ganha um alarme a mais
  const H = limpaHoras(horas), l = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Meus Gastos//Receitas//PT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const s of slots) {
    const r = receitaDe(s.id); if (!r || s.feito) continue; const d = s.data.replace(/-/g, "") + "T" + H[s.ref].replace(":", "") + "00";
    l.push("BEGIN:VEVENT", `UID:${s.data}-${s.ref}@meugastos.com.br`, `DTSTAMP:${carimbo}`, `DTSTART:${d}`, "DURATION:PT30M", `SUMMARY:${icsTexto(`${NOME_REF[s.ref]}: ${r.nome}`)}`, `DESCRIPTION:${icsTexto(`Leva ${r.min} minutos.\n${r.passos.map((p, i) => `${i + 1}. ${p}`).join("\n")}`)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTexto(`Hora de fazer: ${r.nome}`)}`, `TRIGGER:-PT${r.min + 10}M`, "END:VALARM", ...(naVespera(r) ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTexto(`Comece hoje, para amanhã: ${r.nome}`)}`, "TRIGGER:-P1D", "END:VALARM"] : []), "END:VEVENT");
  }
  return [...l, "END:VCALENDAR", ""].map(dobra).join("\r\n");
}
