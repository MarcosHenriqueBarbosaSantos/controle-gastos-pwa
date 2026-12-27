/* ---------- O desenho de cada coisa ----------
   Um desenho colorido por gasto: primeiro pelo que foi escrito ("gasolina", "troca de óleo"), depois pela categoria.
   São os desenhos do próprio celular (emoji): não baixam nada e funcionam sem internet. Contas puras (tests/v391-desenhos.test.mjs). */
import { iconeDaCategoria } from "./calc.js";

const limpa = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Cada desenho que a pessoa pode escolher para uma categoria (os nomes de ICONES_CATEGORIA). */
export const DESENHO_DO_ICONE = { carrinho: "🛒", talher: "🍽️", casa: "🏠", carro: "🚗", raio: "💡", cartao: "💳", capelo: "🎓", saude: "💊", tesoura: "💇", tv: "📺", musica: "🎵", camiseta: "👕",
  aviao: "✈️", livro: "📚", presente: "🎁", sacola: "🛍️", ferramenta: "🔧", bola: "⚽", cofre: "🐷", pontos: "📦" };
/* Vale a primeira regra que bater: as mais específicas vêm antes. Palavra inteira no começo (\b), para "gas" não pegar "gasto". */
const DO_GASTO = [
  // nomes que enganam: vêm antes das regras gerais
  ["🏥", /\b(posto de saude|ubs|upa|hospital|pronto socorro|santa casa)\b/], ["🧴", /\balcool (em )?gel\b/], ["🛒", /\bpao de acucar\b/], ["💳", /\b(mercado ?pago|mercadopago)\b/], ["📦", /\b(mercado ?livre|mercadolivre|shopee|amazon|shein|ali ?express|magalu|magazine luiza|americanas)\b/],
  ["🛵", /\buber ?eats\b/], ["🥤", /\b(coca|coca cola|refrigerante|guarana|pepsi|sucos?)\b/], ["💧", /\bagua (de coco|mineral|com gas)\b/], ["🎂", /\bsalao de festas?\b/], ["🚗", /\b(mensalidade|parcela|prestacao|financiamento|consorcio) (do|da|de) (carro|moto|veiculo)\b/],
  ["🛞", /\b(pneus?|calibragem|alinhamento|balanceamento|borrach)/], ["🛢️", /\b(troca de oleo|oleo do (carro|motor)|oleo motor)\b/], ["🧽", /\b(lavagem|lava rapido|lava jato|lavar o carro)\b/], ["🔋", /\bbateria\b/],
  ["⛽", /\b(gasolina|combustivel|etanol|alcool|abastec\w*|posto|gnv|diesel|shell|ipiranga)\b/], ["🅿️", /\b(estacionamento|zona azul)\b/], ["🛣️", /\b(pedagio|sem parar)\b/], ["📄", /\b(ipva|licenciamento|multa|detran)\b/], ["🛡️", /\b(seguros?|protecao veicular)\b/],
  ["🔧", /\b(oficina|mecanico|manutencao|conserto|revisao|freios?|pastilhas?|suspensao|embreagem|guincho)\b/], ["🏍️", /\b(moto|motocicleta)\b/], ["🚌", /\b(onibus|metro|bilhete unico|trem|cptm)\b/], ["🚕", /\b(uber|taxi|99 ?pop|corrida)\b/],
  ["🥩", /\b(carnes?|acougue|churrasco|bifes?|picanha)\b/], ["🍗", /\bfrango\b/], ["🍕", /\bpizza/], ["🍔", /\b(hamburg\w*|lanches?|mcdonald\w*|burger|bk)\b/], ["🥖", /\b(padaria|pao|paes)\b/], ["☕", /\b(cafe|cafeteria|starbucks)\b/], ["🍦", /\b(sorvetes?|acai)\b/], ["🍺", /\b(cerveja|bar|boteco|bebidas?)\b/],
  ["🛵", /\b(ifood|delivery|rappi|marmita\w*)\b/], ["🥬", /\b(feira|hortifruti|sacolao|verduras?)\b/], ["🍽️", /\b(almoco|jantar?|restaurante|refeicao|self service)\b/], ["🛒", /\b(mercado|supermercado|atacad\w*|assai|carrefour|compra do mes)\b/],
  ["💡", /\b(luz|energia|enel|cpfl|cemig|light)\b/], ["🚿", /\b(agua|sabesp|saneamento)\b/], ["🔥", /\b(gas|botijao|comgas)\b/], ["🌐", /\b(internet|wifi|banda larga|fibra)\b/], ["📱", /\b(celular|telefone|recarga|vivo|claro|tim)\b/], ["🔑", /\baluguel\b/], ["🏢", /\b(condominio|iptu)\b/], ["🏠", /\b(financiamento da casa|reforma|moradia)\b/],
  ["💊", /\b(farmacia|remedios?|drogaria|drogasil)\b/], ["🦷", /\b(dentista|dente|odonto\w*)\b/], ["🩺", /\b(medico|consulta|exames?|terapia|psicolog\w*|plano de saude|convenio)\b/], ["🏋️", /\b(academia|smart fit|smartfit|crossfit)\b/], ["💈", /\b(barbeiro|barbearia|barba)\b/], ["💇", /\b(cabelo|cabeleireir\w*|salao)\b/], ["💅", /\b(unhas?|manicure)\b/],
  ["🎬", /\b(cinema|netflix|prime video|disney|hbo|streaming)\b/], ["🎵", /\b(spotify|deezer|show|musica)\b/], ["🎮", /\b(jogos?|games?|playstation|xbox|steam)\b/], ["👟", /\b(tenis|sapatos?|calcados?)\b/], ["👕", /\b(roupas?|camisas?|calca)\b/], ["🐶", /\b(pet|cachorro|racao|veterinari\w*|gato)\b/], ["👶", /\b(fraldas?|bebe|creche)\b/],
  ["🎓", /\b(faculdade|escola|colegio|cursos?|mensalidade (da|do) (escola|faculdade|colegio|curso))\b/], ["📚", /\blivros?\b/], ["🎂", /\b(aniversario|festa)\b/], ["🎁", /\bpresentes?\b/], ["✈️", /\b(viagem|hotel|passagem|airbnb)\b/], ["⛪", /\b(dizimo|igreja|oferta da igreja)\b/], ["💻", /\b(computador|notebook)\b/], ["🏦", /\b(emprestimo|tarifa|juros|banco)\b/],
];
const DE_ENTRADA = { salario: "💼", adiantamento: "💵", "renda extra": "💰" };
/** O desenho de um gasto. A escolha da pessoa para a categoria vale mais que tudo. */
export function desenhoDoGasto(categoria, descricao = "", escolhidos = {}) {
  const cat = String(categoria ?? "").trim(), pai = cat.split("›")[0].trim();
  for (const k of [cat, pai]) if (DESENHO_DO_ICONE[escolhidos?.[k]]) return DESENHO_DO_ICONE[escolhidos[k]];
  if (/\b(aguas?|aguinhas?)\b/.test(limpa(descricao)) && !/casa|morad/.test(limpa(cat)) && !/\bconta\b/.test(limpa(descricao))) return "💧";   // água de beber não é a conta de água
  if (DE_ENTRADA[limpa(cat)]) return DE_ENTRADA[limpa(cat)];
  for (const t of [limpa(descricao), limpa(cat)]) { const r = t && DO_GASTO.find(([, re]) => re.test(t)); if (r) return r[0]; }
  return DESENHO_DO_ICONE[iconeDaCategoria(cat, {})] || "📦";
}

