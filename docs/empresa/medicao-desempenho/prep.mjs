import { chromium } from "/home/claude/controle-gastos-pwa/node_modules/playwright-core/index.mjs";
import fs from "fs";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.route(/^https?:\/\/(?!localhost)/, r => r.fulfill({ status: 200, body: "" }));
await p.goto("http://localhost:5180/#motorista"); await p.waitForTimeout(4000);
const ls = await p.evaluate(() => { const o = {}; for (let i=0;i<localStorage.length;i++){const k=localStorage.key(i); o[k]=localStorage.getItem(k);} return o; });
const small = JSON.parse(ls["cg-demo-mot-v2"]);
// 3 anos: ~2.100 lançamentos, 400 turnos (o máximo guardado)
const big = structuredClone(small); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cats = ["Mercado","Transporte","Alimentação","Saúde","Lazer","Casa","Combustível","Carro"]; const L = [];
for (let m = 0; m < 36; m++) { const d0 = new Date(2026, 11 - m, 1); const mm = `${d0.getFullYear()}-${String(d0.getMonth()+1).padStart(2,"0")}`;
  for (let i = 0; i < 28; i++) L.push({ id: crypto.randomUUID(), data: `${mm}-${String(1+Math.floor(rnd()*27)).padStart(2,"0")}`, descricao: "Gasto " + i, tipo: "Despesa", categoria: cats[i%8], forma: i%3?"Pix":"Débito", valor: Math.round(rnd()*20000)/100, import_key: null, cartao_id: null, parcelas: 1 });
  for (let i = 0; i < 26; i++) L.push({ id: crypto.randomUUID(), data: `${mm}-${String(1+i).padStart(2,"0")}`, descricao: "Ganhos: Uber e 99", tipo: "Receita", categoria: "Renda extra", forma: "", valor: Math.round(150+rnd()*300), import_key: null, cartao_id: null, parcelas: 1 }); }
big.lancamentos = L; const t0 = small.prefs.motorista.turnos[0], T = [];
for (let i = 0; i < 400; i++) { const dia = new Date(2026, 11, 18 - i - Math.floor(i/6)); dia.setHours(8,0,0,0); const ini = dia.getTime(); T.push({ ...t0, id: crypto.randomUUID(), ini, fim: ini + 9*3600e3, rid: null, cids: [] }); }
big.prefs.motorista.turnos = T;
fs.writeFileSync("/tmp/perf/ls.json", JSON.stringify(ls)); fs.writeFileSync("/tmp/perf/small.json", JSON.stringify(small)); fs.writeFileSync("/tmp/perf/big.json", JSON.stringify(big));
console.log(L.length, T.length, JSON.stringify(small).length, JSON.stringify(big).length);
await b.close();
