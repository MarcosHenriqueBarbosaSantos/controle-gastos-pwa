package br.com.meugastos.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;

/** Depois de atualizar o app: se havia uma jornada rodando (e não pausada), a bolinha volta sozinha. */
public class Religa extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        try { religa(c, i); } catch (Throwable t) { Registro.erro(c, "Religa.onReceive", t); }
    }
    private void religa(Context c, Intent i) {
        if (i == null || !Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) return;
        SharedPreferences p = c.getSharedPreferences("bolha", Context.MODE_PRIVATE);
        long ini = p.getLong("jIni", 0), pausaIni = p.getLong("jPausaIni", 0);
        if (ini <= 0 || pausaIni > 0 || System.currentTimeMillis() - ini > 20L * 3600000L) return;
        if (p.getLong("abaOffIni", 0) == ini) return;   // o motorista tirou a aba nesta jornada
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(c)) return;
        if (Registro.caiuHaPouco(c)) return;   // trava anti-laço: com queda nos últimos 2 minutos, não religa
        Intent s = new Intent(c, BolhaService.class).putExtra("ini", ini).putExtra("pausado", p.getLong("jPausado", 0)).putExtra("pausaIni", 0L);
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(s); else c.startService(s); } catch (Throwable t) { Registro.erro(c, "Religa.startService", t); }
    }
}
