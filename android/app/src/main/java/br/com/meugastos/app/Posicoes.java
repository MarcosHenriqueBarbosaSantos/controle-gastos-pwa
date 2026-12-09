package br.com.meugastos.app;

import java.util.ArrayList;

/**
 * As últimas posições da jornada, só em memória, para saber se a pessoa está parada. Java puro (testes/JornadaEsquecidaTeste.java).
 * Usada só na linha principal (a localização e o relógio do BolhaService rodam nela): sem sincronização.
 *
 * O Android só entrega posição quando a pessoa anda 25 m ou mais (BolhaService.ligaGps), então parada = poucas posições.
 * Por isso "parado" usa a última posição de antes da janela como ponto de partida: se ela é de 40 minutos atrás e nada
 * chegou depois, a pessoa não saiu do lugar. Sem nenhuma posição antes da janela (a jornada ou o GPS começou há pouco), não se sabe: false.
 */
final class Posicoes {
    static final int MAX = 256;
    static final long RETER_MS = 15L * 60_000L;   // quanto de histórico guardar (mais que a janela de "parado", que hoje é de 5 min)
    private final ArrayList<double[]> l = new ArrayList<>();   // {instante ms, lat, lng}, em ordem de chegada

    void limpa() { l.clear(); }
    boolean vazio() { return l.isEmpty(); }
    int tamanho() { return l.size(); }

    void anota(long t, double lat, double lng) {
        if (Double.isNaN(lat) || Double.isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
        l.add(new double[]{t, lat, lng});
        // a segunda posição já serve de ponto de partida de qualquer janela de 15 min a partir de agora: a primeira sobra
        while (l.size() >= 2 && l.get(1)[0] <= t - RETER_MS) l.remove(0);
        while (l.size() > MAX) l.remove(0);
    }

    /** Parado: nenhuma posição da janela (mais a de partida) está a mais de raioM da posição mais recente. */
    boolean parado(long agora, long janelaMs, double raioM) {
        double inicio = agora - janelaMs;
        int ancora = -1, ultima = -1;
        for (int i = 0; i < l.size(); i++) {
            double t = l.get(i)[0];
            if (t > agora) continue;                 // posição "do futuro" (relógio mudou): ignora
            ultima = i;
            if (t <= inicio) ancora = i;
        }
        if (ancora < 0 || ultima < 0) return false;  // sem posição de antes da janela: não dá para afirmar
        double[] u = l.get(ultima);
        for (int i = ancora; i <= ultima; i++) {
            double[] p = l.get(i);
            if (p[0] > agora) continue;
            if (metros(p[1], p[2], u[1], u[2]) > raioM) return false;
        }
        return true;
    }

    /** Distância em metros entre dois pontos (haversine). */
    static double metros(double la1, double ln1, double la2, double ln2) {
        double r = 6371000, f1 = Math.toRadians(la1), f2 = Math.toRadians(la2);
        double df = f2 - f1, dl = Math.toRadians(ln2 - ln1);
        double a = Math.sin(df / 2) * Math.sin(df / 2) + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) * Math.sin(dl / 2);
        return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
    }
}
