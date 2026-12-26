import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { enderecoDePush, enviaPush } from "../supabase/functions/avisos/webpush.js";
const le = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("avisos: o servidor só chama os serviços de notificação dos navegadores", async () => {
  for (const u of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://wns2-by3p.notify.windows.com/w/?token=x"]) assert.ok(enderecoDePush(u), u);
  for (const u of ["http://fcm.googleapis.com/x", "https://exemplo.com/x", "https://fcm.googleapis.com.exemplo.com/x", "https://exemplofcm.googleapis.com.br/", "https://127.0.0.1/x", "https://a@fcm.googleapis.com/x", "https://fcm.googleapis.com:8080/x", "x", null]) assert.ok(!enderecoDePush(u), String(u));
  let chamou = false;
  assert.equal(await enviaPush({ endpoint: "https://exemplo.com/x" }, {}, {}, "", () => { chamou = true; }), 410);
  assert.equal(chamou, false);
});

test("a biblioteca do login tem versão fixa: a cópia do app e a de reserva são o mesmo arquivo", () => {
  const html = le("index.html"), arq = html.match(/"(vendor\/supabase-([\d.]+)\.js)"/);
  assert.ok(arq, "o login precisa vir do próprio app");
  const sri = "sha384-" + createHash("sha384").update(readFileSync(new URL("../" + arq[1], import.meta.url))).digest("base64");
  assert.ok(html.includes(sri), "a assinatura não bate com o arquivo");
  assert.ok(html.includes(`supabase-js@${arq[2]}/`), "a reserva é de outra versão");
  assert.ok(le("sw.js").includes(arq[1]), "sem internet o login precisa da cópia");
});

test("nenhuma biblioteca de fora sem número de versão exato, a não ser o leitor de foto", () => {
  for (const f of readdirSync(new URL("../js/", import.meta.url)).filter((x) => x.endsWith(".js"))) {
    const soltas = (le("js/" + f).match(/cdn\.jsdelivr\.net\/npm\/[^"/]+/g) || []).filter((u) => !/@\d+\.\d+\.\d+$/.test(u) && !/tesseract\.js@5$/.test(u));
    assert.deepEqual(soltas, [], f);
  }
});
