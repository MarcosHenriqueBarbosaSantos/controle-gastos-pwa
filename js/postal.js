/* ---------- Postal: a imagem de uma conquista para postar (Stories 1080 × 1920 ou post 1080 × 1350) ----------
   Desenhada no aparelho. Nunca leva valor em dinheiro nem peso do corpo: só o que a pessoa fez.
   c = { rotulo, emoji, numero?, unidade?, titulo, frase?, nome?, numeros?: [[valor, nome]], lista?: [textos], info?, ingredientes?: [[desenho, nome]], passos?: [títulos], pedeFoto?: a foto vem antes de postar } */
import { PARTES } from "./areas.js";
import { lugarDaFoto, menorTamanho, ligaDedos, menor, poeFoto } from "./encaixe.js";
export const FORMATOS = { story: [1080, 1920], post: [1080, 1350] };
export const ESTILOS = [["app", "Tela do app"], ["foto", "Foto inteira"], ["adesivo", "Adesivo"], ["noite", "Medalha"], ["claro", "Claro"]];
export const COR = { marinho: "#143463", fundo: "#05070a", azul: "#1f5fbf", ceu: "#7ab8ff", ouro: "#ffd24a", ouro2: "#d99a1c", branco: "#ffffff", papel: "#f1f5fb", gelo: "#d8e3f2", tinta: "#0f2747", tinta2: "#41556f" };
export const fonte = (peso, tam) => `${peso} ${tam}px "Bricolage Grotesque","IBM Plex Sans",system-ui,sans-serif`;

