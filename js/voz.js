// Lançar por voz: transforma a frase falada em um lançamento para conferir.
// "gastei 32 no mercado no débito" → { valor: 32, descricao: "Mercado", forma: "Débito", tipo: "Despesa", data: hoje }
// Funções puras (sem tela), testadas em tests/voz.test.mjs. O reconhecimento da fala é do próprio navegador (app.js).

import { guessCat } from "./excel.js";

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const diasAntes = (hoje, n) => { const d = new Date(hoje + "T12:00:00"); d.setDate(d.getDate() - n); return iso(d); };

/* ---------- números falados por extenso ("trinta e dois", "mil e duzentos") ---------- */
const UNID = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13,
  quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
const DEZ = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const CEM = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500,
  seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
const valorDaPalavra = (p) => UNID[p] ?? DEZ[p] ?? CEM[p];
const ehNumeroPorExtenso = (p) => valorDaPalavra(p) !== undefined || p === "mil";

/**
 * Troca números por extenso por algarismos: "trinta e dois reais" → "32 reais", "dois mil e quinhentos" → "2500".
 * "um"/"uma" só vira 1 quando faz parte de um número ("um mil", "vinte e um"), para "um tênis" continuar sendo "um tênis".
 */
export function extensoParaNumero(texto) {
  const t = texto.split(/\s+/), out = [];
  for (let i = 0; i < t.length; i++) {
    const p = semAcento(t[i]);
    // "2 mil", "1,5 mil": algarismo seguido de "mil"
    if (p === "mil" && out.length && /^\d+(?:[,.]\d+)?$/.test(out[out.length - 1])) { out[out.length - 1] = String(Math.round(Number(out[out.length - 1].replace(",", ".")) * 1000)); continue; }
    const comeca = ehNumeroPorExtenso(p) && !((p === "um" || p === "uma") && !/^(mil|real|reais|e)$/.test(semAcento(t[i + 1] || "")));
    if (!comeca) { out.push(t[i]); continue; }
    let total = 0, grupo = 0, j = i, ultimoNum = i, ultimo = Infinity;
    while (j < t.length) {
      const q = semAcento(t[j]);
      if (q === "mil") { total += (grupo || 1) * 1000; grupo = 0; ultimoNum = j; ultimo = 1000; j++; continue; }
      const v = valorDaPalavra(q);
      if (v !== undefined) { grupo += v; ultimoNum = j; ultimo = v; j++; continue; }
      // "e" liga partes do mesmo número só quando a parte seguinte é menor: "cento e vinte e cinco" é um número,
      // mas "trinta e dois e cinquenta" são dois (32 reais e 50 centavos) — depois do "dois" não cabe mais nada.
      if (q === "e" && j + 1 < t.length) {
        const nq = semAcento(t[j + 1]), nv = nq === "mil" ? 1000 : valorDaPalavra(nq);
        const cabe = ultimo >= 1000 ? nv < 1000 : ultimo >= 100 ? nv < 100 : ultimo >= 20 ? nv < 10 : false;
        if (nv !== undefined && cabe) { j++; continue; }
      }
      break;
    }
    out.push(String(total + grupo));
    i = ultimoNum;
  }
  return out.join(" ");
}

/* ---------- o que cada palavra quer dizer ---------- */
const FORMAS_FALA = [
  [/\b(no |na |pelo |pela |com |em )?(cartao de debito|debito)\b/, "Débito"],
  [/\b(no |na |pelo |pela |com |em )?(cartao de credito|credito|cartao)\b/, "Cartão de crédito"],
  [/\b(no |na |pelo |pela |com |em |via )?pix\b/, "Pix"],
  [/\b(no |na |em |com )?(dinheiro|especie)\b/, "Dinheiro"],
  [/\b(no |na |pelo |por |com |em )?boleto\b/, "Boleto"],
];
const ENTRADA = /\b(recebi|ganhei|entrou|entraram|caiu|cairam|me pagou|me pagaram|pagaram|salario caiu)\b/;
const GUARDAR = /\b(guardei|poupei|investi|reservei|separei)\b/;
const RETIRAR = /\b(retirei|tirei|resgatei|saquei)\b/;
const LISTA_VERBOS = "gastei|gasto|faturei|rodei|lucrei|rendeu|paguei|comprei|troquei|consertei|arrumei|contratei|assinei|renovei|comi|tomei|bebi|peguei|pedi|abasteci|coloquei|botei|dei|fiz|foi|foram|recebi|ganhei|entrou|caiu|guardei|poupei|investi|reservei|separei|retirei|tirei|resgatei|lancar|lanca|anota|anotar";
const VERBOS = new RegExp(`^(?:${LISTA_VERBOS})\\b\\s*`);
/** Conversa antes do gasto: "deu vontade de beber uma água", "parei pra tomar um café", "acabei de pagar a luz". Só o que vem depois é o gasto. */
const ENROLA = /^(?:(?:oi|ola|olha|opa|entao|ai|e|eu|bom|ok|ah|hoje eu)\s+)+/;
/** "Parei no posto e coloquei 100 de gasolina": o começo só conta onde a pessoa estava. */
const CONTEXTO = new RegExp(`^(?:parei|fui|cheguei|passei|entrei|sai|estava|tava)\\b[^\\d]*? e (?=(?:${LISTA_VERBOS})\\b)`);
const COMECO = /^(?:(?:hoje|agora|acabei|parei|fui|vou|quero|queria|preciso|estou|to|tava|estava|me|deu|bateu|senti|uma?|vontade|sede|fome|de|pra|para|a|ali|la|so)\s+)*(?:beber|bebendo|tomar|tomando|comer|comendo|comprar|comprando|pegar|pegando|gastar|gastando|pagar|pagando|pedir|pedindo|anotar|lancar|colocar)\b\s*/;
/** Verbos que já dizem o nome do gasto: "almocei 25 reais" é um Almoço de R$ 25. */
const VERBO_NOME = { almocei: "almoço", jantei: "jantar", lanchei: "lanche", estacionei: "estacionamento" };
const RUIDO = /^(eu|tenho|tinha|tive|meu|minha|meus|minhas|nosso|nossa|vou|vamos|quero|parcelar|parcelei|parcelo|dividir|passei|passar)$/;
const NAO_NOME_CARTAO = /^(credito|debito|de|do|da|dos|das|em|no|na|ontem|hoje|anteontem|para|pra|por|pelo|pela|com|que|e|ou|mas|vou|vamos|parcelado|vezes|reais|real|todo|todos|esse|este)$/;
const PONTAS = /^(e|ai|ali|la|de|do|da|dos|das|no|na|nos|nas|num|numa|em|com|pro|pra|para|por|pelo|pela|o|a|os|as|um|uma|uns|umas|foi|deu|custou|reais|real|hoje|agora)$/;

/* ---------- cada número com o seu papel ----------
   Nem todo número falado é o preço. "Água de 1,5 litro por 4 reais" tem a medida; "duas águas" tem a quantidade; "na 99" é o nome do app.
   E quase ninguém diz "centavos": "quatro e cinquenta" é R$ 4,50. Esta etapa resolve isso antes, e o resto do código só encontra o preço. */
