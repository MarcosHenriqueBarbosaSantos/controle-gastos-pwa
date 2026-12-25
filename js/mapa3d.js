/* ---------- O mapa escuro de verdade (vetorial, com prédios em 3D) ----------
   Motor: MapLibre GL (licença BSD, guardado em vendor/, só carrega quando a pessoa abre o mapa).
   Ruas: OpenFreeMap (dados do OpenStreetMap), sem cadastro e sem chave. Só os pedaços do mapa vêm de lá; o trajeto fica no aparelho.
   A câmera inclinada que segue a rota foi inspirada na skill aberta "map-route" (claude-animate-skills, licença MIT); aqui a rota é o GPS do turno.
   Se o motor ou as ruas não vierem, quem chama usa o mapa antigo (Leaflet na tela, desenho parado no vídeo). */
import { NEON, camadasNeon } from "./mapa.js";

const RUAS = "https://tiles.openfreemap.org/planet", LETRAS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
export const CREDITO = "© OpenFreeMap © OpenMapTiles © OpenStreetMap";
/* Marinho escuro: ruas mais claras que o chão, água mais funda, para o trajeto ser a coisa mais viva da tela. */
export const COR_MAPA = { chao: "#0b1322", agua: "#060b16", verde: "#0e1c26", predio: "#18243a", predioAlto: "#2a3b5a", rua: "#1d2a41", avenida: "#2f4163", via: "#435a87", trilho: "#22304a", nome: "#93a4c3", nomeBairro: "#c3d0e8", halo: "#0b1322" };

const linhas = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false], areas = ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false];
const larg = (...p) => ["interpolate", ["exponential", 1.5], ["zoom"], ...p];
/** O estilo do mapa, no formato do MapLibre. `nomes`: escreve ruas e bairros (na tela sim, no vídeo não). */
export function estiloEscuro({ nomes = true, predios = true } = {}) {
  const c = COR_MAPA, l = (id, type, camada, filter, paint, extra = {}) => ({ id, type, source: "ruas", "source-layer": camada, filter, paint, ...extra }), redonda = { layout: { "line-cap": "round", "line-join": "round" } };
  const classe = (...k) => ["all", linhas, ["match", ["get", "class"], k, true, false]];
  const letra = (id, camada, filter, tam, cor, extra = {}, layout = {}) => l(id, "symbol", camada, filter, { "text-color": cor, "text-halo-color": c.halo, "text-halo-width": 1.6 }, { layout: { "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": tam, "text-max-width": 8, ...layout }, ...extra });
  return { version: 8, glyphs: LETRAS, transition: { duration: 0, delay: 0 }, sources: { ruas: { type: "vector", url: RUAS, attribution: CREDITO } }, layers: [
    { id: "chao", type: "background", paint: { "background-color": c.chao } },
    l("verde", "fill", "landcover", ["all", areas, ["match", ["get", "class"], ["wood", "grass"], true, false]], { "fill-color": c.verde }),
    l("parque", "fill", "park", areas, { "fill-color": c.verde }),
    l("agua", "fill", "water", areas, { "fill-color": c.agua }),
    l("rio", "line", "waterway", linhas, { "line-color": c.agua, "line-width": larg(10, 1, 16, 6) }),
    l("rua", "line", "transportation", classe("minor", "service", "track", "path"), { "line-color": c.rua, "line-width": larg(12, 0.4, 14, 1.6, 18, 14) }, { minzoom: 12, ...redonda }),
    l("trilho", "line", "transportation", classe("rail", "transit"), { "line-color": c.trilho, "line-width": larg(11, 0.6, 16, 2.4), "line-dasharray": [3, 2] }, { minzoom: 11 }),
    l("avenida", "line", "transportation", classe("tertiary", "secondary", "primary"), { "line-color": c.avenida, "line-width": larg(9, 0.5, 13, 2.2, 18, 20) }, { minzoom: 9, ...redonda }),
    l("via", "line", "transportation", classe("trunk", "motorway"), { "line-color": c.via, "line-width": larg(6, 0.6, 12, 2.4, 18, 24) }, { minzoom: 6, ...redonda }),
    ...(predios ? [l("predios", "fill-extrusion", "building", areas, { "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 8], 0, c.predio, 90, c.predioAlto], "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.85, "fill-extrusion-vertical-gradient": true }, { minzoom: 13 })] : []),
    ...(nomes ? [
      letra("nome-rua", "transportation_name", classe("motorway", "trunk", "primary", "secondary", "tertiary", "minor"), 12, c.nome, { minzoom: 14 }, { "symbol-placement": "line", "symbol-spacing": 320 }),
      letra("nome-bairro", "place", ["match", ["get", "class"], ["suburb", "neighbourhood", "quarter", "village"], true, false], larg(11, 11, 15, 16), c.nomeBairro, { minzoom: 11 }),
      letra("nome-cidade", "place", ["match", ["get", "class"], ["city", "town"], true, false], larg(5, 12, 12, 20), c.nomeBairro, { maxzoom: 13 }),
    ] : []),
  ] };
}

