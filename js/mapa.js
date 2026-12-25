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

/* ---------- v364: quadrados do mapa fáceis de ler (cores, poucos dados, legenda, data) e cartãozinho da corrida ---------- */

/** Com menos ofertas que isto o quadrado fica cinza: pouco dado não diz se ali é bom ou ruim. */
export const MIN_OFERTAS_QUADRADO = 3;
/** Uma cor por significado, no mapa escuro: verde = mais ganho, amarelo = médio, vermelho = menos, cinza = poucos dados. */
export const CORES_MAPA = { boa: "#34c778", media: "#f2b01e", ruim: "#f05252", poucos: "#8b9099" };

/** A faixa de um quadrado de calorDasOfertas: "poucos" (menos de 3 ofertas), "boa", "media" ou "ruim". */
export const faixaDoQuadrado = (q) => (Number(q?.n) < MIN_OFERTAS_QUADRADO ? "poucos" : q.nivel === "boa" || q.nivel === "ruim" ? q.nivel : "media");

/**
 * Como desenhar um quadrado: cor, preenchimento bem visível (mais ofertas = mais forte) e borda fina.
 * Cinza fixo e mais leve quando há poucos dados. `maxN`: o maior número de ofertas entre os quadrados.
 */
export function estiloDoQuadrado(q, maxN = 1) {
  const faixa = faixaDoQuadrado(q), cor = CORES_MAPA[faixa], forca = Math.max(0, Math.min(1, Number(q?.n) / Math.max(1, Number(maxN) || 1)));
  return { faixa, cor, fillOpacity: faixa === "poucos" ? 0.22 : Math.round((0.38 + 0.32 * forca) * 100) / 100, weight: 1, opacity: faixa === "poucos" ? 0.55 : 0.9 };
}

/** A legenda de dentro do mapa: uma linha por cor, com texto curto. */
export const legendaDoMapa = () => [
  { faixa: "boa", cor: CORES_MAPA.boa, texto: "Mais ganho" },
  { faixa: "media", cor: CORES_MAPA.media, texto: "Médio" },
  { faixa: "ruim", cor: CORES_MAPA.ruim, texto: "Menos" },
  { faixa: "poucos", cor: CORES_MAPA.poucos, texto: `Poucos dados (menos de ${MIN_OFERTAS_QUADRADO})` },
];

/** De quando a quando são as ofertas que pintam os quadrados (só as que têm lugar). null sem nenhuma. */
export function periodoDosDados(ofertas = []) {
  const ts = ofertas.filter((o) => Number(o.lat) && Number(o.lng) && Number(o.t) > 0).map((o) => Number(o.t));
  return ts.length ? { de: Math.min(...ts), ate: Math.max(...ts), n: ts.length } : null;
}

/** "Dados de 17/11 a 16/12" (ou "Dados de 16/12" num dia só). `fmt(t)` devolve o dia como "dd/mm". */
export function textoDosDados(p, fmt) {
  if (!p) return "";
  const a = fmt(p.de), b = fmt(p.ate);
  return a === b ? `Dados de ${a}` : `Dados de ${a} a ${b}`;
}

/** O ponto do mapa de uma região (pelo nome): a média das ofertas que tocaram lá; sem ofertas, a média do trajeto. null se não achar. */
export function centroDaRegiao(nome, bz = {}, ofertas = [], pts = []) {
  const em = (l) => l.filter((x) => Number(x.lat) && Number(x.lng) && bz[celula(Number(x.lat), Number(x.lng))] === nome);
  const g = em(ofertas).length ? em(ofertas) : em(pts);
  return g.length ? { lat: g.reduce((t, x) => t + Number(x.lat), 0) / g.length, lng: g.reduce((t, x) => t + Number(x.lng), 0) / g.length } : null;
}

