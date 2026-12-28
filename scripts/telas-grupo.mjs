// Duas pessoas no "Meu grupo", do convite à conversa, num servidor de mentira. Uso: node scripts/telas-grupo.mjs (FOTOS=pasta guarda imagens das telas)
import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLIENTE_GRUPO, criaServidorDoGrupo } from "../tests/fixtures/grupo-falso.mjs";

const RAIZ = fileURLToPath(new URL("..", import.meta.url)), TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; fs.readFile(path.join(RAIZ, p), (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": TIPOS[path.extname(p)] || "application/octet-stream" }); r.end(d); }); });
await new Promise((ok) => srv.listen(0, ok));
const BASE = `http://localhost:${srv.address().port}/`;
let nav; try { nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : { channel: "msedge" }); } catch { nav = await chromium.launch(); }
const confere = (c, m) => { if (!c) throw new Error(m); }, FOTOS = process.env.FOTOS || "";

async function aparelho(s, nome, { w = 390, h = 844, noite = false, letra = "" } = {}) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, serviceWorkers: "block", colorScheme: noite ? "dark" : "light", reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort()); await ctx.route(/vendor\/supabase-/, (r) => r.fulfill({ contentType: "text/javascript", body: CLIENTE_GRUPO }));
  await ctx.exposeFunction("__grp", s.para(nome)); await ctx.addInitScript((l) => { try { if (l.letra) localStorage.setItem("cg-letra", l.letra); if (l.noite) localStorage.setItem("cg-tema", "escuro"); } catch { /* página em branco */ } const f = window.fetch; window.fetch = (u, o) => (/^https?:\/\/(?!localhost)/.test(String(u?.url || u)) ? Promise.reject(new TypeError("Failed to fetch")) : f(u, o));   /* nada sai do computador, nem ao fechar a página */
    Object.defineProperty(navigator, "share", { value: undefined }); }, { letra, noite });
  const pg = await ctx.newPage(), erros = []; pg.on("pageerror", (e) => erros.push(e.message)); pg.setDefaultTimeout(6000);
  const d = { pg, ctx, erros, w: (ms) => pg.waitForTimeout(ms), texto: (x = "#dlg") => pg.evaluate((y) => [...document.querySelectorAll(y)].find((e) => e.offsetParent || e.open)?.innerText || "", x),
    clica: async (x, ms = 450) => { await pg.waitForSelector(x, { state: "attached" }); await pg.evaluate((y) => { const e = document.querySelector(y); if (!e) throw new Error("não achei " + y); if (e.disabled) throw new Error("travado: " + y); e.click(); }, x); await pg.waitForTimeout(ms); },
    foto: async (n) => { if (FOTOS) await pg.screenshot({ path: path.join(FOTOS, `${n}.png`) }); }, abre: async (hash = "") => { await pg.goto("about:blank"); await pg.goto(BASE + hash); await pg.waitForTimeout(1300); },
    conta: async (email, criar) => { await pg.evaluate((c) => document.querySelector(`#authSeg [data-modo="${c ? "criar" : "entrar"}"]`).click(), criar); await pg.fill("#aEmail", email); await pg.fill("#aSenha", "123456"); await d.clica("#aEntrar", 1300); },
    grupo: async () => { await pg.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((x) => x.close()); document.querySelector('#bnav [data-nav="menu"]').click(); }); await pg.waitForTimeout(400); await d.clica('#mais [data-mais="grupo"]', 900); },
    posta: async () => { await pg.evaluate(async () => { const c = document.createElement("canvas"); c.width = 900; c.height = 1200; const g = c.getContext("2d"); for (let i = 0; i < 300; i++) { g.fillStyle = `hsl(${i * 47} 70% 50%)`; g.fillRect((i * 631) % 900, (i * 977) % 1200, 160, 160); } const b = await new Promise((r) => c.toBlob(r, "image/jpeg")), t = new DataTransfer(); t.items.add(new File([b], "f.jpg", { type: "image/jpeg" })); const e = document.getElementById("moGal"); e.files = t.files; e.dispatchEvent(new Event("change")); }); await pg.waitForTimeout(700); await d.clica('.encaixe [data-e="ok"]', 700); },
    rolaDeLado: () => pg.evaluate(() => { const x = document.getElementById("dlg"); return x.scrollWidth > x.clientWidth; }) };
  return d;
}
const resultados = [];
async function teste(nome, fn) { if (process.env.SO && !nome.includes(process.env.SO)) return; const abertos = []; const ap = async (...a) => { const d = await aparelho(...a); abertos.push(d); return d; };
  try { await fn(ap); const e = abertos.flatMap((d) => d.erros)[0]; if (e) throw new Error("erro na tela: " + e); resultados.push([true, nome]); } catch (e) { resultados.push([false, nome, String(e.message).slice(0, 300)]); }
  for (const d of abertos) await d.ctx.close(); }

