// Testes do servidor de avisos (supabase/functions/avisos). Rode com: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cifra, b64u, deB64u, gerarChaves, cabecalhoVapid } from "../supabase/functions/avisos/webpush.js";

import { geraRegras } from "../supabase/functions/avisos/gera-regras.mjs";

test("as regras do servidor (regras.js) estão em dia com o calc.js do app", () => {
  const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");   // no Windows os arquivos vêm com \r\n; o que importa é o texto
  assert.equal(ler("../supabase/functions/avisos/regras.js"), geraRegras(ler("../js/calc.js")), "rode: node supabase/functions/avisos/gera-regras.mjs");
});

test("criptografia da notificação reproduz o exemplo oficial (RFC 8291, apêndice A)", async () => {
  const asPub = deB64u("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
  const jwk = { kty: "EC", crv: "P-256", d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", x: b64u(asPub.slice(1, 33)), y: b64u(asPub.slice(33)) };
  const efemera = { privateKey: await crypto.subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]),
    publicKey: await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, true, []) };
  const out = await cifra("When I grow up, I want to be a watermelon",
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", "BTBZMqHH6r4Tts7J_aSIgg",
    { efemera, salt: deB64u("DGv6ra1nlYgDCS1FRnbzlw") });
  assert.equal(b64u(out), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

test("identificação do servidor (VAPID): o token é assinado com a chave gerada e aponta para o serviço certo", async () => {
  const chaves = await gerarChaves();
  assert.equal(deB64u(chaves.publica).length, 65);
  const h = await cabecalhoVapid("https://fcm.googleapis.com/fcm/send/abc", chaves, "mailto:x@exemplo.com", 1_000_000_000_000);
  const [, t, k] = h.match(/^vapid t=([^,]+), k=(.+)$/), [a, b, sig] = t.split(".");
  assert.equal(k, chaves.publica);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(deB64u(b))), { aud: "https://fcm.googleapis.com", exp: 1_000_000_000 + 43200, sub: "mailto:x@exemplo.com" });
  const pub = await crypto.subtle.importKey("raw", deB64u(chaves.publica), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, deB64u(sig), new TextEncoder().encode(`${a}.${b}`)));
});

import { pendenciasParaAviso } from "../js/calc.js";
import { montaAviso, quando } from "../supabase/functions/avisos/mensagem.js";
import { criaHandler, autoteste } from "../supabase/functions/avisos/handler.js";
import * as regras from "../supabase/functions/avisos/regras.js";

test("autoteste do servidor passa, e as regras do servidor dão o mesmo resultado que as do app", async () => {
  const { assinatura, ...auto } = await autoteste();
  assert.deepEqual(auto, { ok: true, conferidos: 15, falhas: [] }); assert.match(assinatura, /^\d+-[a-z0-9]+$/);
  const st = { lancamentos: [], pagos: [], cartoes: [], fixos: [{ id: "a", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 5, valor: 1000, forma: "Boleto", desde: "2026-08-01", ate: null }],
    faturas: [{ id: "n", cartao: "Loja", vencimento: "2026-10-03", valor: 120, status: "Aberta" }] };
  assert.deepEqual(regras.pendenciasParaAviso(st, "2026-10-03"), pendenciasParaAviso(st, "2026-10-03"));
});

const fixo = (id, descricao, dia, valor, forma = "Boleto") => ({ id, user_id: "u1", tipo: "Despesa", descricao, categoria: "Moradia", dia, valor, forma, desde: "2026-08-01", ate: null });
const limpa = (s) => s.replace(/ /g, " ");

test("pendências do aviso: atrasadas e até 3 dias; atraso antigo deixa de ser lembrado", () => {
  const st = { lancamentos: [], pagos: [], cartoes: [], fixos: [fixo("a", "Aluguel", 1, 1000), fixo("i", "Internet", 6, 100), fixo("f", "Faculdade", 20, 349), fixo("c", "Celular", 4, 55, "Cartão de crédito")],
    faturas: [{ id: "v", cartao: "Velha", vencimento: "2026-08-10", valor: 80, status: "Aberta" }, { id: "n", cartao: "Loja", vencimento: "2026-10-03", valor: 120, status: "Aberta" }] };
  const p = pendenciasParaAviso(st, "2026-10-03");
  assert.deepEqual(p.itens.map((x) => [x.titulo, x.dias]), [["Aluguel", -2], ["Fatura Loja", 0], ["Internet", 3]]);   // sem a fatura de agosto, sem o dia 20 e sem o fixo no cartão
  assert.equal(p.atrasadas, 1); assert.equal(p.hoje, 1); assert.equal(p.total, 1220);
  const a = montaAviso(p, "https://app.exemplo/");
  assert.equal(a.titulo, "1 conta atrasada e 2 para vencer");
  assert.equal(limpa(a.corpo), "Aluguel: R$ 1.000,00, atrasada há 2 dias\nFatura Loja: R$ 120,00, vence hoje\nInternet: R$ 100,00, vence em 3 dias");
  assert.equal(limpa(a.assunto), "Meus Gastos: 1 conta atrasada e 2 para vencer (R$ 1.220,00)");
  assert.ok(a.html.includes("https://app.exemplo/") && a.html.includes("Fatura Loja") && a.texto.includes("Internet"));
  assert.equal(quando(1), "vence amanhã");
  assert.equal(montaAviso(pendenciasParaAviso({ ...st, fixos: [st.fixos[1]], faturas: [] }, "2026-10-03"), "x").titulo, "1 conta vence nos próximos dias");
  assert.deepEqual(pendenciasParaAviso({ lancamentos: [], fixos: [], pagos: [], faturas: [] }, "2026-10-03"), { itens: [], atrasadas: 0, hoje: 0, total: 0 });
});

/** Banco e serviços de mentira, para testar a rotina sem internet. */
function ambiente(tabelas, usuarios) {
  const enviados = [], t = { avisos_chaves: [], avisos_push: [], avisos_enviados: [], preferencias: [], lancamentos: [], fixos: [], fixos_pagos: [], faturas: [], cartoes: [], casais: [], ...tabelas };
  const from = (nome) => { let op = "select", payload, filtros = [], um = false, faixa = null;
    const run = () => { const pega = (r, k) => (k.includes("->") ? k.split(/->>?/).reduce((o, p) => o?.[p], r) : r[k]);
      const casa = (r) => filtros.every(([k, v, nao]) => (nao ? (pega(r, k) ?? null) !== v : k.includes("->>") ? String(pega(r, k)) === v : r[k] === v));
      if (op === "select") { let l = t[nome].filter(casa); if (faixa) l = l.slice(faixa[0], faixa[1] + 1); return { data: um ? l[0] ?? null : l, error: null }; }
      if (op === "insert" || op === "upsert") { for (const r of [].concat(payload)) if (!(op === "upsert" && t[nome].some((x) => x.id === r.id))) t[nome].push({ ...r }); return { data: null, error: null }; }
      if (op === "update") { t[nome].filter(casa).forEach((r) => Object.assign(r, payload)); return { data: null, error: null }; }
      if (op === "delete") { t[nome] = t[nome].filter((r) => !casa(r)); return { data: null, error: null }; } };
    const o = { select: () => o, eq: (k, v) => { filtros.push([k, v]); return o; }, not: (k, _op, v) => { filtros.push([k, v, true]); return o; }, range: (a, b) => { faixa = [a, b]; return o; }, maybeSingle: () => { um = true; return o; },
      insert: (p) => { op = "insert"; payload = p; return o; }, update: (p) => { op = "update"; payload = p; return o; }, upsert: (p) => { op = "upsert"; payload = p; return o; }, delete: () => { op = "delete"; return o; },
      then: (ok, err) => Promise.resolve(run()).then(ok, err) }; return o; };
  const db = { from, rpc: async (_n, { s }) => ({ data: s === "segredo-certo" }),
    auth: { admin: { listUsers: async () => ({ data: { users: usuarios }, error: null }) }, getUser: async (tk) => ({ data: { user: usuarios.find((u) => u.token === tk) || null } }) } };
  const fetchFn = async (url, init) => { if (String(url).endsWith("/dados/eventos.json")) return { ok: true, status: 200, text: async () => JSON.stringify(ambiente.eventos || { eventos: [] }) }; enviados.push({ url, init }); return { ok: true, status: url.includes("morto") ? 410 : 201, text: async () => "" }; };
  const cfg = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k", RESEND_API_KEY: "re_chave", AVISOS_REMETENTE: "avisos@exemplo.com" };
  let relogio = new Date("2026-10-03T11:00:00Z");
  const handler = criaHandler({ createClient: () => db, env: (k) => cfg[k], fetchFn, agora: () => relogio });
  return { handler, t, enviados, cfg, avanca: (ms) => { relogio = new Date(relogio.getTime() + ms); } };
}
const P256DH = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", AUTH = "BTBZMqHH6r4Tts7J_aSIgg";
const pedido = (method, headers = {}, body) => new Request("https://x.supabase.co/functions/v1/avisos", { method, headers, body: body ? JSON.stringify(body) : undefined });

