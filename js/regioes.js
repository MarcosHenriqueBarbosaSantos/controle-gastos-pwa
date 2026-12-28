/**
 * Regiões de São Paulo na tela "Onde rodar" e na página pública /eventos: em qual região fica cada lugar, os horários que costumam ser melhores
 * e a imagem e o texto para mandar nos grupos. Os horários são costume da cidade, não medição: a tela sempre diz "costuma".
 */
import { distM } from "./mapa.js";
import { emLinhas, coracao, COR, fonte } from "./postal.js";
import { linkWaze } from "./onde-rodar.js";

export const REGIOES = [["todas", "Todas as regiões"], ["centro", "Centro e Paulista"], ["oeste", "Zona Oeste"], ["norte", "Zona Norte"], ["sul", "Zona Sul"], ["leste", "Zona Leste"],
  ["osasco", "Osasco, Barueri e Cajamar"], ["taboao", "Taboão, Embu e Cotia"], ["abc", "ABC e Diadema"], ["guarulhos", "Guarulhos e Alto Tietê"], ["interior", "Interior"], ["praia", "Praia"]];
export const nomeDaRegiao = (k) => (REGIOES.find((r) => r[0] === k) || REGIOES[0])[1];

/** Pontos de referência: um lugar da Grande SP é da região do ponto mais perto. */
const REF = { centro: [[-23.5475, -46.6400], [-23.5614, -46.6560], [-23.5720, -46.6430]], oeste: [[-23.5614, -46.7016], [-23.5255, -46.6760], [-23.5700, -46.7300], [-23.5270, -46.7050]],
  norte: [[-23.5120, -46.6250], [-23.4960, -46.6900], [-23.4800, -46.6030]], sul: [[-23.6030, -46.6650], [-23.6540, -46.7090], [-23.6440, -46.6410], [-23.7010, -46.6970], [-23.6000, -46.7200], [-23.5874, -46.6576]],
  leste: [[-23.5400, -46.5760], [-23.5453, -46.4742], [-23.6100, -46.4770], [-23.5200, -46.5400], [-23.5570, -46.5970]], osasco: [[-23.5329, -46.7917], [-23.4990, -46.8480], [-23.5278, -46.9028], [-23.3556, -46.8769]],
  taboao: [[-23.6090, -46.7580], [-23.6490, -46.8520], [-23.6030, -46.9190]], abc: [[-23.6639, -46.5383], [-23.6914, -46.5646], [-23.6230, -46.5550], [-23.6810, -46.6200]], guarulhos: [[-23.4628, -46.5333], [-23.4356, -46.4731], [-23.5229, -46.1880]] };
/** A região de um lugar {lat, lng, g}. Interior e praia já vêm marcados em g. */
export function regiaoDe(l) {
  if (l.g === "interior" || l.g === "praia") return l.g;
  let melhor = "centro", d = Infinity;
  for (const [k, ps] of Object.entries(REF)) for (const [lat, lng] of ps) { const x = distM(l, { lat, lng }); if (x < d) { d = x; melhor = k; } }
  return melhor;
}

const bairro = (id, nome, lat, lng, sub = "") => ({ id, nome, lat, lng, sub });
/** Mais lugares de movimento, para nenhuma região da Grande SP ficar vazia (posição aproximada). */
export const BAIRROS = [bairro("paulista", "Avenida Paulista", -23.5614, -46.6560, "Escritórios, museus e hospitais"), bairro("republica", "República", -23.5437, -46.6426, "Bares, hotéis e teatros"),
  bairro("lapa", "Lapa", -23.5200, -46.7030), bairro("santana", "Santana", -23.5025, -46.6250), bairro("berrini", "Avenida Berrini", -23.6090, -46.6950, "Escritórios"), bairro("santoamaro", "Santo Amaro", -23.6540, -46.7090),
  bairro("tatuape", "Tatuapé", -23.5400, -46.5760, "Bares e shoppings"), bairro("itaquera", "Itaquera", -23.5453, -46.4742, "Estádio, metrô e shopping"), bairro("taboao", "Taboão da Serra", -23.6090, -46.7580), bairro("embu", "Embu das Artes", -23.6490, -46.8520, "Feira de artes no fim de semana"), bairro("cotia", "Cotia e Granja Viana", -23.6030, -46.8800),
  bairro("saocaetano", "São Caetano", -23.6230, -46.5550), bairro("diadema", "Diadema", -23.6810, -46.6200)];