let motor = null;
/** Carrega o MapLibre do nosso site, uma vez. Falhou: a próxima abertura tenta de novo. */
export function carregaMotor(doc = document) {
  if (globalThis.maplibregl?.Map) return Promise.resolve(globalThis.maplibregl);
  motor ||= new Promise((ok, erro) => {
    const css = doc.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/maplibre-gl.css"; doc.head.appendChild(css);
    const s = doc.createElement("script"); s.src = "vendor/maplibre-gl.js";
    s.onload = () => (globalThis.maplibregl?.Map ? ok(globalThis.maplibregl) : erro(new Error("motor")));
    s.onerror = () => { motor = null; s.remove(); erro(new Error("motor")); };
    doc.head.appendChild(s);
  });
  return motor;
}
const comPrazo = (p, ms) => new Promise((ok, erro) => { const t = setTimeout(() => erro(new Error("demorou")), ms); p.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); erro(e); }); });
/** Espera o mapa ficar pronto. As ruas não vieram: erro (quem chamou usa o mapa antigo). Letra que falta não derruba o mapa. */
const pronto = (map, ms = 9000) => comPrazo(new Promise((ok, erro) => { map.on("load", ok); map.on("error", (e) => { if (e.sourceId === "ruas" && !e.tile) erro(e.error || new Error("ruas")); }); }), ms);
const parado = (map, ms) => new Promise((ok) => { const t = setTimeout(ok, ms); map.once("idle", () => { clearTimeout(t); ok(); }); map.triggerRepaint(); });

/* ---------- a câmera do filme (conta pura) ---------- */
const suave = (x) => -(Math.cos(Math.PI * Math.min(1, Math.max(0, x))) - 1) / 2, mistura = (a, b, q) => a + (b - a) * q;
/**
 * Onde a câmera está quando `desenho` (0 a 1) do trajeto já foi traçado e o fechamento está em `final` (0 a 1).
 * Segue o carro inclinada e girando devagar; no fim sobe e mostra o trajeto inteiro. `inteiro` = { lng, lat, zoom } do enquadramento.
 * O centro é a média dos quadros em volta: o tranco do GPS não treme a imagem.
 */
export function cameraDoFilme(quadros, desenho, final, inteiro) {
  const n = quadros.length, k = Math.round(desenho * (n - 1)), j = Math.max(3, Math.round(n * 0.035)); let la = 0, ln = 0, c = 0;
  for (let i = k - j; i <= k + j; i++) { const q = quadros[Math.min(n - 1, Math.max(0, i))]; la += q.lat; ln += q.lng; c++; }
  const perto = Math.min(15, Math.max(inteiro.zoom + 1.4, 13.2)), f = suave(final), ini = suave(desenho * 8);
  return { center: [mistura(ln / c, inteiro.lng, f), mistura(la / c, inteiro.lat, f)], zoom: mistura(mistura(perto - 0.5, perto, ini), inteiro.zoom, f), pitch: mistura(58, 30, f), bearing: mistura(-18 + 46 * desenho, 0, f) };
}

/**
 * O fundo em 3D do replay e do vídeo: um mapa fora da vista que se mexe a cada quadro. Devolve null se não der (sem WebGL, sem internet, celular lento).
 * { quadro(desenho, final) → { canvas, proj(lat, lng) }, fecha() }
 */