test("rotina diária: avisa só quem tem pendência, por e-mail e notificação, uma vez por dia", async () => {
  const amb = ambiente({
    fixos: [fixo("a", "Aluguel", 5, 1000), { ...fixo("b", "Condomínio", 20, 300), user_id: "u2" }, { ...fixo("c", "Luz", 4, 90), user_id: "u3" }],
    preferencias: [{ user_id: "u3", dados: { avisos: { email: false } } }],
    avisos_push: [{ id: 1, user_id: "u1", endpoint: "https://fcm.googleapis.com/fcm/send/vivo", p256dh: P256DH, auth: AUTH },
      { id: 2, user_id: "u1", endpoint: "https://fcm.googleapis.com/fcm/send/morto", p256dh: P256DH, auth: AUTH }],
  }, [{ id: "u1", email: "ana@exemplo.com" }, { id: "u2", email: "bia@exemplo.com" }, { id: "u3", email: "caio@exemplo.com" }]);
  assert.equal((await amb.handler(pedido("POST", { "x-avisos-segredo": "errado" }))).status, 401);
  const r = await (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  assert.deepEqual(r, { dia: "2026-10-03", usuarios: 3, avisados: 2, emails: 1, notificacoes: 1, erros: [] });   // u2 só vence dia 20; u3 desligou o e-mail
  const emails = amb.enviados.filter((e) => e.url.includes("resend")), pushes = amb.enviados.filter((e) => e.url.includes("fcm"));
  assert.equal(emails.length, 1);
  assert.equal(emails[0].url, "https://api.resend.com/emails");
  const corpo = JSON.parse(emails[0].init.body);
  assert.deepEqual(corpo.to, ["ana@exemplo.com"]); assert.equal(corpo.from, "Meus Gastos <avisos@exemplo.com>");
  assert.equal(emails[0].init.headers.Authorization, "Bearer re_chave"); assert.ok(corpo.html.includes("Aluguel") && corpo.text.includes("Aluguel"));
  assert.equal(pushes.length, 2);
  assert.match(pushes[0].init.headers.Authorization, /^vapid t=.+, k=.+$/); assert.equal(pushes[0].init.headers["Content-Encoding"], "aes128gcm");
  assert.deepEqual(amb.t.avisos_push.map((s) => s.id), [1]);                 // a inscrição morta (410) foi apagada
  assert.equal(amb.t.avisos_chaves.length, 1);                              // chaves criadas na primeira vez
  assert.deepEqual(amb.t.avisos_enviados.map((x) => x.user_id), ["u1", "u3"]);
  // rodar de novo no mesmo dia não manda nada
  const antes = amb.enviados.length;
  const r2 = await (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  assert.equal(r2.avisados, 0); assert.equal(amb.enviados.length, antes);
});

test("chave pública para o app e aviso de teste só para quem está logado", async () => {
  const amb = ambiente({ avisos_push: [{ id: 1, user_id: "u1", endpoint: "https://fcm.googleapis.com/fcm/send/vivo", p256dh: P256DH, auth: AUTH }] },
    [{ id: "u1", email: "ana@exemplo.com", token: "tok-ana" }]);
  const g = await amb.handler(pedido("GET"));
  const { chavePublica } = await g.json();
  assert.equal(deB64u(chavePublica).length, 65); assert.equal(g.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal((await (await amb.handler(pedido("GET"))).json()).chavePublica, chavePublica);       // sempre a mesma
  assert.equal((await amb.handler(pedido("POST", { authorization: "Bearer falso" }, { teste: true }))).status, 401);
  const r = await (await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: true }))).json();
  assert.deepEqual(r, { pendencias: 0, limite: 0, meta: "", email: "enviado", push: { aparelhos: 1, entregues: 1 } });
  assert.equal(JSON.parse(amb.enviados.find((e) => e.url.includes("resend")).init.body).subject, "Meus Gastos: aviso de teste");
  assert.equal((await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: true }))).status, 429);   // um por minuto
  amb.avanca(61000);
  assert.equal((await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: true }))).status, 200);
  // com a chave do Brevo no lugar da do Resend, o envio vai pelo Brevo
  amb.avanca(61000); delete amb.cfg.RESEND_API_KEY; amb.cfg.BREVO_API_KEY = "chave-brevo";
  assert.equal((await (await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: true }))).json()).email, "enviado");
  const viaBrevo = amb.enviados.filter((e) => e.url.includes("brevo"));
  assert.equal(viaBrevo.length, 1); assert.equal(viaBrevo[0].init.headers["api-key"], "chave-brevo");
  assert.deepEqual(JSON.parse(viaBrevo[0].init.body).to, [{ email: "ana@exemplo.com" }]);
  // sem nenhuma chave, o e-mail fica como "não configurado" e a notificação segue
  amb.avanca(61000); delete amb.cfg.BREVO_API_KEY;
  assert.equal((await (await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: true }))).json()).email, "não configurado");
});

/* ---------- limite de gastos do mês ---------- */
import { calcMes, usoDoTeto } from "../js/calc.js";
import { avisoDoLimite } from "../supabase/functions/avisos/mensagem.js";

test("limite do mês: níveis de 80%, passou e muito acima; e a previsão de passar", () => {
  const st = (v) => ({ lancamentos: [{ id: "g", data: "2026-10-02", descricao: "Gasto", tipo: "Despesa", categoria: "Outros", forma: "Pix", valor: v }], fixos: [], pagos: [], faturas: [], cartoes: [] });
  const u = (v, teto = 1000) => usoDoTeto(calcMes(st(v), "2026-10", "2026-10-03"), teto);
  assert.deepEqual([u(500).nivel, u(799.99).nivel, u(800).nivel, u(1000).nivel, u(1000.01).nivel, u(1200).nivel, u(1200.01).nivel], [0, 0, 80, 80, 100, 100, 120]);
  assert.deepEqual(u(850), { teto: 1000, gasto: 850, pct: 85, resta: 150, nivel: 80, projecao: 850, vaiPassar: false });
  assert.equal(u(1250).resta, -250); assert.equal(u(1250).pct, 125);
  assert.equal(usoDoTeto(calcMes(st(500), "2026-10", "2026-10-03"), 0), null); assert.equal(usoDoTeto(calcMes(st(500), "2026-10", "2026-10-03"), ""), null);
  // Com histórico de gasto alto nos meses anteriores, a previsão passa do limite antes de o gasto passar.
  const hist = st(300); hist.lancamentos.push({ id: "h", data: "2026-09-10", descricao: "Antes", tipo: "Despesa", categoria: "Outros", forma: "Pix", valor: 3000 });
  const r = usoDoTeto(calcMes(hist, "2026-10", "2026-10-03"), 1000);
  assert.equal(r.nivel, 0); assert.ok(r.projecao > 1000); assert.equal(r.vaiPassar, true);
  assert.equal(regras.usoDoTeto(regras.calcMes(hist, "2026-10", "2026-10-03"), 1000).projecao, r.projecao);   // servidor e app fazem a mesma conta
});

