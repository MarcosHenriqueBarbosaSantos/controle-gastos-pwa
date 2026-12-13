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
 * Leitura automática das ofertas, sem transmitir a tela.
 * A pessoa liga uma vez em Ajustes > Acessibilidade > Meus Gastos. Daí em diante,
 * durante a jornada, o texto que o Uber, o 99 e o inDrive mostram chega aqui
 * e vai para a bolinha (BolhaService), que calcula e mostra o cartão.
 * Só lê esses três apps. O texto lido fica no celular; só sai se a pessoa ligar "Ajudar a leitura" (Coleta, com aviso e "sim").
 */
public class LeitorService extends AccessibilityService {
    static volatile boolean ativo = false;
    // diagnóstico, mostrado na aba do lado: o que chegou e quando
    static volatile int eventos = 0, leituras = 0; static volatile long ultimoEventoEm = 0, ultimaLeituraEm = 0;
    static volatile String ultimoApp = "", ultimoLido = "", ultimoPacote = "", janelasVistas = "";
    private static LeitorService eu;
    /** A foto da tela da oferta (Android 11+), sem transmitir a tela: para a aba Print da gaveta. */
    static boolean foto(java.util.function.Consumer<android.graphics.Bitmap> pronto) {   // true = pediu a foto (o pronto vai ser chamado); false = não deu para pedir
        LeitorService s = eu;
        if (s == null || android.os.Build.VERSION.SDK_INT < 30) return false;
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
            return true;
        } catch (Exception ignorado) { return false; }
    }

    /** A janela do app (Uber, 99 ou inDrive) na tela: {esq, topo, dir, baixo}. A maior, se houver duas. null se não achou ou deu erro. */
    private static int[] janelaDoApp(String app) {
        LeitorService s = eu;
        if (s == null || app == null) return null;
        try {
            int[] melhor = null; long area = 0;
            for (AccessibilityWindowInfo w : s.getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo r = w.getRoot();
                if (r == null || !app.equals(appDoPacote(r.getPackageName()))) continue;
                Rect b = new Rect(); w.getBoundsInScreen(b);
                long a = (long) Math.max(0, b.width()) * Math.max(0, b.height());
                if (a > area) { area = a; melhor = new int[]{b.left, b.top, b.right, b.bottom}; }
            }
            return melhor;
        } catch (Throwable t) { Registro.erro(s, "LeitorService.janelaDoApp", t); return null; }
    }
    private static int barraDeStatus(LeitorService s) {
        try { int id = s.getResources().getIdentifier("status_bar_height", "dimen", "android"); return id > 0 ? s.getResources().getDimensionPixelSize(id) : 0; }
        catch (Throwable t) { return 0; }
    }

    /**
     * A foto da oferta para guardar: só a janela do app (sem a barra de status e sem o app do lado na tela dividida).
     * pronto(foto, larguraDaTela): larguraDaTela é a da foto inteira (a escala de guardar usa ela, para o recorte nunca pesar mais que a tela inteira).
     * Qualquer erro no recorte devolve a foto inteira; nunca se perde a foto. Falha da própria foto: pronto(null, 0).
     * true = pediu a foto (o pronto vai ser chamado); false = não deu para pedir.
     */
    static boolean fotoDoApp(String app, java.util.function.BiConsumer<android.graphics.Bitmap, Integer> pronto) {
        final LeitorService s = eu;
        if (s == null) return false;
        int[] j = null; int barra = 0;
        try { j = janelaDoApp(app); barra = barraDeStatus(s); } catch (Throwable t) { Registro.erro(s, "LeitorService.fotoDoApp.janela", t); }
        final int[] janela = j; final int barraTopo = barra;
        return foto(inteira -> {
            if (inteira == null) { try { pronto.accept(null, 0); } catch (Throwable t) { Registro.erro(s, "LeitorService.fotoDoApp.pronto", t); } return; }
            android.graphics.Bitmap saida = inteira; int larg = inteira.getWidth();
            try {
                int[] r = FotoRecorte.recorte(larg, inteira.getHeight(), janela, barraTopo, 0);
                if (r != null) {
                    android.graphics.Bitmap c = android.graphics.Bitmap.createBitmap(inteira, r[0], r[1], r[2] - r[0], r[3] - r[1]);
                    if (c != inteira) { inteira.recycle(); saida = c; }
                }
            } catch (Throwable t) { Registro.erro(s, "LeitorService.fotoDoApp.recorte", t); saida = inteira; }   // erro: segue com a tela inteira
            try { pronto.accept(saida, larg); } catch (Throwable t) { Registro.erro(s, "LeitorService.fotoDoApp.pronto", t); }
        });
    }
    private final Handler h = new Handler(Looper.getMainLooper());
    private long ultimaLeitura = 0, ultimaFotoEm = 0; private int janelasDeAppAntes = 0; private boolean marcada = false;
    private final Runnable le = () -> { marcada = false; leAgora(); };
    /** Com o cartão na tela, lê de novo a cada 2 s (a corrida parada não manda evento): o cartão fica enquanto ela toca e some quando ela sai. */
    private final Runnable vigia = () -> { if (BolhaService.temCartao() && BolhaService.querTexto() && !marcada) { marcada = true; h.post(le); } };
    private final java.util.Map<String, Long> enviadoEm = new java.util.HashMap<>();

    @Override protected void onServiceConnected() { ativo = true; eu = this; }
    @Override public void onInterrupt() { }
    @Override public boolean onUnbind(android.content.Intent i) { ativo = false; eu = null; return super.onUnbind(i); }
    @Override public void onDestroy() { ativo = false; eu = null; super.onDestroy(); }

    /**
     * Tem janela do Uber, do 99 ou do inDrive na tela agora? Última conferência do aviso de jornada esquecida (AvisoJornada.confere).
     * Sem leitor ou se algo falhar, responde true: na dúvida, não avisa.
     */
    static boolean appDeCorridaVisivel() {
        LeitorService s = eu;
        if (s == null) return true;
        try {
            List<AccessibilityWindowInfo> janelas = s.getWindows();
            if (janelas == null || janelas.isEmpty()) {   // aparelhos que não dão a lista de janelas
                AccessibilityNodeInfo r = s.getRootInActiveWindow();
                return r != null && appDoPacote(r.getPackageName()) != null;
            }
            for (AccessibilityWindowInfo w : janelas) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo r = w.getRoot();
                if (r != null && appDoPacote(r.getPackageName()) != null) return true;
            }
            return false;
        } catch (Throwable t) { return true; }
    }

    /**
     * O app (Uber, 99 ou inDrive) é a janela ativa, na frente, agora? Usado pelo convite "Iniciar a jornada?" (AvisoIniciar).
     * Sem leitor, sem janela ativa ou erro: false (na dúvida, não convida).
     */
    static boolean appEmPrimeiroPlano(String app) {
        LeitorService s = eu;
        if (s == null || app == null) return false;
        try {
            AccessibilityNodeInfo r = s.getRootInActiveWindow();
            return r != null && app.equals(appDoPacote(r.getPackageName()));
        } catch (Throwable t) { return false; }
    }

    static String appDoPacote(CharSequence p) { return Navegacao.appDoPacote(p == null ? null : p.toString()); }

    /* ---------- o chat com o passageiro: a bolinha mostra as mensagens prontas e escreve no campo (não envia) ---------- */
    /** O campo de digitar do chat aberto (Uber ou 99) e de qual app; null quando não há chat na tela. */
    private static volatile AccessibilityNodeInfo campoDoChat = null;
    static volatile String appDoChat = "";
    private static final java.util.regex.Pattern CHAT_NO_CAMPO = java.util.regex.Pattern.compile("chat|messag|mensag|msg|compose|reply|conversa|escrev|digit", java.util.regex.Pattern.CASE_INSENSITIVE);
    private static final java.util.regex.Pattern CHAT_NA_TELA = java.util.regex.Pattern.compile("mensage|\\bchat\\b|conversa|digite|escreva", java.util.regex.Pattern.CASE_INSENSITIVE | java.util.regex.Pattern.UNICODE_CASE);
    /**
     * É a tela do chat? Tem um campo de digitar e o campo (id, dica ou descrição) ou o texto da tela falam em mensagem/chat.
     * Um campo de digitar sem essas palavras (busca de endereço, Pix, login) não conta.
     */
    static boolean pareceChat(String idDoCampo, String dicaDoCampo, String textoDaTela) {
        String campo = (idDoCampo == null ? "" : idDoCampo) + " " + (dicaDoCampo == null ? "" : dicaDoCampo);
        return CHAT_NO_CAMPO.matcher(campo).find() || CHAT_NA_TELA.matcher(textoDaTela == null ? "" : textoDaTela).find();
    }
    /** O primeiro campo editável visível da árvore (o de digitar do chat). */
    private static AccessibilityNodeInfo campoEditavel(AccessibilityNodeInfo n, int fundo) {
        if (n == null || fundo > 60) return null;
        try {
            if (n.isEditable() && n.isVisibleToUser()) return n;
            for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo r = campoEditavel(n.getChild(i), fundo + 1); if (r != null) return r; }
        } catch (Exception ignorado) { }
        return null;
    }
    private static String dica(AccessibilityNodeInfo c) {
        StringBuilder b = new StringBuilder();
        try {
            if (android.os.Build.VERSION.SDK_INT >= 26 && c.getHintText() != null) b.append(c.getHintText()).append(' ');
            if (c.getContentDescription() != null) b.append(c.getContentDescription()).append(' ');
            if (c.getText() != null) b.append(c.getText());
        } catch (Exception ignorado) { }
        return b.toString();
    }
    /** O campo do chat numa janela do app de corrida (texto = o que a janela mostra), ou null. */
    private static AccessibilityNodeInfo campoDoChatNa(AccessibilityNodeInfo raiz, String texto) {
        AccessibilityNodeInfo c = campoEditavel(raiz, 0);
        try { return c != null && pareceChat(c.getViewIdResourceName(), dica(c), texto) ? c : null; } catch (Exception e) { return null; }
    }
    /** Depois de ler as janelas: avisa a bolinha se o chat abriu (num app) ou fechou (no app em que estava). */
    private void avisaChat(java.util.Map<String, AccessibilityNodeInfo> chats, java.util.Set<String> appsVistos) {
        if (!chats.isEmpty()) {
            java.util.Map.Entry<String, AccessibilityNodeInfo> e = chats.entrySet().iterator().next();
            campoDoChat = e.getValue();
            if (!e.getKey().equals(appDoChat)) { appDoChat = e.getKey(); BolhaService.chatDoApp(e.getKey(), true); }
        } else if (!appDoChat.isEmpty() && appsVistos.contains(appDoChat)) {
            String a = appDoChat; campoDoChat = null; appDoChat = ""; BolhaService.chatDoApp(a, false);
        }
    }
    /** Saiu do app de corrida (outro app abriu): se o chat não está mais em nenhuma janela, a bolinha tira as mensagens. */
    private final Runnable confereChat = () -> {
        if (appDoChat.isEmpty()) return;
        boolean ainda = false;
        try {
            for (AccessibilityWindowInfo w : getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo r = w.getRoot();
                if (r != null && appDoChat.equals(appDoPacote(r.getPackageName())) && campoEditavel(r, 0) != null) { ainda = true; break; }
            }
        } catch (Exception ignorado) { ainda = true; }   // sem a lista de janelas, não tira por engano
        if (!ainda) { String a = appDoChat; campoDoChat = null; appDoChat = ""; BolhaService.chatDoApp(a, false); }
    };
    /**
     * Escreve a mensagem no campo do chat pela acessibilidade, sem enviar (a pessoa confere e toca em enviar).
     * Se já havia texto digitado, a mensagem entra depois dele. true = escreveu; false = não achou o campo ou o app recusou.
     */
    static boolean escreveNoChat(String msg) {
        LeitorService s = eu;
        AccessibilityNodeInfo c = campoDoChat;
        if (s == null || c == null || msg == null || msg.isEmpty()) return false;
        try {
            if (!c.refresh() || !c.isEditable()) {   // a tela mudou: procura o campo de novo na janela do app
                c = null;
                for (AccessibilityWindowInfo w : s.getWindows()) {
                    AccessibilityNodeInfo r = w.getRoot();
                    if (r != null && appDoChat.equals(appDoPacote(r.getPackageName()))) { c = campoEditavel(r, 0); if (c != null) break; }
                }
                if (c == null) return false;
                campoDoChat = c;
            }
            CharSequence atual = c.getText();
            boolean soDica = android.os.Build.VERSION.SDK_INT >= 26 && c.isShowingHintText();
            String antes = atual == null || soDica ? "" : atual.toString().trim();
            String novo = antes.isEmpty() ? msg : antes + " " + msg;
            c.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
            android.os.Bundle b = new android.os.Bundle();
            b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, novo);
            if (!c.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b)) return false;
            android.os.Bundle sel = new android.os.Bundle();   // o cursor no fim, para a pessoa continuar digitando se quiser
            sel.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, novo.length());
            sel.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, novo.length());
            c.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, sel);
            return true;
        } catch (Exception e) { return false; }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null) return;
        if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) { try { BolhaService.recolocaAba(); } catch (Throwable t) { Registro.erro(this, "LeitorService.recolocaAba", t); } }   // outro app veio para a frente: confere se a aba continua no lugar (no máximo 1 vez a cada 1,5 s)
        if (e.getPackageName() != null && !e.getPackageName().toString().equals(getPackageName())) ultimoPacote = e.getPackageName().toString();
        if (appDoPacote(e.getPackageName()) == null) {
            // outra janela abriu por cima (outro app, a tela inicial): confere se o chat ainda está aberto (o teclado não conta: a janela do app continua)
            if (!appDoChat.isEmpty() && e.getPackageName() != null && !e.getPackageName().toString().equals(getPackageName())) { h.removeCallbacks(confereChat); h.postDelayed(confereChat, 400); }
            return;
        }
        eventos++; ultimoEventoEm = System.currentTimeMillis();
        if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) AvisoIniciar.appAbriu(this, appDoPacote(e.getPackageName()));   // o app veio para a frente: sem jornada, convida a iniciar (tem try/catch dentro; não liga nada sozinho)
        AvisoJornada.usou(this);   // o aviso de jornada esquecida: o Uber/99/inDrive apareceu agora (não lança erro; grava no máximo 1 vez por minuto)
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
        java.util.Map<String, AccessibilityNodeInfo> chats = new java.util.LinkedHashMap<>(); java.util.Set<String> appsComJanela = new java.util.HashSet<>();
        try {
            List<AccessibilityWindowInfo> janelas = getWindows();
            StringBuilder jv = new StringBuilder();
            for (AccessibilityWindowInfo w : janelas) {
                AccessibilityNodeInfo raiz = w.getRoot();
                jv.append(w.getType()).append(":").append(raiz == null ? "sem-raiz" : raiz.getPackageName()).append(" ");
                // as janelas de app (menos Waze, launcher e o nosso): áreas da foto para ler por imagem
                if (w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION) {
                    String pk = raiz == null ? "" : String.valueOf(raiz.getPackageName());
                    // sem conteúdo = pacote desconhecido: só entra se o último evento foi de app de corrida (nunca o Waze ou outro app em primeiro plano)
                    boolean entra = raiz == null ? Navegacao.podeFotografarJanelaSemRaiz(System.currentTimeMillis(), ultimoEventoEm, appDoPacote(ultimoPacote) != null) : appDoPacote(pk) != null;
                    if (entra) { android.graphics.Rect r = new android.graphics.Rect(); w.getBoundsInScreen(r); if (r.width() > 200 && r.height() > 200) { areas.add(r); appsDasAreas.add(appDoPacote(pk)); } }
                }
                if (raiz == null) { if (w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION) semRaiz = true; continue; }
                String a = appDoPacote(raiz.getPackageName());
                if (a == null) continue;
                StringBuilder[] sb = porApp.get(a); if (sb == null) { sb = new StringBuilder[]{new StringBuilder(), new StringBuilder()}; porApp.put(a, sb); }
                int antes = sb[0].length();
                junta(raiz, sb[0], sb[1], altura, 0);
                if (w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION) {
                    appsComJanela.add(a);
                    if (!chats.containsKey(a)) { AccessibilityNodeInfo c = campoDoChatNa(raiz, sb[0].substring(antes)); if (c != null) chats.put(a, c); }
                }
            }
            janelasVistas = jv.toString();
            avisaChat(chats, appsComJanela);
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
        // o ritmo continua rápido; só a foto numa tela parada (texto igual ao da leitura anterior, sem oferta) espera 8 s. Janela de app que já é navegação pelo texto não precisa de foto.
        try {
            boolean todosIguais = !porApp.isEmpty(), algumaOferta = false; java.util.Set<String> appsNav = new java.util.HashSet<>();
            for (java.util.Map.Entry<String, StringBuilder[]> e : porApp.entrySet()) {
                String tx = e.getValue()[0].toString();
                if (!tx.equals(ultimoPorApp.get(e.getKey()))) todosIguais = false;
                if (Navegacao.sinalDeOferta(tx) || (tx.contains("R$") && Oferta.PAR.matcher(tx).find())) algumaOferta = true;
                if (Navegacao.telaDeNavegacao(tx)) appsNav.add(e.getKey());
            }
            for (int i = areas.size() - 1; i >= 0; i--) if (appsDasAreas.get(i) != null && appsNav.contains(appsDasAreas.get(i))) { areas.remove(i); appsDasAreas.remove(i); }
            long ag = System.currentTimeMillis();
            boolean devagar = Navegacao.podeIrDevagar(todosIguais, algumaOferta, appsComJanela.size(), janelasDeAppAntes);
            janelasDeAppAntes = appsComJanela.size();
            if (!areas.isEmpty() && Navegacao.leFotoAgora(devagar, ag - ultimaFotoEm)) { ultimaFotoEm = ag; BolhaService.lePorImagem(areas, appsDasAreas); }
        } catch (Throwable t) { Registro.erro(this, "LeitorService.ritmo", t); if (!areas.isEmpty()) BolhaService.lePorImagem(areas, appsDasAreas); }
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
