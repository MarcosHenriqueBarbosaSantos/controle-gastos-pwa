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
};
/** O que quase toda cozinha tem e não entra na conta. */
export const TEMPEROS = "sal, pimenta, vinagre e água";
export const REFEICOES = { c: "Café da manhã", a: "Almoço", j: "Jantar" };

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
  R("batata-ovo", "Batata dourada com ovo", "j", 30, "", "batata:250 ovo:2 oleo:15 alho:3 cebola:25", ["Cozinhe a batata em cubos por 8 minutos e escorra.", "Doure no óleo com cebola e alho.", "Quebre os ovos por cima e tampe até firmar."]),
];
const POR_ID = new Map(RECEITAS.map((r) => [r.id, r]));
export const receitaDe = (id) => POR_ID.get(id) || null;

/** O que a pessoa não quer ou não pode comer. Cada marca olha os ingredientes da receita. */
export const EVITAR = [["boi", "Carne de boi"], ["porco", "Carne de porco"], ["frango", "Frango"], ["peixe", "Peixe"], ["ovo", "Ovo"], ["leite", "Leite e queijo"], ["gluten", "Trigo e glúten"]];
export const PANELAS = [["forno", "Forno"], ["pressao", "Panela de pressão"]];
const marcasDe = (r) => new Set(Object.keys(r.ing).flatMap((k) => INGREDIENTES[k].tem));
export function receitasQueServem({ ref = "", evitar = [], panelas = ["forno", "pressao"], tempo = 0 } = {}) {
  return RECEITAS.filter((r) => (!tempo || r.min <= tempo) && (!ref || r.ref.includes(ref)) && (!r.usa || panelas.includes(r.usa)) && !evitar.some((e) => marcasDe(r).has(e)));
}

/* ---------- da receita para a compra ---------- */
const PASSO = { kg: 0.5, "": 1 };
/** Quanto comprar para ter `precisa` (na medida da receita): embalagem inteira, ou de meio em meio quilo. */
export function quantoComprar(ingId, precisa) {
  const g = INGREDIENTES[ingId], passo = PASSO[g.un] || 1;
  return qtdValida(Math.max(passo, Math.ceil(precisa / g.vem / passo - 0.02) * passo), g.un);
}
/** Soma o que as receitas pedem, sem repetir ingrediente. `casa` = o que já tem em casa e fica fora. */
export function precisaDe(ids, pessoas = 1, casa = []) {
  const t = {}, fora = new Set(casa), p = Math.max(0.5, Number(pessoas) || 1);
  for (const id of ids) { const r = POR_ID.get(id); if (!r) continue; for (const [k, q] of Object.entries(r.ing)) if (!fora.has(k)) t[k] = (t[k] || 0) + q * p; }
  return t;
}
/** Os itens da compra, prontos para a lista de mercado: `ref` é o preço de referência, usado só quando a pessoa ainda não tem o dela. */
export const itensDaCompra = (ids, pessoas = 1, casa = []) => Object.entries(precisaDe(ids, pessoas, casa)).map(([k, q]) => { const g = INGREDIENTES[k]; return { ing: k, nome: g.nome, curto: g.curto, un: g.un, qtd: quantoComprar(k, q), ref: g.preco }; });
/** O preço (em reais) de cada ingrediente neste mercado: o da pessoa, se houver, ou a referência. */
export const precosDosIngredientes = (mercadoId = "", base = null) => Object.fromEntries(Object.entries(INGREDIENTES).map(([k, g]) => [k, precoEfetivo({ nome: g.nome, un: g.un, ref: g.preco }, mercadoId, base).valor]));
const PRECOS_REF = Object.fromEntries(Object.entries(INGREDIENTES).map(([k, g]) => [k, g.preco]));
const centavosDaCompra = (ids, pessoas, casa, precos) => Object.entries(precisaDe(ids, pessoas, casa)).reduce((s, [k, q]) => s + centavosDaLinha(precos[k], quantoComprar(k, q), INGREDIENTES[k].un), 0);
/** Quanto a compra dá no caixa, em reais. */
export const custoDaCompra = (ids, { pessoas = 1, casa = [], precos = PRECOS_REF } = {}) => reais(centavosDaCompra(ids, pessoas, casa, precos));
/** Quanto a receita gasta por pessoa, só da parte usada (para comparar receitas; não é o que se paga no caixa). */
export const custoPorPessoa = (r, precos = PRECOS_REF) => reais(Math.round(Object.entries(r.ing).reduce((s, [k, q]) => s + (centavos(precos[k]) * q) / INGREDIENTES[k].vem, 0)));

