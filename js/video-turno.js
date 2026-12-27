/**
 * O replay do turno e o vídeo para guardar e postar.
 * Um desenho só serve para os dois: o trajeto do dia se desenhando sobre o mapa escuro (ruas cinza), com o relógio,
 * o km subindo, o bairro da vez com as ofertas boas dele e, no fim, os números do turno.
 * O fundo é o mapa escuro em 3D (js/mapa3d.js), com a câmera seguindo o carro; se ele não abrir, vale o mapa parado de antes.
 * Tudo acontece no aparelho: os pedaços do mapa vêm do OpenFreeMap ou do OpenStreetMap e o vídeo é gravado no próprio navegador
 * (canvas.captureStream + MediaRecorder). Nada do turno vai para servidor, e o vídeo não tem endereço de passageiro.
 * As contas (enquadramento, quadros, km, bairro, formato) ficam em js/mapa.js, com testes em tests/mapa-video.test.mjs.
 */
import { criaFundo3D } from "./mapa3d.js";
import { coracao } from "./postal.js";
import { enquadraTrilha, tilesDoQuadro, quadrosDaTrilha, kmAcumulado, bairroDaVez, fraseDoBairro, faseDoFilme, formatoDoVideo, NEON, camadasNeon } from "./mapa.js";

export const DURACAO_DO_VIDEO = 15;   // segundos
const CIANO = NEON.ciano, BOA = "#2ee07a", MEDIA = "#ffd166", RUIM = "#ff5c5c", CINZA = "#8b9099";
const FONTE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const pad = (n) => String(n).padStart(2, "0");
const hhmm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const virg = (n) => String(Math.round(n * 10) / 10).replace(".", ",");

/**
 * Deixa a cena pronta para um tamanho de tela (em pixels de CSS): enquadramento, pontos na tela, quadros e km.
 * cena = { pts, bz, regioes, ofertas: [{t, lat, lng, nota}], titulo, km, horas, boas, nOfertas, ganho, lucro, dinheiro(n) }
 */
export function preparaCena(cena, w, h, { topo = 0, textos = true } = {}) {
  const pts = cena.pts.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)).sort((a, b) => a.t - b.t);
  const u = Math.min(w / 720, h / 900);
  // com textos: a trilha fica entre o relógio (em cima) e o bairro (embaixo), sem ficar escondida atrás deles
  const enq = enquadraTrilha(pts, w, h, textos ? { margem: 0.1, topo: topo + 230 * u, base: 190 * u } : { margem: 0.1, topo });
  if (!enq || pts.length < 2) return null;
  const xy = pts.map((p) => enq.proj(p.lat, p.lng));
  const kmA = kmAcumulado(pts), kmGps = kmA.at(-1) || 0;
  // o km que aparece é o mesmo da tela (cena.km); ele sobe junto com o trajeto
  const fatorKm = kmGps > 0 && cena.km > 0 ? cena.km / kmGps : 1;
  const ofs = (cena.ofertas || []).filter((o) => Number(o.lat) && Number(o.lng)).sort((a, b) => a.t - b.t).map((o) => ({ ...o, ...enq.proj(Number(o.lat), Number(o.lng)) }));
  return { cena, w, h, u, topo, enq, pts, xy, kmA, fatorKm, ofs, quadros: quadrosDaTrilha(pts, 600) };
}

/** Uma imagem do quadradinho do mapa, ou null se não vier em alguns segundos (sem internet, bloqueado). */
function tile(z, x, y, ms = 6000) {
  return new Promise((ok) => {
    const img = new Image(), fim = (v) => { clearTimeout(rel); ok(v); }, rel = setTimeout(() => fim(null), ms);
    img.crossOrigin = "anonymous"; img.decoding = "async";
    img.onload = () => fim(img); img.onerror = () => fim(null);
    img.src = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  });
}

/**
 * O fundo: o mapa com o mesmo filtro escuro da tela (tons de cinza, invertido, mais claro), feito pixel a pixel no
 * próprio canvas (funciona também onde o navegador não tem ctx.filter). Se os quadradinhos não vierem, fica preto.
 */
