package br.com.meugastos.app;

/**
 * A trava contra o laço do "religa" (o app web pede para ligar o botão flutuante a cada abertura; se o botão cair,
 * o app fecha, reabre e pede de novo). Regra: só vale uma vez a cada 2 minutos e nunca com queda nos últimos 2 minutos.
 * Java puro (testes/QuedaTeste.java). Hora que voltou para trás (relógio mudado) não trava: conta como "faz tempo".
 */
final class TravaReliga {
    private TravaReliga() { }

    static final long JANELA_MS = 120_000L;

    /** O instante "antes" (0 = nunca) foi há menos de 2 minutos? */
    static boolean recente(long agora, long antes) { return antes > 0 && agora >= antes && agora - antes < JANELA_MS; }

    /** Pode religar? ultimaReligada: a última vez que um "religa" foi aceito; ultimaQueda: a última queda do app. */
    static boolean pode(long agora, long ultimaReligada, long ultimaQueda) { return !recente(agora, ultimaReligada) && !recente(agora, ultimaQueda); }
}