/** O link do Street View de um ponto. Só abre quando a pessoa toca em Ver rua (nada abre sozinho). */
export const linkDaRua = (lat, lng) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${Number(lat)},${Number(lng)}`;

/** Os dados do cartãozinho de uma corrida no mapa. `a`: a avaliação (avaliaOferta) com geral, porKm e porHora. */
export function dadosDoCartaoNoMapa(o = {}, a = {}) {
  const d = new Date(Number(o.t)), dois = (n) => String(n).padStart(2, "0");
  return {
    nota: a.geral || null, valor: Number(o.valor) || 0, porKm: a.porKm ?? null, porHora: a.porHora ?? null,
    km: Number(o.km) || 0, min: Number(o.min) || 0, app: o.app || "", hora: Number(o.t) > 0 ? `${dois(d.getHours())}:${dois(d.getMinutes())}` : "",
    embarque: String(o.embarque || "").trim(), destino: String(o.destino || "").trim(),
    lat: Number(o.lat) || null, lng: Number(o.lng) || null,
  };
}

/** O cartãozinho em HTML: valor grande, R$/km, hora, embarque (● verde) e destino (▼ ciano). `esc`, `brl` e `linkDestino` vêm do app. */
export function htmlCartaoOferta(c, { esc = (t) => t, brl = (n) => `R$ ${n}`, nomes = { otima: "Boa", mediana: "Média", ruim: "Ruim" }, linkDestino = null } = {}) {
  const num = (n) => String(n).replace(".", ",");
  const medidas = [c.porKm !== null ? `<b>${brl(c.porKm)}/km</b>` : "", c.porHora !== null ? `${brl(c.porHora)}/h` : "", c.km ? `${num(c.km)} km` : "", c.min ? `${c.min} min` : ""].filter(Boolean).join(" · ");
  return `<div class="oc">
    <div class="oc-topo">${c.nota ? `<span class="oc-nota ${c.nota}">${esc(nomes[c.nota] || "")}</span>` : ""}<b class="oc-valor">${brl(c.valor)}</b></div>
    <p class="oc-med">${medidas}</p>
    <p class="oc-sub">${[c.app, c.hora].filter(Boolean).map(esc).join(" · ")}</p>
    ${c.embarque ? `<p class="oc-rota emb"><i aria-hidden="true">●</i><span><small>Embarque</small>${esc(c.embarque)}</span></p>` : ""}
    ${c.destino ? `<p class="oc-rota dest"><i aria-hidden="true">▼</i><span><small>Destino</small>${esc(c.destino)}</span></p>` : ""}
    <p class="oc-acoes">${c.lat && c.lng ? `<a class="oc-rua" href="${linkDaRua(c.lat, c.lng)}" target="_blank" rel="noopener">Ver rua</a>` : ""}${c.destino && linkDestino ? `<a class="oc-rua" href="${esc(linkDestino(c.destino))}" target="_blank" rel="noopener">Destino no Maps</a>` : ""}</p>
  </div>`;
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

/** A frase do alto do Mapa: a região onde as ofertas pagaram mais por km (só diz o que o mapa sabe: pagamento das ofertas, não o ganho por hora). "" sem região boa. */
export function fraseMelhorRegiao(destaques = [], brl = (n) => `R$ ${n}`) {
  const m = destaques.find((d) => d.k === "melhor" && d.nome && Number(d.porKm) > 0);
  return m ? `Melhor região: ${m.nome}, ${brl(m.porKm)} por km nas ofertas.` : "";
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

/**
 * A linha do turno: a faixa das horas da jornada pintada por trechos (rodando, parado ou sem sinal) e o tempo parado.
 * O tempo parado e a parte dele são os de tempoDoTurno, para baterem com o resto da tela do mapa.
 * `de` e `ate` (opcionais): o começo e o fim da jornada; sem eles, o primeiro e o último ponto.
 * x e w de cada trecho vão de 0 a 100 (parte da faixa). marcas: as horas cheias que cabem, no máximo 5.
 * @returns {{de:number, ate:number, trechos:{de:number, ate:number, tipo:"rodando"|"parado"|"sem", x:number, w:number}[], marcas:{h:number, x:number}[], ms:number, parado:number, pct:number}|null}
 */
export function linhaDoTurno(pts = [], paradas = [], { de = null, ate = null } = {}) {
  const ps = pts.filter((p) => Number(p.t) > 0).sort((a, b) => a.t - b.t);
  if (ps.length < 2) return null;
  const ini = Math.min(Number(de) || ps[0].t, ps[0].t), fim = Math.max(Number(ate) || ps.at(-1).t, ps.at(-1).t), total = fim - ini;
  if (total <= 0) return null;
  let k = 1;   // os cortes vêm em ordem: o ponto da vez só anda para a frente
  const tipoEm = (t) => {
    if (paradas.some((p) => t >= p.de && t < p.ate)) return "parado";
    while (k < ps.length && ps[k].t <= t) k++;
    if (k >= ps.length || t < ps[k - 1].t) return "sem";
    return ps[k].t - ps[k - 1].t <= BURACO ? "rodando" : "sem";
  };
  const cortes = [...new Set([ini, fim, ...ps.map((p) => p.t), ...paradas.flatMap((p) => [p.de, p.ate])])].filter((t) => t >= ini && t <= fim).sort((a, b) => a - b);
  const trechos = [];
  for (let i = 1; i < cortes.length; i++) {
    const a = cortes[i - 1], b = cortes[i], tipo = tipoEm(a), u = trechos.at(-1);
    if (u && u.tipo === tipo) u.ate = b; else trechos.push({ de: a, ate: b, tipo });
  }
  const pct = (t) => Math.round(((t - ini) / total) * 1000) / 10;
  trechos.forEach((x) => { x.x = pct(x.de); x.w = Math.round((pct(x.ate) - x.x) * 10) / 10; });
  const horas = total / 3600000, passo = horas <= 4 ? 1 : horas <= 8 ? 2 : horas <= 12 ? 3 : 6, marcas = [];
  const h0 = new Date(ini); h0.setMinutes(0, 0, 0);
  for (let t = h0.getTime() + 3600000; t < fim && marcas.length < 5; t += 3600000) { const h = new Date(t).getHours(); if (h % passo === 0) marcas.push({ h, x: pct(t) }); }
  const { ms, parado, pct: pctParado } = tempoDoTurno(ps, paradas);
  return { de: ini, ate: fim, trechos, marcas, ms, parado, pct: pctParado };
}

/* ---------- Replay e vídeo do turno: contas puras (o desenho fica em js/video-turno.js) ---------- */

/** Ponto no "mundo" do mapa (Web Mercator, o mesmo do OpenStreetMap) em pixels, no zoom z (pode ser quebrado). */
export function mundoPx(lat, lng, z) {
  const tam = 256 * 2 ** z, la = Math.max(-85.05, Math.min(85.05, lat)) * (Math.PI / 180);
  return { x: ((lng + 180) / 360) * tam, y: ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * tam };
}

/**
 * O enquadramento que cabe a trilha inteira numa tela de `w`×`h` (ex.: 720×1280, vídeo em pé 9:16), com uma margem
 * em volta (e, se pedir, as faixas `topo` e `base` livres para os textos). Devolve o zoom (quebrado, para caber justo), o centro em pixels do mundo nesse zoom e `proj(lat, lng)`,
 * que leva um ponto para a posição na tela.
 */
export function enquadraTrilha(pts = [], w, h, { margem = 0.14, zMin = 3, zMax = 16, topo = 0, base = 0 } = {}) {
  const ok = pts.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (!ok.length || !(w > 0) || !(h > 0)) return null;
  const la = ok.map((p) => p.lat), ln = ok.map((p) => p.lng);
  const a = mundoPx(Math.max(...la), Math.min(...ln), 0), b = mundoPx(Math.min(...la), Math.max(...ln), 0);
  const larg = Math.max(1e-9, b.x - a.x), alt = Math.max(1e-9, b.y - a.y);
  // topo e base: faixas de cima e de baixo ocupadas por textos (relógio, bairro); a trilha fica no meio delas
  const hh = Math.max(1, h - topo - base), cabe = Math.min((w * (1 - 2 * margem)) / larg, (hh * (1 - 2 * margem)) / alt);
  const z = Math.max(zMin, Math.min(zMax, Math.log2(cabe))), f = 2 ** z;
  const cx = ((a.x + b.x) / 2) * f, cy = ((a.y + b.y) / 2) * f + h / 2 - hh / 2 - topo;
  return { z, cx, cy, w, h, proj: (lat, lng) => { const p = mundoPx(lat, lng, z); return { x: p.x - cx + w / 2, y: p.y - cy + h / 2 }; } };
}

/** Os quadradinhos do mapa (tiles de 256 px) que cobrem a tela do enquadramento, com onde e de que tamanho desenhar cada um. */
export function tilesDoQuadro(enq) {
  if (!enq) return [];
  const zt = Math.max(0, Math.min(19, Math.floor(enq.z))), tam = 256 * 2 ** (enq.z - zt), n = 2 ** zt;
  const x0 = enq.cx - enq.w / 2, y0 = enq.cy - enq.h / 2, out = [];
  for (let ty = Math.floor(y0 / tam); ty * tam < y0 + enq.h; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(x0 / tam); tx * tam < x0 + enq.w; tx++) {
      out.push({ z: zt, x: ((tx % n) + n) % n, y: ty, dx: tx * tam - x0, dy: ty * tam - y0, tam });
    }
  }
  return out;
}

/**
 * Corta a trilha em `n` quadros para o replay: cada quadro diz a hora do relógio, quantos pontos já estão desenhados
 * (`ate`) e onde está a ponta (entre um ponto e o próximo). Os buracos (celular sem sinal, pausa longa) não gastam
 * tempo do filme: o relógio pula.
 */
export function quadrosDaTrilha(pts = [], n = 300) {
  const l = pts.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Number.isFinite(p.t)).sort((a, b) => a.t - b.t);
  if (!l.length || n < 1) return [];
  const u = [0];
  for (let i = 1; i < l.length; i++) { const d = l[i].t - l[i - 1].t; u.push(u[i - 1] + (d > 0 && d <= BURACO ? d : 0)); }
  const total = u.at(-1), fim = l.at(-1), out = [];
  let k = 0;
  for (let q = 0; q < n; q++) {
    const alvo = n === 1 ? total : (total * q) / (n - 1);
    while (k < l.length - 1 && u[k + 1] <= alvo) k++;
    if (total === 0 || k >= l.length - 1) { out.push({ t: fim.t, ate: l.length, lat: fim.lat, lng: fim.lng }); continue; }
    const a = l[k], b = l[k + 1], f = (alvo - u[k]) / (u[k + 1] - u[k]);
    out.push({ t: Math.round(a.t + f * (b.t - a.t)), ate: k + 1, lat: a.lat + f * (b.lat - a.lat), lng: a.lng + f * (b.lng - a.lng) });
  }
  return out;
}

/** Km somados até cada ponto da trilha (a mesma conta de kmDaTrilha, sem os pulos do GPS), para o km ir subindo no vídeo. */
export function kmAcumulado(pts = []) {
  const out = [0];
  let m = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = distM(pts[i - 1], pts[i]), s = (pts[i].t - pts[i - 1].t) / 1000;
    if (!(s > 0 && d / s > 55)) m += d;
    out.push(m / 1000);
  }
  return out.slice(0, pts.length);
}

/** O bairro onde a ponta do trajeto está e as ofertas boas que chegaram lá no turno (das regiões de regioesDoTurno). */
export function bairroDaVez(ponto, bz = {}, regioes = []) {
  if (!ponto) return null;
  const nome = bz[celula(ponto.lat, ponto.lng)];
  if (!nome) return null;
  const r = regioes.find((x) => x.nome === nome);
  return { nome, boas: r?.boas || 0, ofertas: r?.ofertas || 0 };
}

/** "3 ofertas boas chegaram aqui" (ou o que der para dizer do bairro). */
export function fraseDoBairro(b) {
  if (!b) return "";
  if (b.boas) return `${b.boas} oferta${b.boas > 1 ? "s boas chegaram" : " boa chegou"} aqui`;
  if (b.ofertas) return `${b.ofertas} oferta${b.ofertas > 1 ? "s" : ""} aqui, nenhuma boa`;
  return "de passagem";
}

/**
 * O roteiro do vídeo de `total` segundos: um começo curto, o trajeto se desenhando e o fechamento com os números.
 * Devolve quanto do trajeto já está desenhado (0 a 1) e quanto do fechamento já apareceu (0 a 1).
 */
export function faseDoFilme(seg, total = 15) {
  const ini = 0.6, fimDesenho = total - 3.2, s = Math.max(0, Math.min(total, seg));
  return { desenho: Math.max(0, Math.min(1, (s - ini) / (fimDesenho - ini))), final: Math.max(0, Math.min(1, (s - fimDesenho) / 0.8)) };
}

/** O formato do vídeo: MP4 quando o aparelho grava (abre em qualquer lugar), senão WebM. */
export function formatoDoVideo(suporta = () => false) {
  for (const mime of ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]) {
    try { if (suporta(mime)) return { mime, ext: mime.startsWith("video/mp4") ? "mp4" : "webm" }; } catch { /* não sabe dizer */ }
  }
  return null;
}

/* ---------- O visual neon do mapa de rota (tela, vídeo e imagem): fundo preto, trajeto azul-céu brilhante ---------- */
/** Cores do mapa de rota. Ele é escuro em qualquer tema do app. Verde e vermelho ficam só para oferta boa e ruim; a parada é magenta. */
export const NEON = {
  fundo: "#000000", ciano: "#7ab8ff", nucleo: "#f0f7ff", escuro: "#071528",   // v392: o azul-céu do logo; o nome "ciano" ficou só no código
  parada: "#ff4fd8", paradaBorda: "#ffd3f4",
  // o mesmo filtro escuro do mapa na tela (CSS) e no vídeo (pixel a pixel): tons de cinza, invertido, mais claro
  brilho: 1.45, contraste: 1.05,
};
/** O filtro CSS do desenho do mapa (os quadradinhos claros do OpenStreetMap ficam escuros). */
export const filtroEscuro = () => `grayscale(1) invert(1) brightness(${NEON.brilho}) contrast(${NEON.contraste})`;
/**
 * As camadas do trajeto neon, de baixo para cima: 3 brilhos largos e translúcidos em ciano e o traço fino claro no centro.
 * `esc` multiplica as larguras (1 na tela do celular; o vídeo usa a sua escala). Cada camada: { peso, opacidade, cor }.
 */
export function camadasNeon(esc = 1) {
  const e = Number.isFinite(esc) && esc > 0 ? esc : 1;
  return [[20, 0.1, NEON.ciano], [12, 0.2, NEON.ciano], [6.5, 0.45, NEON.ciano], [2.2, 1, NEON.nucleo]]
    .map(([p, opacidade, cor]) => ({ peso: Math.round(p * e * 10) / 10, opacidade, cor }));
}
