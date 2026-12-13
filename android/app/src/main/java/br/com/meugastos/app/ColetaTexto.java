package br.com.meugastos.app;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * O texto que a "Ajuda para melhorar a leitura" (Coleta) manda ao servidor, SEM dado de endereço. Java puro (sem Android):
 * o teste roda fora do celular (testes/ColetaTextoTeste.java).
 *
 * Fica só o que ajuda a acertar a leitura: valor, km, minutos, nota do passageiro, o app e os botões/palavras da tela de oferta.
 * Sai: nome de rua e número, CEP, e qualquer linha que não tenha nada disso (bairro, cidade, ponto de referência).
 * Sai também qualquer palavra que não seja da lista de palavras da oferta (PALAVRAS): nome de passageiro, por exemplo, que
 * aparece colado na nota ("Maria Souza ★ 4,92"). Na dúvida, a palavra sai: perder uma palavra é melhor que mandar um nome.
 */
final class ColetaTexto {
    private ColetaTexto() { }

    private static final int F = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;
    /** Onde começa um nome de rua (palavra inteira). Dali até o fim da linha é endereço. */
    private static final Pattern RUA = Pattern.compile(
        "(?<![\\p{L}\\d])(?:R\\.|Rua|Av\\.?|Avenida|Al\\.|Alameda|Estr\\.|Estrada|Rod\\.|Rodovia|P[çc]a\\.?|Pra[çc]a|Travessa|Tv\\.|Largo|Viela|Via|Pq\\.|Parque|Condom[ií]nio|Beco|Vila|Jardim)(?=\\s)", F);
    private static final Pattern CEP = Pattern.compile("\\b\\d{5}-?\\d{3}\\b");
    /** ", 158" (vírgula, espaço e número de casa); não pega ", 2 km", ", 5 min" nem os centavos colados ("22,40"). */
    private static final Pattern NUMERO = Pattern.compile(",\\s+\\d{1,5}\\b(?!\\s*(?:km|m\\b|min|h\\b)|[.,]\\d)", F);
    /** Linha que vale ficar: tem dinheiro, tempo ou distância, nota, app ou palavra de oferta. */
    private static final Pattern VALE = Pattern.compile(
        "R\\$|\\d\\s*(?:km|min|h)\\b|[★*]\\s*\\d|\\b[1-5][.,]\\d{2}\\b|aceit|selecionar|tenho interesse|confirmar|recusar|negocia|est\\.?\\s*de|/\\s*kr?m|"
        + "por deslocamento|inclu[ií]d|exclusivo|verificado|verif\\.|pre[çc]o\\s*x|perfil|ofert|solicita|\\buber|\\b99(?!\\d)|indrive|comfort|\\bmoto\\b|flash|black|priority|"
        + "promo|reserva|viagem longa|\\d+\\s*parada", F);

    /** As únicas palavras (em minúsculas, sem a pontuação das pontas) que a oferta usa e que podem ir ao servidor. */
    private static final java.util.Set<String> PALAVRAS = new java.util.HashSet<>(java.util.Arrays.asList(
        "r", "km", "kr", "m", "min", "h", "uber", "uberx", "uberxl", "comfort", "black", "moto", "flash", "priority", "promo", "reserva", "pop", "taxi", "xl", "x",
        "indrive", "aceitar", "aceito", "aceite", "selecionar", "tenho", "interesse", "confirmar", "recusar", "negociar", "negocia", "est", "estimado", "de", "por", "deslocamento",
        "incluído", "incluido", "exclusivo", "verificado", "verif", "cpf", "preço", "preco", "perfil", "oferta", "ofertas", "solicitação", "solicitacao", "solicita",
        "viagem", "longa", "parada", "paradas", "total", "cep", "e", "com", "para", "a", "o", "até", "ate", "mais", "nota", "ganho", "valor", "tempo", "distância", "distancia"));
    private static final Pattern LETRAS = Pattern.compile("\\p{L}+");

    /** Tira da linha toda palavra que não está em PALAVRAS (nome de passageiro, por exemplo). Número, moeda e símbolo ficam. */
    static String semNomes(String l) {
        StringBuilder out = new StringBuilder();
        for (String tok : l.split(" ")) {
            if (tok.isEmpty()) continue;
            boolean ok = true;
            Matcher m = LETRAS.matcher(tok);
            while (m.find()) if (!PALAVRAS.contains(m.group().toLowerCase(java.util.Locale.ROOT))) { ok = false; break; }
            if (!ok) continue;
            if (out.length() > 0) out.append(' ');
            out.append(tok);
        }
        return out.toString();
    }

    static String limpa(String texto) {
        if (texto == null) return "";
        StringBuilder saida = new StringBuilder();
        for (String bruta : texto.split("\n")) {
            String l = bruta.replaceAll("[\\s\\u00A0\\u2007\\u202F]+", " ").trim();
            if (l.isEmpty()) continue;
            l = semNomes(semEndereco(l)).trim();
            if (l.isEmpty() || !VALE.matcher(l).find()) continue;
            if (saida.length() > 0) saida.append('\n');
            saida.append(l);
        }
        return saida.toString();
    }

    /** Tira CEP, o nome da rua (até o fim da linha, ou até o próximo R$) e o número da casa. */
    static String semEndereco(String l) {
        String r = CEP.matcher(l).replaceAll("");
        Matcher m = RUA.matcher(r);
        if (m.find()) {
            String resto = r.substring(m.start());
            int din = resto.indexOf("R$");
            r = r.substring(0, m.start()) + (din >= 0 ? resto.substring(din) : "");
        }
        return NUMERO.matcher(r).replaceAll("").replaceAll("\\s+", " ").replaceAll("[(·•\\-–,\\s]+$", "").trim();
    }
}
