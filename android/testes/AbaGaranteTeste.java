package br.com.meugastos.app;

/**
 * Casos de AbaGarante.java (garantir a aba lateral). Java puro:
 *   javac -d /tmp/t app/src/main/java/br/com/meugastos/app/AbaGarante.java testes/AbaGaranteTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.AbaGaranteTeste
 */
public class AbaGaranteTeste {
    static int falhas = 0, total = 0;
    static void ok(String nome, String obtido, String esperado) {
        total++;
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static void igual(String n, int obtido, int esperado) { ok(n, String.valueOf(obtido), String.valueOf(esperado)); }
    static void sim(String n, boolean v) { ok(n, String.valueOf(v), "true"); }
    static void nao(String n, boolean v) { ok(n, String.valueOf(v), "false"); }

    public static void main(String[] a) {
        long ini = 1_700_000_000_000L;

        // ---- o pedido automático
        igual("sem jornada: nada", AbaGarante.decide(0, false, true, 0), AbaGarante.NADA);
        igual("sem jornada e sem permissão: nada (não incomoda)", AbaGarante.decide(0, false, false, 0), AbaGarante.NADA);
        igual("jornada, aba desligada, com permissão: liga", AbaGarante.decide(ini, false, true, 0), AbaGarante.LIGA);
        igual("jornada, aba já ligada: só atualiza (não duplica)", AbaGarante.decide(ini, true, true, 0), AbaGarante.ATUALIZA);
        igual("jornada, sem permissão: avisa", AbaGarante.decide(ini, false, false, 0), AbaGarante.SEM_PERMISSAO);
        igual("serviço rodando mas a permissão foi tirada: avisa", AbaGarante.decide(ini, true, false, 0), AbaGarante.SEM_PERMISSAO);
        igual("desligada de propósito nesta jornada: respeita", AbaGarante.decide(ini, false, true, ini), AbaGarante.RECUSADA);
        igual("desligada de propósito, mesmo sem permissão: respeita", AbaGarante.decide(ini, false, false, ini), AbaGarante.RECUSADA);
        igual("desligada em outra jornada: esta liga", AbaGarante.decide(ini, false, true, ini - 86_400_000L), AbaGarante.LIGA);

        // ---- o estado que o app web mostra
        ok("ligada", AbaGarante.estado(true, true), "ligada");
        ok("desligada", AbaGarante.estado(false, true), "desligada");
        ok("sem permissão (desligada)", AbaGarante.estado(false, false), "sem_permissao");
        ok("sem permissão (serviço rodando)", AbaGarante.estado(true, false), "sem_permissao");

        // ---- o aviso de falta de permissão não se repete a toda hora
        long t = 1_000_000L;
        sim("nunca avisou: avisa", AbaGarante.podeAvisarPermissao(t, 0));
        nao("avisou há 1 minuto: espera", AbaGarante.podeAvisarPermissao(t, t - 60_000L));
        nao("avisou há 9 minutos: espera", AbaGarante.podeAvisarPermissao(t, t - 540_000L));
        sim("avisou há 10 minutos: avisa", AbaGarante.podeAvisarPermissao(t, t - 600_000L));
        sim("relógio voltou para trás: avisa", AbaGarante.podeAvisarPermissao(t, t + 5_000L));

        // ---- fim da jornada
        sim("tinha jornada e agora não tem: acabou", AbaGarante.acabou(ini, 0));
        nao("não tinha e não tem: não é fim", AbaGarante.acabou(0, 0));
        nao("continua com jornada: não é fim", AbaGarante.acabou(ini, ini));
        nao("começou agora: não é fim", AbaGarante.acabou(0, ini));
        sim("a aba some em até 8 s", AbaGarante.SOME_DEPOIS_DO_FIM_MS <= 10_000L && AbaGarante.SOME_DEPOIS_DO_FIM_MS >= 3_000L);

        // ---- resposta ao app web
        sim("deu certo depois de faltar permissão: conta", AbaGarante.avisaQueDeuCerto("sem_permissao"));
        nao("deu certo e estava tudo bem: não volta ao app", AbaGarante.avisaQueDeuCerto("ligada"));
        nao("deu certo sem estado anterior: não volta ao app", AbaGarante.avisaQueDeuCerto(null));
        ok("endereço de volta", AbaGarante.enderecoDeVolta("ligada", ini, true), "https://meugastos.com.br/?atalho=jornada&ab=ligada&ini=1700000000000&le=1");
        ok("endereço de volta sem leitura", AbaGarante.enderecoDeVolta("sem_permissao", 0, false), "https://meugastos.com.br/?atalho=jornada&ab=sem_permissao&ini=0&le=0");
        ok("endereço de volta com ini negativo vira 0", AbaGarante.enderecoDeVolta("desligada", -5, false), "https://meugastos.com.br/?atalho=jornada&ab=desligada&ini=0&le=0");

        System.out.println(total - falhas + " de " + total + " passaram");
        if (falhas > 0) System.exit(1);
    }
}
