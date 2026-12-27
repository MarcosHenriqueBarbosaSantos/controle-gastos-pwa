// Pacote para publicar sem o código legível: copia só o que o site precisa para a pasta de saída, com o JavaScript e o CSS encolhidos
// e sem comentários. Ficam de fora docs, testes, banco, painel e o projeto Android.
// Uso: npm install && node scripts/empacota.mjs [pasta]   (padrão: dist/)
// Não muda nada no projeto. Encolher dificulta a cópia, mas não impede: o navegador sempre recebe o código que roda.
import { transform } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url)), SAIDA = path.resolve(process.argv[2] || path.join(RAIZ, "dist"));
const LEVA = ["index.html", "404.html", "CNAME", ".nojekyll", ".well-known", "css", "icons", "js", "manifest.webmanifest", "modelo", "robots.txt", "site", "sitemap.xml", "sw.js", "vendor"];
if (fs.existsSync(SAIDA) && fs.readdirSync(SAIDA).length) { console.error("A pasta de saída já tem arquivos: " + SAIDA + ". Escolha outra ou esvazie esta."); process.exit(1); }

const encolhe = async (texto, tipo) => (await transform(texto, { loader: tipo, minify: true, legalComments: "inline", charset: "utf8", target: "es2022" })).code;
let antes = 0, depois = 0;
async function copia(rel) {
  const de = path.join(RAIZ, rel), para = path.join(SAIDA, rel);
  if (fs.statSync(de).isDirectory()) { fs.mkdirSync(para, { recursive: true }); for (const f of fs.readdirSync(de)) await copia(path.join(rel, f)); return; }
  fs.mkdirSync(path.dirname(para), { recursive: true });
  const ext = path.extname(rel), alheio = rel.startsWith("vendor");
  if (alheio || ![".js", ".css", ".html"].includes(ext)) return fs.copyFileSync(de, para);   // as bibliotecas de fora vão como vieram, com a licença
  let t = fs.readFileSync(de, "utf8"); antes += t.length;
  if (ext === ".js") t = await encolhe(t, "js");
  else if (ext === ".css") t = await encolhe(t, "css");
  else t = t.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/).map((p, i) => (i % 2 ? p : p.replace(/<!--[\s\S]*?-->/g, ""))).join("");
  depois += t.length; fs.writeFileSync(para, t);
}
for (const f of LEVA) await copia(f);
console.log(`Pacote pronto em ${SAIDA}: de ${Math.round(antes / 1024)} KB para ${Math.round(depois / 1024)} KB.`);
