import { chromium } from "/home/claude/controle-gastos-pwa/node_modules/playwright-core/index.mjs";
import fs from "fs";
const [,, DADOS = "big", PORTA = "5181", CPU = "6", MODO = "tudo"] = process.argv;
const ls = JSON.parse(fs.readFileSync("/tmp/perf/ls.json")); ls["cg-demo-mot-v2"] = fs.readFileSync(`/tmp/perf/${DADOS}.json`, "utf8");
const URL = `http://localhost:${PORTA}/`;
const initScript = `(() => {
  const ls = ${JSON.stringify(ls)}; try { if (!sessionStorage.getItem("cg-semeado")) { for (const k in ls) if (k === "cg-demo-mot-v2" ? !localStorage.getItem(k) : localStorage.getItem(k) === null) localStorage.setItem(k, ls[k]); sessionStorage.setItem("cg-semeado","1"); } } catch {}
  if (${process.env.FIX ? "true" : "false"}) { const d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML"); Object.defineProperty(Element.prototype, "innerHTML", { configurable: true, get() { return d.get.call(this); }, set(v) { if (this.id === "fResumo") { if (this.__v === v) return; this.__v = v; } d.set.call(this, v); } }); }
  window.__lt = []; window.__ev = []; window.__t = {};
  try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true }); } catch {}
  try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__ev.push([e.name, Math.round(e.startTime), Math.round(e.duration), Math.round(e.processingEnd - e.processingStart)]))).observe({ type: "event", durationThreshold: 16, buffered: true }); } catch {}
  try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.name === "first-contentful-paint") window.__t.fcp = Math.round(e.startTime); })).observe({ type: "paint", buffered: true }); } catch {}
  try { new PerformanceObserver(l => { const x = l.getEntries().at(-1); window.__t.lcp = Math.round(x.startTime); }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}
  const poll = () => { if (document.getElementById("motIniciar") || document.getElementById("motCirc")) { window.__t.tela = Math.round(performance.now()); return; } requestAnimationFrame(poll); }; requestAnimationFrame(poll);
})();`;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-background-networking"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: false });
await ctx.addInitScript(initScript);
// bibliotecas de fora: bloqueadas neste ambiente; respondem vazio (pesos de fora vão em separado, estimados)
const fora = []; await ctx.route(/^https?:\/\/(?!localhost)/, (r) => { fora.push(r.request().url().slice(0, 90)); r.fulfill({ status: 200, contentType: "text/css", body: "" }); });
const sw = async (p, cpu) => { const c = await ctx.newCDPSession(p); await c.send("Emulation.setCPUThrottlingRate", { rate: cpu }); return c; };