const MOEDA = /^(reais|real|contos?|pilas?)$/;
const MEDIDA = /^(l|lt|lts|litros?|ml|kg|kgs|kilos?|quilos?|g|gr|gramas?|unidades?|duzias?|h|hrs?|horas?|min|minutos?|mes|meses|dias|semanas?|km|kms|quilometros?|metros?|pessoas|anos?)$/;
const MEDIDA_JUNTA = /^\d+(?:[.,]\d+)?(?:l|lt|lts|ml|kg|kgs|g|gr|h|hrs?|min|km)$/;
const APP_CORRIDA = /\b(uber|app99|indrive|indriver|cabify|ifood|rappi|lalamove|loggi)\b/;
/** "Fiz 280 na uber", "rodei na 99 e fiz 150": ganho. "Fiz uma corrida de uber 25", "fiz um pedido no ifood": gasto. Só vale com o valor logo depois do verbo. */
const GANHO_NO_APP = /^(?:(?:faturei|lucrei|rendeu)\b|(?:fiz|tirei|rodei) (?:(?:uns|umas|quase|mais de) )?\d|(?:rodei|trabalhei)\b.* (?:fiz|tirei) \d)/;
const NAO_E_GANHO = /\b(pedidos?|compras?|gastei|paguei|gasto|reserva|corrida de|viagem de|pra|para)\b/;
const SEPARA = /^([,;]|e|mais|depois)$/;
/** Palavras que não são o nome de um gasto (verbos, ligação, forma de pagamento, data). O que sobra é nome. */
const SOLTA = new RegExp(`^(?:${LISTA_VERBOS}|almocei|jantei|lanchei|estacionei|beber|tomar|comer|comprar|pagar|gastar|e|de|do|da|dos|das|no|na|nos|nas|em|com|pro|pra|para|por|pelo|pela|a|o|as|os|um|uma|uns|umas|num|numa|deu|custou|eu|me|meu|minha|meus|minhas|nosso|nossa|vou|vamos|quero|passei|`
  + "pix|debito|credito|cartao|dinheiro|especie|boleto|vista|prazo|parcelad[oa]s?|parcelei|juros|sem|hoje|ontem|anteontem|agora|dia|mes|meses|proximo|que|vem|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|"
  + "cada|total|tudo|so|ai|la|x|vez|vezes|parcelas?|mil|centavos?|reais|real|contos?|pilas?|valor)$");
const ehNome = (p) => /^[a-z]/.test(p) && !SOLTA.test(p) && !/^qtd\d/.test(p);

/**
 * Arruma os números da frase e devolve o texto pronto para entender:
 *   "gastei 4 e 50 numa água" → "gastei 4,50 numa água"       "almoço 22 e 90 e café 7 e 50" → "almoço 22,90 e café 7,50"
 *   "água de 1,5 litro por 4 reais" → "água por 4 reais"      "duas águas de 3 reais" → "qtd2 águas de 3 reais"
 *   "ganhei 150 na 99" → "ganhei 150 na app99"                "bala 50 centavos" → "bala 0,50"
 * "Mercado 50 e 30 na farmácia" continua sendo dois gastos: tem nome antes e nome depois. `junta` força a outra leitura (um gasto de 50,30).
 */
export function arrumaNumeros(texto, { junta = false } = {}) {
  const limpo = String(texto || "").replace(/(\d)\.(\d)/g, "$1¤$2").replace(/(\d),(\d)/g, "$1§$2").replace(/([;,])/g, " $1 ").replace(/[.!?…]+(?=\s|$)/g, " ")
    .replace(/§/g, ",").replace(/¤/g, ".").replace(/r\$\s*/gi, " ").trim();
  const tk = extensoParaNumero(limpo).split(/\s+/).filter(Boolean);
  const w = (i) => semAcento(tk[i] ?? ""), inteiro = (i) => /^(?:\d{1,3}(?:\.\d{3})+|\d+)$/.test(tk[i] ?? ""), numero = (i) => /^\d[\d.]*(?:,\d{1,2})?$/.test(tk[i] ?? "") && !/^(x|vezes|parcelas)$/.test(w(i + 1)) && w(i - 1) !== "dia";   // "3 vezes" e "dia 5" não são preço
  const fim = (i) => i < 0 || i >= tk.length || SEPARA.test(w(i));
  /** Tem nome de gasto entre `i` e o próximo separador ou número, andando para a frente (1) ou para trás (-1)? */
  const temNome = (i, passo) => {
    for (; !fim(i) && !numero(i); i += passo) {
      if (passo > 0 && w(i) === "cartao") { i++; while (/^(d[aeo]s?|meu|minha|nosso|nossa)$/.test(w(i))) i++; if (fim(i) || numero(i)) return false; continue; }   // "no cartão roxo": o nome é do cartão
      if (ehNome(w(i))) return true;
    }
    return false;
  };
  const temNumero = (i) => { for (; !fim(i); i++) if (numero(i)) return true; return false; };

  // O app 99: "ganhei 150 na 99", "99 pop 25 reais". "Paguei 99 no tênis" continua sendo o preço.
  tk.forEach((x, i) => {
    if (x !== "99" || MOEDA.test(w(i + 1)) || w(i + 1) === "centavos") return;
    const outro = tk.some((y, j) => j !== i && /^\d/.test(y) && y !== "99"), antes = w(i - 1);
    if (/^(pop|taxi|app|moto|food|entregas?|pay|comfort)$/.test(w(i + 1)) || (outro && (/^(na|no|da|do|pela|pelo|app|aplicativo|corridas?)$/.test(antes) || (antes === "a" && i === 1) || ((fim(i - 1) || numero(i - 1)) && numero(i + 1)) || (antes === "e" && APP_CORRIDA.test(w(i - 2)))))) tk[i] = "app99";
  });
  // "4:50" e "4h50": é assim que muitos celulares escrevem "quatro e cinquenta". Se já existe outro número (ou vem depois de "às"), é hora mesmo e sai.
  const HORA = /^(\d{1,3})[:h](\d{2})$/i, temPreco = tk.some((_, i) => numero(i));
  for (let i = tk.length - 1; i >= 0; i--) { const h = tk[i].match(HORA); if (!h) continue; if (temPreco || w(i - 1) === "as") tk.splice(i, 1); else tk[i] = `${h[1]},${h[2]}`; }
  // "32 reais e 50 centavos" → 32,50 · "50 centavos" → 0,50
  for (let i = 1; i < tk.length; i++) {
    if (!/^centavos?$/.test(w(i)) || !/^\d{1,2}$/.test(tk[i - 1])) continue;
    let a = i - 2; if (/^(e|com)$/.test(w(a))) a--; if (MOEDA.test(w(a))) a--;
    if (a < i - 2 && inteiro(a)) { tk[a] += "," + pad(tk[i - 1]); tk.splice(a + 1, i - a); i = a; } else { tk[i - 1] = "0," + pad(tk[i - 1]); tk.splice(i, 1); i--; }
  }
  // Preço por medida: "2 quilos de carne a 40 reais" são R$ 80,00. "Água de 1,5 litro a 4 reais" é uma garrafa só (tem "de" antes).
  for (let i = 0; i < tk.length; i++) {
    if (!/^\d+(?:,\d+)?$/.test(tk[i]) || !/^(l|lt|lts|litros?|kg|kgs|kilos?|quilos?|pessoas)$/.test(w(i + 1)) || /^(de|com|em)$/.test(w(i - 1))) continue;
    let j = i + 2; while (!fim(j) && !numero(j)) j++;
    if (fim(j)) continue;
    const k = MOEDA.test(w(j + 1)) ? j + 2 : j + 1, porUm = w(k) === "cada" ? 1 : /^(o|por|a)$/.test(w(k)) && /^(litro|quilo|kilo|kg|pessoa)$/.test(w(k + 1)) ? 2 : 0;
    if (w(j - 1) !== "a" && !porUm) continue;
    const num = (x) => Number(x.replace(/\.(?=\d{3})/g, "").replace(",", ".")), total = Math.round(num(tk[i]) * num(tk[j]) * 100) / 100;
    tk[j] = total.toFixed(2).replace(".", ","); tk.splice(k, porUm); if (w(j - 1) === "a") tk[j - 1] = "por"; tk.splice(i, 2);
  }
  // Medida: "1,5 litro", "2 kg", "500ml", "meia dúzia", "um litro e meio". Nunca é o preço.
  for (let i = 0; i < tk.length; i++) {
    let n = 0;
    if (MEDIDA_JUNTA.test(w(i))) n = 1;
    else if ((/^\d+(?:[.,]\d+)?$/.test(tk[i]) || /^mei[oa]$/.test(w(i))) && MEDIDA.test(w(i + 1)) && w(i - 1) !== "dia" && !(/^(mes|semana|ano|hora|dia)$/.test(w(i + 1)) && !/^(1|mei[oa])$/.test(w(i)))) n = 2;   // "academia 90 mês", "luz 120 mês passado": o 120 é o preço
    else if (MEDIDA.test(w(i)) && w(i + 1) === "e" && /^mei[oa]$/.test(w(i + 2))) n = 1;
    if (!n) continue;
    if (w(i + n) === "e" && /^mei[oa]$/.test(w(i + n + 1))) n += 2;
    const ini = /^(de|com|em|por)$/.test(w(i - 1)) ? i - 1 : i;
    tk.splice(ini, i + n - ini); i = ini - 1;
  }
  // "5 reais e meio" → 5,50
  for (let i = 0; i < tk.length; i++) {
    if (!inteiro(i)) continue;
    const j = MOEDA.test(w(i + 1)) ? i + 2 : i + 1;
    if (w(j) === "e" && /^mei[oa]$/.test(w(j + 1))) { tk[i] += ",50"; tk.splice(i + 1, j + 1 - i); }
  }
  // "22 e 90" → 22,90. São dois gastos só quando há um nome antes e outro depois ("mercado 50 e 30 na farmácia").
  for (let i = 0; i < tk.length; i++) {
    if (!inteiro(i) || w(i - 1) === "dia") continue;
    const j = MOEDA.test(w(i + 1)) ? i + 2 : i + 1;
    if (!/^(e|com)$/.test(w(j)) || !/^[1-9]\d$/.test(tk[j + 1] || "") || /^(mil|x|vezes|parcelas)$/.test(w(j + 2)) || /^(desconto|troco|gorjeta)$/.test(w(j + 2)) || (w(j + 2) === "de" && /^(desconto|troco|gorjeta)$/.test(w(j + 3)))) continue;
    if (!junta && temNome(i - 1, -1) && temNome(j + 2, 1)) continue;
    if (!junta && !/^(\d[059]|9[678])$/.test(tk[j + 1])) continue;   // "uber 25 e 18": ninguém cobra 18 centavos; são dois gastos
    tk[i] += "," + tk[j + 1]; tk.splice(i + 1, j + 1 - i);
  }
  // Quantidade: "duas águas de 3 reais", "3 coxinhas 15 reais", "cerveja 3 por 10", "gastei 20 em 2 cervejas".
  const qtd = (i) => { tk[i] = "qtd" + tk[i]; }, plural = (i) => /s$/.test(w(i));
  for (let i = 0; i < tk.length; i++) {
    const n = /^\d{1,3}$/.test(tk[i]) ? Number(tk[i]) : 0;
    if (!(n >= 1 && n <= 100) || w(i - 1) === "dia") continue;
    if (w(i + 1) === "por" && numero(i + 2) && !temNome(i + 3, 1) && !temNumero(i + 3)) { qtd(i); continue; }
    if (!ehNome(w(i + 1)) || !(n <= 12 || plural(i + 1))) continue;
    let a = i - 1; while (!fim(a) && !numero(a)) a--;
    const livre = !temNome(i - 1, -1) && (fim(a) || !numero(a));
    if (livre) {
      let k = i + 1; while (!fim(k) && !numero(k)) k++;
      if (!fim(k)) { if (!temNome(k + 1, 1) && !temNumero(k + 1)) qtd(i); }
      else if (/^(comprei|peguei|pedi|bebi|tomei|comi)$/.test(w(i - 1)) && (n === 1 || plural(i + 1)) && !tk.some((_, j) => j !== i && numero(j))) qtd(i);   // "comprei 2 águas": o preço não foi dito, e o app pergunta
    } else {
      let p = i - 1; while (/^(em|por|de|nos|nas|no|na|com|para|pra)$/.test(w(p))) p--;
      if (p < i - 1 && MOEDA.test(w(p))) p--;
      if (p < i - 1 && numero(p) && !temNumero(i + 1)) qtd(i);
    }
  }
  // "2 águas e 1 café 8 reais": o preço é dos dois juntos.
  for (let i = tk.length - 1; i >= 0; i--) {
    if (!/^\d{1,2}$/.test(tk[i]) || !ehNome(w(i + 1)) || temNome(i - 1, -1) || temNumero(i + 1)) continue;
    let k = i + 1; while (!fim(k)) k++;
    if (w(k) === "e" && /^qtd\d/.test(tk[k + 1] || "")) qtd(i);
  }
  return tk.join(" ");
}