test("texto do aviso do limite, sozinho e junto com as contas a vencer", () => {
  const u80 = { teto: 3500, gasto: 2939.4, pct: 84, resta: 560.6, nivel: 80 }, u100 = { teto: 3500, gasto: 3650, pct: 104, resta: -150, nivel: 100 }, u120 = { teto: 3500, gasto: 4375, pct: 125, resta: -875, nivel: 120 };
  assert.equal(avisoDoLimite(u80, "2026-10-03").titulo, "Você já usou 84% do limite de outubro");
  assert.equal(limpa(avisoDoLimite(u80, "2026-10-03").frase), "Seu custo de outubro está em R$ 2.939,40, e o limite que você definiu é R$ 3.500,00. Ainda cabem R$ 560,60.");
  assert.equal(avisoDoLimite(u100, "2026-10-03").titulo, "Você passou do limite de outubro"); assert.ok(limpa(avisoDoLimite(u100, "2026-10-03").frase).endsWith("Passou R$ 150,00."));
  assert.equal(avisoDoLimite(u120, "2026-10-03").titulo, "Gastos muito acima do limite de outubro"); assert.ok(limpa(avisoDoLimite(u120, "2026-10-03").frase).endsWith("Já são R$ 875,00 a mais (25% acima)."));
  const vazio = { itens: [], atrasadas: 0, hoje: 0, total: 0 }, so = montaAviso(vazio, "https://app/", avisoDoLimite(u100, "2026-10-03"));
  assert.equal(so.titulo, "Você passou do limite de outubro"); assert.equal(so.assunto, "Meus Gastos: Você passou do limite de outubro"); assert.ok(so.html.includes("Passou") && so.texto.includes("https://app/"));
  const p = pendenciasParaAviso({ lancamentos: [], pagos: [], cartoes: [], fixos: [fixo("a", "Aluguel", 5, 1000)], faturas: [] }, "2026-10-03");
  const junto = montaAviso(p, "https://app/", avisoDoLimite(u80, "2026-10-03"));
  assert.equal(junto.titulo, "1 conta vence nos próximos dias"); assert.ok(junto.corpo.endsWith("Você já usou 84% do limite de outubro"));
  assert.ok(junto.html.includes("84% do limite") && junto.html.includes("Aluguel") && junto.texto.startsWith("Você já usou 84% do limite de outubro"));
});

test("rotina diária: avisa do limite uma vez por nível no mês, e respeita quem desligou", async () => {
  const gasto = (id, uid, data, valor) => ({ id, user_id: uid, data, descricao: "Gasto", tipo: "Despesa", categoria: "Outros", forma: "Pix", valor });
  const amb = ambiente({
    lancamentos: [gasto("g1", "u1", "2026-10-02", 850), gasto("g2", "u2", "2026-10-02", 500), gasto("g3", "u3", "2026-10-02", 2000), gasto("g4", "u4", "2026-10-02", 900)],
    preferencias: [{ user_id: "u1", dados: { teto: 1000 } }, { user_id: "u2", dados: { teto: 1000 } }, { user_id: "u3", dados: { teto: 1000, avisos: { limite: false } } }, { user_id: "u4", dados: {} }],
  }, ["u1", "u2", "u3", "u4"].map((id) => ({ id, email: id + "@exemplo.com" })));
  const roda = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  const emails = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body));
  let r = await roda();
  assert.equal(r.avisados, 1);   // só u1: u2 está em 50%, u3 desligou o aviso do limite, u4 não definiu limite
  assert.deepEqual(emails().map((e) => [e.to[0], e.subject]), [["u1@exemplo.com", "Meus Gastos: Você já usou 85% do limite de outubro"]]);
  assert.match(amb.t.avisos_enviados[0].canais, /^limite: 80; email: enviado/);
  // dia seguinte, mesmo nível: não repete
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 0); assert.equal(emails().length, 1);
  // passou do limite: avisa de novo, uma vez
  amb.t.lancamentos.push(gasto("g5", "u1", "2026-10-04", 200));
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 1); assert.equal(emails()[1].subject, "Meus Gastos: Você passou do limite de outubro");
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 0);
  // muito acima: mais um aviso
  amb.t.lancamentos.push(gasto("g6", "u1", "2026-10-06", 300));
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 1); assert.equal(emails()[2].subject, "Meus Gastos: Gastos muito acima do limite de outubro");
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 0); assert.equal(emails().length, 3);
  // mês novo: a contagem recomeça (novembro, com um gasto que já passa de 80%)
  amb.t.lancamentos.push(gasto("g7", "u1", "2026-11-01", 900));
  amb.avanca(86400000 * 25); r = await roda(); assert.equal(r.dia, "2026-11-02"); assert.equal(emails()[3].subject, "Meus Gastos: Você já usou 90% do limite de novembro");
});

/* ---------- recados da meta do dinheiro guardado ---------- */
import { avisoDaMeta } from "../supabase/functions/avisos/mensagem.js";
import { lembreteDaMeta, parabensDaMeta } from "../js/calc.js";

const guarda = (id, uid, data, valor, forma = "") => ({ id, user_id: uid, data, descricao: "", tipo: "Reserva", categoria: "Reserva de emergência", forma, valor });
const salario = (uid, dia = 5) => ({ id: "sal-" + uid, user_id: uid, tipo: "Receita", descricao: "Salário", categoria: "Salário", dia, valor: 3900, forma: "", desde: "2026-01-01", ate: null });
const tresMeses = (uid) => [guarda("a" + uid, uid, "2026-07-28", 300), guarda("b" + uid, uid, "2026-08-28", 300), guarda("c" + uid, uid, "2026-09-28", 300)];

test("texto dos recados da meta: lembrete sem cobrança e parabéns com o que falta", () => {
  const st = { lancamentos: tresMeses("u1"), fixos: [salario("u1")], pagos: [], faturas: [], cartoes: [] }, metas = { "Reserva de emergência": { valor: 3000 } };
  const e = avisoDaMeta({ tipo: "lembrete", ...lembreteDaMeta(st, metas, "2026-10-05") }, "2026-10-05");
  assert.equal(limpa(e.titulo), "Meta Reserva de emergência: que tal separar R$ 300,00 hoje?");
  assert.equal(limpa(e.frase), "Seu dinheiro do mês entrou. Guardando R$ 300,00 agora, a meta segue no ritmo. Já são R$ 900,00 de R$ 3.000,00 (30%). Se o mês apertar, tudo bem deixar para o próximo.");
  const s = avisoDaMeta({ tipo: "lembrete", ...lembreteDaMeta(st, metas, "2026-10-29") }, "2026-10-29");
  assert.equal(limpa(s.titulo), "Devem sobrar R$ 3.900,00 em outubro"); assert.match(limpa(s.frase), /^Guardando R\$ 300,00, a meta Reserva de emergência segue no ritmo\. .* Se preferir não guardar agora, tudo bem\.$/);
  st.lancamentos.push(guarda("d", "u1", "2026-10-19", 600));
  const p = avisoDaMeta({ tipo: "parabens", ...parabensDaMeta(st, metas, "2026-10-20") }, "2026-10-20");
  assert.equal(p.titulo, "Você chegou a 50% da meta Reserva de emergência");
  assert.equal(limpa(p.frase), "Com os R$ 600,00 que guardou ontem, já são R$ 1.500,00 de R$ 3.000,00 (50%). Faltam R$ 1.500,00. Cada valor guardado é uma recompensa pelo seu esforço: continue, você merece chegar lá.");
  const fim = avisoDaMeta({ tipo: "parabens", destino: "Viagem", valor: 100, guardado: 2000, alvo: 2000, falta: 0, pct: 100, marco: 100, concluida: true }, "2026-10-20");
  assert.equal(fim.titulo, "Meta Viagem completa!"); assert.match(limpa(fim.frase), /Você juntou R\$ 2\.000,00\. É a recompensa pelo seu esforço/);
  // Sozinho, o recado vira o assunto do e-mail; junto com contas, entra como um quadro a mais.
  const vazio = { itens: [], atrasadas: 0, hoje: 0, total: 0 }, so = montaAviso(vazio, "https://app/", null, p);
  assert.equal(so.assunto, "Meus Gastos: Você chegou a 50% da meta Reserva de emergência"); assert.ok(so.html.includes("Abrir o app e ver a meta") && so.html.includes("recompensa") && so.texto.includes("desmarque os recados"));
  const contas = pendenciasParaAviso({ lancamentos: [], pagos: [], cartoes: [], fixos: [fixo("a", "Aluguel", 5, 1000)], faturas: [] }, "2026-10-03");
  const junto = montaAviso(contas, "https://app/", null, e);
  assert.equal(junto.titulo, "1 conta vence nos próximos dias"); assert.ok(junto.corpo.endsWith("hoje?") && junto.html.includes("Aluguel") && junto.html.includes("que tal separar"));
});

