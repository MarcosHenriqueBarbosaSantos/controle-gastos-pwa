package br.com.meugastos.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

/**
 * A notificação "Ligue a leitura das corridas" (as regras ficam em LeituraDesligada.java). Quem chama: o relógio do BolhaService.
 * Tocar abre a tela que ensina e leva ao ajuste certo (BolhaActivity, acao=leitura). Some sozinha quando a leitura volta, na pausa e no fim.
 */
final class AvisoLeitura {
    private AvisoLeitura() { }
    static final String CANAL = "leitura_desligada";
    static final int ID = 9, PEDIDO = 9;
    private static final String K_INI = "leAvisoIni", K_EM = "leAvisoEm";
    private static long desde = 0; private static boolean noAr = false;

    static void confere(Context c, long ini, long pausaIni, boolean temLeitor, boolean temPrint) {
        try {
            SharedPreferences sp = c.getSharedPreferences("bolha", Context.MODE_PRIVATE);
            boolean chave = BolhaActivity.leituraLigada(c), lendo = chave && LeitorService.ativo;
            if (!LeituraDesligada.falta(ini, pausaIni, temLeitor, lendo, temPrint, sp.getBoolean("autoOferta", true))) {
                desde = 0;
                if (lendo && sp.getLong(K_INI, 0) != 0) sp.edit().remove(K_INI).apply();   // voltou a ler: se cair de novo, avisa de novo
                if (noAr) apaga(c);
                return;
            }
            long agora = System.currentTimeMillis();
            if (desde <= 0 || agora < desde) desde = agora;
            if (!LeituraDesligada.avisar(agora, ini, desde, sp.getLong(K_INI, 0), sp.getLong(K_EM, 0))) return;
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm == null || !nm.areNotificationsEnabled()) return;
            if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CANAL, "Leitura das corridas desligada", NotificationManager.IMPORTANCE_HIGH));
            Intent abre = new Intent(c, BolhaActivity.class).setAction(Intent.ACTION_VIEW).setData(Uri.parse("meusgastos://aba?acao=leitura&aviso=1&ini=" + ini)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent pi = PendingIntent.getActivity(c, PEDIDO, abre, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c);
            b.setSmallIcon(android.R.drawable.ic_dialog_alert).setContentTitle(LeituraDesligada.titulo(chave)).setContentText(LeituraDesligada.TEXTO_AVISO)
                    .setContentIntent(pi).setAutoCancel(true).setOnlyAlertOnce(true)
                    .addAction(new Notification.Action.Builder(null, LeituraDesligada.ROTULO, pi).build());
            if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH);
            nm.notify(ID, b.build()); noAr = true;
            sp.edit().putLong(K_INI, ini).putLong(K_EM, agora).apply();
        } catch (Throwable t) { Registro.erro(c, "AvisoLeitura.confere", t); }
    }

    static void desdeParaTeste(long d) { desde = d; }

    static void apaga(Context c) {
        noAr = false; desde = 0;
        try { NotificationManager nm = c.getSystemService(NotificationManager.class); if (nm != null) nm.cancel(ID); } catch (Throwable ignorado) { }
    }
}
