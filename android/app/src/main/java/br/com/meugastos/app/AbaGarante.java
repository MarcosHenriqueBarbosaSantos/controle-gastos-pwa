package br.com.meugastos.app;

/**
 * As decisões de "garantir a aba lateral" (o botão flutuante), sem Android dentro. Java puro (testes/AbaGaranteTeste.java).
 *
 * O app web pede (meusgastos://aba?acao=garante) toda vez que há jornada rodando ou pausada: ao abrir, ao voltar do segundo plano,
 * quando a jornada chega da nuvem (outro aparelho) e quando sai da pausa. O pedido é idempotente: com a aba já ligada só atualiza o
 * relógio, nunca cria uma segunda. Sem permissão de aparecer sobre outros apps, o app web é avisado (&ab=sem_permissao) e mostra um botão.
 *
 * "Desligada de propósito": quem tira a aba (lixeira, botão Desligar do aviso ou da tela Jornada) fica sem ela só nesta jornada.
 * A conta guarda o começo da jornada (abaOffIni); o pedido automático respeita; o botão "Ligar a aba lateral" apaga.
 */
final class AbaGarante {
    private AbaGarante() { }

    static final int NADA = 0, ATUALIZA = 1, LIGA = 2, SEM_PERMISSAO = 3, RECUSADA = 4;
    /** O aviso de falta de permissão não volta ao app em menos de 10 minutos (o motorista já foi avisado). */
    static final long AVISO_MS = 600_000L;
    /** Depois que a jornada acaba, a aba some sozinha depois disto (dá tempo de o app ler o trajeto e o resumo). */
    static final long SOME_DEPOIS_DO_FIM_MS = 8_000L;
    static final String SITE = "https://meugastos.com.br/";

    /**
     * O que fazer com um pedido automático.
     * @param ini começo da jornada (0 = sem jornada)
     * @param ligado o serviço da aba está rodando
     * @param sobrepor tem a permissão de aparecer sobre outros apps
     * @param desligadaIni a jornada em que o motorista tirou a aba (0 = nenhuma)
     */
    static int decide(long ini, boolean ligado, boolean sobrepor, long desligadaIni) {
        if (ini <= 0) return NADA;
        if (desligadaIni == ini) return RECUSADA;
        if (!sobrepor) return SEM_PERMISSAO;
        return ligado ? ATUALIZA : LIGA;
    }

    /** O estado que o app web mostra: "ligada", "desligada" ou "sem_permissao". Sem a permissão a aba não aparece, mesmo com o serviço rodando. */
    static String estado(boolean ligado, boolean sobrepor) { return !sobrepor ? "sem_permissao" : ligado ? "ligada" : "desligada"; }

    /** Já pode avisar de novo que falta a permissão? ultimo: a hora do último aviso (0 = nunca). Relógio que voltou para trás conta como "faz tempo". */
    static boolean podeAvisarPermissao(long agora, long ultimo) { return ultimo <= 0 || agora < ultimo || agora - ultimo >= AVISO_MS; }

    /** A jornada acabou (tinha começo e agora não tem)? Então a aba sai sozinha. */
    static boolean acabou(long iniAntes, long iniAgora) { return iniAntes > 0 && iniAgora <= 0; }

    /** O app web achava que faltava permissão e agora deu certo: vale contar (uma vez), para o aviso sair da tela. */
    static boolean avisaQueDeuCerto(String antes) { return "sem_permissao".equals(antes); }

    /** O endereço do app web que recebe a resposta: abre a tela Jornada com o estado (&ab=), o começo da jornada e se a leitura das corridas está ligada. */
    static String enderecoDeVolta(String estado, long ini, boolean leitura) {
        return SITE + "?atalho=jornada&ab=" + estado + "&ini=" + Math.max(0, ini) + "&le=" + (leitura ? 1 : 0);
    }
}
