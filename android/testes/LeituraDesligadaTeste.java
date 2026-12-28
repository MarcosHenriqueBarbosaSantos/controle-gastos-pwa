package br.com.meugastos.app;

/** Casos de LeituraDesligada.java (o aviso "Ligue a leitura das corridas"). Java puro: roda em tests/aba.test.mjs. */
public class LeituraDesligadaTeste {
    static int falhas = 0, total = 0;
    static void sim(String n, boolean v) { total++; if (!v) { falhas++; System.out.println("FALHOU " + n); } else System.out.println("ok " + n); }
    static void nao(String n, boolean v) { sim(n, !v); }
    public static void main(String[] a) {
        long I = 1_800_000_000_000L, T = I + 3_600_000L;
        sim("jornada rodando sem leitura: falta", LeituraDesligada.falta(I, 0, true, false, false, true));
        nao("lendo", LeituraDesligada.falta(I, 0, true, true, false, true));
        nao("sem jornada", LeituraDesligada.falta(0, 0, true, false, false, true));
        nao("pausada", LeituraDesligada.falta(I, T, true, false, false, true));
        nao("usa o print", LeituraDesligada.falta(I, 0, true, false, true, true));
        nao("desligou na aba", LeituraDesligada.falta(I, 0, true, false, false, false));
        nao("app simples, sem leitor", LeituraDesligada.falta(I, 0, false, false, false, true));
        nao("espera o Android iniciar a leitura", LeituraDesligada.avisar(T + 5000, I, T, 0, 0));
        sim("avisa depois da espera", LeituraDesligada.avisar(T + 20000, I, T, 0, 0));
        nao("uma vez por jornada", LeituraDesligada.avisar(T + 90000, I, T, I, T));
        nao("caiu de novo logo depois: espera", LeituraDesligada.avisar(T + 90000, I, T, 0, T));
        sim("caiu de novo bem depois: avisa", LeituraDesligada.avisar(T + 700000, I, T, 0, T));
        sim("jornada nova avisa", LeituraDesligada.avisar(T + 700000, I + 1, T, I, T));
        nao("site antigo", LeituraDesligada.contaAoSite(null, false, I, 0));
        sim("site nao sabe e esta desligada", LeituraDesligada.contaAoSite("n", false, I, 0));
        nao("ja contou nesta jornada", LeituraDesligada.contaAoSite("n", false, I, I));
        nao("site ja mostra desligada", LeituraDesligada.contaAoSite("0", false, I, 0));
        sim("ligou: o aviso sai do site", LeituraDesligada.contaAoSite("0", true, I, I));
        nao("ligada e o site nao sabe: nao interrompe", LeituraDesligada.contaAoSite("n", true, I, 0));
        System.out.println(falhas == 0 ? "Tudo certo: " + total : falhas + " falhas de " + total);
        if (falhas > 0) System.exit(1);
    }
}
