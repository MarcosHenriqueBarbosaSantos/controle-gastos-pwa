// v407, motorista: ofertas fictícias com a resposta certa conhecida, estragadas de muitos jeitos. O que importa: nunca mostrar número errado.
// O site (js/oferta.js) e o Android (Oferta.java) têm de dar a mesma resposta em todas.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { leituraDaOferta } from "../js/oferta.js";
import { tempoDaMeta, appsQueViraramODia } from "../js/motorista.js";

// ---- 1. casos escritos à mão: [nome, texto, [valor, km, min] ou null se o certo é não mostrar]
const u = (a, b, extra = "", total = "") => `UberX\nR$ 24,50\n${total}${extra}★ 4,92 (310) Verificado\n${a}\nRua das Flores, 12, Centro\n${b}\nAv. Brasil, 900, Jardim\nSelecionar`;
const B = "6 min (2,1 km)", V = "20 min (9,4 km)", ok = [24.5, 11.5, 26], ok1h = [24.5, 34.1, 71];
const casos = [
  ...["1h05min", "1 h 5 min", "1 hr 5 min", "1 h e\n5 min", "1\nh e 5 min", "l h 5 min", "1 b e 5 min", "1he5min", "1 hora e 5 minutos", "1 h e 5\nmin", "1h05"].map((h) => [`hora escrita "${h.replace("\n", " / ")}"`, u(B, `${h} (32 km)`), ok1h]),
  ["hora ilegível", u(B, "1 n e 5 min (32 km)"), null],
  ["hora que sumiu", u(B, "1  32 min (35,4 km)"), null],
  ["distância antes do tempo", u("2,1 km · 6 min", "9,4 km · 20 min"), ok],
  ["distância antes do tempo, tudo numa linha", "99Pop\nR$ 18,20\n4,95 · 300 corridas\n2,1 km · 6 min · 9,4 km · 20 min\nAceitar", [18.2, 11.5, 26]],
  ["inDrive com distância e tempo em linhas separadas", "inDrive\nR$ 28\n~ 2,3 km\n7 min\nRua A, 10\n11,2 km\n24 min\nRua B, 20\nAceitar por R$ 28", [28, 13.5, 31]],
  ...["Bônus R$ 5,00", "R$ 5,00 a mais", "Dinâmico R$ 5,00", "R$ 5,00\nincluído", "+\nR$ 5,00", "Pedágio R$ 8,40", "Pedágio\nR$ 8,40", "Gorjeta: R$ 13,00", "Taxa de serviço R$ 6,10", "Faltam 3 corridas para R$ 40,00", "R$ 0,95/min"].map((x) => [`não é o preço: ${x.replace("\n", " / ")}`, u(B, V, x + "\n"), ok]),
  ["centavos pequenos ao lado", u(B, V).replace("R$ 24,50", "R$ 24 50"), ok],
  ["Z no lugar de 2", u(B, "Z0 min (9,4 km)"), ok],
  ["letra grudada no tempo", "99Pop\nR$18,20\n4,95 · 300 corridas\n6 min (2,1 km)\nRua A, 1\n(2|02min 9,4 km)\nRua B, 2\nAceitar", null],
  ["1.250 m", "99Moto\nR$6,90\n2min (1.250 m)\nRua A\n9min (4,3 km)\nRua B\nAceitar", [6.9, 5.6, 11]],
  ["busca de uma corrida e viagem de outra", "UberX\nR$ 24,50\n★ 4,9 (30)\n6 min (2,1 km)\nRua A\nUberX\nR$ 13,00\n12 min (5,0 km)\nRua B\nSelecionar", null],
  ["o botão já fechou o cartão deste preço", "99Pop\nR$14,20\nAceitar\n4,95 · 210 corridas\n5min (1,6km)\nRua A, 10\n15min (6,4km)\nRua B, 20\nAceitar", null],
  ["duas do 99 inteiras: vale a primeira", "99Pop\nR$14,20\nR$1,78/km\n4,95 · 210 corridas\n5min (1,6km)\nRua A, 10\n15min (6,4km)\nRua B, 20\nAceitar\n99Pop\nR$31,00\nR$2,00/km\n4,80 · 90 corridas\n8min (2,5km)\nRua C, 10\n30min (13,0km)\nRua D, 20\nAceitar", [14.2, 8, 20]],
  ["parada no meio, sem o R$/km para conferir", u(B, "12 min (5,0 km)\nRua Parada, 5\n8 min (4,4 km)"), null],
  ["parada no meio, com o R$/km", "99Pop\nR$23,00\nR$2,00/km\n6 min (2,1 km)\nRua A, 1\n12 min (5,0 km)\nRua Parada, 5\n8 min (4,4 km)\nRua Fim, 9\nAceitar", [23, 11.5, 26]],
  ["só um trecho, faltou a busca (inDrive)", "inDrive\nR$ 28\nA 900 m de você\n24 min (11,2 km)\nRua B, 20\nAceitar", null],
  ["só um trecho, faltou a busca (99, o R$/km denuncia)", "99Pop\nR$43,75\nR$3,17/km\n4,63 · 109 corridas\nTerminal X\n26min (13,2 km)\nShopping Y\nAceitar", null],
  ["preço com um algarismo trocado: o R$/km denuncia", "99Pop\nR$13,64\nR$1,97/km\n6 min (1,8 km)\nRua A, 10\n24 min (10,2 km)\nRua B, 20\nAceitar", null],
  ["preço diferente do preço do botão", "inDrive\nR$ 78\n7 min (2,3 km)\nRua A, 10\n24 min (11,2 km)\nRua B, 20\nAceitar por R$ 28", null],
  ["minuto perdido no trecho", "99Moto\nR$14,16\nR$1,18/km\n17min (4.6 km)\nRua A, 12\n1min (7.4 km)\nRua B, 3\nAceitar", null],
  ["tempo do total e dos trechos não combinam", u("9 min (4,4 km)", "33 min (7,1 km)", "", "12 min • 11,5 km • Est. de R$2,13/km\n"), null],
];
const vale = (r) => r && [r.valor, r.km, r.min];
for (const [nome, t, esp] of casos) test(`oferta v407: ${nome}`, () => assert.deepEqual(vale(leituraDaOferta(t.split("\n"))), esp));
test("oferta v407: Uber com aviso de desafio continua Uber; com parada, o destino é o último", () => {
  assert.equal(leituraDaOferta(u(B, V, "Faltam 3 corridas para R$ 40,00\n").split("\n")).app, "Uber");
  assert.match(leituraDaOferta(casos.find((c) => c[0] === "parada no meio, com o R$/km")[1].split("\n")).destino, /Rua Fim/);
});