test("rotina diária: lembretes da meta uma vez por mês cada, parabéns no dia seguinte, e nada para quem desligou ou está apertado", async () => {
  const metas = { "Reserva de emergência": { valor: 3000 } };
  const amb = ambiente({
    lancamentos: [...tresMeses("u1"), ...tresMeses("u2"), ...tresMeses("u3")],
    fixos: [salario("u1"), salario("u2"), salario("u3"), { ...fixo("al", "Aluguel", 28, 3895), user_id: "u3" }],
    preferencias: [{ user_id: "u1", dados: { metas } }, { user_id: "u2", dados: { metas, avisos: { meta: false } } }, { user_id: "u3", dados: { metas } }, { user_id: "u4", dados: {} }],
  }, ["u1", "u2", "u3", "u4"].map((id) => ({ id, email: id + "@exemplo.com" })));
  const roda = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  const emails = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body));
  let r = await roda(); assert.equal(r.dia, "2026-10-03"); assert.equal(r.avisados, 0);   // dia comum: nada
  amb.avanca(2 * 86400000); r = await roda();   // dia 5: o salário entra
  assert.equal(r.dia, "2026-10-05"); assert.equal(r.avisados, 1);   // só u1: u2 desligou, u3 está apertado, u4 não tem meta
  assert.deepEqual(emails().map((e) => [e.to[0], limpa(e.subject)]), [["u1@exemplo.com", "Meus Gastos: Meta Reserva de emergência: que tal separar R$ 300,00 hoje?"]]);
  assert.match(amb.t.avisos_enviados[0].canais, /^meta: entrou; email: enviado/);
  // u1 guarda 600 no dia 6: no dia 7 chegam os parabéns, com o marco de 50%
  amb.t.lancamentos.push(guarda("n1", "u1", "2026-10-06", 600));
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 0);   // dia 6: nada novo
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 1); assert.equal(emails()[1].subject, "Meus Gastos: Você chegou a 50% da meta Reserva de emergência");
  // guardar de novo na mesma semana, sem cruzar marco: não manda outro e-mail
  amb.t.lancamentos.push(guarda("n2", "u1", "2026-10-08", 50));
  amb.avanca(2 * 86400000); r = await roda(); assert.equal(r.dia, "2026-10-09"); assert.equal(r.avisados, 0);
  // mais de uma semana depois, guardar volta a dar parabéns
  amb.t.lancamentos.push(guarda("n3", "u1", "2026-10-15", 50));
  amb.avanca(7 * 86400000); r = await roda(); assert.equal(r.dia, "2026-10-16"); assert.equal(r.avisados, 1); assert.equal(limpa(emails()[2].subject), "Meus Gastos: Você guardou R$ 50,00 para a meta Reserva de emergência");
  // retirar não gera e-mail nenhum
  amb.t.lancamentos.push(guarda("n4", "u1", "2026-10-20", 100, "Retirada"));
  amb.avanca(5 * 86400000); r = await roda(); assert.equal(r.dia, "2026-10-21"); assert.equal(r.avisados, 0);
  // fim do mês (dia 29): u1 já guardou a parte do mês, então não há lembrete de sobra. Só u3 é avisado, da conta atrasada, sem recado de meta (mês apertado).
  amb.avanca(8 * 86400000); r = await roda(); assert.equal(r.dia, "2026-10-29"); assert.equal(r.avisados, 1);
  assert.equal(emails()[3].to[0], "u3@exemplo.com"); assert.match(emails()[3].subject, /1 conta atrasada/); assert.ok(!/meta/i.test(emails()[3].subject + emails()[3].text));
  // novembro: o lembrete do dia do salário volta para u1, uma vez
  amb.avanca(7 * 86400000); r = await roda(); assert.equal(r.dia, "2026-11-05");
  const novos = emails().slice(4).filter((e) => e.to[0] === "u1@exemplo.com");
  assert.equal(novos.length, 1); assert.match(limpa(novos[0].subject), /que tal separar R\$ [\d.,]+ hoje\?$/);
});

/* ---------- resumo da semana e lembrete do fim do dia ---------- */
import { resumoDaSemana, lembreteDoDia } from "../js/calc.js";
import { avisoDaSemana, avisoDaNoite } from "../supabase/functions/avisos/mensagem.js";

const gastoEm = (id, uid, data, valor, categoria = "Mercado", extra = {}) => ({ id, user_id: uid, data, descricao: "Gasto " + id, tipo: "Despesa", categoria, forma: "Pix", valor, ...extra });

test("resumo da semana: total, comparação, categorias, maior gasto, dias anotados, contas da semana seguinte e o mês", () => {
  const st = { pagos: [], cartoes: [], faturas: [{ id: "n", cartao: "Loja", vencimento: "2026-10-02", valor: 120, status: "Aberta" }],
    fixos: [fixo("i", "Internet", 6, 100), fixo("f", "Faculdade", 20, 349), { ...fixo("s", "Salário", 5, 3000), tipo: "Receita" }],
    lancamentos: [gastoEm("a", "u", "2026-09-22", 80), gastoEm("b", "u", "2026-09-27", 20, "Lazer"),            // semana anterior: 100
      gastoEm("c", "u", "2026-09-28", 50), gastoEm("d", "u", "2026-10-01", 120.5), gastoEm("e", "u", "2026-10-03", 30, "Transporte"),
      gastoEm("f", "u", "2026-10-03", 12, "Lazer"), gastoEm("g", "u", "2026-10-04", 9.5, "Farmácia"), gastoEm("h", "u", "2026-10-04", 900, "Casa", { forma: "Cartão de crédito", parcelas: 3 }),
      { id: "r", data: "2026-10-02", descricao: "Extra", tipo: "Receita", categoria: "Outros", forma: "", valor: 500 }, gastoEm("z", "u", "2026-10-05", 77)] };   // entrada e dia seguinte ficam de fora
  const r = resumoDaSemana(st, "2026-10-04", ["2026-09-30"]);
  assert.deepEqual([r.de, r.ate, r.total, r.n, r.antes, r.dif], ["2026-09-28", "2026-10-04", 1122, 6, 100, 1022]);
  assert.deepEqual(r.cats, [{ cat: "Casa", valor: 900 }, { cat: "Mercado", valor: 170.5 }, { cat: "Transporte", valor: 30 }]); assert.equal(r.outras, 21.5);
  assert.deepEqual(r.maior, { descricao: "Gasto h", categoria: "Casa", valor: 900, data: "2026-10-04" });
  assert.deepEqual(r.dias.map((d) => d.total), [50, 0, 0, 120.5, 0, 42, 909.5]);
  assert.equal(r.anotados, 6);   // seg, qua (marcado sem gasto), qui, sex (a entrada), sáb e dom
  assert.deepEqual(r.proximas.itens.map((x) => [x.titulo, x.dias]), [["Fatura Loja", -2], ["Internet", 2]]); assert.equal(r.proximas.total, 220); assert.equal(r.proximas.atrasadas, 1);
  assert.equal(r.mes.rec, 3500); assert.equal(typeof r.mes.previsto, "number");
  assert.deepEqual(regras.resumoDaSemana(st, "2026-10-04", ["2026-09-30"]), r);   // o servidor faz a mesma conta
  // semana sem nada e sem semana anterior
  const v = resumoDaSemana({ ...st, lancamentos: [] }, "2026-10-04");
  assert.deepEqual([v.total, v.n, v.dif, v.cats, v.maior, v.anotados], [0, 0, null, [], null, 0]);
});

