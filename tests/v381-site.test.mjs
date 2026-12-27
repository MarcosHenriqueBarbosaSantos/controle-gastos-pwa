// v381: site com uma frase por bloco (regra 6) e sem o vídeo do visual antigo.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const h = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
const palavras = (t) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean).length;

test("Site: o vídeo do visual antigo saiu da página", () => {
  assert.doesNotMatch(h, /meus-gastos\.(mp4|webm)|id="video"/);
  assert.deepEqual([...h.matchAll(/<source src="([^"]+)"/g)].map((m) => m[1]), ["video/meus-gastos-30s.mp4"]);
});

test("Site: os blocos de apresentação (abertura, passos, recursos) têm uma frase curta", () => {
  const lead = h.match(/<p class="lead">(.*?)<\/p>/s)[1];
  assert.ok(palavras(lead) <= 14, "abertura: " + palavras(lead) + " palavras");
  const passos = [...h.matchAll(/<span class="n">\d<\/span><h3>[^<]*<\/h3><p>(.*?)<\/p>/gs)].map((m) => palavras(m[1]));
  assert.equal(passos.length, 5);
  assert.ok(passos.every((n) => n <= 12), "passos do app: " + passos.join(","));
  const como = [...h.matchAll(/<li class="sobe[^"]*"><h3><small>[^<]*<\/small>[^<]*<\/h3><p>(.*?)<\/p>/gs)].map((m) => palavras(m[1]));
  assert.ok(como.length >= 3 && como.every((n) => n <= 14), "como começar: " + como.join(","));
});

test("Site: usa o mesmo nome do app, 'livre para gastar'", () => {
  assert.match(h, /livre para gastar/);
  assert.doesNotMatch(h, /sobra para viver/);
});
