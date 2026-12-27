/* ---------- Encaixar a foto: puxar com um dedo, abrir ou fechar com dois, ou usar a barra ----------
   Usado em Postar, na foto do grupo, na foto do perfil e nas capas. A foto não sai do aparelho aqui: só é desenhada num quadro. */
/** Onde a foto fica num quadro W x H. `aj` = { z: tamanho (1 = enche o quadro), x, y: quanto a pessoa puxou, em partes do quadro }. Nunca sobra mais vazio do que precisa. */
export function lugarDaFoto(fw, fh, W, H, aj = {}) {
  const enche = Math.max(W / fw, H / fh), z = Math.max(menorTamanho(fw, fh, W, H), Math.min(4, Number(aj.z) || 1)), w = fw * enche * z, h = fh * enche * z;
  const folga = (lado, quadro, v) => { const m = Math.abs(lado - quadro) / 2; return Math.max(-m, Math.min(m, (Number(v) || 0) * quadro)); };
  const dx = folga(w, W, aj.x), dy = folga(h, H, aj.y);
  return { x: (W - w) / 2 + dx, y: (H - h) / 2 + dy, w, h, z, ax: dx / W, ay: dy / H };
}
/** O menor tamanho: a foto inteira aparece. */
export function menorTamanho(fw, fh, W, H) { return Math.min(W / fw, H / fh) / Math.max(W / fw, H / fh); }
/** Foto de câmera tem 12 megapixels ou mais: para o dedo não travar, guarda numa medida que sobra para a imagem de 1080 px. */
export function menor(im) { const e = 2200 / Math.max(im.width, im.height); if (e >= 1) return im; const k = document.createElement("canvas"); k.width = Math.round(im.width * e); k.height = Math.round(im.height * e); k.getContext("2d").drawImage(im, 0, 0, k.width, k.height); return k; }
/** Desenha a foto no quadro W x H, no lugar que a pessoa escolheu. */
export function poeFoto(g, foto, W, H, aj) {
  const l = lugarDaFoto(foto.width, foto.height, W, H, aj); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  if (l.w < W - 1 || l.h < H - 1) {   // a foto inteira não enche o quadro: atrás vai ela mesma, embaçada
    const m = document.createElement("canvas"); m.width = 24; m.height = Math.max(8, Math.round((24 * H) / W)); const f = lugarDaFoto(foto.width, foto.height, m.width, m.height); m.getContext("2d").drawImage(foto, f.x, f.y, f.w, f.h);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(m, 0, 0, W, H); g.fillStyle = "rgba(5,7,10,.35)"; g.fillRect(0, 0, W, H);
  }
  g.drawImage(foto, l.x, l.y, l.w, l.h); g.restore();
}
/** Os dedos em cima de `el`. mexe(f, dx, dy): f = quanto abriu ou fechou, dx e dy em pixels da tela. */
export function ligaDedos(el, { dedos = new Map(), pode = () => true, comeca = () => {}, mexe, solta = () => {} }) {
  const meio = () => { const v = [...dedos.values()]; return { x: v.reduce((t, d) => t + d.x, 0) / v.length, y: v.reduce((t, d) => t + d.y, 0) / v.length, d: v.length > 1 ? Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) : 0 }; };
  el.onpointerdown = (e) => { if (!pode() || dedos.size > 1) return; e.preventDefault(); comeca(); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch { /* sem captura, o arrasto vale só dentro da imagem */ } };
  el.onpointermove = (e) => { if (!dedos.has(e.pointerId)) return; const a = meio(); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); const b = meio(); mexe(a.d > 10 ? b.d / a.d : 1, b.x - a.x, b.y - a.y); };
  el.onpointerup = el.onpointercancel = (e) => { if (dedos.delete(e.pointerId) && !dedos.size) solta(); };
}
/** Abre por cima de tudo e devolve o quadro pronto (canvas), ou null se a pessoa voltar. */
export async function encaixaFoto(arq, { W = 1080, H = 1350, redondo = false, ok = "Usar esta foto" } = {}) {
  const u = URL.createObjectURL(arq); let foto;
  try { const im = new Image(); await new Promise((sim, nao) => { im.onload = sim; im.onerror = () => nao(new Error("foto_invalida")); im.src = u; }); foto = menor(im); } finally { URL.revokeObjectURL(u); }
  const d = document.createElement("dialog"); d.className = "encaixe"; d.setAttribute("aria-label", "Encaixar a foto");
  d.innerHTML = `<div class="encaixe-in"><h3>Encaixe a foto</h3><canvas width="${W}" height="${H}" class="encaixe-cv${redondo ? " redondo" : ""}" role="img" aria-label="A sua foto no quadro"></canvas><p class="hint">Arraste para encaixar.</p>
    <label class="po-zoom"><span>Tamanho</span><input type="range" min="${Math.floor(menorTamanho(foto.width, foto.height, W, H) * 100)}" max="400" value="100" aria-label="Tamanho da foto"></label>
    <div class="po-fotos"><button class="btn" type="button" data-e="tudo">Mostrar tudo</button><button class="btn" type="button" data-e="enche">Encher o espaço</button></div>
    <button class="btn primary" type="button" data-e="ok">${ok}</button><button class="btn" type="button" data-e="volta">Voltar</button></div>`;
  document.body.append(d); const cv = d.querySelector("canvas"), z = d.querySelector("input"); let aj = { z: 1, x: 0, y: 0 }, pede = 0;
  const pinta = () => { pede = 0; poeFoto(cv.getContext("2d"), foto, W, H, aj); };
  const muda = (tam, x, y) => { const l = lugarDaFoto(foto.width, foto.height, W, H, { z: tam, x, y }); aj = { z: l.z, x: l.ax, y: l.ay }; z.value = String(Math.round(l.z * 100)); pede ||= requestAnimationFrame(pinta); };
  pinta(); ligaDedos(cv, { mexe: (f, dx, dy) => { const b = cv.getBoundingClientRect(); muda(aj.z * f, aj.x + dx / b.width, aj.y + dy / b.height); } });
  z.oninput = () => muda(Number(z.value) / 100, aj.x, aj.y);
  return new Promise((fim) => {
    let saida = null; d.onclose = () => { cancelAnimationFrame(pede); d.remove(); fim(saida); };
    d.onclick = (e) => { const k = e.target.closest?.("[data-e]")?.dataset.e; if (k === "tudo") muda(0.01, 0, 0); else if (k === "enche") muda(1, 0, 0); else if (k) { if (k === "ok") { pinta(); saida = cv; } d.close(); } };
    d.showModal(); d.querySelector('[data-e="ok"]').focus();
  });
}
