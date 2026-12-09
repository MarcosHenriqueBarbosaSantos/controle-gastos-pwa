package br.com.meugastos.app;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Lança sozinho pelas notificações do banco. Só olha os apps de banco de AvisoBanco.BANCOS; qualquer outro aviso é
 * ignorado na primeira linha, sem ler o texto. De cada aviso de dinheiro guarda só t, banco, tipo, valor, loja,
 * final do cartão e parcelas (nunca o texto inteiro). Nada vai para servidor: os avisos só chegam ao app do próprio
 * usuário, no endereço de abertura (&nb=), como as ofertas (&of=).
 */
public class AvisoBancoService extends NotificationListenerService {
    static final String PREFS = "bolha", CHAVE = "avisosBanco";
    static final int GUARDA = 100, POR_ABERTURA = 40;
    private static final long JANELA_REPETIDO = 120_000;   // o mesmo aviso repostado em até 2 min não conta de novo

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null || !AvisoBanco.BANCOS.containsKey(sbn.getPackageName())) return;   // só bancos da lista
            if ((sbn.getNotification().flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            Bundle e = sbn.getNotification().extras;
            if (e == null) return;
            CharSequence titulo = e.getCharSequence(Notification.EXTRA_TITLE), big = e.getCharSequence(Notification.EXTRA_BIG_TEXT), txt = e.getCharSequence(Notification.EXTRA_TEXT);
            AvisoBanco a = AvisoBanco.le(sbn.getPackageName(), titulo == null ? "" : titulo.toString(), big != null ? big.toString() : txt == null ? "" : txt.toString(), sbn.getPostTime());
            if (a != null) guarda(this, a);   // o texto lido não é guardado em lugar nenhum
        } catch (Throwable t) { Registro.erro(this, "AvisoBancoService.onNotificationPosted", t); }   // nenhum erro daqui derruba o app (o registro não guarda o texto do aviso)
    }

    /** Guarda o aviso (os 100 mais novos), sem repetir o mesmo. */
    static synchronized void guarda(Context c, AvisoBanco a) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray lista = new JSONArray(p.getString(CHAVE, "[]"));
            for (int i = 0; i < lista.length(); i++) if (igual(lista.getJSONObject(i), a)) return;
            lista.put(new JSONObject(a.json()));
            while (lista.length() > GUARDA) lista.remove(0);
            p.edit().putString(CHAVE, lista.toString()).apply();
        } catch (Exception ignorado) { }
    }
    private static boolean igual(JSONObject o, AvisoBanco a) {
        return o.optString("b").equals(a.banco) && o.optString("k").equals(a.tipo) && Math.abs(o.optDouble("v") - a.valor) < 0.005
            && o.optString("l").equals(a.loja) && o.optString("c").equals(a.fim) && Math.abs(o.optLong("t") - a.t) <= JANELA_REPETIDO;
    }

    /**
     * "&nb=[…]": os avisos ainda não entregues ao app, os mais antigos primeiro, até 40 por abertura (o resto vai na próxima).
     * Campos: t (hora, ms), b (banco), k (tipo), v (valor), l (loja ou nome do Pix), c (final do cartão), p (parcelas).
     * Marca como entregues aqui mesmo, como o &of= das ofertas. Sem avisos novos: texto vazio.
     */
    static synchronized String texto(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray lista = new JSONArray(p.getString(CHAVE, "[]")), novos = new JSONArray();
            for (int i = 0; i < lista.length() && novos.length() < POR_ABERTURA; i++) {
                JSONObject o = lista.getJSONObject(i);
                if (o.optInt("e") == 1) continue;
                novos.put(new JSONObject(o.toString()));   // cópia sem a marca "e"
                o.put("e", 1);
            }
            if (novos.length() == 0) return "";
            p.edit().putString(CHAVE, lista.toString()).apply();
            return "&nb=" + Uri.encode(novos.toString());
        } catch (Exception e) { return ""; }
    }

    /** A pessoa já deu o acesso às notificações a este app (Ajustes do Android)? */
    static boolean ligado(Context c) {
        try { return NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName()); } catch (Exception e) { return false; }
    }
}
