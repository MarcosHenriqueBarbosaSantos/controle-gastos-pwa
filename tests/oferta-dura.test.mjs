// Prova dura da leitura de ofertas: as ofertas reais, estragadas de muitos jeitos (como a foto da tela estraga), lidas pelo site e pelo Android.
// Vale: ler certo quase sempre, quase nunca mostrar número errado, e os dois lados darem a mesma resposta.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { leituraDaOferta } from "../js/oferta.js";

const src=fs.readFileSync(new URL("./oferta-reais.test.mjs", import.meta.url),"utf8"); const casos=[];
for(const m of src.matchAll(/`([^`]*?(?:\n)[^`]*?)`/g)){const t=m[1].trim();if(/R\$/.test(t)&&/km/.test(t)){const o=leituraDaOferta(t.split("\n"));if(o)casos.push([t,o])}}
// inDrive e lista, montados a partir do formato conhecido
for(const t of ["inDrive\nR$ 20\n★ 4,9 (120)\n5 min (2 km)\nRua A, 10\n15 min (6 km)\nRua B, 20\nAceitar por R$ 20\nR$ 22\nR$ 24","99Pop\nR$23,64\nR$1,97/km\n4,90 · 120 corridas\n6 min (1,8 km)\nRua A, 10\n24 min (10,2 km)\nRua B, 20\nAceitar"])casos.push([t,leituraDaOferta(t.split("\n"))]);
let sem=7;const rnd=()=>(sem=(sem*1103515245+12345)&0x7fffffff)/0x7fffffff,esc=(l)=>l[Math.floor(rnd()*l.length)];
const troca1=(re,f)=>(t)=>{const ms=[...t.matchAll(re)];if(!ms.length)return null;const m=esc(ms);return t.slice(0,m.index)+f(m[0])+t.slice(m.index+m[0].length)};
const todas=(re,f)=>(t)=>{const n=t.replace(re,f);return n===t?null:n};
const M={
 "nada":(t)=>t,
 "espaço no preço (R$ 75, 36)":troca1(/R\$\s?\d+,\d{2}/g,x=>x.replace(",",", ")),
 "espaço antes da vírgula":troca1(/R\$\s?\d+,\d{2}/g,x=>x.replace(","," ,")),
 "ponto no preço (R$ 75.36)":todas(/R\$(\s?\d+),(\d{2})/g,"R$$$1.$2"),
 "R $ separado":todas(/R\$/g,"R $"), "RS":todas(/R\$/g,"RS"), "r$ minúsculo":todas(/R\$/g,"r$"), "R§":todas(/R\$/g,"R§"), "só $":todas(/R\$/g,"$"),
 "O no lugar de 0":troca1(/\d*0\d*/g,x=>x.replace("0","O")), "l no lugar de 1":troca1(/\d*1\d*/g,x=>x.replace("1","l")), "S no lugar de 5":troca1(/\d*5\d*/g,x=>x.replace("5","S")), "B no lugar de 8":troca1(/\d*8\d*/g,x=>x.replace("8","B")),
 "k m":todas(/km/g,"k m"), "krn":todas(/km/g,"krn"), "Km":todas(/km/g,"KM"), "kn":troca1(/km/g,()=>"kn"), "rnin":todas(/min/g,"rnin"), "mín":todas(/\bmin\b/g,"mín"), "mln":todas(/min/g,"mln"),
 "sem parênteses":todas(/[()]/g,""), "colchete":todas(/\(/g,"["), "bola vira ponto":todas(/•/g,"."), "bola some":todas(/ • /g," "), "bola vira +":todas(/•/g,"+"),
 "ponto do km some":troca1(/\d+[.,]\d km/g,x=>x.replace(/[.,]/,"")), "espaço no km (6. 1 km)":troca1(/\d+[.,]\d km/g,x=>x.replace(/([.,])/,"$1 ")),
 "um algarismo trocado":troca1(/\d/g,x=>String((+x+1+Math.floor(rnd()*8))%10)), "um algarismo some":troca1(/\d/g,()=>""),
 "uma linha some":(t)=>{const l=t.split("\n");l.splice(Math.floor(rnd()*l.length),1);return l.join("\n")}, "duas linhas trocam":(t)=>{const l=t.split("\n"),i=Math.floor(rnd()*(l.length-1));[l[i],l[i+1]]=[l[i+1],l[i]];return l.join("\n")},
 "tudo em uma linha":(t)=>t.replace(/\n/g," "), "espaço duplo e nbsp":todas(/ /g,"\u00a0 "), "maiúsculas":(t)=>t.toUpperCase(),
 "nosso cartão por cima":(t)=>"UBER · Ótima R$ 35,05\n/hora\n"+t, "ganhos do dia em cima":(t)=>"R$ 254,30\nHoje\n"+t, "relógio e bateria":(t)=>"15:25 87%\n"+t, "waze em cima":(t)=>"12 min\n4,3 km\n18:42\n"+t,
};

const textos = [], info = [];
for (const [nome, f] of Object.entries(M)) for (const [t, o] of casos) for (let k = 0; k < (/troca|some|lugar|kn|espaço/.test(nome) ? 12 : 1); k++) { const x = f(t); if (x != null) { textos.push(x); info.push([nome, o]); } }
const lidas = textos.map((t) => leituraDaOferta(t.split("\n"), [], ""));
const conta = {};
lidas.forEach((r, i) => {
  const [n, o] = info[i], c = (conta[n] ??= { ok: 0, nao: 0, errado: 0 });
  if (!r) c.nao++; else if (r.valor === o.valor && Math.abs(r.km - o.km) <= Math.max(0.3, o.km * 0.03) && Math.abs(r.min - o.min) <= 1) c.ok++; else c.errado++;
});
const parte = (n, k) => conta[n][k] / (conta[n].ok + conta[n].nao + conta[n].errado);

test("prova dura: há ofertas e textos de sobra", () => { assert.ok(casos.length >= 10); assert.ok(textos.length > 1000); });
test("prova dura: erro comum da foto não atrapalha a leitura", () => {
  // sem conserto possível só com o texto: algarismo trocado ou perdido, linha que não veio e a tela inteira numa linha só
  const dificeis = /algarismo|linha some|uma linha$|só \$/;
  for (const n of Object.keys(conta)) if (!dificeis.test(n)) { assert.ok(parte(n, "ok") >= 0.9, `${n}: ${JSON.stringify(conta[n])}`); assert.ok(parte(n, "errado") <= 0.05, `${n}: ${JSON.stringify(conta[n])}`); }
});
test("prova dura: sem saída, melhor não mostrar", () => { assert.equal(conta["tudo em uma linha"].errado, 0); assert.equal(conta["só $"].errado, 0); assert.ok(parte("uma linha some", "errado") <= 0.12, JSON.stringify(conta["uma linha some"])); });
const semJava = spawnSync("javac", ["-version"]).status !== 0;
test("prova dura: o Android lê igual ao site", { skip: semJava && "sem javac aqui" }, () => {
  const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url))), d = fs.mkdtempSync(path.join(os.tmpdir(), "oferta-"));
  const fontes = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fontes(path.join(p, e.name)) : [path.join(p, e.name)]));
  try {
    execFileSync("javac", ["-encoding", "UTF-8", "-d", d, path.join(raiz, "android/app/src/main/java/br/com/meugastos/app/Oferta.java"), path.join(raiz, "android/testes/LeituraEmMassa.java"), ...fontes(path.join(raiz, "android/testes/mentira"))], { stdio: "ignore" });
    fs.writeFileSync(path.join(d, "e"), textos.join("\u0001"));
    execFileSync("java", ["-cp", d, "br.com.meugastos.app.LeituraEmMassa", path.join(d, "e"), path.join(d, "s")], { stdio: "ignore" });
    const java = fs.readFileSync(path.join(d, "s"), "utf8").trimEnd().split("\n");
    const igual = (r, j) => { if (!r || j === "-") return !r && j === "-"; const [v, k, m, a] = j.split("|"); return Number(v) === r.valor && Number(k) === r.km && Number(m) === r.min && a === r.app; };
    const dif = textos.map((t, i) => (igual(lidas[i], java[i]) ? null : `${info[i][0]}: site ${lidas[i] ? [lidas[i].valor, lidas[i].km, lidas[i].min, lidas[i].app] : "-"}, Android ${java[i]}`)).filter(Boolean);
    assert.deepEqual(dif.slice(0, 5), []);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
