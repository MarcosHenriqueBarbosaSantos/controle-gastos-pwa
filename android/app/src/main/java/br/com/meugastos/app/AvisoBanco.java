package br.com.meugastos.app;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Lê o título e o texto de um aviso de banco e devolve a movimentação de dinheiro (ou null).
 * Classe pura (sem Android): testa-se com javac e java, em android/testes/AvisoBancoTeste.java.
 * As mesmas regras devem ir para js/aviso-banco.js (ver o relatório da rodada).
 *
 * Privacidade: o texto do aviso NÃO é guardado; só ficam os campos abaixo.
 * tipo: compra_credito | compra_debito | pix_enviado | pix_recebido | recebido.
 */
final class AvisoBanco {
    long t;            // quando chegou (milissegundos)
    String banco = ""; // nome do banco, pelo pacote do app
    String tipo = "";
    double valor;      // em reais
    String loja = "";  // loja, ou o nome de quem enviou/recebeu o Pix
    String fim = "";   // final do cartão (4 dígitos), se tiver
    int parcelas = 0;  // 2 ou mais, se tiver "em 3x"

    /** Pacotes dos bancos que o app escuta. Nenhum outro app é lido. */
    static final Map<String, String> BANCOS = new HashMap<>();
    static {
        BANCOS.put("com.nu.production", "Nubank");
        BANCOS.put("com.itau", "Itaú");
        BANCOS.put("com.bradesco", "Bradesco");
        BANCOS.put("br.com.bradesco", "Bradesco");
        BANCOS.put("com.santander.app", "Santander");
        BANCOS.put("br.com.bb.android", "Banco do Brasil");
        BANCOS.put("br.gov.caixa.tem", "Caixa");
        BANCOS.put("br.com.gabba.Caixa", "Caixa");
        BANCOS.put("br.com.intermedium", "Inter");
        BANCOS.put("com.c6bank.app", "C6 Bank");
        BANCOS.put("com.picpay", "PicPay");
        BANCOS.put("com.mercadopago.wallet", "Mercado Pago");
        BANCOS.put("br.com.uol.ps.myaccount", "PagBank");
        BANCOS.put("br.com.neon", "Neon");
        BANCOS.put("br.com.bradesco.next", "Next");
    }

    // ---- regras (texto já em minúsculas e sem acento; ver fold) ----
    /** Qualquer destes e o aviso NÃO é movimentação: recusada, estorno, fatura, código, propaganda, agendamento, cobrança. */
    private static final Pattern IGNORA = Pattern.compile(
        "recusad|negad|nao aprovad|nao foi aprovad|nao autorizad|cancelad|estorn|devolu"
        + "|fatura (?:fechou|fechada|vence|vencera|disponivel|aberta|atrasad)|fatura de|pagamento da fatura|melhor dia de compra"
        + "|codigo|token|senha|pre-?aprovad|oferta|promo|cashback|ganhe|aproveit|convite|sorteio"
        + "|agendad|cobranca|solicit|lembrete|vence hoje|vence amanha|emprestimo|investiment|rendeu|rendimento|seguro\\b");
    private static final Pattern VALOR = Pattern.compile("r\\$\\s?(\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,(\\d{2}))?");
    private static final Pattern TRANSFERENCIA = Pattern.compile("\\bpix\\b|transferencia|\\bted\\b|\\bdoc\\b");
    private static final Pattern COMPRA = Pattern.compile("compra|pagamento aprovad|pagamento no (?:cartao|debito|credito)|debito aprovad|credito aprovad|voce pagou|pagou r\\$");
    private static final Pattern ENTRADA = Pattern.compile("recebeu|recebid[oa]|te enviou|te transferiu|credito em conta|deposito|salario");
    private static final Pattern SAIDA = Pattern.compile("enviou|enviad[oa]|transferiu|realizad[oa]|efetuad[oa]|pagou|pagamento (?:de )?pix|fez um pix");
    private static final Pattern DEBITO = Pattern.compile("debito");
    private static final Pattern CREDITO = Pattern.compile("credito|parcelad");
    private static final Pattern FIM = Pattern.compile("(?:final|terminad[oa] em|\\*{2,}|x{4})\\s*(\\d{4})\\b");
    private static final Pattern PARCELAS = Pattern.compile("(?<![\\d,.$])(\\d{1,2})\\s*(?:x|vezes|parcelas)\\b");
    /** Loja: depois de "em", "no estabelecimento" ou "local:", sem pegar "em 3x", "em sua conta", "em dinheiro". */
    private static final Pattern LOJA = Pattern.compile("(?:\\bem|no estabelecimento|estabelecimento:?|local:)\\s+(?!\\d)(?!(?:sua|seu|conta|dinheiro|nome|cartao|credito|debito|r\\$)\\b)(.+?)(?=\\s+(?:no|na|com|via|final|cartao|parcelad|hoje|valor|r\\$)\\b|\\s+(?:as|dia)\\s+\\d|\\s*[.;\\n(]|$)");
    private static final Pattern NOME_ENVIADO = Pattern.compile("\\bpara\\s+(?!r\\$)(?!sua\\b)(.+?)(?=\\s+(?:no valor|em sua|na sua|em conta|via|ref|chave|cpf|cnpj|r\\$|realizad[oa]|efetuad[oa]|com sucesso|enviad[oa])\\b|\\s+(?:as|a)\\s+\\d|\\s*[.;,\\n(]|$)");
    private static final Pattern NOME_RECEBIDO = Pattern.compile("\\bde\\s+(?!r\\$)(?!sua\\b)(?!pix\\b)(?!transferencia\\b)(.+?)(?=\\s+(?:no valor|em sua|na sua|em conta|via|ref|chave|cpf|cnpj|r\\$|realizad[oa]|efetuad[oa]|com sucesso|enviad[oa])\\b|\\s+(?:as|a)\\s+\\d|\\s*[.;,\\n(]|$)");
    private static final Pattern DEPOIS_DO_VALOR = Pattern.compile("^\\s*[-:–—]?\\s*([a-z0-9][^.\\n;]{2,}?)\\s*(?:\\.|\\n|;|$)");

