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
    static volatile String ultimoApp = "", ultimoLido = "", ultimoPacote = "", janelasVistas = "";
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
                @Override public void onFailure(int erro) { try { pronto.accept(null); } catch (Exception ignorado) { } }
            });
        } catch (Exception ignorado) { }
    }
    private final Handler h = new Handler(Looper.getMainLooper());
    private long ultimaLeitura = 0; private boolean marcada = false;
    private final Runnable le = () -> { marcada = false; leAgora(); };
    /** Com o cartão na tela, lê de novo a cada 2 s (a corrida parada não manda evento): o cartão fica enquanto ela toca e some quando ela sai. */
    private final Runnable vigia = () -> { if (BolhaService.temCartao() && BolhaService.querTexto() && !marcada) { marcada = true; h.post(le); } };
    private final java.util.Map<String, Long> enviadoEm = new java.util.HashMap<>();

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
        try { AccessibilityNodeInfo src = e.getSource(); if (src != null) { fontes.put(appDoPacote(e.getPackageName()), src); } } catch (Exception ignorado) { }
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
    /** Lê cada janela do Uber, do 99 e do inDrive separada (em tela dividida, cada app tem a sua oferta). */
    private final java.util.Map<String, String> ultimoPorApp = new java.util.HashMap<>();
    private final java.util.Map<String, AccessibilityNodeInfo> fontes = new java.util.HashMap<>();
    private int tentativas = 0;
    private void leAgora() {
        ultimaLeitura = System.currentTimeMillis();
        int altura = getResources().getDisplayMetrics().heightPixels;
        java.util.LinkedHashMap<String, StringBuilder[]> porApp = new java.util.LinkedHashMap<>();
        boolean semRaiz = false;
        java.util.List<android.graphics.Rect> areas = new java.util.ArrayList<>(); java.util.List<String> appsDasAreas = new java.util.ArrayList<>();
        try {
            List<AccessibilityWindowInfo> janelas = getWindows();
            StringBuilder jv = new StringBuilder();
            for (AccessibilityWindowInfo w : janelas) {
                AccessibilityNodeInfo raiz = w.getRoot();
                jv.append(w.getType()).append(":").append(raiz == null ? "sem-raiz" : raiz.getPackageName()).append(" ");
                // as janelas de app (menos Waze, launcher e o nosso): áreas da foto para ler por imagem
                if (w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION) {
                    String pk = raiz == null ? "" : String.valueOf(raiz.getPackageName());
                    if (raiz == null || appDoPacote(pk) != null) { android.graphics.Rect r = new android.graphics.Rect(); w.getBoundsInScreen(r); if (r.width() > 200 && r.height() > 200) { areas.add(r); appsDasAreas.add(appDoPacote(pk)); } }
                }
                if (raiz == null) { if (w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION) semRaiz = true; continue; }
                String a = appDoPacote(raiz.getPackageName());
                if (a == null) continue;
                StringBuilder[] sb = porApp.get(a); if (sb == null) { sb = new StringBuilder[]{new StringBuilder(), new StringBuilder()}; porApp.put(a, sb); }
                junta(raiz, sb[0], sb[1], altura, 0);
            }
            janelasVistas = jv.toString();
            // a janela do app de corrida veio sem conteúdo: sobe do pedaço que mudou (o evento) até o topo dela
            for (java.util.Map.Entry<String, AccessibilityNodeInfo> f : fontes.entrySet()) {
                if (f.getKey() == null || porApp.containsKey(f.getKey())) continue;
                AccessibilityNodeInfo n = f.getValue(), p = n; int sobe = 0;
                try { while (p != null && sobe < 60) { AccessibilityNodeInfo q = p.getParent(); if (q == null) break; p = q; sobe++; } } catch (Exception ignorado) { }
                if (p != null) { StringBuilder[] sb = {new StringBuilder(), new StringBuilder()}; junta(p, sb[0], sb[1], altura, 0); if (sb[0].length() > 0) porApp.put(f.getKey(), sb); }
            }
            fontes.clear();
            if (porApp.isEmpty()) {   // aparelhos que não dão a lista de janelas
                AccessibilityNodeInfo raiz = getRootInActiveWindow();
                String a = raiz == null ? null : appDoPacote(raiz.getPackageName());
                if (a != null) { StringBuilder[] sb = {new StringBuilder(), new StringBuilder()}; junta(raiz, sb[0], sb[1], altura, 0); porApp.put(a, sb); }
            }
        } catch (Exception ignorado) { }
        if (!doEvento.isEmpty()) {   // o texto que veio no próprio evento: entra se a janela não deu o preço
            String a = appDoPacote(pacoteDoEvento);
            if (a != null) { StringBuilder[] sb = porApp.get(a); if (sb == null) { sb = new StringBuilder[]{new StringBuilder(), new StringBuilder()}; porApp.put(a, sb); } if (sb[0].indexOf("R$") < 0) sb[0].append(doEvento); }
            doEvento = "";
        }
        // leitura por imagem (como os outros apps): foto da tela pela acessibilidade, sem transmitir, e leitura do texto de cada janela
        if (!areas.isEmpty()) BolhaService.lePorImagem(areas, appsDasAreas);
        // janela ainda sem conteúdo (a oferta acabou de abrir): tenta de novo em 0,15 s, até 3 vezes
        if (semRaiz && tentativas < 3) { tentativas++; h.postDelayed(le, 150); } else tentativas = 0;
        h.removeCallbacks(vigia); if (BolhaService.temCartao()) h.postDelayed(vigia, 2000);
        for (java.util.Map.Entry<String, StringBuilder[]> e : porApp.entrySet()) {
            String app = e.getKey(), texto = e.getValue()[0].toString();
            leituras++; ultimaLeituraEm = System.currentTimeMillis(); ultimoApp = app;
            if (texto.contains("R$") || ultimoLido.isEmpty()) ultimoLido = texto;
            // o mesmo texto não é mandado de novo, a não ser a corrida que continua tocando (a cada 2 s), para o cartão ficar
            long agora = System.currentTimeMillis();
            if (texto.equals(ultimoPorApp.get(app)) && !(texto.contains("R$") && agora - enviadoEm.getOrDefault(app, 0L) >= 1800)) continue;
            ultimoPorApp.put(app, texto); enviadoEm.put(app, agora);
            BolhaService.textoDaTela(texto, e.getValue()[1].toString(), app);
        }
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
