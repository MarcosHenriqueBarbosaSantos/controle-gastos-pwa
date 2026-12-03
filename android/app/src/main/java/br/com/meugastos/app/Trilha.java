package br.com.meugastos.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.location.Address;
import android.location.Geocoder;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.FileWriter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * O trajeto da jornada, guardado só no celular: um ponto por linha ("segundos desde o começo,lat,lng") em
 * trilha-<ini>.txt. Os bairros vêm do Geocoder do próprio Android, por célula de ~1 km (0,01 grau), e ficam
 * guardados para não perguntar de novo. O app recebe tudo pelo endereço (&tr=…&bz=…) quando abre.
 */
final class Trilha {
    private static final String PREFS = "trilha";
    private static final Set<String> pedindo = new HashSet<>();

    static File arquivo(Context c, long ini) { return new File(c.getFilesDir(), "trilha-" + ini + ".txt"); }

    static void anota(Context c, long ini, long t, double lat, double lng) {
        try (FileWriter w = new FileWriter(arquivo(c, ini), true)) {
            w.write(((t - ini) / 1000) + "," + String.format(Locale.ROOT, "%.5f,%.5f", lat, lng) + "\n");
        } catch (Exception ignorado) { }
        bairroDe(c, lat, lng);
    }

    static String celula(double lat, double lng) { return Math.round(lat * 100) + ":" + Math.round(lng * 100); }

    /** O nome do bairro (ou da cidade) da célula, pedido uma vez ao Geocoder e guardado. */
    static void bairroDe(Context c, double lat, double lng) {
        final String k = celula(lat, lng);
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (p.contains("b:" + k) || pedindo.contains(k) || !Geocoder.isPresent()) return;
        pedindo.add(k);
        try {
        Geocoder g = new Geocoder(c, new Locale("pt", "BR"));
        Handler h = new Handler(Looper.getMainLooper());
        if (Build.VERSION.SDK_INT >= 33) {
            g.getFromLocation(lat, lng, 1, new Geocoder.GeocodeListener() {
                @Override public void onGeocode(List<Address> l) { h.post(() -> guarda(c, k, l)); }
                @Override public void onError(String e) { h.post(() -> pedindo.remove(k)); }
            });
        } else {
            new Thread(() -> {
                List<Address> l = null;
                try { l = g.getFromLocation(lat, lng, 1); } catch (Exception ignorado) { }
                final List<Address> r = l;
                h.post(() -> guarda(c, k, r));
            }).start();
        }
        } catch (Exception e) { pedindo.remove(k); }   // sem Geocoder no aparelho: fica sem o nome do bairro
    }

    private static void guarda(Context c, String k, List<Address> l) {
        pedindo.remove(k);
        if (l == null || l.isEmpty()) return;
        Address a = l.get(0);
        String nome = a.getSubLocality() != null ? a.getSubLocality() : a.getLocality() != null ? a.getLocality() : a.getSubAdminArea();
        if (nome == null || nome.trim().isEmpty()) return;
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("b:" + k, nome.trim()).apply();
    }

    /** Os pontos da jornada: {segundos, lat, lng}. Até 1.500 (pula pontos do meio quando passa disso, sem perder as paradas). */
    static List<double[]> pontos(Context c, long ini) {
        List<double[]> l = new ArrayList<>();
        File f = arquivo(c, ini);
        if (!f.exists()) return l;
        try (BufferedReader r = new BufferedReader(new FileReader(f))) {
            String s;
            while ((s = r.readLine()) != null) {
                String[] p = s.split(",");
                if (p.length == 3) try { l.add(new double[]{Double.parseDouble(p[0]), Double.parseDouble(p[1]), Double.parseDouble(p[2])}); } catch (Exception ignorado) { }
            }
        } catch (Exception ignorado) { }
        if (l.size() <= 1500) return l;
        int passo = (int) Math.ceil(l.size() / 1500.0);
        List<double[]> m = new ArrayList<>();
        for (int i = 0; i < l.size(); i++) {
            boolean parada = i + 1 < l.size() && l.get(i + 1)[0] - l.get(i)[0] >= 90;
            if (i % passo == 0 || parada || i == l.size() - 1) m.add(l.get(i));
        }
        return m;
    }

    /**
     * "&tr=<trajeto>&bz=<bairros>" (quem chama põe o &ini=): o trajeto em polilinha (o mesmo jeito do Google: segundos, lat×1e5, lng×1e5,
     * cada um como diferença do ponto anterior) e os bairros das células por onde passou. Vazio sem trajeto.
     */
    static String texto(Context c, long ini) {
        if (ini <= 0) return "";
        List<double[]> l = pontos(c, ini);
        if (l.isEmpty()) return "";
        StringBuilder b = new StringBuilder();
        long ps = 0, plat = 0, plng = 0;
        Set<String> celulas = new HashSet<>();
        for (double[] p : l) {
            long s = Math.round(p[0]), la = Math.round(p[1] * 1e5), ln = Math.round(p[2] * 1e5);
            codifica(b, s - ps); codifica(b, la - plat); codifica(b, ln - plng);
            ps = s; plat = la; plng = ln;
            celulas.add(celula(p[1], p[2]));
        }
        JSONObject bz = new JSONObject();
        SharedPreferences pr = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        for (String k : celulas) { String n = pr.getString("b:" + k, null); if (n != null) try { bz.put(k, n); } catch (Exception ignorado) { } }
        return "&tr=" + Uri.encode(b.toString()) + "&bz=" + Uri.encode(bz.toString());
    }

    private static void codifica(StringBuilder b, long v) {
        v = v < 0 ? ~(v << 1) : v << 1;
        while (v >= 0x20) { b.append((char) ((0x20 | (v & 0x1f)) + 63)); v >>= 5; }
        b.append((char) (v + 63));
    }

    /** Apaga trajetos com mais de 20 dias: o app já guardou o que precisava. */
    static void limpaVelhas(Context c) {
        File[] fs = c.getFilesDir().listFiles();
        if (fs == null) return;
        long limite = System.currentTimeMillis() - 20L * 86400000L;
        for (File f : fs) if (f.getName().startsWith("trilha-") && f.lastModified() < limite) f.delete();
    }
}
