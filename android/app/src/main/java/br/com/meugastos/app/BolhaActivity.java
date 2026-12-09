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
            stopService(new Intent(this, BolhaService.class));
            Toast.makeText(this, "Botão flutuante desligado", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        if ("agenda".equals(o)) {   // horários de trabalho: guarda, marca o aviso e, se pedido, põe o despertador do celular
            String hora = u.getQueryParameter("hora"), dias = u.getQueryParameter("dias");
            Agenda.salva(this, dias, hora);
            if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
            if ("1".equals(u.getQueryParameter("alarme")) && hora != null && hora.matches("\\d{2}:\\d{2}") && dias != null && !dias.isEmpty()) {
                int min = Integer.parseInt(hora.substring(0, 2)) * 60 + Integer.parseInt(hora.substring(3, 5)) - 15; if (min < 0) min += 24 * 60;
                java.util.ArrayList<Integer> d = new java.util.ArrayList<>();
                for (String x : dias.split(",")) { try { int n = Integer.parseInt(x.trim()); d.add(n == 7 ? java.util.Calendar.SUNDAY : n + 1); } catch (Exception ignorado) { } }
                Intent al = new Intent(android.provider.AlarmClock.ACTION_SET_ALARM)
                        .putExtra(android.provider.AlarmClock.EXTRA_HOUR, min / 60).putExtra(android.provider.AlarmClock.EXTRA_MINUTES, min % 60)
                        .putExtra(android.provider.AlarmClock.EXTRA_MESSAGE, "Hora de rodar (Meus Gastos)").putExtra(android.provider.AlarmClock.EXTRA_DAYS, d)
                        .putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI, false);
                try { startActivity(al); } catch (Exception e) { Toast.makeText(this, "Não achei o app de despertador. O aviso do Meus Gastos continua.", Toast.LENGTH_LONG).show(); }
            } else Toast.makeText(this, hora == null || hora.isEmpty() ? "Aviso desligado" : "Aviso marcado", Toast.LENGTH_SHORT).show();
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
        // antes de ligar: avisos (Android 13+) e localização (para o mapa do turno), numa pergunta só; depois segue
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
            .setMessage("Ligue uma vez só e o app lê as ofertas do Uber, do 99 e do inDrive sem transmitir a tela, como o GigU.\n\nNa tela que vai abrir: toque em \"Meus Gastos: leitura das corridas\", ligue a chave e volte.")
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
