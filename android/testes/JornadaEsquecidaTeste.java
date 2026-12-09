package br.com.meugastos.app;

import java.util.TimeZone;

/**
 * Casos do aviso "Sua jornada ainda está aberta" (JornadaEsquecida.java e Posicoes.java). As duas classes são Java puro:
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/JornadaEsquecida.java android/app/src/main/java/br/com/meugastos/app/Posicoes.java android/testes/JornadaEsquecidaTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.JornadaEsquecidaTeste
 */
public class JornadaEsquecidaTeste {
    static int falhas = 0, total = 0;
    static final long MIN = 60_000L, H = 60 * MIN;
    static final TimeZone SP = TimeZone.getTimeZone("America/Sao_Paulo");

    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static void sim(String nome, boolean v) { ok(nome, String.valueOf(v), "true"); }
    static void nao(String nome, boolean v) { ok(nome, String.valueOf(v), "false"); }

    /** 2026-12-09 hora:minuto em São Paulo (UTC-3), em ms. */
    static long t(int dia, int h, int m) {
        java.util.Calendar c = java.util.Calendar.getInstance(SP);
        c.clear(); c.set(2026, java.util.Calendar.DECEMBER, dia, h, m, 0);
        return c.getTimeInMillis();
    }

    public static void main(String[] a) {
        long ini = t(9, 8, 0);
        // notificar(agora, jIni, jPausaIni, ultimoUso, leitorAtivo, temLocalizacao, parado, ultimoAvisoEm)
        long uso = t(9, 12, 0);

        sim("caso base: sem Uber/99 ha 30 min e parado", JornadaEsquecida.notificar(uso + 30 * MIN, ini, 0, uso, true, true, true, 0));
        sim("sem Uber/99 ha muito mais e parado", JornadaEsquecida.notificar(uso + 3 * H, ini, 0, uso, true, true, true, 0));
        // jornada pausada / sem jornada
        nao("jornada pausada", JornadaEsquecida.notificar(uso + 2 * H, ini, uso + MIN, uso, true, true, true, 0));
        nao("sem jornada (jIni 0)", JornadaEsquecida.notificar(uso + 2 * H, 0, 0, uso, true, true, true, 0));
        // usou o app ha pouco
        nao("usou o app ha 29 min", JornadaEsquecida.notificar(uso + 29 * MIN, ini, 0, uso, true, true, true, 0));
        nao("usou o app ha 1 min (parado)", JornadaEsquecida.notificar(uso + MIN, ini, 0, uso, true, true, true, 0));
        // parado mas Uber aberto (o leitor vê o app a cada evento: o último uso é recente)
        nao("parado ha 40 min mas Uber aberto agora (uso = agora)", JornadaEsquecida.notificar(uso + 40 * MIN, ini, 0, uso + 40 * MIN, true, true, true, 0));
        nao("parado, Uber visto ha 10 min", JornadaEsquecida.notificar(uso + 40 * MIN, ini, 0, uso + 30 * MIN, true, true, true, 0));
        // sem Uber mas andando (nao parado)
        nao("sem Uber ha 2 h mas andando", JornadaEsquecida.notificar(uso + 2 * H, ini, 0, uso, true, true, false, 0));
        // sem localizacao: so vale 60 min sem Uber/99
        nao("sem localizacao: 59 min sem Uber/99", JornadaEsquecida.notificar(uso + 59 * MIN, ini, 0, uso, true, false, false, 0));
        sim("sem localizacao: 60 min sem Uber/99", JornadaEsquecida.notificar(uso + 60 * MIN, ini, 0, uso, true, false, false, 0));
        sim("sem localizacao ignora o 'parado'", JornadaEsquecida.notificar(uso + 90 * MIN, ini, 0, uso, true, false, true, 0));
        nao("sem localizacao: 45 min nao basta mesmo com o resto", JornadaEsquecida.notificar(uso + 45 * MIN, ini, 0, uso, true, false, true, 0));
        // leitor desligado: nao da para saber
        nao("leitor inativo", JornadaEsquecida.notificar(uso + 3 * H, ini, 0, uso, false, true, true, 0));
        // nunca viu o Uber/99 nesta jornada: conta do comeco dela
        nao("nunca usou: 29 min depois do comeco", JornadaEsquecida.notificar(ini + 29 * MIN, ini, 0, 0, true, true, true, 0));
        sim("nunca usou: 30 min depois do comeco", JornadaEsquecida.notificar(ini + 30 * MIN, ini, 0, 0, true, true, true, 0));
        nao("ultimo uso de antes da jornada nao conta", JornadaEsquecida.notificar(ini + 10 * MIN, ini, 0, ini - 5 * H, true, true, true, 0));
        // limite de 2 horas por jornada
        long agora = uso + 3 * H;
        sim("limite: nunca avisou", JornadaEsquecida.notificar(agora, ini, 0, uso, true, true, true, 0));
        nao("limite: avisou ha 1 min", JornadaEsquecida.notificar(agora, ini, 0, uso, true, true, true, agora - MIN));
        nao("limite: avisou ha 119 min", JornadaEsquecida.notificar(agora, ini, 0, uso, true, true, true, agora - 119 * MIN));
        sim("limite: avisou ha 120 min", JornadaEsquecida.notificar(agora, ini, 0, uso, true, true, true, agora - 120 * MIN));
        sim("limite: avisou ha 5 h", JornadaEsquecida.notificar(agora, ini, 0, uso, true, true, true, agora - 5 * H));
        sim("limite: aviso guardado no futuro (relogio mudou) nao trava", JornadaEsquecida.notificar(agora, ini, 0, uso, true, true, true, agora + H));
        // relogio voltou: ultimo uso no futuro
        nao("ultimo uso no futuro", JornadaEsquecida.notificar(uso, ini, 0, uso + H, true, true, true, 0));
        // virada de dia
        long tarde = t(9, 23, 50), meiaNoite = t(10, 0, 40);
        sim("virada de dia: uso 23:50, agora 00:40 do dia seguinte", JornadaEsquecida.notificar(meiaNoite, t(9, 20, 0), 0, tarde, true, true, true, 0));
        nao("virada de dia: uso 23:50, agora 00:10", JornadaEsquecida.notificar(t(10, 0, 10), t(9, 20, 0), 0, tarde, true, true, true, 0));
        nao("virada de dia: aviso 23:30, agora 00:30 (1 h) ainda travado", JornadaEsquecida.notificar(t(10, 0, 30), t(9, 18, 0), 0, t(9, 22, 0), true, true, true, t(9, 23, 30)));
        sim("virada de dia: aviso 23:30, agora 01:31 (2 h) libera", JornadaEsquecida.notificar(t(10, 1, 31), t(9, 18, 0), 0, t(9, 22, 0), true, true, true, t(9, 23, 30)));

        // texto e hora
        ok("hora 14:05", JornadaEsquecida.hora(t(9, 14, 5), SP), "14:05");
        ok("hora 00:00", JornadaEsquecida.hora(t(10, 0, 0), SP), "00:00");
        ok("hora 23:59", JornadaEsquecida.hora(t(9, 23, 59) + 59_000, SP), "23:59");
        ok("hora 09:07 com zero a esquerda", JornadaEsquecida.hora(t(9, 9, 7), SP), "09:07");
        ok("hora do mesmo instante em outro fuso (UTC)", JornadaEsquecida.hora(t(9, 23, 30), TimeZone.getTimeZone("UTC")), "02:30");
        ok("texto da notificacao", JornadaEsquecida.texto(t(9, 14, 5), SP), "Você parou de usar o Uber e o 99 às 14:05. Toque para encerrar.");
        ok("titulo", JornadaEsquecida.TITULO, "Sua jornada ainda está aberta");
        ok("url", JornadaEsquecida.url(1765290000123L), "https://meugastos.com.br/?atalho=fimjornada&fimj=1765290000123");
        ok("url com valor negativo vira 0", JornadaEsquecida.url(-5), "https://meugastos.com.br/?atalho=fimjornada&fimj=0");

        // deveSumir(jIni, jPausaIni, avisoJornadaIni, usoAtual, usoDoAviso)
        nao("sumir: nada mudou", JornadaEsquecida.deveSumir(ini, 0, ini, uso, uso));
        sim("sumir: jornada encerrada", JornadaEsquecida.deveSumir(0, 0, ini, uso, uso));
        sim("sumir: jornada pausada", JornadaEsquecida.deveSumir(ini, uso, ini, uso, uso));
        sim("sumir: voltou a usar o Uber/99", JornadaEsquecida.deveSumir(ini, 0, ini, uso + MIN, uso));
        sim("sumir: era o aviso de outra jornada", JornadaEsquecida.deveSumir(ini + H, 0, ini, uso, uso));

        // Posicoes.parado
        double la = -23.5600, ln = -46.7300, graus150 = 0.00135 /* ~150 m de latitude */;
        Posicoes p = new Posicoes();
        long T0 = t(9, 12, 0);
        nao("posicoes: vazio", p.parado(T0 + 30 * MIN, 15 * MIN, 150));
        sim("posicoes: vazio e vazio()", p.vazio());
        p.anota(T0, la, ln);
        sim("posicoes: uma posicao ha 30 min, nada depois = parado", p.parado(T0 + 30 * MIN, 15 * MIN, 150));
        nao("posicoes: so ha 10 min de historico = nao afirma", p.parado(T0 + 10 * MIN, 15 * MIN, 150));
        p.anota(T0 + 20 * MIN, la + 0.0003, ln);   // ~33 m
        sim("posicoes: mexeu 33 m = parado", p.parado(T0 + 30 * MIN, 15 * MIN, 150));
        p.anota(T0 + 25 * MIN, la + graus150 * 1.5, ln);   // ~225 m
        nao("posicoes: andou 225 m na janela = nao parado", p.parado(T0 + 30 * MIN, 15 * MIN, 150));
        sim("posicoes: 15 min depois daquele passo, parado de novo", p.parado(T0 + 45 * MIN, 15 * MIN, 150));
        Posicoes q = new Posicoes();
        q.anota(T0, la, ln); q.anota(T0 + 5 * MIN, la + 0.05, ln);   // ~5,5 km
        nao("posicoes: chegou longe ha 14 min", q.parado(T0 + 19 * MIN, 15 * MIN, 150));
        sim("posicoes: chegou e ficou 15 min", q.parado(T0 + 20 * MIN, 15 * MIN, 150));
        Posicoes r = new Posicoes(); r.anota(T0, Double.NaN, ln); r.anota(T0, 200, ln);
        sim("posicoes: coordenada invalida e ignorada", r.vazio());
        Posicoes s = new Posicoes();
        for (int i = 0; i < 2000; i++) s.anota(T0 + i * 1000L, la + (i % 2) * 0.00001, ln);
        sim("posicoes: nao passa do limite de memoria", s.tamanho() <= Posicoes.MAX);
        Posicoes u = new Posicoes(); u.anota(T0 + H, la, ln);
        nao("posicoes: posicao do futuro (relogio voltou) nao afirma", u.parado(T0, 15 * MIN, 150));
        double d = Posicoes.metros(-23.5600, -46.7300, -23.5600 - 0.001, -46.7300);
        sim("haversine: 0,001 grau de latitude ~111 m", d > 108 && d < 114);

        // junto: parado ha 15 min pelo Posicoes + 30 min sem Uber
        Posicoes j = new Posicoes(); j.anota(uso, la, ln);
        sim("junto: sem Uber ha 31 min e parado", JornadaEsquecida.notificar(uso + 31 * MIN, ini, 0, uso, true, !j.vazio(), j.parado(uso + 31 * MIN, JornadaEsquecida.PARADO_MS, JornadaEsquecida.RAIO_M), 0));
        Posicoes k = new Posicoes(); k.anota(uso, la, ln); k.anota(uso + 20 * MIN, la + 0.01, ln);   // andou 1,1 km as 12:20
        nao("junto: sem Uber ha 31 min mas andou ha 11 min", JornadaEsquecida.notificar(uso + 31 * MIN, ini, 0, uso, true, !k.vazio(), k.parado(uso + 31 * MIN, JornadaEsquecida.PARADO_MS, JornadaEsquecida.RAIO_M), 0));

        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " de " + total + " caso(s) falharam");
        if (falhas > 0) System.exit(1);
    }
}
