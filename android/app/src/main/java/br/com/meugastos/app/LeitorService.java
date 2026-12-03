package br.com.meugastos.app;

import android.accessibilityservice.AccessibilityService;
import android.graphics.Rect;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import java.util.List;

/**
 * Leitura automática das ofertas, sem transmitir a tela (como GigU e Rydex).
 * A pessoa liga uma vez em Ajustes > Acessibilidade > Meus Gastos. Daí em diante,
 * durante a jornada, o texto que o Uber, o 99 e o inDrive mostram chega aqui
 * e vai para a bolinha (BolhaService), que calcula e mostra o cartão.
 * Só lê esses três apps; não guarda nada fora do celular.
 */
public class LeitorService extends AccessibilityService {
    static volatile boolean ativo = false;
    // diagnóstico, mostrado na aba do lado: o que chegou e quando
    static volatile int eventos = 0, leituras = 0; static volatile long ultimoEventoEm = 0, ultimaLeituraEm = 0;
    static volatile String ultimoApp = "", ultimoLido = "", ultimoPacote = "";
    private static LeitorService eu;
    /** A foto da tela da oferta (Android 11+), sem transmitir a tela: para a aba Print da gaveta. */
    static void foto(java.util.function.Consumer<android.graphics.Bitmap> pronto) {
        LeitorService s = eu;
        if (s == null || android.os.Build.VERSION.SDK_INT < 30) return;
        try {
            s.takeScreenshot(android.view.Display.DEFAULT_DISPLAY, s.getMainExecutor(), new TakeScreenshotCallback() {
                @Override public void onSuccess(ScreenshotResult r) {
                    try {
                        android.graphics.Bitmap hw = android.graphics.Bitmap.wrapHardwareBuffer(r.getHardwareBuffer(), r.getColorSpace());
                        if (hw != null) { android.graphics.Bitmap b = hw.copy(android.graphics.Bitmap.Config.ARGB_8888, false); hw.recycle(); pronto.accept(b); }
                        r.getHardwareBuffer().close();
                    } catch (Exception ignorado) { }
                }
                @Override public void onFailure(int erro) { }
            });
        } catch (Exception ignorado) { }
    }
    private final Handler h = new Handler(Looper.getMainLooper());
    private long ultimaLeitura = 0; private boolean marcada = false;
    private String ultimoTexto = "";
    private final Runnable le = () -> { marcada = false; leAgora(); };

    @Override protected void onServiceConnected() { ativo = true; eu = this; }
    @Override public void onInterrupt() { }
    @Override public boolean onUnbind(android.content.Intent i) { ativo = false; eu = null; return super.onUnbind(i); }
    @Override public void onDestroy() { ativo = false; eu = null; super.onDestroy(); }

    static String appDoPacote(CharSequence p) {
        String s = p == null ? "" : p.toString();
        if (s.startsWith("com.app99") || s.startsWith("com.taxis99") || (s.contains("99") && s.contains("driver"))) return "99";
        if (s.startsWith("sinet.startup")) return "inDrive";
        if (s.startsWith("com.ubercab")) return "Uber";
        return null;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null) return;
        if (e.getPackageName() != null && !e.getPackageName().toString().equals(getPackageName())) ultimoPacote = e.getPackageName().toString();
        if (appDoPacote(e.getPackageName()) == null) return;
        eventos++; ultimoEventoEm = System.currentTimeMillis();
        try { if (e.getText() != null && !e.getText().isEmpty()) { StringBuilder b = new StringBuilder(); for (CharSequence c : e.getText()) if (c != null) b.append(c).append('\n'); if (b.length() > 20) { doEvento = b.toString(); pacoteDoEvento = e.getPackageName(); } } } catch (Exception ignorado) { }
        if (!BolhaService.querTexto()) return;   // sem jornada rodando, não lê nada
        // a oferta nova é lida na hora (80 ms, o tempo da tela terminar de desenhar);
        // mudanças seguidas (o contador da oferta) viram uma leitura a cada 0,25 s
        if (marcada) return;
        marcada = true;
        long passou = System.currentTimeMillis() - ultimaLeitura;
        h.postDelayed(le, passou > 250 ? 80 : 250 - passou);
    }

    private String doEvento = ""; private CharSequence pacoteDoEvento = null;
    private void leAgora() {
        ultimaLeitura = System.currentTimeMillis();
        StringBuilder tudo = new StringBuilder(), topo = new StringBuilder();
        String app = null;
        int altura = getResources().getDisplayMetrics().heightPixels;
        try {
            List<AccessibilityWindowInfo> janelas = getWindows();
            for (AccessibilityWindowInfo w : janelas) {
                AccessibilityNodeInfo raiz = w.getRoot();
                if (raiz == null) continue;
                String a = appDoPacote(raiz.getPackageName());
                if (a == null) continue;
                if (app == null) app = a;
                junta(raiz, tudo, topo, altura, 0);
            }
            if (app == null) {   // aparelhos que não dão a lista de janelas
                AccessibilityNodeInfo raiz = getRootInActiveWindow();
                if (raiz != null && (app = appDoPacote(raiz.getPackageName())) != null) junta(raiz, tudo, topo, altura, 0);
            }
        } catch (Exception ignorado) { }
        if (app == null && !doEvento.isEmpty()) { app = appDoPacote(pacoteDoEvento); tudo.append(doEvento); }
        else if (!doEvento.isEmpty() && tudo.indexOf("R$") < 0) tudo.append(doEvento);   // a janela não deu o texto: usa o do evento
        doEvento = "";
        if (app == null) return;
        String texto = tudo.toString();
        leituras++; ultimaLeituraEm = System.currentTimeMillis(); ultimoApp = app; ultimoLido = texto;
        if (texto.equals(ultimoTexto)) return;
        ultimoTexto = texto;
        BolhaService.textoDaTela(texto, topo.toString(), app);
    }

    /** Texto de cada pedaço da tela, um por linha, na ordem em que aparece. */
    private void junta(AccessibilityNodeInfo n, StringBuilder tudo, StringBuilder topo, int altura, int fundo) {
        if (n == null || fundo > 60) return;
        CharSequence t = n.getText();
        if (t == null || t.length() == 0) t = n.getContentDescription();
        if (t != null && t.length() > 0 && t.length() < 300) {
            String s = t.toString().trim();
            if (!s.isEmpty()) {
                tudo.append(s).append('\n');
                Rect r = new Rect(); n.getBoundsInScreen(r);
                if (r.top < altura * 0.4) topo.append(s).append('\n');
            }
        }
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo f = null;
            try { f = n.getChild(i); } catch (Exception ignorado) { }
            if (f != null) junta(f, tudo, topo, altura, fundo + 1);
        }
    }
}
