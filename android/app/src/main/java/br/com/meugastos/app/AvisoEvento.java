package br.com.meugastos.app;

import android.content.*;
import android.speech.tts.TextToSpeech;
import java.util.*;
import org.json.*;

/**
 * Aviso por voz: o motorista está perto de um evento grande na hora em que o público sai.
 * Os eventos são os mesmos da tela Onde rodar (dados/eventos.json, público). A posição nunca sai do aparelho: a conta é feita aqui.
 */
final class AvisoEvento {
    private AvisoEvento() { }
    static final String ENDERECO = "https://meugastos.com.br/dados/eventos.json";
    static final double PERTO_M = 4000, BUSCA_KM = 2;
    static final long ANTES_MS = 60 * 60_000L, DEPOIS_MS = 120 * 60_000L, BUSCA_MS = 3 * 3600_000L, ENTRE_OFERTAS_MS = 15 * 60_000L;
    private static volatile boolean buscando;
    private static TextToSpeech voz;

    /** O evento no auge (de 1 h antes a 2 h depois de o público sair) mais perto daqui, até 4 km; null = nenhum. */
    static JSONObject perto(String json, double lat, double lng, long agora) {
        if (json == null || json.isEmpty() || (lat == 0 && lng == 0)) return null;
        JSONObject melhor = null; double d0 = PERTO_M;
        try {
            JSONArray l = new JSONObject(json).optJSONArray("eventos");
            for (int i = 0; l != null && i < l.length(); i++) {
                JSONObject e = l.optJSONObject(i); long p = e == null ? 0 : pico(e);
                if (p == 0 || e.optString("nome").isEmpty() || agora < p - ANTES_MS || agora > p + DEPOIS_MS) continue;
                double d = Posicoes.metros(lat, lng, e.optDouble("lat", 0), e.optDouble("lng", 0));
                if (d <= d0) { d0 = d; melhor = e; }
            }
        } catch (JSONException ruim) { return null; }
        return melhor;
    }
    static long pico(JSONObject e) {
        try { java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US); f.setLenient(false); Date d = f.parse(e.optString("pico")); return d == null ? 0 : d.getTime(); }
        catch (java.text.ParseException semHora) { return 0; }
    }
    /** "23 horas", "1 hora", "22 e 30". */
    static String hora(long t) {
        Calendar c = Calendar.getInstance(); c.setTimeInMillis(t); int h = c.get(Calendar.HOUR_OF_DAY), m = c.get(Calendar.MINUTE);
        return h == 0 && m == 0 ? "meia-noite" : m > 0 ? h + " e " + m : h + (h == 1 ? " hora" : " horas");
    }
    static String fraseDaZona(JSONObject e, long agora) {
        long p = pico(e); return "Você está perto de " + nome(e) + ". " + (agora < p ? "O público deve sair perto de " + hora(p) + "." : "O público deve estar saindo agora.");
    }
    static String fraseDaOferta(JSONObject e) { return "Corrida perto de " + nome(e) + "."; }
    private static String nome(JSONObject e) { return e.optString("nome").replace(":", ","); }

    private static SharedPreferences p(Context c) { return c.getSharedPreferences("avisoEvento", Context.MODE_PRIVATE); }
    static boolean ligado(Context c) { return !"0".equals(c.getSharedPreferences("bolha", Context.MODE_PRIVATE).getString("ve", "1")); }

    /** Chamado a cada posição, com a jornada rodando. Fala uma vez por evento. */
    static void posicao(Context c, double lat, double lng, long agora) {
        if (!ligado(c)) return;
        busca(c, agora);
        JSONObject e = perto(p(c).getString("json", ""), lat, lng, agora); if (e == null) return;
        String k = e.optString("id") + "|" + pico(e);
        if (k.equals(p(c).getString("falei", ""))) return;
        p(c).edit().putString("falei", k).putLong("oferta", agora).apply(); fala(c, fraseDaZona(e, agora));
    }
    /** Tocou uma corrida com embarque perto, e o motorista está perto do evento. No máximo uma vez a cada 15 minutos. */
    static boolean oferta(Context c, double lat, double lng, double buscaKm, long agora) {
        if (!ligado(c) || buscaKm <= 0 || buscaKm > BUSCA_KM || agora - p(c).getLong("oferta", 0) < ENTRE_OFERTAS_MS) return false;
        JSONObject e = perto(p(c).getString("json", ""), lat, lng, agora); if (e == null) return false;
        p(c).edit().putLong("oferta", agora).apply(); fala(c, fraseDaOferta(e)); return true;
    }

    private static void busca(Context c, long agora) {
        if (buscando || agora - p(c).getLong("busca", 0) < BUSCA_MS) return;
        buscando = true; p(c).edit().putLong("busca", agora).apply(); final Context app = c.getApplicationContext();
        new Thread(() -> {
            java.net.HttpURLConnection h = null;
            try {
                h = (java.net.HttpURLConnection) new java.net.URL(ENDERECO).openConnection(); h.setConnectTimeout(8000); h.setReadTimeout(8000);
                if (h.getResponseCode() == 200) {
                    java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream(); byte[] q = new byte[4096]; int n;
                    try (java.io.InputStream i = h.getInputStream()) { while ((n = i.read(q)) > 0 && b.size() < 200_000) b.write(q, 0, n); }
                    String t = b.toString("UTF-8"); if (new JSONObject(t).optJSONArray("eventos") != null) p(app).edit().putString("json", t).apply();
                }
            } catch (Exception semRede) { /* valem os últimos que chegaram; tenta de novo depois */ }
            finally { if (h != null) h.disconnect(); buscando = false; }
        }, "eventos").start();
    }

    private static void fala(Context c, String frase) {
        try {
            if (voz != null) { voz.speak(frase, TextToSpeech.QUEUE_ADD, null, "evento"); return; }
            final TextToSpeech[] v = new TextToSpeech[1];
            v[0] = new TextToSpeech(c.getApplicationContext(), ok -> new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> {
                if (ok != TextToSpeech.SUCCESS || v[0] == null) { if (voz == v[0]) voz = null; return; }
                v[0].setLanguage(new Locale("pt", "BR")); v[0].speak(frase, TextToSpeech.QUEUE_ADD, null, "evento");
            }));
            voz = v[0];
        } catch (Throwable t) { Registro.erro(c, "AvisoEvento.fala", t); }
    }
    static void fecha() { if (voz != null) { try { voz.shutdown(); } catch (Throwable ignorado) { } voz = null; } }
}
