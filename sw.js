// Service worker: guarda os arquivos do app para abrir na hora, com ou sem sinal, e funcionar como app instalado.
// Os dados (Supabase) sempre vêm da internet; sem conexão, o app usa a cópia e a fila do aparelho (js/store.js, comFila).
// Ao mudar arquivos, aumente a VERSAO: é ela que faz os celulares baixarem a versão nova.
// Desde a v373 os arquivos do app (lista ARQUIVOS) vêm SEMPRE da cópia desta versão, inteira e gravada de uma vez na instalação:
// nunca um index.html novo com um .js velho (ou o contrário). A versão nova espera, e só assume quando a pessoa toca em "Nova versão".
const VERSAO = "meus-gastos-v427";
const ARQUIVOS = [
  "./", "index.html", "css/style.css", "css/tech.css", "css/digitos.woff2", "css/cena-fin.svg", "css/cena-comida.svg", "css/cena-treino.svg", "css/cena-mot.svg", "manifest.webmanifest",
  "js/app.js", "js/areas.js", "js/corpo.js", "js/marmita.js", "js/rotulo.js", "js/receber.js", "js/onde-pagar.js", "js/onde-rodar.js", "js/regioes.js", "js/gestao.js", "js/tanque.js", "js/trocas.js", "js/estoque.js", "js/grupo.js", "js/momentos.js", "js/porque.js", "js/copia-saude.js", "js/postal.js", "js/encaixe.js", "js/preparo.js", "js/calc.js", "js/store.js", "js/excel.js", "js/leitor.js", "js/etiqueta.js", "js/notamercado.js", "js/qr.js", "js/extrato.js", "js/config.js", "js/voz.js", "js/rascunho.js", "js/aviso-banco.js", "js/extras.js", "js/conta.js", "js/escuta.js", "js/extratopdf.js", "js/motorista.js", "js/erros.js", "js/uso.js", "js/semana.js", "js/chat.js", "js/salas.js", "js/recibo.js", "js/receitas.js", "js/livro.js", "js/cardapio.js", "js/comida.js", "js/plano.js", "js/cozinha.js", "js/vida.js", "js/saude.js", "js/treino.js", "js/vitorias.js", "js/desenhos.js", "js/anual.js", "js/prints.js", "js/oferta.js", "js/fotos-ofertas.js", "js/mapa.js", "js/mapa3d.js", "js/video-turno.js", "js/eventos.js", "js/ganhogasto.js", "js/novidades.js", "js/arrumar.js", "js/paraondefoi.js", "js/casalvisao.js", "js/atualiza.js", "js/previa-mais.js", "js/dia.js", "js/mercado.js", "js/precos.js", "js/desafio-dia.js", "js/avisos-tela.js", "js/passos.js", "js/sinais.js", "js/jornada-nuvem.js", "js/aba.js", "js/tema-cedo.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
];
// Biblioteca do login (versão fixa, em vendor/). Se a rede falhar na instalação, ela entra no primeiro uso.
const BIBLIOTECAS = ["vendor/supabase-2.121.0.js"];
// Endereços de fora que podem ser guardados: bibliotecas e as fontes.
const HOSTS = ["cdn.jsdelivr.net", "unpkg.com", "cdn.sheetjs.com", "fonts.googleapis.com", "fonts.gstatic.com"];
// Primeira versão com a atualização "espera a pessoa tocar". Quem vem de uma versão anterior (que não sabe pedir) troca na hora, uma vez só.
const SEGURA_DESDE = 373;
const ESTATICOS = new Set(ARQUIVOS.map((a) => new URL(a, self.registration.scope).pathname));

