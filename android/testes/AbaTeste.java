package br.com.meugastos.app;

/**
 * Casos de Aba.java (lugar da aba lateral e zona segura). Java puro:
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/Aba.java android/testes/AbaTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.AbaTeste
 */
public class AbaTeste {
    static int falhas = 0, total = 0;
    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static void sim(String n, boolean v) { ok(n, String.valueOf(v), "true"); }
    static void nao(String n, boolean v) { ok(n, String.valueOf(v), "false"); }
    static void igual(String n, int obtido, int esperado) { ok(n, String.valueOf(obtido), String.valueOf(esperado)); }

    public static void main(String[] a) {
        float d = 3f;                 // celular comum: 3 pixels por dp
        int W = 1080, H = 2400, jh = (int) (96 * d), jw = (int) (48 * d);

        // ---- zona segura: o fundo da aba nunca passa de 70% da altura
        int max = Aba.yMaximo(H, jh, d);
        igual("y maximo = 70% da tela menos a janela", max, (int) (H * 0.70f) - jh);
        igual("y alem do limite volta ao limite", Aba.limitaY(2300, H, jh, d), max);
        igual("y no meio fica como esta", Aba.limitaY(900, H, jh, d), 900);
        igual("y negativo vai para a barra de cima", Aba.limitaY(-50, H, jh, d), (int) (24 * d));
        igual("tela baixa demais: nunca abaixo do minimo", Aba.yMaximo(300, jh, d), (int) (24 * d));

        // ---- lado
        igual("borda direita", Aba.xDaBorda(true, W, jw), W - jw);
        igual("borda esquerda", Aba.xDaBorda(false, W, jw), 0);
        igual("janela maior que a tela nao fica negativa", Aba.xDaBorda(true, 100, 200), 0);
        sim("soltou na metade direita", Aba.soltouNaDireita(700, W));
        nao("soltou na metade esquerda", Aba.soltouNaDireita(300, W));
        nao("soltou no meio exato vai para a esquerda", Aba.soltouNaDireita(540, W));

        // ---- fracao guardada: girar o celular mantem o lugar relativo
        float f = Aba.fracaoDoY(960, H);
        ok("fracao de 960 em 2400", String.valueOf(f), "0.4");
        int emPe = Aba.yDaFracao(f, H, jh, d);
        int deitado = Aba.yDaFracao(f, 1080, jh, d);   // deitado: 1080 de altura
        igual("em pe volta ao mesmo y", emPe, 960);
        sim("deitado fica dentro da tela e da zona segura", deitado >= (int) (24 * d) && deitado + jh <= (int) (1080 * 0.70f) || deitado == Aba.yMaximo(1080, jh, d));
        igual("fracao invalida usa a padrao", Aba.yDaFracao(-1f, H, jh, d), Aba.limitaY(Math.round(Aba.FRACAO_PADRAO * H), H, jh, d));
        igual("fracao NaN usa a padrao", Aba.yDaFracao(Float.NaN, H, jh, d), Aba.limitaY(Math.round(Aba.FRACAO_PADRAO * H), H, jh, d));
        igual("fracao 0.95 (guardada antes da zona segura) sobe para o limite", Aba.yDaFracao(0.95f, H, jh, d), max);
        ok("altura zero nao quebra", String.valueOf(Aba.fracaoDoY(100, 0)), String.valueOf(Aba.FRACAO_PADRAO));

        // ---- folga do toque (em dp, folgada)
        float folga = Aba.folgaDoToque(8 * d, d);           // slop do Android ~8 dp
        sim("folga >= 12 dp", folga >= 12 * d);
        nao("tremida de 6 dp no carro ainda e toque", Aba.passouDaFolga(6 * d, 0, folga));
        nao("tremida diagonal de 5 dp ainda e toque", Aba.passouDaFolga(5 * d, 5 * d, folga));
        sim("arrastar 30 dp e arrasto", Aba.passouDaFolga(0, 30 * d, folga));
        sim("folga de celular de tela pequena (1 pixel por dp) ainda tem 12", Aba.folgaDoToque(8f, 1f) >= 12f);

        // ---- recolocar se saiu da tela
        nao("aba no lugar", Aba.foraDaTela(W - jw, 900, jw, jh, W, H));
        sim("aba depois de girar (x antigo fora)", Aba.foraDaTela(W - jw, 900, jw, jh, 1080, 540 * 2) && Aba.foraDaTela(2300, 100, jw, jh, 2400, 1080));
        sim("aba abaixo da tela", Aba.foraDaTela(0, H, jw, jh, W, H));
        nao("tela desconhecida nao dispara", Aba.foraDaTela(5000, 5000, jw, jh, 0, 0));

        // ---- cartao da oferta nao cobre o botao de aceitar
        int ch = (int) (140 * d);
        igual("cartao no alto fica onde esta", Aba.cartaoY((int) (36 * d), ch, H, d), (int) (36 * d));
        igual("cartao arrastado para baixo sobe ate a zona segura", Aba.cartaoY(2000, ch, H, d), (int) (H * 0.70f) - ch);
        igual("cartao alto demais vai para o topo", Aba.cartaoY(500, 2000, H, d), 0);
        igual("cartao com detalhes abertos sobe junto", Aba.cartaoY((int) (36 * d), (int) (900 * d), H, d), Math.max(0, (int) (H * 0.70f) - (int) (900 * d)));

        // ---- o dia de ganhos virou?
        java.util.TimeZone sp = java.util.TimeZone.getTimeZone("America/Sao_Paulo"); long h = 3600000L, noite = 1798340400000L - 0;   // 27/12/2026 00:00 em Sao Paulo
        sim("23:50 para 00:20 virou", Aba.virouODia(noite - h / 6, noite + h / 3, sp));
        sim("01:00 para 04:30 virou (dia que fecha as 4)", Aba.virouODia(noite + h, noite + 4 * h + h / 2, sp));
        nao("10:00 para 22:00 e o mesmo dia", Aba.virouODia(noite + 10 * h, noite + 22 * h, sp));
        nao("sem leitura antes", Aba.virouODia(0, noite, sp));

        System.out.println(total - falhas + " de " + total + " passaram");
        if (falhas > 0) System.exit(1);
    }
}
