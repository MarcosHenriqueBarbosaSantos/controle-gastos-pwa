// Rodada de enxugar (v341): os números que apareciam diferentes em duas telas agora saem da mesma conta.
// Cada teste prova uma conta de calc.js / motorista.js / extras.js e confere no código das telas que ninguém refaz a conta por conta própria.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcMes, diaADiaDoMes, faltaPagarNoMes, podeGastarHoje, quandoOsDinheiroAcaba, ritmoDoMes, round2 } from "../js/calc.js";
import { totaisDoExtrato, naParteDoExtrato, fraseDoMercado } from "../js/extras.js";
import { linhaDasContas, TEXTO_COMUNIDADE } from "../js/motorista.js";
import { demoSeed } from "../js/store.js";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const brl = (v) => "R$ " + v.toFixed(2).replace(".", ",");
const demo = (hoje) => { let n = 0; const st = demoSeed(hoje)(() => "id" + n++); return st; };
const dias = ["2026-11-06", "2026-11-14", "2026-11-20", "2026-11-28"];

test("Dia a dia: o Extrato, o Planejar e o Início usam a mesma conta (fora do cartão)", () => {
  for (const hoje of dias) {
    const st = demo(hoje), c = calcMes(st, hoje.slice(0, 7), hoje), d = diaADiaDoMes(c, brl);
    assert.equal(d.valor, c.vari);
    // O botão "Gastos do dia a dia" do Extrato soma exatamente o mesmo valor.
    assert.equal(totaisDoExtrato(c.it).meus, d.valor, `Extrato diferente do Planejar em ${hoje}`);
    assert.equal(d.noCartao, c.comprasCartao);
  }
  const c = calcMes(demo("2026-11-14"), "2026-11", "2026-11-14");
  assert.equal(diaADiaDoMes(c).valor, 734.6);   // o número que o Planejar sempre mostrou
  assert.equal(totaisDoExtrato(c.it).meus, 734.6);   // antes o Extrato dizia 1.014,30 (com a compra no cartão)
  assert.ok(c.comprasCartao > 0);
});

test("Compra no cartão não é dia a dia, nem no Extrato", () => {
  const x = { tipo: "Despesa", valor: 10, forma: "Cartão de crédito" }, y = { tipo: "Despesa", valor: 7, forma: "Pix" };
  assert.equal(naParteDoExtrato(x, "meus"), false);
  assert.equal(naParteDoExtrato(y, "meus"), true);
  assert.equal(naParteDoExtrato(x, ""), true, "Juntar tudo continua mostrando tudo");
});

test("A frase curta do dia a dia é igual nas telas e só fala do cartão quando há compra nele", () => {
  const c = calcMes(demo("2026-11-14"), "2026-11", "2026-11-14");
  assert.match(diaADiaDoMes(c, brl).nota, /^Fora do cartão\. No cartão \(R\$ 279,70\): vai para a fatura\.$/);
  assert.equal(diaADiaDoMes({ ...c, comprasCartao: 0 }, brl).nota, "Fora do cartão.");
  // Extrato e o resumo do mês montam a frase pela mesma função (o Planejar deixou de repetir a frase na v351).
  assert.ok((app.match(/diaADiaDoMes\(c, brl\)/g) || []).length >= 2);
  assert.ok(!/não descontam agora|não entram agora/.test(app), "sobrou a frase antiga do Planejar");
});

test("Saíram nunca é menor que uma das suas partes (dia a dia, contas já pagas)", () => {
  for (let d = 2; d <= 28; d++) {
    const hoje = `2026-11-${String(d).padStart(2, "0")}`, c = calcMes(demo(hoje), "2026-11", hoje);
    const saiu = round2(c.custo - faltaPagarNoMes(c));
    assert.ok(saiu >= diaADiaDoMes(c).valor - 0.005, `Saíram ${saiu} < dia a dia ${c.vari} em ${hoje}`);
    assert.ok(saiu >= -0.005);
  }
});

test("O dinheiro acaba num dia e cabe um valor por dia: as duas contas partem do mesmo dinheiro", () => {
  const hoje = "2026-11-14", st = demo(hoje), r = ritmoDoMes(st, hoje);
  assert.equal(r.cabePorDia, podeGastarHoje(calcMes(st, "2026-11", hoje), 0).fatia);
  assert.equal(r.mediaDia, quandoOsDinheiroAcaba(st, hoje).mediaDia);
  // v365: o dia a dia do dinheiro anda no mesmo ritmo da previsão do mês. Nesta demonstração devem sobrar R$ 230, então o dinheiro NÃO acaba antes do fim
  // (antes dizia "acaba dia 27" e "devem sobrar R$ 230" no mesmo dia).
  assert.equal(r.diaZero, null);
  assert.equal(r.acabaAntes, false);
  assert.ok(r.mediaDia <= r.cabePorDia, "o ritmo que a previsão usa cabe no que sobra");
  // E o "cabe por dia" divide a sobra de hoje (saldo em caixa menos o que ainda vence) pelos dias que faltam.
  const c = calcMes(st, "2026-11", hoje), caixaHoje = quandoOsDinheiroAcaba(st, hoje).saldoHoje;
  assert.ok(Math.abs(caixaHoje - c.saldo - faltaPagarNoMes(c)) < 0.01, "o saldo de hoje menos o que ainda vence é a sobra que o 'cabe por dia' divide");
  assert.ok(Math.abs(r.cabePorDia * r.diasQueFaltam - c.saldo) <= r.diasQueFaltam * 0.01 + 0.01);
});