export async function criaFundo3D({ quadros, pts, w, h, dpr = 1, margens, aoAndar = () => {} }) {
  let caixa = null, map = null;
  try {
    const gl = await comPrazo(carregaMotor(), 12000);
    caixa = document.createElement("div"); caixa.setAttribute("aria-hidden", "true"); caixa.style.cssText = `position:fixed;left:-99999px;top:0;width:${w}px;height:${h}px;pointer-events:none`; document.body.appendChild(caixa);
    map = new gl.Map({ container: caixa, style: estiloEscuro({ nomes: false }), center: [pts[0].lng, pts[0].lat], zoom: 11, interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: dpr, maxPitch: 70, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } });
    await pronto(map);
    // o fecho mostra o trajeto inteiro na parte livre da tela (entre o relógio e o resumo): mede na tela já inclinada e ajusta até caber
    const b = new gl.LngLatBounds(); pts.forEach((p) => b.extend([p.lng, p.lat]));
    const cam = map.cameraForBounds(b, { padding: 30, maxZoom: 14 }), ctr = gl.LngLat.convert(cam.center), inteiro = { lng: ctr.lng, lat: ctr.lat, zoom: cam.zoom };
    const livre = { x0: margens.left, x1: w - margens.right, y0: margens.top, y1: Math.max(margens.top + 40, h - margens.bottom) }, amostra = pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / 200)) === 0 || i === pts.length - 1);
    for (let k = 0; k < 6; k++) {
      map.jumpTo(cameraDoFilme(quadros, 1, 1, inteiro));
      const v = amostra.map((p) => map.project([p.lng, p.lat])), x0 = Math.min(...v.map((p) => p.x)), x1 = Math.max(...v.map((p) => p.x)), y0 = Math.min(...v.map((p) => p.y)), y1 = Math.max(...v.map((p) => p.y));
      const cabe = Math.min((livre.x1 - livre.x0) / Math.max(1, x1 - x0), (livre.y1 - livre.y0) / Math.max(1, y1 - y0));
      const c2 = map.unproject([w / 2 + (x0 + x1) / 2 - (livre.x0 + livre.x1) / 2, h / 2 + (y0 + y1) / 2 - (livre.y0 + livre.y1) / 2]);
      inteiro.lng = c2.lng; inteiro.lat = c2.lat; inteiro.zoom = Math.min(14, inteiro.zoom + Math.max(-1.5, Math.min(1.5, Math.log2(cabe))));
    }
    // passa pelo caminho antes, para as ruas já estarem no aparelho quando o filme começar
    const passos = 9, t0 = performance.now();
    for (let i = passos; i >= 0 && performance.now() - t0 < 14000; i--) { map.jumpTo(cameraDoFilme(quadros, i / passos, i === passos ? 1 : 0, inteiro)); await parado(map, 2500); aoAndar(1 - i / passos); }
    return {
      comMapa: true, vivo: true,
      quadro(desenho, final) { map.jumpTo(cameraDoFilme(quadros, desenho, final, inteiro)); map.redraw(); return { canvas: map.getCanvas(), proj: (lat, lng) => map.project([lng, lat]) }; },
      fecha() { this.vivo = false; try { map.remove(); } catch { /* já saiu */ } caixa.remove(); },
    };
  } catch (e) {
    console.warn("Mapa 3D não abriu, segue o antigo:", e?.message);
    try { map?.remove(); } catch { /* nada */ } caixa?.remove(); return null;
  }
}

/* ---------- o mapa da tela, que a pessoa mexe com o dedo ---------- */
const ponto = (lat, lng, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: [lng, lat] } });
const grupo = (features) => ({ type: "geojson", data: { type: "FeatureCollection", features } });
/**
 * Desenha o turno no mapa da tela. Tudo o que recebe já vem pronto (cores e textos): segs [[{lat,lng}]], quadrados, paradas, ofertas e eventos ({lat,lng,html}), inicio, fim.
 * Devolve { map, irPara({lat,lng}) }. Rejeita se não abrir.
 */