    /** Tira acento e põe em minúsculas sem mudar o tamanho do texto (os índices batem com o original). */
    static String fold(String s) {
        final String de = "áàâãäéèêëíìîïóòôõöúùûüç", para = "aaaaaeeeeiiiiooooouuuuc";
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = Character.toLowerCase(s.charAt(i));
            int k = de.indexOf(c);
            b.append(k >= 0 ? para.charAt(k) : c);
        }
        return b.toString();
    }

    /** null se não for movimentação de dinheiro. pacote: o do app que mostrou o aviso. */
    static AvisoBanco le(String pacote, String titulo, String texto, long t) {
        String banco = pacote == null ? null : BANCOS.get(pacote);
        if (banco == null) return null;   // só bancos da lista
        String orig = ((titulo == null ? "" : titulo.trim()) + (texto == null || texto.trim().isEmpty() ? "" : ". " + texto.trim())).replace(' ', ' ').replaceAll("[ \\t]+", " ");
        if (orig.length() > 600) orig = orig.substring(0, 600);
        String f = fold(orig);
        if (IGNORA.matcher(f).find()) return null;
        Matcher mv = VALOR.matcher(f);
        if (!mv.find()) return null;
        double valor = Double.parseDouble(mv.group(1).replace(".", "") + "." + (mv.group(2) == null ? "00" : mv.group(2)));
        if (valor <= 0) return null;

        boolean transf = TRANSFERENCIA.matcher(f).find();
        String tipo;
        if (COMPRA.matcher(f).find() && !transf) {
            tipo = DEBITO.matcher(f).find() && !CREDITO.matcher(f).find() ? "compra_debito" : "compra_credito";   // sem dizer o tipo: crédito
        } else if (transf) {
            if (ENTRADA.matcher(f).find()) tipo = f.contains("pix") ? "pix_recebido" : "recebido";
            else if (SAIDA.matcher(f).find()) tipo = "pix_enviado";   // transferência enviada sem a palavra Pix também conta como saída
            else return null;
        } else if (ENTRADA.matcher(f).find()) tipo = "recebido";
        else return null;

        AvisoBanco a = new AvisoBanco();
        a.t = t; a.banco = banco; a.tipo = tipo; a.valor = valor;
        Matcher mf = FIM.matcher(f); if (mf.find()) a.fim = mf.group(1);
        if (tipo.startsWith("compra")) {
            Matcher mp = PARCELAS.matcher(f);
            while (mp.find()) { int n = Integer.parseInt(mp.group(1)); if (n >= 2 && n <= 48) { a.parcelas = n; break; } }
            if (a.parcelas > 0 && tipo.equals("compra_debito") && !DEBITO.matcher(f).find()) a.tipo = "compra_credito";
            a.loja = pega(orig, f, LOJA, 1);
            if (a.loja.isEmpty()) {   // "Compra aprovada R$ 45,90 MERCADO X" (a loja logo depois do valor)
                Matcher md = DEPOIS_DO_VALOR.matcher(f.substring(mv.end()));
                if (md.find() && !md.group(1).matches("(?:em |no |na |com |final|cartao|parcel|\\d).*")) a.loja = limpa(orig.substring(mv.end() + md.start(1), mv.end() + md.end(1)));
            }
        } else if (tipo.equals("pix_enviado")) a.loja = pega(orig, f, NOME_ENVIADO, 1);
        else a.loja = pega(orig, f, NOME_RECEBIDO, 1);
        return a;
    }

    private static String pega(String orig, String f, Pattern p, int g) {
        Matcher m = p.matcher(f);
        return m.find() ? limpa(orig.substring(m.start(g), m.end(g))) : "";
    }
    private static String limpa(String s) {
        s = s.replaceAll("\\s+", " ").replaceAll("^[\\s.,:;\\-–—]+|[\\s.,:;\\-–—]+$", "");
        return s.length() > 40 ? s.substring(0, 40).trim() : s;
    }

    /** Uma linha curta para guardar e entregar ao app (campos t, b, k, v, l, c, p; c e p só se tiver). */
    String json() {
        StringBuilder s = new StringBuilder("{\"t\":").append(t).append(",\"b\":\"").append(esc(banco)).append("\",\"k\":\"").append(tipo)
            .append("\",\"v\":").append(String.format(Locale.ROOT, "%.2f", valor)).append(",\"l\":\"").append(esc(loja)).append("\"");
        if (!fim.isEmpty()) s.append(",\"c\":\"").append(fim).append("\"");
        if (parcelas > 0) s.append(",\"p\":").append(parcelas);
        return s.append("}").toString();
    }
    private static String esc(String s) { return s.replace("\\", " ").replace("\"", " ").replace("\n", " "); }
}
