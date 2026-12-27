package br.com.meugastos.app;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;

/** Lê muitos textos de uma vez (arquivo de entrada, separados por \u0001) e grava uma linha por texto. Usado por tests/oferta-dura.test.mjs. */
public class LeituraEmMassa {
    public static void main(String[] a) throws Exception {
        StringBuilder b = new StringBuilder();
        for (String x : new String(Files.readAllBytes(Paths.get(a[0])), StandardCharsets.UTF_8).split("\1")) {
            Oferta o = Oferta.le(x, "", null, null, null);
            b.append(o == null ? "-" : !Oferta.pareceOferta(x) ? "a foto seria descartada antes da leitura" : o.valor + "|" + o.km + "|" + o.min + "|" + o.app).append('\n');
        }
        Files.write(Paths.get(a[1]), b.toString().getBytes(StandardCharsets.UTF_8));
    }
}
