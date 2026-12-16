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
        // leitura de relance: sinal junto da cor, total em uma palavra, "faltou"
        ok("simbolo boa", CartaoOferta.simbolo("otima"), "▲");
        ok("simbolo ruim", CartaoOferta.simbolo("ruim"), "▼");
        ok("simbolo media", CartaoOferta.simbolo("mediana"), "◆");
        ok("simbolo nulo vale media", CartaoOferta.simbolo(null), "◆");
        ok("veredito com sinal", CartaoOferta.veredito("otima", 9.4, 22), "▲ Boa");
        ok("veredito ruim com sinal", CartaoOferta.veredito("ruim", 8, 25), "▼ Ruim");
        ok("veredito sem km nao finge", CartaoOferta.veredito("otima", 0, 22), "? Incompleta");
        ok("veredito sem minutos nao finge", CartaoOferta.veredito("ruim", 8, 0), "? Incompleta");
        ok("faltou nada", CartaoOferta.faltou(9.4, 22), "");
        ok("faltou km", CartaoOferta.faltou(0, 22), "faltou km");
        ok("faltou min", CartaoOferta.faltou(9.4, 0), "faltou min");
        ok("faltou os dois", CartaoOferta.faltou(0, 0), "faltou km e min");
        ok("faltou com NaN", CartaoOferta.faltou(Double.NaN, 22), "faltou km");
        ok("por km", CartaoOferta.porKmTexto(22.4, 9.4), "R$ 2,38");
        ok("por km sem km", CartaoOferta.porKmTexto(22.4, 0), "faltou km");
        ok("por hora", CartaoOferta.porHoraTexto(22, 22), "R$ 60,00");
        ok("por hora sem minutos", CartaoOferta.porHoraTexto(22, 0), "faltou min");
        ok("total", CartaoOferta.total(22.4, 9.4, 22), "Total · R$ 22,40 · 9,4 km · 22 min");
        ok("total sem km", CartaoOferta.total(22.4, 0, 22), "Total · R$ 22,40 · faltou km · 22 min");
        ok("total sem minutos", CartaoOferta.total(22.4, 9.4, 0), "Total · R$ 22,40 · 9,4 km · faltou min");
        ok("total arredonda minutos", CartaoOferta.total(22.4, 9.4, 21.6), "Total · R$ 22,40 · 9,4 km · 22 min");
        ok("linha do historico", CartaoOferta.linhaDoHistorico("Uber", 22.4, 9.4, 22), "Uber · R$ 22,40 · 9,4 km · 22 min");
        ok("linha do historico sem km", CartaoOferta.linhaDoHistorico("99", 14.5, 0, 12), "99 · R$ 14,50 · faltou km · 12 min");
        ok("composicao", CartaoOferta.composicao(1.2, 8.2), "Busca 1,2 km + viagem 8,2 km");
        ok("composicao sem busca", CartaoOferta.composicao(0, 8.2), "");
        ok("prazo fechado e curto", String.valueOf(CartaoOferta.prazoMs(false)), "6000");
        ok("prazo aberto e maior", String.valueOf(CartaoOferta.prazoMs(true)), "15000");
        ok("letra nunca abaixo de 16", String.valueOf(CartaoOferta.letra(12, 0.6f)), "16.0");
        ok("letra cresce com a escala", String.valueOf(CartaoOferta.letra(30, 1.5f)), "45.0");
        ok("icone embarque", CartaoOferta.rotuloComIcone("Embarque"), "● Embarque");
        ok("icone destino", CartaoOferta.rotuloComIcone("Destino"), "▼ Destino");
        ok("medida embarque", CartaoOferta.medida("Embarque", 6, 3.0), "Buscar 6 min · 3,0 km");
        ok("medida destino", CartaoOferta.medida("Destino", 22, 8.2), "Viagem 22 min · 8,2 km");
        ok("medida so km", CartaoOferta.medida("Destino", 0, 8.2), "Viagem 8,2 km");
        ok("medida sem leitura", CartaoOferta.medida("Embarque", 0, 0), "Buscar: sem leitura");
        ok("endereco curto", CartaoOferta.enderecoCurto("Rua das Violetas, 158, Hortolândia"), "Rua das Violetas, 158");
        ok("endereco sem virgula", CartaoOferta.enderecoCurto("Av. Brasil"), "Av. Brasil");
        ok("endereco nulo", CartaoOferta.enderecoCurto(null), "");
        ok("endereco muito longo corta", String.valueOf(CartaoOferta.enderecoCurto("Avenida Governador Doutor Fulano de Tal Siqueira, 1000").length()), "38");
        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " DE " + total + " FALHARAM");
        if (falhas > 0) System.exit(1);
    }
}
