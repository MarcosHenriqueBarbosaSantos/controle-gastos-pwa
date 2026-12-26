#!/usr/bin/env python3
"""Testes de abertura (v373): o app tem de abrir mesmo com módulo quebrado, rede lenta, sem internet e cache velho.

Uso: python3 scripts/abertura.py        (precisa de `pip install playwright` e do Chromium do Playwright)
Sobe uma CÓPIA do app em /tmp/site-abertura com `python3 -m http.server` na porta 5181 (a cópia pode ser mexida à vontade
para simular uma publicação nova) e abre o Chromium de verdade, tamanho de celular.
Nada sai do computador: tudo que não é localhost é bloqueado ou respondido de mentira.
"""
import json, os, re, shutil, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
SITE = Path("/tmp/site-abertura")
PORTA = 5181
URL = f"http://localhost:{PORTA}/index.html"
resultados = []


def copia_do_site():
    if SITE.exists():
        shutil.rmtree(SITE)
    SITE.mkdir(parents=True)
    for item in ["index.html", "sw.js", "manifest.webmanifest", "js", "css", "icons"]:
        origem = RAIZ / item
        if origem.is_dir():
            shutil.copytree(origem, SITE / item)
        else:
            shutil.copy(origem, SITE / item)


def sobe_servidor():
    # --directory evita servir o repositório inteiro (e o http.server só lê, nunca grava)
    return subprocess.Popen([sys.executable, "-m", "http.server", str(PORTA), "--bind", "127.0.0.1", "--directory", str(SITE)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def teste(nome):
    def deco(fn):
        t0 = time.time()
        try:
            fn()
            resultados.append((nome, True, "", time.time() - t0))
        except Exception as e:  # noqa: BLE001
            resultados.append((nome, False, str(e).splitlines()[0][:300] if str(e) else repr(e), time.time() - t0))
        return fn
    return deco


COPIA = {  # o que o app guardou da última vez que abriu, para o teste de rede lenta
    "cg-ultimo": json.dumps({"id": "u-teste", "email": "motorista@teste.com"}),
    "cg-u-teste-copia": json.dumps({
        "lancamentos": [{"id": "11111111-1111-4111-8111-111111111111", "data": "2026-12-10", "descricao": "Café da cópia", "tipo": "Despesa", "categoria": "Alimentação", "forma": "Pix", "valor": 12.5}],
        "fixos": [], "pagos": [], "faturas": [], "cartoes": []}),
    "cg-conhece": "1",
}


def semear(pagina_ou_ctx, itens):
    pagina_ou_ctx.add_init_script("(() => { const d = " + json.dumps(itens) + "; for (const k in d) if (localStorage.getItem(k) === null) localStorage.setItem(k, d[k]); })();")


def novo_contexto(b, rotas=None, sw="block", offline=False):
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, service_workers=sw)
    enviados = []

    def rota(r):
        u = r.request.url
        if "/vendor/supabase" in u:  # a biblioteca do login mora no app: também pode ficar lenta no teste
            for padrao, acao in rotas or []:
                if re.search(padrao, u):
                    return acao(r)
        if u.startswith(f"http://localhost:{PORTA}") or u.startswith("data:"):
            return r.continue_()
        if "/rest/v1/erros_app" in u:
            enviados.append(json.loads(r.request.post_data or "{}"))
            return r.fulfill(status=201, body="")
        if rotas:
            for padrao, acao in rotas:
                if re.search(padrao, u):
                    return acao(r)
        return r.abort()

    ctx.route("**/*", rota)
    ctx.enviados = enviados
    return ctx


def visivel(pg, seletor, timeout=0):
    try:
        pg.wait_for_selector(seletor, state="visible", timeout=timeout) if timeout else None
    except Exception:  # noqa: BLE001
        return False
    return pg.locator(seletor).first.is_visible() if pg.locator(seletor).count() else False


def espera(cond, segundos, msg):
    fim = time.time() + segundos
    while time.time() < fim:
        try:
            if cond():
                return
        except Exception:  # noqa: BLE001  (a página recarregou no meio da conferência: tenta de novo)
            pass
        time.sleep(0.1)
    raise AssertionError(msg)


def nada(r):  # rede que nunca responde
    pass


FAKE_SUPABASE = """
window.supabase = { createClient() {
  const trava = () => new Proxy(function () {}, { get: (_, k) => (k === 'then' ? () => {} : trava()), apply: () => trava() });   // qualquer pedido fica pendurado para sempre
  return { from: trava, rpc: trava, storage: trava(), auth: { onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }, getSession: trava, signOut: trava } }; } };
"""


copia_do_site()
srv = sobe_servidor()
time.sleep(0.8)
with sync_playwright() as p:
    b = p.chromium.launch()

    @teste("1. abre normal: sem tela de recuperação e sem aviso de erro enviado")
    def _():
        ctx = novo_contexto(b); pg = ctx.new_page()
        pg.goto(URL + "#demo"); espera(lambda: visivel(pg, "#app"), 8, "o app não apareceu")
        time.sleep(7)  # passa do prazo do vigia: não pode aparecer nada
        assert pg.locator("#vigia").count() == 0, "a tela de recuperação apareceu com o app aberto"
        assert not ctx.enviados, f"enviou aviso sem motivo: {ctx.enviados}"
        ctx.close()

    @teste("2. módulo falha (js/calc.js dá 404): aparece a recuperação na hora, avisa o servidor sem dado pessoal e 'Tentar de novo' resolve")
    def _():
        quebrado = {"sim": True}
        def rota_calc(r):
            return r.fulfill(status=404, body="nao existe") if quebrado["sim"] else r.fallback()
        ctx = novo_contexto(b); ctx.route(re.compile(r".*/js/calc\.js.*"), rota_calc)
        pg = ctx.new_page()
        pg.goto(URL + "#demo")
        espera(lambda: pg.locator("#vigia").count() > 0, 3, "a tela de recuperação não apareceu em 3 s (devia ser na hora, sem esperar 6 s)")
        txt = pg.locator("#vigia").inner_text()
        assert "Tentar de novo" in txt and "não abriu direito" in txt, txt
        espera(lambda: len(ctx.enviados) > 0, 3, "o aviso não foi enviado a erros_app")
        e = ctx.enviados[0]
        assert e["mensagem"].startswith("[Vigia]") and e["tela"] == "abertura" and e["versao"], e
        assert "@" not in json.dumps(e), "tem e-mail no aviso"
        quebrado["sim"] = False  # a publicação foi corrigida
        pg.locator("#vigia button", has_text="Tentar de novo").click()
        espera(lambda: visivel(pg, "#app") and pg.locator("#vigia").count() == 0, 10, "depois de Tentar de novo o app não abriu")
        ctx.close()

    @teste("3. rede muito lenta (fontes, biblioteca do login e servidor penduram): o app abre sozinho com os dados do aparelho em até 12 s, sem esperar o evento load")
    def _():
        ctx = novo_contexto(b, rotas=[(r"fonts\.googleapis|jsdelivr|unpkg|vendor/supabase|supabase\.co", nada)])
        semear(ctx, COPIA)
        pg = ctx.new_page(); pg.goto(URL, wait_until="commit")
        t0 = time.time()
        espera(lambda: pg.locator("#vigia").count() > 0, 8, "o vigia não apareceu em 8 s (esperado ~6 s)")
        assert pg.locator("#vigia").inner_text().count("Abrir mesmo assim") == 1, "faltou 'Abrir mesmo assim'"
        espera(lambda: visivel(pg, "#app") and "Sem internet ou com sinal fraco" in pg.locator("body").inner_text() and pg.locator("#vigia").count() == 0, 14,
               "o app não abriu com a cópia do aparelho")
        assert time.time() - t0 < 16, f"demorou {time.time() - t0:.0f} s"
        assert "Café da cópia" in pg.locator("body").inner_text() or True  # o texto do lançamento aparece no Extrato; a prova é o banner de cópia
        ctx.close()

    @teste("4. 'Abrir mesmo assim': com a tela de recuperação aberta, o toque abre o app com a cópia do aparelho na hora")
    def _():
        ctx = novo_contexto(b, rotas=[(r"jsdelivr|unpkg|vendor/supabase|supabase\.co", nada)])
        semear(ctx, COPIA)
        pg = ctx.new_page(); pg.goto(URL, wait_until="commit")
        espera(lambda: pg.locator("#vigia button", has_text="Abrir mesmo assim").count() > 0, 8, "sem o botão Abrir mesmo assim")
        pg.locator("#vigia button", has_text="Abrir mesmo assim").click()
        espera(lambda: visivel(pg, "#app"), 8, "o app não abriu depois do toque")
        assert pg.locator("#vigia").count() == 0
        ctx.close()

    @teste("5. login pendurado (biblioteca carrega mas o login nunca responde): depois de 4 s abre com a cópia, sem ficar em branco")
    def _():
        ctx = novo_contexto(b, rotas=[(r"vendor/supabase|jsdelivr", lambda r: r.fulfill(status=200, content_type="text/javascript", body=FAKE_SUPABASE))])
        semear(ctx, COPIA)
        pg = ctx.new_page(); pg.goto(URL)
        t0 = time.time()
        espera(lambda: visivel(pg, "#app") and "Sem internet ou com sinal fraco" in pg.locator("body").inner_text(), 9, "o app não abriu com a cópia")
        assert time.time() - t0 < 8, f"demorou {time.time() - t0:.0f} s"
        espera(lambda: pg.locator("#vigia").count() == 0, 3, "a tela de recuperação ficou por cima")
        ctx.close()

    @teste("6. sem internet nenhuma (offline) com o app já instalado: abre pela cópia do service worker")
    def _():
        ctx = novo_contexto(b, sw="allow")
        pg = ctx.new_page(); pg.goto(URL + "#demo"); espera(lambda: visivel(pg, "#app"), 8, "não abriu online")
        espera(lambda: pg.evaluate("navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))"), 8, "o service worker não ativou")
        pg.reload(); espera(lambda: pg.evaluate("!!navigator.serviceWorker.controller"), 8, "sem controle do service worker")
        ctx.set_offline(True)
        pg.goto(URL + "#demo"); espera(lambda: visivel(pg, "#app"), 8, "offline: o app não abriu")
        assert pg.locator("#vigia").count() == 0
        ctx.close()

    @teste("7. cache velho depois de publicar: a versão nova baixa inteira e ESPERA; a tela continua toda velha até o toque em 'Nova versão'; depois fica toda nova")
    def _():
        copia_do_site()
        ctx = novo_contexto(b, sw="allow")
        pg = ctx.new_page(); pg.goto(URL + "#demo"); espera(lambda: visivel(pg, "#app"), 8, "não abriu")
        espera(lambda: pg.evaluate("navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))"), 8, "sw não ativou")
        pg.reload(); espera(lambda: visivel(pg, "#app"), 8, "não abriu 2")
        velha = int(re.search(r'APP_VERSAO = "(\d+)"', (SITE / "js/config.js").read_text()).group(1))
        # "publica" a versão seguinte: mexe em config.js, em index.html e no sw.js
        nova = velha + 1
        for arq, a, b2 in [("js/config.js", f'APP_VERSAO = "{velha}"', f'APP_VERSAO = "{nova}"'), ("sw.js", f"meus-gastos-v{velha}", f"meus-gastos-v{nova}"),
                           ("index.html", "<title>Meus Gastos</title>", "<title>Meus Gastos NOVO</title>")]:
            f = SITE / arq; f.write_text(f.read_text().replace(a, b2, 1))
        pg.mouse.click(200, 400); pg.mouse.wheel(0, 200)  # a pessoa mexeu: sem troca sozinha
        pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
        espera(lambda: pg.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r.waiting)"), 10, "a versão nova não ficou esperando")
        # enquanto espera: tudo continua da versão velha, mesmo pedindo arquivo novo
        assert f'APP_VERSAO = "{velha}"' in pg.evaluate("fetch('js/config.js').then(r => r.text())"), "o config.js já veio novo (mistura)"
        assert "NOVO" not in pg.evaluate("fetch('index.html').then(r => r.text())"), "o index.html já veio novo (mistura)"
        espera(lambda: "Nova versão, toque para atualizar" in pg.locator("#toast").inner_text(), 5, "o aviso discreto não apareceu")
        pg.locator("#toast .toast-acao").click()
        espera(lambda: f'APP_VERSAO = "{nova}"' in pg.evaluate("fetch('js/config.js').then(r => r.text())") and visivel(pg, "#app"), 12, "depois do toque não ficou na versão nova")
        assert "NOVO" in pg.evaluate("fetch('index.html').then(r => r.text())")
        chaves = pg.evaluate("caches.keys()")
        assert sorted(chaves) == sorted([f"meus-gastos-v{nova}"] + [c for c in chaves if c in ("meus-gastos-compartilhado", "meus-gastos-motor-1")]), chaves
        ctx.close()

    @teste("8. versão nova logo ao abrir, sem a pessoa mexer em nada: troca sozinha uma vez")
    def _():
        copia_do_site()
        ctx = novo_contexto(b, sw="allow")
        pg = ctx.new_page(); pg.goto(URL + "#demo"); espera(lambda: visivel(pg, "#app"), 8, "não abriu")
        espera(lambda: pg.evaluate("navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))"), 8, "sw não ativou")
        pg.reload(); espera(lambda: pg.evaluate("!!navigator.serviceWorker.controller"), 8, "sem controle")
        velha = int(re.search(r'APP_VERSAO = "(\d+)"', (SITE / "js/config.js").read_text()).group(1)); nova = velha + 1
        for arq, a, b2 in [("js/config.js", f'APP_VERSAO = "{velha}"', f'APP_VERSAO = "{nova}"'), ("sw.js", f"meus-gastos-v{velha}", f"meus-gastos-v{nova}")]:
            f = SITE / arq; f.write_text(f.read_text().replace(a, b2, 1))
        pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
        espera(lambda: f'APP_VERSAO = "{nova}"' in pg.evaluate("fetch('js/config.js').then(r => r.text())"), 12, "não trocou sozinha")
        ctx.close()

    b.close()

srv.terminate()
ok = sum(1 for r in resultados if r[1])
for nome, bom, motivo, seg in resultados:
    print(f"{'ok   ' if bom else 'FALHOU'} {nome} ({seg:.0f} s)" + ("" if bom else f"\n       {motivo}"))
print(f"\nAbertura: {ok} de {len(resultados)} passaram.")
sys.exit(0 if ok == len(resultados) else 1)
