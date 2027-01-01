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
        if (b != null) jaFoiAosAjustes = b.getBoolean("jaFoi");   // o Android refez a tela enquanto a pessoa estava nos ajustes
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
            boolean perguntaAviso = !faixas.isEmpty() && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED;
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
            if (perguntaAviso) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);   // a tela só fecha depois da resposta (onRequestPermissionsResult)
            else finish();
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
        if ("bolha".equals(o) && BolhaService.ligado && !sobrepor()) { segue(); return; }   // o botão está ligado, mas a permissão foi tirada: ele não aparece. Leva ao ajuste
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
        if ("permissoes".equals(acao)) { modoAba = true; perguntouLeitura = true; listaDePermissoes(); return; }   // "O que falta ligar": cada item com o que faz e o botão que leva ao lugar certo
        if ("leitura".equals(acao)) {   // o aviso "Ligue a leitura" (notificação ou tela Jornada): a tela que ensina, com o botão que leva ao ajuste
            modoAba = true; perguntouLeitura = true; soAviso = "1".equals(u.getQueryParameter("aviso"));
            if (!temLeitor() || (leituraLigada(this) && LeitorService.ativo)) { fimDaLeitura(); return; }
            faltaLeitura();
            return;
        }
        // "liga": a pessoa apertou o botão. Vale mesmo que tenha desligado antes e não passa pela trava dos 2 minutos.
        modoAba = true;
        limpaDesligada();
        if (BolhaService.ligado && sobrepor) {   // já ligada: só atualiza o relógio (se a aba tinha sumido da tela, o serviço a põe de volta); nunca cria uma segunda
            startService(comEstado(new Intent(this, BolhaService.class), u));
            if (perguntaLeitura()) return;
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
                modoAba = true; automatico = true;
                faltaSobrepor();
                return;
            }
        }
        if (deuCerto && AbaGarante.avisaQueDeuCerto(u.getQueryParameter("antes"))) { voltaAoApp("ligada", ini); return; }
        boolean le = leituraLigada(this);
        if (deuCerto && temLeitor() && !sp.getBoolean("naoPerguntarLeitura", false) && LeituraDesligada.contaAoSite(u.getQueryParameter("le"), le, ini, sp.getLong("leContadaIni", 0))) {
            if (!le) sp.edit().putLong("leContadaIni", ini).apply();
            voltaAoApp("ligada", ini); return;
        }
        finish();
    }

    /** O botão "Ligar a aba lateral": falta só a permissão de aparecer sobre outros apps (a leitura das corridas é outra coisa e não impede a aba). */
    private void segueAba() {
        Uri d = getIntent().getData();
        long ini = num(d == null ? null : d.getQueryParameter("ini"));
        if (!sobrepor()) {
            if (jaFoiAosAjustes) faltaSobrepor(); else vaiPermitirSobrepor();   // voltou da configuração sem permitir: a tela fica aberta e diz o que fazer
            return;
        }
        Intent s = comEstado(new Intent(this, BolhaService.class), d);
        try { if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s); }
        catch (Throwable t) {
            Registro.erro(this, "BolhaActivity.segueAba", t);
            naoLigou(this::segueAba);
            return;
        }
        ligouAgora = true;   // o serviço sobe em seguida: BolhaService.ligado ainda pode estar falso
        if (perguntaLeitura()) return;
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
        if (pedido == 1) { finish(); return; }   // avisos dos horários de trabalho: com ou sem eles, os horários já estão guardados
        if (pedido == 3) {   // da lista: se o Android não pergunta mais, leva aos dados do app
            try { boolean deu = r.length > 0 && r[0] == android.content.pm.PackageManager.PERMISSION_GRANTED; if (!deu && p.length > 0 && !shouldShowRequestPermissionRationale(p[0])) abreDadosDaLista(); else listaDePermissoes(); }
            catch (Throwable t) { Registro.erro(this, "BolhaActivity.lista", t); }
            return;
        }
        if (pedido == 2) { try { segue(); } catch (Throwable t) { Registro.erro(this, "BolhaActivity.permissoes", t); finish(); } }   // com ou sem localização, o botão liga (sem ela, só não tem mapa)
    }

    @Override
    protected void onResume() {
        super.onResume();
        try {
            if (naLista && !saiu) return;
            if (naLista && !foiAosAjustes) { saiu = false; foiAcessibilidade = false; listaDePermissoes(); return; }
            if (!saiu) return;   // o ajuste acabou de ser pedido e a tela dele ainda nem abriu: não é a volta (sem isto, a pessoa era mandada embora na hora)
            saiu = false;
            if (foiAosAjustes) { foiAosAjustes = false; segue(); }
            else if (foiAcessibilidade) { foiAcessibilidade = false; if (!leituraLigada(this)) faltaLeitura(); else if (modoAba) fimDaLeitura(); else liga(null, 0); }
        } catch (Throwable t) { Registro.erro(this, "BolhaActivity.onResume", t); finish(); }
    }

    private void segue() {
        if (modoAba) { segueAba(); return; }   // pedido do botão da tela Jornada: só precisa da permissão de aparecer sobre outros apps
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            if (jaFoiAosAjustes) faltaSobrepor(); else vaiPermitirSobrepor();
            return;
        }
        // leitura automática ligada em Acessibilidade: liga direto, sem pedir para transmitir a tela
        if (leituraLigada(this)) { liga(null, 0); return; }
        android.content.SharedPreferences p = getSharedPreferences("bolha", MODE_PRIVATE);
        if (p.getBoolean("naoPerguntarLeitura", false) || !temLeitor()) { pedePrint(); return; }
        new android.app.AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Ler as corridas sozinho")
            .setMessage("Ligue uma vez só e o app lê as ofertas do Uber, do 99 e do inDrive sem transmitir a tela.\n\nNa tela que vai abrir: toque em \"Meus Gastos: leitura das corridas\", ligue a chave e volte.")
            .setPositiveButton("Ligar agora", (d, w) -> vaiLigarLeitura())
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
        try {
            MediaProjectionManager m = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            startActivityForResult(m.createScreenCaptureIntent(), PEDE_TELA);
        } catch (Throwable t) { Registro.erro(this, "BolhaActivity.pedePrint", t); naoLigou(this::pedePrint); }   // há celular sem a tela de captura
    }

    /* ---------- Falta uma permissão: a tela fica aberta, com uma frase e o botão que leva ao ajuste certo ---------- */
    private boolean automatico = false;   // foi o app que pediu sozinho (jornada rodando), não um toque no botão

    /** Abre um ajuste do Android; se este celular não tiver a tela pedida, tenta a seguinte. Devolve false se nenhuma abriu. */
    private boolean saiu = false;         // a tela de ajustes abriu de verdade por cima desta (onPause)
    private boolean abre(Intent... opcoes) {
        saiu = false;
        for (Intent i : opcoes) try { startActivity(i); return true; } catch (Throwable t) { Registro.erro(this, "BolhaActivity.abre", t); }
        Toast.makeText(this, "Abra os Ajustes do celular, em Apps, Meus Gastos.", Toast.LENGTH_LONG).show();
        return false;
    }
    private Intent dadosDoApp() { return new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())); }
    private void vaiPermitirSobrepor() {
        jaFoiAosAjustes = true;
        Toast.makeText(this, "Ative \"Meus Gastos\" para aparecer sobre outros apps e volte", Toast.LENGTH_LONG).show();
        foiAosAjustes = abre(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())), new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION), dadosDoApp());
        if (!foiAosAjustes) faltaSobrepor();
    }
    private void vaiLigarLeitura() {
        String nome = new android.content.ComponentName(this, LeitorService.class).flattenToString(); Bundle marca = new Bundle(); marca.putString(":settings:fragment_args_key", nome);
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).putExtra(":settings:fragment_args_key", nome).putExtra(":settings:show_fragment_args", marca);   // muitos celulares rolam até o item e o destacam
        Toast.makeText(this, "Apps instalados > Meus Gastos > ligue a chave e volte", Toast.LENGTH_LONG).show();
        foiAcessibilidade = abre(i, dadosDoApp());
        if (!foiAcessibilidade) faltaLeitura();
    }
    private void faltaSobrepor() {
        tela("Falta uma permissão", "Ligue \"Meus Gastos\" na lista para a aba aparecer em cima do Uber e do 99.",
            "Abrir a configuração", this::vaiPermitirSobrepor, "A chave não liga?", () -> chaveTravada(() -> foiAosAjustes = true, this::faltaSobrepor), "Agora não", this::agoraNao);
    }
    private void faltaLeitura() {
        boolean chave = leituraLigada(this);
        tela(modoAba ? LeituraDesligada.titulo(chave) : "A leitura ainda está desligada", LeituraDesligada.frase(chave),
            "Abrir a configuração", this::vaiLigarLeitura, "A chave não liga?", () -> chaveTravada(() -> foiAcessibilidade = true, this::faltaLeitura),
            naLista ? "Voltar" : modoAba ? "Agora não" : "Usar print da tela", naLista ? this::listaDePermissoes : modoAba ? this::fimDaLeitura : () -> { limpaTela(); pedePrint(); });
    }
    /* ---------- "O que falta ligar": a lista única, com o que já está ligado e o que falta ---------- */
    private boolean naLista = false, foiDaLista = false;
    private boolean temPermissao(String p) { return Build.VERSION.SDK_INT < 23 || checkSelfPermission(p) == android.content.pm.PackageManager.PERMISSION_GRANTED; }
    private boolean avisosLigados() { android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class); return nm != null && nm.areNotificationsEnabled(); }
    private void listaDePermissoes() {
        naLista = true; foiDaLista = false; foiAcessibilidade = false;
        boolean leitor = temLeitor();
        boolean[] on = {sobrepor(), leituraLigada(this), avisosLigados(), temPermissao(Manifest.permission.ACCESS_FINE_LOCATION)};
        Runnable[] liga = {
            () -> { foiDaLista = true; Toast.makeText(this, "Ative \"Meus Gastos\" e volte", Toast.LENGTH_LONG).show(); abre(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())), new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION), dadosDoApp()); },
            this::faltaLeitura,
            () -> { if (Build.VERSION.SDK_INT >= 33 && !temPermissao(Manifest.permission.POST_NOTIFICATIONS)) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 3); else abreDadosDaLista(); },
            () -> { if (Build.VERSION.SDK_INT >= 23) requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 3); },
        };
        int faltam = 0; for (int i = 0; i < on.length; i++) if (!on[i] && (i != 1 || leitor)) faltam++;
        float d = getResources().getDisplayMetrics().density;
        tela(LeituraDesligada.tituloDaLista(faltam), faltam > 0 ? "" : "Pode abrir o Uber ou o 99.", faltam > 0 ? null : "Pronto", this::fimDaLista, faltam > 0 ? "Agora não" : null, this::fimDaLista, null, null);
        StringBuilder ja = new StringBuilder();
        android.widget.LinearLayout caixa = (android.widget.LinearLayout) ((android.view.ViewGroup) ((android.view.ViewGroup) ((android.view.ViewGroup) findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0)).getChildAt(0);
        int onde = caixa.getChildCount() - 1;   // antes do botão Pronto
        for (int i = 0; i < on.length; i++) {
            if (i == 1 && !leitor) continue;
            if (on[i]) { ja.append(ja.length() > 0 ? ", " : "✓ Já ligado: ").append(LeituraDesligada.ITENS[i][0].toLowerCase(java.util.Locale.ROOT)); continue; }
            android.widget.LinearLayout r = new android.widget.LinearLayout(this); r.setGravity(android.view.Gravity.CENTER_VERTICAL); r.setPadding(0, 0, 0, (int) (14 * d));
            android.widget.LinearLayout t = new android.widget.LinearLayout(this); t.setOrientation(android.widget.LinearLayout.VERTICAL);
            t.addView(palavra(LeituraDesligada.ITENS[i][0], 18, "#ffffff", true)); t.addView(palavra(LeituraDesligada.ITENS[i][1], 15, "#c3c6cc", false));
            r.addView(t, new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1));
            { android.view.View b = botaoDaTela("Ligar", true, liga[i]); b.setPadding((int) (18 * d), 0, (int) (18 * d), 0); b.setContentDescription("Ligar " + LeituraDesligada.ITENS[i][0]); r.addView(b); }
            caixa.addView(r, onde++);
        }
        if (faltam > 0 && ja.length() > 0) caixa.addView(palavra(ja.toString(), 15, "#c3c6cc", false), onde);
    }
    private void abreDadosDaLista() { foiDaLista = true; abre(dadosDoApp()); }
    private void fimDaLista() {
        naLista = false;
        Uri d = getIntent().getData(); long ini = num(d == null ? null : d.getQueryParameter("ini"));
        if (leituraLigada(this)) { AvisoLeitura.apaga(this); getSharedPreferences("bolha", MODE_PRIVATE).edit().remove("naoPerguntarLeitura").apply(); }
        if (ini <= 0) { finish(); return; }   // sem jornada: volta para onde a pessoa estava
        if (sobrepor() && getSharedPreferences("bolha", MODE_PRIVATE).getLong("abaOffIni", 0) != ini) { segueAba(); return; }
        voltaAoApp(AbaGarante.estado(BolhaService.ligado, sobrepor()), ini);
    }
    private boolean perguntouLeitura = false, soAviso = false, ligouAgora = false;   // soAviso: veio da notificação, então no fim volta para onde a pessoa estava
    /** Ligou a aba à mão e a leitura está desligada: mostra a tela que ensina, uma vez. true = mostrou. */
    private boolean perguntaLeitura() {
        if (perguntouLeitura || !temLeitor() || leituraLigada(this) || getSharedPreferences("bolha", MODE_PRIVATE).getBoolean("naoPerguntarLeitura", false)) return false;
        perguntouLeitura = true; listaDePermissoes(); return true;
    }
    private void fimDaLeitura() {
        boolean le = leituraLigada(this);
        if (le) { AvisoLeitura.apaga(this); getSharedPreferences("bolha", MODE_PRIVATE).edit().remove("naoPerguntarLeitura").putBoolean("autoOferta", true).apply(); Toast.makeText(this, "Leitura ligada. Pode abrir o Uber ou o 99", Toast.LENGTH_LONG).show(); }
        if (soAviso) { finish(); return; }
        Uri d = getIntent().getData();
        voltaAoApp(AbaGarante.estado(BolhaService.ligado || ligouAgora, sobrepor()), num(d == null ? null : d.getQueryParameter("ini")));
    }
    /** Android 13 em diante: app instalado fora da loja fica com "configuração restrita" até a pessoa liberar nos dados do app. */
    private void chaveTravada(Runnable aoSair, Runnable volta) {
        tela("Liberar a chave", "Toque nos três pontinhos no alto da tela, em \"Permitir configurações restritas\", e volte aqui.",
            "Abrir os dados do app", () -> { if (abre(dadosDoApp())) aoSair.run(); }, "Voltar", volta, null, null);
    }
    private void naoLigou(Runnable denovo) {
        tela("Não deu para ligar agora", "Nada foi perdido: a sua jornada continua contando.", "Tentar de novo", () -> { limpaTela(); denovo.run(); }, null, null, "Agora não", this::agoraNao);
    }
    private void agoraNao() {
        long ini = num(getIntent().getData() == null ? null : getIntent().getData().getQueryParameter("ini"));
        if (automatico) marcaDesligada(ini);   // disse não ao pedido automático: nesta jornada o app não pergunta de novo
        if (modoAba) voltaAoApp(AbaGarante.estado(BolhaService.ligado, sobrepor()), ini); else finish();
    }
    private void limpaTela() { setContentView(new android.view.View(this)); }

    /** Um cartão no meio da tela: título, uma frase, o botão grande e até dois botões menores . */
    private void tela(String titulo, String frase, String botao, Runnable faz, String outro, Runnable fazOutro, String rotFecha, Runnable fecha) {
        float d = getResources().getDisplayMetrics().density;
        android.widget.LinearLayout l = new android.widget.LinearLayout(this); l.setOrientation(android.widget.LinearLayout.VERTICAL);
        l.setPadding((int) (22 * d), (int) (22 * d), (int) (22 * d), (int) (14 * d));
        android.graphics.drawable.GradientDrawable f = new android.graphics.drawable.GradientDrawable(); f.setColor(android.graphics.Color.parseColor("#0a1424")); f.setCornerRadius(22 * d); f.setStroke((int) Math.max(1, d), android.graphics.Color.parseColor("#2a4468")); l.setBackground(f);
        l.addView(palavra(titulo, 24, "#ffffff", true));
        android.widget.TextView t = palavra(frase, 18, "#c3c6cc", false); t.setLineSpacing(4 * d, 1f); t.setPadding(0, (int) (8 * d), 0, (int) (18 * d)); if (frase.isEmpty()) t.setTextSize(1); l.addView(t);
        if (botao != null) l.addView(botaoDaTela(botao, true, faz));
        if (outro != null) l.addView(botaoDaTela(outro, false, fazOutro));
        if (fecha != null) l.addView(botaoDaTela(rotFecha, false, fecha));
        android.widget.ScrollView sv = new android.widget.ScrollView(this); sv.setFillViewport(true); sv.setBackgroundColor(0xB3000000);
        android.widget.LinearLayout meio = new android.widget.LinearLayout(this); meio.setGravity(android.view.Gravity.CENTER); meio.setPadding((int) (16 * d), (int) (40 * d), (int) (16 * d), (int) (40 * d));
        meio.addView(l, new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT));
        sv.addView(meio);
        setContentView(sv);
    }
    private android.widget.TextView palavra(String t, int sp, String cor, boolean forte) {
        android.widget.TextView v = new android.widget.TextView(this); v.setText(t); v.setTextSize(sp); v.setTextColor(android.graphics.Color.parseColor(cor));
        if (forte) v.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        return v;
    }
    private android.view.View botaoDaTela(String t, boolean cheio, Runnable faz) {
        float d = getResources().getDisplayMetrics().density;
        android.widget.Button b = new android.widget.Button(this, null, android.R.attr.borderlessButtonStyle); b.setText(t); b.setAllCaps(false); b.setTextSize(18); b.setMinHeight((int) (52 * d));
        b.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); b.setTextColor(android.graphics.Color.parseColor(cheio ? "#0a1424" : "#a9c8ff"));
        if (cheio) { android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor(android.graphics.Color.parseColor("#a9c8ff")); g.setCornerRadius(16 * d); b.setBackground(g); }
        else b.setBackgroundColor(0);
        b.setOnClickListener(v -> { try { faz.run(); } catch (Throwable e) { Registro.erro(this, "BolhaActivity.tela", e); } });
        return b;
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putBoolean("jaFoi", jaFoiAosAjustes); }
    @Override protected void onPause() { super.onPause(); if (foiAosAjustes || foiAcessibilidade || foiDaLista) saiu = true; }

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
        catch (Throwable t) { Registro.erro(this, "BolhaActivity.liga", t); naoLigou(dados == null ? () -> liga(null, 0) : this::pedePrint); return; }
        Toast.makeText(this, dados != null ? "Pronto! Abra o Uber ou o 99 na tela de ganhos e toque no botão azul" : "Pronto! A leitura das corridas está ligada. Pode abrir o Uber ou o 99", Toast.LENGTH_LONG).show();
        if (dados == null) { finish(); return; }   // só a leitura: volta para onde a pessoa estava, sem fechar o app na cara dela
        Intent casa = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(casa);
        finish();
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        super.onActivityResult(pedido, resultado, dados);
        if (pedido != PEDE_TELA) return;
        if (resultado == RESULT_OK && dados != null) { try { liga(dados, resultado); } catch (Throwable t) { Registro.erro(this, "BolhaActivity.onActivityResult", t); finish(); } return; }
        tela("O botão ainda não ligou", "Toque em Tentar de novo e, na pergunta do Android, em \"Iniciar\".", "Tentar de novo", () -> { limpaTela(); pedePrint(); }, null, null, "Agora não", this::finish);
    }

    /** ini, pausado e pausaIni da jornada (em milissegundos), vindos do site. */
    static Intent comEstado(Intent i, Uri u) {
        if (u == null || u.getQueryParameter("ini") == null) return i;
        i.putExtra("ini", num(u.getQueryParameter("ini"))).putExtra("pausado", num(u.getQueryParameter("pausado"))).putExtra("pausaIni", num(u.getQueryParameter("pausaIni")));
        for (String f : new String[]{"fk", "fh", "fm", "cv", "be", "mp", "mps", "ck", "cb", "mt", "ve"}) if (u.getQueryParameter(f) != null) i.putExtra(f, u.getQueryParameter(f));   // faixas (ruim,ótima), aparência do cartão, bairros evitados, mensagens prontas (mp = a primeira; mps = a lista, em JSON) e custo por km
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
