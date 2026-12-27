/* ---------- Postal: a imagem de uma conquista para postar (Stories 1080 × 1920 ou post 1080 × 1350) ----------
   Desenhada no aparelho. Nunca leva valor em dinheiro nem peso do corpo: só o que a pessoa fez.
   c = { rotulo, emoji, numero?, unidade?, titulo, frase?, nome?, numeros?: [[valor, nome]], lista?: [textos], pedeFoto?: a foto vem antes de postar } */
export const FORMATOS = { story: [1080, 1920], post: [1080, 1350] };
export const ESTILOS = [["noite", "Medalha"], ["claro", "Claro"], ["foto", "Foto inteira"], ["app", "Tela do app"]];
const COR = { marinho: "#143463", fundo: "#05070a", azul: "#1f5fbf", ceu: "#7ab8ff", ouro: "#ffd24a", ouro2: "#d99a1c", branco: "#ffffff", papel: "#f1f5fb", tinta: "#0f2747", tinta2: "#41556f" };
const fonte = (peso, tam) => `${peso} ${tam}px "Bricolage Grotesque","IBM Plex Sans",system-ui,sans-serif`;

/** Quebra o texto em linhas que cabem na largura. `mede(texto)` devolve a largura. */
export function emLinhas(texto, larg, mede, max = 3) {
  const out = []; let l = "";
  for (const p of String(texto || "").split(/\s+/).filter(Boolean)) { const t = l ? `${l} ${p}` : p; if (l && mede(t) > larg) { out.push(l); l = p; } else l = t; }
  if (l) out.push(l);
  if (out.length === 2 && !out[1].includes(" ") && out[0].split(" ").length > 2) { const p = out[0].split(" "); out[1] = `${p.pop()} ${out[1]}`; out[0] = p.join(" "); }   // não deixa uma palavra sozinha embaixo
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/.{0,2}$/, "…"); }
  return out;
}
export function desenhaPostal(c, { formato = "story", estilo = "noite", foto = null } = {}) {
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
    if (foto) { const e = Math.max(W / foto.width, H / foto.height), w = foto.width * e, h = foto.height * e; g.drawImage(foto, (W - w) / 2, (H - h) / 2, w, h); } else { g.fillStyle = COR.marinho; g.fillRect(0, 0, W, H); }
    const s = g.createLinearGradient(0, H * 0.35, 0, H); s.addColorStop(0, "rgba(5,7,10,0)"); s.addColorStop(0.55, "rgba(5,7,10,.72)"); s.addColorStop(1, "rgba(5,7,10,.94)"); g.fillStyle = s; g.fillRect(0, 0, W, H);
    const temN = Boolean(c.numeros?.length), base = pe - 70 - (temN ? 170 : 0); g.font = fonte(800, 112); const l = emLinhas(c.titulo, W - 2 * M, (t) => g.measureText(t).width, 3), y0 = base - (l.length - 1) * 118;
    g.font = fonte(700, 40); const r = `${c.emoji} ${c.rotulo}`, lr = g.measureText(r).width + 60; g.fillStyle = COR.azul; g.beginPath(); g.roundRect(M, y0 - 214, lr, 78, 39); g.fill(); texto(r, M + 30, y0 - 161, 700, 40, COR.branco);
    l.forEach((t, i) => texto(t, M, y0 + i * 118, 800, 112, COR.branco));
    if (temN) conta(base + 130, COR.branco, "rgba(255,255,255,.8)");
    marca("rgba(255,255,255,.85)", M, pe + 20, "left"); return cv;
  }
  if (estilo === "app") {   // a telinha do app: cabeçalho, a foto (se houver) e um cartão com o que foi feito
    g.fillStyle = COR.papel; g.fillRect(0, 0, W, H); g.fillStyle = COR.marinho; g.fillRect(0, 0, W, topo + 40); texto("Meus Gastos", M, topo - 14, 800, 60, COR.branco);
    let y = topo + 90; const x = 60, L = W - 2 * x, itens = c.lista || [];
    if (foto) { const h = story ? 600 : 440, e = Math.max(L / foto.width, h / foto.height), w2 = foto.width * e, h2 = foto.height * e; g.save(); g.beginPath(); g.roundRect(x, y, L, h, 44); g.clip(); g.drawImage(foto, x + (L - w2) / 2, y + (h - h2) / 2, w2, h2); g.restore(); y += h + 36; }
    const fim = pe - 60; g.fillStyle = COR.branco; g.beginPath(); g.roundRect(x, y, L, fim - y, 44); g.fill();
    texto(`${c.emoji} ${c.rotulo}`, x + 50, y + 88, 700, 42, COR.azul); let z = linhas(c.titulo, x + 50, y + 192, 800, foto ? 76 : 92, COR.tinta, "left", L - 100, 2);
    if (c.numeros?.length) { conta(z + 34, COR.azul, COR.tinta2, x + 50, L - 100); z += 150; } else if (c.frase && !itens.length) z = linhas(c.frase, x + 50, z, 500, 46, COR.tinta2, "left", L - 100, 3, 1.3);
    const passo = 72, cabem = Math.max(0, Math.floor((fim - z - 20) / passo)), mostra = itens.length > cabem ? itens.slice(0, Math.max(0, cabem - 1)) : itens;
    g.font = fonte(600, 42); mostra.forEach((t, i) => { const [l] = emLinhas(t, L - 190, (s) => g.measureText(s).width, 1), yy = z + 40 + i * passo; g.fillStyle = COR.azul; g.beginPath(); g.arc(x + 74, yy - 14, 24, 0, Math.PI * 2); g.fill(); g.strokeStyle = COR.branco; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(x + 63, yy - 14); g.lineTo(x + 71, yy - 5); g.lineTo(x + 86, yy - 23); g.stroke(); texto(l, x + 120, yy, 600, 42, COR.tinta); });
    if (itens.length > mostra.length && cabem) texto(`e mais ${itens.length - mostra.length}`, x + 120, z + 40 + mostra.length * passo, 500, 40, COR.tinta2);
    marca(COR.azul, W / 2, pe + 20, "center"); return cv;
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

/** A tela: escolhe o jeito, vê a imagem e posta. O arquivo já fica pronto antes do toque: o iPhone só deixa compartilhar na hora do toque. */
export function criaPostar({ $, esc, openDlg, voltaPasso, toast, baixa, uso = () => {} }) {
  let foto = null, formato = "story";
  return function postar(c, volta = null) {
    let estilo = c.estilo || "noite", arq = null, vez = 0; foto = null;
    const sai = () => { foto = null; if (volta) volta(); else $("dlg").close(); };
    const chip = (attr, k, n, on) => `<button type="button" class="rc-chip" ${attr}="${k}" aria-pressed="${on}">${n}</button>`;
    const pinta = async () => {
      const minha = ++vez; arq = null; $("poVai").disabled = $("poBaixa").disabled = true;
      try { await Promise.all([document.fonts?.load('800 100px "Bricolage Grotesque"'), document.fonts?.load('500 40px "Bricolage Grotesque"')]); } catch { /* sem a letra do app, vai a do aparelho */ }
      if (minha !== vez || !$("poImg")) return; const cv = desenhaPostal(c, { formato, estilo, foto });
      const blob = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.92)); if (minha !== vez || !$("poImg")) return;
      if (!blob) return toast("Não consegui fazer a imagem neste aparelho.");
      arq = new File([blob], "minha-conquista.jpg", { type: "image/jpeg" }); const antes = $("poImg").src; $("poImg").src = URL.createObjectURL(blob); if (antes.startsWith("blob:")) URL.revokeObjectURL(antes);
      $("poImg").dataset.formato = formato; $("poVai").disabled = $("poBaixa").disabled = false;
    };
    const marcaChips = () => { document.querySelectorAll("#poRoot [data-poe]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.poe === estilo))); document.querySelectorAll("#poRoot [data-pof]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pof === formato))); const pede = Boolean(c.pedeFoto) && !foto; $("poCamBt").textContent = foto ? "📷 Tirar outra" : "📷 Tirar foto"; $("poCamBt").classList.toggle("primary", pede); $("poVai").classList.toggle("primary", !pede); $("poVai").textContent = pede ? "Postar sem foto" : "Postar"; };
    openDlg(`<div id="poRoot" class="rcx po-root"><button type="button" class="link rc-volta" id="poVolta">‹ Voltar</button><h3>Postar</h3>
      <img id="poImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" class="po-img" data-formato="${formato}" alt="Prévia: ${esc(c.rotulo)}. ${esc(c.titulo)}">
      <div class="rc-chips po-chips" role="group" aria-label="Visual">${ESTILOS.map(([k, n]) => chip("data-poe", k, n, k === estilo)).join("")}</div>
      <div class="po-fotos"><button class="btn" type="button" id="poCamBt">📷 Tirar foto</button><button class="btn" type="button" id="poFotoBt">🖼️ Da galeria</button></div><input type="file" id="poFoto" accept="image/*" hidden><input type="file" id="poCam" accept="image/*" capture="environment" hidden>
      <div class="rc-chips po-chips dois" role="group" aria-label="Tamanho">${chip("data-pof", "story", "Stories", formato === "story")}${chip("data-pof", "post", "Post", formato === "post")}</div>
      <div class="rc-pe po-pe"><button class="btn primary" type="button" id="poVai" disabled>Postar</button><button class="btn" type="button" id="poBaixa" disabled>Baixar imagem</button></div>
      <p class="hint">Sem valores em dinheiro, peso ou calorias. A foto não sai do seu aparelho até você postar.</p></div>`);
    voltaPasso(volta ? sai : null); $("dlg").scrollTop = 0; marcaChips(); pinta();
    $("poVolta").onclick = sai;
    document.querySelectorAll("#poRoot [data-poe]").forEach((b) => (b.onclick = () => { estilo = b.dataset.poe; marcaChips(); pinta(); }));
    document.querySelectorAll("#poRoot [data-pof]").forEach((b) => (b.onclick = () => { formato = b.dataset.pof; marcaChips(); pinta(); }));
    $("poFotoBt").onclick = $("poImg").onclick = () => $("poFoto").click(); $("poCamBt").onclick = () => $("poCam").click();   // dois botões: em muitos Androids a galeria não oferece a câmera
    $("poFoto").onchange = $("poCam").onchange = (ev) => { const f = ev.target.files[0]; ev.target.value = ""; if (!f) return; const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { foto = im; if (estilo !== "app") estilo = "foto"; URL.revokeObjectURL(u); if ($("poRoot")) { marcaChips(); pinta(); } }; im.onerror = () => { URL.revokeObjectURL(u); toast("Não consegui abrir essa foto. Tente outra."); }; im.src = u; };
    const salva = () => { baixa(arq.name, arq); };
    $("poBaixa").onclick = () => { if (!arq) return; salva(); toast("Imagem baixada."); };
    $("poVai").onclick = async () => {
      if (!arq) return; uso("postou_conquista");
      if (!navigator.canShare?.({ files: [arq] })) { salva(); return toast("Imagem baixada. Agora é só abrir o Instagram ou o Facebook e escolher a foto."); }
      try { await navigator.share({ files: [arq] }); } catch (e) { if (e?.name !== "AbortError") { salva(); toast("Imagem baixada. Agora é só escolher a foto no Instagram ou no Facebook."); } }
    };
  };
}