async function carrega(nome, esperaSW) {
  const p = await ctx.newPage(); const c = await sw(p, Number(CPU));
  await c.send("Network.enable"); await c.send("Performance.enable"); await c.send("Profiler.enable"); await c.send("Profiler.startPreciseCoverage", { callCount: false, detailed: false });
  const reqs = new Map(), fim = [];
  c.on("Network.requestWillBeSent", (e) => reqs.set(e.requestId, { url: e.request.url }));
  c.on("Network.responseReceived", (e) => { const r = reqs.get(e.requestId); if (r) { r.tipo = e.type; r.sw = e.response.fromServiceWorker; r.disco = e.response.fromDiskCache; } });
  c.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; fim.push(r); } });
  const t0 = Date.now(); await p.goto(URL + "#motorista", { waitUntil: "commit" });
  await p.waitForFunction(() => window.__t && window.__t.tela, null, { timeout: 120000 });
  const tTela = Date.now() - t0;
  const quando = await p.evaluate(() => ({ ...window.__t, fcp: (performance.getEntriesByType("paint").find((e) => e.name === "first-contentful-paint") || {}).startTime, lt: window.__lt.slice() }));
  const bytesTela = [...reqs.values()].reduce((s, r) => s + (r.bytes || 0), 0);
  const metricas0 = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  await p.waitForTimeout(esperaSW);   // o que baixa depois da primeira tela (instalação do service worker)
  const cov = (await c.send("Profiler.takePreciseCoverage").catch(() => ({ result: [] }))).result;
  const porScript = []; for (const s of cov) { if (!/localhost/.test(s.url)) continue; const n = Math.max(...s.functions.flatMap((f) => f.ranges.map((r) => r.endOffset)), 0); const a = new Uint8Array(n); for (const f of s.functions) for (const r of f.ranges) a.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset); porScript.push({ url: s.url.replace(URL, ""), n, usado: a.reduce((x, y) => x + y, 0) }); }
  const lista = [...reqs.values()].filter((r) => r.bytes);
  const soma = (f) => lista.filter(f).reduce((s, r) => s + r.bytes, 0);
  const res = { nome, tTela, fcp: Math.round(quando.fcp), lcp: quando.lcp, telaNoPage: quando.tela, bytesAteTela: bytesTela, bytesTotal: soma(() => true), js: soma((r) => /\.js/.test(r.url)), css: soma((r) => /\.css/.test(r.url)), outros: soma((r) => !/\.(js|css)/.test(r.url)), nReq: lista.length, doSW: lista.filter((r) => r.sw).length, ltAteTela: quando.lt.filter((x) => x[0] < quando.tela + 50), ltTotal: await p.evaluate(() => window.__lt.slice()).catch(() => []), metricas0, cobertura: porScript.sort((a, b) => b.n - a.n).slice(0, 8) };
  res.TBT = res.ltAteTela.reduce((s, x) => s + Math.max(0, x[1] - 50), 0);
  res.grandes = lista.sort((a, b) => b.bytes - a.bytes).slice(0, 6).map((r) => [r.url.replace(URL, ""), r.bytes]);
  return { p, c, res };
}
const saida = {};
if (MODO === "tudo" || MODO === "carga") {
  const f = await carrega("frio", 25000); saida.frio = f.res; await f.p.close();
  const q = await carrega("quente", 4000); saida.quente = q.res; await q.p.close();
  const q2 = await carrega("quente2", 4000); saida.quente2 = q2.res;
  saida.nodes = await q2.p.evaluate(() => ({ nos: document.querySelectorAll("*").length, heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576) }));
  saida.fora = [...new Set(fora)];
  await q2.p.close();
}
if (MODO === "tudo" || MODO === "toques") {
  const p = await ctx.newPage(); const c = await sw(p, Number(CPU)); await c.send("Performance.enable");
  await p.goto(URL + "#motorista"); await p.waitForFunction(() => window.__t.tela, null, { timeout: 120000 }); await p.waitForTimeout(3000);
  const toca = async (nome, sel, nth = 0) => {
    const bb = await p.evaluate(([s, n]) => { const e = document.querySelectorAll(s)[n]; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, [sel, nth]); await p.waitForTimeout(300);
    await p.evaluate(() => { window.__ev.length = 0; window.__t0 = performance.now(); });
    const m0 = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    if (process.env.PT) { await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 500 }); await c.send("Profiler.start"); }
    await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(1500);
    if (process.env.PT) { const { profile } = await c.send("Profiler.stop"), no = new Map(profile.nodes.map((n) => [n.id, n])), ag = {}; profile.samples.forEach((id, i) => { const n = no.get(id), k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.replace(URL, "")}:${n.callFrame.lineNumber + 1}`; if (!/idle|program/.test(k)) ag[k] = (ag[k] || 0) + profile.timeDeltas[i] / 1000; }); (saida.perfilToque ||= {})[nome] = Object.entries(ag).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => Math.round(v) + "ms " + k); }
    const m1 = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    const r = await p.evaluate(() => ({ ev: window.__ev.slice(), lt: window.__lt.filter((x) => x[0] >= window.__t0 - 20) }));
    const pior = r.ev.reduce((a, e) => (e[2] > a ? e[2] : a), 0), proc = r.ev.reduce((a, e) => Math.max(a, e[3]), 0);
    saida.toques ||= []; saida.toques.push({ nome, ate_pintar_ms: pior, tratador_ms: proc, tarefasLongas: r.lt.map((x) => x[1]), cpuMs: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000), scriptMs: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000), estiloMs: Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000), layoutMs: Math.round((m1.LayoutDuration - m0.LayoutDuration) * 1000) });
  };
  await toca("Iniciar jornada", "#motIniciar");
  if (await p.locator("#icOk").isVisible().catch(() => false)) await toca("Iniciar: 1a janela (km do painel)", "#icOk");
  if (await p.locator("#caNada").isVisible().catch(() => false)) await toca("Iniciar: 2a tela 'Não ganhei nada'", "#caNada");
  await p.waitForSelector("#motCirc", { timeout: 15000 }).catch(async () => { await p.screenshot({ path: "/tmp/perf/erro.png" }); console.log(await p.evaluate(() => (document.getElementById("dlg")?.open ? document.getElementById("dlg").innerText.slice(0,300) : "sem dialogo") + " | " + document.title)); throw new Error("sem motCirc"); }); await p.waitForTimeout(1500);
  // custo do relógio de 1 s e do resto parado (10 s)
  const a0 = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])); const l0 = await p.evaluate(() => window.__lt.length);
  await p.waitForTimeout(10000);
  const a1 = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])); const l1 = await p.evaluate((i) => ({ n: window.__lt.length, lt: window.__lt.slice(i) }), l0);
  saida.parado10s = { cpuMs_por_10s: Math.round((a1.TaskDuration - a0.TaskDuration) * 1000), scriptMs: Math.round((a1.ScriptDuration - a0.ScriptDuration) * 1000), layoutMs: Math.round((a1.LayoutDuration - a0.LayoutDuration) * 1000), estiloMs: Math.round((a1.RecalcStyleDuration - a0.RecalcStyleDuration) * 1000), tarefasLongas: l1.lt.length };
  await toca("Pausar", "#motCirc");
  await toca("Continuar", "#motCirc");
  await toca("Encerrar (1o toque, arma)", "#motParar");
  await toca("Encerrar (2o toque, encerra)", "#motParar");
  await p.waitForTimeout(800);
  saida.dialogo = await p.evaluate(() => ({ aberto: document.getElementById("dlg")?.open, campos: document.querySelectorAll("#dlg input").length, nos: document.querySelectorAll("*").length }));
  await p.close();
}
if (MODO === "idle") {
  const p = await ctx.newPage(); const c = await sw(p, Number(CPU)); await c.send("Performance.enable");
  await p.goto(URL + "#motorista"); await p.waitForFunction(() => window.__t.tela, null, { timeout: 120000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.getElementById("motIniciar").click(); }); await p.waitForTimeout(1500);
  for (const id of ["icOk", "caNada"]) { await p.evaluate((i) => document.getElementById(i)?.click(), id); await p.waitForTimeout(1200); }
  await p.waitForSelector("#motCirc", { timeout: 15000 }); await p.waitForTimeout(2000);
  const mede = async (nome) => { const g = async () => Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])); const a = await g(); await p.waitForTimeout(8000); const z = await g(); (saida.idle ||= {})[nome] = { cpu_pct: Math.round((z.TaskDuration - a.TaskDuration) / 8 * 100), estilo_ms_por_s: Math.round((z.RecalcStyleDuration - a.RecalcStyleDuration) / 8 * 1000), script_ms_por_s: Math.round((z.ScriptDuration - a.ScriptDuration) / 8 * 1000), layout_ms_por_s: Math.round((z.LayoutDuration - a.LayoutDuration) / 8 * 1000) }; };
  saida.nos = await p.evaluate(() => document.querySelectorAll("*").length);
  saida.animados = await p.evaluate(() => document.getAnimations().map((a) => (a.effect?.target?.className?.toString?.() || a.effect?.target?.id || a.effect?.target?.tagName) + ":" + (a.animationName || a.transitionProperty)).slice(0, 25));
  if (process.env.PERFIL) { await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 1000 }); await c.send("Profiler.start"); await p.waitForTimeout(8000); const { profile } = await c.send("Profiler.stop"); const dt = profile.timeDeltas, ids = profile.samples, auto = {}; const no = new Map(profile.nodes.map((n) => [n.id, n]));
    ids.forEach((id, i) => { const n = no.get(id), k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.replace(URL, "")}:${n.callFrame.lineNumber + 1}`; auto[k] = (auto[k] || 0) + dt[i] / 1000; });
    saida.perfil = Object.entries(auto).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${Math.round(v)}ms ${k}`); }
  saida.mutacoesPorSegundo = await p.evaluate(() => new Promise((ok) => { let n = 0; const mo = new MutationObserver((l) => { n += l.length; }); mo.observe(document.getElementById("fResumo"), { childList: true, subtree: true }); setTimeout(() => { mo.disconnect(); ok(n / 3); }, 3000); }));
  await mede("normal");
  await p.evaluate(() => { const el = document.getElementById("fResumo"), d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML"); Object.defineProperty(el, "innerHTML", { set(v) { if (el.__v !== v) { el.__v = v; d.set.call(el, v); } }, get() { return d.get.call(el); } }); });
  saida.mutacoesDepoisDaCorrecao = await p.evaluate(() => new Promise((ok) => { let n = 0; const mo = new MutationObserver((l) => { n += l.length; }); mo.observe(document.getElementById("fResumo"), { childList: true, subtree: true }); setTimeout(() => { mo.disconnect(); ok(n / 3); }, 3000); }));
  await mede("so reescreve o resumo se mudou (correcao proposta)");
  await p.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" }); await mede("sem animacoes CSS");
  await p.evaluate(() => { for (let i = 1; i < 99999; i++) clearInterval(i); }); await mede("sem animacoes e sem o relogio de 1 s");
  await p.close();
}
if (MODO === "perfilcarga") {
  const f = await carrega("frio", 12000); await f.p.close();
  const p = await ctx.newPage(); const c = await sw(p, Number(CPU)); await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 1000 }); await c.send("Profiler.start");
  await p.goto(URL + "#motorista"); await p.waitForFunction(() => window.__t.tela, null, { timeout: 120000 }); await p.waitForTimeout(500);
  const { profile } = await c.send("Profiler.stop"); const dt = profile.timeDeltas, no = new Map(profile.nodes.map((n) => [n.id, n])), porUrl = {}, porFn = {};
  profile.samples.forEach((id, i) => { const n = no.get(id), u = n.callFrame.url.replace(URL, "") || n.callFrame.functionName; porUrl[u] = (porUrl[u] || 0) + dt[i] / 1000; const k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.replace(URL, "")}:${n.callFrame.lineNumber + 1}`; porFn[k] = (porFn[k] || 0) + dt[i] / 1000; });
  saida.porArquivo = Object.entries(porUrl).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${Math.round(v)}ms ${k}`);
  saida.porFuncao = Object.entries(porFn).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => `${Math.round(v)}ms ${k}`);
}
console.log(JSON.stringify({ DADOS, CPU, PORTA, ...saida }, null, 1));
await b.close();
