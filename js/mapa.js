/**
 * Mapa do turno: contas puras sobre o trajeto da jornada (vindo do app Android) e as ofertas que tocaram.
 * Paradas, tempo e ofertas por bairro, melhor horário (dia e noite), ofertas curtas x longas e ganho por hora do dia.
 * O desenho do mapa (Leaflet + OpenStreetMap) fica em app.js; aqui só as contas, testadas em tests/mapa.test.mjs.
 */

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** O trajeto em polilinha (segundos desde o começo, lat×1e5, lng×1e5, cada um como diferença do anterior) → pontos {t, lat, lng}. */
export function decodificaTrilha(txt, ini) {
  const s = String(txt || ""), pts = [];
  let i = 0, seg = 0, lat = 0, lng = 0;
  const le = () => {
    let res = 0, sh = 0, b;
    do { if (i >= s.length) return null; b = s.charCodeAt(i++) - 63; res |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20);
    return res & 1 ? ~(res >> 1) : res >> 1;
  };
  while (i < s.length) {
    const a = le(), b = le(), c = le();
    if (a === null || b === null || c === null) break;
    seg += a; lat += b; lng += c;
    pts.push({ t: Number(ini) + seg * 1000, lat: lat / 1e5, lng: lng / 1e5 });
  }
  return pts;
}

/** O contrário de decodificaTrilha (para os testes e a demonstração). */
export function codificaTrilha(pts, ini) {
  let out = "", ps = 0, pla = 0, pln = 0;
  const cod = (v) => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 0x20) { out += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } out += String.fromCharCode(v + 63); };
  for (const p of pts) {
    const s = Math.round((p.t - ini) / 1000), la = Math.round(p.lat * 1e5), ln = Math.round(p.lng * 1e5);
    cod(s - ps); cod(la - pla); cod(ln - pln); ps = s; pla = la; pln = ln;
  }
  return out;
}

/** Distância em metros entre dois pontos {lat, lng}. */
export function distM(a, b) {
  const R = 6371000, rad = Math.PI / 180, dLa = (b.lat - a.lat) * rad, dLo = (b.lng - a.lng) * rad;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** A célula de ~1 km onde está um ponto (a mesma conta do app Android, que guarda o nome do bairro por célula). */
export const celula = (lat, lng) => `${Math.round(lat * 100)}:${Math.round(lng * 100)}`;

/** Km rodados pelo trajeto. Pulos impossíveis (mais de 200 km/h entre dois pontos) são erro do GPS e não contam. */
export function kmDaTrilha(pts = []) {
  let m = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = distM(pts[i - 1], pts[i]), s = (pts[i].t - pts[i - 1].t) / 1000;
    if (s > 0 && d / s > 55) continue;
    m += d;
  }
  return Math.round(m / 100) / 10;
}

/** Intervalo grande demais entre dois pontos (pausa, celular sem sinal): não é parada nem tempo rodando. */
const BURACO = 20 * 60000;

/**
 * Onde o motorista ficou parado: pontos seguidos a até `raio` metros do primeiro, por pelo menos `minMin` minutos.
 * @returns {{de:number, ate:number, min:number, lat:number, lng:number}[]}
 */
export function paradasDaTrilha(pts = [], { raio = 150, minMin = 5 } = {}) {
  const out = [];
  let i = 0;
  while (i < pts.length) {
    let j = i + 1;
    while (j < pts.length && distM(pts[i], pts[j]) <= raio && pts[j].t - pts[j - 1].t <= BURACO) j++;
    const de = pts[i].t, ate = pts[j - 1].t, min = Math.round((ate - de) / 60000);
    if (min >= minMin) {
      const g = pts.slice(i, j);
      out.push({ de, ate, min, lat: g.reduce((t, p) => t + p.lat, 0) / g.length, lng: g.reduce((t, p) => t + p.lng, 0) / g.length });
      i = j;
    } else i++;
  }
  return out;
}

/** Tempo do turno pelo trajeto (sem os buracos), tempo parado e a parte do tempo parado. */
export function tempoDoTurno(pts = [], paradas = []) {
  let ms = 0;
  for (let i = 1; i < pts.length; i++) { const d = pts[i].t - pts[i - 1].t; if (d > 0 && d <= BURACO) ms += d; }
  const parado = paradas.reduce((t, p) => t + (p.ate - p.de), 0);
  return { ms, parado, pct: ms > 0 ? Math.round((parado / ms) * 100) : 0 };
}

/**
 * As regiões (bairros) do turno: quando passou, quanto tempo e quanto ficou parado, quantas ofertas e boas tocaram lá,
 * o ganho médio por km dessas ofertas e quanto tempo depois de chegar tocou a primeira boa.
 * `bz`: célula → nome (do app Android). `nota(oferta)`: "otima" | "mediana" | "ruim" | null.
 */
