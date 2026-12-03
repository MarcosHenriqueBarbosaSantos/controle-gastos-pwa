package br.com.meugastos.app;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A oferta de corrida lida da tela (texto do leitor do celular): valor, busca, viagem, embarque e destino,
 * e a nota pelas faixas do motorista (por km, por hora, por minuto). Mesma regra de js/oferta.js e de avaliaOferta (motorista.js).
 */
final class Oferta {
    double valor, buscaKm, buscaMin, viagemKm, viagemMin, km, min, porKm, porHora = -1, porMin = -1;
    String app = "", embarque = "", destino = "", cKm, cHora, cMin, geral;
    double lat = 0, lng = 0;   // onde o motorista estava quando a oferta tocou
    long t = System.currentTimeMillis();

    private static final Pattern VALOR = Pattern.compile("(\\+?)\\s?R\\$\\s?(\\d{1,4}(?:\\.\\d{3})*(?:,\\d{2})?)(?![\\d,])");
    private static final Pattern PAR = Pattern.compile("(\\d{1,3})\\s*(?:min(?:utos?)?)\\.?\\s*[(·•-]?\\s*\\(?\\s*(\\d{1,4}(?:[.,]\\d{1,2})?)\\s*(km|m)\\b", Pattern.CASE_INSENSITIVE);

    /** null quando a tela não tem uma oferta (valor + minutos e km). faixas: {ruim, otima} de cada medida. */
    static Oferta le(String texto, String appCor, double[] fk, double[] fh, double[] fm) {
        String[] linhas = texto.split("\n");
        Oferta o = new Oferta();
        List<double[]> pares = new ArrayList<>();   // {min, km, linha}
        for (int i = 0; i < linhas.length; i++) { Matcher m = PAR.matcher(linhas[i]); while (m.find()) { double dist = Double.parseDouble(m.group(2).replace(".", "").replace(",", ".")); if (m.group(3).equalsIgnoreCase("m")) dist = Math.round(dist / 100) / 10.0; else dist = Double.parseDouble(m.group(2).replace(",", ".")); pares.add(new double[]{Double.parseDouble(m.group(1)), dist, i}); } }
        // o preço é o "R$" mais perto ANTES do primeiro par: no mapa, em cima, há "R$ 0,00" dos ganhos e "+R$ 3,25" da dinâmica
        int ate = pares.isEmpty() ? linhas.length - 1 : (int) pares.get(0)[2];
        fora:
        for (int i = ate; i >= 0; i--) {
            Matcher m = VALOR.matcher(linhas[i]);
            while (m.find()) {
                String depois = linhas[i].substring(m.end(), Math.min(linhas[i].length(), m.end() + 14)).toLowerCase(Locale.ROOT).replace(" ", "");
                String v = m.group(2); double val = num(v.contains(",") ? v : v + ",00");
                if (!m.group(1).isEmpty() || !(val > 0) || depois.startsWith("/km") || depois.startsWith("/h") || depois.contains("porkm") || depois.contains("porhora") || depois.contains("kmaprox") || depois.startsWith("inclu")) continue;
                o.valor = val; break fora;
            }
        }
        if (!(o.valor > 0) || pares.isEmpty() || o.valor > 3000) return null;
        // Uber (2026): primeiro vem o total "31 min · 8,7 km" e depois a busca e a viagem. Se o primeiro par é a soma dos dois seguintes, ele sai.
        if (pares.size() >= 3 && Math.abs(pares.get(0)[0] - (pares.get(1)[0] + pares.get(2)[0])) <= 2 && Math.abs(pares.get(0)[1] - (pares.get(1)[1] + pares.get(2)[1])) <= 0.3) pares.remove(0);
        double[] busca = pares.size() >= 2 ? pares.get(0) : new double[]{0, 0, -1}, viagem = pares.size() >= 2 ? pares.get(1) : pares.get(0);
        o.buscaMin = busca[0]; o.buscaKm = busca[1]; o.viagemMin = viagem[0]; o.viagemKm = viagem[1];
        o.km = Math.round((o.buscaKm + o.viagemKm) * 10) / 10.0; o.min = o.buscaMin + o.viagemMin;
        if (!(o.km > 0)) return null;
        o.embarque = endereco(linhas, (int) busca[2]); o.destino = endereco(linhas, (int) viagem[2]);
        String low = texto.toLowerCase(Locale.ROOT);
        o.app = low.contains("indrive") ? "inDrive" : low.contains("uber") ? "Uber" : appCor;
        o.porKm = r2(o.valor / o.km);
        if (o.min > 0) { o.porHora = r2(o.valor / (o.min / 60.0)); o.porMin = r2(o.valor / o.min); }
        o.cKm = cor(o.porKm, fk); o.cHora = o.min > 0 ? cor(o.porHora, fh) : null; o.cMin = o.min > 0 ? cor(o.porMin, fm) : null;
        boolean todasOtimas = true, todasRuins = true;
        for (String c : new String[]{o.cKm, o.cHora, o.cMin}) { if (c == null) continue; if (!c.equals("otima")) todasOtimas = false; if (!c.equals("ruim")) todasRuins = false; }
        o.geral = todasOtimas ? "otima" : todasRuins ? "ruim" : "mediana";
        return o;
    }

