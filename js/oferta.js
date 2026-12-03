/**
 * "Essa corrida vale?" lida da tela: o texto de um print da oferta (Uber, 99, inDrive) vira valor, busca, viagem e destino.
 * A conta (por km, por hora, por minuto e a cor da faixa) fica em motorista.js (corridaVale); aqui só a leitura.
 */

/** Onde o endereço acaba: botões, a nota do passageiro, paradas e avisos do cartão. */
export const FIM_DO_ENDERECO = /^(selecionar|aceitar|recusar|confirmar|ver |tenho interesse|iniciar naveg|verificado|reserva\b|viagem longa|caso voc|\d+\s*parada|[★*]|\d,\d{2}\s*[·(]|\d+\s*minutos do destino|confirma[çc][ãa]o)/i;
const num = (t) => Number(String(t).replace(/\./g, "").replace(",", "."));
const numKm = (t) => Number(String(t).replace(",", "."));   // "3,0 km" / "17.0 km": aqui o ponto é decimal

/**
 * Lê a oferta a partir do texto do print (linhas na ordem da tela).
 * - valor: o primeiro "R$ 12,34" que não é "/km" nem "por km" (o valor da corrida vem antes do resto);
 * - pares "6 min (3,0 km)" ou "6 min · 3,0 km": o primeiro é a busca (até o passageiro), o segundo a viagem;
 *   com um par só, ele é a viagem;
 * - destino: a(s) linha(s) logo depois do par da viagem, até um botão (Selecionar, Aceitar) ou outro número.
 * @returns {{valor:number, buscaMin:number, buscaKm:number, viagemMin:number, viagemKm:number, km:number, min:number, destino:string, app:string}|null}
 */
/** A nota do passageiro: "★ 4,92", "4,92 ★", "4.95 (120)", "4,88 · Verificado". Vazio se não houver. */
export const NOTA = /(?:[★*]\s*([1-5][.,]\d{1,2})\b|\b([1-5][.,]\d{2})\s*(?:[★*·(]|$))/;
export function notaDoPassageiro(ls) {
  for (const l of ls) { if (/R\$|\bkm\b|\bmin\b/i.test(l)) continue; const m = l.match(NOTA); if (m) return (m[1] || m[2]).replace(".", ","); }
  return "";
}
/** Palavras que só a tela de oferta tem (Uber, 99, inDrive). */
export const MARCA_DE_OFERTA = /aceit|selecionar|tenho interesse|confirmar|recusar|negocia|corridas|est\.?\s*de\s*r\$|\/\s*km|por deslocamento|inclu[ií]d|exclusivo|verificado|perfil (?:premium|essencial)|ofert|solicita/i;
/** Linhas do nosso cartão, que a foto da tela pega por cima do app. */
export const NOSSO_CARTAO = /(?:[ÓO]tima|Mediana|Ruim)\s+R\$|^(?:UBER|99|INDRIVE)\s*[·.•-]|^\s*\/\s*(?:hora|min)\s*$/;
/** O app de corrida às vezes quebra "(7 min" e "2,2 km)" em duas linhas: junta de volta. */
export function juntaPares(ls) {
  const out = [];
  for (let i = 0; i < ls.length; i++) {
    if (i + 1 < ls.length && /\b\d{1,3}\s*min(?:utos?)?\.?\s*[(·•-]?\s*$/i.test(ls[i]) && /^[(·•-]?\s*\(?\s*\d{1,4}(?:[.,]\d{1,2})?\s*k?m\b/i.test(ls[i + 1])) { out.push(ls[i] + " " + ls[i + 1]); i++; }
    else out.push(ls[i]);
  }
  return out;
}
export function leituraDaOferta(linhas = [], apps = []) {
  // tira as linhas do nosso próprio cartão (a foto da tela pega ele por cima do app): "UBER · Ótima R$ 35,05…", "/hora", "/min"
  const ls = juntaPares(linhas.map((l) => String(l || "").replace(/\s+/g, " ").trim()).filter((l) => l && !NOSSO_CARTAO.test(l))), tudo = ls.join("\n");
  // só é oferta se tiver algo que só a tela de oferta tem (botão, "Est. de R$/km", "corridas", "incluído"...);
  // a tela da viagem em andamento ("Destino de Letícia", "6 min 1,8 km" e os ganhos "R$ 35,05") não é oferta
  if (!MARCA_DE_OFERTA.test(tudo)) return null;
  let valor = 0;
  // pares tempo + distância: "6 min (3,0 km)", "6 min · 3,0 km", "3 min (800 m)"
  // com horas: "1 h e 7 min (49.4 km)" são 67 minutos
  // horas: "1 h e 7 min (49.4 km)" = 67 min; "6 h • 397.9 km" = 360 min. 99 Negocia: "(7 min 1,8 km) Sesc Pompeia..." (o endereço vem na mesma linha)
  const pares = [], re = /(?:(\d{1,2})\s*h(?:oras?)?\b(?:\s*e)?\s*(?:(\d{1,3})\s*min(?:utos?)?)?|(\d{1,3})\s*min(?:utos?)?)\.?\s*[(·•-]?\s*\(?\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(km|m)\b\)?/gi;
  ls.forEach((l, i) => { for (const m of l.matchAll(re)) pares.push({ min: Number(m[1] || 0) * 60 + Number(m[2] || m[3] || 0), km: m[5].toLowerCase() === "m" ? Math.round(num(m[4]) / 100) / 10 : numKm(m[4]), linha: i, resto: l.slice(m.index + m[0].length).trim() }); });
  // o preço é o "R$" mais perto ANTES do primeiro par (o cartão fica embaixo; em cima, no mapa, há "R$ 0,00" dos ganhos e "+R$ 3,25" da dinâmica).
  // Não vale: adicional (+R$), por km, por hora, "incluído" e zero. O inDrive mostra sem centavos ("R$ 20").
  // Uber (2026): a primeira linha é o total "31 min · 8,7 km" e depois vêm a busca e a viagem. Se o primeiro par é a soma dos dois seguintes, ele sai.
  // Também sai quando a linha dele tem "Est. de" (a foto às vezes lê "17.6 km" como "176 km", e a soma não bate).
  if (pares.length >= 3 && ((Math.abs(pares[0].min - (pares[1].min + pares[2].min)) <= 2 && Math.abs(pares[0].km - (pares[1].km + pares[2].km)) <= 0.3) || /est\.?\s*de/i.test(ls[pares[0].linha]) || Math.abs(pares[0].min - (pares[1].min + pares[2].min)) <= 2)) pares.shift();
  // procura de baixo para cima a partir da busca; se não achar (ex.: um leitor de outro app por cima), procura até a viagem
  const ate = pares.length ? pares[0].linha : ls.length - 1, fim = pares.length ? pares[pares.length - 1].linha : ls.length - 1;
  const ordem = [...Array(ate + 1).keys()].reverse().concat([...Array(Math.max(0, fim - ate)).keys()].map((k) => ate + 1 + k));
  for (const i of ordem) {
    if (valor) break;
    const achados = [...ls[i].matchAll(/(\+?)\s?R\$\s?(\d{1,4}(?:\.\d{3})*(?:,\d{2})?)(?!\d|,\d)/gi)];
    for (const m of achados) {
      const depois = ls[i].slice(m.index, m.index + m[0].length + 14), v = num(m[2].includes(",") ? m[2] : `${m[2]},00`);
      const seguinte = ls[i].slice(m.index + m[0].length);
      if (m[1] || !(v > 0) || /^\s*\//.test(seguinte) || /\/\s*(?:km|h\b|hora)|\spor\s|km aprox|inclu[ií]d/i.test(depois) || /^\s*[a-zà-ú]{2,}/i.test(seguinte)) continue;   // "R$1,27 Tarifa base..." (99) não é o preço   // "R$1,59 por embarque distante" (99) não é o preço
      valor = v; break;
    }
  }
  if (!(valor > 0) || !pares.length) return null;
  const busca = pares.length >= 2 ? pares[0] : { min: 0, km: 0, linha: -1 }, viagem = pares.length >= 2 ? pares[1] : pares[0];
  const dest = [];
  if (viagem.resto && viagem.resto.length >= 3 && !FIM_DO_ENDERECO.test(viagem.resto)) dest.push(viagem.resto);   // 99 Negocia: o endereço começa na mesma linha
  for (let i = viagem.linha + 1; i < ls.length && dest.length < 3; i++) {
    const l = ls[i];
    if (FIM_DO_ENDERECO.test(l) || /R\$/.test(l) || /\d+\s*min/i.test(l)) break;
    if (l.length >= 3) dest.push(l);
  }
  const lower = tudo.toLowerCase(), app = apps.find((a) => lower.includes(String(a).toLowerCase())) || (/\b99\b/.test(tudo) ? "99" : /uber/i.test(tudo) ? "Uber" : /indrive/i.test(tudo) ? "inDrive" : "");
  const km = Math.round((busca.km + viagem.km) * 10) / 10, min = busca.min + viagem.min;
  return { valor, buscaMin: busca.min, buscaKm: busca.km, viagemMin: viagem.min, viagemKm: viagem.km, km, min, destino: dest.join(", ").replace(/\s*,\s*,/g, ","), app, nota: notaDoPassageiro(ls) };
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