export function regioesDoTurno(pts = [], ofertas = [], bz = {}, paradas = [], nota = () => null) {
  const nomeDe = (lat, lng) => bz[celula(lat, lng)] || "Área sem nome";
  const reg = new Map(), pega = (n) => { if (!reg.has(n)) reg.set(n, { nome: n, de: null, ate: null, ms: 0, parado: 0, ofertas: 0, boas: 0, somaKm: 0, somaValor: 0, primeiraBoa: null }); return reg.get(n); };
  pts.forEach((p, i) => {
    const r = pega(nomeDe(p.lat, p.lng));
    r.de = r.de === null ? p.t : Math.min(r.de, p.t); r.ate = r.ate === null ? p.t : Math.max(r.ate, p.t);
    const prox = pts[i + 1];
    if (prox && prox.t - p.t <= BURACO) r.ms += prox.t - p.t;
  });
  paradas.forEach((p) => { pega(nomeDe(p.lat, p.lng)).parado += p.min; });
  ofertas.filter((o) => Number(o.lat) && Number(o.lng)).forEach((o) => {
    const r = pega(nomeDe(o.lat, o.lng)), n = nota(o);
    r.ofertas++; r.somaKm += Number(o.km) || 0; r.somaValor += Number(o.valor) || 0;
    if (n === "otima") { r.boas++; if (r.de !== null && o.t >= r.de) { const m = Math.round((o.t - r.de) / 60000); r.primeiraBoa = r.primeiraBoa === null ? m : Math.min(r.primeiraBoa, m); } }
  });
  return [...reg.values()]
    .map((r) => ({ nome: r.nome, de: r.de, ate: r.ate, min: Math.round(r.ms / 60000), parado: r.parado, ofertas: r.ofertas, boas: r.boas, porKm: r.somaKm > 0 ? r2(r.somaValor / r.somaKm) : null, primeiraBoa: r.primeiraBoa }))
    .filter((r) => r.min >= 3 || r.ofertas > 0)
    .sort((a, b) => b.boas - a.boas || (b.porKm || 0) - (a.porKm || 0) || b.min - a.min);
}

/**
 * As ofertas por hora do dia (0 a 23, de dia e de noite): quantas, quantas boas e o ganho médio por km.
 * melhor = a hora com mais ofertas boas (empate: mais ofertas). Só com pelo menos 3 ofertas no total.
 */
export function ofertasPorHora(ofertas = [], nota = () => null) {
  const h = Array.from({ length: 24 }, (_, i) => ({ h: i, n: 0, boas: 0, somaKm: 0, somaValor: 0 }));
  ofertas.forEach((o) => {
    if (!(Number(o.t) > 0) || !(Number(o.km) > 0)) return;
    const b = h[new Date(Number(o.t)).getHours()];
    b.n++; b.somaKm += Number(o.km); b.somaValor += Number(o.valor) || 0;
    if (nota(o) === "otima") b.boas++;
  });
  const horas = h.map((b) => ({ h: b.h, n: b.n, boas: b.boas, porKm: b.somaKm > 0 ? r2(b.somaValor / b.somaKm) : null }));
  const total = horas.reduce((t, b) => t + b.n, 0);
  const melhor = total >= 3 ? horas.reduce((a, b) => (b.boas > a.boas || (b.boas === a.boas && b.n > a.n) ? b : a)) : null;
  return { horas, total, melhor: melhor && melhor.n > 0 ? melhor : null };
}

/** Ofertas curtas (até 5 km), médias (5 a 15) e longas (mais de 15): quantas e quanto pagaram por km. */
export function curtasOuLongas(ofertas = []) {
  const g = [["Curtas", "até 5 km", 0, 5], ["Médias", "5 a 15 km", 5, 15], ["Longas", "mais de 15 km", 15, Infinity]].map(([nome, faixa, de, ate]) => ({ nome, faixa, de, ate, n: 0, km: 0, valor: 0 }));
  ofertas.forEach((o) => { const km = Number(o.km); if (!(km > 0)) return; const x = g.find((y) => km <= y.ate); x.n++; x.km += km; x.valor += Number(o.valor) || 0; });
  const lista = g.map((x) => ({ nome: x.nome, faixa: x.faixa, n: x.n, porKm: x.km > 0 ? r2(x.valor / x.km) : null }));
  const com = lista.filter((x) => x.n >= 2 && x.porKm !== null);
  return { lista, melhor: com.length >= 2 ? com.reduce((a, b) => (b.porKm > a.porKm ? b : a)) : null };
}

/**
 * Quanto o motorista ganhou por hora em cada hora do dia, pelas jornadas encerradas (o ganho de cada jornada é
 * espalhado igualmente pelas horas em que ela rodou, sem as pausas). `ganho(t)` devolve o ganho da jornada.
 * Só horas com pelo menos 1 h somada contam para o melhor.
 */
