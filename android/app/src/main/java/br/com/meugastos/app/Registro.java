package br.com.meugastos.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.Settings;

/**
 * Guarda, só neste celular (prefs "bolha"), a última queda do app, o último erro que o app pegou e seguiu, e a hora do
 * último "religa" aceito. O texto é montado por Queda.java (sem dado de corrida). Na próxima abertura do site, vai no
 * endereço como "&crash=" (uma vez só por registro), como as ofertas (&of=) e os avisos do banco (&nb=).
 * Nada aqui pode derrubar o app: tudo está dentro de try/catch.
 */
final class Registro {
    private Registro() { }

    private static final String PREFS = "bolha";
    private static final String Q_TXT = "q_txt", Q_EM = "q_em", Q_ENT = "q_ent", Q_N = "q_n";   // queda: texto, hora (ms), entregue, quantas
    private static final String E_TXT = "e_txt", E_ENT = "e_ent";                                // erro pego e seguido: texto, entregue
    private static final String RG_EM = "rg_em", RG_BLOQ = "rg_bloq";                            // religa: hora do último aceito (ms), quantas vezes barrado

    private static SharedPreferences p(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** Liga o registro de quedas (chamado uma vez, em App.onCreate). A queda continua acontecendo como antes: só guardamos o que houve e passamos adiante. */
    static void instala(final Context app) {
        final Thread.UncaughtExceptionHandler anterior = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((th, ex) -> {
            try { queda(app, th, ex); } catch (Throwable ignorado) { }
            if (anterior != null) anterior.uncaughtException(th, ex);
            else { android.os.Process.killProcess(android.os.Process.myPid()); System.exit(10); }
        });
    }

    /** Guarda a queda na hora (commit, porque o processo vai morrer). */
    static void queda(Context c, Thread th, Throwable ex) {
        try {
            SharedPreferences sp = p(c);
            String texto = Queda.monta("q", versao(c), System.currentTimeMillis() / 1000, th == null ? "" : th.getName(), ex, null, BolhaService.ligado);
            sp.edit().putString(Q_TXT, texto).putLong(Q_EM, System.currentTimeMillis()).putBoolean(Q_ENT, false)
                .putInt(Q_N, Math.min(99, sp.getInt(Q_N, 0) + 1)).commit();
        } catch (Throwable ignorado) { }
    }

    /** Um erro que o app pegou e seguiu: registra (não conta como queda e não trava o "religa") e anota no log do celular. */
    private static String ultimoOnde = ""; private static long ultimoErroEm = 0;
    static void erro(Context c, String onde, Throwable t) {
        try { android.util.Log.w("MeusGastos", onde, t); } catch (Throwable ignorado) { }
        try {
            long agora = System.currentTimeMillis();
            if (onde != null && onde.equals(ultimoOnde) && agora - ultimoErroEm < 10_000L) return;   // o mesmo erro em laço (a cada 2 s) não enche o armazenamento
            ultimoOnde = onde; ultimoErroEm = agora;
            String texto = Queda.monta("e", versao(c), System.currentTimeMillis() / 1000, Thread.currentThread().getName(), t, onde, BolhaService.ligado);
            p(c).edit().putString(E_TXT, texto).putBoolean(E_ENT, false).apply();
        } catch (Throwable ignorado) { }
    }

    /** O app caiu nos últimos 2 minutos? */
    static boolean caiuHaPouco(Context c) {
        try { return TravaReliga.recente(System.currentTimeMillis(), p(c).getLong(Q_EM, 0)); } catch (Throwable e) { return false; }
    }

    /**
     * Um pedido de "religa" do site pode ligar o botão? Só se não houve "religa" aceito nem queda nos últimos 2 minutos.
     * Aceito: guarda a hora. Barrado: conta (aparece como rb= no registro).
     */
    static synchronized boolean podeReligar(Context c) {
        try {
            SharedPreferences sp = p(c);
            long agora = System.currentTimeMillis();
            if (TravaReliga.pode(agora, sp.getLong(RG_EM, 0), sp.getLong(Q_EM, 0))) { sp.edit().putLong(RG_EM, agora).apply(); return true; }
            sp.edit().putInt(RG_BLOQ, Math.min(999, sp.getInt(RG_BLOQ, 0) + 1)).apply();
            return false;
        } catch (Throwable e) { return false; }   // sem conseguir conferir, é mais seguro não religar
    }

    /** "ac=1|so=1|sv=0|le=1|nb=0|n=2|rb=1": o estado de agora (ver Queda.java). Cada parte é conferida sozinha: se uma falhar, vira 0. */
    static String estado(Context c) {
        int ac = 0, so = 0, sv = 0, le = 0, nb = 0, n = 0, rb = 0;
        try { ac = BolhaActivity.leituraLigada(c) ? 1 : 0; } catch (Throwable e) { }
        try { so = Settings.canDrawOverlays(c) ? 1 : 0; } catch (Throwable e) { }
        try { sv = BolhaService.ligado ? 1 : 0; } catch (Throwable e) { }
        try { le = LeitorService.ativo ? 1 : 0; } catch (Throwable e) { }
        try { nb = AvisoBancoService.ligado(c) ? 1 : 0; } catch (Throwable e) { }
        try { SharedPreferences sp = p(c); n = sp.getInt(Q_N, 0); rb = sp.getInt(RG_BLOQ, 0); } catch (Throwable e) { }
        return "ac=" + ac + "|so=" + so + "|sv=" + sv + "|le=" + le + "|nb=" + nb + "|n=" + n + "|rb=" + rb;
    }

    /**
     * "&crash=<texto>": a última queda ainda não entregue (ou, se não houver, o último erro pego e seguido) mais o estado de agora.
     * Marca como entregue aqui mesmo. Sem nada novo: texto vazio. O texto vai com Uri.encode.
     */
    static synchronized String texto(Context c) {
        try {
            SharedPreferences sp = p(c);
            String chaveTxt, chaveEnt;
            if (!sp.getString(Q_TXT, "").isEmpty() && !sp.getBoolean(Q_ENT, true)) { chaveTxt = Q_TXT; chaveEnt = Q_ENT; }
            else if (!sp.getString(E_TXT, "").isEmpty() && !sp.getBoolean(E_ENT, true)) { chaveTxt = E_TXT; chaveEnt = E_ENT; }
            else return "";
            String guardado = sp.getString(chaveTxt, "");
            sp.edit().putBoolean(chaveEnt, true).apply();
            return "&crash=" + Uri.encode(Queda.fecha(guardado, estado(c)));
        } catch (Throwable e) { return ""; }
    }

    private static String versao(Context c) {
        try { String v = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; return v == null ? "?" : v; } catch (Throwable e) { return "?"; }
    }
}
