// v413: o site lista todas as funções por área e fala o mesmo número grande do app (hoje).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const h = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8"), b = h.slice(h.indexOf('id="tudo"'), h.indexOf("</section>", h.indexOf('id="tudo"')));
test("Site: a lista de tudo tem as quatro áreas e o grupo", () => {
  for (const n of ["Finanças", "Comida", "Treino", "Motorista", "Junto"]) assert.ok(b.includes(`<h3>${n}</h3>`), "falta " + n);
  assert.match(h, /quanto dá para gastar hoje/i);
});
test("Site: a lista não promete leitura de tela", () => assert.doesNotMatch(b, /l[eê]r? (a |sua )?tela|leitura de tela|ler prints/i));
