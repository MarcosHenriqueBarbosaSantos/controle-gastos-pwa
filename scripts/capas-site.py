#!/usr/bin/env python3
"""Capas do site: site/img/og.jpg (1200x630, pré-visualização em WhatsApp e redes) e site/img/video-capa.jpg (720x1280, capa do vídeo).

Tema Claro marinho (mesmas cores de css/style.css) e o logo do Meus Gastos (site/img/icone.png).
Usa a foto da tela do app (site/img/tela-inicio.png): rode antes scripts/fotos-site.py quando o app mudar.
Precisa de: pip install playwright pillow  e  /usr/bin/google-chrome (ou CHROME=...).
Uso: python3 scripts/capas-site.py
"""
import os, base64, io
from playwright.sync_api import sync_playwright
from PIL import Image

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
IMG = os.path.join(RAIZ, "site", "img")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

def b64(arq, largura=None):
    im = Image.open(os.path.join(IMG, arq)).convert("RGB")
    if largura: im = im.resize((largura, round(im.height * largura / im.width)))
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=90)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()

ICONE = "data:image/png;base64," + base64.b64encode(open(os.path.join(IMG, "icone.png"), "rb").read()).decode()

VARS = """:root{--branco:#fff;--bg:#f2f5fa;--sunk:#ebf0f7;--ink:#0f2742;--ink-2:#2e3d51;--navy:#12305a;--navy-2:#1b4079;--luz:#7ab8ff;--navy-mute:#c3d2e6}
*{box-sizing:border-box;margin:0}body{font-family:Inter,"IBM Plex Sans",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.fone{border:10px solid var(--navy);border-radius:44px;overflow:hidden;background:var(--bg);box-shadow:0 24px 60px color-mix(in srgb,var(--navy) 40%,transparent)}
.fone img{display:block;width:100%}"""

OG = f"""<html><style>{VARS}
body{{width:1200px;height:630px;overflow:hidden;position:relative;background:linear-gradient(135deg,var(--navy) 0%,var(--navy-2) 100%);color:var(--branco)}}
.marca{{position:absolute;left:84px;top:76px;display:flex;align-items:center;gap:18px;font-size:34px;font-weight:700}}
.marca img{{width:68px;height:68px}}
h1{{position:absolute;left:84px;top:214px;width:640px;font-size:68px;line-height:1.05;font-weight:800;letter-spacing:-.025em}}
h1 em{{font-style:normal;color:var(--luz)}}
p{{position:absolute;left:84px;top:488px;font-size:30px;color:var(--navy-mute);font-weight:500}}
.fone{{position:absolute;left:812px;top:70px;width:300px;height:640px}}
</style><body>
<div class="marca"><img src="{ICONE}">Meus Gastos</div>
<h1>As quatro partes da sua vida, alinhadas.</h1>
<p>7 dias grátis, sem cartão</p>
<div class="fone"><img src="{b64('tela-areas.png', 600)}"></div></body></html>"""

CAPA = f"""<html><style>{VARS}
body{{width:720px;height:1280px;overflow:hidden;position:relative;background:var(--bg);color:var(--ink)}}
.marca{{position:absolute;left:48px;top:52px;display:flex;align-items:center;gap:16px;font-size:30px;font-weight:700}}
.marca img{{width:60px;height:60px}}
h1{{position:absolute;left:48px;top:150px;width:620px;font-size:60px;line-height:1.05;font-weight:800;letter-spacing:-.025em;color:var(--navy)}}
.fone{{position:absolute;left:150px;top:350px;width:420px;height:1000px}}
</style><body>
<div class="marca"><img src="{ICONE}">Meus Gastos</div>
<h1>As quatro partes da sua vida, alinhadas.</h1>
<div class="fone"><img src="{b64('tela-areas.png', 800)}"></div></body></html>"""

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    for html, arq, w, h in ((OG, "og.jpg", 1200, 630), (CAPA, "video-capa.jpg", 720, 1280)):
        pg = nav.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
        pg.set_content(html); pg.wait_for_timeout(500)
        pg.screenshot(path=os.path.join(IMG, arq), type="jpeg", quality=90)
        print("ok  ", arq)
    nav.close()