/* ---------- montar a semana ---------- */
const sorteio = (semente) => { let a = (Number(semente) || 1) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Contas rápidas da compra: `t` é o total de cada ingrediente; `muda` diz quanto o caixa muda ao trocar um prato, olhando só os ingredientes dos dois. Em centavos. */
function contador(receitas, pessoas, casa, precos) {
  const fora = new Set(casa), p = Math.max(0.5, Number(pessoas) || 1), ings = Object.keys(INGREDIENTES), pos = new Map(ings.map((k, i) => [k, i]));
  const vet = new Map(receitas.map((r) => [r.id, Object.entries(r.ing).filter(([k]) => !fora.has(k)).map(([k, q]) => [pos.get(k), q * p])]));
  const paga = (i, q) => (q > 1e-9 ? centavosDaLinha(precos[ings[i]], quantoComprar(ings[i], q), INGREDIENTES[ings[i]].un) : 0);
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
  const refs = [...new Set(vagas.map((v) => v.ref))];
  let combos = [{}]; for (const r of refs) combos = combos.flatMap((b) => opcoes[r].map((o) => ({ ...b, [r]: o.id }))).map((b) => ({ b, c: k.total(k.soma(vagas.filter((v) => b[v.ref]).map((v) => b[v.ref]))) })).sort((x, y) => x.c - y.c).slice(0, 40).map((x) => x.b);
  let melhor = null;
  for (const b of combos.slice(0, 12)) {
    const ids = vagas.map((v) => b[v.ref]), t = k.soma(ids); let c = k.total(t);
    for (let volta = 0; volta < 60; volta++) {
      let ganho = 0, troca = null;
      for (let i = 0; i < ids.length; i++) for (const o of opcoes[vagas[i].ref]) { if (o.id === ids[i]) continue; const d = -k.muda(t, ids[i], o.id); if (d > ganho) { ganho = d; troca = [i, o.id]; } }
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
export function montaSemana({ orcamento = 0, pessoas = 1, dias = 7, refeicoes = ["a", "j"], evitar = [], panelas, tempo = 0, casa = [], precos = PRECOS_REF, semente = 1 } = {}) {
  const rnd = sorteio(semente), refs = ["c", "a", "j"].filter((x) => refeicoes.includes(x)), limite = centavos(orcamento);
  const opcoes = Object.fromEntries(refs.map((r) => [r, receitasQueServem({ ref: r, evitar, panelas, tempo })])), falta = refs.filter((r) => !opcoes[r].length);
  const vagas = []; for (let d = 0; d < dias; d++) for (const r of refs) if (opcoes[r].length) vagas.push({ dia: d, ref: r });
  if (!vagas.length) return { slots: [], total: 0, cabe: false, falta, minimo: 0 };
  const k = contador([...new Set(refs.flatMap((r) => opcoes[r]))], pessoas, casa, precos);
  const fecha = (ids, total, cabe) => ({ slots: vagas.map((v, i) => ({ ...v, id: ids[i] })), total: reais(total), cabe, falta });
  const vizinha = (ids, id, i) => vagas.some((v, j) => j !== i && ids[j] === id && Math.abs(v.dia - vagas[i].dia) <= 1);
  // 1) variado e trocando o que mais economiza
  for (let tent = 0; tent < (limite > 0 ? 3 : 0); tent++) {
    const ids = [], usos = new Map(), pode = (id, i) => (usos.get(id) || 0) < 2 && !vizinha(ids, id, i);
    vagas.forEach((v, i) => {
      const l = opcoes[v.ref], novas = l.filter((r) => !usos.get(r.id)), boas = novas.length ? novas : l.filter((r) => pode(r.id, i)), de = boas.length ? boas : l;
      const id = de[Math.floor(rnd() * de.length)].id; ids[i] = id; usos.set(id, (usos.get(id) || 0) + 1);
    });
    const t = k.soma(ids); let total = k.total(t);
    for (let volta = 0; volta < 40 && total > limite; volta++) {
      let ganho = 0, troca = null;
      for (let i = 0; i < ids.length; i++) for (const r of opcoes[vagas[i].ref]) {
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
    for (const r of opcoes[vagas[i].ref]) { if (r.id === ids[i]) continue; const u = usos(r.id), viz = vizinha(ids, r.id, i) ? 1 : 0; if (u + 1 >= usos(ids[i])) continue; const c = total + k.muda(t, ids[i], r.id); if (c > teto) continue; const nota = u * 1e6 + viz * 1e5 + c; if (!melhor || nota < melhor.nota) melhor = { nota, id: r.id, c }; }
    if (melhor) { k.troca(t, ids[i], melhor.id); ids[i] = melhor.id; total = melhor.c; }
  }
  return { ...fecha(ids, total, cabe), minimo: reais(minimo) };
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
export function trocasPara(slots, indice, { orcamento = 0, pessoas = 1, casa = [], evitar = [], panelas, tempo = 0, precos = PRECOS_REF } = {}) {
  const s = slots[indice]; if (!s) return [];
  const usadas = new Set(slots.map((x) => x.id)), ids = slots.map((x) => x.id);
  return receitasQueServem({ ref: s.ref, evitar, panelas, tempo }).filter((r) => r.id !== s.id).map((r) => {
    const n = [...ids]; n[indice] = r.id; const total = custoDaCompra(n, { pessoas, casa, precos });
    return { id: r.id, total, cabe: total <= orcamento, repete: usadas.has(r.id) };
  }).sort((a, b) => Number(b.cabe) - Number(a.cabe) || Number(a.repete) - Number(b.repete) || a.total - b.total);
}

/* ---------- "o que dá para fazer com o que eu tenho" ---------- */
/** Óleo, alho, cebola, açúcar, margarina e fermento não travam a receita: contam como faltando só para avisar. */
const APOIO = new Set(["oleo", "alho", "cebola", "acucar", "margarina", "fermento"]);
export const ehApoio = (k) => APOIO.has(k);
/** Receitas com o que a pessoa tem: `prontas` (não falta nada de principal) e `quase` (falta um ingrediente só), contadas por refeição. */
export function receitasComOQueTenho(tenho, { evitar = [], panelas } = {}) {
  const t = new Set(tenho), prontas = [], quase = [];
  if (t.size) for (const r of receitasQueServem({ evitar, panelas })) {
    const faltam = Object.keys(r.ing).filter((k) => !t.has(k)), principais = faltam.filter((k) => !APOIO.has(k)), usa = Object.keys(r.ing).some((k) => t.has(k) && !APOIO.has(k));
    if (!usa) continue;
    if (!principais.length) prontas.push({ r, faltam }); else if (principais.length === 1) quase.push({ r, faltam });
  }
  const conta = (l) => Object.fromEntries(["c", "a", "j"].map((x) => [x, l.filter((y) => y.r.ref.includes(x)).length]));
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
export function compraDetalhada(ids, { pessoas = 1, casa = [], precos = PRECOS_REF } = {}) {
  const emCasa = new Set(casa);
  const itens = Object.entries(precisaDe(ids, pessoas)).map(([k, q]) => {
    const g = INGREDIENTES[k], qtd = quantoComprar(k, q), vem = qtd * g.vem, usa = Math.min(vem, redonda(k, q)), c = centavosDaLinha(precos[k], qtd, g.un), parte = Math.min(1, q / vem);
    return { ing: k, nome: g.nome, un: g.un, qtd, ref: g.preco, preco: precos[k], centavos: c, vem, usa, sobra: vem - usa, parte, usado: Math.round(c * parte), pratos: ids.filter((id) => POR_ID.get(id)?.ing[k]).length, tem: emCasa.has(k) };
  }).sort((a, b) => b.centavos - a.centavos || a.nome.localeCompare(b.nome, "pt-BR"));
  const compra = itens.filter((x) => !x.tem), soma = (f) => compra.reduce((t, x) => t + x[f], 0), total = soma("centavos"), usado = soma("usado");
  return { itens, compra, total: reais(total), usado: reais(usado), sobra: reais(total - usado) };
}
/** "Usa 250 g em 2 pratos · sobra 750 g" */
export function fraseDoUso(x) {
  const onde = `em ${x.pratos} ${x.pratos === 1 ? "prato" : "pratos"}`;
  return x.sobra < x.vem * 0.03 ? `Usa tudo, ${onde}` : `Usa ${textoDaMedida(x.ing, x.usa)} ${onde} · sobra ${textoDaMedida(x.ing, x.sobra)}`;
}
/** O que muda quando a compra muda: serve para saber se a que está na lista ainda é esta. */
export const marcaDaCompra = (itens) => itens.map((x) => `${x.ing}${x.qtd}`).sort().join(" ");
/** Os ingredientes que já têm um preço da própria pessoa neste mercado (o resto usa a média). */
export const precosDaPessoa = (mercadoId = "", base = null) => new Set(Object.entries(INGREDIENTES).filter(([, g]) => { const p = precoEfetivo({ nome: g.nome, un: g.un, ref: g.preco }, mercadoId, base); return p.valor > 0 && !p.referencia; }).map(([k]) => k));
export const chaveDoIngrediente = (nome) => { const n = normalizaNome(nome); return Object.keys(INGREDIENTES).find((k) => normalizaNome(INGREDIENTES[k].nome) === n) || ""; };
/** Os preços que a pessoa digitou na própria lista (mesmo item e mesma medida): a conferência usa o mesmo número que a lista mostra. */
export function precosDigitados(itens) {
  const o = {}; for (const x of itens || []) { const k = Number(x.preco) > 0 ? chaveDoIngrediente(x.nome) : ""; if (k && (x.un || "") === INGREDIENTES[k].un) o[k] = Number(x.preco); } return o;
}
/** Um prato a mais quando a compra da semana já está na lista: soma o que os dois pedem e devolve só os ingredientes do prato (o que sobra da semana é aproveitado). */
export function compraDoPratoAMais(idsDaSemana, ids, pessoas = 1, casa = []) {
  const dele = new Set(Object.keys(precisaDe(ids, pessoas, casa))); return itensDaCompra([...idsDaSemana, ...ids], pessoas, casa).filter((x) => dele.has(x.ing));
}
