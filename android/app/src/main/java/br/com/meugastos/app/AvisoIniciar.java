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

import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * A parte do Android do convite "Uber aberto. Iniciar a jornada?" (as regras ficam em IniciarJornada.java, que tem teste).
 * Só convida: o botão abre o site em ?atalho=iniciar (com &ganhos=... do que a bolinha já leu hoje, se houver; GanhosHoje.java); nada liga sozinho. Canal de importância baixa (sem som, sem pop-up).
 * Quem chama: LeitorService, quando uma janela do Uber/99/inDrive abre. Nada aqui pode derrubar o app (try/catch, como Registro.java).
 * Guarda no prefs "bolha": inAvisoEm (último convite, ms), inRec (recusas seguidas), inRecEm (hora da última recusa).
 * Recusa = a pessoa tirou o convite deslizando (deleteIntent); o convite que some sozinho ou que ela toca não conta.
 */
final class AvisoIniciar {
    private AvisoIniciar() { }

    static final String CANAL = "iniciar_jornada";
    static final int ID = 7, PEDIDO = 7, PEDIDO_RECUSA = 8;   // 5 = Agenda, 6 = jornada esquecida, 1 = botão fixo
    private static final String PREFS = "bolha";
    private static final String K_EM = "inAvisoEm", K_REC = "inRec", K_REC_EM = "inRecEm";

    private static SharedPreferences p(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** Uma janela de app de corrida abriu (app = "Uber", "99" ou "inDrive"). Chamado só em evento de mudança de janela. */
    static void appAbriu(Context c, String app) {
        try {
            if (!IniciarJornada.appConhecido(app)) return;
            SharedPreferences sp = p(c);
            long agora = System.currentTimeMillis();
            if (!IniciarJornada.oferecer(agora, app, sp.getLong("jIni", 0), sp.getLong(K_EM, 0), sp.getInt(K_REC, 0), sp.getLong(K_REC_EM, 0), java.util.TimeZone.getDefault())) return;
            if (!LeitorService.appEmPrimeiroPlano(app)) return;   // o aviso de oferta do app por cima de outro app não conta: tem que estar na frente de verdade
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm == null || !nm.areNotificationsEnabled()) return;   // sem permissão de avisos: não pede nada, só não convida
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = nm.getNotificationChannel(CANAL);
                if (ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE) return;   // a pessoa desligou este canal
                nm.createNotificationChannel(new NotificationChannel(CANAL, "Convite para iniciar a jornada", NotificationManager.IMPORTANCE_LOW));
            }
            Intent abre = new Intent(c, LauncherActivity.class).setAction(Intent.ACTION_VIEW).setData(Uri.parse(IniciarJornada.URL + GanhosHojeGuarda.texto(c))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent pi = PendingIntent.getActivity(c, PEDIDO, abre, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            PendingIntent recusa = PendingIntent.getBroadcast(c, PEDIDO_RECUSA, new Intent(c, AvisoIniciarRecusa.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c);
            b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                    .setContentTitle(IniciarJornada.titulo(app))
                    .setContentIntent(pi).setDeleteIntent(recusa).setAutoCancel(true).setOnlyAlertOnce(true)
                    .addAction(new Notification.Action.Builder(null, IniciarJornada.ROTULO, pi).build());
            if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_LOW);
            if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(IniciarJornada.SOME_EM_MS);
            nm.notify(ID, b.build());
            sp.edit().putLong(K_EM, agora).apply();
        } catch (Throwable t) { Registro.erro(c, "AvisoIniciar.appAbriu", t); }
    }

    /** Uma jornada começou (ou voltou da pausa): tira o convite e zera as recusas (a pessoa quer usar). Chamado por AvisoJornada.marcaInicio. */
    static void jornadaComecou(Context c) {
        try {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) nm.cancel(ID);
        } catch (Throwable ignorado) { }
        try { p(c).edit().putInt(K_REC, 0).putLong(K_REC_EM, 0).apply(); } catch (Throwable ignorado) { }
    }

    /** Conta uma recusa (chamado por AvisoIniciarRecusa): zera antes se a anterior era de outro dia. */
    static void recusou(Context c) {
        try {
            SharedPreferences sp = p(c);
            long agora = System.currentTimeMillis();
            int n = IniciarJornada.somaRecusa(sp.getInt(K_REC, 0), sp.getLong(K_REC_EM, 0), agora, java.util.TimeZone.getDefault());
            sp.edit().putInt(K_REC, n).putLong(K_REC_EM, agora).apply();
        } catch (Throwable t) { Registro.erro(c, "AvisoIniciar.recusou", t); }
    }
}
