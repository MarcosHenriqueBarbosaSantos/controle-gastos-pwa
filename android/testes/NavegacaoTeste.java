package br.com.meugastos.app;

/**
 * Casos de Navegacao.java (tela de navegação x oferta, quem pode ser lido, ritmo, aceita automática), com textos reais do Uber.
 * Navegacao é Java puro; só os casos de paridade com Oferta.le precisam das classes de mentira (org.json, android.content) por causa de Oferta.java:
 *   javac -d /tmp/t -cp <classes de mentira> android/app/src/main/java/br/com/meugastos/app/Navegacao.java android/app/src/main/java/br/com/meugastos/app/Oferta.java android/testes/NavegacaoTeste.java
 *   java -cp /tmp/t:<classes de mentira> br.com.meugastos.app.NavegacaoTeste
 */
public class NavegacaoTeste {
    static int falhas = 0, total = 0;
    static final double[] FK = {1.76, 2}, FH = {35, 50}, FM = {0.7, 1};
    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static void sim(String n, boolean v) { ok(n, String.valueOf(v), "true"); }
    static void nao(String n, boolean v) { ok(n, String.valueOf(v), "false"); }

    public static void main(String[] a) {
        // ---- telas de navegação do Uber (amostras reais do banco): nada de oferta
        String nav1 = "Siga para o norte\nAv. Alexandre Mackenzie\n300 m\nPrevisão de chegada\n14:32\n6% de bateria restante";
        String nav2 = "Faça um retorno acentuado\nRua das Violetas\n120 m\nFechar instruções de trajeto";
        String nav3 = "Waze\nGoogle Maps\nNavegar com\n3 min (1,2 km)";
        String nav4 = "Fechar instruções de trajeto";
        String nav5 = "Você chegou\nIniciar corrida";
        String nav6 = "A caminho de Maria\n4 min (900 m)";
        sim("nav: siga para + previsao", Navegacao.telaDeNavegacao(nav1));
        sim("nav: retorno + instrucoes", Navegacao.telaDeNavegacao(nav2));
        sim("nav: Waze e Google Maps juntos", Navegacao.telaDeNavegacao(nav3));
        sim("nav: so 'Fechar instrucoes de trajeto'", Navegacao.telaDeNavegacao(nav4));
        sim("nav: voce chegou / iniciar corrida", Navegacao.telaDeNavegacao(nav5));
        sim("nav: a caminho", Navegacao.telaDeNavegacao(nav6));
        nao("nav: so Waze sozinho nao basta", Navegacao.telaDeNavegacao("Waze\nR$ 3,00"));
        nao("nav: texto vazio/nulo", Navegacao.telaDeNavegacao("") || Navegacao.telaDeNavegacao(null));
        nao("nav: tela de ganhos nao e navegacao", Navegacao.telaDeNavegacao("Ganhos de hoje\nR$ 154,20\n12 corridas"));

        // ---- oferta de verdade: nunca vira navegacao, e a leitura continua entendendo
        String of1 = "UberX\nR$ 22,40\n4 min (1,2 km)\nRua A, 10\n18 min (8,2 km)\nRua B, 20\nAceitar";
        String of2 = "UberX\nR$ 22,40\n33 min • 12.4 km • Est. de R$1,78/km\nSelecionar";
        String of3 = "99Pop\nR$ 12,10\nR$1,97/km\n5 min (1,0 km)\nAceitar";
        nao("oferta Uber com Aceitar nao e nav", Navegacao.telaDeNavegacao(of1));
        nao("oferta Uber com Selecionar nao e nav", Navegacao.telaDeNavegacao(of2));
        nao("oferta 99 com R$/km nao e nav", Navegacao.telaDeNavegacao(of3));
        // oferta que chega por cima da navegacao: a oferta ganha
        nao("oferta por cima do mapa de navegacao", Navegacao.telaDeNavegacao("Siga para o norte\nPrevisão de chegada\n" + of1));
        sim("a mesma tela sem o botao e navegacao", Navegacao.telaDeNavegacao("Siga para o norte\nPrevisão de chegada"));
        sim("oferta lida (Oferta.le) como antes", Oferta.le(of1, "Uber", true, FK, FH, FM) != null);
        sim("oferta 2 lida (Oferta.le)", Oferta.le(of2, "Uber", true, FK, FH, FM) != null);
        ok("nav nao vira oferta em Oferta.le", String.valueOf(Oferta.le(nav1, "Uber", true, FK, FH, FM) != null), "false");
        // o texto 'UBER MEDIAstante R$ 2,58/km R$ 11,08 4,3 km 18 min': nao e navegacao (tem R$/km). Hoje Oferta.le nao o entende (km vem antes dos minutos); a regra de leitura nao mudou.
        String estranho = "UBER MÉDIAstante R$ 2,58/km R$ 11,08 4,3 km 18 min";
        nao("texto 'UBER MEDIAstante' nao e navegacao", Navegacao.telaDeNavegacao(estranho));
        sim("texto 'UBER MEDIAstante' tem sinal de oferta", Navegacao.sinalDeOferta(estranho));

        // ---- quem pode ser lido: so Uber, 99 e inDrive
        ok("pacote Uber", String.valueOf(Navegacao.appDoPacote("com.ubercab.driver")), "Uber");
        ok("pacote 99", String.valueOf(Navegacao.appDoPacote("com.app99.driver")), "99");
        ok("pacote 99 taxis", String.valueOf(Navegacao.appDoPacote("com.taxis99.driver")), "99");
        ok("pacote inDrive", String.valueOf(Navegacao.appDoPacote("sinet.startup.inDriver")), "inDrive");
        ok("Waze nao e lido", String.valueOf(Navegacao.appDoPacote("com.waze")), "null");
        ok("Google Maps nao e lido", String.valueOf(Navegacao.appDoPacote("com.google.android.apps.maps")), "null");
        ok("launcher nao e lido", String.valueOf(Navegacao.appDoPacote("com.android.launcher3")), "null");
        ok("nosso proprio app nao e lido", String.valueOf(Navegacao.appDoPacote("br.com.meugastos.app")), "null");
        ok("pacote nulo", String.valueOf(Navegacao.appDoPacote(null)), "null");
        // janela sem conteudo (pacote desconhecido): so entra se o ultimo evento foi de app de corrida, ha pouco
        nao("janela sem raiz com Waze em primeiro plano (ultimo evento do Waze)", Navegacao.podeFotografarJanelaSemRaiz(10000, 9500, false));
        sim("janela sem raiz com Uber em primeiro plano", Navegacao.podeFotografarJanelaSemRaiz(10000, 9000, true));
        nao("janela sem raiz: evento de corrida velho demais", Navegacao.podeFotografarJanelaSemRaiz(10000, 5000, true));
        nao("janela sem raiz: nunca houve evento de corrida", Navegacao.podeFotografarJanelaSemRaiz(10000, 0, true));
        // Waze em primeiro plano, Uber nao: o texto do Waze (mesmo com 'Siga para' e metros) nao tem pacote de corrida
        nao("Waze em primeiro plano: nada e lido", Navegacao.appDoPacote("com.waze") != null);

        // ---- duas janelas (tela dividida) e dois apps
        // Uber com oferta nova e 99 com navegacao: cada app e julgado pelo seu proprio texto
        nao("app B com oferta, app A com navegacao: oferta de B nao e nav", Navegacao.telaDeNavegacao(of3));
        sim("app B com oferta, app A com navegacao: nav de A e nav", Navegacao.telaDeNavegacao(nav1));
        sim("duas janelas: janela nova de app volta ao ritmo rapido", !Navegacao.podeIrDevagar(true, false, 2, 1));
        sim("duas janelas ja conhecidas e paradas: pode ir devagar", Navegacao.podeIrDevagar(true, false, 2, 2));

        // ---- ritmo: continua rapido, so afrouxa a foto na tela parada
        sim("tela parada sem oferta: devagar", Navegacao.podeIrDevagar(true, false, 1, 1));
        nao("texto mudou: rapido", Navegacao.podeIrDevagar(false, false, 1, 1));
        nao("padrao de oferta: rapido", Navegacao.podeIrDevagar(true, true, 1, 1));
        nao("janela de app nova: rapido", Navegacao.podeIrDevagar(true, false, 2, 1));
        sim("janela sumiu e o resto parado: devagar", Navegacao.podeIrDevagar(true, false, 1, 2));
        sim("rapido: foto sempre", Navegacao.leFotoAgora(false, 0));
        nao("devagar: foto ainda nao", Navegacao.leFotoAgora(true, 3000));
        sim("devagar: foto depois de 8 s", Navegacao.leFotoAgora(true, 8000));

        // ---- aceita automatica: so o MESMO app, no prazo, sem navegacao anterior
        sim("Uber: oferta e depois navegacao do Uber em 10 s", Navegacao.aceitaSozinha("Uber", "Uber", 10000, false, 25000));
        sim("exatamente 25 s", Navegacao.aceitaSozinha("Uber", "Uber", 25000, false, 25000));
        nao("passou de 25 s", Navegacao.aceitaSozinha("Uber", "Uber", 25001, false, 25000));
        nao("oferta do Uber e navegacao do 99", Navegacao.aceitaSozinha("Uber", "99", 5000, false, 25000));
        nao("oferta do 99 e navegacao do Uber", Navegacao.aceitaSozinha("99", "Uber", 5000, false, 25000));
        nao("ja havia navegacao do app antes da oferta (outra corrida rodando)", Navegacao.aceitaSozinha("Uber", "Uber", 5000, true, 25000));
        nao("sem app da oferta", Navegacao.aceitaSozinha("", "Uber", 5000, false, 25000));
        nao("sem app da navegacao", Navegacao.aceitaSozinha("Uber", null, 5000, false, 25000));
        nao("tempo negativo", Navegacao.aceitaSozinha("Uber", "Uber", -1, false, 25000));

        System.out.println(falhas == 0 ? "\nTodos os " + total + " casos passaram." : "\n" + falhas + " de " + total + " falharam.");
        if (falhas > 0) System.exit(1);
    }
}
