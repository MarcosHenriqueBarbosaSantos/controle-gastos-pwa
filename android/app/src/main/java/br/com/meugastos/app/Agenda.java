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
        avisa(c);   // o alarme só é marcado para um dia e hora de alguma faixa
        marca(c);   // o próximo
    }

    /** Segunda = 1 ... domingo = 7. */
    static int diaSeg1(Calendar cal) { int d = cal.get(Calendar.DAY_OF_WEEK); return d == Calendar.SUNDAY ? 7 : d - 1; }

    /** faixas = "1,2,3,4|07:00|1;5,6,7|09:00|0" (dias|hora|despertador). Vazio desliga. O formato antigo (dias e hora soltos) vira uma faixa. */
    static void salva(Context c, String faixas) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("faixas", faixas == null ? "" : faixas).apply();
        marca(c);
    }

    private static PendingIntent alarme(Context c) {
        return PendingIntent.getBroadcast(c, 3, new Intent(c, Agenda.class).setAction("br.com.meugastos.app.HORA_DE_RODAR"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Marca o próximo aviso entre todas as faixas, nos próximos 8 dias. Sem faixas: desmarca. */
    static void marca(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String faixas = p.getString("faixas", "");
        if (faixas.isEmpty() && !p.getString("hora", "").isEmpty() && !p.getString("dias", "").isEmpty()) faixas = p.getString("dias", "") + "|" + p.getString("hora", "") + "|0";   // guardado pela versão antiga
        am.cancel(alarme(c));
        long agora = System.currentTimeMillis(), melhor = Long.MAX_VALUE;
        for (String f : faixas.split(";")) {
            String[] x = f.split("\\|");
            if (x.length < 2 || !x[1].matches("\\d{2}:\\d{2}")) continue;
            for (int off = 0; off <= 8; off++) {
                Calendar cal = Calendar.getInstance();
                cal.add(Calendar.DAY_OF_MONTH, off);
                cal.set(Calendar.HOUR_OF_DAY, Integer.parseInt(x[1].substring(0, 2)));
                cal.set(Calendar.MINUTE, Integer.parseInt(x[1].substring(3, 5)));
                cal.set(Calendar.SECOND, 0); cal.set(Calendar.MILLISECOND, 0);
                if (cal.getTimeInMillis() <= agora + 30000) continue;
                if (!(("," + x[0] + ",").contains("," + diaSeg1(cal) + ","))) continue;
                if (cal.getTimeInMillis() < melhor) melhor = cal.getTimeInMillis();
                break;   // o primeiro dia desta faixa que serve
            }
        }
        if (melhor == Long.MAX_VALUE) return;
        // sem precisar de permissão de alarme exato: o Android entrega dentro de uma janela curta
        am.setWindow(AlarmManager.RTC_WAKEUP, melhor, 5 * 60 * 1000, alarme(c));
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
