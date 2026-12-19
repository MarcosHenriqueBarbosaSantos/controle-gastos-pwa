// Mede se a página balança para o lado (overflow horizontal) em tablet e notebook, nos 3 temas, retrato e paisagem.
// Uso: com o servidor no ar (`python3 -m http.server 5180`): `node scripts/larguras.mjs` (ou HASHES="#demo,#motorista" TEMAS=claro,noite,preto).
// Opções: PRINTS=pasta (salva prints), LETRAS=,grande,maior, TELAS=inicio,l,mot,menu, LARGS=768x1024,820x1180, CHROME=/usr/bin/google-chrome
let chromium; try { ({ chromium } = await import("playwright-core")); } catch { ({ chromium } = await import(process.env.PW || "/opt/node-tools/node_modules/playwright-core/index.mjs")); }
const hashes = (process.env.HASHES || "#demo,#motorista").split(","), temas = (process.env.TEMAS || "claro,noite,preto").split(",");
const letras = (process.env.LETRAS ?? "").split(","), telas = (process.env.TELAS || "inicio,l,mot,menu").split(",");
const tamanhos = (process.env.LARGS || "768x1024,1024x768,820x1180,1180x820,1024x1366,1366x768").split(",").map((s) => s.split("x").map(Number));
const nav = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
let ruins = 0, total = 0;
for (const hash of hashes) for (const tema of temas) for (const letra of letras) for (const [w, h] of tamanhos) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: "block" });
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.addInitScript(([t, l]) => { try { localStorage.setItem("cg-cor", t); if (l) localStorage.setItem("cg-letra", l); localStorage.setItem("cg-cor-visto", "1"); localStorage.setItem("cg-conhece", "1"); } catch (e) {} }, [tema, letra]);
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date("2026-11-04T10:00:00") });
  await p.goto("http://localhost:5180/index.html" + hash); await p.waitForTimeout(3500);
  for (let i = 0; i < 3; i++) { const b = p.locator("dialog[open] button", { hasText: /^Pular$/ }); if (await b.count()) { await b.first().click(); await p.waitForTimeout(300); } }
  for (const t of telas) {
    if (t !== "inicio") { await p.evaluate((x) => document.querySelector(`[data-nav=${x}]`)?.click() || document.querySelector(`.bnav button[data-nav=${x}], [data-nav=${x}]`)?.click(), t); await p.waitForTimeout(900); }
    const r = await p.evaluate(() => {
      const de = document.documentElement, W = de.clientWidth;
      const fora = [];
      for (const e of document.body.querySelectorAll("*")) {
        const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue;
        const cs = getComputedStyle(e); if (cs.position === "fixed" && b.right <= W + 1) continue;
        if (b.right > W + 1 && !e.closest("[hidden],dialog:not([open])") && cs.visibility !== "hidden") {
          let o = e.parentElement, cortado = false; for (; o && o !== document.body; o = o.parentElement) { const c = getComputedStyle(o); if (/(auto|scroll|hidden|clip)/.test(c.overflowX) && o.getBoundingClientRect().right <= W + 1) { cortado = true; break; } }
          if (!cortado) fora.push((e.id ? "#" + e.id : e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/)[0] : "")) + " " + Math.round(b.right));
        }
      }
      return { sw: Math.max(de.scrollWidth, document.body.scrollWidth), W, alt: de.scrollHeight, fora: fora.slice(0, 6), n: fora.length };
    });
    total++; const mau = r.sw > r.W + 1; if (mau) ruins++;
    console.log(`${mau ? "RUIM" : "ok  "} ${hash} ${tema}${letra ? "/" + letra : ""} ${w}x${h} ${t}: largura ${r.sw}/${r.W} altura ${r.alt}${mau ? " fora: " + r.fora.join("; ") : ""}`);
    if (process.env.PRINTS) { const fs = await import("node:fs"); fs.mkdirSync(process.env.PRINTS, { recursive: true }); await p.screenshot({ path: `${process.env.PRINTS}/${w}x${h}-${tema}-${hash.slice(1)}-${t}.png` }); }
  }
  await ctx.close();
}
await nav.close();
console.log(`\nLarguras: ${total - ruins} de ${total} sem balançar para o lado`);
process.exit(ruins ? 1 : 0);