const UTIL = [1, 2, 3, 4, 5], TODOS = [0, 1, 2, 3, 4, 5, 6], NOITE = [4, 5, 6], FDS = [0, 6];
/** Os horários que costumam ser melhores: [dias da semana, começo, fim, motivo]. Fim menor que o começo passa da meia-noite. */
export const HORARIOS = {
  centro: [[UTIL, 7, 10, "chegada ao trabalho"], [UTIL, 17, 20, "saída do trabalho"], [NOITE, 22, 3, "bares, shows e teatros"]],
  oeste: [[UTIL, 17, 20, "saída da Faria Lima e de Pinheiros"], [NOITE, 21, 3, "bares da Vila Madalena e de Pinheiros"]],
  norte: [[TODOS, 5, 8, "ônibus de viagem chegando ao Tietê"], [[0], 17, 22, "volta de viagem"]],
  sul: [[UTIL, 6, 10, "voos em Congonhas e ida ao trabalho"], [UTIL, 17, 21, "voos e saída da Berrini"], [[0], 17, 22, "volta de viagem"]],
  leste: [[UTIL, 5, 8, "dos bairros para o trabalho"], [UTIL, 18, 21, "volta para os bairros"], [[5, 6], 20, 2, "bares e shoppings do Tatuapé"]],
  osasco: [[UTIL, 6, 9, "ida ao trabalho"], [UTIL, 17, 20, "saída de Alphaville"]], taboao: [[UTIL, 5, 8, "dos bairros para o trabalho"], [UTIL, 18, 21, "volta para os bairros"], [FDS, 11, 17, "feira do Embu e passeios"]],
  abc: [[UTIL, 5, 8, "dos bairros para o trabalho"], [UTIL, 17, 20, "saída do trabalho"], [[5, 6], 20, 2, "bares e shoppings"]], guarulhos: [[TODOS, 4, 8, "voos cedo no aeroporto"], [TODOS, 18, 23, "voos chegando"]],
  interior: [[[5], 17, 22, "chegada para o fim de semana"], [FDS, 11, 17, "parques, sítios e passeios"], [[0], 15, 21, "volta para a capital"]], praia: [[[5], 17, 23, "chegada para o fim de semana"], [FDS, 18, 23, "orla e restaurantes"], [[0], 15, 20, "volta para casa"]],
};
const vale = ([dias, a, b], dia, h) => (a < b ? dias.includes(dia) && h >= a && h < b : (dias.includes(dia) && h >= a) || (dias.includes((dia + 6) % 7) && h < b));
/** As regiões que costumam ser boas neste dia e hora, com o motivo. */
export function boasAgora(dia, h) { return Object.entries(HORARIOS).flatMap(([k, l]) => { const x = l.find((j) => vale(j, dia, h)); return x ? [{ k, nome: nomeDaRegiao(k), porque: x[3] }] : []; }); }
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], cap = (t) => t[0].toUpperCase() + t.slice(1);
const nomeDosDias = (d) => (d.length === 7 ? "Todo dia" : d === UTIL ? "Seg a sex" : d === FDS ? "Sáb e dom" : d === NOITE ? "Qui a sáb" : cap(d.map((x) => DIAS[x]).join(" e ")));
/** As linhas da região: [{quando: "Seg a sex, 17h às 20h", porque, agora}]. */
export const horariosDaRegiao = (k, dia, h) => (HORARIOS[k] || []).map((x) => ({ quando: `${nomeDosDias(x[0])}, ${x[1]}h às ${x[2]}h`, porque: cap(x[3]), agora: vale(x, dia, h) }));

/** A hora em que a PESSOA mais recebeu oferta boa na região: {h, boas, n} ou null (com menos de 10 ofertas, não diz nada). */
export function minhaMelhorHora(k, ofertas = [], nota = () => null) {
  const l = ofertas.filter((o) => Number.isFinite(o.lat) && Number.isFinite(o.lng) && regiaoDaOferta(o) === k), c = {};
  if (l.length < 10) return null;
  l.forEach((o) => { const h = new Date(Number(o.t)).getHours(); c[h] ||= { h, n: 0, boas: 0 }; c[h].n++; if (nota(o) === "otima") c[h].boas++; });
  return Object.values(c).filter((x) => x.n >= 3 && x.boas >= 2).sort((a, b) => b.boas / b.n - a.boas / a.n || b.n - a.n)[0] || null;
}
/** Uma oferta lida só tem a posição: abaixo da serra é praia; longe de todas as referências (30 km) é interior. */
function regiaoDaOferta(o) {
  const k = regiaoDe(o), d = Math.min(...REF[k].map(([lat, lng]) => distM(o, { lat, lng })));
  return d <= 14000 ? k : o.lat < -23.78 || (o.lng > -46.0 && o.lat < -23.35) ? "praia" : "interior";
}

