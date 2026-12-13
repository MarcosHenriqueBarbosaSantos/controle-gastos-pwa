package br.com.meugastos.app;

/**
 * Casos do texto que a Coleta manda ao servidor (ColetaTexto.java, Java puro): fica valor, km, minutos, nota e app; sai rua, número, CEP e bairro.
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/ColetaTexto.java android/testes/ColetaTextoTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.ColetaTextoTeste
 */
public class ColetaTextoTeste {
    static int falhas = 0, total = 0;
    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado.replace("\n", "|") + "\n  obtido:   " + obtido.replace("\n", "|")); }
        else System.out.println("ok " + nome);
    }
    static void sem(String nome, String obtido, String... proibidos) {
        total++;
        for (String p : proibidos) if (obtido.toLowerCase().contains(p.toLowerCase())) { falhas++; System.out.println("FALHOU " + nome + ": ainda tem '" + p + "' em: " + obtido.replace("\n", "|")); return; }
        System.out.println("ok " + nome);
    }
    public static void main(String[] a) {
        String oferta = "UberX\nR$ 22,40\n4 min (1,2 km)\nRua das Violetas, 158, Hortolândia\n18 min (8,2 km)\nAv. Alexandre Mackenzie, 755 - Jaguaré, São Paulo - SP, 05322-200\nVerificado\n4,92 ★\nSelecionar";
        String l = ColetaTexto.limpa(oferta);
        ok("oferta: fica o que ajuda a leitura", l, "UberX\nR$ 22,40\n4 min (1,2 km)\n18 min (8,2 km)\nVerificado\n4,92 ★\nSelecionar");
        sem("oferta: sem rua nem numero nem CEP", l, "Violetas", "Alexandre", "158", "755", "05322", "Hortolândia", "Jaguaré");
        // endereço colado depois do par tempo/distância
        ok("endereco colado depois do par", ColetaTexto.limpa("(7 min 1,8 km) Rua das Violetas, 158"), "(7 min 1,8 km)");
        ok("estrada e rodovia", ColetaTexto.limpa("33 min • 12.4 km • Est. de R$1,78/km\nEstrada do Rio Abaixo, 3000\nRodovia Anhanguera, Km 32"), "33 min • 12.4 km • Est. de R$1,78/km");
        ok("bairro e cidade sem rua saem (nao tem valor nem medida)", ColetaTexto.limpa("Jardim Represa\nMairiporã\nR$ 10,00"), "R$ 10,00");
        ok("CEP solto sai", ColetaTexto.limpa("R$ 9,50 CEP 05322-200"), "R$ 9,50 CEP");
        ok("R$ depois da rua na mesma linha fica", ColetaTexto.limpa("Rua A, 10 R$ 5,00"), "R$ 5,00");
        ok("numero de casa sai, km nao", ColetaTexto.limpa("R$ 8,00, 12\n3,5 km, 10 min"), "R$ 8,00\n3,5 km, 10 min");
        ok("valor com virgula nao e numero de casa", ColetaTexto.limpa("Total, R$ 11,08"), "Total, R$ 11,08");
        ok("avenida abreviada", ColetaTexto.limpa("2 min (500 m) Av. Paulista, 1000"), "2 min (500 m)");
        ok("praca com acento", ColetaTexto.limpa("5 min 2 km Praça da Sé, 10"), "5 min 2 km");
        ok("nulo e vazio", ColetaTexto.limpa(null) + "|" + ColetaTexto.limpa("  \n "), "|");
        // tela de navegacao (nao vai mesmo, mas se for limpa nao pode levar rua)
        sem("navegacao: sem rua", ColetaTexto.limpa("Siga para o norte\nAv. Alexandre Mackenzie\n300 m\nRua das Violetas, 158"), "Alexandre", "Violetas");
        // 99
        ok("99", ColetaTexto.limpa("99Pop\nR$ 12,10\nR$1,97/km\n5 min (1,0 km)\nR. Gaivota, 20\nCPF verif.\n4,80"), "99Pop\nR$ 12,10\nR$1,97/km\n5 min (1,0 km)\nCPF verif.\n4,80");
        // nome de passageiro nunca vai, mesmo colado na nota ou no selo
        String n1 = ColetaTexto.limpa("Maria Souza ★ 4,92\nJoão Pedro Verificado\nPerfil de Ana Clara\nR$ 15,00 Carlos\nUberX");
        sem("nome de passageiro sai", n1, "Maria", "Souza", "João", "Pedro", "Ana", "Clara", "Carlos");
        ok("nota, selo e perfil ficam sem o nome", n1, "★ 4,92\nVerificado\nPerfil de\nR$ 15,00\nUberX");
        ok("99 com nome colado", ColetaTexto.limpa("Fernanda 4,85 ★ 99Pop R$ 9,00"), "4,85 ★ 99Pop R$ 9,00");
        System.out.println(falhas == 0 ? "\nTodos os " + total + " casos passaram." : "\n" + falhas + " de " + total + " falharam.");
        if (falhas > 0) System.exit(1);
    }
}