/**
 * Entende a frase e devolve o que der para preencher. O que não foi dito fica de fora (a tela mantém o que já estava).
 * @param {string} fala  o texto reconhecido
 * @param {string} hoje  "AAAA-MM-DD"
 * @returns {{valor?:number, descricao?:string, forma?:string, tipo:"Despesa"|"Receita"|"Reserva", retirada?:boolean, data?:string, parcelas?:number, texto:string}}
 */
export const entendeFala = (fala, hoje) => leGasto(arrumaNumeros(fala), hoje, String(fala || "").trim());
/** Lê um gasto do texto já arrumado (ver arrumaNumeros). */
function leGasto(arrumado, hoje, original = arrumado) {
  let t = semAcento(arrumado).replace(/\s+/g, " ").trim();
  const out = { tipo: "Despesa", texto: original };
  const tira = (re) => { t = t.replace(re, " ").replace(/\s+/g, " ").trim(); };

  // Água de beber é comida e bebida; a conta de água é da casa. Quem fala "bebi" ou "garrafinha" já disse qual das duas é.
  if (/\bagua|\baguinha/.test(t) && /\b(bebi|beber|bebendo|tomei|tomar|tomando|sede|garraf\w*|copo|copinho|galao)\b/.test(t)) out.paraBeber = true;
  t = t.replace(ENROLA, "");
  const onde = t.match(CONTEXTO)?.[0] || "";   // "fui no mercado e gastei 80": se não sobrar outro nome, o lugar é o nome
  t = t.slice(onde.length).replace(COMECO, "");

  // Tipo: entrada, guardar ou retirar do guardado. O resto é gasto.
  if (RETIRAR.test(t)) { out.tipo = "Reserva"; out.retirada = true; }
  else if (GUARDAR.test(t)) out.tipo = "Reserva";
  else if (ENTRADA.test(t)) out.tipo = "Receita";
  if (GANHO_NO_APP.test(t) && APP_CORRIDA.test(t) && !NAO_E_GANHO.test(t)) { out.tipo = "Receita"; delete out.retirada; t = t.replace(/ e (?:fiz|tirei) (?=\d)/, " "); }   // "fiz 280 na uber", "tirei 90 na 99": é o ganho do motorista

  // Parcelas: "em 3 vezes", "3x", "em 10 parcelas" (antes do valor, para o 3 não virar o valor)
  const parc = t.match(/\b(?:em |de )?(\d{1,2})\s*(?:x|vezes|parcelas)\b/);
  if (parc && Number(parc[1]) >= 2) { out.parcelas = Number(parc[1]); out.forma = "Cartão de crédito"; }
  if (parc) tira(parc[0]);
  tira(/\b(a vista|a prazo|sem juros|parcelad[oa]s?)\b/);

  // Data: hoje, ontem, anteontem, "dia 5"
  if (/\banteontem\b/.test(t)) { out.data = diasAntes(hoje, 2); tira(/\banteontem\b/); }
  else if (/\bontem\b/.test(t)) { out.data = diasAntes(hoje, 1); tira(/\bontem\b/); }
  else if (/\bhoje\b/.test(t)) { out.data = hoje; tira(/\bhoje\b/); }
  // Mês dito: "luz 180 em dezembro", "internet 99 dia 15 de janeiro", "no mês que vem". Sem verbo no passado vale o próximo mês assim chamado;
  // com "gastei/paguei/comprei" vale o mais recente que já passou. "março" só vale com "em/de/para" na frente (para não confundir com o nome Marco).
  const nomeMes = t.match(/\b(?:(em|de|para|pra|no|ate|mes de)\s+)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/);
  const mesQueVem = t.match(/\b(?:no |para o |pro )?(?:proximo mes|mes que vem)\b/);
  if (!out.data && ((nomeMes && !(nomeMes[2] === "marco" && !nomeMes[1])) || mesQueVem)) {
    const [a, m, hd] = hoje.split("-").map(Number), passado = /\b(gastei|paguei|comprei|abasteci|troquei|consertei|arrumei|passei|comi|tomei|pagamos|compramos)\b/.test(t);
    const nomes = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    let alvoM, alvoA;
    if (nomeMes && !(nomeMes[2] === "marco" && !nomeMes[1])) { alvoM = nomes.indexOf(nomeMes[2]) + 1; alvoA = passado ? (alvoM <= m ? a : a - 1) : (alvoM >= m ? a : a + 1); }
    else { alvoM = m === 12 ? 1 : m + 1; alvoA = m === 12 ? a + 1 : a; }
    const diaDito = t.match(/\b(?:no )?dia (\d{1,2})\b/), fimDoMes = new Date(alvoA, alvoM, 0).getDate();
    const d = diaDito && Number(diaDito[1]) >= 1 && Number(diaDito[1]) <= 31 ? Math.min(Number(diaDito[1]), fimDoMes) : (alvoA === a && alvoM === m ? hd : Math.min(hd, fimDoMes));
    out.data = `${alvoA}-${pad(alvoM)}-${pad(d)}`;
    tira(nomeMes && !(nomeMes[2] === "marco" && !nomeMes[1]) ? nomeMes[0] : mesQueVem[0]); if (diaDito) tira(diaDito[0]);
  }
  const dia = t.match(/\b(?:no )?dia (\d{1,2})\b/);
  if (dia && Number(dia[1]) >= 1 && Number(dia[1]) <= 31) {
    const [a, m] = hoje.split("-").map(Number), d = Number(dia[1]);
    // Dia que ainda não chegou neste mês: é do mês passado.
    // Mês passado mais curto ("dia 31" falado em outubro, setembro tem 30): fica no último dia dele.
    const ultimoDoAnterior = new Date(a, m - 1, 0).getDate();
    const data = d <= Number(hoje.slice(8, 10)) ? `${a}-${pad(m)}-${pad(d)}` : (m === 1 ? `${a - 1}-12-${pad(Math.min(d, ultimoDoAnterior))}` : `${a}-${pad(m - 1)}-${pad(Math.min(d, ultimoDoAnterior))}`);
    out.data = data; tira(dia[0]);
  }

  // Cartão citado pelo nome: "no cartão da minha mãe", "no cartão roxo". O app acha o cartão pelo nome.
  const dono = t.match(/\b(?:no |na |pelo |pela |com |em )?cartao\s+(?:d[aeo]s?\s+)?(?:(?:minha|meu|nossa|nosso)\s+)?([a-z][a-z0-9]{2,})\b/);
  if (dono && !NAO_NOME_CARTAO.test(dono[1])) { out.cartaoCitado = dono[1]; out.forma = "Cartão de crédito"; tira(dono[0]); }
  // Forma de pagamento
  for (const [re, forma] of FORMAS_FALA) { const m = t.match(re); if (m) { if (!out.forma) out.forma = forma; tira(m[0]); } }

  // Quantidade: "2 águas de 3 reais" são R$ 6,00 ("de", "a" ou "cada" = preço de cada um); "3 coxinhas 15 reais" são R$ 15,00 no total.
  const qtds = t.match(/\bqtd\d+\b/g) || [], qtdDita = qtds.length === 1 ? Number(qtds[0].slice(3)) : 0;
  const precoDeCada = qtdDita > 1 && (/\bcada\b/.test(t) || /\bqtd\d+ [^\d]*\b(?:de|a) \d/.test(t));
  if (qtds.length) { tira(/\bqtd\d+\b/g); tira(/\bcada(?: uma?)?\b/g); }
  // Valor: "32", "32,50", "1.250,00", "2 mil" (os centavos falados já viraram vírgula em arrumaNumeros)
  const NUM = /(?:\b(?:de|por|foi|deu|custou|no valor de|valor)\s+)?\b(\d{1,3}(?:\.\d{3})+|\d+)(?:[,.](\d{1,2}))?\b(?:\s*mil\b)?(?:\s*(?:reais|real|conto|contos|pila|pilas)\b)?(?:\s*(?:e|com)\s*(\d{1,2})\s*(?:centavos)?\b)?/;
  const v = t.match(NUM);
  if (v) {
    let n = Number(v[1].replace(/\./g, ""));
    if (/\bmil\b/.test(v[0])) n *= 1000;
    // "32,5" é 32,50; mas "100 reais e 5 centavos" é 100,05 — o zero só entra depois de vírgula ou ponto.
    if (v[2] !== undefined) n += Number(v[2].length === 1 ? v[2] + "0" : v[2]) / 100;
    else if (v[3] !== undefined) n += Number(v[3]) / 100;
    if (n > 0) out.valor = Math.round(n * 100) / 100;
    tira(v[0]);
  }
  if (qtdDita > 1) { out.qtd = qtdDita; if (precoDeCada && out.valor) { out.cada = out.valor; out.valor = Math.round(out.valor * qtdDita * 100) / 100; } }

  // Descrição: o que sobrou, sem o verbo do começo e sem preposições nas pontas ("no mercado" → "Mercado").
  const abasteci = /^abasteci\b/.test(t);
  t = t.replace(/^(almocei|jantei|lanchei|estacionei)\b/, (x) => VERBO_NOME[x]).replace(/^lavei (?:[ao] |meu |minha )?(carro|moto)\b/, (_, x) => `lavagem d${x === "moto" ? "a" : "o"} ${x}`).replace(VERBOS, "").replace(/\s*\b(?:pra|para) (?:beber|tomar|comer)$/, "");
  const nomes = (x) => x.split(" ").filter((p) => /[\p{L}\p{N}]/u.test(p) && !RUIDO.test(p));
  let palavras = nomes(t);
  if (onde && palavras.every((p) => PONTAS.test(p))) palavras = nomes(onde.replace(/^\S+/, ""));
  while (palavras.length && PONTAS.test(palavras[0])) palavras.shift();
  while (palavras.length && PONTAS.test(palavras[palavras.length - 1])) palavras.pop();
  if (abasteci && palavras.every((p) => /^(carro|moto|veiculo|tanque)$/.test(p))) palavras.splice(0, palavras.length, "combustível");   // "abasteci 100 reais"
  if (palavras.length) {
    // Volta os acentos: pega as mesmas palavras na frase original quando dá.
    const mapa = new Map(arrumado.split(/\s+/).map((p) => [semAcento(p).replace(/[^\p{L}\p{N}]/gu, ""), p.replace(/[.,!?]+$/, "")]));
    const desc = palavras.map((p) => (p === "app99" ? "99" : mapa.get(p) || p)).join(" ").trim();
    out.descricao = desc.charAt(0).toUpperCase() + desc.slice(1);
  }
  return out;
}

