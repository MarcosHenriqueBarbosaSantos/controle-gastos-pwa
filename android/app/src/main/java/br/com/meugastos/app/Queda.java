package br.com.meugastos.app;

/**
 * O texto curto de uma queda (ou de um erro que o app pegou e seguiu), para o app web mostrar ao suporte.
 * Java puro (sem Android): o teste roda fora do celular (testes/QuedaTeste.java).
 *
 * Privacidade: nunca vai texto de corrida, valor ou endereço. Só vão: versão, hora, nome da classe do erro, uma mensagem
 * curta SÓ para tipos de erro que não carregam dados (a lista MSG_SEGURA), com números longos trocados por #, e as
 * primeiras linhas da pilha (classe.método:linha, que são do programa e não da pessoa).
 *
 * Formato (campos separados por "|", cada um "chave=valor"; o app web separa no primeiro "="):
 *   q1|tp=q|v=1.0.339|t=1765290000|th=main|ex=NullPointerException|wr=RuntimeException|ms=...|pl=A.b:10;C.d:20;...|sr=1|ac=1|so=1|sv=0|le=1|nb=0|n=2|rb=1
 *   q1     versão do formato
 *   tp     q = o app caiu; e = erro que o app pegou e seguiu (não derrubou nada)
 *   v      versionName do APK;  t = hora em segundos desde 1970
 *   th     nome da linha de execução;  ex = erro de verdade (a causa mais funda);  wr = o erro de fora, se for outro
 *   on     (só tp=e) em que ponto do programa foi pego
 *   ms     mensagem curta (pode faltar);  pl = pilha: até 5 linhas e, se o programa do app aparece mais fundo, "+" e a primeira dele
 *   sr     1 = o botão flutuante estava rodando na hora da queda
 *   ac     leitura (acessibilidade) ligada;  so = pode aparecer sobre outros apps;  sv = botão rodando agora;  le = leitor ativo agora;  nb = avisos do banco liberados
 *   n      quantas quedas desde que o app foi instalado (até 99);  rb = quantas vezes o "religa" foi barrado pela trava
 */
final class Queda {
    private Queda() { }

    static final int MAX_TOTAL = 700, MAX_MSG = 120, MAX_FRAMES = 5;
    static final String PACOTE = "br.com.meugastos.app.";

    /** Erros cuja mensagem só fala do programa/do Android, nunca do conteúdo (os outros, como JSON e número mal escrito, perdem a mensagem). */
    private static final java.util.Set<String> MSG_SEGURA = new java.util.HashSet<>(java.util.Arrays.asList(
        "NullPointerException", "ClassCastException", "IllegalStateException", "UnsupportedOperationException", "ConcurrentModificationException",
        "ArithmeticException", "NegativeArraySizeException", "IndexOutOfBoundsException", "ArrayIndexOutOfBoundsException", "StringIndexOutOfBoundsException",
        "SecurityException", "BadTokenException", "ForegroundServiceStartNotAllowedException", "InvalidForegroundServiceTypeException",
        "MissingForegroundServiceTypeException", "ForegroundServiceDidNotStartInTimeException", "RemoteServiceException", "NotFoundException",
        "ActivityNotFoundException", "OutOfMemoryError", "StackOverflowError"));

    /** Campo do próprio programa (versão, nome de classe, método, linha): uma linha só, sem "|" nem ";" nem caracteres de controle; corta em max. Números ficam (a linha da pilha precisa deles). */
    static String simples(String s, int max) {
        if (s == null) return "";
        String r = s.replaceAll("[\\p{Cntrl}|;]+", " ").replaceAll("\\s+", " ").trim();
        return r.length() > max ? r.substring(0, max).trim() : r;
    }

    /** Texto que pode ter dado da pessoa (a mensagem do erro): como simples, mas valores em reais e números de 3 dígitos ou mais viram #. */
    static String limpa(String s, int max) {
        if (s == null) return "";
        return simples(s.replaceAll("(?i)r\\$\\s*[\\d.,]+", "#").replaceAll("\\d{3,}", "#"), max);
    }

