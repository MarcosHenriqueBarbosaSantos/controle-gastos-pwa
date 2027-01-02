/* ---------- Preço de partida da lista de mercado (contas puras; testes em tests/v421-precos.test.mjs) ----------
   Serve para responder "quanto sai e onde" antes de a pessoa anotar qualquer preço. O preço que ela pagou ou anotou vale sempre mais.
   TABELA: Procon-SP, Monitoramento on-line de preços de itens essenciais, coleta de 15 a 17/12/2025 (mesma marca e mesmo tamanho em 12 sites).
   O Procon permite reproduzir citando a fonte e PROÍBE usar em publicidade: não leve estes números para o site, arte ou anúncio.
   Cada linha é uma marca; cada coluna, um mercado de REDES; 0 = não tinha. Edição nova: troque a tabela, PESQUISA e rode os testes. */
import { normalizaNome, arredonda } from "./mercado.js";
import { INGREDIENTES } from "./receitas.js";

export const PESQUISA = { fonte: "Procon-SP", quando: "dezembro de 2025", link: "https://www.procon.sp.gov.br/wp-content/uploads/2026/01/Relat_monitor_itens_essenciais_dez_2025.pdf" };
export const REDES = ["Andorinha", "Atacadão", "Carrefour", "Bergamini", "Extra", "Hirota", "Mambo", "Nagumo", "Pão de Açúcar", "Sonda", "Tenda", "Trimais"];
export const TABELA = {
  arroz: [[19.98,17.85,0,18.75,23.99,24.98,22.98,18.9,24.99,0,18.99,16.98], [32.98,27,29.99,0,32.99,35.98,34.49,0,0,37.29,0,33.98], [0,15.65,16.98,0,0,0,0,0,20.99,0,15.49,0]],
  feijao: [[6.78,6.05,6.19,0,7.39,7.98,7.19,6.5,0,5.69,5.8,6.78], [5.79,5.8,5.99,0,6.39,0,7.59,0,0,7.47,5.59,6.48], [0,0,0,0,7.39,0,0,6.59,6.99,0,0,0]],
  acucar: [[4.78,3.69,4.19,4.58,5.09,5.48,5.39,4.69,5.69,5.93,4.39,4.78], [3.79,0,0,3.85,4.59,0,0,3.59,4.29,0,3.59,0], [3.98,4.5,3.99,4.28,4.79,0,5.69,4.55,5.49,5.71,0,4.58]],
  cafe: [[32.98,35.78,35.09,31.98,37.49,32.98,32.99,32.9,40.99,43.98,32.39,35.98], [26.98,32.88,28.9,33.98,35.99,29.98,30.99,32.9,39.99,29.98,33.89,34.98], [35.78,33.98,0,28.99,37.99,34.98,32.99,33.65,40.99,39.58,33.9,35.78]],
  trigo: [[3.99,0,0,4.38,6.19,0,5.99,5.49,7.19,0,0,5.98], [6.48,4.99,0,5.99,6.19,7.38,0,6.49,6.89,7.69,5.29,6.48], [8.49,0,8.49,8.49,9.39,8.98,0,9.79,9.99,10.22,5.99,9.48]],
  mandioca: [[8.99,0,8.99,9.98,0,10.98,10.49,11.49,0,9.01,5.79,0], [0,0,0,0,0,8.48,0,7.98,0,7.69,0,0], [6.48,0,0,6.99,7.49,0,0,5.98,7.89,0,0,5.98]],
  batata: [[4.99,0,7.99,3.98,5.99,6.98,8.49,3.98,8.99,9.43,4.29,2.99]],
  cebola: [[3.49,0,5.99,2.98,3.98,4,4.99,3.49,5.98,4.06,2.59,2.99]],
  alho: [[19.9,0,14.9,29.8,16.87,50,29.98,24.98,49.87,0,16.9,19.9]],
  ovos: [[8.99,7.99,0,11.99,14.9,15.98,12.98,9.58,14.9,0,7.89,10.28]],
  margarina: [[5.69,4.98,4.79,5.49,5.99,5.98,6.59,5.59,5.39,6,4.89,5.48], [5.69,3.8,4.19,4.99,5.99,5.98,6.39,5.39,5.99,5.67,4.49,0], [0,5.8,0,6.39,0,7.88,0,7.98,0,0,0,6.98]],
  extrato: [[2.99,0,3.09,4.29,0,0,0,3.79,0,0,0,3.28], [6.59,0,4.19,0,7.29,0,0,6.29,5.49,5.49,4.19,0], [8.69,0,7.89,7.99,8.79,9.78,0,7.49,9.39,9.78,8.4,0]],
  oleo: [[8.19,8.39,9.09,7.98,9.19,8.98,9.98,7.65,9.29,0,8.25,7.68], [8.29,0,9.39,8.35,9.09,9.28,10.49,7.69,9.19,10.88,8.25,8.29], [7.68,8.49,8.78,6.85,8.89,0,0,0,8.99,10.86,8.29,8.19]],
  leite: [[3.99,4.05,0,3.85,4.29,4.98,4.99,3.98,4.39,5.45,4.45,5.38], [4.19,3.89,0,0,0,4.98,4.99,0,4.99,0,4.29,0], [3.99,3.95,4.38,0,3.99,5.98,3.99,4.39,3.99,5.49,0,4.98]],
  paoforma: [[9.79,7.89,7.99,8.95,11.49,10.98,10.98,8.98,11.29,11.28,8.19,0], [6.98,7.98,9.39,8.99,11.9,11.48,9.59,8.49,9.99,9.69,7.45,9.79], [6.89,4.99,0,0,0,0,0,6.98,0,5.99,4.95,7.89]],
  macarrao: [[2.99,3.59,4.19,2.99,3.89,4.88,4.39,3.79,4.29,4.28,2.99,3.28], [3.59,2.99,0,3.89,0,0,5.39,0,0,0,2.89,0], [5.38,3.79,0,4.29,4.59,0,0,4.29,4.49,4.94,4.19,5.38]],
  biscoito: [[3.49,3.59,3.39,3.99,4.15,4.58,2.99,2.98,4.19,4.17,0,3.78], [2.99,2.39,0,2.99,0,0,0,0,0,4.02,2.95,0], [4.39,0,0,3.99,0,0,0,4.49,0,0,0,4.28]],
  contrafile: [[49.9,0,49.99,55.98,61.9,52.98,74.98,49.98,0,62.69,47.9,64.8]],
  acem: [[32.9,0,0,26.98,43.9,44.8,59.98,41.98,44.9,36.99,36.5,32.9]],
  salsicha: [[10.98,0,15.98,13.98,14.9,0,0,9.98,0,8.78,9.9,14.98], [16.98,0,0,14.98,15.9,20.98,0,15.39,14.9,18.92,12.5,0], [0,0,0,14.98,18.78,0,0,13.98,17.09,0,12.89,12.98]],
  linguica: [[21.98,0,0,19.98,30.5,29.98,24.98,21.79,30.9,25.9,19.9,27.9], [24.98,0,35.29,18.98,27.5,26.98,29.98,18.79,31.5,23.9,21.9,24.98], [23.98,0,0,21.48,35.9,0,0,0,34.5,22.6,0,23.98]],
  sabaopo: [[12.99,12.99,0,11.99,16.49,16.48,18.49,0,18.49,15.89,14.6,14.99], [8.99,9.49,11.29,11.99,12.79,13.98,0,11.98,13.29,0,9.85,12.99], [13.99,9.9,0,10.99,0,13.98,0,10.98,13.79,13.74,10.99,9.99]],
  sabaobarra: [[3.99,2.79,3.59,3.99,3.69,4.78,4.59,5.75,3.59,0,2.9,3.99], [3.65,2.95,0,4.29,0,3.98,0,0,0,4.61,0,3.99], [0,0,0,0,3.39,0,0,3.89,3.99,0,2.55,4.49]],
  sanitaria: [[4.39,0,3.59,0,0,4.98,0,4.39,0,0,0,0], [3.99,0,0,0,0,0,0,3.45,0,0,0,3.89], [4.89,0,3.29,4.29,4.99,5.68,4.69,0,4.89,4.29,0,4.99]],
  amaciante: [[7.99,6.55,8.78,8.99,10.49,10.98,10.98,8.9,11.29,11.98,0,9.9], [10.99,7.99,9.78,9.98,8.39,11.98,0,10.98,11.98,14.28,9.35,9.99], [6.99,0,0,0,7.49,0,0,6.98,0,0,6.65,0]],
  detergente: [[2.59,2.45,2.29,2.29,2.89,2.88,3.09,2.39,2.79,2.69,2.35,2.59], [2.99,2.39,0,2.09,2.99,3.28,3.29,2.59,0,2.89,0,3.49], [0,1.85,0,0,0,1.98,0,1.98,0,0,0,0]],
  multiuso: [[5.79,3.95,5.69,7.99,6.17,0,6.79,4.45,6.36,4.59,4.29,4.99], [3.89,0,0,3.99,0,0,0,2.19,0,0,0,3.89], [2.99,4.79,5.69,0,0,0,7.19,0,0,6.92,0,0]],
  papel: [[9.9,9.42,14.09,8.99,8.59,10.98,11.98,10.98,11.49,0,7.5,9.9], [8.49,6.51,6.49,0,0,9.98,0,8.98,0,10.88,0,8.99]],
  dental: [[5.99,4.58,5.09,5.49,4.89,0,5.89,5.49,5.49,5.38,5.29,4.99], [4.99,3.8,4.32,4.39,0,0,0,4.49,0,0,5.8,0], [4.99,5.29,4.99,4.99,6.69,0,0,5.98,0,5.48,0,5.99]],
  sabonete: [[2.49,3.99,2.69,2.49,2.89,0,2.49,2.49,2.79,3.88,3.39,3.99], [2.99,2.15,2.89,2.99,3.89,3.98,4.19,0,3.99,4.05,2.59,3.59], [2.29,1.79,0,2.29,0,3.98,4.69,0,0,0,1.99,0]]
};
/* Como a pessoa escreve → o item. A ordem importa: o mais específico vem antes ("batata palha" não é batata).
   [como se escreve, item da TABELA ou "", item das receitas ou preço de partida nosso (estimativa)] */