test("texto do resumo da semana: notificação, e-mail e versão sem gastos", () => {
  const st = { pagos: [], cartoes: [], faturas: [], fixos: [fixo("i", "Internet", 6, 100), { ...fixo("s", "Salário", 5, 3000), tipo: "Receita" }],
    lancamentos: [gastoEm("a", "u", "2026-09-22", 300), gastoEm("c", "u", "2026-09-28", 50), gastoEm("d", "u", "2026-10-01", 120.5, "Mercado", { descricao: "Compra <do> mês" }), gastoEm("e", "u", "2026-10-03", 30, "Transporte")] };
  const r = resumoDaSemana(st, "2026-10-04"), a = avisoDaSemana(r, "https://app.exemplo/", { teto: 2000, pct: 15 });
  assert.equal(limpa(a.titulo), "Sua semana: R$ 200,50 em 3 gastos"); assert.equal(limpa(a.assunto), "Meus Gastos: sua semana, R$ 200,50 em 3 gastos");
  assert.equal(limpa(a.corpo), "R$ 99,50 a menos que na semana anterior.\nOnde mais pesou: Mercado (R$ 170,50).\nNos próximos 7 dias: 1 conta, somando R$ 100,00.");
  assert.equal(a.url, "https://app.exemplo/"); assert.equal(a.tag, "meus-gastos-semana");
  const h = limpa(a.html);
  for (const trecho of ["de 28/09 a 04/10", "R$ 200,50", "Onde foi o dinheiro", "<b>Mercado</b>", "85%", "Compra &lt;do&gt; mês", "qui 01/10", "Você anotou em 3 de 7 dias.", "Internet", "15% do limite de R$ 2.000,00", "Ajustes &rarr; Resumo e lembrete"]) assert.ok(h.includes(trecho), trecho);
  assert.ok(!h.includes("<do>"));
  assert.equal((h.match(/border-radius:4px 4px 0 0/g) || []).length, 7);   // uma barra por dia
  const t = limpa(a.texto);
  assert.ok(t.includes("- Mercado: R$ 170,50") && t.includes("- 06/10  Internet: R$ 100,00") && t.includes("Abrir o app: https://app.exemplo/") && t.includes("Seu custo de outubro, com as contas e faturas do mês, está em"));
  // semana sem gasto: sem barras nem categorias, com o convite para lançar
  const v = avisoDaSemana(resumoDaSemana({ ...st, lancamentos: [], fixos: [] }, "2026-10-04"), "https://app.exemplo/");
  assert.equal(v.titulo, "Sua semana: nenhum gasto anotado"); assert.ok(v.html.includes("Nenhum gasto anotado nesta semana") && !v.html.includes("Onde foi o dinheiro") && v.html.includes("Nenhuma conta vence"));
  assert.equal(v.corpo, "Se você gastou e não anotou, dá para lançar agora com a data certa.");
});

test("lembrete do fim do dia: só quando não anotou nada, e para sozinho depois de uma semana parado", () => {
  const st = { pagos: [], cartoes: [], faturas: [], fixos: [], lancamentos: [gastoEm("a", "u", "2026-10-01", 10), gastoEm("b", "u", "2026-10-02", 10), gastoEm("c", "u", "2026-10-03", 10)] };
  assert.deepEqual(lembreteDoDia(st, "2026-10-04"), { seq: 3, parado: 1 });
  assert.equal(lembreteDoDia(st, "2026-10-03"), null);                                   // já anotou hoje
  assert.equal(lembreteDoDia(st, "2026-10-04", { semGasto: ["2026-10-04"] }), null);      // marcou "não gastei nada"
  assert.equal(lembreteDoDia(st, "2026-10-04", { anotouHoje: true }), null);              // lançou hoje um gasto de outro dia
  assert.deepEqual(lembreteDoDia(st, "2026-10-10"), { seq: 0, parado: 7 });
  assert.equal(lembreteDoDia(st, "2026-10-11"), null);                                   // 8 dias sem anotar: para de insistir
  assert.deepEqual(lembreteDoDia(st, "2026-10-11", { semGasto: ["2026-10-09"] }), { seq: 0, parado: 2 });
  const vazio = { ...st, lancamentos: [] };
  assert.equal(lembreteDoDia(vazio, "2026-10-04"), null);                                 // sem nenhuma referência, não lembra
  assert.deepEqual(lembreteDoDia(vazio, "2026-10-04", { desde: "2026-10-02" }), { seq: 0, parado: 2 });   // conta nova: conta a partir da criação
  assert.deepEqual(regras.lembreteDoDia(st, "2026-10-04"), lembreteDoDia(st, "2026-10-04"));
  const n = avisoDaNoite({ seq: 3 }, "https://app.exemplo/");
  assert.equal(n.titulo, "Anotou os gastos de hoje?"); assert.ok(n.corpo.startsWith("Você está há 3 dias seguidos anotando.")); assert.equal(n.url, "https://app.exemplo/?atalho=lancar"); assert.equal(n.tag, "meus-gastos-dia");
  assert.ok(avisoDaNoite({ seq: 1 }, "https://app.exemplo/").corpo.startsWith("Leva menos de um minuto."));
});

