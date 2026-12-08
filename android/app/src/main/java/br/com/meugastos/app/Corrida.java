package br.com.meugastos.app;

/**
 * Contas puras da corrida aberta na aba lateral: se compensou (mesma regra de avaliaOferta, js/motorista.js)
 * e a lista de corridas marcadas como "Leitura errada". Java puro: o teste roda fora do Android (testes/CorridaTeste.java).
 * A marca "Leitura errada" fica só neste celular, numa lista própria (não entra em Oferta.texto nem em Coleta).
 */
final class Corrida {
    private Corrida() { }

    /** Quantas marcas "Leitura errada" ficam guardadas (as mais velhas saem primeiro), o mesmo tanto de ofertas guardadas. */
    static final int MAX_MARCAS = 150;

    /** O resultado: nota geral e a cor de cada medida (otima, mediana ou ruim); -1 quando não dá para calcular. */
    static final class Veredito {
        String geral, cKm, cHora, cMin;
        double porKm, porHora = -1, porMin = -1;
    }

    /**
     * Igual a avaliaOferta (js/motorista.js): ruim até a faixa de baixo, ótima a partir da faixa de cima.
     * faixas: {ruim até, ótima a partir de} de cada medida. null sem valor ou sem km. Sem minutos, só o R$/km conta.
     */
    static Veredito veredito(double valor, double km, double min, double[] fk, double[] fh, double[] fm) {
        if (!(valor > 0) || !(km > 0)) return null;
        Veredito v = new Veredito();
        v.porKm = r2(valor / km); v.cKm = cor(v.porKm, fk);
        if (min > 0) { v.porHora = r2(valor / (min / 60.0)); v.porMin = r2(valor / min); v.cHora = cor(v.porHora, fh); v.cMin = cor(v.porMin, fm); }
        boolean todasOtimas = true, todasRuins = true;
        for (String c : new String[]{v.cKm, v.cHora, v.cMin}) { if (c == null) continue; if (!c.equals("otima")) todasOtimas = false; if (!c.equals("ruim")) todasRuins = false; }
        v.geral = todasOtimas ? "otima" : todasRuins ? "ruim" : "mediana";
        return v;
    }

    /** A frase curta da nota: Compensou, Mais ou menos ou Não compensou. */
    static String frase(String geral) { return "otima".equals(geral) ? "Compensou" : "ruim".equals(geral) ? "Não compensou" : "Mais ou menos"; }

    private static String cor(double v, double[] f) { return v <= f[0] ? "ruim" : v >= f[1] ? "otima" : "mediana"; }
    private static double r2(double v) { return Math.round(v * 100) / 100.0; }

    /* ---------- lista de horários marcados ("123,456"): Leitura errada ---------- */

    /** Põe (on) ou tira (!on) o horário t da lista. Sem repetir; passou de max, saem os mais velhos (do começo). */
    static String marca(String lista, long t, boolean on, int max) {
        java.util.ArrayList<Long> l = ler(lista);
        l.remove(Long.valueOf(t));
        if (on && t > 0) l.add(t);
        while (l.size() > max) l.remove(0);
        StringBuilder b = new StringBuilder();
        for (long x : l) { if (b.length() > 0) b.append(','); b.append(x); }
        return b.toString();
    }
    static boolean tem(String lista, long t) { return t > 0 && ler(lista).contains(t); }
    private static java.util.ArrayList<Long> ler(String lista) {
        java.util.ArrayList<Long> l = new java.util.ArrayList<>();
        if (lista == null) return l;
        for (String p : lista.split(",")) { try { long x = Long.parseLong(p.trim()); if (x > 0 && !l.contains(x)) l.add(x); } catch (NumberFormatException ignorado) { } }
        return l;
    }

    /** O nome do arquivo na galeria: "corrida-2026-12-08-143005.jpg", o mesmo para a mesma corrida (não repete). */
    static String nomeNaGaleria(long t) { return "corrida-" + new java.text.SimpleDateFormat("yyyy-MM-dd-HHmmss", java.util.Locale.ROOT).format(new java.util.Date(t)) + ".jpg"; }
}
