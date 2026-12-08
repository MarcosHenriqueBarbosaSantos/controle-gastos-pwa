package br.com.meugastos.app;

/**
 * Casos da corrida aberta na aba lateral (Corrida.java): se compensou, a marca "Leitura errada" e o nome da foto na galeria.
 * Corrida.java é Java puro: não precisa de classes de mentira (só o caso de paridade com Oferta.le precisa, por causa do org.json de Oferta.java):
 *   javac -d /tmp/t -cp <classes de mentira> android/app/src/main/java/br/com/meugastos/app/Corrida.java android/app/src/main/java/br/com/meugastos/app/Oferta.java android/testes/CorridaTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.CorridaTeste
 * Os casos de veredito têm o mesmo resultado de avaliaOferta (js/motorista.js) com as faixas padrão: km 1,76 a 2; hora 35 a 50; min 0,7 a 1.
 * Formato do esperado: geral|cor km|cor hora|cor min|por km|por hora|por min   ("-" = sem dado).
 */
public class CorridaTeste {
    static int falhas = 0, total = 0;
    static final double[] FK = {1.76, 2}, FH = {35, 50}, FM = {0.7, 1};

    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static String num(double v) { return v < 0 ? "-" : String.valueOf(v); }
    static void veredito(String nome, double valor, double km, double min, String esperado) {
        Corrida.Veredito v = Corrida.veredito(valor, km, min, FK, FH, FM);
        String obtido = v == null ? "null" : v.geral + "|" + (v.cKm == null ? "-" : v.cKm) + "|" + (v.cHora == null ? "-" : v.cHora) + "|" + (v.cMin == null ? "-" : v.cMin) + "|" + num(v.porKm) + "|" + num(v.porHora) + "|" + num(v.porMin);
        ok(nome, obtido, esperado);
    }

    public static void main(String[] a) {
        // se compensou (iguais a avaliaOferta de js/motorista.js)
        veredito("tudo otimo", 22.4, 9.4, 22, "otima|otima|otima|otima|2.38|61.09|1.02");
        veredito("tudo ruim", 10, 8, 25, "ruim|ruim|ruim|ruim|1.25|24.0|0.4");
        veredito("misturado (km otimo, hora e min ruins)", 30, 10, 60, "mediana|otima|ruim|ruim|3.0|30.0|0.5");
        veredito("sem minutos: so o km conta", 14.5, 5.1, 0, "otima|otima|-|-|2.84|-|-");
        veredito("exatamente na faixa de cima e otima", 12, 6, 12, "otima|otima|otima|otima|2.0|60.0|1.0");
        veredito("exatamente na faixa de baixo e ruim", 17.6, 10, 30, "mediana|ruim|mediana|ruim|1.76|35.2|0.59");
        veredito("meio a meio", 20, 10, 24, "mediana|otima|otima|mediana|2.0|50.0|0.83");
        veredito("sem valor", 0, 5, 5, "null");
        veredito("sem km", 10, 0, 5, "null");
        // as frases
        ok("frase otima", Corrida.frase("otima"), "Compensou");
        ok("frase mediana", Corrida.frase("mediana"), "Mais ou menos");
        ok("frase ruim", Corrida.frase("ruim"), "Não compensou");
        ok("frase vazia", Corrida.frase(""), "Mais ou menos");
        // a conta do cartao e a da aba lateral dao a mesma nota (Oferta.le e Corrida.veredito)
        String tela = "UberX\nR$ 22,40\n4 min (1,2 km)\nRua A, 10\n18 min (8,2 km)\nRua B, 20\nAceitar";
        Oferta of = Oferta.le(tela, "Uber", FK, FH, FM);
        Corrida.Veredito dela = of == null ? null : Corrida.veredito(of.valor, of.km, of.min, FK, FH, FM);
        ok("mesma nota do cartao", dela == null ? "null" : dela.geral + "|" + dela.cKm + "|" + dela.cHora + "|" + dela.cMin, of == null ? "null" : of.geral + "|" + of.cKm + "|" + of.cHora + "|" + of.cMin);
        // Leitura errada: a lista de horarios marcados
        ok("marca uma", Corrida.marca("", 100, true, 150), "100");
        ok("marca outra", Corrida.marca("100", 200, true, 150), "100,200");
        ok("marcar de novo nao repete e vai para o fim", Corrida.marca("100,200", 100, true, 150), "200,100");
        ok("desmarca", Corrida.marca("100,200,300", 200, false, 150), "100,300");
        ok("desmarcar o que nao esta nao muda", Corrida.marca("100", 999, false, 150), "100");
        ok("lista nula", Corrida.marca(null, 5, true, 150), "5");
        ok("lixo na lista e ignorado", Corrida.marca("abc,,100, 200 ,-5,0", 300, true, 150), "100,200,300");
        ok("passou do maximo: saem os mais velhos", Corrida.marca("1,2,3", 4, true, 3), "2,3,4");
        ok("horario zero ou negativo nao entra", Corrida.marca("1", 0, true, 150) + "/" + Corrida.marca("1", -7, true, 150), "1/1");
        ok("tem: sim", String.valueOf(Corrida.tem("100,200", 200)), "true");
        ok("tem: nao", String.valueOf(Corrida.tem("100,200", 20)), "false");
        ok("tem: 2 nao e 200 nem 20", String.valueOf(Corrida.tem("200,20", 2)), "false");
        ok("tem: lista nula", String.valueOf(Corrida.tem(null, 5)), "false");
        ok("tem: horario zero", String.valueOf(Corrida.tem("0", 0)), "false");
        // o nome da foto na galeria: o mesmo para a mesma corrida (tocar de novo nao repete); fuso fixo para o teste valer em qualquer maquina
        java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("America/Sao_Paulo"));
        long t = java.time.ZonedDateTime.of(2026, 12, 8, 14, 30, 5, 0, java.time.ZoneId.of("America/Sao_Paulo")).toInstant().toEpochMilli();
        ok("nome na galeria", Corrida.nomeNaGaleria(t), "corrida-2026-12-08-143005.jpg");
        ok("nome na galeria igual na segunda vez", Corrida.nomeNaGaleria(t), Corrida.nomeNaGaleria(t));
        ok("corridas de horarios diferentes tem nomes diferentes", String.valueOf(Corrida.nomeNaGaleria(t).equals(Corrida.nomeNaGaleria(t + 1000))), "false");
        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " de " + total + " caso(s) falharam");
        if (falhas > 0) System.exit(1);
    }
}
