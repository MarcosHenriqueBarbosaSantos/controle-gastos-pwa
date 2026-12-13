package br.com.meugastos.app;

/**
 * O "sim" da pessoa para "Ajudar a leitura" (Coleta). Java puro (sem Android): o teste roda fora do celular
 * (testes/ColetaConsentTeste.java).
 *
 * Regras:
 *  - Nasce DESLIGADA. Só liga depois de a pessoa tocar em "Concordo e ligar" no aviso com o texto abaixo.
 *  - A chave antiga ("ajudaLeitura") nasceu ligada por padrão, sem aviso: ela NUNCA vale como consentimento.
 *    Só a chave nova vale. Quem já tinha enviado algo (chave antiga ligada, ou código de aparelho já criado)
 *    é perguntado uma vez; quem respondeu (sim ou não) não é perguntado de novo.
 */
final class ColetaConsent {
    private ColetaConsent() { }

    /** Chave do consentimento (v2). Se o texto do aviso mudar de verdade, troque o número e todos voltam a ser perguntados. */
    static final String CHAVE = "coletaConsentimento2";
    /** Chave antiga: valia ligada por padrão. Só serve para saber quem precisa ser perguntado. */
    static final String CHAVE_ANTIGA = "ajudaLeitura";
    static final String CHAVE_APARELHO = "aparelho";
    static final String EMAIL = "meugastos@gmail.com";

    /** O mínimo que precisamos do SharedPreferences (o teste usa um mapa). */
    interface Guarda {
        boolean tem(String chave);
        boolean le(String chave, boolean padrao);
        void grava(String chave, boolean valor);
    }

    static boolean ligada(Guarda g) { return g != null && g.le(CHAVE, false); }

    /** Já respondeu (sim ou não) ao aviso novo? */
    static boolean respondeu(Guarda g) { return g != null && g.tem(CHAVE); }

    /** Pergunta uma vez a quem já podia estar enviando pela chave antiga e ainda não respondeu ao aviso novo. */
    static boolean precisaPerguntar(Guarda g, boolean temCodigoDeAparelho) {
        if (g == null || g.tem(CHAVE)) return false;
        boolean antigaLigada = g.tem(CHAVE_ANTIGA) ? g.le(CHAVE_ANTIGA, false) : temCodigoDeAparelho;
        return antigaLigada;
    }

    static void aceita(Guarda g) { if (g != null) g.grava(CHAVE, true); }
    static void recusaOuDesliga(Guarda g) { if (g != null) g.grava(CHAVE, false); }

    static final String TITULO = "Ajudar a melhorar a leitura?";

    /** O texto do aviso (simples, para quem não é técnico). O código do aparelho deixa a pessoa pedir para apagar o que foi enviado. */
    static String texto(String codigoDoAparelho) {
        return "O que é enviado: só as ofertas que o app reconheceu. Vão o valor, os km, os minutos, a nota, os nomes dos botões e o app (Uber, 99 ou inDrive). "
            + "Rua, número, CEP e nome de passageiro são tirados antes de enviar.\n\n"
            + "Para que serve: eu usar esses casos para corrigir erros de leitura.\n\n"
            + "Seu código no envio é " + (codigoDoAparelho == null || codigoDoAparelho.isEmpty() ? "criado quando a primeira oferta for enviada" : codigoDoAparelho)
            + ". Ele não tem seu nome nem seu e-mail.\n\n"
            + "É opcional. Você pode desligar quando quiser, em \"Ajudar a leitura\" na aba lateral. "
            + "Para pedir que eu apague o que já foi enviado, escreva para " + EMAIL + " com esse código.";
    }

    static final String SIM = "Concordo e ligar";
    static final String NAO = "Agora não";
}
