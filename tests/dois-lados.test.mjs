// Dois lados no mesmo app (Finanças e Motorista) e o perfil: as telas perguntam por um lugar só, e trocar de lado não mexe no banco.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("as telas perguntam o lado por emMot(); só três lugares olham o dado bruto", () => {
  const brutas = app.split("\n").filter((l) => l.includes("S.prefs.motorista?.usa") && !l.includes("const usouMotorista"));
  assert.ok(brutas.length <= 3, "voltou a olhar o dado bruto em " + brutas.length + " lugares");
  assert.match(app, /const emMot = \(\) => usouMotorista\(\) && modoApp !== "fin"/);
});

test("o lado escolhido fica só no aparelho, sem salvar no banco", () => {
  const f = app.slice(app.indexOf("function trocaModo"), app.indexOf("function trocaModo") + 900);
  assert.ok(f.includes('localStorage.setItem("cg-modo-app"'));
  assert.ok(!/salvaPrefs|S\.store\./.test(f), "trocar de lado não pode gravar no banco");
});

test("o botão das áreas e o perfil estão no topo do app; a chave Finanças | Motorista saiu", () => {
  assert.match(html, /id="modoAreas"/); assert.ok(!html.includes("modoTroca"));
  assert.match(html, /id="modoPerfil"/);
});

test("a foto do perfil fica só no aparelho", () => {
  const f = app.slice(app.indexOf("const chaveFotoPerfil"), app.indexOf("function renderModo"));
  assert.ok(f.includes("localStorage") && !/S\.store|prefs\.fotos/.test(f.replace(/S\.prefs\.apelido[^\n]*/g, "")), "a foto não pode ir para o servidor");
});
