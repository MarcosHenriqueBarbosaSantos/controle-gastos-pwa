package br.com.meugastos.app;
import android.content.*; import android.graphics.*; import android.view.*; import android.widget.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import java.io.*; import java.lang.reflect.*; import java.util.*;
/** O painel da aba lateral num celular de mentira: toca nos botões e guarda as fotos em android/app/build/fotos. Rodar: gradle -p android :app:testDebugUnitTest */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34) @GraphicsMode(GraphicsMode.Mode.NATIVE) @LooperMode(LooperMode.Mode.PAUSED)
public class PainelTest {
    static final File FORA = new File("build/fotos");
    BolhaService b; SharedPreferences p;
    Object campo(String n) throws Exception { Field f = BolhaService.class.getDeclaredField(n); f.setAccessible(true); return f.get(b); }
    void poe(String n, Object v) throws Exception { Field f = BolhaService.class.getDeclaredField(n); f.setAccessible(true); f.set(b, v); }
    void chama(String n) throws Exception { Method m = BolhaService.class.getDeclaredMethod(n); m.setAccessible(true); m.invoke(b); ShadowLooper.idleMainLooper(400, java.util.concurrent.TimeUnit.MILLISECONDS); }
    void foto(String nome, boolean tudo) throws Exception {
        View sv = (View) campo("menu"), raiz = (View) campo("menuRaiz"); int W = b.getResources().getDisplayMetrics().widthPixels, H = b.getResources().getDisplayMetrics().heightPixels;
        View v = tudo ? ((ViewGroup) sv).getChildAt(0) : raiz; if (!tudo) { v.measure(View.MeasureSpec.makeMeasureSpec(W, 1 << 30), View.MeasureSpec.makeMeasureSpec(H, 1 << 30)); v.layout(0, 0, W, H); }
        FORA.mkdirs(); Bitmap bm = Bitmap.createBitmap(Math.max(1, v.getWidth()), Math.max(1, v.getHeight()), Bitmap.Config.ARGB_8888); Canvas c = new Canvas(bm); c.drawColor(Color.parseColor(tudo ? "#0a1424" : "#e8e8e8")); v.draw(c);
        try (FileOutputStream o = new FileOutputStream(new File(FORA, nome + ".png"))) { bm.compress(Bitmap.CompressFormat.PNG, 90, o); }
        System.out.println(nome + " " + v.getWidth() + "x" + v.getHeight());
    }
    List<TextView> textos(View v, List<TextView> l) { if (v instanceof TextView) l.add((TextView) v); else if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) textos(((ViewGroup) v).getChildAt(i), l); return l; }
    TextView acha(String t) throws Exception { for (TextView v : textos((View) campo("menu"), new ArrayList<>())) if (v.getText().toString().startsWith(t)) return v; return null; }
    static View botao(View w) { while (w != null && !w.hasOnClickListeners()) w = w.getParent() instanceof View ? (View) w.getParent() : null; return w; }
    void toca(String t) throws Exception { for (TextView v : textos((View) campo("menu"), new ArrayList<>())) if (v.getText().toString().startsWith(t) && botao(v) != null) { botao(v).performClick(); ShadowLooper.idleMainLooper(400, java.util.concurrent.TimeUnit.MILLISECONDS); return; } Assert.fail("sem botão " + t); }
    void confere(String onde) throws Exception { float d = b.getResources().getDisplayMetrics().density; for (TextView v : textos((View) campo("menu"), new ArrayList<>())) { float sp = v.getTextSize() / b.getResources().getDisplayMetrics().scaledDensity; if (sp < 13.9) Assert.fail(onde + " LETRA " + sp + " " + v.getText()); if (v.hasOnClickListeners() && v.getHeight() > 0 && v.getHeight() < 43 * d) Assert.fail(onde + " BAIXO " + Math.round(v.getHeight() / d) + "dp " + v.getText()); View w = v; while (w != null && !w.hasOnClickListeners()) w = w.getParent() instanceof View ? (View) w.getParent() : null; if (w != null && w.getHeight() > 0 && w.getHeight() < 43 * d) Assert.fail(onde + " BAIXO " + v.getText()); if (v.getLayout() != null) for (int i = 0; i < v.getLineCount(); i++) if (v.getLayout().getEllipsisCount(i) > 0) Assert.fail(onde + " CORTADO " + v.getText()); if (v.getLayout() != null && v.getMaxLines() == 1 && v.getLineCount() > 1) Assert.fail(onde + " NAO COUBE " + v.getText()); } }
    void prepara(boolean anda, boolean pausada) throws Exception {
        ShadowSettings.setCanDrawOverlays(true); long agora = System.currentTimeMillis();
        Context c = RuntimeEnvironment.getApplication(); p = c.getSharedPreferences("bolha", 0);
        org.json.JSONArray a = new org.json.JSONArray(); String[][] q = {{"uber", "22.4", "9.4", "22", "otima"}, {"99", "11.2", "8.1", "24", "ruim"}, {"uber", "18.9", "9.2", "25", "mediana"}};
        for (int i = 0; i < q.length; i++) { org.json.JSONObject o = new org.json.JSONObject(); o.put("t", agora - (i * 40L + 9) * 60000).put("app", q[i][0]).put("valor", Double.parseDouble(q[i][1])).put("km", Double.parseDouble(q[i][2])).put("min", Double.parseDouble(q[i][3])).put("g", q[i][4]).put("emb", "Rua Vergueiro, 1200 - Liberdade").put("dest", "Avenida Paulista, 900 - Bela Vista").put("bm", 4).put("bk", 1.2).put("vm", 18).put("vk", 8.2).put("ac", i == 0 && anda || i == 2).put("fim", i == 2 ? agora - 60000 : 0); a.put(o); }
        p.edit().putString("ofertas", a.toString()).putFloat("Uber", 142.5f).putFloat("99", 38.2f).putString("ck", "0.62").putString("cb", "Álcool|4.09|8.4").putString("avisoColeta", "1").commit();
        long ini = agora - 3 * 3600000L - 12 * 60000L;
        Intent i = new Intent(c, BolhaService.class).putExtra("ini", ini).putExtra("pausado", 0L).putExtra("pausaIni", pausada ? agora - 300000L : 0L);
        b = Robolectric.buildService(BolhaService.class, i).create().startCommand(0, 1).get(); ShadowLooper.idleMainLooper(300, java.util.concurrent.TimeUnit.MILLISECONDS);
        poe("perguntouColeta", true); p.edit().putLong("kmIni", (Long) campo("ini")).putFloat("kmJor", 61.4f).putFloat("Uber", 142.5f).putFloat("99", 38.2f).commit(); chama("carregaSalvos"); System.out.println("salvos " + campo("salvos") + " ini " + campo("ini"));
    }
    @Test @Config(qualifiers = "w360dp-h780dp-xhdpi") public void jornada() throws Exception {
        prepara(true, false); chama("abreMenu"); foto("aba1", false); confere("jornada");
        toca("Cancelar"); foto("aba2", false); Assert.assertNull(acha("Cancelar")); toca("Desfazer"); Assert.assertNotNull(acha("Cancelar"));
        toca("Finalizar"); Assert.assertNull(acha("Finalizar")); toca("Desfazer"); Assert.assertNotNull(acha("Finalizar"));
        toca("Jornada"); foto("aba3", false); confere("detalhes"); Assert.assertNotNull(acha("Sobrou")); Assert.assertNull("sem captura de tela o botão não faria nada", acha("Ler ganhos"));
        toca("Zerar ganhos"); Assert.assertTrue(((Map<?, ?>) campo("salvos")).isEmpty()); toca("Desfazer"); Assert.assertEquals(2, ((Map<?, ?>) campo("salvos")).size());
        toca("‹ Voltar"); toca("Corridas de hoje"); foto("aba4", false); confere("corridas"); toca("Detalhes"); foto("aba5", true); confere("corrida aberta");
        toca("Não aceitei"); Assert.assertNotNull(acha("Aceitas 1")); toca("Desfazer"); Assert.assertNotNull(acha("Aceitas 2"));
        toca("Outras"); foto("aba8", false); toca("Aceitei"); Assert.assertNotNull(acha("Outras 0")); toca("Desfazer"); Assert.assertNotNull(acha("Outras 1"));
        toca("‹ Voltar"); toca("Mais opções"); foto("aba9", true); confere("mais"); toca("Leitura das corridas"); 
    }
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi") public void semCorrida() throws Exception {
        prepara(false, false); chama("abreMenu"); foto("aba10", false); confere("sem corrida"); ScrollView sv = (ScrollView) campo("menu"); Assert.assertTrue("o começo tem de caber sem rolar", sv.getChildAt(0).getHeight() <= sv.getHeight());
        poe("ini", 0L); chama("reabrePainel"); foto("aba11", false); Assert.assertNotNull(acha("Iniciar jornada")); toca("Detalhes da jornada"); confere("sem jornada");
    }
    @Test @Config(qualifiers = "w320dp-h640dp-xhdpi", fontScale = 1.3f) public void pequena() throws Exception { prepara(true, false); chama("abreMenu"); foto("aba6", false); confere("pequena"); toca("Jornada"); confere("pequena detalhes"); foto("aba7", true); toca("‹ Voltar"); toca("Corridas"); toca("Detalhes"); confere("pequena corridas"); foto("aba12", true); toca("‹ Voltar"); toca("Mais opções"); confere("pequena mais"); foto("aba13", true); }
    /** A meta do dia na aba: quanto falta, meta batida, e nada se for de outra jornada. */
    @Test @Config(qualifiers = "w320dp-h640dp-xhdpi", fontScale = 1.3f) public void metaDoDia() throws Exception {
        prepara(false, false); long ini = (Long) campo("ini");
        p.edit().putString("mt", ini + "|300.70").commit(); chama("abreMenu"); foto("aba14", false); Assert.assertNotNull(acha("Faltam R$\u00a0120,00 para a meta")); confere("meta");
        toca("Detalhes da jornada"); Assert.assertNotNull(acha("Faltam R$\u00a0120,00")); toca("‹ Voltar");
        p.edit().putString("mt", ini + "|100").commit(); chama("reabrePainel"); Assert.assertNotNull(acha("Meta de hoje batida"));
        p.edit().putString("mt", (ini - 1) + "|300").commit(); chama("reabrePainel"); Assert.assertNull(acha("Faltam R$")); Assert.assertNull(acha("Meta de hoje"));
    }
    /** O cartão da corrida volta sempre para onde a pessoa deixou: o lado e a altura, também depois de outra corrida. */
    @Test @Config(qualifiers = "w360dp-h780dp-xhdpi") public void cartaoFicaOndeDeixou() throws Exception {
        prepara(true, false); Method ver = BolhaService.class.getDeclaredMethod("mostraCartao", Oferta.class); ver.setAccessible(true);
        for (int vez = 0; vez < 2; vez++) {
            ver.invoke(b, exemplo()); View c = (View) campo("cartao"); WindowManager.LayoutParams lp = (WindowManager.LayoutParams) c.getLayoutParams();
            if (vez == 0) {
                long t = android.os.SystemClock.uptimeMillis(); int y0 = lp.y;
                c.dispatchTouchEvent(MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, 100, 100, 0)); c.dispatchTouchEvent(MotionEvent.obtain(t, t + 50, MotionEvent.ACTION_MOVE, 100, 400, 0)); c.dispatchTouchEvent(MotionEvent.obtain(t, t + 90, MotionEvent.ACTION_UP, 100, 400, 0));
                Assert.assertEquals("o arrasto não moveu o cartão", y0 + 300, ((WindowManager.LayoutParams) c.getLayoutParams()).y); Assert.assertEquals(y0 + 300, p.getInt("cartaoY", -1));
            } else Assert.assertEquals("a corrida seguinte apareceu em outra altura", p.getInt("cartaoY", -1), lp.y);
        }
    }
    Oferta exemplo() throws Exception { double[] f = {1.5, 2.0}, h = {25, 40}, m = {0.5, 0.8}; return Oferta.le("UberX\nR$ 22,40\n4 min (1,2 km)\nRua A, 10\n18 min (8,2 km)\nRua B, 20\nAceitar", "Uber", f, h, m); }
}
