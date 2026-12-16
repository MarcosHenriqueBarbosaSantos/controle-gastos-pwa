package br.com.meugastos.app;

/** Casos de AceitaAuto.java (marcar sozinho a oferta aceita). Só precisa de AceitaAuto.java e Navegacao.java:
 *  javac -d /tmp/aa android/app/src/main/java/br/com/meugastos/app/AceitaAuto.java android/app/src/main/java/br/com/meugastos/app/Navegacao.java android/testes/AceitaAutoTeste.java && java -cp /tmp/aa br.com.meugastos.app.AceitaAutoTeste */
public class AceitaAutoTeste {
    static int falhas = 0, total = 0;
    static void igual(String n, long obtido, long esperado) {
        total++;
        if (obtido != esperado) { falhas++; System.out.println("FALHOU " + n + ": esperado " + esperado + ", obtido " + obtido); } else System.out.println("ok " + n);
    }
    public static void main(String[] a) {
        AceitaAuto x = new AceitaAuto();
        // oferta -> navegacao: marca a oferta, uma vez so
        x.ofertaNova(100, "Uber", 1000, true);
        igual("oferta -> navegacao em 40 s marca", x.navegacao("Uber", true, 41000), 100);
        igual("navegacao seguinte nao marca de novo", x.navegacao("Uber", true, 45000), 0);

        // oferta -> oferta -> navegacao: marca so a ultima
        x = new AceitaAuto();
        x.ofertaNova(1, "Uber", 1000, true);
        x.ofertaNova(2, "Uber", 20000, true);
        igual("duas ofertas seguidas: marca a ultima", x.navegacao("Uber", true, 30000), 2);
        igual("e so uma vez", x.navegacao("Uber", true, 31000), 0);

        // oferta -> sumiu: nada marcado
        x = new AceitaAuto();
        x.ofertaNova(5, "99", 1000, true);
        x.ofertaContinua(4000);
        igual("oferta sumiu e nada apareceu", 0, 0);

        // navegacao sem oferta anterior
        x = new AceitaAuto();
        igual("navegacao sem oferta antes", x.navegacao("Uber", true, 5000), 0);

        // prazo de 90 s contado da ultima vez que a oferta foi vista
        x = new AceitaAuto();
        x.ofertaNova(7, "Uber", 0, true);
        x.ofertaContinua(60000);
        igual("dentro dos 90 s depois da ultima vez", x.navegacao("Uber", true, 140000), 7);
        x = new AceitaAuto();
        x.ofertaNova(8, "Uber", 0, true);
        igual("passou de 90 s", x.navegacao("Uber", true, 91000), 0);

        // outro app, corrida ja rodando antes, e desfazer
        x = new AceitaAuto();
        x.ofertaNova(9, "Uber", 1000, true);
        igual("navegacao do 99 nao marca oferta do Uber", x.navegacao("99", true, 5000), 0);
        x = new AceitaAuto();
        x.navegacao("Uber", true, 1000);
        x.ofertaNova(10, "Uber", 10000, true);
        igual("havia navegacao do app antes da oferta", x.navegacao("Uber", true, 15000), 0);
        x = new AceitaAuto();
        x.ofertaNova(11, "Uber", 1000, true);
        x.jaMarcada(11);
        igual("botao Aceitei ja marcou", x.navegacao("Uber", true, 5000), 0);
        x = new AceitaAuto();
        x.ofertaNova(12, "Uber", 1000, true);
        igual("marca", x.navegacao("Uber", true, 5000), 12);
        x.desfeita(12);
        igual("depois de Nao aceitei nao marca de novo", x.navegacao("Uber", true, 8000), 0);
        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " DE " + total + " FALHARAM");
        if (falhas > 0) System.exit(1);
    }
}