// ---- 2. o gerador
let s = 11;
const R = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, I = (a, b) => a + Math.floor(R() * (b - a + 1)), E = (l) => l[I(0, l.length - 1)];
const br = (x, n = 2) => x.toFixed(n).replace(".", ",");
const END = ["Rua das Flores, 12, Centro", "Av. Brasil, 900, Jardim Paulista", "Terminal Barra Funda", "R. Treze de Maio, 77, Bela Vista, São Paulo", "Rodovia Anhanguera, Km 15", "Al. Santos, 1200", "Shopping Aricanduva, Portão 3"];
const h2 = (m) => Math.floor(m / 60);
const hm = (m, f) => (m < 60 ? `${m}${f ? " " : ""}min` : E([`${h2(m)} h e ${m % 60} min`, `${h2(m)}h${String(m % 60).padStart(2, "0")}min`, `${h2(m)} h ${m % 60} min`]));
function card() {
  const kind = E(["u", "ut", "99", "n", "in"]);
  const bk = I(1, 60) / 10, vk = I(8, 400) / 10, bm = Math.max(1, Math.round(bk / (I(15, 30) / 60))), vm = Math.max(2, Math.round(vk / (I(15, 50) / 60)));
  const km = Math.round((bk + vk) * 10) / 10, min = bm + vm, v = Math.round(km * I(110, 320)) / 100, pk = br(v / km), pt = E([".", ","]);
  const k = (x) => x.toFixed(1).replace(".", pt).replace(/[.,]0$/, R() < 0.5 ? "" : pt + "0");
  const bkt = bk < 1 && R() < 0.5 ? `${Math.round(bk * 1000)} m` : k(bk) + " km";
  const cat = { u: E(["UberX", "Comfort", "Black", "UberX Exclusivo", "Uber Moto"]), ut: E(["UberX", "Comfort", "Priority", "Envios Carro"]), 99: E(["99Pop", "99Plus", "99Moto", "99Entrega"]), n: "99 Negocia", in: "inDrive" }[kind];
  const l = [cat]; let preco = v;
  if (kind === "in") {
    preco = Math.round(v);
    l.push("R$ " + preco, `${E(["Ana", "José"])} ★ 4,${I(50, 99)} (${I(3, 400)})`, `${hm(bm, 1)} (${bkt})`, E(END), `${hm(vm, 1)} (${k(vk)} km)`, E(END), `Aceitar por R$ ${preco}`, `R$ ${preco + 2} R$ ${preco + 4}`);
  } else if (kind[0] === "u") {
    l.push("R$ " + br(v));
    if (kind === "ut") l.push(`${hm(min, 1)} • ${k(km)} km • Est. de R$${pk}/km`); else if (R() < 0.6) l.push(`Est. de R$${pk}/km`);
    l.push(`★ 4,${I(50, 99)} (${I(3, 2000)}) Verificado`);
    if (R() < 0.5) l.push(`+R$ ${br(I(2, 30) / 2)} incluído`);
    l.push(`${hm(bm, 1)} (${bkt})`, E(END), `${hm(vm, 1).replace("min", "minutos")} (${k(vk)} km)`, E(END), E(["Selecionar", "Aceitar", "Tenho interesse"]));
  } else {
    l.push("R$" + br(v) + (R() < 0.3 ? ` ${br(I(11, 25) / 10, 1)}x` : ""), `R$${pk}/km`, `4,${I(50, 99)} · ${I(3, 2000)} corridas`);
    if (R() < 0.3) l.push("CPF verif.");
    if (kind === "n") l.push(`(${hm(bm, 1)} ${bkt}) ${E(END)}`, `(${hm(vm, 1)} ${k(vk)} km) ${E(END)}`, `Aceitar por R$${br(v)}`, `R$${br(v * 1.05)} R$${br(v * 1.1)}`);
    else l.push(`${hm(bm)} (${bkt})`, E(END), `${hm(vm)} (${k(vk)} km)`, E(END), "Aceitar");
  }
  return { t: l.join("\n"), v: preco, km, min, kind, app: { u: "Uber", ut: "Uber", 99: "99", n: "99", in: "inDrive" }[kind] };
}
const t1 = (re, f) => (t) => { const ms = [...t.matchAll(re)]; if (!ms.length) return t; const m = E(ms); return t.slice(0, m.index) + f(m[0]) + t.slice(m.index + m[0].length); };
const M = {
  limpo: (t) => t,
  "alg trocado": t1(/\d/g, (x) => String((Number(x) + I(1, 9)) % 10)),
  "alg some": t1(/\d/g, () => ""),
  "alg letra": t1(/[01258]/g, (x) => ({ 0: "O", 1: "l", 2: "Z", 5: "S", 8: "B" })[x]),
  "ponto some": t1(/\d[.,]\d/g, (x) => x[0] + x[2]),
  "linha some": (t) => { const l = t.split("\n"); l.splice(I(0, l.length - 1), 1); return l.join("\n"); },
  "linha quebra": (t) => { const ls = t.split("\n"), i = I(0, ls.length - 1), p = ls[i].split(" "); if (p.length > 1) { const c = I(1, p.length - 1); ls[i] = p.slice(0, c).join(" ") + "\n" + p.slice(c).join(" "); } return ls.join("\n"); },
  "letra some": t1(/[a-zA-Z$()•·]/g, () => ""),
  "letra troca": t1(/[a-zA-Z$()•·]/g, () => E(["i", "n", "c", "e", "0", "t", "|"])),
  trocam: (t) => { const l = t.split("\n"), i = I(0, l.length - 2), x = l[i]; l[i] = l[i + 1]; l[i + 1] = x; return l.join("\n"); },
  "outra cortada": (t) => { const a = card().t.split("\n"); return a.slice(0, I(1, a.length)).join("\n") + "\n" + t; },
};

