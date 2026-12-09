package br.com.meugastos.app;

/**
 * Quanto da foto da tela fica na foto guardada da oferta: só a janela do app (Uber ou 99), sem a barra de status
 * e sem o app do lado (tela dividida). Java puro (sem Android): o teste roda fora do celular (testes/FotoRecorteTeste.java).
 *
 * Retângulo = {esquerda, topo, direita, baixo} em pixels da foto (a direita e o baixo não entram). null = não recorta, fica a tela inteira.
 */
final class FotoRecorte {
    private FotoRecorte() { }

    /** A janela tem que cobrir pelo menos isto da foto (30%); abaixo disso desconfia e guarda a tela inteira. */
    static final double MIN_AREA = 0.30;
    /** Lado mínimo do recorte, em pixels. */
    static final int MIN_LADO = 100;
    /** Largura da foto guardada (a miniatura), a mesma de antes. */
    static final int LARGURA_GUARDADA = 420;

    /**
     * O recorte final.
     * @param larg, alt   tamanho da foto da tela inteira
     * @param janela      {esq, topo, dir, baixo} da janela do app na tela, ou null se não achou
     * @param barraTopo   altura da barra de status em pixels (0 = não tirar)
     * @param margem      pixels a mais em volta (só dos lados e embaixo; em cima nunca passa da barra de status)
     */
    static int[] recorte(int larg, int alt, int[] janela, int barraTopo, int margem) {
        if (larg <= 0 || alt <= 0 || janela == null || janela.length < 4) return null;
        int e = janela[0], t = janela[1], d = janela[2], b = janela[3];
        if (d <= e || b <= t) return null;                                   // retângulo ao contrário ou vazio
        e = Math.max(0, e); t = Math.max(0, t); d = Math.min(larg, d); b = Math.min(alt, b);   // limita à foto
        if (d <= e || b <= t) return null;                                   // ficou totalmente fora da foto
        int piso = Math.max(0, barraTopo);
        if (t < piso) t = piso;                                              // sem a barra de status
        int m = Math.max(0, margem);
        e = Math.max(0, e - m); d = Math.min(larg, d + m); b = Math.min(alt, b + m);
        t = Math.max(Math.min(t, piso), t - m);                              // a margem não devolve a barra de status
        if (d - e < MIN_LADO || b - t < MIN_LADO) return null;               // janela minúscula
        if ((double) (d - e) * (b - t) < MIN_AREA * (double) larg * alt) return null;   // muito pequena: desconfia
        if (e == 0 && t == 0 && d == larg && b == alt) return null;          // já é a tela inteira
        return new int[]{e, t, d, b};
    }

    /**
     * Quanto encolher a foto para guardar: a mesma conta da tela inteira (largura da TELA, não do recorte), para o recorte
     * nunca ficar com mais pixels do que a tela inteira ficaria. 1 = não mexe.
     */
    static float escala(int larguraDaTela) {
        if (larguraDaTela <= LARGURA_GUARDADA) return 1f;
        return (float) LARGURA_GUARDADA / larguraDaTela;
    }

    /** Pixels da foto guardada (largura x altura depois de encolher), para comparar o recorte com a tela inteira. */
    static long pixelsGuardados(int largura, int altura, int larguraDaTela) {
        float e = escala(larguraDaTela);
        return (long) Math.round(largura * e) * Math.round(altura * e);
    }
}
