package br.com.meugastos.app;

import java.util.TimeZone;

/**
 * O convite "Uber aberto. Iniciar a jornada?": quando o Uber, o 99 ou o inDrive vem para a frente e NÃO há jornada rodando.
 * Só convida; nunca inicia sozinho. Java puro (sem Android): o teste roda fora do celular (testes/IniciarJornadaTeste.java).
 *
 * Regra: sem jornada (jIni = 0; pausada também é jornada), app de corrida conhecido, e
 *  - no máximo um convite a cada 30 minutos;
 *  - nunca se a pessoa já dispensou o convite 2 vezes seguidas HOJE (a contagem zera na virada do dia e quando uma jornada começa).
 * "Dia" = o dia no fuso do celular.
 */
final class IniciarJornada {
    private IniciarJornada() { }

    static final long ENTRE_AVISOS_MS = 30L * 60_000L;   // um convite a cada 30 min
    static final int MAX_RECUSAS = 2;                     // dispensou 2 vezes seguidas no mesmo dia: não convida mais hoje
    static final long SOME_EM_MS = 10L * 60_000L;         // sem toque, o convite some em 10 min
    static final String URL = "https://meugastos.com.br/?atalho=iniciar";
    static final String ROTULO = "Iniciar";

    /** Só os três apps lidos pelo LeitorService (nomes de Navegacao.appDoPacote). */
    static boolean appConhecido(String app) { return "Uber".equals(app) || "99".equals(app) || "inDrive".equals(app); }

    /** "Uber aberto. Iniciar a jornada?" (com o nome do app certo). */
    static String titulo(String app) { return app + " aberto. Iniciar a jornada?"; }

    /** O dia no fuso dado, como número AAAAMMDD (para comparar "é o mesmo dia?"). */
    static int dia(long ms, TimeZone fuso) {
        java.util.Calendar c = java.util.Calendar.getInstance(fuso == null ? TimeZone.getDefault() : fuso);
        c.setTimeInMillis(ms);
        return c.get(java.util.Calendar.YEAR) * 10000 + (c.get(java.util.Calendar.MONTH) + 1) * 100 + c.get(java.util.Calendar.DAY_OF_MONTH);
    }

    /** Quantas recusas seguidas valem hoje: as guardadas, se a última foi hoje; senão 0 (virada de dia). */
    static int recusasHoje(int recusas, long ultimaRecusaEm, long agora, TimeZone fuso) {
        if (recusas <= 0 || ultimaRecusaEm <= 0) return 0;
        return dia(ultimaRecusaEm, fuso) == dia(agora, fuso) ? recusas : 0;
    }

    /** A contagem depois de mais uma recusa agora (recomeça em 1 se as anteriores eram de outro dia). */
    static int somaRecusa(int recusas, long ultimaRecusaEm, long agora, TimeZone fuso) {
        return Math.min(99, recusasHoje(recusas, ultimaRecusaEm, agora, fuso) + 1);
    }

    /**
     * Posta o convite agora?
     * @param app o app que veio para a frente ("Uber", "99", "inDrive"); qualquer outro = não
     * @param jIni começo da jornada guardada no celular (0 = nenhuma)
     * @param ultimoAvisoEm hora (ms) do último convite; 0 = nenhum
     * @param recusas / ultimaRecusaEm as recusas seguidas guardadas e a hora da última
     */
    static boolean oferecer(long agora, String app, long jIni, long ultimoAvisoEm, int recusas, long ultimaRecusaEm, TimeZone fuso) {
        if (!appConhecido(app)) return false;
        if (jIni > 0) return false;                                                         // já há jornada (rodando ou pausada)
        if (ultimoAvisoEm > 0 && agora >= ultimoAvisoEm && agora - ultimoAvisoEm < ENTRE_AVISOS_MS) return false;   // máximo 1 a cada 30 min (relógio que voltou não trava)
        if (recusasHoje(recusas, ultimaRecusaEm, agora, fuso) >= MAX_RECUSAS) return false;  // já recusou 2 vezes hoje
        return true;
    }
}
