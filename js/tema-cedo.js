/* Cor do app (v374). Este arquivo roda ANTES da tela aparecer (para não piscar) e também é usado pelo app e pelos testes.
   Três cores: "claro" (Claro marinho, o padrão), "noite" (Azul-noite) e "preto" (Preto e azul).
   A escolha "auto" (Automático) usa o relógio do aparelho: Claro marinho de dia e Azul-noite à noite.
   PARA MUDAR O HORÁRIO PADRÃO do Automático, troque os dois números abaixo (a pessoa também pode mudar em Ajustes → Cor do app). */
(function (g) {
  var HORA_CLARO = 6;    // a partir desta hora (06:00) vale o Claro marinho
  var HORA_NOITE = 18;   // a partir desta hora (18:00) vale o Azul-noite, até a hora do Claro
  // barra: cor da barra de cima do celular (meta theme-color). As cores do app em si ficam em css/style.css.
  var TEMAS = {
    claro: { nome: "Claro marinho", barra: "#12305a", bolinha: "#12305a" },
    noite: { nome: "Azul-noite", barra: "#0a1424", bolinha: "#4d8dff" },
    preto: { nome: "Preto e azul", barra: "#05070a", bolinha: "#7ab8ff" }
  };
  function lê(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function grava(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* vale só agora */ } }
  /** A escolha guardada: "auto", "claro", "noite" ou "preto". Quem nunca escolheu fica no Claro marinho; quem tinha o escuro antigo vai para o Azul-noite. */
  function escolhaSalva() {
    var v = lê("cg-cor");
    if (v === "auto" || TEMAS[v]) return v;
    return lê("cg-tema") === "escuro" ? "noite" : "claro";
  }
  /** As horas do Automático: [hora do claro, hora da noite]. Guardadas como "6-18". */
  function horas() {
    var m = /^(\d{1,2})-(\d{1,2})$/.exec(lê("cg-cor-horas") || "");
    if (m && +m[1] < 24 && +m[2] < 24 && +m[1] !== +m[2]) return [+m[1], +m[2]];
    return [HORA_CLARO, HORA_NOITE];
  }
  function salvaHoras(claro, noite) { if (claro === noite) return false; grava("cg-cor-horas", claro + "-" + noite); return true; }
  /** Qual das cores vale agora. hora = 0 a 23 (o relógio do aparelho). */
  function resolve(escolha, hora, hs) {
    if (escolha !== "auto") return TEMAS[escolha] ? escolha : "claro";
    var h = hs || horas(), a = h[0], b = h[1];
    var dia = a < b ? (hora >= a && hora < b) : (hora >= a || hora < b);
    return dia ? "claro" : "noite";
  }
  var timer = 0;
  function aplica(escolha, guardar) {
    if (guardar) grava("cg-cor", escolha);
    var tema = resolve(escolha, new Date().getHours());
    var el = document.documentElement;
    if (el.dataset.tema !== tema) el.dataset.tema = tema;
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", TEMAS[tema].barra);
    clearInterval(timer);
    if (escolha === "auto") timer = setInterval(function () { aplica("auto", false); }, 60000);   // vira de dia para noite sozinho
    return tema;
  }
  g.cgCor = { TEMAS: TEMAS, HORA_CLARO: HORA_CLARO, HORA_NOITE: HORA_NOITE, escolhaSalva: escolhaSalva, horas: horas, salvaHoras: salvaHoras, resolve: resolve, aplica: aplica };
  if (typeof document !== "undefined") {
    aplica(escolhaSalva(), false);
    document.addEventListener("visibilitychange", function () { if (!document.hidden && escolhaSalva() === "auto") aplica("auto", false); });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = g.cgCor;
})(typeof window !== "undefined" ? window : globalThis);
