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
    // ---- Leitura de relance (decidir em 2 segundos) ----

    /** O sinal que vai junto da cor (quem não distingue cor, ou com sol forte, lê a forma): ▲ boa, ◆ média, ▼ ruim. */
    static String simbolo(String nota) { return "otima".equals(nota) ? "▲" : "ruim".equals(nota) ? "▼" : "◆"; }

    /** A leitura veio sem km (ou sem valor)? Nesse caso o R$/km não existe e não se mostra número. */
    static boolean semKm(double km) { return !(km > 0); }
    /** A leitura veio sem minutos? Nesse caso o R$/h não existe. */
    static boolean semMin(double min) { return !(min > 0); }
    /** "faltou km", "faltou min" ou "faltou km e min"; vazio quando a leitura veio inteira. */
    static String faltou(double km, double min) {
        boolean k = semKm(km), m = semMin(min);
        return k && m ? "faltou km e min" : k ? "faltou km" : m ? "faltou min" : "";
    }

    /** A palavra do veredito com o sinal: "▲ Boa". Leitura incompleta não ganha veredito (o número enganaria): "? Incompleta". */
    static String veredito(String geral, double km, double min) {
        if (semKm(km) || semMin(min)) return "? Incompleta";
        return simbolo(geral) + " " + palavra(geral);
    }

    /** R$/km para mostrar: "R$ 2,38", ou "faltou km" (nunca um número inventado). */
    static String porKmTexto(double valor, double km) { return semKm(km) || !(valor > 0) ? "faltou km" : reais(valor / km); }
    /** R$/h para mostrar: "R$ 61,09", ou "faltou min". */
    static String porHoraTexto(double valor, double min) { return semMin(min) || !(valor > 0) ? "faltou min" : reais(valor / min * 60); }

    /**
     * O total da corrida numa linha só: "Total · R$ 22,40 · 9,4 km · 22 min". "Total" quer dizer busca + viagem
     * (é com esse km e esse tempo que sai o R$/km e o R$/h). O que falta vira "faltou km" / "faltou min".
     */
    static String total(double valor, double km, double min) {
        StringBuilder b = new StringBuilder("Total");
        if (valor > 0) parte(b, reais(valor));
        parte(b, semKm(km) ? "faltou km" : km(km) + " km");
        parte(b, semMin(min) ? "faltou min" : (int) Math.round(min) + " min");
        return b.toString();
    }

    /** A linha curta do histórico: "Uber · R$ 22,40 · 9,4 km · 22 min" (o app na frente, o mesmo total do cartão). */
    static String linhaDoHistorico(String app, double valor, double km, double min) {
        StringBuilder b = new StringBuilder();
        if (app != null && !app.isEmpty()) b.append(app);
        if (valor > 0) parte(b, reais(valor));
        parte(b, semKm(km) ? "faltou km" : km(km) + " km");
        parte(b, semMin(min) ? "faltou min" : (int) Math.round(min) + " min");
        return b.toString();
    }

    /** "Busca 1,2 km + viagem 8,2 km" (nos detalhes, para conferir de onde vem o total). Vazio se a busca não foi lida. */
    static String composicao(double buscaKm, double viagemKm) {
        if (!(buscaKm > 0) || !(viagemKm > 0)) return "";
        return "Busca " + km(buscaKm) + " km + viagem " + km(viagemKm) + " km";
    }

    /** Quanto o cartão fica na tela sem toque: poucos segundos fechado; mais tempo se a pessoa abriu os detalhes. */
    static final long PRAZO_FECHADO_MS = 8000L, PRAZO_ABERTO_MS = 15000L;
    static long prazoMs(boolean detalhesAbertos) { return detalhesAbertos ? PRAZO_ABERTO_MS : PRAZO_FECHADO_MS; }

    /** Tamanho mínimo de letra no cartão e na lista (sp). A letra nunca fica abaixo disso, nem com o cartão pequeno. */
    static final float LETRA_MINIMA_SP = 16f;
    static float letra(float sp, float escala) { return Math.max(LETRA_MINIMA_SP, sp * escala); }

    private static void parte(StringBuilder b, String t) { if (b.length() > 0) b.append(" · "); b.append(t); }
}