export async function carregaFundo(prep, dpr = 1) {
  const W = Math.round(prep.w * dpr), H = Math.round(prep.h * dpr), c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  const ts = tilesDoQuadro(prep.enq), imgs = await Promise.all(ts.map((t) => tile(t.z, t.x, t.y)));
  let veio = 0;
  ctx.save(); ctx.scale(dpr, dpr);
  ts.forEach((t, i) => { if (imgs[i]) { ctx.drawImage(imgs[i], t.dx, t.dy, t.tam + 0.5, t.tam + 0.5); veio++; } });
  ctx.restore();
  if (veio) {
    try {
      const d = ctx.getImageData(0, 0, W, H), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        // grayscale(1) invert(1) brightness(1.45) contrast(1.05): o mesmo filtro do mapa na tela
        let v = (255 - (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2])) * NEON.brilho;
        v = (v - 128) * NEON.contraste + 128; v = v < 0 ? 0 : v > 255 ? 255 : v;
        p[i] = v; p[i + 1] = v; p[i + 2] = Math.min(255, v * 1.04);
      }
      ctx.putImageData(d, 0, 0);
    } catch { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); veio = 0; }
  }
  // escurece um pouco as beiradas, para a trilha e os textos aparecerem
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  return { canvas: c, comMapa: veio > 0 };
}

