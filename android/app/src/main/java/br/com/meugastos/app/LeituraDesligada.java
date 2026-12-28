package br.com.meugastos.app;

/**
 * As regras do aviso "Ligue a leitura" (sem Android dentro; testes/LeituraDesligadaTeste.java). A parte do Android é AvisoLeitura.java.
 * Com jornada rodando e a leitura desligada, o app não lê corridas nem ganhos: a pessoa precisa saber, uma vez, e com um botão que resolve.
 */
final class LeituraDesligada {
    private LeituraDesligada() { }

    /** O Android leva alguns segundos para iniciar a leitura depois que o app abre: só conta como desligada depois disto. */
    static final long ESPERA_MS = 20_000L;
    /** Se a leitura voltar e cair de novo na mesma jornada, o segundo aviso espera isto. */
    static final long ENTRE_AVISOS_MS = 600_000L;

    /** Falta a leitura agora? temPrint: a pessoa usa o print da tela no lugar; quer: a leitura não foi desligada por ela na aba. */
    static boolean falta(long ini, long pausaIni, boolean temLeitor, boolean lendo, boolean temPrint, boolean quer) {
        return ini > 0 && pausaIni <= 0 && temLeitor && !lendo && !temPrint && quer;
    }

    /** Hora de avisar? desde: quando a falta começou; avisadaIni: a jornada já avisada (0 = nenhuma); ultimo: a hora do último aviso. */
    static boolean avisar(long agora, long ini, long desde, long avisadaIni, long ultimo) {
        if (desde <= 0 || agora - desde < ESPERA_MS || avisadaIni == ini) return false;
        return ultimo <= 0 || agora < ultimo || agora - ultimo >= ENTRE_AVISOS_MS;
    }

    /**
     * O pedido automático deve voltar ao site para contar como está a leitura? oSiteSabe: "1", "0", "n" (não sabe) ou null (site antigo).
     * Desligada: conta uma vez por jornada. Ligada: só se o site ainda mostra "desligada".
     */
    static boolean contaAoSite(String oSiteSabe, boolean ligada, long ini, long contadaIni) {
        if (oSiteSabe == null) return false;
        return ligada ? "0".equals(oSiteSabe) : !"0".equals(oSiteSabe) && contadaIni != ini;
    }

    /** ligadaNosAjustes: a chave está ligada, mas o Android não iniciou a leitura. */
    static String titulo(boolean ligadaNosAjustes) { return ligadaNosAjustes ? "A leitura parou" : "Ligue a leitura das corridas"; }
    static String frase(boolean ligadaNosAjustes) {
        return ligadaNosAjustes ? "Desligue e ligue de novo a chave \"Meus Gastos: leitura das corridas\"."
            : PASSOS;
    }
    /** O passo a passo. Samsung e outros guardam os serviços de apps numa pasta ("Apps instalados" ou "Apps baixados"). */
    static final String PASSOS = "1. Toque em \"Apps instalados\", se tiver.\n2. Escolha \"Meus Gastos\".\n3. Ligue a chave e volte.";

    /* A lista "O que falta ligar": nome, para que serve. A ordem é a de quem começa a usar. */
    static final String[][] ITENS = {
        {"Aba lateral", "Fica em cima do Uber e do 99"},
        {"Leitura das corridas", "Lê ofertas e soma os ganhos"},
        {"Avisos", "Contam se algo parar"},
        {"Localização", "Conta os km e faz o mapa"},
    };
    static String tituloDaLista(int faltam) { return faltam <= 0 ? "Tudo ligado" : "Falta ligar"; }
    static final String TEXTO_AVISO = "O app não está lendo as corridas nem os ganhos.", ROTULO = "Ligar agora";
}
