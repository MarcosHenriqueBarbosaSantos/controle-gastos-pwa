package br.com.meugastos.app;

import java.util.TimeZone;

/**
 * Casos do convite "Uber aberto. Iniciar a jornada?" (IniciarJornada.java, Java puro):
 *   javac -encoding UTF-8 -d /tmp/t android/app/src/main/java/br/com/meugastos/app/IniciarJornada.java android/testes/IniciarJornadaTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.IniciarJornadaTeste
 */
public class IniciarJornadaTeste {
    static int falhas = 0, total = 0;
    static final long MIN = 60_000L, H = 60 * MIN;
    static final TimeZone SP = TimeZone.getTimeZone("America/Sao_Paulo");

    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static void sim(String nome, boolean v) { ok(nome, String.valueOf(v), "true"); }
    static void nao(String nome, boolean v) { ok(nome, String.valueOf(v), "false"); }

    /** 2026-12-<dia> hora:minuto em São Paulo, em ms. */
    static long t(int dia, int h, int m) {
        java.util.Calendar c = java.util.Calendar.getInstance(SP);
        c.clear(); c.set(2026, java.util.Calendar.DECEMBER, dia, h, m, 0);
        return c.getTimeInMillis();
    }

    // oferecer(agora, app, jIni, ultimoAvisoEm, recusas, ultimaRecusaEm, fuso)
    public static void main(String[] a) {
        long agora = t(9, 9, 0);

        // caso base e troca de app
        sim("Uber abre sem jornada e sem historico", IniciarJornada.oferecer(agora, "Uber", 0, 0, 0, 0, SP));
        sim("99 abre sem jornada", IniciarJornada.oferecer(agora, "99", 0, 0, 0, 0, SP));
        sim("inDrive abre sem jornada", IniciarJornada.oferecer(agora, "inDrive", 0, 0, 0, 0, SP));
        nao("app desconhecido (Waze)", IniciarJornada.oferecer(agora, "Waze", 0, 0, 0, 0, SP));
        nao("sem app (null)", IniciarJornada.oferecer(agora, null, 0, 0, 0, 0, SP));
        // troca de app: convidou pelo Uber ha 5 min, agora abre o 99 -> o limite de 30 min vale para qualquer app
        nao("troca de app: Uber convidou ha 5 min, agora o 99", IniciarJornada.oferecer(agora, "99", 0, agora - 5 * MIN, 0, 0, SP));
        sim("troca de app: Uber convidou ha 30 min, agora o 99", IniciarJornada.oferecer(agora, "99", 0, agora - 30 * MIN, 0, 0, SP));
        ok("titulo Uber", IniciarJornada.titulo("Uber"), "Uber aberto. Iniciar a jornada?");
        ok("titulo 99", IniciarJornada.titulo("99"), "99 aberto. Iniciar a jornada?");
        ok("titulo inDrive", IniciarJornada.titulo("inDrive"), "inDrive aberto. Iniciar a jornada?");

        // jornada rodando ou pausada
        nao("jornada rodando", IniciarJornada.oferecer(agora, "Uber", agora - 2 * H, 0, 0, 0, SP));
        nao("jornada pausada (jIni continua > 0)", IniciarJornada.oferecer(agora, "Uber", agora - 3 * H, 0, 0, 0, SP));

        // limite de 30 min
        nao("convidou ha 1 min", IniciarJornada.oferecer(agora, "Uber", 0, agora - MIN, 0, 0, SP));
        nao("convidou ha 29 min", IniciarJornada.oferecer(agora, "Uber", 0, agora - 29 * MIN, 0, 0, SP));
        sim("convidou ha 30 min", IniciarJornada.oferecer(agora, "Uber", 0, agora - 30 * MIN, 0, 0, SP));
        sim("convidou ha 5 h", IniciarJornada.oferecer(agora, "Uber", 0, agora - 5 * H, 0, 0, SP));
        sim("convite guardado no futuro (relogio mudou) nao trava", IniciarJornada.oferecer(agora, "Uber", 0, agora + H, 0, 0, SP));

        // recusas seguidas hoje
        sim("1 recusa hoje: ainda convida", IniciarJornada.oferecer(agora, "Uber", 0, agora - H, 1, agora - H, SP));
        nao("2 recusas hoje: nao convida", IniciarJornada.oferecer(agora, "Uber", 0, agora - H, 2, agora - H, SP));
        nao("3 recusas hoje: nao convida", IniciarJornada.oferecer(agora, "99", 0, agora - 2 * H, 3, agora - 2 * H, SP));
        nao("2 recusas hoje, a 2a de manha cedo", IniciarJornada.oferecer(t(9, 20, 0), "Uber", 0, t(9, 6, 0), 2, t(9, 6, 5), SP));
        ok("recusasHoje: 0 guardadas", String.valueOf(IniciarJornada.recusasHoje(0, 0, agora, SP)), "0");
        ok("recusasHoje: 2 de hoje", String.valueOf(IniciarJornada.recusasHoje(2, agora - H, agora, SP)), "2");
        ok("somaRecusa: de 0 vai a 1", String.valueOf(IniciarJornada.somaRecusa(0, 0, agora, SP)), "1");
        ok("somaRecusa: de 1 hoje vai a 2", String.valueOf(IniciarJornada.somaRecusa(1, agora - H, agora, SP)), "2");
        ok("somaRecusa: de 2 hoje vai a 3 (nunca passa de 99)", String.valueOf(IniciarJornada.somaRecusa(2, agora - H, agora, SP)), "3");
        ok("somaRecusa: limite 99", String.valueOf(IniciarJornada.somaRecusa(99, agora - H, agora, SP)), "99");

        // virada de dia
        nao("virada: 2 recusas as 23:50, ainda e o mesmo dia as 23:59", IniciarJornada.oferecer(t(9, 23, 59), "Uber", 0, t(9, 23, 0), 2, t(9, 23, 50), SP));
        sim("virada: 2 recusas as 23:50, as 00:05 ja e outro dia e convida", IniciarJornada.oferecer(t(10, 0, 5), "Uber", 0, t(9, 23, 0), 2, t(9, 23, 50), SP));
        ok("virada: somaRecusa recomeca em 1 no dia seguinte", String.valueOf(IniciarJornada.somaRecusa(2, t(9, 23, 50), t(10, 0, 5), SP)), "1");
        ok("virada: recusasHoje 0 no dia seguinte", String.valueOf(IniciarJornada.recusasHoje(2, t(9, 23, 50), t(10, 0, 5), SP)), "0");
        nao("virada: o limite de 30 min atravessa a meia-noite", IniciarJornada.oferecer(t(10, 0, 10), "Uber", 0, t(9, 23, 50), 0, 0, SP));
        sim("virada: 30 min depois da meia-noite libera", IniciarJornada.oferecer(t(10, 0, 20), "Uber", 0, t(9, 23, 50), 0, 0, SP));
        ok("dia: 23:59 de 9", String.valueOf(IniciarJornada.dia(t(9, 23, 59), SP)), "20261209");
        ok("dia: 00:00 de 10", String.valueOf(IniciarJornada.dia(t(10, 0, 0), SP)), "20261210");
        ok("dia: o mesmo instante em UTC muda o dia (por isso o fuso importa)", String.valueOf(IniciarJornada.dia(t(9, 22, 0), TimeZone.getTimeZone("UTC"))), "20261210");

        // constantes e endereco
        ok("endereco do botao", IniciarJornada.URL, "https://meugastos.com.br/?atalho=iniciar");
        ok("constantes: 30 min, 2 recusas, some em 10 min", IniciarJornada.ENTRE_AVISOS_MS / MIN + "/" + IniciarJornada.MAX_RECUSAS + "/" + IniciarJornada.SOME_EM_MS / MIN, "30/2/10");

        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " de " + total + " caso(s) falharam");
        if (falhas > 0) System.exit(1);
    }
}
