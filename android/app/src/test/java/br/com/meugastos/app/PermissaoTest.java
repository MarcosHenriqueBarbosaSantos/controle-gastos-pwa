package br.com.meugastos.app;
import android.Manifest; import android.app.Application; import android.content.Intent; import android.net.Uri; import android.os.Build; import android.provider.Settings; import android.view.*; import android.widget.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.android.controller.ActivityController; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import java.util.*;
/** Falta uma permissão: a tela fica aberta, com o botão que leva ao ajuste certo; ninguém é mandado embora sem saber o que fazer. */
@RunWith(RobolectricTestRunner.class) @Config(sdk = {33, 34, 35})
public class PermissaoTest {
    static final long INI = 1_800_000_000_000L;
    Application app() { return RuntimeEnvironment.getApplication(); }
    ActivityController<BolhaActivity> abre(String uri) { return Robolectric.buildActivity(BolhaActivity.class, new Intent(Intent.ACTION_VIEW, Uri.parse(uri))); }
    @Before public void antes() { BolhaService.ligado = false; ShadowSettings.setCanDrawOverlays(false); app().getSharedPreferences("bolha", 0).edit().clear().commit(); Shadows.shadowOf(app()).grantPermissions(Manifest.permission.POST_NOTIFICATIONS, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION); }
    static void junta(View v, List<TextView> l) { if (v instanceof TextView) l.add((TextView) v); else if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) junta(((ViewGroup) v).getChildAt(i), l); }
    static TextView acha(BolhaActivity a, String t) { List<TextView> l = new ArrayList<>(); junta(a.getWindow().getDecorView(), l); for (TextView v : l) if (v.getText().toString().startsWith(t)) return v; return null; }
    static void toca(BolhaActivity a, String t) { View v = acha(a, t); Assert.assertNotNull("sem o botão " + t, v); v.performClick(); }
    Intent proxima() { return Shadows.shadowOf(app()).getNextStartedActivity(); }
    /** Volta dos ajustes: a tela tinha sido coberta e aparece de novo. */
    static void volta(ActivityController<BolhaActivity> c) { c.pause().stop().restart().start().resume(); }

    @Test public void ligarNaoMandaEmboraAntesDeAbrirOAjuste() {
        ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=liga&ini=" + INI).create().start().resume();
        Assert.assertEquals(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, proxima().getAction());
        Assert.assertNull("o app era aberto por cima do ajuste, na hora", proxima());
        Assert.assertFalse(c.get().isFinishing());
        volta(c);   // voltou sem ligar
        Assert.assertFalse(c.get().isFinishing()); Assert.assertNotNull(acha(c.get(), "Falta uma permissão"));
        toca(c.get(), "Abrir a configuração"); Assert.assertEquals(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, proxima().getAction());
        volta(c); toca(c.get(), "A chave não liga?"); Assert.assertNotNull(acha(c.get(), "Liberar a chave"));
        toca(c.get(), "Abrir os dados do app"); Assert.assertEquals(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, proxima().getAction());
        ShadowSettings.setCanDrawOverlays(true); volta(c);   // ligou: segue sozinho e volta ao app
        Assert.assertNotNull(Shadows.shadowOf(app()).getNextStartedService());
        Assert.assertNotNull("a aba ligou com a leitura desligada, sem avisar", acha(c.get(), "Falta ligar"));
        toca(c.get(), "Agora não"); Assert.assertTrue(proxima().getDataString().contains("ab=ligada")); Assert.assertTrue(c.get().isFinishing());
    }
    @Test public void aTelaRefeitaPeloAndroidNaoSePerde() {
        ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=liga&ini=" + INI).create().start().resume(); proxima();
        android.os.Bundle b = new android.os.Bundle(); c.pause().saveInstanceState(b).stop().destroy();
        ActivityController<BolhaActivity> n = abre("meusgastos://aba?acao=liga&ini=" + INI).create(b).start().resume();
        Assert.assertNull(proxima()); Assert.assertNotNull(acha(n.get(), "Falta uma permissão"));
    }
    @Test public void pedidoSozinhoMostraATelaENaoInsisteDepoisDoNao() {
        ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=garante&ini=" + INI).create().start().resume();
        Assert.assertFalse(c.get().isFinishing()); Assert.assertNull(proxima()); Assert.assertNotNull(acha(c.get(), "Abrir a configuração"));
        toca(c.get(), "Agora não"); Assert.assertTrue(c.get().isFinishing()); Assert.assertTrue(proxima().getDataString().contains("ab=sem_permissao"));
        app().getSharedPreferences("bolha", 0).edit().remove("abaAvisoEm").commit();   // mesmo depois dos 10 minutos
        ActivityController<BolhaActivity> d = abre("meusgastos://aba?acao=garante&ini=" + INI).create().start().resume();
        Assert.assertTrue(d.get().isFinishing()); Assert.assertNull(proxima());
    }
    @Test public void semPermissaoComOBotaoJaLigado() {
        BolhaService.ligado = true;
        ActivityController<BolhaActivity> c = abre("meusgastos://bolha?ini=" + INI).create().start().resume();
        Assert.assertEquals(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, proxima().getAction()); Assert.assertFalse(c.get().isFinishing());
        BolhaService.ligado = false;
    }
    @Test public void leituraDesligadaEPrintRecusado() {
        ShadowSettings.setCanDrawOverlays(true);
        ActivityController<BolhaActivity> c = abre("meusgastos://bolha?ini=" + INI).create().start().resume();
        android.app.AlertDialog dlg = (android.app.AlertDialog) ShadowDialog.getLatestDialog(); dlg.getButton(android.content.DialogInterface.BUTTON_POSITIVE).performClick(); ShadowLooper.idleMainLooper();
        Assert.assertEquals(Settings.ACTION_ACCESSIBILITY_SETTINGS, proxima().getAction());
        volta(c); Assert.assertNotNull(acha(c.get(), "A leitura ainda está desligada")); Assert.assertFalse(c.get().isFinishing());
        toca(c.get(), "Usar print da tela"); ShadowActivity.IntentForResult p = Shadows.shadowOf(c.get()).getNextStartedActivityForResult(); Assert.assertNotNull(p);
        Shadows.shadowOf(c.get()).receiveResult(p.intent, android.app.Activity.RESULT_CANCELED, null);
        Assert.assertFalse(c.get().isFinishing()); Assert.assertNotNull(acha(c.get(), "Tentar de novo"));
        toca(c.get(), "Agora não"); Assert.assertTrue(c.get().isFinishing());
    }
    static void leitura(boolean on) { Settings.Secure.putString(RuntimeEnvironment.getApplication().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, on ? "br.com.meugastos.app/.LeitorService" : ""); }
    @Test public void avisoLevaALigarALeitura() {
        ShadowSettings.setCanDrawOverlays(true); leitura(false);
        ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=leitura&aviso=1&ini=" + INI).create().start().resume();
        toca(c.get(), "Abrir a configuração"); Assert.assertEquals(Settings.ACTION_ACCESSIBILITY_SETTINGS, proxima().getAction());
        volta(c); Assert.assertNotNull(acha(c.get(), "Ligue a leitura das corridas"));   // voltou sem ligar: continua ensinando
        toca(c.get(), "Abrir a configuração"); proxima(); leitura(true); volta(c);
        Assert.assertTrue(c.get().isFinishing()); Assert.assertNull("veio da notificação: não abre o site por cima", proxima()); leitura(false);
    }
    @Test public void pedidoSozinhoContaAoSiteUmaVezQueALeituraEstaDesligada() {
        ShadowSettings.setCanDrawOverlays(true); leitura(false); BolhaService.ligado = true;
        abre("meusgastos://aba?acao=garante&le=n&ini=" + INI).create(); Assert.assertTrue(proxima().getDataString().contains("le=0"));
        abre("meusgastos://aba?acao=garante&le=n&ini=" + INI).create(); Assert.assertNull(proxima());
        leitura(true); abre("meusgastos://aba?acao=garante&le=0&ini=" + INI).create(); Assert.assertTrue(proxima().getDataString().contains("le=1"));
        leitura(false); BolhaService.ligado = false;
    }
    @Test public void notificacaoDaLeituraDesligada() {
        leitura(false); android.app.NotificationManager nm = app().getSystemService(android.app.NotificationManager.class); ShadowNotificationManager s = Shadows.shadowOf(nm);
        AvisoLeitura.apaga(app()); long t = System.currentTimeMillis();
        AvisoLeitura.confere(app(), INI, 0, true, false); Assert.assertNull("avisou antes da espera", s.getNotification(AvisoLeitura.ID));
        AvisoLeitura.desdeParaTeste(t - 30000);
        AvisoLeitura.confere(app(), INI, 0, true, false); Assert.assertNotNull(s.getNotification(AvisoLeitura.ID));
        AvisoLeitura.confere(app(), INI, 1, true, false); Assert.assertNull("a pausa tira o aviso", s.getNotification(AvisoLeitura.ID));
    }
    @Test public void listaMostraOQueFaltaELevaAoLugarCerto() {
        leitura(false); Shadows.shadowOf(app()).denyPermissions(Manifest.permission.POST_NOTIFICATIONS, Manifest.permission.ACCESS_FINE_LOCATION);
        ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=permissoes&ini=0").create().start().resume(); BolhaActivity a = c.get();
        Assert.assertNotNull(acha(a, "Falta ligar"));
        List<TextView> l = new ArrayList<>(); junta(a.getWindow().getDecorView(), l); TextView leit = null, aba = null;
        for (TextView v : l) { if ("Ligar Leitura das corridas".contentEquals(String.valueOf(v.getContentDescription()))) leit = v; if ("Ligar Aba lateral".contentEquals(String.valueOf(v.getContentDescription()))) aba = v; }
        aba.performClick(); Assert.assertEquals(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, proxima().getAction());
        ShadowSettings.setCanDrawOverlays(true); volta(c); Assert.assertNotNull("a lista não atualizou na volta", acha(a, "✓ Já ligado: aba lateral"));
        l.clear(); junta(a.getWindow().getDecorView(), l); for (TextView v : l) if ("Ligar Leitura das corridas".contentEquals(String.valueOf(v.getContentDescription()))) leit = v;
        leit.performClick(); Assert.assertNotNull(acha(a, "1. Toque em")); toca(a, "Abrir a configuração"); Assert.assertEquals(Settings.ACTION_ACCESSIBILITY_SETTINGS, proxima().getAction());
        leitura(true); volta(c); Assert.assertNotNull(acha(a, "Falta ligar")); toca(a, "Agora não"); Assert.assertTrue(a.isFinishing()); Assert.assertNull(proxima()); leitura(false);
    }
    @Test public void horariosEsperamARespostaDosAvisos() {
        Shadows.shadowOf(app()).denyPermissions(Manifest.permission.POST_NOTIFICATIONS);
        ActivityController<BolhaActivity> c = abre("meusgastos://agenda?faixas=1,2|07:00|0").create().start().resume();
        Assert.assertFalse("fechava com a pergunta na tela", c.get().isFinishing());
        c.get().onRequestPermissionsResult(1, new String[]{Manifest.permission.POST_NOTIFICATIONS}, new int[]{-1}); Assert.assertTrue(c.get().isFinishing());
    }
    @Test @Config(sdk = 34, qualifiers = "w320dp-h640dp-xhdpi", fontScale = 1.3f) @GraphicsMode(GraphicsMode.Mode.NATIVE) public void leituraCabeNaTelaPequena() throws Exception {
        leitura(false); ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=leitura&aviso=1&ini=" + INI).create().start().resume(); View v = c.get().findViewById(android.R.id.content);
        v.measure(View.MeasureSpec.makeMeasureSpec(640, 1 << 30), View.MeasureSpec.makeMeasureSpec(1280, 1 << 30)); v.layout(0, 0, 640, 1280);
        android.graphics.Bitmap bm = android.graphics.Bitmap.createBitmap(640, 1280, android.graphics.Bitmap.Config.ARGB_8888); v.draw(new android.graphics.Canvas(bm)); new java.io.File("build/fotos").mkdirs();
        try (java.io.FileOutputStream o = new java.io.FileOutputStream("build/fotos/leitura.png")) { bm.compress(android.graphics.Bitmap.CompressFormat.PNG, 90, o); }
        Assert.assertTrue(acha(c.get(), "Agora não").getHeight() >= 88);
    }
    @Test @Config(sdk = 34, qualifiers = "w360dp-h760dp-xhdpi") @GraphicsMode(GraphicsMode.Mode.NATIVE) public void fotoDaLista() throws Exception {
        leitura(false); ShadowSettings.setCanDrawOverlays(true); Shadows.shadowOf(app()).denyPermissions(Manifest.permission.ACCESS_FINE_LOCATION); ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=permissoes&ini=0").create().start().resume(); View v = c.get().findViewById(android.R.id.content);
        v.measure(View.MeasureSpec.makeMeasureSpec(720, 1 << 30), View.MeasureSpec.makeMeasureSpec(1520, 1 << 30)); v.layout(0, 0, 720, 1520);
        android.graphics.Bitmap bm = android.graphics.Bitmap.createBitmap(720, 1520, android.graphics.Bitmap.Config.ARGB_8888); v.draw(new android.graphics.Canvas(bm)); new java.io.File("build/fotos").mkdirs();
        try (java.io.FileOutputStream o = new java.io.FileOutputStream("build/fotos/lista.png")) { bm.compress(android.graphics.Bitmap.CompressFormat.PNG, 90, o); }
    }
    @Test @Config(sdk = 34, qualifiers = "w320dp-h640dp-xhdpi", fontScale = 1.3f) @GraphicsMode(GraphicsMode.Mode.NATIVE) public void cabeNaTelaPequena() throws Exception {
        ActivityController<BolhaActivity> c = abre("meusgastos://aba?acao=garante&ini=" + INI).create().start().resume(); View v = c.get().findViewById(android.R.id.content);
        v.measure(View.MeasureSpec.makeMeasureSpec(640, 1 << 30), View.MeasureSpec.makeMeasureSpec(1280, 1 << 30)); v.layout(0, 0, 640, 1280);
        android.graphics.Bitmap bm = android.graphics.Bitmap.createBitmap(640, 1280, android.graphics.Bitmap.Config.ARGB_8888); v.draw(new android.graphics.Canvas(bm)); new java.io.File("build/fotos").mkdirs();
        try (java.io.FileOutputStream o = new java.io.FileOutputStream("build/fotos/permissao.png")) { bm.compress(android.graphics.Bitmap.CompressFormat.PNG, 90, o); }
        Assert.assertTrue(acha(c.get(), "Abrir a configuração").getHeight() >= 88); Assert.assertTrue(acha(c.get(), "Agora não").getHeight() >= 88);
    }
    /** O começo do serviço sem nenhuma permissão extra: sobe com o aviso fixo e não cai. */
    @Test public void servicoSobeSemPermissoes() {
        Shadows.shadowOf(app()).denyPermissions(Manifest.permission.POST_NOTIFICATIONS, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION);
        BolhaService s = Robolectric.buildService(BolhaService.class, new Intent(app(), BolhaService.class).putExtra("ini", INI)).create().startCommand(0, 1).get(); ShadowLooper.idleMainLooper();
        Assert.assertNotNull(Shadows.shadowOf(s).getLastForegroundNotification()); Assert.assertFalse(Shadows.shadowOf(s).isStoppedBySelf());
    }
}
