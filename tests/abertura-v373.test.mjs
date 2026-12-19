// v373: o app não pode deixar a pessoa sem entrar. Testes do vigia de abertura (index.html), do service worker (sw.js)
// e da loja de dados com sinal fraco (js/store.js). O vigia e o sw.js são executados de verdade, numa caixa (vm), com navegador de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { comFila, comPrazo } from "../js/store.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY, APP_VERSAO } from "../js/config.js";

const le = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const html = le("index.html"), swTexto = le("sw.js");
const VATUAL = "meus-gastos-v" + APP_VERSAO;   // a cópia da versão que está no ar (sobe sozinha a cada versão)
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* ================= o vigia de abertura (script no index.html) ================= */
const scriptDoVigia = html.match(/<script>(\/\* VIGIA DE ABERTURA[\s\S]*?)<\/script>/)[1];

/** Um navegador de mentira com relógio manual: `avanca(ms)` dispara os temporizadores na hora certa. */
function navegador({ online = true, falhaEnvio = false, pendente = null } = {}) {
  let agora = 0, id = 0; const timers = new Map();
  const guardado = new Map(pendente ? [["cg-vigia-pendente", JSON.stringify(pendente)]] : []), sessao = new Map();
  const envios = [], caches_ = new Map([["meus-gastos-v372", 1], ["meus-gastos-v373", 1], ["meus-gastos-compartilhado", 1], ["outro", 1]]);
  const apagados = [], desregistrados = [], trocas = [], ouvintes = {};
  class El {
    constructor(tag) { this.tag = tag; this.style = {}; this.filhos = []; this.attrs = {}; this.textContent = ""; this.disabled = false; }
    appendChild(f) { this.filhos.push(f); f.pai = this; return f; }
    setAttribute(k, v) { this.attrs[k] = v; }
    remove() { if (this.pai) this.pai.filhos = this.pai.filhos.filter((x) => x !== this); this.removido = true; }
    focus() {}
    acha(txt) { return [this, ...this.filhos.flatMap((f) => f.acha(txt))].filter((e) => e.textContent === txt); }
  }
  const raiz = new El("html");
  const janela = {
    document: { documentElement: raiz, createElement: (t) => new El(t) },
    navigator: { onLine: online, userAgent: "Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile", serviceWorker: { controller: {}, getRegistrations: async () => [{ unregister: async () => desregistrados.push(1) }, { unregister: async () => desregistrados.push(2) }] } },
    localStorage: { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) },
    sessionStorage: { getItem: (k) => (sessao.has(k) ? sessao.get(k) : null), setItem: (k, v) => sessao.set(k, String(v)) },
    location: { search: "", pathname: "/", hash: "#entrar", replace: (u) => trocas.push(u) },
    caches: { keys: async () => [...caches_.keys()], delete: async (k) => { apagados.push(k); caches_.delete(k); return true; } },
    fetch: (url, op) => { envios.push({ url, corpo: JSON.parse(op.body), cabecalhos: op.headers }); return falhaEnvio ? Promise.reject(new Error("Failed to fetch")) : Promise.resolve({ ok: true }); },
    setTimeout: (f, ms) => { const i = ++id; timers.set(i, { f, em: agora + ms }); return i; },
    clearTimeout: (i) => timers.delete(i),
    addEventListener: (t, f) => { (ouvintes[t] ||= []).push(f); },
    Promise, JSON, Number, String, Math, Date,
  };
  janela.window = janela; janela.self = janela;
  const ctx = vm.createContext(janela);
  vm.runInContext(scriptDoVigia, ctx);
  const avanca = async (ms) => {
    const fim = agora + ms;
    for (;;) {
      const prox = [...timers.entries()].filter(([, t]) => t.em <= fim).sort((a, b) => a[1].em - b[1].em)[0];
      if (!prox) break;
      agora = prox[1].em; timers.delete(prox[0]); prox[1].f();
      await Promise.resolve(); await Promise.resolve();
    }
    agora = fim; await espera(0);
  };
  const erro = (props) => (ouvintes.error || []).forEach((f) => f({ target: janela, ...props }));
  return { j: janela, raiz, envios, guardado, apagados, desregistrados, trocas, avanca, erro, vigia: () => janela.cgVigia, caixa: () => janela.cgVigia.caixa };
}

