package br.com.meugastos.app;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * A parte do Android de GanhosHoje: guarda o último total de hoje lido de cada app (prefs "bolha": hoje_<app> e hojeEm_<app>)
 * e monta o "&ganhos=..." para abrir o site sem jornada rodando. Nada aqui pode derrubar o app (try/catch, como Registro.java).
 * Guarda só o número e a hora; nada de rua nem nome. "Zerar ganhos lidos" também apaga isto (BolhaService).
 */
final class GanhosHojeGuarda {
    private GanhosHojeGuarda() { }

    private static SharedPreferences p(Context c) { return c.getSharedPreferences("bolha", Context.MODE_PRIVATE); }

    /** A bolinha leu (duas vezes igual) este total de hoje no app. */
    static void guarda(Context c, String app, double valor) {
        try {
            if (app == null || !(valor > 0) || valor > GanhosHoje.MAX) return;
            p(c).edit().putFloat("hoje_" + app, (float) valor).putLong("hojeEm_" + app, System.currentTimeMillis()).apply();
        } catch (Throwable t) { Registro.erro(c, "GanhosHojeGuarda.guarda", t); }
    }

    /** Apaga o que foi guardado (botão "Zerar ganhos lidos"). */
    static void zera(SharedPreferences.Editor e) { for (String a : GanhosHoje.APPS) { e.remove("hoje_" + a); e.remove("hojeEm_" + a); } }

    /** "&ganhos=Uber%3A223.48" com o que foi lido HOJE, ou "" (sem valor ou qualquer erro). Só para quando NÃO há jornada rodando. */
    static String texto(Context c) {
        try {
            SharedPreferences sp = p(c);
            int n = GanhosHoje.APPS.length;
            double[] v = new double[n]; long[] em = new long[n];
            for (int i = 0; i < n; i++) { v[i] = sp.getFloat("hoje_" + GanhosHoje.APPS[i], 0); em[i] = sp.getLong("hojeEm_" + GanhosHoje.APPS[i], 0); }
            return GanhosHoje.parametro(System.currentTimeMillis(), java.util.TimeZone.getDefault(), v, em);
        } catch (Throwable t) { Registro.erro(c, "GanhosHojeGuarda.texto", t); return ""; }
    }
}