function linha(ctx, xy, ate, ponta) {
  ctx.beginPath(); ctx.moveTo(xy[0].x, xy[0].y);
  for (let i = 1; i < ate; i++) ctx.lineTo(xy[i].x, xy[i].y);
  if (ponta) ctx.lineTo(ponta.x, ponta.y);
}
function caixa(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/**
 * Desenha um quadro no segundo `seg` do filme. `opc`: { total, semValores, dpr, estatico }.
 * estatico = só o trajeto inteiro e as ofertas, sem textos (o mapa da tela quando o Leaflet não carrega).
 */
export function desenhaQuadro(ctx, prep, fundo, seg, opc = {}) {
  const { total = DURACAO_DO_VIDEO, semValores = false, dpr = 1, estatico = false } = opc;
  const { w, h, cena, u, topo } = prep;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fase = estatico ? { desenho: 1, final: 0 } : faseDoFilme(seg, total), cam = fundo?.quadro ? fundo.quadro(fase.desenho, fase.final) : null;   // cam: o mapa 3D neste instante
  if (cam || fundo) ctx.drawImage(cam ? cam.canvas : fundo.canvas, 0, 0, w, h); else { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); }
  const naTela = cam ? cam.proj : (la, ln) => prep.enq.proj(la, ln), xy = cam ? prep.pts.map((p) => naTela(p.lat, p.lng)) : prep.xy;
  const q = prep.quadros[Math.round(fase.desenho * (prep.quadros.length - 1))];
  const ponta = naTela(q.lat, q.lng);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  // a trilha neon: três brilhos largos e translúcidos em ciano e o traço fino claro no centro
  camadasNeon(u * 1.4).forEach((c) => { ctx.globalAlpha = c.opacidade; ctx.strokeStyle = c.cor; ctx.lineWidth = Math.max(c.peso, c.opacidade === 1 ? 2 : 3); linha(ctx, xy, q.ate, ponta); ctx.stroke(); });
  ctx.globalAlpha = 1;
  // as ofertas, na hora em que chegaram (onde o motorista estava; não é endereço de passageiro)
  if (cena.mostraOfertas !== false) prep.ofs.forEach((o0) => {
    if (o0.t > q.t) return;
    const o = cam ? { ...o0, ...naTela(Number(o0.lat), Number(o0.lng)) } : o0;
    ctx.beginPath(); ctx.arc(o.x, o.y, Math.max(4, 7 * u), 0, Math.PI * 2);
    ctx.fillStyle = { otima: BOA, mediana: MEDIA, ruim: RUIM }[o.nota] || CINZA; ctx.fill();
    ctx.lineWidth = Math.max(1.5, 2.5 * u); ctx.strokeStyle = "#000"; ctx.stroke();
  });
  // começo e ponta
  ctx.beginPath(); ctx.arc(xy[0].x, xy[0].y, Math.max(5, 9 * u), 0, Math.PI * 2); ctx.fillStyle = NEON.escuro; ctx.fill(); ctx.lineWidth = Math.max(2.5, 4 * u); ctx.strokeStyle = CIANO; ctx.stroke();
  if (!estatico) {
    const pulso = 1 + 0.35 * Math.abs(Math.sin(seg * 4));
    ctx.beginPath(); ctx.arc(ponta.x, ponta.y, 18 * u * pulso, 0, Math.PI * 2); ctx.fillStyle = "rgba(122,184,255,0.28)"; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ponta.x, ponta.y, Math.max(5, 9 * u), 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = Math.max(2, 4 * u); ctx.strokeStyle = CIANO; ctx.stroke();
  if (estatico) return;

  // em cima: o dia, o relógio grande e o km subindo
  let g = ctx.createLinearGradient(0, 0, 0, topo + 260 * u); g.addColorStop(0, "rgba(0,0,0,0.85)"); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, topo + 260 * u);
  const m = 40 * u, y0 = topo;
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.fillStyle = CIANO; ctx.font = `800 ${26 * u}px ${FONTE}`; ctx.fillText(`MINHA JORNADA · ${cena.titulo || ""}`.toUpperCase(), m, y0 + m + 26 * u);
  ctx.fillStyle = "#fff"; ctx.font = `900 ${118 * u}px ${FONTE}`; ctx.fillText(hhmm(q.t), m - 4 * u, y0 + m + 140 * u);
  const kmAgora = (prep.kmA[q.ate - 1] || 0) * prep.fatorKm;
  ctx.textAlign = "right"; ctx.font = `900 ${54 * u}px ${FONTE}`; ctx.fillText(`${virg(kmAgora)}`, w - m, y0 + m + 140 * u - 46 * u);
  ctx.fillStyle = "#c9ccd2"; ctx.font = `700 ${24 * u}px ${FONTE}`; ctx.fillText("km rodados", w - m, y0 + m + 140 * u - 14 * u);

  // embaixo: o bairro da vez e as ofertas boas dele
  g = ctx.createLinearGradient(0, h - 320 * u, 0, h); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.9)");
  ctx.fillStyle = g; ctx.fillRect(0, h - 320 * u, w, 320 * u);
  const b = bairroDaVez({ lat: q.lat, lng: q.lng }, cena.bz, cena.regioes);
  if (b && fase.final < 1) {
    ctx.globalAlpha = 1 - fase.final; ctx.textAlign = "left";
    let tam = 76 * u; ctx.font = `900 ${tam}px ${FONTE}`;
    const nome = b.nome.toUpperCase(); while (ctx.measureText(nome).width > w - 2 * m && tam > 30 * u) { tam -= 4 * u; ctx.font = `900 ${tam}px ${FONTE}`; }
    ctx.fillStyle = "#fff"; ctx.fillText(nome, m, h - 120 * u);
    ctx.fillStyle = b.boas ? BOA : "#c9ccd2"; ctx.font = `700 ${28 * u}px ${FONTE}`; ctx.fillText(fraseDoBairro(b), m, h - 78 * u);
    ctx.globalAlpha = 1;
  }

  // o fechamento: os números do turno
  if (fase.final > 0) {
    const a = fase.final, cw = w - 2 * m, itens = [["Horas", cena.horas], ["km rodados", virg(cena.km)], ["Ofertas boas", `${cena.boas} de ${cena.nOfertas}`]];
    if (!semValores && cena.ganho > 0) itens.push(["Faturamento", cena.dinheiro(cena.ganho)], ["Lucro", cena.dinheiro(cena.lucro)]);
    const lh = 92 * u, ch = 90 * u + Math.ceil(itens.length / 2) * lh, cy = h - ch - 70 * u + (1 - a) * 40 * u;
    ctx.globalAlpha = a;
    caixa(ctx, m, cy, cw, ch, 28 * u); ctx.fillStyle = "rgba(18,19,21,0.94)"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#26272b"; ctx.stroke();
    ctx.textAlign = "left"; ctx.fillStyle = CIANO; ctx.font = `800 ${26 * u}px ${FONTE}`; ctx.fillText("RESUMO DA JORNADA", m + 28 * u, cy + 52 * u);
    itens.forEach(([rot, val], i) => {
      const col = i % 2, lin = Math.floor(i / 2), x = m + 28 * u + col * (cw / 2), y = cy + 90 * u + lin * lh;
      ctx.fillStyle = "#c9ccd2"; ctx.font = `700 ${22 * u}px ${FONTE}`; ctx.fillText(rot, x, y + 18 * u);
      ctx.fillStyle = rot === "Lucro" ? (cena.lucro >= 0 ? BOA : RUIM) : "#fff"; ctx.font = `900 ${42 * u}px ${FONTE}`; ctx.fillText(val, x, y + 62 * u);
    });
    ctx.globalAlpha = 1;
  }
  if (cam) { ctx.textAlign = "left"; ctx.font = `500 ${Math.max(8, 15 * u)}px ${FONTE}`; ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillText("© OpenFreeMap © OpenMapTiles © OpenStreetMap", m, h - 22 * u); }
  // a marca, pequena no canto
  ctx.textAlign = "right"; ctx.font = `800 ${22 * u}px ${FONTE}`; ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillText("Meus Gastos", w - m, h - 26 * u);
  const lw = ctx.measureText("Meus Gastos").width;
  ctx.textAlign = "left"; coracao(ctx, w - m - lw - 32 * u, h - 26 * u, 22 * u, true);
}