test("O texto do dinheiro que acaba fala do ritmo de agora, e o 'cabem hoje' fala até que dia dura", () => {
  assert.match(app, /No ritmo de agora, o dinheiro acaba/);
  assert.ok(!/repartindo o mês em/.test(app));
  // Rodada v351: o Início mostra só o valor do "Ainda cabem hoje" (sem a linha "até o dia 30 · 17 dias"); o Planejar também tirou o "Cabe por dia" (o número é o mesmo do Início).
  assert.ok(!/até o dia \$\{dim\(mKey\(hj\)\)\} · \$\{pg\.restam\}/.test(app));
  assert.ok(!/até o dia \$\{dim\(S\.mes\)\} · \$\{s\.restam\}/.test(app));
});

test("Início do motorista: o atraso não traz um terceiro valor de 'falta'", () => {
  const atraso = { itens: [{ titulo: "Aluguel" }, { titulo: "Luz" }], total: 1347.8 };
  assert.equal(linhaDasContas({ atraso, brl }).valor, "R$ 1347,80", "nas outras telas o valor continua");
  const l = linhaDasContas({ atraso, brl, valorDoAtraso: false });
  assert.equal(l.valor, "");
  assert.equal(l.titulo, "2 contas atrasadas");
  assert.ok(!/linhaContasMot\(!dMot\)/.test(app), "v376: o Início do motorista não traz mais a lista de contas da casa");
  assert.match(app, /`Faltam \$\{brl\(meta\.falta\)\} para cobrir \$\{mesNome\}`/);   // uma linha só (v351)
  assert.ok(!/Recomendada pelas contas: falta ganhar/.test(app));
});

test("Mercado: mês sem compra não mostra R$ 0,00 ao lado da média", () => {
  assert.equal(fraseDoMercado({ nome: "Mercado", noMes: 0, media: 86, n: 4 }, brl), "Nenhuma compra de Mercado neste mês · compra média <b>R$ 86,00</b> (últimos 4 meses)");
  assert.equal(fraseDoMercado({ nome: "Mercado", noMes: 134.8, media: 86, n: 4 }, brl), "Mercado neste mês: <b>R$ 134,80</b> · compra média <b>R$ 86,00</b> (últimos 4 meses)");
  assert.equal(fraseDoMercado({ nome: "Mercado", noMes: 0, media: 0, n: 0 }, brl), "");
  assert.ok(!/neste mês: <b>\$\{brl\(noMes\)\}<\/b> · compra média/.test(app));
});

test("Comunidade e Desafios: um texto só; um cartão compacto no Início do motorista (um toque abre as duas abas) e também no Mais e na jornada rodando", () => {
  assert.equal(TEXTO_COMUNIDADE, "Converse com motoristas e dispute desafios com amigos");
  assert.ok(!/Compare com os seus amigos|Compare os seus ganhos com os amigos/.test(app), "sobrou um dos dois textos antigos");
  assert.ok(!/class="com-par"/.test(app), "sobrou o par de cartões Comunidade e Desafios");
  assert.equal((app.match(/data-fn="comunidade"/g) || []).length, 1, "o Início do motorista precisa de UM cartão Comunidade (nem zero, nem dois)");
  assert.match(app, /return dMot \? `<button type="button" class="ci-contas ci-com/, "o cartão Comunidade só aparece para o motorista");
  assert.match(app, /titulo: "Seu dia a dia", ids: \["motorista", "mercado", "receitas", "meudia", "treino", "vitorias", "salas"\]/, "a Comunidade precisa estar na lista do Mais");
  assert.match(app, /motComunidade/, "a Comunidade precisa continuar na jornada rodando");
});

test("Lançar: 'Tirar' no lugar de 'Retirar', sem mudar o que é gravado", () => {
  assert.match(app, /c === "Retirar" \? "Tirar"/);
  assert.match(app, /const MOVS = \["Guardar", "Retirar", "Já tinha guardado"\]/, "o valor gravado continua Retirar");
  assert.ok(!/opts\(MOVS/.test(app));
});

test("Caixinha no Início: uma linha com nome, guardado e porcentagem", () => {
  const i = app.indexOf("function renderMetaIni"), f = app.slice(i, app.indexOf("\n}\n", i));
  assert.match(f, /meta-linha/);
  assert.ok(!/Faltam <b>|Ver todas as caixinhas \$\{ico/.test(f), "o quadro grande voltou");
});
