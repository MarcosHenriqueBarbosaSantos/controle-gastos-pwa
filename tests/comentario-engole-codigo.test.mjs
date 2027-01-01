// v382: na v381 um comentário "//" no meio da linha engoliu `noMes = ..., outro = ...` e a Lista de mercado deixou de abrir.
// Esta trava procura comentários de fim de linha que parecem ter engolido declarações (", nome = ... ;" depois do "//").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("nenhum comentário de fim de linha esconde declarações (const a = 1 // x, b = 2;)", () => {
  const suspeitas = [];
  for (const arq of ["js/app.js", "js/motorista.js", "js/calc.js", "js/extras.js"]) {
    fs.readFileSync(new URL("../" + arq, import.meta.url), "utf8").split("\n").forEach((l, i) => {
      const k = l.search(/\s\/\/\s/); if (k < 0 || /https?:\/\/[^\s]*$/.test(l.slice(0, k + 3))) return;
      const dentroDeTexto = (l.slice(0, k).match(/[`"']/g) || []).length % 2 === 1; if (dentroDeTexto) return;
      if (/,\s*[A-Za-z_$][\w$]*\s*=\s*[^=].*;\s*$/.test(l.slice(k)) && /\b(const|let)\b/.test(l.slice(0, k))) suspeitas.push(`${arq}:${i + 1}`);
    });
  }
  assert.deepEqual(suspeitas, []);
});

// v421: no Android, a linha que lembrava a altura do cartão (cp.y = prefs()...) ficou depois de um "//" e o cartão voltava sempre para o topo.
test("Android: nenhum comentário de fim de linha esconde um comando (a.b = c();)", () => {
  const dir = new URL("../android/app/src/main/java/br/com/meugastos/app/", import.meta.url), suspeitas = [];
  for (const arq of fs.readdirSync(dir)) fs.readFileSync(new URL(arq, dir), "utf8").split("\n").forEach((l, i) => { const k = l.search(/\s\/\/\s/); if (k > 0 && l.slice(0, k).trim() && /\s[a-z]\w*\.\w+\s*=\s*[^=].*\);\s*$/.test(l.slice(k))) suspeitas.push(`${arq}:${i + 1}`); });
  assert.deepEqual(suspeitas, []);
});