/**
 * "mercado 50 farmácia 30" (o reconhecimento de fala quase nunca põe vírgula): corta o texto junto de cada valor.
 * Se a frase começa pelo nome ("mercado 50"), o valor fecha o item; se começa pelo valor ("gastei 50 no mercado 30 na farmácia"), abre.
 * Frases com data ("dia 5"), parcelas ou centavos não são cortadas: ficam como estão.
 */
function divideNoNumero(p) {
  const semAc = semAcento(p);
  if (/\bdia \d|\d\s*(?:x|vezes|parcelas)\b|centavos?\b/.test(semAc)) return [p];
  const achados = [...p.matchAll(/(?<![\p{L}\d])\d+(?:[.¤§,]\d+)*(?:\s*mil\b)?(?:\s*(?:reais|real|contos?|pilas?)\b)?/giu)];
  if (achados.length < 2) return [p];
  const antes = semAcento(p.slice(0, achados[0].index)).replace(VERBOS, "").split(/\s+/).filter((w) => w && !PONTAS.test(w));
  // Se o nome vem antes do valor ("luz 180 dezembro internet 99 janeiro"), o mês dito logo depois do valor ainda é do mesmo item.
  const mesLogoDepois = (fim) => { const r = semAcento(p.slice(fim)).match(/^\s*(?:(?:em|de|para|pra|no|ate)\s+)?(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/); return r ? r[0].length : 0; };
  const cortes = antes.length ? achados.slice(0, -1).map((m) => { const fim = m.index + m[0].length; return fim + mesLogoDepois(fim); }) : achados.slice(1).map((m) => m.index);
  const out = []; let ini = 0;
  for (const c of cortes) { out.push(p.slice(ini, c).trim()); ini = c; }
  out.push(p.slice(ini).trim());
  return out.filter(Boolean);
}

/** Quantos itens, no máximo, uma fala vira de uma vez (acima disso a prévia fica comprida e o reconhecimento costuma ter errado). */
export const MAX_ITENS_FALA = 10;
/**
 * Várias coisas numa fala só: "mercado 50, farmácia 30 e uber 20" → três itens.
 * Separa em vírgula, ponto e vírgula, "e", "depois" e "mais" (sem quebrar "1.250,50" nem "32 reais e 50 centavos") e entende cada pedaço como a fala de um gasto.
 * Data e forma de pagamento ditas no começo ou no fim ("... ontem no débito") valem para os itens que não disseram a sua.
 * Um item pode ter parcelas ("gastei 300 no mercado parcelado em 3 vezes e 150 no posto no débito"): ele vira crédito com `parcelas`.
 * Devolve null quando não são pelo menos dois itens com valor, quando algum pedaço fica sem valor (a frase está solta demais)
 * ou quando há "guardei": aí vale o caminho de um lançamento só.
 * @returns {{itens:{valor:number, descricao:string, forma?:string, data?:string, parcelas?:number, tipo:"Despesa"|"Receita"}[], texto:string}|null}
 */
export function entendeVarios(fala, hoje) {
  const original = String(fala || "").trim();
  if (!original) return null;
  const partes = cortaEmItens(arrumaNumeros(original));
  if (partes.length < 2) return null;
  const lidos = partes.map((p) => leGasto(p, hoje));
  if (lidos.some((f) => !(f.valor > 0) || f.tipo === "Reserva")) return null;
  // "recebi 80 da 99 e 120 da uber": o segundo também é entrada, mesmo sem repetir o verbo.
  partes.forEach((p, i) => {
    const s = semAcento(p), ant = i && lidos[i - 1]; if (!ant || ant.tipo !== "Receita" || lidos[i].tipo !== "Despesa") return;
    // "...e 150 da luz" é gasto: só vale para app de corrida depois de app de corrida, ou para um nome que não é de gasto ("50 da Maria").
    const dosApps = APP_CORRIDA.test(s) && APP_CORRIDA.test(semAcento(partes[i - 1])), nomeDeGente = guessCat(lidos[i].descricao || "", "Despesa") === "Outros";
    if ((/^(?:\d\S*(?: (?:reais|real))? )?(?:da|do|das|dos) /.test(s) && (dosApps || nomeDeGente)) || (!VERBOS.test(s) && APP_CORRIDA.test(s) && APP_CORRIDA.test(semAcento(partes[i - 1])))) lidos[i].tipo = "Receita";
  });
  // A forma "Cartão de crédito" que veio só de "em 3 vezes" é daquele item: não vale como a forma dita para os outros.
  const semParc = lidos.filter((f) => !f.parcelas), primeiro = semParc[0] || {}, ultimo = semParc[semParc.length - 1] || {};
  const comum = (campo) => ultimo[campo] ?? primeiro[campo];
  const itens = lidos.slice(0, MAX_ITENS_FALA).map((f) => ({
    valor: f.valor, tipo: f.tipo, descricao: f.descricao || (f.tipo === "Receita" ? "Entrada" : "Gasto"),
    ...((f.forma || (f.tipo === "Despesa" && comum("forma"))) ? { forma: f.forma || comum("forma") } : {}),
    ...(f.parcelas ? { parcelas: f.parcelas } : {}),
    ...(f.paraBeber ? { paraBeber: true } : {}),
    ...((f.data || comum("data")) ? { data: f.data || comum("data") } : {}),
  }));
  // "almoço 22 e 90 no shopping" pode ser um gasto só, de R$ 22,90: a prévia oferece essa leitura num toque.
  const junto = itens.length === 2 ? arrumaNumeros(original, { junta: true }) : "", um = junto && cortaEmItens(junto).length === 1 ? leGasto(junto, hoje, original) : null;
  return { itens, texto: original, ...(um?.valor > 0 ? { um } : {}) };
}
/** Corta o texto arrumado em um pedaço por gasto. Pedaço sem número se junta ao vizinho: "pão e leite 10 e café 5" são dois gastos, não três. */
function cortaEmItens(arrumado) {
  const pedacos = [[]];
  for (const p of arrumado.split(/\s+/).filter(Boolean)) { if (SEPARA.test(semAcento(p))) pedacos.push([]); else pedacos.at(-1).push(p); }
  const cheios = pedacos.filter((p) => p.length), temNum = (p) => p.some((x) => /^\d/.test(x)), out = [];
  let guarda = [];
  cheios.forEach((p, i) => {
    if (temNum(p)) { out.push([...guarda, ...p]); guarda = []; return; }
    const prox = cheios[i + 1];
    if (prox && !/^\d/.test(prox[0])) guarda = [...guarda, ...p, "e"]; else if (out.length) out[out.length - 1].push("e", ...p); else guarda = [...guarda, ...p];
  });
  if (guarda.length) out.push(guarda);
  return out.flatMap((p) => divideNoNumero(p.join(" ")));
}

/* ---------- a fatura do cartão em vários meses: "1.000 esse mês e 600 nos outros meses até abril" ---------- */
const MESES_FALA = { janeiro: 0, jan: 0, fevereiro: 1, fev: 1, marco: 2, mar: 2, abril: 3, abr: 3, maio: 4, mai: 4, junho: 5, jun: 5, julho: 6, jul: 6, agosto: 7, ago: 7, setembro: 8, set: 8, outubro: 9, out: 9, novembro: 10, nov: 10, dezembro: 11, dez: 11 };
/** Soma n meses a um mês "AAAA-MM". */
const somaMes = (m, n) => { let a = Number(m.slice(0, 4)), x = Number(m.slice(5, 7)) + n; a += Math.floor((x - 1) / 12); x = (((x - 1) % 12) + 12) % 12 + 1; return `${a}-${pad(x)}`; };
/** O mês dito pelo nome, no ano certo: do mês de hoje em diante (janeiro dito em novembro é o do ano que vem). */
const mesDoNome = (idx, hoje) => { const a = Number(hoje.slice(0, 4)), m = Number(hoje.slice(5, 7)); return `${idx + 1 >= m ? a : a + 1}-${pad(idx + 1)}`; };
/** Meses de "de" até "ate", os dois incluídos (no máximo 36). */
const mesesDe = (de, ate) => { const out = []; for (let m = de, g = 0; m <= ate && g < 36; m = somaMes(m, 1), g++) out.push(m); return out; };
/** Quantos meses, no máximo, uma fala vira de uma vez, e quantos quando a pessoa não disse até quando. */
export const MAX_MESES_FALA = 24, MESES_SEM_FIM = 6;

/**
 * Entende a fatura do cartão em vários meses numa fala só. Exemplos que funcionam:
 *   "cartão roxo esse mês mil e duzentos e nos outros meses seiscentos até abril"
 *   "cartão 1000 em novembro e 600 de dezembro a abril"
 *   "fatura novembro 1200 dezembro 800 janeiro 650"
 *   "cartão esse mês 1000 e nos próximos 5 meses 600"
 * Só vale quando a frase fala de cartão ou fatura, tem valor e diz de qual mês (ou meses) ele é. O nome do cartão fica para o app achar.
 * @returns {{meses:{mes:string, valor:number}[], fimAssumido:boolean, texto:string}|null}  mes = "AAAA-MM"; fimAssumido = a pessoa não disse até quando
 */
export function entendeMeses(fala, hoje) {
  const original = String(fala || "").trim();
  if (!original) return null;
  const t = semAcento(extensoParaNumero(original.replace(/(\d)\.(\d)/g, "$1¤$2").replace(/(\d),(\d)/g, "$1§$2").replace(/([;,])/g, " $1 "))).replace(/r\$\s*/g, " ").replace(/\s+/g, " ").trim();
  // "fatura" basta. "cartão" só vale como a fatura quando não é a forma de pagar de uma compra: "gastei 50 no mercado no cartão em janeiro" é um gasto, não a fatura.
  const fatura = /\bfatura\b/.test(t), cartaoSolto = /(?:^|\s)(?<!\b(?:no|na|pelo|pela|com|em|num|numa)\s)cartao\b/.test(t) && !/\b(gastei|comprei|paguei|passei|abasteci|coloquei|botei|comi|tomei|parcelei)\b/.test(t);
  if (!fatura && !cartaoSolto) return null;
  const tk = t.split(" ").filter(Boolean), it = [];
  for (let i = 0; i < tk.length; i++) {
    const w = tk[i], prox = tk[i + 1], ult = it[it.length - 1];
    if (/^\d/.test(w)) {
      if (tk[i - 1] === "dia") continue;
      const v = Number(w.replace(/¤/g, "").replace(/§/g, "."));
      if (prox === "mes" || prox === "meses") { it.push({ k: "count", n: v }); i++; continue; }
      it.push({ k: "num", v }); if (prox === "reais" || prox === "real") i++;
      continue;
    }
    if (MESES_FALA[w] !== undefined && !(w === "mar" && ult?.k === "num")) { it.push({ k: "mes", idx: MESES_FALA[w] }); continue; }
    if ((w === "esse" || w === "este" || w === "neste" || w === "nesse") && prox === "mes") { it.push({ k: "esse" }); i++; continue; }
    if (w === "mes" && prox === "atual") { it.push({ k: "esse" }); i++; continue; }
    if (w === "agora") { it.push({ k: "esse" }); continue; }
    if (["outros", "demais", "proximos", "seguintes", "restante"].includes(w)) { if (prox === "meses") i++; it.push({ k: "outros" }); continue; }
    if (w === "meses" && prox === "seguintes") { it.push({ k: "outros" }); i++; continue; }
    if (w === "proximo" && prox === "mes") { it.push({ k: "proximo" }); i++; continue; }
    if ((w === "todo" || w === "todos" || w === "cada") && (prox === "mes" || prox === "meses" || ((prox === "o" || prox === "os") && /^mes/.test(tk[i + 2] || "")))) { it.push({ k: "todos" }); i += prox === "mes" || prox === "meses" ? 1 : 2; continue; }
    if (w === "ate") { it.push({ k: "ate" }); continue; }
    if (w === "a" && ult?.k === "mes" && (MESES_FALA[prox] !== undefined || (["o", "mes", "de"].includes(prox) && MESES_FALA[tk[i + 2]] !== undefined))) { it.push({ k: "ate" }); continue; }
  }
  let nums = it.filter((x) => x.k === "num");
  // "a fatura do meu cartão está 1.200": a palavra "fatura", um valor só e nenhum mês dito = a fatura deste mês. "paguei 100 da fatura" continua sendo um pagamento.
  if (fatura && nums.length === 1 && !it.some((x) => !["num", "ate"].includes(x.k)) && !/\b(paguei|pago|pagar|pagamos|quitei|gastei|comprei|passei|parcelei|recebi)\b/.test(t)) it.push({ k: "esse" });
  if (!nums.length || !it.some((x) => !["num", "ate"].includes(x.k))) return null;
  // Cada valor com o seu "de quando": o mês pode vir antes do valor ("novembro 1200") ou depois ("1000 em novembro").
  const primeiroNum = it.findIndex((x) => x.k === "num"), escopoAntes = it.slice(0, primeiroNum).some((x) => x.k !== "ate");
  const clausulas = [];
  if (escopoAntes) {
    let atual = [];
    for (const x of it) {
      if (x.k === "num") { atual.push(x); clausulas.push(atual); atual = []; continue; }
      const ult = clausulas[clausulas.length - 1], anterior = atual.length ? atual[atual.length - 1] : null;
      // "600 até abril" e "600 por 5 meses": o que vem logo depois do valor ainda é dele
      if (!atual.length && ult && (x.k === "ate" || x.k === "count")) ult.push(x);
      else if (!atual.length && ult && x.k === "mes" && ult[ult.length - 1].k === "ate") ult.push(x);
      else atual.push(x), void anterior;
    }
  } else {
    for (const x of it) { if (x.k === "num") clausulas.push([x]); else if (clausulas.length) clausulas[clausulas.length - 1].push(x); }
  }
  const atual = hoje.slice(0, 7), mapa = new Map(); let fimAssumido = false;
  const livre = () => (mapa.size ? somaMes([...mapa.keys()].sort().at(-1), 1) : atual);
  for (const c of clausulas) {
    const valor = c.find((x) => x.k === "num").v, esc = c.filter((x) => x.k !== "num");
    if (!(valor > 0) || !esc.length) continue;
    const tem = (k) => esc.find((x) => x.k === k), meses = esc.filter((x) => x.k === "mes"), ate = tem("ate"), conta = tem("count");
    const plural = tem("outros") || tem("todos");
    let lista = [];
    if (plural || (conta && !meses.length)) {
      const ini = tem("todos") ? atual : livre();
      if (ate && meses.length) { let fim = mesDoNome(meses[meses.length - 1].idx, hoje); if (fim < ini) fim = somaMes(fim, 12); lista = mesesDe(ini, fim); }
      else if (conta) lista = mesesDe(ini, somaMes(ini, Math.max(1, Math.round(conta.n)) - 1));
      else { lista = mesesDe(ini, somaMes(ini, MESES_SEM_FIM - 1)); fimAssumido = true; }
    } else if (tem("esse")) {
      lista = ate && meses.length ? mesesDe(atual, mesDoNome(meses[0].idx, hoje)) : [atual];
    } else if (meses.length) {
      const ini = mesDoNome(meses[0].idx, hoje); let fim = ini;
      if (ate && meses.length >= 2) { fim = mesDoNome(meses[1].idx, hoje); if (fim < ini) fim = somaMes(fim, 12); }
      lista = mesesDe(ini, fim);
    } else if (tem("proximo")) lista = [somaMes(atual, 1)];
    for (const m of lista) mapa.set(m, valor);
  }
  if (!mapa.size) return null;
  const meses = [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, MAX_MESES_FALA).map(([mes, valor]) => ({ mes, valor }));
  return { meses, fimAssumido, texto: original };
}

/**
 * A oferta de uma corrida, falada: "dezoito reais, sete quilômetros, quinze minutos" ou "18,50 com 7,2 km e 15 min".
 * Km e minutos vêm pela palavra ao lado; o valor é o número com "reais" ou, sem isso, o primeiro número que sobrar.
 * @returns {{valor?:number, km?:number, min?:number}}
 */
export function entendeCorrida(fala) {
  let t = semAcento(extensoParaNumero(String(fala || ""))).replace(/r\$\s*/g, " ").replace(/\s+/g, " ").trim();
  const num = (s) => Number(String(s).replace(",", "."));
  const out = {};
  const km = t.match(/(\d+(?:[.,]\d+)?)\s*(?:km|quilometros?|kilometros?|kms?)\b/);
  if (km) { out.km = num(km[1]); t = t.replace(km[0], " "); }
  const min = t.match(/(\d+)\s*(?:min|mins|minutos?)\b/);
  if (min) { out.min = Number(min[1]); t = t.replace(min[0], " "); }
  const real = t.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:reais|real|contos?|pilas?)\b(?:\s*e\s*(\d{1,2})\s*centavos?)?/) || t.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (real) { let n = num(real[1]); if (real[2]) n += Number(real[2]) / 100; if (n > 0) out.valor = Math.round(n * 100) / 100; }
  return out;
}