/** O evento acontece hoje? */
export const ehHoje = (e, hj, agora) => (e.de || e.data || hj) <= hj && (!e.ate || e.ate >= agora);

export const LINK_EVENTOS = "https://meugastos.com.br/eventos/";
const quandoDe = (e) => e.quando || (e.fim ? `Público sai por volta de ${e.fim}` : e.ini ? `Começa às ${e.ini}` : "Hoje");
/** O texto que vai junto da imagem, com o caminho no Waze de cada evento. */
export function textoDosEventos({ titulo, eventos = [], horarios = [] }) {
  return [titulo, "", ...eventos.slice(0, 8).flatMap((e) => [`• ${e.nome}: ${quandoDe(e)}`, `  Waze: ${linkWaze(e)}`]), ...(eventos.length ? [] : horarios.map((x) => `• ${x.quando}: ${x.porque.toLowerCase()}`)),
    "", `Eventos e melhores horários por região: ${LINK_EVENTOS}`, "Meus Gastos: 7 dias grátis, sem cartão."].join("\n");
}

/** A imagem para os grupos (1080 × 1350). Sem nada da pessoa: só evento, horário e o endereço do app. */
export function desenhaEventos({ titulo, sub, eventos = [], horarios = [] }) {
  const W = 1080, H = 1350, M = 80, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
  const texto = (t, x, y, peso, tam, cor) => { g.font = fonte(peso, tam); g.fillStyle = cor; g.textAlign = "left"; g.fillText(t, x, y); };
  const linhas = (t, x, y, peso, tam, cor, larg, max) => { g.font = fonte(peso, tam); const l = emLinhas(t, larg, (s) => g.measureText(s).width, max); l.forEach((s, i) => texto(s, x, y + i * tam * 1.15, peso, tam, cor)); return y + l.length * tam * 1.15; };
  g.fillStyle = COR.marinho; g.fillRect(0, 0, W, H);
  let y = linhas(titulo, M, 150, 800, 84, COR.branco, W - 2 * M, 2); texto(sub, M, y - 16, 600, 40, COR.ceu); y += 34;
  const itens = eventos.length ? eventos.slice(0, 5).map((e) => [e.nome, quandoDe(e)]) : horarios.slice(0, 5).map((x) => [x.quando, x.porque]), pe = H - 210, vao = 20, alt = Math.min(166, (pe - y - vao * (itens.length - 1) - (eventos.length > 5 ? 50 : 0)) / Math.max(1, itens.length));
  itens.forEach(([a, b]) => { g.fillStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.roundRect(M, y, W - 2 * M, alt, 28); g.fill(); g.fillStyle = COR.ceu; g.beginPath(); g.roundRect(M, y, 14, alt, 7); g.fill();
    let t = Math.min(46, alt * 0.3); g.font = fonte(700, t); while (g.measureText(a).width > W - 2 * M - 90 && t > 28) g.font = fonte(700, --t); texto(a, M + 48, y + alt * 0.45, 700, t, COR.branco);
    let u = Math.min(36, alt * 0.24); g.font = fonte(500, u); while (g.measureText(b).width > W - 2 * M - 90 && u > 24) g.font = fonte(500, --u); texto(b, M + 48, y + alt * 0.78, 500, u, COR.gelo); y += alt + vao; });
  if (eventos.length > 5) texto(`E mais ${eventos.length - 5} no app`, M, y + 34, 600, 36, COR.ceu);
  g.fillStyle = COR.branco; g.fillRect(0, H - 170, W, 170); const l = coracao(g, M, H - 66, 66); texto("Meus Gastos: 7 dias grátis", M + l + 24, H - 92, 800, 42, COR.tinta); texto("meugastos.com.br/eventos", M + l + 24, H - 44, 600, 36, COR.azul);
  return cv;
}
