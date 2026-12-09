package br.com.meugastos.app;

/**
 * Casos do texto da queda (Queda.java) e da trava de 2 minutos do "religa" (TravaReliga.java). As duas classes são Java puro:
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/Queda.java android/app/src/main/java/br/com/meugastos/app/TravaReliga.java android/testes/QuedaTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.QuedaTeste
 * O que o registro NUNCA pode levar: texto de corrida, valor em reais, endereço, texto de aviso do banco.
 */
public class QuedaTeste {
    static int falhas = 0, total = 0;

    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static void verdade(String nome, boolean v) { ok(nome, String.valueOf(v), "true"); }

    /** Uma exceção com a pilha que eu mando (para o teste não depender de onde o Java a criou). */
    static Throwable com(Throwable t, String... frames) {
        StackTraceElement[] st = new StackTraceElement[frames.length];
        for (int i = 0; i < frames.length; i++) { String[] p = frames[i].split("#"); st[i] = new StackTraceElement(p[0], p[1], p[0].substring(p[0].lastIndexOf('.') + 1) + ".java", Integer.parseInt(p[2])); }
        t.setStackTrace(st);
        return t;
    }

    public static void main(String[] a) {
        // ---- limpa: uma linha, sem | nem ;, valores e números longos viram #
        ok("limpa: nulo", Queda.limpa(null, 10), "");
        ok("limpa: espaços e quebras", Queda.limpa("  a\n\tb   c  ", 50), "a b c");
        ok("limpa: tira | e ;", Queda.limpa("a|b;c", 50), "a b c");
        ok("limpa: valor em reais vira #", Queda.limpa("Value R$ 22,40 at 0", 50), "Value # at 0");
        ok("limpa: R$ sem espaço e maiúsculo", Queda.limpa("pagou R$1.234,56 hoje", 50), "pagou # hoje");
        ok("limpa: numero de 3 digitos ou mais vira #", Queda.limpa("Index 150 out of bounds for length 12", 50), "Index # out of bounds for length 12");
        ok("limpa: numero curto fica", Queda.limpa("size 2", 50), "size 2");
        ok("limpa: corta no maximo", Queda.limpa("abcdefghij", 4), "abcd");
        ok("limpa: corta e tira espaço do fim", Queda.limpa("abc defg", 4), "abc");

        // ---- raiz: a causa mais funda; laço na cadeia não trava
        Throwable fundo = new NullPointerException("x");
        Throwable envolvido = new RuntimeException("Unable to start service", new IllegalStateException("meio", fundo));
        ok("raiz: pega a mais funda", Queda.raiz(envolvido).getClass().getSimpleName(), "NullPointerException");
        Throwable laco1 = new RuntimeException("a"), laco2 = new RuntimeException("b", laco1);
        laco1.initCause(laco2);
        verdade("raiz: cadeia em laco termina", Queda.raiz(laco1) != null);
        verdade("raiz: sem causa e ela mesma", Queda.raiz(fundo) == fundo);

        // ---- nomeCurto e frame
        ok("nomeCurto", Queda.nomeCurto("br.com.meugastos.app.BolhaService$3"), "BolhaService$3");
        ok("nomeCurto sem pacote", Queda.nomeCurto("Main"), "Main");
        ok("nomeCurto vazio", Queda.nomeCurto(""), "?");
        ok("frame com linha", Queda.frame(new StackTraceElement("br.com.meugastos.app.BolhaService", "abreMenu0", "BolhaService.java", 640)), "BolhaService.abreMenu0:640");
        ok("frame sem linha (nativo)", Queda.frame(new StackTraceElement("android.os.Handler", "dispatch", null, -2)), "Handler.dispatch:?");

        // ---- pilha: 5 primeiras; o primeiro do app, mais fundo, vem no fim com +
        Throwable seis = com(new NullPointerException(),
            "br.com.meugastos.app.A#a#1", "br.com.meugastos.app.B#b#2", "x.C#c#3", "x.D#d#4", "x.E#e#5", "x.F#f#6", "x.G#g#7");
        ok("pilha: so as 5 primeiras (todas ou parte do app)", Queda.pilha(seis), "A.a:1;B.b:2;C.c:3;D.d:4;E.e:5");
        Throwable fora = com(new SecurityException(),
            "android.app.Service#startForeground#100", "android.app.ActivityThread#a#2", "x.C#c#3", "x.D#d#4", "x.E#e#5", "x.F#f#6", "br.com.meugastos.app.BolhaService#avisoFixo#177", "br.com.meugastos.app.BolhaService#inicia#118");
        ok("pilha: sem linha do app nas 5: acrescenta a primeira do app", Queda.pilha(fora), "Service.startForeground:100;ActivityThread.a:2;C.c:3;D.d:4;E.e:5;+BolhaService.avisoFixo:177");
        ok("pilha: poucas linhas", Queda.pilha(com(new RuntimeException(), "x.A#a#9")), "A.a:9");
        ok("pilha: nenhuma linha", Queda.pilha(com(new RuntimeException())), "");

        // ---- monta: o texto guardado
        Throwable npe = com(new NullPointerException("Attempt to invoke virtual method 'int java.lang.String.length()' on a null object reference"),
            "br.com.meugastos.app.BolhaService#abreMenu0#640", "br.com.meugastos.app.BolhaService#abreMenu#476");
        ok("monta: queda com mensagem segura", Queda.monta("q", "1.0.339", 1765290000L, "main", npe, null, true),
            "q1|tp=q|v=1.0.339|t=1765290000|th=main|ex=NullPointerException|ms=Attempt to invoke virtual method 'int java.lang.String.length()' on a null object reference|pl=BolhaService.abreMenu0:640;BolhaService.abreMenu:476|sr=1");
        Throwable wrap = new RuntimeException("Unable to start service br.com.meugastos.app.BolhaService with Intent { dat=meusgastos://religa?ini=1765290000123 }", com(new SecurityException("FGS type location requires foreground"), "android.app.Service#startForeground#9"));
        ok("monta: erro de fora e causa funda; mensagem da causa", Queda.monta("q", "1.0.339", 5L, "main", wrap, null, false),
            "q1|tp=q|v=1.0.339|t=5|th=main|ex=SecurityException|wr=RuntimeException|ms=FGS type location requires foreground|pl=Service.startForeground:9|sr=0");
        // privacidade: JSONException e NumberFormatException perdem a mensagem (podem trazer texto de corrida)
        Throwable js = com(new RuntimeException("x", new IllegalArgumentException("Value Rua das Flores 12 R$ 22,40 of type java.lang.String")), "x.A#a#1");
        String semMsg = Queda.monta("q", "v", 1L, "main", js, null, false);
        verdade("monta: IllegalArgumentException nao leva mensagem", !semMsg.contains("ms=") && !semMsg.contains("Rua") && !semMsg.contains("22,40"));
        Throwable nf = com(new NumberFormatException("For input string: \"Av Paulista, 1000\""), "x.A#a#1");
        String nfTxt = Queda.monta("q", "v", 1L, "main", nf, null, false);
        verdade("monta: NumberFormatException nao leva mensagem", !nfTxt.contains("Paulista") && !nfTxt.contains("ms="));
        // mesmo com mensagem permitida, valores e números grandes saem
        Throwable npe2 = com(new NullPointerException("campo R$ 45,90 em Rua B 12345"), "x.A#a#1");
        String m2 = Queda.monta("q", "v", 1L, "main", npe2, null, false);
        verdade("monta: valor e numero grande trocados por #", m2.contains("ms=campo # em Rua B #") && !m2.contains("45,90") && !m2.contains("12345"));
        Throwable seguido = com(new IllegalStateException("Service not in foreground"), "br.com.meugastos.app.BolhaService#abreMenu#476");
        ok("monta: erro pego e seguido leva o ponto", Queda.monta("e", "1.0.339", 7L, "main", seguido, "BolhaService.abreMenu", true),
            "q1|tp=e|v=1.0.339|t=7|th=main|ex=IllegalStateException|on=BolhaService.abreMenu|ms=Service not in foreground|pl=BolhaService.abreMenu:476|sr=1");
        verdade("monta: queda nao leva o ponto mesmo se mandarem", !Queda.monta("q", "1", 7L, "main", seguido, "algum.ponto", false).contains("|on="));
        // a mensagem do NPE do Android cabe inteira
        verdade("monta: mensagem tipica de NPE nao e cortada", Queda.monta("q", "1", 1L, "main", npe, null, false).contains("on a null object reference|"));
        ok("monta: tipo desconhecido vira q", Queda.monta("z", "v", 1L, "t", null, null, false), "q1|tp=q|v=v|t=1|th=t|ex=?|pl=|sr=0");
        ok("monta: nome da linha cortado e limpo", Queda.monta("q", "v", 1L, "Thread|com;nome muito muito comprido", null, null, false).split("\\|")[4], "th=Thread com nome muit");

        // ---- fecha: junta o guardado com o estado, sem passar de MAX_TOTAL; o estado nunca e cortado
        String estado = "ac=1|so=1|sv=0|le=1|nb=0|n=2|rb=1";
        ok("fecha: junta", Queda.fecha("q1|tp=q", estado), "q1|tp=q|" + estado);
        ok("fecha: sem estado", Queda.fecha("q1|tp=q", ""), "q1|tp=q");
        ok("fecha: nulos", Queda.fecha(null, null), "");
        StringBuilder gr = new StringBuilder(); for (int i = 0; i < 2000; i++) gr.append('a');
        String cortado = Queda.fecha(gr.toString(), estado);
        ok("fecha: nunca passa do maximo", String.valueOf(cortado.length()), String.valueOf(Queda.MAX_TOTAL));
        verdade("fecha: o estado fica inteiro no fim", cortado.endsWith("|" + estado));
        // o texto completo de uma queda real cabe e tem so o formato esperado
        Throwable real = com(new RuntimeException("x", npe), "android.app.ActivityThread#a#1");
        String cheio = Queda.fecha(Queda.monta("q", "1.0.339", 1765290000L, "main", real, null, true), estado);
        verdade("fecha: queda completa cabe no maximo", cheio.length() <= Queda.MAX_TOTAL);
        verdade("fecha: comeca com a versao do formato", cheio.startsWith("q1|"));
        verdade("fecha: sem quebra de linha", cheio.indexOf('\n') < 0 && cheio.indexOf('\r') < 0);

        // ---- trava de 2 minutos
        long T = 10_000_000L, DOIS = TravaReliga.JANELA_MS;
        ok("janela e de 2 minutos", String.valueOf(DOIS), "120000");
        verdade("trava: primeira vez (nunca religou, nunca caiu) pode", TravaReliga.pode(T, 0, 0));
        verdade("trava: religou ha 10 s nao pode", !TravaReliga.pode(T, T - 10_000, 0));
        verdade("trava: religou ha 119,999 s nao pode", !TravaReliga.pode(T, T - 119_999, 0));
        verdade("trava: religou ha exatamente 2 min pode", TravaReliga.pode(T, T - DOIS, 0));
        verdade("trava: religou ha 5 min pode", TravaReliga.pode(T, T - 300_000, 0));
        verdade("trava: caiu ha 30 s nao pode, mesmo sem religar antes", !TravaReliga.pode(T, 0, T - 30_000));
        verdade("trava: caiu ha 119 s nao pode", !TravaReliga.pode(T, 0, T - 119_000));
        verdade("trava: caiu ha 2 min pode", TravaReliga.pode(T, 0, T - DOIS));
        verdade("trava: religou faz tempo mas caiu agora nao pode", !TravaReliga.pode(T, T - 600_000, T - 1_000));
        verdade("trava: caiu faz tempo mas religou agora nao pode", !TravaReliga.pode(T, T - 1_000, T - 600_000));
        verdade("trava: os dois ha mais de 2 min pode", TravaReliga.pode(T, T - 200_000, T - 500_000));
        verdade("trava: relogio voltou (hora guardada no futuro) nao trava", TravaReliga.pode(T, T + 3_600_000, T + 7_200_000));
        verdade("trava: recente(0) e falso", !TravaReliga.recente(T, 0));
        verdade("trava: recente no mesmo instante e verdadeiro", TravaReliga.recente(T, T));
        // um laco de aberturas a cada 5 s: so a primeira passa em 2 minutos
        long ult = 0; int passaram = 0;
        for (long t = T; t < T + DOIS; t += 5_000) if (TravaReliga.pode(t, ult, 0)) { passaram++; ult = t; }
        ok("trava: laco de aberturas a cada 5 s, so 1 em 2 min", String.valueOf(passaram), "1");
        // depois da janela, passa de novo
        verdade("trava: passa de novo depois dos 2 min", TravaReliga.pode(T + DOIS, ult, 0));

        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " de " + total + " caso(s) falharam");
        if (falhas > 0) System.exit(1);
    }
}