/* ---------- comandos falados: mexer nas contas, controlar a jornada e abrir telas ---------- */
const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** O mesmo texto sem acentos e do mesmo tamanho, para achar um trecho sem perder as letras com acento do original. */
const plano = (s) => [...String(s)].map((c) => semAcento(c) || c).join("");
/** O que sobra de um trecho da fala como nome: sem as palavras de ligação, com a primeira letra grande ("de luz" → "Luz"). */
const nomeDoAlvo = (trecho) => {
  const p = String(trecho || "").split(/\s+/).filter(Boolean), ruido = /^(conta|contas|gasto|gastos|lancamento|lancamentos|compra|despesa|fixa|fixo|fixas|fixos|meu|minha|meus|minhas|a|o|as|os|de|do|da|dos|das|um|uma|no|na|nas|nos|como)$/;
  while (p.length && ruido.test(semAcento(p[0]))) p.shift();
  while (p.length && ruido.test(semAcento(p[p.length - 1]))) p.pop();
  const n = p.join(" ").replace(/[.,!?]+$/, "");
  return n ? n.charAt(0).toUpperCase() + n.slice(1) : "";
};
const DESTINOS = [[/\b(financas|inicio|tela inicial|resumo do mes)\b/, "inicio"], [/\bmapa\b/, "mapa"], [/\b(cartao|cartoes|fatura|faturas)\b/, "cartoes"], [/\b(contas fixas|fixas|fixos)\b/, "fixas"],
  [/\bganhos\b/, "ganhos"], [/\b(jornada|motorista)\b/, "jornada"], [/\b(extrato|lancamentos)\b/, "extrato"], [/\b(planejar|planejamento|planos?)\b/, "planejar"], [/\b(calendario|agenda)\b/, "calendario"], [/\bmercado\b/, "mercado"]];

