package br.com.meugastos.app;

/**
 * Casos do recorte da foto da oferta (FotoRecorte.java, Java puro):
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/FotoRecorte.java android/testes/FotoRecorteTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.FotoRecorteTeste
 */
public class FotoRecorteTeste {
    static int falhas = 0, total = 0;
    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static void verdade(String nome, boolean v) { ok(nome, String.valueOf(v), "true"); }
    static String s(int[] r) { return r == null ? "null" : r[0] + "," + r[1] + "," + r[2] + "," + r[3]; }

    public static void main(String[] a) {
        final int W = 1080, H = 2400, BARRA = 80;
        // tela cheia: a janela é a tela toda; só a barra de status sai
        ok("tela cheia: tira so a barra de status", s(FotoRecorte.recorte(W, H, new int[]{0, 0, W, H}, BARRA, 0)), "0,80,1080,2400");
        ok("tela cheia sem barra para tirar: nao recorta", s(FotoRecorte.recorte(W, H, new int[]{0, 0, W, H}, 0, 0)), "null");
        // tela dividida (um em cima, outro embaixo): a janela de baixo e a de cima
        ok("dividida: app de baixo", s(FotoRecorte.recorte(W, H, new int[]{0, 1200, W, H}, BARRA, 0)), "0,1200,1080,2400");
        ok("dividida: app de cima perde a barra", s(FotoRecorte.recorte(W, H, new int[]{0, 0, W, 1200}, BARRA, 0)), "0,80,1080,1200");
        ok("dividida lado a lado (paisagem)", s(FotoRecorte.recorte(2400, 1080, new int[]{1200, 0, 2400, 1080}, 0, 0)), "1200,0,2400,1080");
        // fora dos limites: limita ao tamanho da foto
        ok("passa da direita e de baixo", s(FotoRecorte.recorte(W, H, new int[]{540, 600, 1500, 3000}, BARRA, 0)), "540,600,1080,2400");
        ok("negativo na esquerda e em cima", s(FotoRecorte.recorte(W, H, new int[]{-50, -30, 1000, 2000}, BARRA, 0)), "0,80,1000,2000");
        ok("totalmente fora", s(FotoRecorte.recorte(W, H, new int[]{2000, 100, 3000, 2000}, BARRA, 0)), "null");
        // invalido
        ok("sem janela", s(FotoRecorte.recorte(W, H, null, BARRA, 0)), "null");
        ok("retangulo ao contrario", s(FotoRecorte.recorte(W, H, new int[]{800, 800, 100, 100}, BARRA, 0)), "null");
        ok("vazio", s(FotoRecorte.recorte(W, H, new int[]{100, 100, 100, 900}, BARRA, 0)), "null");
        ok("vetor curto", s(FotoRecorte.recorte(W, H, new int[]{0, 0}, BARRA, 0)), "null");
        ok("foto sem tamanho", s(FotoRecorte.recorte(0, 0, new int[]{0, 0, 10, 10}, 0, 0)), "null");
        // janela minuscula
        ok("janela minuscula (lado < 100)", s(FotoRecorte.recorte(W, H, new int[]{10, 10, 60, 2000}, 0, 0)), "null");
        ok("janela pequena (< 30% da tela)", s(FotoRecorte.recorte(W, H, new int[]{0, 0, 500, 1000}, 0, 0)), "null");
        ok("janela de 30% passa", s(FotoRecorte.recorte(W, H, new int[]{0, 0, W, 720}, 0, 0)), "0,0,1080,720");
        ok("janela de 29% nao passa", s(FotoRecorte.recorte(W, H, new int[]{0, 0, W, 700}, 0, 0)), "null");
        // margem: nos lados e embaixo; em cima nunca devolve a barra de status
        ok("margem dos lados e de baixo", s(FotoRecorte.recorte(W, H, new int[]{100, 600, 900, 2000}, BARRA, 20)), "80,580,920,2020");
        ok("margem nao devolve a barra", s(FotoRecorte.recorte(W, H, new int[]{0, 0, W, 1200}, BARRA, 30)), "0,80,1080,1230");
        ok("margem limitada a foto", s(FotoRecorte.recorte(W, H, new int[]{0, 600, W, H}, BARRA, 50)), "0,550,1080,2400");
        ok("margem negativa vale zero", s(FotoRecorte.recorte(W, H, new int[]{100, 600, 900, 2000}, BARRA, -20)), "100,600,900,2000");
        ok("barra negativa vale zero", s(FotoRecorte.recorte(W, H, new int[]{0, 0, W, 1200}, -5, 0)), "0,0,1080,1200");

        // proporcao / tamanho guardado: o recorte nunca tem mais pixels que a tela inteira
        ok("escala tela grande", String.valueOf(FotoRecorte.escala(1080)), String.valueOf(420f / 1080));
        ok("escala tela pequena nao amplia", String.valueOf(FotoRecorte.escala(360)), "1.0");
        long inteira = FotoRecorte.pixelsGuardados(W, H, W);
        int[][] casos = {{0, 80, W, H}, {0, 1200, W, H}, {0, 80, W, 1200}, {540, 0, W, H}, {0, 0, 540, H}};
        for (int[] c : casos) {
            long rec = FotoRecorte.pixelsGuardados(c[2] - c[0], c[3] - c[1], W);
            verdade("pixels do recorte " + s(c) + " <= tela inteira", rec <= inteira);
        }
        verdade("recorte lado a lado (so metade da largura) guarda menos que a tela", FotoRecorte.pixelsGuardados(540, 2400, W) < inteira);
        // o erro que a escala pela largura do RECORTE teria dado (por isso a escala usa a largura da tela)
        verdade("escala pela largura do recorte aumentaria", (long) Math.round(540 * (420f / 540)) * Math.round(2400 * (420f / 540)) > inteira);

        System.out.println(falhas == 0 ? "\nTodos os " + total + " casos passaram." : "\n" + falhas + " de " + total + " falharam.");
        if (falhas > 0) System.exit(1);
    }
}
