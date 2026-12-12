// Rodada de enxugar (v347): cada coisa em um lugar só, sem perder nenhuma função.
// As telas reais são testadas em scripts/telas.mjs; aqui a gente confere no código que nada ficou sem caminho.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const app = ler("js/app.js"), html = ler("index.html"), css = ler("css/style.css");

test("Barra de cima: três botões à vista (Buscar, Baixar, Ajustes) e os outros só por dentro", () => {
  const topo = html.slice(html.indexOf('<div class="actions">'), html.indexOf("</div>", html.indexOf('<div class="actions">')));
  for (const id of ["btnBuscar", "btnBaixar", "btnAjustes"]) assert.ok(topo.includes(`id="${id}"`), `faltou ${id}`);
  // Os que saíram continuam no HTML (o app os usa por dentro) e são escondidos no CSS.
  for (const id of ["btnInstall", "btnExport", "btnFerramentas", "btnLimites", "btnAjuda", "btnSugerir", "btnSair"]) {
    assert.ok(topo.includes(`id="${id}"`), `${id} sumiu do HTML: o app clica nele por dentro`);
  }
  for (const id of ["btnInstall", "btnExport", "btnFerramentas", "btnLimites", "btnAjuda", "btnSugerir"]) assert.ok(css.includes(`#${id}`), `${id} não é escondido no CSS`);
});

test("Tudo que saiu da barra de cima tem outro caminho (Baixar e Ajustes)", () => {
  assert.match(app, /\$\("btnBaixar"\)\.onclick/);
  assert.match(app, /Relatório do mês/);
  assert.match(app, /baixarRelatorio/);
  // O Ajustes do tablet leva a Ferramentas, Planejar, Ajuda, Sugerir e Sair.
  for (const id of ["btnFerramentas", "btnLimites", "btnAjuda", "btnSugerir", "btnSair"]) assert.ok(new RegExp(`\\["${id}"`).test(app), `o Ajustes do tablet perdeu ${id}`);
});

test("Início: sem o botão grande Lançar gasto (o botão do meio da barra faz isso); Recebi, Escanear e Falar estão no Lançar e no Mais", () => {
  assert.ok(!/class="acoes-ini/.test(app), "o botão Lançar gasto voltou ao Início");
  assert.ok(!/<span>Lançar gasto<\/span>/.test(app));
  assert.match(html, /data-nav="mais" class="mais">[\s\S]*?Lançar<\/button>/, "a barra de baixo perdeu o botão Lançar");
  // O Lançar tem Câmera, Falar e o tipo Entrada.
  assert.ok(html.includes('id="btnLer"') && html.includes('id="btnVoz"') && html.includes('data-t="Receita"'));
  // O Escanear e importar (que só abria pelo Início) agora está nas ferramentas do Mais e na busca.
  assert.match(app, /id: "escanear"[^}]*t: "Escanear e importar"/);
  assert.match(app, /escanear: escanearEImportar/);
  assert.match(app, /ids: \["analise", "conferir", "escanear", "msg"\]/);
});

test("Meta: o ícone leva à tela Minhas metas e não sobrou outra tela de meta", () => {
  assert.match(app, /function irParaMetas\(\)/);
  assert.match(app, /a === "meta-dia"\) return irParaMetas\(\)/);
  assert.ok(!/function metaDiaTela/.test(app), "sobrou a segunda tela de meta (a meta se edita em Minhas metas)");
  assert.ok(!/>Ajustar a meta</.test(app), "sobrou o texto Ajustar a meta (agora é só o ícone)");
  assert.match(app, /data-ir-metas/);
  assert.match(app, /function paneMetas\(host\)/, "Minhas metas perdeu a tela");
  for (const id of ["mmDia", "mmHora", "mmKm", "mmSem", "mmMes", "mmAno", "mmDias", "mmHoras"]) assert.ok(app.includes(`"${id}"`), `Minhas metas perdeu o campo ${id}`);
  assert.ok(!/function metasEditarTela/.test(app), "sobrou a janelinha antiga de editar metas");
  assert.ok(!app.includes("Dias e horas de trabalho"), "sobrou a tela separada de dias e horas");
});

test("Km do painel: o campo mora só em Carro (o Hoje não repete o atalho)", () => {
  assert.ok(!/htmlAntesDeSair/.test(app) && !/antes-sair/.test(app));
  assert.ok(!/tileC\('data-mot-aba-ir="carro"'/.test(app), "o atalho Km do painel voltou ao Hoje");
  assert.ok(app.includes('id="mabOdo"'), "a aba Carro perdeu o botão do km do painel");
  assert.ok(!/Km atual do painel/.test(app));
  assert.match(app, /data-odo-velho[\s\S]{0,120}motAba = "carro"/);
});

test("Calendário: o motorista e quem não é motorista têm no Mais (as contas saíram da Jornada)", () => {
  assert.match(app, /linha\("cal", "agenda", "Calendário de vencimentos"/);
  assert.ok(!/emMot\(\) \? "" : linha\("cal"/.test(app), "o motorista ficou sem o Calendário no Mais");
  assert.ok(!app.includes('id="mabCal"'), "sobrou o ícone de calendário da antiga aba Finanças");
  assert.match(app, /k === "cal"\) calendario/, "a busca perdeu o caminho do calendário");
});

test("Fixas: uma tela só, com a lista de contas, a de entradas e um cadastro com Conta | Entrada", () => {
  assert.ok(!html.includes('id="tab-r"') && !html.includes('id="pane-r"'));
  assert.ok(html.includes('id="tab-f"') && html.includes('id="pane-f"'));
  assert.match(app, /function htmlListaFixas\(c, tipo\)/);
  assert.match(app, /htmlListaFixas\(c, "Despesa"\)[\s\S]{0,60}htmlListaFixas\(c, "Receita"\)/);
  assert.match(app, /data-fx-tipo="Receita"/);
  // Quem pedia a aba antiga (r) cai na tela nova já em Entrada.
  assert.match(app, /if \(tab === "r"\) \{ tab = "f"; fixoNovo = "Receita"; \}/);
  assert.match(app, /if \(S\.tab === "r"\) \{ S\.tab = "f"; fixoNovo = "Receita"; \}/);
  assert.match(app, /function abrirFixas\(tipo = "Despesa"\)/);
  assert.ok(!/paneF\(c, "(Despesa|Receita)"\)/.test(app));
});

test("Mais, Hoje e Planejar: sem frase de apoio (ícone e número)", () => {
  // As frases saíram das telas (algumas continuam em buscas e em explicações, que são outro lugar).
  const renderMais = app.slice(app.indexOf("function renderMais"), app.indexOf("function resumoDoCasal"));
  for (const f of ["O que vence e o que entra em cada dia", "Cadastre o cartão e a fatura se monta sozinha", "Aluguel, internet, salário e o que se repete todo mês", "Limites, metas e caixinhas"]) assert.ok(!renderMais.includes(f), `o Mais ainda tem: ${f}`);
  assert.ok(renderMais.includes("venceLogo") && renderMais.includes("nCaixinhas") && renderMais.includes("nRevisar"), "o Mais perdeu os números");
  for (const f of ["Dizer o máximo que você quer gastar faz o app avisar antes de estourar", "Dinheiro separado para um objetivo", "Se foi uma compra grande de uma vez", "para o dinheiro durar até o dia"]) assert.ok(!app.includes(f), `sobrou a frase: ${f}`);
});