export function ganhoPorHoraDoDia(turnos = [], ganho = () => 0) {
  const h = Array.from({ length: 24 }, () => ({ ms: 0, valor: 0 }));
  turnos.forEach((t) => {
    const ini = Number(t.ini), fim = Number(t.fim), g = Number(ganho(t)) || 0;
    if (!(fim > ini) || !(g > 0)) return;
    const total = fim - ini - (Number(t.pausado) || 0), fator = total > 0 ? total / (fim - ini) : 1;
    if (!(total > 0)) return;
    for (let a = ini; a < fim;) {
      const d = new Date(a), prox = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime(), b = Math.min(prox, fim), ms = (b - a) * fator;
      h[d.getHours()].ms += ms; h[d.getHours()].valor += g * (ms / total); a = b;
    }
  });
  const horas = h.map((x, i) => ({ h: i, horas: Math.round((x.ms / 3600000) * 10) / 10, porHora: x.ms >= 1800000 ? r2(x.valor / (x.ms / 3600000)) : null }));
  const com = horas.filter((x) => x.horas >= 1 && x.porHora !== null);
  return { horas, melhor: com.length ? com.reduce((a, b) => (b.porHora > a.porHora ? b : a)) : null };
}

/** "9h às 10h". */
export const faixaHora = (h) => `${h}h às ${(h + 1) % 24}h`;

/**
 * Mapa de calor das ofertas: junta as ofertas em quadrados de ~1 km (a mesma célula dos bairros) e diz se ali
 * vieram mais ofertas boas ou ruins. Cada quadrado volta com o centro, quantas ofertas, quantas boas e o nível.
 */
export function calorDasOfertas(ofertas = [], nota = () => null) {
  const por = new Map();
  ofertas.filter((o) => Number(o.lat) && Number(o.lng)).forEach((o) => {
    const k = celula(Number(o.lat), Number(o.lng));
    if (!por.has(k)) { const [a, b] = k.split(":").map(Number); por.set(k, { lat: a / 100, lng: b / 100, n: 0, boas: 0, ruins: 0 }); }
    const c = por.get(k), n = nota(o); c.n++; if (n === "otima") c.boas++; else if (n === "ruim") c.ruins++;
  });
  return [...por.values()].map((c) => ({ ...c, nivel: c.boas * 2 >= c.n ? "boa" : c.ruins * 2 > c.n ? "ruim" : "media" })).sort((a, b) => b.n - a.n);
}

/**
 * Destaques do turno (como a Rydex): onde mais chegou oferta, onde chegaram mais boas, onde a boa chegou mais rápido,
 * onde pagou melhor e pior por km (com 2 ofertas ou mais). Recebe as regiões de regioesDoTurno.
 */
export function destaquesDoTurno(regioes = []) {
  const com = regioes.filter((r) => r.ofertas > 0 && r.nome !== "Área sem nome");
  const max = (l, f) => l.reduce((a, b) => (a === null || f(b) > f(a) ? b : a), null);
  const min = (l, f) => l.reduce((a, b) => (a === null || f(b) < f(a) ? b : a), null);
  const out = [];
  const mais = max(com, (r) => r.ofertas); if (mais) out.push({ k: "mais", nome: mais.nome, texto: `${mais.ofertas} oferta${mais.ofertas > 1 ? "s" : ""}` });
  const boas = max(com.filter((r) => r.boas > 0), (r) => r.boas); if (boas) out.push({ k: "boas", nome: boas.nome, texto: `${boas.boas} boa${boas.boas > 1 ? "s" : ""} de ${boas.ofertas}` });
  const rapida = min(com.filter((r) => r.primeiraBoa !== null), (r) => r.primeiraBoa); if (rapida) out.push({ k: "rapida", nome: rapida.nome, texto: `boa em ${rapida.primeiraBoa} min` });
  const pk = com.filter((r) => r.ofertas >= 2 && r.porKm);
  const melhor = max(pk, (r) => r.porKm), pior = min(pk, (r) => r.porKm);
  if (melhor) out.push({ k: "melhor", nome: melhor.nome, porKm: melhor.porKm });
  if (pior && pior !== melhor) out.push({ k: "pior", nome: pior.nome, porKm: pior.porKm });
  return out;
}

/**
 * As paradas mais longas (até 3) com as ofertas que chegaram enquanto estava parado, em ordem de hora,
 * e quantos minutos depois de parar chegou a primeira boa.
 */
export function paradasComOfertas(paradas = [], ofertas = [], nota = () => null, quantas = 3) {
  return [...paradas].sort((a, b) => b.min - a.min).slice(0, quantas).map((p) => {
    const ofs = ofertas.filter((o) => o.t >= p.de && o.t <= p.ate + 60000).sort((a, b) => a.t - b.t).map((o) => ({ t: o.t, nota: nota(o) }));
    const b = ofs.find((o) => o.nota === "otima");
    return { ...p, ofertas: ofs, boas: ofs.filter((o) => o.nota === "otima").length, primeiraBoa: b ? Math.max(0, Math.round((b.t - p.de) / 60000)) : null };
  });
}
