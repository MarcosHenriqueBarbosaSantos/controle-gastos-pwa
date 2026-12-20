#!/usr/bin/env python3
"""Fotos das telas do site (site/img/tela-*.png e tela-motorista.jpg).

Abre a demonstração do app (#demo e #motorista) num Chrome com tamanho de celular, data fixa em 14/11/2026,
tema Claro marinho, e fotografa cada tela. Mesmo trabalho de scripts/fotos-site.mjs, para quem não tem Node/Edge.
Precisa de: pip install playwright pillow  e  /usr/bin/google-chrome (ou outro caminho em CHROME=...).
Uso: python3 scripts/fotos-site.py            (todas)
     python3 scripts/fotos-site.py inicio metas (só algumas)
Também refaz os .webp ao lado de cada .png. Rode de novo sempre que o visual do app mudar.
"""
import os, sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
from PIL import Image

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SAIDA = os.path.join(RAIZ, "site", "img")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

class Quieto(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Quieto, directory=RAIZ))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_address[1]}/index.html"

CSS = "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important} #toast,#banner,.toast{display:none!important}"

def foto(nav, nome, hash_, caminho, arquivo=None, largura=390, altura=844, escala=2, celular=True):
    arquivo = arquivo or f"tela-{nome}.png"
    ctx = nav.new_context(viewport={"width": largura, "height": altura}, device_scale_factor=escala, service_workers="block",
                          is_mobile=celular, has_touch=celular, color_scheme="light", locale="pt-BR")
    pg = ctx.new_page()
    pg.add_init_script("localStorage.setItem('cg-cor-visto','1')")   # sem o aviso "Novo: dá para trocar a cor"
    pg.clock.install(time="2026-11-14T10:00:00")
    w = pg.wait_for_timeout
    def clica(sel): pg.locator(sel).first.evaluate("e => e.click()", timeout=5000)
    pg.goto(BASE + hash_); w(1200)
    try: pg.get_by_role("button", name="demonstra", exact=False).first.click(timeout=2000)
    except Exception: pass
    w(1800)
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    pg.add_style_tag(content=CSS)
    caminho(pg, w, clica)
    w(900)
    destino = os.path.join(SAIDA, arquivo)
    if arquivo.endswith(".jpg"): pg.screenshot(path=destino, type="jpeg", quality=88)
    else: pg.screenshot(path=destino, type="png")
    ctx.close()
    if arquivo.endswith(".png"):
        Image.open(destino).convert("RGB").save(destino[:-4] + ".webp", quality=82, method=6)
    print("ok  ", arquivo)

def nada(pg, w, c): pass

def vencimentos(pg, w, c):
    c('#bnav [data-nav="contas"]'); w(900); pg.evaluate("window.scrollTo(0,0)"); w(300)

def lancar(pg, w, c):
    c('#bnav [data-nav="mais"]'); w(700)
    pg.evaluate("""for (const [id, v] of [["fValor","32,90"],["fDesc","mercado"]]) { const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event("input",{bubbles:true})); }""")
    pg.evaluate("document.activeElement?.blur(); document.querySelectorAll('dialog[open], dialog[open] *').forEach(e=>{e.scrollTop=0})"); w(500)

def leitura(pg, w, c):
    c('#bnav [data-nav="menu"]'); w(600); c('#mais [data-mais="escanear"]'); w(700)

def metas(pg, w, c):
    c('#bnav [data-nav="m"]'); w(900); pg.evaluate("window.scrollTo(0,0)"); w(300)

def limites(pg, w, c):
    c('#bnav [data-nav="m"]'); w(900); c('[data-pl-abre="cats"]'); w(900); pg.evaluate("(()=>{const d=document.querySelector('details.pl-det[data-id=cats]');d?.scrollIntoView({block:'start'});window.scrollBy(0,-112)})()"); w(400)

def fatura(pg, w, c):
    pg.evaluate("document.getElementById('fIrCartoes')?.click()"); w(900)

def extrato(pg, w, c):
    c('#bnav [data-nav="l"]'); w(900)

def motorista(pg, w, c):
    c('#bnav [data-nav="inicio"]'); w(900); pg.evaluate("window.scrollTo(0,0)")

FOTOS = {
    "inicio":      lambda n: foto(n, "inicio", "#demo", nada),
    "vencimentos": lambda n: foto(n, "vencimentos", "#demo", vencimentos),
    "lancar":      lambda n: foto(n, "lancar", "#demo", lancar),
    "leitura":     lambda n: foto(n, "leitura", "#demo", leitura),
    "metas":       lambda n: foto(n, "metas", "#demo", metas),
    "limites":     lambda n: foto(n, "limites", "#demo", limites),
    "fatura":      lambda n: foto(n, "fatura", "#demo", fatura),
    "extrato":     lambda n: foto(n, "extrato", "#demo", extrato),
    "motorista":   lambda n: foto(n, "motorista", "#motorista", motorista, arquivo="tela-motorista.jpg"),
    "computador":  lambda n: foto(n, "computador", "#demo", nada, largura=1280, altura=800, escala=1, celular=False),
}

if __name__ == "__main__":
    pedidas = sys.argv[1:] or list(FOTOS)
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for n in pedidas:
            try: FOTOS[n](nav)
            except Exception as e: print("erro", n, str(e).split("\n")[0])
        nav.close()
    srv.shutdown()