test("vigia: o app que desenha a primeira tela dentro de 6 s não vê tela nenhuma de recuperação e nada é enviado", async () => {
  const n = navegador();
  await n.avanca(3000); n.vigia().pronto(); await n.avanca(10000);
  assert.equal(n.caixa(), null); assert.equal(n.envios.length, 0);
});
test("vigia: passou de 6 s sem desenhar: aparece a tela 'O Meus Gastos não abriu direito' com o botão grande Tentar de novo", async () => {
  const n = navegador();
  await n.avanca(5900); assert.equal(n.caixa(), null, "ainda não passou o prazo");
  await n.avanca(200);
  assert.ok(n.caixa(), "tela de recuperação");
  assert.equal(n.caixa().attrs.role, "alertdialog");
  const botao = n.caixa().acha("Tentar de novo")[0];
  assert.ok(botao, "botão Tentar de novo");
  assert.match(botao.style.cssText, /min-height:60px/, "botão grande");
  assert.equal(n.caixa().acha("Abrir mesmo assim").length, 0, "sem o app carregado não há 'Abrir mesmo assim'");
});
test("vigia: o app que chega atrasado (sinal fraco) tira a tela de recuperação sozinho", async () => {
  const n = navegador();
  await n.avanca(7000); assert.ok(n.caixa());
  n.vigia().pronto(); assert.equal(n.caixa(), null); assert.equal(n.raiz.filhos.length, 0);
});
test("vigia: erro de importação de módulo aparece na hora (sem esperar 6 s); erro comum só vale se o app não abrir", async () => {
  const comum = navegador();
  comum.erro({ message: "Uncaught TypeError: x is not a function", filename: "https://x/js/app.js" });
  assert.equal(comum.caixa(), null);
  const n = navegador();
  n.erro({ message: "The requested module './calc.js' does not provide an export named 'novaConta'", filename: "https://x/js/app.js" });
  assert.ok(n.caixa(), "módulo quebrado derruba tudo: avisa já");
  assert.match(n.envios[0].corpo.mensagem, /^\[Vigia\] módulo:/);
  const s = navegador(); s.vigia().falhaModulo("js/app.js");
  assert.ok(s.caixa(), "o arquivo app.js nem carregou (onerror do script)");
  const depois = navegador(); depois.vigia().pronto(); depois.erro({ message: "does not provide an export named 'x'" });
  assert.equal(depois.caixa(), null, "depois de abrir, erro tardio não derruba a tela");
});
test("vigia: 'Abrir mesmo assim' só aparece se o app já está carregado, e chama a abertura com os dados do aparelho", async () => {
  const n = navegador(); let abriu = 0; n.vigia().abrir = () => { abriu++; };
  await n.avanca(6100);
  const b = n.caixa().acha("Abrir mesmo assim")[0]; assert.ok(b);
  b.onclick(); assert.equal(abriu, 1); assert.equal(n.caixa(), null);
});
test("vigia: Tentar de novo apaga só a cópia do app (caches meus-gastos-vNNN) e o service worker, e recarrega com endereço novo", async () => {
  const n = navegador(); await n.avanca(6100);
  n.caixa().acha("Tentar de novo")[0].onclick();
  await n.avanca(100); await espera(20);
  assert.deepEqual(n.apagados.sort(), ["meus-gastos-v372", "meus-gastos-v373"], "o cache dos arquivos compartilhados e os dados (localStorage) ficam");
  assert.equal(n.desregistrados.length, 2);
  assert.equal(n.trocas.length, 1);
  assert.match(n.trocas[0], /^\/\?r=\d+#entrar$/, "mantém o endereço e o # e soma um número para furar a cópia do navegador");
  assert.equal([...n.guardado.keys()].some((k) => k !== "cg-vigia-pendente"), false, "nada do localStorage foi apagado");
});
test("vigia: a segunda tentativa que falha manda a pessoa ao suporte em vez de repetir para sempre", async () => {
  const n = navegador(); n.j.sessionStorage.setItem("cg-vigia-tent", "2");
  await n.avanca(6100);
  assert.match(n.caixa().acha("Já tentamos limpar mais de uma vez. Se continuar assim, fale com o suporte: meugastos@gmail.com").length ? "ok" : "", /ok/);
});
test("vigia: o aviso vai para erros_app sem dado pessoal (e-mail e números longos saem), uma vez só por abertura", async () => {
  const n = navegador();
  n.erro({ message: "does not provide an export named 'pessoa@exemplo.com 12345678901'", filename: "x/js/app.js" });
  await n.avanca(7000);
  assert.equal(n.envios.length, 1, "os dois avisos (módulo e relógio) viram um só");
  const e = n.envios[0];
  assert.equal(e.url, `${SUPABASE_URL}/rest/v1/erros_app`);
  assert.deepEqual(Object.keys(e.corpo).sort(), ["mensagem", "navegador", "pilha", "tela", "versao"], "as mesmas colunas do aviso que já existe");
  assert.equal(e.corpo.tela, "abertura"); assert.equal(e.corpo.versao, APP_VERSAO);
  assert.doesNotMatch(JSON.stringify(e.corpo), /pessoa@exemplo|12345678901/);
  assert.equal(e.cabecalhos.apikey, SUPABASE_ANON_KEY);
});
test("vigia: sem internet o aviso fica guardado e sai quando o app abrir (3 s depois de desenhar)", async () => {
  const n = navegador({ falhaEnvio: true });
  await n.avanca(6100); await espera(5);
  assert.ok(n.guardado.get("cg-vigia-pendente"), "guardado no aparelho");
  const ok = navegador({ pendente: JSON.parse(n.guardado.get("cg-vigia-pendente")) });
  ok.vigia().pronto(); await ok.avanca(3500); await espera(5);
  assert.equal(ok.envios.length, 1); assert.match(ok.envios[0].corpo.mensagem, /^\[Vigia\]/);
  assert.equal(ok.guardado.get("cg-vigia-pendente"), undefined, "depois de enviado, apaga");
});
test("vigia: a versão e a chave escritas no index.html são as do config.js", () => {
  assert.equal(scriptDoVigia.match(/VERSAO = "(\d+)"/)[1], APP_VERSAO);
  assert.ok(scriptDoVigia.includes(`ERROS = "${SUPABASE_URL}/rest/v1/erros_app"`));
  assert.ok(scriptDoVigia.includes(`CHAVE = "${SUPABASE_ANON_KEY}"`));
});

/* ================= o index.html não trava na rede ================= */
test("index.html: o vigia é o primeiro script (antes de qualquer arquivo), as fontes não bloqueiam e a biblioteca do login não segura o app", () => {
  assert.ok(html.indexOf("VIGIA DE ABERTURA") < html.indexOf("js/app.js"));
  assert.ok(html.indexOf("VIGIA DE ABERTURA") < html.indexOf('rel="stylesheet" href="css/style.css"'), "antes do CSS, para valer até se o CSS não carregar");
  assert.match(html, /fonts\.googleapis\.com\/css2[^"]+" media="print" onload="this\.media='all'"/, "fonte de fora não impede de desenhar");
  assert.doesNotMatch(html, /<script[^>]+supabase[^>]+defer/, "a biblioteca não fica mais na fila de scripts que o app espera");
  assert.match(html, /window\.cgSupabase = new Promise/);
  assert.match(html, /unpkg\.com\/@supabase/, "segunda fonte da biblioteca");
  assert.match(html, /<script type="module" src="js\/app\.js" onerror="cgVigia\.falhaModulo\('js\/app\.js'\)">/);
});
test("o vigia roda mesmo se o app.js não existir: ele não importa nada", () => {
  assert.doesNotMatch(scriptDoVigia, /^\s*(import|export)\s|\bimport\s*\(/m);
});

/* ================= service worker ================= */
/** Roda o sw.js numa caixa com Cache e rede de mentira. `rede` é um Map caminho -> texto (ou null = sem rede). */
function criaSw({ caches0 = {}, rede = new Map(), semRede = false, versao = null } = {}) {
  const ouvintes = {}, lojas = new Map(Object.entries(caches0).map(([k, v]) => [k, new Map(Object.entries(v))]));
  const puts = [], pulos = [], buscas = [];
  const base = "https://app.test/";
  const chaveDe = (r, ignora) => { const u = new URL(typeof r === "string" ? r : r.url, base); if (ignora) u.search = ""; return u.href; };
  const cache = (nome) => ({
    async match(r, op = {}) { const m = lojas.get(nome); for (const [k, v] of m) if (chaveDe(k, op.ignoreSearch) === chaveDe(r, op.ignoreSearch)) return v.clone(); },
    async put(r, v) { puts.push([nome, chaveDe(r)]); lojas.get(nome).set(chaveDe(r), v); },
    async add(r) { const v = await fetchFalso(typeof r === "string" ? new Request(new URL(r, base)) : r); if (!v.ok) throw new Error("falhou " + chaveDe(r)); lojas.get(nome).set(chaveDe(r), v); },
    async addAll(rs) { const rr = await Promise.all(rs.map((r) => fetchFalso(typeof r === "string" ? new Request(new URL(r, base)) : r))); rr.forEach((v, i) => { if (!v.ok) throw new Error("falhou " + chaveDe(rs[i])); }); rr.forEach((v, i) => lojas.get(nome).set(chaveDe(rs[i]), v)); },
  });
  const cachesFalso = {
    keys: async () => [...lojas.keys()],
    open: async (n) => { if (!lojas.has(n)) lojas.set(n, new Map()); return cache(n); },
    delete: async (n) => lojas.delete(n),
    async match(r, op) { for (const n of lojas.keys()) { const x = await cache(n).match(r, op); if (x) return x; } },
  };
  async function fetchFalso(req) {
    const u = new URL(req.url); buscas.push(u.pathname);
    if (semRede) throw new TypeError("Failed to fetch");
    const corpo = rede.get(u.pathname);
    if (corpo === undefined) return new Response("não achei", { status: 404 });
    return new Response(corpo, { status: 200 });
  }
  const self_ = {
    addEventListener: (t, f) => { (ouvintes[t] ||= []).push(f); }, registration: { scope: base }, clients: { claim: async () => {}, matchAll: async () => [] },
    skipWaiting: () => { pulos.push(1); },
  };
  class Req extends Request { constructor(u, o) { super(typeof u === "string" ? new URL(u, base).href : u, o); } }   // o navegador resolve "./" a partir do endereço do app
  const ctx = vm.createContext({ self: self_, caches: cachesFalso, fetch: fetchFalso, location: new URL(base), URL, Request: Req, Response, Promise, Set, Map, Math, Number, String, JSON, console, setTimeout });
  vm.runInContext(versao ? swTexto.replace(/meus-gastos-v\d+"/, `meus-gastos-v${versao}"`) : swTexto, ctx);
  const dispara = async (tipo, extra = {}) => {
    let p; const e = { waitUntil: (x) => { p = x; }, respondWith: (x) => { e.resposta = x; }, ...extra };
    (ouvintes[tipo] || []).forEach((f) => f(e)); if (p) await p; return e;
  };
  return { lojas, puts, pulos, buscas, dispara, ouvintes, ctx };
}
const arquivosDoSw = () => [...swTexto.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const pedido = (caminho, extra = {}) => ({ request: Object.assign(new Request("https://app.test" + caminho), extra), });
const requisicao = (caminho, modo = "same-origin") => { const r = new Request("https://app.test" + caminho); return new Proxy(r, { get: (a, k) => (k === "mode" ? modo : typeof a[k] === "function" ? a[k].bind(a) : a[k]) }); };

test("sw.js: todo arquivo da lista existe no disco (um arquivo faltando derruba a instalação inteira e a versão nova nunca chega)", () => {
  const faltam = arquivosDoSw().filter((a) => a !== "./" && !existsSync(new URL("../" + a, import.meta.url)));
  assert.deepEqual(faltam, []);
});
test("sw.js: tudo que o index.html carrega (CSS, scripts, ícones, manifest) está na lista guardada", () => {
  const lista = arquivosDoSw();
  const usados = [...html.matchAll(/(?:href|src)="((?:css|js|icons)\/[^"?#]+|manifest\.webmanifest)"/g)].map((m) => m[1]);
  assert.ok(usados.length >= 6);
  assert.deepEqual(usados.filter((u) => !lista.includes(u)), []);
  const modulos = readdirSync(new URL("../js/", import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => "js/" + f);
  assert.deepEqual(modulos.filter((m) => !lista.includes(m)), []);
});
test("sw.js instalação: falta um arquivo na rede -> a instalação falha inteira (nunca fica meia versão guardada)", async () => {
  const rede = new Map(arquivosDoSw().map((a) => ["/" + (a === "./" ? "" : a), "x"])); rede.delete("/js/calc.js");
  const sw = criaSw({ rede });
  await assert.rejects(sw.dispara("install"));
  assert.equal(sw.pulos.length, 0);
});
test("sw.js instalação: primeira troca (vindo de uma versão velha que não sabe pedir) assume na hora; depois a versão nova ESPERA", async () => {
  const rede = new Map(arquivosDoSw().map((a) => ["/" + (a === "./" ? "" : a), "x"]));
  const daVelha = criaSw({ rede, caches0: { "meus-gastos-v372": {} } });
  await daVelha.dispara("install"); assert.equal(daVelha.pulos.length, 1, "vinda da v372: troca na hora, uma vez");
  const daNova = criaSw({ rede, versao: 374, caches0: { "meus-gastos-v373": {} } });   // a v374 instalando por cima da v373
  await daNova.dispara("install"); assert.equal(daNova.pulos.length, 0, "a partir da v373 espera o toque da pessoa");
  const primeira = criaSw({ rede }); await primeira.dispara("install"); assert.equal(primeira.pulos.length, 0);
  await daNova.dispara("message", { data: { tipo: "pular" } }); assert.equal(daNova.pulos.length, 1, "o toque em 'Nova versão' manda pular");
  await daNova.dispara("message", { data: { tipo: "outra-coisa" } }); assert.equal(daNova.pulos.length, 1);
});
test("sw.js ativação: apaga as cópias velhas, guarda a atual e a pasta de compartilhados", async () => {
  const sw = criaSw({ caches0: { "meus-gastos-v372": {}, [VATUAL]: {}, "meus-gastos-compartilhado": {}, "meus-gastos-v300": {} } });
  await sw.dispara("activate");
  assert.deepEqual([...sw.lojas.keys()].sort(), ["meus-gastos-compartilhado", VATUAL]);
});
test("sw.js: arquivo do app sai SEMPRE da cópia desta versão; a rede com arquivo novo não troca um arquivo só (nada de HTML novo com JS velho)", async () => {
  const sw = criaSw({ caches0: { [VATUAL]: { "https://app.test/js/app.js": new Response("APP VELHO"), "https://app.test/index.html": new Response("<html>velho</html>"), "https://app.test/": new Response("<html>velho</html>") } }, rede: new Map([["/js/app.js", "APP NOVO"], ["/index.html", "<html>novo</html>"]]) });
  const e = await sw.dispara("fetch", { request: requisicao("/js/app.js") });
  assert.equal(await (await e.resposta).text(), "APP VELHO");
  const nav = await sw.dispara("fetch", { request: requisicao("/?atalho=lancar", "navigate") });
  assert.equal(await (await nav.resposta).text(), "<html>velho</html>", "navegação com ?atalho abre o mesmo index.html guardado");
  await espera(10);
  assert.equal(sw.puts.length, 0, "nada é gravado por trás: só a instalação grava, tudo de uma vez");
  assert.equal(sw.buscas.length, 0, "e nem sai pedido para a rede");
});
test("sw.js: arquivo que não está na cópia vai à rede e NÃO é guardado; sem rede, a navegação cai no index.html guardado e o resto falha limpo", async () => {
  const sw = criaSw({ caches0: { [VATUAL]: { "https://app.test/index.html": new Response("<html>guardado</html>") } }, rede: new Map([["/js/app.js", "DA REDE"]]) });
  const e = await sw.dispara("fetch", { request: requisicao("/js/app.js") });
  assert.equal(await (await e.resposta).text(), "DA REDE"); assert.equal(sw.puts.length, 0);
  const off = criaSw({ caches0: { [VATUAL]: { "https://app.test/index.html": new Response("<html>guardado</html>") } }, semRede: true });
  const nav = await off.dispara("fetch", { request: requisicao("/", "navigate") });
  assert.equal(await (await nav.resposta).text(), "<html>guardado</html>");
  const js = await off.dispara("fetch", { request: requisicao("/js/app.js") });
  assert.equal((await js.resposta).type, "error");
});
test("sw.js: o sw.js, o Supabase e pedidos que não são GET passam direto (sem cópia guardada)", async () => {
  const sw = criaSw({ caches0: { [VATUAL]: {} } });
  for (const r of [requisicao("/sw.js"), new Request("https://ebaivarzdqekmhnyrwxo.supabase.co/rest/v1/x"), new Request("https://app.test/js/app.js", { method: "HEAD" })]) {
    const e = await sw.dispara("fetch", { request: r }); assert.equal(e.resposta, undefined, r.url);
  }
});

/* ================= loja de dados com sinal fraco ================= */
const copia = () => ({ lancamentos: [{ id: "a", valor: 10, data: "2026-11-01", tipo: "Despesa", categoria: "X" }], fixos: [], pagos: [], faturas: [], cartoes: [] });
const guardaFalsa = (inicial = {}) => { const m = new Map(Object.entries(inicial).map(([k, v]) => [k, JSON.stringify(v)])); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const pendurado = () => new Promise(() => {});

test("abrir com sinal fraco: a requisição pendurada não prende o app; depois de aoAbrir ele abre com a cópia do aparelho", async () => {
  const guarda = guardaFalsa({ "cg-u1-copia": copia() });
  const s = comFila({ kind: "supabase", loadAll: pendurado }, { chave: "cg-u1", guarda, aoAbrir: 40 });
  const t0 = Date.now(), d = await s.loadAll();
  assert.ok(Date.now() - t0 < 400);
  assert.equal(d.daCopia, true); assert.equal(d.lancamentos.length, 1); assert.equal(s.semRede, true);
});
test("abrir com sinal fraco: se o servidor responde depois, a cópia do aparelho é atualizada para a próxima abertura", async () => {
  const guarda = guardaFalsa({ "cg-u1-copia": copia() });
  let responde; const tarde = new Promise((ok) => { responde = ok; });
  const s = comFila({ kind: "supabase", loadAll: () => tarde }, { chave: "cg-u1", guarda, aoAbrir: 20 });
  assert.equal((await s.loadAll()).daCopia, true);
  responde({ ...copia(), lancamentos: [...copia().lancamentos, { id: "b", valor: 5, data: "2026-11-02", tipo: "Despesa", categoria: "X" }] });
  await espera(10);
  assert.equal(JSON.parse(guarda.getItem("cg-u1-copia")).lancamentos.length, 2);
});
test("abrir com servidor rápido: usa os dados do servidor (não a cópia) e guarda a cópia nova", async () => {
  const guarda = guardaFalsa({ "cg-u1-copia": copia() });
  const s = comFila({ kind: "supabase", loadAll: async () => ({ ...copia(), lancamentos: [] }) }, { chave: "cg-u1", guarda, aoAbrir: 200 });
  const d = await s.loadAll(); assert.equal(d.daCopia, undefined); assert.equal(d.lancamentos.length, 0); assert.equal(s.semRede, false);
});
test("primeira vez neste aparelho (sem cópia): espera mais, e depois avisa com erro em vez de ficar carregando para sempre", async () => {
  const s = comFila({ kind: "supabase", loadAll: pendurado }, { chave: "cg-novo", guarda: guardaFalsa(), aoAbrir: 10, aoAbrirSemCopia: 60 });
  const t0 = Date.now();
  await assert.rejects(s.loadAll(), /sem resposta/);
  assert.ok(Date.now() - t0 >= 50);
});
test("recusa do banco (não é falta de internet) continua sendo erro: não esconde com a cópia", async () => {
  const guarda = guardaFalsa({ "cg-u1-copia": copia() });
  const s = comFila({ kind: "supabase", loadAll: async () => { throw Object.assign(new Error("permission denied"), { code: "42501" }); } }, { chave: "cg-u1", guarda });
  await assert.rejects(s.loadAll(), /permission denied/);
});
test("ajustes e conta de casal pendurados voltam a cópia do aparelho (nunca ajustes em branco por causa do sinal)", async () => {
  const guarda = guardaFalsa({ "cg-prefs-u1": { motorista: { usa: true } }, "cg-casal-u1": { situacao: "nenhum" } });
  const s = comFila({ kind: "supabase", loadAll: pendurado, loadPrefs: pendurado, casalMeu: pendurado }, { chave: "cg-u1", guarda, aoAbrir: 30 });
  assert.deepEqual(await s.loadPrefs(), { motorista: { usa: true } });
  assert.deepEqual(await s.casalMeu(), { situacao: "nenhum" });
  const vazio = comFila({ kind: "supabase", loadPrefs: pendurado, casalMeu: pendurado }, { chave: "cg-x", guarda: guardaFalsa(), aoAbrir: 20 });
  assert.equal(await vazio.loadPrefs(), null);
  await assert.rejects(vazio.casalMeu());
});
test("quem não tem ajustes/casal na conta (demonstração, testes) não ganha esses métodos", () => {
  const s = comFila({ kind: "supabase", loadAll: async () => copia() }, { chave: "cg-u", guarda: guardaFalsa() });
  assert.equal(s.loadPrefs, undefined); assert.equal(s.casalMeu, undefined);
});
test("comPrazo continua devolvendo o valor quando a resposta vem a tempo", async () => {
  assert.equal(await comPrazo(Promise.resolve(7), 50), 7);
  await assert.rejects(comPrazo(pendurado(), 20), /NetworkError/);
});