const NOMES = [
  [/^batatas? (palha|chips)/, "", 9], [/batata[- ]doce/, "", "batatadoce"], [/^batatas?( inglesa)?$/, "batata", "batata"],
  [/^(pao|paes) de forma integral/, "", "formaint"], [/^(pao|paes) de forma/, "paoforma", "forma"], [/^(pao|paes) de (cachorro|hot ?dog)/, "", 8], [/^(pao|paes) de hamburguer/, "", "hamb"], [/^(pao|paes)( frances)?$/, "", "pao"],
  [/^manteiga/, "", 12], [/^margarina/, "margarina", "margarina"], [/^cafe/, "cafe", "cafe"], [/^leites? condensado/, "", "leitecond"], [/^leites? de coco/, "", "leitecoco"], [/^leites?( integral| desnatado| semidesnatado| uht)?( 1 ?l(itro)?)?$/, "leite", "leite"], [/^acucar/, "acucar", "acucar"],
  [/^peitos? de frango|^(file|files) de frango/, "", "peito"], [/^(coxa|sobrecoxa|frango)/, "", "frango"], [/^carnes? (suina|de porco)|^bisteca/, "", "bisteca"], [/^contra ?file/, "contrafile", ""], [/^carnes? moida/, "", "moida"], [/^(carnes?( bovina| de vaca| vermelha)?|acem)$/, "acem", "acem"], [/^costela/, "", "costela"],
  [/^linguicas? calabresa/, "", "calabresa"], [/^linguicas?/, "linguica", "calabresa"], [/^salsichas?/, "salsicha", "salsicha"],
  [/^arroz integral/, "", "arrozint"], [/^arroz/, "arroz", "arroz"], [/^feijao preto/, "", "feijaopreto"], [/^feijao/, "feijao", "feijao"], [/^(macarrao|espaguete|massa)/, "macarrao", "macarrao"], [/^extratos? de tomate/, "extrato", ""], [/^molhos? de tomate/, "", "molho"], [/mandioca$|^farofa/, "mandioca", "mandiocaf"], [/^farinha( de trigo)?$/, "trigo", "trigo"],
  [/^maionese/, "", 8], [/^milho( verde)?( em lata)?$/, "", "milho"], [/^ovos?( branco| vermelho)?$/, "ovos", "ovo"], [/^tomates?$/, "", "tomate"], [/^cebolas?$/, "cebola", "cebola"], [/^alhos?$/, "alho", "alho"], [/^alface/, "", "alface"], [/^limao|^limoes/, "", "limao"], [/^cheiro verde|^salsinha|^cebolinha/, "", 4],
  [/^oleo/, "oleo", "oleo"], [/^sal( refinado| fino)?$/, "", 3], [/^temperos?/, "", 5], [/^(ketchup|catchup)/, "", 8], [/^mostarda/, "", "mostarda"], [/^aguas? mineral|^agua$/, "", 3], [/^(refrigerante|coca|guarana)/, "", 9], [/^sucos?/, "", 7],
  [/^papel higienico/, "papel", ""], [/^guardanapos?/, "", 4], [/^sabao em po/, "sabaopo", ""], [/^sabao( em (pedra|barra))?/, "sabaobarra", ""], [/^detergentes?/, "detergente", ""], [/^(desinfetante|coala)/, "", 7], [/^agua sanitaria|^candida/, "sanitaria", ""], [/^amaciante/, "amaciante", ""], [/^copos? descartave/, "", 6], [/^panos? de chao/, "", 7],
  [/^(creme dental|pasta de dente)/, "dental", ""], [/^sabonetes?/, "sabonete", ""], [/^(biscoito|bolacha) (de )?agua e sal/, "biscoito", ""], [/^(veja|limpador|multiuso)/, "multiuso", ""],
];
const PELO_NOME = new Map(Object.entries(INGREDIENTES).flatMap(([k, i]) => [i.nome, i.curto].map((n) => [normalizaNome(n), k])));
/** O item como está na NOMES, sem a medida do fim ("arroz 5 kg", "água mineral 1,5 L"). */
const limpa = (nome) => normalizaNome(nome).replace(/( \d+)+ ?(kg|g|ml|l|litros?|un|unidades?|gramas?|quilos?)$/, "").trim();
const entrada = (nome) => { const a = normalizaNome(nome), b = limpa(nome); return NOMES.find(([re]) => re.test(a) || re.test(b)) || null; };
const media = (l) => { const v = l.filter((x) => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
/** A medida escrita no nome, em g ou ml ("5kg" → 5000), ou 0. */
const tamanho = (nome) => { const m = /(\d+(?:[.,]\d+)?)\s*(kg|quilos?|g|gramas?|l|litros?|ml)\b/i.exec(String(nome || "")); return m ? Number(m[1].replace(",", ".")) * (/^(kg|q|l)/i.test(m[2]) ? 1000 : 1) : 0; };
/** Preço de partida de um item (em reais, a embalagem comum ou o quilo), ou 0 se o app não conhece. */
export function precoDePartida(nome) {
  const e = entrada(nome), k = e ? e[2] : PELO_NOME.get(normalizaNome(nome)) || PELO_NOME.get(limpa(nome));
  if (typeof k === "number") return k;
  const i = k ? INGREDIENTES[k] : null, t = e?.[1] ? TABELA[e[1]] : null;
  if (i && (i.fonte === "p" || !t)) { const g = tamanho(nome); return g > 0 && /^(g|ml)$/.test(i.med) && i.vem > 0 ? arredonda(i.preco * g / i.vem) : i.preco; }   // "arroz 5 kg" são cinco pacotes de 1 kg
  return t ? arredonda(media(t.map(media))) : i?.preco || 0;
}
/**
 * Em que rede ESTA lista costuma sair mais barata, pela pesquisa. Cada item compara a mesma marca: preço ali ÷ média daquela marca em todos os sites.
 * A média dos itens pesa pelo preço (arroz pesa mais que sabonete). Só entra rede que tenha ao menos 60% dos itens pesquisados; menos de 5 itens, não responde.
 * Devolve null ou { n, de, redes: [{ nome, pct }] }, pct = quantos % abaixo (+) ou acima (−) da média, da mais barata para a mais cara.
 */
/** O valor estimado da lista numa rede: o preço médio com a diferença que a pesquisa achou. */
export const naRede = (total, pct) => Math.round(total * (100 - pct)) / 100;
export function redesParaALista(itens) {
  const ks = [...new Set((itens || []).map((x) => entrada(x?.nome)?.[1]).filter(Boolean))], de = (itens || []).length; if (ks.length < 5) return null;
  const redes = REDES.map((nome, j) => {
    let soma = 0, peso = 0, n = 0;
    for (const k of ks) { const r = TABELA[k].filter((l) => l[j] > 0).map((l) => l[j] / media(l)), m = media(TABELA[k].map(media)); if (!r.length) continue; soma += media(r) * m; peso += m; n++; }
    return n >= ks.length * 0.6 ? { nome, n, pct: Math.round((1 - soma / peso) * 100) } : null;
  }).filter(Boolean).sort((a, b) => b.pct - a.pct || b.n - a.n);
  return redes.length > 1 && redes[0].pct > 0 ? { n: ks.length, de, redes } : null;
}