test("rotina da noite: resumo no domingo para quem está usando; lembrete nos outros dias só para quem pediu", async () => {
  const sub = (id, uid) => ({ id, user_id: uid, endpoint: "https://fcm.googleapis.com/fcm/send/" + uid, p256dh: P256DH, auth: AUTH });
  const amb = ambiente({
    // u1 usa o app e tem notificação; u2 usa e desligou o resumo; u3 parou há um mês; u4 pediu o lembrete; u5 pediu o lembrete e não tem aparelho; u6 usa e desligou o e-mail
    lancamentos: [gastoEm("a", "u1", "2026-10-01", 120.5), gastoEm("b", "u1", "2026-10-03", 30, "Transporte"), gastoEm("c", "u2", "2026-10-02", 10), gastoEm("d", "u3", "2026-09-01", 10),
      gastoEm("e", "u4", "2026-10-03", 10), gastoEm("f", "u5", "2026-10-03", 10), gastoEm("g", "u6", "2026-10-03", 10)],
    fixos: [fixo("a", "Aluguel", 5, 1000)],
    preferencias: [{ user_id: "u2", dados: { avisos: { semana: false } } }, { user_id: "u4", dados: { avisos: { noite: true, semana: false } } },
      { user_id: "u5", dados: { avisos: { noite: true, semana: false } } }, { user_id: "u6", dados: { avisos: { email: false } } }],
    avisos_push: [sub(1, "u1"), sub(4, "u4")],
  }, ["u1", "u2", "u3", "u4", "u5", "u6"].map((id) => ({ id, email: id + "@exemplo.com", token: "tok-" + id, created_at: "2026-09-01T12:00:00Z" })));
  const noite = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }, { rotina: "noite" }))).json();
  const manha = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  const emails = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body)), pushes = () => amb.enviados.filter((e) => e.url.includes("fcm")).map((e) => e.url.split("/").pop());
  assert.equal((await amb.handler(pedido("POST", { "x-avisos-segredo": "errado" }, { rotina: "noite" }))).status, 401);

  // Sábado, 20h: não é dia de resumo. Só o lembrete, e u4 e u5 já anotaram hoje.
  amb.avanca(12 * 3600000);
  assert.deepEqual(await noite(), { dia: "2026-10-03", rotina: "noite", usuarios: 6, resumos: 0, lembretes: 0, emails: 0, notificacoes: 0, erros: [] });

  // Domingo de manhã: a rotina de contas roda normalmente (u1 tem o aluguel vencendo dia 5).
  amb.avanca(12 * 3600000);
  assert.equal((await manha()).avisados, 1);
  // Domingo, 20h: resumo para u1 (e-mail e notificação) e u6 (sem e-mail); u2 desligou, u3 está parado; u4 recebe o lembrete; u5 não tem aparelho.
  amb.avanca(12 * 3600000); const antes = { e: emails().length, p: pushes().length };
  assert.deepEqual(await noite(), { dia: "2026-10-04", rotina: "noite", usuarios: 6, resumos: 2, lembretes: 1, emails: 1, notificacoes: 2, erros: [] });
  const novos = emails().slice(antes.e);
  assert.deepEqual(novos.map((e) => [e.to[0], limpa(e.subject)]), [["u1@exemplo.com", "Meus Gastos: sua semana, R$ 150,50 em 2 gastos"]]);
  assert.ok(novos[0].html.includes("Aluguel") && novos[0].text.includes("Resumo da semana, de 28/09 a 04/10"));
  assert.deepEqual(pushes().slice(antes.p), ["u1", "u4"]);
  const linha = (uid, dia) => amb.t.avisos_enviados.find((x) => x.user_id === uid && x.dia === dia)?.canais;
  assert.equal(linha("u1", "2026-10-04"), "email: enviado; push: 1/1; noite: semana, e-mail enviado, aparelhos 1/1");   // manhã e noite na mesma linha
  assert.equal(linha("u4", "2026-10-04"), "noite: lembrete, aparelhos 1/1"); assert.equal(linha("u6", "2026-10-04"), "noite: semana, aparelhos 0/0");
  // rodar de novo na mesma noite não repete nada; e a rotina da manhã também não
  const n = amb.enviados.length;
  assert.deepEqual([(await noite()).resumos, (await manha()).avisados, amb.enviados.length], [0, 0, n]);

  // Segunda, 20h: u4 lançou hoje um gasto com data de sábado, então não recebe; depois de um dia sem nada, recebe.
  amb.avanca(24 * 3600000); amb.t.lancamentos.push(gastoEm("h", "u4", "2026-10-03", 5, "Mercado", { created_at: "2026-10-05T18:00:00Z" }));
  assert.deepEqual([(await noite()).lembretes, (await noite()).resumos], [0, 0]);
  amb.avanca(24 * 3600000);
  const r = await noite(); assert.deepEqual([r.dia, r.lembretes, r.notificacoes], ["2026-10-06", 1, 1]);
  // quem marcou "não gastei nada" hoje também não é lembrado
  amb.avanca(24 * 3600000); amb.t.preferencias.find((p) => p.user_id === "u4").dados.semGasto = ["2026-10-07"];
  assert.equal((await noite()).lembretes, 0);
  // a noite não atrapalha a manhã: na quinta de manhã, a rotina de contas roda de novo
  amb.avanca(12 * 3600000); assert.equal((await manha()).dia, "2026-10-08");
});

test("ver como fica: o app pede o resumo da semana ou o lembrete na hora", async () => {
  const amb = ambiente({ lancamentos: [gastoEm("a", "u1", "2026-10-01", 40)], avisos_push: [{ id: 1, user_id: "u1", endpoint: "https://fcm.googleapis.com/fcm/send/vivo", p256dh: P256DH, auth: AUTH }] },
    [{ id: "u1", email: "ana@exemplo.com", token: "tok-ana" }]);
  assert.equal((await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: "outro" }))).status, 400);
  const s = await (await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: "semana" }))).json();
  assert.deepEqual(s, { tipo: "semana", email: "enviado", push: { aparelhos: 1, entregues: 1 } });
  assert.equal(limpa(JSON.parse(amb.enviados.find((e) => e.url.includes("resend")).init.body).subject), "Meus Gastos: sua semana, R$ 40,00 em 1 gasto");
  assert.equal((await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: "noite" }))).status, 429);   // o mesmo limite de um por minuto
  amb.avanca(61000);
  assert.deepEqual(await (await amb.handler(pedido("POST", { authorization: "Bearer tok-ana" }, { teste: "noite" }))).json(), { tipo: "lembrete", email: "", push: { aparelhos: 1, entregues: 1 } });
  assert.equal(amb.t.avisos_enviados.length, 0);   // o teste não conta como envio do dia
});

/* ---------- conta de casal: os avisos olham as contas dos dois ---------- */
test("conta de casal: cada um é avisado sobre as contas, o limite e a semana dos dois juntos", async () => {
  const amb = ambiente({
    // u1 e u2 dividem as contas: o aluguel é de u1, o gasto grande é de u2 e o limite combinado é 1.000. u3 está sozinho.
    casais: [{ dono: "u1", parceiro: "u2", status: "ativo", dados: { teto: 1000 } }, { dono: "u3", parceiro: null, status: "pendente", dados: {} }],
    fixos: [fixo("a", "Aluguel", 5, 100)],
    lancamentos: [gastoEm("g1", "u2", "2026-10-02", 850), gastoEm("g2", "u1", "2026-10-03", 20, "Lazer"), gastoEm("g3", "u3", "2026-10-02", 10)],
    preferencias: [{ user_id: "u1", dados: { teto: 5000 } }, { user_id: "u2", dados: { avisos: { email: true } } }, { user_id: "u3", dados: { teto: 1000 } }],
  }, ["u1", "u2", "u3"].map((id) => ({ id, email: id + "@exemplo.com", token: "tok-" + id })));
  const emails = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body));
  const r = await (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  assert.equal(r.avisados, 2);   // u1 e u2; u3 não tem conta para vencer e está em 1% do limite dele
  const [e1, e2] = emails();
  assert.deepEqual([e1.to[0], e2.to[0]], ["u1@exemplo.com", "u2@exemplo.com"]);
  for (const e of [e1, e2]) { assert.ok(e.html.includes("Aluguel"), "a conta de um aparece para os dois"); assert.ok(e.html.includes("97% do limite"), "o limite combinado conta os gastos dos dois"); }
  assert.ok(!e1.html.includes("5.000"));   // vale o limite da conta de casal, não o que u1 tinha antes
  // resumo da semana, pedido por u2: soma o que os dois lançaram
  const s = await (await amb.handler(pedido("POST", { authorization: "Bearer tok-u2" }, { teste: "semana" }))).json();
  assert.equal(s.tipo, "semana"); assert.equal(limpa(emails().at(-1).subject), "Meus Gastos: sua semana, R$ 870,00 em 2 gastos");
});

import { avisoDoCartao } from "../supabase/functions/avisos/mensagem.js";

test("texto do aviso do cartão: um cartão (com e sem limite) e vários", () => {
  const um = avisoDoCartao([{ nome: "Roxo", valor: 454.6, dias: 5, u: null }]);
  assert.equal(um.titulo, "Cartão Roxo fecha em 5 dias");
  assert.equal(limpa(um.frase), "A fatura aberta está em R$ 454,60. O que você comprar no cartão até lá ainda entra nessa fatura.");
  const comLimite = avisoDoCartao([{ nome: "Roxo", valor: 454.6, dias: 1, u: { limite: 2000, usado: 900, livre: 1100, pct: 45 } }]);
  assert.equal(comLimite.titulo, "Cartão Roxo fecha amanhã"); assert.ok(limpa(comLimite.frase).includes("Ainda há R$ 1.100,00 livres do limite de R$ 2.000,00."));
  const passou = avisoDoCartao([{ nome: "Azul", valor: 100, dias: 0, u: { limite: 500, usado: 600, livre: -100, pct: 120 } }]);
  assert.equal(passou.titulo, "Cartão Azul fecha hoje"); assert.ok(limpa(passou.frase).includes("Passou R$ 100,00 do limite de R$ 500,00."));
  const dois = avisoDoCartao([{ nome: "Roxo", valor: 100, dias: 2, u: null }, { nome: "Azul", valor: 50, dias: 4, u: null }]);
  assert.equal(dois.titulo, "2 cartões fecham nos próximos dias"); assert.ok(limpa(dois.frase).startsWith("Roxo: R$ 100,00, fecha em 2 dias. Azul: R$ 50,00, fecha em 4 dias."));
  const so = montaAviso({ itens: [], atrasadas: 0, hoje: 0, total: 0 }, "https://app/", null, null, um);
  assert.equal(so.titulo, "Cartão Roxo fecha em 5 dias"); assert.ok(so.html.includes("Abrir o app e ver o cartão") && so.texto.includes("Aviso do cartão"));
});

