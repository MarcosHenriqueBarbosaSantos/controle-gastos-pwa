// Servidor de teste: imita a GitHub Pages (gzip, max-age=600) e limita a velocidade para todos os pedidos juntos (3G).
import http from "http"; import fs from "fs"; import path from "path"; import zlib from "zlib";
const ROOT = "/home/claude/controle-gastos-pwa", PORT = Number(process.argv[2] || 5181);
const KBPS = Number(process.argv[3] || 1600), LAT = Number(process.argv[4] || 150); // kilobits/s e ms por pedido
const rate = KBPS * 1000 / 8; let livre = 0;
const tipos = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json", ".svg": "image/svg+xml" };
globalThis.LOG = [];
http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("nao"); }
  const ext = path.extname(f); let body = fs.readFileSync(f); const gz = /gzip/.test(req.headers["accept-encoding"] || "") && /js|css|html|json|webmanifest|svg/.test(ext);
  if (gz) body = zlib.gzipSync(body, { level: 6 });
  const h = { "Content-Type": tipos[ext] || "application/octet-stream", "Cache-Control": "max-age=600", "Content-Length": body.length }; if (gz) h["Content-Encoding"] = "gzip";
  await new Promise((r) => setTimeout(r, LAT));
  res.writeHead(200, h);
  for (let i = 0; i < body.length; i += 8192) {
    const c = body.subarray(i, i + 8192), now = Date.now(); livre = Math.max(livre, now) + c.length / rate * 1000;
    const espera = livre - now; if (espera > 5) await new Promise((r) => setTimeout(r, espera));
    res.write(c);
  }
  res.end();
}).listen(PORT);
