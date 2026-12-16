package br.com.meugastos.app;

import java.util.HashMap;
import java.util.Map;

/**
 * A marcação automática de "aceita". Java puro (testes/AceitaAutoTeste.java); o BolhaService só chama.
 *
 * Regra: a ÚLTIMA oferta mostrada (do app X) vale como aceita quando, em até 90 s depois de vista, a tela do mesmo app X vira
 * navegação ou corrida em andamento (Navegacao.java), e não havia navegação desse app logo antes da oferta (senão era outra corrida
 * rodando). Marca uma vez só por oferta. Oferta que sumiu sem navegação continua "não aceita". A pessoa sempre pode desfazer ("Não aceitei").
 */
final class AceitaAuto {
    static final long PRAZO_MS = 90000, NAVEGACAO_ANTES_MS = 30000;

    private long t = 0, em = 0;
    private String app = "";
    private boolean navAntes = false, marcada = false;
    private final Map<String, Long> navegacaoEm = new HashMap<>();   // app -> quando foi vista a navegação dele

    /** Uma oferta NOVA entrou (a anterior deixa de valer). */
    void ofertaNova(long t, String app, long agora, boolean daJanela) {
        this.t = t; this.em = agora; this.app = app == null ? "" : app; this.marcada = false;
        Long n = navegacaoEm.get(this.app);
        this.navAntes = daJanela && n != null && agora - n < NAVEGACAO_ANTES_MS;
    }
    /** A mesma oferta ainda está na tela: o prazo conta a partir da última vez que foi vista. */
    void ofertaContinua(long agora) { if (t > 0) em = agora; }
    /** O botão "Aceitei" (do cartão ou da aba) já marcou esta oferta: a automática não marca de novo. */
    void jaMarcada(long t) { if (t == this.t) marcada = true; }
    /** A pessoa corrigiu para "Não aceitei": a automática não volta a marcar esta oferta. */
    void desfeita(long t) { if (t == this.t) marcada = true; }

    /** Uma tela de navegação do app apareceu. Devolve o t da oferta a marcar como aceita, ou 0 se não é para marcar nada. */
    long navegacao(String appDaTela, boolean daJanela, long agora) {
        if (appDaTela != null && daJanela) navegacaoEm.put(appDaTela, agora);
        if (t <= 0 || marcada) return 0;
        if (!Navegacao.aceitaSozinha(app, appDaTela, agora - em, navAntes, PRAZO_MS)) return 0;
        marcada = true;
        return t;
    }
}