/** Um canvas do tamanho do elemento, nítido na tela do celular. */
function canvasNo(el) {
  const r = el.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), c = document.createElement("canvas");
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); c.style.width = `${r.width}px`; c.style.height = `${r.height}px`;
  return { c, dpr, w: r.width, h: r.height };
}

/** O mapa da tela sem o Leaflet (sem internet para ele): o trajeto inteiro e as ofertas no fundo escuro. */
export async function desenhaEstatico(box, cena) {
  box.innerHTML = "";
  const { c, dpr, w, h } = canvasNo(box), prep = preparaCena(cena, w, h, { textos: false, topo: 48 });   // em cima ficam os botões do que mostrar
  if (!prep) return false;
  c.className = "mapa-canvas"; c.setAttribute("role", "img"); c.setAttribute("aria-label", "O trajeto da jornada no mapa");
  box.appendChild(c);
  const ctx = c.getContext("2d");
  desenhaQuadro(ctx, prep, null, 0, { dpr, estatico: true });
  const fundo = await carregaFundo(prep, dpr);
  if (c.isConnected) desenhaQuadro(ctx, prep, fundo, 0, { dpr, estatico: true });
  return true;
}

/** O fundo do filme: o mapa 3D ou, se ele não abrir em `prazo` ms, o parado de antes (o 3D que chegar atrasado é fechado). */
export async function fundoDoFilme(prep, dpr = 1, aoAndar = () => {}, prazo = 12000) {
  const u = prep.u; let tarde = false;
  const f3d = criaFundo3D({ quadros: prep.quadros, pts: prep.pts, w: prep.w, h: prep.h, dpr, aoAndar: (p) => { if (!tarde) aoAndar(p); }, margens: { top: prep.topo + 215 * u, bottom: (prep.cena.ganho > 0 ? 470 : 380) * u, left: 60 * u, right: 60 * u } });
  const f = await Promise.race([f3d, new Promise((ok) => setTimeout(() => ok("demorou"), prazo))]);
  if (f && f !== "demorou") return f;
  if (f === "demorou") { tarde = true; f3d.then((x) => x?.fecha()); }
  return carregaFundo(prep, dpr);
}

/**
 * O replay na tela: cobre o mapa com o filme (o mesmo do vídeo) e para no resumo do turno até a pessoa fechar.
 * Devolve uma função que fecha.
 */
