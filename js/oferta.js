/**
 * "Essa corrida vale?" lida da tela: o texto de um print da oferta (Uber, 99, inDrive) vira valor, busca, viagem e destino.
 * A conta (por km, por hora, por minuto e a cor da faixa) fica em motorista.js (corridaVale); aqui só a leitura.
 * A mesma regra está no Android em Oferta.java (Oferta.le): qualquer mudança aqui vai para lá também, com os mesmos testes.
 */

/** Onde o endereço acaba: botões, a nota do passageiro, paradas e avisos do cartão. */
export const FIM_DO_ENDERECO = /^(selecionar|aceitar|recusar|confirmar|ver |tenho interesse|iniciar naveg|verificado|reserva\b|viagem longa|caso voc|\d+\s*parada|[★*]|\d,\d{2}\s*[·(]|\d+\s*minutos do destino|confirma[çc][ãa]o)/i;
const num = (t) => Number(String(t).replace(/\./g, "").replace(",", "."));
const numKm = (t) => Number(String(t).replace(",", "."));   // "3,0 km" / "17.0 km": aqui o ponto é decimal
const r1 = (x) => Math.round(x * 10) / 10;

/** A nota do passageiro: "★ 4,92", "4,92 ★", "4.95 (120)", "4,88 · Verificado". Vazio se não houver. */
export const NOTA = /(?:[★*]\s*([1-5][.,]\d{1,2})\b|\b([1-5][.,]\d{2})\s*(?:[★*·(]|$))/;
export function notaDoPassageiro(ls) {
  for (const l of ls) { if (/R\$|\bkm\b|\bmin\b/i.test(l)) continue; const m = l.match(NOTA); if (m) return (m[1] || m[2]).replace(".", ","); }
  return "";
}
/**
 * Palavras que só a tela de oferta tem (Uber, 99, inDrive).
 * Da foto do 99 vêm também "CPF verif.", "Preço x1,1" e "R$1,73/krm" (o "km" lido como "krm").
 */
export const MARCA_DE_OFERTA = /aceit|selecionar|tenho interesse|confirmar|recusar|negocia|corridas|est\.?\s*de\s*r\$|\/\s*kr?m|por deslocamento|inclu[ií]d|exclusivo|verificado|verif\.|pre[çc]o\s*x\s*\d|perfil (?:premium|essencial)|ofert|solicita/i;
/** "Solicitações de viagem pausadas" é da viagem em andamento (o motorista pausou os pedidos): não conta como oferta. */
export const PEDIDOS_PAUSADOS = /solicita[çc][õo]es de viagem pausadas/gi;
/** Linhas do nosso cartão, que a foto da tela pega por cima do app. */
export const NOSSO_CARTAO = /(?:[ÓO]tima|Mediana|Ruim)\s+R\$|^(?:UBER|99|INDRIVE)\s*[·.•-]|^\s*\/\s*(?:hora|min)\s*$/;
/** O R$/km que o próprio app mostra ("Est. de R$2,79/km" no Uber, "R$1,97/km" no 99). */
const POR_KM_NA_TELA = /R\$\s?(\d{1,2},\d{1,2})\s*\/\s*kr?m/gi;
/** Diferença aceita entre o R$/km da tela e valor ÷ km lido (o app arredonda o R$/km e o km). */
export const TOLERANCIA_POR_KM = 0.15;
/** Sem R$/km na tela, uma conta fora disto é leitura errada e o cartão não aparece. */
export const POR_KM_MIN = 0.3, POR_KM_MAX = 15;
/** Linhas com estas palavras trazem R$ que não é o preço da corrida (saldo, ganhos do dia, preço sugerido, faixa de preço). */
export const LINHA_SEM_PRECO = /saldo|ganh|hoje|recomend|sugerid|justo|m[ií]nimo|m[aá]ximo|\bentre\b/i;
/** Velocidade média (km/h) que nenhuma corrida da cidade tem: acima disto, os minutos ou os km foram lidos errado e o cartão não aparece. */
/** Linha que é só o preço ("R$ 75,36", "R$52,88 x2,0"): marca onde o cartão começa. Igual a PRECO_SOZINHO (Oferta.java). */
const PRECO_SOZINHO = /^R\$\s?(?!0,00)\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?(?!\d|,\d)(?!\s*\/)(?!\s*(?:por|incl|km)\b)/i;
/** O km corrigido pelo R$/km do app não pode ficar tão longe do lido: aí quem está errado é o preço, e é melhor não mostrar. */
const KM_CORRIGIDO_ATE = 2;
export const KMH_MAX = 150;
/** Mesmo limite quando o km veio de valor ÷ R$/km do app e os minutos são de um trecho só (a foto perdeu o outro): aqui o limite é menor. */
export const KMH_MAX_KM_CORRIGIDO = 90;
/** Um par de 3 h ou mais com menos de 4 km/h não é viagem (a foto leu a hora do relógio como "15 h 25 min"): o par sai. */
export const KMH_MIN_LONGO = 4, MIN_LONGO = 180;

/** O app de corrida às vezes quebra "(7 min" e "2,2 km)" em duas linhas: junta de volta. */
export function juntaPares(ls) {
  const out = [];
  for (let i = 0; i < ls.length; i++) {
    if (i + 1 < ls.length && /\b\d{1,3}\s*min(?:utos?)?\.?\s*[(·•-]?\s*$/i.test(ls[i]) && /^[(·•-]?\s*\(?\s*\d{1,4}(?:[.,]\d{1,2})?\s*k?m\b/i.test(ls[i + 1])) { out.push(ls[i] + " " + ls[i + 1]); i++; }
    else out.push(ls[i]);
  }
  return out;
}

/* Dentro de um número de verdade (depois de R$, antes de min, km, m ou h), letra parecida é algarismo e espaço sobrando sai. */
const LETRA_NUM = { O: "0", o: "0", l: "1", I: "1", S: "5", B: "8" }, soNum = (t) => t.replace(/[OolISB]/g, (c) => LETRA_NUM[c]);
export function limpaNumeros(l) {
  return l
    .replace(/(R\$\s?)([\dOolISB]{1,4})\s?([.,])\s?([\dOolISB]{2})(?![\dOolISBA-Za-z])(?!\s*(?:min|h\b|km|m\b|parad|corrid))/g, (m, r, a, p, b) => (/\d/.test(a + b) ? `${r}${soNum(a)},${soNum(b)}` : m))   // "R$ 75, 36", "R$ 75.36", "R$ 7S,36"
    .replace(/(^|[^A-Za-zÀ-ú\d.,])([\dOolISB]{1,4})(?:\s?([.,])\s?([\dOolISB]{1,2}))?(?=\s*(?:min|km|m\)|h\b))/g, (m, a, x, p, y) => (/\d/.test(x + (y || "")) ? `${a}${soNum(x)}${p ? p + soNum(y) : ""}` : m));   // "6. 1 km", "4B min"
}

const longeDemais = (a, b) => a > 0 && b > 0 && Math.max(a / b, b / a) > KM_CORRIGIDO_ATE;

/**
 * Erros comuns da foto da tela (leitor de texto), corrigidos antes de ler. Igual a Oferta.corrigeFoto (Android).
 * "lmin" = "1min", "lhe7min" = "1 h e 7 min", "Gmin" = "6min", "9.l km" = "9.1 km", "RS1,34" = "R$1,34", "R$41,3O" = "R$41,30".
 */
export function corrigeFoto(l) {
  return limpaNumeros(l
    .replace(/(^|[^A-Za-z])R\s?[$§]\s?(?=[\dOolISB])/gi, "$1R$$ ")                                               // "R $ 75", "R§75", "r$75"
    .replace(/(^|[\s(+])[$§]\s?(?=\d{1,4}\s?[.,]\s?\d{2}(?!\d))/g, "$1R$$ ")                                    // "$ 75,36" (o R sumiu)
    .replace(/([\dOolISBG]\s*)(?:rnin|mln|m[íì]n|nin)(?=uto|[^A-Za-zÀ-ú]|$)/gi, "$1min")                           // "6 rnin", "6 mín"
    .replace(/((?:[\dOolISB]|\/)\s*)(?:k\s?rn|k\sm|kn|krm|lkm)(?![A-Za-zÀ-ú])/gi, "$1km")                         // "3,0 krn", "3,0 k m", "R$1,97/krn"
    .replace(/\[/g, "(").replace(/\]/g, ")")
    .replace(/(min(?:utos?)?|\dh)\s+[.+*»]\s+(?=\d)/gi, "$1 • ")                                                // "38 min . 11.5 km"
    .replace(/(^|[^A-Za-z\d])([lI]{1,2}|[lI]\d|\d[lI])(?=\s*min)/g, (m, a, b) => a + b.replace(/[lI]/g, "1"))   // "lmin", "1l minutos", "ll minutos", "1Imin"
    .replace(/(^|[^A-Za-z])[lI1]\s?h\s?e\s?(?=\d)/g, "$11 h e ")                                                // "lhe7min" = "1 h e 7 min"
    .replace(/(^|[^A-Za-z])G(?=\s*min)/g, "$16")                                                                // "Gmin" = "6min"
    .replace(/(^|[^A-Za-zÀ-ú\d])([BS])(?=\s*min)/g, (m, a, b) => a + LETRA_NUM[b])                             // "B min" = "8 min"
    .replace(/(\d)[lI](?=m\))/g, "$11")                                                                         // "86lm)" = "861m)"
    .replace(/(\d[.,])[lI](?=\s*km)/g, "$11")                                                                   // "9.l km" = "9.1 km"
    .replace(/\bRS(?=\s?\d)/g, "R$")                                                                            // "RS1,34/km" = "R$1,34/km"
    .replace(/(R\$\s?\d{1,4},\d)O\b/g, "$10"));                                                                 // "R$41,3O" = "R$41,30"
}

/**
 * O nome do app da oferta. Se a leitura veio de uma janela de app conhecido (pelo pacote, no Android), vale a janela:
 * o texto não troca (uma conversa ao lado ou um aviso com "Uber" não transforma uma oferta do 99 em Uber).
 * Sem janela (print ou foto sem pacote), vale o texto: inDrive, depois as marcas do 99, depois Uber. Vazio se não souber.
 * Igual a Oferta.appDaOferta (Android).
 */
export function appDaOferta(tudo, appDaJanela = "") {
  if (appDaJanela) return appDaJanela;
  if (/indrive/i.test(tudo)) return "inDrive";
  if (/\b99\s?(?:pop|poupa|negocia|comfort|top|moto|entrega|t[áa]xi)|negocia|\d\s*corridas\b|cpf[^\n]{0,20}verif/i.test(tudo)) return "99";
  if (/uber/i.test(tudo)) return "Uber";
  return "";
}

/**
 * O R$/km que o app mostra, o mais perto do preço lido.
 * doPreco: true quando não há outro preço entre os dois (então o R$/km é deste preço, e dá para confiar nele para corrigir o km).
 * Ex.: no 99, "R$95,51" (ganhos do dia) … "R$13,02 R$1,34/km": o R$1,34/km é do R$13,02, não dos R$95,51.
 */
function porKmDaTela(tudo, ini, fim) {
  let perto = null;
  for (const m of tudo.matchAll(POR_KM_NA_TELA)) {
    const a = m.index, b = m.index + m[0].length, dist = a >= fim ? a - fim : ini - b;
    if (!perto || dist < perto.dist) perto = { v: num(m[1]), a, b, dist };
  }
  if (!perto) return { v: 0, doPreco: false };
  const entre = (perto.a >= fim ? tudo.slice(fim, perto.a) : tudo.slice(perto.b, ini))
    .replace(/\+\s?R\$\s?[\d.,]+/g, "")              // "+R$ 13,75 incluído" não é outro preço
    .replace(/R\$\s?[\d.,]+\s*\/\s*[a-z]+/gi, "");   // nem "R$ 38,00/h"
  return { v: perto.v, doPreco: !/R\$\s?\d/.test(entre) };
}

/**
 * Lê a oferta a partir do texto do print (linhas na ordem da tela).
 * @param {string[]} linhas o texto da tela, linha a linha
 * @param {Array} _apps não é mais usado (o nome vem da janela ou do texto); fica para quem já chama assim
 * @param {string} appDaJanela o app da janela de onde o texto veio, se for conhecido (Android); vazio no print
 * @returns {{valor:number, buscaMin:number, buscaKm:number, viagemMin:number, viagemKm:number, km:number, min:number, destino:string, app:string, nota:string}|null}
 *
 * Passo a passo:
 * 1. Corrige os erros da foto e tira as linhas do nosso cartão.
 * 2. Só segue se houver uma palavra que só a tela de oferta tem.
 * 3. Acha os pares tempo + distância e o total do Uber ("33 min • 12.4 km • Est. de R$1,78/km").
 *    Com total, só contam os pares depois dele: o primeiro é a busca, o segundo a viagem. Sem total, idem; com um par só, ele é a viagem.
 * 4. O preço: o "R$" mais perto antes da busca; se não houver, até a viagem (nunca depois dela).
 * 5. Confere o km com o R$/km da tela; se não bater, corrige o km pelo R$/km do app (ou desiste, se o R$/km for de outro preço).
 */
const DUAS_NUMA_LINHA = /(?<!\+)R\$\s?\d{1,4},\d{2}(?!\s*\/).*?\d\s*min.*?\d\s*km\b.*?(?<!\+)R\$\s?\d{1,4},\d{2}(?!\d|\s*\/|\s*inclu).*?\d\s*min.*?\d\s*km\b/i;
export function leituraDaOferta(linhas = [], _apps = [], appDaJanela = "") {
  // 1. tira as linhas do nosso próprio cartão (a foto da tela pega ele por cima do app): "UBER · Ótima R$ 35,05…", "/hora", "/min"
  const ls = juntaPares(linhas.map((l) => corrigeFoto(String(l || "").replace(/\s+/g, " ").trim())).filter((l) => l && !NOSSO_CARTAO.test(l))), tudo = ls.join("\n");
  // 2. a tela da viagem em andamento ("Destino de Letícia", "6 min 1,8 km", os ganhos "R$ 35,05", "Solicitações de viagem pausadas") não é oferta
  if (!MARCA_DE_OFERTA.test(tudo.replace(PEDIDOS_PAUSADOS, ""))) return null;

  if (ls.some((l) => DUAS_NUMA_LINHA.test(l))) return null;   // duas corridas numa linha só: não dá para saber de quem é cada número

  // 3. pares tempo + distância: "6 min (3,0 km)", "6 min · 3,0 km", "3 min (800 m)", "1 h e 7 min (49.4 km)" = 67 min,
  //    "6 h • 397.9 km" = 360 min, 99 Negocia: "(7 min 1,8 km) Sesc Pompeia..." (o endereço vem na mesma linha)
  const todos = [], re = /(?:(\d{1,2})\s*h(?:oras?)?\b(?:\s*e)?\s*(?:(\d{1,3})\s*min(?:utos?)?)?|(\d{1,3})\s*min(?:utos?)?)\.?\s*[(·•-]?\s*\(?\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(km|m)\b\)?/gi;
  ls.forEach((l, i) => { for (const m of l.matchAll(re)) todos.push({ min: Number(m[1] || 0) * 60 + Number(m[2] || m[3] || 0), km: m[5].toLowerCase() === "m" ? Math.round(num(m[4]) / 100) / 10 : numKm(m[4]), linha: i, resto: l.slice(m.index + m[0].length).trim() }); });
  // um par longo demais para o km ("15 h 25 min 4,4 km" = 925 min) é a hora do relógio lida como tempo: não é busca nem viagem
  for (let k = todos.length - 1; k >= 0; k--) if (todos[k].min >= MIN_LONGO && todos[k].km / todos[k].min * 60 < KMH_MIN_LONGO) todos.splice(k, 1);
  // a foto perdeu o ponto do km: "19 min (114 km)" daria 360 km/h, então são 11,4
  for (const p of todos) if (p.min > 0 && Number.isInteger(p.km) && p.km >= 10 && p.km / p.min * 60 > KMH_MAX) p.km = r1(p.km / 10);
  // o mapa ou o Waze acima do cartão ("12 min 4,3 km"): o que vem antes do primeiro preço sai, se depois dele houver busca e viagem
  const lp = ls.findIndex((l) => PRECO_SOZINHO.test(l) && !LINHA_SEM_PRECO.test(l));
  if (lp >= 0 && todos.filter((p) => p.linha > lp).length >= 2) for (let k = todos.length - 1; k >= 0; k--) if (todos[k].linha < lp) todos.splice(k, 1);
  // uma corrida em cima da outra: a de trás aparece cortada (falta a busca ou a viagem). Vale a primeira que está inteira
  const precos = ls.map((l, i) => i).filter((i) => PRECO_SOZINHO.test(ls[i]) && !LINHA_SEM_PRECO.test(ls[i]));
  const doCartao = (k) => todos.filter((p) => p.linha > precos[k] && p.linha < (precos[k + 1] ?? Infinity)), inteira = (l) => l.length >= (l.some((p) => /est\.?\s*de/i.test(ls[p.linha])) ? 3 : 2);
  const c0 = precos.findIndex((_, n) => doCartao(n).length);   // os ganhos do dia no alto não têm busca nem viagem: não são cartão
  if (c0 >= 0 && !inteira(doCartao(c0))) {
    const k = precos.findIndex((_, n) => n > c0 && inteira(doCartao(n)));
    if (k > 0) for (let n = todos.length - 1; n >= 0; n--) if (todos[n].linha < precos[k]) todos.splice(n, 1);
  }
  // o total do Uber: a linha com "Est. de", ou um par com "•" logo acima de "R$2,38/km" (a foto quebra a linha).
  // Os pares antes dele (a navegação da viagem em andamento, por exemplo) não contam.
  let tot = todos.find((p) => /est\.?\s*de/i.test(ls[p.linha]) || (/^\s*R\$\s?\d{1,2},\d{1,2}\s*\/\s*km/i.test(ls[p.linha + 1] || "") && /•|·/.test(ls[p.linha]))) || null;
  let pares = tot ? todos.slice(todos.indexOf(tot) + 1) : todos.slice();
  // sem "Est. de": se o primeiro par é a soma dos dois seguintes, ele também é o total ("1 h e 3 min • 36.8 km" do Envios, "32 min · 6,9 km" do 99)
  if (!tot && pares.length >= 3 && Math.abs(pares[0].min - (pares[1].min + pares[2].min)) <= 2) tot = pares.shift();
  // só o total na tela (a busca e a viagem ainda não apareceram): ele vale como a viagem
  if (tot && !pares.length) { pares = [tot]; tot = null; }
  if (!pares.length) return null;
  // com total, um par só depois dele é a busca (o Uber mostra a busca antes da viagem); sem total, um par só é a viagem
  const [busca, viagem] = pares.length >= 2 ? [pares[0], pares[1]] : tot ? [pares[0], null] : [null, pares[0]];

  // 4. o preço é o "R$" mais perto ANTES da busca (o cartão fica embaixo; em cima, no mapa, há "R$ 0,00" dos ganhos e "+R$ 3,25" da dinâmica).
  //    Se não achar (ex.: um leitor de outro app por cima), procura depois, até a viagem: numa lista do 99, o preço do cartão de baixo não serve.
  const ate = pares[0].linha, fim = pares[Math.min(1, pares.length - 1)].linha;
  const ordem = [...Array(ate + 1).keys()].reverse().concat([...Array(Math.max(0, fim - ate)).keys()].map((k) => ate + 1 + k));
  const inicioDaLinha = []; ls.reduce((pos, l, i) => { inicioDaLinha[i] = pos; return pos + l.length + 1; }, 0);
  let valor = 0, precoIni = 0, precoFim = 0, linhaPreco = 0;
  for (const i of ordem) {
    if (valor) break;
    if (LINHA_SEM_PRECO.test(ls[i]) || /R\$\s?\d[\d.,]*\s*[-–a]\s*R\$/i.test(ls[i])) continue;   // saldo, ganhos, preço sugerido, faixa "R$ 16 - R$ 24"
    for (const m of ls[i].matchAll(/(\+?)\s?R\$\s?(\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?)(?!\d|,\d)/gi)) {
      const depois = ls[i].slice(m.index, m.index + m[0].length + 14), seguinte = ls[i].slice(m.index + m[0].length);
      const v = num(m[2].includes(",") ? m[2] : `${m[2]},00`);   // o inDrive mostra sem centavos ("R$ 20")
      if (!m[2].includes(",") && v >= 1000) continue;                                  // "R$ 1705" é "R$ 17,05" sem a vírgula: nenhum preço sem centavos passa de R$ 999
      if (m[1] || !(v > 0)) continue;                                                  // "+R$ 3,25" (dinâmica) e "R$ 0,00" (ganhos)
      if (/^\s*\//.test(seguinte) || /\/\s*(?:km|h\b|hora)|\spor\s|km aprox|inclu[ií]d/i.test(depois)) continue;   // por km, por hora, "R$1,59 por embarque", "incluído"
      if (/^\s*[a-zà-ú]{2,}/i.test(seguinte) && !/^\s*[O0o⊙]\s*x/i.test(seguinte)) continue;   // "R$1,27 Tarifa base..." (99); mas "R$33,32 Ox1,9" é o preço com o multiplicador
      if (/^(?:\s*R\$\s?\d[\d.,]*\w?){2,}\s*$/.test(ls[i])) continue;                 // "R$10,53 R$11,03 R$11,53": botões de contraoferta do 99
      valor = v; linhaPreco = i; precoIni = inicioDaLinha[i] + m.index; precoFim = precoIni + m[0].length; break;
    }
  }
  if (!(valor > 0) || valor > 5000) return null;

  // 5. km e minutos, conferidos com o R$/km que o app mostra
  const pk = porKmDaTela(tudo, precoIni, precoFim);
  const bate = (k) => pk.v > 0 && k > 0 && Math.abs(valor / k - pk.v) / pk.v <= TOLERANCIA_POR_KM;
  const soma = busca && viagem ? { km: r1(busca.km + viagem.km), min: busca.min + viagem.min } : null;
  let km, min, kmCorrigido = false;
  if (tot) {
    // o total manda. Se o R$/km não bater com ele, tenta a soma da busca com a viagem, e o total com o ponto perdido ("79 km" = 7.9)
    const opcoes = [{ km: tot.km, min: tot.min }, soma, { km: r1(tot.km / 10), min: tot.min }].filter(Boolean);
    // sem R$/km na tela: a soma, a não ser que uma das partes tenha perdido o ponto ("27 km" = 2,7) e com ele a soma dê o total
    const semPonto = soma && [r1(busca.km / 10 + viagem.km), r1(busca.km + viagem.km / 10)].some((k) => Math.abs(k - tot.km) <= 0.2);
    const ok = pk.v ? opcoes.find((o) => bate(o.km)) : semPonto && Math.abs(soma.km - tot.km) > 0.2 ? opcoes[0] : soma || opcoes[0];
    if (ok) ({ km, min } = ok);
    else if (pk.doPreco) { km = r1(valor / pk.v); min = tot.min; kmCorrigido = true; if (longeDemais(km, soma ? soma.km : tot.km)) return null; }   // nenhum bate: vale o km do próprio app (valor ÷ R$/km); os minutos do total
    else return null;
  } else {
    km = soma ? soma.km : r1(viagem.km); min = soma ? soma.min : viagem.min;
    if (pk.v && !bate(km)) {
      if (pk.doPreco) { const lido = km; km = r1(valor / pk.v); kmCorrigido = true; if (longeDemais(km, lido)) return null; }   // a foto leu o km errado: vale o km do próprio app; os minutos ficam
      else return null;                        // o R$/km é de outro preço (ex.: ganhos do dia lidos como preço): melhor não mostrar
    }
  }
  if (!(km > 0)) return null;
  if (!tot && !busca && !pk.v && /\buber\s?x?|comfort|black|priority|envios/i.test(tudo)) return null;   // o Uber mostra sempre a busca e a viagem: com um trecho só e sem nada para conferir, falta uma linha
  // minutos e km que não cabem numa corrida (ex.: 20,2 km em 3 min, quando a foto perdeu o segundo trecho): melhor não mostrar do que mostrar R$/hora falso
  if (min > 0 && km / min * 60 > (kmCorrigido ? KMH_MAX_KM_CORRIGIDO : KMH_MAX)) return null;
  // o app vem do cartão lido (do preço até o botão), não da tela toda: no tablet com Uber e 99 lado a lado o texto tem os dois cartões
  let fimBloco = (viagem || pares[0]).linha + 3;
  for (let i = (viagem || pares[0]).linha + 1; i < ls.length; i++) if (/^(?:tenho interesse|aceitar|selecionar)/i.test(ls[i])) { fimBloco = i; break; }
  const app = appDaOferta(ls.slice(Math.max(0, linhaPreco - 2), fimBloco + 1).join("\n"), appDaJanela) || appDaOferta(tudo, appDaJanela);
  if (!pk.v && (valor / km > POR_KM_MAX || valor / km < POR_KM_MIN)) return null;   // sem R$/km na tela e conta absurda: leitura errada
  // a busca fica como foi lida (se couber no total) e a viagem é o resto: busca + viagem = km e minutos mostrados
  const buscaKm = busca && busca.km <= km ? busca.km : 0, buscaMin = busca && busca.min <= min ? busca.min : 0;

  // destino: a(s) linha(s) logo depois do par da viagem, até um botão (Selecionar, Aceitar) ou outro número
  const dest = [];
  if (viagem) {
    if (viagem.resto && viagem.resto.length >= 3 && !FIM_DO_ENDERECO.test(viagem.resto)) dest.push(viagem.resto);   // 99 Negocia: o endereço começa na mesma linha
    for (let i = viagem.linha + 1; i < ls.length && dest.length < 3; i++) {
      const l = ls[i];
      if (FIM_DO_ENDERECO.test(l) || /R\$/.test(l) || /\d+\s*min/i.test(l)) break;
      if (l.length >= 3) dest.push(l);
    }
  }
  return { valor, buscaMin, buscaKm, viagemMin: min - buscaMin, viagemKm: r1(km - buscaKm), km, min, destino: dest.join(", ").replace(/\s*,\s*,/g, ","), app, nota: notaDoPassageiro(ls) };
}

/** Link do Google Maps para o destino (lá dá para abrir o Street View). */
export const linkDoDestino = (destino) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destino)}`;

/** O texto do print, em linhas, lido no aparelho. deps: { carregaLeitor, preparaImagem } de leitor.js. */
export async function textoDoPrint(arquivo, deps) {
  const T = await deps.carregaLeitor(); let w;
  try { w = await T.createWorker("por", 1); } catch { throw new Error("leitor-indisponivel"); }
  try {
    const tela = await deps.preparaImagem(arquivo);
    const { data } = await w.recognize(tela);
    return String(data?.text || "").split("\n");
  } finally { await w.terminate(); }
}

const RUA = /(?:^|,\s*|\s)((?:R\.|Rua|Av\.?|Avenida|Al\.|Alameda|Estr\.|Estrada|Rod\.|Rodovia|P[çc]a\.?|Pra[çc]a|Travessa|Tv\.|Largo|Viela|Via|Pq\.)\s[^,]+?)\s*(?:,\s*(\d{1,5}[A-Za-z]?)\b)?(?=,|$)/i;
/** Endereço para o Waze: só a rua, o número e a cidade ("Rua das Violetas, 158, Hortolândia"), sem bairro. Igual a Oferta.paraWaze (Android). */
export function enderecoParaWaze(end) {
  const t = String(end || "").replace(/\s+/g, " ").replace(/\s*,\s*(,\s*)+/g, ", ").trim();
  const m = t.match(RUA);
  if (!m) return t;
  const rua = m[1].trim();
  let num = m[2];
  if (!num) { const n = t.slice(m.index + m[0].length).match(/^\s*,?\s*(\d{1,5})\b/); if (n) num = n[1]; }
  const partes = t.split(",");
  const cidade = partes[partes.length - 1].replace(/\d.*/, "").replace(/^\s*-\s*/, "").trim();
  let r = rua;
  if (num) r += ", " + num;
  if (cidade.length >= 3 && !rua.toLowerCase().includes(cidade.toLowerCase())) r += ", " + cidade;
  return r;
}
/** Link que abre o Waze já navegando para o endereço. */
export const linkDoWaze = (end) => "https://waze.com/ul?q=" + encodeURIComponent(enderecoParaWaze(end)) + "&navigate=yes";