    /** "assinatura" para não mostrar a mesma oferta duas vezes. */
    String assinatura() { return valor + "|" + km + "|" + min; }

    private static String endereco(String[] linhas, int depoisDe) {
        if (depoisDe < 0) return "";
        StringBuilder b = new StringBuilder(); int n = 0;
        for (int i = depoisDe + 1; i < linhas.length && n < 2; i++) {
            String l = linhas[i].trim(), low = l.toLowerCase(Locale.ROOT);
            if (low.startsWith("selecionar") || low.startsWith("aceitar") || low.startsWith("recusar") || l.contains("R$") || PAR.matcher(l).find()) break;
            if (l.length() >= 4) { if (b.length() > 0) b.append(", "); b.append(l); n++; }
        }
        return b.toString();
    }
    private static String cor(double v, double[] f) { return v <= f[0] ? "ruim" : v >= f[1] ? "otima" : "mediana"; }
    private static double num(String t) { return Double.parseDouble(t.replace(".", "").replace(",", ".")); }
    private static double r2(double v) { return Math.round(v * 100) / 100.0; }

    /** Para o histórico do app: uma linha curta, sem dados pessoais (só a corrida). */
    String json() {
        return String.format(Locale.ROOT, "{\"t\":%d,\"valor\":%.2f,\"km\":%.1f,\"min\":%.0f,\"app\":\"%s\",\"g\":\"%s\",\"emb\":\"%s\",\"dest\":\"%s\",\"lat\":%.4f,\"lng\":%.4f}",
                t, valor, km, min, app, geral, limpa(embarque), limpa(destino), lat, lng);
    }

    /** Histórico: as últimas 60 ofertas vistas (valores, app, endereços e onde tocou), entregues ao app quando ele abre. */
    static void guarda(android.content.Context c, Oferta o) {
        android.content.SharedPreferences p = c.getSharedPreferences("bolha", android.content.Context.MODE_PRIVATE);
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("ofertas", "[]"));
            a.put(new org.json.JSONObject(o.json()));
            while (a.length() > 60) a.remove(0);
            p.edit().putString("ofertas", a.toString()).apply();
        } catch (Exception ignorado) { }
    }
    /** Marca (ou desmarca) uma oferta como aceita, pelo horário em que tocou. */
    static void marcaAceita(android.content.Context c, long t, boolean aceita) {
        android.content.SharedPreferences p = c.getSharedPreferences("bolha", android.content.Context.MODE_PRIVATE);
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("ofertas", "[]"));
            for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optLong("t") == t) a.getJSONObject(i).put("ac", aceita);
            p.edit().putString("ofertas", a.toString()).apply();
        } catch (Exception ignorado) { }
    }
    /** "&of=[…]": as ofertas ainda não entregues ao app (até 25). */
    static String texto(android.content.Context c) {
        android.content.SharedPreferences p = c.getSharedPreferences("bolha", android.content.Context.MODE_PRIVATE);
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("ofertas", "[]")), novas = new org.json.JSONArray();
            long ate = p.getLong("ofertasEntregues", 0);
            for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).getLong("t") > ate) novas.put(a.getJSONObject(i));
            if (novas.length() == 0) return "";
            while (novas.length() > 25) novas.remove(0);
            p.edit().putLong("ofertasEntregues", novas.getJSONObject(novas.length() - 1).getLong("t")).apply();
            return "&of=" + android.net.Uri.encode(novas.toString());
        } catch (Exception e) { return ""; }
    }
    private static String limpa(String s) { return s == null ? "" : s.replace("\\", " ").replace("\"", " ").replace("\n", " "); }
}
