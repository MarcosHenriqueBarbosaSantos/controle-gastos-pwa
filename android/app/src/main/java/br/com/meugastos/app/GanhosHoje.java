package br.com.meugastos.app;

import java.util.TimeZone;

/**
 * O total de HOJE por app (Uber, 99, inDrive) que a bolinha já leu na tela de ganhos, para o convite "Iniciar a jornada?"
 * e o botão Iniciar abrirem o site com "&ganhos=Uber:223.48;99:27.04" (o site pergunta "Você já ganhou algo hoje?").
 * É o total bruto do dia que o app de corrida mostra: NÃO leva "gliq=1" (esse é só para ganhos já contados desta jornada).
 * Só vale o que foi lido HOJE (dia no fuso do celular). Sem valor lido hoje, não sai nada. Nunca leva rua nem nome.
 * Java puro (sem Android): o teste roda fora do celular (testes/GanhosHojeTeste.java). O guarda no celular é GanhosHojeGuarda.java.
 */
final class GanhosHoje {
    private GanhosHoje() { }

    static final String[] APPS = {"Uber", "99", "inDrive"};   // a mesma ordem de BolhaService.APPS_LIDOS e de BolhaActivity
    static final double MAX = 20000;                          // o mesmo teto da leitura (achaGanhoTexto)

    /** Este valor lido em lidoEm (ms) vale como "ganho de hoje" em agora? (maior que zero, dentro do teto e do mesmo dia) */
    static boolean vale(double valor, long lidoEm, long agora, TimeZone fuso) {
        if (!(valor > 0) || valor > MAX || lidoEm <= 0) return false;
        return IniciarJornada.dia(lidoEm, fuso) == IniciarJornada.dia(agora, fuso);
    }

    /** "Uber:223.48;99:27.04" (ponto decimal, 2 casas) só com os apps lidos hoje; "" se nenhum. Mesmo formato de BolhaService.textoDosGanhos. */
    static String lista(long agora, TimeZone fuso, double[] valores, long[] lidoEm) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < APPS.length && i < valores.length && i < lidoEm.length; i++) {
            if (!vale(valores[i], lidoEm[i], agora, fuso)) continue;
            String v = String.format(java.util.Locale.ROOT, "%.2f", valores[i]);
            if (v.equals("0.00")) continue;   // R$ 0,004 arredonda para zero: não é ganho
            if (b.length() > 0) b.append(';');
            b.append(APPS[i]).append(':').append(v);
        }
        return b.toString();
    }

    /** O pedaço da URL: "&ganhos=Uber%3A223.48%3B99%3A27.04" (igual a Uri.encode do Android para estes caracteres) ou "" sem valor. */
    static String parametro(long agora, TimeZone fuso, double[] valores, long[] lidoEm) {
        String l = lista(agora, fuso, valores, lidoEm);
        return l.isEmpty() ? "" : "&ganhos=" + l.replace(":", "%3A").replace(";", "%3B");
    }
}
