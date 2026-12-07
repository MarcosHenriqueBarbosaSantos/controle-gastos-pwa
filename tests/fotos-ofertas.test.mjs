import test from "node:test";
import assert from "node:assert/strict";
import { horariosComFoto, enderecoDaFoto, htmlDaFoto, guardaFotosDasOfertas, linkDaFoto, CHAVE_FOTOS, MAX_FOTOS } from "../js/fotos-ofertas.js";

const armazem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test("só as ofertas com fo:1 entram, sem repetir e em ordem", () => {
  assert.deepEqual(horariosComFoto([300], [{ t: 200, fo: 1 }, { t: 100 }, { t: 300, fo: 1 }, { t: "400", fo: "1" }, null, { t: -5, fo: 1 }, { t: "x", fo: 1 }]), [200, 300, 400]);
});

test("fica com as 60 mais novas, como o Android", () => {
  const chegadas = Array.from({ length: 70 }, (_, i) => ({ t: 1000 + i, fo: 1 }));
  const r = horariosComFoto([], chegadas);
  assert.equal(r.length, MAX_FOTOS);
  assert.equal(r[0], 1010);
  assert.equal(r.at(-1), 1069);
});

test("endereço da foto só aceita número", () => {
  assert.equal(enderecoDaFoto(1733500000000), "intent://foto?t=1733500000000#Intent;scheme=meusgastos;package=br.com.meugastos.app;end");
  assert.equal(enderecoDaFoto("../x"), "");
  assert.equal(enderecoDaFoto(0), "");
});

test("o link só aparece para a oferta que tem foto neste aparelho", () => {
  assert.match(htmlDaFoto(5, [5]), /Ver a foto da oferta/);
  assert.equal(htmlDaFoto(6, [5]), "");
});

test("guarda no aparelho e o histórico mostra o link", () => {
  const a = armazem();
  guardaFotosDasOfertas([{ t: 10, fo: 1 }, { t: 11 }], a);
  assert.equal(a.getItem(CHAVE_FOTOS), "[10]");
  assert.match(linkDaFoto(10, a), /intent:\/\/foto\?t=10#/);
  assert.equal(linkDaFoto(11, a), "");
  guardaFotosDasOfertas([{ t: 12, fo: 1 }], a);
  assert.equal(a.getItem(CHAVE_FOTOS), "[10,12]");
});

test("sem armazenamento ou com lixo guardado, não quebra", () => {
  assert.equal(linkDaFoto(10, undefined), "");
  const a = armazem(); a.setItem(CHAVE_FOTOS, "{quebrado");
  assert.equal(linkDaFoto(10, a), "");
  guardaFotosDasOfertas([{ t: 10, fo: 1 }], a);
  assert.equal(a.getItem(CHAVE_FOTOS), "[10]");
});