export function tocaNoMapa(box, cena, { aoFechar = () => {} } = {}) {
  const capa = document.createElement("div"); capa.className = "mapa-replay";
  box.appendChild(capa);
  const { c, dpr, w, h } = canvasNo(capa), prep = preparaCena(cena, w, h, { topo: 52 });
  if (!prep) { capa.remove(); return () => {}; }
  c.setAttribute("role", "img"); c.setAttribute("aria-label", "A sua jornada sendo desenhada no mapa, com o relógio e os bairros");
  capa.appendChild(c);
  const sai = document.createElement("button"); sai.type = "button"; sai.className = "mapa-replay-x"; sai.textContent = "Fechar"; capa.appendChild(sai);
  const ctx = c.getContext("2d");
  let fundo = null, ini = null, vivo = true;
  // o filme só começa com o mapa pronto: antes disso, um aviso curto (e o Fechar já funciona)
  const espera = document.createElement("p"); espera.className = "mapa-replay-esp"; espera.setAttribute("role", "status"); espera.textContent = "Preparando o mapa…"; capa.appendChild(espera);
  fundoDoFilme(prep, Math.min(2, dpr)).catch(() => null).then((f) => { if (!vivo) return void f?.fecha?.(); fundo = f; espera.remove(); requestAnimationFrame(passo); });
  const passo = (agora) => {
    if (!vivo || !capa.isConnected) { fundo?.fecha?.(); fundo = null; return; }
    ini ??= agora;
    const s = (agora - ini) / 1000;
    desenhaQuadro(ctx, prep, fundo, s, { dpr });
    if (s < DURACAO_DO_VIDEO + 0.5) requestAnimationFrame(passo); else { fundo?.fecha?.(); fundo = null; }   // o último quadro fica no canvas
  };
  const fecha = () => { vivo = false; fundo?.fecha?.(); fundo = null; capa.remove(); aoFechar(); };
  sai.onclick = fecha;
  return fecha;
}

/** O formato que este aparelho consegue gravar (null = não grava vídeo aqui). */
export function formatoDoAparelho() {
  if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) return null;
  return formatoDoVideo((m) => MediaRecorder.isTypeSupported(m));
}

/**
 * Grava o vídeo em pé (720×1280, 9:16, ~15 s) no canvas dado (que pode estar na tela, como prévia).
 * Devolve { blob, ext, mime }. Tudo no aparelho.
 */
export async function gravaVideo(canvas, cena, { semValores = false, aoAndar = () => {} } = {}) {
  const fmt = formatoDoAparelho();
  if (!fmt) throw new Error("sem-gravador");
  canvas.width = 720; canvas.height = 1280;
  const prep = preparaCena(cena, 720, 1280);
  if (!prep) throw new Error("sem-trajeto");
  const ctx = canvas.getContext("2d");
  desenhaQuadro(ctx, prep, null, 0, { semValores });
  aoAndar(0, "Carregando o mapa…");
  const fundo = await fundoDoFilme(prep, 1, (p) => aoAndar(0, `Carregando o mapa… ${Math.round(p * 100)}%`), 25000);
  const pedacos = [], fechou = () => !canvas.isConnected || canvas.closest("dialog")?.open === false; let stream = null;   // a pessoa fechou o quadro no meio: para de gravar e solta o mapa
  try {
    if (fechou()) throw new Error("fechou");
    desenhaQuadro(ctx, prep, fundo, 0, { semValores });
    stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 6_000_000 });
    rec.ondataavailable = (e) => { if (e.data?.size) pedacos.push(e.data); };
    const parou = new Promise((ok) => { rec.onstop = ok; });
    rec.start(500);
    await new Promise((ok, erro) => {
      const t0 = performance.now();
      const passo = () => {
        if (fechou()) return erro(new Error("fechou"));
        const s = (performance.now() - t0) / 1000;
        desenhaQuadro(ctx, prep, fundo, s, { semValores });
        aoAndar(Math.min(1, s / DURACAO_DO_VIDEO));
        if (s < DURACAO_DO_VIDEO + 0.4) requestAnimationFrame(passo); else ok();
      };
      requestAnimationFrame(passo);
    }).finally(() => { if (rec.state !== "inactive") rec.stop(); });
    await parou;
  } finally { fundo.fecha?.(); stream?.getTracks().forEach((t) => t.stop()); }
  const mime = fmt.mime.split(";")[0];
  return { blob: new Blob(pedacos, { type: mime }), ext: fmt.ext, mime, comMapa: fundo.comMapa };
}
