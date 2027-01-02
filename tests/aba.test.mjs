// A aba lateral do Android (v371): as regras de js/aba.js, a ligação no app.js e os arquivos do lado do Android.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { jornadaViva, estadoDaChegada, urlAba, decideAuto, estadoValido, quadro, JANELA_MS, JANELA_TOQUE_MS } from "../js/aba.js";

const ler = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const INI = 1_700_000_000_000;
const ativa = { ini: INI, pausado: 0, pausaIni: null };
const pausada = { ini: INI, pausado: 60000, pausaIni: INI + 120000 };

test("sem jornada não há o que garantir; jornada pausada também precisa da aba", () => {
  assert.equal(jornadaViva(null), false); assert.equal(jornadaViva({ ini: 0 }), false);
  assert.equal(jornadaViva(ativa), true); assert.equal(jornadaViva(pausada), true);
  assert.deepEqual(decideAuto({ ativo: null, agora: INI }).pede, false);
  assert.equal(decideAuto({ ativo: ativa, agora: INI }).pede, true);
  assert.equal(decideAuto({ ativo: pausada, agora: INI }).pede, true, "pausada: o serviço precisa estar lá para a aba voltar ao continuar");
});
test("o pedido automático não se repete à toa, mas muda de pausa muda o pedido", () => {
  const d1 = decideAuto({ ativo: ativa, agora: INI });
  assert.equal(decideAuto({ ativo: ativa, agora: INI + 5000, ultimo: { chave: d1.chave, em: INI } }).pede, false, "mesmo pedido em 5 s: espera");
  assert.equal(decideAuto({ ativo: ativa, agora: INI + JANELA_MS, ultimo: { chave: d1.chave, em: INI } }).pede, true, "passou a janela: pede de novo (voltar do segundo plano)");
  assert.equal(decideAuto({ ativo: pausada, agora: INI + 5000, ultimo: { chave: d1.chave, em: INI } }).pede, true, "pausou: é outro pedido");
  assert.equal(decideAuto({ ativo: { ...ativa, ini: INI + 1 }, agora: INI + 5000, ultimo: { chave: d1.chave, em: INI } }).pede, true, "outra jornada: pede");
  assert.equal(decideAuto({ ativo: ativa, agora: INI + JANELA_TOQUE_MS, ultimo: { chave: d1.chave, em: INI }, motivo: "toque" }).pede, true, "o toque espera menos");
  assert.equal(decideAuto({ ativo: ativa, agora: INI - 1000, ultimo: { chave: d1.chave, em: INI } }).pede, true, "relógio que voltou para trás não trava");
});
test("quem desligou a aba nesta jornada não a vê ligar sozinha; em outra jornada, volta ao normal", () => {
  assert.equal(decideAuto({ ativo: ativa, off: INI, agora: INI }).pede, false);
  assert.equal(decideAuto({ ativo: ativa, off: INI, agora: INI }).porque, "desligada-de-proposito");
  assert.equal(decideAuto({ ativo: { ...ativa, ini: INI + 86400000 }, off: INI, agora: INI }).pede, true);
});
test("o endereço do pedido tem a ação, o começo, a pausa e vai ao app certo", () => {
  const u = urlAba("garante", pausada, { fk: "1,2", antes: "sem_permissao" });
  assert.match(u, /^intent:\/\/aba\?/); assert.match(u, /#Intent;scheme=meusgastos;package=br\.com\.meugastos\.app;end$/);
  const q = new URLSearchParams(u.slice(u.indexOf("?") + 1, u.indexOf("#")));
  assert.equal(q.get("acao"), "garante"); assert.equal(q.get("ini"), String(INI)); assert.equal(q.get("pausaIni"), String(INI + 120000)); assert.equal(q.get("pausado"), "60000");
  assert.equal(q.get("fk"), "1,2"); assert.equal(q.get("antes"), "sem_permissao");
  assert.equal(new URLSearchParams(urlAba("liga", null).split("?")[1].split("#")[0]).get("ini"), "0");
});
test("só os estados que o Android responde entram pelo endereço", () => {
  for (const e of ["ligada", "desligada", "sem_permissao"]) assert.equal(estadoDaChegada(e), e);
  for (const e of ["pedida", "", "x", null, undefined]) assert.equal(estadoDaChegada(e), null);
});
test("o estado guardado só vale para a jornada a que se refere", () => {
  assert.equal(estadoValido({ e: "ligada", ini: INI }, ativa), "ligada");
  assert.equal(estadoValido({ e: "ligada", ini: INI - 5 }, ativa), null);
  assert.equal(estadoValido({ e: "ligada", ini: INI }, null), null);
  assert.equal(estadoValido({ e: "lixo", ini: INI }, ativa), null);
});
test("o quadro: não aparece no navegador comum nem sem jornada", () => {
  assert.equal(quadro({ android: false, ativo: ativa, estado: "ligada" }).visivel, false);
  assert.equal(quadro({ android: true, ativo: null, estado: "ligada" }).visivel, false);
});
test("o quadro: ligada, desligada, sem permissão e ainda sem resposta, com texto simples", () => {
  const l = quadro({ android: true, ativo: ativa, estado: "ligada" });
  assert.equal(l.visivel, true); assert.match(l.texto, /ligada/); assert.equal(l.desligar, true); assert.equal(l.tom, "ok");
  const d = quadro({ android: true, ativo: ativa, estado: "desligada" });
  assert.match(d.texto, /desligada/); assert.equal(d.ligar, "Ligar a aba lateral"); assert.equal(d.desligar, false);
  const s = quadro({ android: true, ativo: ativa, estado: "sem_permissao" });
  assert.equal(s.texto, "Falta permitir exibir sobre outros apps. Sem isso a aba lateral não aparece."); assert.equal(s.ligar, "Abrir a configuração"); assert.equal(s.tom, "aviso");
  const n = quadro({ android: true, ativo: ativa, estado: null });
  assert.equal(n.estado, "pedida"); assert.equal(n.ligar, "Ligar a aba lateral"); assert.match(n.texto, /Se ela não aparecer/);
  assert.match(quadro({ android: true, ativo: pausada, estado: "ligada" }).texto, /volta a aparecer quando você continuar/);
  assert.match(quadro({ android: true, ativo: ativa, estado: "ligada", leitura: false }).texto, /leitura está desligada/);
  assert.equal(quadro({ android: true, ativo: ativa, estado: null, leitura: false }).ligar, "Ver o que falta ligar");
  assert.equal(quadro({ android: true, ativo: ativa, estado: "sem_permissao", leitura: false }).ligar, "Abrir a configuração");
});

const app = ler("js/app.js"), sw = ler("sw.js"), nov = ler("js/novidades.js"), cfg = ler("js/config.js");
test("o app liga as pontas: abrir, voltar do segundo plano, jornada que chega da nuvem, primeiro toque e o botão da tela Jornada", () => {
  assert.match(app, /setTimeout\(\(\) => garanteAba\("abrir"\), 1500\)/);
  assert.match(app, /visibilityState === "visible" && S\.loaded\) garanteAba\("volta"\)/);
  assert.match(app, /garanteAba\("toque"\)/);
  assert.match(app, /if \(!liga && jornadaViva\(a\)\) \{ if \(!abaOff\(a\)\) pedeAba\("garante", a\); return; \}/, "atualizar com jornada garante a aba (nuvem, pausa e continuar)");
  assert.match(app, /<div class="jn-aba-box">\$\{htmlAba\(\)\}<\/div>/);
  assert.match(app, /data-aba-liga/); assert.match(app, /data-aba-desliga/);
  assert.ok(!/religaBolhaSeJornada/.test(app), "o religar de uma vez só saiu");
});
test("o quadro só existe no app Android e o pedido só sai com conta de verdade", () => {
  assert.match(app, /function pedeAba\(acao, a, extra = \{\}\) \{\n  if \(!ehAppAndroid\(\) \|\| !jornadaViva\(a\)\) return;/);
  assert.match(app, /function garanteAba\(motivo = ""\) \{\n  if \(!ehAppAndroid\(\) \|\| S\.store\?\.kind !== "supabase" \|\| document\.hidden\) return;/);
});
test("versão 371 (ou mais nova) e o módulo na lista offline", () => {
  assert.match(cfg, /APP_VERSAO = "(?:3[7-9]\d|[4-9]\d\d)"/); assert.match(sw, /meus-gastos-v(?:3[7-9]\d|[4-9]\d\d)/); assert.match(sw, /"js\/aba\.js"/); assert.match(nov, /versao: "371"/);
  assert.ok(fs.existsSync(new URL("../js/aba.js", import.meta.url)));
});

const ativ = ler("android/app/src/main/java/br/com/meugastos/app/BolhaActivity.java"), serv = ler("android/app/src/main/java/br/com/meugastos/app/BolhaService.java"), rel = ler("android/app/src/main/java/br/com/meugastos/app/Religa.java");
test("o Android entende o endereço da aba, respeita quem desligou e a aba sai quando a jornada acaba", () => {
  assert.match(ativ, /if \("aba"\.equals\(o\)\) \{ trataAba\(u\); return; \}/);
  for (const a of ["garante", "desliga", "estado"]) assert.match(ativ, new RegExp(`"${a}"\\.equals\\(acao\\)`));
  assert.match(ativ, /Settings\.ACTION_MANAGE_OVERLAY_PERMISSION/);
  assert.match(ativ, /abaOffIni/); assert.match(serv, /abaOffIni/); assert.match(rel, /abaOffIni/);
  assert.match(serv, /AbaGarante\.acabou\(/); assert.match(serv, /saiSeSemJornada/);
  assert.match(ativ, /AbaGarante\.decide\(/);
});
test("a mensagem de privacidade e o consentimento da coleta não mudaram", () => {
  const consent = ler("android/app/src/main/java/br/com/meugastos/app/ColetaConsent.java");
  assert.match(consent, /class ColetaConsent/);
  assert.ok(!/Coleta/.test(ativ), "o pedido da aba não toca na coleta de leituras");
});
test("os testes Java da aba compilam e passam (se houver javac)", (t) => {
  let ok = true; try { execFileSync("javac", ["-version"], { stdio: "ignore" }); } catch { ok = false; }
  if (!ok) return t.skip("sem javac");
  const dir = fs.mkdtempSync("/tmp/aba-java-"), base = new URL("../android/", import.meta.url).pathname;
  const cp = { stdio: "pipe", env: { ...process.env, JAVA_TOOL_OPTIONS: "", _JAVA_OPTIONS: "" } };
  for (const [fonte, teste] of [["AbaGarante", "AbaGaranteTeste"], ["Aba", "AbaTeste"], ["LeituraDesligada", "LeituraDesligadaTeste"]]) {
    execFileSync("javac", ["-d", dir, `${base}app/src/main/java/br/com/meugastos/app/${fonte}.java`, `${base}testes/${teste}.java`], cp);
    const saida = execFileSync("java", ["-cp", dir, `br.com.meugastos.app.${teste}`], cp).toString();
    assert.ok(!/FALHOU/.test(saida), saida);
  }
});

test("dois celulares: só quem roda a jornada chama a tela do Android", async () => {
  const { rodaAqui, quadro } = await import("../js/aba.js"); const ativo = { ini: 1000, id: "j" };
  assert.equal(rodaAqui({ ativo, eu: "a", nuvem: { disp: "a" } }), true);
  assert.equal(rodaAqui({ ativo, eu: "b", nuvem: { disp: "a" } }), false);
  assert.equal(rodaAqui({ ativo, marca: 1000, eu: "b", nuvem: { disp: "a" } }), true);
  assert.equal(rodaAqui({ ativo, marca: 999, eu: "b", nuvem: null }), false);
  assert.equal(rodaAqui({ ativo: null, marca: 1000, eu: "a" }), false);
  const q = quadro({ android: true, ativo, estado: "sem_permissao", aqui: false });
  assert.match(q.ligar, /neste celular/); assert.equal(q.desligar, false);
});