test("rotina diária: avisa quando a fatura do cartão está para fechar, uma vez por fatura, e respeita quem desligou", async () => {
  const cartao = (uid) => ({ id: "cartao-" + uid + "-xxxx", user_id: uid, nome: "Roxo", fechamento: 8, vencimento: 15, ativo: true });
  const compra = (id, uid, c, data, valor) => ({ id, user_id: uid, data, descricao: "Compra", tipo: "Despesa", categoria: "Outros", forma: "Cartão de crédito", cartao_id: c.id, parcelas: 1, valor });
  const [k1, k2, k3, k4] = ["u1", "u2", "u3", "u4"].map(cartao);
  const amb = ambiente({
    cartoes: [k1, k2, k3, k4],
    lancamentos: [compra("c1", "u1", k1, "2026-09-20", 300), compra("c2", "u2", k2, "2026-09-20", 200), compra("c3", "u3", k3, "2026-09-20", 100)],   // u4 não comprou nada
    preferencias: [{ user_id: "u1", dados: { limiteCartao: { [k1.id]: 1000 } } }, { user_id: "u3", dados: { avisos: { cartao: false } } }],
    faturas: [{ id: "f2", user_id: "u2", cartao_id: k2.id, cartao: "Roxo", vencimento: "2026-10-15", valor: 200, status: "Paga" }],
  }, ["u1", "u2", "u3", "u4"].map((id) => ({ id, email: id + "@exemplo.com" })));
  const roda = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  const emails = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body));
  // 3 de outubro: a fatura fecha dia 8, faltam 5 dias.
  let r = await roda();
  assert.equal(r.avisados, 1);   // só u1: u2 já pagou, u3 desligou, u4 não tem fatura com valor
  assert.deepEqual(emails().map((e) => [e.to[0], e.subject]), [["u1@exemplo.com", "Meus Gastos: Cartão Roxo fecha em 5 dias"]]);
  assert.ok(emails()[0].text.includes("A fatura aberta está em R$ 300,00.") && emails()[0].text.includes("R$ 700,00 livres do limite de R$ 1.000,00"));
  assert.match(amb.t.avisos_enviados[0].canais, /cartao: cartaou1@2026-10-08/);
  // dias seguintes, mesma fatura: não repete
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 0);
  amb.avanca(86400000); r = await roda(); assert.equal(r.avisados, 0); assert.equal(emails().length, 1);
  // a fatura seguinte, no mês que vem, avisa de novo (compra nova no ciclo de outubro)
  amb.t.lancamentos.push(compra("c4", "u1", k1, "2026-10-12", 80));
  amb.avanca(86400000 * 30); r = await roda(); assert.equal(r.dia, "2026-11-04");
  // (a fatura de outubro, que ninguém marcou como paga, também aparece como conta atrasada: o aviso do cartão vem junto, no mesmo e-mail)
  const deU1 = emails().filter((e) => e.to[0] === "u1@exemplo.com");
  assert.equal(deU1.length, 2); assert.ok(deU1[1].text.includes("Cartão Roxo fecha em 4 dias") && deU1[1].text.includes("A fatura aberta está em R$ 80,00."));
  assert.equal(emails().filter((e) => e.to[0] === "u3@exemplo.com").every((e) => !e.text.includes("fecha em")), true);   // u3 desligou o aviso do cartão
});

test("rotina diária: o prazo do aviso do cartão é o que a pessoa escolheu (1, 3 ou 7 dias antes)", async () => {
  const cartao = (uid) => ({ id: "cartao-" + uid + "-xxxx", user_id: uid, nome: "Roxo", fechamento: 8, vencimento: 15, ativo: true });
  const compra = (id, uid, c) => ({ id, user_id: uid, data: "2026-09-20", descricao: "Compra", tipo: "Despesa", categoria: "Outros", forma: "Cartão de crédito", cartao_id: c.id, parcelas: 1, valor: 100 });
  const ks = ["u1", "u2", "u3"].map(cartao);
  const amb = ambiente({
    cartoes: ks, lancamentos: ks.map((k, i) => compra("c" + i, k.user_id, k)),
    preferencias: [{ user_id: "u1", dados: { avisos: { cartaoDias: 3 } } }, { user_id: "u2", dados: { avisos: { cartaoDias: 7 } } }, { user_id: "u3", dados: { avisos: { cartaoDias: 1 } } }],
  }, ["u1", "u2", "u3"].map((id) => ({ id, email: id + "@exemplo.com" })));
  const roda = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  const quem = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body).to[0].slice(0, 2));
  // 3 de outubro (faltam 5 dias): só quem escolheu 7 dias antes
  await roda(); assert.deepEqual(quem(), ["u2"]);
  // 5 de outubro (faltam 3 dias): entra quem escolheu 3
  amb.avanca(86400000 * 2); await roda(); assert.deepEqual(quem(), ["u2", "u1"]);
  // 7 de outubro (falta 1 dia): entra quem escolheu 1 dia antes
  amb.avanca(86400000 * 2); await roda(); assert.deepEqual(quem(), ["u2", "u1", "u3"]);
  // e ninguém é avisado duas vezes pela mesma fatura
  amb.avanca(86400000); await roda(); assert.equal(quem().length, 3);
});

import { avisoSemDinheiro } from "../supabase/functions/avisos/mensagem.js";

test("texto do aviso de falta de dinheiro: para quem recebe por mês e para o motorista", () => {
  const a = avisoSemDinheiro({ quando: "dia 10", falta: 360, contas: "Luz e Condomínio", motorista: false, porDia: 0, entra: "Depois entra Salário no dia 20." });
  assert.equal(limpa(a.titulo), "O dinheiro não chega para Luz e Condomínio");
  assert.equal(limpa(a.frase), "Faltam R$ 360,00 até dia 10. Depois entra Salário no dia 20. Ainda dá tempo de ajustar: adiar uma conta, segurar gastos ou esperar uma entrada.");
  const m = avisoSemDinheiro({ quando: "dia 10", falta: 905.3, contas: "Aluguel", motorista: true, porDia: 129.33, entra: "" });
  assert.equal(limpa(m.titulo), "Faltam R$ 905,30 até dia 10");
  assert.equal(limpa(m.frase), "Contas até dia 10: Aluguel. O Uber precisa trazer cerca de R$ 129,33 por dia até lá.");
  const sozinho = montaAviso({ itens: [], atrasadas: 0, hoje: 0, total: 0 }, "https://app.exemplo/", null, null, null, a);
  assert.equal(sozinho.titulo, a.titulo);
  assert.ok(sozinho.texto.includes("desmarque Falta de dinheiro para uma conta") && sozinho.html.includes("Abrir o app e ver o mês dia a dia"));
});

