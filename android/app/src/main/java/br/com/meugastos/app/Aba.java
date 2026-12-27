package br.com.meugastos.app;

/**
 * As contas do lugar da aba lateral (e do cartão da oferta) na tela. Java puro (testes/AbaTeste.java); o BolhaService só desenha.
 *
 * Ideias:
 * - O lugar de cima para baixo é guardado como FRAÇÃO da altura da tela (0 a 1), não em pixels: girar o celular ou mudar a tela não
 *   joga a aba para fora.
 * - Zona segura: a parte de baixo da tela (onde ficam "Aceitar" e os botões do Uber/99) nunca fica coberta pela aba nem pelo cartão.
 * - Tudo em pixels aqui; quem chama converte dp para pixel.
 */
final class Aba {
    private Aba() { }

    /** A parte de baixo da tela que fica livre: o botão de aceitar do Uber/99 fica aí. */
    static final float ZONA_SEGURA_BAIXO = 0.30f;
    /** Fração padrão (primeira vez): um pouco acima do meio. */
    static final float FRACAO_PADRAO = 0.38f;

    /** Menor y permitido: abaixo da barra de cima (24 dp). */
    static int yMinimo(float d) { return (int) (24 * d); }

    /** Maior y permitido para a janela da aba: o fundo dela não entra na zona segura. */
    static int yMaximo(int telaAltura, int janelaAltura, float d) {
        int max = (int) (telaAltura * (1f - ZONA_SEGURA_BAIXO)) - janelaAltura;
        return Math.max(yMinimo(d), max);
    }

    static int limitaY(int y, int telaAltura, int janelaAltura, float d) {
        return Math.max(yMinimo(d), Math.min(yMaximo(telaAltura, janelaAltura, d), y));
    }

    /** x da janela da aba: colada na borda direita ou na esquerda. */
    static int xDaBorda(boolean direita, int telaLargura, int janelaLargura) {
        return direita ? Math.max(0, telaLargura - janelaLargura) : 0;
    }

    /** Fração guardada (0 a 1) a partir do y de agora. */
    static float fracaoDoY(int y, int telaAltura) {
        if (telaAltura <= 0) return FRACAO_PADRAO;
        return Math.max(0f, Math.min(1f, y / (float) telaAltura));
    }

    /** y da janela para uma fração guardada; fração inválida (negativa ou NaN) usa a padrão. Sempre dentro da zona segura. */
    static int yDaFracao(float fracao, int telaAltura, int janelaAltura, float d) {
        float f = (Float.isNaN(fracao) || fracao < 0f || fracao > 1f) ? FRACAO_PADRAO : fracao;
        return limitaY(Math.round(f * telaAltura), telaAltura, janelaAltura, d);
    }

    /** Ao soltar: o lado é o da metade da tela onde o dedo soltou. */
    static boolean soltouNaDireita(float toqueX, int telaLargura) { return toqueX > telaLargura / 2f; }

    /**
     * Distância a partir da qual o toque vira arrasto. Tem que ser em dp (não em pixel) e folgada: no carro o celular treme
     * e um toque simples se mexe um pouco. Usa 1,5 vez a folga do Android, com mínimo de 12 dp.
     */
    static float folgaDoToque(float androidSlopPx, float d) { return Math.max(androidSlopPx * 1.5f, 12f * d); }

    static boolean passouDaFolga(float dx, float dy, float folga) { return dx * dx + dy * dy > folga * folga; }

    /** A janela da aba saiu da tela (girou, o app de baixo mexeu na tela...)? Então tem que ser recolocada. */
    static boolean foraDaTela(int x, int y, int janelaLargura, int janelaAltura, int telaLargura, int telaAltura) {
        if (telaLargura <= 0 || telaAltura <= 0) return false;
        return x < 0 || y < 0 || x + janelaLargura > telaLargura || y + janelaAltura > telaAltura;
    }

    /** O cartão da oferta: o fundo dele não pode entrar na zona segura (onde fica "Aceitar"). Se já não cabe, vai para o topo. */
    static int cartaoY(int y, int cartaoAltura, int telaAltura, float d) {
        int max = (int) (telaAltura * (1f - ZONA_SEGURA_BAIXO)) - cartaoAltura;
        return Math.max(0, Math.min(max, y));
    }

    /** Parada por este tempo, a aba fica discreta (um pouco mais fraca, ainda sólida); nunca some de todo. */
    static final long RECOLHE_MS = 6000L;
    static final float ALFA_RECOLHIDA = 0.8f;

    /** O dia de ganhos virou entre as duas leituras? Vale a meia-noite e também as 4 da manhã (cada app de corrida fecha o dia numa hora). */
    static boolean virouODia(long antes, long agora, java.util.TimeZone z) {
        if (antes <= 0 || agora <= antes) return false;
        long a = antes + z.getOffset(antes), b = agora + z.getOffset(agora), dia = 86400000L, quatro = 4 * 3600000L;
        return Math.floorDiv(a, dia) != Math.floorDiv(b, dia) || Math.floorDiv(a - quatro, dia) != Math.floorDiv(b - quatro, dia);
    }
}
