package br.com.meugastos.app;

import java.util.HashMap;
import java.util.Map;

/**
 * O "sim" da Coleta (ColetaConsent.java, Java puro): nasce desligada, a chave antiga não vale, quem já enviava é perguntado uma vez.
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/ColetaConsent.java android/testes/ColetaConsentTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.ColetaConsentTeste
 */
public class ColetaConsentTeste {
    static int falhas = 0, total = 0;
    static void ok(String nome, boolean obtido, boolean esperado) {
        total++;
        if (obtido != esperado) { falhas++; System.out.println("FALHOU " + nome + ": esperado " + esperado + ", obtido " + obtido); }
        else System.out.println("ok " + nome);
    }
    static ColetaConsent.Guarda mapa(Map<String, Boolean> m) {
        return new ColetaConsent.Guarda() {
            public boolean tem(String k) { return m.containsKey(k); }
            public boolean le(String k, boolean p) { return m.getOrDefault(k, p); }
            public void grava(String k, boolean v) { m.put(k, v); }
        };
    }
    public static void main(String[] a) {
        // instalação nova: desligada e sem pergunta sozinha (o aviso aparece ao tocar na opção)
        Map<String, Boolean> nova = new HashMap<>();
        ok("nova: nasce desligada", ColetaConsent.ligada(mapa(nova)), false);
        ok("nova: nao pergunta sozinha", ColetaConsent.precisaPerguntar(mapa(nova), false), false);
        // a chave antiga ligada NAO vale como consentimento
        Map<String, Boolean> antigaLigada = new HashMap<>(); antigaLigada.put("ajudaLeitura", true);
        ok("antiga ligada: desligada ate o sim", ColetaConsent.ligada(mapa(antigaLigada)), false);
        ok("antiga ligada: pergunta uma vez", ColetaConsent.precisaPerguntar(mapa(antigaLigada), true), true);
        // padrao antigo era ligado: quem ja tinha codigo de aparelho (ja enviou) e sem chave antiga tambem e perguntado
        ok("ja enviou pelo padrao antigo: pergunta", ColetaConsent.precisaPerguntar(mapa(new HashMap<>()), true), true);
        // quem desligou na versao antiga nao e incomodado
        Map<String, Boolean> antigaDesligada = new HashMap<>(); antigaDesligada.put("ajudaLeitura", false);
        ok("antiga desligada: nao pergunta", ColetaConsent.precisaPerguntar(mapa(antigaDesligada), true), false);
        ok("antiga desligada: segue desligada", ColetaConsent.ligada(mapa(antigaDesligada)), false);
        // aceitar liga e nao pergunta mais
        ColetaConsent.Guarda g = mapa(antigaLigada);
        ColetaConsent.aceita(g);
        ok("depois do sim: ligada", ColetaConsent.ligada(g), true);
        ok("depois do sim: nao pergunta de novo", ColetaConsent.precisaPerguntar(g, true), false);
        // desligar: desliga e nao pergunta sozinho
        ColetaConsent.recusaOuDesliga(g);
        ok("desligou: desligada", ColetaConsent.ligada(g), false);
        ok("desligou: nao pergunta sozinho", ColetaConsent.precisaPerguntar(g, true), false);
        // "agora nao" para quem vinha ligado: fica desligada para sempre ate tocar de novo
        Map<String, Boolean> recusa = new HashMap<>(); recusa.put("ajudaLeitura", true);
        ColetaConsent.recusaOuDesliga(mapa(recusa));
        ok("agora nao: desligada", ColetaConsent.ligada(mapa(recusa)), false);
        ok("agora nao: respondeu", ColetaConsent.respondeu(mapa(recusa)), true);
        ok("agora nao: nao pergunta", ColetaConsent.precisaPerguntar(mapa(recusa), true), false);
        ok("nulo e seguro", ColetaConsent.ligada(null) || ColetaConsent.precisaPerguntar(null, true), false);
        // o texto diz o que o pedido pede
        String t = ColetaConsent.texto("ab12cd34");
        for (String p : new String[]{"valor", "km", "minutos", "Rua, número, CEP e nome de passageiro", "Para que serve", "desligar", "apague", ColetaConsent.EMAIL, "ab12cd34"}) {
            total++;
            if (!t.contains(p)) { falhas++; System.out.println("FALHOU texto sem '" + p + "'"); } else System.out.println("ok texto tem '" + p + "'");
        }
        System.out.println(falhas == 0 ? "\nTodos os " + total + " casos passaram." : "\n" + falhas + " de " + total + " falharam.");
        if (falhas > 0) System.exit(1);
    }
}
