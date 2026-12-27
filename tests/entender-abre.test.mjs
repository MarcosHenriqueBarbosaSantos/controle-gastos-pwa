import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const js = readdirSync(new URL("../js/", import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => readFileSync(new URL(`../js/${f}`, import.meta.url), "utf8")).join("\n");
test("todo Entender e mudar tem quem responda, e as linhas que explicam usam a marca certa", () => {
  const temas = new Set([...js.matchAll(/\bensina\("([\w-]+)"/g)].map((m) => m[1]));
  const usados = new Set([...js.matchAll(/\b(?:sinal|linhaQueExplica)\("([\w-]+)"/g), ...js.matchAll(/data-pq="([\w-]+)"/g)].map((m) => m[1]).filter((x) => x !== "meta-dia"));
  assert.ok(temas.size > 60); assert.deepEqual([...usados].filter((x) => !temas.has(x)), []);
  assert.match(js, /function linhaQueExplica\(id, html\) \{ return `<button[^`]* data-pq="\$\{id\}"/);
});
