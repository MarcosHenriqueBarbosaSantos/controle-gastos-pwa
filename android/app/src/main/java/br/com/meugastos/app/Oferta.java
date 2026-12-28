package br.com.meugastos.app;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A oferta de corrida lida da tela (texto do leitor do celular): valor, busca, viagem, embarque e destino,
 * e a nota pelas faixas do motorista (por km, por hora, por minuto). Mesma regra de js/oferta.js e de avaliaOferta (motorista.js).
 * A paridade com js/oferta.js é conferida rodando os mesmos casos nos dois (ver tests/oferta-reais.test.mjs).
 */
final class Oferta {
    String nota = "";
    double valor, buscaKm, buscaMin, viagemKm, viagemMin, km, min, porKm, porHora = -1, porMin = -1;
    String app = "", embarque = "", destino = "", cKm, cHora, cMin, geral;
    double lat = 0, lng = 0;   // onde o motorista estava quando a oferta tocou
    long t = System.currentTimeMillis();

    // Regras iguais às de js/oferta.js (leituraDaOferta). Cada Pattern tem o mesmo texto da expressão de lá.
    private static final Pattern VALOR = Pattern.compile("(\\+?)\\s?R\\$\\s?(\\d{1,4}(?:\\.\\d{3})*(?:,\\d{1,2})?)(?!\\d|,\\d)", Pattern.CASE_INSENSITIVE);
    /** Palavras que só a tela de oferta tem. Da foto do 99 vêm também "CPF verif.", "Preço x1,1" e "R$1,73/krm". Igual a MARCA_DE_OFERTA (js/oferta.js). */
    static final Pattern MARCA_DE_OFERTA = Pattern.compile("aceit|selecionar|tenho interesse|confirmar|recusar|negocia|corridas|est\\.?\\s*de\\s*r\\$|/\\s*kr?m|por deslocamento|inclu[ií]d|exclusivo|verificado|verif\\.|pre[çc]o\\s*x\\s*\\d|perfil (?:premium|essencial)|ofert|solicita", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    /** "Solicitações de viagem pausadas" é da viagem em andamento: não conta como oferta. Igual a PEDIDOS_PAUSADOS. */
    private static final Pattern PEDIDOS_PAUSADOS = Pattern.compile("solicita[çc][õo]es de viagem pausadas", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern NOSSO_CARTAO = Pattern.compile("(?:[ÓO]tima|Mediana|Ruim)\\s+R\\$|^(?:UBER|99|INDRIVE)\\s*[·.•-]|^\\s*/\\s*(?:hora|min)\\s*$");
    private static final Pattern DUAS_NUMA_LINHA = Pattern.compile("(?<!\\+)R\\$\\s?\\d{1,4},\\d{2}(?!\\s*/).*?\\d\\s*min.*?\\d\\s*km\\b.*?(?<!\\+)R\\$\\s?\\d{1,4},\\d{2}(?!\\d|\\s*/|\\s*inclu).*?\\d\\s*min.*?\\d\\s*km\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern EST_DE = Pattern.compile("est\\.?\\s*de", Pattern.CASE_INSENSITIVE);
    private static final Pattern POR_KM_EMBAIXO = Pattern.compile("^\\s*R\\$\\s?\\d{1,2},\\d{1,2}\\s*/\\s*km", Pattern.CASE_INSENSITIVE);
    private static final Pattern PONTO_DO_TOTAL = Pattern.compile("•|·");
    /** O R$/km que o próprio app mostra ("Est. de R$2,79/km" no Uber, "R$1,97/km" no 99). Igual a POR_KM_NA_TELA. */
    private static final Pattern POR_KM_NA_TELA = Pattern.compile("R\\$\\s?(\\d{1,2},\\d{1,2})\\s*/\\s*kr?m", Pattern.CASE_INSENSITIVE);
    /** Iguais a TOLERANCIA_POR_KM, POR_KM_MIN e POR_KM_MAX (js/oferta.js). */
    static final double TOLERANCIA_POR_KM = 0.15, POR_KM_MIN = 0.3, POR_KM_MAX = 15;
    /** Iguais a KMH_MAX, KMH_MAX_KM_CORRIGIDO, KMH_MIN_LONGO e MIN_LONGO (js/oferta.js). */
    /** Iguais a PRECO_SOZINHO e KM_CORRIGIDO_ATE (js/oferta.js). */
    private static final Pattern PRECO_SOZINHO = Pattern.compile("^R\\$\\s?(?!0,00)\\d{1,4}(?:\\.\\d{3})*(?:,\\d{1,2})?(?!\\d|,\\d)(?!\\s*/)(?!\\s*(?:por|incl|km)\\b)", Pattern.CASE_INSENSITIVE);
    private static final double KM_CORRIGIDO_ATE = 2;
    private static boolean longeDemais(double a, double b) { return a > 0 && b > 0 && Math.max(a / b, b / a) > KM_CORRIGIDO_ATE; }
    static final double KMH_MAX = 150, KMH_MAX_KM_CORRIGIDO = 90, KMH_MIN_LONGO = 4, MIN_LONGO = 180;
    private static final Pattern FIM_MIN = Pattern.compile("\\b\\d{1,3}\\s*min(?:utos?)?\\.?\\s*[(·•-]?\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern COMECA_KM = Pattern.compile("^[(·•-]?\\s*\\(?\\s*\\d{1,4}(?:[.,]\\d{1,2})?\\s*k?m\\b", Pattern.CASE_INSENSITIVE);
    /** "6 min (3.0 km)", "3 min • 0.6 km", "1 h e 7 min (49.4 km)", "6 h • 397.9 km", "(7 min 1,8 km) Endereço", "3 min (800 m)". */
    static final Pattern PAR = Pattern.compile("(?:(\\d{1,2})\\s*h(?:oras?)?\\b(?:\\s*e)?\\s*(?:(\\d{1,3})\\s*min(?:utos?)?)?|(\\d{1,3})\\s*min(?:utos?)?)\\.?\\s*[(·•-]?\\s*\\(?\\s*(\\d{1,4}(?:[.,]\\d{1,2})?)\\s*(km|m)\\b\\)?", Pattern.CASE_INSENSITIVE);
    /** Onde o endereço acaba: botões, a nota do passageiro, paradas e avisos do cartão (igual a FIM_DO_ENDERECO de js/oferta.js). */
    private static final Pattern FIM = Pattern.compile("^(selecionar|aceitar|recusar|confirmar|ver |tenho interesse|iniciar naveg|verificado|reserva\\b|viagem longa|caso voc|\\d+\\s*parada|[★*]|\\d,\\d{2}\\s*[·(]|\\d+\\s*minutos do destino|confirma[çc][ãa]o)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern TEM_MIN = Pattern.compile("\\d+\\s*min", Pattern.CASE_INSENSITIVE);
    // o que não é o preço (ver o passo 4 de le)
    private static final Pattern NAO_PRECO_PERTO = Pattern.compile("/\\s*(?:km|h\\b|hora)|\\spor\\s|km aprox|inclu[ií]d|\\sa mais\\b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern PALAVRA_DEPOIS = Pattern.compile("^\\s*[a-zà-ú]{2,}", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern MULTIPLICADOR = Pattern.compile("^\\s*[O0o⊙]\\s*x", Pattern.CASE_INSENSITIVE);
    /** Igual a LINHA_SEM_PRECO e à faixa "R$ 16 - R$ 24" (js/oferta.js): linhas com R$ que não é o preço da corrida. */
    private static final Pattern LINHA_SEM_PRECO = Pattern.compile("saldo|ganh|hoje|recomend|sugerid|justo|m[ií]nimo|m[aá]ximo|\\bentre\\b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern FAIXA_DE_PRECO = Pattern.compile("R\\$\\s?\\d[\\d.,]*\\s*[-–a]\\s*R\\$", Pattern.CASE_INSENSITIVE);
    private static final Pattern BOTAO_DO_CARTAO = Pattern.compile("^(?:tenho interesse|aceitar|selecionar)", Pattern.CASE_INSENSITIVE);
    private static final Pattern CONTRAOFERTA = Pattern.compile("^(?:\\s*R\\$\\s?\\d[\\d.,]*\\w?){2,}\\s*$");

    // Erros comuns da foto (leitor de texto). Igual a corrigeFoto (js/oferta.js). No Java, "$1" + "1" é o grupo 1 seguido do número 1.
    private static final Pattern FOTO_UM_MIN = Pattern.compile("(^|[^A-Za-z\\d])([lI]{1,2}|[lI]\\d|\\d[lI])(?=\\s*min)");   // "lmin", "1l minutos", "ll minutos", "1Imin"
    private static final Pattern FOTO_UMA_HORA = Pattern.compile("(^|[^A-Za-z])[lI1]\\s?h\\s?e\\s?(?=\\d)");              // "lhe7min" = "1 h e 7 min"
    private static final Pattern FOTO_SEIS_MIN = Pattern.compile("(^|[^A-Za-z])G(?=\\s*min)");                             // "Gmin" = "6min"
    private static final Pattern FOTO_METROS = Pattern.compile("(\\d)[lI](?=m\\))");                                       // "86lm)" = "861m)"
    private static final Pattern FOTO_KM = Pattern.compile("(\\d[.,])[lI](?=\\s*km)");                                    // "9.l km" = "9.1 km"
    private static final Pattern FOTO_RS = Pattern.compile("\\bRS(?=\\s?\\d)");                                            // "RS1,34/km" = "R$1,34/km"
    private static final Pattern FOTO_ZERO = Pattern.compile("(R\\$\\s?\\d{1,4},\\d)O\\b");                                // "R$41,3O" = "R$41,30"
    private static final Pattern SO_UBER = Pattern.compile("\\buber\\s?x?|comfort|black|priority|envios", Pattern.CASE_INSENSITIVE);
    private static final Pattern FOTO_OITO = Pattern.compile("(^|[^A-Za-zÀ-ú\\d])B(?=\\s*min)"), FOTO_CINCO = Pattern.compile("(^|[^A-Za-zÀ-ú\\d])S(?=\\s*min)");   // "B min" = "8 min"
    private static final Pattern FOTO_R_CIFRAO = Pattern.compile("(^|[^A-Za-z])R\\s?[$§]\\s?(?=[\\dOolISB])", Pattern.CASE_INSENSITIVE);          // "R $ 75", "R§75", "r$75"
    private static final Pattern FOTO_SEM_R = Pattern.compile("(^|[\\s(+])[$§]\\s?(?=\\d{1,4}\\s?[.,]\\s?\\d{2}(?!\\d))");                          // "$ 75,36"
    private static final Pattern FOTO_MIN = Pattern.compile("([\\dOolISBG]\\s*)(?:rnin|mln|m[íì]n|nin)(?=uto|[^A-Za-zÀ-ú]|$)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);   // "6 rnin", "6 mín"
    private static final Pattern FOTO_KM_LETRA = Pattern.compile("((?:[\\dOolISB]|/)\\s*)(?:k\\s?rn|k\\sm|kn|krm|lkm)(?![A-Za-zÀ-ú])", Pattern.CASE_INSENSITIVE);   // "3,0 krn", "3,0 k m"
    private static final Pattern FOTO_BOLA = Pattern.compile("(min(?:utos?)?|\\dh)\\s+[.+*»]\\s+(?=\\d)", Pattern.CASE_INSENSITIVE);               // "38 min . 11.5 km"
    private static final Pattern NUM_PRECO = Pattern.compile("(R\\$\\s?)([\\dOolISBZ]{1,4})\\s?([.,])\\s?([\\dOolISBZ]{2})(?![\\dOolISBA-Za-z])(?!\\s*(?:min|h\\b|km|m\\b|parad|corrid))");
    private static final Pattern NUM_MEDIDA = Pattern.compile("(^|[^A-Za-zÀ-ú\\d.,])([\\dOolISBZ]{1,4})(?:\\s?([.,])\\s?([\\dOolISBZ]{1,2}))?(?=\\s*(?:min|km|m\\)|h\\b))");
    // Iguais aos passos novos de corrigeFoto, juntaPares e leituraDaOferta (js/oferta.js)
    private static final int I = Pattern.CASE_INSENSITIVE, IU = I | Pattern.UNICODE_CASE;
    private static final Pattern FOTO_HORA_MIN = Pattern.compile("(^|[^A-Za-zÀ-ú\\d.,])([lI\\d]{1,2})\\s?(?:h(?:rs?|oras?)?\\.?|b(?=\\s?e\\s))\\s*(?:e\\s*)?(\\d{1,2})\\s*(?=min)", I);   // "1h05min", "1 hr 5 min", "1 b e 5 min"
    private static final Pattern FOTO_HORA_SO = Pattern.compile("(^|[^A-Za-zÀ-ú\\d.,:])(\\d{1,2})\\s?h\\s?(\\d{2})(?=\\s*[(·•-]\\s*\\(?\\s*\\d{1,3}(?:[.,]\\d{1,2})?\\s*km)", I);   // "1h05 (32,4 km)"
    private static final Pattern FOTO_MIL_METROS = Pattern.compile("(^|[^\\d.,])(\\d)\\.(\\d{3})(?=\\s*m\\b)", I);              // "1.250 m"
    private static final Pattern FOTO_CENTAVOS = Pattern.compile("(R\\$\\s?\\d{1,3})\\s(\\d{2})(?=\\s*$|\\s+\\d[.,]\\d\\s?x)", I);   // "R$ 24 50"
    private static final Pattern COMECA_POR_KM = Pattern.compile("^~?\\s*\\(?\\d{1,3}(?:[.,]\\d{1,2})?\\s*km\\s*[(·•,-]\\s*\\(?\\d{1,3}\\s*(?:min|h).*$", I);   // "2,1 km · 6 min"
    private static final Pattern KM_E_TEMPO = Pattern.compile("~?\\s*\\(?(\\d{1,3}(?:[.,]\\d{1,2})?\\s*km)\\s*[(·•,-]\\s*\\(?((?:\\d{1,2}\\s*h(?:oras?)?(?:\\s*e)?\\s*)?\\d{1,3}\\s*min(?:utos?)?|\\d{1,2}\\s*h(?:oras?)?\\b)\\)?", I);
    private static final Pattern TEMPO_ESTRANHO = Pattern.compile("\\d\\s?[^\\d\\sh]{1,2}\\s?e\\s\\d{1,2}\\s*min|(?:^|[\\s(])[A-Za-z]\\d?\\s*min(?:utos?)?\\s*[(·•-]*\\s*\\d[\\d.,]*\\s*km", I);
    private static final Pattern NOME_DE_OUTRA_CONTA = Pattern.compile("b[ôo]nus|ped[áa]gio|gorjeta|taxa|promo[çc]|desafio|miss[ãa]o|falta|\\bmeta\\b|din[âa]mic|adicional|\\bextra|desconto|cupom|[úu]ltima corrida", IU);
    private static final Pattern SO_NOME_DE_OUTRA_CONTA = Pattern.compile("^(?:b[ôo]nus|ped[áa]gio|gorjeta|taxa|adicional|extra|desconto|cupom|[úu]ltima corrida)\\s*:?$", IU);
    private static final Pattern COMECA_INCLUIDO = Pattern.compile("^\\(?inclu[ií]d", IU);
    private static final Pattern TRECHO_SEM_PAR = Pattern.compile("^(?:~|a\\s|\\()?\\s*\\d{1,4}(?:[.,]\\d{1,2})?\\s*(?:min(?:utos?)?|h(?:oras?)?|km|m)\\b(?!\\s*do destino)|\\d\\s*km\\)", I);
    private static final double TOLERANCIA_UM_TRECHO = 0.03;
    private static final Pattern PRECO_DO_BOTAO = Pattern.compile("^aceitar\\s+por\\s+R\\$\\s?(\\d{1,4}(?:\\.\\d{3})*(?:,\\d{1,2})?)(?!\\d|,\\d)", I);
    private static final Pattern FIM_DE_OUTRO_CARTAO = Pattern.compile("★|R\\$|\\d\\s*min|^aceitar|^selecionar|^tenho", I);
    private static final Pattern SO_KM = Pattern.compile("^~?\\s*\\d{1,3}(?:[.,]\\d{1,2})?\\s*km$", I), SO_MIN = Pattern.compile("^(?:\\d{1,2}\\s*h(?:oras?)?(?:\\s*e)?\\s*)?\\d{1,3}\\s*min(?:utos?)?$", I);
    private static final Pattern FIM_HORA = Pattern.compile("\\d\\s*h(?:oras?)?(?:\\s*e)?$", I), COMECA_TEMPO = Pattern.compile("^\\d{1,2}\\s*min", I), FIM_NUMERO = Pattern.compile("(?:^|\\s|\\()\\d{1,3}$"), COMECA_MIN = Pattern.compile("^(?:min(?:utos?)?|h(?:oras?)?)\\b", I);
    private static final Pattern DE_DISTANCIA = Pattern.compile("^\\s*de dist[âa]ncia\\)?", IU), SOLTO = Pattern.compile("^[(~\\s]*$"), SUJO = Pattern.compile("[^\\s(·•~:;+<>-]$|^\\(?\\d{1,2}\\s+$"), COM_DECIMAL = Pattern.compile("[.,]\\d{1,2}$");
    private static boolean tem(Pattern p, String t) { return p.matcher(t).find(); }

    /** Junta o que o app de corrida quebra em duas linhas. Igual a juntaPares (js/oferta.js). */
    static List<String> juntaPares(List<String> linhas) {
        List<String> ls = new ArrayList<>(), out = new ArrayList<>();
        for (int i = 0; i < linhas.size(); i++) {
            String l = linhas.get(i);
            while (i + 1 < linhas.size()) {
                String x = linhas.get(i + 1);
                if (!((tem(FIM_HORA, l) && tem(COMECA_TEMPO, x)) || (tem(FIM_NUMERO, l) && tem(COMECA_MIN, x)) || (l.equals("+") && x.startsWith("R$")))) break;
                l += " " + x; i++;
            }
            ls.add(l);
        }
        for (int i = 0; i < ls.size(); i++) {
            int j = i;   // distância, tempo, distância, tempo: cada tempo é da distância de cima
            if (tem(SO_KM, ls.get(i))) while (j + 1 < ls.size() && tem((j - i) % 2 == 1 ? SO_KM : SO_MIN, ls.get(j + 1))) j++;
            if ((j - i) % 2 == 1) { for (int k = i; k < j; k += 2) out.add(ls.get(k + 1) + " (" + ls.get(k).replaceAll("^~\\s*", "") + ")"); i = j; continue; }
            if (i + 1 < ls.size() && tem(FIM_MIN, ls.get(i)) && tem(COMECA_KM, ls.get(i + 1))) { out.add(ls.get(i) + " " + ls.get(i + 1)); i++; }
            else out.add(ls.get(i));
        }
        return out;
    }

    /** Trocar um algarismo de v dá o alvo (com 1% de folga)? Igual a umAlgarismo (js/oferta.js). */
    static boolean umAlgarismo(double v, double alvo) {
        String t = String.valueOf(Math.round(v * 100));
        for (int i = 0; i < t.length(); i++) for (int d = i > 0 ? 0 : 1; d <= 9; d++)
            if (d != t.charAt(i) - '0' && Math.abs(Double.parseDouble(t.substring(0, i) + d + t.substring(i + 1)) / 100 - alvo) <= alvo * 0.01) return true;
        return false;
    }

    /** Preço sozinho na linha ou botão entre duas linhas: o que está dos dois lados é de corridas diferentes. */
    private static boolean separa(String[] ls, int de, int a) {
        for (int i = de + 1; i < a; i++) if ((tem(PRECO_SOZINHO, ls[i]) && !tem(LINHA_SEM_PRECO, ls[i])) || tem(BOTAO_DO_CARTAO, ls[i])) return true;
        return false;
    }

    private static final Pattern ALGARISMO = Pattern.compile("\\d");
    private static String soNum(String t) { return t == null ? "" : t.replace('O', '0').replace('o', '0').replace('l', '1').replace('I', '1').replace('S', '5').replace('B', '8').replace('Z', '2'); }
    /** Dentro de um número de verdade, letra parecida é algarismo e espaço sobrando sai. Igual a limpaNumeros (js/oferta.js). */
    static String limpaNumeros(String l) {
        Matcher m = NUM_PRECO.matcher(l); StringBuffer b = new StringBuffer();
        while (m.find()) m.appendReplacement(b, Matcher.quoteReplacement(ALGARISMO.matcher(m.group(2) + m.group(4)).find() ? m.group(1) + soNum(m.group(2)) + "," + soNum(m.group(4)) : m.group()));
        m.appendTail(b);
        m = NUM_MEDIDA.matcher(b.toString()); b = new StringBuffer();
        while (m.find()) m.appendReplacement(b, Matcher.quoteReplacement(ALGARISMO.matcher(m.group(2) + (m.group(4) == null ? "" : m.group(4))).find()
            ? m.group(1) + soNum(m.group(2)) + (m.group(3) == null ? "" : m.group(3) + soNum(m.group(4))) : m.group()));
        m.appendTail(b);
        return b.toString();
    }
    static String corrigeFoto(String l) {
        l = FOTO_R_CIFRAO.matcher(l).replaceAll("$1R\\$ ");
        l = FOTO_SEM_R.matcher(l).replaceAll("$1R\\$ ");
        l = FOTO_MIN.matcher(l).replaceAll("$1min");
        l = FOTO_KM_LETRA.matcher(l).replaceAll("$1km");
        l = l.replace('[', '(').replace(']', ')');
        Matcher hm = FOTO_HORA_MIN.matcher(l); StringBuffer hb = new StringBuffer();
        while (hm.find()) hm.appendReplacement(hb, Matcher.quoteReplacement(hm.group(1) + hm.group(2).replaceAll("[lLiI]", "1") + " h e " + hm.group(3) + " "));
        hm.appendTail(hb); l = hb.toString();
        l = FOTO_HORA_SO.matcher(l).replaceAll("$1$2 h e $3 min");
        l = FOTO_MIL_METROS.matcher(l).replaceAll("$1$2$3");
        l = FOTO_CENTAVOS.matcher(l).replaceAll("$1,$2");
        l = FOTO_BOLA.matcher(l).replaceAll("$1 • ");
        Matcher m = FOTO_UM_MIN.matcher(l); StringBuffer b = new StringBuffer();
        while (m.find()) m.appendReplacement(b, Matcher.quoteReplacement(m.group(1) + m.group(2).replaceAll("[lI]", "1")));
        m.appendTail(b);
        String s = b.toString();
        s = FOTO_UMA_HORA.matcher(s).replaceAll("$1" + "1 h e ");
        s = FOTO_SEIS_MIN.matcher(s).replaceAll("$1" + "6");
        s = FOTO_CINCO.matcher(FOTO_OITO.matcher(s).replaceAll("$1" + "8")).replaceAll("$1" + "5");
        s = FOTO_METROS.matcher(s).replaceAll("$1" + "1");
        s = FOTO_KM.matcher(s).replaceAll("$1" + "1");
        s = FOTO_RS.matcher(s).replaceAll(Matcher.quoteReplacement("R$"));
        s = FOTO_ZERO.matcher(s).replaceAll("$1" + "0");
        s = limpaNumeros(s);
        return tem(COMECA_POR_KM, s) ? KM_E_TEMPO.matcher(s).replaceAll("$2 ($1)") : s;
    }

    private static final Pattern EST_DE_PRECO = Pattern.compile("est\\.?\\s*de\\s*r\\$", Pattern.CASE_INSENSITIVE), CORRIDAS = Pattern.compile("\\d\\s*corridas\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern APP_99 = Pattern.compile("\\b99\\s?(?:pop|poupa|negocia|comfort|top|moto|entrega|t[áa]xi)|negocia|cpf[^\\n]{0,20}verif", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    /**
     * O nome do app. Leitura de uma janela de app conhecido (pelo pacote): vale a janela, o texto não troca.
     * Sem janela: inDrive, depois as marcas do 99, depois Uber. Vazio se não souber. Igual a appDaOferta (js/oferta.js).
     */
    static String appDaOferta(String tudo, String appDaJanela) {
        if (appDaJanela != null && !appDaJanela.isEmpty()) return appDaJanela;
        String low = tudo.toLowerCase(Locale.ROOT);
        if (low.contains("indrive")) return "inDrive";
        if (APP_99.matcher(tudo).find()) return "99";
        if (low.contains("uber") || tem(EST_DE_PRECO, tudo)) return "Uber";   // "Est. de R$1,62/km" só o Uber mostra
        if (tem(CORRIDAS, tudo)) return "99";   // com "Uber" no texto, pode ser "Faltam 3 corridas" do desafio
        return "";
    }

    /** Um par tempo + distância lido na tela. */
    private static final class Par {
        final double min, km; final int linha; final String resto; final boolean solto, sujo;
        Par(double min, double km, int linha, String resto, boolean solto, boolean sujo) { this.min = min; this.km = km; this.linha = linha; this.resto = resto; this.solto = solto; this.sujo = sujo; }
    }

    /**
     * O R$/km da tela mais perto do preço: {valor, 1 se é deste preço (nenhum outro preço entre os dois) ou 0}.
     * {0, 0} se a tela não mostra R$/km. Igual a porKmDaTela (js/oferta.js).
     */
    private static double[] porKmDaTela(String tudo, int ini, int fim) {
        Matcher m = POR_KM_NA_TELA.matcher(tudo);
        double v = 0; int a = -1, b = -1, melhor = Integer.MAX_VALUE;
        while (m.find()) {
            int dist = m.start() >= fim ? m.start() - fim : ini - m.end();
            if (a < 0 || dist < melhor) { melhor = dist; v = num(m.group(1)); a = m.start(); b = m.end(); }
        }
        if (a < 0) return new double[]{0, 0};
        String entre = (a >= fim ? tudo.substring(fim, a) : tudo.substring(b, ini))
            .replaceAll("\\+\\s?R\\$\\s?[\\d.,]+", "")                 // "+R$ 13,75 incluído" não é outro preço
            .replaceAll("(?i)R\\$\\s?[\\d.,]+\\s*/\\s*[a-z]+", "");     // nem "R$ 38,00/h"
        return new double[]{v, Pattern.compile("R\\$\\s?\\d").matcher(entre).find() ? 0 : 1};
    }

    /** Sem saber se o app veio da janela (o exemplo do painel): o texto pode trocar o nome. */
    static Oferta le(String texto, String appCor, double[] fk, double[] fh, double[] fm) { return le(texto, appCor, false, fk, fh, fm); }

    /** Vale a pena tentar ler esta foto? Tem preço e tempo com distância, já com os erros comuns da foto corrigidos ("RS 20", "6 rnin"). */
    static boolean pareceOferta(String texto) {
        if (texto == null) return false;
        StringBuilder b = new StringBuilder();
        List<String> ls = new ArrayList<>();
        for (String l : texto.split("\n")) { String x = corrigeFoto(l.replaceAll("[\\s\\u00A0\\u2007\\u202F]+", " ").trim()); if (!x.isEmpty()) ls.add(x); }
        for (String l : juntaPares(ls)) b.append(l).append(' ');
        return b.indexOf("R$") >= 0 && PAR.matcher(b).find();
    }

    /**
     * null quando a tela não tem uma oferta (valor + minutos e km). faixas: {ruim, otima} de cada medida.
     * daJanela: o app veio do pacote da janela (Uber, 99, inDrive) e o texto não troca o nome; false quando veio da cor da foto.
     * Mesma regra, nos mesmos passos, de leituraDaOferta (js/oferta.js).
     */
    static Oferta le(String texto, String app, boolean daJanela, double[] fk, double[] fh, double[] fm) {
        // 1. corrige os erros da foto e tira as linhas do nosso cartão; junta "(7 min" e "2,2 km)" quebrados em duas linhas
        List<String> ls = new ArrayList<>();
        for (String l : texto.split("\n")) { String x = corrigeFoto(l.replaceAll("[\\s\\u00A0\\u2007\\u202F]+", " ").trim()); if (!x.isEmpty() && !NOSSO_CARTAO.matcher(x).find()) ls.add(x); }
        ls = juntaPares(ls);
        String[] linhas = ls.toArray(new String[0]);
        String tudo = String.join("\n", ls);
        // 2. só é oferta se tiver algo que só a tela de oferta tem; a viagem em andamento ("Destino de…", "Solicitações de viagem pausadas") não é
        if (!MARCA_DE_OFERTA.matcher(PEDIDOS_PAUSADOS.matcher(tudo).replaceAll("")).find()) return null;

        for (String l : linhas) if (DUAS_NUMA_LINHA.matcher(l).find()) return null;   // duas corridas numa linha só: não dá para saber de quem é cada número

        for (String l : linhas) if (tem(TEMPO_ESTRANHO, l)) return null;

        // 3. os pares tempo + distância e o total do Uber ("33 min • 12.4 km • Est. de R$1,78/km"); os pares antes do total não contam
        List<Par> todos = new ArrayList<>();
        for (int i = 0; i < linhas.length; i++) {
            Matcher m = PAR.matcher(linhas[i]);
            while (m.find()) {
                double h = m.group(1) != null ? Double.parseDouble(m.group(1)) : 0;
                double mi = m.group(2) != null ? Double.parseDouble(m.group(2)) : m.group(3) != null ? Double.parseDouble(m.group(3)) : 0;
                double dist = m.group(5).equalsIgnoreCase("m") && !tem(COM_DECIMAL, m.group(4)) ? Math.round(num(m.group(4)) / 100) / 10.0 : Double.parseDouble(m.group(4).replace(",", "."));
                String antes = linhas[i].substring(0, m.start());
                todos.add(new Par(h * 60 + mi, dist, i, DE_DISTANCIA.matcher(linhas[i].substring(m.end())).replaceFirst("").trim(), tem(SOLTO, antes), tem(SUJO, antes)));
            }
        }
        // um par longo demais para o km ("15 h 25 min 4,4 km" = 925 min) é a hora do relógio lida como tempo: sai
        for (int k = todos.size() - 1; k >= 0; k--) if (todos.get(k).min >= MIN_LONGO && todos.get(k).km / todos.get(k).min * 60 < KMH_MIN_LONGO) todos.remove(k);
        // a foto perdeu o ponto do km: "19 min (114 km)" daria 360 km/h, então são 11,4
        for (int k = 0; k < todos.size(); k++) { Par p = todos.get(k); if (p.min > 0 && p.km == Math.rint(p.km) && p.km >= 10 && p.km / p.min * 60 > KMH_MAX) todos.set(k, new Par(p.min, r1(p.km / 10), p.linha, p.resto, p.solto, p.sujo)); }
        // o mapa ou o Waze acima do cartão: o que vem antes do primeiro preço sai, se depois dele houver busca e viagem
        int lp = -1;
        for (int i = 0; i < linhas.length; i++) if (PRECO_SOZINHO.matcher(linhas[i]).find() && !LINHA_SEM_PRECO.matcher(linhas[i]).find()) { lp = i; break; }
        if (lp >= 0) {
            int depois = 0; for (Par p : todos) if (p.linha > lp) depois++;
            if (depois >= 2) for (int k = todos.size() - 1; k >= 0; k--) if (todos.get(k).linha < lp) todos.remove(k);
        }
        // uma corrida em cima da outra: a de trás aparece cortada (falta a busca ou a viagem). Vale a primeira que está inteira
        List<Integer> precos = new ArrayList<>();
        for (int i = 0; i < linhas.length; i++) if (PRECO_SOZINHO.matcher(linhas[i]).find() && !LINHA_SEM_PRECO.matcher(linhas[i]).find()) precos.add(i);
        boolean primeira = true;   // os ganhos do dia no alto não têm busca nem viagem: não são cartão
        for (int c = 0; c < precos.size(); c++) {
            int desde = precos.get(c), antesDe = c + 1 < precos.size() ? precos.get(c + 1) : Integer.MAX_VALUE, n = 0; boolean est = false;
            for (Par p : todos) if (p.linha > desde && p.linha < antesDe) { n++; if (EST_DE.matcher(linhas[p.linha]).find()) est = true; }
            boolean inteira = n >= (est ? 3 : 2);
            if (n == 0) continue;
            if (primeira) { if (inteira) break; primeira = false; }
            else if (inteira) { for (int k = todos.size() - 1; k >= 0; k--) if (todos.get(k).linha < desde) todos.remove(k); break; }
        }
        Par tot = null;
        for (Par p : todos) {
            String seguinte = p.linha + 1 < linhas.length ? linhas[p.linha + 1] : "";
            if (EST_DE.matcher(linhas[p.linha]).find() || (POR_KM_EMBAIXO.matcher(seguinte).find() && PONTO_DO_TOTAL.matcher(linhas[p.linha]).find())) { tot = p; break; }
        }
        List<Par> pares = tot != null ? new ArrayList<>(todos.subList(todos.indexOf(tot) + 1, todos.size())) : new ArrayList<>(todos);
        // sem "Est. de": se o primeiro par é a soma dos dois seguintes, ele também é o total
        if (tot == null && pares.size() >= 3 && Math.abs(pares.get(0).min - (pares.get(1).min + pares.get(2).min)) <= 2) tot = pares.remove(0);
        // só o total na tela: ele vale como a viagem
        if (tot != null && pares.isEmpty()) { pares.add(tot); tot = null; }
        if (pares.isEmpty()) return null;
        if ((tot != null && tot.sujo) || pares.get(0).sujo || (pares.size() > 1 && pares.get(1).sujo)) return null;   // "(2|02min 30,4 km)", "1  32 min": o tempo não veio inteiro
        // com total, um par só depois dele é a busca; sem total, um par só é a viagem
        Par busca = pares.size() >= 2 || tot != null ? pares.get(0) : null;
        Par viagem = pares.size() >= 2 ? pares.get(1) : tot != null ? null : pares.get(0);

        if (busca != null && viagem != null && separa(linhas, busca.linha, viagem.linha)) return null;   // cada uma é de uma corrida
        List<Par> paradas = new ArrayList<>();   // corrida com parada: depois da viagem vem outro trecho do mesmo cartão
        if (busca != null && viagem != null) for (Par p : pares.subList(2, pares.size())) if (p.solto && !separa(linhas, viagem.linha, p.linha)) paradas.add(p);

        // 4. o preço: o "R$" mais perto ANTES da busca; se não houver, depois, até a viagem (nunca depois dela)
        int ate = pares.get(0).linha, fim = pares.get(Math.min(1, pares.size() - 1)).linha;
        List<Integer> ordem = new ArrayList<>();
        for (int i = ate; i >= 0; i--) ordem.add(i);
        for (int i = ate + 1; i <= fim; i++) ordem.add(i);
        int[] inicioDaLinha = new int[linhas.length];
        for (int i = 1; i < linhas.length; i++) inicioDaLinha[i] = inicioDaLinha[i - 1] + linhas[i - 1].length() + 1;
        Oferta o = new Oferta();
        int precoIni = 0, precoFim = 0, linhaPreco = 0;
        fora:
        for (int i : ordem) {
            String l = linhas[i];
            if (LINHA_SEM_PRECO.matcher(l).find() || FAIXA_DE_PRECO.matcher(l).find()) continue;   // saldo, ganhos, preço sugerido, faixa
            Matcher m = VALOR.matcher(l);
            while (m.find()) {
                String seguinte = l.substring(m.end()), depois = l.substring(m.start(), Math.min(l.length(), m.end() + 14));
                String v = m.group(2); double val = num(v.contains(",") ? v : v + ",00");   // o inDrive mostra sem centavos ("R$ 20")
                if (!v.contains(",") && val >= 1000) continue;                                                       // "R$ 1705" é "R$ 17,05" sem a vírgula
                if (!m.group(1).isEmpty() || !(val > 0)) continue;                                                   // "+R$ 3,25" e "R$ 0,00"
                if (seguinte.matches("(?s)^\\s*/.*") || NAO_PRECO_PERTO.matcher(depois).find()) continue;             // por km, por hora, "por embarque", "incluído"
                if (PALAVRA_DEPOIS.matcher(seguinte).find() && !MULTIPLICADOR.matcher(seguinte).find()) continue;     // "R$1,27 Tarifa base"; mas "R$33,32 Ox1,9" é preço
                if (tem(NOME_DE_OUTRA_CONTA, l.substring(0, m.start())) || (i > 0 && tem(SO_NOME_DE_OUTRA_CONTA, linhas[i - 1]))
                    || (seguinte.trim().isEmpty() && i + 1 < linhas.length && tem(COMECA_INCLUIDO, linhas[i + 1]))) continue;   // "Bônus R$ 5,00", "Pedágio" em cima de "R$ 8,40", "R$ 5,00" em cima de "incluído"
                if (CONTRAOFERTA.matcher(l).find()) continue;                                                        // "R$10,53 R$11,03 R$11,53" (botões do 99)
                o.valor = val; linhaPreco = i; precoIni = inicioDaLinha[i] + m.start(); precoFim = precoIni + (m.end() - m.start()); break fora;
            }
        }
        if (!(o.valor > 0) || o.valor > 5000) return null;
        for (int i = linhaPreco + 1; i < ate; i++) if (tem(BOTAO_DO_CARTAO, linhas[i])) return null;   // o botão fechou o cartão deste preço: a busca é de outra corrida

        // 5. km e minutos conferidos com o R$/km da tela; se não bater, vale o km do próprio app (valor ÷ R$/km), se o R$/km for deste preço
        double[] pk = porKmDaTela(tudo, precoIni, precoFim);
        double[] soma = busca != null && viagem != null ? new double[]{r1(busca.km + viagem.km), busca.min + viagem.min} : null;   // {km, min}
        double km, min; boolean kmCorrigido = false;
        if (!paradas.isEmpty() && tot == null) {
            double tk = soma[0], tm = soma[1]; for (Par p : paradas) { tk += p.km; tm += p.min; }
            tk = r1(tk);
            if (bate(o.valor, tk, pk[0]) && !bate(o.valor, soma[0], pk[0])) soma = new double[]{tk, tm};
            else if (!bate(o.valor, soma[0], pk[0])) return null;   // sem o R$/km para conferir, não dá para saber se o outro trecho é desta corrida
        }
        if (tot != null) {
            List<double[]> opcoes = new ArrayList<>();   // o total, a soma da busca com a viagem, o total com o ponto perdido ("79 km" = 7.9)
            opcoes.add(new double[]{tot.km, tot.min}); if (soma != null) opcoes.add(soma); opcoes.add(new double[]{r1(tot.km / 10), tot.min});
            double[] ok = null;
            if (pk[0] > 0) { for (double[] c : opcoes) if (bate(o.valor, c[0], pk[0])) { ok = c; break; } }
            else {   // sem R$/km na tela: a soma, a não ser que uma das partes tenha perdido o ponto ("27 km" = 2,7)
                boolean semPonto = soma != null && (Math.abs(r1(busca.km / 10 + viagem.km) - tot.km) <= 0.2 || Math.abs(r1(busca.km + viagem.km / 10) - tot.km) <= 0.2);
                ok = semPonto && Math.abs(soma[0] - tot.km) > 0.2 ? opcoes.get(0) : soma != null ? soma : opcoes.get(0);
            }
            if (ok != null) { km = ok[0]; min = ok[1]; }
            else if (pk[1] > 0 && !outroErrado(o.valor, pk[0], soma != null ? soma[0] : tot.km)) { km = r1(o.valor / pk[0]); min = tot.min; kmCorrigido = true; if (longeDemais(km, soma != null ? soma[0] : tot.km)) return null; }
            else return null;
        } else {
            km = soma != null ? soma[0] : r1(viagem.km); min = soma != null ? soma[1] : viagem.min;
            if (pk[0] > 0 && !bate(o.valor, km, pk[0])) {
                double semPonto = 0;
                if (soma != null && paradas.isEmpty()) { double a = r1(busca.km / 10 + viagem.km), b = r1(busca.km + viagem.km / 10); semPonto = bate(o.valor, a, pk[0]) ? a : bate(o.valor, b, pk[0]) ? b : 0; }
                if (semPonto > 0) km = semPonto;
                else if (busca == null) return null;      // um trecho só e o km não bate: falta a busca
                else if (pk[1] > 0 && !outroErrado(o.valor, pk[0], km)) { double lido = km; km = r1(o.valor / pk[0]); kmCorrigido = true; if (longeDemais(km, lido)) return null; }   // a foto leu o km errado: vale o do app; os minutos ficam
                else return null;                         // o R$/km é de outro preço: melhor não mostrar
            }
        }
        if (!(km > 0)) return null;
        if (pk[0] > 0 && Math.abs(o.valor / km - pk[0]) / pk[0] > 0.05 && umAlgarismo(o.valor, km * pk[0])) return null;   // com um algarismo trocado no preço a conta fecharia certinho
        if (tot == null && busca == null && pk[0] <= 0 && SO_UBER.matcher(tudo).find()) return null;   // o Uber mostra sempre a busca e a viagem: falta uma linha
        if (tot == null && busca == null) {   // um trecho só: sinais de que o trecho da busca se perdeu
            for (int i = linhaPreco + 1; i < viagem.linha; i++) if (tem(RUA, linhas[i]) && !linhas[i].contains("R$")) return null;
            if (pk[0] > 0 && Math.abs(o.valor / km - pk[0]) / pk[0] > TOLERANCIA_UM_TRECHO) return null;
            for (int i = linhaPreco + 1; i < linhas.length; i++) if (i != viagem.linha && tem(TRECHO_SEM_PAR, linhas[i])) return null;
        }
        if (tot == null && !kmCorrigido) for (Par p : new Par[]{busca, viagem}) if (p != null && p.km >= 2 && p.min > 0 && p.km / p.min * 60 > KMH_MAX && km > p.km - 0.05) return null;   // "1min (7,4 km)"
        if (tot != null && soma != null && paradas.isEmpty() && Math.abs(tot.min - soma[1]) > 3) return null;   // o tempo do total e o dos trechos não combinam
        if (min > 0 && km / min * 60 > (kmCorrigido ? KMH_MAX_KM_CORRIGIDO : KMH_MAX)) return null;   // minutos e km que não cabem numa corrida
        if (pk[0] <= 0 && (o.valor / km > POR_KM_MAX || o.valor / km < POR_KM_MIN)) return null;   // sem R$/km na tela e conta absurda
        // a busca fica como foi lida (se couber no total) e a viagem é o resto
        o.km = km; o.min = min;
        o.buscaKm = busca != null && busca.km <= km ? busca.km : 0; o.buscaMin = busca != null && busca.min <= min ? busca.min : 0;
        o.viagemKm = r1(km - o.buscaKm); o.viagemMin = min - o.buscaMin;

        o.embarque = busca != null ? endereco(linhas, busca.linha, busca.resto) : "";
        Par ultimo = paradas.isEmpty() ? viagem : paradas.get(paradas.size() - 1);   // com parada, o destino é o do último trecho
        o.destino = ultimo != null ? endereco(linhas, ultimo.linha, ultimo.resto) : "";
        o.nota = notaDoPassageiro(linhas);
        // o app vem do cartão lido (do preço até o botão), não da tela toda: com dois cartões na foto o texto tem as duas marcas (igual a js/oferta.js)
        Par ref = viagem != null ? viagem : pares.get(0);
        int fimBloco = ref.linha + 3;
        for (int i = ref.linha + 1; i < linhas.length; i++) if (BOTAO_DO_CARTAO.matcher(linhas[i]).find()) { fimBloco = i; break; }
        Matcher botao = PRECO_DO_BOTAO.matcher(fimBloco < linhas.length ? linhas[fimBloco] : "");   // o botão repete o preço: se for outro número, um dos dois foi lido errado
        if (botao.find() && num(botao.group(1)) != o.valor) return null;
        int acima = linhaPreco > 1 && tem(FIM_DE_OUTRO_CARTAO, linhas[linhaPreco - 2]) ? 1 : 2;   // duas linhas acima pode ser o fim de outro cartão
        StringBuilder bloco = new StringBuilder();
        for (int i = Math.max(0, linhaPreco - acima); i <= Math.min(fimBloco, linhas.length - 1); i++) { if (bloco.length() > 0) bloco.append('\n'); bloco.append(linhas[i]); }
        String nome = appDaOferta(bloco.toString(), daJanela ? app : "");
        if (nome.isEmpty()) nome = appDaOferta(tudo, daJanela ? app : "");
        o.app = nome.isEmpty() ? (app == null ? "" : app) : nome;   // sem nome no texto: o da cor da foto
        o.porKm = r2(o.valor / o.km);
        if (o.min > 0) { o.porHora = r2(o.valor / (o.min / 60.0)); o.porMin = r2(o.valor / o.min); }
        if (fk == null) return o;   // só a leitura (teste de paridade com js/oferta.js)
        o.cKm = cor(o.porKm, fk); o.cHora = o.min > 0 ? cor(o.porHora, fh) : null; o.cMin = o.min > 0 ? cor(o.porMin, fm) : null;
        boolean todasOtimas = true, todasRuins = true;
        for (String c : new String[]{o.cKm, o.cHora, o.cMin}) { if (c == null) continue; if (!c.equals("otima")) todasOtimas = false; if (!c.equals("ruim")) todasRuins = false; }
        o.geral = todasOtimas ? "otima" : todasRuins ? "ruim" : "mediana";
        return o;
    }
    /** O km não bate, mas trocando um algarismo do preço ou do R$/km a conta fecha: não se corrige o km. Igual a outroErrado (js/oferta.js). */
    private static boolean outroErrado(double valor, double porKm, double km) { return umAlgarismo(valor, km * porKm) || umAlgarismo(porKm, valor / km); }
    /** O R$/km da conta (valor ÷ km) bate com o da tela, com a folga de TOLERANCIA_POR_KM. */
    private static boolean bate(double valor, double km, double porKm) { return porKm > 0 && km > 0 && Math.abs(valor / km - porKm) / porKm <= TOLERANCIA_POR_KM; }
    private static double r1(double v) { return Math.round(v * 10) / 10.0; }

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

    /* ---------- destino isolado: zona rural, estrada de terra, rua sem volta ---------- */
    /**
     * Palavras do endereço que indicam lugar isolado, conferidas nesta ordem no texto sem acento e minúsculo.
     * A primeira que aparecer é o motivo. As SINAIS_FRACOS últimas (km NN, estrada, rodovia) só contam com a viagem longe:
     * em São Paulo há muita rua urbana com esses nomes (Estrada do M'Boi Mirim). Igual a SINAIS_DE_ISOLADO (js/oferta.js).
     */
    static final String[][] SINAIS_DE_ISOLADO = {
        {"\\brural\\b", "Zona rural"},
        {"\\bsitios?\\b", "Sítio"},
        {"\\bchacaras?\\b", "Chácara"},
        {"\\bfazendas?\\b", "Fazenda"},
        {"\\bassentamento\\b", "Assentamento"},
        {"\\bvicinal\\b", "Estrada vicinal"},
        {"\\bsem saida\\b", "Rua sem saída"},
        {"\\bkm\\s?\\d{1,3}\\b", "Km de rodovia"},
        {"\\bestrada\\b|\\bestr\\.", "Estrada"},
        {"\\brodovia\\b|\\brod\\.", "Rodovia"},
    };
    static final int SINAIS_FRACOS = 3;
    private static final Pattern[] SINAIS = new Pattern[SINAIS_DE_ISOLADO.length];
    static { for (int i = 0; i < SINAIS.length; i++) SINAIS[i] = Pattern.compile(SINAIS_DE_ISOLADO[i][0]); }
    /** Viagem "longe": pelo menos LONGE_KM_MIN km e pelo menos LONGE_VEZES_MEDIA vezes a média das ofertas. Iguais aos de js/oferta.js. */
    static final double LONGE_KM_MIN = 20, LONGE_VEZES_MEDIA = 2;
    /**
     * O selo do destino: {"Destino isolado", motivo} quando o endereço tem uma palavra de SINAIS_DE_ISOLADO;
     * {"Destino longe", motivo} quando só a distância chama a atenção; null quando nada.
     * mediaKm: a média dos km de viagem das ofertas que tocaram (0 = ainda sem média; aí só as palavras contam).
     * Igual a destinoIsolado (js/oferta.js).
     */
    static String[] destinoIsolado(String destino, double viagemKm, double mediaKm) {
        String t = java.text.Normalizer.normalize(destino == null ? "" : destino, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
        String palavra = "";
        boolean longe = mediaKm > 0 && viagemKm >= LONGE_KM_MIN && viagemKm >= LONGE_VEZES_MEDIA * mediaKm;
        int conta = longe ? SINAIS.length : SINAIS.length - SINAIS_FRACOS;   // sem viagem longe, km NN, estrada e rodovia não contam
        for (int i = 0; i < conta; i++) if (SINAIS[i].matcher(t).find()) { palavra = SINAIS_DE_ISOLADO[i][1]; break; }
        if (palavra.isEmpty() && !longe) return null;
        String distancia = longe ? km1(viagemKm) + " km de viagem; a média é " + km1(mediaKm) + " km" : "";
        if (palavra.isEmpty()) return new String[]{"Destino longe", distancia};
        return new String[]{"Destino isolado", longe ? palavra + " · " + distancia : palavra};
    }
    /** "12,4" (uma casa, com vírgula); sem casa quando é inteiro ("20"). */
    static String km1(double v) { double r = Math.round(v * 10) / 10.0; return r == Math.floor(r) ? String.valueOf((long) r) : String.format(Locale.ROOT, "%.1f", r).replace(".", ","); }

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
            if (FIM.matcher(l).find() || l.contains("R$") || TEM_MIN.matcher(l).find()) break;   // igual ao destino de js/oferta.js
            if (l.length() >= 3) { if (b.length() > 0) b.append(", "); b.append(l); n++; }
        }
        return b.toString().replaceAll("\\s*,\\s*,", ",");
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
            p.edit().putString("ofertas", a.toString()).apply(); anotaMudada(p, t);
        } catch (Exception ignorado) { }
    }
    private static void anotaMudada(android.content.SharedPreferences p, long t) {
        if (t > p.getLong("ofertasEntregues", 0)) return;   // ainda vai na entrega normal
        java.util.Set<String> m = new java.util.HashSet<>(p.getStringSet("ofertasMudadas", new java.util.HashSet<>())); m.add(String.valueOf(t)); p.edit().putStringSet("ofertasMudadas", m).apply();
    }
    /** Marca (ou desmarca) uma oferta como aceita, pelo horário em que tocou. */
    static void marcaAceita(android.content.Context c, long t, boolean aceita) {
        android.content.SharedPreferences p = c.getSharedPreferences("bolha", android.content.Context.MODE_PRIVATE);
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("ofertas", "[]"));
            for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optLong("t") == t) a.getJSONObject(i).put("ac", aceita);
            p.edit().putString("ofertas", a.toString()).apply(); anotaMudada(p, t);
        } catch (Exception ignorado) { }
    }
    /** "&of=[…]": as ofertas ainda não entregues ao app (até 25). "fo":1 = a foto da tela dela está guardada neste celular (só o aviso; a foto não vai). */
    static String texto(android.content.Context c) {
        android.content.SharedPreferences p = c.getSharedPreferences("bolha", android.content.Context.MODE_PRIVATE);
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("ofertas", "[]")), novas = new org.json.JSONArray();
            long ate = p.getLong("ofertasEntregues", 0);
            java.util.Set<String> mudadas = new java.util.HashSet<>(p.getStringSet("ofertasMudadas", new java.util.HashSet<>()));   // marcadas (aceita, cancelada, feita) depois de já entregues: vão de novo
            java.io.File fotos = new java.io.File(c.getFilesDir(), "ofertas");
            for (int i = 0; i < a.length(); i++) {
                org.json.JSONObject x = a.getJSONObject(i);
                if (x.getLong("t") <= ate && !mudadas.contains(String.valueOf(x.getLong("t")))) continue;
                org.json.JSONObject y = new org.json.JSONObject(x.toString());   // cópia: o "fo" não fica guardado no histórico da bolinha
                if (new java.io.File(fotos, y.getLong("t") + ".jpg").exists()) y.put("fo", 1);
                novas.put(y);
            }
            if (novas.length() == 0) return "";
            while (novas.length() > 25) novas.remove(novas.length() - 1);   // as mais antigas primeiro: o resto vai na próxima vez
            for (int i = 0; i < novas.length(); i++) { long t = novas.getJSONObject(i).getLong("t"); ate = Math.max(ate, t); mudadas.remove(String.valueOf(t)); }
            p.edit().putLong("ofertasEntregues", ate).putStringSet("ofertasMudadas", mudadas).apply();
            return "&of=" + android.net.Uri.encode(novas.toString());
        } catch (Exception e) { return ""; }
    }
    private static String limpa(String s) { return s == null ? "" : s.replace("\\", " ").replace("\"", " ").replace("\n", " "); }
}