/**
 * Entende um COMANDO falado (não um gasto). Devolve null quando a frase não é comando: aí vale o caminho de lançar.
 *   { acao: "fixar", alvo, valor?, dia? }      "a conta de luz é fixa" · "internet 120 todo dia 10"
 *   { acao: "desfixar", alvo }                  "a academia não é mais fixa" · "tira a academia das contas fixas"
 *   { acao: "apagar", alvo, tipo, quando?, ultimo? }  "apaga o gasto do mercado de hoje" · "tira a conta de luz deste mês" (quando: "hoje"|"ontem"|"mes")
 *   { acao: "jornada", comando: "iniciar"|"pausar"|"continuar"|"encerrar"|"status" }  "iniciar jornada" · "como está a jornada?" · "quanto eu fiz hoje?"
 *   { acao: "abrir", destino }                  "abrir finanças" · "abrir o mapa" · "abrir o cartão"
 * O app sempre pede confirmação antes de mudar ou apagar conta e antes de encerrar a jornada.
 */
export function entendeComando(fala, hoje) {
  const original = String(fala || "").trim().replace(/[?!.]+$/, "");
  if (!original) return null;
  const t = plano(semAcento(extensoParaNumero(original))).replace(/r\$\s*/g, " ").replace(/\s+/g, " ").trim(), texto = original;
  const orig = (re) => { const m = t.match(re); return m ? { m, ini: m.index, fim: m.index + m[0].length } : null; };
  // O trecho do original que bate com o regex (as letras com acento voltam).
  const trecho = (m, i = 1) => { if (m[i] === undefined) return ""; const ini = t.indexOf(m[i], m.index); return ini < 0 ? m[i] : original.slice(ini, ini + m[i].length); };

  // Jornada
  if (/\b(como (esta|ta|anda|foi) (a |minha |o )?(jornada|dia|turno)|como (eu )?(estou|to|ando) (hoje|na jornada)|quanto (eu )?(fiz|faturei|ganhei|tirei|rendeu|lucrei)( hoje| ate agora| ate aqui| na jornada)?|resumo (da jornada|de hoje|do dia))\b/.test(t)) return { acao: "jornada", comando: "status", texto };
  if (/^(vamos )?(iniciar|inicia|comecar|comeca) (a |minha |uma |nova |o )*(jornada|turno)$/.test(t)) return { acao: "jornada", comando: "iniciar", texto };
  if (/^(pausar|pausa|pause)( a| minha)*( jornada| turno)?$/.test(t)) return { acao: "jornada", comando: "pausar", texto };
  if (/^(continuar|continua|retomar|retoma)( a| minha)*( jornada| turno)?$/.test(t) || /^(voltar|volta) (para |pra |a |na )*(a )?(jornada|turno)$/.test(t)) return { acao: "jornada", comando: "continuar", texto };
  if (/^(encerrar|encerra|terminar|termina|finalizar|finaliza|parar|para)( a| minha)* (jornada|turno)$/.test(t) || /^(encerrar|encerra|finalizar|finaliza)$/.test(t)) return { acao: "jornada", comando: "encerrar", texto };

  // Abrir uma tela
  const nav = t.match(/^(abrir|abre|abra|ir para|ir pra|vai para|vai pra|va para|mostrar|mostra|mostre|ver|veja)\b(.*)$/);
  if (nav) { const d = DESTINOS.find(([re]) => re.test(nav[2])); return d ? { acao: "abrir", destino: d[1], texto } : null; }

  // Deixar de ser fixa (antes de "tirar", que também apaga)
  const DESFIXA = [/^(.+?) (?:nao (?:e|eh) mais|deixou de ser|nao sera mais|nao quero mais) (?:uma |um )?(?:conta |gasto )?fix[ao]s?$/, /^(?:tira|tirar|tire|retira|retirar|remove|remover|tira)\b(.+?) d[ao]s? (?:minhas |meus )?(?:contas |gastos )?fix[ao]s$/,
    /^(?:para|parar|pare|chega) de repetir\b(.+)$/, /^(?:deixa|deixar|deixe)\b(.+?) de ser (?:uma |um )?(?:conta |gasto )?fix[ao]$/, /^(?:cancela|cancelar|encerra|encerrar)\b(.+?) d[ao]s? (?:minhas |meus )?(?:contas |gastos )?fix[ao]s$/];
  for (const re of DESFIXA) { const m = t.match(re); if (m) { const alvo = nomeDoAlvo(trecho(m)); if (alvo) return { acao: "desfixar", alvo, texto }; } }

  // Virar conta fixa
  const eFixa = t.match(/^(.+?) (?:e|eh|fica|vira|passa a ser|tem que ser|deve ser) (?:uma |um )?(?:conta |gasto )?fix[ao]$/);
  if (eFixa) { const alvo = nomeDoAlvo(trecho(eFixa)); if (alvo) return { acao: "fixar", alvo, texto }; }
  const verboFixa = t.match(/^(?:fixa|fixar|fixe|torna|tornar|transforma|transformar|marca|marcar|deixa|deixar)\b(.+?)(?: como| em| numa| uma| um)* ?(?:conta |gasto )?fix[ao]$/);
  if (verboFixa) { const alvo = nomeDoAlvo(trecho(verboFixa)); if (alvo) return { acao: "fixar", alvo, texto }; }
  // "internet 120 todo dia 10", "luz 180 todo mês": só vale com "todo dia N", "dia N de cada mês" ou "todo mês" (sem número, "todo dia" é diário).
  const todoDia = orig(/\b(?:todo dia|dia) (\d{1,2})(?: de (?:todo|cada) mes)?\b(?<!\bdia \d{1,2} de (?!todo|cada))/), todoMes = orig(/\b(?:todo(?:s os)? mes(?:es)?|cada mes|mensal(?:mente)?|por mes)\b/);
  if ((todoDia && (/todo dia|de (todo|cada) mes/.test(todoDia.m[0]))) || todoMes) {
    const dia = todoDia && Number(todoDia.m[1]) >= 1 && Number(todoDia.m[1]) <= 31 ? Number(todoDia.m[1]) : undefined;
    let resto = original; [todoDia, todoMes].filter(Boolean).sort((a, b) => b.ini - a.ini).forEach((x) => { resto = resto.slice(0, x.ini) + " " + resto.slice(x.fim); });
    const f = entendeFala(resto.replace(/\s+/g, " ").trim(), hoje), alvo = nomeDoAlvo(f.descricao);
    if (alvo && f.tipo === "Despesa") return { acao: "fixar", alvo, ...(f.valor ? { valor: f.valor } : {}), ...(dia ? { dia } : {}), texto };
  }

  // Apagar
  const ap = t.match(/^(apaga|apagar|apague|exclui|excluir|exclua|deleta|deletar|remove|remover|remova|tira|tirar|tire|cancela|cancelar)\b(.*)$/);
  if (ap) {
    let resto = ap[2], quando;
    const q = resto.match(/\b(de hoje|hoje|de ontem|ontem|(?:d?e?s?[st]e|do|no|neste|nesse) mes)\b/);
    if (q) { quando = /hoje/.test(q[1]) ? "hoje" : /ontem/.test(q[1]) ? "ontem" : "mes"; resto = resto.replace(q[0], " "); }
    const ultimo = /\bultim[oa]\b/.test(resto); resto = resto.replace(/\bultim[oa]\b/, " ");
    const tipo = /\bconta\b/.test(resto) ? "conta" : "gasto";
    const m = { index: 0, 1: resto.replace(/\s+/g, " ").trim() };
    const alvo = nomeDoAlvo(m[1]);
    // O nome com acento: pega as mesmas letras na frase original.
    const ini = alvo ? t.indexOf(alvo.toLowerCase()) : -1, alvoOrig = ini >= 0 ? nomeDoAlvo(original.slice(ini, ini + alvo.length)) : alvo;
    if (alvo || ultimo) return { acao: "apagar", alvo: alvoOrig, tipo, ...(quando ? { quando } : {}), ...(ultimo ? { ultimo: true } : {}), texto };
  }
  return null;
}

