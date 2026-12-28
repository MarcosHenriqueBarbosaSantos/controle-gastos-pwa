// v407, primeiro uso: a busca com palavras de todo dia e erro de digitação, o e-mail digitado errado e a tela das quatro áreas.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buscaDeFuncoes, letrasDeDiferenca, emailProvavel } from "../js/extras.js";
import { htmlHub } from "../js/areas.js";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
/** As funções de verdade, lidas do app: id, título, descrição e palavras. */
const FUNCOES = [...app.matchAll(/\{ id: "(\w+)",(?=[^\n]*? t: ")[^\n]*\}/g)].map(([l, id]) => {
  const pega = (c) => new RegExp(`[ {]${c}: "((?:[^"\\\\]|\\\\.)*)"`).exec(l)?.[1] || ""; return { id, t: pega("t"), s: pega("s"), k: pega("k") };
}).filter((x) => x.k);
const primeiro = (q) => buscaDeFuncoes(q, FUNCOES)[0]?.id;

test("a busca acha o que a pessoa quer com as palavras dela", () => {
  assert.ok(FUNCOES.length > 40);
  for (const [q, id] of [["ver treino", "treino"], ["o que comi", "meudia"], ["lançar gasto", "lancar"], ["adicionar gasto", "lancar"], ["conta atrasada", "atrasadas"], ["13º", "decimo"], ["chamar amigo", "grupo"],
    ["convidar", "grupo"], ["mudar tema", "ajAparencia"], ["modo escuro", "ajAparencia"], ["letra grande", "ajAparencia"], ["apagar conta", "ajExcluirConta"], ["excluir minha conta", "ajExcluirConta"], ["trocar senha", "ajSenhaNova"],
    ["instalar o app", "btnInstall"], ["sair", "btnSair"], ["lembrete", "ajAvisos"], ["cartao", "c"], ["beber água", "meudia"], ["quanto posso gastar", "irFin"]]) assert.equal(primeiro(q), id, q);
});
test("a busca entende erro de digitação, sem inventar resultado", () => {
  for (const [q, id] of [["treno", "treino"], ["contas atrazadas", "atrasadas"], ["décimo terseiro", "decimo"], ["cartõa", "c"], ["supermecado", "mercado"], ["feriaz", "ferias"]]) assert.equal(primeiro(q), id, q);
  for (const q of ["xyzw", "qqqq", "", "  "]) assert.deepEqual(buscaDeFuncoes(q, FUNCOES), [], q);
  assert.equal(letrasDeDiferenca("gmial", "gmail"), 1); assert.equal(letrasDeDiferenca("abc", "abc"), 0); assert.ok(letrasDeDiferenca("a", "abcdef") > 2);
});
test("e-mail com o final errado ganha a sugestão; final certo ou de empresa, não", () => {
  for (const e of ["joao@gmial.con", "joao@gmail.com.br", "joao@gmail.co", "joao@gamil.com"]) assert.equal(emailProvavel(e), "joao@gmail.com", e);
  assert.equal(emailProvavel("ana@hotmial.com"), "ana@hotmail.com"); assert.equal(emailProvavel("ana@yahoo.com.b"), "ana@yahoo.com.br");
  for (const e of ["joao@gmail.com", "a@hotmail.com.br", "a@ymail.com", "a@mail.com", "ana@empresa.com.br", "a@usp.br", "semarroba", ""]) assert.equal(emailProvavel(e), "", e);
});
test("quatro áreas: quem acabou de chegar lê o que fazer; o Instalar só aparece quando dá", () => {
  const novo = htmlHub({ oi: "Bom dia", nome: "", vivo: {}, instalar: true }), usa = htmlHub({ oi: "Bom dia", nome: "", vivo: { fin: ["R$ 10,00", "dá para gastar hoje"] } });
  assert.ok(novo.includes("Toque em uma parte para começar.") && novo.includes('data-ar="instalar"')); assert.ok(!usa.includes("para começar") && !usa.includes('data-ar="instalar"'));
});
