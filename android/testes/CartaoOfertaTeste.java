package br.com.meugastos.app;

/**
 * Casos dos textos do cartão da oferta (CartaoOferta.java, Java puro, sem classes de mentira):
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/CartaoOferta.java android/testes/CartaoOfertaTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.CartaoOfertaTeste
 */
public class CartaoOfertaTeste {
    static int falhas = 0, total = 0;
    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }

    public static void main(String[] a) {
        // o veredito em uma palavra
        ok("palavra otima", CartaoOferta.palavra("otima"), "Boa");
        ok("palavra mediana", CartaoOferta.palavra("mediana"), "Média");
        ok("palavra ruim", CartaoOferta.palavra("ruim"), "Ruim");
        ok("palavra nula vale Media", CartaoOferta.palavra(null), "Média");
        ok("palavra vazia vale Media", CartaoOferta.palavra(""), "Média");
        ok("palavra desconhecida vale Media", CartaoOferta.palavra("xis"), "Média");
        // a mesma palavra da nota que o Corrida calcula (Boa/Média/Ruim, não "Compensou")
        Corrida.Veredito v = Corrida.veredito(22.4, 9.4, 22, new double[]{1.76, 2}, new double[]{35, 50}, new double[]{0.7, 1});
        ok("palavra segue o veredito do Corrida (boa)", CartaoOferta.palavra(v.geral), "Boa");
        v = Corrida.veredito(10, 8, 25, new double[]{1.76, 2}, new double[]{35, 50}, new double[]{0.7, 1});
        ok("palavra segue o veredito do Corrida (ruim)", CartaoOferta.palavra(v.geral), "Ruim");
        // dinheiro e km
        ok("reais", CartaoOferta.reais(22.4), "R$ 22,40");
        ok("reais com milhar", CartaoOferta.reais(1234.5), "R$ 1.234,50");
        ok("reais negativo", CartaoOferta.reais(-2.1), "-R$ 2,10");
        ok("reais zero negativo vira zero", CartaoOferta.reais(-0.001), "R$ 0,00");
        ok("km uma casa", CartaoOferta.km(9.44), "9,4");
        // sobra
        ok("sobra normal", String.valueOf(Math.round(CartaoOferta.sobra(22.4, 9.4, 1.0) * 100) / 100.0), "13.0");
        ok("sobra negativa", String.valueOf(Math.round(CartaoOferta.sobra(10, 8, 1.5) * 100) / 100.0), "-2.0");
        ok("sobra sem custo", String.valueOf(CartaoOferta.sobra(22.4, 9.4, 0)), "NaN");
        ok("sobra sem km", String.valueOf(CartaoOferta.sobra(22.4, 0, 1.0)), "NaN");
        // a linha pequena
        ok("miudo completo", CartaoOferta.miudo("Uber", 22.4, 9.4, 22, "4.92", 13.0), "Uber · R$ 22,40 · 9,4 km · 22 min · ★ 4,92 · sobra R$ 13,00");
        ok("miudo sem app, sem nota e sem sobra", CartaoOferta.miudo("", 22.4, 9.4, 22, "", Double.NaN), "R$ 22,40 · 9,4 km · 22 min");
        ok("miudo sem minutos", CartaoOferta.miudo("99", 14.5, 5.1, 0, null, Double.NaN), "99 · R$ 14,50 · 5,1 km");
        ok("miudo sobra negativa aparece", CartaoOferta.miudo("inDrive", 10, 8, 25, "", -2.0), "inDrive · R$ 10,00 · 8,0 km · 25 min · sobra -R$ 2,00");
        ok("miudo nota so com espacos some", CartaoOferta.miudo("Uber", 10, 8, 25, "  ", Double.NaN), "Uber · R$ 10,00 · 8,0 km · 25 min");
        ok("miudo vazio", CartaoOferta.miudo("", 0, 0, 0, "", Double.NaN), "");
        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " DE " + total + " FALHARAM");
        if (falhas > 0) System.exit(1);
    }
}