export async function mapaNaTela(box, { segs = [], quadrados = [], paradas = [], ofertas = [], eventos = [], inicio = null, fim = null, foco = null, sempre = () => true }) {
  const gl = await comPrazo(carregaMotor(), 12000); if (!sempre()) return null;
  box.innerHTML = "";
  const map = new gl.Map({ container: box, style: estiloEscuro(), center: [-46.63, -23.55], zoom: 10, attributionControl: false, fadeDuration: 100, maxPitch: 60, dragRotate: true, cooperativeGestures: false });
  try {
    map.addControl(new gl.AttributionControl({ compact: true }), "bottom-left"); map.addControl(new gl.NavigationControl({ visualizePitch: true }), "bottom-right");
    await pronto(map); if (!sempre()) { map.remove(); return null; }
    const antesDosNomes = "nome-rua", add = (l, antes) => map.addLayer(l, antes);
    if (quadrados.length) {
      map.addSource("quadrados", grupo(quadrados.map((q) => ({ type: "Feature", properties: q, geometry: { type: "Polygon", coordinates: [[[q.lng - 0.005, q.lat - 0.005], [q.lng + 0.005, q.lat - 0.005], [q.lng + 0.005, q.lat + 0.005], [q.lng - 0.005, q.lat + 0.005], [q.lng - 0.005, q.lat - 0.005]]] } }))));
      add({ id: "quadrados", type: "fill", source: "quadrados", paint: { "fill-color": ["get", "cor"], "fill-opacity": ["get", "fundo"] } }, "rua");
      add({ id: "quadrados-borda", type: "line", source: "quadrados", paint: { "line-color": ["get", "cor"], "line-opacity": ["get", "borda"], "line-width": 1 } }, "rua");
    }
    const linhasG = segs.filter((s) => s.length > 1).map((s) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: s.map((p) => [p.lng, p.lat]) } }));
    if (linhasG.length) { map.addSource("trajeto", grupo(linhasG)); camadasNeon().forEach((c, i) => add({ id: `trajeto-${i}`, type: "line", source: "trajeto", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": c.cor, "line-width": i === 3 ? 3 : c.peso, "line-opacity": c.opacidade, "line-blur": i < 2 ? c.peso / 3 : 0 } }, antesDosNomes)); }
    const bolas = (id, lista, paint) => { if (!lista.length) return; map.addSource(id, grupo(lista.map((x) => ponto(x.lat, x.lng, x)))); add({ id, type: "circle", source: id, paint: { "circle-pitch-alignment": "viewport", ...paint } }); };
    bolas("paradas", paradas, { "circle-radius": ["get", "raio"], "circle-color": NEON.parada, "circle-opacity": 0.3, "circle-stroke-color": NEON.parada, "circle-stroke-width": 2 });
    bolas("inicio", inicio ? [inicio] : [], { "circle-radius": 8, "circle-color": NEON.escuro, "circle-stroke-color": NEON.ciano, "circle-stroke-width": 3 });
    bolas("fim-halo", fim ? [fim] : [], { "circle-radius": 18, "circle-color": NEON.ciano, "circle-opacity": 0.25 });
    bolas("fim", fim ? [fim] : [], { "circle-radius": 9, "circle-color": "#ffffff", "circle-stroke-color": NEON.ciano, "circle-stroke-width": 4 });
    bolas("ofertas", ofertas, { "circle-radius": 9, "circle-color": ["get", "cor"], "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 });
    eventos.forEach((e) => { const el = document.createElement("div"); el.className = "ev-pin"; el.innerHTML = `<span></span>`; el.firstChild.textContent = e.rotulo; new gl.Marker({ element: el }).setLngLat([e.lng, e.lat]).setPopup(new gl.Popup({ className: "oc-gl", maxWidth: "270px" }).setHTML(e.html)).addTo(map); });
    // um toque: a oferta abre o cartão; parada, começo, fim e quadrado dizem o que são. O dedo é largo: vale uma folga em volta.
    const ordem = ["ofertas", "fim", "inicio", "paradas", "quadrados"].filter((id) => map.getLayer(id));
    map.on("click", (ev) => {
      const f = 10, achou = map.queryRenderedFeatures([[ev.point.x - f, ev.point.y - f], [ev.point.x + f, ev.point.y + f]], { layers: ordem }).sort((a, b) => ordem.indexOf(a.layer.id) - ordem.indexOf(b.layer.id))[0];
      if (achou?.properties?.html) new gl.Popup({ className: "oc-gl", maxWidth: "270px" }).setLngLat(achou.geometry.type === "Point" ? achou.geometry.coordinates : ev.lngLat).setHTML(achou.properties.html).addTo(map);
    });
    const todos = [...segs.flat(), ...ofertas, ...eventos].filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    if (foco) map.jumpTo({ center: [foco.lng, foco.lat], zoom: 14.5, pitch: 45 });
    else if (todos.length) { const b = new gl.LngLatBounds(); todos.forEach((p) => b.extend([p.lng, p.lat])); map.fitBounds(b, { padding: { top: 60, bottom: 40, left: 34, right: 34 }, maxZoom: 14.5, duration: 0 }); }
    return { map, irPara: (p) => map.flyTo({ center: [p.lng, p.lat], zoom: 14, pitch: 45, duration: 900 }) };
  } catch (e) { try { map.remove(); } catch { /* nada */ } box.innerHTML = ""; throw e; }
}