/** O coração da marca num desenho: `x` é a esquerda, `y` a linha de baixo do texto ao lado, `alt` a altura. Em fundo escuro vai com as partes claras. */
export function coracao(g, x, y, alt, escuro = false) {
  const e = alt / 356; g.save(); g.translate(x - 58 * e, y - 440 * e + alt * 0.1); g.scale(e, e); g.lineWidth = 12; g.lineJoin = "round";
  (escuro ? [COR.branco, "#cfe0ff", "#4d8dff", "#a9c8ff"] : ["#12305a", "#2a5599", COR.azul, "#4d8dff"]).forEach((c, i) => { const p = new Path2D(PARTES[i]); g.fillStyle = g.strokeStyle = c; g.fill(p); g.stroke(p); });
  g.restore(); return (396 / 356) * alt;
}
/** Quebra o texto em linhas que cabem na largura. `mede(texto)` devolve a largura. */
export function emLinhas(texto, larg, mede, max = 3) {
  const out = []; let l = "";
  for (const p of String(texto || "").split(/\s+/).filter(Boolean)) { const t = l ? `${l} ${p}` : p; if (l && mede(t) > larg) { out.push(l); l = p; } else l = t; }
  if (l) out.push(l);
  if (out.length === 2 && !out[1].includes(" ") && out[0].split(" ").length > 2) { const p = out[0].split(" "); out[1] = `${p.pop()} ${out[1]}`; out[0] = p.join(" "); }   // não deixa uma palavra sozinha embaixo
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/.{0,2}$/, "…"); }
  return out;
}
/** O quadro da foto dentro da imagem, em cada visual. */
export function quadroDaFoto(c, estilo, formato) {
  const [W, H] = FORMATOS[formato] || FORMATOS.story, story = H > 1500; if (estilo !== "app") return [W, H];
  return [W, alturaDaCapa(c, H, story) + 60];
}
const alturaDaCapa = (c, H, story) => Math.round(H * (c.ingredientes?.length ? (story ? 0.34 : 0.36) : c.lista?.length ? (story ? 0.4 : 0.32) : 0.58));
export function desenhaPostal(c, { formato = "story", estilo = "noite", foto = null, ajuste = {} } = {}) {
  const [W, H] = FORMATOS[formato] || FORMATOS.story, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), story = H > 1500, M = 90, topo = story ? 270 : 110, pe = story ? H - 330 : H - 80;   // no Stories, o alto e o pé ficam livres para os botões do Instagram
  g.textBaseline = "alphabetic";
  const texto = (t, x, y, peso, tam, cor, onde = "left") => { g.font = fonte(peso, tam); g.fillStyle = cor; g.textAlign = onde; g.fillText(t, x, y); };
  const linhas = (t, x, y, peso, tam, cor, onde, larg, max, passo = 1.12) => { g.font = fonte(peso, tam); const l = emLinhas(t, larg, (s) => g.measureText(s).width, max); l.forEach((s, i) => texto(s, x, y + i * tam * passo, peso, tam, cor, onde)); return y + l.length * tam * passo; };
  const cabe = (t, larg, peso, tam) => { g.font = fonte(peso, tam); while (g.measureText(t).width > larg && tam > 40) { tam -= 6; g.font = fonte(peso, tam); } return tam; };
  const emoji = (e, x, y, tam) => { g.font = `${tam}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.textAlign = "center"; g.fillStyle = COR.branco; g.fillText(e, x, y); };
  const marca = (cor, x, y, onde) => texto("meugastos.com.br", x, y, 600, 38, cor, onde);
  const conta = (y, cor, cor2, x0 = M, larg = W - 2 * M, meio = false) => { const n = c.numeros || []; let tam = 92, ws = [];
    const mede = () => { ws = n.map(([v, nome]) => { g.font = fonte(800, tam); const a = g.measureText(v).width; g.font = fonte(500, 38); return Math.max(a, g.measureText(nome).width); }); return ws.reduce((t, w) => t + w, 0) + 60 * (n.length - 1); };
    while (mede() > larg && tam > 44) tam -= 4;
    const vao = Math.min(110, (larg - ws.reduce((t, w) => t + w, 0)) / Math.max(1, n.length - 1)); let x = meio ? (W - ws.reduce((t, w) => t + w, 0) - vao * (n.length - 1)) / 2 : x0; n.forEach(([v, nome], i) => { const px = meio ? x + ws[i] / 2 : x, on = meio ? "center" : "left"; texto(v, px, y, 800, tam, cor, on); texto(nome, px, y + 54, 500, 38, cor2, on); x += ws[i] + vao; }); };

  if (estilo === "foto") {
    if (foto) poeFoto(g, foto, W, H, ajuste); else { g.fillStyle = COR.marinho; g.fillRect(0, 0, W, H); }
    const s = g.createLinearGradient(0, H * 0.35, 0, H); s.addColorStop(0, "rgba(5,7,10,0)"); s.addColorStop(0.55, "rgba(5,7,10,.72)"); s.addColorStop(1, "rgba(5,7,10,.94)"); g.fillStyle = s; g.fillRect(0, 0, W, H);
    const temN = Boolean(c.numeros?.length), base = pe - 70 - (temN ? 170 : 0); g.font = fonte(800, 112); const l = emLinhas(c.titulo, W - 2 * M, (t) => g.measureText(t).width, 3), y0 = base - (l.length - 1) * 118;
    g.font = fonte(700, 40); const r = `${c.emoji} ${c.rotulo}`, lr = g.measureText(r).width + 60; g.fillStyle = COR.azul; g.beginPath(); g.roundRect(M, y0 - 214, lr, 78, 39); g.fill(); texto(r, M + 30, y0 - 161, 700, 40, COR.branco);
    l.forEach((t, i) => texto(t, M, y0 + i * 118, 800, 112, COR.branco));
    if (temN) conta(base + 130, COR.branco, "rgba(255,255,255,.8)");
    marca("rgba(255,255,255,.85)", M, pe + 20, "left"); return cv;
  }
  if (estilo === "app") {   // como a tela da receita no app: a foto em cima (ou o desenho), e embaixo o nome, o que leva e como faz
    const itens = c.lista || [], ing = c.ingredientes || [], passos = c.passos || [], cheio = ing.length || itens.length, L = W - 2 * M, fim = pe - 50, capa = alturaDaCapa(c, H, story);
    g.fillStyle = COR.papel; g.fillRect(0, 0, W, H); g.fillStyle = COR.gelo; g.fillRect(0, 0, W, capa + 60);
    if (foto) poeFoto(g, foto, W, capa + 60, ajuste); else emoji(c.emoji, W / 2, capa * (story ? 0.72 : 0.68), story ? 340 : 230);
    g.fillStyle = COR.papel; g.beginPath(); g.roundRect(0, capa, W, H - capa + 80, 64); g.fill();
    g.font = fonte(700, 38); const selo = c.rotulo, ls = g.measureText(selo).width + 64; g.fillStyle = COR.azul; g.beginPath(); g.roundRect(M, capa - 38, ls, 76, 38); g.fill(); texto(selo, M + 32, capa + 14, 700, 38, COR.branco);
    let y = linhas(c.titulo, M, capa + 142, 800, cheio ? 80 : 100, COR.tinta, "left", L, 2, 1.08);
    if (c.info) { texto(c.info, M, y - 12, 500, 42, COR.tinta2); y += 48; } else if (c.numeros?.length) { conta(y + 40, COR.azul, COR.tinta2); y += 150; } else if (c.frase) y = linhas(c.frase, M, y, 500, 48, COR.tinta2, "left", L, 3, 1.3);
    const corta = (t, larg) => emLinhas(t, 1e6, () => 0, 1).map((x) => { while (g.measureText(x).width > larg && x.length > 4) x = `${x.replace(/…$/, "").slice(0, -1).trimEnd()}…`; return x; })[0] || "";
    const cabec = (t) => { texto(t, M, y + 30, 700, 40, COR.azul); y += 58; };
    if (ing.length) { cabec("Ingredientes"); const col = (L - 40) / 2, max = 6, l = ing.length > max ? ing.slice(0, max - 1) : ing;
      l.forEach(([e, n], k) => { const x = M + (k % 2) * (col + 40), yy = y + 36 + Math.floor(k / 2) * 64; emoji(e, x + 26, yy, 44); g.font = fonte(600, 40); texto(corta(n, col - 72), x + 68, yy, 600, 40, COR.tinta); });
      if (l.length < ing.length) texto(`e mais ${ing.length - l.length}`, M + (l.length % 2) * (col + 40) + 68, y + 36 + Math.floor(l.length / 2) * 64, 500, 40, COR.tinta2);
      y += Math.ceil(Math.min(ing.length, max) / 2) * 64 + 14; }
    const fila = passos.length ? passos : itens; if (fila.length && fim - y - (passos.length ? 58 : 0) >= 3 * 68) { if (passos.length) cabec("Como fazer"); else y += 4;
      const passo = 68, cabem = Math.max(0, Math.floor((fim - y) / passo)), l = fila.length > cabem ? fila.slice(0, Math.max(0, cabem - 1)) : fila;
      l.forEach((t, k) => { const yy = y + 40 + k * passo; g.fillStyle = passos.length ? COR.gelo : COR.azul; g.beginPath(); g.arc(M + 26, yy - 14, 26, 0, Math.PI * 2); g.fill(); if (passos.length) texto(String(k + 1), M + 26, yy - 1, 700, 34, COR.tinta, "center"); else { g.strokeStyle = COR.branco; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(M + 15, yy - 14); g.lineTo(M + 23, yy - 5); g.lineTo(M + 38, yy - 23); g.stroke(); } g.font = fonte(600, 42); texto(corta(t, L - 76), M + 72, yy, 600, 42, COR.tinta); });
      if (l.length < fila.length && cabem) texto(`e mais ${fila.length - l.length} ${passos.length ? (fila.length - l.length === 1 ? "passo" : "passos") : ""}`.trim(), M + 72, y + 40 + l.length * passo, 500, 40, COR.tinta2); }
    texto("Meus Gastos", M + coracao(g, M, pe + 26, 44) + 14, pe + 26, 800, 44, COR.marinho); texto("meugastos.com.br", W - M, pe + 26, 600, 38, COR.azul, "right"); return cv;
  }
  if (estilo === "adesivo") {   // só o cartão, sem fundo: a pessoa cola por cima da foto dela
    const L = 900, I = 64, n = c.numeros || [], info = c.info || (n.length ? "" : c.frase || ""); g.font = fonte(800, 88); const l = emLinhas(c.titulo, L - 2 * I, (t) => g.measureText(t).width, 3), alt = 150 + l.length * 96 + (info ? 70 : 0) + (n.length ? 160 : 0) + 110;
    cv.width = L; cv.height = alt; g.textBaseline = "alphabetic"; g.fillStyle = COR.marinho; g.beginPath(); g.roundRect(0, 0, L, alt, 72); g.fill();
    g.font = `52px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.textAlign = "left"; g.fillStyle = COR.branco; g.fillText(c.emoji, I, 104); texto(c.rotulo, I + 78, 100, 700, 42, COR.ceu);
    let y = 210; l.forEach((t, i) => texto(t, I, y + i * 96, 800, 88, COR.branco)); y += (l.length - 1) * 96 + 66; if (info) { g.font = fonte(500, 42); texto(emLinhas(info, L - 2 * I, (t) => g.measureText(t).width, 1)[0], I, y, 500, 42, "rgba(255,255,255,.82)"); y += 70; }
    if (n.length) conta(y + 56, COR.branco, "rgba(255,255,255,.78)", I, L - 2 * I);
    texto("Meus Gastos", I + coracao(g, I, alt - 50, 40, true) + 12, alt - 50, 800, 40, COR.branco); texto("meugastos.com.br", L - I, alt - 50, 600, 34, "rgba(255,255,255,.78)", "right"); return cv;
  }
  if (estilo === "claro") {
    g.fillStyle = COR.papel; g.fillRect(0, 0, W, H);
    const corte = story ? H * 0.52 : H * 0.5; g.fillStyle = COR.azul; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, corte - 130); g.lineTo(0, corte + 30); g.fill();
    texto(c.rotulo, M, topo + 10, 700, 46, "rgba(255,255,255,.88)");
    if (c.numero) { const t = cabe(c.numero, W - 2 * M - 250, 800, 440); texto(c.numero, M - 10, corte - 190, 800, t, COR.branco); g.font = fonte(800, t); const x = M + g.measureText(c.numero).width + 24; texto(c.unidade || "", x, corte - 190, 700, 72, COR.branco); } else emoji(c.emoji, W / 2, corte - (story ? 190 : 170), story ? 380 : 300);
    let y = linhas(c.titulo, M, corte + 210, 800, 112, COR.tinta, "left", W - 2 * M, 2);
    if (c.numeros?.length) conta(y + 50, COR.azul, COR.tinta2); else if (c.frase) linhas(c.frase, M, y, 500, 48, COR.tinta2, "left", W - 2 * M, 3, 1.3);
    if (c.numero) emoji(c.emoji, W - 190, corte + 40, 170);
    marca(COR.azul, M, pe + 20, "left"); return cv;
  }
  // Medalha
  const f = g.createLinearGradient(0, 0, W * 0.6, H); f.addColorStop(0, COR.marinho); f.addColorStop(1, COR.fundo); g.fillStyle = f; g.fillRect(0, 0, W, H);
  const R = story ? 250 : 200, cx = W / 2, cy = topo + (story ? 130 : 80) + R;
  const luz = g.createRadialGradient(cx, cy, R, cx, cy, R * 2.6); luz.addColorStop(0, "rgba(122,184,255,.34)"); luz.addColorStop(1, "rgba(122,184,255,0)"); g.fillStyle = luz; g.fillRect(0, 0, W, H);
  const cores = [COR.ouro, COR.ceu, COR.branco, COR.azul]; for (let i = 0; i < 46; i++) { const a = i * 2.4, d = R * 1.35 + ((i * 67) % 330), px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.9; if (py > cy + R * 1.45 || (Math.abs(py - topo + 14) < 60 && Math.abs(px - cx) < 330)) continue; g.save(); g.translate(px, py); g.rotate(a * 3); g.globalAlpha = 0.85; g.fillStyle = cores[i % 4]; g.fillRect(-9, -5, 18 + (i % 3) * 6, 11); g.restore(); }
  texto(c.rotulo, cx, topo, 700, 46, COR.ceu, "center");
  for (const lado of [-1, 1]) { g.fillStyle = lado < 0 ? COR.azul : COR.ceu; g.beginPath(); g.moveTo(cx + lado * R * 0.12, cy + R * 0.7); g.lineTo(cx + lado * R * 0.72, cy + R * 0.6); g.lineTo(cx + lado * R * 0.86, cy + R * 1.5); g.lineTo(cx + lado * R * 0.55, cy + R * 1.32); g.lineTo(cx + lado * R * 0.3, cy + R * 1.55); g.fill(); }
  const o = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); o.addColorStop(0, "#fff0b8"); o.addColorStop(0.45, COR.ouro); o.addColorStop(1, COR.ouro2); g.fillStyle = o; g.beginPath(); for (let i = 0; i <= 720; i++) { const a = (i / 720) * Math.PI * 2, r = R + Math.cos(a * 24) * R * 0.045; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill();
  g.fillStyle = COR.marinho; g.beginPath(); g.arc(cx, cy, R * 0.8, 0, Math.PI * 2); g.fill();
  if (c.numero) { const t = cabe(c.numero, R * 1.3, 800, R * 0.86); texto(c.numero, cx, cy + t * 0.26, 800, t, COR.branco, "center"); texto(c.unidade || "", cx, cy + t * 0.26 + 62, 700, 46, COR.ouro, "center"); } else emoji(c.emoji, cx, cy + R * 0.32, R * 0.9);
  let y = cy + R * 1.55 + (story ? 150 : 110);
  y = linhas(c.titulo, cx, y, 800, story ? 108 : 88, COR.branco, "center", W - 2 * M, 2);
  if (c.numeros?.length) conta(y + 60, COR.branco, "rgba(255,255,255,.75)", M, W - 2 * M, true); else if (c.frase) linhas(c.frase, cx, y + 6, 500, 46, "rgba(255,255,255,.82)", "center", W - 2 * M - 60, story ? 3 : 2, 1.3);
  marca("rgba(255,255,255,.8)", cx, pe + 20, "center"); return cv;
}

