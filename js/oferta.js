/**
 * "Essa corrida vale?" lida da tela: o texto de um print da oferta (Uber, 99, inDrive) vira valor, busca, viagem e destino.
 * A conta (por km, por hora, por minuto e a cor da faixa) fica em motorista.js (corridaVale); aqui só a leitura.
 */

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
export function leituraDaOferta(linhas = [], apps = []) {
  const ls = linhas.map((l) => String(l || "").replace(/\s+/g, " ").trim()).filter(Boolean), tudo = ls.join("\n");
  let valor = 0;
  for (const l of ls) {
    const m = l.match(/R\$\s?(\d{1,4}(?:\.\d{3})*,\d{2})(?!\s*\/?\s*(?:km|por km))/i);
    if (m && !/\/\s*km|por km|km aprox/i.test(l.slice(m.index, m.index + m[0].length + 12))) { valor = num(m[1]); break; }
  }
  const pares = [], re = /(\d{1,3})\s*(?:min(?:utos?)?)\.?\s*[(·•-]?\s*\(?\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*km\)?/gi;
  ls.forEach((l, i) => { for (const m of l.matchAll(re)) pares.push({ min: Number(m[1]), km: numKm(m[2]), linha: i }); });
  if (!(valor > 0) || !pares.length) return null;
  // Uber (2026): a primeira linha é o total "31 min · 8,7 km" e depois vêm a busca e a viagem. Se o primeiro par é a soma dos dois seguintes, ele sai.
  if (pares.length >= 3 && Math.abs(pares[0].min - (pares[1].min + pares[2].min)) <= 2 && Math.abs(pares[0].km - (pares[1].km + pares[2].km)) <= 0.3) pares.shift();
  const busca = pares.length >= 2 ? pares[0] : { min: 0, km: 0, linha: -1 }, viagem = pares.length >= 2 ? pares[1] : pares[0];
  const dest = [];
  for (let i = viagem.linha + 1; i < ls.length && dest.length < 2; i++) {
    const l = ls[i];
    if (/^(selecionar|aceitar|recusar|confirmar|ver )/i.test(l) || /R\$/.test(l) || /\d+\s*min/i.test(l)) break;
    if (l.length >= 4) dest.push(l);
  }
  const lower = tudo.toLowerCase(), app = apps.find((a) => lower.includes(String(a).toLowerCase())) || (/\b99\b/.test(tudo) ? "99" : /uber/i.test(tudo) ? "Uber" : /indrive/i.test(tudo) ? "inDrive" : "");
  const km = Math.round((busca.km + viagem.km) * 10) / 10, min = busca.min + viagem.min;
  return { valor, buscaMin: busca.min, buscaKm: busca.km, viagemMin: viagem.min, viagemKm: viagem.km, km, min, destino: dest.join(", ").replace(/\s*,\s*,/g, ","), app };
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
