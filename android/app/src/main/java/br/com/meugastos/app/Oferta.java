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
    String nota = "";
    double valor, buscaKm, buscaMin, viagemKm, viagemMin, km, min, porKm, porHora = -1, porMin = -1;
    String app = "", embarque = "", destino = "", cKm, cHora, cMin, geral;
    double lat = 0, lng = 0;   // onde o motorista estava quando a oferta tocou
    long t = System.currentTimeMillis();

    private static final Pattern VALOR = Pattern.compile("(\\+?)\\s?R\\$\\s?(\\d{1,4}(?:\\.\\d{3})*(?:,\\d{2})?)(?!\\d|,\\d)");
    /** "6 min (3.0 km)", "3 min • 0.6 km", "1 h e 7 min (49.4 km)", "6 h • 397.9 km", "(7 min 1,8 km) Endereço", "3 min (800 m)". */
    static final Pattern MARCA_DE_OFERTA = Pattern.compile("aceit|selecionar|tenho interesse|confirmar|recusar|negocia|corridas|est\\.?\\s*de\\s*r\\$|/\\s*km|por deslocamento|inclu[ií]d|exclusivo|verificado|perfil (?:premium|essencial)|ofert|solicita", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern NOSSO_CARTAO = Pattern.compile("(?:[ÓO]tima|Mediana|Ruim)\\s+R\\$|^(?:UBER|99|INDRIVE)\\s*[·.•-]|^\\s*/\\s*(?:hora|min)\\s*$");
    private static final Pattern EST_DE = Pattern.compile("est\\.?\\s*de", Pattern.CASE_INSENSITIVE);
    private static final Pattern FIM_MIN = Pattern.compile("\\b\\d{1,3}\\s*min(?:utos?)?\\.?\\s*[(·•-]?\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern COMECA_KM = Pattern.compile("^[(·•-]?\\s*\\(?\\s*\\d{1,4}(?:[.,]\\d{1,2})?\\s*k?m\\b", Pattern.CASE_INSENSITIVE);
    static final Pattern PAR = Pattern.compile("(?:(\\d{1,2})\\s*h(?:oras?)?\\b(?:\\s*e)?\\s*(?:(\\d{1,3})\\s*min(?:utos?)?)?|(\\d{1,3})\\s*min(?:utos?)?)\\.?\\s*[(·•-]?\\s*\\(?\\s*(\\d{1,4}(?:[.,]\\d{1,2})?)\\s*(km|m)\\b\\)?", Pattern.CASE_INSENSITIVE);
    /** Onde o endereço acaba: botões, a nota do passageiro, paradas e avisos do cartão (igual a FIM_DO_ENDERECO de js/oferta.js). */
    private static final Pattern FIM = Pattern.compile("^(selecionar|aceitar|recusar|confirmar|ver |tenho interesse|iniciar naveg|verificado|reserva\\b|viagem longa|caso voc|\\d+\\s*parada|[★*]|\\d,\\d{2}\\s*[·(]|\\d+\\s*minutos do destino|confirma[çc][ãa]o)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    /** null quando a tela não tem uma oferta (valor + minutos e km). faixas: {ruim, otima} de cada medida. Mesma regra de leituraDaOferta (js/oferta.js). */
    static Oferta le(String texto, String appCor, double[] fk, double[] fh, double[] fm) {
        List<String> ls = new ArrayList<>();
        for (String l : texto.split("\n")) { String x = l.replaceAll("\\s+", " ").trim(); if (!x.isEmpty() && !NOSSO_CARTAO.matcher(x).find()) ls.add(x); }
        // o app às vezes quebra "(7 min" e "2,2 km)" em duas linhas: junta de volta (igual a juntaPares de js/oferta.js)
        for (int i = 0; i + 1 < ls.size(); i++) if (FIM_MIN.matcher(ls.get(i)).find() && COMECA_KM.matcher(ls.get(i + 1)).find()) { ls.set(i, ls.get(i) + " " + ls.get(i + 1)); ls.remove(i + 1); }
        String[] linhas = ls.toArray(new String[0]);
        // só é oferta se tiver algo que só a tela de oferta tem; a viagem em andamento ("Destino de…", ganhos "R$ 35,05") não é
        if (!MARCA_DE_OFERTA.matcher(String.join("\n", ls)).find()) return null;
        Oferta o = new Oferta();
        List<double[]> pares = new ArrayList<>();   // {min, km, linha}
        List<String> restos = new ArrayList<>();
        for (int i = 0; i < linhas.length; i++) {
            Matcher m = PAR.matcher(linhas[i]);
            while (m.find()) {
                double h = m.group(1) != null ? Double.parseDouble(m.group(1)) : 0;
                double mi = m.group(2) != null ? Double.parseDouble(m.group(2)) : m.group(3) != null ? Double.parseDouble(m.group(3)) : 0;
                double dist = m.group(5).equalsIgnoreCase("m") ? Math.round(num(m.group(4)) / 100) / 10.0 : Double.parseDouble(m.group(4).replace(",", "."));
                pares.add(new double[]{h * 60 + mi, dist, i}); restos.add(linhas[i].substring(m.end()).trim());
            }
        }
        // Uber: primeiro vem o total "31 min · 8,7 km"; se o primeiro par é a soma dos dois seguintes, ele sai (também um leitor de outro app por cima)
        if (pares.size() >= 3 && (Math.abs(pares.get(0)[0] - (pares.get(1)[0] + pares.get(2)[0])) <= 2 || EST_DE.matcher(linhas[(int) pares.get(0)[2]]).find())) { pares.remove(0); restos.remove(0); }
        // o preço: o "R$" mais perto ANTES da busca (no mapa há "R$ 0,00" dos ganhos e "+R$ 3,25" da dinâmica); se não houver, até a viagem
        int ate = pares.isEmpty() ? linhas.length - 1 : (int) pares.get(0)[2], fim = pares.isEmpty() ? linhas.length - 1 : (int) pares.get(pares.size() - 1)[2];
        List<Integer> ordem = new ArrayList<>();
        for (int i = ate; i >= 0; i--) ordem.add(i);
        for (int i = ate + 1; i <= fim; i++) ordem.add(i);
        fora:
        for (int i : ordem) {
            Matcher m = VALOR.matcher(linhas[i]);
            while (m.find()) {
                String seguinte = linhas[i].substring(m.end());
                String depois = seguinte.substring(0, Math.min(seguinte.length(), 14)).toLowerCase(Locale.ROOT);
                String v = m.group(2); double val = num(v.contains(",") ? v : v + ",00");
                boolean palavra = seguinte.matches("(?is)^\\s*\\p{L}{2,}.*");
                if (!m.group(1).isEmpty() || !(val > 0) || seguinte.trim().startsWith("/") || depois.replace(" ", "").startsWith("/km") || depois.replace(" ", "").startsWith("/h") || depois.contains(" por ") || depois.startsWith("por ") || depois.contains("km aprox") || depois.contains("inclu") || palavra) continue;
                o.valor = val; break fora;
            }
        }
        if (!(o.valor > 0) || pares.isEmpty() || o.valor > 5000) return null;
        boolean dois = pares.size() >= 2;
        double[] busca = dois ? pares.get(0) : new double[]{0, 0, -1}, viagem = dois ? pares.get(1) : pares.get(0);
        o.buscaMin = busca[0]; o.buscaKm = busca[1]; o.viagemMin = viagem[0]; o.viagemKm = viagem[1];
        o.km = Math.round((o.buscaKm + o.viagemKm) * 10) / 10.0; o.min = o.buscaMin + o.viagemMin;
        if (!(o.km > 0)) return null;
        o.embarque = dois ? endereco(linhas, (int) busca[2], restos.get(0)) : ""; o.destino = endereco(linhas, (int) viagem[2], restos.get(dois ? 1 : 0));
        o.nota = notaDoPassageiro(linhas);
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

    private static final Pattern RUA = Pattern.compile("(?:^|,\\s*|\\s)((?:R\\.|Rua|Av\\.?|Avenida|Al\\.|Alameda|Estr\\.|Estrada|Rod\\.|Rodovia|P[çc]a\\.?|Pra[çc]a|Travessa|Tv\\.|Largo|Viela|Via|Pq\\.)\\s[^,]+?)\\s*(?:,\\s*(\\d{1,5}[A-Za-z]?)\\b)?(?=,|$)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    /** Endereço para o Waze: só a rua, o número e a cidade ("Rua das Violetas, 158, Hortolândia"), sem bairro. Igual a enderecoParaWaze (js/oferta.js). */
    static String paraWaze(String end) {
        if (end == null) return "";
        String t = end.replaceAll("\\s+", " ").replaceAll("\\s*,\\s*(,\\s*)+", ", ").trim();
        Matcher m = RUA.matcher(t);
        if (!m.find()) return t;
        String rua = m.group(1).trim(), num = m.group(2);
        if (num == null) { Matcher n = Pattern.compile("^\\s*,?\\s*(\\d{1,5})\\b").matcher(t.substring(m.end())); if (n.find()) num = n.group(1); }
        String[] partes = t.split(",");
        String cidade = partes[partes.length - 1].replaceAll("\\d.*", "").replaceAll("^\\s*-\\s*", "").trim();
        StringBuilder b = new StringBuilder(rua);
        if (num != null) b.append(", ").append(num);
        if (cidade.length() >= 3 && !rua.toLowerCase(Locale.ROOT).contains(cidade.toLowerCase(Locale.ROOT))) b.append(", ").append(cidade);
        return b.toString();
    }

    /** Lugares conhecidos pelo nome da rua ou do bairro: "Perto da Rodoviária Tietê". Vazio se nenhum. */
    private static final String[][] LUGARES = {
        {"tiet|cruzeiro do sul|carandiru", "Perto da Rodoviária Tietê"},
        {"jabaquara", "Perto da Rodoviária Jabaquara"},
        {"barra funda|auro soares|memorial da america", "Perto do Terminal Barra Funda"},
        {"palestra it|francisco matarazzo|agua branca|allianz", "Perto do Allianz Parque (shows e jogos)"},
        {"congonhas|washington lu", "Perto do Aeroporto de Congonhas"},
        {"cumbica|helio smidt|aeroporto internacional|gru airport", "Aeroporto de Guarulhos"},
        {"viracopos", "Aeroporto de Viracopos"},
        {"morumbi|giovanni gronchi", "Perto do estádio do Morumbis (shows e jogos)"},
        {"itaquera|miguel ignacio curi|neo quimica", "Perto da Neo Química Arena (shows e jogos)"},
        {"anhembi|olavo fontoura", "Perto do Anhembi (eventos)"},
        {"expo center norte|otto baumgart|center norte", "Perto do Expo Center Norte (eventos)"},
        {"sao paulo expo|imigrantes", "Perto do São Paulo Expo (eventos)"},
        {"interlagos|senna", "Perto do Autódromo de Interlagos"},
        {"pacaembu|charles miller", "Perto do Pacaembu"},
        {"ibirapuera|pedro alvares cabral", "Perto do Parque Ibirapuera"},
        {"paulista", "Avenida Paulista"},
        {"rodoviari", "Rodoviária"},
        {"aeroporto", "Aeroporto"},
        {"hospital", "Hospital"},
        {"shopping", "Shopping"},
        {"terminal", "Terminal de ônibus"},
        {"estacao|metro ", "Estação de metrô ou trem"},
    };
    static String perto(String end) {
        if (end == null || end.isEmpty()) return "";
        String t = java.text.Normalizer.normalize(end, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
        for (String[] l : LUGARES) for (String k : l[0].split("\\|")) if (t.contains(k)) return l[1];
        return "";
    }

    private static final Pattern NOTA = Pattern.compile("(?:[★*]\\s*([1-5][.,]\\d{1,2})\\b|\\b([1-5][.,]\\d{2})\\s*(?:[★*·(]|$))");
    private static final Pattern NAO_NOTA = Pattern.compile("R\\$|\\bkm\\b|\\bmin\\b", Pattern.CASE_INSENSITIVE);
    /** A nota do passageiro ("★ 4,92", "4.95 (120)"), igual a notaDoPassageiro (js/oferta.js). */
    static String notaDoPassageiro(String[] ls) {
        for (String l : ls) { if (NAO_NOTA.matcher(l).find()) continue; Matcher m = NOTA.matcher(l); if (m.find()) return (m.group(1) != null ? m.group(1) : m.group(2)).replace(".", ","); }
        return "";
    }
    /** "assinatura" para não mostrar a mesma oferta duas vezes. */
    String assinatura() { return valor + "|" + km + "|" + min; }

    /** As linhas depois do par (até 3), parando em botão, nota, parada ou aviso. O resto da linha do par conta primeiro (99 Negocia). */
    private static String endereco(String[] linhas, int depoisDe, String resto) {
        if (depoisDe < 0) return "";
        StringBuilder b = new StringBuilder(); int n = 0;
        if (resto != null && resto.length() >= 3 && !FIM.matcher(resto).find()) { b.append(resto); n++; }
        for (int i = depoisDe + 1; i < linhas.length && n < 3; i++) {
            String l = linhas[i].trim();
            if (FIM.matcher(l).find() || l.contains("R$") || PAR.matcher(l).find()) break;
            if (l.length() >= 3) { if (b.length() > 0) b.append(", "); b.append(l); n++; }
        }
        return b.toString();
    }
    private static String cor(double v, double[] f) { return v <= f[0] ? "ruim" : v >= f[1] ? "otima" : "mediana"; }
    private static double num(String t) { return Double.parseDouble(t.replace(".", "").replace(",", ".")); }
    private static double r2(double v) { return Math.round(v * 100) / 100.0; }

    /** Para o histórico do app: uma linha curta, sem dados pessoais (só a corrida). */
    String json() {
        return String.format(Locale.ROOT, "{\"t\":%d,\"valor\":%.2f,\"km\":%.1f,\"min\":%.0f,\"app\":\"%s\",\"g\":\"%s\",\"emb\":\"%s\",\"dest\":\"%s\",\"lat\":%.4f,\"lng\":%.4f,\"bm\":%.0f,\"bk\":%.1f,\"vm\":%.0f,\"vk\":%.1f,\"nota\":\"%s\"}",
                t, valor, km, min, app, geral, limpa(embarque), limpa(destino), lat, lng, buscaMin, buscaKm, viagemMin, viagemKm, nota);
    }

    /** Histórico: as últimas 60 ofertas vistas (valores, app, endereços e onde tocou), entregues ao app quando ele abre. */
    static void guarda(android.content.Context c, Oferta o) {
        android.content.SharedPreferences p = c.getSharedPreferences("bolha", android.content.Context.MODE_PRIVATE);
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("ofertas", "[]"));
            a.put(new org.json.JSONObject(o.json()));
            while (a.length() > 150) a.remove(0);
            p.edit().putString("ofertas", a.toString()).apply();
        } catch (Exception ignorado) { }
    }
    /** Muda um campo de uma oferta guardada (fim, canc, acEm, kmAc…), pelo horário em que tocou. */
    static void muda(android.content.Context c, long t, String campo, Object valor) {
        android.content.SharedPreferences p = c.getSharedPreferences("bolha", android.content.Context.MODE_PRIVATE);
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("ofertas", "[]"));
            for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optLong("t") == t) a.getJSONObject(i).put(campo, valor);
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