self.addEventListener("install", (e) => {
  // cache: "reload" pula o cache do navegador, para a versão nova não nascer com arquivo velho.
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: "reload" })))
    .then(() => caches.open(MOTOR).then((m) => Promise.all(BIBLIOTECAS.map(async (u) => (await m.match(u)) || m.add(u)))).catch(() => {})))
    .then(precisaTrocarNaHora).then((troca) => troca && self.skipWaiting()));
});
/** Só a primeira troca para a v373 é imediata (as versões velhas do app não sabem pedir "pular"). Depois, a versão nova espera. */
async function precisaTrocarNaHora() {
  const antigas = (await caches.keys()).map((k) => /^meus-gastos-v(\d+)$/.exec(k)).filter((m) => m && m[1] !== VERSAO.replace(/\D/g, "")).map((m) => Number(m[1]));
  return antigas.length > 0 && Math.max(...antigas) < SEGURA_DESDE;
}
// A tela pediu a troca (toque em "Nova versão"): a versão que espera assume.
self.addEventListener("message", (e) => { if (e.data?.tipo === "pular") self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO && k !== COMPARTILHADO && k !== MOTOR).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Compartilhar para o app (Android, com o app instalado): o comprovante escolhido em outro aplicativo chega aqui.
// Ele fica guardado só neste aparelho, por um instante, até o app abrir e ler; nada é enviado para fora.
const COMPARTILHADO = "meus-gastos-compartilhado";
/** O motor do mapa (1 MB, em vendor/) fica numa cópia própria: não baixa de novo a cada versão. Trocou o arquivo em vendor/, suba o número. */
const MOTOR = "meus-gastos-motor-1";
async function recebeCompartilhado(req) {
  try {
    const f = await req.formData(), c = await caches.open(COMPARTILHADO);
    const todos = f.getAll("arquivo").filter((x) => x && typeof x !== "string" && x.size > 0), arq = todos[0];
    for (let i = 1; i < 30; i++) await c.delete(`./__compartilhado/arquivo-${i}`);
    for (let i = 1; i < Math.min(todos.length, 30); i++) await c.put(`./__compartilhado/arquivo-${i}`, new Response(todos[i], { headers: { "Content-Type": todos[i].type || "application/octet-stream" } }));
    const texto = ["titulo", "texto", "link"].map((k) => f.get(k)).filter((x) => typeof x === "string" && x.trim()).join("\n").slice(0, 20000);
    await c.delete("./__compartilhado/arquivo"); await c.delete("./__compartilhado/texto");
    if (arq) await c.put("./__compartilhado/arquivo", new Response(arq, { headers: { "Content-Type": arq.type || "application/octet-stream", "X-Nome": encodeURIComponent(arq.name || "arquivo") } }));
    if (texto) await c.put("./__compartilhado/texto", new Response(texto, { headers: { "Content-Type": "text/plain; charset=utf-8" } }));
  } catch { /* se não deu para guardar, o app abre normalmente */ }
  return Response.redirect("./?compartilhado=1", 303);
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "POST" && url.origin === location.origin && url.pathname.endsWith("/compartilhar")) return void e.respondWith(recebeCompartilhado(e.request));
  if (e.request.method !== "GET") return;
  if (url.hostname.endsWith("supabase.co")) return; // dados: sempre da rede
  if (url.origin === location.origin && url.pathname.endsWith("/dados/eventos.json")) return; // eventos do dia: sempre da rede (o app guarda a última lista)
  if (url.origin === location.origin && url.pathname.endsWith("/sw.js")) return; // quem confere "tem versão nova" precisa do sw.js de verdade, não da cópia guardada
  if (url.origin !== location.origin && !HOSTS.includes(url.hostname)) return;
  if (url.origin === location.origin && url.pathname.includes("/vendor/")) return void e.respondWith(caches.open(MOTOR).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  if (url.origin === location.origin && ESTATICOS.has(url.pathname)) return void e.respondWith(daCopiaDestaVersao(e.request));
  e.respondWith(daCopiaEAtualiza(e));
});
/**
 * Arquivos do app: só da cópia desta versão, sem trocar um por um por trás (isso misturava arquivo novo com velho quando o sinal caía no meio).
 * Sem cópia (o navegador apagou), vai à rede sem guardar; sem rede, a navegação cai no index.html.
 */
async function daCopiaDestaVersao(req) {
  const navega = req.mode === "navigate", c = await caches.open(VERSAO);
  const copia = await c.match(req, { ignoreSearch: navega });
  if (copia) return copia;
  try { return await fetch(req); }
  catch { return (navega && (await c.match("index.html"))) || Response.error(); }
}
/**
 * Fora dos arquivos do app (site, fontes, bibliotecas): abre na hora com o que está guardado e busca a versão da rede por trás, para a próxima abertura
 * (stale-while-revalidate). Com sinal fraco, o app não fica esperando a rede para aparecer.
 * Sem cópia guardada, vai à rede; sem rede, a navegação cai no index.html.
 */
async function daCopiaEAtualiza(e) {
  const req = e.request, navega = req.mode === "navigate";
  const copia = await caches.match(req, { ignoreSearch: navega });   // ./?atalho=lancar abre o mesmo index.html
  const daRede = fetch(req).then(async (r) => {
    // As fontes do Google chegam "opacas" (sem CORS); dá para guardar e usar do mesmo jeito.
    if (r.ok || (r.type === "opaque" && new URL(req.url).hostname === "fonts.googleapis.com")) await (await caches.open(VERSAO)).put(req, r.clone());
    return r;
  });
  if (copia) { e.waitUntil(daRede.catch(() => {})); return copia; }
  try { return await daRede; }
  catch { return (navega && (await caches.match("index.html"))) || Response.error(); }
}

// Notificações enviadas pelo servidor de avisos (supabase/functions/avisos): contas a vencer, resumo da semana e lembrete do fim do dia.
// Cada tipo tem a sua etiqueta (tag), para um não apagar o outro na tela do celular.
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { corpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "Meus Gastos", {
    body: d.corpo || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: d.tag || "meus-gastos-pendencias", renotify: true, data: { url: d.url || "./" },
  }));
});
// Tocar na notificação abre o app (ou traz para a frente, se já estiver aberto).
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((abas) => {
    const aberta = abas.find((c) => c.url.startsWith(self.registration.scope)), url = e.notification.data?.url || "./";
    if (!aberta) return self.clients.openWindow(url);
    aberta.postMessage({ tipo: "notificacao", url });   // o app decide o que abrir (o lembrete leva ao lançamento)
    return aberta.focus();
  }));
});
