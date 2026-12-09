package br.com.meugastos.app;

import java.util.TimeZone;

/**
 * Casos do "&ganhos=..." do convite de iniciar jornada (GanhosHoje.java, Java puro):
 *   javac -encoding UTF-8 -d /tmp/t android/app/src/main/java/br/com/meugastos/app/IniciarJornada.java android/app/src/main/java/br/com/meugastos/app/GanhosHoje.java android/testes/GanhosHojeTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.GanhosHojeTeste
 */
public class GanhosHojeTeste {
    static int falhas = 0, total = 0;
    static final long MIN = 60_000L, H = 60 * MIN;
    static final TimeZone SP = TimeZone.getTimeZone("America/Sao_Paulo");

    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static long t(int dia, int h, int m) {
        java.util.Calendar c = java.util.Calendar.getInstance(SP);
        c.clear(); c.set(2026, java.util.Calendar.DECEMBER, dia, h, m, 0);
        return c.getTimeInMillis();
    }
    static String par(long agora, double[] v, long[] em) { return GanhosHoje.parametro(agora, SP, v, em); }

    public static void main(String[] a) {
        long agora = t(9, 10, 0);
        // ordem do vetor: Uber, 99, inDrive
        ok("dois apps lidos hoje", par(agora, new double[]{223.48, 27.04, 0}, new long[]{t(9, 8, 0), t(9, 9, 0), 0}), "&ganhos=Uber%3A223.48%3B99%3A27.04");
        ok("so o 99", par(agora, new double[]{0, 27.04, 0}, new long[]{0, t(9, 9, 0), 0}), "&ganhos=99%3A27.04");
        ok("inDrive sozinho", par(agora, new double[]{0, 0, 5.5}, new long[]{0, 0, t(9, 7, 0)}), "&ganhos=inDrive%3A5.50");
        ok("tres apps", par(agora, new double[]{1, 2, 3}, new long[]{agora, agora, agora}), "&ganhos=Uber%3A1.00%3B99%3A2.00%3BinDrive%3A3.00");
        ok("sem leitura nenhuma: sem parametro", par(agora, new double[]{0, 0, 0}, new long[]{0, 0, 0}), "");
        ok("lido ontem nao vale", par(agora, new double[]{223.48, 27.04, 0}, new long[]{t(8, 22, 0), t(8, 23, 59), 0}), "");
        ok("ontem + hoje: so o de hoje", par(agora, new double[]{223.48, 27.04, 0}, new long[]{t(8, 22, 0), t(9, 9, 0), 0}), "&ganhos=99%3A27.04");
        ok("virada do dia (00:00 de hoje vale)", par(t(9, 0, 5), new double[]{10, 0, 0}, new long[]{t(9, 0, 1), 0, 0}), "&ganhos=Uber%3A10.00");
        ok("virada do dia (23:59 de ontem nao vale)", par(t(9, 0, 5), new double[]{10, 0, 0}, new long[]{t(8, 23, 59), 0, 0}), "");
        ok("valor zero ou negativo nao sai", par(agora, new double[]{0, -3, 0}, new long[]{agora, agora, agora}), "");
        ok("arredonda para zero nao sai", par(agora, new double[]{0.004, 0, 0}, new long[]{agora, 0, 0}), "");
        ok("acima do teto nao sai", par(agora, new double[]{20001, 20000, 0}, new long[]{agora, agora, 0}), "&ganhos=99%3A20000.00");
        ok("hora de leitura zerada (nunca lido) nao sai", par(agora, new double[]{50, 0, 0}, new long[]{0, 0, 0}), "");
        ok("NaN nao sai", par(agora, new double[]{Double.NaN, 0, 0}, new long[]{agora, 0, 0}), "");
        ok("virgula nunca: ponto decimal mesmo em locale pt-BR", localeBr(agora), "&ganhos=Uber%3A223.48");
        ok("sem gliq (total bruto de hoje)", String.valueOf(par(agora, new double[]{223.48, 27.04, 0}, new long[]{agora, agora, 0}).contains("gliq")), "false");
        ok("lista crua (formato do BolhaService)", GanhosHoje.lista(agora, SP, new double[]{223.48, 27.04, 0}, new long[]{agora, agora, 0}), "Uber:223.48;99:27.04");
        ok("so o parametro ganhos (sem rua, sem nome)", par(agora, new double[]{223.48, 0, 0}, new long[]{agora, 0, 0}).replaceAll("[A-Za-z0-9.%&=]", ""), "");
        // o convite junta a URL do atalho com o parametro
        ok("URL do convite com ganhos", IniciarJornada.URL + par(agora, new double[]{223.48, 27.04, 0}, new long[]{agora, agora, 0}), "https://meugastos.com.br/?atalho=iniciar&ganhos=Uber%3A223.48%3B99%3A27.04");
        ok("URL do convite sem ganhos continua igual", IniciarJornada.URL + par(agora, new double[]{0, 0, 0}, new long[]{0, 0, 0}), "https://meugastos.com.br/?atalho=iniciar");
        ok("vetores curtos nao quebram", GanhosHoje.lista(agora, SP, new double[]{5}, new long[]{agora}), "Uber:5.00");

        System.out.println((total - falhas) + "/" + total + " ok" + (falhas > 0 ? ", " + falhas + " FALHARAM" : ""));
        if (falhas > 0) System.exit(1);
    }
    static String localeBr(long agora) {
        java.util.Locale ant = java.util.Locale.getDefault();
        try { java.util.Locale.setDefault(new java.util.Locale("pt", "BR")); return par(agora, new double[]{223.48, 0, 0}, new long[]{agora, 0, 0}); }
        finally { java.util.Locale.setDefault(ant); }
    }
}