/**
 * A conta mais parecida com o nome dito: palavra igual vale 1, começo de palavra vale 0,7. Vale a partir de 0,6 (devolve null abaixo disso).
 * @param {string} alvo
 * @param {{nome:string}[]} lista  (cada item pode trazer outros campos, devolvidos como estão)
 */
export function acharPeloNome(alvo, lista) {
  const toks = (s) => semAcento(s).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length >= 2 && !PONTAS.test(w) && !/^(conta|contas|gasto|fixa|fixo)$/.test(w));
  const a = toks(alvo); if (!a.length) return null;
  let melhor = null, nota = 0;
  for (const x of lista || []) {
    const n = toks(x.nome || x.descricao || "");
    const pts = a.reduce((s, w) => s + (n.includes(w) ? 1 : n.some((v) => w.length >= 3 && v.length >= 3 && (v.startsWith(w) || w.startsWith(v))) ? 0.7 : 0), 0) / a.length;
    if (pts > nota || (pts === nota && melhor && n.length < toks(melhor.nome || melhor.descricao || "").length)) { melhor = x; nota = pts; }
  }
  return nota >= 0.6 ? melhor : null;
}

/** A conta fixa que sai de um lançamento: mesmo nome, valor, categoria e forma, no mesmo dia do mês. Começa no mês seguinte ao do lançamento (para não contar duas vezes) e nunca antes do mês de hoje. */
export function fixoDeLancamento(l, hoje, dia) {
  const mesL = String(l.data).slice(0, 7), mesH = String(hoje).slice(0, 7), prox = somaMes(mesL, 1);
  return { tipo: l.tipo || "Despesa", descricao: l.descricao, categoria: l.categoria, dia: dia || Number(String(l.data).slice(8, 10)) || 1, valor: Number(l.valor), forma: l.forma || "Pix",
    ...(l.cartao_id ? { cartao_id: l.cartao_id } : {}), desde: (prox > mesH ? prox : mesH) + "-01", ate: null };
}
/** Deixar de ser fixa: vale até o mês de hoje (o que já passou e foi pago fica) e some a partir do mês seguinte. */
export function fimDeFixa(f, hoje) {
  const mesH = String(hoje).slice(0, 7), desde = String(f.desde || "").slice(0, 7), ate = desde > mesH ? desde : mesH, aPartir = somaMes(ate, 1);
  return { ate: ate + "-01", aPartir, nomeMes: NOMES_MES[Number(aPartir.slice(5, 7)) - 1] };
}

