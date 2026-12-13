package br.com.meugastos.app;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * "Ajudar a melhorar a leitura": manda cada oferta lida e entendida (o texto da tela SEM endereço: ColetaTexto)
 * para a tabela leituras_oferta do Supabase, para estudar e acertar a leitura.
 * Nasce DESLIGADA. Só liga depois do "Concordo e ligar" no aviso (ColetaConsent); a chave antiga "ajudaLeitura" não vale.
 * Cada texto vai uma vez só; no máximo 1 por segundo.
 */
final class Coleta {
    private static final String URL_TABELA = "https://ebaivarzdqekmhnyrwxo.supabase.co/rest/v1/leituras_oferta";
    private static final String CHAVE = "sb_publishable_r-lrx9IbokblU_vquzuN0w_GSeUMv5p";
    private static final Set<Integer> jaFoi = new HashSet<>();
    private static long ultimaEm = 0;

    /** Ponte entre o SharedPreferences "bolha" e a regra pura do consentimento. */
    static ColetaConsent.Guarda guarda(Context c) {
        final SharedPreferences p = c.getSharedPreferences("bolha", Context.MODE_PRIVATE);
        return new ColetaConsent.Guarda() {
            public boolean tem(String k) { return p.contains(k); }
            public boolean le(String k, boolean padrao) { return p.getBoolean(k, padrao); }
            public void grava(String k, boolean v) { p.edit().putBoolean(k, v).apply(); }
        };
    }
    static boolean ligada(Context c) { return c != null && ColetaConsent.ligada(guarda(c)); }
    /** True uma vez só: quem já podia estar enviando pela chave antiga e ainda não respondeu ao aviso novo. */
    static boolean precisaPerguntar(Context c) {
        return c != null && ColetaConsent.precisaPerguntar(guarda(c), c.getSharedPreferences("bolha", Context.MODE_PRIVATE).contains(ColetaConsent.CHAVE_APARELHO));
    }
    /** O código curto do aparelho nos envios (sem nome nem e-mail). Vazio se nunca enviou. */
    static String codigoDoAparelho(Context c) { return c.getSharedPreferences("bolha", Context.MODE_PRIVATE).getString(ColetaConsent.CHAVE_APARELHO, ""); }

    static void manda(Context c, String app, String origem, Oferta o, String texto) {
        if (c == null || texto == null || o == null || !ligada(c)) return;   // só oferta reconhecida: tela de navegação ou leitura que não entendeu nunca vai
        try { texto = ColetaTexto.limpa(texto); } catch (Throwable t) { return; }   // sem rua, número nem CEP; se não der para limpar, não manda
        if (texto.isEmpty()) return;
        int chave = (app + "|" + texto).hashCode();
        long ag = System.currentTimeMillis();
        synchronized (jaFoi) {
            if (jaFoi.contains(chave) || ag - ultimaEm < 1000) return;
            jaFoi.add(chave); ultimaEm = ag;
            if (jaFoi.size() > 500) jaFoi.clear();
        }
        SharedPreferences p = c.getSharedPreferences("bolha", Context.MODE_PRIVATE);
        String aparelho = p.getString("aparelho", "");
        if (aparelho.isEmpty()) { aparelho = UUID.randomUUID().toString().substring(0, 8); p.edit().putString("aparelho", aparelho).apply(); }
        String versao = ""; try { versao = String.valueOf(c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode); } catch (Exception ignorado) { }
        try {
            org.json.JSONObject j = new org.json.JSONObject();
            j.put("aparelho", aparelho); j.put("versao", versao); j.put("app", app); j.put("origem", origem);
            j.put("entendeu", o != null);
            if (o != null) { j.put("valor", o.valor); j.put("km", o.km); j.put("min", o.min); }
            j.put("texto", texto.length() > 7900 ? texto.substring(0, 7900) : texto);
            final byte[] corpo = j.toString().getBytes(StandardCharsets.UTF_8);
            new Thread(() -> {
                HttpURLConnection h = null;
                try {
                    h = (HttpURLConnection) new URL(URL_TABELA).openConnection();
                    h.setRequestMethod("POST"); h.setDoOutput(true); h.setConnectTimeout(8000); h.setReadTimeout(8000);
                    h.setRequestProperty("apikey", CHAVE); h.setRequestProperty("Authorization", "Bearer " + CHAVE);
                    h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("Prefer", "return=minimal");
                    try (OutputStream s = h.getOutputStream()) { s.write(corpo); }
                    h.getResponseCode();
                } catch (Exception ignorado) {
                } finally { if (h != null) h.disconnect(); }
            }).start();
        } catch (Exception ignorado) { }
    }
}