/* Comida: serve para a lista de mercado e para as receitas. */
const DA_COMIDA = [
  ["🦐", /\bcamar(ao|oes)\b/], ["🐟", /\bbacalhau\b/], ["🫑", /\bpiment(ao|oes)\b/], ["🧀", /\bparmesao\b/], ["🫙", /\bshoyu\b/], ["🥓", /\blombo\b/], ["🫘", /\bfeijao preto\b/],
  ["🥤", /\bwhey\b/],  ["🍞", /\bpao de forma\b/], ["🥥", /\b(leite de coco|coco)\b/], ["🥜", /\bamendoim\b/], ["🍠", /\bbatata doce\b/], ["🌱", /\b(soja|tofu)\b/], ["🍫", /\b(chocolate|cacau)\b/], ["🌽", /\bamido\b/], ["🧀", /\bpao de queijo\b/], ["🥛", /\b(creme de leite|leite condensado)\b/], ["🍌", /\bbanana/], ["🥚", /\b(ovos?|omelete)\b/], ["🧂", /\bsal\b/], ["🌽", /\b(milho|fuba|flocao|cuscuz|polenta)\b/], ["🍚", /\barroz\b/], ["🫘", /\b(feijao|feijoada|lentilha|grao de bico|tropeiro)\b/],
  ["🍝", /\b(macarrao|espaguete|lasanha|massa)\b/], ["🌭", /\b(linguica|calabresa|salsicha)\b/], ["🍗", /\b(frango|coxa|sobrecoxa|galinhada|canja|peito)\b/], ["🐟", /\b(peixe|sardinha|atum|tilapia|salmao)\b/], ["🥓", /\b(bacon|presunto|mortadela|bisteca|porco)\b/], ["🥩", /\b(carnes?|moida|acem|patinho|coxao|bifes?|costela|almondega|picadinho|estrogonofe)\b/],
  ["🧀", /\b(queijo|mucarela|mussarela|requeijao)\b/], ["🧈", /\b(manteiga|margarina)\b/], ["🥛", /\b(leite|iogurte)\b/], ["🥖", /\b(pao|paes)\b/], ["🥔", /\b(batatas?|mandioca|tapioca)\b/], ["🧅", /\bcebolas?\b/], ["🧄", /\balho\b/], ["🥫", /\b(molho|extrato|lata)\b/], ["🍅", /\btomates?\b/], ["🥕", /\bcenouras?\b/], ["🥒", /\b(abobrinhas?|pepinos?)\b/], ["🥬", /\b(alface|couve|repolho|verduras?)\b/],
  ["🥦", /\bbrocolis\b/], ["🍋", /\blimao|limoes\b/], ["🍎", /\bmacas?\b/], ["🍊", /\blaranjas?\b/], ["🍇", /\buvas?\b/], ["🥭", /\bmangas?\b/], ["🍉", /\bmelancia\b/], ["🫒", /\bazeite\b/], ["🛢️", /\boleo\b/], ["🧁", /\bfermento\b/], ["🌾", /\b(farinha|aveia|trigo)\b/], ["🍬", /\b(acucar|doce)\b/], ["☕", /\bcafe\b/], ["🍪", /\b(biscoitos?|bolachas?)\b/],
  ["🎂", /\bbolo\b/], ["🥤", /\b(refrigerante|suco|refri)\b/], ["🍺", /\bcerveja\b/], ["💧", /\bagua\b(?! sanitaria)/], ["🧻", /\b(papel higienico|papel toalha)\b/], ["🧼", /\b(sabao|sabonete|detergente|amaciante)\b/], ["🧴", /\b(shampoo|condicionador|desodorante|agua sanitaria|desinfetante)\b/], ["🪥", /\b(creme dental|pasta de dente|escova)\b/], ["👶", /\bfraldas?\b/], ["🐶", /\bracao\b/],
];
export function desenhoDaCompra(nome) { const t = limpa(nome); return DA_COMIDA.find(([, re]) => re.test(t))?.[0] || "🛒"; }
const DA_RECEITA = [["🌽", /cuscuz/], ["🥘", /paella|moqueca|bobo de|vaca atolada/], ["🍤", /camarao/], ["🍲", /feijoada/], ["🍜", /yakisoba/], ["🍖", /costela|lombo/], ["🐟", /bacalhoada/], ["🍗", /coxinha/], ["🥧", /quiche|empadao|banoffee/], ["🥖", /pao recheado/], ["🍫", /brigadeiro/], ["🍮", /pudim|mousse|creme de coco/], ["🍨", /sorvete/], ["🍰", /pave/], ["🍱", /marmita/], ["🥗", /salada de/], ["🥣", /iogurte com/], ["🥞", /panqueca|bolinho/], ["🥣", /mingau/], ["🥤", /vitamina/], ["🎂", /\bbolo\b/], ["🍔", /hamburguer/], ["🍕", /pizza/], ["🍝", /lasanha|nhoque/], ["🥩", /^bife a parmegiana|rocambole de carne/], ["🥪", /misto|sanduiche/], ["🥖", /^pao/], ["🍲", /sopa|caldo|canja|lentilha|feijao gordo/], ["🥧", /torta|escondidinho/], ["🍝", /^macarrao/], ["🍛", /estrogonofe|arroz de forno/], ["🍳", /arroz feijao ovo|com ovo|ovos? mexid|omelete|ovo frito|farofa|mexidao/], ["🫓", /tapioca/], ["🍗", /frango|galinhada/], ["🥩", /carne|almondega|picadinho|bisteca/], ["🍛", /baiao|tropeiro|carreteiro|estrogonofe|virado/]];
export function desenhoDaReceita(nome) { const t = limpa(nome); return DA_RECEITA.find(([, re]) => re.test(t))?.[0] || desenhoDaCompra(nome).replace("🛒", "🍽️"); }