    /** A causa mais funda (com proteção contra laço na cadeia de causas). */
    static Throwable raiz(Throwable t) {
        Throwable r = t; int n = 0;
        while (r != null && r.getCause() != null && r.getCause() != r && n++ < 12) r = r.getCause();
        return r == null ? t : r;
    }

    /** "br.com.meugastos.app.BolhaService$3" -> "BolhaService$3"; "android.os.Handler" -> "Handler". */
    static String nomeCurto(String classe) {
        if (classe == null || classe.isEmpty()) return "?";
        int i = classe.lastIndexOf('.');
        return i >= 0 ? classe.substring(i + 1) : classe;
    }

    static boolean mensagemSegura(Throwable t) { return t != null && MSG_SEGURA.contains(t.getClass().getSimpleName()); }

    static String frame(StackTraceElement e) {
        return nomeCurto(e.getClassName()) + "." + e.getMethodName() + ":" + (e.getLineNumber() > 0 ? String.valueOf(e.getLineNumber()) : "?");
    }

    /** As 5 primeiras linhas da pilha; se nenhuma é do programa do app mas há uma mais fundo, ela vem no fim com "+". */
    static String pilha(Throwable t) {
        if (t == null) return "";
        StackTraceElement[] st = t.getStackTrace();
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < st.length && i < MAX_FRAMES; i++) { if (i > 0) b.append(';'); b.append(simples(frame(st[i]), 60)); }
        boolean temNosso = false;
        for (int i = 0; i < st.length && i < MAX_FRAMES; i++) if (st[i].getClassName().startsWith(PACOTE)) temNosso = true;
        if (!temNosso) for (int i = MAX_FRAMES; i < st.length; i++) if (st[i].getClassName().startsWith(PACOTE)) { b.append(";+").append(simples(frame(st[i]), 60)); break; }
        return b.toString();
    }

    /**
     * O texto guardado na hora (sem o "estado", que entra na entrega). tipo: "q" (caiu) ou "e" (pegou e seguiu).
     * onde: em que ponto foi pego (só para tipo "e"; um nome fixo do programa, nunca texto de pessoa).
     */
    static String monta(String tipo, String versao, long epochSeg, String linha, Throwable t, String onde, boolean servicoRodava) {
        Throwable r = raiz(t);
        StringBuilder b = new StringBuilder("q1|tp=").append("e".equals(tipo) ? "e" : "q")
            .append("|v=").append(simples(versao, 16)).append("|t=").append(epochSeg)
            .append("|th=").append(simples(linha, 20));
        b.append("|ex=").append(r == null ? "?" : simples(r.getClass().getSimpleName(), 50));
        if (t != null && r != t) b.append("|wr=").append(simples(t.getClass().getSimpleName(), 50));
        if ("e".equals(tipo) && onde != null) b.append("|on=").append(simples(onde, 40));
        if (mensagemSegura(r)) { String m = limpa(r.getMessage(), MAX_MSG); if (!m.isEmpty()) b.append("|ms=").append(m); }
        b.append("|pl=").append(pilha(r));
        b.append("|sr=").append(servicoRodava ? 1 : 0);
        return b.toString();
    }

    /** Junta o texto guardado com o estado de agora (já no formato "ac=1|so=1|..."), sem passar de MAX_TOTAL: o que sobra é cortado do guardado. */
    static String fecha(String guardado, String estado) {
        String g = guardado == null ? "" : guardado, e = estado == null ? "" : estado;
        String tudo = e.isEmpty() ? g : g + "|" + e;
        if (tudo.length() <= MAX_TOTAL) return tudo;
        int sobra = MAX_TOTAL - (e.isEmpty() ? 0 : e.length() + 1);
        if (sobra < 0) sobra = 0;
        g = g.length() > sobra ? g.substring(0, sobra) : g;
        return e.isEmpty() ? g : g + "|" + e;
    }
}
