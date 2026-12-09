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
 * A parte do Android do aviso "Sua jornada ainda está aberta" (as regras ficam em JornadaEsquecida.java, que tem teste).
 * O corpo da notificação pergunta (o site pergunta); o botão "Encerrar às HH:MM" abre o site com auto=1 e o site encerra na hora, com Desfazer por 10 s. O app Android nunca encerra por conta própria. Quem chama: LeitorService (usou) e BolhaService (confere, a cada 20 s).
 * Nada aqui pode derrubar o app: tudo dentro de try/catch (padrão de Registro.java).
 * Guarda no prefs "bolha": jeUso (último uso, ms), jeAvisoEm / jeAvisoIni / jeAvisoUso (o último aviso: hora, de qual jornada, qual era o último uso), jeNoAr.
 */
final class AvisoJornada {
    private AvisoJornada() { }

    static final String CANAL = "jornada_esquecida";
    static final int ID = 6, PEDIDO = 6, PEDIDO_ENCERRA = 61;   // o aviso do Agenda usa o 5; o do botão fixo, o 1
    private static final String PREFS = "bolha";
    private static final String K_USO = "jeUso", K_EM = "jeAvisoEm", K_INI = "jeAvisoIni", K_USO_AVISO = "jeAvisoUso", K_NO_AR = "jeNoAr";

    private static volatile long uso = 0, usoSalvoEm = 0;

    private static SharedPreferences p(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** O último uso (ms): da memória; se o processo acabou de nascer, do que ficou guardado. */
    static long uso(Context c) {
        try { if (uso == 0) uso = p(c).getLong(K_USO, 0); } catch (Throwable ignorado) { }
        return uso;
    }

    /** O LeitorService viu o Uber/99/inDrive agora. Chamado a cada evento: só mexe na memória; grava no máximo uma vez por minuto. */
    static void usou(Context c) {
        try {
            long agora = System.currentTimeMillis();
            if (agora > uso) uso = agora;
            if (agora - usoSalvoEm >= 60_000L || agora < usoSalvoEm) { usoSalvoEm = agora; p(c).edit().putLong(K_USO, uso).apply(); }
        } catch (Throwable ignorado) { }
    }

    /** A jornada começou ou voltou da pausa: conta como "agora" para o relógio dos 10 minutos (a pessoa acabou de mexer no app). */
    static void marcaInicio(Context c) {
        try {
            long agora = System.currentTimeMillis();
            uso = Math.max(uso(c), agora); usoSalvoEm = agora;
            p(c).edit().putLong(K_USO, uso).apply();
        } catch (Throwable ignorado) { }
        AvisoIniciar.jornadaComecou(c);   // já há jornada: tira o convite "Iniciar a jornada?" e zera as recusas (tem try/catch dentro)
    }

    /**
     * Vê se é hora de avisar (ou de apagar o aviso que está no ar). pos: as posições desta jornada, ou null se não há.
     * Pode ser chamado à vontade: sem nada a fazer, só faz contas.
     */
    static void confere(Context c, long ini, long pausaIni, Posicoes pos) {
        try {
            SharedPreferences sp = p(c);
            long agora = System.currentTimeMillis(), u = uso(c);
            if (sp.getBoolean(K_NO_AR, false) && JornadaEsquecida.deveSumir(ini, pausaIni, sp.getLong(K_INI, 0), u, sp.getLong(K_USO_AVISO, 0))) apaga(c);
            boolean temLoc = pos != null && !pos.vazio();
            boolean parado = temLoc && pos.parado(agora, JornadaEsquecida.PARADO_MS, JornadaEsquecida.RAIO_M);
            long ultimoAviso = sp.getLong(K_INI, 0) == ini ? sp.getLong(K_EM, 0) : 0;
            if (!JornadaEsquecida.notificar(agora, ini, pausaIni, u, LeitorService.ativo, temLoc, parado, ultimoAviso)) return;
            if (!podeAvisar(c)) return;   // avisos desligados nos ajustes: não gasta o limite de 2 h
            if (LeitorService.appDeCorridaVisivel()) { usou(c); return; }   // última conferida: o Uber/99 está na tela agora (mesmo sem evento)
            posta(c, ini, JornadaEsquecida.referencia(ini, u), agora);
        } catch (Throwable t) { Registro.erro(c, "AvisoJornada.confere", t); }
    }

    private static boolean podeAvisar(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || !nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = nm.getNotificationChannel(CANAL);
            if (ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE) return false;
        }
        return true;
    }

    private static void posta(Context c, long ini, long ultimoUso, long agora) {   // ultimoUso = JornadaEsquecida.referencia (o último uso, ou o começo da jornada se não houve uso)
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CANAL, "Jornada ainda aberta", NotificationManager.IMPORTANCE_DEFAULT));   // padrão: som curto do sistema, sem pop-up por cima da tela
        Intent abre = new Intent(c, LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse(JornadaEsquecida.url(ultimoUso))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, PEDIDO, abre, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        // o botão: o mesmo endereço mais &auto=1 (o site encerra na hora, com Desfazer); outro pedido, para o Android não misturar os dois
        Intent encerra = new Intent(c, LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse(JornadaEsquecida.urlAuto(ultimoUso))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent piEncerra = PendingIntent.getActivity(c, PEDIDO_ENCERRA, encerra, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        java.util.TimeZone fuso = java.util.TimeZone.getDefault();
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(JornadaEsquecida.TITULO)
                .setContentText(JornadaEsquecida.texto(ini, ultimoUso, fuso))
                .setContentIntent(pi).setAutoCancel(true).setOnlyAlertOnce(true).setCategory(Notification.CATEGORY_REMINDER)
                .addAction(new Notification.Action.Builder(null, JornadaEsquecida.rotuloEncerrar(ini, ultimoUso, fuso), piEncerra).build());
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_DEFAULT);
        if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(JornadaEsquecida.LIMITE_MS);   // se ninguém tocar, some sozinho em 2 h
        nm.notify(ID, b.build());
        p(c).edit().putLong(K_EM, agora).putLong(K_INI, ini).putLong(K_USO_AVISO, ultimoUso).putBoolean(K_NO_AR, true).apply();
    }

    private static void apaga(Context c) {
        try {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) nm.cancel(ID);
        } catch (Throwable ignorado) { }
        try { p(c).edit().putBoolean(K_NO_AR, false).apply(); } catch (Throwable ignorado) { }
    }
}