test("rotina diária: avisa quando o dinheiro não chega para uma conta dos próximos dias, uma vez por data, e respeita quem desligou", async () => {
  const aluguel = (uid) => ({ ...fixo("alu-" + uid, "Aluguel", 6, 800, "Pix"), user_id: uid });
  const amb = ambiente({
    fixos: ["u1", "u2", "u3", "u4"].map(aluguel),
    lancamentos: [{ id: "r4", user_id: "u4", data: "2026-10-01", descricao: "Salário", tipo: "Receita", categoria: "Salário", forma: "Pix", valor: 3000 }],
    preferencias: [{ user_id: "u2", dados: { motorista: { usa: true } } }, { user_id: "u3", dados: { avisos: { semDinheiro: false } } }],
  }, ["u1", "u2", "u3", "u4"].map((id) => ({ id, email: id + "@exemplo.com" })));
  const roda = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  const emails = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body));
  await roda();   // 3 de outubro: o aluguel do dia 6 não cabe para u1, u2 e u3; u4 tem o salário
  const de = (u) => emails().filter((e) => e.to[0] === u + "@exemplo.com");
  assert.ok(de("u1")[0].text.includes("O dinheiro não chega para Aluguel") && de("u1")[0].text.includes("Faltam R$ 800,00 até dia 06."));
  assert.ok(de("u2")[0].text.includes("Faltam R$ 800,00 até dia 06") && de("u2")[0].text.includes("O Uber precisa trazer cerca de R$ 200,00 por dia"));   // 4 dias (3, 4, 5 e 6)
  assert.equal(de("u3")[0].text.includes("não chega"), false);   // desligou: recebe só a conta a vencer
  assert.equal(de("u4").some((e) => e.text.includes("não chega")), false);   // u4 recebeu o salário: a conta cabe (só o aviso de conta a vencer)
  assert.match(amb.t.avisos_enviados.find((x) => x.user_id === "u1").canais, /sem: 2026-10-06/);
  // no dia seguinte a conta ainda não foi paga, mas o aviso de falta não repete
  amb.avanca(86400000); await roda();
  assert.equal(de("u1").filter((e) => e.text.includes("não chega para")).length, 1);
});

import { avisoDaReserva } from "../supabase/functions/avisos/mensagem.js";

test("texto do lembrete da Reserva do carro: todo dia e uma vez por mês", () => {
  const d = avisoDaReserva({ modo: "diario", valor: 52.5 });
  assert.equal(limpa(d.titulo), "Guarde R$ 52,50 hoje para a Reserva do carro");
  assert.ok(d.frase.includes("Guardei"));
  const m = avisoDaReserva({ modo: "mensal", valor: 1365.01 });
  assert.equal(limpa(m.titulo), "Guarde a Reserva do carro");
  assert.ok(limpa(m.frase).includes("R$ 1.365,01"));
  const sozinho = montaAviso({ itens: [], atrasadas: 0, hoje: 0, total: 0 }, "https://app.exemplo/", null, null, null, null, d);
  assert.equal(sozinho.titulo, d.titulo);
  assert.ok(sozinho.texto.includes("Não me lembrar") && sozinho.html.includes("Abrir o app e guardar"));
});

test("rotina diária: lembra de guardar a Reserva do carro enquanto o dia não foi marcado, e respeita quem não quer", async () => {
  const prefs = (aviso, extra = {}) => ({ reservasMot: { carro: { nome: "Reserva do carro", porMes: 1365 } }, reservaCarro: { aviso, porDia: 52.5, porMes: 1365 }, ...extra });
  const amb = ambiente({
    preferencias: [{ user_id: "u1", dados: prefs("diario") }, { user_id: "u2", dados: prefs("diario", { reservaDias: { "2026-10-03": { e: "nao" } } }) },
      { user_id: "u3", dados: prefs("nenhum") }, { user_id: "u4", dados: prefs("diario") }, { user_id: "u5", dados: prefs("mensal") }],
    lancamentos: [{ id: "g4", user_id: "u4", data: "2026-10-03", descricao: "Reserva do carro", tipo: "Reserva", categoria: "Reserva do carro", forma: "", valor: 52.5 }],
  }, ["u1", "u2", "u3", "u4", "u5"].map((id) => ({ id, email: id + "@exemplo.com" })));
  const roda = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }))).json();
  const quem = () => amb.enviados.filter((e) => e.url.includes("resend")).map((e) => JSON.parse(e.init.body).to[0].slice(0, 2));
  await roda();   // 3 de outubro (não é dia 5): só u1. u2 já marcou o dia, u3 não quer, u4 já guardou hoje, u5 é mensal e hoje não é dia 5.
  assert.deepEqual(quem(), ["u1"]);
  const texto = JSON.parse(amb.enviados.find((e) => e.url.includes("resend")).init.body).text;
  assert.ok(texto.includes("Guarde R$ 52,50 hoje para a Reserva do carro"));
  assert.match(amb.t.avisos_enviados.find((x) => x.user_id === "u1").canais, /reserva: diario/);
  amb.avanca(86400000 * 2); await roda();   // 5 de outubro: u5 (mensal) recebe, e u1, u2 (a marca era de outro dia) e u4 (guardou em outro dia) de novo
  assert.deepEqual(quem().sort(), ["u1", "u1", "u2", "u4", "u5"].sort());
});

test("aviso de cozinhar: uma vez por refeição, de 30 a 89 minutos antes, só para quem ligou", async () => {
  const prato = (ref, hora, nome, min = 40) => ({ data: "2026-10-03", ref, hora, nome, min }), avisos = [prato("c", "07:00", "Pão com ovo", 10), prato("a", "12:00", "Frango com arroz")];
  const push = (user_id, x) => ({ id: "p" + user_id, user_id, endpoint: "https://fcm.googleapis.com/fcm/send/" + x, p256dh: P256DH, auth: AUTH });
  const amb = ambiente({ preferencias: [{ user_id: "u1", dados: { cardapio: { avisar: true, avisos } } }, { user_id: "u2", dados: { cardapio: { avisar: false, avisos } } }, { user_id: "u3", dados: {} }], avisos_push: [push("u1", "a"), push("u2", "b")] }, [{ id: "u1" }, { id: "u2" }, { id: "u3" }]);
  const roda = async () => (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }, { rotina: "jornada" }))).json();
  assert.equal((await roda()).cozinha.avisados, 0);                       // 08:00 em Brasília: longe do almoço
  amb.avanca(3.25 * 3600000); const r = await roda();                    // 11:15
  assert.deepEqual([r.rotina, r.cozinha.ligados, r.cozinha.avisados, r.cozinha.notificacoes, r.cozinha.erros.length], ["jornada", 1, 1, 1, 0]);
  assert.equal((await roda()).cozinha.avisados, 0);                       // a mesma refeição não avisa de novo
  assert.equal((await (await amb.handler(pedido("GET"))).json()).cozinha, true);
});

test("treino e evento do dia: só para quem ligou, na hora certa e uma vez", async () => {
  const push = (u) => ({ id: "p" + u, user_id: u, endpoint: "https://fcm.googleapis.com/fcm/send/" + u, p256dh: P256DH, auth: AUTH });
  ambiente.eventos = { eventos: [{ nome: "Show", g: "perto", pico: "2026-10-03T21:00" }] };
  const amb = ambiente({ preferencias: [{ user_id: "u1", dados: { avisos: { treino: { on: true, h: 18, d: [6] }, eventos: true } } }, { user_id: "u2", dados: { avisos: { treino: { on: true, h: 18, d: [1] } } } }, { user_id: "u3", dados: {} }], avisos_push: [push("u1"), push("u2"), push("u3")] }, [{ id: "u1" }, { id: "u2" }, { id: "u3" }]);
  const roda = async () => (await (await amb.handler(pedido("POST", { "x-avisos-segredo": "segredo-certo" }, { rotina: "jornada" }))).json()).outros;
  assert.equal((await roda()).avisados, 0);                                  // 08:00, sábado
  amb.avanca(10.25 * 3600000); let r = await roda(); assert.deepEqual([r.avisados, r.erros], [2, []]);   // 18:15: a hora do treino e, 2h45 antes, o evento
  assert.equal((await roda()).avisados, 0); amb.avanca(5 * 3600000); assert.equal((await roda()).pulou, "noite");
  const g = await (await amb.handler(pedido("GET"))).json(); assert.deepEqual([g.treino, g.eventos], [true, true]); ambiente.eventos = null;
});
