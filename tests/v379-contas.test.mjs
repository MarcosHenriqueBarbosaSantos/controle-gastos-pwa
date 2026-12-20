// v379: Contas com A pagar / Atrasadas / Pagas, conta de todo dia em uma linha e metas fora da lista de contas.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { agrupaTodoDia, contasEmAtraso, atrasoExplicado, listaDeContas, combinadosDoMes } from "../js/calc.js";
import { cenarioV379, HOJE_V379 as HOJE } from "./fixtures/cenario-v379.mjs";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("cenário dos prints: 3 contas atrasadas (R$ 1.480) e a Parcela Carro mãe vencida ontem e hoje", () => {
  const st = cenarioV379(), ex = atrasoExplicado(contasEmAtraso(st, HOJE), HOJE);
  assert.deepEqual(ex.itens.map((x) => x.titulo).sort(), ["Conta caixa", "Conta de luz", "Parcela Carro mãe"]);
  assert.equal(ex.total, 1480);
  const lista = listaDeContas(st, HOJE);
  assert.equal(lista.atrasadas.n, 3);
  assert.equal(lista.itens.filter((x) => x.titulo === "Parcela Carro mãe").length, 2, "ontem (atrasada) e hoje (vence)");
});

test("agrupaTodoDia: os dias da conta de todo dia viram uma linha (n dias, soma); o resto fica como está", () => {
  const st = cenarioV379(), dia = (d) => ({ tipo: "fixo", id: "x-carro", titulo: "Parcela Carro mãe", valor: 200, data: `2026-12-${d}`, chave: `2026-12-${d}`, mes: "2026-12", atraso: 19 - Number(d) });
  const itens = [{ tipo: "fixo", id: "x-luz", titulo: "Conta de luz", valor: 150, data: "2026-12-10", chave: "2026-12-01", mes: "2026-12", atraso: 9 }, dia("17"), dia("18")];
  const l = agrupaTodoDia(itens, st.fixos);
  assert.equal(l.length, 2);
  assert.equal(l[0].todoDia, false); assert.equal(l[0].n, 1);
  assert.equal(l[1].todoDia, true); assert.equal(l[1].n, 2); assert.equal(l[1].valor, 400); assert.equal(l[1].itens.length, 2); assert.equal(l[1].atraso, 2);
  assert.equal(l.reduce((t, x) => t + x.valor, 0), 550, "o total não muda");
  assert.deepEqual(agrupaTodoDia(undefined, st.fixos), []);
});

test("metas 'Guardar hoje' não são contas: ficam fora da lista de contas e vêm em combinadosDoMes", () => {
  const st = cenarioV379(), lista = listaDeContas(st, HOJE).itens;
  assert.ok(!lista.some((x) => /Carro novo|Feitura/.test(x.titulo)));
  const comb = combinadosDoMes(st, st.prefs.metas, HOJE);
  assert.deepEqual(comb.map((x) => [x.destino, x.valor]), [["Carro novo", 73.94], ["Feitura Julia", 30.24]]);
});

test("tela Contas: barra A pagar | Atrasadas | Pagas, Atrasadas por dentro de atrasadasTela, Guardar em parte própria", () => {
  assert.match(app, /\[\["pagar", "A pagar"[^\]]*\], \["atrasadas", "Atrasadas"[^\]]*\], \["pagas", "Pagas"/);
  assert.match(app, /exAt = atrasoExplicado\(/);                              // todas as atrasadas, de todos os meses
  assert.match(app, /ligaLinhasAtraso\(host, exAt, linhasAt\.todas/);          // as mesmas linhas e botões do aviso
  assert.match(app, /ligaLinhasAtraso\(\$\("dlgBody"\), ex, todas/);
  assert.match(app, /id="ctOrganizar">Organizar tudo/);
  assert.match(app, /<h3 class="venc-guardar">Guardar<\/h3>/);
  for (const t of ["Já paguei", "Adiar", "Dividir", "Não é mais devida", "Editar"]) assert.ok(app.includes(t), t);
  assert.match(app, /data-dv="\$\{i\}">Dividir/); assert.match(app, /equilibrioTela\(de\(b, "dv"\)\.itens\[0\]\.mes\)/);
  assert.ok(!/Combinado diário da meta/.test(app), "a meta não se descreve mais como conta");
});

test("Início: conta de todo dia não repete em Para pagar (já está em Todo dia) e o vermelho mostra um número só", () => {
  assert.match(app, /const diarias = S\.mes === mKey\(hj\)/);
  assert.match(app, /!\(falta && sb\.livre < 0\)/);
});

test("CSS: abas de 48 px, menu Mais com 44 px e a parte Guardar", () => {
  assert.match(css, /\.contas-filtro button\{[^}]*min-height:48px/);
  assert.match(css, /\.atr-menu summary\{[^}]*min-height:44px/);
  assert.match(css, /\.atr-menu-lista \.btn\{min-height:44px/);
  assert.match(css, /\.venc-guardar\{/);
});

test("Versão 379 em todos os lugares", () => {
  const ler = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
  assert.match(ler("js/config.js"), /APP_VERSAO = "379"/);
  assert.match(ler("sw.js"), /const VERSAO = "meus-gastos-v379"/);
  assert.match(ler("index.html"), /var VERSAO = "379"/);
  assert.match(ler("js/novidades.js"), /versao: "379"/);
});
