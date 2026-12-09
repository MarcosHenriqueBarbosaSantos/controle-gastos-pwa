import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LINK_APK, versaoDoSw, temVersaoNova, avisoDeVersao, devoConferir } from "../js/atualiza.js";
import { itensDaPrevia } from "../js/previa-mais.js";

const le = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("o link do APK aponta para a versão de teste que o workflow publica", () => {
  const yml = le("../.github/workflows/android.yml"), tag = yml.match(/gh release create (\S+) MeusGastos\.apk/)[1];
  assert.equal(tag, "android-teste");
  assert.equal(LINK_APK, `https://github.com/MarcosHenriqueBarbosaSantos/controle-gastos-pwa/releases/download/${tag}/MeusGastos.apk`);
});

test("lê a versão do sw.js publicado", () => {
  assert.equal(versaoDoSw(le("../sw.js")), Number(le("../js/config.js").match(/APP_VERSAO = "(\d+)"/)[1]));
  assert.equal(versaoDoSw('const VERSAO = "meus-gastos-v412";'), 412);
  assert.equal(versaoDoSw("<html>404</html>"), null);
  assert.equal(versaoDoSw(undefined), null);
});

test("só avisa quando a publicada é maior; dado estranho nunca avisa", () => {
  assert.equal(temVersaoNova("338", 339), true);
  assert.equal(temVersaoNova("338", 338), false);
  assert.equal(temVersaoNova("339", 338), false);
  assert.equal(temVersaoNova("338", null), false);
  assert.equal(temVersaoNova("338", undefined), false);
  assert.equal(temVersaoNova("338", NaN), false);
  assert.equal(temVersaoNova("", 340), false);
});

test("com a jornada rodando fica só o pontinho, sem texto", () => {
  assert.deepEqual(avisoDeVersao({ nova: true, jornadaRodando: true }), { pontinho: true, texto: false });
  assert.deepEqual(avisoDeVersao({ nova: true, jornadaRodando: false }), { pontinho: true, texto: true });
  assert.deepEqual(avisoDeVersao({ nova: false, jornadaRodando: false }), { pontinho: false, texto: false });
  assert.deepEqual(avisoDeVersao({ nova: false, jornadaRodando: true }), { pontinho: false, texto: false });
});

test("confere a versão no máximo a cada 6 horas", () => {
  const h = 3600 * 1000, agora = 100 * h;
  assert.equal(devoConferir(0, agora), true);
  assert.equal(devoConferir(agora - 2 * h, agora), false);
  assert.equal(devoConferir(agora - 6 * h, agora), true);
  assert.equal(devoConferir(agora + h, agora), true);   // relógio voltou: confere
});

test("o sw.js deixa passar a conferência de versão (não responde com a cópia guardada)", () => {
  assert.match(le("../sw.js"), /endsWith\("\/sw\.js"\)\) return/);
});

test("prévia dos três pontinhos: 8 opções, nome curto, sem repetir", () => {
  for (const motorista of [true, false]) for (const jaInstalado of [true, false]) {
    const l = itensDaPrevia({ motorista, jaInstalado });
    assert.equal(l.length, 8);
    assert.equal(new Set(l.map((x) => x.id)).size, l.length);
    assert.equal(l.at(-1).id, "tudo");
    l.forEach((x) => { assert.ok(x.nome.length <= 11, x.nome); assert.ok(x.ico); });
  }
  assert.ok(itensDaPrevia({ motorista: true }).some((x) => x.id === "m"));
  assert.ok(!itensDaPrevia({ motorista: false }).some((x) => x.id === "m"));
  assert.ok(itensDaPrevia({ jaInstalado: false }).some((x) => x.id === "btnInstall"));
});

import { podeRecarregarSozinho } from "../js/atualiza.js";
test("recarga sozinha: no máximo uma a cada 30 minutos e nunca depois de a pessoa mexer", () => {
  const agora = 1_000_000_000_000, min = 60000;
  assert.equal(podeRecarregarSozinho({ ultimaEm: 0, agora, interagiu: false, ocupado: false }), true);
  assert.equal(podeRecarregarSozinho({ ultimaEm: agora - 2 * min, agora, interagiu: false, ocupado: false }), false);
  assert.equal(podeRecarregarSozinho({ ultimaEm: agora - 31 * min, agora, interagiu: false, ocupado: false }), true);
  assert.equal(podeRecarregarSozinho({ ultimaEm: 0, agora, interagiu: true, ocupado: false }), false);
  assert.equal(podeRecarregarSozinho({ ultimaEm: 0, agora, interagiu: false, ocupado: true }), false);
  assert.equal(podeRecarregarSozinho({ ultimaEm: agora + 5 * min, agora, interagiu: false, ocupado: false }), true);   // relógio voltou: não trava para sempre
});