const textos = casos.map((c) => c[1]), conta = {};
for (const [n, f] of Object.entries(M)) {
  const c = conta[n] = { ok: 0, nao: 0, errado: 0, ex: "" };
  for (let i = 0; i < 1500; i++) {
    const o = card(), x = f(o.t), r = leituraDaOferta(x.split("\n")); textos.push(x);
    if (!r) c.nao++; else if (r.valor === o.v && Math.abs(r.km - o.km) <= Math.max(0.3, o.km * 0.03) && Math.abs(r.min - o.min) <= 1 && (!r.app || r.app === o.app)) c.ok++; else { c.errado++; c.ex ||= x; }
  }
}
// [quanto lê certo no mínimo, quanto lê errado no máximo], em % (antes da v407 a leitura errada ia de 6% a 23%)
const LIMITES = { limpo: [99.5, 0], "alg letra": [92, 1], "ponto some": [82, 1], "linha some": [68, 2], "linha quebra": [85, 0.5], "letra some": [84, 0.5], "letra troca": [83, 0.5], trocam: [95, 0.5] };
for (const [n, [min, max]] of Object.entries(LIMITES)) test(`oferta v407: ${n}`, () => {
  const c = conta[n]; assert.ok(c.ok / 15 >= min, `leu certo ${(c.ok / 15).toFixed(1)}%`); assert.ok(c.errado / 15 <= max, `leu errado ${(c.errado / 15).toFixed(1)}%\n${c.ex}`);
});
test("oferta v407: o Android lê igual ao site", { skip: spawnSync("javac", ["-version"]).status !== 0 && "sem javac aqui" }, () => {
  const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url))), d = fs.mkdtempSync(path.join(os.tmpdir(), "oferta407-"));
  const fontes = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fontes(path.join(p, e.name)) : [path.join(p, e.name)]));
  try {
    execFileSync("javac", ["-encoding", "UTF-8", "-d", d, path.join(raiz, "android/app/src/main/java/br/com/meugastos/app/Oferta.java"), path.join(raiz, "android/testes/LeituraEmMassa.java"), ...fontes(path.join(raiz, "android/testes/mentira"))], { stdio: "ignore" });
    fs.writeFileSync(path.join(d, "e"), textos.join("\u0001"));
    execFileSync("java", ["-cp", d, "br.com.meugastos.app.LeituraEmMassa", path.join(d, "e"), path.join(d, "s")], { stdio: "ignore" });
    const java = fs.readFileSync(path.join(d, "s"), "utf8").trimEnd().split("\n");
    const js = textos.map((t) => { const r = leituraDaOferta(t.split("\n")); return r ? [r.valor, r.km, r.min, r.app].join("|") : "-"; });
    const norma = (l) => { const [v, k, m, a] = l.split("|"); return l === "-" ? l : [Number(v), Number(k), Number(m), a].join("|"); };
    assert.equal(java.length, js.length);
    assert.deepEqual(js.map((x, i) => (x === norma(java[i]) ? null : `site ${x}, Android ${java[i]}\n${textos[i]}`)).filter(Boolean).slice(0, 3), []);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("tempo que falta para a meta, no ritmo da pessoa; sem ritmo ou longe demais, nada", () => {
  assert.equal(tempoDaMeta(200, 33), "umas 6 horas");
  assert.equal(tempoDaMeta(30, 33), "cerca de 1 hora");
  assert.equal(tempoDaMeta(10, 33), "menos de 1 hora");
  for (const [f, r] of [[0, 33], [-5, 33], [200, 0], [200, null], [900, 20]]) assert.equal(tempoDaMeta(f, r), "");
});

test("app que zerou no meio da jornada: 99 e inDrive à meia-noite, Uber às 04:00", () => {
  const h = (d, hh, mm = 0) => new Date(2026, 10, d, hh, mm).getTime(), apps = ["uber", "99", "indrive"];
  assert.deepEqual(appsQueViraramODia(apps, h(14, 22), h(14, 23, 30)), []);
  assert.deepEqual(appsQueViraramODia(apps, h(14, 22), h(15, 0, 30)), ["99", "indrive"]);
  assert.deepEqual(appsQueViraramODia(apps, h(14, 22), h(15, 4, 30)), apps);
  assert.deepEqual(appsQueViraramODia(apps, h(15, 1), h(15, 5)), ["uber"]);
  assert.deepEqual(appsQueViraramODia(apps, 0, h(15, 5)), []);
});