/* As conquistas do app como cartão. Título com dinheiro ou quilômetro da pessoa vira frase sem valor. */
const EMOJI = { ok: "📝", fogo: "🔥", cofre: "🐷", alvo: "🎯", rumo: "📈", cartao: "💳", carro: "🚗", medalha: "🏅" };
const SEM_VALOR = { guardou1k: "Minha reserva cresceu", guardou10k: "Minha reserva está forte" };
export function cartaoDaConquista(c) {
  const titulo = SEM_VALOR[c.id] || c.titulo, m = !SEM_VALOR[c.id] && titulo.match(/^([\d.]+) (\S+) ?(.*)$/);
  return { rotulo: "Conquista", emoji: EMOJI[c.icone] || "🏅", titulo, frase: SEM_VALOR[c.id] ? "Um pouco por mês, e está dando certo." : /R\$|reais/i.test(c.texto) ? "Mais uma para a conta." : c.texto, ...(m && m[1].length <= 6 ? { numero: m[1], unidade: m[2] } : {}) };
}

const DICA = "Sem valores em dinheiro, peso ou calorias. A foto não sai do seu aparelho até você postar.";
/** A tela: escolhe o jeito, vê a imagem e posta. O arquivo já fica pronto antes do toque: o iPhone só deixa compartilhar na hora do toque. */
export function criaPostar({ $, esc, openDlg, voltaPasso, toast, baixa, uso = () => {}, praOGrupo = null }) {
  let foto = null, formato = "story", aj = { z: 1, x: 0, y: 0 };
  return function postar(c, volta = null, antes = null) {
    let estilo = c.estilo || "noite", arq = null, vez = 0; foto = antes?.foto || null; if (antes) estilo = antes.estilo; else aj = { z: 1, x: 0, y: 0 };
    const sai = () => { foto = null; if (volta) volta(); else $("dlg").close(); };
    const chip = (attr, k, n, on) => `<button type="button" class="rc-chip" ${attr}="${k}" aria-pressed="${on}">${n}</button>`;
    const pinta = async () => {
      const minha = ++vez; arq = null; $("poVai").disabled = $("poBaixa").disabled = true;
      try { await Promise.all([document.fonts?.load('800 100px "Bricolage Grotesque"'), document.fonts?.load('500 40px "Bricolage Grotesque"')]); } catch { /* sem a letra do app, vai a do aparelho */ }
      if (minha !== vez || !$("poImg")) return; const cv = desenhaPostal(c, { formato, estilo, foto, ajuste: aj });
      const png = estilo === "adesivo", blob = await new Promise((ok) => cv.toBlob(ok, png ? "image/png" : "image/jpeg", 0.92)); if (minha !== vez || !$("poImg")) return;
      if (!blob) return toast("Não consegui fazer a imagem neste aparelho.");
      arq = new File([blob], png ? "meu-adesivo.png" : "minha-conquista.jpg", { type: blob.type }); const antes = $("poImg").src; $("poImg").src = URL.createObjectURL(blob); if (antes.startsWith("blob:")) URL.revokeObjectURL(antes);
      $("poImg").dataset.formato = png ? "adesivo" : formato; $("poVai").disabled = $("poBaixa").disabled = false; if (!dedos.size) tiraVivo();
    };
    /* Ajustar a foto: puxar com um dedo, abrir ou fechar com dois, ou usar a barra. Enquanto mexe, um desenho por quadro; ao parar, a imagem final. */
    const dedos = new Map(); let pede = 0, solta = 0;
    const comFoto = () => Boolean(foto) && (estilo === "app" || estilo === "foto");
    const quadro = () => quadroDaFoto(c, estilo, formato);
    const tiraVivo = () => $("poVivo")?.remove();
    const vivo = () => { if (pede) return; pede = requestAnimationFrame(() => { pede = 0; if (!$("poImg") || !comFoto()) return; const cv = desenhaPostal(c, { formato, estilo, foto, ajuste: aj }); cv.id = "poVivo"; cv.setAttribute("aria-hidden", "true"); tiraVivo(); $("poQuadro").append(cv); }); };
    const muda = (z, x, y) => { const l = lugarDaFoto(foto.width, foto.height, ...quadro(), { z, x, y }); aj = { z: l.z, x: l.ax, y: l.ay }; $("poZoom").value = String(Math.round(l.z * 100)); arq = null; $("poVai").disabled = $("poBaixa").disabled = true; vivo(); clearTimeout(solta); if (!dedos.size) solta = setTimeout(pinta, 250); };
    const mostraAjuste = () => { const on = comFoto(); $("poAjuste").hidden = !on; $("poQuadro").classList.toggle("mexe", on); if (on) { $("poZoom").min = String(Math.floor(menorTamanho(foto.width, foto.height, ...quadro()) * 100)); $("poZoom").value = String(Math.round(aj.z * 100)); } };
    const marcaChips = () => { mostraAjuste(); document.querySelectorAll("#poRoot [data-poe]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.poe === estilo))); document.querySelectorAll("#poRoot [data-pof]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pof === formato))); const pede = Boolean(c.pedeFoto) && !foto; $("poCamBt").textContent = foto ? "📷 Tirar outra" : "📷 Tirar foto"; $("poCamBt").classList.toggle("primary", pede); $("poVai").classList.toggle("primary", !pede); $("poVai").textContent = pede ? "Postar sem foto" : "Postar"; const ad = estilo === "adesivo"; $("poFotos").hidden = $("poForm").hidden = ad; if ($("poGrupo")) $("poGrupo").hidden = ad; if (ad) { $("poVai").textContent = "Copiar o adesivo"; $("poVai").classList.add("primary"); } $("poBaixa").textContent = ad ? "Baixar o adesivo" : "Baixar imagem"; $("poDica").textContent = ad ? "Abra a sua foto no Stories e cole por cima. Se não colar, baixe e ponha como figurinha." : DICA; };
    openDlg(`<div id="poRoot" class="rcx po-root"><button type="button" class="link rc-volta" id="poVolta">‹ Voltar</button><h3>Postar</h3>
      <div class="po-quadro" id="poQuadro"><img id="poImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" class="po-img" data-formato="${formato}" alt="Prévia: ${esc(c.rotulo)}. ${esc(c.titulo)}"></div>
      <div class="po-ajuste" id="poAjuste" hidden><p class="hint">Arraste a foto para encaixar.</p><label class="po-zoom"><span>Tamanho</span><input type="range" id="poZoom" min="50" max="400" value="100" aria-label="Tamanho da foto"></label>
        <div class="po-fotos"><button class="btn" type="button" id="poInteira">Mostrar tudo</button><button class="btn" type="button" id="poEnche">Encher o espaço</button></div></div>
      <div class="rc-chips po-chips" role="group" aria-label="Visual">${ESTILOS.map(([k, n]) => chip("data-poe", k, n, k === estilo)).join("")}</div>
      <div class="po-fotos" id="poFotos"><button class="btn" type="button" id="poCamBt">📷 Tirar foto</button><button class="btn" type="button" id="poFotoBt">🖼️ Da galeria</button></div><input type="file" id="poFoto" accept="image/*" hidden><input type="file" id="poCam" accept="image/*" capture="environment" hidden>
      <div class="rc-chips po-chips dois" id="poForm" role="group" aria-label="Tamanho">${chip("data-pof", "story", "Stories", formato === "story")}${chip("data-pof", "post", "Post", formato === "post")}</div>
      <div class="rc-pe po-pe"><button class="btn primary" type="button" id="poVai" disabled>Postar</button><button class="btn" type="button" id="poBaixa" disabled>Baixar imagem</button></div>${praOGrupo ? `<button class="btn" type="button" id="poGrupo">👥 Mandar para o meu grupo</button>` : ""}
      <p class="hint" id="poDica">${DICA}</p></div>`);
    voltaPasso(volta ? sai : null); $("dlg").scrollTop = 0; marcaChips(); pinta();
    $("poVolta").onclick = sai;
    document.querySelectorAll("#poRoot [data-poe]").forEach((b) => (b.onclick = () => { estilo = b.dataset.poe; marcaChips(); pinta(); }));
    document.querySelectorAll("#poRoot [data-pof]").forEach((b) => (b.onclick = () => { formato = b.dataset.pof; marcaChips(); pinta(); }));
    $("poFotoBt").onclick = () => $("poFoto").click(); $("poImg").onclick = () => { if (!comFoto()) $("poFoto").click(); };
    $("poZoom").oninput = () => muda(Number($("poZoom").value) / 100, aj.x, aj.y);
    $("poInteira").onclick = () => muda(0.01, 0, 0); $("poEnche").onclick = () => muda(1, 0, 0);
    ligaDedos($("poQuadro"), { dedos, pode: comFoto, comeca: () => clearTimeout(solta), solta: () => { clearTimeout(solta); pinta(); }, mexe: (f, dx, dy) => { const [W, H] = quadro(), cx = FORMATOS[formato][0] / $("poImg").getBoundingClientRect().width; muda(aj.z * f, aj.x + (dx * cx) / W, aj.y + (dy * cx) / H); } });
    $("poFoto").onchange = $("poCam").onchange = (ev) => { const f = ev.target.files[0]; ev.target.value = ""; if (!f) return; const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { foto = menor(im); aj = { z: 1, x: 0, y: 0 }; if (estilo !== "app") estilo = "foto"; URL.revokeObjectURL(u); if ($("poRoot")) { marcaChips(); pinta(); } }; im.onerror = () => { URL.revokeObjectURL(u); toast("Não consegui abrir essa foto. Tente outra."); }; im.src = u; };
    const salva = () => { baixa(arq.name, arq); };
    if ($("poGrupo")) $("poGrupo").onclick = () => { if (arq) { const era = { foto, estilo }; praOGrupo(arq, () => postar(c, volta, era)); }; };
    $("poBaixa").onclick = () => { if (!arq) return; salva(); toast("Imagem baixada."); };
    $("poVai").onclick = async () => {
      if (!arq) return; uso("postou_conquista");
      if (estilo === "adesivo") { try { await Promise.race([navigator.clipboard.write([new ClipboardItem({ "image/png": arq })]), new Promise((_, nao) => setTimeout(nao, 3000))]); toast("Adesivo copiado. Cole por cima da sua foto."); } catch { salva(); toast("Adesivo baixado. Ponha como figurinha na sua foto."); } return; }
      if (!navigator.canShare?.({ files: [arq] })) { salva(); return toast("Imagem baixada. Agora é só abrir o Instagram ou o Facebook e escolher a foto."); }
      try { await navigator.share({ files: [arq] }); } catch (e) { if (e?.name !== "AbortError") { salva(); toast("Imagem baixada. Agora é só escolher a foto no Instagram ou no Facebook."); } }
    };
  };
}
