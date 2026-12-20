// Mede o contraste (WCAG AA) do texto das telas, nos três temas e nos três tamanhos de letra.
// Uso: com o servidor no ar (`python3 -m http.server 5180`), `node scripts/contraste-telas.mjs "#demo"` (ou "#motorista").
// Opções por variável: TEMAS=claro,noite,preto  LETRAS=,grande,maior  CHROME=/usr/bin/google-chrome  LARG=820x1180 (tablet/notebook; sem isto, celular 390x844)
// Não depende do axe: lê as cores que o navegador de fato desenha. Texto sobre degradê ou imagem é medido pela cor mais clara e mais escura do degradê.
let chromium; try { ({ chromium } = await import("playwright-core")); } catch { ({ chromium } = await import(process.env.PW || "/opt/node-tools/node_modules/playwright-core/index.mjs")); }
const hash = process.argv[2] || "#demo";
const temas = (process.env.TEMAS || "claro,noite,preto").split(","), letras = (process.env.LETRAS ?? ",grande,maior").split(",");
const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, channel: process.env.CHROME ? undefined : "msedge", headless: true, args: ["--no-sandbox"] });
const medir = () => {
  const num = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const sobre = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const razao = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const fundos = (el) => {   // lista de fundos possíveis (um só, ou os extremos de um degradê)
    let camadas = [], e = el;
    for (; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e), bi = cs.backgroundImage, bc = num(cs.backgroundColor);
      if (bi && bi !== "none") {
        const cores = [...bi.matchAll(/rgba?\([^)]+\)/g)].map((m) => num(m[0])).filter((c) => c && c.a > .5);
        if (cores.length && !/url\(/.test(bi)) { camadas.push({ grad: cores }); break; }
      }
      if (bc && bc.a > 0) { camadas.push({ c: bc }); if (bc.a >= 1) break; }
    }
    let bases = [{ r: 255, g: 255, b: 255, a: 1 }];
    for (const k of camadas.reverse()) {
      if (k.grad) bases = k.grad.map((g) => sobre(g, bases[0]));
      else bases = bases.map((b) => sobre(k.c, b));
    }
    return bases;
  };
  const opac = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  const ruins = [], vistos = new Set(); let total = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const t = n.textContent.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || ["SCRIPT", "STYLE", "OPTION"].includes(el.tagName)) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) continue;
    if (!el.closest("[hidden]") === false) continue;
    const dentro = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.x + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.y + r.height / 2)));
    if (r.bottom < 0 || r.top > innerHeight * 3) continue;
    if (el.closest("[disabled],[aria-disabled=true]")) continue;
    const f0 = num(cs.color); if (!f0) continue; total++;
    const o = opac(el), bs = fundos(el);
    const px = parseFloat(cs.fontSize), forte = Number(cs.fontWeight) >= 700, grande = px >= 24 || (px >= 18.66 && forte), alvo = grande ? 3 : 4.5;
    const pior = Math.min(...bs.map((b) => razao(sobre({ ...f0, a: f0.a * o }, b), b)));
    if (pior < alvo) { const k = (el.className || el.tagName) + "|" + t.slice(0, 20); if (!vistos.has(k)) { vistos.add(k); ruins.push({ txt: t.slice(0, 40), el: el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""), razao: Math.round(pior * 100) / 100, alvo }); } }
  }
  return { total, ruins };
};
let falhas = 0;
for (const letra of letras) for (const tema of temas) {
  const ctx = await nav.newContext({ viewport: { width: Number((process.env.LARG || "390x844").split("x")[0]), height: Number((process.env.LARG || "390x844").split("x")[1]) }, hasTouch: true, isMobile: !process.env.LARG, serviceWorkers: "block" });
  if (process.env.CENARIO) await ctx.addInitScript((d) => { try { localStorage.setItem("cg-demo-v12", JSON.stringify(d)); } catch { /* nada */ } }, (await import("../tests/fixtures/cenario-v379.mjs")).cenarioV379());   // CENARIO=v379: as contas dos prints do dono, em 19/12/2026
  await ctx.addInitScript(([t, l]) => { try { localStorage.setItem("cg-cor", t); if (l) localStorage.setItem("cg-letra", l); localStorage.setItem("cg-cor-visto", "1"); localStorage.setItem("cg-conhece", "1"); } catch { /* nada */ } }, [tema, letra]);
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date(process.env.CENARIO ? "2026-12-19T10:00:00" : "2026-11-04T10:00:00") });
  await p.goto("http://localhost:5180/" + hash); await p.waitForTimeout(4500);
  for (let i = 0; i < 3; i++) { const b = p.locator("dialog[open] button", { hasText: /^Pular$/ }); if (await b.count()) { await b.first().click(); await p.waitForTimeout(300); } }
  const ir = async (n) => { await p.evaluate((x) => document.querySelector(`[data-nav=${x}]`)?.click(), n); await p.waitForTimeout(900); };
  const telas = process.env.CENARIO ? [["Início", "inicio"], ["Contas", "contas"]] : [["Início", "inicio"], ["Extrato", "l"], ["Jornada", "mot"], ["Mais", "menu"], ["Lançar", "mais"], ["Contas", "contas"]];
  for (const [nome, id] of telas) {
    await ir(id);
    const r = await p.evaluate(medir);
    falhas += r.ruins.length;
    console.log(`[${tema}${letra ? "/" + letra : ""}] ${nome}: ${r.total} textos, ${r.ruins.length} abaixo do AA`);
    r.ruins.slice(0, Number(process.env.MOSTRA || 12)).forEach((x) => console.log(`    ${x.razao}:1 (precisa ${x.alvo}) ${x.el} "${x.txt}"`));
  }
  if (process.env.CENARIO) {   // Contas nas três abas e com o menu Mais aberto
    for (const k of ["atrasadas", "pagar", "pagas"]) {
      await p.evaluate((x) => document.querySelector(`[data-cf=${x}]`)?.click(), k); await p.waitForTimeout(500);
      if (k === "atrasadas") await p.evaluate(() => document.querySelector(".atr-menu summary")?.click());
      const r = await p.evaluate(medir); falhas += r.ruins.length;
      console.log(`[${tema}${letra ? "/" + letra : ""}] Contas, aba ${k}: ${r.total} textos, ${r.ruins.length} abaixo do AA`);
      r.ruins.slice(0, Number(process.env.MOSTRA || 12)).forEach((x) => console.log(`    ${x.razao}:1 (precisa ${x.alvo}) ${x.el} "${x.txt}"`));
    }
  }
  if (hash === "#motorista") {   // a jornada rodando também é uma tela
    await ir("mot"); await p.evaluate(() => document.getElementById("motIniciar")?.click()); await p.waitForTimeout(900);
    const r = await p.evaluate(medir); falhas += r.ruins.length;
    console.log(`[${tema}${letra ? "/" + letra : ""}] Jornada ativa: ${r.total} textos, ${r.ruins.length} abaixo do AA`);
    r.ruins.slice(0, Number(process.env.MOSTRA || 12)).forEach((x) => console.log(`    ${x.razao}:1 (precisa ${x.alvo}) ${x.el} "${x.txt}"`));
  }
  await ctx.close();
}
await nav.close();
console.log(falhas ? `\n${falhas} texto(s) abaixo do AA.` : "\nTodo o texto medido passa no AA.");
process.exit(falhas ? 1 : 0);