/** 45.9 → "45 reais e 90 centavos" (para falar em voz alta). */
export function realFalado(v) {
  const n = Math.round(Math.abs(Number(v) || 0) * 100), r = Math.floor(n / 100), c = n % 100;
  const reais = `${r} ${r === 1 ? "real" : "reais"}`;
  return c ? (r ? `${reais} e ${c} ${c === 1 ? "centavo" : "centavos"}` : `${c} ${c === 1 ? "centavo" : "centavos"}`) : reais;
}
const tempoFalado = (ms) => { const m = Math.round(Math.max(0, ms) / 60000), h = Math.floor(m / 60), mm = m % 60; return h ? `${h} ${h === 1 ? "hora" : "horas"}${mm ? ` e ${mm} ${mm === 1 ? "minuto" : "minutos"}` : ""}` : `${mm} ${mm === 1 ? "minuto" : "minutos"}`; };
/**
 * A resposta falada de "como está a jornada?": o que entrou, o que saiu, o que sobrou e há quanto tempo.
 * @param {{ganho:number, gasto:number, ms:number, ativo:boolean, pausada?:boolean}} d
 */
export function fraseDaJornada({ ganho = 0, gasto = 0, ms = 0, ativo = false, pausada = false }) {
  if (!ativo && !(ganho > 0) && !(ms > 0)) return "Você ainda não rodou hoje.";
  const sobra = Math.round((ganho - gasto) * 100) / 100;
  const partes = [`${ativo ? (pausada ? "A jornada está pausada" : "A jornada está rodando") : "Hoje"}, ${tempoFalado(ms)} trabalhados`];
  partes.push(ganho > 0 ? `faturamento de ${realFalado(ganho)}` : "ainda sem ganhos anotados");
  if (gasto > 0) partes.push(`gastos de ${realFalado(gasto)}`);
  if (ganho > 0) partes.push(sobra >= 0 ? `lucro de ${realFalado(sobra)}` : `prejuízo de ${realFalado(-sobra)}`);
  return partes.join(", ") + ".";
}

/**
 * "guardei 200 na caixinha da viagem" · "tirei 50 da caixinha do carro": o valor, a caixinha e se é para tirar.
 * Só vale se a fala diz o nome de uma caixinha que existe (inteiro, ou a primeira palavra dele quando só uma caixinha tem essa palavra).
 * Sem nome de caixinha devolve null, e a fala segue o caminho de sempre (o formulário de Guardar).
 * @param {string} fala
 * @param {string[]} nomes  as caixinhas da pessoa
 * @returns {null | {nome:string, valor:number, retirada:boolean, data?:string}}
 */
export function entendeCaixinha(fala, nomes = [], hoje) {
  const f = entendeFala(fala, hoje);
  if (f.tipo !== "Reserva" || !(f.valor > 0)) return null;
  const t = semAcento(fala).replace(/[^a-z0-9]+/g, " ").trim();
  const tem = (palavra) => new RegExp(`(^| )${palavra.replace(/[^a-z0-9 ]/g, "")}( |$)`).test(t);
  const lista = nomes.map((n) => ({ nome: n, norm: semAcento(n).replace(/[^a-z0-9]+/g, " ").trim() })).filter((x) => x.norm);
  let achados = lista.filter((x) => tem(x.norm)).sort((a, b) => b.norm.length - a.norm.length);
  if (!achados.length) {   // "guardei 100 na reserva" para a caixinha "Reserva de emergência"
    const porPalavra = lista.filter((x) => { const p = x.norm.split(" ").find((w) => w.length >= 4); return p && tem(p) && lista.filter((y) => y.norm.split(" ").includes(p)).length === 1; });
    if (porPalavra.length === 1) achados = porPalavra;
  }
  if (!achados.length) return null;
  return { nome: achados[0].nome, valor: f.valor, retirada: Boolean(f.retirada), ...(f.data ? { data: f.data } : {}) };
}