await teste("v411 mesmo apelido e aviso no celular", async (ap) => {
  const s = criaServidorDoGrupo(), A = await ap(s, "A"), B = await ap(s, "B", { w: 320, h: 640, letra: "grande" }), prefsDe = (e) => s.prefs.get(s.gente.get(e).id);
  for (const d of [A, B]) {
    await d.ctx.addInitScript(() => { let sub = null; const f = window.fetch; window.fetch = (u, o) => (/functions\/v1\/avisos/.test(String(u)) ? Promise.resolve(new Response(JSON.stringify({ chavePublica: "BAAA", cozinha: true, grupo: !window.__semGrupo }))) : f(u, o)); const pm = { getSubscription: async () => sub, subscribe: async () => (sub = { endpoint: "https://x/1", toJSON: () => ({ endpoint: "https://x/1", keys: { p256dh: "k", auth: "a" } }), unsubscribe: async () => { sub = null; } }) };
      Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve({ pushManager: pm }), register: async () => ({ addEventListener() {}, update: async () => {} }), addEventListener() {}, getRegistration: async () => null, controller: null } });
      window.PushManager = window.PushManager || function () {}; window.Notification = Object.assign(function () {}, { permission: "granted", requestPermission: async () => "granted" }); }); }
  await A.abre("#criar"); await A.conta("ana1@teste.com", true); await A.grupo(); await A.pg.fill("#gpAp", "Ana"); await A.pg.fill("#gpNome", "Turma"); await A.clica("#gpCria button", 900);
  await B.abre("#grupo=" + s.salas[0].codigo); await B.conta("ana2@teste.com", true); await B.w(700); await B.pg.fill("#gpAp", "Ana"); await B.clica("#gpEntra button", 900);
  await A.clica("#gpTreinei", 900); s.salas[0].msgs.push({ id: 900, uid: "zz", apelido: "Ana", texto: "🏋️ Treinei · 1º treino da semana", criado: new Date().toISOString(), em: 0 });
  await B.pg.waitForFunction(() => /Ana 2/.test(document.querySelector("#gpPlacar")?.innerText || ""), null, { timeout: 9000 }); confere(await B.pg.locator("#gpPlacar li").count() === 2, "as duas Anas se misturaram");
  await B.pg.locator("#gpAvisa:not([hidden])").waitFor(); confere(/Me avisar quando postarem/.test(await B.texto("#gpAvisa")), "botão errado"); confere((await B.pg.locator("#gpAvisa").boundingBox()).height >= 44, "botão pequeno"); confere(!(await B.rolaDeLado()), "rola de lado");
  await B.pg.locator("#gpAvisa").scrollIntoViewIfNeeded(); await B.foto("20-aviso"); await B.clica("#gpAvisa", 900); confere(prefsDe("ana2@teste.com")?.avisos?.grupo === true, "não ligou"); await B.pg.waitForFunction(() => /Parar de me avisar/.test(document.querySelector("#gpAvisa").innerText));
  await B.clica("#gpAvisa", 900); confere(prefsDe("ana2@teste.com").avisos.grupo === false, "não desligou");
  await A.pg.evaluate(() => { window.__semGrupo = true; }); await A.grupo(); await A.w(500); confere(await A.pg.locator("#gpAvisa").isHidden(), "ofereceu o aviso sem o servidor saber mandar");
});
await teste("caminho inteiro de duas pessoas", async (ap) => {
  const s = criaServidorDoGrupo(), A = await ap(s, "A"), B = await ap(s, "B", { noite: true });
  await A.abre("#criar"); await A.conta("ana@teste.com", true); await A.grupo();
  await A.pg.fill("#gpAp", "Ana"); await A.pg.fill("#gpNome", "Turma das 6"); await A.clica("#gpCria button", 900);
  confere(/Só você está aqui/.test(await A.texto()) && await A.pg.locator("#gpGente #gpConvida.primary").count(), "grupo vazio não diz para chamar"); await A.foto("1-vazio");
  await A.clica("#gpConvida"); const conv = await A.pg.evaluate(() => navigator.clipboard.readText()), link = conv.match(/#grupo=\w+/)[0];
  await B.abre(link); confere(/convidado para um grupo/.test(await B.texto("#auth")), "a entrada não fala do convite"); await B.foto("2-convidado");
  await B.conta("bia@teste.com", true); await B.w(700); confere(/Você foi convidado/.test(await B.texto()), "não caiu no convite: " + (await B.texto()).slice(0, 200)); await B.foto("3-entrar");
  await B.pg.fill("#gpAp", "Bia"); await B.clica("#gpEntra button", 900); confere(/Turma das 6/.test(await B.texto()) && s.salas[0].membros.size === 2, "não entrou no grupo certo"); await B.foto("4-dentro");
  await B.clica("#gpOi", 600); for (const x of ["#gpTreinei", "#gpAgua", "#gpComi"]) { await B.clica(x, 100); await B.pg.waitForFunction((y) => /✓/.test(document.querySelector(y).innerText), x); }
  confere(/dia fechado/.test(await B.texto()) && s.salas[0].msgs.length === 4, "o combinado não fechou"); await B.foto("5-fechou");
  await A.w(6500); await A.pg.locator("[data-gp-p]").first().waitFor({ state: "attached" }); confere(!/Só você está aqui/.test(await A.texto()), "diz que A está só com Bia no placar"); confere(/Bia\s+Fechou o dia/.test(await A.texto("#gpPlacar")), "A não viu o placar de B: " + await A.texto("#gpPlacar"));
  await A.clica("[data-gp-p]", 700); confere(s.salas[0].msgs.at(-1).texto === "👏 Boa, Bia!", "os parabéns não foram"); await A.foto("6-ana");
  await A.clica("#moNovo"); await A.posta(); await A.pg.fill("#moLeg", "treino pago"); await A.clica("#moVai", 900); confere(s.fotos.length === 1, "a foto não subiu"); await A.foto("7-postou");
  await B.grupo(); await B.clica(".mo-p.novo", 700); confere(/treino pago/.test(await B.texto()), "B não viu a foto"); await B.clica('[data-mo-r="forca"]'); confere([...s.fotos[0].rea.values()][0] === "forca", "não reagiu"); await B.foto("8-foto");
  await B.grupo(); await B.pg.fill("#gpTxt", "Bora amanhã?"); await B.clica("#gpForm button", 2600); confere(s.salas[0].msgs.some((m) => m.texto === "Bora amanhã?"), "a mensagem não foi");
  confere(!(await A.rolaDeLado()) && !(await B.rolaDeLado()), "rola para o lado");
});
await teste("treinar juntos: uma marca, a outra diz que vai, e dá para desistir", async (ap) => {
  const s = criaServidorDoGrupo(); s.salas.push({ id: "ABC123", nome: "💪 Turma", codigo: "ABC123", dono: "uA", membros: new Map(), msgs: [] }); const A = await ap(s, "A"), B = await ap(s, "B");
  for (const [d, n] of [[A, "Ana"], [B, "Bia"]]) { await d.abre("#grupo=ABC123"); await d.conta(`${n}@teste.com`, true); await d.w(700); await d.pg.fill("#gpAp", n); await d.clica("#gpEntra button", 900); }
  await A.clica("#gpMarca"); await A.clica('[data-mt="baixo"]'); await A.pg.fill("#mjHora", "19:00"); await A.foto("10-marcar"); await A.clica("#mjVai", 900); confere(/Falta montar o seu treino/.test(await A.texto()), "sem treino, devia oferecer montar: " + (await A.texto()).slice(0, 200)); await A.clica("#jtNao", 700); confere(/Vai: você/.test(await A.texto("#gpJunto")), "A: " + await A.texto("#gpJunto"));
  await B.pg.waitForSelector("[data-gp-v]", { timeout: 9000 }); await B.foto("11-convite"); await B.clica("[data-gp-v]", 2800); await B.clica("#jtNao", 700); confere(/Vão: Ana e você/.test(await B.texto("#gpJunto")), "B: " + await B.texto("#gpJunto")); await B.foto("12-vou");
  await B.clica("[data-gp-nv]", 200); await B.clica("[data-gp-nv]", 900); confere(/Vai: Ana/.test(await B.texto("#gpJunto")) && await B.pg.locator("[data-gp-v]").count(), "não desistiu: " + await B.texto("#gpJunto")); confere(!(await B.rolaDeLado()), "rola para o lado");
});
await teste("receita do livro mandada no grupo abre com um toque", async (ap) => {
  const s = criaServidorDoGrupo(), A = await ap(s, "A"); await A.abre("#criar"); await A.conta("ana@teste.com", true); await A.grupo(); await A.pg.fill("#gpAp", "Ana"); await A.pg.fill("#gpNome", "Turma"); await A.clica("#gpCria button", 900);
  const nome = await A.pg.evaluate(async () => (await import("./js/livro.js")).livro()[4321].nome); await A.pg.evaluate((n) => { const c = document.querySelector("#gpTxt, #gpForm input, #gpForm textarea"); c.value = "🍽️ Receita: " + n; c.dispatchEvent(new Event("input", { bubbles: true })); c.closest("form").requestSubmit(); }, nome); await A.w(900);
  await A.clica("[data-gp-r]", 900); confere((await A.texto("#dlg h3")).includes(nome), "não abriu: " + (await A.texto("#dlg h3"))); confere(!(await A.rolaDeLado()), "rola para o lado");
});
await teste("convite não se perde ao confirmar o e-mail, nem em outro navegador, e o link vale com o app aberto", async (ap) => {
  const s = criaServidorDoGrupo({ confirmarEmail: true }); for (const c of ["ABC123", "XYZ999"]) s.salas.push({ id: c, nome: `💪 Turma ${c}`, codigo: c, dono: "uA", membros: new Map([["uA", "Ana"]]), msgs: [] });
  const B = await ap(s, "B"), C = await ap(s, "C"); await B.abre("#grupo=ABC123"); await B.conta("b@b.com", true); confere(/O convite está guardado/.test(await B.texto("#auth")), "não avisou que guardou"); await B.foto("9-confirma");
  await C.abre("#access_token=b@b.com"); await C.w(900); confere(/Você foi convidado/.test(await C.texto()) && await C.pg.inputValue("#gpCod") === "ABC123", "o outro navegador perdeu o convite");
  await B.abre("#access_token=b@b.com"); await B.w(900); confere(/Você foi convidado/.test(await B.texto()), "o convite se perdeu"); await B.pg.fill("#gpAp", "Bia"); await B.clica("#gpEntra button", 900); confere(s.salas[0].membros.size === 2, "não entrou");
  await B.abre(""); await B.w(600); confere(!(await B.pg.evaluate(() => document.getElementById("gpRoot") && document.getElementById("dlg").open)), "o convite usado voltou a aparecer");
  await B.pg.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); location.hash = "#grupo=XYZ999"; }); await B.w(900); confere(/Você foi convidado/.test(await B.texto()), "com o app aberto o link não fez nada"); await B.clica("#gpEntra button", 900); confere(/Turma XYZ999/.test(await B.texto("#dlg h3")), "não entrou no segundo");
  await B.pg.evaluate(() => (location.hash = "#grupo=ABC123")); await B.w(1000); confere(/Turma ABC123/.test(await B.texto("#dlg h3")), "quem já está no grupo devia cair nele");
  await B.pg.evaluate(() => (location.hash = "#grupo=NADA00")); await B.w(900); await B.clica("#gpEntra button"); confere(/código não existe/.test(await B.texto("#gpMsg")), "código errado sem frase");
});
await teste("sem internet: o grupo abre, a foto espera e sobe com um toque; mandar rápido não perde", async (ap) => {
  const s = criaServidorDoGrupo(), A = await ap(s, "A", { w: 320, h: 640, letra: "grande" }); await A.abre("#criar"); await A.conta("ana@teste.com", true); await A.grupo(); await A.foto("10-criar-320");
  await A.pg.fill("#gpAp", "Ana"); await A.pg.fill("#gpNome", "Turma"); await A.clica("#gpCria button", 900); await A.foto("11-320");
  s.semRede.add("A"); await A.grupo(); confere(/Turma/.test(await A.texto("#dlg h3")) && /Sem internet/.test(await A.texto("#gpMsg")), "sem internet o grupo não abriu: " + (await A.texto()).slice(0, 150));
  await A.clica("#gpTreinei", 500); confere(!(await A.pg.locator("#gpTreinei").isDisabled()), "o botão travou");
  await A.clica("#moNovo"); await A.posta(); await A.pg.fill("#moLeg", "almoço"); await A.clica("#moVai", 700); confere(/Sem internet agora\. A foto está guardada/.test(await A.texto("#gpMsg")), "frase: " + await A.texto("#gpMsg")); await A.foto("12-guardada");
  await A.abre(""); confere(s.fotos.length === 0, "subiu sozinha"); s.semRede.delete("A"); await A.abre(""); await A.w(600); await A.grupo(); confere(s.fotos.length === 0, "subiu sozinha ao abrir"); await A.foto("13-falta-postar");
  await A.clica("[data-mo-g]"); confere(await A.pg.inputValue("#moLeg") === "almoço", "a legenda se perdeu"); await A.clica("#moVai", 900); confere(s.fotos.length === 1 && !(await A.pg.locator("[data-mo-g]").count()), "não postou a guardada");
  s.falha.momento_postar = "momentos_demais"; await A.clica("#moNovo"); await A.posta(); await A.clica("#moVai", 700); confere(/já postou 6 fotos/.test(await A.texto("#gpMsg")), "limite sem frase"); await A.grupo(); await A.clica("[data-mo-g]"); await A.clica("#moJoga"); await A.clica("#moJoga", 800); confere(!(await A.pg.locator("[data-mo-g]").count()), "não apagou a guardada");
  confere(!(await A.rolaDeLado()), "rola para o lado em 320");
});
await nav.close(); srv.close();
resultados.forEach(([ok, n, m]) => console.log(ok ? "ok  " : "ERRO", n, m || "")); console.log(`Grupo: ${resultados.filter((r) => r[0]).length} de ${resultados.length} passaram`); process.exit(resultados.every((r) => r[0]) ? 0 : 1);
