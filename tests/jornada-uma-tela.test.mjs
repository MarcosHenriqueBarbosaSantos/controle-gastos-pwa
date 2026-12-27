// Jornada em uma tela: o botão em formato livre e os quatro números que importam, com o resto a um toque.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), css = fs.readFileSync(new URL("../css/tech.css", import.meta.url), "utf8");

test("Jornada parada: botão Iniciar em formato livre e quatro números à vista (feito hoje, por hora, por km, meta)", () => {
  assert.match(app, /class="jn-circulo jn-inicia"[^>]*id="motIniciar"/);
  assert.match(app, /function htmlEssenciaisParada\(d\)/);
  for (const rot of ["Feito hoje", "${POR_HORA_BRUTO}", "Por km"]) assert.ok(app.includes(`<small>${rot}</small>`) || app.includes(`${rot}</small>`), `faltou ${rot}`);   // v363: o por hora diz que é bruto
  assert.match(app, /"Faltam para a meta de hoje"/, "v405: a meta virou o número grande"); assert.match(app, /class="jor-num ocultavel" data-ir-metas/, "o número da meta leva a Minhas metas com um toque");
  assert.match(app, /<details class="jn-mais jn-periodo"><summary>Hoje, semana e mês<\/summary>/, "o seletor Hoje/Semana/Mês mora em Ganhos");
  assert.ok(!/<details class="jn-mais"><summary>Hoje, semana e mês/.test(app), "o seletor voltou ao Hoje");
});
test("Jornada rodando: o círculo pausa e continua, o resto fica em 'Mais números' e lembra se estava aberto", () => {
  assert.match(app, /class="jn-circulo jn-roda-bt" id="motCirc"/);
  assert.match(app, /id="motParar" class="jn-encerra"/);
  assert.match(app, /<summary>Mais números desta jornada<\/summary>/);
  assert.match(app, /motMaisAberto = e\.target\.open/);
});
test("O botão usa só as cores do app e respeita quem não quer movimento", () => {
  const bloco = css.slice(css.indexOf("/* Jornada: o botão em formato livre"));
  assert.match(bloco, /var\(--series\)/);
  assert.match(bloco, /prefers-reduced-motion:reduce/);
  assert.ok(!/#[0-9a-f]{6}\b/i.test(bloco.replace(/#031820/gi, "")), "cor fixa fora da paleta no botão da jornada");
});
