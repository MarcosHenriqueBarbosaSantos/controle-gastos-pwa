/* ---------- Trocas de exercício (dados e contas puras; testes em tests/v406-trocas.test.mjs) ----------
   MAIS    = exercícios que servem para TROCAR e para "Pôr um exercício". O montador usa os de js/treino.js, então nenhum treino pronto muda sozinho.
   AP      = o aparelho de cada exercício: é o que "Não tem na minha academia" guarda.
   TROCAS  = para cada exercício, os que fazem o mesmo trabalho, do mais parecido para o menos. */
const E = (id, nome, g, onde, eq, conta, dor, carga, des, como) => ({ id, nome, g, onde, eq, conta, dor: dor ? dor.split(" ") : [], carga, des, como });
/* ap = o aparelho exato, o mesmo nome em todos os exercícios que o usam: é o que "Não tem na minha academia" guarda.
   Vale para os 41 que já existem e para os novos. "corpo" e o que é de casa nunca podem ser marcados como faltando. */
const poe = (ap, ids) => ids.split(" ").map((id) => [id, ap]);
export const AP = Object.fromEntries([
  ...poe("leg press", "leg-press leg-press-um panturrilha-leg"), ...poe("hack", "hack"), ...poe("cadeira extensora", "extensora extensora-um"),
  ...poe("mesa flexora", "flexora"), ...poe("cadeira flexora", "flexora-sentada"), ...poe("flexora em pé", "flexora-pe"), ...poe("máquina de elevar o quadril", "quadril-maquina"),
  ...poe("máquina de supino", "supino-maquina"), ...poe("voador", "voador"), ...poe("máquina de ombro", "desenvolve-maquina"), ...poe("máquina de elevação lateral", "lateral-maquina"),
  ...poe("barra fixa com ajuda", "barra-ajuda"), ...poe("máquina de remada", "remada-maquina"), ...poe("banco Scott", "rosca-maquina"), ...poe("máquina de tríceps", "triceps-maquina"),
  ...poe("máquina de panturrilha", "panturrilha-sentado"), ...poe("máquina de abdominal", "abdominal-maquina"),
  ...poe("esteira ou bicicleta", "esteira"), ...poe("bicicleta com encosto", "bicicleta"), ...poe("elíptico", "eliptico"), ...poe("remo", "remo"),
  ...poe("barra guiada", "agacha-smith supino-smith"),
  ...poe("puxador alto", "puxada puxada-triangulo"), ...poe("remada no cabo", "remada-baixa"),
  ...poe("polia", "puxada-reta coice-polia peito-polia lateral-polia rosca-polia triceps-corda triceps-barra abdominal-polia"),
  ...poe("barra livre", "agacha-barra hip-thrust supino-barra stiff-barra remada-barra rosca-barra"), ...poe("barra fixa", "barra-fixa"),
  ...poe("halter", "agacha-halter afundo-halter stiff-halter ponte-halter supino-halter supino-chao supino-inclinado desenvolve lateral remada-halter rosca rosca-martelo triceps-testa triceps-coice panturrilha-halter"),
  ...poe("elástico", "lateral-elastico remada-elastico supino-elastico desenvolve-elastico puxada-elastico rosca-elastico triceps-elastico"),
  ...poe("mochila", "remada-mochila remada-mochila-um rosca-mochila rosca-mochila-lado agacha-mochila ponte-mochila desenvolve-mochila triceps-mochila panturrilha-mochila panturrilha-cadeira"),
  ...poe("garrafa ou sacola", "lateral-garrafa frente-garrafa rosca-garrafa rosca-sacola triceps-garrafa"),
  ...poe("corpo", "agacha-cadeira agachamento agacha-parede afundo passada-tras bulgaro degrau estica-joelho ponte ponte1 flexora-toalha coice-chao flexao-parede flexao-joelho flexao flexao-mesa flexao-descida pike anjo-parede super super-w puxa-toalha rosca-toalha triceps-banco triceps-parede flexao-fechada panturrilha panturrilha-um panturrilha-degrau prancha prancha-joelho prancha-lado inseto joelho-peito abdominal-curto toca-calcanhar marcha caminhada polichinelo-leve degrau-ritmo danca"),
]);
export const NUNCA_FALTA = new Set(["corpo", "mochila", "garrafa ou sacola", "elástico"]);
/** O que escrever embaixo do nome: o tipo e, se ajudar, o aparelho. */
export const tipoDoAp = (ap) => (ap === "corpo" ? "Peso do corpo" : ap[0].toUpperCase() + ap.slice(1));
export const MAIS = [
  /* pernas */
  E("hack", "Agachamento no hack", "agacha", "a", "", "r", "joelho", [0.5, 0.35], "leg", ["Costas coladas no encosto, desça devagar e suba sem travar o joelho."]),
  E("agacha-smith", "Agachamento na barra guiada", "agacha", "a", "", "r", "joelho", [0.35, 0.25], "agacha", ["Pés um pouco à frente da barra, desça com o peito aberto e gire a barra para travar no fim."]),
  E("leg-press-um", "Leg press com uma perna", "agacha", "a", "", "r", "", [0.35, 0.25], "leg", ["Metade do peso ou menos, quadril colado no banco, uma perna e depois a outra."]),
  E("agacha-mochila", "Agachamento com mochila", "agacha", "c", "", "r", "joelho", null, "agacha", ["Abrace a mochila no peito e desça com as costas retas."]),
  E("agacha-parede", "Sentar encostado na parede", "agacha", "ca", "", "s", "joelho", null, "agacha", ["Costas na parede, desça só até onde ficar confortável e segure respirando."]),
  E("passada-tras", "Passada para trás", "perna1", "ca", "", "r", "joelho", null, "afundo", ["Dê um passo para trás, desça reto e volte empurrando com o pé da frente."]),
  E("afundo-halter", "Passada com halteres", "perna1", "ca", "halter", "r", "joelho", [0.07, 0.05], "afundo", ["Um halter em cada mão, tronco reto, desça e suba no mesmo lugar."]),
  E("bulgaro", "Agachamento com o pé de trás apoiado", "perna1", "ca", "", "r", "joelho", null, "afundo", ["Apoie o pé de trás num banco ou cadeira firme e desça com o peso na perna da frente."]),
  E("extensora-um", "Cadeira extensora, uma perna por vez", "perna1", "a", "", "r", "joelho", [0.14, 0.1], "leg", ["Metade do peso, estique sem tranco e volte em 3 segundos."]),
  E("estica-joelho", "Esticar o joelho, sentado", "perna1", "ca", "", "r", "", null, "leg", ["Sente numa cadeira firme, estique uma perna, segure 2 segundos e desça devagar."]),
  /* glúteo e atrás da coxa */
  E("flexora-sentada", "Cadeira flexora", "posterior", "a", "", "r", "", [0.25, 0.18], "leg", ["Prenda bem a coxa, puxe o calcanhar para baixo e volte devagar."]),
  E("flexora-pe", "Flexão do joelho em pé, na máquina", "posterior", "a", "", "r", "", [0.08, 0.05], "ponte", ["Segure no apoio, leve o calcanhar para o glúteo sem mexer a coxa."]),
  E("flexora-toalha", "Puxar os calcanhares com toalha no chão", "posterior", "c", "", "r", "", null, "ponte", ["Deitado, quadril no alto, pés numa toalha em piso liso: estique as pernas e puxe de volta."]),
  E("stiff-barra", "Stiff com barra", "posterior", "a", "", "r", "coluna", [0.3, 0.22], "dobra", ["Barra perto da perna, quadril para trás e costas retas o tempo todo."]),
  E("quadril-maquina", "Elevação de quadril na máquina", "posterior", "a", "", "r", "", [0.4, 0.35], "ponte", ["Prenda o cinto no quadril, suba apertando o glúteo e desça devagar."]),
  E("coice-polia", "Coice na polia", "posterior", "a", "", "r", "", [0.08, 0.06], "dobra", ["Presilha no tornozelo, leve a perna para trás sem arquear as costas."]),
  E("coice-chao", "Coice no chão, de quatro apoios", "posterior", "ca", "", "r", "", null, "ponte", ["Mãos e joelhos no chão, suba um pé em direção ao teto com a barriga firme."]),
  E("ponte-halter", "Elevação de quadril com halter", "posterior", "ca", "halter", "r", "", [0.15, 0.12], "ponte", ["Deitado, halter apoiado no quadril: suba apertando o glúteo e segure 1 segundo."]),
  E("ponte-mochila", "Elevação de quadril com mochila", "posterior", "c", "", "r", "", null, "ponte", ["Mochila apoiada no quadril, suba e segure 1 segundo no alto."]),
  /* peito */
  E("flexao-mesa", "Flexão com as mãos no banco ou na mesa", "empurra", "ca", "", "r", "punho", null, "flexaoP", ["Use um apoio firme que não escorregue e desça o peito com o corpo reto."]),
  E("flexao-descida", "Flexão só na descida", "empurra", "ca", "", "r", "punho ombro", null, "flexao", ["Desça em 4 segundos com o corpo reto, apoie os joelhos e volte."]),
  E("supino-chao", "Supino com halteres no chão", "empurra", "ca", "halter", "r", "", [0.1, 0.06], "supino", ["Deitado no chão, desça até o braço encostar de leve e suba."]),
  E("supino-inclinado", "Supino inclinado com halteres", "empurra", "a", "halter", "r", "ombro", [0.1, 0.06], "supino", ["Banco um pouco levantado, desça os halteres na parte de cima do peito."]),
  E("supino-smith", "Supino na barra guiada", "empurra", "a", "", "r", "ombro", [0.3, 0.17], "supino", ["Barra no meio do peito e as travas de segurança na altura certa."]),
  E("voador", "Fechar os braços na máquina (voador)", "empurra", "a", "", "r", "ombro", [0.25, 0.14], "supino", ["Costas no encosto, feche os braços na frente do peito e volte devagar."]),
  E("peito-polia", "Fechar os braços na polia", "empurra", "a", "", "r", "ombro", [0.08, 0.05], "supino", ["Um pé à frente, junte as mãos na frente do peito com o cotovelo um pouco dobrado."]),
  E("supino-elastico", "Empurrar o elástico à frente", "empurra", "c", "elastico", "r", "", null, "flexaoP", ["Passe o elástico pelas costas e empurre à frente até quase esticar o braço."]),
  /* ombro */
  E("desenvolve-maquina", "Desenvolvimento na máquina", "ombro", "a", "", "r", "ombro", [0.2, 0.11], "ombro", ["Banco ajustado para a pega ficar na altura da orelha, suba sem travar o cotovelo."]),
  E("lateral-maquina", "Elevação lateral na máquina", "ombro", "a", "", "r", "ombro", [0.12, 0.07], "lateral", ["Cotovelos no apoio, suba até a altura do ombro e desça devagar."]),
  E("lateral-polia", "Elevação lateral na polia", "ombro", "a", "", "r", "ombro", [0.05, 0.03], "lateral", ["Polia embaixo, suba um braço de cada vez até a altura do ombro."]),
  E("desenvolve-mochila", "Empurrar a mochila para cima", "ombro", "c", "", "r", "ombro", null, "ombro", ["Segure a mochila na altura do peito e empurre para cima sem arquear as costas."]),
  E("desenvolve-elastico", "Desenvolvimento com elástico", "ombro", "c", "elastico", "r", "ombro", null, "ombro", ["Pise no elástico, mãos na altura da orelha, e empurre para cima."]),
  E("lateral-garrafa", "Elevação lateral com garrafas de água", "ombro", "c", "", "r", "ombro", null, "lateral", ["Uma garrafa cheia em cada mão, suba até a altura do ombro sem balançar."]),
  E("frente-garrafa", "Elevação à frente com garrafas de água", "ombro", "c", "", "r", "ombro", null, "lateral", ["Suba os braços à frente até a altura do ombro e desça em 3 segundos."]),
  E("anjo-parede", "Deslizar os braços na parede", "ombro", "ca", "", "r", "", null, "ombro", ["Costas na parede, deslize os braços para cima só até onde não incomoda."]),
  /* costas */
  E("puxada-triangulo", "Puxada com as mãos próximas", "puxa", "a", "", "r", "ombro", [0.4, 0.28], "puxada", ["Pegador em triângulo, puxe até a parte de cima do peito com o tronco firme."]),
  E("barra-ajuda", "Barra fixa com ajuda da máquina", "puxa", "a", "", "r", "ombro", null, "puxada", ["Joelhos na plataforma: nesta máquina, mais peso ajuda mais."]),
  E("puxada-reta", "Puxada com o braço reto, na polia", "puxa", "a", "", "r", "ombro", [0.15, 0.09], "puxada", ["Braços quase esticados, leve a barra até a coxa sem dobrar o cotovelo."]),
  E("remada-maquina", "Remada na máquina, peito apoiado", "puxa", "a", "", "r", "", [0.35, 0.24], "rema", ["Peito no apoio, puxe o cotovelo para trás e volte devagar."]),
  E("remada-barra", "Remada com barra", "puxa", "a", "", "r", "coluna", [0.3, 0.2], "rema", ["Tronco inclinado com as costas retas, puxe a barra até a barriga."]),
  E("puxada-elastico", "Puxada com elástico preso no alto", "puxa", "c", "elastico", "r", "ombro", null, "puxada", ["Prenda o elástico num ponto alto e firme, puxe até o peito e volte devagar."]),
  E("remada-mochila-um", "Remada com mochila, um braço por vez", "puxa", "c", "", "r", "", null, "rema", ["Apoie a outra mão numa cadeira firme e puxe a mochila até a cintura."]),
  E("super-w", "Costas no chão, braços em W", "puxa", "ca", "", "r", "coluna", null, "super", ["De barriga para baixo, puxe os cotovelos para trás e segure 2 segundos."]),
  E("puxa-toalha", "Puxar a toalha, de barriga para baixo", "puxa", "c", "", "r", "coluna", null, "super", ["Segure a toalha esticada à frente e puxe até o peito, com a testa perto do chão."]),
  /* braço, na frente */
  E("rosca-barra", "Rosca com barra", "braco", "a", "", "r", "punho", [0.18, 0.11], "rosca", ["Cotovelo colado no corpo, suba sem balançar."]),
  E("rosca-polia", "Rosca na polia", "braco", "a", "", "r", "punho", [0.18, 0.1], "rosca", ["Polia embaixo, cotovelo parado, suba e desça em 3 segundos."]),
  E("rosca-maquina", "Rosca com o braço apoiado (Scott)", "braco", "a", "", "r", "punho", [0.15, 0.09], "rosca", ["Braço inteiro no apoio, desça sem esticar com tranco."]),
  E("rosca-martelo", "Rosca com a palma para dentro", "braco", "ca", "halter", "r", "", [0.08, 0.05], "rosca", ["Segure o halter como um martelo e suba sem girar o punho."]),
  E("rosca-elastico", "Rosca com elástico", "braco", "c", "elastico", "r", "", null, "rosca", ["Pise no elástico, cotovelo colado no corpo, suba e segure 1 segundo."]),
  E("rosca-garrafa", "Rosca com garrafas de água", "braco", "c", "", "r", "", null, "rosca", ["Uma garrafa cheia em cada mão, palma para dentro, sem balançar."]),
  E("rosca-sacola", "Rosca com sacola, um braço por vez", "braco", "c", "", "r", "punho", null, "rosca", ["Ponha pouco peso na sacola, cotovelo parado, suba e desça devagar."]),
  E("rosca-mochila-lado", "Rosca com mochila, segurando pelos lados", "braco", "c", "", "r", "", null, "rosca", ["Segure a mochila pelos lados, palmas uma para a outra, e suba sem balançar."]),
  E("rosca-toalha", "Rosca com toalha e a força da perna", "braco", "c", "", "r", "", null, "rosca", ["Passe a toalha embaixo do pé e puxe enquanto a perna segura um pouco."]),
  /* braço, atrás */
  E("triceps-barra", "Tríceps na polia com barra", "braco", "a", "", "r", "punho", [0.2, 0.12], "rosca", ["Cotovelo colado no corpo, empurre para baixo até esticar."]),
  E("triceps-maquina", "Tríceps na máquina", "braco", "a", "", "r", "", [0.2, 0.12], "supino", ["Costas no encosto, empurre até quase esticar e volte devagar."]),
  E("triceps-testa", "Tríceps deitado com halteres", "braco", "ca", "halter", "r", "", [0.05, 0.03], "supino", ["Deitado, braços para cima, dobre só o cotovelo até perto da orelha."]),
  E("triceps-coice", "Tríceps para trás com halter", "braco", "ca", "halter", "r", "", [0.05, 0.03], "rema", ["Tronco inclinado e apoiado, estique o braço para trás sem mexer o ombro."]),
  E("triceps-mochila", "Tríceps com mochila atrás da cabeça", "braco", "c", "", "r", "ombro", null, "ombro", ["Mochila leve, segure atrás da cabeça e estique os braços para cima."]),
  E("triceps-elastico", "Tríceps com elástico", "braco", "c", "elastico", "r", "", null, "rosca", ["Prenda o elástico no alto, cotovelo colado no corpo, e empurre para baixo."]),
  E("triceps-parede", "Tríceps na parede", "braco", "ca", "", "r", "", null, "flexaoP", ["Mãos juntas na parede, dobre só os cotovelos e empurre de volta."]),
  E("triceps-garrafa", "Tríceps para trás com garrafa", "braco", "c", "", "r", "", null, "rema", ["Apoie uma mão na cadeira e estique o outro braço para trás com a garrafa."]),
  E("flexao-fechada", "Flexão com as mãos próximas", "braco", "ca", "", "r", "punho ombro", null, "flexao", ["Mãos na largura do ombro, cotovelo perto do corpo; joelho no chão se precisar."]),
  /* panturrilha */
  E("panturrilha-sentado", "Panturrilha sentado, na máquina", "panturrilha", "a", "", "r", "", [0.25, 0.18], "ponta", ["Apoio em cima da coxa, suba o calcanhar, segure 1 segundo e desça."]),
  E("panturrilha-leg", "Panturrilha no leg press", "panturrilha", "a", "", "r", "", [0.6, 0.45], "leg", ["Só a ponta do pé na plataforma e a trava de segurança no lugar; empurre com o pé."]),
  E("panturrilha-halter", "Ponta dos pés com halteres", "panturrilha", "ca", "halter", "r", "", [0.1, 0.07], "ponta", ["Um halter em cada mão, suba, segure 1 segundo e desça devagar."]),
  E("panturrilha-um", "Ponta do pé, uma perna por vez", "panturrilha", "ca", "", "r", "", null, "ponta", ["Apoie a mão na parede e suba num pé só; depois troque."]),
  E("panturrilha-degrau", "Ponta dos pés num degrau", "panturrilha", "ca", "", "r", "", null, "ponta", ["Meio pé no degrau, segure no apoio, desça o calcanhar e suba."]),
  E("panturrilha-mochila", "Ponta dos pés com mochila", "panturrilha", "c", "", "r", "", null, "ponta", ["Mochila nas costas, mão na parede, suba e desça devagar."]),
  E("panturrilha-cadeira", "Panturrilha sentado, em casa", "panturrilha", "c", "", "r", "", null, "ponta", ["Sentado, uma mochila em cima da coxa: suba e desça os calcanhares."]),
  /* barriga */
  E("prancha-lado", "Prancha de lado", "abdomen", "ca", "", "s", "ombro", null, "prancha", ["Antebraço no chão, corpo reto de lado; joelho no chão deixa mais leve."]),
  E("joelho-peito", "Trazer os joelhos ao peito, deitado", "abdomen", "ca", "", "r", "", null, "inseto", ["De costas, traga os joelhos até o peito e volte sem arquear as costas."]),
  E("abdominal-curto", "Abdominal curto", "abdomen", "ca", "", "r", "coluna", null, "inseto", ["Tire só os ombros do chão, sem puxar o pescoço."]),
  E("toca-calcanhar", "Tocar os calcanhares, deitado", "abdomen", "ca", "", "r", "", null, "inseto", ["Joelhos dobrados, leve a mão a um calcanhar e depois ao outro."]),
  E("abdominal-maquina", "Abdominal na máquina", "abdomen", "a", "", "r", "coluna", [0.25, 0.16], "inseto", ["Dobre o tronco devagar, com a força da barriga e não dos braços."]),
  E("abdominal-polia", "Segurar o cabo de lado", "abdomen", "a", "", "r", "", [0.08, 0.05], "lateral", ["De lado para a polia, estique os braços à frente e não deixe o corpo girar."]),
  /* fôlego */
  E("caminhada", "Caminhada", "folego", "ca", "", "m", "", null, "marcha", ["Passo firme, em que dá para falar mas não cantar."]),
  E("bicicleta", "Bicicleta com encosto", "folego", "a", "", "m", "", null, "marcha", ["Ajuste o banco para o joelho ficar um pouco dobrado no ponto mais longe."]),
  E("eliptico", "Elíptico", "folego", "a", "", "m", "", null, "marcha", ["Pés sempre apoiados, empurre e puxe com os braços junto."]),
  E("remo", "Remo na máquina", "folego", "a", "", "m", "coluna", null, "rema", ["Empurre com as pernas primeiro e só depois puxe com os braços."]),
  E("polichinelo-leve", "Polichinelo sem pulo", "folego", "ca", "", "m", "", null, "marcha", ["Abra uma perna de cada vez e suba os braços junto."]),
  E("degrau-ritmo", "Subir e descer o degrau, no ritmo", "folego", "c", "", "m", "joelho", null, "afundo", ["Degrau baixo e firme, pise com o pé inteiro e troque a perna que começa."]),
  E("danca", "Dançar", "folego", "c", "", "m", "", null, "marcha", ["Duas ou três músicas animadas, sem parar de se mexer."]),
].map((e) => ({ ...e, ap: AP[e.id] }));
/* Do mais parecido para o menos. A tela mostra os 6 primeiros que servem no lugar e no que a pessoa tem; os outros ficam em "Ver mais". */
const L = (t) => t.split(" ");
export const TROCAS = {
  "agacha-cadeira": L("agachamento agacha-parede agacha-halter agacha-mochila degrau passada-tras leg-press leg-press-um estica-joelho"),
  "agachamento": L("agacha-cadeira agacha-halter agacha-mochila agacha-parede passada-tras degrau leg-press bulgaro"),
  "agacha-halter": L("leg-press agachamento hack agacha-smith agacha-barra agacha-mochila agacha-cadeira afundo-halter leg-press-um degrau"),
  "leg-press": L("hack leg-press-um agacha-halter agacha-smith agacha-barra agacha-cadeira degrau estica-joelho agachamento"),
  "agacha-barra": L("agacha-smith hack leg-press agacha-halter leg-press-um bulgaro agacha-cadeira degrau estica-joelho"),
  "afundo": L("passada-tras afundo-halter bulgaro degrau leg-press-um agachamento agacha-parede estica-joelho"),
  "degrau": L("agacha-cadeira passada-tras afundo estica-joelho leg-press-um bulgaro agacha-parede leg-press"),
  "extensora": L("extensora-um leg-press estica-joelho leg-press-um agacha-parede hack degrau afundo agacha-cadeira"),
  "ponte": L("ponte-mochila ponte1 ponte-halter coice-chao flexora-toalha quadril-maquina stiff-halter"),
  "ponte1": L("ponte ponte-mochila coice-chao flexora-toalha ponte-halter quadril-maquina stiff-halter"),
  "stiff-halter": L("stiff-barra flexora flexora-sentada ponte-halter hip-thrust ponte1 flexora-toalha ponte-mochila coice-polia coice-chao"),
  "flexora": L("flexora-sentada flexora-pe stiff-halter stiff-barra quadril-maquina ponte-halter coice-polia"),
  "hip-thrust": L("quadril-maquina ponte-halter coice-polia ponte1 stiff-halter stiff-barra coice-chao flexora-sentada"),
  "flexao-parede": L("flexao-mesa flexao-joelho supino-elastico supino-chao flexao-descida supino-maquina flexao"),
  "flexao-joelho": L("flexao-mesa flexao-parede flexao-descida supino-chao flexao supino-elastico supino-maquina"),
  "flexao": L("flexao-descida flexao-mesa flexao-joelho supino-chao supino-halter supino-elastico supino-maquina flexao-parede"),
  "supino-halter": L("supino-chao supino-maquina supino-barra supino-smith supino-inclinado flexao flexao-mesa flexao-joelho flexao-parede voador peito-polia"),
  "supino-maquina": L("supino-halter supino-barra supino-smith supino-chao voador peito-polia flexao-mesa flexao-joelho flexao-parede"),
  "supino-barra": L("supino-smith supino-halter supino-maquina supino-chao supino-inclinado voador peito-polia flexao-mesa flexao-parede"),
  "desenvolve": L("desenvolve-maquina lateral desenvolve-elastico desenvolve-mochila lateral-maquina lateral-polia lateral-garrafa pike anjo-parede"),
  "lateral": L("lateral-polia lateral-maquina lateral-elastico lateral-garrafa desenvolve desenvolve-maquina frente-garrafa desenvolve-mochila anjo-parede"),
  "lateral-elastico": L("lateral lateral-garrafa desenvolve-elastico frente-garrafa desenvolve-mochila lateral-polia anjo-parede"),
  "pike": L("desenvolve-mochila desenvolve desenvolve-elastico desenvolve-maquina lateral-garrafa frente-garrafa anjo-parede"),
  "remada-mochila": L("remada-mochila-um remada-elastico remada-halter super-w puxa-toalha super remada-maquina"),
  "super": L("super-w puxa-toalha remada-mochila-um remada-elastico remada-mochila remada-halter remada-maquina"),
  "remada-elastico": L("remada-mochila-um remada-halter puxada-elastico remada-mochila super-w remada-baixa puxa-toalha"),
  "remada-halter": L("remada-maquina remada-baixa remada-barra remada-mochila-um remada-elastico puxada remada-mochila super-w puxa-toalha"),
  "puxada": L("puxada-triangulo barra-ajuda barra-fixa puxada-reta remada-baixa remada-maquina remada-halter puxada-elastico"),
  "remada-baixa": L("remada-maquina remada-halter remada-barra puxada puxada-triangulo super-w remada-elastico"),
  "barra-fixa": L("barra-ajuda puxada puxada-triangulo puxada-elastico puxada-reta remada-halter remada-mochila-um remada-mochila super-w puxa-toalha remada-maquina"),
  "rosca": L("rosca-martelo rosca-barra rosca-polia rosca-maquina rosca-elastico rosca-mochila rosca-garrafa rosca-sacola rosca-toalha"),
  "rosca-mochila": L("rosca-mochila-lado rosca-garrafa rosca-sacola rosca-toalha rosca-elastico rosca rosca-martelo rosca-polia"),
  "triceps-corda": L("triceps-barra triceps-maquina triceps-testa triceps-coice triceps-parede flexao-fechada"),
  "triceps-banco": L("triceps-mochila triceps-garrafa triceps-parede triceps-elastico triceps-testa triceps-coice flexao-fechada triceps-corda"),
  "panturrilha": L("panturrilha-um panturrilha-degrau panturrilha-halter panturrilha-sentado panturrilha-leg panturrilha-mochila panturrilha-cadeira"),
  "prancha": L("prancha-joelho prancha-lado inseto joelho-peito abdominal-polia toca-calcanhar abdominal-maquina abdominal-curto"),
  "inseto": L("joelho-peito prancha-joelho toca-calcanhar prancha abdominal-polia abdominal-maquina abdominal-curto prancha-lado"),
  "prancha-joelho": L("inseto prancha joelho-peito toca-calcanhar prancha-lado abdominal-curto abdominal-polia"),
  "marcha": L("polichinelo-leve caminhada danca degrau-ritmo esteira bicicleta"),
  "esteira": L("bicicleta eliptico caminhada polichinelo-leve remo"),
};
/* Quem entrou por uma troca também precisa ter volta: herda a lista dos que o indicam. */
const familia = (id) => TROCAS[id] || (() => { const onde = (k) => TROCAS[k].indexOf(id), pais = Object.keys(TROCAS).filter((k) => onde(k) >= 0).sort((a, b) => onde(a) - onde(b)); return [...pais, ...pais.flatMap((k) => TROCAS[k])]; })();
/** { serve, forca }: o que dá para fazer com o que a pessoa tem, e o que usa a parte que ela disse que dói (mostrar separado, nunca esconder).
    `acha` = exercicio(id); `tem` = Set dos que já estão no dia. */
export function trocasDe(id, p, acha, tem = new Set()) {
  const falta = p.semAp || [], casa = p.local !== "academia", l = [...new Set(familia(id))].filter((x) => x !== id && !tem.has(x)).map(acha).filter((e) => e && (p.local !== "academia" || !falta.includes(AP[e.id])))
    .filter((e) => (casa ? e.onde.includes("c") && e.eq.split(" ").filter(Boolean).every((x) => p.equipos.includes(x)) : !/mochila|garrafa|sacola|toalha/.test(e.id)));
  const doi = (e) => e.dor.some((d) => p.dores.includes(d));
  return { serve: l.filter((e) => !doi(e)), forca: l.filter(doi) };
}
/** Os aparelhos que a pessoa pode dizer que a academia dela não tem. */
export const APARELHOS = [...new Set(Object.values(AP))].filter((x) => !NUNCA_FALTA.has(x));
