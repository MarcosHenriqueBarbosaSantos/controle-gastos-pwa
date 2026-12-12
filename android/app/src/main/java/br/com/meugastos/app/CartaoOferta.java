package br.com.meugastos.app;

import java.util.Locale;

/**
 * Os textos do cartão que aparece sobre o Uber/99/inDrive quando uma corrida toca (BolhaService.mostraCartao).
 * Java puro: o teste roda fora do Android (testes/CartaoOfertaTeste.java). Nenhuma regra de nota aqui:
 * a nota (otima, mediana, ruim) vem pronta de Oferta/Corrida, que seguem js/oferta.js e avaliaOferta (js/motorista.js).
 */
final class CartaoOferta {
    private CartaoOferta() { }

    /** A palavra grande do veredito: Boa, Média ou Ruim (os mesmos nomes do app). Nota que não se conhece vale Média. */
    static String palavra(String geral) { return "otima".equals(geral) ? "Boa" : "ruim".equals(geral) ? "Ruim" : "Média"; }

    /** "R$ 22,40", ou "-R$ 2,10" quando é negativo. */
    static String reais(double v) {
        String n = String.format(new Locale("pt", "BR"), "%,.2f", Math.abs(v));
        return (v < 0 && !n.equals("0,00") ? "-" : "") + "R$ " + n;
    }

    /** "9,4" (uma casa, com vírgula). */
    static String km(double v) { return String.format(Locale.ROOT, "%.1f", v).replace(".", ","); }

    /** O que sobra da corrida depois do custo por km do carro (valor menos custo por km vezes km). NaN quando não dá para saber: sem custo, sem km ou sem valor. */
    static double sobra(double valor, double km, double custoPorKm) {
        if (!(custoPorKm > 0) || !(km > 0) || !(valor > 0)) return Double.NaN;
        return valor - custoPorKm * km;
    }

    /**
     * A linha pequena do cartão, só com o que sobra além do veredito e dos dois números grandes:
     * "Uber · R$ 22,40 · 9,4 km · 22 min · ★ 4,9 · sobra R$ 12,10". O que não tem valor não entra
     * (app vazio, minutos zero, nota vazia, sobra NaN). Valor ou km sem leitura também ficam de fora.
     */
    static String miudo(String app, double valor, double km, double min, String notaPassageiro, double sobra) {
        StringBuilder b = new StringBuilder();
        if (app != null && !app.isEmpty()) b.append(app);
        if (valor > 0) parte(b, reais(valor));
        if (km > 0) parte(b, km(km) + " km");
        if (min > 0) parte(b, (int) min + " min");
        if (notaPassageiro != null && !notaPassageiro.trim().isEmpty()) parte(b, "★ " + notaPassageiro.trim().replace(".", ","));
        if (!Double.isNaN(sobra)) parte(b, "sobra " + reais(sobra));
        return b.toString();
    }
    private static void parte(StringBuilder b, String t) { if (b.length() > 0) b.append(" · "); b.append(t); }
}
