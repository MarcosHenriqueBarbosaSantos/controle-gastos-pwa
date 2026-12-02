package br.com.meugastos.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

import java.util.Calendar;

/**
 * Os horários de trabalho do motorista: nos dias marcados, na hora marcada, um aviso "Hora de rodar"
 * com o botão Começar jornada (abre o app já começando). Guarda dias e hora no aparelho e remarca depois de reiniciar o celular.
 */
public class Agenda extends BroadcastReceiver {
    static final String PREFS = "agenda", CANAL = "agenda";

    @Override
    public void onReceive(Context c, Intent i) {
        String acao = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(acao) || "android.intent.action.MY_PACKAGE_REPLACED".equals(acao)) { marca(c); return; }
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int hojeDia = diaSeg1(Calendar.getInstance());
        if (p.getString("dias", "").contains(String.valueOf(hojeDia))) avisa(c);
        marca(c);   // o próximo dia
    }

    /** Segunda = 1 ... domingo = 7. */
    static int diaSeg1(Calendar cal) { int d = cal.get(Calendar.DAY_OF_WEEK); return d == Calendar.SUNDAY ? 7 : d - 1; }

    static void salva(Context c, String dias, String hora) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("dias", dias == null ? "" : dias).putString("hora", hora == null ? "" : hora).apply();
        marca(c);
    }

    private static PendingIntent alarme(Context c) {
        return PendingIntent.getBroadcast(c, 3, new Intent(c, Agenda.class).setAction("br.com.meugastos.app.HORA_DE_RODAR"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Marca o próximo aviso (amanhã ou hoje, se a hora ainda não passou). Sem hora: desmarca. */
    static void marca(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String hora = p.getString("hora", "");
        am.cancel(alarme(c));
        if (!hora.matches("\\d{2}:\\d{2}") || p.getString("dias", "").isEmpty()) return;
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hora.substring(0, 2)));
        cal.set(Calendar.MINUTE, Integer.parseInt(hora.substring(3, 5)));
        cal.set(Calendar.SECOND, 0); cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 30000) cal.add(Calendar.DAY_OF_MONTH, 1);
        // sem precisar de permissão de alarme exato: o Android entrega dentro de uma janela curta
        am.setWindow(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), 5 * 60 * 1000, alarme(c));
    }

    private static void avisa(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CANAL, "Hora de rodar", NotificationManager.IMPORTANCE_HIGH));
        Intent abre = new Intent(c, LauncherActivity.class).setAction(Intent.ACTION_VIEW).setData(Uri.parse("https://meugastos.com.br/?atalho=comecar")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, 4, abre, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c);
        Notification n = b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("Hora de rodar")
                .setContentText("Toque para começar a jornada. O relógio e o botão flutuante já ligam.")
                .setContentIntent(pi).setAutoCancel(true)
                .addAction(new Notification.Action.Builder(null, "Começar jornada", pi).build())
                .build();
        nm.notify(5, n);
    }
}
