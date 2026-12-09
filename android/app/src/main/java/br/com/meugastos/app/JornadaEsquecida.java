package br.com.meugastos.app;

/**
 * A jornada que a pessoa esqueceu aberta: quando perguntar "quer encerrar?". Nunca encerra sozinho, só pergunta.
 * Java puro (sem Android): o teste roda fora do celular (testes/JornadaEsquecidaTeste.java).
 *
 * Definições:
 *  - último uso = o último instante em que o LeitorService viu uma janela do Uber, do 99 ou do inDrive (ou leu oferta/ganho),
 *    ou em que a jornada começou/voltou da pausa (o que for mais recente).
 *  - parado = sem deslocamento maior que 150 m nos últimos 5 minutos (Posicoes.java).
 * Regra: jornada rodando e não pausada, leitor ativo, E
 *    com localização: sem Uber/99/inDrive há 10 min E parado há 5 min;
 *    sem localização: sem Uber/99/inDrive há 30 min (o critério "parado" não vale).
 * A notificação tem o botão "Encerrar às HH:MM" (abre o site com auto=1: encerra na hora, com Desfazer) e o toque no corpo (o site pergunta).
 * No máximo uma notificação a cada 2 horas por jornada. Relógio que voltou para trás não notifica.
 */
final class JornadaEsquecida {
    private JornadaEsquecida() { }

    static final long SEM_APP_MS = 10L * 60_000L;          // sem Uber/99/inDrive (com localização)
    static final long SEM_APP_SEM_LOCAL_MS = 30L * 60_000L; // sem Uber/99/inDrive (sem localização)
    static final long PARADO_MS = 5L * 60_000L;            // parado há
    static final double RAIO_M = 150;                       // "parado" = nunca passou disso
    static final long LIMITE_MS = 2L * 3_600_000L;         // uma notificação a cada 2 h por jornada

    static final String TITULO = "Sua jornada ainda está aberta";
    static final String URL_BASE = "https://meugastos.com.br/?atalho=fimjornada&fimj=";
    static final String AUTO = "&auto=1";   // o botão: o site encerra na hora (com Desfazer por 10 s); sem isso, o site pergunta

    /** O instante a partir do qual se conta "sem Uber/99": o último uso, ou o começo da jornada se não houve uso depois dele. */
    static long referencia(long jIni, long ultimoUso) { return Math.max(jIni, ultimoUso); }

    /**
     * Posta a notificação agora?
     * @param ultimoAvisoEm hora (ms) da última notificação DESTA jornada; 0 = nenhuma
     * @param temLocalizacao há posições guardadas desta jornada (senão, vale a regra de 60 min)
     * @param parado resultado de Posicoes.parado (só conta com temLocalizacao)
     */
    static boolean notificar(long agora, long jIni, long jPausaIni, long ultimoUso, boolean leitorAtivo,
                             boolean temLocalizacao, boolean parado, long ultimoAvisoEm) {
        if (jIni <= 0 || jPausaIni > 0) return false;          // sem jornada ou pausada: nada acontece
        if (!leitorAtivo) return false;                         // sem o leitor não dá para saber se usou o Uber/99
        long ref = referencia(jIni, ultimoUso);
        if (ref > agora) return false;                          // relógio voltou para trás: não adivinha
        long semApp = agora - ref;
        boolean passou = temLocalizacao ? (semApp >= SEM_APP_MS && parado) : semApp >= SEM_APP_SEM_LOCAL_MS;
        if (!passou) return false;
        if (ultimoAvisoEm > 0 && agora >= ultimoAvisoEm && agora - ultimoAvisoEm < LIMITE_MS) return false;   // máximo 1 a cada 2 h
        return true;
    }

    /**
     * A notificação que está no ar deve sumir? Sim se a jornada acabou, foi pausada, é outra jornada,
     * ou a pessoa usou o Uber/99 depois do aviso.
     */
    static boolean deveSumir(long jIni, long jPausaIni, long avisoJornadaIni, long usoAtual, long usoDoAviso) {
        return jIni <= 0 || jPausaIni > 0 || avisoJornadaIni != jIni || usoAtual > usoDoAviso;
    }

    /** "HH:MM" (24 h) do instante, no fuso dado. */
    static String hora(long ms, java.util.TimeZone fuso) {
        java.util.Calendar c = java.util.Calendar.getInstance(fuso == null ? java.util.TimeZone.getDefault() : fuso);
        c.setTimeInMillis(ms);
        return String.format(java.util.Locale.ROOT, "%02d:%02d", c.get(java.util.Calendar.HOUR_OF_DAY), c.get(java.util.Calendar.MINUTE));
    }

    /** Houve app de corrida depois do começo da jornada? Se não, o "último uso" é só o começo dela e não serve de hora de fim (o site também o ignora). */
    static boolean temUso(long jIni, long ultimoUso) { return ultimoUso > jIni; }

    static String texto(long ultimoUso, java.util.TimeZone fuso) {
        return "Você parou de usar o Uber e o 99 às " + hora(ultimoUso, fuso) + ". Toque para encerrar.";
    }

    /** O texto do corpo: com a hora do último uso se houve uso nesta jornada; senão, sem inventar hora. */
    static String texto(long jIni, long ultimoUso, java.util.TimeZone fuso) {
        return temUso(jIni, ultimoUso) ? texto(ultimoUso, fuso) : "Nenhum app de corrida foi aberto há um tempo. Toque para encerrar.";
    }

    /** O rótulo do botão: "Encerrar às HH:MM" (hora do último uso) ou "Encerrar agora" se não houve uso depois do começo da jornada. */
    static String rotuloEncerrar(long jIni, long ultimoUso, java.util.TimeZone fuso) {
        return temUso(jIni, ultimoUso) ? "Encerrar às " + hora(ultimoUso, fuso) : "Encerrar agora";
    }

    /** O endereço que o toque abre: só dígitos depois de "fimj=" (o último uso em milissegundos). */
    static String url(long ultimoUso) { return URL_BASE + Math.max(0, ultimoUso); }

    /** O endereço do botão Encerrar: o mesmo, mais &auto=1. */
    static String urlAuto(long ultimoUso) { return url(ultimoUso) + AUTO; }
}
