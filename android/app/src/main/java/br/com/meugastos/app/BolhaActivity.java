package br.com.meugastos.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

/**
 * Tela invisível que liga (meusgastos://bolha) ou desliga (meusgastos://desligar) o botão flutuante.
 * Para ligar: 1) permissão de aparecer por cima dos outros apps; 2) permissão de gravar a tela (o Android pergunta);
 * 3) inicia o BolhaService, que mostra o botão.
 */
public class BolhaActivity extends Activity {
    private static final int PEDE_TELA = 7;
    private boolean foiAosAjustes = false;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try { trata(); }
        catch (Throwable t) { Registro.erro(this, "BolhaActivity.onCreate", t); try { finish(); } catch (Throwable ignorado) { } }   // nenhum erro daqui derruba o app
    }

    private void trata() {
        Uri u = getIntent().getData();
        String o = u == null ? "bolha" : (u.getHost() == null ? "bolha" : u.getHost());
        if ("desligar".equals(o)) {
            marcaDesligada(getSharedPreferences("bolha", MODE_PRIVATE).getLong("jIni", 0));   // o botão Desligar do aviso fixo: nesta jornada o pedido automático não religa
            stopService(new Intent(this, BolhaService.class));
            Toast.makeText(this, "Botão flutuante desligado", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        if ("aba".equals(o)) { trataAba(u); return; }   // a aba lateral: garantir sozinho (acao=garante), ligar, desligar ou ver o estado (botões da tela Jornada)
        if ("agenda".equals(o)) {   // horários de trabalho: guarda a lista (faixas=dias|hora|despertador;...), marca o aviso e, se pedido, põe os despertadores do celular
            String faixas = u.getQueryParameter("faixas");
            if (faixas == null) { String h = u.getQueryParameter("hora"), d = u.getQueryParameter("dias"); faixas = (h != null && h.matches("\\d{2}:\\d{2}") && d != null && !d.isEmpty()) ? d + "|" + h + "|" + ("1".equals(u.getQueryParameter("alarme")) ? "1" : "0") : ""; }   // formato antigo (uma faixa)
            Agenda.salva(this, faixas);
            if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
            int alarmes = 0, total = 0;
            for (String f : faixas.split(";")) {
                String[] p = f.split("\\|"); if (p.length < 3 || !p[1].matches("\\d{2}:\\d{2}")) continue; total++;
                if (!"1".equals(p[2])) continue;
                int min = Integer.parseInt(p[1].substring(0, 2)) * 60 + Integer.parseInt(p[1].substring(3, 5)) - 15; if (min < 0) min += 24 * 60;
                java.util.ArrayList<Integer> d = new java.util.ArrayList<>();
                for (String x : p[0].split(",")) { try { int n = Integer.parseInt(x.trim()); d.add(n == 7 ? java.util.Calendar.SUNDAY : n + 1); } catch (Exception ignorado) { } }
                if (d.isEmpty()) continue;
                Intent al = new Intent(android.provider.AlarmClock.ACTION_SET_ALARM)
                        .putExtra(android.provider.AlarmClock.EXTRA_HOUR, min / 60).putExtra(android.provider.AlarmClock.EXTRA_MINUTES, min % 60)
                        .putExtra(android.provider.AlarmClock.EXTRA_MESSAGE, "Hora de rodar (Meus Gastos)").putExtra(android.provider.AlarmClock.EXTRA_DAYS, d)
                        .putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI, true);   // vários despertadores: cria sem abrir o relógio a cada um
                try { startActivity(al); alarmes++; } catch (Exception e) { Toast.makeText(this, "Não achei o app de despertador. O aviso do Meus Gastos continua.", Toast.LENGTH_LONG).show(); }
            }
            if (alarmes > 0) Toast.makeText(this, alarmes == 1 ? "Aviso e despertador marcados" : "Aviso e " + alarmes + " despertadores marcados", Toast.LENGTH_SHORT).show();
            else Toast.makeText(this, total == 0 ? "Aviso desligado" : "Aviso marcado", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        if ("foto".equals(o)) {   // o Histórico de ofertas do app pede a foto de uma oferta (pelo horário t): abre aqui no celular, a foto não sai dele
            startActivity(new Intent(this, FotoActivity.class).putExtra("t", num(u.getQueryParameter("t"))));
            finish();
            return;
        }
        if ("avisos".equals(o)) {   // o app pede os avisos do banco ainda não entregues: abre o site com eles no endereço (&nb=); sem avisos, abre igual
            startActivity(new Intent(this, com.google.androidbrowserhelper.trusted.LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                    .setData(Uri.parse("https://meugastos.com.br/?atalho=avisos" + AvisoBancoService.texto(this) + Registro.texto(this))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
            return;
        }
        if ("queda".equals(o)) {   // o app pede o registro da última queda (&crash=) e o estado do leitor; sem registro novo, abre igual. Só abre o site quando o app web pedir.
            startActivity(new Intent(this, com.google.androidbrowserhelper.trusted.LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                    .setData(Uri.parse("https://meugastos.com.br/?atalho=queda" + Registro.texto(this))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
            return;
        }
        if ("trilha".equals(o)) {   // o app pede o trajeto e as ofertas de uma jornada (pelo começo dela): abre o site com tudo no endereço
            long iniT = num(u.getQueryParameter("ini"));
            String ganhos = ganhosDaJornada(iniT);   // o que a bolinha guardou nesta jornada (antes de zerar)
            if ("1".equals(u.getQueryParameter("parar")) && BolhaService.ligado)   // a jornada acabou: a bolinha para o relógio, a leitura e o trajeto
                startService(new Intent(this, BolhaService.class).putExtra("ini", 0L).putExtra("pausado", 0L).putExtra("pausaIni", 0L));
            Intent site = new Intent(this, com.google.androidbrowserhelper.trusted.LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                    .setData(Uri.parse("https://meugastos.com.br/?atalho=trilha&ini=" + iniT + ganhos + Trilha.texto(this, iniT) + Oferta.texto(this) + AvisoBancoService.texto(this) + Registro.texto(this))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(site);
            finish();
            return;
        }
        // "religa": o app abriu com uma jornada rodando e a bolinha não estava ligada (atualizou o app, o Android fechou…). Liga sem perguntar nada e sem sair do app.
        // Trava anti-laço: com o botão desligado, o "religa" só vale uma vez a cada 2 minutos e nunca com queda do app nos últimos 2 minutos (TravaReliga, Registro).
        // Com o botão já ligado, só se atualiza o estado da jornada (não sobe serviço nenhum).
        if ("religa".equals(o)) {
            if (getSharedPreferences("bolha", MODE_PRIVATE).getLong("abaOffIni", 0) == num(u.getQueryParameter("ini"))) { finish(); return; }   // o motorista tirou a aba nesta jornada
            if (BolhaService.ligado) startService(comEstado(new Intent(this, BolhaService.class), u));
            else if ((Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this)) && Registro.podeReligar(this)) {
                Intent s = comEstado(new Intent(this, BolhaService.class), u);
                try { if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s); } catch (Throwable t) { Registro.erro(this, "BolhaActivity.religa", t); }
            }
            finish();
            return;
        }
        // "estado" (ou so=atualiza): só avisa o botão que já está ligado do relógio da jornada; nunca pede permissão
        if (BolhaService.ligado || "estado".equals(o) || "atualiza".equals(u == null ? null : u.getQueryParameter("so"))) {
            if (BolhaService.ligado) startService(comEstado(new Intent(this, BolhaService.class), u));
            else if (!"estado".equals(o) && !"atualiza".equals(u == null ? null : u.getQueryParameter("so"))) { segue(); return; }
            if ("bolha".equals(o) && BolhaService.ligado) Toast.makeText(this, "O botão flutuante já está ligado", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        pedeAvisosESegue();
    }

    /** Antes de ligar: avisos (Android 13+) e localização (para o mapa do turno), numa pergunta só; depois segue. */
    private void pedeAvisosESegue() {
        java.util.List<String> falta = new java.util.ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) falta.add(Manifest.permission.POST_NOTIFICATIONS);
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED) { falta.add(Manifest.permission.ACCESS_FINE_LOCATION); falta.add(Manifest.permission.ACCESS_COARSE_LOCATION); }
        if (!falta.isEmpty() && Build.VERSION.SDK_INT >= 23) {
            if (falta.contains(Manifest.permission.ACCESS_FINE_LOCATION)) Toast.makeText(this, "Permita a localização para o app desenhar o mapa do seu turno", Toast.LENGTH_LONG).show();
            requestPermissions(falta.toArray(new String[0]), 2);
            return;
        }
        segue();
    }

    // ---- A aba lateral: meusgastos://aba?acao=garante|liga|desliga|estado&ini=..&pausado=..&pausaIni=.. (as decisões ficam em AbaGarante.java, que tem teste) ----
    private boolean modoAba = false;          // o pedido é "liga" (botão da tela Jornada): ao terminar, volta ao app com o estado (&ab=)
    private boolean jaFoiAosAjustes = false;  // já levou a pessoa à configuração "aparecer sobre outros apps" neste pedido

    private boolean sobrepor() { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this); }

    private void trataAba(Uri u) {
        String acao = u.getQueryParameter("acao");
        if (acao == null) acao = "estado";
        long ini = num(u.getQueryParameter("ini"));
        boolean sobrepor = sobrepor();
        if ("estado".equals(acao)) { voltaAoApp(AbaGarante.estado(BolhaService.ligado, sobrepor), ini); return; }
        if ("desliga".equals(acao)) {
            marcaDesligada(ini);   // nesta jornada o pedido automático não religa
            stopService(new Intent(this, BolhaService.class));
            Toast.makeText(this, "Aba lateral desligada", Toast.LENGTH_SHORT).show();
            voltaAoApp("desligada", ini);
            return;
        }
        if ("garante".equals(acao)) { garante(u, ini, sobrepor); return; }
        // "liga": a pessoa apertou o botão. Vale mesmo que tenha desligado antes e não passa pela trava dos 2 minutos.
        modoAba = true;
        limpaDesligada();
        if (BolhaService.ligado && sobrepor) {   // já ligada: só atualiza o relógio (se a aba tinha sumido da tela, o serviço a põe de volta); nunca cria uma segunda
            startService(comEstado(new Intent(this, BolhaService.class), u));
            Toast.makeText(this, "A aba lateral está ligada", Toast.LENGTH_SHORT).show();
            voltaAoApp("ligada", ini);
            return;
        }
        pedeAvisosESegue();
    }

    /** O pedido automático: jornada rodando ou pausada, aba precisa estar ligada. Só volta ao app quando há o que contar (falta permissão). */
    private void garante(Uri u, long ini, boolean sobrepor) {
        android.content.SharedPreferences sp = getSharedPreferences("bolha", MODE_PRIVATE);
        int d = AbaGarante.decide(ini, BolhaService.ligado, sobrepor, sp.getLong("abaOffIni", 0));
        boolean deuCerto = false;
        if (d == AbaGarante.ATUALIZA) {
            startService(comEstado(new Intent(this, BolhaService.class), u));
            deuCerto = true;
        } else if (d == AbaGarante.LIGA) {
            if (!Registro.podeReligar(this)) { finish(); return; }   // trava anti-laço (2 minutos), como no "religa"
            Intent s = comEstado(new Intent(this, BolhaService.class), u);
            try { if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s); deuCerto = true; }
            catch (Throwable t) { Registro.erro(this, "BolhaActivity.garante", t); }
        } else if (d == AbaGarante.SEM_PERMISSAO) {
            long agora = System.currentTimeMillis();
            if (AbaGarante.podeAvisarPermissao(agora, sp.getLong("abaAvisoEm", 0))) {
                sp.edit().putLong("abaAvisoEm", agora).apply();
                Toast.makeText(this, "Falta permitir exibir sobre outros apps. Toque em Abrir a configuração na tela Jornada", Toast.LENGTH_LONG).show();
                voltaAoApp("sem_permissao", ini);
                return;
            }
        }
        if (deuCerto && AbaGarante.avisaQueDeuCerto(u.getQueryParameter("antes"))) { voltaAoApp("ligada", ini); return; }
        finish();
    }

    /** O botão "Ligar a aba lateral": falta só a permissão de aparecer sobre outros apps (a leitura das corridas é outra coisa e não impede a aba). */
    private void segueAba() {
        Uri d = getIntent().getData();
        long ini = num(d == null ? null : d.getQueryParameter("ini"));
        if (!sobrepor()) {
            if (jaFoiAosAjustes) { voltaAoApp("sem_permissao", ini); return; }   // voltou da configuração sem permitir
            jaFoiAosAjustes = true;
            foiAosAjustes = true;
            Toast.makeText(this, "Ative \"Meus Gastos\" para aparecer sobre outros apps e volte", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
            return;
        }
        Intent s = comEstado(new Intent(this, BolhaService.class), d);
        try { if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s); }
        catch (Throwable t) {
            Registro.erro(this, "BolhaActivity.segueAba", t);
            Toast.makeText(this, "Não deu para ligar a aba agora. Tente de novo.", Toast.LENGTH_LONG).show();
            voltaAoApp("desligada", ini);
            return;
        }
        Toast.makeText(this, "Aba lateral ligada. Pode abrir o Uber ou o 99", Toast.LENGTH_LONG).show();
        voltaAoApp("ligada", ini);
    }

    /** Abre o app web na tela Jornada com o estado da aba (&ab=). */
    private void voltaAoApp(String estado, long ini) {
        try {
            startActivity(new Intent(this, com.google.androidbrowserhelper.trusted.LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                    .setData(Uri.parse(AbaGarante.enderecoDeVolta(estado, ini, leituraLigada(this)))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Throwable t) { Registro.erro(this, "BolhaActivity.voltaAoApp", t); }
        finish();
    }

    private void marcaDesligada(long ini) {
        if (ini > 0) getSharedPreferences("bolha", MODE_PRIVATE).edit().putLong("abaOffIni", ini).apply();
    }
    private void limpaDesligada() { getSharedPreferences("bolha", MODE_PRIVATE).edit().remove("abaOffIni").apply(); }

    @Override
    public void onRequestPermissionsResult(int pedido, String[] p, int[] r) {
        super.onRequestPermissionsResult(pedido, p, r);
        if (pedido == 2) { try { segue(); } catch (Throwable t) { Registro.erro(this, "BolhaActivity.permissoes", t); finish(); } }   // com ou sem localização, o botão liga (sem ela, só não tem mapa)
    }

    @Override
    protected void onResume() {
        super.onResume();
        try {
            if (foiAosAjustes) { foiAosAjustes = false; segue(); }
            else if (foiAcessibilidade) { foiAcessibilidade = false; if (leituraLigada(this)) liga(null, 0); else pedePrint(); }
        } catch (Throwable t) { Registro.erro(this, "BolhaActivity.onResume", t); finish(); }
    }

    private void segue() {
        if (modoAba) { segueAba(); return; }   // pedido do botão da tela Jornada: só precisa da permissão de aparecer sobre outros apps
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Ative \"Meus Gastos\" para aparecer sobre outros apps e volte", Toast.LENGTH_LONG).show();
            foiAosAjustes = true;
            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
            return;
        }
        // leitura automática ligada em Acessibilidade: liga direto, sem pedir para transmitir a tela
        if (leituraLigada(this)) { liga(null, 0); return; }
        android.content.SharedPreferences p = getSharedPreferences("bolha", MODE_PRIVATE);
        if (p.getBoolean("naoPerguntarLeitura", false) || !temLeitor()) { pedePrint(); return; }
        new android.app.AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Ler as corridas sozinho")
            .setMessage("Ligue uma vez só e o app lê as ofertas do Uber, do 99 e do inDrive sem transmitir a tela.\n\nNa tela que vai abrir: toque em \"Meus Gastos: leitura das corridas\", ligue a chave e volte.")
            .setPositiveButton("Ligar agora", (d, w) -> {
                foiAcessibilidade = true;
                try { startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)); } catch (Exception e) { foiAcessibilidade = false; pedePrint(); }
            })
            .setNegativeButton("Usar print da tela", (d, w) -> { p.edit().putBoolean("naoPerguntarLeitura", true).apply(); pedePrint(); })
            .setOnCancelListener(d -> finish())
            .show();
    }
    private boolean foiAcessibilidade = false;
    /** A versão "simples" do APK vem sem o serviço de leitura (o Play Protect bloqueia a instalação com ele). */
    private boolean temLeitor() {
        try { getPackageManager().getServiceInfo(new android.content.ComponentName(this, LeitorService.class), 0); return true; } catch (Exception e) { return false; }
    }
    private void pedePrint() {
        MediaProjectionManager m = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
        startActivityForResult(m.createScreenCaptureIntent(), PEDE_TELA);
    }
    /** A leitura por acessibilidade (LeitorService) está ligada nos ajustes do celular? */
    static boolean leituraLigada(android.content.Context c) {
        String lig = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (lig == null) return false;
        String nome = new android.content.ComponentName(c, LeitorService.class).flattenToString(), curto = c.getPackageName() + "/.LeitorService";
        for (String x : lig.split(":")) if (x.equalsIgnoreCase(nome) || x.equalsIgnoreCase(curto)) return true;
        return false;
    }
    /** Liga a bolinha: com dados = com print; sem dados = só a leitura automática. */
    private void liga(Intent dados, int resultado) {
        limpaDesligada();   // quem liga à mão quer a aba
        Intent s = comEstado(new Intent(this, BolhaService.class), getIntent().getData());
        if (dados != null) s.putExtra("codigo", resultado).putExtra("dados", dados);
        try { if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s); }
        catch (Throwable t) { Registro.erro(this, "BolhaActivity.liga", t); Toast.makeText(this, "Não deu para ligar o botão agora. Tente de novo.", Toast.LENGTH_LONG).show(); finish(); return; }
        Toast.makeText(this, dados != null ? "Pronto! Abra o Uber ou o 99 na tela de ganhos e toque no botão azul" : "Pronto! A leitura das corridas está ligada. Pode abrir o Uber ou o 99", Toast.LENGTH_LONG).show();
        Intent casa = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(casa);
        finish();
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        super.onActivityResult(pedido, resultado, dados);
        if (pedido != PEDE_TELA) return;
        if (resultado == RESULT_OK && dados != null) { try { liga(dados, resultado); } catch (Throwable t) { Registro.erro(this, "BolhaActivity.onActivityResult", t); finish(); } return; }
        else {
            Toast.makeText(this, "Sem a permissão de print, o botão não liga", Toast.LENGTH_LONG).show();
        }
        finish();
    }

    /** ini, pausado e pausaIni da jornada (em milissegundos), vindos do site. */
    static Intent comEstado(Intent i, Uri u) {
        if (u == null || u.getQueryParameter("ini") == null) return i;
        i.putExtra("ini", num(u.getQueryParameter("ini"))).putExtra("pausado", num(u.getQueryParameter("pausado"))).putExtra("pausaIni", num(u.getQueryParameter("pausaIni")));
        for (String f : new String[]{"fk", "fh", "fm", "cv", "be", "mp", "mps", "ck", "cb"}) if (u.getQueryParameter(f) != null) i.putExtra(f, u.getQueryParameter(f));   // faixas (ruim,ótima), aparência do cartão, bairros evitados, mensagens prontas (mp = a primeira; mps = a lista, em JSON) e custo por km
        return i;
    }
    private static long num(String t) { try { return t == null ? 0 : Long.parseLong(t); } catch (Exception e) { return 0; } }

    /** "&ganhos=Uber:223.48;99:27.04" se a bolinha guardou ganhos desta jornada. */
    private String ganhosDaJornada(long iniT) {
        android.content.SharedPreferences p = getSharedPreferences("bolha", MODE_PRIVATE);
        if (iniT <= 0 || p.getLong("ini", 0) != iniT) return "";
        StringBuilder b = new StringBuilder();
        for (String a : new String[]{"Uber", "99", "inDrive"}) { float v = p.getFloat(a, 0); if (v > 0) { if (b.length() > 0) b.append(";"); b.append(a).append(":").append(String.format(java.util.Locale.ROOT, "%.2f", v)); } }
        return b.length() == 0 ? "" : "&ganhos=" + Uri.encode(b.toString());
    }
}
