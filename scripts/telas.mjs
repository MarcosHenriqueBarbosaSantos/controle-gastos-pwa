// Testes de tela: abre o app num navegador de verdade (tamanho de celular) e faz os caminhos que a pessoa faz todo dia.
// Uso: `npm run telas`. Sobe um servidor próprio, usa a demonstração (nada sai do computador) e termina com
// "Telas: N de N passaram" ou com o que quebrou. Precisa do Microsoft Edge ou do Chromium do Playwright instalado.
import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criaServidorFalso, SCRIPT_CLIENTE } from "../tests/fixtures/supabase-falso.mjs";
/* As telas antigas começam nas Finanças; a escolha das áreas tem testes próprios (que apagam esta preferência). */
const abreNasFinancas = (ctx, area = "") => ctx.addInitScript((a) => { try { if (localStorage.getItem("cg-abre-em") === null) localStorage.setItem("cg-abre-em", a || (/motorista/.test(location.hash) ? "mot" : "fin")); } catch { /* nada */ } }, area);

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const AXE = fs.readFileSync(path.join(RAIZ, "node_modules/axe-core/axe.min.js"), "utf8");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  fs.readFile(path.join(RAIZ, p), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "Content-Type": TIPOS[path.extname(p)] || "application/octet-stream" }); r.end(d); } });
});
await new Promise((ok) => srv.listen(0, ok));
const BASE = `http://localhost:${srv.address().port}/index.html`;

let nav; try { nav = process.env.CHROME ? await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] }) : await chromium.launch({ channel: "msedge" }); } catch { nav = await chromium.launch(); }   // CHROME=/usr/bin/google-chrome para ambiente sem Edge
const resultados = [];
const limpa = (t) => String(t || "").replace(/\s+/g, " ");   // o app põe um espaço que não quebra entre R$ e o valor
const dinheiro = (t) => { const m = limpa(t).match(/R\$ ?[\d.]+,\d{2}/); return m ? m[0] : null; };

/** Cada teste ganha uma página nova na demonstração (geral ou de motorista), com a data fixa para os números não mudarem. */
async function teste(nome, hash, fn, agora = "2026-11-14T10:00:00") {
  if (process.env.SO && !process.env.SO.split("|").some((p) => nome.toLowerCase().includes(p.trim().toLowerCase()))) return;   // SO="jornada" npm run telas: só os testes com essa palavra (várias, separadas por |)
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", isMobile: true, hasTouch: true }); await abreNasFinancas(ctx);
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());   // nada de fora do computador: sem internet o teste não trava esperando fonte ou biblioteca
  const pg = await ctx.newPage(), erros = [];
  pg.on("pageerror", (e) => erros.push(e.message));
  await pg.clock.install({ time: new Date(agora) });
  const w = (ms) => pg.waitForTimeout(ms);
  const clica = (s) => pg.locator(s).first().evaluate((e) => e.click(), null, { timeout: 5000 });
  const fecha = () => pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  const t = { pg, w, clica, fecha, texto: (s) => pg.locator(s).first().innerText({ timeout: 5000 }), aviso: () => pg.evaluate(() => { const x = document.getElementById("toast"); return x && !x.hidden ? x.textContent : ""; }) };
  try {
    await pg.goto(BASE + hash); await w(1200);
    await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 2000 }).catch(() => {}); await w(1800); await fecha();
    await fn(t);
    if (erros.length) throw new Error("erro na tela: " + erros[0]);
    resultados.push({ nome, ok: true });
  } catch (e) { resultados.push({ nome, ok: false, motivo: String(e.message || e).split("\n")[0].slice(0, 200) }); }
  await ctx.close();
}
const confere = (cond, msg) => { if (!cond) throw new Error(msg); };
const fecha_ = (pg) => pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
/** Toca em Iniciar; na primeira jornada vem a pergunta (categoria e km do painel), que é respondida aqui. */
async function inicia(pg, w, odo = "") {
  await pg.evaluate(() => document.getElementById("motIniciar")?.click()); await w(600);
  if (await pg.locator("#icForm").count()) {
    await pg.evaluate(() => document.querySelector('[data-ic-cat="UberX"]')?.click());
    if (odo && (await pg.locator("#icOdo").count())) await pg.locator("#icOdo").fill(odo);
    await pg.evaluate(() => document.getElementById("icOk")?.click()); await w(800);
  }
  if (await pg.locator("#caForm").count()) { if (odo && (await pg.locator("#caForm #icOdo").count())) await pg.locator("#icOdo").fill(odo); await pg.evaluate(() => (document.getElementById("caNada") || document.getElementById("caComeca"))?.click()); await w(800); }   // "Você já ganhou algo hoje?": segue sem valor
}

// ---------- Caminhos de quem tem salário ----------
await teste("Início abre com o saldo; o Lançar é o botão do meio da barra", "#demo", async ({ pg }) => {
  confere(await pg.locator(".hero.banco").count(), "sem o cartão azul do Início");
  confere(await pg.locator('#bnav [data-nav="mais"]:visible').count() === 1, "sem o botão Lançar na barra de baixo");
  confere(!(await pg.locator(".acoes-ini").count()), "o botão grande Lançar gasto voltou ao Início");
});
await teste("Lançar um gasto em 3 passos (valor, categoria, lançar)", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="mais"]'); await w(600);
  confere(!(await pg.locator("#fFormaWrap").isVisible()), "forma de pagamento aparece aberta (devia ficar no botão Mudar)");
  await pg.locator("#fValor").fill("25"); await pg.locator("#fDesc").fill("padaria"); await clica("#fOk"); await w(900);
  confere(/Lançado/.test(await aviso()), "não apareceu o aviso de lançado");
});
await teste("Trocar a data para Ontem não dá erro", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mais"]'); await w(600); await clica("#fResumo"); await w(200);
  await clica('#fDiaChips [data-dia="ontem"]'); await w(300);
  confere(/Ontem/.test(await pg.locator("#fResumo").innerText()), "o resumo não mostrou Ontem");
});
await teste("Marcar conta como paga e desfazer", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica("#paraPagarIni [data-cp]"); await w(800);
  confere(/paga/i.test(await aviso()), "não avisou que a conta foi paga");
  confere(await pg.locator("#toast button").count(), "sem o botão Desfazer");
});
await teste("Não pagar este mês tira a conta só do mês", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica("#paraPagarIni .cta-nome"); await w(600);
  if (!(await pg.locator("#dvFora").count())) return;   // a primeira conta pode ser fatura (sem essa opção)
  await clica("#dvFora"); await w(800);
  confere(/ficou fora/.test(await aviso()), "não avisou que a conta ficou fora do mês");
});
await teste("Os números do Início batem com o Planejar", "#demo", async ({ pg, w, clica, texto }) => {
  await clica("#iniMais summary"); await w(300);
  const livre = dinheiro(await texto("#iniMais .v")), cabeHoje = dinheiro(await pg.locator(".agora").first().innerText().catch(() => ""));
  await clica('#bnav [data-nav="m"]'); await w(1000);
  const plan = limpa(await pg.locator("#pane-m").innerText().catch(() => ""));
  confere(livre && plan.includes(livre), `livre do Início (${livre}) não aparece no Planejar`);
  const porDia = dinheiro((plan.match(/Cabe por dia[\s\S]{0,40}/) || [""])[0]);
  confere(!cabeHoje || !porDia || cabeHoje === porDia || /Passou/.test(plan), `Cabem hoje (${cabeHoje}) diferente de Cabe por dia (${porDia})`);
});
await teste("Falta pagar: o mesmo valor no Início, no Extrato e em Contas do mês", "#demo", async ({ pg, w, clica }) => {
  const valor = async (sel) => pg.locator(sel).first().getAttribute("data-falta-pagar", { timeout: 5000 }).catch(() => null);
  const ini = await valor("#paraPagarIni [data-falta-pagar]");
  confere(ini && Number(ini) > 0, `o Início não mostrou o falta pagar (${ini})`);
  const iniTxt = dinheiro(await pg.locator("#paraPagarIni [data-falta-pagar]").first().innerText());
  await clica('#bnav [data-nav="l"]'); await w(900);
  const ext = await valor("#pane-l [data-falta-pagar], #app .ext-num[data-falta-pagar]"), extTxt = dinheiro(await pg.locator(".ext-num[data-falta-pagar]").first().innerText().catch(() => ""));
  await clica('#bnav [data-nav="contas"]'); await w(900);
  const cts = await valor(".cta-total[data-falta-pagar]"), ctsTxt = dinheiro(await pg.locator(".cta-total[data-falta-pagar]").first().innerText().catch(() => ""));
  confere(ini === ext && ext === cts, `falta pagar diferente: Início ${ini}, Extrato ${ext}, Contas ${cts}`);
  confere(iniTxt && iniTxt === extTxt && extTxt === ctsTxt, `o texto do falta pagar não bate: Início ${iniTxt}, Extrato ${extTxt}, Contas ${ctsTxt}`);
});
await teste("Escanear mostra as opções (Mais › Escanear e importar)", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-mais="escanear"]'); await w(600);
  confere((await pg.locator("#esQr").count()) === 1 && (await pg.locator("#esMsg").count()) === 1, "faltam as opções do escanear");   // v382: sem a lista de exemplos, só as opções
});
await teste("Cor do app: Claro marinho é o padrão, e o Início não tem botão de lançar (está na barra)", "#demo", async ({ pg }) => {
  confere(await pg.evaluate(() => document.documentElement.dataset.tema) === "claro", "o app não abriu no Claro marinho");
  confere(!(await pg.locator(".acoes-ini").count()), "o Início não devia ter fileira de ações");
});
await teste("Três pontinhos (no topo): prévia no lugar, sem tela cheia; Ver tudo abre o Mais com todas as funções", "#demo", async ({ pg, w }) => {
  await pg.locator("#app .hero-mais-bt").first().click({ timeout: 5000 }); await w(500);
  confere(await pg.locator("#maisPrevia button").count() === 8, "a prévia não mostrou as 8 opções");
  confere(await pg.evaluate(() => document.getElementById("app").dataset.view) === "inicio", "a prévia abriu outra tela");
  await pg.locator('#maisPrevia [data-p="tudo"]').click({ timeout: 5000 }); await w(800);
  confere(/Calculadoras/.test(await pg.locator("#mais").innerText()), "o Mais não mostrou as funções");
});
await teste("Motorista: a barra de baixo é Início, Contas, Lançar, Jornada e Mais, sem três pontinhos nas abas da Jornada; o Mercado está no Mais", "#motorista", async ({ pg, w, clica }) => {
  const nomes = await pg.evaluate(() => [...document.querySelectorAll("#bnav button")].map((b) => ({ b, r: b.getBoundingClientRect() })).filter((x) => x.r.width > 0).sort((x, y) => x.r.left - y.r.left).map((x) => x.b.innerText.trim()));   // na ordem em que aparecem na tela
  confere(nomes.join(",") === "Início,Contas,Lançar,Jornada,Mais", `barra do motorista: ${nomes.join(",")}`);
  await clica('#bnav [data-nav="mot"]'); await w(600);
  confere((await pg.locator(".mot-abas [data-mot-aba]:visible").count()) === 3, "as abas da Jornada devem ser só 3 (Hoje, Ganhos, Carro), sem o botão dos três pontinhos");
  await pg.locator('#bnav [data-nav="menu"]:visible').click({ timeout: 5000 }); await w(700);
  confere(/Mercado/.test(await pg.locator("#mais").innerText()), "o Mercado sumiu do Mais do motorista");
  confere(await pg.locator('#bnav [data-nav="menu"][aria-current="page"]').count() >= 1, "o Mais da barra não ficou marcado");
});
await teste("Início comum: só lançar, o que vence, quanto cabe hoje e o cartão; Mercado só na barra; o resto está no Mais", "#demo", async ({ pg, w, clica }) => {
  confere((await pg.locator("#app .fn-grid, #app .as-linha, #app [data-assunto]").count()) === 0, "o Início comum ainda tem a grade de atalhos ou os assuntos");
  const vis = await pg.evaluate(() => [...document.querySelectorAll("#app button")].filter((b) => b.getBoundingClientRect().height > 0).map((b) => (b.innerText || "").replace(/\s+/g, " ").trim()));
  confere(!(await pg.evaluate(() => [...document.querySelectorAll("#resumo button")].filter((b) => b.getBoundingClientRect().height > 0 && !b.closest("#extratoIni, .ini-pesa") && /^Mercado/.test((b.innerText || "").trim())).length)), "o Mercado ainda aparece no Início (já está na barra de baixo)");
  confere(!vis.some((t) => /^Lançar gasto/.test(t)) && vis.some((t) => /^Já paguei/.test(t)), "sobrou o botão Lançar gasto ou faltou a lista Para pagar");
  confere(/Hoje dá para gastar|Hoje já passou|sem folga no mês/i.test(limpa(await pg.locator("#app").innerText())), "faltou o quanto cabe por dia");
  await clica('#bnav [data-nav="menu"]'); await w(700);
  const mais = limpa(await pg.locator("#mais").innerText());
  confere(/Gastos por assunto/.test(await pg.locator("#mais").textContent()) && /Calendário/.test(mais) && /Calendários?|Lista de mercado/.test(mais), "o Mais perdeu o Gastos por assunto, o Calendário ou o Mercado");
  confere(!/R\$ ?[\d.]+,\d{2}/.test(limpa(await pg.locator('#mais [data-mais="f"]').innerText())), "o Mais ainda mostra o total das contas (ele mora no Extrato)");
  await clica('#mais [data-assunto="carro"]'); await w(900);
  confere(/Meu carro/.test(await pg.locator("#dlg").innerText()), "a tela do assunto não abriu pelo Mais");
});
await teste("Extrato: Falta pagar aparece uma vez só", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="l"]'); await w(900);
  const n = await pg.evaluate(() => [...document.querySelectorAll("#pane-l *")].filter((e) => e.children.length === 0 && /R\$/.test(e.textContent) && /Falta pagar|Ainda falta/i.test(e.closest("button,.ext-num,tr,p,div")?.innerText || "")).length);
  confere(n >= 1, "o Extrato perdeu o Falta pagar");
  const total = await pg.evaluate(() => document.querySelectorAll("#pane-l [data-falta-pagar]").length);
  confere(total === 1, `o Falta pagar devia aparecer uma vez no Extrato (apareceu ${total})`);
  confere(!/Ainda falta em[^\n]*R\$/.test(limpa(await pg.locator("#pane-l tr.falta").first().innerText().catch(() => ""))), "a linha 'Ainda falta' repete o valor");
});
await teste("Motorista: Km do painel com o mesmo nome em Hoje e em Carro", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(700);
  const hoje = limpa(await pg.locator("#pane-mot").innerText());
  await clica('[data-mot-aba="carro"]'); await w(700);
  const carro = limpa(await pg.locator("#pane-mot").innerText());
  confere(/Km do painel/.test(carro) && !/Km atual do painel/.test(carro + hoje), "o km do painel tem dois textos");
});
await teste("Menu de baixo igual nos dois modos: Início, Contas, Lançar, Planejar, Mais; Contas abre as contas; o Mais tem o Extrato e leva à Comida, onde está o Mercado", "#demo", async ({ pg, w, clica }) => {
  const nomes = await pg.locator("#bnav button:visible").allInnerTexts();
  confere(nomes.map((n) => n.trim()).join(",") === "Início,Contas,Lançar,Planejar,Mais", `menu de baixo: ${nomes.join(",")}`);
  await clica('#bnav [data-nav="contas"]'); await w(800);
  confere(await pg.evaluate(() => document.getElementById("app").dataset.view) === "contas", "o Contas da barra não abriu as contas do mês");
  await clica('#bnav [data-nav="menu"]'); await w(700);
  confere(/Extrato/.test(await pg.locator("#mais").innerText()) && /Comida/.test(await pg.locator("#mais").innerText()), "o Mais não tem Extrato e a área Comida");
  await pg.locator('#mais [data-mais="irComida"]').first().evaluate((e) => e.click()); await w(700); await pg.locator('#hub [data-ar="mercado"]').first().evaluate((e) => e.click()); await w(800);
  confere(await pg.locator("#mlRoot").isVisible(), "o Mercado não abriu a lista");
});

await teste("Comida: Já fiz tem Desfazer, e a busca respeita o sem", "#demo", async ({ pg, w, clica }) => {
  await clica("#modoAreas"); await w(500); await clica('#hub [data-area="comida"]'); await w(500); await clica('#hub [data-ar="semana"]');
  for (let i = 0; i < 6; i++) { await w(700); if (!(await pg.locator("#rcSegue").count())) break; await clica("#rcSegue"); }
  await w(1000); await pg.evaluate(() => document.getElementById("dlg").close()); await w(500);
  const nome = () => pg.locator("#hub .ar-topo b").first().innerText(), antes = await nome(); await clica("#hub .ar-outro"); await w(500);
  confere(await nome() !== antes, "Já fiz não passou para o próximo prato"); await clica("#toast button"); await w(500); confere(await nome() === antes, "Desfazer não voltou o prato");
  await clica('#hub [data-ar="todas"]'); await w(600); await pg.fill("#rcBusca", "pão sem ovo"); await w(600);
  const l = await pg.locator("[data-rcver] b").allInnerTexts(); confere(l.length > 3 && !l.some((t) => /\bovos?\b/i.test(t)), "pão sem ovo trouxe ovo: " + l.slice(0, 6).join(" | "));
});
await teste("Carro alugado: a busca não troca sozinha, e o aluguel entra nas contas com Desfazer", "#motorista", async ({ pg, w, clica }) => {
  const vai = async () => { await pg.evaluate(() => document.getElementById("btnBuscar").click()); await w(400); await pg.locator("#bgQ").fill("carro alugado"); await w(400); await clica('#dlgBody [data-go="alugado"]'); await w(600); };
  await vai(); confere(await pg.locator('[data-posse=""][aria-pressed="true"]').count(), "abrir a busca já trocou o carro para alugado");
  await clica('[data-posse="alugado"]'); await w(400); await pg.fill('[data-k="aluguelSem"]', "650"); await pg.locator('[data-k="aluguelSem"]').dispatchEvent("change"); await w(300); await pg.evaluate(() => document.getElementById("dlg").close()); await w(300);
  await vai(); await clica("#alPor"); await w(600); confere(/está nas suas contas/.test(await pg.locator(".al-conta").innerText()), "o aluguel não entrou nas contas");
  await clica("#toast button"); await w(600); confere(await pg.locator("#alPor").count(), "Desfazer não tirou o aluguel das contas");
});
await teste("Contas fixas: cadastrar uma conta nova", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator('#mais [data-mais="f"]').first().evaluate((e) => e.click()); await w(900); await clica("#fxNova"); await w(400);
  await pg.locator("#xDesc").fill("Academia"); await pg.locator("#xVal").fill("99,90"); await pg.locator("#xDia").fill("15").catch(() => {});
  await clica("#formFx button[type=submit]"); await w(900);
  confere(/Academia/.test(await aviso()) || /Academia/.test(await pg.locator("#pane-f").innerText()), "a conta nova não apareceu");
});
await teste("Cartões: cadastrar um cartão novo", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator("#mais button", { hasText: "Cartões" }).first().evaluate((e) => e.click()); await w(900);
  await pg.evaluate(() => { const d = document.querySelector("details.novo-cartao"); if (d) d.open = true; });
  await pg.locator("#kNome").fill("Cartão teste"); await pg.locator("#kFech").fill("5"); await pg.locator("#kVenc").fill("12");
  await clica("#formK button[type=submit]"); await w(900);
  confere(/Cartão teste/.test(await pg.locator("#pane-c").innerText()), "o cartão novo não apareceu na lista");
});

// ---------- Caminhos do motorista ----------
await teste("Motorista: Ganhos da semana abre com o total", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await clica('[data-mot-aba="resumo"]'); await w(600);   // o cartão da semana fica na aba "Resumo e meta"
  const sem = dinheiro(await pg.locator("#motGanhos").innerText());
  await clica("#motGanhos"); await w(900);
  await pg.locator('[data-per="semana"]').first().evaluate((e) => e.click()).catch(() => {}); await w(600);
  confere(/Ganhos que caíram nos apps/.test(await pg.locator("#pane-mot").innerText()), "a tela Ganhos não abriu");
  confere(sem, "sem o total da semana no cartão da Jornada");
});
await teste("Motorista: Início com Iniciar jornada logo abaixo da meta", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  const bt = await pg.locator(".hero-mot .hero-jornada").first().innerText().catch(() => "");
  confere(/Iniciar jornada/i.test(bt), "o topo do Início não tem o botão Iniciar jornada: " + bt);
});
await teste("Motorista: meta de hoje só no Início enquanto parado, e igual na jornada em andamento", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  const ini = dinheiro(await pg.locator(".hero-mot .hero-valor").first().innerText().catch(() => ""));
  confere(ini, "o Início do motorista não mostrou a meta de hoje");
  await clica('#bnav [data-nav="mot"]'); await w(900);
  const parada = limpa(await pg.evaluate(() => { const c = document.querySelector("#pane-mot").cloneNode(true); c.querySelectorAll("[data-ir-metas]").forEach((e) => e.remove()); return c.innerText; }));   // só o ícone Minhas metas leva a meta
  confere(!parada.includes(ini) && !/Meta de hoje/.test(parada), "a Jornada parada repete a meta de hoje (devia ficar só no ícone Minhas metas)");
  await inicia(pg, w);
  const andando = limpa(await pg.locator("#pane-mot").innerText());
  confere(andando.includes(ini), `a meta do Início (${ini}) não aparece na jornada em andamento`);
});
await teste("Motorista: jornada inteira (iniciar, pausar, continuar, encerrar, lançar ganhos)", "#motorista", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await clica("#motCirc"); await w(500); confere(/pausada/i.test(await pg.locator(".mot-estado").innerText()), "o toque no círculo não pausou");
  await clica("#motCirc"); await w(500); confere(/ativa/i.test(await pg.locator(".mot-estado").innerText()), "o segundo toque não continuou");
  await clica("#motParar"); await w(200); await clica("#motParar"); await w(900);
  confere(await pg.locator(".fj-hs").count(), "não mostrou o resumo da jornada encerrada");
  confere(!(await pg.locator("#mtForm").count()), "encerrar abriu formulário (devia salvar na hora)");
  await clica("#fjLanca"); await w(800);
  await pg.locator("[data-app]").first().fill("150"); await clica("#meForm button[type=submit]"); await w(900);
  confere(/atualizad/i.test(await aviso()), "não salvou os ganhos lançados depois");
});
// Jornada que diz onde cada lançamento entrou (v362): ganho ao vivo, Lançar o dia e aviso na lista de jornadas.
await teste("Motorista: jornada diz onde o ganho entrou e Lançar o dia mostra onde entra", "#motorista", async ({ pg, w, clica, aviso, texto }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  confere(await pg.locator('[data-mot-sub="ganho"]').count(), "a jornada rodando não mostrou o botão de lançar quanto fez");
  await clica('[data-mot-sub="ganho"]'); await w(600);
  await pg.locator("#motGanho [data-ag]").first().fill("85"); await clica("#motGanho button[type=submit]"); await w(600);
  { const av = await aviso(); confere(/Entrou na jornada de hoje, (desde \d\d:\d\d|\d\d:\d\d às agora)/.test(av), "não disse onde o ganho entrou: " + av); }
  confere(/Trocar/.test(await pg.locator("#toast").innerText()), "faltou o botão Trocar");
  await clica("#motMais"); await w(600); await clica("#motDiaEsq"); await w(800);
  confere(/Entra |já tem/.test(await texto(".md-onde")), "Lançar o dia não disse onde entra: " + await texto(".md-onde"));
  await pg.locator("#mdData").fill("2026-11-10"); await pg.locator("#mdData").dispatchEvent("change"); await w(200);
  confere(/10\/11/.test(await texto("#mdOnde")), "a frase não acompanhou o dia escolhido");
});
// Madrugada: o dia do motorista vai das 04:00 às 03:59. Às 02:00 de sábado ainda é sexta; passando das 04:00 vira sábado.
await teste("Madrugada: às 02:00 o hoje do motorista ainda é o dia anterior, e depois das 04:00 vira o dia novo em todas as telas", "#motorista", async ({ pg, w, clica, aviso }) => {
  const hojeDoApp = () => pg.evaluate(async () => { const { diaDeTrabalho } = await import("./js/dia.js"); return diaDeTrabalho(Date.now()); });
  confere((await hojeDoApp()) === "2026-11-13", "às 02:00 de sábado o dia de trabalho devia ser sexta (13/11)");
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await inicia(pg, w);
  await pg.clock.fastForward("03:30:00"); await w(600);   // 05:30: passou do corte
  confere((await hojeDoApp()) === "2026-11-14", "às 05:30 de sábado o dia de trabalho devia ser sábado (14/11)");
  await clica("#motParar"); await w(200); await clica("#motParar"); await w(900);
  await clica("#fjLanca"); await w(800);
  await pg.locator("[data-app]").first().fill("150"); await clica("#meForm button[type=submit]"); await w(900);
  confere(/atualizad/i.test(await aviso()), "não salvou os ganhos");
  // Início: "Hoje" é sábado, só com o que caiu depois das 04:00 (o ganho foi lançado às 05:30)
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  const inicio = limpa(await pg.locator(".hero-mot").first().innerText());
  confere(/R\$ ?150,00/.test(inicio) || /150/.test(inicio), "o Início não mostra o ganho de hoje (R$ 150,00): " + inicio.slice(0, 200));
  // Ganhos do dia: mesmo valor, e só 1h30 (as 2h antes das 04:00 ficam na sexta)
  await clica('#bnav [data-nav="mot"]'); await w(600); await clica('[data-mot-aba="resumo"]'); await w(600);   // o seletor Hoje/Semana/Mês mora em Ganhos
  await pg.evaluate(() => document.getElementById("motVerMais")?.click()); await w(500);
  await clica("#motGanhos").catch(() => {}); await w(900);
  const ganhos = limpa(await pg.locator("#pane-mot").innerText());
  confere(/Hoje/.test(ganhos), "a tela Ganhos não abriu no dia de hoje: " + ganhos.slice(0, 160));
  confere(/R\$ ?150,00/.test(ganhos), "a tela Ganhos não mostra os R$ 150,00 de hoje: " + ganhos.slice(0, 300));
  confere(/1h ?30/.test(ganhos), "a tela Ganhos devia mostrar 1h30 de hoje (2h ficaram na sexta): " + ganhos.slice(0, 300));
}, "2026-11-14T02:00:00");
await teste("Motorista: categoria e km do painel só na primeira vez; aviso da troca de óleo", "#motorista", async ({ pg, w, clica, fecha }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  confere(!(await pg.locator(".mot-dia-base .ds-chips").count()), "a escolha de categoria apareceu antes do Iniciar (devia vir na pergunta)");
  await inicia(pg, w, "84120");
  confere(await pg.locator("#motCirc").count(), "a jornada não começou depois da pergunta");
  await clica("#motParar"); await w(200); await clica("#motParar"); await w(900);
  await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await clica('#bnav [data-nav="mot"]'); await w(800);
  confere(await pg.locator(".mot-cat-det").count(), "a categoria escolhida não virou uma linha só");
  confere(!(await pg.locator("#motIniciar[data-pergunta]").count()), "a pergunta da primeira vez voltou a aparecer");
  await clica('[data-mot-aba="carro"]'); await w(800);
  confere(/84\.120 km/.test(limpa(await pg.locator("#pane-mot .car-odo").innerText())), "o app não lembrou o km do painel (no cartão da aba Carro)");
  await clica('[data-peca="oleo"]'); await w(500); await pg.locator("#pecaKm").fill("75000"); await clica("#pecaForm button[type=submit]"); await w(900);
  await fecha(); await clica('[data-mot-aba="carro"]'); await w(800);
  confere(/880 km/.test(limpa(await pg.locator("#pane-mot").innerText())), "a saúde do carro não mostra quanto falta para o óleo");
});
await teste("Motorista: recibo de corrida faz a conta e vai para o WhatsApp", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await clica('[data-mot-sub="recibo"]'); await w(800);
  await pg.locator("#rcCliente").fill("Empresa Alfa"); await pg.locator("#rcValor").fill("180,00"); await pg.locator("#rcPed").fill("14,60");
  await pg.locator("#rcDesc").fill("10"); await pg.locator("#rcDescTipo").selectOption("pct"); await w(300);
  confere(/R\$\s?176,60/.test(limpa(await pg.locator(".rc-topo b").innerText())), "o total do recibo não bate (180 + 14,60 − 10% da corrida)");
  await pg.evaluate(() => { window.__wa = ""; window.open = (u) => { window.__wa = u; return null; }; });
  await clica("#rcEnviar"); await w(900);
  const url = await pg.evaluate(() => window.__wa);
  confere(url.startsWith("https://wa.me/") && /N%C3%A3o%20%C3%A9%20nota%20fiscal/.test(url), "não abriu o WhatsApp com o recibo");
  confere(/Empresa Alfa/.test(await pg.locator(".rc-enviados").innerText()), "o recibo enviado não aparece em Últimos recibos");
  await clica("[data-rc-usa='0']"); await w(400);
  confere((await pg.locator("#rcCliente").inputValue()) === "Empresa Alfa" && /176,60/.test(limpa(await pg.locator(".rc-topo b").innerText())), "Usar de novo não preencheu o recibo");
  await pg.evaluate(() => { window.__wa = ""; }); await clica("[data-rc-reenvia='0']"); await w(300);
  confere((await pg.evaluate(() => window.__wa)) === url, "Mandar de novo não abriu o mesmo texto");
  await pg.locator("#rcFone").fill("123"); await w(200);
  confere(/incompleto/.test(await pg.locator("#rcFoneAviso").innerText()), "não avisou o telefone incompleto");
});
await teste("Motorista: com a jornada rodando, lança os dias da semana que faltaram, um atrás do outro", "#motorista", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await inicia(pg, w, "84120");
  confere(await pg.locator(".mot-tiles .mot-tile").count() >= 4, "a jornada não mostrou os quadradinhos");
  await clica("#motMais"); await w(600); await clica("#motDiaEsq"); await w(800);
  const dias = await pg.locator("[data-md-dia]").count();
  confere(dias >= 1, "a tela Lançar o dia não mostrou os dias sem ganho");
  await clica('[data-md-h="6"]'); await w(200);
  confere((await pg.locator("#mdHoras").inputValue()) === "6:00", "o botão 6h não preencheu as horas");
  await pg.locator("[data-app]").first().fill("150");
  await clica("#mdForm button[type=submit]"); await w(900);
  { const av = await aviso(); confere(/salvo/i.test(av), "não avisou que o dia foi salvo: " + av); }
  if (dias > 1) confere((await pg.locator("[data-md-dia]").count()) === dias - 1, "depois de salvar, não foi para o próximo dia que faltava");
  else confere(!(await pg.locator("#motFaltam").count()), "o dia salvo continuou como dia sem ganho na jornada");
});
await teste("Motorista: jornada pausada e esquecida avisa e encerra direto na correção", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await inicia(pg, w);
  confere(!(await pg.locator(".mot-esquecida").count()), "avisou jornada esquecida logo no começo");
  await clica("#motCirc"); await w(500);                       // pausa
  await pg.clock.fastForward("07:00:00");
  await clica('#bnav [data-nav="inicio"]'); await w(500); await clica('#bnav [data-nav="mot"]'); await w(800);
  confere(/pausada há 7 horas/.test(await pg.locator(".mot-esquecida").innerText().catch(() => "")), "não avisou a jornada pausada há 7 horas");
  await clica("#motEsqEncerra"); await w(900);
  confere(!(await pg.locator("#motCirc").count()), "a jornada continuou aberta depois de Encerrar");
});
await teste("Motorista: Lançar por prints só abre pelo Lançar o dia (saiu do atalho fixo)", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  confere(!(await pg.locator('.mot-tiles-comecar [data-mot-sub="prints"]').count()), "o atalho Por prints voltou para a Jornada");
  await clica('[data-mot-sub="dia"]'); await w(700);
  await clica("#mdPrints"); await w(700);
  confere(await pg.locator("#lpEscolhe").count(), "o atalho Lançar por prints não abriu pelo Lançar o dia");
});
await teste("Motorista: faixas de corrida só se ajustam no Leitor, com os mesmos números em todo lugar; busca por salário acha a Reserva do carro", "#motorista", async ({ pg, w, clica, fecha }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  confere(!(await pg.locator('[data-antes="leitor"]').count()), "a linha Corridas boas › Ajustar voltou na aba Hoje");
  confere((await pg.locator("#pane-mot [data-leitor]").count()) === 1, "a aba Hoje tem mais de um caminho para o Botão flutuante");
  const hojeTx = limpa(await pg.locator("#pane-mot [data-leitor]").first().innerText());
  await clica("#pane-mot [data-leitor]"); await w(700);
  const lt = limpa(await pg.locator("#dlgBody").innerText());
  confere(/Que corrida eu aceito/.test(lt.slice(0, 80)), "o Leitor não abre com o bloco Que corrida eu aceito: " + lt.slice(0, 80));
  const boa = (lt.match(/Boa: a partir de (R\$ ?[\d.]+,\d{2}) por km/) || [])[1], ruim = (lt.match(/Ruim: até (R\$ ?[\d.]+,\d{2}) por km/) || [])[1];
  confere(boa && ruim && hojeTx.includes(boa) && hojeTx.includes(ruim), `a linha da aba Hoje (${hojeTx}) não bate com o Leitor (boa ${boa}, ruim ${ruim})`);
  await clica("#ltFiltros"); await w(600);
  confere(await pg.locator("#fx-km-r").count(), "o botão de ajustar não abriu as faixas");
  await fecha(); await clica('[data-mot-aba="carro"]'); await w(800);
  confere(!(await pg.locator("#mabFaixas").count()), "a aba Carro ainda edita as faixas");
  confere(!(await pg.locator("#pane-mot [data-leitor]").count()), "a aba Carro repete o Botão flutuante (ele mora só no Hoje)");
  await clica("#mabCusto"); await w(700);
  const custo = limpa(await pg.locator("#dlgBody").innerText());
  confere(custo.includes(boa) && custo.includes(ruim) && !(await pg.locator("#dlgBody input").count()), "Custo por km mostra outro número ou deixa editar a faixa");
  await fecha(); await clica('[data-mot-aba="carro"]'); await w(700);
  const fin = limpa(await pg.locator("#pane-mot").innerText());
  confere(!/Salário de autônomo/.test(fin) && /Reserva do carro/.test(fin), "a aba Carro não mostra a Reserva do carro (ou ainda a chama de Salário de autônomo)");
  await pg.evaluate(() => document.getElementById("btnBuscarM")?.click() || document.getElementById("btnBuscar")?.click()); await w(500);
  await pg.locator("#bgQ").fill("salário"); await w(400);
  confere(/Reserva do carro/.test(await pg.locator("#bgRes").innerText()), "a busca por salário não achou a Reserva do carro");
});
await teste("Motorista: resumo do ano soma os ganhos e baixa o PDF", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await clica('[data-mot-aba="resumo"]'); await w(600); await clica('[data-mot-sub="anual"]'); await w(800);
  await clica('[data-an-ano="2026"]'); await w(500);
  const txt = limpa(await pg.locator(".an-previa").innerText());
  confere(/Total de ganhos/.test(txt) && /Gastos com o veículo/.test(txt), "o resumo do ano não mostrou ganhos e gastos: " + txt.slice(0, 120));
  const [arq] = await Promise.all([pg.waitForEvent("download", { timeout: 5000 }), clica("#anPdf")]);
  confere(/resumo-motorista-2026\.pdf/.test(arq.suggestedFilename()), "não baixou o PDF do resumo");
});
await teste("Motorista: conversa do desafio envia mensagem", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(700); await clica('#mais [data-mais="salas"]'); await w(900);
  await clica('#comAbas [data-com="desafios"]'); await w(1500);
  if (!(await pg.locator("#dsChat").count())) {
    await pg.locator("#dsApelido").fill("Teste").catch(() => {});
    await pg.evaluate(() => { const d = [...document.querySelectorAll("details.ds-op")][1]; if (d) d.open = true; });
    await pg.locator("#dsNome").fill("Galera").catch(() => {}); await clica("#dsCriar"); await w(1800);
  }
  await clica("#dsChat"); await w(1200);
  const antes = await pg.locator(".chat-m").count();
  await pg.locator("#chatTxt").fill("teste"); await clica("#chatForm .chat-env"); await w(800);
  confere((await pg.locator(".chat-m").count()) === antes + 1, "a mensagem não apareceu na conversa");
});

await teste("Motorista: desafios sem grupo mostra duas ações; criar com Enter mostra o convite no topo", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(700); await clica('#mais [data-mais="salas"]'); await w(900);
  await clica('#comAbas [data-com="desafios"]'); await w(1500);
  confere((await pg.locator("#dsIrCriar").count()) === 1 && (await pg.locator("#dsIrEntrar").count()) === 1, "faltaram os botões Criar um desafio e Tenho um código");
  await clica("#dsCriar").catch(() => {});   // sem apelido nem nome: precisa explicar o que falta, perto do botão
  await w(300);
  confere(/apelido/i.test(await pg.locator("#dsMsg").innerText()), "sem apelido, o app não explicou o que fazer");
  await clica("#dsIrCriar"); await w(500);
  await pg.locator("#dsApelido").fill("Teste"); await pg.locator("#dsNome").fill("Turma"); await pg.locator("#dsNome").press("Enter"); await w(1500);
  confere((await pg.locator(".ds-novo #dsWhats").count()) === 1, "depois de criar, o convite não apareceu no topo");
  confere(/DEMO2026/.test(await pg.locator(".ds-novo .ds-codigo").innerText()), "o código não apareceu junto do convite");
});
await teste("Motorista: link de convite abre as regras sem digitar código e entra com um toque", "#motorista", async ({ pg, w, clica }) => {
  await pg.evaluate(() => localStorage.setItem("cg-desafio-cod", "ABC12345"));
  await clica('#bnav [data-nav="menu"]'); await w(700); await clica('#mais [data-mais="salas"]'); await w(900);
  await clica('#comAbas [data-com="desafios"]'); await w(1800);
  confere(/Convite/.test(await pg.locator("#pane-mot").innerText()), "o convite não abriu sozinho");
  await pg.locator("#dsApelidoPrev").fill("Convidado"); await clica("#dsAceito"); await w(1500);
  confere((await pg.locator(".ds-hero").count()) === 1, "depois de aceitar, o desafio não abriu");
  confere(!(await pg.evaluate(() => localStorage.getItem("cg-desafio-cod"))), "o código do convite não foi limpo");
});
await teste("Motorista: conversa tem o botão de chamar amigos", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(700); await clica('#mais [data-mais="salas"]'); await w(900);
  await clica('#comAbas [data-com="desafios"]'); await w(1500);
  await pg.locator("#dsApelido").fill("Teste"); await clica("#dsIrCriar"); await pg.locator("#dsNome").fill("Turma"); await clica("#dsCriar"); await w(1500);
  await clica("#dsChat"); await w(1200);
  confere((await pg.locator("#chatConvida").count()) === 1, "a conversa não tem o botão Chamar amigos");
  await pg.evaluate(() => { document.querySelectorAll(".chat-x").forEach((b) => b.click()); });
});
await teste("Motorista: Onde rodar mostra distância, gasto, onde parar e abre a conversa daquele ponto", "#motorista", async ({ pg, w, clica }) => {
  await pg.context().grantPermissions(["geolocation"]); await pg.context().setGeolocation({ latitude: -23.5505, longitude: -46.6333 });
  await pg.evaluate(() => { const a = document.querySelector('#bnav [data-nav="mot"]'); a.click(); }); await w(800);
  await clica('.mot-tiles-comecar [data-mot-sub="onde"]'); await w(700);
  confere(!/km ·/.test(await pg.locator(".or-tela").innerText()), "mostrou distância sem a pessoa pedir");
  await clica("#orLoc"); await w(900);
  await pg.locator("#orReg").selectOption("praia"); await w(400); await clica('[data-or="santos"]'); await w(300);
  confere(/Ir e voltar sem corrida/.test(await pg.locator(".or-tela").innerText()), "a praia não mostrou o custo da volta vazia");
  confere(/Melhores horários/.test(await pg.locator(".or-tela").innerText()), "a região não mostrou os melhores horários");
  await clica("#orManda"); await w(500); confere(((await pg.locator("#evImg").getAttribute("src")) || "").length > 20000, "a imagem dos eventos não saiu"); await pg.evaluate(() => document.getElementById("dlg").close()); await w(400);
  await pg.locator("#orReg").selectOption("guarulhos"); await w(300);
  await clica('[data-or="guarulhos"]'); await w(400);
  const t = await pg.locator(".or-card", { hasText: "Aeroporto de Guarulhos" }).innerText();
  confere(/km · \d+ min/.test(t) && /Onde parar/.test(t) && /Tente por perto/.test(t) && /Onde esperar ali perto/.test(t), "o cartão de Guarulhos não ajudou: " + t);
  const baixos = await pg.evaluate(() => [...document.querySelectorAll(".or-tela button, .or-tela a")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).length);
  confere(!baixos, baixos + " botões com menos de 44 px");
  await clica('[data-or-voto="1"]'); await w(500);
  confere(/Na sua última ida, valeu/.test(await pg.locator(".or-tela").innerText()), "o voto não apareceu");
  await clica("[data-or-sala]"); await w(1200); await pg.locator("#slApelido").fill("Teste"); await pg.locator("#slApelido").dispatchEvent("change");
  await pg.locator(".sala-linha", { hasText: "Guarulhos" }).evaluate((e) => e.click()); await w(900);
  await clica("#slOnde"); await w(700);
  confere((await pg.locator('[data-or="guarulhos"][aria-expanded="true"]').count()) === 1, "a sala não voltou para o cartão do ponto");
});
await teste("Motorista: Comunidade abre sala, manda texto e cria sala privada com código", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(800);
  await clica('#mais [data-mais="salas"]'); await w(900);
  confere((await pg.locator(".sala-linha").count()) === 12, "a lista da Comunidade não mostrou as 12 salas");
  await pg.locator("#slApelido").fill("Teste"); await pg.locator("#slApelido").dispatchEvent("change");
  await pg.locator('[data-sala="s7"]').evaluate((e) => e.click()); await w(900);
  const antes = await pg.locator(".chat-m").count();
  await pg.locator("#slTxt").fill("oi"); await clica("#slForm .chat-env"); await w(600);
  confere((await pg.locator(".chat-m").count()) === antes + 1, "a mensagem não apareceu na sala");
  await clica("#slVolta"); await w(700);
  await pg.locator("#slNome").fill("Amigos"); await clica("#slCria button"); await w(900);
  confere(/^[A-Z0-9]{6}$/.test((await pg.locator(".sala-convite b").innerText()).trim()), "a sala privada não mostrou o código de 6 letras");
});

await teste("Motorista: Minhas metas com abas; semana igual ao Nesta semana e meta de hoje igual à da aba Hoje; editar a da semana", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  const hojeMeta = dinheiro(await pg.locator(".hero-mot .hero-valor").first().innerText().catch(() => ""));
  confere(hojeMeta, "o Início do motorista não mostrou a meta de hoje");
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await clica('[data-mot-aba="resumo"]'); await w(800);
  confere(await pg.locator("[data-ir-metas]").count(), "a aba Ganhos perdeu o ícone Minhas metas");
  const sem = dinheiro(await pg.locator("#motGanhos .sg-topo b").innerText());
  await clica("[data-ir-metas]"); await w(800);
  confere(await pg.locator("#mmCard").count(), "o ícone não abriu a tela Minhas metas");
  const dia = limpa(await pg.locator("#mmCard .mm-num").innerText());
  confere(dia.includes(hojeMeta), `a meta diária (${dia}) não bate com a meta de hoje do Início (${hojeMeta})`);
  await clica('[data-mm-per="semana"]'); await w(300);
  confere(dinheiro(await pg.locator("#mmCard .mm-num b").innerText()) === sem, `o feito da semana nas metas não bate com o Nesta semana (${sem})`);
  confere(/Calculada pelo app/.test(await pg.locator("#mmCard").innerText()), "a meta da semana calculada não explica a conta");
  await clica('[data-mm-per="mes"]'); await w(300);
  confere(/Mensal/.test(await pg.locator('#mmCard [aria-pressed="true"]').innerText()), "a aba Mensal não ficou marcada");
  await pg.locator("#mmSem").fill("1.800,00"); await clica("#mmForm button[type=submit]"); await w(800);
  await clica("[data-ir-metas]"); await w(800);
  await clica('[data-mm-per="semana"]'); await w(300);
  const txt = limpa(await pg.locator("#mmCard").innerText());
  confere(/de R\$ ?1\.800,00/.test(txt) && /escolhida por você/.test(txt), "a meta da semana escolhida não apareceu: " + txt.slice(0, 120));
  confere(/Em 2026/.test(txt), "o ano não aparece embaixo das metas");
});
await teste("Motorista: aba Carro com km do painel grande, ficha do carro e Troquei hoje; elétrico sem óleo", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800); await clica('[data-mot-aba="carro"]'); await w(800);
  await clica("#mabOdo"); await w(500); await pg.locator("#odoAg").fill("84120"); await clica("#odoAgForm button[type=submit]"); await w(700);
  confere(/84\.120 km/.test(limpa(await pg.locator(".car-odo b").innerText())), "o km do painel não aparece em destaque");
  await clica("#mabFicha"); await w(500);
  await pg.locator("#fcMarca").fill("Fiat"); await pg.locator("#fcModelo").fill("Argo"); await pg.locator("#fcAno").fill("2021"); await clica('[data-fc-comb="flex"]');
  await clica("#fcForm button[type=submit]"); await w(700);
  const ficha = limpa(await pg.locator("#mabFicha").innerText());
  confere(/Fiat Argo 2021/i.test(ficha) && /Flex/i.test(ficha), "a ficha técnica não mostra marca, modelo, ano e combustível numa linha: " + ficha);
  await clica('[data-peca="pastilhas"]'); await w(500); await clica("#pecaHoje"); await w(800);
  confere(/Rodou 0 de 30\.000 km/.test(limpa(await pg.locator('[data-peca="pastilhas"]').innerText())), "Troquei hoje não zerou a peça no km do painel");
  await clica("#mabFicha"); await w(500); await clica('[data-fc-comb="eletrico"]'); await clica("#fcForm button[type=submit]"); await w(700);
  confere(!(await pg.locator('[data-peca="oleo"]').count()), "carro elétrico ainda mostra troca de óleo");
});
await teste("Motorista: abas Hoje, Ganhos e Carro; painel Hoje/Semana/Mês bate com o Nesta semana; contas só no Início e no Mais", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  const abas = await pg.evaluate(() => [...document.querySelectorAll("[data-mot-aba]")].map((b) => b.firstChild.textContent.trim()));
  confere(abas.join(",") === "Hoje,Ganhos,Carro", "abas da Jornada: " + abas.join(","));
  confere(/Faltam para a meta de hoje/.test(await pg.locator("#pane-mot .jor-num").innerText()) && !(await pg.locator("#pane-mot .jn-nums").count()), "antes da primeira jornada do dia, o Hoje mostra só quanto falta (v405: sem a faixa de zeros)");
  confere(!(await pg.locator("#pnTopo").count()), "o seletor Hoje, semana e mês ainda está no Hoje (ele mora em Ganhos)");
  await clica('[data-mot-aba="resumo"]'); await w(700);
  await clica(".jn-periodo summary"); await w(300);   // o detalhe de hoje, semana e mês fica a um toque, em Ganhos
  confere(/Faturamento hoje/i.test(await pg.locator("#pnTopo .pn-rot").innerText()), "o painel não abriu em Hoje");
  await clica('[data-pn-per="semana"]'); await w(400);
  confere(await pg.locator('[data-pn-per="semana"][aria-pressed="true"]').count(), "o chip Semana não ficou marcado");
  const fat = dinheiro(await pg.locator("#pnTopo .pn-valor").innerText()), luc = dinheiro(await pg.locator("#pnTopo [data-pn-lucro]").innerText());
  const sem = limpa(await pg.locator("#motGanhos .sg-topo").innerText());
  confere(fat && sem.includes(fat), `faturamento da semana no painel (${fat}) diferente do Nesta semana (${sem})`);
  confere(luc && sem.includes(luc), `lucro da semana no painel (${luc}) diferente do "Depois dos custos do carro" (${sem})`);
  confere(!(await pg.locator('[data-mot-aba="contas"], [data-mot-aba="mapa"]').count()), "a Jornada ainda tem a aba Finanças ou Mapa");
  confere(await pg.locator('#bnav [data-nav="menu"][data-alerta="1"]').count() === 1, "a bolinha vermelha de conta atrasada não foi para o Mais da barra");
  confere(!(await pg.locator("#pane-mot .mot-aba-alerta").count()), "sobrou bolinha de atraso dentro da Jornada");
  await clica('#bnav [data-nav="menu"]'); await w(700); await clica('#mais [data-mais="f"]'); await w(900);
  const ct = limpa(await pg.locator("#pane-f").innerText());
  confere(/Do mês/.test(ct) && /Do dia a dia/.test(ct), "Mais > Contas não abriu a tela Contas com as abas");
  confere(/Atrasado/.test(limpa(await pg.locator("#pane-f").innerText())), "as contas atrasadas sumiram de Mais > Contas");
  await clica('#bnav [data-nav="mot"]'); await w(800); await clica('[data-mot-aba="resumo"]'); await w(600); await clica('[data-mot-sub="metaconta"]'); await w(700);
  const metaC = limpa(await pg.locator("#pane-mot").innerText());
  confere(/Suas contas custam por dia de trabalho R\$/.test(metaC) && /Falta ganhar no mês/.test(metaC) && await pg.locator("#motExMeta").count() && await pg.locator("#motEntKm").count(), "Como a meta é feita sem o custo por dia, a conta ou os dois botões");
  await pg.evaluate(() => document.getElementById("listaVoltar")?.click()); await w(500);
  await clica('[data-mot-aba="resumo"]'); await w(600); await clica(".jn-periodo summary"); await w(300);
  confere(await pg.locator('[data-pn-per="semana"][aria-pressed="true"]').count(), "o painel esqueceu o período escolhido ao voltar para Ganhos");
});
await teste("Motorista: Mapa em tela cheia (pelo Hoje e por Ganhos) com o mapa no topo, o turno se desenhando e o vídeo do turno", "#motorista", async ({ pg, w, clica }) => {
  await pg.route(/tile\.openstreetmap|cdn\.jsdelivr|vendor\/leaflet/, (r) => r.abort());   // sem internet: o app desenha o trajeto sozinho
  await clica('#bnav [data-nav="mot"]'); await w(800); await clica('.mot-tiles-comecar [data-mot-sub="mapa"]'); await w(1200);   // 2 toques: Jornada > Mapa
  confere(await pg.locator("#mapaWrap").count(), "o ícone Mapa do Hoje não abriu o mapa");
  await pg.evaluate(() => document.getElementById("listaVoltar")?.click()); await w(600);
  confere(await pg.locator('[data-mot-aba="agora"][aria-pressed="true"]').count(), "o Voltar do mapa não trouxe de volta o Hoje");
  await clica('[data-mot-aba="resumo"]'); await w(600); await clica('[data-mot-sub="mapa"]'); await w(1500);   // Ganhos > Mapa do turno
  const ordem = await pg.evaluate(() => [...document.querySelectorAll("#motRoot .mapa-sec h3")].map((h) => h.textContent.trim().replace(/:.*/, "")));
  const quer = ["Sua jornada no mapa", "Resumo da jornada", "Mais oferta boa", "Suas paradas", "Ofertas curtas ou longas", "Todas as regiões"];
  confere(quer.every((t, i) => ordem.indexOf(t) >= 0 && (i === 0 || ordem.indexOf(t) > ordem.indexOf(quer[i - 1]))), "blocos fora da ordem: " + ordem.join(" | "));
  const box = await pg.locator("#mapaWrap").boundingBox(), bt = await pg.locator("#mapaTimelapse").boundingBox();
  confere(box && box.height >= 300 && bt && bt.y > box.y + box.height - 2, "o mapa não está grande no topo com o botão logo abaixo");
  confere(await pg.locator("#mapaBox canvas").count(), "sem internet, o trajeto não foi desenhado");
  // visual neon: fundo preto e trajeto ciano brilhante, mesmo no tema claro
  const neon = await pg.evaluate(() => { const c = document.querySelector("#mapaBox canvas"); if (!c) return null; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let escuro = 0, ciano = 0, claroCentro = 0; for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]]; if (r + g + b < 60) escuro++; if (r < 150 && g > 150 && b > 190) ciano++; if (r > 200 && g > 230 && b > 240) claroCentro++; } const n = d.length / 4; return { escuro: escuro / n, ciano: ciano / n, claro: claroCentro / n }; });
  confere(neon && neon.escuro > 0.6 && neon.ciano > 0.0005 && neon.claro > 0.0005, "mapa sem fundo preto ou sem trajeto neon: " + JSON.stringify(neon));
  await clica("#mapaTimelapse"); await w(1200);
  confere(await pg.locator(".mapa-replay canvas").count(), "o turno não começou a se desenhar");
  await clica(".mapa-replay-x"); await w(300);
  confere(!(await pg.locator(".mapa-replay").count()), "o Fechar não fechou o replay");
  await clica("#mapaVideo"); await w(600);
  const dlg = limpa(await pg.locator("#dlgBody").innerText());
  confere(/Vídeo da jornada/.test(dlg) && (await pg.locator("#vidGerar, #vidImg").count()), "o Salvar vídeo não abriu: " + dlg.slice(0, 120));
});
await teste("Motorista: jornada rodando com relógio, faturamento, gastos e lucro, e Pausar e Encerrar lado a lado", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await inicia(pg, w, "84120");
  confere(await pg.locator(".pn-relogio #motCirc").count() && await pg.locator("#motParar:visible").count(), "Pausar e Encerrar não estão à vista");
  let v = limpa(await pg.locator("#motVivo").innerText());
  confere(/Feito hoje/.test(v) && /Por hora/.test(v) && /Por km/.test(v) && /Faltam para a meta de hoje R\$/.test(limpa(await pg.locator("#pane-mot .jor-num").innerText())), "o quadro da jornada não mostra feito hoje, por hora, por km e meta à vista: " + v.slice(0, 160));
  await clica(".jn-mais summary"); await w(1500);   // o resto fica a um toque e continua aberto quando o quadro se refaz
  v = limpa(await pg.locator("#motVivo").innerText());
  confere(/Faturamento nesta jornada/i.test(v) && /Gastos/i.test(v) && /Lucro/i.test(v), "'Mais números' não mostra faturamento, gastos e lucro: " + v.slice(0, 160));
});
await teste("Motorista: nível e medalhas da jornada nas Conquistas", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800); await clica('[data-mot-aba="resumo"]'); await w(800);
  confere(/Nível 1: Primeira marcha/.test(await pg.locator("#motNivel").innerText()), "o cartão do nível não apareceu na aba Ganhos");
  await clica("#motNivel"); await w(600);
  const dlg = limpa(await pg.locator("#dlgBody").innerText());
  confere(/Nível 1/.test(dlg) && /Como ganho pontos/.test(dlg) && /Primeira jornada/.test(dlg) && /1\.000 km rodados/.test(dlg), "as Conquistas não mostram o nível e as medalhas da jornada");
});

await teste("Motorista no tema claro: jornada pausada com texto legível", "#motorista", async ({ pg, w, clica }) => {
  await pg.evaluate(() => window.cgCor.aplica("claro", true));
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await clica("#motCirc"); await w(600);
  await pg.addScriptTag({ content: AXE });
  const ruins = await pg.evaluate(async () => (await axe.run("#listas", { runOnly: ["color-contrast"] })).violations.flatMap((v) => v.nodes.map((n) => n.target.join(" "))));
  confere(!ruins.length, "texto sem contraste: " + ruins.slice(0, 3).join("; "));
});


// ---------- Cartão à vista no Início e avisos do banco ----------
await teste("Início: cartão à vista com fatura, fecha e vence, e o mesmo valor da tela Cartões", "#demo", async ({ pg, w, clica, fecha }) => {
  const bloco = limpa(await pg.locator(".cart-main").first().innerText());
  confere(/Cartão roxo/.test(bloco) && /fecha/.test(bloco) && /vence dia/.test(bloco), "o cartão não mostra nome, fecha e vence: " + bloco);
  const noInicio = dinheiro(await pg.locator(".cart-main > b").first().innerText());
  confere(noInicio, "sem o valor da fatura no cartão do Início");
  confere(await pg.locator("#venc .fecha-cartao").count() === 0, "o aviso de fatura fechando ficou repetido nos vencimentos");
  await clica(".cart-main"); await w(900);
  const lista = limpa(await pg.locator("#pane-c").innerText());
  confere(lista.includes(noInicio), `a fatura do Início (${noInicio}) não bate com a tela Cartões`);
});

const AVISOS = encodeURIComponent(JSON.stringify([
  { t: new Date("2026-11-14T09:10:00").getTime(), b: "Nubank", k: "compra_credito", v: 45.9, l: "MERCADO EXTRA*SP", p: 3 },
  { t: new Date("2026-11-14T09:40:00").getTime(), b: "Nubank", k: "pix_enviado", v: 20, l: "JOAO DA PADARIA" },
  { t: new Date("2026-11-14T08:00:00").getTime(), b: "Itaú", k: "pix_recebido", v: 150, l: "MARIA SILVA" },
]));
await teste("Avisos do banco: 3 chegam pela URL, abrem a lista e nada é lançado sem um toque", "#demo", async ({ pg, w, clica, fecha }) => {
  await w(2500); await pg.goto(BASE + "?nb=" + AVISOS); await w(2200);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 2000 }).catch(() => {}); await w(1800); await fecha();
  const aviso = limpa(await pg.locator("#bancoAbre").innerText());
  confere(/3 avisos do banco para conferir/.test(aviso), "aviso do Início errado: " + aviso);
  const antes = await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-v12")).lancamentos.length);
  await pg.addScriptTag({ content: AXE });
  const grav = () => pg.evaluate(async () => (await axe.run(document, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id} (${v.nodes[0].target.join(" ")})`));
  const g1 = await grav(); confere(!g1.length, "acessibilidade no Início com o cartão e o aviso do banco: " + g1.join("; "));
  await clica("#bancoAbre"); await w(600);
  const g2 = await grav(); confere(!g2.length, "acessibilidade na lista de avisos do banco: " + g2.join("; "));
  const lista = limpa(await pg.locator("#dlgBody").innerText());
  confere(/Mercado Extra/.test(lista) && /45,90/.test(lista) && /3x/.test(lista) && /Joao Da Padaria|Joao da Padaria/i.test(lista) && /Maria Silva/.test(lista), "a lista não mostra os 3 avisos preenchidos: " + lista);
  confere(await pg.locator("#bancoTodos").count() && await pg.locator('[data-b="corrige"]').count() === 3 && await pg.locator('[data-b="ignora"]').count() === 3, "faltam os botões Lançar todos / Corrigir / Ignorar");
  confere(await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-v12")).lancamentos.length) === antes, "algo foi lançado sem um toque");
  if (process.env.PRINTS) await pg.screenshot({ path: process.env.PRINTS + "/aviso-banco-lista.png" });
  // Ignorar um, Lançar outro, depois Lançar todos o que sobrou
  await pg.evaluate(() => document.querySelector('[data-b="ignora"]').click()); await w(500);
  await pg.evaluate(() => document.querySelector('[data-b="lanca"]').click()); await w(900);
  await pg.evaluate(() => document.getElementById("bancoTodos")?.click()); await w(900);
  const depois = await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-v12")).lancamentos.length);
  confere(depois >= antes + 2, `esperava ao menos 2 lançamentos novos, antes ${antes} depois ${depois}`);
  confere(await pg.locator("#bancoAbre").count() === 0, "o aviso continuou no Início com a fila vazia");
  // Mandar de novo os mesmos avisos não repete nada
  await w(2500); await pg.goto(BASE + "?nb=" + AVISOS); await w(2200);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 2000 }).catch(() => {}); await w(1800); await fecha();
  confere(await pg.locator("#bancoAbre").count() === 0, "os mesmos avisos voltaram para a fila");
});

// ---------- Caixinha: guardar e tirar com um valor e um botão; o guardado sai do "cabe por dia"; fala com Sim/Não ----------
const reais = (t) => { const m = limpa(t).match(/R\$ ?([\d.]+),(\d{2})/); return m ? Number(m[1].replace(/\./g, "") + "." + m[2]) : null; };
for (const [nome, hash, caixa, tipoTela] of [["geral", "#demo", "Viagem", "geral"], ["motorista", "#motorista", "Troca de pneus", "motorista"]]) {
  await teste(`Caixinha (${nome}): Guardar e Tirar somam e voltam, o "cabe por dia" acompanha, e a fala pede Sim antes de guardar`, hash, async ({ pg, w, clica, aviso, fecha }) => {
    const abreCaixinhas = async () => {
      if (tipoTela === "geral") await clica('#bnav [data-nav="m"]');
      else { await clica('#bnav [data-nav="menu"]'); await w(500); await clica('[data-mais="m"]'); }
      await w(800);
    };
    // O número do Início que a caixinha mexe: no geral, "Livre para gastar" (cai); no motorista, "falta ganhar" (sobe). Lido sempre no Início.
    const livre = async () => { await clica('#bnav [data-nav="inicio"]'); await w(600);
      return tipoTela === "geral" ? pg.evaluate(() => document.querySelector("#iniMais .v")?.textContent) : pg.evaluate(() => (document.querySelector(".hero.banco")?.innerText.match(/(?:falta ganhar|Faltam) R\$\s*[\d.]+,\d{2}/i) || [""])[0]); };
    const sinal = tipoTela === "geral" ? -1 : 1, saldoCaixa = async () => {
      await abreCaixinhas(); await pg.evaluate((c) => document.querySelector(`[data-caixa="${c}"]`).click(), caixa); await w(400);
      const v = reais(await pg.locator(".caixa-valor").innerText()); return v;
    };
    const cabe = async () => { await abreCaixinhas(); return reais(await pg.evaluate(() => document.querySelector("#pane-m .sobra-dia")?.innerText || "")); };
    const guarda = async (botao, valor) => {
      await abreCaixinhas(); await pg.evaluate((c) => document.querySelector(`[data-caixa="${c}"]`).click(), caixa); await w(400);
      await clica(botao); await w(300);
      await pg.locator("#gqValor").fill(valor); await clica("#gqOk"); await w(900);
    };
    await abreCaixinhas();
    confere(await pg.locator(`#pane-m [data-caixa="${caixa}"]`).count(), `a caixinha ${caixa} não aparece na demonstração`);
    const livre0 = reais(await livre()), cabe0 = tipoTela === "geral" ? await cabe() : null, caixa0 = await saldoCaixa(); await fecha();
    confere(livre0 > 0 && caixa0 > 0, `sem números de partida (livre ${livre0}, caixinha ${caixa0})`);
    // A tela de guardar tem um valor, atalhos de valor e um botão grande; mostra quanto guardar por mês e por dia
    await abreCaixinhas(); await pg.evaluate((c) => document.querySelector(`[data-caixa="${c}"]`).click(), caixa); await w(400); await clica("#cxGuardar"); await w(300);
    const tela = limpa(await pg.locator("#dlgBody").innerText());
    confere(/por mês, ou R\$ [\d.,]+ por dia/.test(tela), "a tela de guardar não diz quanto guardar por mês e por dia: " + tela.slice(0, 200));
    confere(await pg.locator("[data-gq]").count() === 4, "faltam os valores rápidos");
    await pg.locator("[data-gq='50']").evaluate((e) => e.click()); await w(200);
    confere(/Guardar R\$ 50,00/.test(limpa(await pg.locator("#gqOk").innerText())), "o botão não mostrou o valor escolhido");
    await fecha();
    // Guardar R$ 100: a caixinha cresce 100 e o que sobra para gastar cai 100 (o mesmo número no Início, e por dia no Planejar)
    await guarda("#cxGuardar", "100");
    confere(/Guardado: R\$ 100,00 na caixinha/.test(limpa(await aviso())), "sem o aviso de guardado: " + await aviso());
    const livre1 = reais(await livre()), caixa1 = await saldoCaixa(); await fecha();
    confere(Math.abs((caixa1 - caixa0) - 100) < 0.01, `a caixinha devia subir 100 (${caixa0} para ${caixa1})`);
    confere(Math.abs(sinal * (livre1 - livre0) - 100) < 0.01, `o número do Início devia mudar 100 (${livre0} para ${livre1})`);
    // O "cabe por dia" saiu do Planejar na v351; o número do Início (acima) é a prova de que a caixinha mexe no que sobra.
    // Tirar mais do que tem: avisa e não grava
    await guarda("#cxRetirar", "5000");
    confere(/só tem/i.test(limpa(await pg.locator("#gqMsg").innerText())), "tirar mais do que tem devia avisar");
    await fecha();
    // Tirar R$ 100: tudo volta ao que era
    await guarda("#cxRetirar", "100");
    confere(/Tirado: R\$ 100,00 da caixinha/.test(limpa(await aviso())), "sem o aviso de tirado: " + await aviso());
    const livre2 = reais(await livre()), caixa2 = await saldoCaixa(); await fecha();
    confere(livre2 === livre0 && caixa2 === caixa0, `tirar devia voltar ao começo (livre ${livre0}/${livre2}, caixinha ${caixa0}/${caixa2})`);
    // Fala: "guardei 50 na caixinha ..." mostra Sim/Não; Não não grava, Sim grava
    const fala = `guardei 50 na caixinha ${caixa.toLowerCase()}`;
    confere(await pg.evaluate(() => typeof window.__falar === "function"), "sem o gancho de fala da demonstração");
    await pg.evaluate((t) => window.__falar(t), fala); await w(500);
    confere(new RegExp(`Guardar R\\$ 50,00 na caixinha ${caixa}\\?`).test(limpa(await pg.locator("#dlgBody").innerText())), "a pergunta da fala não apareceu: " + limpa(await pg.locator("#dlgBody").innerText()).slice(0, 150));
    await pg.evaluate(() => document.querySelector("#dlgBody [data-close]").click()); await w(400);
    confere(reais(await livre()) === livre0, "o Não da fala gravou mesmo assim");
    await pg.evaluate((t) => window.__falar(t), fala); await w(500); await clica("#cmdSim"); await w(900);
    confere(Math.abs(sinal * (reais(await livre()) - livre0) - 50) < 0.01, "o Sim da fala não guardou os 50");
    await pg.evaluate((t) => window.__falar(t), `tirei 50 da caixinha ${caixa.toLowerCase()}`); await w(500); await clica("#cmdSim"); await w(900);
    confere(reais(await livre()) === livre0, "tirar pela fala não devolveu os 50");
  });
}

// ---------- Rodada de enxugar (v341): o mesmo número em toda tela, um lugar para cada coisa ----------
const reaisDe = (t) => { const m = limpa(t).match(/R\$ ?([\d.]+),(\d{2})/); return m ? Number(m[1].replace(/\./g, "") + "." + m[2]) : null; };
await teste("Extrato: uma faixa com Entrou, Saiu e Falta pagar; Saiu não é menor que o dia a dia do Planejar", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="l"]'); await w(900);
  const faixa = limpa(await pg.locator(".ext-faixa").first().innerText());
  confere(/Entrou/.test(faixa) && /Saiu/.test(faixa) && /Falta pagar/.test(faixa), "a faixa do Extrato perdeu um número: " + faixa);
  confere(!(await pg.locator(".ext-partes, #lFiltros .ext-num:not(.ext-faixa .ext-num)").count()), "o Extrato sem casal ainda tem cartões extras no topo");
  const saiu = reaisDe(await pg.locator(".ext-num.saiu b").first().innerText());
  await clica('#bnav [data-nav="m"]'); await w(1000);
  const plan = limpa(await pg.locator(".sobra-pl .tela-frase").first().innerText());
  const dia = reaisDe(plan.replace(/^.*?Já foram/, "Já foram"));
  confere(saiu !== null && dia !== null && saiu >= dia, `Saiu ${saiu} é menor que o dia a dia ${dia} (${plan})`);
});
await teste("Planejar enxuto: número e barra, sem 'Cabe por dia', sem aviso de ritmo e sem a lista de datas; a lista mora em O mês dia a dia", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="m"]'); await w(1000);
  const t = limpa(await pg.locator("#pane-m").innerText());
  confere(/Livre para gastar[\s\S]*638,80/.test(t), "o Planejar perdeu o número de sobra: " + t.slice(0, 120));
  confere(!/Cabe por dia|Mais rápido que o ideal|Como a sobra foi mudando|Defina o limite do mês/.test(t), "o Planejar ainda repete: " + t.slice(0, 300));
  confere(/Limite de gasto do mês/.test(t), "o Planejar perdeu o Limite de gasto do mês");
  await clica('#bnav [data-nav="inicio"]'); await w(800); await clica("#iniMais summary"); await w(300); await clica("#heroRota"); await w(700);
  confere(/Como a sobra foi mudando/.test(limpa(await pg.locator("dialog[open]").innerText())), "O mês dia a dia não tem a lista Como a sobra foi mudando");
  await clica(".rota-sobra summary"); await w(300);
  confere(/Começo do mês/.test(limpa(await pg.locator("dialog[open]").innerText())), "a lista não abriu");
});
await teste("Análise do mês: só Por categoria, Custo acumulado e Últimos meses", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="m"]'); await w(900); await clica("[data-analise]"); await w(900);
  const vis = await pg.evaluate(() => ["grafSobraSec", "kpis", "insight", "teto", "metas", "graficos", "evoPanel"].filter((id) => { const e = document.getElementById(id); return e && e.getBoundingClientRect().height > 0; }));
  confere(!vis.some((x) => ["grafSobraSec", "kpis", "insight", "teto", "metas"].includes(x)), "a Análise ainda mostra cartões repetidos: " + vis.join(","));
  confere(vis.includes("graficos"), "a Análise perdeu o Por categoria");
});
await teste("Início: o dinheiro que acaba e o 'cabem hoje' falam do mesmo fim de mês", "#demo", async ({ pg, w, clica }) => {
  await clica("#iniMais summary"); await w(300);
  const t = limpa(await pg.locator("main, body").first().innerText());
  // v365: uma resposta só. Na demonstração devem sobrar R$ 230, então nada diz que o dinheiro acaba (antes dizia dia 27) e a linha do cartão está à vista.
  confere(!/o dinheiro (do mês )?acaba dia/.test(t) && /vai fechar bem/.test(t), "o Início contradiz a previsão de sobra");
  confere(/No cartão, vem em dezembro: R\$ 454,60/.test(t), "faltou a linha 'No cartão, vem em dezembro'");
  confere(!/até o dia 30 · 17 dias/.test(t), "o cartão Ainda cabem hoje voltou a ter a linha de datas");
});
await teste("Motorista: o Extrato tem o número Saiu e o Início tem só dois números de falta", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="l"]'); await w(900);
  const saiu = reaisDe(await pg.locator(".ext-num.saiu b").first().innerText());
  confere(saiu !== null && saiu > 0, "o Extrato do motorista ficou sem o número Saiu");
  await clica('#bnav [data-nav="inicio"]'); await w(900);
  const ini = limpa(await pg.locator("main, body").first().innerText());
  confere(!/Falta pagar em/.test(ini) && !/Contas do mês/.test(ini), "o Início do motorista ainda mostra as contas da casa (v376: só as do carro)");
  confere(/Contas do carro/.test(ini) && /Meta de hoje/.test(ini), "o Início do motorista ficou sem as contas do carro ou sem a linha da meta");
  confere(/Faltam R\$ [\d.]+,\d{2} para cobrir \w+/.test(ini), "a meta não explica o 'falta ganhar'");
  confere(!/R\$ 1\.347,80/.test(ini), "o valor do atraso voltou ao Início (terceiro número de falta)");
  confere(!/Recomendada pelas contas/.test(ini), "sobrou o texto antigo da meta");
});
await teste("Motorista: Início sem a grade repetida e com UM cartão Comunidade compacto; Jornada parada sem meta, contas nem Comunidade", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="inicio"]'); await w(900);
  confere((await pg.locator('.fn-grid').count()) === 0, "a grade de 9 atalhos continua no Início do motorista");
  confere((await pg.locator('[data-fn="comunidade"]').count()) === 1, "o Início do motorista precisa de UM cartão Comunidade compacto");
  confere((await pg.locator('[data-fn="desafios"]').count()) === 0, "sobrou o atalho Desafios separado");
  confere(/Iniciar jornada/.test(await pg.locator(".hero").first().innerText()), "sem o Iniciar jornada no topo do Início");
  await clica('#bnav [data-nav="mot"]'); await w(900);
  const j = limpa(await pg.locator("#pane-mot").first().innerText());
  confere(/Iniciar jornada/.test(j), "a Jornada parada perdeu o Iniciar jornada");
  confere(!/Meta de hoje|Minhas jornadas|Comunidade|Desafios|atrasada|Falta pagar/.test(j), "a Jornada parada ainda repete o que mora no Início: " + j.slice(0, 200));
  confere(/Botão flutuante/.test(j) && /Lançar o dia/.test(j), "a Jornada perdeu o leitor ou o Lançar o dia");
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  await clica('[data-fn="comunidade"]'); await w(900);   // um toque no Início: Comunidade e Desafios juntos
  const abasIni = await pg.evaluate(() => [...document.querySelectorAll("#comAbas button")].map((b) => b.textContent.trim()));
  confere(abasIni.join("|") === "Comunidade|Desafios", "o cartão do Início não abre Comunidade com as duas abas: " + abasIni.join("|"));
  await pg.evaluate(() => document.getElementById("listaVoltar")?.click()); await w(600);
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  await clica('#bnav [data-nav="menu"]'); await w(700); await clica('#mais [data-mais="salas"]'); await w(900);
  const abas = await pg.evaluate(() => [...document.querySelectorAll("#comAbas button")].map((b) => b.textContent.trim()));
  confere(abas.join("|") === "Comunidade|Desafios", "o Mais não abre Comunidade com as duas abas: " + abas.join("|"));
});
// ---------- Rodada v347: um só lugar para cada coisa ----------
await teste("Meta: mora em Ganhos; o ícone do Início e o do Planejar levam até lá, com o mesmo número", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  const hero = dinheiro(await pg.locator(".hero-mot .hero-valor").first().innerText());
  const ico = limpa(await pg.locator('.hero-mot [data-acao="meta-dia"]').first().innerText());
  confere(ico === hero, `o atalho da meta devia ser só um ícone com o número da meta (${hero}), mas tem: ${ico}`);
  await clica('.hero-mot [data-acao="meta-dia"]'); await w(900);
  confere(await pg.locator("#mmCard").isVisible(), "o ícone da meta não levou a Ganhos › Minhas metas");
  await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-mais="m"]'); await w(900);
  const pl = limpa(await pg.locator("[data-ir-metas]").first().innerText());
  confere(pl === hero, `a meta no Planejar (${pl}) não bate com a do Início (${hero})`);
  confere(!/por dia rodado/.test(limpa(await pg.locator("#pane-m").innerText())), "o Planejar ainda repete a meta por dia rodado");
  await clica("[data-ir-metas]"); await w(900);
  confere(await pg.locator("#mmCard").isVisible(), "o atalho do Planejar não levou a Minhas metas");
});
await teste("Km do painel: só em Carro; o Hoje não repete", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  confere(!(await pg.locator(".mot-painel, #motOdoIni, .antes-sair").count()), "o Hoje ainda tem o campo ou a linha do km do painel");
  confere(await pg.locator('.mot-tile[data-mot-aba-ir="carro"]').count() === 0, "o atalho Km do painel voltou ao Hoje");
  confere(/Lançar o dia/.test(await pg.locator(".mot-tiles-comecar").innerText()) && /Recibo/.test(await pg.locator(".mot-tiles-comecar").innerText()) && /Mapa/.test(await pg.locator(".mot-tiles-comecar").innerText()), "a fileira do Hoje não tem Lançar o dia, Recibo e Mapa");
  await clica('[data-mot-aba="carro"]'); await w(800);
  confere(/Km do painel/.test(await pg.locator("#pane-mot").innerText()) && await pg.locator("#mabOdo").count(), "a aba Carro perdeu o km do painel");
});
await teste("Calendário: no motorista também fica no Mais (a Jornada não tem mais Finanças)", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  confere(await pg.locator('#mais [data-mais="cal"]').count() === 1, "o motorista ficou sem o Calendário no Mais");
  await clica('#mais [data-mais="cal"]'); await w(700);
  confere(/Calendário de vencimentos/.test(await pg.locator("#dlg").innerText()), "o Calendário do Mais não abriu");
});
await teste("Calendário no Mais do geral e sem frase de apoio nas linhas do Mais", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  confere(await pg.locator('#mais [data-mais="cal"]').count() === 1, "o Calendário sumiu do Mais do geral");
  const mais = limpa((await pg.locator("#mais .mais-tile .tx > :not(.so-leitor)").allInnerTexts()).join(" "));   // a explicação existe só para o leitor de tela
  for (const frase of ["O que vence e o que entra em cada dia", "Divida as contas com outra pessoa", "Anote o que comprar", "Revisão, para onde foi", "A notificação ou o SMS", "Categorias, tema e saldo", "Como usar, novidades"])
    confere(!mais.includes(frase), `o Mais ainda tem a frase de apoio: ${frase}`);
  confere(/\d+ vencem? em 7 dias/.test(mais) && /\d+ contas?/.test(mais), "faltou o número no lugar da frase (vencem em 7 dias, contas)");
});
await teste("Lançar: o Início do motorista não tem botão de lançar; o do meio abre o Lançar", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  confere(!(await pg.locator(".acoes-ini").count()), "o Início do motorista ainda tem um segundo botão de lançar");
  await clica('#bnav [data-nav="mais"]'); await w(800);
  confere(await pg.locator("#fValor").isVisible(), "o botão do meio não abriu o Lançar");
  confere(await pg.locator("#btnLer").isVisible() && await pg.locator('#tipoSeg [data-t="Receita"]').isVisible(), "dentro do Lançar faltam a Câmera ou a Entrada");
});
await teste("Barra de cima (tablet, a partir da v378 com menu lateral): só Buscar; Ajustes, Exportar e Instalar estão no Mais", "#demo", async ({ pg, w, clica }) => {
  await pg.setViewportSize({ width: 800, height: 900 }); await w(500);
  const vis = await pg.evaluate(() => [...document.querySelectorAll(".top .actions button")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.innerText.trim()));
  confere(vis.join(",") === "Buscar", `a barra de cima devia ter só o Buscar e tem: ${vis.join(",")}`);
  confere(await pg.locator('#bnav [data-nav="menu"]').isVisible(), "o menu lateral devia mostrar o Mais");
  await clica('#bnav [data-nav="menu"]'); await w(700);
  await pg.evaluate(() => document.querySelectorAll("#mais details").forEach((d) => (d.open = true))); await w(300);
  const itens = limpa(await pg.locator("#mais").innerText());
  confere(["Exportar", "Cópia de segurança", "Ajustes", "Calculadoras", "Como usar"].every((x) => itens.includes(x)), "o Mais do tablet perdeu Exportar, Cópia, Ajustes, Calculadoras ou Como usar: " + itens.slice(0, 200));
  await clica('#mais [data-mais="btnAjustes"]'); await w(800);
  confere(/Ajustes/.test(limpa(await pg.locator("#dlg").innerText())), "Ajustes não abriu pelo Mais");
});
await teste("Fixas: contas e entradas na mesma tela, com um cadastro só", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-mais="f"]'); await w(900);
  confere(await pg.locator(".fx-sec").count() === 2, "a tela Fixas devia ter as duas listas (contas e entradas)");
  confere(!(await pg.locator("#tab-r, #pane-r").count()), "sobrou a aba Entradas fixas");
  const txt = limpa(await pg.locator("#pane-f").innerText());
  confere(/Contas fixas/.test(txt) && /Entradas fixas/.test(txt) && /Aluguel/.test(txt) && /Salário/.test(txt), "faltou conta ou entrada na lista");
  await clica("#fxNova"); await w(400); await clica('[data-fx-tipo="Receita"]'); await w(500);
  confere(/Dia que recebe/.test(await pg.locator("#formFx").innerText()), "o cadastro não virou Entrada");
  await pg.locator("#xDesc").fill("Aluguel de sala"); await pg.locator("#xVal").fill("800"); await clica("#formFx button[type=submit]"); await w(900);
  confere(/Entrada fixa adicionada/.test(await aviso()), "não cadastrou a entrada fixa");
  confere(/Aluguel de sala/.test(await pg.locator("#pane-f").innerText()), "a entrada nova não apareceu na lista");
});
await teste("Fixas: Cadastrar o salário (Planejar) abre o cadastro já como Entrada", "#demo", async ({ pg, w, clica }) => {
  await pg.evaluate(() => { for (const b of document.querySelectorAll("#bnav button")) if (b.dataset.nav === "m") b.click(); }); await w(800);
  const tem = await pg.locator("[data-sobra-ir]").count();
  if (!tem) return;   // a demonstração tem salário: o botão só aparece sem entrada fixa
  await clica("[data-sobra-ir]"); await w(900);
  confere(/Dia que recebe/.test(await pg.locator("#formFx").innerText()), "o cadastro não abriu como Entrada");
});
await teste("Início (tela larga): a caixinha ocupa uma linha com nome, guardado e porcentagem", "#demo", async ({ pg, w }) => {
  await pg.setViewportSize({ width: 1200, height: 900 }); await w(600);   // no celular essa caixinha não aparece no Início (fica em Planejar)
  const b = pg.locator("#metaIniBtn");
  confere(await b.isVisible(), "a caixinha não está visível no Início da tela larga");
  confere((await b.count()) === 1, "sem a caixinha no Início");
  const { h, t } = await b.evaluate((e) => ({ h: e.getBoundingClientRect().height, t: e.innerText.replace(/\s+/g, " ") }));
  confere(h > 0 && h <= 64, `a caixinha ficou alta (${Math.round(h)} px)`);
  confere(/Viagem/.test(t) && /R\$ ?[\d.]+,\d{2}/.test(t) && /\d+%/.test(t), "faltou nome, guardado ou %: " + t);
});
await teste("Lançar: o movimento do Guardado se chama Tirar (e grava o mesmo de sempre)", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mais"]'); await w(600);
  await pg.evaluate(() => { const t = document.querySelector('[data-t="Reserva"]'); t?.click(); }); await w(300);
  const ops = await pg.evaluate(() => [...document.querySelectorAll("#fForma option")].map((o) => `${o.value}:${o.textContent}`));
  confere(ops.includes("Retirar:Tirar") && !ops.some((o) => /:Retirar$/.test(o)), "as opções do movimento são " + ops.join(" | "));
});

// ---------- Atualização automática: nunca vira um abre-e-fecha ----------
/** Sobe versões seguidas do sw.js (troca o VERSAO no disco e restaura no fim) e conta quantas vezes a tela recarregou sozinha. */
async function atualizacoesSeguidas({ mexer }) {
  const swPath = path.join(RAIZ, "sw.js"), original = fs.readFileSync(swPath, "utf8");
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await abreNasFinancas(ctx);   // com service worker de verdade e relógio real
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.addInitScript(() => { try { sessionStorage.setItem("n-cargas", String(Number(sessionStorage.getItem("n-cargas") || 0) + 1)); } catch { /* nada */ } });
  const pg = await ctx.newPage(), erros = [];
  pg.on("pageerror", (e) => erros.push(e.message));
  const cargas = () => pg.evaluate(() => Number(sessionStorage.getItem("n-cargas") || 0)).catch(() => -1);
  const versao = (n) => fs.writeFileSync(swPath, original.replace(/const VERSAO = "meus-gastos-v\d+"/, `const VERSAO = "meus-gastos-v${n}"`));
  const atualiza = () => pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r?.update(); }).catch(() => {});
  try {
    await pg.goto(BASE + "#demo"); await pg.waitForTimeout(1500);
    await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 2000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    await pg.reload(); await pg.waitForTimeout(2500);   // agora o app abre já com o service worker no comando (é o caso de quem usa todo dia)
    confere(await pg.evaluate(() => Boolean(navigator.serviceWorker.controller)), "o service worker não assumiu a tela");
    const base = await cargas();
    await mexer({ pg, versao, atualiza, w: (ms) => pg.waitForTimeout(ms) });
    const depois = await cargas();
    if (erros.length) throw new Error("erro na tela: " + erros[0]);
    return { recargas: depois - base, aviso: await pg.evaluate(() => /versão nova|nova versão/i.test(document.getElementById("toast")?.textContent || "")) };
  } finally { fs.writeFileSync(swPath, original); await ctx.close(); }
}
await teste("Atualização: duas versões seguidas do sw.js recarregam sozinhas no máximo uma vez", "#demo", async () => {
  const r = await atualizacoesSeguidas({ mexer: async ({ versao, atualiza, w }) => {
    versao(9001); await atualiza(); await w(3500);
    versao(9002); await atualiza(); await w(3500);
  } });
  confere(r.recargas <= 1, `recarregou ${r.recargas} vezes sozinho`);
});
await teste("Atualização: depois que a pessoa toca na tela, nunca recarrega sozinho e só avisa", "#demo", async () => {
  const r = await atualizacoesSeguidas({ mexer: async ({ pg, versao, atualiza, w }) => {
    await pg.mouse.click(200, 300); await w(300);
    versao(9003); await atualiza(); await w(3500);
  } });
  confere(r.recargas === 0, `recarregou ${r.recargas} vez(es) depois de a pessoa mexer`);
  confere(r.aviso, "não apareceu o aviso 'Tem uma versão nova'");
});

// ---------- Jornada esquecida: o app pergunta, nunca encerra sozinho ----------
/** Começa uma jornada na demonstração do motorista, deixa o relógio andar 2 h e reabre o app como o Android faz (?atalho=fimjornada&fimj=...). */
async function reabreComFimj(pg, w, clica, fimjDe, extra = "") {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await pg.clock.fastForward("02:00:00"); await w(300);
  const agora = await pg.evaluate(() => Date.now()), ini = await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-mot-v2") || "{}")?.prefs?.motorista?.ativo?.ini ?? 0);
  const fimj = fimjDe(agora, ini);
  await pg.goto(BASE + `?atalho=fimjornada${fimj === null ? "" : "&fimj=" + fimj}${extra}`); await w(1800);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1500);
  return { agora, ini, fimj };
}
const dlgAberto = (pg) => pg.evaluate(() => { const d = document.getElementById("dlg"); return d?.open ? d.innerText.replace(/\s+/g, " ") : ""; });
await teste("Jornada esquecida (Android): pergunta com a hora e Encerrar às HH:MM grava o fim certo", "#motorista", async ({ pg, w, clica, aviso }) => {
  const r = await reabreComFimj(pg, w, clica, (agora) => agora - 3600000);
  const hora = await pg.evaluate((f) => { const d = new Date(f); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }, r.fimj);
  const t = await dlgAberto(pg);
  confere(t.includes(`Você parou de usar o Uber e o 99 às ${hora}`), "o diálogo não mostrou a hora: " + t);
  confere(/Continuar jornada/.test(t) && t.includes(`Encerrar às ${hora}`), "faltam os dois botões: " + t);
  confere(!/atalho|fimj/.test(await pg.evaluate(() => location.search)), "atalho e fimj continuam no endereço");
  await pg.screenshot({ path: "/tmp/rodada-v344/1-pergunta-android.png" });
  await clica("#pfEncerra"); await w(1000);
  confere(await pg.locator(".fj-hs").count(), "não mostrou o resumo da jornada encerrada");
  const fim = await pg.evaluate(() => { const m = JSON.parse(localStorage.getItem("cg-demo-mot-v2") || "{}").prefs.motorista; return { ativo: m.ativo, t: m.turnos[m.turnos.length - 1] }; });
  confere(!fim.ativo && fim.t.fim === r.fimj, `o fim gravado (${fim.t.fim}) não é o pedido (${r.fimj})`);
  confere(fim.t.ini === r.ini, "o início mudou");
  await pg.screenshot({ path: "/tmp/rodada-v344/2-encerrada-no-horario.png" });
});
await teste("Jornada esquecida (Android): Continuar jornada não encerra e fimj ruim vira Encerrar agora", "#motorista", async ({ pg, w, clica }) => {
  const r = await reabreComFimj(pg, w, clica, () => 1);   // 1 ms: antes do início, não vale
  const t = await dlgAberto(pg);
  confere(/Encerrar agora/.test(t) && !/às \d\d:\d\d\. Encerrar/.test(t), "com fimj ruim devia dizer Encerrar agora: " + t);
  await pg.screenshot({ path: "/tmp/rodada-v344/3-pergunta-agora.png" });
  await clica("#pfSegue"); await w(500);
  confere(!(await dlgAberto(pg)), "o diálogo não fechou");
  const ativo = await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-mot-v2") || "{}").prefs.motorista.ativo?.ini ?? 0);
  confere(ativo === r.ini, "Continuar jornada encerrou ou mexeu na jornada");
});
await teste("Jornada esquecida (Android): sem jornada rodando não aparece nada", "#motorista", async ({ pg, w, clica }) => {
  await pg.goto(BASE + `?atalho=fimjornada&fimj=${Date.now() - 1000}`); await w(1800);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1500);
  confere(!(await dlgAberto(pg)), "apareceu diálogo sem jornada rodando: " + (await dlgAberto(pg)));
});
await teste("Jornada esquecida (sem Android): aberta há mais de 14 horas, pergunta Encerrar agora ou Continuar, e não repete em 2 horas", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await pg.evaluate(() => { const k = "cg-demo-mot-v2", d = JSON.parse(localStorage.getItem(k)); d.prefs.motorista.ativo.ini = Date.now() - 15 * 3600000; localStorage.setItem(k, JSON.stringify(d)); localStorage.removeItem("cg-fimj-pergunta"); });
  await pg.goto(BASE); await w(1500);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1500);
  await pg.clock.fastForward("00:00:10"); await w(800);
  const t = await dlgAberto(pg);
  confere(/Encerrar agora/.test(t) && /Continuar/.test(t), "não perguntou com a jornada de 15 horas: " + t);
  await pg.screenshot({ path: "/tmp/rodada-v344/4-pergunta-longa.png" });
  await clica("#pfSegue"); await w(400);
  confere(await pg.evaluate(() => !!JSON.parse(localStorage.getItem("cg-demo-mot-v2")).prefs.motorista.ativo), "Continuar encerrou a jornada");
  await pg.goto(BASE); await w(1500);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1500);
  await pg.clock.fastForward("00:00:10"); await w(800);
  confere(!(await dlgAberto(pg)), "perguntou de novo antes de 2 horas");
});


// ---------- Ganho de antes de começar, encerrar sozinho e atalho de iniciar ----------
const motSalvo = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-mot-v2") || "{}").prefs?.motorista || {});
const abreIniciar = async (pg, w, clica) => { await clica('#bnav [data-nav="mot"]'); await w(800); await pg.evaluate(() => document.getElementById("motIniciar")?.click()); await w(600); if (await pg.locator("#icForm").count()) { await pg.evaluate(() => { document.querySelector('[data-ic-cat="UberX"]')?.click(); document.getElementById("icOk")?.click(); }); await w(700); } };
await teste("Iniciar: 'Você já ganhou algo hoje?' guarda o de antes sem entrar nas horas e não conta duas vezes", "#motorista", async ({ pg, w, clica, aviso }) => {
  await abreIniciar(pg, w, clica);
  const t = await dlgAberto(pg);
  confere(/Você já ganhou algo hoje\?/.test(t) && /Uber/.test(t) && /99/.test(t) && /Começar/.test(t), "faltou o passo: " + t);
  const antes = (await motSalvo(pg)).turnos?.filter((x) => x.deAntes).length || 0;
  await pg.locator('[data-ca="uber"]').fill("100"); await pg.locator('[data-ca="99"]').fill("20"); await w(200);
  confere(/R\$\s?120,00/.test(await pg.locator("#caTot").innerText()), "não somou o de antes");
  await pg.screenshot({ path: "/tmp/rodada-v345/1-ganhou-algo-hoje.png" });
  await clica("#caComeca"); await w(1200);
  let m = await motSalvo(pg), a = m.turnos.filter((x) => x.deAntes);
  confere(m.ativo && a.length === antes + 1, "não começou a jornada ou não guardou o de antes");
  const novo = a[a.length - 1]; confere(novo.apps.uber === 100 && novo.apps["99"] === 20 && novo.fim === novo.ini, "o turno de antes está errado: " + JSON.stringify(novo));
  confere(/Anotado: R\$\s?120,00/.test(await aviso()), "sem o aviso curto: " + await aviso());
  confere(!(await pg.locator(".fj-hs").count()), "abriu resumo de encerrar");
  // encerra e inicia de novo: o app mostra o que já contou e não pergunta o mesmo dinheiro de novo
  await clica("#motParar"); await w(200); await clica("#motParar"); await w(900); await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await pg.evaluate(() => document.getElementById("motIniciar")?.click()); await w(600);
  if (await pg.locator("#icForm").count()) { await pg.evaluate(() => document.getElementById("icOk")?.click()); await w(700); }
  const t2 = await dlgAberto(pg);
  confere(/já contou/.test(t2) && !/Não ganhei nada/.test(t2), "não mostrou o que o app já contou hoje: " + t2);
  confere((await pg.locator('[data-ca="uber"]').inputValue()).replace(",00", "") === "100", "o campo não veio com o que já foi contado");
  await pg.screenshot({ path: "/tmp/rodada-v345/2-ja-contou-hoje.png" });
  await clica("#caComeca"); await w(1000);
  m = await motSalvo(pg); confere(m.turnos.filter((x) => x.deAntes).length === a.length, "contou o mesmo dinheiro duas vezes");
});
await teste("Iniciar: 'Não ganhei nada' começa sem criar ganho de antes", "#motorista", async ({ pg, w, clica }) => {
  await abreIniciar(pg, w, clica);
  const antes = (await motSalvo(pg)).turnos?.length || 0, antesDe = (await motSalvo(pg)).turnos?.filter((x) => x.deAntes).length || 0;
  if (!(await pg.locator("#caNada").count())) return;   // a demonstração já tem ganho hoje: o botão não aparece
  await clica("#caNada"); await w(900);
  const m = await motSalvo(pg);
  confere(m.ativo && m.turnos.length === antes && m.turnos.filter((x) => x.deAntes).length === antesDe, "criou turno ao tocar em Não ganhei nada");
});
await teste("Iniciar: o que a bolinha leu hoje já vem preenchido (?atalho=iniciar&ganhos=...)", "#motorista", async ({ pg, w }) => {
  await pg.goto(BASE + "?atalho=iniciar&ganhos=" + encodeURIComponent("Uber:223.48;99:27.04")); await w(1800);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(2000);
  if (await pg.locator("#icForm").count()) { await pg.evaluate(() => { document.querySelector('[data-ic-cat="UberX"]')?.click(); document.getElementById("icOk")?.click(); }); await w(700); }
  const t = await dlgAberto(pg);
  confere(/Você já ganhou algo hoje\?/.test(t), "o atalho iniciar não abriu o passo: " + t.slice(0, 120));
  const u = await pg.locator('[data-ca="uber"]').inputValue(), d = await pg.locator('[data-ca="99"]').inputValue();
  confere(/223,48/.test(u) && /27,04/.test(d), `campos sem o valor lido: ${u} / ${d}`);
  confere(!/atalho|ganhos/.test(await pg.evaluate(() => location.search)), "o endereço não foi limpo");
  await pg.screenshot({ path: "/tmp/rodada-v345/3-bolinha-preenchida.png" });
});
await teste("Iniciar (atalho): com jornada rodando só abre a Jornada, sem pergunta", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await pg.goto(BASE + "?atalho=iniciar"); await w(1800);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1800);
  confere(!(await dlgAberto(pg)) && (await motSalvo(pg)).ativo, "perguntou ou mexeu na jornada que já rodava");
});
await teste("Encerrar sozinho (Android, auto=1): encerra no horário, avisa 10 s e Desfazer reabre sem perder a pausa", "#motorista", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await clica("#motCirc"); await w(500);   // pausa
  await pg.clock.fastForward("02:00:00"); await w(300);
  const pausaAntes = (await motSalvo(pg)).ativo;
  confere(pausaAntes?.pausaIni, "a jornada não ficou pausada");
  const agora = await pg.evaluate(() => Date.now()), fimj = agora - 60 * 60000;
  await pg.goto(BASE + `?atalho=fimjornada&fimj=${fimj}&auto=1`); await w(1800);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1500);
  const hora = await pg.evaluate((f) => { const d = new Date(f); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }, fimj);
  confere(/Jornada encerrada/.test(await dlgAberto(pg)), "não mostrou a jornada encerrada: " + await dlgAberto(pg));   // v372: abre o resumo, com o botão de reabrir
  let m = await motSalvo(pg);
  confere(!m.ativo && m.turnos[m.turnos.length - 1].fim === fimj, "não encerrou no horário pedido");
  confere(!/auto|fimj|atalho/.test(await pg.evaluate(() => location.search)), "o endereço não foi limpo");
  await pg.screenshot({ path: "/tmp/rodada-v345/4-encerrada-sozinha.png" });
  const n = m.turnos.length;
  await clica("#fjReabre"); await w(900);
  m = await motSalvo(pg);
  confere(m.ativo && m.ativo.ini === pausaAntes.ini && m.turnos.length === n - 1, "Desfazer não reabriu a jornada");
  confere(m.ativo.pausado === pausaAntes.pausado && m.ativo.pausaIni === pausaAntes.pausaIni, "Desfazer perdeu a pausa");
  await pg.screenshot({ path: "/tmp/rodada-v345/5-reaberta.png" });
});
await teste("Encerrar sozinho: sem auto=1 continua a pergunta, e auto=1 sem jornada não faz nada", "#motorista", async ({ pg, w, clica }) => {
  const r = await reabreComFimj(pg, w, clica, (agora) => agora - 3600000);   // sem auto: pergunta
  confere(/Encerrar às/.test(await dlgAberto(pg)) && (await motSalvo(pg)).ativo, "sem auto=1 devia perguntar");
  await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await clica("#pfSegue").catch(() => {});
  await pg.evaluate(() => { const k = "cg-demo-mot-v2", d = JSON.parse(localStorage.getItem(k)); d.prefs.motorista.ativo = null; localStorage.setItem(k, JSON.stringify(d)); });
  const n = (await motSalvo(pg)).turnos.length;
  await pg.goto(BASE + `?atalho=fimjornada&fimj=${r.agora - 1000}&auto=1`); await w(1800);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1500);
  confere(!(await dlgAberto(pg)) && (await motSalvo(pg)).turnos.length === n, "mexeu em algo sem jornada rodando");
});

// ---------- Rodada v349: Contas em uma tela, com três abas ----------
await teste("Contas fixas: duas abas (Do mês e Do dia a dia), com total, pago e a pagar; marcar como pago com Desfazer", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-mais="f"]'); await w(900);
  confere((await pg.locator("[data-ct-aba]").allInnerTexts()).map((t) => t.replace(/\d+$/, "").trim()).join("|") === "Do mês|Do dia a dia", "as duas abas não aparecem");
  confere(await pg.locator(".fx-sec").count() === 2 && /Entradas fixas/.test(await pg.locator("#pane-f").innerText()), "Do mês perdeu as contas fixas ou as entradas fixas");
  const nums = async () => limpa(await pg.locator("#pane-f .fx-resumo").first().innerText());
  confere(/Total/.test(await nums()) && /Pago/.test(await nums()) && /A pagar/.test(await nums()), "Do mês sem total, pago e falta");
  const t0 = await nums(), falta0 = reaisDe(t0.replace(/^.*A pagar/, ""));
  confere(falta0 > 0, "Do mês sem o que falta pagar: " + t0);
  await clica('#pane-f [data-pago][data-v="1"]'); await w(700);
  const falta1 = reaisDe((await nums()).replace(/^.*A pagar/, ""));
  confere(falta1 < falta0, `Marcar como pago não tirou da falta (${falta0} → ${falta1})`);
  await clica("#toast button"); await w(700);
  confere(reaisDe((await nums()).replace(/^.*A pagar/, "")) === falta0, "o Desfazer não devolveu a conta");
  await clica('[data-ct-aba="dia"]'); await w(600);
  confere(/Lançados em/i.test(await pg.locator("#pane-f").innerText()) && await pg.locator("#pane-f .ct-linha").count() > 0, "Do dia a dia sem a lista de gastos");
  await clica('[data-ct-ed]'); await w(600);
  confere(await pg.locator("dialog[open]").count() === 1, "Editar não abriu");
});
await teste("Corrigir erros: Meses da conta fixa marca e desmarca qualquer mês, com Desfazer", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator('#mais [data-mais="f"]').first().evaluate((e) => e.click()); await w(900);
  await clica("[data-meses]"); await w(600);
  const antes = await pg.evaluate(() => ({ pg: document.querySelectorAll('#dlgBody [data-a="nao"]').length, lis: document.querySelectorAll("#dlgBody .meses-fixa li").length }));
  confere(antes.lis >= 3, "poucos meses na lista da conta: " + antes.lis);
  if (process.env.PRINTS) await pg.screenshot({ path: process.env.PRINTS + "/meses-da-conta.png" });
  await clica('#dlgBody [data-a="paga"]'); await w(700);   // marca um mês passado como pago
  const depois = await pg.evaluate(() => document.querySelectorAll('#dlgBody [data-a="nao"]').length);
  confere(depois === antes.pg + 1, "o mês não ficou pago");
  await clica('#dlgBody [data-a="nao"]'); await w(700);   // e volta para não pago
  confere(await pg.evaluate(() => document.querySelectorAll('#dlgBody [data-a="nao"]').length) === antes.pg, "o mês não voltou para a pagar");
});
await teste("Dois lados: o botão das áreas troca Finanças e Motorista sem perder nada", "#motorista", async ({ pg, w, clica }) => {
  await w(800);
  const vai = async (k) => { await clica("#modoAreas"); await w(700); await clica(`#hub [data-area="${k}"]`); };
  confere(await pg.locator("#modoAreas").isVisible(), "o botão das áreas não está à vista");
  await vai("fin"); await w(800);
  const fin = await pg.evaluate(() => ({ jornada: !!document.querySelector('#bnav [data-nav="mot"]'), modo: document.body.classList.contains("modo-mot"), txt: document.getElementById("app").innerText }));
  confere(!fin.jornada && !fin.modo, "o lado Finanças ainda tem a barra do motorista");
  confere(!/jornada|rodar|corrida|Uber|99\b(?![,.]\d)/i.test(fin.txt.replace(/Modo do app|Motorista/g, "")), "apareceu coisa de motorista no lado Finanças: " + (fin.txt.match(/jornada|rodar|corrida|Uber|99\b(?![,.]\d)/i) || [""])[0]);
  const guardado = await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-mot-v2")).prefs.motorista.turnos.length);
  confere(guardado > 0, "os turnos do motorista sumiram");
  await vai("mot"); await w(800);
  confere(await pg.evaluate(() => !!document.querySelector('#bnav [data-nav="mot"]') && document.body.classList.contains("modo-mot")), "não voltou para o lado Motorista");
});
await teste("Perfil: tocar no círculo do topo e mudar o nome", "#demo", async ({ pg, w, clica, aviso }) => {
  await clica("#modoPerfil"); await w(500);
  confere(await pg.locator("#apNome").count() === 1 && await pg.locator("#pfTroca").count() === 1, "o perfil não tem nome e foto");
  await pg.locator("#apNome").fill("Marcos"); await clica("#apSalva"); await w(700);
  confere(/Marcos/.test(await pg.locator("#app").innerText()), "o nome novo não apareceu no bom-dia");
  confere((await pg.locator("#modoPerfil").innerText()).trim() === "M", "o círculo do topo não mostra a inicial");
});
await teste("Atrasadas: conferir uma por uma, voltar e ver quanto falta", "#demo", async ({ pg }) => {
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => { const k = "cg-demo-v12", d = JSON.parse(localStorage.getItem(k)); for (const [id, dia] of [["t-a1", 5], ["t-a2", 6]]) d.fixos.push({ id, tipo: "Despesa", descricao: `Teste ${dia}`, categoria: "Moradia", dia, valor: dia * 10, desde: "2026-01-01", ate: null, repete: "mensal" }); localStorage.setItem(k, JSON.stringify(d)); });
  await pg.goto(BASE + "#demo"); await pg.evaluate(() => location.reload()).catch(() => {}); await pg.waitForTimeout(2500); await pg.waitForSelector("#resumo [data-outros]", { timeout: 8000 });
  await pg.evaluate(() => document.querySelector("#resumo [data-outros]").click()); await pg.waitForTimeout(500);
  const n0 = await pg.evaluate(() => document.querySelectorAll("#dlg .atras-lista li").length);
  await pg.evaluate(() => document.getElementById("atrConfere").click()); await pg.waitForTimeout(300);
  const le = () => pg.evaluate(() => ({ n: document.querySelector(".cf-n")?.textContent, h: document.querySelector(".cf-at h3")?.textContent, v: document.querySelector(".cf-valor")?.textContent, larga: document.getElementById("dlg").scrollWidth - document.getElementById("dlg").clientWidth }));
  const toca = async (r) => { await pg.evaluate((q) => document.querySelector(q).click(), r); await pg.waitForTimeout(400); };
  const a = await le(); if (a.n !== `1 de ${n0}` || a.larga > 0) throw new Error(JSON.stringify([a, n0]));
  await toca('[data-cfr="pago"]'); if ((await le()).n !== `2 de ${n0}`) throw new Error("não passou para a próxima");
  await toca("#cfVolta"); const b = await le(); if (b.h !== a.h || b.n !== a.n) throw new Error("Voltar não voltou");
  await toca('[data-cfr="pago"]'); for (let i = 1; i < n0; i++) await toca('[data-cfr="devo"]');
  const f = await le(); if (n0 > 1 && f.h !== "Falta pagar") throw new Error(JSON.stringify(f));
  await toca("#cfFim"); await pg.evaluate(() => document.querySelector("[data-outros]")?.click()); await pg.waitForTimeout(400);
  const depois = await pg.evaluate(() => ({ n: document.querySelectorAll("#dlg .atras-lista li").length, v: document.querySelector("#dlg .atras-total b")?.textContent }));
  if (depois.n !== n0 - 1 || (depois.v && depois.v !== f.v)) throw new Error(`a lista não bate: ${JSON.stringify([depois, f, n0])}`);
});

// ---------- Contas em atraso: o aviso do Início e a lista mostram as mesmas contas ----------
await teste("Contas em atraso: aviso e lista iguais, por mês, rolável, com as três ações", "#demo", async ({ pg, w, clica }) => {
  await w(2500);   // deixa a demonstração terminar de gravar antes de mexer nos dados dela
  await pg.evaluate(() => { const k = "cg-demo-v12", d = JSON.parse(localStorage.getItem(k)); d.fixos.push({ id: "t-aluguel", tipo: "Despesa", descricao: "Aluguel teste", categoria: "Moradia", dia: 5, valor: 100, desde: "2026-01-01", ate: null, repete: "mensal" }, { id: "t-agua", tipo: "Despesa", descricao: "Água teste", categoria: "Moradia", dia: 6, valor: 50, desde: "2026-01-01", ate: null, repete: "mensal" }); localStorage.setItem(k, JSON.stringify(d)); });
  await pg.goto(BASE + "#demo"); await pg.evaluate(() => location.reload()).catch(() => {}); await w(2500); await pg.waitForSelector("#resumo [data-outros]", { timeout: 8000 }).catch(async () => { throw new Error("sem aviso de atraso no Início: " + limpa(await pg.locator("body").innerText()).slice(0, 300)); }); await w(500);
  const hero = limpa(await pg.locator("#resumo [data-outros]").first().innerText());
  const tot = dinheiro(hero), n = Number((hero.match(/(\d+) contas?/) || [])[1]);
  await clica("#resumo [data-outros]"); await w(700);
  const lista = await pg.evaluate(() => ({ lis: document.querySelectorAll("#dlgBody .atras-lista li").length, meses: document.querySelectorAll("#dlgBody .atras-mes").length, rola: getComputedStyle(document.getElementById("atrRolagem")).overflowY, pg: document.querySelectorAll("#dlgBody [data-pg]").length, esq: document.querySelectorAll("#dlgBody [data-esq]").length, ed: document.querySelectorAll("#dlgBody [data-ed]").length, txt: document.getElementById("dlgBody").innerText }));
  confere(lista.lis === n, `o aviso diz ${n} contas e a lista mostra ${lista.lis}`);
  confere(limpa(lista.txt).includes(tot), `o total do aviso (${tot}) não aparece na lista`);
  confere(lista.meses >= 2 && lista.rola === "auto", "sem grupos por mês ou sem rolagem");
  confere(lista.pg === n && lista.ed === n && lista.esq >= 1, "faltam Já paguei, Não é mais devida ou Editar em cada conta");
  confere(/dias? de atraso/.test(lista.txt), "sem os dias de atraso");
  if (process.env.PRINTS) await pg.screenshot({ path: process.env.PRINTS + "/atraso-lista.png" });
  await clica("[data-esq]"); await w(600);
  confere(/ficou fora/.test(await pg.evaluate(() => document.getElementById("toast")?.textContent || "")), "Não é mais devida sem aviso");
  await clica("#toast button"); await w(600);   // Desfazer
});
// ---------- v355: tudo o que se cria dá para editar, apagar e desfazer ----------
const PR = (pg, nome) => (process.env.PRINTS ? pg.screenshot({ path: `${process.env.PRINTS}/${nome}.png` }) : Promise.resolve());
const temDesfazer = (pg) => pg.evaluate(() => { const t = document.getElementById("toast"); return !t.hidden && /Desfazer/.test(t.textContent); });
const toques = async (pg, w, sel) => { for (const s of sel) { await pg.locator(s).first().evaluate((e) => e.click()); await w(500); } };
await teste("Desfazer em tudo: apagar pela folha de editar o lançamento tem Desfazer e o lançamento volta", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="l"]'); await w(900);
  const antes = await pg.locator("#pane-l tr[data-id]").count();
  confere(antes > 0, "Extrato sem lançamentos");
  await pg.locator("#pane-l tr[data-id]").first().evaluate((e) => e.click()); await w(700);
  await PR(pg, "lancamento-editar-folha");
  await toques(pg, w, ["#eExcluir", "#eExcluir"]);
  confere(await temDesfazer(pg), "apagar pela folha não ofereceu Desfazer");
  await PR(pg, "lancamento-apagado-desfazer");
  confere((await pg.locator("#pane-l tr[data-id]").count()) === antes - 1, "o lançamento não saiu");
  await clica("#toast button"); await w(800);
  confere((await pg.locator("#pane-l tr[data-id]").count()) === antes, "o Desfazer não trouxe o lançamento de volta");
});
await teste("Desfazer em tudo: apagar um cartão tem Desfazer e o cartão volta com as compras", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator("#mais button", { hasText: "Cartões" }).first().evaluate((e) => e.click()); await w(900);
  const antes = await pg.locator("#pane-c ul.cartoes li[data-kid]").count(), lanc0 = await pg.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /cg-demo|cg-local/.test(k)) || "x") || "{}").lancamentos?.length ?? -1);
  confere(antes > 0, "a demonstração não tem cartão");
  await clica("[data-kapaga]"); await w(600);
  await PR(pg, "cartao-apagar-escolha");
  await clica("#apTudo, #apSo"); await w(900);
  confere(await temDesfazer(pg), "apagar o cartão não ofereceu Desfazer");
  confere((await pg.locator("#pane-c ul.cartoes li[data-kid]").count()) === antes - 1, "o cartão não saiu da lista");
  await PR(pg, "cartao-apagado-desfazer");
  await clica("#toast button"); await w(900);
  confere((await pg.locator("#pane-c ul.cartoes li[data-kid]").count()) === antes, "o Desfazer não trouxe o cartão de volta");
  confere(/\d/.test(await pg.locator("#pane-c .cart-aberta, #pane-c table.cards").first().innerText().catch(() => "1")), "sem faturas depois de voltar");
});
await teste("Desfazer em tudo: o cartão tem Apagar na folha de editar", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator("#mais button", { hasText: "Cartões" }).first().evaluate((e) => e.click()); await w(900);
  await clica("[data-ked]"); await w(600);
  confere(await pg.locator("#eApagaK").count(), "a folha do cartão não tem Apagar");
  await PR(pg, "cartao-editar-folha");
});
const injeta = async (pg, w, fn) => { await w(2500); await pg.evaluate(fn); await pg.goto(BASE + "#demo"); await pg.evaluate(() => location.reload()).catch(() => {}); await w(2500); };
await teste("Desfazer em tudo: fatura em atraso tem Não é mais devida, tira só aquela fatura e Cartões deixa voltar a contar", "#demo", async ({ pg, w, clica }) => {
  await injeta(pg, w, () => { const k = "cg-demo-v12", d = JSON.parse(localStorage.getItem(k)); const f = d.faturas.find((x) => x.vencimento === "2026-10-08"); f.status = "Aberta"; f.valor = 480; f.valor_fixo = true; localStorage.setItem(k, JSON.stringify(d)); });
  confere(/Outubro: 1 conta sem pagar/.test(limpa(await pg.locator("#paraPagarIni [data-outros]").innerText())), "sem a linha de outubro no Início");
  const abreAtraso = async () => { await toques(pg, w, ['#bnav [data-nav="menu"]']); await pg.locator("#mais button", { hasText: "Contas atrasadas" }).first().evaluate((e) => e.click()); await w(700); };
  await abreAtraso();
  const linha = () => pg.evaluate(() => [...document.querySelectorAll("#dlgBody .atras-lista li")].filter((li) => /Fatura/.test(li.textContent) && li.querySelector("[data-esq]")).length);
  confere((await linha()) >= 1, "nenhuma fatura atrasada com o botão Não é mais devida");
  await PR(pg, "atraso-fatura-nao-devida");
  const antes = await pg.locator("#dlgBody .atras-lista li").count();
  await pg.evaluate(() => [...document.querySelectorAll("#dlgBody .atras-lista li")].find((li) => /Fatura/.test(li.textContent)).querySelector("[data-esq]").click()); await w(700);
  confere(await temDesfazer(pg), "sem Desfazer");
  const depois = await pg.evaluate(() => (document.getElementById("dlg").open ? document.querySelectorAll("#dlgBody .atras-lista li").length : 0));
  confere(depois === antes - 1, "a fatura não saiu da lista de atrasos");
  confere(/Cartão roxo|Fatura/.test(await pg.evaluate(() => document.getElementById("toast").textContent)), "o aviso não diz qual fatura saiu");
  await clica("#toast button"); await w(700);
  confere(await pg.locator("#resumo [data-outros]").count() === 1, "o Desfazer não trouxe a fatura de volta aos atrasos");
  // De novo, agora pela tela Cartões: a fatura aparece como fora das contas e volta a contar com um toque.
  await abreAtraso();
  await pg.evaluate(() => [...document.querySelectorAll("#dlgBody .atras-lista li")].find((li) => /Fatura/.test(li.textContent)).querySelector("[data-esq]").click()); await w(600);
  await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await toques(pg, w, ['#bnav [data-nav="menu"]']);
  await pg.locator("#mais button", { hasText: "Cartões" }).first().evaluate((e) => e.click()); await w(900);
  await pg.evaluate(() => { const b = [...document.querySelectorAll("#pane-c [data-mes]")]; });
  const volta = await pg.locator("#pane-c [data-fvolta]").count();
  confere(volta >= 1, "Cartões não mostra a fatura que ficou fora das contas");
  await PR(pg, "cartoes-fatura-fora");
  await clica("#pane-c [data-fvolta]"); await w(700);
  confere((await pg.locator("#pane-c [data-fvolta]").count()) === 0, "a fatura não voltou a contar");
});
await teste("Desfazer em tudo: a conta fixa no cartão que ficou fora do mês sai da fatura, e a fatura tem Fora do mês, Não é mais devida e Salvar", "#demo", async ({ pg, w, clica }) => {
  await toques(pg, w, ['#bnav [data-nav="menu"]']);
  await pg.locator("#mais button", { hasText: "Cartões" }).first().evaluate((e) => e.click()); await w(900);
  await pg.evaluate(() => { const l = [...document.querySelectorAll("#pane-c [data-fat]")]; l[0].click(); }); await w(700);
  const abrirFatura = async () => { await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close())); await w(300); await pg.evaluate(() => { const l = [...document.querySelectorAll("#pane-c [data-fat]")]; l.find((b) => true).click(); }); await w(600); };
  const temFixo = await pg.locator("#dlgBody [data-xfora]").count();
  confere(temFixo >= 1, "a fatura da demonstração devia ter a conta fixa Celular com o botão Fora do mês");
  confere(await pg.locator("#eFora").count() === 1, "a fatura não tem Não é mais devida");
  const total = async () => limpa(await pg.locator("#dlgBody li.tot b").first().innerText());
  const t0 = await total();
  await PR(pg, "fatura-com-fixo-fora-do-mes");
  await clica("#dlgBody [data-xfora]"); await w(800);
  confere(await temDesfazer(pg), "sem Desfazer");
  await abrirFatura().catch(() => {});
  const t1 = await pg.locator("#dlgBody li.tot b").count() ? await total() : "R$ 0,00";
  confere(t1 !== t0, `a conta fixa fora do mês continua somando na fatura (${t0} = ${t1})`);
  await clica("#toast button"); await w(800);
  await abrirFatura();
  confere((await total()) === t0, "o Desfazer não devolveu a conta fixa à fatura");
});
await teste("Desfazer em tudo: desafio se edita, a semana marcada se desmarca e o desafio apagado volta", "#demo", async ({ pg, w, clica }) => {
  await pg.keyboard.press("/"); await w(600);
  await pg.locator("#bgQ").fill("cofrinho"); await w(400);
  await pg.evaluate(() => document.querySelector('[data-go="desafio"]').click()); await w(900);
  if (await pg.locator("#dnForm").count()) { await pg.locator("#dnNome").fill("Viagem"); await pg.evaluate(() => document.querySelector("#dnForm button[type=submit]").click()); await w(800); }
  confere(await pg.locator("[data-edita]").count() === 1, "o desafio não tem Editar");
  await PR(pg, "desafio-lista");
  await clica("[data-prox]"); await w(900);
  confere(await temDesfazer(pg), "marcar a semana não ofereceu Desfazer");
  confere(await pg.locator(".d-sem .feita").count() === 1, "a semana não ficou marcada");
  await clica("#toast button"); await w(900);
  confere(await pg.locator(".d-sem .feita").count() === 0, "o Desfazer não tirou a marca da semana");
  await clica("[data-prox]"); await w(700);
  await clica(".d-sem .feita"); await w(700);   // tocar na semana marcada tira a marca
  confere(await pg.locator(".d-sem .feita").count() === 0, "tocar na semana marcada não tirou a marca");
  confere(await temDesfazer(pg), "desmarcar não ofereceu Desfazer");
  await clica("[data-edita]"); await w(500);
  await pg.locator("#deNome").fill("Viagem de fim de ano"); await PR(pg, "desafio-editar");
  await pg.evaluate(() => document.querySelector("#deForm button[type=submit]").click()); await w(700);
  confere(/Viagem de fim de ano/.test(await pg.locator("#dlgBody").innerText()), "o nome novo não apareceu");
  await clica("[data-apaga]"); await w(500); await clica("#dSim"); await w(800);
  confere(await temDesfazer(pg), "apagar o desafio não ofereceu Desfazer");
  await clica("#toast button"); await w(800);
  confere(/Viagem de fim de ano/.test(await pg.locator("#dlgBody").innerText()), "o desafio não voltou");
});
await teste("Desfazer em tudo: a conta fixa tem Encerrar na folha de editar, com Desfazer", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-mais="f"]'); await w(900);
  const antes = await pg.locator("#pane-f [data-fed]").count();
  await clica("#pane-f [data-fed]"); await w(600);
  confere(await pg.locator("#eEncerra").count() === 1, "a folha da conta fixa não tem Encerrar");
  await PR(pg, "fixa-editar-folha");
  await toques(pg, w, ["#eEncerra", "#eEncerra"]);
  confere(await temDesfazer(pg), "encerrar não ofereceu Desfazer");
  await clica("#toast button"); await w(800);
  confere((await pg.locator("#pane-f [data-fed]").count()) === antes, "o Desfazer não devolveu a conta fixa");
});
await teste("Desfazer em tudo: apagar vários lançamentos de uma vez tem Desfazer", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="l"]'); await w(900);
  await clica("#fSelecionar"); await w(500);
  const antes = await pg.locator("#pane-l tr[data-id]").count();
  await pg.evaluate(() => document.querySelectorAll("#pane-l tr[data-id]").forEach((tr, i) => { if (i < 2) tr.click(); })); await w(500);
  await clica("#selDel"); await w(500);
  await clica("#selApagaOk"); await w(1000);
  confere(await temDesfazer(pg), "apagar vários não ofereceu Desfazer");
  confere((await pg.locator("#pane-l tr[data-id]").count()) === antes - 2, "os dois lançamentos não saíram");
  await clica("#toast button"); await w(900);
  confere((await pg.locator("#pane-l tr[data-id]").count()) === antes, "o Desfazer não trouxe os lançamentos de volta");
});
await teste("v426 lista apagada: não sobra Desfazer antigo nem barra, e o Desfazer devolve o que estava no carrinho", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator('#mais [data-mais="irComida"]').first().evaluate((e) => e.click()); await w(700); await pg.locator('#hub [data-ar="mercado"]').first().evaluate((e) => e.click()); await w(800);
  for (const x of ["Arroz", "Feijão"]) { await pg.locator("#mlNome").fill(x); await pg.keyboard.press("Enter"); await w(500); }
  await pg.locator("[data-pega]").first().evaluate((e) => e.click()); await w(500);
  const pegos = () => pg.locator('[data-pega][aria-pressed="true"]').count();
  confere((await pegos()) === 1, "o item não foi para o carrinho");
  await clica("#mlLimpa"); await w(300); await clica("#mlLimpa"); await w(600);
  confere(!(await pg.locator("#mlUndo").count()) && !(await pg.locator(".ml-barra").count()), "a lista vazia ainda mostra o Desfazer antigo ou a barra");
  await clica("#toast .toast-acao"); await w(600);
  confere((await pegos()) === 1, "o Desfazer perdeu o item do carrinho");
});
await teste("Desfazer em tudo: tirar um item da lista de mercado e limpar a lista têm Desfazer", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator('#mais [data-mais="irComida"]').first().evaluate((e) => e.click()); await w(700); await pg.locator('#hub [data-ar="mercado"]').first().evaluate((e) => e.click()); await w(800);
  await pg.locator("#mlNome").fill("Arroz"); await pg.keyboard.press("Enter"); await w(500);
  await pg.locator("#mlNome").fill("Feijão"); await pg.keyboard.press("Enter"); await w(500);
  const n = () => pg.locator(".ml-item").count();
  const antes = await n(); confere(antes >= 2, "não adicionou os itens");
  await clica("[data-mdet]"); await w(300);   // v383: o "Tirar da lista" mora nos detalhes do item (toque no preço)
  await clica("[data-x]"); await w(500);
  confere(await temDesfazer(pg) && (await n()) === antes - 1, "tirar o item não ofereceu Desfazer");
  await clica("#toast button"); await w(600);
  confere((await n()) === antes, "o Desfazer não trouxe o item de volta");
  await PR(pg, "mercado-lista");
  await pg.evaluate(() => { const d = document.querySelector(".ml-opc"); if (d) d.open = true; });
  await clica("#mlLimpa"); await w(400); await clica("#mlLimpa"); await w(600);
  confere((await n()) === 0 && await temDesfazer(pg), "limpar a lista não ofereceu Desfazer");
  await clica("#toast button"); await w(600);
  confere((await n()) === antes, "o Desfazer não trouxe a lista de volta");
});
await teste("Desfazer em tudo (motorista): apagar o turno em Ganhos tem Desfazer e o turno volta com o mesmo ganho", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(900);
  const toca = (re) => pg.evaluate((r) => { const b = [...document.querySelectorAll("button")].find((x) => new RegExp(r).test(x.textContent) && x.offsetParent !== null); if (b) b.click(); return Boolean(b); }, re.source);
  confere(await toca(/^Ganhos$/), "sem a aba Ganhos"); await w(700);
  confere(await toca(/Ver o detalhe/), "sem Ver o detalhe"); await w(800);
  const antes = await pg.locator("[data-mdel]").count(), ganho0 = await pg.evaluate(() => document.querySelector("#motRoot, #pane-mot, body").innerText.match(/R\$ ?[\d.]+,\d{2}/)?.[0]);
  confere(antes >= 1, "nenhum turno para apagar");
  await toques(pg, w, ["[data-mdel]", "[data-mdel]"]);
  confere(await temDesfazer(pg), "apagar o turno não ofereceu Desfazer");
  confere((await pg.locator("[data-mdel]").count()) === antes - 1, "o turno não saiu");
  await PR(pg, "turno-apagado-desfazer");
  await clica("#toast button"); await w(900);
  confere((await pg.locator("[data-mdel]").count()) === antes, "o Desfazer não devolveu o turno");
});
await teste("Desfazer em tudo (motorista): a peça do carro volta como estava e parar de acompanhar tem Desfazer", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800); await clica('[data-mot-aba="carro"]'); await w(800);
  await clica("#mabOdo"); await w(500); await pg.locator("#odoAg").fill("84120"); await clica("#odoAgForm button[type=submit]"); await w(700);
  const peca = async () => limpa(await pg.locator('[data-peca="pastilhas"]').innerText());
  const antes = await peca();
  await clica('[data-peca="pastilhas"]'); await w(500); await clica("#pecaHoje"); await w(800);
  const depois = await peca(); confere(depois !== antes, "a peça não mudou");
  confere(await temDesfazer(pg), "registrar o serviço não ofereceu Desfazer");
  await clica("#toast button"); await w(700);
  confere((await peca()) === antes, "o Desfazer não devolveu a peça como estava");
  await clica('[data-peca="pastilhas"]'); await w(500); await clica("#pecaHoje"); await w(700);
  await clica('[data-peca="pastilhas"]'); await w(500); await PR(pg, "peca-folha");
  await clica("#pecaTira"); await w(700);
  confere(await temDesfazer(pg), "parar de acompanhar não ofereceu Desfazer");
  await clica("#toast button"); await w(700);
  confere(!/Anote a última troca/.test(await pg.locator("body").innerText()) || (await peca()) === depois, "o Desfazer não trouxe a peça de volta");
});
await teste("Desfazer em tudo (motorista): salvar as metas tem Desfazer", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await clica('[data-mot-aba="resumo"]'); await w(800);
  await clica("[data-ir-metas]"); await w(800);
  confere(await pg.locator("#mmForm").count() === 1, "não abriu a tela de metas");
  await pg.locator("#mmDia").fill("333"); await pg.evaluate(() => document.querySelector("#mmForm button[type=submit]").click()); await w(800);
  confere(await temDesfazer(pg), "salvar as metas não ofereceu Desfazer");
  await clica("#toast button"); await w(600);
});
await teste("Acessibilidade sem problema grave: folhas de editar da v355 (fatura, conta fixa, cartão, desafio)", "#demo", async ({ pg, w, clica, fecha }) => {
  await pg.addScriptTag({ content: AXE });
  const graves = async (onde) => { const r = await pg.evaluate(async () => (await axe.run(document.getElementById("dlg"), { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id}: ${v.help}`)); confere(!r.length, `${onde}: ${r.join("; ")}`); };
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator("#mais button", { hasText: "Cartões" }).first().evaluate((e) => e.click()); await w(900);
  await clica("[data-fat]"); await w(600); await graves("fatura"); await fecha(); await w(300);
  await clica("[data-ked]"); await w(500); await graves("cartão"); await fecha(); await w(300);
  await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-mais="f"]'); await w(900);
  await clica("#pane-f [data-fed]"); await w(500); await graves("conta fixa"); await fecha(); await w(300);
  await pg.keyboard.press("/"); await w(500); await pg.locator("#bgQ").fill("cofrinho"); await w(300);
  await pg.evaluate(() => document.querySelector('[data-go="desafio"]').click()); await w(800);
  if (await pg.locator("#dnForm").count()) { await pg.evaluate(() => document.querySelector("#dnForm button[type=submit]").click()); await w(800); }
  await clica("[data-edita]"); await w(500); await graves("desafio");
});
// ---------- Acessibilidade das telas principais ----------
for (const [nome, hash, aba] of [["Início", "#demo", "inicio"], ["Extrato", "#demo", "l"], ["Planejar", "#demo", "m"], ["Mais", "#demo", "menu"], ["Jornada", "#motorista", "mot"]]) {
  await teste(`Acessibilidade sem problema grave: ${nome}`, hash, async ({ pg, w, clica }) => {
    await clica(`#bnav [data-nav="${aba}"]`).catch(() => {}); await w(900);
    await pg.addScriptTag({ content: AXE });
    const graves = await pg.evaluate(async () => (await axe.run(document, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id} (${v.nodes[0].target}): ${v.nodes[0].html.slice(0, 160)}`));
    confere(!graves.length, graves.join("; "));
  });
}

// ---------- v363: o que o teste do motorista (v362) achou ----------
const hojeIni = (pg, dia) => pg.evaluate((d) => new Date(d + "T00:00:00").getTime(), dia);
const apps363 = async (pg, app, dia = "2026-11-14") => { const m = await motSalvo(pg), i = await hojeIni(pg, dia); return Math.round((m.turnos || []).filter((t) => t.ini >= i).reduce((s, t) => s + (Number(t.apps?.[app]) || 0), 0) * 100) / 100; };
const encerra363 = async (pg, w, clica) => { await clica("#motParar"); await w(200); await clica("#motParar"); await w(900); };
const ganhoAgora363 = async (pg, w, clica, v, km = "") => {
  await clica('[data-mot-sub="ganho"]'); await w(600);
  await pg.locator('#motGanho [data-ag="uber"]').fill(v); if (km) await pg.locator("#agKm").fill(km);
  await clica("#motGanho button[type=submit]"); await w(700);
};
await teste("v363 itens 1 e 2: o campo diz que é o total do app, mostra antes e agora, e a segunda jornada do dia não dobra", "#motorista", async ({ pg, w, clica, aviso }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await clica('[data-mot-sub="ganho"]'); await w(600);
  confere(/Total que o Uber mostra hoje/.test(limpa(await pg.locator("#motGanho").innerText())), "o campo não diz que é o total do app: " + limpa(await pg.locator("#motGanho").innerText()).slice(0, 200));
  await pg.locator('#motGanho [data-ag="uber"]').fill("12"); await clica("#motGanho button[type=submit]"); await w(700);
  await clica('[data-mot-sub="ganho"]'); await w(600);
  await pg.locator('#motGanho [data-ag="uber"]').fill("21,50"); await w(200);
  { const t = limpa(await pg.locator("#agTot").innerText()); confere(/antes R\$ ?12,00 → agora R\$ ?21,50/.test(t), "faltou 'antes R$ 12,00 → agora R$ 21,50': " + t); }
  await clica("#motGanho button[type=submit]"); await w(700);
  await encerra363(pg, w, clica); await clica('.fj-lanca'); await w(900);
  confere((await apps363(pg, "uber")) === 21.5, "a primeira jornada devia guardar R$ 21,50: " + (await apps363(pg, "uber")));
  // segunda jornada no mesmo dia: o app mostra R$ 40 de total do dia; só R$ 18,50 são desta jornada
  await clica('#bnav [data-nav="mot"]'); await w(800); await inicia(pg, w);
  await clica('[data-mot-sub="ganho"]'); await w(600);
  { const t = limpa(await pg.locator("#motGanho").innerText()); confere(/Já salvo hoje: R\$ ?21,50/.test(t), "faltou 'Já salvo hoje: R$ 21,50': " + t.slice(0, 300)); }
  await pg.locator('#motGanho [data-ag="uber"]').fill("40"); await w(200);
  { const t = limpa(await pg.locator("#agTot").innerText()); confere(/18,50/.test(t), "não descobriu o que foi desta jornada (R$ 18,50): " + t); }
  await clica("#motGanho button[type=submit]"); await w(700);
  await encerra363(pg, w, clica); await clica('.fj-lanca'); await w(900);
  confere((await apps363(pg, "uber")) === 40, "o dia devia ficar com R$ 40,00 no Uber (e não R$ 61,50): " + (await apps363(pg, "uber")));
  // total do dia menor do que já está salvo: não salva e explica
  await clica('#bnav [data-nav="mot"]'); await w(800); await inicia(pg, w);
  await clica('[data-mot-sub="ganho"]'); await w(600);
  await pg.locator('#motGanho [data-ag="uber"]').fill("30"); await clica("#motGanho button[type=submit]"); await w(600);
  confere(/R\$ ?40,00/.test(limpa(await aviso())) && await pg.locator("#motGanho").count(), "devia avisar que o total do dia não pode ser menor que R$ 40,00 e ficar na tela: " + await aviso());
});
await teste("v363 item 2: ao encerrar a segunda jornada, o formulário pede o total do dia e calcula só a diferença", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await encerra363(pg, w, clica); await clica("#fjLanca"); await w(800);
  await pg.locator("[data-app]").first().fill("220"); await clica("#meForm button[type=submit]"); await w(900);
  await clica('#bnav [data-nav="mot"]'); await w(800); await inicia(pg, w);
  await encerra363(pg, w, clica); await clica("#fjLanca"); await w(800);
  { const t = limpa(await pg.locator("#motRoot").innerText()); confere(/Já salvo hoje: R\$ ?220,00/.test(t) && /total do dia/i.test(t), "faltou 'Já salvo hoje: R$ 220,00' e o pedido do total do dia: " + t.slice(0, 300)); }
  await pg.locator('[data-app="uber"]').fill("270"); await w(200);
  { const t = limpa(await pg.locator("#meTot").innerText()); confere(/50,00/.test(t), "devia dizer que R$ 50,00 são desta jornada: " + t); }
  await clica("#meForm button[type=submit]"); await w(900);
  confere((await apps363(pg, "uber")) === 270, "o dia devia ficar com R$ 270,00 no Uber (e não R$ 490,00): " + (await apps363(pg, "uber")));
});
await teste("v363 item 3: o km digitado durante a jornada fica no turno ao encerrar", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await ganhoAgora363(pg, w, clica, "90", "62");
  await encerra363(pg, w, clica);
  const m = await motSalvo(pg), t = m.turnos[m.turnos.length - 1];
  confere(t.km === 62, "o turno devia guardar 62 km: " + t.km);
});
await teste("v363 item 6: com a jornada rodando e ganho lançado, o Início não diz que você não rodou", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await pg.clock.fastForward("01:00:00"); await w(300);
  await ganhoAgora363(pg, w, clica, "125");
  await clica('#bnav [data-nav="inicio"]'); await w(900);
  const t = limpa(await pg.locator("#view-inicio, main, body").first().innerText());
  confere(!/ainda não rodou/.test(t), "o Início diz 'Hoje você ainda não rodou' com jornada rodando e R$ 125,00 lançados");
  confere(/Hoje: R\$ ?125,00/.test(t), "o Início devia mostrar 'Hoje: R$ 125,00': " + (t.match(/Meta de hoje.{0,200}/) || [t.slice(0, 200)])[0]);
});
await teste("v363 item 8: esqueci de encerrar: o botão Encerrar às HH:MM está no aviso e no formulário de encerrar, com um toque", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await pg.clock.fastForward("01:00:00"); await w(300);
  await ganhoAgora363(pg, w, clica, "60");
  await pg.clock.fastForward("04:00:00"); await w(1500);
  const faixa = limpa(await pg.locator("#faixaJornada").innerText().catch(() => ""));
  confere(/Faz 4h00 que você não lança/.test(faixa) && /Encerrar às 11:00/.test(faixa), "o aviso devia ter 'Encerrar às 11:00': " + faixa);
  confere(!(await pg.evaluate(() => document.getElementById("dlg").open)), "o aviso de 3 horas ainda cobre a tela toda (abriu quadro)");
  const alt = await pg.locator("#faixaJornada").evaluate((e) => e.getBoundingClientRect().height); confere(alt < 140, "a faixa está grande demais: " + alt);
  // pelo botão Encerrar a jornada da faixa: o formulário comprido também pergunta a hora com um toque
  await clica("#fxEncerra"); await w(800);
  confere(await pg.locator("#mtFimProv").count(), "o formulário de encerrar não perguntou 'Encerrar às 11:00'");
  await clica("#mtFimProv"); await w(900);
  const m = await motSalvo(pg), t = m.turnos[m.turnos.length - 1], hm = await pg.evaluate((f) => new Date(f).getHours() + ":" + String(new Date(f).getMinutes()).padStart(2, "0"), t.fim);
  confere(hm === "11:00" && !m.ativo, "devia encerrar às 11:00: " + hm);
});
await teste("v363 item 4: o botão Lançar do motorista começa pelo ganho, e nas Finanças pelo gasto", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mais"]'); await w(800);
  const g = await pg.locator("#fJornada").boundingBox(), v = await pg.locator("#fValor").boundingBox();
  confere(g && v && g.y < v.y, "o caminho do ganho devia vir antes do valor do gasto");
  confere(/ganho/i.test(await pg.locator("#fJornada").innerText()), "o primeiro botão não fala de ganho: " + await pg.locator("#fJornada").innerText());
  confere(!(await pg.evaluate(() => document.activeElement?.id === "fValor")), "o teclado do gasto abriu primeiro");
  await clica("#fJornada"); await w(900);
  confere(/Lançar o dia|Quanto fiz até agora/.test(await pg.locator("#listaTitulo").innerText()) && await pg.locator("#mdForm:visible, #motGanho:visible").count(), "o botão de ganho não abriu a tela de ganho");
});
await teste("v363 item 4: nas Finanças o Lançar abre pelo gasto, sem o caminho do ganho do motorista", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mais"]'); await w(800);
  confere(await pg.locator("#fValor").isVisible() && !(await pg.locator("#fJornada").isVisible()), "nas Finanças o primeiro caminho devia ser o gasto");
  confere((await pg.locator('#tipoSeg button').first().getAttribute("data-t")) === "Despesa", "o primeiro botão devia ser Gasto");
});
await teste("v363 item 5: Por hora tem sempre o nome do critério e o bruto não muda ao abastecer", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await pg.clock.fastForward("02:00:00"); await w(300);
  await ganhoAgora363(pg, w, clica, "220");
  const tile = async () => limpa(await pg.locator(".jn-nums").first().innerText());
  const antes = await tile();
  confere(/Por hora \(bruto\)/.test(antes), "o número Por hora não diz que é bruto: " + antes);
  const bruto = (t) => Number((t.match(/R\$ ?([\d.]+,\d\d) Por hora/) || [])[1]?.replace(".", "").replace(",", "."));
  await clica('[data-mot-gasto="Combustível"]'); await w(600); await pg.locator("#tqValor").fill("85"); await clica("#tqForm button[type=submit]"); await w(900); await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await clica('#bnav [data-nav="mot"]'); await w(800);
  const depois = await tile();
  confere(Math.abs(bruto(antes) - bruto(depois)) < 0.2, `o por hora mudou ao abastecer: ${bruto(antes)} -> ${bruto(depois)}`);
  await pg.evaluate(() => { const d = document.querySelector(".jn-mais"); if (d) d.open = true; }); await w(1200);
  confere(/Por hora \(depois do combustível\)/.test(limpa(await pg.locator("#motVivo").innerText())), "o livre de combustível não tem nome próprio");
  await encerra363(pg, w, clica); await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await clica('#bnav [data-nav="mot"]'); await w(900);
  const fim = limpa(await pg.locator(".jn-nums").first().innerText());
  confere(/Por hora \(bruto\)/.test(fim) || !/Por hora/.test(fim), "parada: o Por hora sem o nome do critério: " + fim);
});
await teste("v363 item 7: jornada que passa da meia-noite mostra a frase dos dois dias (corte por app)", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  await pg.clock.fastForward("05:00:00"); await w(300);
  await encerra363(pg, w, clica); await clica("#fjLanca"); await w(800);
  await pg.locator('[data-app="uber"]').fill("130"); await pg.locator('[data-app="99"]').fill("90"); await w(300);
  confere(/Parte desta jornada é do dia 14 e parte do 15/.test(limpa(await pg.locator("#meForm").innerText())), "faltou a frase dos dois dias no formulário: " + limpa(await pg.locator("#meTot").innerText()));
  await clica("#meForm button[type=submit]"); await w(900);
  const lista = limpa(await pg.locator("#pane-mot").innerText());
  confere(/R\$ ?130,00 · Uber de ontem \(feito até as 03:00 de hoje\)/.test(lista), "a lista de ganhos do dia não traz a frase 'R$ 130,00 · Uber de ontem (feito até as 03:00 de hoje)': " + lista.slice(0, 300));   // v373: uma frase só (antes aceitava duas, e a troca de uma pela outra passava)   // v372: com ganho em dia diferente do relógio, a frase por app (R$ 130 · Uber de ontem...) vale no lugar
}, "2026-11-14T22:00:00");
await teste("v363 menores: Salvar o dia só soma dinheiro sem pedir horas e 'Só na primeira vez' não volta", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await pg.evaluate(() => document.getElementById("motIniciar")?.click()); await w(600);
  confere(await pg.locator("#caForm [data-ic-cat]").count(), "a primeira jornada devia perguntar categoria e km");
  await pg.evaluate(() => { document.querySelector('[data-ic-cat="UberX"]')?.click(); document.getElementById("icOk")?.click(); }); await w(900);
  if (await pg.locator("#caForm").count()) await pg.evaluate(() => document.getElementById("caNada")?.click()); await w(700);
  await pg.clock.fastForward("02:00:00"); await w(300);
  await encerra363(pg, w, clica); await clica("#fjLanca"); await w(800);
  await pg.locator("[data-app]").first().fill("100"); await clica("#meForm button[type=submit]"); await w(900);
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await pg.evaluate(() => document.getElementById("motIniciar")?.click()); await w(700);
  confere(!(await pg.locator("[data-ic-cat]").count()), "'Só na primeira vez' voltou na segunda jornada");
  await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close())); await w(300);
  await clica('[data-mot-sub="ganho"]').catch(() => {});
});

await teste("v363 item 10: Compartilhar a semana em 2 toques (aba Ganhos e o botão), com o que você fez em destaque", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800); await clica('[data-mot-aba="resumo"]'); await w(700);
  confere(await pg.locator("#motSemanaShare").count(), "a aba Ganhos não tem o botão Compartilhar a semana");
  await clica("#motSemanaShare"); await w(700);
  confere(/Meu resultado/.test(await dlgAberto(pg)) && await pg.locator("#motImg").count(), "o botão não abriu a imagem para compartilhar");
});


// ---------- v366: Mercado com preço e comparação ----------
const abreMercado = async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  await pg.locator('#mais [data-mais="irComida"]').first().evaluate((e) => e.click()); await w(700); await pg.locator('#hub [data-ar="mercado"]').first().evaluate((e) => e.click()); await w(800);
};
const brlTxt = (t) => limpa(t);
const fillAdd = async (pg, w, nome, preco) => { await pg.locator("#mlNome").fill(nome); if (preco !== undefined) await pg.evaluate((v) => { document.getElementById("mlPreco").value = v; }, String(preco)); await pg.keyboard.press("Enter"); await w(500); };   // v383: o preço do campo de cima não aparece mais (o preço é posto nos detalhes do item); a câmera ainda o preenche
/** v383: põe o preço no campo escondido de cima (a câmera é quem o preenche). */
const setaPreco = (pg, v) => pg.evaluate((x) => { document.getElementById("mlPreco").value = x; }, String(v));
/** v383: o campo de preço de um item (abre os detalhes dele se ainda estiverem fechados). */
const precoLoc = async (pg, w, nome) => { const li = pg.locator(".ml-item", { hasText: nome }).first(); if (!(await li.locator("[data-preco]").count())) await detalhes(pg, w, nome); return pg.locator(".ml-item", { hasText: nome }).first().locator("[data-preco]"); };
/** v383: abre os detalhes do item (preço, medida, nome, tirar). */
const detalhes = async (pg, w, nome) => { await pg.locator(".ml-item", { hasText: nome }).first().locator("[data-mdet]").evaluate((e) => e.click()); await w(250); };
const itemPorNome = (pg, nome) => pg.locator(".ml-item", { hasText: nome }).first();
/** Toque de verdade (um só) no centro do elemento. */
const tocaUmaVez = async (pg, loc) => { await loc.evaluate((e) => e.scrollIntoView({ block: "center" })); const b = await loc.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
await teste("Mercado com preço: escolher mercado, preço, sugestão, recalcular, comparar, finalizar e desfazer", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
 
  confere(/Em qual mercado/.test(await pg.locator(".mk-bar").innerText()), "a lista não pergunta o mercado");
  confere(/Sua lista está vazia/.test(limpa(await pg.locator("#mlRoot").innerText())) && await pg.locator("[data-sug]").count() >= 6, "o estado vazio não tem a frase e as sugestões");
  await PR(pg, "01-lista-vazia");
  // mercado A
  await clica("#mkNovo"); await w(300);
  confere(await pg.evaluate(() => document.activeElement?.id) === "mkNome", "o campo do mercado novo não ficou com o foco");
  await PR(pg, "02-novo-mercado");
  await pg.keyboard.type("Mercado A"); await pg.keyboard.press("Enter"); await w(500);
  confere(await pg.locator('.mk-chip[aria-pressed="true"]').innerText() === "Mercado A", "o Mercado A não ficou escolhido");
  await fillAdd(pg, w, "Carne", "40"); await fillAdd(pg, w, "Leite", "5"); await fillAdd(pg, w, "Arroz");
  confere(limpa(await pg.locator("#mlTotalCar").innerText()) === "R$ 45,00", "total do carrinho esperado R$ 45,00: " + await pg.locator("#mlTotalCar").innerText());
  confere(/Arroz[\s\S]*(estimad|médi|cerca de)/.test(limpa(await itemPorNome(pg, "Arroz").innerText())), "o arroz sem preço devia avisar que é estimado: " + limpa(await itemPorNome(pg, "Arroz").innerText()));
  await clica('[data-pega]:not([aria-pressed="true"])'); await w(300);   // Arroz vai para o carrinho, sem preço
  confere(/1 item sem preço, fora do total/.test(limpa(await pg.locator(".mk-resumo").innerText())), "o aviso de item sem preço não apareceu");
  await PR(pg, "03-carrinho-mercado-a");
  // finalizar: o preço do arroz é digitado na confirmação
  await clica("#mlOk"); await w(500);
  confere(/Confirmar a compra/.test(await dlgAberto(pg)), "Finalizar não abriu a confirmação");
  await pg.locator('[data-cpreco]').nth(2).fill("20"); await w(200);
  confere(limpa(await pg.locator("#mcTotal").innerText()) === "R$ 65,00", "total real esperado R$ 65,00: " + await pg.locator("#mcTotal").innerText());
  await PR(pg, "04-confirmar-compra");
  await clica("#mcOk"); await w(1200);
  confere(/65,00/.test(await pg.locator("#fValor").inputValue()) && /Mercado A/.test(await pg.locator("#fDesc").inputValue()), "o Lançar não veio com R$ 65,00 e o mercado");
  await clica("#fOk"); await w(1200);
  const av = await t.aviso();
  confere(/Desfazer/.test(await pg.locator("#toast").innerText()) && /saíram da lista/.test(av), "o lançamento não ofereceu Desfazer com a lista: " + av);
  await PR(pg, "05-compra-lancada");
  // Desfazer completo: gasto e lista voltam
  await clica("#toast button"); await w(1200);
  const n1 = await pg.evaluate(() => JSON.parse(localStorage.getItem([...Object.keys(localStorage)].find((k) => /prefs/i.test(k)) || "x") || "{}")?.listaMercado?.itens?.length ?? -1);
  await abreMercado(t);
  confere((await pg.locator(".ml-item").count()) === 3, "o Desfazer não trouxe os 3 itens de volta: " + (await pg.locator(".ml-item").count()));
  confere(limpa(await pg.locator("#mlTotalCar").innerText()) === "R$ 45,00", "depois do Desfazer o total do carrinho devia ser R$ 45,00 (arroz sem preço de novo)");
  // o histórico também voltou: o preço do arroz, digitado só na confirmação, não ficou guardado (então o Mercado A ainda não tem o preço de todos os itens)
  await clica("#mlComparar"); await w(500);
  const cmp0 = limpa(await pg.locator("#mcRoot").innerText());
  confere(/sei 2 de 3 itens/.test(cmp0) && /Falta anotar os de mais um mercado/.test(cmp0), "o Desfazer não desfez o histórico de preços: " + cmp0.slice(0, 200));
  await clica("#mcVolta"); await w(400);
  // de novo, para valer
  await clica("#mlOk"); await w(500); await pg.locator('[data-cpreco]').nth(2).fill("20"); await clica("#mcOk"); await w(1200); await clica("#fOk"); await w(1200);
  await abreMercado(t);
  confere((await pg.locator(".ml-item").count()) === 0, "a lista devia estar vazia depois da compra");
  // sugestão: digitar "carn" mostra o que foi pago, e põe no carrinho com o preço
 
  await pg.locator("#mlNome").fill("carn"); await w(300);
  const sug = limpa(await pg.locator("#mlAuto").innerText());
  confere(/Carne/.test(sug) && /entra com R\$ 40,00 \(último pago no Mercado A\)/.test(sug), "a sugestão não mostra qual preço entra: " + sug);
  confere(await pg.evaluate(() => document.activeElement?.id) === "mlNome", "a sugestão tirou o foco do campo");
  await PR(pg, "06-sugestao");
  await clica("[data-auto]"); await w(500);
  confere(await pg.locator(".ml-item.pego").count() === 0 && /Carne/.test(await pg.locator(".ml-item").first().innerText()), "v383: a sugestão devia pôr a carne na lista, sem ir sozinha ao carrinho");
  await clica('.ml-item:has-text("Carne") [data-pega]'); await w(300);
  confere(/Carne/.test(await pg.locator(".ml-item.pego").innerText()) && limpa(await pg.locator("#mlTotalCar").innerText()) === "R$ 40,00", "a carne não entrou no carrinho com R$ 40,00");
  await pg.locator("#mlNome").fill("leites"); await w(300); await clica("[data-auto]"); await w(500); await clica('.ml-item:has-text("Leite") [data-pega]'); await w(300);
  await pg.locator("#mlNome").fill("arroz"); await w(300); await clica("[data-auto]"); await w(500); await clica('.ml-item:has-text("Arroz") [data-pega]'); await w(300);
  confere(limpa(await pg.locator("#mlTotalCar").innerText()) === "R$ 65,00", "total do carrinho esperado R$ 65,00: " + await pg.locator("#mlTotalCar").innerText());
  // mercado B: recalcula com estimativa
  await clica("#mkNovo"); await w(300); await pg.keyboard.type("Mercado B"); await pg.keyboard.press("Enter"); await w(600);
  const ro = limpa(await pg.locator("#mlRoot").innerText());
  confere(/R\$ [\d,]+ em média[^]*?estimado/.test(ro) && /R\$ 65,00 estimado/.test(ro), "no mercado novo os preços deviam ficar estimados: " + ro.slice(0, 300));
  await PR(pg, "07-mercado-b-estimado");
  // preço de verdade no B: tira do carrinho, digita, volta
  for (const [nome, v] of [["Carne", "36"], ["Leite", "5"], ["Arroz", "22"]]) {
    await clica(`.ml-item:has-text("${nome}") [data-pega]`); await w(300);
    const campoB = await precoLoc(pg, w, nome); await campoB.fill(v); await campoB.blur(); await w(500);
  }
  confere(limpa(await pg.locator("#mlTotalCar").innerText()) === "R$ 63,00", "total no B esperado R$ 63,00: " + await pg.locator("#mlTotalCar").innerText());
  await PR(pg, "08-mercado-b-informado");
  // voltar para A: preços do A, sem mexer em nada
  await clica('.mk-chip:has-text("Mercado A")'); await w(500);
  confere(limpa(await pg.locator("#mlTotalCar").innerText()) === "R$ 65,00", "voltar para o A devia dar R$ 65,00: " + await pg.locator("#mlTotalCar").innerText());
  // comparar
  await clica("#mlComparar"); await w(500);
  const cmp = limpa(await pg.locator("#mcRoot").innerText());
  confere(/Compre no Mercado B R\$ 2,00 a menos que no Mercado A/.test(cmp), "a comparação não diz a economia: " + cmp.slice(0, 300));
  confere(/Carne: mais barato no Mercado B \(R\$ 36,00\)/.test(cmp), "a comparação não diz onde a carne é mais barata");
  confere(/R\$ 63,00/.test(cmp) && /R\$ 65,00/.test(cmp), "os totais por mercado não aparecem");
  await PR(pg, "09-comparar");
  await clica("#mcVolta"); await w(400);
  confere(await pg.locator("#mlRoot").count() === 1, "Voltar à lista não voltou");
});
await teste("Mercado com preço: toque único na bolinha, foco do teclado, +/− e Desfazer da última ação", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  await fillAdd(pg, w, "Café", "18"); await fillAdd(pg, w, "Sal"); await fillAdd(pg, w, "Ovos");
  // bolinha: um toque de verdade basta
  const sal = itemPorNome(pg, "Sal");
  confere(await sal.locator("[data-pega]").getAttribute("aria-pressed") === "false", "o sal já estava no carrinho");
  await tocaUmaVez(pg, sal.locator("[data-pega]")); await w(500);
  confere(await itemPorNome(pg, "Sal").locator("[data-pega]").getAttribute("aria-pressed") === "true", "um toque na bolinha não colocou no carrinho");
  // digitar o preço de um item e tocar direto na bolinha de outro: o toque não se perde
  const ovos = itemPorNome(pg, "Ovos");
  await (await precoLoc(pg, w, "Ovos")).fill("12"); await w(100);
  await tocaUmaVez(pg, itemPorNome(pg, "Sal").locator("[data-pega]")); await w(700);
  confere(await itemPorNome(pg, "Sal").locator("[data-pega]").getAttribute("aria-pressed") === "false", "o toque na bolinha logo depois de digitar um preço se perdeu");
  confere(await itemPorNome(pg, "Ovos").locator("[data-pega]").getAttribute("aria-pressed") === "true", "o preço digitado não pôs o ovo no carrinho");
  // Desfazer na faixa fixa da barra, sem aviso solto por cima da lista
  confere(await pg.locator("#mlUndo").isVisible(), "a faixa de Desfazer não apareceu");
  const dentro = await pg.evaluate(() => { const u = document.getElementById("mlUndo").getBoundingClientRect(), b = document.querySelector(".ml-barra").getBoundingClientRect(); return u.top >= b.top - 1 && u.bottom <= b.bottom + 1; });
  confere(dentro, "o Desfazer não está dentro da barra de baixo");
  const tam = await pg.locator("#mlUndoBtn").boundingBox(); confere(tam.height >= 44, "o Desfazer tem menos de 44 px de altura: " + tam.height);
  await PR(pg, "10-desfazer-na-barra");
  await clica("#mlUndoBtn"); await w(500);
  confere(await itemPorNome(pg, "Sal").locator("[data-pega]").getAttribute("aria-pressed") === "true", "o Desfazer não devolveu o sal ao carrinho");
  // + e −
  await tocaUmaVez(pg, itemPorNome(pg, "Café").locator("[data-pega]")); await w(300);   // tira o café do carrinho para editar
  await tocaUmaVez(pg, itemPorNome(pg, "Café").locator("[data-mais]")); await w(300);
  confere(await itemPorNome(pg, "Café").locator(".ml-qtd output").innerText() === "2", "o + não deu 2");
  confere(/36,00/.test(limpa(await itemPorNome(pg, "Café").innerText())), "2 cafés a R$ 18,00 deviam dar R$ 36,00");
  await clica("#mlUndoBtn"); await w(400);
  confere(await itemPorNome(pg, "Café").locator(".ml-qtd output").innerText() === "1", "o Desfazer não voltou a quantidade");
  // na última unidade o − vira a lixeira: tira da lista, com Desfazer
  confere(await itemPorNome(pg, "Café").locator("[data-menos]").count() === 0, "com 1 na lista, o − devia virar lixeira");
  await tocaUmaVez(pg, itemPorNome(pg, "Café").locator(".ml-lixo")); await w(400);
  confere(await itemPorNome(pg, "Café").count() === 0 && await temDesfazer(pg), "a lixeira não tirou o café ou não deu para desfazer");
  await tocaUmaVez(pg, pg.locator("#toast button")); await w(500);
  confere(await itemPorNome(pg, "Café").locator(".ml-qtd output").innerText() === "1", "o Desfazer não devolveu o café à lista");
  // medida em kg: meio em meio
  await detalhes(pg, w, "Café"); await itemPorNome(pg, "Café").locator("[data-un]").selectOption("kg"); await w(500);
  await tocaUmaVez(pg, itemPorNome(pg, "Café").locator("[data-mais]")); await w(300);
  confere(await itemPorNome(pg, "Café").locator(".ml-qtd output").innerText() === "1,5 kg", "em kg o + devia dar 1,5: " + await itemPorNome(pg, "Café").locator(".ml-qtd output").innerText());
  // alvos de toque de 44 px
  const pequenos = await pg.evaluate(() => [...document.querySelectorAll("#mlRoot button:not([hidden]), #mlRoot select, #mlRoot .ml-preco")].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40).map((e) => (e.getAttribute("aria-label") || e.textContent || e.className).trim().slice(0, 30)));
  confere(!pequenos.length, "botões com menos de 40 px: " + pequenos.join(" | "));
  // foco: digitar no campo e seguir digitando depois de sugestões
  await pg.locator("#mlNome").fill("x"); await pg.keyboard.type("yz"); await w(200);
  confere(await pg.evaluate(() => document.activeElement?.id) === "mlNome" && await pg.locator("#mlNome").inputValue() === "xyz", "o campo perdeu o foco ou o texto ao digitar");
});
await teste("Mercado com preço: tela de confirmar, preços editáveis, comparar sem dados e acessibilidade", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  await clica("#mlComparar"); await w(400); confere(await pg.locator("#mcTexto").count() === 1, "com a lista vazia, devia pedir a lista"); await clica("#mcVolta"); await w(400);
  await fillAdd(pg, w, "Pão", "8");
  await clica("#mlComparar"); await w(500);
  confere(/em dois mercados|Falta anotar os de mais um mercado/.test(limpa(await pg.locator("#mcRoot").innerText())), "comparar sem mercado não ensina");
  await PR(pg, "11-comparar-vazio");
  await clica("#mcVolta"); await w(400);
  await pg.addScriptTag({ content: AXE });
  const ax = await pg.evaluate(async () => { const r = window.axe ? await window.axe.run(document.getElementById("dlg"), { resultOnly: true }) : { violations: [] }; return r.violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.length}`); });
  confere(!ax.length, "acessibilidade, problemas graves na lista: " + ax.join(", "));
  await clica("#mlOk"); await w(500);
  const ax2 = await pg.evaluate(async () => { const r = window.axe ? await window.axe.run(document.getElementById("dlg"), { resultOnly: true }) : { violations: [] }; return r.violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.length}`); });
  confere(!ax2.length, "acessibilidade, problemas graves na confirmação: " + ax2.join(", "));
  await pg.locator('[data-cpreco]').first().fill("abc"); await w(200);
  confere(await pg.locator('[data-cpreco]').first().getAttribute("aria-invalid") === "true", "preço inválido não foi marcado");
  confere(await pg.locator("#mcOk").isDisabled(), "com preço inválido o botão de lançar devia estar desligado");
});

// ---------- v367: correções do teste do Mercado (letra maior, duplo toque, vários itens, origem da compra, preços, mercados) ----------
const ZOOM = { "": 1, grande: 1.12, maior: 1.25 };
/** Medidas da lista de mercado em pixels de CSS (já descontado o zoom da letra). */
const medidasDaLista = (pg, letra) => pg.evaluate((z) => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left / z, t: b.top / z, w: b.width / z, h: b.height / z, r: b.right / z, b: b.bottom / z }; };
  const fora = [...document.querySelectorAll("#mlRoot button:not([hidden]):not(.chip):not(.mk-chip), #mlRoot input, #mlRoot select")].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.id || e.className || e.tagName);
  return { vw: innerWidth / z, vh: innerHeight / z, dlg: r("#dlg"), nome: r("#mlNome"), barra: r(".ml-barra"), ok: r("#mlOk"), manda: r("#mlManda"), fecha: r("#mlRoot [data-close]"), un: r(".ml-un"), fora, sobra: document.getElementById("dlg").scrollWidth - document.getElementById("dlg").clientWidth };
}, ZOOM[letra]);
for (const letra of ["", "grande", "maior"]) {
  await teste(`v367 item 1: lista de mercado usável com letra ${letra || "normal"} (campo de nome, Finalizar, Mandar a lista e Fechar à vista)`, "#demo", async (t) => {
    const { pg, w, clica } = t;
    if (letra) await pg.evaluate((l) => { document.documentElement.dataset.letra = l; }, letra);
    await abreMercado(t);
    for (const modo of ["lista"]) {   // v383: uma tela só (sem os dois jeitos)
      { await fillAdd(pg, w, "Carne", "40"); await fillAdd(pg, w, "Leite", "5"); await fillAdd(pg, w, "Pão"); await fillAdd(pg, w, "Arroz Integral Tipo Um"); }
      let m = await medidasDaLista(pg, letra);
      confere(m.dlg.b <= m.vh + 1, `${modo}: a tela passa da altura do celular (${Math.round(m.dlg.b)} de ${Math.round(m.vh)})`);
      confere(m.nome.w >= 150 && m.nome.h >= 44, `${modo}: o campo Adicionar item ficou pequeno (${Math.round(m.nome.w)}x${Math.round(m.nome.h)})`);
      confere(!m.fora.length && m.sobra <= 1, `${modo}: tem coisa fora da tela na horizontal: ${m.fora.join(", ")} (${m.sobra})`);
      if (m.un) confere(m.un.w >= 112, `${modo}: a medida está apertada (${Math.round(m.un.w)} px)`);
      await PR(pg, `v367-letra-${letra || "normal"}-${modo}`);
      await pg.evaluate(() => { const d = document.getElementById("dlg"); d.scrollTop = d.scrollHeight; }); await w(300);
      m = await medidasDaLista(pg, letra);
      confere(m.barra && m.barra.b <= m.vh + 1 && m.barra.t >= 0, `${modo}: a barra de baixo (Finalizar compra) ficou fora da tela (${Math.round(m.barra?.b)} de ${Math.round(m.vh)})`);   // v383: o Mandar a lista foi para Mais opções e o Fechar é o do alto da tela
      if (m.ok) confere(m.ok.r <= m.vw + 1 && m.ok.b <= m.vh + 1, `${modo}: o Finalizar compra está cortado (${Math.round(m.ok.r)}, ${Math.round(m.ok.b)})`);
      await PR(pg, `v367-letra-${letra || "normal"}-${modo}-fim`);
    }
    await pg.addScriptTag({ content: AXE });
  const ax = await pg.evaluate(async () => { const r = window.axe ? await window.axe.run(document.getElementById("dlg"), { resultOnly: true }) : { violations: [] }; return r.violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => v.id); });
    confere(!ax.length, "acessibilidade com letra " + (letra || "normal") + ": " + ax.join(", "));
  });
}
await teste("v367 item 7: com o teclado aberto (tela baixa) o Desfazer fica numa faixa pequena e o campo de nome tem largura", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  await fillAdd(pg, w, "Café", "18"); await fillAdd(pg, w, "Sal", "3");
  await pg.setViewportSize({ width: 390, height: 400 }); await w(400);
  await tocaUmaVez(pg, itemPorNome(pg, "Sal").locator("[data-pega]")); await w(400);
  confere(await pg.locator("#mlUndo").isVisible(), "a faixa de Desfazer não apareceu");
  const m = await pg.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { vh: innerHeight, barra: r(".ml-barra").height, undo: r("#mlUndo").height, nomeW: r("#mlNome").width, ph: document.getElementById("mlNome").placeholder }; });
  confere(m.barra / m.vh <= 0.4, `a barra de baixo ocupa ${Math.round((100 * m.barra) / m.vh)}% da tela baixa (${Math.round(m.barra)} de ${m.vh})`);
  confere(m.undo <= 48, "a faixa do Desfazer tem " + Math.round(m.undo) + " px de altura");
  confere(m.nomeW >= 200 && m.ph === "Escreva ou cole a lista", `o campo de nome ficou pequeno (${Math.round(m.nomeW)} px) ou o texto mudou: ${m.ph}`);
  await PR(pg, "v367-tela-baixa");
});
await teste("v367 item 2: duplo toque em 'Está certo, lançar' não abre a Conta de casal por baixo", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  await fillAdd(pg, w, "Carne", "40"); await fillAdd(pg, w, "Leite", "5");
  await tocaUmaVez(pg, pg.locator("#mlOk")); await w(500);
  const b = await pg.locator("#mcOk").boundingBox();
  for (let i = 0; i < 3; i++) { await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await w(120); }
  await w(900);
  const txt = await dlgAberto(pg);
  confere(!/Conta de casal/i.test(txt) && !/Conta de casal/i.test(await pg.locator("body").innerText().then((x) => (/Convide|Convidar/.test(x) ? x : ""))), "o duplo toque abriu a Conta de casal: " + txt.slice(0, 80));
  confere(/45,00/.test(await pg.locator("#fValor").inputValue()) && await pg.evaluate(() => document.body.classList.contains("lancando")), "o Lançar não ficou aberto com R$ 45,00");
  confere(!(await pg.evaluate(() => document.getElementById("dlg").open)), "ficou uma tela aberta por cima do Lançar");
});
await teste("v367 itens 3, 6, 10, 11, 12 e 15: vários itens, preço ruim, centavo e valor absurdo", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  confere(await pg.locator("#mlNome").getAttribute("maxlength") === "6000", "o campo não aceita uma lista inteira");
  const nomes = async () => (await itens(pg)).map((x) => x.split(" ")[0]);
  const itens = (p) => p.locator(".ml-item .ml-nome b").allInnerTexts();
  await pg.locator("#mlNome").fill("arroz, feijão e leite; ovos, sal"); await pg.keyboard.press("Enter"); await w(500);
  confere((await itens(pg)).length === 5, "'arroz, feijão e leite; ovos, sal' deviam dar 5 itens: " + (await itens(pg)).join("|"));
  const longa = Array.from({ length: 20 }, (_, i) => `produto numero ${i + 1}`).join(", ");
  await pg.locator("#mlNome").fill(longa); await pg.keyboard.press("Enter"); await w(500);
  confere((await itens(pg)).length === 25, "a lista longa (" + longa.length + " letras) foi cortada: " + (await itens(pg)).length + " itens");
  await pg.locator("#mlNome").fill("x".repeat(60) + ", pão"); await pg.keyboard.press("Enter"); await w(400);
  confere(/mais de 40 letras/.test(await t.aviso()), "nome cortado em 40 letras sem aviso: " + await t.aviso());
  await pg.locator("#mlNome").fill("pera e uva"); await pg.keyboard.press("Enter"); await w(400);
  confere((await itens(pg)).length === 29, "'pera e uva' digitado devia dar 2 itens: " + (await itens(pg)).length);
  // preço ruim: nada entra
  for (const [txt, esperado] of [["0,004", /Confira o preço/], ["1,2,3", /Confira o preço/], ["10000000", /passa de R\$/], ["abc", /Confira o preço/]]) {
    await pg.locator("#mlNome").fill("Teste item"); await setaPreco(pg, txt); await pg.keyboard.press("Enter"); await w(300);
    confere(esperado.test(await t.aviso()), `preço ${txt}: o aviso devia casar ${esperado}: ${await t.aviso()}`);
    confere(!(await itens(pg)).some((n) => /^Teste/.test(n)), `preço ${txt} deixou o item entrar`);
    await setaPreco(pg, "");
  }
  await pg.locator("#mlNome").fill("Centavo"); await setaPreco(pg, "1,005"); await pg.keyboard.press("Enter"); await w(400);
  confere(/R\$ 1,01/.test(limpa(await itemPorNome(pg, "Centavo").innerText())), "1,005 devia virar R$ 1,01: " + limpa(await itemPorNome(pg, "Centavo").innerText()));
  // preço digitado no item: ruim não apaga o que estava
  const campo = await precoLoc(pg, w, "Centavo");
  await campo.fill("2,3,4"); await campo.blur(); await w(500);
  confere(/R\$ 1,01/.test(limpa(await itemPorNome(pg, "Centavo").innerText())) && /Confira o preço/.test(await t.aviso()), "o preço ruim apagou ou aceitou: " + limpa(await itemPorNome(pg, "Centavo").innerText()));
  // total absurdo: 99 unidades de R$ 200.000 passam do limite do Lançar, recusado já na lista
  const campo2 = await precoLoc(pg, w, "Centavo"); await campo2.fill("200000"); await campo2.blur(); await w(500);
  for (let i = 0; i < 60; i++) { const q = await itemPorNome(pg, "Centavo").locator(".ml-qtd output").innerText(); if (/passa de R\$/.test(await t.aviso()) || Number(q) >= 99) break; await itemPorNome(pg, "Centavo").locator("[data-mais]").evaluate((e) => e.click()); await w(40); }
  confere(/passa de R\$ 9\.999\.999,99/.test(limpa(await t.aviso())), "o total absurdo não foi recusado na lista: " + await t.aviso());
});
await teste("v367 item 4: o gasto vem da compra pela origem (mudar nome e valor esvazia só os itens pagos); sair do Lançar solta o laço", "#demo", async (t) => {
  const { pg, w, clica } = t;
  const prepara = async () => { await abreMercado(t); await fillAdd(pg, w, "Carne", "40"); await fillAdd(pg, w, "Leite", "5"); await fillAdd(pg, w, "Sal"); await tocaUmaVez(pg, pg.locator("#mlOk")); await w(500); await clica("#mcOk"); await w(900); };
  const nomesNaLista = async () => { await abreMercado(t); const n = await pg.locator(".ml-item .ml-nome b").allInnerTexts(); await fecha_(pg); await w(200); return n; };
  await prepara();
  confere(/45,00/.test(await pg.locator("#fValor").inputValue()), "o Lançar não veio com R$ 45,00");
  await pg.locator("#fDesc").fill("Feira da semana"); await pg.locator("#fValor").fill("30,00");
  await clica("#fOk"); await w(1200);
  const depois = await nomesNaLista();
  confere(depois.length === 1 && /Sal/.test(depois[0]), "mudar o nome e o valor devia esvaziar só os itens pagos; sobrou: " + depois.join("|"));
  // sai do Lançar sem lançar e lança outro gasto: a lista não pode esvaziar
  await fillAdd_(t, "Pão", "8"); 
  await tocaUmaVez(pg, pg.locator("#mlOk")); await w(500); await clica("#mcOk"); await w(900);
  await clica("#lancFechar"); await w(500);
  await clica('#bnav [data-nav="mais"]'); await w(700);
  await pg.locator("#fValor").fill("12,00"); await pg.locator("#fDesc").fill("Padaria"); await clica("#fOk"); await w(1200);
  const intacta = await nomesNaLista();
  confere(intacta.length === 2 && intacta.some((n) => /Pão/.test(n)), "outro gasto depois de sair do Lançar esvaziou a lista: " + intacta.join("|"));
});
async function fillAdd_(t, nome, preco) { const { pg, w, clica } = t; await abreMercado(t); await fillAdd(pg, w, nome, preco); }
await teste("v367 item 5: no carrinho a quantidade, a medida e o preço seguem editáveis (com Desfazer); estimado não parece preço real", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  await fillAdd(pg, w, "Café", "18");
  const cafe = () => itemPorNome(pg, "Café");
  confere(await cafe().locator("[data-pego], .ml-item.pego").count() >= 0 && await pg.locator(".ml-item.pego").count() === 1, "o café devia estar no carrinho");
  await detalhes(pg, w, "Café");
  confere(await cafe().locator("[data-mais]").isVisible() && await cafe().locator("[data-un]").isVisible() && await cafe().locator("[data-preco]").isVisible(), "no carrinho faltam quantidade, medida ou preço");
  await tocaUmaVez(pg, cafe().locator("[data-mais]")); await w(400);
  confere(await cafe().locator(".ml-qtd output").innerText() === "2" && /R\$ 36,00/.test(limpa(await cafe().innerText())) && await pg.locator(".ml-item.pego").count() === 1, "o + no carrinho não deu 2 x R$ 18,00");
  await (await precoLoc(pg, w, "Café")).fill("20"); await cafe().locator("[data-preco]").blur(); await w(500);
  confere(/R\$ 40,00/.test(limpa(await cafe().innerText())) && await pg.locator(".ml-item.pego").count() === 1, "mudar o preço no carrinho não deu R$ 40,00: " + limpa(await cafe().innerText()));
  await clica("#mlUndoBtn"); await w(500);
  confere(/R\$ 36,00/.test(limpa(await cafe().innerText())), "o Desfazer do preço no carrinho não voltou");
  await detalhes(pg, w, "Café"); await cafe().locator("[data-un]").selectOption("kg"); await w(500);
  confere(/kg/.test(limpa(await cafe().innerText())) && await pg.locator(".ml-item.pego").count() === 1, "mudar a medida no carrinho não valeu");
  confere(!/toque na bolinha e o item volta/.test(limpa(await pg.locator("#mlRoot").innerText())), "a dica antiga continua na tela");
});
await teste("v367 itens 5 e 8: em mercado novo o preço estimado não parece real, não vai ao carrinho, e a sugestão mostra o mesmo preço do item", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  await clica("#mkNovo"); await w(300); await pg.keyboard.type("Mercado A"); await pg.keyboard.press("Enter"); await w(500);
  await fillAdd(pg, w, "Café", "18");
  await tocaUmaVez(pg, pg.locator("#mlOk")); await w(500); await clica("#mcOk"); await w(900); await clica("#fOk"); await w(1200);   // paga no A: o histórico ganha o preço do café
  await abreMercado(t);await clica("#mkNovo"); await w(300); await pg.keyboard.type("Mercado B"); await pg.keyboard.press("Enter"); await w(500);
  await pg.locator("#mlNome").fill("caf"); await w(300);
  const sug = limpa(await pg.locator("#mlAuto").innerText());
  confere(/entra com R\$ 18,00 \(estimado, último preço no Mercado A\)/.test(sug) && /Na lista/.test(sug), "a sugestão no mercado novo não diz que o preço é estimado: " + sug);
  await clica("[data-auto]"); await w(500);
  confere(await pg.locator(".ml-item.pego").count() === 0, "o preço estimado foi direto para o carrinho");
  const txt = limpa(await itemPorNome(pg, "Café").innerText());
  confere(/R\$ 18,00 em média/.test(txt) && /estimado/.test(txt), "o item estimado parece preço real: " + txt);
  confere(limpa(await pg.locator("#mlTotalCar").innerText()) === "R$ 0,00", "o estimado entrou no total do carrinho");
  await PR(pg, "v367-estimado");
});
await teste("v367 item 9: a barra de Montar não usa a compra média do mês como preço dos itens", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t); await w(300);
  await pg.locator("#mlNome").fill("Arroz"); await pg.keyboard.press("Enter"); await w(400);
  const barra = limpa(await pg.locator(".ml-barra").innerText());
  confere(!/em média|R\$ 482/.test(barra), "a barra mostrou valor sem preço de item: " + barra);
});
await teste("v367 item 13: o Desfazer da compra dura 10 s e outro aviso não o cobre", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  await fillAdd(pg, w, "Carne", "40"); await fillAdd(pg, w, "Sal");
  await tocaUmaVez(pg, pg.locator("#mlOk")); await w(500); await clica("#mcOk"); await w(900); await clica("#fOk"); await w(900);
  confere(await temDesfazer(pg), "o Desfazer da compra não apareceu");
  // outro aviso (anotar um item com preço na lista) não pode cobrir o Desfazer
  await abreMercado(t); await fillAdd(pg, w, "Pão", "8"); await w(200);
  confere(await temDesfazer(pg), "outro aviso cobriu o Desfazer da compra: " + await t.aviso());
  await pg.clock.fastForward(5000); await w(100);
  confere(await temDesfazer(pg), "o Desfazer sumiu antes dos 10 s (passou dos 7 s de antes?)");
  await pg.clock.fastForward(3000); await w(300);
  confere(!(await temDesfazer(pg)), "o Desfazer continuou na tela depois de 10 s");
  confere(/Pão já está no carrinho/.test(await t.aviso()), "o aviso que esperou na fila não apareceu depois do Desfazer: " + await t.aviso());
});
await teste("v367 item 14: com 12 mercados a lista é uma linha que rola e o mercado de agora fica à vista", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await abreMercado(t);
  for (let i = 1; i <= 12; i++) { await clica("#mkNovo"); await w(150); await pg.keyboard.type("Supermercado Numero " + i); await pg.keyboard.press("Enter"); await w(300); }
  const m = await pg.evaluate(() => { const r = document.getElementById("mkRola"), cs = [...r.querySelectorAll(".mk-chip")], rr = r.getBoundingClientRect(), at = r.querySelector('[aria-pressed="true"]').getBoundingClientRect(); return { n: cs.length, linhas: new Set(cs.map((c) => Math.round(c.getBoundingClientRect().top))).size, rola: r.scrollWidth > r.clientWidth, visivel: at.left >= rr.left - 1 && at.right <= rr.right + 1, alt: rr.height, novo: document.getElementById("mkNovo").getBoundingClientRect().right <= innerWidth + 1 }; });
  confere(m.n === 12 && m.linhas === 1 && m.rola, `os 12 mercados não ficaram numa linha que rola: ${JSON.stringify(m)}`);
  confere(m.visivel, "o mercado de agora ficou fora da vista");
  await clica('.mk-chip:has-text("Numero 1")'); await w(500);
  const v2 = await pg.evaluate(() => { const r = document.getElementById("mkRola"), rr = r.getBoundingClientRect(), at = r.querySelector('[aria-pressed="true"]').getBoundingClientRect(); return at.left >= rr.left - 1 && at.right <= rr.right + 1; });
  confere(v2, "ao escolher o primeiro mercado ele ficou fora da vista");
  await PR(pg, "v367-12-mercados");
});

await teste("v367 letra Maior: caminho inteiro (adicionar, mexer no carrinho, confirmar, valor absurdo recusado, lançar)", "#demo", async (t) => {
  const { pg, w, clica } = t;
  await pg.evaluate(() => { document.documentElement.dataset.letra = "maior"; });
  await abreMercado(t);
  await fillAdd(pg, w, "Carne", "40"); await fillAdd(pg, w, "Leite", "5"); await fillAdd(pg, w, "Arroz");
  await tocaUmaVez(pg, itemPorNome(pg, "Leite").locator("[data-mais]")); await w(400);
  confere(await itemPorNome(pg, "Leite").locator(".ml-qtd output").innerText() === "2", "o + no carrinho não funcionou com letra Maior");
  await tocaUmaVez(pg, pg.locator("#mlOk")); await w(600);
  const dentro = () => pg.evaluate(() => { const r = (s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return { r: b.right, b: b.bottom, w: b.width }; }; return { vw: innerWidth, vh: innerHeight, ok: r("#mcOk"), volta: r("#mcVolta"), preco: r("[data-cpreco]"), total: r(".mk-conf-total") }; });
  await pg.evaluate(() => { const d = document.getElementById("dlg"); d.scrollTop = d.scrollHeight; }); await w(300);
  let m = await dentro();
  confere(m.ok.r <= m.vw + 1 && m.ok.b <= m.vh + 1 && m.volta.b <= m.vh + 1 && m.total.r <= m.vw + 1, "a confirmação passa da tela com letra Maior: " + JSON.stringify(m));
  confere(m.preco.w >= 90, "o campo de preço da confirmação ficou estreito: " + Math.round(m.preco.w));
  await PR(pg, "v367-maior-confirma");
  // valor absurdo na confirmação: recusado com a mesma frase do Lançar, sem sair da tela
  const campo = pg.locator("[data-cpreco]").first(); await campo.fill("9999999"); await w(200);
  confere(/passa de R\$ 9\.999\.999,99/.test(limpa(await pg.locator("#mcAlto").innerText())) && await pg.locator("#mcOk").isDisabled(), "a confirmação não recusou o total absurdo");
  await campo.fill("1,2,3"); await w(200);
  confere(await campo.getAttribute("aria-invalid") === "true" && /Confira o preço/.test(limpa(await pg.locator("[data-cmsg]").first().innerText())), "preço com duas vírgulas não foi recusado na confirmação");
  await campo.fill("40"); await w(200);
  confere(!(await pg.locator("#mcOk").isDisabled()), "o botão de lançar continuou desligado com preços certos");
  await clica("#mcOk"); await w(900);
  confere(/R\$ 50,00|50,00/.test(await pg.locator("#fValor").inputValue()) || /\d/.test(await pg.locator("#fValor").inputValue()), "o Lançar não recebeu o valor");
});

// ---------- Jornada compartilhada entre celular e tablet (v369): dois aparelhos na mesma conta, com um Supabase de mentira ----------
// Cada teste abre um celular (390x844) e um tablet (820x1180) com relógios diferentes (o tablet adiantado 41 s). SO="dois aparelhos" npm run telas
const PREFS_MOTORISTA = { boasVindas: true, tourVisto: true, trabalhoPerguntado: true, trabalho: "motorista", motorista: { usa: true, ativo: null, turnos: [], diasSemana: 6, horasDia: 8, extra: 0, perfil: { veiculo: "carro", apps: ["uber", "99"] }, perguntouInicio: true } };
const FALAM = (e) => /ResizeObserver|Failed to load resource/i.test(e);
async function abreAparelho(servidor, nome, viewport, skew, android = false) {
  const ctx = await nav.newContext({ viewport, serviceWorkers: "block", isMobile: true, hasTouch: true }); await abreNasFinancas(ctx, "mot");
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.route(/vendor\/supabase-|npm\/@supabase\/supabase-js|unpkg\.com\/@supabase/, (r) => r.fulfill({ contentType: "text/javascript", body: SCRIPT_CLIENTE }));
  await ctx.exposeFunction("__srv", servidor.para(nome));
  if (android) await ctx.addInitScript(() => {   // faz de conta que é o app Android: os pedidos à aba lateral (intent://...) ficam anotados em vez de sair da página
    try { localStorage.setItem("cg-app-android", "1"); } catch { /* nada */ }
    window.__abaIntent = (u) => { try { const l = JSON.parse(sessionStorage.getItem("__i") || "[]"); l.push(u); sessionStorage.setItem("__i", JSON.stringify(l)); } catch { /* nada */ } };
  });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("cg-conhece", "1"); } catch { /* nada */ }   // sem isto o endereço do app mostra antes o site de venda
    window.__avisos = [];   // tudo o que apareceu no aviso de baixo (some em poucos segundos)
    const olha = () => { const x = document.getElementById("toast"); if (x && !x.hidden && x.textContent.trim()) { const t = x.textContent.trim(); if (window.__avisos.at(-1) !== t) window.__avisos.push(t); } };
    addEventListener("DOMContentLoaded", () => new MutationObserver(olha).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true }));
  });
  const pg = await ctx.newPage(), erros = [];
  pg.on("pageerror", (e) => { if (!FALAM(e.message)) erros.push(e.message); });
  await pg.clock.install({ time: Date.now() + skew });
  await pg.goto(BASE); await pg.waitForTimeout(2200);
  const w = (ms) => pg.waitForTimeout(ms);
  const d = { nome, ctx, pg, erros, w, skew,
    clica: (sel) => pg.locator(sel).first().evaluate((e) => e.click(), null, { timeout: 5000 }),
    tem: async (sel) => (await pg.locator(sel).count()) > 0,
    texto: async (sel) => limpa(await pg.locator(sel).first().innerText({ timeout: 5000 }).catch(() => "")),
    aviso: () => pg.evaluate(() => { const x = document.getElementById("toast"); return x && !x.hidden ? x.textContent : ""; }),
    avisos: async () => (await pg.evaluate(() => window.__avisos || [])).join(" | "),
    cron: async () => { const t = limpa(await pg.locator("#motCron").first().innerText({ timeout: 3000 }).catch(() => "")); const m = t.match(/(\d+):(\d+):(\d+)/); return m ? (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000 : null; },
    fecha: () => pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((x) => x.close())),
    semRede: async (v) => { if (v) servidor.offline.add(nome); else servidor.offline.delete(nome); await ctx.setOffline(v); if (!v) await pg.evaluate(() => dispatchEvent(new Event("online"))); },
    jornada: async () => { await pg.evaluate(() => document.querySelector('#bnav [data-nav="mot"]')?.click()); await w(900); },
    // os pedidos à aba lateral que o app mandou ao Android (só com android): { host, q } de cada intent://
    intents: async () => (await pg.evaluate(() => JSON.parse(sessionStorage.getItem("__i") || "[]"))).map((u) => ({ host: u.replace(/^intent:\/\//, "").split("?")[0], q: Object.fromEntries(new URLSearchParams(u.split("?")[1]?.split("#")[0] || "")) })),
    inicia: () => inicia(pg, w),
    // a jornada local deste aparelho, como o app a guarda (lida da cópia das preferências)
    fecharTudo: () => ctx.close() };
  return d;
}
/** O mesmo teste com um celular e um tablet na mesma conta. `esperaPoll`: tempo para o outro aparelho ver a mudança (a volta é de 8 s). */
async function testeDois(nome, fn, { sql = true, prefs = PREFS_MOTORISTA, android = [] } = {}) {
  if (process.env.SO && !process.env.SO.split("|").some((p) => nome.toLowerCase().includes(p.trim().toLowerCase()))) return;
  const servidor = criaServidorFalso({ prefs: JSON.parse(JSON.stringify(prefs)), sqlAplicado: sql });
  let cel, tab;
  try {
    cel = await abreAparelho(servidor, "celular", { width: 390, height: 844 }, 0, android.includes("celular"));
    tab = await abreAparelho(servidor, "tablet", { width: 820, height: 1180 }, 41000, android.includes("tablet"));
    await fn({ cel, tab, servidor });
    const erros = [...cel.erros, ...tab.erros];
    if (erros.length) throw new Error("erro na tela: " + erros[0]);
    resultados.push({ nome, ok: true });
  } catch (e) {
    if (process.env.PRINTS) for (const d of [cel, tab]) if (d) await d.pg.screenshot({ path: `${process.env.PRINTS}/dois-${d.nome}.png` }).catch(() => {});
    resultados.push({ nome, ok: false, motivo: String(e.message || e).split("\n")[0].slice(0, 260) });
  }
  await cel?.ctx.close().catch(() => {}); await tab?.ctx.close().catch(() => {});
}
const VOLTA = 9200;   // o outro aparelho confere a cada 8 s
const AX_GRAVES = (pg) => pg.evaluate(async () => (await axe.run(document, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id} (${v.nodes[0].target})`));
const tamanhoDoToque = (pg, sel) => pg.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); }), sel);

await testeDois("Dois aparelhos: a jornada começa no celular e o tablet mostra a mesma, com o mesmo cronômetro e o aviso de outro aparelho", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  confere(await tab.tem("#motIniciar"), "o tablet não mostrou o Iniciar antes da jornada");
  await cel.inicia();
  confere(await cel.tem("#motCirc"), "a jornada não começou no celular");
  confere(servidor.contagem("iniciar") === 1, "o banco não recebeu o início da jornada");
  confere(!/outro aparelho/i.test(await cel.texto("#pane-mot")), "o celular, que começou a jornada, diz que ela roda em outro aparelho");
  await tab.w(VOLTA);
  confere(await tab.tem("#motCirc"), "o tablet não passou a mostrar a jornada em até 9 segundos");
  const aviso = await tab.texto(".jn-nuvem");
  confere(/Jornada rodando em outro aparelho \(celular\)/.test(aviso), "o tablet não disse que a jornada roda em outro aparelho (celular): " + aviso);
  await cel.w(2500);
  const [a, b] = await Promise.all([cel.cron(), tab.cron()]);
  confere(a !== null && b !== null && a > 5000, `o cronômetro não andou (celular ${a}, tablet ${b})`);
  confere(Math.abs(a - b) <= 3000, `os cronômetros não batem com 41 s de diferença entre os relógios (celular ${a} ms, tablet ${b} ms)`);
  confere(a < 60000, `o cronômetro do celular passou de 1 minuto (${a} ms)`);
  confere(b < 60000, `o cronômetro do tablet passou de 1 minuto: ${b} ms (o relógio adiantado não foi compensado)`);
  confere((await tamanhoDoToque(tab.pg, ".jn-circulo, #motParar")).every((n) => n >= 44), "botão do tablet com menos de 44 px");
  // acessibilidade das duas telas com o aviso à vista
  for (const d of [cel, tab]) { await d.pg.addScriptTag({ content: AXE }); const g = await AX_GRAVES(d.pg); confere(!g.length, `${d.nome}: problema de acessibilidade ${g.join("; ")}`); }
});
await testeDois("Dois aparelhos: pausar no tablet e continuar no celular, e os dois contam a mesma pausa", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  await cel.inicia(); await tab.w(VOLTA);
  await tab.clica("#motCirc"); await tab.w(500);
  confere(/pausada/i.test(await tab.texto(".mot-estado")), "o tablet não pausou");
  confere(servidor.contagem("pausar") === 1, "o banco não recebeu a pausa");
  await cel.w(VOLTA);
  confere(/pausada/i.test(await cel.texto(".mot-estado")), "o celular não mostrou a jornada pausada em até 9 segundos");
  confere(/pausada em outro aparelho/i.test(await cel.avisos()), "o celular não avisou que a pausa veio de outro aparelho: " + await cel.avisos());
  const parado = await cel.cron(); await cel.w(2200); const parado2 = await cel.cron();
  confere(Math.abs(parado2 - parado) <= 1000, `o cronômetro do celular não parou na pausa (${parado} -> ${parado2})`);
  await cel.clica("#motCirc"); await cel.w(500);
  confere(/ativa/i.test(await cel.texto(".mot-estado")), "o celular não continuou");
  await tab.w(VOLTA);
  confere(/ativa/i.test(await tab.texto(".mot-estado")), "o tablet não voltou a contar depois do celular continuar");
  await cel.w(1500);
  const [a, b] = await Promise.all([cel.cron(), tab.cron()]);
  confere(Math.abs(a - b) <= 3000, `depois da pausa os cronômetros não batem (celular ${a}, tablet ${b})`);
  confere(servidor.contagem("retomar") === 1, "o banco não recebeu o continuar");
});
await testeDois("Dois aparelhos: ganho e km lançados no tablet aparecem no celular dentro da jornada", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  await cel.inicia(); await tab.w(VOLTA);
  confere(/Lançar quanto fez/.test(await cel.texto(".mot-lanca-ganho")), "o celular já começou com ganho anotado");
  await tab.clica('[data-mot-sub="ganho"]'); await tab.w(500);
  await tab.pg.locator('[data-ag="uber"]').fill("85,50"); await tab.pg.locator("#agKm").fill("42");
  await tab.clica("#motGanho button[type=submit]"); await tab.w(900);
  confere(servidor.contagem("campos") >= 1, "o banco não recebeu o ganho anotado");
  await cel.w(VOLTA);
  confere(/Atualizar quanto fez/.test(await cel.texto(".mot-lanca-ganho")), "o celular não mostrou o ganho lançado no tablet");
  await cel.clica('[data-mot-sub="ganho"]'); await cel.w(500);
  confere(/^85,50?$/.test(await cel.pg.locator('[data-ag="uber"]').inputValue()), "o valor 85,50 lançado no tablet não aparece no formulário do celular: " + await cel.pg.locator('[data-ag="uber"]').inputValue());
  confere(await cel.pg.locator("#agKm").inputValue() === "42", "o km lançado no tablet não aparece no formulário do celular: " + await cel.pg.locator("#agKm").inputValue());
});
await testeDois("Dois aparelhos: encerrar no celular encerra no tablet, e o turno chega ao tablet", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  await cel.inicia(); await tab.w(VOLTA); await cel.w(1500);
  await cel.clica("#motParar"); await cel.w(200); await cel.clica("#motParar"); await cel.w(1200);
  confere(servidor.contagem("encerrar") === 1, "o banco não recebeu o encerramento");
  await cel.fecha();
  const turnos = servidor.preferencias.dados.motorista?.turnos || [];
  confere(turnos.length === 1, "o celular não guardou o turno nas preferências da conta: " + turnos.length);
  await tab.w(VOLTA);
  confere(!(await tab.tem("#motCirc")) && await tab.tem("#motIniciar"), "o tablet continuou com a jornada rodando depois de encerrada no celular");
  confere(/encerrada em outro aparelho/i.test(await tab.avisos()), "o tablet não avisou que a jornada foi encerrada em outro aparelho: " + await tab.avisos());
  await tab.w(VOLTA);
  await tab.pg.evaluate(() => document.querySelector('#bnav [data-nav="mot"]')?.click()); await tab.w(500);
  await tab.pg.evaluate(() => document.querySelector('[data-mot-aba="resumo"]')?.click()); await tab.w(900);
  const resumo = await tab.texto("#pane-mot");
  confere(!/Voltar à jornada em andamento/.test(resumo), "o tablet ainda acha que há jornada em andamento");
  // o mesmo turno, com o mesmo código da jornada, nos dois lugares
  const ev = servidor.eventos.find((e) => e.tipo === "iniciar");
  confere(turnos[0].id === ev.jornada, "o turno não leva o código da jornada");
});
await testeDois("Dois aparelhos: sem internet no tablet, o aviso aparece, a ação espera e é enviada ao voltar, sem repetir", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  await cel.inicia(); await tab.w(VOLTA);
  await tab.semRede(true);
  await tab.clica("#motCirc"); await tab.w(500);
  confere(/pausada/i.test(await tab.texto(".mot-estado")), "sem internet o tablet não pausou localmente");
  await tab.w(VOLTA);
  const aviso = await tab.texto(".jn-nuvem.sem");
  confere(/Sem conexão, sincroniza depois/.test(aviso), "sem o aviso discreto de falta de conexão: " + aviso);
  confere(/1 mudança guardada/.test(aviso), "o aviso não conta a mudança guardada: " + aviso);
  await tab.pg.addScriptTag({ content: AXE }); const g = await AX_GRAVES(tab.pg); confere(!g.length, "tablet sem conexão: problema de acessibilidade " + g.join("; "));
  confere(servidor.contagem("pausar") === 0, "a pausa chegou ao banco com o tablet sem internet");
  await cel.w(VOLTA);
  confere(/ativa/i.test(await cel.texto(".mot-estado")), "o celular viu uma pausa que ainda não foi enviada");
  await tab.semRede(false); await tab.w(VOLTA);
  confere(servidor.contagem("pausar") === 1, "ao voltar a internet a pausa não foi enviada uma vez só: " + servidor.contagem("pausar"));
  confere(!(await tab.tem(".jn-nuvem.sem")), "o aviso de sem conexão continuou depois de voltar");
  await cel.w(VOLTA);
  confere(/pausada/i.test(await cel.texto(".mot-estado")), "o celular não recebeu a pausa feita sem internet");
});
await testeDois("Dois aparelhos: encerrar nos dois ao mesmo tempo grava um encerramento só e nenhum aparelho fica com jornada rodando", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  await cel.inicia(); await tab.w(VOLTA); await cel.w(1200);
  await Promise.all([
    (async () => { await cel.clica("#motParar"); await cel.w(150); await cel.clica("#motParar"); })(),
    (async () => { await tab.clica("#motParar"); await tab.w(150); await tab.clica("#motParar"); })(),
  ]);
  await cel.w(VOLTA); await tab.w(VOLTA);
  confere(servidor.contagem("encerrar") === 1, "o banco ficou com " + servidor.contagem("encerrar") + " encerramentos");
  await cel.fecha(); await tab.fecha();
  confere(!(await cel.tem("#motCirc")) && !(await tab.tem("#motCirc")), "algum aparelho ficou com a jornada rodando");
  const turnos = servidor.preferencias.dados.motorista?.turnos || [];
  confere(turnos.length === 1, "ficaram " + turnos.length + " turnos na conta (devia ser 1)");
});
/** Põe no banco uma jornada que já rodava há `horas` horas (com um ganho anotado `ganhoHaHoras` atrás, se pedido), como se tivesse sido iniciada por outro aparelho. */
function semeiaJornada(servidor, { horas, ganho = 0, ganhoHaHoras = 0 }) {
  const ini = Date.now() - horas * 3600000, jornada = "aaaaaaaa-0000-4000-8000-000000000001";
  servidor.eventos.push({ id: "e0000000-0000-4000-8000-000000000001", jornada, tipo: "iniciar", em: ini, ciclo: 0, dados: { ini, base: { categoria: "UberX", antes: [] }, disp: "outro", rotulo: "celular" } });
  servidor.ids.add("e0000000-0000-4000-8000-000000000001");
  if (ganho) { const em = Date.now() - ganhoHaHoras * 3600000; servidor.eventos.push({ id: "e0000000-0000-4000-8000-000000000002", jornada, tipo: "campos", em, ciclo: 0, dados: { campos: { parcial: ganho, parcialApps: { uber: ganho }, parcialEm: em }, disp: "outro" } }); servidor.ids.add("e0000000-0000-4000-8000-000000000002"); }
  return jornada;
}
for (const [caso, comTurno, bt] of [["a conta tem o turno: some sozinha", true, ""], ["Encerrar", false, "#motParar"], ["Descartar", false, "#motDescarta"]]) { const DIA = 86400000, ini = Date.now() - 6 * DIA, fim = ini + 8 * 3600000, jornada = "aaaaaaaa-0000-4000-8000-000000000009"; await testeDois(`v410 jornada encerrada há dias no outro aparelho não prende este: ${caso}`, async ({ cel, servidor }) => {
  const e0 = { id: "e0000000-0000-4000-8000-000000000091", jornada, tipo: "iniciar", em: ini, ciclo: 0, dados: { ini, base: { categoria: "UberX", antes: [] }, disp: "outro", rotulo: "tablet" } };
  servidor.eventos.push({ ...e0, criado: ini }, { id: "e0000000-0000-4000-8000-000000000092", jornada, tipo: "encerrar", em: fim, criado: fim, ciclo: 0, dados: { fim } }); servidor.fins.add(`${jornada}:0`);
  const poe = () => cel.pg.evaluate((e) => { const k = Object.keys(localStorage).find((x) => x.endsWith("-jn-ev")); localStorage.setItem(k, JSON.stringify([e])); }, e0);
  await poe(); await cel.pg.reload(); await cel.w(2600); await cel.fecha(); await cel.jornada();
  if (bt) { confere(await cel.tem("#motCirc"), "o caso não se repetiu: a jornada velha não apareceu"); await cel.clica(bt); await cel.w(150); await cel.clica(bt); await cel.w(900); await cel.fecha(); }
  await cel.w(VOLTA); confere(!(await cel.tem("#motCirc")), "a jornada velha voltou"); await cel.pg.reload(); await cel.w(2600); await cel.fecha(); await cel.jornada(); confere(!(await cel.tem("#motCirc")), "voltou ao abrir de novo");
  const l = (servidor.preferencias.dados.motorista?.turnos || []).filter((t) => t.id === jornada); confere(l.length <= 1 || (comTurno && l.length === 2), "duplicou o turno: " + l.length);
}, comTurno ? { prefs: { ...PREFS_MOTORISTA, motorista: { ...PREFS_MOTORISTA.motorista, turnos: [...(PREFS_MOTORISTA.motorista?.turnos || []), { id: jornada, ini, fim: Date.now() - 1000, pausado: 0 }, { id: jornada, ini, fim, pausado: 0 }] } } } : {}); }
await testeDois("Dois aparelhos: encerrar com ganhos no celular lança uma vez só, e o tablet, com o formulário aberto, não lança de novo", async ({ cel, tab, servidor }) => {
  semeiaJornada(servidor, { horas: 4 });
  await cel.pg.reload(); await tab.pg.reload(); await cel.w(2500); await tab.w(2500);
  await cel.jornada(); await tab.jornada();
  confere(await cel.tem("#motCirc") && await tab.tem("#motCirc"), "a jornada que já rodava não apareceu nos dois aparelhos");
  // espera o aviso das 3 horas sem lançar (aparece sozinho) e abre o formulário de encerrar nos dois
  await tab.w(6500);
  await tab.pg.evaluate(() => document.getElementById("fxEncerra")?.click()); await tab.w(800);
  await cel.pg.evaluate(() => document.getElementById("fxEncerra")?.click()); await cel.w(800);
  confere(await tab.tem("#mtForm") && await cel.tem("#mtForm"), "o formulário de encerrar não abriu nos dois aparelhos");
  await tab.pg.locator("[data-app]").first().fill("120");   // o tablet já está digitando: a tela dele não pode ser trocada no meio
  await cel.pg.locator("[data-app]").first().fill("120"); await cel.clica("#mtForm button[type=submit]"); await cel.w(1500);
  confere(servidor.contagem("encerrar") === 1, "o celular não encerrou");
  await tab.w(VOLTA);   // o tablet confere e vê o encerramento, mas não redesenha enquanto a pessoa digita
  confere(await tab.tem("#mtForm"), "a tela do tablet foi trocada no meio da digitação");
  confere(servidor.lancamentos.filter((l) => l.tipo === "Receita").length === 1, "o celular não lançou o ganho (uma vez)");
  // o tablet (que não leu nada ainda) manda o dele
  await tab.clica("#mtForm button[type=submit]"); await tab.w(1800);
  confere(servidor.contagem("encerrar") === 1, "o banco ficou com " + servidor.contagem("encerrar") + " encerramentos");
  confere(servidor.lancamentos.filter((l) => l.tipo === "Receita").length === 1, "o ganho foi lançado " + servidor.lancamentos.filter((l) => l.tipo === "Receita").length + " vezes");
  confere(/já foi encerrada em outro aparelho/i.test(await tab.avisos()), "o tablet não explicou que a jornada já foi encerrada: " + await tab.avisos());
  confere(!(await tab.tem("#motCirc")) && !(await tab.tem("#mtForm")), "o tablet continuou com a jornada ou o formulário");
  const turnos = servidor.preferencias.dados.motorista?.turnos || [];
  confere(turnos.length === 1 && turnos[0].id === "aaaaaaaa-0000-4000-8000-000000000001", "o turno não ficou uma vez só, com o código da jornada: " + JSON.stringify(turnos.map((t) => t.id)));
});
await testeDois("Dois aparelhos: jornada esquecida desde ontem aparece nos dois e o tablet encerra; o celular acompanha", async ({ cel, tab, servidor }) => {
  semeiaJornada(servidor, { horas: 21, ganho: 95, ganhoHaHoras: 12 });
  await cel.pg.reload(); await tab.pg.reload(); await cel.w(2500); await tab.w(2500);
  await cel.jornada(); await tab.jornada();
  confere(await cel.tem(".mot-esquecida") && await tab.tem(".mot-esquecida"), "o aviso de jornada esquecida não apareceu nos dois aparelhos");
  confere(/Jornada rodando em outro aparelho/.test(await tab.texto(".jn-nuvem")), "sem o aviso de outro aparelho");
  await tab.pg.evaluate(() => document.getElementById("motEsqEncerra")?.click()); await tab.w(1500);
  confere(servidor.contagem("encerrar") === 1, "o tablet não encerrou a jornada esquecida");
  const fim = servidor.eventos.find((e) => e.tipo === "encerrar").dados.fim;
  confere(Math.abs(fim - (Date.now() - 12 * 3600000)) < 120000 || fim <= Date.now(), "o fim da jornada esquecida ficou no futuro");
  await tab.fecha();
  await cel.w(VOLTA);
  confere(!(await cel.tem("#motCirc")) && !(await cel.tem(".mot-esquecida")), "o celular continuou com a jornada esquecida depois de encerrada no tablet");
});
await testeDois("Dois aparelhos: tocar em Iniciar com uma jornada já rodando no outro aparelho mostra a que já existe, sem criar outra", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  await cel.inicia();
  confere(servidor.contagem("iniciar") === 1, "o celular não iniciou");
  confere(await tab.tem("#motIniciar"), "o tablet (ainda sem ter conferido) devia mostrar o Iniciar");
  await tab.pg.evaluate(() => document.getElementById("motIniciar")?.click()); await tab.w(1800);
  confere(servidor.contagem("iniciar") === 1, "o tablet criou uma segunda jornada: " + servidor.contagem("iniciar"));
  confere(await tab.tem("#motCirc"), "o tablet não passou a mostrar a jornada que já rodava");
  confere(/já tem uma jornada rodando em outro aparelho/i.test(await tab.avisos()), "o tablet não explicou: " + await tab.avisos());
});
await testeDois("Dois aparelhos: descartar a jornada e Desfazer: o outro aparelho a vê voltar, com o mesmo relógio", async ({ cel, tab, servidor }) => {
  await cel.jornada(); await tab.jornada();
  await cel.inicia(); await tab.w(VOLTA); await cel.w(1500);
  await cel.clica("#motDescarta"); await cel.w(200); await cel.clica("#motDescarta"); await cel.w(900);
  confere(servidor.contagem("descartar") === 1, "o banco não recebeu o descarte");
  await tab.w(VOLTA);
  confere(!(await tab.tem("#motCirc")), "o tablet continuou com a jornada depois do descarte no celular");
  confere(/descartada em outro aparelho/i.test(await tab.avisos()), "o tablet não avisou o descarte: " + await tab.avisos());
  await cel.pg.evaluate(() => [...document.querySelectorAll("#toast button")].find((b) => /Desfazer/.test(b.textContent))?.click()); await cel.w(900);
  confere(await cel.tem("#motCirc"), "o Desfazer não trouxe a jornada de volta no celular");
  confere(servidor.contagem("reabrir") === 1, "o banco não recebeu o Desfazer");
  await tab.w(VOLTA);
  confere(await tab.tem("#motCirc"), "o tablet não viu a jornada voltar");
  const [a, b] = await Promise.all([cel.cron(), tab.cron()]);
  confere(Math.abs(a - b) <= 3000 && a > 3000, `depois do Desfazer os cronômetros não batem (celular ${a}, tablet ${b})`);
});
await testeDois("Dois aparelhos: banco sem o arquivo jornada-nuvem.sql: a jornada funciona como sempre, sem aviso de erro", async ({ cel, servidor }) => {
  await cel.jornada();
  await cel.inicia();
  confere(await cel.tem("#motCirc"), "a jornada não começou com o banco sem as tabelas novas");
  await cel.clica("#motCirc"); await cel.w(500);
  confere(/pausada/i.test(await cel.texto(".mot-estado")), "a pausa não funcionou sem as tabelas");
  await cel.w(VOLTA);
  confere(!(await cel.tem(".jn-nuvem")), "apareceu aviso de nuvem com o banco sem as tabelas");
  confere(!(await cel.pg.locator("#banner:visible, .banner:visible").count()) || !/erro|não foi possível/i.test(await cel.pg.locator(".banner:visible").first().innerText().catch(() => "")), "apareceu banner de erro");
  await cel.clica("#motCirc"); await cel.w(300); await cel.clica("#motParar"); await cel.w(200); await cel.clica("#motParar"); await cel.w(900);
  confere(!(await cel.tem("#motCirc")), "não deu para encerrar sem as tabelas");
  confere(servidor.eventos.length === 0, "gravou evento sem as tabelas");
}, { sql: false });

// ---------- v370: a jornada e as contas andam juntas ----------
const V370 = "/tmp/v370"; fs.mkdirSync(V370, { recursive: true });
const DM = "cg-demo-mot-v2";
/** Muda os dados da demonstração do motorista (e o lado do app) e recarrega. `fn` roda dentro da página com `d` (os dados) e `agora`. */
async function injetaMot(pg, w, fn, modo = "fin") {
  await w(2500);
  await pg.evaluate(([f, md]) => { localStorage.setItem("cg-modo-app", md); const d = JSON.parse(localStorage.getItem("cg-demo-mot-v2")); new Function("d", "agora", f)(d, Date.now()); localStorage.setItem("cg-demo-mot-v2", JSON.stringify(d)); }, [fn, modo]);
  await pg.goto(BASE + "#motorista"); await pg.evaluate(() => location.reload()).catch(() => {}); await w(2500);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1200);
}
const dadosMot = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem("cg-demo-mot-v2")));
const SEM_JORNADA = "d.prefs.motorista.ativo = null; d.prefs.motorista.turnos = []; d.lancamentos = d.lancamentos.filter((x) => !/^(Ganhos|Corridas):/i.test(x.descricao));";
await teste("v370 Finanças: ganho da jornada não lançado vira faixa 'ainda não lançado' (Início e Extrato), não entra no Livre, e Lançar tem Desfazer", "#motorista", async ({ pg, w, clica, aviso }) => {
  await injetaMot(pg, w, SEM_JORNADA + ' d.prefs.motorista.ativo = { id: "ja1", ini: agora - 3 * 3600000, pausado: 0, pausaIni: null, categoria: "UberX", parcialApps: { uber: 120, "99": 40 }, parcial: 160, parcialEm: agora };');
  const livre0 = limpa(await pg.locator("#resumo .hero").first().innerText());
  const faixa = limpa(await pg.locator(".ganho-pendente").first().innerText());
  confere(/Jornada de hoje: R\$ ?160,00 ainda não lançado/.test(faixa), "a faixa do Início está errada: " + faixa);
  await pg.screenshot({ path: V370 + "/1-faixa-inicio.png" });
  await clica('#bnav [data-nav="l"]'); await w(900);
  confere(await pg.locator("#pane-l .ganho-pendente").count(), "o Extrato não mostrou a faixa");
  await pg.screenshot({ path: V370 + "/1-faixa-extrato.png" });
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  await clica(".ganho-pendente"); await w(500);
  confere(/Lançar R\$ ?160,00/.test(limpa(await pg.locator("#dlg").innerText())), "o toque na faixa não abriu o lançamento");
  await pg.screenshot({ path: V370 + "/1-lancar.png" });
  await clica("#gpLanca"); await w(1000);
  let d = await dadosMot(pg);
  const g = d.lancamentos.filter((x) => /^Ganhos:/.test(x.descricao));
  confere(g.length === 1 && g[0].valor === 160 && g[0].data === "2026-11-14", "o ganho não foi lançado: " + JSON.stringify(g));
  confere(!(await pg.locator(".ganho-pendente").count()) || !/ainda não lançado/.test(limpa(await pg.locator(".ganho-pendente").first().innerText())), "a faixa continuou depois de lançar");
  confere(limpa(await pg.locator("#resumo .hero").first().innerText()) !== livre0, "o Livre não mudou depois de lançar (era " + livre0 + ")");
  await pg.evaluate(() => [...document.querySelectorAll("#toast button")].find((b) => /Desfazer/.test(b.textContent))?.click()); await w(1000);
  d = await dadosMot(pg);
  confere(!d.lancamentos.some((x) => /^Ganhos:/.test(x.descricao)) && d.prefs.motorista.ativo.parcialApps.uber === 120, "o Desfazer não devolveu como estava");
});
await teste("v370 Finanças: sem ganho anotado a faixa pergunta 'Quanto você fez hoje?'", "#motorista", async ({ pg, w }) => {
  await injetaMot(pg, w, SEM_JORNADA + ' d.prefs.motorista.ativo = { id: "ja2", ini: agora - 3600000, pausado: 0, pausaIni: null, categoria: "UberX" };');
  confere(/Quanto você fez hoje\?/.test(limpa(await pg.locator(".ganho-pendente").first().innerText())), "a faixa não perguntou");
});
const COM_ENTRADA = SEM_JORNADA + ` d.lancamentos.push({ id: "lg1", data: "2026-11-14", tipo: "Receita", categoria: "Renda extra", descricao: "Ganhos: Uber + 99", forma: "", valor: 260 });
  d.prefs.motorista.turnos = [{ id: "tj1", ini: agora - 6 * 3600000, fim: agora - 3600000, pausado: 0, apps: { uber: 200, "99": 60 }, viagensApp: {}, gastos: {}, viagens: 10, km: 80, comb: 0, rid: "lg1", cids: [], categoria: "UberX" }];`;
await teste("v370 Extrato muda a jornada: editar o valor, excluir a entrada e Desfazer", "#motorista", async ({ pg, w, clica }) => {
  await injetaMot(pg, w, COM_ENTRADA);
  await clica('#bnav [data-nav="l"]'); await w(900);
  await clica('[data-ed="lg1"]'); await w(600);
  await pg.locator("#eValor").fill("300"); await clica('#edForm button[type="submit"]'); await w(900);
  let d = await dadosMot(pg), t = d.prefs.motorista.turnos[0];
  confere(Math.round((t.apps.uber + t.apps["99"]) * 100) === 30000 && d.lancamentos.find((x) => x.id === "lg1").valor === 300, "editar no Extrato não mudou a jornada: " + JSON.stringify(t.apps));
  await clica('[data-ed="lg1"]'); await w(600); await clica("#eExcluir"); await clica("#eExcluir"); await w(900);
  d = await dadosMot(pg); t = d.prefs.motorista.turnos[0];
  confere(!d.lancamentos.some((x) => x.id === "lg1") && t.semGanho && !Object.keys(t.apps).length, "excluir a entrada não deixou a jornada sem ganho lançado: " + JSON.stringify(t));
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  confere(/Faltam os ganhos de hoje/.test(limpa(await pg.locator(".ganho-pendente").first().innerText())), "a jornada sem ganho não apareceu como pendente");
  await pg.screenshot({ path: V370 + "/2-jornada-sem-ganho.png" });
  await pg.evaluate(() => [...document.querySelectorAll("#toast button")].find((b) => /Desfazer/.test(b.textContent))?.click()); await w(1000);
  d = await dadosMot(pg); t = d.prefs.motorista.turnos[0]; const nova = d.lancamentos.find((x) => /^Ganhos:/.test(x.descricao));
  confere(nova && t.rid === nova.id && (t.apps.uber + t.apps["99"]) === 300, "o Desfazer não religou a entrada à jornada: " + JSON.stringify([t, nova]));
});
await teste("v370 Saque: Transferência de valor maior que o ganho ainda não sacado pergunta e divide em saque + entrada nova", "#motorista", async ({ pg, w, clica }) => {
  await injetaMot(pg, w, COM_ENTRADA);
  await clica('#bnav [data-nav="mais"]'); await w(600);
  await pg.locator("#fValor").fill("400"); await pg.locator("#fDesc").fill("Transferência Nubank");
  await pg.evaluate(() => document.querySelector('#tipoSeg [data-t="Receita"]').click()); await w(400);
  await clica("#fOk"); await w(800);
  const t = limpa(await pg.locator("#dlg").innerText());
  confere(/É um saque\?/.test(t) && /Dividir: R\$ ?260,00 saque \+ R\$ ?140,00 entrada/.test(t), "a pergunta não apareceu: " + t.slice(0, 200));
  await pg.screenshot({ path: V370 + "/3-saque.png" });
  await clica("#sqDivide"); await w(1500);
  const d = await dadosMot(pg), novos = d.lancamentos.filter((x) => /Transfer/.test(x.descricao));
  confere(novos.length === 2 && novos.some((x) => x.forma === "Saque" && x.valor === 260) && novos.some((x) => x.forma !== "Saque" && x.valor === 140), "não dividiu: " + JSON.stringify(novos));
  await pg.evaluate(() => [...document.querySelectorAll("#toast button")].find((b) => /Desfazer/.test(b.textContent))?.click()); await w(1200);
  confere(!(await dadosMot(pg)).lancamentos.some((x) => /Transfer/.test(x.descricao)), "o Desfazer não levou as duas linhas");
});
await teste("v370 Pagar conta lançando gasto: 'Isso paga a conta?' Sim marca paga sem duplicar, com Desfazer", "#motorista", async ({ pg, w, clica }) => {
  await injetaMot(pg, w, SEM_JORNADA + ` d.fixos.push({ id: "fx-alu", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 20, valor: 1200, desde: "2026-01-01", ate: null, forma: "Pix" }); d.pagos = (d.pagos || []).filter((p) => p.fixo_id !== "fx-alu");`);
  const antes = (await dadosMot(pg)).lancamentos.length;
  await clica('#bnav [data-nav="mais"]'); await w(600);
  await pg.locator("#fValor").fill("1300"); await pg.locator("#fDesc").fill("Aluguel"); await clica("#fOk"); await w(800);
  if (await pg.locator("#vaSim").count()) { await clica("#vaSim"); await w(800); }   // "Confira o valor": está certo
  const t = limpa(await pg.locator("#dlg").innerText());
  confere(/Isso paga a conta Aluguel\?/.test(t), "não perguntou: " + t.slice(0, 160));
  await pg.screenshot({ path: V370 + "/6-paga-conta.png" });
  await clica("#cfSim"); await w(900);
  let d = await dadosMot(pg);
  confere(d.lancamentos.length === antes && (d.pagos || []).some((p) => p.fixo_id === "fx-alu"), "Sim não marcou paga sem criar o gasto");
  await pg.evaluate(() => [...document.querySelectorAll("#toast button")].find((b) => /Desfazer/.test(b.textContent))?.click()); await w(1200);
  confere(!((await dadosMot(pg)).pagos || []).some((p) => p.fixo_id === "fx-alu"), "o Desfazer não tirou a marca de paga");
});
await teste("v370 Contas: com outro mês escolhido, o Falta pagar de Contas bate com o Início e o Extrato daquele mês", "#motorista", async ({ pg, w, clica }) => {
  await injetaMot(pg, w, SEM_JORNADA);
  const mes = await pg.evaluate(() => { const b = [...document.querySelectorAll("#mesesNoTopo [data-mes], [data-mes]")].find((x) => x.dataset.mes && x.dataset.mes < "2026-11"); return b?.dataset.mes || ""; });
  confere(mes, "não achei um mês anterior para escolher");
  await pg.evaluate((m) => document.querySelector(`[data-mes="${m}"]`).click(), mes); await w(900);
  const valor = async (sel) => pg.locator(sel).first().getAttribute("data-falta-pagar", { timeout: 4000 }).catch(() => null);
  const ini = await valor('#app [data-fn="contas"] [data-falta-pagar]');
  await clica('#bnav [data-nav="l"]'); await w(900);
  const ext = await valor(".ext-num[data-falta-pagar]");
  await clica('#bnav [data-nav="inicio"]'); await w(700);
  await pg.evaluate(() => document.querySelector('[data-fn="contas"]')?.click()); await w(900);
  const cts = await valor(".cta-total[data-falta-pagar]"), tit = limpa(await pg.locator("#venc .sec-head h2").first().innerText().catch(() => ""));
  await pg.screenshot({ path: V370 + "/7-contas-mes.png" });
  confere(/^Contas de /.test(tit), "o título de Contas não é do mês escolhido: " + tit);
  confere((ini ?? "0") === (ext ?? "0") && (ext ?? "0") === (cts ?? "0"), `Falta pagar de ${mes}: Início ${ini}, Extrato ${ext}, Contas ${cts}`);
});
await teste("v370 'Entra' e 'Previsão do mês' são iguais em Finanças e em Motorista", "#motorista", async ({ pg, w, clica }) => {
  const lê = async () => limpa(await pg.locator(".proj-nums").first().innerText().catch(() => ""));
  await injetaMot(pg, w, "", "fin"); const fin = await lê();
  await injetaMot(pg, w, "", "mot"); const mot = await lê();
  confere(fin && fin === mot, `Entra/Previsão diferentes: Finanças "${fin}" e Motorista "${mot}"`);
  await pg.screenshot({ path: V370 + "/5-motorista.png" });
});
await teste("v370 O km do painel anda com os km das jornadas (e dá para corrigir)", "#motorista", async ({ pg, w, clica }) => {
  await injetaMot(pg, w, SEM_JORNADA + ` d.prefs.motorista.painel = { odo: 84000, em: agora - 5 * 86400000 }; d.prefs.motorista.turnos = [{ id: "tk1", ini: agora - 3 * 86400000, fim: agora - 3 * 86400000 + 3600000, pausado: 0, apps: { uber: 100 }, viagensApp: {}, gastos: {}, viagens: 5, km: 120, comb: 0, rid: null, cids: [], categoria: "UberX" }];`, "mot");
  await clica('#bnav [data-nav="mot"]'); await w(900);
  await pg.evaluate(() => [...document.querySelectorAll("[data-mot-aba]")].find((b) => /carro/i.test(b.textContent))?.click()); await w(700);
  const t = limpa(await pg.locator("body").innerText());
  confere(/84\.120/.test(t) && /Estimado/.test(t), "o km do painel não somou os km da jornada: " + (t.match(/Km do painel[\s\S]{0,120}/) || [""])[0]);
  await pg.screenshot({ path: V370 + "/8-km-painel.png" });
});


// ---------- v371: a aba lateral do Android (js/aba.js). O app Android é um site dentro de um app: o pedido é um endereço intent://aba e a resposta volta em &ab=. SO="aba lateral" npm run telas ----------
const garantes = (l) => l.filter((x) => x.host === "aba" && x.q.acao === "garante");
await testeDois("Aba lateral: jornada iniciada no tablet chega ao celular (Android) sem chamar a tela do Android; a aba só vem se a pessoa pedir ali", async ({ cel, tab }) => {
  await cel.jornada(); await tab.jornada();
  confere(!(await cel.intents()).some((x) => x.host === "aba"), "o celular pediu a aba sem jornada nenhuma");
  await tab.inicia(); await cel.w(VOLTA);
  confere(await cel.tem("#motCirc"), "a jornada do tablet não chegou ao celular");
  await cel.clica("#motCirc ~ *, body"); await cel.pg.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await cel.w(600);
  confere(!(await cel.intents()).length, "o celular que só acompanha chamou a tela do Android (o app parece fechar): " + JSON.stringify(await cel.intents()));
  confere(/roda no outro celular/.test(await cel.texto(".jn-aba")), "não ofereceu usar a aba neste celular: " + await cel.texto(".jn-aba"));
  await tab.clica("#motCirc"); await cel.w(VOLTA); await tab.clica("#motCirc"); await cel.w(VOLTA);
  confere(!(await cel.intents()).length, "pausar no outro aparelho chamou a tela do Android neste");
  await cel.clica("[data-aba-liga]"); await cel.w(400);
  const g = await cel.intents();
  confere(g.length === 1 && g[0].q.acao === "liga" && Number(g[0].q.ini) > 0, "pedir a aba aqui não mandou o pedido: " + JSON.stringify(g));
  confere(!(await tab.intents()).length, "o tablet (sem Android) mandou pedido de aba");
  confere(!(await tab.tem(".jn-aba")), "o navegador comum mostrou o quadro da aba lateral");
}, { android: ["celular"] });
await testeDois("Aba lateral: pausar e continuar em outro aparelho pede a aba de novo (a aba pausada volta ao continuar); encerrar manda o estado sem jornada", async ({ cel, tab }) => {
  await cel.jornada(); await tab.jornada();
  await tab.inicia(); await cel.w(VOLTA);
  await cel.clica("[data-aba-liga]"); await cel.w(400);   // este celular assume a jornada: daqui em diante a aba dele acompanha
  const n0 = garantes(await cel.intents()).length;
  await tab.clica("#motCirc"); await cel.w(VOLTA);
  const g1 = garantes(await cel.intents());
  confere(g1.length > n0 && g1.at(-1).q.pausaIni !== "0", "pausar no tablet não gerou novo pedido de aba com a pausa: " + JSON.stringify(g1.at(-1)?.q));
  await tab.clica("#motCirc"); await cel.w(VOLTA);
  const g2 = garantes(await cel.intents());
  confere(g2.length > g1.length && g2.at(-1).q.pausaIni === "0", "continuar no tablet não gerou novo pedido de aba");
  await tab.clica("#motParar"); await tab.w(200); await tab.clica("#motParar"); await tab.w(1200); await cel.w(VOLTA);
  const f = (await cel.intents()).at(-1);
  confere(f.host === "estado" && f.q.ini === "0", "a jornada acabou em outro aparelho e o celular não avisou a aba (último pedido: " + JSON.stringify(f) + ")");
}, { android: ["celular"] });
await testeDois("Aba lateral: iniciar pelo celular (Android) ainda liga a aba, e voltar ao app não duplica o pedido na hora", async ({ cel }) => {
  await cel.jornada(); await cel.inicia(); await cel.w(1500);
  const l = await cel.intents(), b = l.filter((x) => x.host === "bolha");
  confere(b.length === 1 && Number(b[0].q.ini) > 0, "iniciar no celular não ligou a aba: " + JSON.stringify(l.map((x) => x.host)));
  await cel.pg.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await cel.w(500);
  confere(!garantes(await cel.intents()).length, "pediu a aba de novo logo depois de ligar à mão");
}, { android: ["celular"] });
for (const [estado, esperaTexto, esperaBotoes] of [["ligada", /A aba lateral está ligada\./, ["Ligar de novo a aba lateral", "Desligar a aba lateral"]], ["desligada", /A aba lateral está desligada\./, ["Ligar a aba lateral"]], ["sem_permissao", /Falta permitir exibir sobre outros apps/, ["Abrir a configuração"]]]) {
  await testeDois(`Aba lateral: estado ${estado} na tela Jornada, com os botões de 44 px e sem problema de acessibilidade`, async ({ cel }) => {
    await cel.jornada(); await cel.inicia(); await cel.w(1500);
    const ini = (await cel.intents()).find((x) => x.host === "bolha").q.ini;
    await cel.pg.goto(BASE + `?atalho=jornada&ab=${estado}&ini=${ini}&le=1`); await cel.w(2600);   // o Android respondendo
    confere(await cel.tem(".jn-aba"), "o quadro da aba lateral não apareceu na Jornada");
    const t = await cel.texto(".jn-aba");
    confere(esperaTexto.test(t), `texto do estado ${estado}: ${t}`);
    const bts = await cel.pg.locator(".jn-aba button").allInnerTexts();
    confere(JSON.stringify(bts.map(limpa)) === JSON.stringify(esperaBotoes), `botões do estado ${estado}: ${JSON.stringify(bts)}`);
    confere((await tamanhoDoToque(cel.pg, ".jn-aba button")).every((n) => n >= 44), "botão da aba com menos de 44 px");
    confere(!(await cel.pg.url()).includes("ab="), "o &ab= ficou no endereço");
    await cel.pg.addScriptTag({ content: AXE }); const g = await AX_GRAVES(cel.pg); confere(!g.length, "problema de acessibilidade " + g.join("; "));
    if (process.env.PRINTS) await cel.pg.screenshot({ path: `${process.env.PRINTS}/aba-${estado}.png` });
  }, { android: ["celular"] });
}
await testeDois("Aba lateral: Ligar manda o pedido ao Android; Desligar manda o pedido, e o pedido automático não religa nesta jornada", async ({ cel }) => {
  await cel.jornada(); await cel.inicia(); await cel.w(1500);
  const ini = (await cel.intents()).find((x) => x.host === "bolha").q.ini;
  await cel.pg.goto(BASE + `?atalho=jornada&ab=desligada&ini=${ini}`); await cel.w(2600);
  await cel.pg.evaluate(() => sessionStorage.removeItem("__i"));
  await cel.clica("[data-aba-liga]"); await cel.w(300);
  const l = await cel.intents();
  confere(l.length === 1 && l[0].host === "aba" && l[0].q.acao === "liga" && l[0].q.ini === ini, "Ligar a aba lateral não mandou o pedido certo: " + JSON.stringify(l));
  await cel.pg.goto(BASE + `?atalho=jornada&ab=ligada&ini=${ini}`); await cel.w(2600);
  await cel.pg.evaluate(() => sessionStorage.removeItem("__i"));
  await cel.clica("[data-aba-desliga]"); await cel.w(300);
  const d = await cel.intents();
  confere(d.length === 1 && d[0].q.acao === "desliga" && d[0].q.ini === ini, "Desligar não mandou o pedido certo: " + JSON.stringify(d));
  await cel.pg.goto(BASE + `?atalho=jornada&ab=desligada&ini=${ini}`); await cel.w(2600);   // o app abre de novo: com a aba desligada de propósito, não pede
  await cel.pg.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await cel.clica("body"); await cel.w(2200);
  confere(!garantes(await cel.intents()).length, "o pedido automático religou a aba que a pessoa desligou");
}, { android: ["celular"] });
await testeDois("Aba lateral: com a resposta 'sem permissão' o app mostra o aviso e o botão abre a configuração (pedido liga)", async ({ cel }) => {
  await cel.jornada(); await cel.inicia(); await cel.w(1500);
  const ini = (await cel.intents()).find((x) => x.host === "bolha").q.ini;
  await cel.pg.goto(BASE + `?atalho=jornada&ab=ligada&ini=${ini}&le=0`); await cel.w(2600);   // v414: a leitura desligada aparece com o botão que resolve
  confere(/leitura está desligada/.test(await cel.pg.locator(".jn-aba").innerText()), "não avisou que a leitura está desligada");
  await cel.clica("[data-leitura-liga]"); await cel.w(300);
  confere((await cel.intents()).some((x) => x.host === "aba" && x.q.acao === "permissoes"), "o botão não pediu para ligar a leitura");
  await cel.pg.goto(BASE + `?atalho=jornada&ab=sem_permissao&ini=${ini}&le=0`); await cel.w(2600);
  confere(/Falta permitir exibir sobre outros apps/.test(await cel.avisos()), "não apareceu o aviso de falta de permissão: " + await cel.avisos());
  await cel.pg.evaluate(() => sessionStorage.removeItem("__i"));
  await cel.clica("[data-aba-liga]"); await cel.w(300);
  const l = await cel.intents();
  confere(l.length === 1 && l[0].q.acao === "liga", "o botão Abrir a configuração não pediu ao Android: " + JSON.stringify(l));
}, { android: ["celular"] });

// ---------- v372: cada valor no dia certo do app. SO="v372" npm run telas ----------
const guardado372 = (pg) => pg.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join("\n"));
const entradas372 = async (pg, desc) => (((await guardado372(pg)).match(new RegExp(`"descricao":"${desc}"`, "g")) || []).length);
const jornadaAberta372 = async (pg, w, ini, extra) => {
  await pg.evaluate(([ini2, ex]) => { const k = "cg-demo-mot-v2", d = JSON.parse(localStorage.getItem(k)); d.prefs.motorista.ativo = { ini: Date.now() - ini2, parcial: 0, antes: [], pausado: 0, pausaIni: null, categoria: "UberX", ...ex }; localStorage.setItem(k, JSON.stringify(d)); localStorage.removeItem("cg-fimj-pergunta"); }, [ini, extra]);
  await pg.goto(BASE); await w(1500);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 1500 }).catch(() => {}); await w(1500);
};
/** Abre o cenário do dono: jornada do Uber de 22:00 de 14/11 às 05:00 de 15/11, com R$ 150 anotados, e encerra. */
const uber372 = async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  const agora = await pg.evaluate(() => Date.now());
  await jornadaAberta372(pg, w, 7 * 3600000, { parcialApps: { uber: 150 }, parcial: 150, parcialEm: agora - 600000 });
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await encerra363(pg, w, clica);
};
const tostada372 = (pg) => pg.evaluate(() => document.getElementById("toast")?.textContent || "");
await teste("v372 encerrar: pergunta Você fez R$ __ na Uber?, divide no corte das 04:00, lança com um toque e o Extrato e a Jornada explicam o dia", "#motorista", async (t) => {
  const { pg, w, clica } = t; await uber372(t);
  const txt = await dlgAberto(pg);
  confere(/Você fez R\$/.test(txt) && /na Uber\?/.test(txt), "faltou a pergunta Você fez R$ __ na Uber?: " + txt.slice(0, 200));
  confere((await pg.locator("#fjv-uber").inputValue()) === "150,00", "o campo não veio preenchido com o ganho anotado: " + (await pg.locator("#fjv-uber").inputValue()));
  confere(/Quanto disso foi depois das 04:00\?/.test(txt) && /Não sei: dividir pelas horas/.test(txt), "faltou a pergunta do corte: " + txt.slice(0, 300));
  confere(/Divido pelas horas: R\$ ?128,\d\d no dia 14\/11 e R\$ ?21,\d\d no dia 15\/11/.test(limpa(await pg.locator("[data-fj-p]").first().innerText())), "a divisão pelas horas não apareceu: " + limpa(await pg.locator("[data-fj-p]").first().innerText()));
  await pg.locator("#fjd-uber").fill("40"); await w(200);
  confere(/R\$ ?110,00 no dia 14\/11 e R\$ ?40,00 no dia 15\/11/.test(limpa(await pg.locator("[data-fj-p]").first().innerText())), "a divisão informada não apareceu");
  confere(!(await pg.locator('#dlg input[type="date"]').count()), "a pessoa não deve escolher data");
  const alt = await pg.locator(".fj-lanca").evaluate((e) => e.getBoundingClientRect().height); confere(alt >= 44, "o botão Lançar ficou com " + alt + " px");
  await pg.addScriptTag({ content: AXE });
  { const grave = await pg.evaluate(async () => (await axe.run("#dlg", { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id} (${v.nodes[0].target.join(" ")})`)); confere(!grave.length, "axe na pergunta: " + grave.join("; ")); }
  await pg.screenshot({ path: "/tmp/v372/1-pergunta-ao-encerrar.png" });
  await clica(".fj-lanca"); await w(1000);
  confere(/Lançado: R\$ ?150,00 \(R\$ ?110,00 no dia 14\/11 e R\$ ?40,00 no dia 15\/11\)/.test(limpa(await tostada372(pg))), "o aviso não disse os dois dias: " + await tostada372(pg));
  confere((await entradas372(pg, "Ganhos: Uber")) === 2, "devia haver 2 entradas Ganhos: Uber, uma por dia: " + (await entradas372(pg, "Ganhos: Uber")));
  await pg.screenshot({ path: "/tmp/v372/2-lancado-com-desfazer.png" });
  await clica('#bnav [data-nav="l"]'); await w(900);
  confere(/Uber de ontem \(feito até as 04:00 de hoje\)/.test(limpa(await pg.locator("#pane-l").innerText())), "o Extrato não explicou o dia do Uber: " + limpa(await pg.locator("#pane-l").innerText()).slice(0, 400));
  await pg.screenshot({ path: "/tmp/v372/3-extrato-frase-do-dia.png" });
  await clica('#bnav [data-nav="mot"]'); await w(700); await clica('[data-mot-aba="resumo"]'); await w(600); await clica('[data-mot-sub="jornadas"]'); await w(800);
  confere(/Uber de ontem \(feito até as 04:00 de hoje\)/.test(limpa(await pg.locator("#pane-mot").innerText())), "Minhas jornadas não explicou o dia do Uber: " + limpa(await pg.locator("#pane-mot").innerText()).slice(0, 300));
  await pg.screenshot({ path: "/tmp/v372/4-jornada-frase-do-dia.png" });
}, "2026-11-15T05:00:00");
await teste("v372 encerrar: Desfazer devolve tudo (entradas somem e a faixa 'ainda não lançado' volta)", "#motorista", async (t) => {
  const { pg, w, clica } = t; await uber372(t);
  await clica(".fj-lanca"); await w(1000);
  confere((await entradas372(pg, "Ganhos: Uber")) === 2, "não lançou as 2 entradas");
  await pg.evaluate(() => document.querySelector("#toast .toast-acao")?.click()); await w(1200);
  confere((await entradas372(pg, "Ganhos: Uber")) === 0, "o Desfazer não apagou as entradas: " + (await entradas372(pg, "Ganhos: Uber")));
  await clica('#bnav [data-nav="l"]'); await w(900);
  confere(/Jornada de (hoje|ontem): R\$ ?150,00 ainda não lançado/.test(limpa(await pg.locator("#pane-l").innerText())), "depois do Desfazer a faixa 'Jornada de ontem: R$ 150,00 ainda não lançado' devia voltar: " + limpa(await pg.locator("#pane-l").innerText()).slice(0, 300));
}, "2026-11-15T05:00:00");
await teste("v372 encerrar: Depois não lança nada e a faixa 'ainda não lançado' continua; lançar de novo não duplica", "#motorista", async (t) => {
  const { pg, w, clica } = t; await uber372(t);
  await clica("#dlg [data-close]"); await w(500);
  confere((await entradas372(pg, "Ganhos: Uber")) === 0, "Depois não devia lançar nada");
  await clica('#bnav [data-nav="l"]'); await w(900);
  confere(/Jornada de (hoje|ontem): R\$ ?150,00 ainda não lançado/.test(limpa(await pg.locator("#pane-l").innerText())), "a faixa 'Jornada de ontem: R$ 150,00 ainda não lançado' devia continuar depois de Depois: " + limpa(await pg.locator("#pane-l").innerText()).slice(0, 300));
}, "2026-11-15T05:00:00");
await teste("v372 jornada de ontem aberta: avisa ao abrir o app, Encerrar às HH:MM (último ganho anotado) e abre a pergunta dos ganhos", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  const agora = await pg.evaluate(() => Date.now());
  await jornadaAberta372(pg, w, 11 * 3600000, { parcialApps: { uber: 90 }, parcial: 90, parcialEm: agora - 8 * 3600000 });   // começou 22:00 de 14/11, último ganho às 01:00; agora 09:00
  await pg.clock.fastForward("00:00:10"); await w(900);
  const t = await dlgAberto(pg);
  confere(/Sua jornada de ontem ainda está aberta/.test(t), "faltou o aviso da jornada de ontem: " + t.slice(0, 200));
  confere(/Encerrar às 01:00/.test(t) && /Continuar/.test(t), "faltou Encerrar às 01:00 e Continuar: " + t);
  await pg.screenshot({ path: "/tmp/v372/5-jornada-de-ontem-aberta.png" });
  await clica("#pfEncerra"); await w(1000);
  const p = await dlgAberto(pg);
  confere(/Você fez R\$/.test(p) && (await pg.locator("#fjv-uber").inputValue()) === "90,00", "ao encerrar não abriu a pergunta dos ganhos: " + p.slice(0, 200));
  confere(!/Quanto disso foi depois das 04:00/.test(p), "a jornada de 22:00 à 01:00 não passa das 04:00: não devia perguntar o corte");
  await pg.screenshot({ path: "/tmp/v372/6-pergunta-depois-de-encerrar-ontem.png" });
}, "2026-11-15T09:00:00");

// ---------- v403: todas as funções à vista em Finanças e Motorista. SO="v403" npm run telas ----------
for (const modo of ["#demo", "#motorista"]) for (const parte of [0, 1, 2]) await teste(`v403: cada função do Mais abre (${modo}, parte ${parte + 1})`, modo, async ({ pg, w, clica }) => {
  const abreMais = async () => { await pg.evaluate(() => { const d = document.getElementById("dlg"); if (d.open) d.close(); }); await w(150); await pg.evaluate(() => document.querySelector('#bnav [data-nav="menu"]').click()); await w(300); };
  await clica('#bnav [data-nav="inicio"]'); await w(400); await pg.locator("[data-tudo]").click(); await w(500);
  const ids = await pg.locator("#mais .mais-tile").evaluateAll((l) => l.map((b) => (b.dataset.mais ? `[data-mais="${b.dataset.mais}"]` : `[data-assunto="${b.dataset.assunto}"]`)));
  confere(ids.length >= 45 && new Set(ids).size === ids.length, "faltam funções ou alguma está repetida: " + ids.length);
  for (const id of ids.filter((x, i) => i % 3 === parte && !/btnSair|btnInstall/.test(x))) {
    await abreMais(); await pg.evaluate((q) => document.querySelector("#mais .mais-tile" + q).click(), id); await w(300);
    confere(await pg.evaluate(() => document.getElementById("app").dataset.view !== "mais" || document.getElementById("dlg").open), "não abriu: " + id);
  }
});
await teste("v403: o filtro do Mais explica cada função e nada passa da largura", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(500); await clica('#mais [data-mfiltro="mot"]'); await w(300);
  confere(await pg.locator("#mais .mais-grupo").count() === 1 && await pg.locator("#mais .mais-tile small").count() === await pg.locator("#mais .mais-tile").count(), "no filtro, faltou a explicação");
  confere(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "a tela balança para os lados");
});
// ---------- v374: Cor do app (Claro marinho, Azul-noite, Preto e azul, Automático). SO="v374" npm run telas ----------
await teste("v374: Mais começa com Cor do app; tocar numa bolinha troca a cor na hora e guarda a escolha", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600);
  confere(/Cor do app: Claro marinho/.test(limpa(await pg.locator("#mais .mais-cor summary").innerText())), "o Mais não começa com a Cor do app (ou o padrão não é o Claro marinho)");
  confere(await pg.evaluate(() => { const c = document.querySelector("#mais .mais-cor"), b = document.querySelector("#mais .mais-essenciais"); return Boolean(c.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); }), "a Cor do app não vem antes dos botões do Mais");
  if (await pg.locator("#mais .mais-cor:not([open]) summary").count()) { await clica("#mais .mais-cor summary"); await w(300); }   // v395: fica recolhida, abre com um toque
  for (const [v, nome] of [["noite", "Azul-noite"], ["preto", "Preto e azul"], ["claro", "Claro marinho"]]) {
    await clica(`#mais [data-cor="${v}"]`); await w(300);
    confere(await pg.evaluate(() => document.documentElement.dataset.tema) === v, `não trocou para ${v}`);
    confere(await pg.evaluate(() => localStorage.getItem("cg-cor")) === v, `não guardou ${v}`);
    confere(new RegExp("Cor do app: " + nome).test(limpa(await pg.locator("#mais .mais-cor summary").innerText())), `o título não mostra ${nome}`);
    const meta = await pg.evaluate(() => document.querySelector('meta[name="theme-color"]').content), esperado = await pg.evaluate((t) => cgCor.TEMAS[t].barra, v);
    confere(meta === esperado, `a barra de cima não acompanhou: ${meta}`);
  }
  const alvos = await pg.locator("#mais .cor-op").evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().height)));
  confere(alvos.length === 4 && alvos.every((h) => h >= 44), "os botões de cor têm menos de 44 px: " + alvos.join(","));
});
await teste("v374: Automático usa claro de dia e azul-noite à noite, pelas horas escolhidas em Ajustes", "#demo", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-cor="auto"]'); await w(300);
  confere(await pg.evaluate(() => document.documentElement.dataset.tema) === "claro", "às 10h o Automático devia ser claro");
  await pg.evaluate(() => { localStorage.setItem("cg-cor-horas", "6-9"); cgCor.aplica("auto", false); });
  confere(await pg.evaluate(() => document.documentElement.dataset.tema) === "noite", "às 10h, com o claro só até as 9h, devia ser azul-noite");
  await clica('[data-mais="btnAjustes"]'); await w(600);
  await pg.evaluate(() => document.querySelector('.aj-det[data-id="aparencia"]')?.setAttribute("open", ""));
  confere(await pg.locator("#ajHoras").isVisible(), "as horas do Automático não aparecem em Ajustes");
  await pg.selectOption("#ajHoraNoite", "20"); await w(300);
  confere(await pg.evaluate(() => document.documentElement.dataset.tema) === "claro", "com o claro até as 20h (6 a 20), às 10h devia ser claro");
});
await teste("v374: quem tinha o escuro antigo abre no Azul-noite; quem nunca escolheu abre no Claro marinho", "#demo", async ({ pg, w }) => {
  const url = pg.url(), p2 = await pg.context().newPage();
  await p2.addInitScript(() => { try { localStorage.removeItem("cg-cor"); localStorage.setItem("cg-tema", "escuro"); localStorage.setItem("cg-conhece", "1"); } catch { /* nada */ } });
  await p2.goto(url); await w(1500);
  confere(await p2.evaluate(() => document.documentElement.dataset.tema) === "noite", "o escuro antigo não virou Azul-noite");
  confere(await p2.evaluate(() => document.querySelector('meta[name="theme-color"]').content) === await p2.evaluate(() => cgCor.TEMAS.noite.barra), "a barra de cima não é a do Azul-noite");
});

// ---------- v373: o que o auditor achou frouxo na v372. 99 e inDrive, "Não sei", valor editado, campo vazio/0/vírgula, Desfazer depois de "Depois". SO="v373" npm run telas ----------
const lancsDe373 = (pg, desc) => pg.evaluate((d) => { const db = JSON.parse(localStorage.getItem("cg-demo-mot-v2")); return (db.lancamentos || []).filter((x) => x.descricao === d).map((x) => [x.data, Number(x.valor)]).sort((a, b) => (a[0] < b[0] ? -1 : 1)); }, desc);
/** Abre a pergunta do fim com uma jornada que atravessa o corte: app, quanto atrás começou, o ganho anotado. */
const pergunta373 = async ({ pg, w, clica }, app, atrasMs, valor) => {
  await clica('#bnav [data-nav="mot"]'); await w(800);
  if (await pg.locator("#motIniciar").count()) await inicia(pg, w);
  const agora = await pg.evaluate(() => Date.now());
  await jornadaAberta372(pg, w, atrasMs, { parcialApps: { [app]: valor }, parcial: valor, parcialEm: agora - 600000 });
  await clica('#bnav [data-nav="mot"]'); await w(800);
  await encerra363(pg, w, clica);
  return dlgAberto(pg);
};
const frase373 = async (pg) => limpa(await pg.locator("[data-fj-p]").first().innerText());
/** "Divido pelas horas: R$ 53,94 no dia 14/11 e R$ 36,06 no dia 15/11." -> [53.94, 36.06]. A jornada de teste termina alguns segundos depois da hora marcada (o relógio da tela anda), então pelas horas só dá para conferir a soma exata e o valor perto do esperado; os números exatos estão em tests/dia-do-app-v373.test.mjs. */
const valoresDa373 = (f) => [...f.matchAll(/R\$ ?([\d.]+,\d{2})/g)].map((m) => Number(m[1].replace(".", "").replace(",", ".")));
const pertoDe373 = (f, esperados, tol = 0.2) => { const v = valoresDa373(f); return v.length === esperados.length && v.every((x, i) => Math.abs(x - esperados[i]) <= tol) && Math.round(v.reduce((a, b) => a + b, 0) * 100) === Math.round(esperados.reduce((a, b) => a + b, 0) * 100); };
await teste("v373 99: jornada de 21:00 às 02:00 divide à meia-noite (não às 04:00), pelas horas e pelo informado, e lança 2 dias de 99", "#motorista", async (t) => {
  const { pg, w, clica } = t, txt = await pergunta373(t, "99", 5 * 3600000, 90);
  confere(/na 99\?/.test(txt) && /Quanto disso foi depois da meia-noite\?/.test(txt), "a pergunta do 99 devia falar de meia-noite: " + txt.slice(0, 250));
  confere(!/depois das 04:00/.test(txt), "o 99 não corta às 04:00: " + txt.slice(0, 250));
  confere(/^Divido pelas horas: /.test(await frase373(pg)) && /no dia 14\/11 e .* no dia 15\/11\.$/.test(await frase373(pg)) && pertoDe373(await frase373(pg), [54, 36]), "pelas horas (3 h + 2 h): " + await frase373(pg));
  await pg.locator("#fjd-99").fill("30"); await w(200);
  confere((await frase373(pg)) === "R$ 60,00 no dia 14/11 e R$ 30,00 no dia 15/11.", "informado: " + await frase373(pg));
  await clica(".fj-lanca"); await w(1000);
  confere(limpa(await tostada372(pg)).includes("Lançado: R$ 90,00 (R$ 60,00 no dia 14/11 e R$ 30,00 no dia 15/11)"), "aviso: " + await tostada372(pg));
  const l = await lancsDe373(pg, "Ganhos: 99"); confere(JSON.stringify(l) === JSON.stringify([["2026-11-14", 60], ["2026-11-15", 30]]), "entradas do 99: " + JSON.stringify(l));
  confere((await lancsDe373(pg, "Ganhos: Uber")).length === 0, "não devia haver Uber");
}, "2026-11-15T02:00:00");
await teste("v373 inDrive: jornada de 23:30 às 01:00 divide à meia-noite e lança 2 dias de inDrive, valor com os centavos certos", "#motorista", async (t) => {
  const { pg, w, clica } = t, txt = await pergunta373(t, "indrive", 90 * 60000, 60);
  confere(/no inDrive\?/.test(txt) && /depois da meia-noite/.test(txt), "a pergunta do inDrive: " + txt.slice(0, 250));
  confere(/^Divido pelas horas: /.test(await frase373(pg)) && /no dia 24\/11 e .* no dia 25\/11\.$/.test(await frase373(pg)) && pertoDe373(await frase373(pg), [20, 40], 0.3), "pelas horas (30 min + 60 min): " + await frase373(pg));
  await pg.locator("#fjd-indrive").fill("25,50"); await w(200);
  confere((await frase373(pg)) === "R$ 34,50 no dia 24/11 e R$ 25,50 no dia 25/11.", "informado com vírgula: " + await frase373(pg));
  await clica(".fj-lanca"); await w(1000);
  const l = await lancsDe373(pg, "Ganhos: inDrive"); confere(JSON.stringify(l) === JSON.stringify([["2026-11-24", 34.5], ["2026-11-25", 25.5]]), "entradas do inDrive: " + JSON.stringify(l));
}, "2026-11-25T01:00:00");
await teste("v373 'Não sei: dividir pelas horas': apaga o que foi digitado, volta à divisão pelas horas e lança 128,57 + 21,43", "#motorista", async (t) => {
  const { pg, w, clica } = t; await uber372(t);
  await pg.locator("#fjd-uber").fill("40"); await w(200);
  confere((await frase373(pg)) === "R$ 110,00 no dia 14/11 e R$ 40,00 no dia 15/11.", "informado: " + await frase373(pg));
  confere((await pg.locator('[data-fj-nsei="uber"]').getAttribute("aria-pressed")) === "false", "o botão Não sei devia estar solto com um valor digitado");
  await clica('[data-fj-nsei="uber"]'); await w(200);
  confere((await pg.locator("#fjd-uber").inputValue()) === "", "o campo devia esvaziar");
  confere((await pg.locator('[data-fj-nsei="uber"]').getAttribute("aria-pressed")) === "true", "o botão devia ficar marcado");
  const fr = await frase373(pg);
  confere(/^Divido pelas horas: /.test(fr) && pertoDe373(fr, [128.57, 21.43]), "pelas horas: " + fr);
  await clica(".fj-lanca"); await w(1000);
  const l = await lancsDe373(pg, "Ganhos: Uber"), prometido = valoresDa373(fr);
  confere(l.length === 2 && l[0][0] === "2026-11-14" && l[1][0] === "2026-11-15", "entradas: " + JSON.stringify(l));
  confere(l[0][1] === prometido[0] && l[1][1] === prometido[1], `lançou diferente do que a tela mostrou (${prometido}): ` + JSON.stringify(l));
  confere(Math.round((l[0][1] + l[1][1]) * 100) === 15000, "a soma tem de ser exatamente 150");
}, "2026-11-15T05:00:00");
await teste("v373 valor editado de 150 para 120: a divisão e o lançamento seguem o valor novo (80 + 40), e o Extrato soma 120", "#motorista", async (t) => {
  const { pg, w, clica } = t; await uber372(t);
  await pg.locator("#fjv-uber").fill("120"); await pg.locator("#fjd-uber").fill("40"); await w(200);
  confere((await frase373(pg)) === "R$ 80,00 no dia 14/11 e R$ 40,00 no dia 15/11.", "informado com 120: " + await frase373(pg));
  await clica(".fj-lanca"); await w(1000);
  confere(limpa(await tostada372(pg)).includes("Lançado: R$ 120,00 (R$ 80,00 no dia 14/11 e R$ 40,00 no dia 15/11)"), "aviso: " + await tostada372(pg));
  const l = await lancsDe373(pg, "Ganhos: Uber"); confere(JSON.stringify(l) === JSON.stringify([["2026-11-14", 80], ["2026-11-15", 40]]), "entradas: " + JSON.stringify(l));
}, "2026-11-15T05:00:00");
await teste("v373 campo vazio, 0 e 0,00: não lança nada e diz o que fazer; depois de corrigir lança normalmente", "#motorista", async (t) => {
  const { pg, w, clica } = t; await uber372(t);
  for (const v of ["", "0", "0,00", "abc"]) {
    await pg.locator("#fjv-uber").fill(v); await clica(".fj-lanca"); await w(500);
    confere(/Digite quanto você fez em pelo menos um app, ou toque em Depois/.test(await pg.locator("#fjMsg").innerText()), `com "${v}" faltou a mensagem: ` + await pg.locator("#fjMsg").innerText());
    confere((await lancsDe373(pg, "Ganhos: Uber")).length === 0, `com "${v}" lançou mesmo assim`);
    confere(await pg.evaluate(() => document.getElementById("dlg").open), `com "${v}" a pergunta fechou`);
  }
  await pg.locator("#fjv-uber").fill("150"); await pg.locator("#fjd-uber").fill("200"); await w(200);
  confere((await frase373(pg)) === "Esse valor passa do total. Confira.", "depois maior que o total: " + await frase373(pg));
  await clica(".fj-lanca"); await w(500);
  confere(/passa do total/.test(await pg.locator("#fjMsg").innerText()) && (await lancsDe373(pg, "Ganhos: Uber")).length === 0, "depois maior que o total não pode lançar");
  await pg.locator("#fjd-uber").fill(""); await clica(".fj-lanca"); await w(900);
  confere((await lancsDe373(pg, "Ganhos: Uber")).length === 2, "depois de corrigir devia lançar os 2 dias");
}, "2026-11-15T05:00:00");
for (const [txt, esperado] of [["120,5", 120.5], ["120.5", 120.5], ["R$ 120,50", 120.5], ["1.234,56", 1234.56]]) {
  await teste(`v373 digitou "${txt}": vale ${esperado} (vírgula, ponto e R$)`, "#motorista", async (t) => {
    const { pg, w, clica } = t; await uber372(t);
    await pg.locator("#fjv-uber").fill(txt); await pg.locator("#fjd-uber").fill("0"); await w(200);
    await clica(".fj-lanca"); await w(1000);
    const l = await lancsDe373(pg, "Ganhos: Uber"), soma = Math.round(l.reduce((a, x) => a + x[1], 0) * 100);
    confere(soma === Math.round(esperado * 100) && l.length >= 1, `"${txt}" devia somar ${esperado}: ` + JSON.stringify(l));
  }, "2026-11-15T05:00:00");
}
await teste("v373 Depois e depois lançar pela faixa 'ainda não lançado': lança os 150 uma vez só, a faixa some e salvar de novo não duplica (hoje esse caminho não faz a pergunta do corte: o valor vai ao dia do fim)", "#motorista", async (t) => {
  const { pg, w, clica } = t; await uber372(t);
  await clica("#dlg [data-close]"); await w(500);
  confere((await lancsDe373(pg, "Ganhos: Uber")).length === 0, "Depois não devia lançar");
  await clica('#bnav [data-nav="l"]'); await w(900);
  confere(/ainda não lançado/.test(limpa(await pg.locator("#pane-l").innerText())), "a faixa devia continuar");
  await clica('[data-gp="encerrada"]'); await w(900);
  confere(await pg.locator("#meForm").count() > 0, "a faixa devia abrir o formulário da jornada");
  await pg.locator('[data-app="uber"]').fill("150"); await w(200);
  await clica("#meForm button[type=submit]"); await w(1000);
  if (/se cruza/.test(await pg.locator("#meMsg").innerText().catch(() => ""))) { await clica("#meForm button[type=submit]"); await w(1000); }   // a demonstração tem outra jornada nesse horário: o app avisa e pede o segundo toque
  confere(!(await pg.locator("#meMsg").count()) || !(await pg.locator("#meMsg").innerText()), "o formulário recusou: " + (await pg.locator("#meMsg").innerText().catch(() => "")));
  const dois = await lancsDe373(pg, "Ganhos: Uber");
  const soma373 = (l) => Math.round(l.reduce((a, x) => a + x[1], 0) * 100);
  confere(dois.length >= 1 && soma373(dois) === 15000, "depois de lançar pela faixa: " + JSON.stringify(dois) + " | tela: " + limpa(await pg.locator("body").innerText()).slice(0, 300) + " | toast: " + await tostada372(pg));
  // um segundo envio do mesmo valor não pode duplicar
  await clica('#bnav [data-nav="mot"]'); await w(700); await clica('[data-mot-aba="resumo"]'); await w(500); await clica('[data-mot-sub="jornadas"]'); await w(700);
  await clica("[data-jver]"); await w(700);
  if (await pg.locator("#meForm").count()) { await clica("#meForm button[type=submit]"); await w(900); }
  const final373 = await lancsDe373(pg, "Ganhos: Uber");
  confere(soma373(final373) === 15000 && final373.length === dois.length, "lançar de novo duplicou: " + JSON.stringify(final373));
  await clica('#bnav [data-nav="l"]'); await w(900);
  confere(!/ainda não lançado/.test(limpa(await pg.locator("#pane-l").innerText())), "depois de lançar a faixa 'ainda não lançado' devia sumir");
}, "2026-11-15T05:00:00");
await teste("v373 Desfazer logo depois de Lançar (99): as 2 entradas do 99 somem, e Lançar de novo traz as mesmas 2 (sem sobrar nenhuma)", "#motorista", async (t) => {
  const { pg, w, clica } = t; await pergunta373(t, "99", 5 * 3600000, 90);
  await clica(".fj-lanca"); await w(1000);
  confere((await lancsDe373(pg, "Ganhos: 99")).length === 2, "devia lançar 2");
  await pg.evaluate(() => document.querySelector("#toast .toast-acao")?.click()); await w(1200);
  confere((await lancsDe373(pg, "Ganhos: 99")).length === 0, "o Desfazer não apagou: " + JSON.stringify(await lancsDe373(pg, "Ganhos: 99")));
  await clica('#bnav [data-nav="l"]'); await w(900);
  confere(/ainda não lançado/.test(limpa(await pg.locator("#pane-l").innerText())), "a faixa devia voltar depois do Desfazer");
}, "2026-11-15T02:00:00");

// ---------- v378: tablet e notebook (menu lateral, sem balançar para o lado). SO="v378" npm run telas ----------
async function abreLargura(hash, w, h) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: true, isMobile: w < 701 }); await abreNasFinancas(ctx);
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem("cg-conhece", "1"); localStorage.setItem("cg-cor-visto", "1"); } catch { /* nada */ } });
  const pg = await ctx.newPage(); await pg.clock.install({ time: new Date("2026-11-14T10:00:00") });
  await pg.goto(BASE + hash); await pg.waitForTimeout(1500);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 2000 }).catch(() => {}); await pg.waitForTimeout(1800);
  await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  return { ctx, pg };
}
for (const [w, h] of [[768, 1024], [820, 1180], [1024, 768], [1180, 820], [1366, 768]]) {
  for (const hash of ["#demo", "#motorista"]) {
    const nome = `v378 ${w}x${h} ${hash}: menu lateral fixo com 44 px, a barra de baixo some e a página não balança para o lado`;
    if (process.env.SO && !process.env.SO.split("|").some((p) => nome.toLowerCase().includes(p.trim().toLowerCase()))) continue;
    try {
      const { ctx, pg } = await abreLargura(hash, w, h);
      for (const tela of ["inicio", "l", "menu"]) {
        await pg.evaluate((x) => document.querySelector(`#bnav [data-nav=${x}]`)?.click(), tela); await pg.waitForTimeout(700);
        const r = await pg.evaluate(() => {
          const nav = document.getElementById("bnav"), c = nav.getBoundingClientRect(), de = document.documentElement;
          const itens = [...nav.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().height > 0).map((b) => Math.round(b.getBoundingClientRect().height));
          return { sw: Math.max(de.scrollWidth, document.body.scrollWidth), W: de.clientWidth, x: Math.round(c.x), w: Math.round(c.width), h: Math.round(c.height), alvos: itens, altura: innerHeight };
        });
        confere(r.sw <= r.W + 1, `${tela}: a página balança para o lado (${r.sw} > ${r.W})`);
        confere(r.x === 0 && r.w >= 180 && r.w <= 260 && r.h >= r.altura - 2, `${tela}: o menu devia ser uma coluna fixa à esquerda (x ${r.x}, largura ${r.w}, altura ${r.h})`);
        confere(r.alvos.length >= 4 && r.alvos.every((a) => a >= 44), `${tela}: os itens do menu precisam de 44 px de altura: ${r.alvos.join(",")}`);
      }
      await ctx.close(); resultados.push({ nome, ok: true });
    } catch (e) { resultados.push({ nome, ok: false, motivo: String(e.message || e).split("\n")[0].slice(0, 200) }); }
  }
}
{
  const nome = "v378 celular 390x844 não muda: barra de baixo no pé da tela e sem menu lateral";
  if (!process.env.SO || process.env.SO.split("|").some((p) => nome.toLowerCase().includes(p.trim().toLowerCase()))) {
    try {
      const { ctx, pg } = await abreLargura("#demo", 390, 844);
      const r = await pg.evaluate(() => { const c = document.getElementById("bnav").getBoundingClientRect(), de = document.documentElement; return { top: Math.round(c.top), w: Math.round(c.width), alt: innerHeight, sw: de.scrollWidth, W: de.clientWidth, pad: getComputedStyle(document.body).paddingLeft }; });
      confere(r.w === r.W && r.top > r.alt - 120 && r.pad === "0px" && r.sw <= r.W + 1, "o celular mudou: " + JSON.stringify(r));
      await ctx.close(); resultados.push({ nome, ok: true });
    } catch (e) { resultados.push({ nome, ok: false, motivo: String(e.message || e).split("\n")[0].slice(0, 200) }); }
  }
}

// ---------- v379: Contas com A pagar / Atrasadas / Pagas, com as contas dos prints do dono (19/12). SO="v379" npm run telas ----------
async function abreCenario(w, h) {
  const { cenarioV379 } = await import("../tests/fixtures/cenario-v379.mjs");
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: true, isMobile: w < 701 }); await abreNasFinancas(ctx);
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.addInitScript((d) => { try { localStorage.setItem("cg-demo-v12", JSON.stringify(d)); localStorage.setItem("cg-conhece", "1"); localStorage.setItem("cg-cor-visto", "1"); } catch { /* nada */ } }, cenarioV379());
  const pg = await ctx.newPage(), erros = []; pg.on("pageerror", (e) => erros.push(e.message));
  await pg.clock.install({ time: new Date("2026-12-19T10:00:00") });
  await pg.goto(BASE + "#demo"); await pg.waitForTimeout(1500);
  await pg.getByRole("button", { name: /demonstra/i }).first().click({ timeout: 2000 }).catch(() => {}); await pg.waitForTimeout(1800);
  await pg.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  return { ctx, pg, erros };
}
const vencTexto = (pg) => pg.evaluate(() => limpaTexto(document.getElementById("venc").innerText));
for (const [w, h, nomeAp] of [[390, 844, "celular"], [820, 1180, "tablet"]]) {
  const nome = `v412 ${nomeAp}: Contas mostra só o mês, em grupos, com um total que é a soma da lista`;
  if (process.env.SO && !process.env.SO.split("|").some((p) => nome.toLowerCase().includes(p.trim().toLowerCase()))) continue;
  try {
    const { ctx, pg, erros } = await abreCenario(w, h);
    await pg.evaluate(() => { window.limpaTexto = (t) => String(t || "").replace(/\s+/g, " "); });
    await pg.evaluate(() => document.querySelector("#bnav [data-nav=contas]").click()); await pg.waitForTimeout(700);   // desde a v398, Contas é tela própria também no tablet
    let t = await vencTexto(pg);
    const ve = () => pg.evaluate(() => { const v = (e) => Math.round(Number((e?.textContent || "").replace(/[^\d,]/g, "").replace(",", ".")) * 100), grupos = [...document.querySelectorAll("#venc .cta-grupo")]; return { nomes: grupos.map((g) => g.querySelector("h3").textContent), soma: grupos.flatMap((g) => [...g.querySelectorAll(".cta-valor")]).reduce((t, e) => t + v(e), 0), total: v(document.querySelector("#venc .cta-total>b")), venceu: document.querySelector("#venc .cta-grupo.venceu")?.innerText.replace(/\s+/g, " ") || "", outros: document.querySelector("#venc [data-outros]")?.innerText.replace(/\s+/g, " ") || "", metas: document.querySelectorAll("#ctGuardar .venc-comb li").length, sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), W: document.documentElement.clientWidth }; });
    let r = await ve(); const antes = r;
    confere(r.nomes[0] === "Venceu", "o que venceu devia vir primeiro: " + r.nomes);
    confere(r.total > 0 && r.total === r.soma, `o total (${r.total}) devia ser a soma da lista (${r.soma})`);
    confere(/^Novembro: \d+ contas? sem pagar/.test(r.outros), "faltou a linha de novembro: " + r.outros);
    confere(!/Carro novo|Feitura/.test(await pg.evaluate(() => [...document.querySelectorAll("#venc .cta-grupo")].map((g) => g.innerText).join(" "))) && r.metas === 2, "as metas ficam só em Para guardar: " + r.metas);
    confere(r.sw <= r.W + 1, `a página balança para o lado (${r.sw} > ${r.W})`);
    // Já paguei baixa o total no mesmo valor; Desfazer volta
    await pg.evaluate(() => document.querySelector("#venc .cta-grupo.venceu [data-cp]").click()); await pg.waitForTimeout(600);
    r = await ve(); confere(r.total < antes.total && r.total === r.soma, "Já paguei devia baixar o total: " + JSON.stringify([antes.total, r.total, r.soma]));
    confere(/Pagas \(1\)/.test(await vencTexto(pg)), "a conta paga devia ir para Pagas");
    await pg.evaluate(() => document.querySelector("#toast [data-desfazer], #toast button")?.click()); await pg.waitForTimeout(600);
    r = await ve(); confere(r.total === antes.total, "o Desfazer devia trazer a conta de volta");
    // a linha de novembro leva a novembro, que mostra só o que é dele
    await pg.evaluate(() => document.querySelector("#venc [data-outros]").click()); await pg.waitForTimeout(600);
    r = await ve(); t = await vencTexto(pg); confere(/Contas de novembro/.test(await pg.evaluate(() => document.querySelector("#contasTopo h2").textContent)) && r.venceu && !r.outros && r.total === r.soma, "novembro devia abrir com as contas dele: " + JSON.stringify(r));
    confere(!erros.length, "erro na tela: " + erros[0]);
    await ctx.close(); resultados.push({ nome, ok: true });
  } catch (e) { resultados.push({ nome, ok: false, motivo: String(e.message || e).split("\n")[0].slice(0, 220) }); }
}
{
  const nome = "v379 Início: a parcela de todo dia aparece só em Todo dia (não repete nas contas do Início) e o vermelho tem um número só";
  if (!process.env.SO || process.env.SO.split("|").some((p) => nome.toLowerCase().includes(p.trim().toLowerCase()))) {
    try {
      const { ctx, pg, erros } = await abreCenario(390, 844);
      const t = await pg.evaluate(() => document.getElementById("resumo").innerText.replace(/\s+/g, " "));
      const pp = await pg.evaluate(() => (document.getElementById("paraPagarIni")?.innerText || "").replace(/\s+/g, " "));
      confere(/Todo dia Parcela Carro mãe/.test(t), "o cartão Todo dia devia continuar com a parcela");
      confere(!/Parcela Carro mãe/.test(pp), "Para pagar repetiu a Parcela Carro mãe: " + pp.slice(0, 160));
      confere(/Falta para fechar dezembro/.test(t) && !/já passam das entradas/.test(t), "o vermelho devia mostrar um número só (sem 'já passam das entradas')");
      confere(/Falta pagar em dezembro/.test(pp), "Para pagar devia dizer Falta pagar em dezembro");
      confere(!erros.length, "erro na tela: " + erros[0]);
      await ctx.close(); resultados.push({ nome, ok: true });
    } catch (e) { resultados.push({ nome, ok: false, motivo: String(e.message || e).split("\n")[0].slice(0, 220) }); }
  }
}

// ---------- v399: a tela inicial com as quatro áreas ----------
const paraAsAreas = async (pg, w) => { await pg.evaluate(() => { localStorage.setItem("cg-abre-em", ""); sessionStorage.removeItem("cg-area"); }); await pg.reload(); await w(1500); await fecha_(pg); await w(400); };
const ondeEsta = (pg) => pg.evaluate(() => ({ hub: !document.getElementById("hub").hidden, blocos: document.querySelectorAll("#hub [data-area]").length, barra: Boolean(document.getElementById("bnav").offsetParent) || getComputedStyle(document.getElementById("bnav")).display !== "none", dlg: document.getElementById("dlg").open, titulo: document.getElementById("modoTitulo").textContent, itens: document.querySelectorAll("#hub .ar-item").length, balanca: document.documentElement.scrollWidth > innerWidth + 1 }));
await teste("v399 áreas: abre com 4 blocos, entra em Comida, filtra e o Voltar do celular devolve", "#demo", async ({ pg, w, clica }) => {
  await paraAsAreas(pg, w); let e = await ondeEsta(pg); confere(e.hub && e.blocos === 4 && !e.balanca, "tela inicial: " + JSON.stringify(e));
  await clica('[data-area="comida"]'); await w(400); e = await ondeEsta(pg); const todos = e.itens; confere(e.titulo === "Comida" && todos > 6 && !e.balanca, "Comida: " + JSON.stringify(e));
  await clica('[data-arf="com"]'); await w(200); e = await ondeEsta(pg); confere(e.itens > 0 && e.itens < todos, "o filtro não filtrou");
  await clica('[data-ar="mercado"]'); await w(600); confere((await ondeEsta(pg)).dlg, "a Lista de mercado não abriu");
  await pg.goBack(); await w(600); e = await ondeEsta(pg); confere(!e.dlg && e.titulo === "Comida", "Voltar devia fechar a lista e ficar em Comida: " + JSON.stringify(e));
  await pg.goBack(); await w(600); e = await ondeEsta(pg); confere(e.blocos === 4, "Voltar devia mostrar os 4 blocos: " + JSON.stringify(e));
});
await teste("v399 áreas: Finanças mostra a barra de baixo e o botão Áreas volta de qualquer aba", "#demo", async ({ pg, w, clica }) => {
  await paraAsAreas(pg, w); await clica('[data-area="fin"]'); await w(500); let e = await ondeEsta(pg); confere(!e.hub && e.barra, "Finanças: " + JSON.stringify(e));
  await clica('#bnav [data-nav="contas"]'); await w(500); await pg.goBack(); await w(500); confere(!(await ondeEsta(pg)).hub, "de Contas o Voltar cai no Início das Finanças");
  await clica("#modoAreas"); await w(700); confere((await ondeEsta(pg)).blocos === 4, "o botão Áreas não voltou");
});
await teste("v399 áreas: da Jornada também se volta para a escolha", "#motorista", async ({ pg, w, clica }) => {
  await clica('#bnav [data-nav="mot"], #bnav [data-nav="jornada"]').catch(() => {}); await w(400);
  confere(await pg.locator("#motRoot [data-areas]").count(), "sem o botão das áreas na Jornada"); await clica("#motRoot [data-areas]"); await w(800);
  const e = await ondeEsta(pg); confere(e.hub && e.blocos === 4, "não voltou: " + JSON.stringify(e));
});
await teste("v399 mercado: com preços de dois mercados, diz onde comprar", "#demo", async ({ pg, w, clica, texto }) => {
  await paraAsAreas(pg, w); await clica('[data-area="comida"]'); await w(300); await clica('[data-ar="mercado"]'); await w(500);
  for (const v of ["arroz", "feijão", "arroz 25,90 no Assaí e feijão 7,50 no Assaí", "arroz 22,90 no Atacadão e feijão 6,80 no Atacadão"]) { await pg.locator("#mlNome").fill(v); await clica(".ml-adicionar"); await w(300); }
  const m = limpa(await texto(".mk-melhor")); confere(/Atacadão/.test(m) && /R\$ 3,70/.test(m), "devia indicar o Atacadão, R$ 3,70 a menos: " + m);
});

// ---------- v400: postar, dieta por texto e comer com mais gente ----------
const comMeta = async (pg, w) => { await pg.evaluate(() => localStorage.setItem("cg-saude-demo", JSON.stringify({ perfil: { sexo: "m", idade: 30, altura: 178, peso: 80, objetivo: "ganhar", local: "academia", nivel: "medio", dias: 4 } }))); await pg.reload(); await w(1500); await paraAsAreas(pg, w); };
await teste("v400 dieta: escreve o que comeu, confere e o dia diz se está dentro", "#demo", async ({ pg, w, clica, texto }) => {
  await comMeta(pg, w); await clica('[data-area="comida"]'); await w(300); await clica('[data-ar="comi"]'); await w(400);
  await pg.locator("#diaTxt").fill("2 ovos, arroz e feijão"); await clica("#diaVai"); await w(300); confere(/490 kcal/.test(limpa(await texto("#dlgBody .rc-heroi"))), "soma errada: " + limpa(await texto("#dlgBody .rc-heroi")));
  await clica("#cfOk"); await w(500); await clica('[data-ar="meudia"]'); await w(400); confere(/Dentro da dieta/.test(limpa(await texto(".dia-topo"))), "sem dizer que está dentro"); await pg.locator("#dlgX").click(); await w(600);
  await clica('[data-ar="comi"]'); await w(400); await pg.locator("#diaTxt").fill("12 fatias de pizza"); await clica("#diaVai"); await w(300); confere(/Passa/.test(limpa(await texto("#dlgBody .rc-heroi"))), "não avisou que passa"); await clica("#cfOk"); await w(500);
  await clica('[data-ar="meudia"]'); await w(400); confere(/além da meta/.test(limpa(await texto(".dia-topo"))), "o dia não mostra que passou");
});
await teste("v400 receita: para 3 pessoas, o meu prato fica na dieta e os ingredientes acompanham", "#demo", async ({ pg, w, clica, texto }) => {
  await comMeta(pg, w); await clica('[data-area="comida"]'); await w(300); await clica('[data-ar="todas"]'); await w(400); await clica('[data-tipo="esp"]'); await w(300); await clica('[data-rcver="lasanha-carne"]'); await w(400);
  const um = limpa(await texto(".rc-ing li")); await clica("#rcMaisG"); await w(200); await clica("#rcMaisG"); await w(200); const t = limpa(await texto(".rc-seu"));
  confere(/Para 3 pessoas/.test(limpa(await texto(".ag-quem"))) && /pedaços iguais/.test(t) && /cabe na sua dieta/.test(t), "prato: " + t); confere(limpa(await texto(".rc-ing li")) !== um, "ingrediente não mudou");
  await clica('[data-igual="1"]'); await w(200); confere(/770 kcal/.test(limpa(await texto(".rc-seu"))), "igual aos outros devia ser 770 kcal"); await clica("#rcFiz"); await w(500);
  const c = await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-saude-demo")).comeu); confere(c.length === 1 && c[0].kcal === 770, "anotou errado: " + JSON.stringify(c));
});
await teste("v404 receitas: acha pelo nome e pela dificuldade, passo a passo marca e segue as pessoas", "#demo", async ({ pg, w, clica, texto }) => {
  await paraAsAreas(pg, w); await clica('[data-area="comida"]'); await w(300); await clica('[data-ar="todas"]'); await w(400); await clica('[data-nv="d"]'); await w(200); await pg.locator("#rcBusca").fill("camarao"); await w(200);
  confere(/3 receitas/.test(limpa(await texto("#rcAchei"))), "busca: " + limpa(await texto("#rcAchei"))); await clica('[data-rcver="risoto-camarao"]'); await w(300);
  const um = limpa(await texto('[data-passo="4"]')); await clica('[data-passo="0"]'); await clica("#rcMaisG"); await w(200);
  confere((await pg.locator('[data-passo][aria-pressed="true"]').count()) === 1, "o passo feito se perdeu"); confere(limpa(await texto('[data-passo="4"]')) !== um, "a quantidade do passo não mudou"); await clica("#rcVoltar"); await w(300);
  confere((await pg.locator("#rcBusca").inputValue()) === "camarao", "a busca se perdeu ao voltar"); await pg.locator("#rcBusca").fill("xyzabc"); await w(200); confere(/Não achei aqui/.test(limpa(await texto("#rcAchei"))) && (await pg.locator("#rcAchei .rc-web").count()) === 1, "sem saída quando não acha");
});
await teste("v400 postar: a conquista vira imagem, muda de formato e baixa", "#demo", async ({ pg, w, clica }) => {
  await paraAsAreas(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('[data-ar="postar"]'); await w(400); await clica('[data-pol="conq"]'); await w(400); await clica("[data-posta]");
  const medida = async (h) => { await pg.waitForFunction((x) => document.getElementById("poImg")?.naturalHeight === x && !document.getElementById("poVai").disabled, h, { timeout: 6000 }); };
  await medida(1920); await clica('[data-pof="post"]'); await medida(1350); await clica('[data-poe="claro"]'); await w(300); await medida(1350);
  const [d] = await Promise.all([pg.waitForEvent("download", { timeout: 5000 }), pg.locator("#poBaixa").click()]); confere(/\.jpg$/.test(d.suggestedFilename()), "não baixou");
});

await teste("v406 dieta: vindo do treino, o app pergunta se é só para a pessoa ou para a casa toda", "#demo", async ({ pg, w, clica, texto }) => {
  await comMeta(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('#hub [data-ar="meudia"]'); await w(400);
  const plano = async () => { await pg.evaluate(() => document.querySelector("#diaPlano").click()); await w(400); await pg.evaluate(() => document.querySelector("#plSemana").click()); await w(500); };
  if (!(await pg.locator("#diaPlano").count())) { await clica('[data-vaba="corpo"]'); await w(300); }
  await plano(); confere(/A dieta é para quem/.test(await texto("#dlgBody h3")), "não perguntou para quem é");
  await clica('[data-dieta="eu"]'); await w(900); const c = await pg.locator("[data-prato]").count(), so = await pg.evaluate(() => Object.keys(localStorage).some((k) => /"soEu":true/.test(localStorage.getItem(k)))); await clica("[data-prato]"); await w(400); confere(c > 0 && so, `pratos ${c}, só eu ${so}`); confere(/Para 1 pessoa/.test(limpa(await texto("#dlgBody"))), "a receita não ficou para 1 pessoa");
});

await teste("v401 dieta: a comida que a pessoa ensina vira botão, e a semana aparece em barras", "#demo", async ({ pg, w, clica, texto }) => {
  await comMeta(pg, w); await pg.evaluate(() => { const o = JSON.parse(localStorage.getItem("cg-saude-demo")), d = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; }; o.comeu = [{ id: "a", data: d(2), nome: "Bolo de pote", des: "🍽️", kcal: 380, prot: 5 }, { id: "b", data: d(1), nome: "Pizza", des: "🍕", kcal: 5000, prot: 30 }]; localStorage.setItem("cg-saude-demo", JSON.stringify(o)); });
  await clica('[data-area="comida"]'); await w(300); await clica('[data-ar="comi"]'); await w(400); confere(/Bolo de pote/.test(limpa(await texto("[data-minha]"))), "não lembrou da comida");
  await pg.locator("#diaTxt").fill("2 bolo de pote e um café"); await clica("#diaVai"); await w(300); confere(/800 kcal/.test(limpa(await texto("#dlgBody .rc-heroi"))), "soma: " + limpa(await texto("#dlgBody .rc-heroi"))); await clica("#cfOk"); await w(500);
  await clica('[data-ar="meudia"]'); await w(400); confere(/2 de 3 dias dentro da dieta/.test(limpa(await texto(".dia-sem"))), "semana: " + limpa(await texto(".dia-sem")));
});

await teste("v402 treino: o que falta aparece ao lado do campo, e dá para mudar só um dia", "#demo", async ({ pg, w, clica, texto }) => {
  await paraAsAreas(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('#hub [data-ar="monta"]'); await w(400); await clica('[data-plocal="academia"]'); await clica('[data-pobj="ganhar"]'); await w(200);
  await clica("#pSegue"); await w(200); confere(/Mulher ou Homem/.test(await texto(".vd-erro")), "sem o aviso ao lado"); await clica('[data-psexo="m"]'); await pg.locator("#pIdade").fill("22"); await pg.locator("#pPeso").fill("70"); await clica("#pSegue"); await w(200); confere(/altura/.test(await texto(".vd-erro")), "sem o aviso da altura");
  await pg.locator("#pAltura").fill("182"); await clica("#pSegue"); await w(200); await clica("#pSegue"); await w(200); await clica('[data-pdias="4"]'); await clica("#pSegue"); await w(200); await clica("#pSegue"); await w(500);
  const guardado = () => pg.evaluate(() => JSON.parse(localStorage.getItem("cg-saude-demo"))); confere((await guardado()).plano?.dias.length === 4, "não montou"); await pg.evaluate(() => document.getElementById("dlg").close()); await w(400);
  const antes = (await guardado()).plano.dias; await clica('#hub [data-ar="monta"]'); await w(400); await clica("#muDia"); await w(200); await clica('[data-vdia="1"]'); await w(200); await clica('[data-vtipo="todo"]'); await w(300);
  const d = (await guardado()).plano.dias; confere(d[1].foco === "Corpo todo" && JSON.stringify(d[0]) === JSON.stringify(antes[0]), "devia mudar só um dia");
});
await teste("v405 jornada: quanto falta hoje em um olhar; cada Entender e mudar diz por quê e o botão leva ao lugar certo", "#motorista", async ({ pg, w, clica, fecha }) => {
  const abreQ = async (s) => { await pg.locator(s).first().click(); await w(500); confere(await pg.locator("#pq[open]").count(), "o quadro não abriu em " + s); const t = limpa(await pg.locator("#pq").innerText()); confere(/Por quê .{30,}/.test(t) && /Até quando/.test(t) && await pg.locator("#pq [data-pqm]").count(), "quadro sem por quê, prazo ou botão de mudar: " + t.slice(0, 160)); return t; };
  const muda = async (nome) => { await pg.locator("#pq [data-pqm]", { hasText: nome }).click(); await w(500); await w(500); confere(!(await pg.locator("#pq[open]").count()), "o quadro não fechou ao tocar em " + nome); };
  const aba = async (k) => { await clica('#bnav [data-nav="inicio"]'); await w(600); await clica('#bnav [data-nav="mot"]'); await w(700); await clica(`[data-mot-aba="${k}"]`); await w(600); };
  await clica('#bnav [data-nav="inicio"]'); await w(800);
  confere(await pg.locator('.hero-mot [data-pq="jor-meta"]').count() === 1, "o Início do motorista ficou sem o Entender e mudar da meta");
  await aba("agora");
  const falta = dinheiro(await pg.locator("#pane-mot .jor-num b").innerText());
  let t = await abreQ("#pane-mot .jor-falta [data-pq]");
  confere(t.includes(falta) && /4 da manhã/.test(t), `o quadro não repete a meta (${falta}) ou não diz quando ela acaba: ` + t.slice(0, 200));
  const linhas = await pg.evaluate(() => [...document.querySelectorAll("#pq .pq-conta b")].map((b) => Math.round(Number(b.textContent.replace(/[^\d,−-]/g, "").replace("−", "-").replace(",", ".")) * 100)));
  confere(linhas.length > 1 && linhas.slice(0, -1).reduce((a, b) => a + b, 0) === linhas.at(-1), "a conta da meta não soma: " + linhas.join(" + "));
  await muda("Mudar a meta"); confere(await pg.locator("#mmCard").isVisible() && await pg.evaluate(() => document.activeElement.id === "mmDia"), "Mudar a meta não levou ao campo da meta por dia");
  for (const [per, campo] of [["semana", "mmSem"], ["mes", "mmMes"]]) { await clica(`[data-mm-per="${per}"]`); await w(300); await abreQ("#mmCard [data-pq]"); await muda("Mudar a meta"); confere(await pg.evaluate(() => document.activeElement.id) === campo, `a meta (${per}) não levou ao campo dela`); }
  await aba("resumo"); await abreQ('#pane-mot [data-pq="jor-ritmo"]'); await muda("Mudar os meus mínimos"); confere(/Que corrida eu aceito/.test(await pg.locator("#dlg[open]").innerText()), "Mudar os meus mínimos não abriu o ajuste"); await fecha(); await w(500);
  await aba("resumo"); await clica("#motGanhos"); await w(700); await clica('[data-per="mes"]'); await w(600);
  t = await abreQ('[data-pq="jor-sobra"]'); confere(t.includes(dinheiro(await pg.locator(".jor-sobra b").innerText())), "o quadro mostra outro valor de Sobrou: " + t.slice(0, 160)); await pg.locator("#pq [data-pqx]").click(); await w(500);
  await aba("resumo"); await clica('[data-mot-sub="metaconta"]'); await w(600); await abreQ('[data-pq="jor-contas"]'); await muda("Mudar os dias que eu trabalho"); confere(await pg.locator("#mmDias").isVisible(), "não levou aos dias de trabalho");
  await aba("agora"); await inicia(pg, w); const alvo = limpa(await pg.locator("#pane-mot .jor-num span").innerText());
  confere(alvo.includes(falta), "rodando, a meta de hoje mudou: " + alvo); await abreQ("#pane-mot .jor-falta [data-pq]"); await muda("Ver as contas do mês"); confere(await pg.locator("#dlg[open]").count(), "Ver as contas do mês não abriu"); await fecha(); await w(400);
  await clica(".jn-mais summary"); await w(400); await abreQ('#motVivo [data-pq="jor-ritmo"]');
});
await teste("v409 treino: mudar o objetivo pelo Corpo acerta o descanso, sem trocar exercício nem o treino aberto", "#demo", async ({ pg, w, clica }) => {
  await paraAsAreas(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('#hub [data-ar="monta"]'); await w(400); await clica('[data-plocal="academia"]'); await clica('[data-pobj="ganhar"]'); await clica('[data-psexo="m"]');
  await pg.locator("#pIdade").fill("30"); await pg.locator("#pPeso").fill("80"); await pg.locator("#pAltura").fill("178"); for (let k = 0; k < 4; k++) { await clica("#pSegue"); await w(300); }
  const G = () => pg.evaluate(() => JSON.parse(localStorage.getItem("cg-saude-demo"))), ids = (g) => g.plano.dias.map((d) => d.ex.map((x) => x.id)), a = await G(); confere(a.plano?.descanso === 90, "ganhar devia descansar 90 s: " + a.plano?.descanso);
  await pg.evaluate(() => { const g = JSON.parse(localStorage.getItem("cg-saude-demo")); g.andando = { i: 0, ini: Date.now(), feito: [] }; localStorage.setItem("cg-saude-demo", JSON.stringify(g)); document.getElementById("dlg").close(); }); await w(300);
  await clica('#hub [data-ar="corpo"]'); await w(400); if (!(await pg.locator("#vdMeta").count())) await clica('[data-vaba="corpo"]'); await clica("#vdMeta"); await w(300); await clica('[data-pobj="perder"]'); await w(200); for (let k = 0; k < 3; k++) { await clica("#pSegue"); await w(300); }
  const d = await G(); confere(d.perfil.objetivo === "perder" && d.plano.descanso === 60, "o treino não acompanhou: " + d.perfil.objetivo + " " + d.plano.descanso); confere(ids(d).every((l, i) => l.every((x) => ids(a)[i].includes(x))), "trocou exercício sozinho");
  confere(JSON.stringify(d.andando?.ex?.map((x) => x.id)) === JSON.stringify(ids(a)[0]), "o treino aberto mudou no meio: " + JSON.stringify(d.andando));
});
await teste("v402 treino para outra pessoa não mexe no meu", "#demo", async ({ pg, w, clica, texto }) => {
  await comMeta(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('[data-ar="outra"]'); await w(400); await pg.locator("#vpNome").fill("Ana"); await clica("#vpF button"); await w(300);
  await clica('[data-plocal="casa"]'); await clica('[data-pobj="perder"]'); await clica('[data-psexo="f"]'); await pg.locator("#pIdade").fill("30"); await pg.locator("#pPeso").fill("62"); await pg.locator("#pAltura").fill("1,65"); await clica("#pSegue"); await w(200); await clica("#pSegue"); await w(200); await clica("#pSegue"); await w(200); await clica("#pSegue"); await w(500);
  confere(/Treino de Ana/.test(await texto("#dlgBody h3")), "não abriu o treino da Ana"); const o = await pg.evaluate(() => JSON.parse(localStorage.getItem("cg-saude-demo")));
  confere(o.perfil.peso === 80 && !o.plano && o.outros[0].perfil.altura === 165 && o.outros[0].plano, "misturou os dois: " + JSON.stringify([o.perfil.peso, o.outros]).slice(0, 160));
});

// ---------- v405, área lancar: cada "Entender e mudar" abre o quadro e o botão leva ao lugar certo ----------
/** Toca no [data-pq] visível, confere o "Por quê" e, se pedir, toca no botão de mudar que tem aquele nome. */
const entende = async ({ pg, w }, id, muda = null, arg = null) => {
  await pg.locator(`[data-pq="${id}"]${arg ? `[data-pqa="${arg}"]` : ""}:visible`).first().click(); await w(400);
  const t = limpa(await pg.locator("#pq").innerText()); confere(await pg.evaluate(() => document.getElementById("pq").open) && /por quê/i.test(t), `${id} não abriu: ${t.slice(0, 120)}`);
  if (muda) await pg.locator("#pq [data-pqm]", { hasText: muda }).click(); else await pg.locator("#pq [data-pqx]").first().click();
  await w(600); confere(!(await pg.evaluate(() => document.getElementById("pq").open)), `${id} não fechou`); return t;
};
await teste("v405 lancar: no formulário, limite, sobra, fatura, reserva e repetir se explicam e levam para mudar", "#demo", async ({ pg, w, clica, texto, fecha }) => {
  const x = { pg, w }, foco = () => pg.evaluate(() => document.activeElement?.id), aba = async (t) => { await clica(`#tipoSeg [data-t="${t}"]`); await w(300); };
  const abre = async () => { await fecha(); if (!(await pg.evaluate(() => document.body.classList.contains("lancando")))) { await pg.evaluate(() => document.querySelector('#bnav [data-nav="mais"]').click()); await w(500); } };
  await abre(); await pg.locator("#fValor").fill("32"); await pg.locator("#fCatChips .chip-op", { hasText: "Mercado" }).first().click(); await w(300);
  const naoRola = () => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth); confere(await naoRola(), "o formulário rola para o lado");
  await entende(x, "lan-repete", "parcelas no cartão"); confere(await foco() === "fParc", "parcelar não foi para as parcelas: " + await foco());
  confere(/Entra na fatura de/.test(limpa(await texto("#fParcDica"))), "sem a fatura: " + await texto("#fParcDica"));
  await entende(x, "lan-fatura", "Mudar os dias do cartão"); confere(await pg.evaluate(() => document.getElementById("dlg").open), "não abriu o cartão");
  await abre(); await pg.evaluate(() => { const f = document.getElementById("fForma"); f.value = "Pix"; f.dispatchEvent(new Event("change", { bubbles: true })); }); await w(300);
  await entende(x, "lan-limite", "Mudar o limite de Mercado"); confere(await foco() === "limValor", "não foi para o limite: " + await foco());
  await abre(); await pg.locator("#fCatChips .chip-op", { hasText: "Saúde" }).first().click(); await w(300); confere(/Vai sobrar|Vai faltar/.test(await entende(x, "lan-sobra")), "sem a conta da sobra");
  await entende(x, "lan-repete", "Marcar que se repete"); confere(await pg.evaluate(() => document.getElementById("fFixo").checked) && await foco() === "fRepete", "não marcou que se repete");
  await entende(x, "lan-repete", "até quando"); confere(await foco() === "fAte", "não foi para o prazo"); await pg.evaluate(() => document.getElementById("fFixo").click());
  await aba("Receita"); await pg.locator("#fValor").fill("300"); await w(300); await entende(x, "lan-reserva", "Mudar a porcentagem"); confere(await pg.evaluate(() => document.getElementById("dlg").open), "não abriu a porcentagem");
  await abre(); await aba("Reserva"); await pg.locator("#fValor").fill("50"); await w(300); confere(/^Guardar R\$ 50,00/.test(limpa(await texto("#fOk"))), "botão de guardar: " + await texto("#fOk")); confere(await naoRola(), "guardar rola para o lado");
});
await teste("v405 lancar: as perguntas antes de gravar dizem por que perguntam, e lançar continua em um toque", "#demo", async ({ pg, w, clica, texto }) => {
  const x = { pg, w }, abre = async () => { if (!(await pg.evaluate(() => document.body.classList.contains("lancando")))) await pg.evaluate(() => document.querySelector('#bnav [data-nav="mais"]').click()); await w(500); };
  const poe = async (v, d) => { await abre(); await pg.locator("#fValor").fill(v); await pg.locator("#fDesc").fill(d); await w(300); await clica("#fOk"); await w(700); };
  await poe("3890", "mercado"); await entende(x, "lan-alto"); confere(/Trocar para R\$ 38,90/.test(limpa(await texto("#vaCorrige"))), "sem a troca"); await clica("#vaCorrige"); await w(900);
  await poe("38,90", "mercado"); await entende(x, "lan-repetido"); confere(await pg.evaluate(() => document.getElementById("dlg").open), "a pergunta sumiu"); await clica("#repNao"); await w(500);
  await poe("17,35", "pão de queijo"); confere(!(await pg.evaluate(() => document.getElementById("dlg").open)) && /Desfazer/.test(await texto("#toast")), "um gasto comum devia gravar em um toque");
});
await teste("v405 lancar: 'Isso paga a conta?', a leitura e os avisos se explicam", "#motorista", async ({ pg, w, clica }) => {
  const x = { pg, w };
  await injetaMot(pg, w, SEM_JORNADA + ` d.fixos.push({ id: "fx-alu", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 20, valor: 1200, desde: "2026-01-01", ate: null, forma: "Pix" }); d.pagos = (d.pagos || []).filter((p) => p.fixo_id !== "fx-alu");`);
  await clica('#bnav [data-nav="mais"]'); await w(600); await pg.locator("#fValor").fill("1300"); await pg.locator("#fDesc").fill("Aluguel"); await clica("#fOk"); await w(800);
  if (await pg.locator("#vaSim").count()) { await clica("#vaSim"); await w(800); }
  const t = await entende(x, "lan-paga"); confere(/R\$ 100,00 a mais/.test(t) && /Vence em/.test(t), "conta fixa: " + t); await clica("#cfSim"); await w(900);
  // Quadros que só aparecem com a conta de verdade ou com uma foto lida: abertos por um botão de teste.
  for (const id of ["lan-avisos", "lan-leitura"]) { await pg.evaluate((id) => { const b = document.createElement("button"); b.dataset.pq = id; b.textContent = "teste"; b.style.cssText = "position:fixed;top:0;left:0;z-index:9999"; document.body.append(b); }, id); await entende(x, id); }
});
await teste("v405 lancar: Mais, Ajustes, casal, cofrinho e conquistas se explicam e levam ao lugar certo", "#demo", async ({ pg, w, clica, texto, fecha }) => {
  const x = { pg, w }, menu = async (k) => { await fecha(); await pg.evaluate(() => document.querySelector('#bnav [data-nav="menu"]').click()); await w(500); if (k) { await pg.evaluate((k) => document.querySelector(`#mais [data-mais="${k}"]`).click(), k); await w(500); } };
  const dicas = () => pg.locator("#mais .mais-item small, #mais .mais-essenciais small").count();
  await menu(); const antes = await dicas(); await entende(x, "lan-mais", "Mostrar a explicação"); confere(await dicas() > antes + 10, "as explicações não apareceram: " + await dicas()); await entende(x, "lan-mais", "só os nomes"); confere(await dicas() === antes, "as explicações não sumiram");
  await menu("btnAjustes"); await entende(x, "lan-versao"); await clica('.aj-det[data-id="saldo"] summary'); await w(300); await entende(x, "lan-saldo");
  await menu("casal"); confere(/passa para/i.test(await entende(x, "lan-acerto")), "acerto sem a conta");
  await menu("desafio"); await clica("#dnForm [type=submit]"); await w(600); confere(/Falta guardar/.test(await entende(x, "lan-cofrinho")), "cofrinho sem a conta");
  await menu("conq"); await entende(x, "lan-selo", null, "primeiro"); await entende(x, "lan-selo", "Abrir as caixinhas", "meta"); confere(!(await pg.evaluate(() => document.getElementById("dlg").open)) && await pg.evaluate(() => document.getElementById("tab-m").getAttribute("aria-selected") === "true"), "não foi às caixinhas: " + await pg.evaluate(() => document.querySelector(".wrap").dataset.view));
});

// ---------- v404: primeiro uso e troca de celular (conta de mentira). SO="v404" npm run telas ----------
await testeDois("v404: conta nova escolhe a área sem pergunta antes; Finanças vai direto às três perguntas; a semana de comida também", async ({ cel }) => {
  confere(/Passo 1 de 3/.test(await cel.texto("#dlgBody")) && /Quanto você recebe/.test(await cel.texto("#dlgBody")), "não abriu a primeira pergunta: " + (await cel.texto("#dlgBody")).slice(0, 120));
  await cel.clica("#dlgBody .gdepois"); await cel.w(500); confere(/Comece por aqui/.test(await cel.texto("#guia")), "sem a lista Comece por aqui");
  await cel.clica("#modoAreas"); await cel.w(700); confere(await cel.pg.locator("#hub [data-area]").count() === 4, "não voltou aos quatro blocos");
  await cel.clica('[data-area="comida"]'); await cel.w(400); await cel.clica('#hub [data-ar="semana"]'); await cel.w(500);
  confere(!/O que comer esta semana/.test(await cel.texto("#dlgBody")) && await cel.pg.evaluate(() => document.getElementById("dlg").open), "a semana não abriu direto na pergunta");
}, { prefs: {} });
await teste("v405 treino: cada Entender e mudar diz por quê, a conta soma, e o botão de mudar abre a tela certa e volta", "#demo", async ({ pg, w, clica, texto }) => {
  await comMeta(pg, w); await pg.evaluate(() => { const o = JSON.parse(localStorage.getItem("cg-saude-demo")); o.perfil.alvo = 86; o.perfil.dores = ["ombro"]; o.vit = { metas: ["treino", "anotar"] }; localStorage.setItem("cg-saude-demo", JSON.stringify(o)); });
  const num = (t) => Number(String(t).replace("−", "-").replace(/[^\d,-]/g, "").replace(",", ".")), espera = async (ms = 400) => { await w(150); await pg.waitForTimeout(80); await w(ms); };
  const quadro = async (sel) => { await clica(sel); await w(200); const q = await pg.evaluate(() => ({ on: document.getElementById("pq").open, h: [...document.querySelectorAll("#pq h4")].map((x) => x.textContent), t: document.getElementById("pq").innerText, conta: [...document.querySelectorAll("#pq .pq-conta b")].map((x) => x.textContent), largo: document.getElementById("pq").scrollWidth > document.getElementById("pq").clientWidth + 1 }));
    confere(q.on && q.h.includes("Por quê") && q.h.includes("Até quando") && !q.largo && !/undefined|NaN|null/.test(q.t), `${sel}: ${JSON.stringify(q)}`); if (q.conta.length) { const v = q.conta.map(num), t = v.pop(); confere(Math.abs(v.reduce((a, b) => a + b, 0) - t) < 0.05, `${sel}: a conta não soma: ${q.conta}`); } return q; };
  const muda = async (n, titulo, volta) => { await clica(`[data-pqm="${n}"]`); await espera(); confere(titulo.test(await texto("#dlgBody h3")), `mudar ${n} abriu ${await texto("#dlgBody h3")}`); if (volta) { await clica("#dlgX"); await espera(); confere(volta.test(await texto("#dlgBody h3")), "não voltou para onde estava: " + (await texto("#dlgBody h3"))); } };
  const fechaQ = async () => { await clica("[data-pqx]"); await espera(); }, todos = async () => { const l = await pg.evaluate(() => [...document.querySelectorAll("#dlgBody [data-pq]")].map((x) => x.dataset.pq)); for (const id of l) { await quadro(`#dlgBody [data-pq="${id}"]`); await fechaQ(); } return l.join(); };
  await clica('[data-area="treino"]'); await w(300); await clica('#hub [data-ar="meudia"]'); await w(400); confere((await texto(".dia-topo")).split((await texto(".dia-anel b")).trim()).length === 2, "a meta aparece duas vezes"); confere((await todos()) === "tre-kcal,tre-prot,tre-agua", "sinais de Hoje");
  await quadro('#dlgBody [data-pq="tre-kcal"]'); await muda(0, /A sua meta/, /Meu dia/); await quadro('[data-pq="tre-kcal"]'); await muda(1, /O que você quer/); await clica("#dlgX"); await espera(); confere(await pg.locator(".dia-topo").count() === 1, "Mudar meus dados não voltou para Hoje"); await quadro('[data-pq="tre-agua"]'); await muda(0, /Anotar medidas/, /Meu dia/);
  await clica('[data-vaba="corpo"]'); await w(300); confere(/não substitui/i.test(await texto("#dlgBody")), "Corpo sem o aviso de estimativa"); confere((await todos()) === "tre-kcal,tre-prot,tre-agua,tre-medidas", "sinais de Corpo");
  await clica('[data-vaba="vitorias"]'); await w(300); await quadro('[data-pq="tre-vit"]'); await clica('[data-pqm="0"]'); await espera(); confere(await pg.evaluate(() => document.activeElement?.hasAttribute("data-vmeta")), "não levou às metas da semana");
  await pg.evaluate(() => document.getElementById("dlg").close()); await espera(); await clica('#hub [data-ar="plano"]'); await w(400); confere((await todos()) === "tre-plano,tre-kcal", "sinais do plano"); await quadro('[data-pq="tre-kcal"]'); await muda(0, /A sua meta/, /Minha meta de peso/); await quadro('[data-pq="tre-plano"]'); await muda(0, /Com quanto quer ficar/, /Minha meta de peso/);
  await pg.evaluate(() => document.getElementById("dlg").close()); await espera(); await clica('#hub [data-ar="monta"]'); await w(400); await clica('[data-plocal="academia"]'); await clica('[data-pobj="ganhar"]'); await w(200); await quadro('[data-pq="tre-dados"]'); await fechaQ(); for (let k = 0; k < 4; k++) { await clica("#pSegue"); await w(300); }
  await pg.evaluate(() => document.getElementById("dlg").close()); await espera(); const q = await quadro('#hub [data-pq="tre-semana"]'); confere(/4 dias por semana/.test(q.t) && /séries/.test(q.t) && /\/20\d\d/.test(q.t), "treino da semana: " + q.t); await muda(2, /Dias, tempo ou lugar/); await clica("#dlgX"); await espera(); confere(!(await ondeEsta(pg)).dlg, "o Voltar devia cair na área");
  await clica('#hub [data-ar="treino"]'); await w(400); await quadro('#dlgBody [data-pq="tre-semana"]'); await muda(3, /O que você quer mudar/, /Meu dia/); await clica('[data-vdia="0"]'); await w(300); await quadro('[data-pq="tre-dia"]'); await fechaQ();
  await clica('[data-vex="0"]'); await w(300); const x = await quadro('[data-pq="tre-ex"]'); confere(/Trabalha/.test(x.t) && /Não força o que dói: ombro/.test(x.t), "exercício: " + x.t); await muda(0, /Trocar/); await clica("#dlgX"); await w(300); await clica("#dlgX"); await w(300);
  await clica("#vdVai"); await w(400); await quadro('[data-pq="tre-ex"]'); const ns = await pg.locator(".vd-series li").count(); await muda(1, /./); confere(await pg.locator(".vd-series li").count() === ns + 1, "Fazer mais uma série não somou"); confere(await pg.locator("#vdFaz").count() === 1, "não voltou ao exercício");
});
await teste("v405 treino: quem precisa de profissional não vê calorias nem o quadro da meta", "#demo", async ({ pg, w, clica, texto }) => {
  for (const mexe of [{ idade: 16 }, { cuidados: ["gestante"] }, { cuidados: ["transtorno"] }]) {
    await pg.evaluate((m) => localStorage.setItem("cg-saude-demo", JSON.stringify({ perfil: { sexo: "f", idade: 30, altura: 165, peso: 60, objetivo: "perder", dias: 3, ...m } })), mexe); await pg.reload(); await w(1500); await paraAsAreas(pg, w); await clica('[data-area="treino"]'); await w(300);
    for (const t of ["meudia", "corpo", "plano"]) { await clica(`#hub [data-ar="${t}"]`); await w(400); const x = await texto("#dlgBody"); confere(!/\d\s*kcal/.test(x) && await pg.locator('#dlgBody [data-pq="tre-kcal"],#dlgBody [data-pq="tre-prot"]').count() === 0, `${t} com ${JSON.stringify(mexe)}: ${x.slice(0, 200)}`); await pg.evaluate(() => document.getElementById("dlg").close()); await w(300); await pg.waitForTimeout(80); await w(300); }
  }
});
await teste("Estoque de casa: dizer quanto tem, acabou, pôr na lista, desfazer e a receita avisa", "#demo", async ({ pg, w }) => {
  await paraAsAreas(pg, w);
  const toca = async (q) => { await pg.evaluate((x) => { const e = document.querySelector(x); if (!e) throw new Error("sem " + x); e.click(); }, q); await pg.waitForTimeout(350); }, txt = () => pg.evaluate(() => document.getElementById("dlgBody").innerText);
  await toca('[data-area="comida"]');
  await toca('[data-ar="estoque"]'); await pg.fill("#esTxt", "arroz"); await toca('#esForm [type="submit"]');
  await pg.fill("#esNum", "2"); await pg.selectOption("#esMed", { label: "colheres de sopa" }); await toca('#esQ [type="submit"]');
  let t = await txt(); if (!/Está acabando/i.test(t) || !/2 colheres/.test(t)) throw new Error("2 colheres de arroz: " + t.slice(0, 400));
  await toca('[data-es="arroz"]'); await toca('[data-eq="0"]'); t = await txt(); if (!/Acabou/.test(t) || !/Pôr 1 item na lista/.test(t)) throw new Error("acabou: " + t.slice(0, 400));
  await toca("#esLista"); t = await txt(); if (!/Já está na lista/.test(t)) throw new Error("lista: " + t.slice(0, 300));
  await pg.fill("#esTxt", "detergente e papel higiênico"); await toca('#esForm [type="submit"]'); t = await txt(); if (!/detergente/i.test(t) || !/papel/i.test(t)) throw new Error("outros: " + t.slice(0, 400));
  const larga = await pg.evaluate(() => document.getElementById("dlg").scrollWidth - document.getElementById("dlg").clientWidth); if (larga > 0) throw new Error("largo " + larga);
});

await teste("v405 comida: cada Entender e mudar diz o porquê, e o botão leva ao lugar de mudar", "#demo", async ({ pg, w, clica, texto }) => {
  await comMeta(pg, w); await clica('[data-area="comida"]'); await w(300);
  const nomes = await pg.locator("#hub [data-ar]").evaluateAll((l) => l.map((b) => b.dataset.ar)); confere(new Set(nomes).size === nomes.length, "função repetida na área: " + nomes);
  const passa = async () => { await new Promise((r) => setTimeout(r, 150)); await w(500); await new Promise((r) => setTimeout(r, 100)); }, titulo = () => texto("#dlgBody h3");
  const quadro = async (id, onde = "#dlgBody") => { await clica(`${onde} [data-pq="${id}"]`); await w(300); const t = limpa(await texto("#pq")); confere(/Por quê/.test(t) && /Até quando/.test(t) && !/undefined|NaN|<|null/.test(t), `${id} sem o porquê ou o prazo: ${t}`); return t; };
  const muda = async (nome, espera) => { await pg.locator("#pq [data-pqm]", { hasText: nome }).first().click(); await passa(); const t = await titulo(); confere(espera.test(t) && await pg.evaluate(() => document.getElementById("dlg").open && !document.getElementById("pq").open), `"${nome}" levou a "${t}"`); };
  const fecha = async () => { await pg.evaluate(() => document.getElementById("dlg").close()); await passa(); };
  await clica('[data-ar="estoque"]'); await w(300); await quadro("com-estoque"); await clica("[data-pqx]"); await passa(); await fecha();
  await clica('#hub [data-ar="semana"]'); await w(300); await clica("#rcSegue"); await w(200); await clica("#rcSegue"); await w(300); await quadro("com-valor"); await muda("Mudar quem come", /Quem vai comer/);
  await clica("#rcSegue"); await w(200); await clica("#rcSegue"); await w(200); await clica("#rcSegue"); await w(500); confere(/Comida da semana/.test(await titulo()), "a semana pronta não apareceu: " + await titulo());
  const c = await quadro("com-compra"), v = [...c.matchAll(/R\$ ([\d.]+,\d\d)/g)].map((x) => Math.round(Number(x[1].replace(/\./g, "").replace(",", ".")) * 100)); confere(v[1] + v[2] === v[3] && v[0] === v[3], "usa + sobra não fecha com o total: " + v.slice(0, 4)); await muda("Ver item por item", /O que você vai comprar/);
  await quadro("com-compra"); await muda("Mudar quanto quero gastar", /Quanto quer gastar/); await fecha();
  confere(/A semana vai até/.test(await quadro("com-semana", "#hub")), "sem o fim da semana"); await muda("Ver a semana", /Comida da semana/); await quadro("com-semana"); await muda("Montar outra semana", /Quem vai comer/); await fecha();
  await clica('#hub [data-ar^="prato:"]'); await w(300); await quadro("com-prato"); await muda("Mudar a minha meta", /./); await fecha();
  await clica('[data-ar="receitas"]'); await w(300); await clica("#rcPor"); await w(300); await clica("#rcAprova"); await w(500);
  await quadro("com-lista"); await muda("quanto quero gastar", /Lista de mercado/); confere(await pg.evaluate(() => document.activeElement.id === "mlLimite"), "o cursor devia ir para o limite"); await quadro("com-lista"); await muda("Anotar preços", /Anotar preços/); await fecha();
  await clica('[data-ar="mercado"]'); await w(400); for (const t of ["arroz 25,90 no Assaí", "arroz 22,90 no Atacadão"]) { await pg.locator("#mlNome").fill(t); await clica(".ml-adicionar"); await w(300); }
  await clica("#mlComparar"); await w(300); confere(/Qual o melhor mercado/.test(await titulo()), "não abriu a comparação"); await fecha();
  await clica('[data-ar="gastomerc"]'); await w(300); confere(/Mercado em/.test(await titulo()) && await pg.locator("#limForm").count(), "o gasto do mercado não abriu a conta dele");
});
await teste("v423 desafio de hoje: troca, marca feito, desfaz e continua marcado ao voltar", "#demo", async ({ pg, w, clica }) => {
  const ver = () => pg.locator(".ar-desafio").innerText();
  await paraAsAreas(pg, w);
  const um = await ver(); await clica("[data-ar=dtroca]"); await w(300); const dois = await ver(); confere(um !== dois && /Desafio de hoje/.test(dois), "Outro não trocou: " + dois);
  await PR(pg, "v423-desafio"); await clica("[data-ar=dfeito]"); await w(300); confere(/Feito hoje/.test(await ver()) && await pg.locator("[data-ar=dfeito]").count() === 0, "não marcou");
  await pg.getByRole("button", { name: "Desfazer" }).first().click(); await w(300); confere(/Desafio de hoje/.test(await ver()), "Desfazer não voltou"); await clica("[data-ar=dfeito]"); await w(300);
  const lados = await pg.evaluate(() => [...document.querySelectorAll(".ar-d-bts .btn")].every((b) => b.getBoundingClientRect().height >= 44)); confere(lados, "botão pequeno");
});
await teste("v423 motorista: o aviso por voz liga e desliga, e a escolha vai para a aba do Android", "#motorista", async ({ pg, w, clica }) => {
  await pg.evaluate(() => document.querySelector('#bnav [data-nav="mot"]').click()); await w(800); await clica('.mot-tiles-comecar [data-mot-sub="onde"]'); await w(700);
  confere(await pg.locator("#orVoz").isChecked(), "devia vir ligado"); await pg.locator("#orVoz").uncheck(); await w(300);
  confere(/desligado/.test(await pg.locator("body").innerText()), "não avisou"); await pg.locator("#orReg").selectOption("praia"); await w(400); confere(!await pg.locator("#orVoz").isChecked(), "não guardou a escolha");
});
await teste("v423 contas: um botão Calendário só no celular", "#demo", async ({ pg, w }) => {
  await pg.evaluate(() => document.querySelector('#bnav [data-nav="contas"]').click()); await w(700);
  const n = await pg.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.offsetParent && b.textContent.trim() === "Calendário").length); confere(n === 1, "Calendário aparece " + n + " vezes");
});
await teste("v421 mercado: a lista real colada no campo de cima vira 43 itens, com valor e mercado", "#demo", async (t) => {
  const { pg, w, clica } = t, REAL = `- Pão de forma \n- Manteiga\n- Café\n- Leite\n- Açúcar\n\n- Peito de frango\n- Carne bovina\n- Carne suína \n- Linguiça toscana\n- Salsicha\n\n- Arroz\n- Feijão\n- Macarrão\n- Molho de tomate\n- Farofa/farinha de mandioca\n\n- Batata\n- Batata palha\n- Maionese\n- Pão de cachorro-quente\n- Milho\n- Ovos\n\n- Tomate\n- Cebola\n- Alho\n- Alface\n- Limão\n- Cheiro-verde\n\n- Óleo\n- Sal\n- Temperos: \n- Ketchup\n- Mostarda\n\n- Água mineral 1,5 L\n- Refrigerante 2 L\n- Suco\n\n- Papel higiênico \n- Guardanapo \n- Sabão em pedra\n- Detergente \n- Desinfetante \n- Coala\n- Copo descartável \n- Pano de chão`;
  await abreMercado(t); await pg.locator("#mlNome").fill(REAL); await w(600);
  const r = limpa(await pg.locator(".mk-vence").innerText()); confere(/Costuma sair melhor no \S+.*\d+% abaixo da média\. Sua lista: cerca de R\$ \d/.test(r), "faltou o mercado ou o valor: " + r);
  confere(/Procon-SP, dezembro de 2025/.test(limpa(await pg.locator("#dlgBody").innerText())), "faltou a fonte"); await PR(pg, "v421-melhor");
  await clica("#mcVolta"); await w(300); confere(await pg.locator(".ml-item").count() === 43, "deviam ser 43 itens: " + await pg.locator(".ml-item").count());
});
await teste("v421 finanças: O que fazer agora tem até 3 passos e o botão abre a tela certa", "#demo", async ({ pg, w }) => {
  const n = await pg.locator(".hoje-card .hoje-item").count(); confere(n >= 1 && n <= 3, "passos: " + n);
  confere(await pg.locator(".hoje-card .hoje-item").evaluateAll((l) => l.every((x) => x.querySelector(".btn")?.offsetHeight !== 0)), "passo sem botão");
  await PR(pg, "v421-passos");
});
await teste("v420 mercado: cola a lista, vê o melhor mercado e apaga a lista toda com Desfazer", "#demo", async (t) => {
  const { pg, w, clica } = t, corpo = async () => limpa(await pg.locator("#dlgBody").innerText());
  await abreMercado(t);
  confere(await pg.locator("#mlLimpa").count() === 0, "lista vazia não precisa de Apagar");
  await clica("#mlComparar"); await w(300); await clica("#mcForm button[type=submit]"); await w(200); confere(await pg.locator("#mcTexto").count() === 1, "lista em branco não pode seguir");
  await pg.locator("#mcTexto").fill("- Arroz\n- Feijão\n2 leites"); await clica("#mcForm button[type=submit]"); await w(400);
  confere(/anote 2 preços em dois mercados/.test(await corpo()) && await pg.locator(".mk-vence").count() === 0, "sem preço não pode escolher mercado: " + await corpo());
  for (const [m, ps] of [["Assaí", ["20", "8", "5"]], ["Atacadão", ["22", "9", "4"]]]) {
    await clica("#mcAnota"); await w(300); await clica(`[data-mpm="${m}"]`); await w(200);
    for (let i = 0; i < 3; i++) await pg.locator("[data-mpp]").nth(i).fill(ps[i]);
    await clica("#mpRoot button[type=submit]"); await w(400);
  }
  const r = limpa(await pg.locator(".mk-vence").innerText()); confere(/Compre no Assaí R\$ 1,00 a menos que no Atacadão\. Comparei 3 de 3 itens/.test(r), "resposta errada (38,00 contra 39,00): " + r);
  await PR(pg, "v420-melhor"); await clica("#mcVolta"); await w(300);
  confere(await pg.locator(".ml-item").count() === 3, "a lista devia ter 3 itens");
  await clica("#mlLimpa"); await w(200); confere(await pg.locator(".ml-item").count() === 3, "um toque só não pode apagar"); await clica("#mlLimpa"); await w(400);
  confere(await pg.locator(".ml-item").count() === 0, "não apagou"); await clica("#toast button"); await w(500); confere(await pg.locator(".ml-item").count() === 3, "o Desfazer não trouxe a lista de volta");
});
// ---------- v405: "Entender e mudar" na parte do carro. SO="v405 carro" npm run telas ----------
/** Toca no sinal, confere o porquê (e a soma, quando é toda em reais) e devolve o texto; com `mudar`, segue pelo botão. */
const quadroDoCarro = async ({ pg, w, clica }, id, onde, mudar = "") => {
  await clica(`${onde} [data-pq="${id}"]`); await w(300);
  const q = await pg.evaluate(() => { const d = document.getElementById("pq"); return { aberto: d.open, porque: d.querySelector("h4 + p")?.innerText || "", texto: d.innerText.replace(/\s+/g, " "), conta: [...d.querySelectorAll(".pq-conta b")].map((b) => b.innerText), larga: d.scrollWidth > d.clientWidth, erro: /undefined|NaN|\[object/.test(d.innerText) }; });
  confere(q.aberto && q.porque.length > 20 && !q.larga && !q.erro, `${id}: o quadro não abriu com o porquê: ${JSON.stringify(q).slice(0, 140)}`);
  if (q.conta.length > 1 && q.conta.every((x) => /R\$/.test(x))) {
    const v = q.conta.map((x) => (/[−-]/.test(x) ? -1 : 1) * Number(x.replace(/[^\d,]/g, "").replace(",", "."))), tot = v.pop();
    confere(Math.abs(v.reduce((a, b) => a + b, 0) - tot) < 0.011, `${id}: a conta não soma: ${q.conta.join(" | ")}`);
  }
  if (mudar) { await pg.locator("#pq [data-pqm]", { hasText: mudar }).first().evaluate((e) => e.click()); await w(700); confere(!(await pg.evaluate(() => document.getElementById("pq").open)), `${id}: o quadro ficou aberto depois de ${mudar}`); }
  else { await clica("#pq [data-pqx]"); await w(400); }
  return q.texto;
};
const abreDaBusca = async ({ pg, w, clica }, id, termo) => { await pg.evaluate(() => document.getElementById("btnBuscarM")?.click() || document.getElementById("btnBuscar")?.click()); await w(500); await pg.locator("#bgQ").fill(termo); await w(400); await clica(`#bgRes [data-go="${id}"]`); await w(700); };
await teste("v405 carro: Carro, custo por km, veículo, reserva e peça explicam o número e levam para mudar", "#motorista", async (t) => {
  const { pg, w, clica, fecha } = t, titulo = () => t.texto("#dlgBody h3"), carro = async () => { await fecha(); await w(300); await clica('#bnav [data-nav="mot"]'); await w(700); await clica('[data-mot-aba="carro"]'); await w(600); };
  await carro();
  await quadroDoCarro(t, "car-km", "#pane-mot", "Anotar o km"); confere(await pg.locator("#odoAg").count(), "não abriu o campo do km"); await pg.locator("#odoAg").fill("84120"); await clica("#odoAgForm button[type=submit]"); await w(700);
  await quadroDoCarro(t, "car-pecas", "#pane-mot", "Mudar o combustível"); confere(await pg.locator("#fcForm").count(), "não abriu a ficha"); await carro();
  await clica("#mabCusto"); await w(500); await quadroDoCarro(t, "car-custo", "#dlg", "Mudar os números do carro"); confere(/Meu carro ou moto/.test(await titulo()), "não abriu os números do carro");
  confere(await pg.evaluate(() => { const c = (s) => getComputedStyle(document.querySelector(s)).color; return c("#rcTopo .rc-topo b") === c("#rcTopo"); }), "o custo do mês voltou a sumir no cartão escuro");
  await quadroDoCarro(t, "car-veic", "#dlg", "Mudar os km rodados"); confere(await pg.evaluate(() => document.activeElement?.dataset.k === "kmMes"), "não levou ao campo dos km"); await carro();
  await clica("#mabCusto"); await w(500); await quadroDoCarro(t, "car-vazio", "#dlg", "Mudar que corrida"); confere(await pg.locator("#fx-km-r").count(), "não abriu as faixas"); await fecha(); await clica('#bnav [data-nav="inicio"]'); await w(500); await abreDaBusca(t, "leitor", "flutuante"); await quadroDoCarro(t, "car-corrida", "#dlg", "Mudar que corrida"); confere(await pg.locator("#fx-km-r").count(), "não abriu as faixas"); await quadroDoCarro(t, "car-faixas", "#dlg"); await carro();
  await clica('[data-peca="pastilhas"]'); await w(500); await quadroDoCarro(t, "car-peca", "#dlg", "Mudar de quantos"); confere(await pg.evaluate(() => document.activeElement?.id === "pecaCada"), "não levou ao intervalo da peça"); await carro();
  await clica("#mabReserva"); await w(700); const dia = async () => dinheiro(await t.texto("#rsTitulo")), v0 = await dia();
  confere((await quadroDoCarro(t, "car-reserva-tela", "#pane-mot")).replace(/\s/g, " ").includes(v0), "o quadro mostra outro valor por dia");
  await clica('[data-rs-parte="seguro"]'); await w(200); const v1 = await dia(), q = limpa(await quadroDoCarro(t, "car-reserva-tela", "#pane-mot", "Mudar os números do carro")); confere(v1 !== v0 && q.includes(v1) && !/Seguro R\$/.test(q), "o quadro não acompanhou a parte desmarcada");
  confere(/Meu carro ou moto/.test(await titulo()), "a reserva não levou aos números do carro");
});
await teste("v405 carro: pôr o mês em ordem, planos, recibo, resumo do ano, ranking e desafio explicam e levam para mudar", "#motorista", async (t) => {
  const { pg, w, clica, fecha } = t, jornada = async () => { await fecha(); await w(300); await clica('#bnav [data-nav="mot"]'); await w(700); };
  await abreDaBusca(t, "ordem", "ordem"); for (const id of ["car-virar", "car-repor", "car-ordem"]) await quadroDoCarro(t, id, "#dlg");
  await quadroDoCarro(t, "car-guardado", "#dlg", "Guardar ou retirar"); confere(!(await pg.evaluate(() => document.getElementById("dlg").open)) && await pg.locator("#pane-m").isVisible(), "não abriu as caixinhas");
  await clica('#bnav [data-nav="inicio"]'); await w(500); await abreDaBusca(t, "planos", "planos"); await quadroDoCarro(t, "car-planos", "#dlg", "Ver e mudar as contas"); confere(await pg.locator("#pane-f").isVisible(), "não abriu as contas");
  await clica('#bnav [data-nav="inicio"]'); await w(500); await jornada(); await clica('[data-mot-sub="recibo"]'); await w(600); await pg.locator("#rcValor").fill("180,00"); await pg.locator("#rcPed").fill("14,60"); await pg.locator("#rcDesc").fill("10"); await w(200);
  await quadroDoCarro(t, "car-recibo", "#pane-mot", "Dar um desconto"); confere(await pg.evaluate(() => document.activeElement?.id === "rcDesc"), "não levou ao desconto");
  await jornada(); await clica('[data-mot-aba="resumo"]'); await w(500); await clica('[data-mot-sub="anual"]'); await w(700); confere(/12\/2026|31\/12/.test(await quadroDoCarro(t, "car-ano", "#pane-mot")), "não diz quando o ano acaba");
  await quadroDoCarro(t, "car-ano", "#pane-mot", "Lançar um gasto"); confere(await pg.evaluate(() => document.body.classList.contains("lancando")), "não abriu o Lançar");
  await pg.goBack(); await w(600); await clica('#bnav [data-nav="menu"]'); await w(600); await clica('#mais [data-mais="salas"]'); await w(800); await clica('#comAbas [data-com="desafios"]'); await w(1200); await clica('[data-ds-vista="ranking"]'); await w(800);
  confere(/últimos 7 dias/.test(await quadroDoCarro(t, "car-rank", "#pane-mot")), "o ranking não diz o período"); await clica('[data-ds-vista="grupos"]'); await w(600);
  await pg.locator("#dsApelido").fill("Teste"); await clica("#dsIrCriar"); await pg.locator("#dsNome").fill("Turma"); await clica("#dsCriar"); await w(1500);
  confere(/Termina em \d\d\/\d\d/.test(await quadroDoCarro(t, "car-desafio", "#pane-mot", "Trocar o jeito")) && await pg.evaluate(() => document.querySelector(".ds-crit").open), "o desafio não diz quando termina ou não abriu o Comparar");
});

await teste("v405 contas: cada Entender e mudar abre com o porquê, a conta soma e o botão leva ao lugar certo", "#demo", async ({ pg, w, clica, fecha }) => {
  await pg.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^cg-demo-v/.test(x)), d = JSON.parse(localStorage.getItem(k)), c = d.cartoes[0];
    d.lancamentos.push({ id: "v405p", data: "2026-10-20", descricao: "Geladeira", tipo: "Despesa", categoria: "Outros", forma: "Cartão de crédito", cartao_id: c.id, valor: 1000, parcelas: 10 });
    d.fixos.push({ id: "v405f", tipo: "Despesa", descricao: "Acordo do banco", categoria: "Outros", dia: 20, valor: 200, forma: "Boleto", desde: "2026-09-01", ate: "2027-02-01" }); localStorage.setItem(k, JSON.stringify(d)); });
  await pg.reload(); await w(2500); await fecha();
  const valor = (t) => { const m = limpa(t).match(/([−-] ?)?R\$ ?([\d.]+,\d\d)/); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, "").replace(",", ".")) : NaN; };
  const onde = () => pg.evaluate(() => ({ dlg: document.getElementById("dlg").open ? document.querySelector("#dlgBody h3")?.innerText || "" : "", lanca: document.body.classList.contains("lancando"), pane: [...document.querySelectorAll("[role=tabpanel]")].filter((x) => !x.hidden).map((x) => x.id).join(), foco: document.activeElement?.id || document.activeElement?.className || "" }));
  const aba = (k) => ['#bnav [data-nav="l"]', `.tabs [data-tab="${k}"]`];
  const casos = [
    ["con-extrato", aba("l"), /lançar um gasto/i, (o) => o.lanca],
    ["con-fixas", [...aba("f"), '[data-ct-aba="mes"]'], /cadastrar uma conta/i, (o) => o.pane === "pane-f"],
    ["con-prazo", [...aba("f"), '[data-ct-aba="mes"]'], /até quando vai/i, (o) => /Editar conta/.test(o.dlg), /fevereiro de 2027/],
    ["con-falta", ['#bnav [data-nav="contas"]'], /calendário/i, (o) => /Calendário/.test(o.dlg)],
    ["con-dia", [...aba("f"), '[data-ct-aba="dia"]'], /lançar um gasto/i, (o) => o.lanca],
    ["con-calendario", ['#bnav [data-nav="contas"]', "#vencCal"], /cadastrar uma conta/i, (o) => o.pane === "pane-f" && !o.dlg],
    ["con-cartao", aba("c"), /informar o limite/i, (o) => /Mudar o cartão/.test(o.dlg) && o.foco === "eLim", /Fecha dia 01\/12.*Vence dia 08\/12/],
    ["con-proximas", aba("c"), /mudar geladeira/i, (o) => /Editar lançamento/.test(o.dlg), /Geladeira vai até agosto de 2027/],
    ["con-fatura", [...aba("c"), "#pane-c [data-fat]"], /mudar o valor/i, (o) => /Fatura/.test(o.dlg) && o.foco === "eValor", /Fechou dia 01\/11/],
    ["con-caixinhas", aba("m"), /mudar a meta/i, (o) => /Caixinha Viagem/.test(o.dlg)],
    ["con-limites", aba("m"), /mudar os limites/i, (o) => o.pane === "pane-m" && /money/.test(o.foco)],
    ["con-caixa", [...aba("m"), '[data-caixa="Viagem"]'], /mudar a meta/i, (o) => /Caixinha Viagem/.test(o.dlg)],
    ["con-gasto", [...aba("m"), "[data-analise]"], /limites por categoria/i, (o) => o.pane === "pane-m" && /money/.test(o.foco)],
    ["con-previsao", [...aba("m"), "[data-analise]"], /limite do mês/i, (o) => o.foco === "tetoValor"],
    ["con-meses", [...aba("m"), "[data-analise]"], /para onde foi/i, (o) => /Para onde foi/.test(o.dlg)],
    ["con-categoria", [...aba("m"), "[data-analise]", ".cat-row.over"], /mudar o limite/i, (o) => o.foco === "limValor"],
  ];
  for (const [id, passos, botao, chegou, extra] of casos) {
    for (const s of passos) { await clica(s); await w(450); }
    confere(await pg.locator(`[data-pq="${id}"]`).count(), `sem o sinal ${id}`);
    await clica(`[data-pq="${id}"]`); await w(250);
    const t = limpa(await pg.locator("#pq").innerText()); confere(/Por quê/.test(t) && /Até quando/.test(t), `${id} abriu sem o porquê ou sem o prazo: ${t.slice(0, 90)}`);
    if (extra) confere(extra.test(t), `${id} não diz o prazo certo: ${t.slice(0, 200)}`);
    const ns = (await pg.locator("#pq .pq-conta b").allInnerTexts()).map(valor);
    if (ns.length) { const total = ns.pop(), soma = ns.reduce((a, b) => a + b, 0); confere(Math.abs(soma - total) < 0.006, `${id}: a conta não soma (${soma} e ${total})`); }
    await pg.locator("#pq [data-pqm]").filter({ hasText: botao }).first().evaluate((e) => e.click()); await w(800);
    const o = await onde(); confere(chegou(o), `${id}: o botão não levou ao lugar certo: ${JSON.stringify(o)}`);
    if (o.lanca) { await pg.evaluate(() => history.back()); await w(500); } await fecha(); await w(400);
  }
});
await teste("v405 inicio: cada número do Início e do Planejar explica por quê, até quando e leva à mudança certa", "#demo", async ({ pg, w, clica, texto }) => {
  const fechaPq = async () => { await clica("[data-pqx]"); await w(300); }, abreTodos = async (raiz, esperados) => {
    const ids = await pg.evaluate((r) => [...document.querySelectorAll(`${r} [data-pq]`)].filter((b) => b.getBoundingClientRect().height > 0).map((b) => b.dataset.pq), raiz);
    confere(esperados.every((i) => ids.includes(i)), `${raiz} sem algum sinal: ${ids}`);
    for (const i of esperados) { await clica(`${raiz} [data-pq="${i}"]`); await w(250); const t = limpa(await texto("#pq")); confere(/Por quê/.test(t) && !/undefined|NaN|null/.test(t) && await pg.locator("#pq [data-pqm]").count(), `${i}: ${t.slice(0, 160)}`); await fechaPq(); }
  };
  const muda = async (id, nome) => { await clica(`[data-pq="${id}"]`); await w(250); await pg.locator("#pq [data-pqm]", { hasText: nome }).first().click(); await w(900); };
  await abreTodos("#resumo", ["ini-hoje"]);
  const hoje = dinheiro(await texto(".ini-hj")); await clica('[data-pq="ini-hoje"]'); await w(250); const q = limpa(await texto("#pq"));
  confere(hoje === "R$ 37,58" && q.includes(hoje) && /R\$ 638,80/.test(q) && /17/.test(q) && /14 de novembro/.test(q) && /30 de novembro/.test(q), "a conta de hoje não fecha: " + q.slice(0, 300)); await fechaPq();
  await muda("ini-hoje", "passo a passo"); confere(/passo a passo/.test(await texto("#dlgBody h3")), "não abriu o passo a passo"); await clica("#enFecha"); await w(500);
  await muda("ini-hoje", "o que entra"); confere(/Entradas de novembro/.test(limpa(await texto("#dlgBody"))), "não abriu as entradas"); await pg.evaluate(() => document.getElementById("dlg").close()); await w(500);
  await muda("ini-reserva", "Mudar os 25%"); confere(await pg.locator("#rsPct").count(), "não abriu a porcentagem"); await pg.evaluate(() => document.getElementById("dlg").close()); await w(500);
  await muda("ini-hoje", "Anotar um gasto"); confere(await pg.locator("#fValor").isVisible(), "não abriu o lançar"); await clica("#lancFechar"); await w(600);
  await clica('#bnav [data-nav="m"]'); await w(900); await abreTodos("#pane-m", ["plan-livre", "con-caixinhas"]);
  const antes = reaisDe(await texto("#pane-m .sobra-valor")); await muda("plan-livre", "Descontar"); const menos = reaisDe(await texto("#pane-m .sobra-valor")); confere(Math.abs(antes - menos - 127.78) < 0.01, `as metas não saíram do livre: ${antes} ${menos}`);
  await muda("plan-livre", "Não contar"); confere(reaisDe(await texto("#pane-m .sobra-valor")) === antes, "não voltou");
  await pg.evaluate(() => document.querySelectorAll("#pane-m .pl-det").forEach((d) => (d.open = true))); await w(300); await abreTodos("#pane-m", ["plan-limite", "con-limites", "plan-avisos"]);
  await muda("plan-limite", "Escolher um limite"); confere(await pg.evaluate(() => document.activeElement?.id === "tetoValor"), "não foi ao campo do limite");
  await muda("con-caixinhas", "Viagem"); confere(await pg.locator("#metaForm").count(), "não abriu a meta"); await abreTodos("#dlgBody", ["ini-meta"]);
  await muda("ini-meta", "Mudar a meta"); confere(await pg.evaluate(() => document.activeElement?.id === "metaValor"), "não foi ao valor da meta");
});

await testeDois("v404: a cópia de um celular traz treino, dieta e medidas para o outro, e repetir não duplica", async ({ cel, tab }) => {
  const saude = { perfil: { sexo: "f", idade: 30, altura: 165, peso: 60 }, medidas: [{ data: "2026-12-01", peso: 60 }], agua: { "2026-12-02": 3 }, outros: [{ id: "o1", nome: "Ana" }] }, le = () => tab.pg.evaluate(() => JSON.parse(localStorage.getItem("cg-saude")));
  await cel.pg.evaluate((s) => localStorage.setItem("cg-saude", JSON.stringify(s)), saude);
  const abre = async (d) => { await d.pg.evaluate(() => document.querySelector('#bnav [data-nav="menu"]').click()); await d.w(500); await d.clica('#mais [data-mais="copia"]'); await d.w(500); };
  await abre(cel); const [b] = await Promise.all([cel.pg.waitForEvent("download", { timeout: 5000 }), cel.clica("#cpBaixar")]), arq = await b.path();
  const restaura = async () => { await abre(tab); const [f] = await Promise.all([tab.pg.waitForEvent("filechooser", { timeout: 5000 }), tab.pg.locator("#cpRest").click()]); await f.setFiles({ name: "copia.json", mimeType: "application/json", buffer: (await import("node:fs")).readFileSync(arq) }); await tab.w(700); };
  await restaura(); confere(/itens de treino, dieta e medidas/.test(await tab.texto("#dlgBody")), "não ofereceu: " + (await tab.texto("#dlgBody")).slice(0, 200));
  await tab.clica("#rsSim"); await tab.w(900); confere(/Pronto/.test(await tab.texto("#dlgBody")), "não terminou: " + (await tab.texto("#dlgBody")).slice(0, 160));
  const r = await le(); confere(r.perfil.peso === 60 && r.medidas.length === 1 && r.agua["2026-12-02"] === 3 && r.outros[0].nome === "Ana", "faltou algo: " + JSON.stringify(r).slice(0, 200));
  await tab.pg.evaluate(() => document.getElementById("dlg").close()); await tab.w(400); await restaura(); confere(/Está tudo aqui/.test(await tab.texto("#dlgBody")), "repetir devia dizer que está tudo aqui");
});
await teste("Meu grupo: criar, contar o treino uma vez, desfazer, mandar receita e sair", "#demo", async ({ pg, w, clica, texto }) => {
  await clica('#bnav [data-nav="menu"]'); await w(500); await clica('#mais [data-mais="irTreino"]'); await w(600); await clica('#hub [data-ar="grupo"]'); await w(700);
  await clica("#gpCria button"); confere(/apelido/.test(await texto("#gpMsg")), "não pediu o apelido");
  await pg.locator("#gpAp").fill("Teste"); await pg.locator("#gpNome").fill("Turma"); await clica("#gpCria button"); await w(800);
  confere(/Bia/.test(await texto("#gpPlacar")), "o placar da semana não apareceu");
  await clica("#gpTreinei"); await w(700); confere(/Você/.test(await texto("#gpPlacar")) && await pg.locator("#gpTreinei").isDisabled(), "o treino não contou, ou contaria duas vezes");
  await pg.locator("button", { hasText: "Desfazer" }).first().click(); await w(600); confere(!/Você/.test(await texto("#gpPlacar")), "o Desfazer não tirou do placar");
  confere(/Hoje treinou Bia/.test(await texto("#gpPlacar")), "não disse quem treinou hoje");
  await clica("[data-gp-t]"); await w(600); confere(/Treino de Bia/.test(await texto("#dlgBody")) && await pg.locator("#vdRec, [data-vrec]").count(), "não deu para usar o treino da amiga"); await clica("#vdVoltar"); await w(700);
  await clica("[data-gp-r]"); await w(700); await clica("#rcGrupo"); await w(700); confere(/Mandada/.test(await texto("#rcGrupo")), "a receita não foi para o grupo");
  await clica(".rc-volta"); await w(600); await clica("#gpSai"); await clica("#gpSai"); await w(800); confere(await pg.locator("#gpCria").count(), "sair não voltou para a entrada");
});

await teste("v427 grupo em abas, Gastar o mínimo e Mais em setores", "#demo", async ({ pg, w, clica, texto }) => {
  await clica('#bnav [data-nav="menu"]'); await w(500);
  const h = (await pg.locator("#mais .mais-grupo h2").allInnerTexts()).join("|"); confere(/^Meu mês\|Contas e cartões\|Guardar e planejar\|Salário e cálculos/.test(h), "setores fora de ordem: " + h);
  await clica('#mais [data-mais="irTreino"]'); await w(600); await clica('#hub [data-ar="grupo"]'); await w(700);
  await pg.locator("#gpAp").fill("Teste"); await pg.locator("#gpNome").fill("Turma"); await clica("#gpCria button"); await w(800);
  confere(await pg.locator("#gpPlacar").isVisible() && !(await pg.locator("#gpTxt").isVisible()), "o grupo não abriu no ranking");
  await pg.locator('[data-gp-aba="c"]').click(); await w(300); confere(!(await pg.locator("#gpPlacar").isVisible()) && await pg.locator("#gpTxt").isVisible(), "a aba Conversa não abriu");
  if (process.env.FOTO_GRUPO) await pg.screenshot({ path: process.env.FOTO_GRUPO });
  await pg.locator("#gpTxt").fill("Oi, turma"); await pg.locator("#gpForm button").click(); await w(600); confere(/Oi, turma/.test(await texto("#gpLista")), "a mensagem não entrou");
  await pg.evaluate(() => document.getElementById("dlg").close()); await w(300);
  await clica('#bnav [data-nav="menu"]'); await w(500); await clica('#mais [data-mais="irComida"]'); await w(600); await clica('#hub [data-ar="semana"], #hub [data-ar="receitas"]'); await w(700);
  if (await pg.locator("#rcMontar").count()) { await clica("#rcMontar"); await w(400); }
  await clica("#rcSegue"); await w(300); await clica("#rcSegue"); await w(1200);
  const bt = await texto("#rcMenor"), v = bt.replace(/^[^R]*/, ""); await clica("#rcMenor"); await w(300);
  confere(v && (await texto("#rcOrcV")).trim() === v.trim() && !/Não fecha/.test(await texto("#rcDiz")), `o mínimo não foi aceito: ${bt} / ${await texto("#rcDiz")}`);
  await clica("#rcSegue"); await w(1500); confere(!/acima dos/.test(await texto("#dlgBody")), "a semana mínima passou do valor");
});
await teste("Postar: um prato da pessoa vira imagem na tela do app, com volta para a lista", "#demo", async ({ pg, w, clica, texto }) => {
  await clica('#bnav [data-nav="menu"]'); await w(500); await clica('#mais [data-mais="irTreino"]'); await w(600); await clica('#hub [data-ar="postar"]'); await w(500); await clica('[data-pol="prato"]'); await w(400);
  await pg.locator("#paTxt").fill("Lasanha"); await clica("#paForm button[type=submit]"); await pg.waitForFunction(() => document.getElementById("poImg")?.naturalHeight === 1920 && !document.getElementById("poVai").disabled, null, { timeout: 6000 });
  confere(await pg.locator("#poCamBt.primary").isVisible() && await pg.locator("#poFotoBt").isVisible() && /sem foto/.test(await texto("#poVai")), "não pediu a foto primeiro"); confere(await pg.evaluate(() => { const e = document.querySelector(".po-pe"), c = getComputedStyle(e, "::before"); return c.content === "none" && getComputedStyle(e).position !== "static"; }), "a sombra dos botões cobre a tela"); confere(await pg.locator('[data-poe="app"][aria-pressed="true"]').count(), "não abriu na tela do app");
  await clica('[data-poe="adesivo"]'); await w(700); await pg.waitForFunction(() => !document.getElementById("poVai").disabled, null, { timeout: 6000 }); confere(/Copiar o adesivo/.test(await texto("#poVai")), "não ofereceu copiar o adesivo");
  const canto = await pg.evaluate(async () => { const b = await createImageBitmap(await (await fetch(document.getElementById("poImg").src)).blob()), c = document.createElement("canvas"); c.width = b.width; c.height = b.height; const g = c.getContext("2d"); g.drawImage(b, 0, 0); return g.getImageData(1, 1, 1, 1).data[3]; }); confere(canto === 0, "o adesivo não tem o fundo transparente");
  await clica("#poVolta"); await w(400); confere(/O que você quer postar/.test(await texto("#dlgBody")), "não voltou para a lista");
});

await teste("Onde pagar: escolher a empresa, abrir o site, dizer que está paga com outro valor e desfazer", "#demo", async ({ pg, w }) => {
  const cl = async (x) => { await pg.evaluate((y) => { const e = document.querySelector(y); if (!e) throw new Error("não achei " + y); e.click(); }, x); await w(500); }, txt = (x) => pg.evaluate((y) => document.querySelector(y)?.innerText || "", x);
  await pg.evaluate(() => document.addEventListener("click", (e) => { if (e.target.closest('a[target="_blank"]')) e.preventDefault(); }, true));
  const nome = await pg.evaluate(() => { const l = [...document.querySelectorAll("#paraPagarIni .cta")].find((x) => !x.innerText.includes("Fatura")); l.querySelector("[data-cd]").click(); return l.querySelector(".cta-nome b").innerText.trim(); }); await w(400);
  await cl("#opEscolhe"); await cl('[data-opt="cond"]'); await cl('[data-ope="llz"]'); confere(/LLZ/.test(await txt("#opIr")) && await pg.evaluate(() => document.querySelector("#opIr").href === "https://llzgarantidora.com.br/"), "o botão não leva ao site da LLZ");
  await cl("#opEscolhe"); await pg.fill("#opUrl", "javascript:alert(1)"); await pg.evaluate(() => document.querySelector("#opForm").requestSubmit()); await w(200); confere(/não parece certo/.test(await txt("#opMsg")), "aceitou link perigoso");
  await pg.fill("#opNome", "Meu prédio"); await pg.fill("#opUrl", "predio.com.br"); await pg.evaluate(() => document.querySelector("#opForm").requestSubmit()); await w(500); confere(/Meu prédio/.test(await txt("#opIr")), "não guardou a empresa da pessoa");
  await cl("#opIr"); await w(500); confere(/Quanto deu a conta/.test(await txt("#dlgBody h3")), "não perguntou na volta"); await pg.fill("#cfValor", "123,45"); await pg.evaluate(() => document.querySelector("#cfForm").requestSubmit()); await w(900);
  confere(/paga, R\$\s?123,45/.test(await txt("#toast")), "não marcou paga com o valor certo: " + await txt("#toast")); const db = () => pg.evaluate(() => Object.values(localStorage).filter((x) => /"fixos"/.test(x)).join("")); confere(/123\.45/.test(await db()), "o valor não foi gravado");
  await cl("#toast button"); await w(900); confere(!/123\.45/.test(await db()), "Desfazer não voltou o valor"); confere((await txt("#paraPagarIni")).includes(nome.replace(/^\W+/, "")), "a conta não voltou para a lista");
});

await teste("Comida do mês: 4 semanas, misturas escolhidas, trocar um prato, trocar a semana, Desfazer e cancelar", "#demo", async ({ pg, w }) => {
  const cl = async (s) => { await pg.evaluate((x) => { const e = document.querySelector(x); if (!e) throw new Error("não achei " + x); e.click(); }, s); await w(500); }, txt = (s) => pg.evaluate((x) => document.querySelector(x)?.innerText || "", s);
  await cl('#bnav [data-nav="menu"]'); await cl('#mais [data-mais="irComida"]'); await cl('#hub [data-ar="semana"]'); await cl('[data-per="mes"]'); await cl("#rcSegue"); await cl('[data-pref="frango"]'); await cl('[data-pref="peixe"]');
  confere(await pg.locator('[data-pref][aria-pressed="true"]').count() === 2, "não deixou marcar duas misturas"); await cl("#rcSegue"); confere(/No mês, até R\$/.test(await txt("#dlgBody")), "sem o total do mês"); await cl("#rcSegue");
  confere(/Comida do mês/.test(await txt("#dlgBody h3")) && await pg.locator(".rc-sems button").count() === 4, "o mês não tem 4 semanas");
  await cl("[data-prato]"); confere(/Adulto/.test(await txt(".rc-porc")) && /Criança/.test(await txt(".rc-porc")), "a receita não diz a porção do adulto e da criança"); await cl("#rcVoltar");
  await cl(".rc-sems button:nth-child(3)"); const antes = await txt(".rc-pratos"); await cl("[data-troca]"); await pg.fill("#rcTq", "sardinha"); await w(200); const n = await pg.locator("#rcTl [data-usa]").count(); confere(n >= 1 && await pg.evaluate(() => [...document.querySelectorAll("#rcTl [data-usa]")].every((x) => /sardinha/i.test(x.innerText))), `busca por sardinha trouxe ${n}`);
  await cl("#rcTl [data-usa]"); confere(await txt(".rc-pratos") !== antes, "o prato não trocou"); await cl("#toast button"); confere(await txt(".rc-pratos") === antes, "Desfazer não voltou o prato");
  await cl("#rcOutros"); confere(await txt(".rc-pratos") !== antes, "a semana não trocou"); const num = async () => Number((await txt(".rc-num")).replace(/[^\d,]/g, "").replace(",", ".")); await cl(".rc-sems button:nth-child(1)"); const sem = await num(); await cl('[data-mt="1"]'); confere(await num() > sem, "o mês todo não custa mais que a semana");
  const total = await num(); await cl("#rcPor"); confere(await num() === total, "a conferência não bate com a tela do mês"); await cl("#rcVoltar"); await cl("#rcCancela"); confere(/Mês cancelado/.test(await txt("#toast")) && /O que comer/.test(await txt("#dlgBody")), "não cancelou o mês");
});
await teste("Momentos do grupo: postar com legenda, ver, reagir, denunciar, bloquear e apagar", "#demo", async ({ pg, w, clica, texto }) => {
  await clica('#bnav [data-nav="menu"]'); await w(500); await clica('#mais [data-mais="irTreino"]'); await w(600); await clica('#hub [data-ar="grupo"]'); await w(700); await pg.locator("#gpAp").fill("Teste"); await pg.locator("#gpNome").fill("Turma"); await clica("#gpCria button"); await w(900);
  const gente = () => pg.evaluate(() => [...document.querySelectorAll("[data-mo] span")].map((e) => e.textContent).join()), foto = await pg.evaluate(() => { const c = document.createElement("canvas"); c.width = 2400; c.height = 3000; const g = c.getContext("2d"); for (let i = 0; i < 900; i++) { g.fillStyle = `hsl(${i * 47} 80% 50%)`; g.fillRect((i * 631) % 2400, (i * 977) % 3000, 300, 300); } return c.toDataURL("image/png").split(",")[1]; });
  confere((await gente()) === "Léo,Bia", "a fila de fotos: " + await gente());
  await clica("#moNovo"); await w(400); const [fc] = await Promise.all([pg.waitForEvent("filechooser"), pg.locator("#moGalBt").click()]); await fc.setFiles({ name: "f.png", mimeType: "image/png", buffer: Buffer.from(foto, "base64") }); await w(500); await clica('.encaixe [data-e="tudo"]'); await clica('.encaixe [data-e="ok"]');
  await pg.waitForFunction(() => document.getElementById("moPrevia")?.naturalWidth > 0, null, { timeout: 8000 }); confere(await pg.evaluate(() => { const s = document.getElementById("moPrevia").src; return s.startsWith("data:image/jpeg") && s.length <= 290000; }), "a foto não foi reduzida");
  await pg.locator("#moLeg").fill('<b>Treino</b> pago'); await clica("#moVai"); await w(900); confere((await gente()) === "Você,Léo,Bia", "a minha foto não ficou na frente: " + await gente());
  confere(await pg.evaluate(() => { const d = document.getElementById("dlg"); return d.scrollWidth <= d.clientWidth; }), "o grupo rola para o lado");
  await clica('[data-mo="9"]'); await w(600); confere(/<b>Treino<\/b> pago/.test(await texto(".mo-leg")) && /some em 2[34] h/.test(await texto("#dlgBody")) && !(await pg.locator("#moDen, #moBloq").count()), "a minha foto: " + (await texto("#dlgBody")).slice(0, 160));
  await clica("#moApaga"); await clica("#moApaga"); await w(800); confere((await gente()) === "Léo,Bia", "apagar não tirou a foto");
  await clica('[data-mo="1"]'); await w(600); await clica('[data-mo-r="palmas"]'); await w(400); confere(/👏 1/.test(await texto('[data-mo-r="palmas"]')) && await pg.locator('[data-mo-r="palmas"][aria-pressed="true"]').count(), "a reação não contou");
  await clica("#moDen"); await w(400); await clica('[data-mo-m="improprio"]'); await w(700); confere(!/Perna feita/.test(await texto("#dlgBody")), "a foto denunciada continuou na tela");
  if (!(await pg.locator("#moBloq").count())) { await clica('[data-mo="1"]'); await w(600); } await clica("#moBloq"); await clica("#moBloq"); await w(900); confere((await gente()) === "Léo", "bloquear não tirou a pessoa: " + await gente());
  await clica("#gpBloq"); await w(400); await clica("[data-mo-b]"); await w(900); confere(/Bia/.test(await gente()), "desbloquear não devolveu");
});
await teste("Editar: sair sem salvar avisa antes, também na conta fixa", "#demo", async ({ pg, w, clica, texto }) => {
  await clica('#bnav [data-nav="contas"]'); await w(700); await pg.locator("[data-cd]:visible, [data-ct]:visible, .cta-nome:visible").first().click(); await w(700); if (!(await pg.locator("#edForm").count())) { await pg.locator("#dlg button", { hasText: "Editar" }).first().click(); await w(600); }
  await pg.locator("#edForm input.money").first().fill("321,00"); await pg.locator("#edForm [data-close]").click(); await w(300); confere(/sem salvar/.test(await texto("#edMsg")) && await pg.locator("#dlg[open]").count(), "saiu sem avisar");
  await pg.locator("#edForm [data-close]").click(); await w(400); confere(!(await pg.locator("#edForm").isVisible().catch(() => false)), "o segundo toque não saiu");
});

await teste("v407 água: a meta em litros fica no alto de Meu dia e os copos contam", "#demo", async ({ pg, w, clica, texto }) => {
  await paraAsAreas(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('[data-ar="meudia"]'); await w(400); confere(/Quanto devo beber/.test(limpa(await texto(".dia-agua"))), "sem dados, não oferece a conta da água");
  await comMeta(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('[data-ar="meudia"]'); await w(400); await clica("#diaMais"); await w(300);
  confere(/1 de 12 copos/.test(limpa(await texto(".dia-agua"))) && /Meta: 2,8 litros/.test(limpa(await texto(".dia-agua"))), "a água: " + limpa(await texto(".dia-agua")));
  confere(await pg.evaluate(() => document.querySelector(".dia-agua").getBoundingClientRect().top < innerHeight - 80), "a água ficou escondida embaixo");
});

await teste("v407 motorista: Essa corrida vale? dá Boa, Média ou Ruim, a nota do cartão", "#motorista", async ({ pg, w, clica, texto }) => {
  for (const [v, k, m, nota] of [["30", "10", "20", "Boa"], ["18", "7", "40", "Média"], ["8", "10", "40", "Ruim"]]) {
    await pg.evaluate(() => { if (document.getElementById("dlg").open) document.getElementById("dlg").close(); }); await w(300); await pg.evaluate(() => { document.querySelector('[data-atalho="vale"]').click(); }); await w(500); for (const [c, x] of [["valor", v], ["km", k], ["min", m]]) { await clica(`[data-cv-campo="${c}"]`); for (const d of x) await clica(`[data-cv-tecla="${d}"]`); }
    confere(new RegExp("Corrida " + nota, "i").test(await texto("#cvRes")), `${v}/${k}/${m}: ` + await texto("#cvRes"));
  }
});

await teste("v407 busca: blocos por área, erro de digitação, e sair da conta nunca vem na frente", "#demo", async ({ pg, w, clica, texto }) => {
  await pg.evaluate(() => document.getElementById("btnBuscarM").click()); await w(400); const ids = () => pg.evaluate(() => [...document.querySelectorAll("#bgRes [data-go]")].map((b) => b.dataset.go));
  confere((await ids()).length === 9, "mais usados: " + await ids()); await clica('[data-bga="comida"]'); confere((await ids()).join().startsWith("mercado,receitas"), "Comida: " + await ids()); await clica('[data-bga="mot"]'); confere((await ids()).includes("motorista"), "sem Motorista");
  await pg.locator("#bgQ").fill("conta"); await w(200); const c = await ids(); confere(c[0] === "f" && c.at(-1) === "ajExcluirConta", "conta: " + c); await pg.locator("#bgQ").fill("sair"); await w(200); confere((await ids())[0] === "btnSair", "sair: " + await ids());
  await pg.locator("#bgQ").fill("treno"); await w(200); confere((await ids())[0] === "treino", "treno: " + await ids()); await clica(".bg-melhor"); await w(600); confere(/Treino/.test(await texto("#dlgBody")), "não abriu o treino");
});

await teste("v408 comida: rótulo diz se cabe e anota; cozinhar num dia só mostra o plano com os potes", "#demo", async ({ pg, w, clica }) => {
  const txt = () => pg.locator("#dlgBody").innerText();
  await paraAsAreas(pg, w); await clica('[data-area="comida"]'); await w(300); await clica('[data-ar="rotulo"]'); await w(300);
  for (const [k, v] of [["porcao", "30"], ["kcal", "147"], ["prot", "2"], ["acucar", "8,4"], ["sat", "3,3"]]) await pg.fill("#ro_" + k, v); await clica("#roForm button[type=submit]"); await w(300);
  confere(/alto em açúcar e gordura saturada/i.test(await txt()), "não avisou do açúcar: " + (await txt()).slice(0, 200)); await clica('[data-roq="2"]'); await w(200); confere(/294 kcal/.test(await txt()), "duas porções não deram 294");
  await pg.fill("#roNome", "Biscoito"); await clica("#roComi button[type=submit]"); await w(400); confere(await pg.evaluate(() => /Biscoito \(2 porções\)/.test(JSON.stringify(localStorage))), "não anotou o biscoito");
  await paraAsAreas(pg, w); await clica('[data-area="comida"]'); await w(300); await pg.evaluate(() => [...document.querySelectorAll("#hub button")].find((b) => /Montar os pratos/.test(b.textContent)).click()); await w(400); if (await pg.locator("#rcMontar").count()) { await clica("#rcMontar"); await w(300); }
  await clica('[data-lote-s="1"]'); await w(200); await clica('[data-loted="0"]'); await w(200); await clica("#rcSegue"); await w(200); await clica("#rcSegue"); await w(400); confere(/Indicado: R\$/.test(await txt()), "sem valor indicado"); await clica("#rcSegue"); await w(900);
  confere(/Cozinhar tudo/.test(await txt()), "sem o cartão de cozinhar: " + (await txt()).slice(0, 300)); await clica("#rcLote"); await w(300); const p = await txt(); confere(/\d+ marmitas/.test(p) && /na geladeira/.test(p) && /no freezer/.test(p), "plano incompleto: " + p.slice(0, 300));
});
await teste("v408 treino: toca no corpo, dias indicados, mais um dia, prazo com troca de lugar e a comida no fim", "#demo", async ({ pg, w, clica, texto }) => {
  const guardado = () => pg.evaluate(() => JSON.parse(localStorage.getItem("cg-saude-demo")));
  await paraAsAreas(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('#hub [data-ar="monta"]'); await w(400); await clica('[data-plocal="casa"]'); await clica('[data-pobj="ganhar"]'); await clica('[data-psexo="f"]');
  await pg.locator("#pIdade").fill("28"); await pg.locator("#pPeso").fill("62"); await pg.locator("#pAltura").fill("165"); await clica("#pSegue"); await w(200);
  confere(await pg.locator('[data-pfoco="gluteo"][aria-pressed="true"]').count(), "não sugeriu"); await pg.evaluate(() => document.querySelector('[data-pzona="cima"]').dispatchEvent(new MouseEvent("click", { bubbles: true }))); await w(200); confere(await pg.locator('[data-pfoco="cima"][aria-pressed="true"]').count(), "tocar no corpo não escolheu");
  await clica('[data-pfoco="gluteo"]'); await clica("#pSegue"); await w(200); await clica('[data-pnivel="medio"]'); confere(await pg.locator('[data-pdias="4"][aria-pressed="true"]').count(), "não marcou os 4 dias indicados"); await clica('[data-pdias="3"]'); await clica('[data-pnivel="forte"]'); confere(await pg.locator('[data-pdias="3"][aria-pressed="true"]').count(), "perdeu os dias que a pessoa escolheu");
  await clica("#pSegue"); await w(200); await clica("#pSegue"); await w(500); confere(/E a comida/.test(await texto("#dlgBody")), "não ofereceu a comida"); await clica("#acNao"); await w(300);
  confere((await guardado()).plano.dias.map((d) => d.foco).join() === "Glúteos,Peito, costas e braços,Pernas e glúteos", "dias: " + JSON.stringify((await guardado()).plano.dias.map((d) => d.foco)));
  await clica("#vdMaisDia"); await w(200); await clica('[data-mdd="4"]'); await clica("#mdOk"); await w(400); confere((await guardado()).plano.dias[3]?.dia === 4, "não pôs a quinta"); await pg.evaluate(() => document.getElementById("dlg").close()); await w(400);
  await clica('#hub [data-ar="treino"]'); await w(400); await clica("#vdAte"); await w(200); await clica('[data-pzo="dia"]'); await pg.locator("#pzDia").fill("2026-11-20"); await pg.locator("#pzDia").dispatchEvent("change"); await clica('[data-pzd="academia"]'); await clica("#pzOk"); await w(400); confere(/Vale até 20\/11, depois na academia/.test(limpa(await texto("#vdAte"))), "prazo: " + await texto("#vdAte"));
  await pg.evaluate(() => { const o = JSON.parse(localStorage.getItem("cg-saude-demo")); o.plano.ate = "2026-11-13"; localStorage.setItem("cg-saude-demo", JSON.stringify(o)); document.getElementById("dlg").close(); }); await w(400); await clica('#hub [data-ar="treino"]'); await w(400);
  confere(/Agora é na academia/.test(await texto("#dlgBody")), "não chamou para a academia"); await clica("#vdNovo"); await w(400); const o = await guardado(); confere(o.perfil.local === "academia" && !o.plano.ate && o.perfil.foco === "gluteo", "não montou o da academia: " + JSON.stringify([o.perfil.local, o.plano.ate]));
});
await teste("v408 treino pronto: um toque monta a comida do mês pela meta", "#demo", async ({ pg, w, clica, texto }) => {
  await paraAsAreas(pg, w); await clica('[data-area="treino"]'); await w(300); await clica('#hub [data-ar="monta"]'); await w(400); await clica('[data-plocal="casa"]'); await clica('[data-pobj="perder"]'); await clica('[data-psexo="m"]');
  await pg.locator("#pIdade").fill("30"); await pg.locator("#pPeso").fill("90"); await pg.locator("#pAltura").fill("180"); for (let k = 0; k < 4; k++) { await clica("#pSegue"); await w(300); }
  await clica("#acMes"); await w(400); if (await pg.locator('[data-dieta="eu"]').count()) await clica('[data-dieta="eu"]'); await w(900); confere(/Semana 4/.test(await texto("#dlgBody")), "não montou o mês: " + limpa(await texto("#dlgBody")).slice(0, 160));
});

// Gestão e Minhas indicações (js/gestao.js), com um banco de mentira: quem não é da equipe não vê nada.
const bancoDaGestao = (quem) => {
  const srvG = criaServidorFalso({ prefs: PREFS_MOTORISTA }), base = srvG.rpc.bind(srvG), num = { visitas: 40, toques: 6, contas: 12, testando: 4, assinaram: 3, reembolsos: 1 };
  srvG.pedidas = []; srvG.notas = [{ id: "n1", tipo: "meta", titulo: "100 assinantes até março", texto: "", link: null, etapa: "fazendo", resultado: "", medida: "assinantes", alvo: 100, ate: "2027-03-31", dia: "2026-12-28" }, { id: "n2", tipo: "ideia", titulo: "Aviso por voz perto de evento", texto: "Falar quando a corrida cai perto de um show.", link: null, etapa: "planejado", resultado: "", medida: null, alvo: null, ate: null, dia: "2026-12-28" }];
  const R = { painel_meu: () => quem, gestao_resumo: () => ({ contas: 58, novas: 21, testando: 14, acabando: 3, assinantes: 7, cancelaram: 1, reembolsos: 1, aparelhos: 37, pedidos: 2, erros: [{ mensagem: "TypeError: x is null", versao: "417", vezes: 2 }] }), gestao_notas_lista: () => srvG.notas,
    gestao_nota_salvar: ({ i, n }) => { if (i) Object.assign(srvG.notas.find((x) => x.id === i), n); else srvG.notas.push({ id: `n${srvG.notas.length + 1}`, dia: "2026-12-28", ...n }); return "ok"; },
    gestao_pedidos: () => [{ id: "p1", tipo: "melhoria", texto: "Queria ver <b>tudo</b> por semana", tela: "", versao: "417", status: "nova", resposta: null, para_parceiro: false, dia: "2026-12-28", parceiro: "Ana" }], gestao_responder: () => null,
    gestao_parceiros: () => [{ codigo: "ABC123", nome: "Ana", email: "ana@x.com", tipo: "influenciador", ativo: true, numeros: num }], gestao_equipe: () => [{ email: "motorista@teste.com", papel: "dono" }, { email: "ajuda@x.com", papel: "gestor" }],
    parceiro_painel: () => ({ codigo: "ABC123", nome: "Ana", tipo: "influenciador", numeros: num, semana: 18, comentarios: [{ tipo: "melhoria", texto: "Queria ver por semana", status: "feita", resposta: "Já está no app.", dia: "2026-12-28" }] }) };
  srvG.rpc = (nome, args, ap) => { srvG.pedidas.push([nome, args]); return R[nome] ? { data: R[nome](args), error: null } : base(nome, args, ap); };
  return srvG;
};
const abreGestao = async (quem) => { const banco = bancoDaGestao(quem), a = await abreAparelho(banco, "cel", { width: 390, height: 844 }, 0); return { banco, ...a }; };
await teste("Gestão: versão, plano com meta e como se saiu, pedidos e equipe", "#demo", async () => {
  const { banco, pg, erros } = await abreGestao({ papel: "dono", parceiro: null }), ate = (r) => pg.waitForFunction((x) => new RegExp(x).test(document.getElementById("dlgBody").textContent), r, { timeout: 8000 }), foto = async (n) => { if (process.env.FOTOS) await pg.screenshot({ path: `${process.env.FOTOS}/ge-${n}.png` }); };
  await pg.waitForSelector('#bnav [data-nav="menu"]', { timeout: 15000 }); await pg.waitForFunction(() => !document.getElementById("app").hidden && document.querySelector("#bnav").offsetParent, null, { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(1500); await pg.evaluate(() => document.querySelector('#bnav [data-nav="menu"]').click()); await pg.waitForSelector('#mais [data-mais="gestao"]', { timeout: 8000 }); await foto("mais");
  confere(!(await pg.locator('#mais [data-mais="indicacoes"]').count()), "mostrou o painel de quem indica para quem não indica"); await pg.click('#mais [data-mais="gestao"]'); await ate("Baixar no Android"); await foto("agora");
  await pg.addScriptTag({ content: AXE });
  for (const [k, r] of [["plano", "7 de 100"], ["numeros", "Erros da semana"], ["pedidos", "Veio por Ana"], ["links", "Abriram o link"], ["equipe", "Tirar da equipe"]]) {
    await pg.click(`[data-ge="${k}"]`); await ate(r); await foto(k);
    const v = await pg.evaluate(async () => ({ larg: document.getElementById("dlgBody").scrollWidth - document.getElementById("dlgBody").clientWidth, axe: (await window.axe.run("#dlgBody", { runOnly: ["wcag2a", "wcag2aa"] })).violations.map((x) => `${x.id}: ${x.nodes[0].html.slice(0, 90)}`), baixo: [...document.querySelectorAll("#geCorpo .btn")].filter((b) => b.offsetHeight < 44).length }));
    confere(v.larg <= 1, `${k} passa da largura: ${v.larg}`); confere(!v.axe.length, `${k}: ${v.axe.join(" | ")}`); confere(!v.baixo, `${k}: botão menor que 44`);
  }
  await pg.click('[data-ge="pedidos"]'); await ate("Veio por Ana"); confere(!(await pg.locator("#geCorpo p b").count()), "o texto de um pedido virou código na tela");
  await pg.click('[data-ge="plano"]'); await ate("7 de 100"); await pg.click('[data-nota="n1"]'); await pg.fill("#gnR", "Chegamos a 7 na primeira semana"); await foto("mudar"); await pg.click("#geOk"); await ate("Como se saiu: Chegamos a 7");
  await pg.click("#geNova"); await pg.selectOption("#gnT", "ideia"); confere(await pg.locator("#gnMeta").isHidden(), "ideia pediu número de meta"); await pg.fill("#gnTi", "Ideia nova"); await pg.click("#geOk"); await ate("Ideia nova");
  confere(banco.notas.length === 3, "não guardou a ideia"); confere(!erros.length, erros.join(" | ")); await pg.context().close();
});
await teste("Minhas indicações: só o próprio link; pessoa comum não vê nada", "#demo", async () => {
  let a = await abreGestao({ papel: null, parceiro: "ABC123" }); const mais = async (pg) => { await pg.waitForSelector('#bnav [data-nav="menu"]', { timeout: 15000 }); await pg.waitForFunction(() => !document.getElementById("app").hidden && document.querySelector("#bnav").offsetParent, null, { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(1500); await pg.evaluate(() => document.querySelector('#bnav [data-nav="menu"]').click()); };
  await mais(a.pg); await a.pg.waitForSelector('#mais [data-mais="indicacoes"]', { timeout: 8000 }); confere(!(await a.pg.locator('#mais [data-mais="gestao"]').count()), "quem indica viu a gestão");
  await a.pg.click('#mais [data-mais="indicacoes"]'); await a.pg.waitForSelector("#geManda", { timeout: 8000 }); if (process.env.FOTOS) await a.pg.screenshot({ path: `${process.env.FOTOS}/ge-indica.png` });
  const t = await a.pg.locator("#dlgBody").textContent(); confere(/Abriram o link40/.test(t) && /Criaram a conta1230%/.test(t) && /Assinaram325%/.test(t), "funil errado: " + t.slice(0, 200)); confere(!a.erros.length, a.erros.join(" | ")); await a.pg.context().close();
  a = await abreGestao({ papel: null, parceiro: null }); await mais(a.pg); await a.pg.waitForTimeout(800); confere(!(await a.pg.locator('#mais [data-mais="gestao"], #mais [data-mais="indicacoes"]').count()), "pessoa comum viu a área"); await a.pg.context().close();
});
await teste("Sem internet e com o login vencido: abre na hora com a cópia, sem pedir para entrar de novo", "#demo", async () => {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }); await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());   // a biblioteca do login é a de verdade (vendor/)
  await ctx.addInitScript(() => {
    const j = (o) => btoa(JSON.stringify(o)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_"), t = `${j({ alg: "HS256", typ: "JWT" })}.${j({ sub: "u1", exp: 1700000000, role: "authenticated" })}.x`;
    localStorage.setItem("sb-ebaivarzdqekmhnyrwxo-auth-token", JSON.stringify({ access_token: t, refresh_token: "r", expires_at: 1700000000, expires_in: 3600, token_type: "bearer", user: { id: "u1", email: "a@teste.com" } }));
    localStorage.setItem("cg-ultimo", JSON.stringify({ id: "u1", email: "a@teste.com" })); localStorage.setItem("cg-conhece", "1");
    localStorage.setItem("cg-u1-copia", JSON.stringify({ lancamentos: [], fixos: [], pagos: [], faturas: [], cartoes: [] })); localStorage.setItem("cg-prefs-u1", JSON.stringify({ boasVindas: true, tourVisto: true, trabalhoPerguntado: true }));
    Object.defineProperty(navigator, "onLine", { get: () => false });
  });
  const pg = await ctx.newPage(), erros = []; pg.on("pageerror", (e) => erros.push(e.message)); await pg.goto(BASE);
  await pg.waitForFunction(() => window.cgVigia?.desenhou === true, null, { timeout: 5000 });
  confere(!(await pg.locator("#app").isHidden()), "não abriu o app"); await pg.evaluate(() => { document.querySelector("#whoName").dataset.marca = "1"; });
  await pg.waitForTimeout(9000); confere(await pg.locator("#auth").isHidden(), "mandou entrar de novo sem internet"); confere(!(await pg.locator("#vigia").count()), "mostrou que não abriu direito"); confere(!erros.length, erros.join(" | ")); await ctx.close();
});

await nav.close(); srv.close();
const ok = resultados.filter((r) => r.ok).length;
for (const r of resultados) console.log(`${r.ok ? "ok  " : "FALHOU"} ${r.nome}${r.ok ? "" : `\n       ${r.motivo}`}`);
console.log(`\nTelas: ${ok} de ${resultados.length} passaram.`);
process.exitCode = ok === resultados.length ? 0 : 1;
