// Jornada de 5 abas para 3 (Hoje, Ganhos, Carro): cada pedaço que saiu tem destino, e nenhuma função se perdeu.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8") + fs.readFileSync(new URL("../css/tech.css", import.meta.url), "utf8");

test("A Jornada tem só três abas: Hoje, Ganhos e Carro (as chaves antigas caem no Hoje)", () => {
  assert.match(app, /const ABAS_MOT = \[\["agora", "Hoje"\], \["resumo", "Ganhos"\], \["carro", "Carro"\]\];/);
  assert.ok(!/mot-abas cinco/.test(app) && !/\.mot-abas\.cinco/.test(css), "sobrou a classe das cinco abas");
  assert.match(app, /if \(!ABAS_MOT\.some\(\(\[k\]\) => k === motAba\)\) motAba = "agora"/, "chave de aba antiga (mapa, contas, gastos) precisa cair no Hoje");
  assert.ok(!/function paneAbaMot/.test(app), "sobrou o desenho da antiga aba Finanças");
  assert.ok(!/motAba = "mapa"/.test(app) && !/motAba = "contas"/.test(app), "algo ainda manda para a aba Mapa ou Finanças");
});

test("Hoje: Lançar o dia, Recibo e Mapa (parado); Abastecer, Pedágio, Mapa e Mais (rodando); Comunidade e Tela do carro dentro do Mais", () => {
  assert.match(app, /tileC\('data-mot-sub="mapa"', "mapa", "Mapa"\)/);
  assert.match(app, /tile\('data-mot-sub="mapa"', "mapa", "Mapa"\)/);
  assert.ok(!/tile\('id="motComunidade"'/.test(app), "a Comunidade voltou a ser quadradinho da jornada rodando");
  assert.match(app, /caixa\('id="motComunidade"'[^)]*\)/, "a Comunidade precisa estar no Mais da jornada rodando");
  assert.match(app, /caixa\('id="motTelaCarro"'[^)]*\)/, "a Tela do carro precisa estar no Mais da jornada rodando");
  assert.ok(!/class="tc-abre"/.test(app), "sobrou o botão grande Tela do carro");
});

test("Ganhos: a lista de linhas curtas leva a cada tela que saiu das outras abas", () => {
  const lista = app.slice(app.indexOf('const extrasGanhos = htmlGrupoMot("Detalhes"'), app.indexOf('const extrasGanhos = htmlGrupoMot("Detalhes"') + 900);
  for (const t of ['data-mot-sub="mapa"', "data-hist-ofertas", '"Resumo do ano (IR)"', 'data-mot-sub="metaconta"', "htmlNivelMot()"]) assert.ok(lista.includes(t), `a lista de Ganhos perdeu ${t}`);
  assert.match(app, /data-mot-sub="jornadas"', "Corrigir um ganho"/, "corrigir um ganho mora logo abaixo da semana");
  assert.match(app, /"Conquistas e nível"/);
  assert.match(app, /if \(motSub === "metaconta"\) return paneMetaConta\(host\)/);
  assert.match(app, /<details class="jn-mais jn-periodo"><summary>Hoje, semana e mês/, "o seletor Hoje/Semana/Mês mora em Ganhos");
});

test("Carro: ganhou Reserva do carro e Meu trabalho; o Leitor de corridas mora só no Hoje; um custo por km só", () => {
  const carro = app.slice(app.indexOf("function paneCarro(host)"), app.indexOf("function ligaAbasMot"));
  for (const t of ['id="mabReserva"', 'data-mot-sub="perfil"', 'id="mabCusto"', 'id="mabVeic"', 'id="mabOdo"', 'id="mabFicha"']) assert.ok(carro.includes(t), `o Carro perdeu ${t}`);
  assert.ok(!carro.includes("htmlLinhaLeitor"), "o Leitor de corridas voltou para a aba Carro");
  assert.equal((carro.match(/id="mabCusto"/g) || []).length, 1, "o custo por km aparece duas vezes");
});

test("Como a meta é feita: o custo por dia de trabalho e a conta da meta vivem juntos numa tela só", () => {
  const f = app.slice(app.indexOf("function paneMetaConta(host)"), app.indexOf("function paneMetaConta(host)") + 1500);
  assert.ok(f.includes("custoPorDiaDeTrabalho") && f.includes("htmlMetaExplicada(d, true)") && f.includes("motExMeta") && f.includes("motEntKm"));
});

test("Contas e Comunidade: fora da Jornada, mas à mão (Início, Mais, bolinha de atraso no Mais)", () => {
  assert.match(app, /maisBar\.dataset\.alerta = nAtraso \? "1" : "0"/);
  assert.ok(css.includes('.bnav [data-nav="menu"][data-alerta="1"]::after'), "faltou o estilo da bolinha no Mais");
  assert.match(app, /f\("f", "Contas fixas", "fixo"/, "o Mais perdeu Contas");
  assert.match(app, /f\("cal", "Calendário", "agenda"/);
  assert.equal((app.match(/data-fn="comunidade"/g) || []).length, 1, "o Início do motorista precisa de um cartão Comunidade");
});
