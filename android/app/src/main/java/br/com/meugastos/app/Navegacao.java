package br.com.meugastos.app;

import java.util.regex.Pattern;

/**
 * Esta tela do Uber/99 é a NAVEGAÇÃO ou a corrida já em andamento (e não uma oferta nova)? Java puro (sem Android):
 * o teste roda fora do celular (testes/NavegacaoTeste.java).
 *
 * Por quê: durante a corrida aceita o Uber mostra "Siga para o norte", "Previsão de chegada", "Fechar instruções de trajeto",
 * os botões Waze e Google Maps, ruas e metros. Isso não é oferta: não deve virar entrada no histórico, foto nem coleta,
 * e a leitura pode ir mais devagar (LeitorService).
 *
 * Regra: se a tela tem sinal de OFERTA (botão Aceitar/Selecionar, "Est. de R$ x/km", "R$ x,xx/km"), é oferta, mesmo com o mapa
 * de navegação atrás (uma oferta nova pode aparecer por cima da corrida). Sem sinal de oferta, é navegação se tiver algum
 * marcador de navegação ou de corrida em andamento.
 */
final class Navegacao {
    private Navegacao() { }

    private static final int F = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;

    /** Só a tela de oferta tem. Mesmos sinais de MARCA_DE_OFERTA (Oferta.java) que não aparecem no mapa: botões e R$/km. */
    private static final Pattern SINAL_DE_OFERTA = Pattern.compile(
        "\\b(?:aceitar|selecionar|tenho interesse|recusar)\\b|est\\.?\\s*de\\s*r\\$|r\\$\\s?\\d{1,2},\\d{1,2}\\s*/\\s*kr?m", F);

    /** Marcadores da navegação. */
    private static final Pattern NAVEGACAO = Pattern.compile(
        "instru[çc][õo]es de trajeto|\\bsiga (?:para|em frente|pela|pelo|at[ée])\\b|previs[ãa]o de chegada|\\bretorno\\b|"
        + "\\bvire [àa]\\b|\\brotat[óo]ria\\b|\\bmantenha-se\\b|\\bsiga o tr[âa]nsito\\b|\\bbateria restante\\b", F);

    /** Marcadores da corrida aceita em andamento (indo buscar, passageiro a bordo). */
    private static final Pattern EM_ANDAMENTO = Pattern.compile(
        "\\ba caminho\\b|buscar passageiro|buscando passageiro|indo buscar|iniciar viagem|iniciar corrida|finalizar (?:viagem|corrida)|"
        + "aguardando passageiro|voc[êe] chegou|chegou ao local|\\bcheguei\\b|deslize para iniciar|rumo ao embarque|embarque em", F);

    private static final Pattern WAZE = Pattern.compile("\\bwaze\\b", F), MAPS = Pattern.compile("google maps", F);

    /** Tem sinal de oferta (botão ou R$/km)? */
    static boolean sinalDeOferta(String texto) {
        return texto != null && SINAL_DE_OFERTA.matcher(texto).find();
    }

    /** Tem marcador de navegação ou de corrida em andamento (sem olhar se também é oferta). */
    static boolean marcadorDeNavegacao(String texto) {
        if (texto == null || texto.isEmpty()) return false;
        if (NAVEGACAO.matcher(texto).find() || EM_ANDAMENTO.matcher(texto).find()) return true;
        return WAZE.matcher(texto).find() && MAPS.matcher(texto).find();   // os dois botões de navegar juntos
    }

    /** Navegação ou corrida em andamento: sem entrada de oferta, sem foto, sem coleta, e leitura mais devagar. */
    static boolean telaDeNavegacao(String texto) {
        return marcadorDeNavegacao(texto) && !sinalDeOferta(texto);
    }

    // ---------- quem pode ser lido ----------

    /** O app de corrida do pacote ("Uber", "99", "inDrive") ou null. Waze, Google Maps e qualquer outro pacote dão null: nunca são lidos nem fotografados. */
    static String appDoPacote(String p) {
        String s = p == null ? "" : p;
        if (s.startsWith("com.app99") || s.startsWith("com.taxis99") || (s.contains("99") && s.contains("driver"))) return "99";
        if (s.startsWith("sinet.startup")) return "inDrive";
        if (s.startsWith("com.ubercab")) return "Uber";
        return null;
    }

    /** Prazo (ms) em que um evento de app de corrida ainda vale para uma janela sem conteúdo ser tratada como dele. */
    static final long PRAZO_JANELA_SEM_RAIZ = 3000;

    /**
     * Uma janela de app que veio sem conteúdo (não dá para ler o pacote dela): só entra na leitura por foto se o último evento
     * de qualquer app, há pouco, foi de um app de corrida. Se o último foi do Waze ou de outro, ela não é fotografada.
     */
    static boolean podeFotografarJanelaSemRaiz(long agora, long ultimoEventoDeCorridaEm, boolean ultimoPacoteEhDeCorrida) {
        return ultimoPacoteEhDeCorrida && ultimoEventoDeCorridaEm > 0 && agora - ultimoEventoDeCorridaEm <= PRAZO_JANELA_SEM_RAIZ;
    }

    // ---------- o ritmo da leitura (continua rápida; só afrouxa a leitura por foto numa tela parada) ----------

    /** Intervalo mínimo entre leituras por foto quando a tela está parada (ms). Com a tela mudando, vale o ritmo de sempre. */
    static final long INTERVALO_PARADO = 8000;

    /**
     * Pode ir devagar? Só quando o texto de TODAS as janelas de app é idêntico ao da leitura anterior, nenhuma tem padrão de oferta
     * e não apareceu janela de app nova (tela dividida). Qualquer mudança de texto, evento com texto novo ou janela nova volta ao ritmo rápido.
     */
    static boolean podeIrDevagar(boolean todosIguais, boolean algumaTemOferta, int janelasDeApp, int janelasDeAppAntes) {
        return todosIguais && !algumaTemOferta && janelasDeApp <= janelasDeAppAntes;
    }

    /** Faz a leitura por foto agora? Devagar: só se passou o intervalo; rápido: sempre (o limite de 0,7 s fica com quem chama). */
    static boolean leFotoAgora(boolean devagar, long desdeUltimaFotoMs) {
        return !devagar || desdeUltimaFotoMs >= INTERVALO_PARADO;
    }

    // ---------- aceita automática ----------

    /**
     * A oferta de appDaOferta (vista há msDesdeAOferta) deve ser marcada como aceita porque a navegação de appDaNavegacao apareceu?
     * Só se for o MESMO app, dentro do prazo, e se não havia navegação nesse app antes da oferta (senão era outra corrida em andamento).
     */
    static boolean aceitaSozinha(String appDaOferta, String appDaNavegacao, long msDesdeAOferta, boolean haviaNavegacaoAntes, long prazoMs) {
        if (appDaOferta == null || appDaOferta.isEmpty() || appDaNavegacao == null || !appDaOferta.equals(appDaNavegacao)) return false;
        if (haviaNavegacaoAntes) return false;
        return msDesdeAOferta >= 0 && msDesdeAOferta <= prazoMs;
    }
}
