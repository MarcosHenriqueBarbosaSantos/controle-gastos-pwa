package br.com.meugastos.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;

/**
 * O botão flutuante. Fica por cima dos outros apps; um toque tira o print da tela (sem o próprio botão)
 * e entrega ao Meus Gastos como um print compartilhado, que o app lê e mostra para conferir e lançar.
 * Segurar o botão por 1 segundo desliga.
 */
public class BolhaService extends Service {
    private static final String CANAL = "bolha";
    private final Handler h = new Handler(Looper.getMainLooper());
    private WindowManager wm;
    private TextView bolha;
    private WindowManager.LayoutParams lp;
    private MediaProjection projecao;
    private VirtualDisplay tela;
    private ImageReader leitor;
    private int largura, altura, densidade;
    static boolean ligado = false;
    private static BolhaService eu;
    /** O leitor de acessibilidade só manda texto quando a jornada está rodando e a leitura sozinha está ligada. */
    /** Tem cartão de corrida na tela: o leitor continua olhando a tela, mesmo sem mudança, para o cartão ficar enquanto a corrida toca. */
    static boolean temCartao() { BolhaService b = eu; return b != null && b.cartao != null; }
    static boolean querTexto() { BolhaService b = eu; return b != null && b.pausaIni <= 0 && b.leituraSozinha(); }
    /** Texto da tela do Uber, 99 ou inDrive, vindo de LeitorService (sem transmitir a tela). */
    private static String jaAvisou = "";
    static void textoDaTela(String texto, String topo, String app) {
        BolhaService b = eu; if (b == null) return;
        if (!jaAvisou.equals(app + b.ini)) { jaAvisou = app + b.ini; b.h.post(() -> Toast.makeText(b, "Lendo o " + app + " ✓", Toast.LENGTH_SHORT).show()); }
        b.h.post(() -> b.trataTexto(texto, topo, app, true, null));   // o app vem do pacote da janela (LeitorService)
    }
    private boolean guardar = false;   // true: o print vai para a galeria (Imagens/Meus Gastos), não para o app
    private String marca = "#bolha";   // #oferta: o app responde se a corrida vale; #bolha: lê os ganhos
    private long ini = 0, pausado = 0, pausaIni = 0;
    // Leitura dos ganhos durante a jornada: a cada minuto a bolinha olha o topo da tela; se o total de hoje de um app subiu, oferece "Salvar".
    private static final String[] APPS_LIDOS = {"Uber", "99", "inDrive"};
    private final java.util.Map<String, Double> salvos = new java.util.HashMap<>(), oferecidos = new java.util.HashMap<>();
    private TextView aviso;
    private boolean olhando = false;
    private com.google.mlkit.vision.text.TextRecognizer leitorTexto;
    private double[] fk = {1.76, 2}, fh = {35, 50}, fm = {0.7, 1};   // faixas: ruim até, ótima a partir de
    private View cartao;
    private String ultimaOferta = ""; private long ultimaOfertaEm = 0; private int semOferta = 0;
    private int[] assinaturaTela = null;
    private final Runnable vigia = new Runnable() { @Override public void run() { try { vigiaOferta(); } catch (Throwable t) { Registro.erro(BolhaService.this, "vigiaOferta", t); } h.postDelayed(this, intervaloDeLeitura()); } };
    /** Carregando: a cada 1,3 s. Na bateria: 2,2 s. Com menos de 20%: 5 s, para não acabar com a bateria no meio do turno. */
    private long intervaloDeLeitura() {
        try {
            android.os.BatteryManager bm = (android.os.BatteryManager) getSystemService(BATTERY_SERVICE);
            if (bm.isCharging()) return 1300;
            return bm.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY) < 20 ? 5000 : 2200;
        } catch (Exception e) { return 2200; }
    }
    private boolean leituraSozinha() { return prefs().getBoolean("autoOferta", true); }
    private final Runnable olhar = new Runnable() { @Override public void run() { try { olhaGanhos(); } catch (Throwable t) { Registro.erro(BolhaService.this, "olhaGanhos", t); } h.postDelayed(this, 60000); } };
    private View menu;
    // Trajeto da jornada (localização): um ponto a cada 40 m andados ou 2 minutos parado; só com a jornada rodando e sem pausa.
    private android.location.LocationManager lm;
    private android.location.LocationListener ouvinte;
    private double lat = 0, lng = 0, ultLat = 0, ultLng = 0; private long locEm = 0, ultT = 0;
    private final Runnable saiSeSemJornada = new Runnable() { @Override public void run() { try { if (ini <= 0) stopSelf(); } catch (Throwable t) { Registro.erro(BolhaService.this, "saiSeSemJornada", t); } } };
    private final Runnable relogio = new Runnable() { @Override public void run() { try { mostraRelogio(); } catch (Throwable t) { Registro.erro(BolhaService.this, "mostraRelogio", t); } try { confereEsquecida(); } catch (Throwable t) { Registro.erro(BolhaService.this, "confereEsquecida", t); } try { confereAba(); } catch (Throwable t) { Registro.erro(BolhaService.this, "confereAba", t); } h.postDelayed(this, 20000); } };
    // Jornada esquecida aberta (AvisoJornada): as posições da jornada, só em memória, para saber se a pessoa está parada. Só a linha principal mexe aqui.
    private final Posicoes posicoes = new Posicoes(); private long posIni = 0;
    private void confereEsquecida() { AvisoJornada.confere(this, ini, pausaIni, posIni == ini ? posicoes : null); }

    @Override public IBinder onBind(Intent i) { return null; }

    private boolean emPrimeiroPlano = false;
    /** Um erro aqui nunca derruba o app: registra (Registro) e segue. Se nem o aviso fixo subiu, o serviço para (sem ele o Android o derrubaria em 5 s). */
    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        try { return inicia(i); }
        catch (Throwable t) {
            Registro.erro(this, "BolhaService.onStartCommand", t);
            if (!emPrimeiroPlano) { ligado = false; try { stopSelf(); } catch (Throwable ignorado) { } }
            return START_NOT_STICKY;
        }
    }
    /** Roda um passo do começo do serviço; se ele falhar, registra e os outros passos seguem. */
    private void passo(String nome, Runnable r) { try { r.run(); } catch (Throwable t) { Registro.erro(this, "BolhaService." + nome, t); } }

    private int inicia(Intent i) {
        eu = this;
        if (!avisoFixo(projecao != null || (i != null && i.hasExtra("dados"))) && !emPrimeiroPlano) { ligado = false; stopSelf(); return START_NOT_STICKY; }   // sem aviso fixo não há serviço em primeiro plano
        ligado = true;
        if (i != null && i.hasExtra("ini")) { ini = i.getLongExtra("ini", 0); pausado = i.getLongExtra("pausado", 0); pausaIni = i.getLongExtra("pausaIni", 0); }
        if (i != null) { fk = faixa(i.getStringExtra("fk"), fk); fh = faixa(i.getStringExtra("fh"), fh); fm = faixa(i.getStringExtra("fm"), fm); }
        if (i != null) {   // aparência do cartão, bairros evitados, mensagem pronta e custo por km: guardados para valer também depois de religar
            android.content.SharedPreferences.Editor e = prefs().edit();
            for (String k : new String[]{"cv", "be", "mp", "mps", "ck", "cb"}) if (i.getStringExtra(k) != null) e.putString(k, i.getStringExtra(k));
            e.apply();
        }
        if (projecao == null && i != null && i.hasExtra("dados")) {
            MediaProjectionManager m = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            Intent dados = i.getParcelableExtra("dados");
            projecao = m.getMediaProjection(i.getIntExtra("codigo", 0), dados);
            if (projecao == null) { stopSelf(); return START_NOT_STICKY; }
            projecao.registerCallback(new MediaProjection.Callback() { @Override public void onStop() { stopSelf(); } }, h);
            preparaTela();
        }
        // jornada nova ou que voltou da pausa (comparando com o que estava guardado, para o "religa" não contar como uso): o relógio dos 30 min do aviso de jornada esquecida recomeça
        passo("avisoJornada.inicio", () -> { android.content.SharedPreferences sp = prefs(); if (ini > 0 && (sp.getLong("jIni", 0) != ini || (sp.getLong("jPausaIni", 0) > 0 && pausaIni <= 0))) AvisoJornada.marcaInicio(this); });
        // a jornada acabou (aqui ou em outro aparelho): a aba sai sozinha depois de alguns segundos (dá tempo de o app ler o trajeto). Se uma jornada nova começar antes, ela fica.
        final boolean acabou = i != null && i.hasExtra("ini") && AbaGarante.acabou(prefs().getLong("jIni", 0), ini);
        h.removeCallbacks(saiSeSemJornada);
        if (acabou) h.postDelayed(saiSeSemJornada, AbaGarante.SOME_DEPOIS_DO_FIM_MS);
        // guarda a jornada: depois de atualizar o app (ou o Android fechar), a aba volta quando o app é aberto, pelo pedido "garante" do site (Religa.java não sobe mais serviço de fundo)
        prefs().edit().putLong("jIni", ini).putLong("jPausado", pausado).putLong("jPausaIni", pausaIni).apply();
        passo("avisoJornada.confere", this::confereEsquecida);   // acabou ou pausou: apaga o aviso que estiver no ar
        // pausou: a bolinha sai da tela (e o cartão e a leitura param); voltou: aparece de novo
        final boolean pausada = ini > 0 && pausaIni > 0;
        if (pausada) passo("pausa", () -> { fechaMenu(); escondeCartao(); escondeChips(); if (bolha != null) { try { wm().removeView(bolha); } catch (Exception ignorado) { } bolha = null; } });
        else if (bolha == null) passo("mostraBolha", this::mostraBolha);
        h.removeCallbacks(relogio); h.post(relogio);
        passo("carregaSalvos", this::carregaSalvos);
        h.removeCallbacks(olhar); if (ini > 0) h.postDelayed(olhar, 20000);
        h.removeCallbacks(vigia); if (ini > 0) h.postDelayed(vigia, 3000);
        if (ini > 0) passo("ligaGps", this::ligaGps); else passo("desligaGps", this::desligaGps);
        if (i != null && "trilha".equals(i.getStringExtra("acao"))) passo("abreSite", () -> abreSite("trilha"));
        return START_NOT_STICKY;
    }

    /**
     * Sobe o serviço em primeiro plano. Se o Android recusar o tipo pedido (por exemplo localização com o app em segundo plano,
     * no Android 12 a 15), tenta de novo com menos: sem localização, depois só o tipo de uso especial. Devolve false se nada funcionou.
     */
    private boolean avisoFixo(boolean comPrint) {
        try {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CANAL, "Botão flutuante", NotificationManager.IMPORTANCE_LOW));
            PendingIntent desliga = PendingIntent.getActivity(this, 1, new Intent(this, BolhaActivity.class).setData(Uri.parse("meusgastos://desligar")), PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CANAL) : new Notification.Builder(this);
            Notification n = b.setSmallIcon(android.R.drawable.ic_menu_camera)
                    .setContentTitle("Botão do Meus Gastos ligado")
                    .setContentText("Durante a jornada a bolinha lê as ofertas e os ganhos e guarda o trajeto")
                    .setOngoing(true)
                    .addAction(new Notification.Action.Builder(null, "Desligar", desliga).build())
                    .build();
            // com print: tipo "projeção de tela"; só com a leitura por acessibilidade, não há projeção (Android 14 recusaria)
            int tipo = comPrint ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION : 0;
            if (Build.VERSION.SDK_INT >= 29 && temLocal()) tipo |= ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
            if (tipo == 0 && Build.VERSION.SDK_INT >= 34) tipo = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
            Throwable primeiro = null;
            // degrau 1: o tipo completo; degrau 2: sem localização (o trajeto pode falhar, o botão não); degrau 3: sem tipo nenhum (antes do Android 14) ou uso especial (Android 14 em diante)
            int[] degraus = {tipo, comPrint ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION : (Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0), Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0};
            for (int k = 0; k < degraus.length; k++) {
                if (k > 0 && degraus[k] == degraus[k - 1]) continue;   // não repete a mesma tentativa
                try {
                    if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, degraus[k]); else startForeground(1, n);
                    emPrimeiroPlano = true;
                    if (k > 0) Registro.erro(this, "avisoFixo.degrau" + k, primeiro);   // subiu, mas só depois de tirar um tipo: fica anotado
                    return true;
                } catch (Throwable t) { if (primeiro == null) primeiro = t; }
            }
            Registro.erro(this, "avisoFixo.falhou", primeiro);
            return false;
        } catch (Throwable t) {
            Registro.erro(this, "avisoFixo", t);
            return false;
        }
    }

    private DisplayMetrics medidas() {
        DisplayMetrics dm = new DisplayMetrics();
        wm().getDefaultDisplay().getRealMetrics(dm);
        return dm;
    }

    private WindowManager wm() { if (wm == null) wm = (WindowManager) getSystemService(WINDOW_SERVICE); return wm; }

    private void preparaTela() {
        DisplayMetrics dm = medidas();
        largura = dm.widthPixels; altura = dm.heightPixels; densidade = dm.densityDpi;
        leitor = ImageReader.newInstance(largura, altura, PixelFormat.RGBA_8888, 2);
        tela = projecao.createVirtualDisplay("meus-gastos-print", largura, altura, densidade,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, leitor.getSurface(), null, h);
    }

    /** Tablet ou celular deitado: a tela muda de tamanho; o print acompanha. */
    private void acompanhaGiro() {
        DisplayMetrics dm = medidas();
        if (dm.widthPixels == largura && dm.heightPixels == altura) return;
        largura = dm.widthPixels; altura = dm.heightPixels;
        ImageReader velho = leitor;
        leitor = ImageReader.newInstance(largura, altura, PixelFormat.RGBA_8888, 2);
        tela.resize(largura, altura, densidade);
        tela.setSurface(leitor.getSurface());
        velho.close();
    }

    private boolean temLocal() {
        return checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }
    private void ligaGps() {
        if (ouvinte != null || !temLocal()) return;
        lm = (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
        if (lm == null) return;
        String prov = Build.VERSION.SDK_INT >= 31 && lm.getAllProviders().contains("fused") ? "fused"
            : lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER) ? android.location.LocationManager.GPS_PROVIDER : android.location.LocationManager.NETWORK_PROVIDER;
        ouvinte = this::noLocal;
        try { lm.requestLocationUpdates(prov, 15000L, 25f, ouvinte, Looper.getMainLooper()); } catch (Exception e) { ouvinte = null; }
        Trilha.limpaVelhas(this);
    }
    /** km rodados nesta jornada (pelo GPS), guardados para valer depois de religar. */
    private double kmDaJornada() { android.content.SharedPreferences p = prefs(); return p.getLong("kmIni", 0) == ini ? p.getFloat("kmJor", 0) : 0; }
    private void somaKm(double km) { prefs().edit().putLong("kmIni", ini).putFloat("kmJor", (float) (kmDaJornada() + km)).apply(); }
    private void desligaGps() { if (lm != null && ouvinte != null) try { lm.removeUpdates(ouvinte); } catch (Exception ignorado) { } ouvinte = null; }
    private void noLocal(android.location.Location l) {
        if (l == null || (l.hasAccuracy() && l.getAccuracy() > 120)) return;
        lat = l.getLatitude(); lng = l.getLongitude(); locEm = System.currentTimeMillis();
        try {   // posições para o aviso de jornada esquecida (fix com erro maior que 60 m não conta: ruído não pode virar "andou")
            if (ini > 0 && (!l.hasAccuracy() || l.getAccuracy() <= 60)) { if (posIni != ini) { posicoes.limpa(); posIni = ini; } posicoes.anota(locEm, lat, lng); }
        } catch (Throwable t) { Registro.erro(this, "noLocal.posicoes", t); }
        if (ini <= 0 || pausaIni > 0) return;
        float[] d = new float[1];
        if (ultT > 0) android.location.Location.distanceBetween(ultLat, ultLng, lat, lng, d);
        if (ultT == 0 || d[0] >= 40 || locEm - ultT >= 120000) {
            if (ultT > 0 && d[0] >= 40 && d[0] < 5000) somaKm(d[0] / 1000.0);
            Trilha.anota(this, ini, locEm, lat, lng);
            ultLat = lat; ultLng = lng; ultT = locEm;
        }
    }

    /**
     * A aba no cantinho da tela, colada na borda (esquerda ou direita).
     * A JANELA da aba é grande (48 x 96 dp, o mínimo que o Android pede para o dedo acertar); o DESENHO é menor (24 x 72 dp, colado na borda)
     * e o resto é área de toque invisível do lado de dentro. Assim ela fica discreta e fácil de pegar.
     * O lugar (lado e altura) é guardado: a altura como fração da tela (Aba.java), então girar o celular não joga a aba para fora.
     * A parte de baixo da tela (onde fica o "Aceitar" do Uber) é zona segura: a aba nunca fica ali.
     */
    private boolean naDireita = false;
    private boolean tocandoAba = false;   // dedo na aba agora: ninguém mexe nela
    private int telaL0 = 0, telaA0 = 0;   // tamanho da tela quando a aba foi colocada (mudou: girou, recoloca)
    private long ultConfAba = 0;
    private int larguraAba() { return (int) (48 * getResources().getDisplayMetrics().density); }
    private int alturaAba() { return (int) (96 * getResources().getDisplayMetrics().density); }
    private void pintaAba() {
        if (bolha == null) return;
        float d = getResources().getDisplayMetrics().density, r = 12 * d;
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable();
        int cor = ini <= 0 ? Color.parseColor("#121315") : pausaIni > 0 ? Color.parseColor("#1a1b1e") : Color.parseColor("#3dd5f3");
        g.setColor(cor);   // sólida: sem transparência, para ler sobre o Uber/99 escuros
        g.setCornerRadii(naDireita ? new float[]{r, r, 0, 0, 0, 0, r, r} : new float[]{0, 0, r, r, r, r, 0, 0});   // arredondada só do lado de dentro
        g.setStroke((int) (2 * d), ini > 0 && pausaIni <= 0 ? Color.WHITE : Color.parseColor("#3dd5f3"));   // contorno ciano sobre preto (branco sobre a alça ciano da jornada)
        int dentro = (int) (24 * d), vert = (int) (12 * d);   // o que sobra da janela é só área de toque, sem desenho
        int esq = naDireita ? dentro : 0, dir = naDireita ? 0 : dentro;
        bolha.setBackground(new android.graphics.drawable.InsetDrawable(g, esq, vert, dir, vert));
        bolha.setPadding(esq, vert, dir, vert);
        bolha.setTextColor(ini > 0 && pausaIni <= 0 ? Color.parseColor("#031820") : Color.parseColor("#3dd5f3"));   // em cima do ciano, letra escura
    }
    private float fracaoGuardada(int telaAltura) {
        android.content.SharedPreferences pr = prefs();
        if (pr.contains("abaYp")) return pr.getFloat("abaYp", Aba.FRACAO_PADRAO);
        if (pr.contains("abaY")) return Aba.fracaoDoY(pr.getInt("abaY", 0), telaAltura);   // guardado por versões antigas, em pixels
        return Aba.FRACAO_PADRAO;
    }
    /** Põe a aba no lugar guardado, na tela de agora (a primeira vez, depois de girar, ou se ela saiu do lugar). */
    private void colocaAba(boolean atualiza) {
        if (lp == null) return;
        DisplayMetrics m = medidas(); float d = getResources().getDisplayMetrics().density;
        lp.width = larguraAba(); lp.height = alturaAba();
        lp.x = Aba.xDaBorda(naDireita, m.widthPixels, lp.width);
        lp.y = Aba.yDaFracao(fracaoGuardada(m.heightPixels), m.heightPixels, lp.height, d);
        telaL0 = m.widthPixels; telaA0 = m.heightPixels;
        if (atualiza && bolha != null) { try { wm().updateViewLayout(bolha, lp); } catch (Exception ignorado) { } pintaAba(); mostraRelogio(); }
    }
    /** Confere se a aba está viva e no lugar: se o celular girou, se saiu da tela ou se a janela se perdeu, recoloca sozinha. */
    private void confereAba() {
        if (!ligado || tocandoAba) return;
        if (ini > 0 && pausaIni > 0) return;   // pausada: sem aba de propósito
        if (bolha == null) {   // a tentativa anterior de pôr a aba falhou (ex.: a permissão voltou depois): tenta de novo
            if (Build.VERSION.SDK_INT < 23 || android.provider.Settings.canDrawOverlays(this)) passo("mostraBolha", this::mostraBolha);
            return;
        }
        if (!bolha.isAttachedToWindow()) {   // a janela se perdeu: põe de novo
            colocaAba(false);
            try { wm().addView(bolha, lp); pintaAba(); mostraRelogio(); acordaAba(); } catch (Exception e) { Registro.erro(this, "confereAba.addView", e); }
            return;
        }
        DisplayMetrics m = medidas();
        boolean girou = m.widthPixels != telaL0 || m.heightPixels != telaA0;
        if (girou || Aba.foraDaTela(lp.x, lp.y, lp.width, lp.height, m.widthPixels, m.heightPixels)) colocaAba(true);
    }
    /** O Uber/99 mudou de tela: depois de um instante (a tela assenta), confere a aba. No máximo uma vez a cada 1,5 s. */
    static void recolocaAba() {
        BolhaService b = eu; if (b == null) return;
        long t = System.currentTimeMillis();
        if (t - b.ultConfAba < 1500) return;
        b.ultConfAba = t;
        b.h.postDelayed(() -> b.passo("confereAba", b::confereAba), 600);
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration nova) {
        super.onConfigurationChanged(nova);
        passo("giro", () -> { fechaMenu(); escondeLixeira(); h.postDelayed(() -> passo("confereAba", this::confereAba), 300); h.postDelayed(() -> passo("confereAba", this::confereAba), 1500); });
    }
    private void trocaLado() {
        naDireita = !naDireita;
        prefs().edit().putBoolean("abaDireita", naDireita).apply();
        colocaAba(true);
        acordaAba();
    }
    private void mostraBolha() {
        if (bolha != null) { try { wm().removeView(bolha); } catch (Exception ignorado) { } bolha = null; }
        final TextView aba = new TextView(this);
        bolha = aba;
        aba.setTextColor(Color.WHITE);
        aba.setTextSize(16);
        aba.setTypeface(null, android.graphics.Typeface.BOLD);
        aba.setGravity(Gravity.CENTER);
        aba.setContentDescription("Meus Gastos: tocar para ver as opções");
        final float d = getResources().getDisplayMetrics().density;
        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        // IN_SCREEN: o y conta a partir do topo da tela de verdade; sem isso, quando o Uber esconde ou mostra a barra de cima, a aba pulava de lugar
        lp = new WindowManager.LayoutParams(larguraAba(), alturaAba(), tipo,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.setTitle("Meus Gastos aba");
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;   // celular deitado: a aba continua na borda, não no recuo do entalhe
        naDireita = prefs().getBoolean("abaDireita", true);
        colocaAba(false);
        pintaAba(); mostraRelogio();
        final float folga = Aba.folgaDoToque(android.view.ViewConfiguration.get(this).getScaledTouchSlop(), d);
        aba.setOnTouchListener(new View.OnTouchListener() {
            float x0, y0; int px, py; boolean moveu, segurou;
            final Runnable seguraRecolhe = () -> {   // segurar parado: recolhe a aba na hora (fica discreta) e fecha o painel
                if (moveu || bolha != aba) return;
                segurou = true; fechaMenu();
                try { aba.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS); } catch (Exception ignorado) { }
                h.removeCallbacks(recolhe); aba.animate().cancel(); aba.animate().alpha(Aba.ALFA_RECOLHIDA).setDuration(200).start();
            };
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        x0 = e.getRawX(); y0 = e.getRawY(); px = lp.x; py = lp.y; moveu = false; segurou = false; tocandoAba = true;
                        acordaAba(); h.removeCallbacks(seguraRecolhe); h.postDelayed(seguraRecolhe, 700);
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        if (!moveu && !Aba.passouDaFolga(e.getRawX() - x0, e.getRawY() - y0, folga)) return true;   // tremida do dedo não é arrasto
                        if (!moveu) { moveu = true; h.removeCallbacks(seguraRecolhe); acordaAba(); mostraLixeira(); fechaMenu(); }
                        lp.x = px + (int) (e.getRawX() - x0); lp.y = py + (int) (e.getRawY() - y0);
                        if (bolha != null) { try { wm().updateViewLayout(bolha, lp); } catch (Exception ignorado) { } }
                        marcaLixeira(pertoDaLixeira(e.getRawX(), e.getRawY()));
                        return true;
                    case MotionEvent.ACTION_CANCEL:   // o sistema tomou o toque (gesto de voltar da borda, por exemplo): volta ao lugar guardado
                        h.removeCallbacks(seguraRecolhe); tocandoAba = false; escondeLixeira();
                        if (moveu) colocaAba(true);
                        return true;
                    case MotionEvent.ACTION_UP:
                        h.removeCallbacks(seguraRecolhe); tocandoAba = false;
                        if (segurou) return true;   // foi "segurar para recolher": não abre o painel
                        if (!moveu) { if (menu != null) fechaMenu(); else abreMenu(); return true; }
                        boolean tira = pertoDaLixeira(e.getRawX(), e.getRawY()); escondeLixeira();
                        if (tira) { if (ini > 0) prefs().edit().putLong("abaOffIni", ini).apply(); Toast.makeText(BolhaService.this, "Aba desligada. Para ligar de novo: Jornada › Ligar a aba lateral", Toast.LENGTH_LONG).show(); stopSelf(); return true; }
                        // solta: gruda na borda mais perto, fora da zona segura de baixo, e guarda o lugar
                        DisplayMetrics m = medidas();
                        naDireita = Aba.soltouNaDireita(e.getRawX(), m.widthPixels);
                        lp.x = Aba.xDaBorda(naDireita, m.widthPixels, lp.width);
                        lp.y = Aba.limitaY(lp.y, m.heightPixels, lp.height, d);
                        if (bolha != null) { try { wm().updateViewLayout(bolha, lp); } catch (Exception ignorado) { } pintaAba(); mostraRelogio(); }
                        prefs().edit().putBoolean("abaDireita", naDireita).putFloat("abaYp", Aba.fracaoDoY(lp.y, m.heightPixels)).remove("abaY").apply();
                        return true;
                }
                return false;
            }
        });
        if (Build.VERSION.SDK_INT >= 29) {   // pede ao Android para não tratar o toque na aba como gesto de voltar (o sistema pode ignorar em janela flutuante)
            aba.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> { try { v.setSystemGestureExclusionRects(java.util.Collections.singletonList(new android.graphics.Rect(0, 0, r - l, b - t))); } catch (Exception ignorado) { } });
        }
        try { wm().addView(aba, lp); }
        catch (Exception e) { bolha = null; Registro.erro(this, "mostraBolha.addView", e); return; }   // sem isso a aba ficava "criada" mas fora da tela, e nunca era refeita
        acordaAba();
    }

    /* ---------- tirar a aba da tela: segurar e arrastar até o X que aparece embaixo, no meio ---------- */
    private TextView lixeira;
    private void mostraLixeira() {
        if (lixeira != null) return;
        float d = getResources().getDisplayMetrics().density; int lado = (int) (64 * d);
        lixeira = new TextView(this); lixeira.setText("✕"); lixeira.setTextColor(Color.WHITE); lixeira.setTextSize(26); lixeira.setGravity(Gravity.CENTER);
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        g.setColor(Color.argb(200, 20, 24, 36)); g.setStroke((int) (2 * d), Color.WHITE); lixeira.setBackground(g);
        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams xp = new WindowManager.LayoutParams(lado, lado, tipo, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
        xp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL; xp.y = (int) (72 * d);
        try { wm().addView(lixeira, xp); } catch (Exception e) { lixeira = null; }
    }
    private boolean pertoDaLixeira(float x, float y) {
        float d = getResources().getDisplayMetrics().density; DisplayMetrics m = medidas();
        float cx = m.widthPixels / 2f, cy = m.heightPixels - 104 * d;
        return Math.hypot(x - cx, y - cy) < 90 * d;
    }
    private void marcaLixeira(boolean perto) {
        if (lixeira == null) return;
        lixeira.setScaleX(perto ? 1.25f : 1f); lixeira.setScaleY(perto ? 1.25f : 1f);
        ((android.graphics.drawable.GradientDrawable) lixeira.getBackground()).setColor(perto ? Color.parseColor("#c62828") : Color.argb(200, 20, 24, 36));
    }
    private void escondeLixeira() { if (lixeira != null) { try { wm().removeView(lixeira); } catch (Exception ignorado) { } lixeira = null; } }
    /** Parada, a aba fica quase transparente para não atrapalhar; ao tocar, volta ao normal. */
    private final Runnable recolhe = () -> { if (bolha != null && menu == null) bolha.animate().alpha(Aba.ALFA_RECOLHIDA).setDuration(400).start(); };
    private void acordaAba() { if (bolha == null) return; bolha.animate().cancel(); bolha.setAlpha(1f); h.removeCallbacks(recolhe); h.postDelayed(recolhe, Aba.RECOLHE_MS); }

    /** A aba mostra só uma setinha (ou || pausada); o tempo da jornada aparece no topo do menu. */
    private void mostraRelogio() {
        if (bolha == null) return;
        pintaAba();
        bolha.setTextSize(22); bolha.setTypeface(null, android.graphics.Typeface.BOLD);
        bolha.setText(ini > 0 && pausaIni > 0 ? "||" : naDireita ? "‹" : "›");
    }
    /** Minutos trabalhados na jornada (sem as pausas). */
    private long minutosDaJornada() {
        if (ini <= 0) return 0;
        long agora = System.currentTimeMillis();
        return Math.max(0, (agora - ini - pausado - (pausaIni > 0 ? agora - pausaIni : 0)) / 60000);
    }
    private static String horaMin(long min) { return (min / 60) + "h" + String.format(java.util.Locale.ROOT, "%02d", min % 60); }
    private String tempoDaJornada() {
        if (ini <= 0) return "";
        long agora = System.currentTimeMillis(), ms = agora - ini - pausado - (pausaIni > 0 ? agora - pausaIni : 0), min = Math.max(0, ms / 60000);
        return (pausaIni > 0 ? "Jornada pausada · " : "Jornada: ") + (min / 60) + "h" + String.format(java.util.Locale.ROOT, "%02d", min % 60);
    }

    private TextView opcao(String t, Runnable r) {
        TextView v = new TextView(this);
        int p = (int) (14 * getResources().getDisplayMetrics().density);
        v.setText(t); v.setTextSize(16); v.setTextColor(Color.parseColor("#031820")); v.setPadding(p, p, p * 2, p);
        v.setOnClickListener(x -> { fechaMenu(); r.run(); });
        return v;
    }

    /** Botão do painel (fundo escuro, letra clara), em duas colunas. */
    private TextView acao(String t, Runnable r) {
        float d = getResources().getDisplayMetrics().density;
        TextView v = new TextView(this);
        v.setText(t); v.setTextSize(14); v.setTextColor(Color.WHITE); v.setTypeface(null, android.graphics.Typeface.BOLD); v.setGravity(Gravity.CENTER);
        v.setPadding((int) (8 * d), (int) (12 * d), (int) (8 * d), (int) (12 * d)); v.setMinHeight((int) (48 * d));
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor(Color.parseColor("#1a1b1e")); g.setCornerRadius(12 * d); g.setStroke((int) d, Color.parseColor("#26272b"));
        v.setBackground(g);
        v.setOnClickListener(x -> { fechaMenu(); r.run(); });
        return v;
    }
    private TextView texto(String t, float tam, int cor, boolean negrito) {
        TextView v = new TextView(this); v.setText(t); v.setTextSize(tam); v.setTextColor(cor); if (negrito) v.setTypeface(null, android.graphics.Typeface.BOLD); return v;
    }
    /** As corridas que tocaram (as últimas, de hoje), da mais nova para a mais antiga. */
    private java.util.List<org.json.JSONObject> corridasDeHoje() {
        java.util.List<org.json.JSONObject> l = new java.util.ArrayList<>();
        try {
            org.json.JSONArray a = new org.json.JSONArray(prefs().getString("ofertas", "[]"));
            java.util.Calendar hoje = java.util.Calendar.getInstance(); hoje.set(java.util.Calendar.HOUR_OF_DAY, 0); hoje.set(java.util.Calendar.MINUTE, 0); hoje.set(java.util.Calendar.SECOND, 0); hoje.set(java.util.Calendar.MILLISECOND, 0);
            long desde = Math.min(hoje.getTimeInMillis(), ini > 0 ? ini - 3600000L : System.currentTimeMillis() - 12 * 3600000L);   // as de hoje e as desta jornada (mesmo a que virou a meia-noite)
            for (int k = a.length() - 1; k >= 0; k--) { org.json.JSONObject o = a.optJSONObject(k); if (o != null && o.optLong("t") >= desde) l.add(o); }   // um item estragado nas prefs não esconde as outras corridas
        } catch (Exception ignorado) { }
        return l;
    }
    /** Todas as corridas guardadas (até 150), da mais nova para a mais antiga; a aba Erradas usa, para achar a marca de ontem também. */
    private java.util.List<org.json.JSONObject> corridasGuardadas() {
        java.util.List<org.json.JSONObject> l = new java.util.ArrayList<>();
        try { org.json.JSONArray a = new org.json.JSONArray(prefs().getString("ofertas", "[]")); for (int k = a.length() - 1; k >= 0; k--) { org.json.JSONObject o = a.optJSONObject(k); if (o != null) l.add(o); } } catch (Exception ignorado) { }
        return l;
    }
    private static String nomeDoApp(String k) { return "uber".equals(k) ? "Uber" : "99".equals(k) ? "99" : "indrive".equals(k) ? "inDrive" : k == null || k.isEmpty() ? "Outro" : k.substring(0, 1).toUpperCase() + k.substring(1); }
    /** Quantas corridas o histórico mostra agora (30 de cada vez, com "Ver mais"). */
    private int histLimite = 30;
    private static String nomeDaNota(String g) { return CartaoOferta.palavra(g); }   // os mesmos nomes do app (NOME_DA_NOTA)
    private java.io.File fotoDaOferta(long t) { return new java.io.File(new java.io.File(getFilesDir(), "ofertas"), t + ".jpg"); }
    /** Miniaturas já abertas (pequenas, metade do tamanho guardado), para o painel não ler o arquivo de novo a cada toque. */
    private final android.util.LruCache<Long, Bitmap> miniaturas = new android.util.LruCache<>(40);
    private Bitmap miniatura(long t, java.io.File f) {
        Bitmap b = miniaturas.get(t);
        if (b != null) return b;
        try {
            android.graphics.BitmapFactory.Options op = new android.graphics.BitmapFactory.Options();
            op.inSampleSize = 2; op.inPreferredConfig = Bitmap.Config.RGB_565;
            b = android.graphics.BitmapFactory.decodeFile(f.getAbsolutePath(), op);
        } catch (Exception | OutOfMemoryError e) { b = null; }
        if (b != null) miniaturas.put(t, b);
        return b;
    }
    private android.widget.LinearLayout.LayoutParams lpTopo(int topoDp) { return lpTopo(topoDp, 0); }
    /** Parâmetros de uma linha cheia, com margem em cima (dp) e, se pedido, altura fixa (dp). */
    private android.widget.LinearLayout.LayoutParams lpTopo(int topoDp, int alturaDp) {
        float d = getResources().getDisplayMetrics().density;
        android.widget.LinearLayout.LayoutParams p = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, alturaDp > 0 ? (int) (alturaDp * d) : android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        p.topMargin = (int) (topoDp * d); return p;
    }
    /** Toque em Salvar foto: grava a foto desta corrida na galeria (só quando a pessoa toca) e avisa o que aconteceu. */
    private void salvaFoto(long t) { try { Toast.makeText(this, CorridaGuarda.aviso(CorridaGuarda.salvaFoto(this, t)), Toast.LENGTH_SHORT).show(); } catch (Throwable e) { Registro.erro(this, "BolhaService.salvaFoto", e); } }
    /**
     * Compensou? A frase da nota guardada (a mesma do selo da linha) e três quadrinhos coloridos: R$/km, R$/hora e R$/min,
     * pelas faixas de agora; com a nota do passageiro quando a tela mostrou.
     */
    private View blocoDeCompensou(org.json.JSONObject o, String geralGuardado, String notaPassageiro) {
        float d = getResources().getDisplayMetrics().density;
        Corrida.Veredito v = Corrida.veredito(o.optDouble("valor", 0), o.optDouble("km", 0), o.optDouble("min", 0), fk, fh, fm);
        android.widget.LinearLayout c = caixa(Color.parseColor("#000000"), 12 * d); c.setOrientation(android.widget.LinearLayout.VERTICAL);
        ((android.graphics.drawable.GradientDrawable) c.getBackground()).setStroke((int) d, Color.parseColor("#26272b"));
        c.setPadding((int) (10 * d), (int) (8 * d), (int) (10 * d), (int) (10 * d));
        String geral = !geralGuardado.isEmpty() ? geralGuardado : v != null ? v.geral : "mediana";
        TextView fr = texto(Corrida.frase(geral), 17, corDoTexto(geral), true); c.addView(fr);
        if (v == null) return c;
        android.widget.LinearLayout fila = new android.widget.LinearLayout(this);
        String[][] qs = {{reais(v.porKm), "por km", v.cKm}, {v.porHora >= 0 ? reais(v.porHora) : "–", "por hora", v.cHora}, {v.porMin >= 0 ? reais(v.porMin) : "–", "por min", v.cMin}};
        for (String[] q : qs) {
            android.widget.LinearLayout bx = new android.widget.LinearLayout(this); bx.setOrientation(android.widget.LinearLayout.VERTICAL); bx.setGravity(Gravity.CENTER);
            android.graphics.drawable.GradientDrawable gb = new android.graphics.drawable.GradientDrawable(); gb.setCornerRadius(10 * d); gb.setStroke((int) (1.5f * d), q[2] == null ? Color.parseColor("#26272b") : corDoTexto(q[2]));
            bx.setBackground(gb); bx.setPadding((int) (4 * d), (int) (6 * d), (int) (4 * d), (int) (6 * d));
            TextView n1 = texto(q[0], 14, Color.WHITE, true); n1.setGravity(Gravity.CENTER); n1.setMaxLines(1); bx.addView(n1);
            TextView n2 = texto(q[1], 11, Color.parseColor("#c3c6cc"), false); n2.setGravity(Gravity.CENTER); bx.addView(n2);
            android.widget.LinearLayout.LayoutParams pb = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); pb.rightMargin = (int) (6 * d);
            fila.addView(bx, pb);
        }
        c.addView(fila, lpTopo(8));
        if (!notaPassageiro.isEmpty()) { TextView np = texto("Passageiro ★ " + notaPassageiro, 13, Color.parseColor("#c3c6cc"), false); np.setPadding(0, (int) (6 * d), 0, 0); c.addView(np); }
        return c;
    }
    /** Cor de letra e de contorno para a nota: verde para boa, amarelo para mediana, vermelho claro para ruim (verde e vermelho só para boa e ruim; legíveis em cima do preto). */
    private int corDoTexto(String g) { return "otima".equals(g) ? Color.parseColor("#6dffa0") : "ruim".equals(g) ? Color.parseColor("#ff8a80") : Color.parseColor("#ffd166"); }
    /** A foto grande da oferta, numa tela do app (por cima do Uber/99; ao voltar, volta para ele). */
    private void abreFotoDaOferta(long t, String resumo) {
        fechaMenu();
        try { startActivity(new Intent(this, FotoActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra("t", t).putExtra("resumo", resumo)); }
        catch (Exception e) { Toast.makeText(this, "Não deu para abrir a foto", Toast.LENGTH_SHORT).show(); }
    }
    private boolean mostraDiag = false, maisAberto = false;
    private static final java.util.ArrayDeque<String> falhas = new java.util.ArrayDeque<>();
    private String abaPainel = "", abaItem = "";   // abaPainel vazio: o painel escolhe (Aceitas se houver, senão Outras)
     private long abertaT = 0; private boolean painelAnimar = true;
    private android.widget.LinearLayout caixa(int cor, float raio) {
        android.widget.LinearLayout c = new android.widget.LinearLayout(this);
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor(cor); g.setCornerRadius(raio); c.setBackground(g); return c;
    }
    private int rolagem = 0;   // ao refazer o painel (Ver mais, Detalhes, Aceitas), ele volta no mesmo ponto da lista
    private void reabrePainel() { rolagem = menu != null ? menu.getScrollY() : 0; painelAnimar = false; fechaMenu(); abreMenu(); painelAnimar = true; rolagem = 0; }
    /** O painel lateral: desliza da borda. Ordem: 1) resumo da jornada (faturado, lucro, corridas, km, por km, por hora, custo do carro); 2) Pausar/Continuar e Encerrar; 3) histórico de corridas com foto; 4) Mais opções. */
    private boolean perguntouColeta = false;
    /** O aviso da "Ajudar a leitura": o que é enviado, para que serve, como desligar e como pedir para apagar. Só liga se tocar em "Concordo e ligar". */
    private void perguntaColeta() {
        try {
            final ColetaConsent.Guarda g = Coleta.guarda(this);
            android.app.AlertDialog dlg = new android.app.AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(ColetaConsent.TITULO)
                .setMessage(ColetaConsent.texto(Coleta.codigoDoAparelho(this)))
                .setPositiveButton(ColetaConsent.SIM, (x, w) -> { ColetaConsent.aceita(g); Toast.makeText(this, "Ligado. Obrigado! Dá para desligar quando quiser em \"Ajudar a leitura\"", Toast.LENGTH_LONG).show(); })
                .setNegativeButton(ColetaConsent.NAO, (x, w) -> { ColetaConsent.recusaOuDesliga(g); })
                .setOnCancelListener(x -> ColetaConsent.recusaOuDesliga(g))   // fechar sem tocar = não
                .create();
            dlg.getWindow().setType(Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE);
            dlg.show();
        } catch (Throwable t) { Registro.erro(this, "BolhaService.perguntaColeta", t); }   // sem o aviso, a coleta continua desligada
    }
    private void abreMenu() {
        // quem já tinha a coleta ligada pela versão antiga volta a ser perguntado, uma vez
        if (!perguntouColeta) { perguntouColeta = true; try { if (Coleta.precisaPerguntar(this)) h.post(this::perguntaColeta); } catch (Throwable ignorado) { } }
        try { abreMenu0(); }
        catch (Throwable t) {
            Registro.erro(this, "BolhaService.abreMenu", t);
            quitaMenu();
            try { Toast.makeText(this, "Não deu para abrir a lista de corridas. Tente de novo.", Toast.LENGTH_SHORT).show(); } catch (Throwable ignorado) { }
        }
    }
    private void abreMenu0() {
        float d = getResources().getDisplayMetrics().density; DisplayMetrics m = medidas();
        int azul = Color.parseColor("#3dd5f3"), claro = Color.WHITE, cinza = Color.parseColor("#c3c6cc"), cinza2 = Color.parseColor("#c3c6cc");
        android.widget.LinearLayout l = new android.widget.LinearLayout(this);
        l.setOrientation(android.widget.LinearLayout.VERTICAL);
        l.setPadding((int) (16 * d), (int) (14 * d), (int) (16 * d), (int) (18 * d));
        java.util.List<org.json.JSONObject> cs = corridasDeHoje();
        final double mediaKm = mediaViagemKm();
        int aceitas = 0; for (org.json.JSONObject o : cs) if (o.optBoolean("ac")) aceitas++;
        // 1. o resumo da jornada: data, faturado grande, lucro e corridas; km, por km e por hora; custo do carro. O que não tem número fica escondido.
        int cartaoCor = Color.parseColor("#121315"), bordaCor = Color.parseColor("#26272b"), vermelho = Color.parseColor("#ff8a80");
        long agoraP = System.currentTimeMillis();
        double lidos = 0; int appsComGanho = 0; for (double v : salvos.values()) if (v > 0) { lidos += v; appsComGanho++; }
        int nCorr = 0; for (org.json.JSONObject o : cs) if (o.optBoolean("ac") && !o.optBoolean("canc")) nCorr++;   // aceitas e não canceladas
        double fat = lidos;   // só os ganhos lidos (o mesmo número da Jornada no app); sem eles, faturado, lucro, por km e por hora ficam escondidos
        double kmJ = ini > 0 ? kmDaJornada() : 0, horas = minutosDaJornada() / 60.0;
        double ckm = 0; try { ckm = Double.parseDouble(prefs().getString("ck", "0")); } catch (Exception ignorado) { }
        double custo = ckm > 0 && kmJ > 0 ? ckm * kmJ : 0;
        android.widget.LinearLayout topo = new android.widget.LinearLayout(this); topo.setGravity(Gravity.CENTER_VERTICAL);
        String dataJ = new java.text.SimpleDateFormat("dd/MM", java.util.Locale.ROOT).format(new java.util.Date(ini > 0 ? ini : agoraP));
        topo.addView(texto((ini > 0 ? "JORNADA · " : "HOJE · ") + dataJ, 12, cinza, true), new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView fecha = texto("✕", 22, claro, false); fecha.setGravity(Gravity.CENTER); fecha.setContentDescription("Fechar"); fecha.setOnClickListener(x -> fechaMenu());
        topo.addView(fecha, new android.widget.LinearLayout.LayoutParams((int) (44 * d), (int) (44 * d)));
        l.addView(topo);
        if (fat > 0) {
            l.addView(texto(reais(fat), 34, azul, true));
            String sub = "faturado";
            if (appsComGanho > 1) { StringBuilder pa = new StringBuilder(); for (java.util.Map.Entry<String, Double> e : salvos.entrySet()) if (e.getValue() > 0) pa.append(" · ").append(nomeDoApp(e.getKey())).append(" ").append(reais(e.getValue())); sub += pa; }
            l.addView(texto(sub, 13, cinza2, false));
        } else {
            TextView sg = texto(ini > 0 ? "O faturado aparece aqui quando a bolinha ler os ganhos no Uber ou no 99." : "Sem jornada agora.", 14, cinza2, false); sg.setPadding(0, (int) (2 * d), 0, 0); l.addView(sg);
        }
        // lucro (verde ou vermelho) e corridas, lado a lado
        {
            android.widget.LinearLayout lc = new android.widget.LinearLayout(this); lc.setGravity(Gravity.BOTTOM);
            if (fat > 0 && custo > 0) {
                double luc = fat - custo;
                android.widget.LinearLayout cl = new android.widget.LinearLayout(this); cl.setOrientation(android.widget.LinearLayout.VERTICAL);
                cl.addView(texto((luc < 0 ? "- " : "") + reais(Math.abs(luc)), 18, luc >= 0 ? azul : vermelho, true));
                cl.addView(texto("lucro", 12, cinza, false));
                lc.addView(cl, new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            } else lc.addView(new View(this), new android.widget.LinearLayout.LayoutParams(0, 1, 1f));
            if (nCorr > 0) {
                android.widget.LinearLayout cc = new android.widget.LinearLayout(this); cc.setOrientation(android.widget.LinearLayout.VERTICAL); cc.setGravity(Gravity.END);
                TextView n1 = texto(String.valueOf(nCorr), 18, claro, true); n1.setGravity(Gravity.END); cc.addView(n1);
                TextView n2 = texto(nCorr == 1 ? "corrida" : "corridas", 12, cinza, false); n2.setGravity(Gravity.END); cc.addView(n2);
                lc.addView(cc);
            }
            if ((fat > 0 && custo > 0) || nCorr > 0) { android.widget.LinearLayout.LayoutParams p = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); p.topMargin = (int) (10 * d); l.addView(lc, p); }
        }
        // km rodado, por km e por hora: só os que têm número
        {
            java.util.List<String[]> rs = new java.util.ArrayList<>();
            if (kmJ >= 0.1) rs.add(new String[]{String.format(java.util.Locale.ROOT, "%.1f", kmJ).replace(".", ",") + " km", "rodados"});
            if (kmJ > 1 && fat > 0) rs.add(new String[]{reais(fat / kmJ), "por km"});
            if (horas > 0.25 && fat > 0) rs.add(new String[]{reais(fat / horas), "por hora"});
            if (!rs.isEmpty()) {
                android.widget.LinearLayout rit = caixa(cartaoCor, 14 * d); rit.setPadding((int) (8 * d), (int) (10 * d), (int) (8 * d), (int) (10 * d));
                ((android.graphics.drawable.GradientDrawable) rit.getBackground()).setStroke((int) d, bordaCor);
                for (String[] r2 : rs) {
                    android.widget.LinearLayout bx = new android.widget.LinearLayout(this); bx.setOrientation(android.widget.LinearLayout.VERTICAL); bx.setGravity(Gravity.CENTER);
                    TextView v1 = texto(r2[0], 15, claro, true); v1.setGravity(Gravity.CENTER); bx.addView(v1);
                    TextView v2 = texto(r2[1], 11, cinza, false); v2.setGravity(Gravity.CENTER); bx.addView(v2);
                    rit.addView(bx, new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
                }
                android.widget.LinearLayout.LayoutParams pr = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pr.topMargin = (int) (12 * d);
                l.addView(rit, pr);
            }
        }
        // o custo do carro nos km rodados (a mesma conta do app: custo por km do carro × km)
        if (custo > 0) { TextView gc = texto("Custo do carro na jornada: " + reais(custo) + " (" + reais(ckm) + " por km)", 13, cinza2, false); gc.setPadding(0, (int) (8 * d), 0, 0); l.addView(gc); }
        // combustível que o app usa nas contas: "Álcool R$ 4,00 o litro · 8 km/l" (e quanto gastou nesta jornada, pelo km do GPS)
        String[] combP = prefs().getString("cb", "").split("\\|");
        if (combP.length == 3) try {
            double lt = Double.parseDouble(combP[1]), kl = Double.parseDouble(combP[2]);
            if (lt > 0 && kl > 0) {
                String tc = combP[0] + " " + reais(lt) + " o litro · " + String.format(java.util.Locale.ROOT, "%.1f", kl).replace(".", ",") + " km/l";
                if (kmJ > 0) tc += " · gastou " + reais(kmJ / kl * lt) + " nesta jornada";
                TextView tcb = texto(tc, 13, cinza2, false); tcb.setPadding(0, (int) (4 * d), 0, 0); l.addView(tcb);
            }
        } catch (Exception ignorado) { }
        // 2. o tempo da jornada (pausar ou continuar) e Encerrar, lado a lado
        {
            android.widget.LinearLayout bl = new android.widget.LinearLayout(this); bl.setGravity(Gravity.CENTER_VERTICAL);
            boolean pausada = ini > 0 && pausaIni > 0;
            String tx = ini <= 0 ? "Iniciar jornada" : pausada ? "Continuar · parada há " + Math.max(0, (agoraP - pausaIni) / 60000) + " min" : "Pausar · " + horaMin(minutosDaJornada());
            TextView bj = texto(tx, 15, pausada ? azul : Color.parseColor("#031820"), true); bj.setGravity(Gravity.CENTER); bj.setPadding((int) (12 * d), 0, (int) (12 * d), 0); bj.setMaxLines(1);
            android.graphics.drawable.GradientDrawable gbj = new android.graphics.drawable.GradientDrawable(); gbj.setCornerRadius(99 * d);
            if (pausada) { gbj.setColor(Color.parseColor("#1a1b1e")); gbj.setStroke((int) (2 * d), azul); } else gbj.setColor(azul);
            bj.setBackground(gbj);
            bj.setContentDescription(ini <= 0 ? "Iniciar jornada" : pausada ? "Continuar a jornada" : "Pausar a jornada, " + horaMin(minutosDaJornada()) + " rodando");
            bj.setOnClickListener(x -> { fechaMenu(); abreSite(ini > 0 ? "pausar" : "comecar"); });
            bl.addView(bj, new android.widget.LinearLayout.LayoutParams(0, (int) (52 * d), 1f));
            if (ini > 0) {
                TextView enc = texto("Encerrar", 15, vermelho, true); enc.setGravity(Gravity.CENTER); enc.setPadding((int) (18 * d), 0, (int) (18 * d), 0);
                android.graphics.drawable.GradientDrawable ge = new android.graphics.drawable.GradientDrawable(); ge.setCornerRadius(99 * d); ge.setStroke((int) (2 * d), vermelho); enc.setBackground(ge);
                enc.setContentDescription("Encerrar a jornada");
                enc.setOnClickListener(x -> { fechaMenu(); abreSite("encerrar"); });
                android.widget.LinearLayout.LayoutParams pe = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, (int) (52 * d)); pe.leftMargin = (int) (8 * d);
                bl.addView(enc, pe);
            }
            android.widget.LinearLayout.LayoutParams pj = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pj.topMargin = (int) (16 * d);
            l.addView(bl, pj);
            android.widget.LinearLayout ab = new android.widget.LinearLayout(this); ab.setGravity(Gravity.CENTER_VERTICAL); ab.setMinimumHeight((int) (44 * d));
            ab.addView(texto("Abrir o Meus Gastos", 14, claro, true), new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            ab.addView(texto("›", 20, cinza2, true));
            ab.setOnClickListener(x -> { fechaMenu(); abreSite("jornada"); });
            l.addView(ab);
        }
        // corrida em andamento: a aceita que não foi finalizada; tempo real contra o estimado
        org.json.JSONObject anda = null;
        for (org.json.JSONObject o : cs) if (o.optBoolean("ac") && o.optLong("fim") == 0 && !o.optBoolean("canc") && System.currentTimeMillis() - o.optLong("t") < 3 * 3600000L) { anda = o; break; }
        if (anda != null) {
            final long ta = anda.optLong("t");
            long desde = anda.optLong("acEm", ta);
            int passou = (int) ((System.currentTimeMillis() - desde) / 60000), est = (int) anda.optDouble("min");
            double kmAnda = Math.max(0, kmDaJornada() - anda.optDouble("kmAc", kmDaJornada()));
            android.widget.LinearLayout ea = caixa(cartaoCor, 14 * d); ea.setOrientation(android.widget.LinearLayout.VERTICAL);
            ((android.graphics.drawable.GradientDrawable) ea.getBackground()).setStroke((int) (2 * d), azul);
            ea.setPadding((int) (12 * d), (int) (10 * d), (int) (12 * d), (int) (12 * d));
            android.widget.LinearLayout e1 = new android.widget.LinearLayout(this); e1.setGravity(Gravity.CENTER_VERTICAL);
            TextView tag = texto("EM ANDAMENTO", 11, Color.parseColor("#031820"), true); tag.setPadding((int) (8 * d), (int) (3 * d), (int) (8 * d), (int) (3 * d));
            android.graphics.drawable.GradientDrawable gt = new android.graphics.drawable.GradientDrawable(); gt.setColor(azul); gt.setCornerRadius(99 * d); tag.setBackground(gt); e1.addView(tag);
            TextView ev = texto("  " + nomeDoApp(anda.optString("app").toLowerCase(java.util.Locale.ROOT)).toUpperCase(java.util.Locale.ROOT) + " · " + reais(anda.optDouble("valor")), 15, claro, true); e1.addView(ev);
            ea.addView(e1);
            int dif = passou - est;
            TextView et = texto(passou + " min de " + est + " min" + (dif > 0 ? "  (+" + dif + " min)" : "  (" + dif + " min)"), 18, dif > 0 ? Color.parseColor("#ffd166") : azul, true); et.setPadding(0, (int) (6 * d), 0, 0); ea.addView(et);
            if (ini > 0) ea.addView(texto(String.format(java.util.Locale.ROOT, "%.1f", kmAnda).replace(".", ",") + " km rodados de " + String.format(java.util.Locale.ROOT, "%.1f", anda.optDouble("km")).replace(".", ",") + " km", 13, cinza2, false));
            // embarque e destino: duas linhas de relance; o Street View só abre no botão "Ver rua"
            String embA = anda.optString("emb"), destA = anda.optString("dest");
            if (!embA.isEmpty()) ea.addView(linhaDoEndereco("Embarque", Color.parseColor("#6dffa0"), anda.optDouble("bm", 0), anda.optDouble("bk", 0), embA, 1f, true));
            if (!destA.isEmpty()) {
                String[] isoA = Oferta.destinoIsolado(destA, anda.optDouble("vk", 0), mediaKm);
                if (isoA != null) { TextView si = seloIsolado(isoA, 1f); android.widget.LinearLayout.LayoutParams psi = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); psi.topMargin = (int) (6 * d); ea.addView(si, psi); }
                ea.addView(linhaDoEndereco("Destino", Color.parseColor("#3dd5f3"), anda.optDouble("vm", 0), anda.optDouble("vk", 0), destA, 1f, true));
            }
            android.widget.LinearLayout eb = new android.widget.LinearLayout(this);
            TextView cn = texto("Cancelar", 14, vermelho, true); cn.setGravity(Gravity.CENTER);
            android.graphics.drawable.GradientDrawable gcn = new android.graphics.drawable.GradientDrawable(); gcn.setStroke((int) (2 * d), vermelho); gcn.setCornerRadius(99 * d); cn.setBackground(gcn);
            cn.setOnClickListener(x -> { Oferta.muda(this, ta, "canc", true); reabrePainel(); });
            TextView fn = texto("Finalizar corrida", 14, Color.parseColor("#031820"), true); fn.setGravity(Gravity.CENTER);
            android.graphics.drawable.GradientDrawable gfn = new android.graphics.drawable.GradientDrawable(); gfn.setColor(azul); gfn.setCornerRadius(99 * d); fn.setBackground(gfn);
            fn.setOnClickListener(x -> { Oferta.muda(this, ta, "fim", System.currentTimeMillis()); Toast.makeText(this, "Corrida finalizada", Toast.LENGTH_SHORT).show(); reabrePainel(); });
            android.widget.LinearLayout.LayoutParams pc = new android.widget.LinearLayout.LayoutParams(0, (int) (44 * d), 1f); pc.rightMargin = (int) (8 * d);
            eb.addView(cn, pc); eb.addView(fn, new android.widget.LinearLayout.LayoutParams(0, (int) (44 * d), 1f));
            android.widget.LinearLayout.LayoutParams pe = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pe.topMargin = (int) (10 * d);
            ea.addView(eb, pe);
            android.widget.LinearLayout.LayoutParams pa2 = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pa2.topMargin = (int) (8 * d);
            l.addView(ea, pa2);
        }
        // aviso da leitura: só quando ela não está funcionando (ou quando a pessoa pediu o diagnóstico em Mais opções)
        {
            long ag = System.currentTimeMillis();
            String est = !BolhaActivity.leituraLigada(this) ? "desligada em Acessibilidade" : !LeitorService.ativo ? "ligada, mas o Android ainda não iniciou (desligue e ligue a chave)" : !leituraSozinha() ? "a leitura sozinha está desligada no app" :
                ini <= 0 ? "começa quando você iniciar a jornada" :
                LeitorService.eventos > 0 && LeitorService.leituras == 0 ? "o " + LeitorService.appDoPacote(LeitorService.ultimoPacote) + " apareceu, mas a leitura só roda com a jornada iniciada e sem pausa" :
                LeitorService.eventos == 0 ? "ligada, esperando o Uber ou o 99 (último app visto: " + (LeitorService.ultimoPacote.isEmpty() ? "nenhum" : LeitorService.ultimoPacote) + ")" :
                "lendo o " + LeitorService.ultimoApp + " · última leitura há " + Math.max(0, (ag - LeitorService.ultimaLeituraEm) / 1000) + " s · " + LeitorService.leituras + " leituras";
            boolean lendo = LeitorService.ativo && LeitorService.leituras > 0 && ag - LeitorService.ultimaLeituraEm < 300000;
            boolean precisaAviso = !BolhaActivity.leituraLigada(this) || !LeitorService.ativo || (ini > 0 && pausaIni <= 0 && !lendo);
            if (mostraDiag) { TextView ca = texto("Código do aparelho nos envios (para pedir que apaguem): " + (Coleta.codigoDoAparelho(this).isEmpty() ? "ainda não criado" : Coleta.codigoDoAparelho(this)), 12, Color.parseColor("#c3c6cc"), false); ca.setPadding(0, (int) (8 * d), 0, 0); l.addView(ca); }
            if (precisaAviso || mostraDiag) { TextView dg = texto("⚠ Leitura das corridas: " + est, 12, Color.parseColor("#ffd166"), false); dg.setPadding(0, (int) (12 * d), 0, 0); l.addView(dg); }
            if ((mostraDiag || !falhas.isEmpty()) && (LeitorService.ativo || !LeitorService.ultimoLido.isEmpty())) {
                TextView cp = texto(falhas.isEmpty() ? "Copiar a leitura da tela (para mandar ao suporte)" : "⚠ " + falhas.size() + " oferta(s) não entendida(s): toque para copiar e mandar ao suporte", 12, azul, true); cp.setPadding(0, (int) (4 * d), 0, 0);
                cp.setOnClickListener(x -> {
                    android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                    StringBuilder lb = new StringBuilder("pacote: " + LeitorService.ultimoPacote + "\napp: " + LeitorService.ultimoApp + "\neventos: " + LeitorService.eventos + " leituras: " + LeitorService.leituras + "\n");
                    for (String f2 : falhas) lb.append("=== oferta não entendida ").append(f2).append("\n");
                    lb.append("janelas: ").append(LeitorService.janelasVistas).append("\n=== última tela\n").append(LeitorService.ultimoLido);
                    String lido = lb.toString();
                    if (cm != null) cm.setPrimaryClip(android.content.ClipData.newPlainText("leitura", lido));
                    Toast.makeText(this, "Copiado. Cole no WhatsApp ou na conversa com o suporte", Toast.LENGTH_LONG).show();
                });
                l.addView(cp);
            }
        }
        // 3. histórico de corridas: a miniatura da foto ao lado dos números; tocar na corrida abre a foto grande
        TextView tit = texto("HISTÓRICO DE CORRIDAS", 12, cinza, true); tit.setPadding(0, (int) (18 * d), 0, (int) (8 * d)); l.addView(tit);
        // as abas: Aceitas (em destaque, a primeira), Outras (o resto do histórico) e Erradas (só quando há marca)
        final String erradasLista = CorridaGuarda.erradas(this);
        java.util.List<org.json.JSONObject> comErro = new java.util.ArrayList<>();
        if (!erradasLista.isEmpty()) for (org.json.JSONObject o : corridasGuardadas()) if (Corrida.tem(erradasLista, o.optLong("t"))) comErro.add(o);
        String aba = abaPainel.isEmpty() ? (aceitas > 0 ? "aceitas" : "outras") : abaPainel;
        if ("erradas".equals(aba) && comErro.isEmpty()) aba = aceitas > 0 ? "aceitas" : "outras";
        java.util.List<String[]> abasL = new java.util.ArrayList<>();
        abasL.add(new String[]{"aceitas", "Aceitas (" + aceitas + ")"});
        abasL.add(new String[]{"outras", "Outras (" + (cs.size() - aceitas) + ")"});
        if (!comErro.isEmpty()) abasL.add(new String[]{"erradas", "Erradas (" + comErro.size() + ")"});
        android.widget.LinearLayout abas = caixa(cartaoCor, 99 * d); abas.setPadding((int) (4 * d), (int) (4 * d), (int) (4 * d), (int) (4 * d));
        ((android.graphics.drawable.GradientDrawable) abas.getBackground()).setStroke((int) d, bordaCor);
        for (String[] ab : abasL) {
            boolean on = aba.equals(ab[0]), destaque = "aceitas".equals(ab[0]);
            TextView b = texto(ab[1], 13, on ? Color.parseColor("#031820") : destaque ? azul : "erradas".equals(ab[0]) ? vermelho : claro, true); b.setGravity(Gravity.CENTER); b.setMaxLines(1);
            b.setContentDescription(ab[1]);
            if (on) { android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor("erradas".equals(ab[0]) ? vermelho : azul); g.setCornerRadius(99 * d); b.setBackground(g); }
            else if (destaque) { android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setStroke((int) (1.5f * d), azul); g.setCornerRadius(99 * d); b.setBackground(g); }   // a aba das aceitas tem contorno ciano mesmo fechada
            final String destino = ab[0];
            b.setOnClickListener(x -> { abaPainel = destino; histLimite = 30; abertaT = 0; reabrePainel(); });
            abas.addView(b, new android.widget.LinearLayout.LayoutParams(0, (int) (40 * d), 1f));
        }
        l.addView(abas);
        java.text.SimpleDateFormat hf = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.ROOT);
        java.util.List<org.json.JSONObject> lista = new java.util.ArrayList<>();
        if ("erradas".equals(aba)) lista.addAll(comErro);
        else for (org.json.JSONObject o : cs) if ("aceitas".equals(aba) == o.optBoolean("ac")) lista.add(o);   // Aceitas só as aceitas; Outras só as que não foram aceitas
        final String abaAtual = aba;
        int mostradas = 0;
        for (org.json.JSONObject o : lista) {
            if (mostradas >= histLimite) break;
            mostradas++;
            try {   // uma corrida com dado estranho é pulada; as outras aparecem
            final boolean ac = o.optBoolean("ac");
            final long t = o.optLong("t"); final double valor = o.optDouble("valor", 0), km = o.optDouble("km", 0), min = o.optDouble("min", 0);
            final String g = o.optString("g"), emb = o.optString("emb"), dest = o.optString("dest"), nomeApp = nomeDoApp(o.optString("app").toLowerCase(java.util.Locale.ROOT));
            final java.io.File f = fotoDaOferta(t);
            final boolean temFoto = f.exists();
            android.widget.LinearLayout linha = caixa(cartaoCor, 14 * d); linha.setOrientation(android.widget.LinearLayout.VERTICAL);
            ((android.graphics.drawable.GradientDrawable) linha.getBackground()).setStroke((int) ((ac ? 2 : 1) * d), ac ? azul : bordaCor);
            linha.setPadding((int) (10 * d), (int) (10 * d), (int) (12 * d), (int) (10 * d));
            android.widget.LinearLayout cima = new android.widget.LinearLayout(this);
            // a miniatura do print (ou um quadrinho "sem foto")
            android.widget.LinearLayout.LayoutParams pmi = new android.widget.LinearLayout.LayoutParams((int) (60 * d), (int) (96 * d)); pmi.rightMargin = (int) (10 * d);
            android.graphics.drawable.GradientDrawable gmi = new android.graphics.drawable.GradientDrawable(); gmi.setColor(Color.parseColor("#1a1b1e")); gmi.setCornerRadius(10 * d); gmi.setStroke((int) d, bordaCor);
            Bitmap mb = temFoto ? miniatura(t, f) : null;
            if (mb != null) {
                android.widget.ImageView mi = new android.widget.ImageView(this);
                mi.setImageBitmap(mb); mi.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP);
                mi.setBackground(gmi); mi.setClipToOutline(true); mi.setContentDescription("Foto da oferta");
                cima.addView(mi, pmi);
            } else {
                TextView sf = texto("sem\nfoto", 14, cinza, false); sf.setGravity(Gravity.CENTER); sf.setBackground(gmi);
                cima.addView(sf, pmi);
            }
            android.widget.LinearLayout info = new android.widget.LinearLayout(this); info.setOrientation(android.widget.LinearLayout.VERTICAL);
            android.widget.LinearLayout l1 = new android.widget.LinearLayout(this); l1.setGravity(Gravity.CENTER_VERTICAL);
            // mesma ordem do cartão: veredito (com sinal), R$/km e R$/h grandes, e uma linha só com app, valor, km e minutos (totais)
            final boolean falta = CartaoOferta.semKm(km) || CartaoOferta.semMin(min);
            final String gH = falta ? null : g;
            TextView nt = texto(CartaoOferta.veredito(g, km, min), 16, Color.WHITE, true); nt.setPadding((int) (10 * d), (int) (3 * d), (int) (10 * d), (int) (3 * d));
            android.graphics.drawable.GradientDrawable gn = new android.graphics.drawable.GradientDrawable(); gn.setColor(corDe(gH)); gn.setCornerRadius(99 * d); nt.setBackground(gn);
            nt.setContentDescription("Corrida " + CartaoOferta.palavra(g).toLowerCase(java.util.Locale.ROOT));
            android.widget.LinearLayout.LayoutParams pnt = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
            l1.addView(nt, pnt);
            info.addView(l1);
            TextView grandes = texto(CartaoOferta.porKmTexto(valor, km) + (CartaoOferta.semKm(km) ? "" : "/km") + "  ·  " + CartaoOferta.porHoraTexto(valor, min) + (CartaoOferta.semMin(min) ? "" : "/h"), 20, falta ? Color.parseColor("#ffd166") : corDoTexto(g), true);
            info.addView(grandes, lpTopo(4));
            info.addView(texto(CartaoOferta.linhaDoHistorico(nomeApp, valor, km, min), 16, cinza2, false));
            final boolean errada = Corrida.tem(erradasLista, t);
            if (errada) info.addView(texto("Leitura errada", 16, vermelho, true));
            String[] isoH = dest.isEmpty() ? null : Oferta.destinoIsolado(dest, o.optDouble("vk", 0), mediaKm);
            if (isoH != null) { TextView si = seloIsolado(isoH, 0.9f); android.widget.LinearLayout.LayoutParams psi = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); psi.topMargin = (int) (4 * d); info.addView(si, psi); }
            android.widget.LinearLayout l4 = new android.widget.LinearLayout(this); l4.setGravity(Gravity.CENTER_VERTICAL);
            l4.addView(texto(hf.format(new java.util.Date(t)), 16, cinza, false));
            if (o.optLong("fim") > 0 || ac) l4.addView(texto(o.optLong("fim") > 0 ? "  · feita" : "  · aceita", 16, azul, true));
            l4.addView(new View(this), new android.widget.LinearLayout.LayoutParams(0, 1, 1f));
            TextView det = texto(abertaT == t ? "Menos ˄" : "Detalhes ˅", 16, cinza2, true); det.setPadding((int) (8 * d), (int) (6 * d), 0, (int) (6 * d));
            det.setOnClickListener(x -> { abertaT = abertaT == t ? 0 : t; abaItem = ""; reabrePainel(); });
            l4.addView(det);
            info.addView(l4);
            cima.addView(info, new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            linha.addView(cima);
            // "Aceitei" / "Aceita ✓": um toque, grande (44 dp), sem abrir Detalhes
            TextView bAc = texto(ac ? "Aceita ✓  (toque para desfazer)" : "Aceitei", 16, ac ? Color.parseColor("#031820") : azul, true); bAc.setGravity(Gravity.CENTER);
            android.graphics.drawable.GradientDrawable gAc = new android.graphics.drawable.GradientDrawable(); gAc.setCornerRadius(99 * d);
            if (ac) gAc.setColor(Color.parseColor("#6dffa0")); else gAc.setStroke((int) (2 * d), azul);
            bAc.setBackground(gAc); bAc.setMinHeight((int) (48 * d));
            bAc.setContentDescription(ac ? "Corrida aceita. Toque para desmarcar" : "Marcar esta corrida como aceita");
            bAc.setOnClickListener(x -> {
                try {
                    if (ac) Oferta.marcaAceita(this, t, false);
                    else { Oferta.marcaAceita(this, t, true); Oferta.muda(this, t, "acEm", System.currentTimeMillis()); Oferta.muda(this, t, "kmAc", kmDaJornada()); }
                    reabrePainel();
                } catch (Throwable x2) { Registro.erro(this, "BolhaService.botaoAceitei", x2); }
            });
            android.widget.LinearLayout.LayoutParams pAc = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pAc.topMargin = (int) (8 * d);
            linha.addView(bAc, pAc);
            // uma faixa de botões embaixo: "Salvar foto" (um toque, grava na galeria) e, com a corrida fechada, "Embarque" e "Destino" (abrem os detalhes; a rua só no botão "Ver rua")
            if (temFoto || (abertaT != t && (!emb.isEmpty() || !dest.isEmpty()))) {
                android.widget.LinearLayout rs = new android.widget.LinearLayout(this);
                if (temFoto) {
                    TextView sv = texto("Salvar foto", 16, Color.parseColor("#031820"), true); sv.setGravity(Gravity.CENTER); sv.setMinHeight((int) (44 * d));
                    android.graphics.drawable.GradientDrawable gs = new android.graphics.drawable.GradientDrawable(); gs.setColor(azul); gs.setCornerRadius(99 * d); sv.setBackground(gs);
                    sv.setContentDescription("Salvar a foto desta corrida na galeria");
                    sv.setOnClickListener(x -> salvaFoto(t));
                    android.widget.LinearLayout.LayoutParams psv = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); psv.rightMargin = (int) (6 * d);
                    rs.addView(sv, psv);
                }
                if (abertaT != t) for (String[] q : new String[][]{{"emb", "Embarque", emb}, {"dest", "Destino", dest}}) {
                    if (q[2].isEmpty()) continue;
                    TextView bq = texto(q[1] + " ›", 16, azul, true); bq.setGravity(Gravity.CENTER); bq.setMinHeight((int) (44 * d));
                    android.graphics.drawable.GradientDrawable gq = new android.graphics.drawable.GradientDrawable(); gq.setStroke((int) d, azul); gq.setCornerRadius(99 * d); bq.setBackground(gq);
                    bq.setContentDescription("emb".equals(q[0]) ? "Ver os dados do embarque" : "Ver os dados do destino");
                    bq.setOnClickListener(x -> { abertaT = t; abaItem = q[0]; reabrePainel(); });
                    android.widget.LinearLayout.LayoutParams pq0 = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); pq0.rightMargin = (int) (6 * d);
                    rs.addView(bq, pq0);
                }
                android.widget.LinearLayout.LayoutParams prs = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); prs.topMargin = (int) (8 * d);
                linha.addView(rs, prs);
            }
            if (abertaT == t) {   // aberta: se compensou, embarque e destino em abas, Marcar, Não aceitei e Leitura errada
                linha.addView(blocoDeCompensou(o, g, o.optString("nota")), lpTopo(10));
                final android.widget.FrameLayout quadro = new android.widget.FrameLayout(this);
                android.widget.LinearLayout.LayoutParams pq = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pq.topMargin = (int) (8 * d);
                java.util.List<String[]> abas2 = new java.util.ArrayList<>();
                if (!emb.isEmpty()) abas2.add(new String[]{"emb", "Embarque"});
                if (!dest.isEmpty()) abas2.add(new String[]{"dest", "Destino"});
                if (abaItem.isEmpty() || abaItem.equals("print")) abaItem = abas2.isEmpty() ? "" : abas2.get(0)[0];
                if (abas2.size() > 1) {
                    android.widget.LinearLayout ab = caixa(Color.parseColor("#000000"), 99 * d); ab.setPadding((int) (3 * d), (int) (3 * d), (int) (3 * d), (int) (3 * d));
                    for (String[] a2 : abas2) {
                        boolean on = abaItem.equals(a2[0]);
                        TextView b2 = texto(a2[1], 13, on ? Color.parseColor("#031820") : claro, true); b2.setGravity(Gravity.CENTER);
                        if (on) { android.graphics.drawable.GradientDrawable g2 = new android.graphics.drawable.GradientDrawable(); g2.setColor(azul); g2.setCornerRadius(99 * d); b2.setBackground(g2); }
                        b2.setOnClickListener(x -> { abaItem = a2[0]; reabrePainel(); });
                        ab.addView(b2, new android.widget.LinearLayout.LayoutParams(0, (int) (34 * d), 1f));
                    }
                    linha.addView(ab, pq);
                }
                if ("emb".equals(abaItem)) {
                    View le = linhaDoEndereco("Embarque", Color.parseColor("#6dffa0"), o.optDouble("bm", 0), o.optDouble("bk", 0), emb, 1f, true); quadro.addView(le);
                } else if ("dest".equals(abaItem)) {
                    View ld = linhaDoEndereco("Destino", Color.parseColor("#3dd5f3"), o.optDouble("vm", 0), o.optDouble("vk", 0), dest, 1f, true); quadro.addView(ld);
                }
                android.widget.LinearLayout.LayoutParams pq2 = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pq2.topMargin = (int) (6 * d);
                linha.addView(quadro, pq2);
                android.widget.LinearLayout bb = new android.widget.LinearLayout(this); bb.setGravity(Gravity.CENTER_VERTICAL);
                TextView mk = texto(o.optLong("fim") > 0 ? "Desmarcar feita" : ac ? "Marcar como feita" : "Marcar como aceita", 16, Color.parseColor("#6dffa0"), true);
                mk.setPadding(0, (int) (10 * d), 0, (int) (4 * d));
                mk.setOnClickListener(x -> {
                    if (o.optLong("fim") > 0) Oferta.muda(this, t, "fim", 0L);
                    else if (ac) Oferta.muda(this, t, "fim", System.currentTimeMillis());
                    else { Oferta.marcaAceita(this, t, true); Oferta.muda(this, t, "acEm", System.currentTimeMillis()); Oferta.muda(this, t, "kmAc", kmDaJornada()); }
                    reabrePainel();
                });
                bb.addView(mk, new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
                if (ac) { TextView dz = texto("Não aceitei", 16, Color.parseColor("#ff8a80"), true); dz.setPadding((int) (12 * d), 0, 0, 0); dz.setOnClickListener(x -> { Oferta.marcaAceita(this, t, false); reabrePainel(); }); bb.addView(dz); }
                linha.addView(bb);
                TextView le = texto(errada ? "Leitura errada ✓  (tocar para desmarcar)" : "Leitura errada", 16, vermelho, true); le.setGravity(Gravity.CENTER); le.setMinHeight((int) (44 * d));
                android.graphics.drawable.GradientDrawable gle = new android.graphics.drawable.GradientDrawable(); gle.setCornerRadius(99 * d); gle.setStroke((int) (errada ? 2 * d : d), vermelho); if (errada) gle.setColor(Color.argb(60, 255, 138, 128)); le.setBackground(gle);
                le.setContentDescription(errada ? "Desmarcar: a leitura desta corrida estava errada" : "Marcar: o app leu esta corrida errado");
                le.setOnClickListener(x -> { CorridaGuarda.marcaErrada(this, t, !errada); Toast.makeText(this, errada ? "Marca tirada" : "Marcada. Fica só neste celular", Toast.LENGTH_SHORT).show(); reabrePainel(); });
                linha.addView(le, lpTopo(8));
            }
            // tocar na corrida: com foto, abre a foto grande; sem foto, mostra os detalhes
            linha.setOnClickListener(x -> {
                if (temFoto) abreFotoDaOferta(t, nomeApp + " · " + reais(valor) + (km > 0 ? " · " + reais(valor / km) + "/km" : "") + (min > 0 ? " · " + reais(valor / min * 60) + "/h" : "") + " · " + Corrida.frase(g));
                else { abertaT = abertaT == t ? 0 : t; abaItem = ""; reabrePainel(); }
            });
            android.widget.LinearLayout.LayoutParams pl = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pl.topMargin = (int) (8 * d);
            l.addView(linha, pl);
            } catch (Throwable t) { Registro.erro(this, "BolhaService.linhaDoHistorico", t); }
        }
        if (lista.size() > mostradas) {
            int faltam = lista.size() - mostradas;
            TextView vm = texto("Ver mais (" + faltam + ")", 14, azul, true); vm.setGravity(Gravity.CENTER); vm.setPadding(0, (int) (12 * d), 0, (int) (12 * d));
            vm.setOnClickListener(x -> { histLimite += 30; reabrePainel(); });
            l.addView(vm);
        }
        if (mostradas == 0) { TextView v = texto("aceitas".equals(abaAtual) ? "Nenhuma corrida aceita ainda. Em Outras, toque em Detalhes e marque a que você aceitou." : "outras".equals(abaAtual) ? "Nenhuma outra corrida. Quando tocar, ela aparece aqui." : "Nenhuma leitura marcada como errada.", 14, cinza2, false); v.setPadding(0, (int) (10 * d), 0, 0); l.addView(v); }
        // embaixo: dois botões; o resto em "Mais opções"
        // 4. Mais opções: fechado, só o botão; aberto, as opções em duas colunas
        java.util.List<TextView> bts = new java.util.ArrayList<>();
        if (maisAberto) {
            bts.add(acao("Comunidade", () -> abreSite("comunidade")));
            if (!LeitorService.ativo) bts.add(acao("Essa corrida vale?", () -> { marca = "#oferta"; tiraPrint(); }));
            bts.add(acao("Ler ganhos", () -> { marca = "#bolha"; tiraPrint(); }));
            // com o chat do passageiro aberto, escreve no campo; senão, copia (as mensagens também aparecem sozinhas quando o chat abre)
            if (!mensagensProntas().isEmpty()) bts.add(acao("Mensagem pronta", () -> escreveMensagem(mensagensProntas().get(0))));
            if (!LeitorService.ativo) bts.add(acao("Foto da tela", () -> { guardar = true; tiraPrint(); }));
            bts.add(acao(leituraSozinha() ? "Leitura: ligada" : "Leitura: desligada", () -> {
                boolean novo = !leituraSozinha(); prefs().edit().putBoolean("autoOferta", novo).apply(); if (!novo) escondeCartao();
                Toast.makeText(this, novo ? "A leitura das ofertas voltou a ser sozinha" : "Leitura desligada", Toast.LENGTH_LONG).show(); reabrePainel();
            }));
            bts.add(acao("Zerar ganhos lidos", () -> {
                android.content.SharedPreferences.Editor e = prefs().edit();
                for (String ap : APPS_LIDOS) { e.remove(ap); e.remove("base_" + ap); e.remove("ult_" + ap); e.remove("acum_" + ap); e.remove("ultEm_" + ap); }
                GanhosHojeGuarda.zera(e); e.putBoolean("zerou", true);   // na próxima abertura o app limpa o valor que mostrava
                e.apply(); salvos.clear(); oferecidos.clear();
                Toast.makeText(this, "Ganhos lidos zerados. A jornada volta a contar a partir da próxima leitura", Toast.LENGTH_LONG).show(); reabrePainel();
            }));
            bts.add(acao("Cartão menor", () -> { float t2 = Math.max(0.6f, prefs().getFloat("cartaoTam", 1f) - 0.1f); prefs().edit().putFloat("cartaoTam", t2).apply(); Toast.makeText(this, "Cartão em " + Math.round(t2 * 100) + "%", Toast.LENGTH_SHORT).show(); }));
            bts.add(acao("Cartão maior", () -> { float t2 = Math.min(1.8f, prefs().getFloat("cartaoTam", 1f) + 0.1f); prefs().edit().putFloat("cartaoTam", t2).apply(); Toast.makeText(this, "Cartão em " + Math.round(t2 * 100) + "%", Toast.LENGTH_SHORT).show(); }));
            bts.add(acao("Ver o cartão", () -> { fechaMenu(); Oferta ex = Oferta.le("UberX\nR$ 22,40\n4 min (1,2 km)\nRua A, 10\n18 min (8,2 km)\nRua B, 20\nAceitar", "Uber", fk, fh, fm); if (ex != null) { appDaVez = "Uber"; mostraCartao(ex); } }));
            bts.add(acao(lp != null && lp.x > m.widthPixels / 2 ? "Aba para a esquerda" : "Aba para a direita", () -> { trocaLado(); reabrePainel(); }));
            bts.add(acao("Cartão no lugar inicial", () -> { prefs().edit().remove("cartaoX").remove("cartaoY").apply(); Toast.makeText(this, "O cartão volta a aparecer no alto, no meio", Toast.LENGTH_SHORT).show(); }));
            bts.add(acao(Coleta.ligada(this) ? "Ajudar a leitura: ligado" : "Ajudar a leitura: desligado", () -> {
                if (Coleta.ligada(this)) {   // desligar não pede nada
                    ColetaConsent.recusaOuDesliga(Coleta.guarda(this));
                    Toast.makeText(this, "Pronto, as ofertas não são mais enviadas", Toast.LENGTH_LONG).show(); reabrePainel();
                } else perguntaColeta();   // ligar só com o "Concordo e ligar" do aviso
            }));
            if (temAvisosBanco()) bts.add(acao(AvisoBancoService.ligado(this) ? "Lançar sozinho pelo banco: ligado" : "Lançar sozinho pelo banco", () -> {
                fechaMenu();
                Toast.makeText(this, "O app só lê avisos de compra e Pix dos bancos. O texto do aviso fica no celular; só o lançamento que você confirmar vai para a sua conta na nuvem. Na tela que abre, toque em \"Meus Gastos\" e ligue a chave.", Toast.LENGTH_LONG).show();
                try { startActivity(new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { Toast.makeText(this, "Não consegui abrir os ajustes de notificações deste celular.", Toast.LENGTH_LONG).show(); }
            }));
            bts.add(acao(mostraDiag ? "Esconder diagnóstico" : "Diagnóstico da leitura", () -> { mostraDiag = !mostraDiag; reabrePainel(); }));
        }
        TextView mais = texto(maisAberto ? "Menos opções ˄" : "Mais opções ˅", 14, cinza2, true); mais.setGravity(Gravity.CENTER); mais.setPadding(0, (int) (12 * d), 0, (int) (12 * d));
        mais.setOnClickListener(x -> { maisAberto = !maisAberto; reabrePainel(); });
        android.widget.LinearLayout.LayoutParams pm0 = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pm0.topMargin = (int) (14 * d);
        android.graphics.drawable.GradientDrawable gm0 = new android.graphics.drawable.GradientDrawable(); gm0.setCornerRadius(12 * d); gm0.setStroke((int) d, bordaCor); mais.setBackground(gm0);
        l.addView(mais, pm0);
        if (!bts.isEmpty()) { android.widget.LinearLayout.LayoutParams pt0 = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (int) (8 * d)); l.addView(new View(this), pt0); }
        for (int k = 0; k < bts.size(); k += 2) {
            android.widget.LinearLayout par = new android.widget.LinearLayout(this);
            android.widget.LinearLayout.LayoutParams a = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); a.rightMargin = (int) (6 * d);
            par.addView(bts.get(k), a);
            if (k + 1 < bts.size()) par.addView(bts.get(k + 1), new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            else par.addView(new View(this), new android.widget.LinearLayout.LayoutParams(0, 1, 1f));
            android.widget.LinearLayout.LayoutParams pp = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pp.bottomMargin = (int) (6 * d);
            l.addView(par, pp);
        }
        // a gaveta: altura da tela toda, colada na borda da aba
        boolean aDireita = lp.x > m.widthPixels / 2;
        android.widget.ScrollView sv = new android.widget.ScrollView(this);
        float r = 22 * d;
        android.graphics.drawable.GradientDrawable fundo = new android.graphics.drawable.GradientDrawable();
        fundo.setColor(Color.parseColor("#0a0a0b")); fundo.setCornerRadii(aDireita ? new float[]{r, r, 0, 0, 0, 0, r, r} : new float[]{0, 0, r, r, r, r, 0, 0});
        fundo.setStroke((int) (2 * d), Color.argb(110, 61, 213, 243));   // linha fina ciano (~40%) separa o painel do app de baixo
        sv.setBackground(fundo); sv.setElevation(12 * d); sv.addView(l);
        if (rolagem > 0) { final int y = rolagem; sv.post(() -> sv.scrollTo(0, y)); }
        int largura = Math.min((int) (m.widthPixels * 0.88f), (int) (380 * d));
        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        // A janela é a tela toda: a gaveta fica de um lado e o resto é uma cortina transparente. Tocar na cortina fecha o painel e o toque
        // NÃO passa para o Uber/99 por baixo (antes, o toque que fechava também apertava o que estava embaixo, até o "Aceitar").
        WindowManager.LayoutParams mp = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, tipo,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        mp.gravity = Gravity.TOP | Gravity.START;
        android.widget.FrameLayout raiz = new android.widget.FrameLayout(this);
        View cortina = new View(this); cortina.setBackgroundColor(Color.argb(70, 0, 0, 0));   // escurece um pouco o app de baixo
        cortina.setOnTouchListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_UP) fechaMenu(); return true; });
        raiz.addView(cortina, new android.widget.FrameLayout.LayoutParams(android.widget.FrameLayout.LayoutParams.MATCH_PARENT, android.widget.FrameLayout.LayoutParams.MATCH_PARENT));
        raiz.addView(sv, new android.widget.FrameLayout.LayoutParams(largura, android.widget.FrameLayout.LayoutParams.MATCH_PARENT, Gravity.TOP | (aDireita ? Gravity.END : Gravity.START)));
        // fechar: tocar fora ou deslizar para o lado da borda
        final float[] x0 = {0};
        sv.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_DOWN) x0[0] = e.getRawX();
            if (e.getAction() == MotionEvent.ACTION_UP) { float dx = e.getRawX() - x0[0]; if ((aDireita && dx > 120 * d) || (!aDireita && dx < -120 * d)) { fechaMenu(); return true; } }
            return false;
        });
        menu = sv; menuRaiz = raiz;
        acordaAba(); h.removeCallbacks(recolhe);
        try { wm().addView(raiz, mp); } catch (Exception e) { menu = null; menuRaiz = null; return; }
        if (painelAnimar) { sv.setTranslationX(aDireita ? largura : -largura); sv.animate().translationX(0).setDuration(220).start(); }
    }

    /** A versão do APK sem o serviço de avisos do banco não mostra o botão. */
    private boolean temAvisosBanco() {
        try { getPackageManager().getServiceInfo(new android.content.ComponentName(this, AvisoBancoService.class), 0); return true; } catch (Exception e) { return false; }
    }

    private View menuRaiz;   // a janela do painel (a gaveta `menu` fica dentro dela)
    private void quitaMenu() { if (menuRaiz != null) { try { wm().removeView(menuRaiz); } catch (Throwable ignorado) { } } menuRaiz = null; menu = null; }
    private void fechaMenu() { quitaMenu(); h.removeCallbacks(recolhe); h.postDelayed(recolhe, Aba.RECOLHE_MS); }

    /** Abre o Meus Gastos num atalho: pausar, encerrar ou a jornada. */
    private void abreSite(String atalho) {
        Intent i = new Intent(this, LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse("https://meugastos.com.br/?atalho=" + atalho + (ini > 0 ? "&ini=" + ini : "") + textoDosGanhos() + (ini <= 0 && atalho.equals("comecar") ? GanhosHojeGuarda.texto(this) : "") + Oferta.texto(this) + AvisoBancoService.texto(this) + Registro.texto(this) + (atalho.equals("pausar") ? "" : Trilha.texto(this, ini)))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); } catch (Throwable t) { Registro.erro(this, "BolhaService.abreSite", t); }
    }

    private static double[] faixa(String t, double[] padrao) {
        if (t == null) return padrao;
        try { String[] p = t.split(","); double a = Double.parseDouble(p[0]), b = Double.parseDouble(p[1]); return a > 0 && b > a ? new double[]{a, b} : padrao; } catch (Exception e) { return padrao; }
    }

    /* ---------- a oferta lida sozinha: o cartão aparece em cima, sem tocar em nada ---------- */
    /** Um retrato 16x16 da tela: se nada mudou, não precisa ler de novo (poupa bateria). */
    private boolean telaMudou(Bitmap b) {
        int[] a = new int[256]; int k = 0;
        for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) { int c = b.getPixel(x * (b.getWidth() - 1) / 15, y * (b.getHeight() - 1) / 15); a[k++] = ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255); }
        int dif = 0; if (assinaturaTela != null) for (int i = 0; i < 256; i++) dif += Math.abs(a[i] - assinaturaTela[i]);
        boolean mudou = assinaturaTela == null || dif > 256 * 18;
        assinaturaTela = a; return mudou;
    }
    private void vigiaOferta() {
        if (ini <= 0 || pausaIni > 0 || olhando || leitor == null || menu != null || !leituraSozinha() || LeitorService.ativo) return;
        Image img = null;
        try { acompanhaGiro(); img = leitor.acquireLatestImage(); } catch (Exception ignorado) { }
        if (img == null) return;
        Bitmap peq;
        try {
            Image.Plane p = img.getPlanes()[0];
            int passo = p.getPixelStride(), linha = p.getRowStride(), w = img.getWidth(), hh = img.getHeight();
            Bitmap larga = Bitmap.createBitmap(linha / passo, hh, Bitmap.Config.ARGB_8888);
            larga.copyPixelsFromBuffer(p.getBuffer());
            Bitmap tela = Bitmap.createBitmap(larga, 0, 0, w, hh); larga.recycle();
            float e = Math.min(1f, 900f / Math.max(w, hh));
            peq = e < 1f ? Bitmap.createScaledBitmap(tela, Math.round(w * e), Math.round(hh * e), true) : tela;
            if (peq != tela) tela.recycle();
        } catch (Exception e) { return; } finally { img.close(); }
        if (!telaMudou(peq)) { peq.recycle(); return; }
        final String appCor = corDoApp(peq);
        olhando = true;
        if (leitorTexto == null) leitorTexto = com.google.mlkit.vision.text.TextRecognition.getClient(com.google.mlkit.vision.text.latin.TextRecognizerOptions.DEFAULT_OPTIONS);
        final Bitmap alvo = peq;
        leitorTexto.process(com.google.mlkit.vision.common.InputImage.fromBitmap(alvo, 0))
            .addOnSuccessListener(t -> { olhando = false; trataTexto(t.getText(), null, appCor, false, alvo); alvo.recycle(); })   // app pela cor: o texto pode corrigir
            .addOnFailureListener(e -> { olhando = false; alvo.recycle(); });
    }
    private final java.util.Map<String, Long> textoAchouEm = new java.util.HashMap<>();
    private String cartaoApp = "", cartao2App = "", appDaVez = "";
    private View cartao2;
    private final Runnable someCartao2 = this::escondeCartao2;
    private void escondeCartao2() { h.removeCallbacks(someCartao2); if (cartao2 != null) { try { wm().removeView(cartao2); } catch (Exception ignorado) { } cartao2 = null; cartao2App = ""; } }
    private long imagemEm = 0; private boolean lendoImagem = false;
    /** Foto da tela (Android 11+, pela acessibilidade) recortada em cada janela de app de corrida, lida com o leitor de texto. */
    static void lePorImagem(java.util.List<android.graphics.Rect> areas, java.util.List<String> apps) {
        BolhaService b = eu; if (b == null || android.os.Build.VERSION.SDK_INT < 30) return;
        b.h.post(() -> b.fotoEle(areas, apps));
    }
    private void fotoEle(java.util.List<android.graphics.Rect> areas, java.util.List<String> apps) {
        long ag = System.currentTimeMillis();
        if (lendoImagem || ag - imagemEm < 700 || pausaIni > 0 || !leituraSozinha() || menu != null) return;
        lendoImagem = true; imagemEm = ag;
        h.postDelayed(() -> lendoImagem = false, 4000);   // trava de segurança
        LeitorService.foto(tela -> {
            if (tela == null) { lendoImagem = false; return; }
            try {
                if (leitorTexto == null) leitorTexto = com.google.mlkit.vision.text.TextRecognition.getClient(com.google.mlkit.vision.text.latin.TextRecognizerOptions.DEFAULT_OPTIONS);
                final int[] faltam = {0};
                java.util.List<Bitmap> cortes = new java.util.ArrayList<>(); java.util.List<String> nomes = new java.util.ArrayList<>(); java.util.List<Boolean> daJanela = new java.util.ArrayList<>();
                for (int k = 0; k < areas.size() && k < 3; k++) {
                    android.graphics.Rect r = new android.graphics.Rect(areas.get(k));
                    if (!r.intersect(0, 0, tela.getWidth(), tela.getHeight()) || r.width() < 100 || r.height() < 100) continue;
                    Bitmap c = Bitmap.createBitmap(tela, r.left, r.top, r.width(), r.height());
                    float e = Math.min(1f, 1500f / Math.max(c.getWidth(), c.getHeight()));   // com 1100 a letra miúda ficava menor que os 16 pontos que o leitor de texto pede
                    Bitmap p = e < 1f ? Bitmap.createScaledBitmap(c, Math.round(c.getWidth() * e), Math.round(c.getHeight() * e), true) : c;
                    if (p != c) c.recycle();
                    cortes.add(p); nomes.add(apps.get(k) != null ? apps.get(k) : corDoApp(p)); daJanela.add(apps.get(k) != null);   // sem pacote: o nome vem da cor
                }
                tela.recycle();
                if (cortes.isEmpty()) { lendoImagem = false; return; }
                faltam[0] = cortes.size();
                for (int k = 0; k < cortes.size(); k++) {
                    final Bitmap alvo = cortes.get(k); final String app = nomes.get(k); final boolean doPacote = daJanela.get(k);
                    leitorTexto.process(com.google.mlkit.vision.common.InputImage.fromBitmap(alvo, 0))
                        .addOnSuccessListener(t -> {
                            String tx = t.getText();
                            if (Oferta.pareceOferta(tx)) { LeitorService.ultimoLido = "[imagem " + app + "]\n" + tx; trataTexto(tx, null, app, doPacote, alvo); }
                            else if (ini > 0 && app != null && menu == null) {
                                // sem oferta: os ganhos do dia ficam no alto do mapa ("R$22,80" no 99). Lê só o terço de cima da foto.
                                StringBuilder alto = new StringBuilder();
                                for (com.google.mlkit.vision.text.Text.TextBlock bl : t.getTextBlocks()) { android.graphics.Rect bb = bl.getBoundingBox(); if (bb != null && bb.top < alvo.getHeight() * 0.3) alto.append(bl.getText()).append('\n'); }
                                if (alto.indexOf("R$") >= 0) achaGanhoTexto(alto.toString(), app);
                            }
                            alvo.recycle(); if (--faltam[0] <= 0) lendoImagem = false;
                        })
                        .addOnFailureListener(x -> { alvo.recycle(); if (--faltam[0] <= 0) lendoImagem = false; });
                }
            } catch (Exception x) { lendoImagem = false; }
        });
    }
    private long ultimaOfertaT = 0, ofertaVistaEm = 0; private boolean ultimaAceita = false;
    private String ultimaOfertaApp = "";
    private final AceitaAuto aceitaAuto = new AceitaAuto();   // decide sozinho se a última oferta foi aceita (AceitaAuto.java)
    /**
     * Tela de navegação ou corrida em andamento de um app de corrida. Não vira oferta, foto nem coleta.
     * Aceita automática: se uma oferta DESTE MESMO app foi vista há até 90 s e antes dela não havia navegação nesse app
     * (se havia, a corrida em andamento era outra), a oferta é marcada como aceita.
     */
    private void trataNavegacao(String texto, String app, boolean daJanela) {
        long ag = System.currentTimeMillis();
        if (cartao != null && app != null && app.equals(cartaoApp) && ag - ofertaVistaEm > 1500) escondeCartao();   // a oferta deste app saiu da tela
        if (cartao2 != null && app != null && app.equals(cartao2App) && ag - ofertaVistaEm > 1500) escondeCartao2();
        long marcar = aceitaAuto.navegacao(app, daJanela, ag);   // a última oferta do mesmo app, até 90 s depois, sem outra no meio
        boolean marcador = !ultimaAceita && ultimaOfertaT > 0 && app != null && app.equals(ultimaOfertaApp) && ag - ultimaOfertaEm < 120000 && pareceAceita(texto);   // "a caminho do passageiro" etc., como já era
        if (marcar > 0 || marcador) { ultimaAceita = true; aceitaAuto.jaMarcada(ultimaOfertaT); Oferta.marcaAceita(this, ultimaOfertaT, true); Oferta.muda(this, ultimaOfertaT, "acEm", ag); Oferta.muda(this, ultimaOfertaT, "kmAc", kmDaJornada()); }
    }
    /**
     * Uma tela lida (pelo print ou pela acessibilidade): é oferta? foi aceita? mostra os ganhos? foto = só no print.
     * daJanela: o app veio do pacote da janela (vale ele); false quando veio da cor da foto (aí o texto da oferta corrige o nome).
     */
    private void trataTexto(String texto, String topo, String app, boolean daJanela, Bitmap foto) {
        if (pausaIni > 0) return;
        // navegação / corrida em andamento DENTRO do Uber ou 99: não é oferta. Sem entrada, sem foto, sem coleta; só confere se a oferta anterior do mesmo app foi aceita
        try { if (Navegacao.telaDeNavegacao(texto)) { trataNavegacao(texto, app, daJanela); return; } } catch (Throwable t) { Registro.erro(this, "trataNavegacao", t); }
        Oferta o = leituraSozinha() ? Oferta.le(texto, app, daJanela, fk, fh, fm) : null;
        if (o != null && (o.valor <= 0 || o.km <= 0 || o.min <= 0)) o = null;   // só vira entrada com valor, km e minutos de verdade
        // app adivinhado pela cor (amarelo = 99, senão Uber): se o texto da oferta disser outro, vale o texto (no cartão, no histórico e na coleta)
        if (o != null && !daJanela && o.app != null && !o.app.isEmpty()) app = o.app;
        // a leitura pelo texto é exata; a da foto erra às vezes. Se o texto achou oferta deste app há pouco, a foto não manda
        if (o != null && foto == null && app != null) textoAchouEm.put(app, System.currentTimeMillis());
        if (o != null && foto != null && app != null && System.currentTimeMillis() - textoAchouEm.getOrDefault(app, 0L) < 5000) o = null;
        if (o != null && texto != null) Coleta.manda(this, app, foto != null ? "imagem" : "texto", o, texto);   // "Ajudar a melhorar a leitura": só oferta reconhecida, e a Coleta tira rua, número e CEP do texto
        if (o == null) {
            // parece oferta (tem R$ e min ou km) e a conta não entendeu: guarda para o diagnóstico
            if (texto != null && texto.contains("R$") && Oferta.PAR.matcher(texto).find()) { falhas.addFirst(app + " · " + new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.ROOT).format(new java.util.Date()) + "\n" + texto); while (falhas.size() > 4) falhas.removeLast(); }
            // some só quando a oferta saiu da tela de verdade (1,5 s sem ela), não num quadro da animação
            if (cartao != null && (foto != null || app == null || app.equals(cartaoApp)) && ++semOferta >= 2 && System.currentTimeMillis() - ofertaVistaEm > 1500) escondeCartao();
            if (cartao2 != null && app != null && app.equals(cartao2App) && System.currentTimeMillis() - ofertaVistaEm > 1500) escondeCartao2();
            // a tela de "a caminho do passageiro" logo depois de uma oferta: ela foi aceita
            if (ultimaOfertaT > 0 && !ultimaAceita && System.currentTimeMillis() - ultimaOfertaEm < 120000 && pareceAceita(texto)) { ultimaAceita = true; aceitaAuto.jaMarcada(ultimaOfertaT); Oferta.marcaAceita(this, ultimaOfertaT, true); Oferta.muda(this, ultimaOfertaT, "acEm", System.currentTimeMillis()); Oferta.muda(this, ultimaOfertaT, "kmAc", kmDaJornada()); }
            if (topo != null && menu == null && ini > 0) achaGanhoTexto(topo, app);   // o total do dia, no topo do mapa
            return;
        }
        semOferta = 0; ofertaVistaEm = System.currentTimeMillis(); appDaVez = app == null ? o.app : app;
        if (o.assinatura().equals(ultimaOferta) && System.currentTimeMillis() - ultimaOfertaEm < 90000) {
            // a mesma corrida continua na tela: só renova o prazo da aceita automática
            ultimaOfertaEm = System.currentTimeMillis(); aceitaAuto.ofertaContinua(ultimaOfertaEm);
            return;   // UM cartão por oferta nova: a mesma oferta lida de novo (quadro piscando, cartão fechado pelo tempo ou pelo X) nunca faz o cartão voltar
        }
        ultimaOferta = o.assinatura(); ultimaOfertaEm = System.currentTimeMillis(); ultimaOfertaT = o.t; ultimaAceita = false; ofertaNaTela = o; fechouNoX = "";
        ultimaOfertaApp = appDaVez;   // a aceita automática só liga esta oferta à navegação do MESMO app
        aceitaAuto.ofertaNova(ultimaOfertaT, appDaVez, ultimaOfertaEm, daJanela);   // desde aqui a tela de navegação do mesmo app, em até 90 s, marca ESTA oferta
        if (locEm > 0 && System.currentTimeMillis() - locEm < 180000) { o.lat = lat; o.lng = lng; }
        boolean espera = false;   // true: o cartão só entra depois da foto (ou em 0,35 s), para a nossa foto não sair com o cartão em cima
        if (foto != null) guardaFotoDaOferta(foto, o.t, 0);
        else {
            // a foto pela acessibilidade (Android 11+), recortada na janela do app (sem barra de status nem app do lado)
            final long tf = o.t; final Oferta of = o; final String appFoto = appDaVez;
            try {
                espera = LeitorService.fotoDoApp(appFoto, (b, larguraTela) -> {
                    try { if (b != null) { guardaFotoDaOferta(b, tf, larguraTela); b.recycle(); } } catch (Throwable t) { Registro.erro(this, "foto.guarda", t); }
                    mostraCartaoDepoisDaFoto(tf, of);
                });
            } catch (Throwable t) { Registro.erro(this, "foto.pede", t); espera = false; }
            if (espera) { cartaoEsperaT = tf; h.postDelayed(() -> mostraCartaoDepoisDaFoto(tf, of), 350); }
        }
        Oferta.guarda(this, o); if (!espera) mostraCartao(o);
        if (menu != null) { fechaMenu(); abreMenu(); }   // com o painel aberto, a corrida nova já entra na lista
    }
    private static final String[] ACEITA = {"a caminho", "buscar passageiro", "buscando passageiro", "indo buscar", "iniciar viagem", "iniciar corrida", "aguardando passageiro", "você chegou", "voce chegou", "chegou ao local", "cheguei", "deslize para iniciar", "rumo ao embarque", "embarque em"};
    private boolean pareceAceita(String texto) { String b = semAcento(texto); for (String k : ACEITA) if (b.contains(semAcento(k))) return true; return false; }
    /** A foto da oferta (pequena), para ver depois no painel. Guarda só as 60 mais novas. */
    private long cartaoEsperaT = 0;   // a oferta (t) cujo cartão espera a foto; 0 = nenhum
    /** Entra o cartão da oferta t, uma vez só (vale a foto pronta ou o prazo de 0,35 s, o que vier primeiro). */
    private void mostraCartaoDepoisDaFoto(long t, Oferta o) {
        if (cartaoEsperaT != t) return;
        cartaoEsperaT = 0;
        try { mostraCartao(o); } catch (Throwable x) { Registro.erro(this, "foto.mostraCartao", x); }
    }
    /** larguraTela: largura da foto da TELA inteira (0 = a da própria foto). A escala vem dela, então um recorte nunca guarda mais pixels que a tela inteira. */
    private void guardaFotoDaOferta(Bitmap b, long t, int larguraTela) {
        try {
            java.io.File dir = new java.io.File(getFilesDir(), "ofertas"); dir.mkdirs();
            float e = FotoRecorte.escala(larguraTela > 0 ? larguraTela : b.getWidth());
            Bitmap pq = e < 1f ? Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * e)), Math.max(1, Math.round(b.getHeight() * e)), true) : b;
            try (java.io.FileOutputStream f = new java.io.FileOutputStream(new java.io.File(dir, t + ".jpg"))) { pq.compress(Bitmap.CompressFormat.JPEG, 60, f); }
            if (pq != b) pq.recycle();
            java.io.File[] fs = dir.listFiles();
            if (fs != null && fs.length > 60) { java.util.Arrays.sort(fs, (x, y) -> Long.compare(x.lastModified(), y.lastModified())); for (int i = 0; i < fs.length - 60; i++) fs[i].delete(); }
        } catch (Throwable x) { Registro.erro(this, "guardaFotoDaOferta", x); }
    }
    private int corDe(String c) { return "otima".equals(c) ? Color.parseColor("#1b7f3b") : "ruim".equals(c) ? Color.parseColor("#b3261e") : "mediana".equals(c) ? Color.parseColor("#946400") : Color.parseColor("#33415c"); }
    private String reais(double v) { return v < 0 ? "—" : "R$ " + String.format(new java.util.Locale("pt", "BR"), "%,.2f", v); }
    /** O cartão no topo da tela: a nota (ótima, mediana, ruim) e os três números coloridos. Toques fora dele vão para o app de corrida. */
    /** Aparência escolhida no app (Leitor de corridas › Aparência do cartão): modelo|informações|tamanho|opacidade. */
    private String[] aparencia() {
        String[] c = prefs().getString("cv", "").split("\\|", -1);
        String modelo = c.length > 0 && !c[0].isEmpty() ? c[0] : "fino", info = c.length > 1 && !c[1].isEmpty() ? c[1] : "km,hora,min";
        String tam = c.length > 2 && !c[2].isEmpty() ? c[2] : "100", alfa = c.length > 3 && !c[3].isEmpty() ? c[3] : "96";
        String tema = c.length > 4 && !c[4].isEmpty() ? c[4] : "padrao";
        return new String[]{modelo, "," + info + ",", tam, alfa, tema};
    }
    private static String semAcento(String t) { return java.text.Normalizer.normalize(t == null ? "" : t, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(java.util.Locale.ROOT); }
    /** O bairro evitado que aparece no embarque ou no destino da oferta (ou vazio). */
    private String bairroEvitado(Oferta o) {
        String lugares = semAcento(o.embarque + " | " + o.destino);
        for (String b : prefs().getString("be", "").split(";")) { String n = semAcento(b).trim(); if (n.length() >= 3 && lugares.contains(n)) return b.trim(); }
        return "";
    }
    /** A média dos km de viagem das ofertas que tocaram (as guardadas, ao menos 5), para o selo "Destino longe". 0 se ainda não há. */
    private double mediaViagemKm() {
        try {
            org.json.JSONArray a = new org.json.JSONArray(prefs().getString("ofertas", "[]"));
            double soma = 0; int n = 0;
            for (int i = 0; i < a.length(); i++) { double v = a.getJSONObject(i).optDouble("vk", 0); if (v > 0) { soma += v; n++; } }
            return n >= 5 ? soma / n : 0;
        } catch (Exception e) { return 0; }
    }
    /** O selo âmbar "Destino isolado: Estrada" (ou "Destino longe: 45 km de viagem; a média é 12 km"). */
    private TextView seloIsolado(String[] iso, float esc) {
        float d = getResources().getDisplayMetrics().density;
        TextView t = texto(iso[0] + ": " + iso[1], 13 * esc, Color.parseColor("#ffd166"), true);
        t.setPadding((int) (10 * d), (int) (4 * d), (int) (10 * d), (int) (4 * d));
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor(Color.parseColor("#1a1b1e")); g.setStroke((int) (1.5f * d), Color.parseColor("#ffd166")); g.setCornerRadius(8 * d); t.setBackground(g);
        return t;
    }
    /**
     * O cartão no topo da tela, para ler de relance. De cima para baixo: o veredito grande (Boa, Média ou Ruim) com Aceitei e fechar,
     * os dois números grandes (R$/km e R$/hora) e uma linha pequena com o resto (app, valor, km, minutos, nota, sobra).
     * Um toque no cartão abre "Detalhes" (R$ por minuto, Salvar foto, Leitura errada, Abrir na aba); outro toque fecha.
     * Arrastar muda o lugar. Do jeito que o motorista escolheu: moldura, pintado ou fino. Toques fora dele vão para o app de corrida.
     * Os textos vêm de CartaoOferta (testado fora do Android). Não lê nem abre Waze ou Maps.
     */
    private void mostraCartao(final Oferta o) {
        String daVez = appDaVez == null || appDaVez.isEmpty() ? o.app : appDaVez;
        // um cartão só, sempre no mesmo lugar: a oferta nova (de qualquer app) troca a anterior
        escondeCartao();
        cartaoApp = daVez == null ? "" : daVez;
        final float d = getResources().getDisplayMetrics().density;
        String[] ap = aparencia(); String modelo = ap[0], info = ap[1];
        float e0 = 1f; int alfa = 245;
        try { e0 = Math.max(0.85f, Math.min(1.8f, Integer.parseInt(ap[2]) / 100f * prefs().getFloat("cartaoTam", 1f))); alfa = 255; } catch (Exception ignorado) { }
        final float esc = e0;
        final boolean falta = CartaoOferta.semKm(o.km) || CartaoOferta.semMin(o.min);   // leitura incompleta: sem veredito, sem número enganoso
        final String notaCartao = falta ? null : o.geral;
        final int cor = corDe(notaCartao);
        final int amarelo = Color.parseColor("#ffd166");
        cartaoT = o.t; cartaoAberto = false;
        // compacto por padrão: ~70% da tela (nunca menos de 280 dp, para caber a linha com letra de 16 sp), no topo
        final int larguraCartao = Math.min(medidas().widthPixels - (int) (16 * d), Math.max((int) (280 * d), (int) (medidas().widthPixels * 0.70f)));
        final boolean pintado = "pintado".equals(modelo), fino = "fino".equals(modelo);
        final float escC = Math.min(esc, 1.15f);   // a letra da faixa não cresce demais (o mínimo é 16 sp)
        final int toque = (int) (44f * d);   // botões que o dedo acerta com o carro parado
        final android.widget.LinearLayout c = new android.widget.LinearLayout(this);
        c.setOrientation(android.widget.LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable fundo = new android.graphics.drawable.GradientDrawable();
        // tema do cartão (Aparência do cartão): só muda a moldura, o fundo e o halo; a nota e os números seguem as mesmas cores
        String tema = "padrao"; try { tema = aparencia()[4]; } catch (Throwable ignorado) { }
        int base = pintado ? cor : Color.parseColor("#0a0a0b");
        int corMoldura = cor, corHalo = Color.argb(77, 61, 213, 243), espMoldura = (int) ((fino ? 2 : 3) * d);
        if (!pintado) {
            if ("neon".equals(tema)) { base = Color.parseColor("#05070a"); corHalo = Color.argb(140, Color.red(cor), Color.green(cor), Color.blue(cor)); espMoldura = (int) (3 * d); }
            else if ("vidro".equals(tema)) { base = Color.parseColor("#1a2a47"); corMoldura = Color.parseColor("#bcd7ff"); corHalo = Color.argb(70, 190, 215, 255); }
            else if ("carbono".equals(tema)) { base = Color.parseColor("#0d0f12"); corMoldura = Color.parseColor("#4a515c"); corHalo = Color.argb(90, Color.red(cor), Color.green(cor), Color.blue(cor)); }
            else if ("radar".equals(tema)) { base = Color.parseColor("#04121a"); corMoldura = Color.parseColor("#3dd5f3"); corHalo = Color.argb(110, 61, 213, 243); }
        } else if (!"padrao".equals(tema)) { corHalo = Color.argb(110, Color.red(cor), Color.green(cor), Color.blue(cor)); }
        fundo.setColor(Color.rgb(Color.red(base), Color.green(base), Color.blue(base))); fundo.setCornerRadius(14 * d);   // fundo sólido, sem transparência
        if (!pintado) fundo.setStroke(espMoldura, corMoldura);
        // halo por fora: separa o cartão do app de baixo (ciano fino no padrão)
        android.graphics.drawable.GradientDrawable halo = new android.graphics.drawable.GradientDrawable();
        halo.setColor(corHalo); halo.setCornerRadius(17 * d);
        android.graphics.drawable.LayerDrawable camadas = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[]{halo, fundo});
        int hl = (int) (3 * d); camadas.setLayerInset(1, hl, hl, hl, hl);
        c.setBackground(camadas); c.setElevation(10 * d);
        c.setPadding(hl + (int) (12 * d), hl + (int) ((fino ? 1 : 3) * d), hl + (int) (4 * d), hl + (int) ((fino ? 1 : 3) * d));

        // 1. a faixa: veredito com sinal, R$/km, R$/h e o fechar. Só isto aparece até o toque.
        android.widget.LinearLayout l1 = new android.widget.LinearLayout(this); l1.setGravity(Gravity.CENTER_VERTICAL);
        String palavra = CartaoOferta.palavra(o.geral);
        TextView tVer = texto(CartaoOferta.veredito(o.geral, o.km, o.min), CartaoOferta.letra(17, escC), pintado ? Color.WHITE : falta ? amarelo : corDoTexto(o.geral), true);   // sinal (▲ ◆ ▼) junto da cor
        tVer.setSingleLine(true);
        tVer.setContentDescription(falta ? "Leitura incompleta: " + CartaoOferta.faltou(o.km, o.min) : "Corrida " + palavra.toLowerCase(java.util.Locale.ROOT));
        l1.addView(tVer, new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT));
        TextView tKm = texto(CartaoOferta.semKm(o.km) ? "faltou km" : reais(o.porKm) + "/km", CartaoOferta.letra(16, escC), CartaoOferta.semKm(o.km) ? amarelo : corDaMedida(o.cKm, pintado), true);
        TextView tHora = texto(CartaoOferta.semMin(o.min) ? "faltou min" : reais(o.porHora) + "/h", CartaoOferta.letra(16, escC), CartaoOferta.semMin(o.min) ? amarelo : corDaMedida(o.cHora, pintado), true);
        tKm.setSingleLine(true); tHora.setSingleLine(true);
        android.widget.LinearLayout.LayoutParams pkm = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); pkm.leftMargin = (int) (8 * d);
        android.widget.LinearLayout.LayoutParams phr = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); phr.leftMargin = (int) (4 * d);
        l1.addView(tKm, pkm); l1.addView(tHora, phr);
        TextView x = new TextView(this); x.setText("✕"); x.setTextColor(Color.WHITE); x.setTextSize(18); x.setGravity(Gravity.CENTER);
        x.setContentDescription("Fechar o cartão");
        x.setOnClickListener(v -> { fechouNoX = ultimaOferta == null ? "" : ultimaOferta; escondeCartao(); });   // fechou no X: não volta para esta corrida
        l1.addView(x, new android.widget.LinearLayout.LayoutParams((int) (40 * d), (int) (40 * d)));
        c.addView(l1);

        // 2. o que só aparece ao tocar: Aceitei, avisos, total, detalhes
        final android.widget.LinearLayout exp = new android.widget.LinearLayout(this); exp.setOrientation(android.widget.LinearLayout.VERTICAL); exp.setVisibility(View.GONE);
        final boolean[] ac = {aceitaGuardada(o.t)};
        final TextView bAc = new TextView(this);
        bAc.setGravity(Gravity.CENTER); bAc.setTypeface(null, android.graphics.Typeface.BOLD); bAc.setTextSize(CartaoOferta.letra(16, escC));
        bAc.setMinHeight(toque); bAc.setPadding((int) (22 * d), 0, (int) (22 * d), 0);
        pintaAceitei(bAc, ac[0], pintado, d);
        bAc.setOnClickListener(v -> {   // o mesmo "Aceitei" da aba: marca esta corrida como aceita (ou desmarca)
            try {
                boolean novo = !ac[0];
                Oferta.marcaAceita(this, o.t, novo);
                if (novo) { Oferta.muda(this, o.t, "acEm", System.currentTimeMillis()); Oferta.muda(this, o.t, "kmAc", kmDaJornada()); if (o.t == ultimaOfertaT) { ultimaAceita = true; aceitaAuto.jaMarcada(o.t); } }
                ac[0] = novo; pintaAceitei(bAc, novo, pintado, d);
                renovaPrazoDoCartao();
            } catch (Throwable e) { Registro.erro(this, "BolhaService.aceiteiNoCartao", e); }
        });
        exp.addView(bAc, lpTopo(4));
        String evitado = bairroEvitado(o);
        if (!evitado.isEmpty()) exp.addView(texto("⚠ Bairro evitado: " + evitado, CartaoOferta.letra(16, escC), pintado ? Color.WHITE : Color.parseColor("#ff8a80"), true), lpTopo(4));
        String[] iso = Oferta.destinoIsolado(o.destino, o.viagemKm, mediaViagemKm());   // destino isolado (zona rural, estrada, sem saída) ou bem mais longe que a média
        if (iso != null) exp.addView(texto("⚠ " + iso[0] + ": " + iso[1], CartaoOferta.letra(16, escC), pintado ? Color.WHITE : Color.parseColor("#ffd166"), true), lpTopo(4));
        // o total da corrida ("Total" = busca + viagem): ganho, km e minutos
        exp.addView(texto(CartaoOferta.total(o.valor, o.km, o.min), CartaoOferta.letra(16, escC), falta && !pintado ? amarelo : Color.WHITE, true), lpTopo(4));
        final android.widget.LinearLayout det = new android.widget.LinearLayout(this); det.setOrientation(android.widget.LinearLayout.VERTICAL);
        exp.addView(det, lpTopo(4));
        c.addView(exp, lpTopo(0));

        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        final int largura = larguraCartao;
        // IN_SCREEN: o lugar do cartão conta a partir do topo da tela de verdade (não pula quando o Uber mostra ou esconde a barra de cima)
        final WindowManager.LayoutParams cp = new WindowManager.LayoutParams(largura, WindowManager.LayoutParams.WRAP_CONTENT, tipo,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        // sempre no mesmo lugar: onde a pessoa deixou arrastando (ou no alto, no meio)
        cp.gravity = Gravity.TOP | Gravity.LEFT;
        cp.x = prefs().getInt("cartaoX", naDireita ? (int) (4 * d) : medidas().widthPixels - largura - (int) (4 * d));   // padrão: no alto, no lado oposto ao da aba (fora do centro) cp.y = prefs().getInt("cartaoY", (int) (28 * d));
        cp.x = Math.max(0, Math.min(cp.x, medidas().widthPixels - largura)); cp.y = Math.max(0, Math.min(cp.y, medidas().heightPixels - (int) (80 * d)));
        // zona segura: o cartão não desce até o "Aceitar" do Uber/99 (embaixo); se já está grande, sobe
        final Runnable guardaZona = () -> { c.measure(View.MeasureSpec.makeMeasureSpec(largura, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)); cp.y = Aba.cartaoY(cp.y, c.getMeasuredHeight(), medidas().heightPixels, d); };
        guardaZona.run();
        // um toque no cartão abre ou fecha os detalhes
        final boolean[] aberto = {false};
        final Runnable alterna = () -> {
            aberto[0] = !aberto[0]; cartaoAberto = aberto[0];
            if (aberto[0]) { preencheDetalhes(det, o, escC, pintado, d, toque, ac); exp.setVisibility(View.VISIBLE); } else exp.setVisibility(View.GONE);
            renovaPrazoDoCartao();
            guardaZona.run();   // com os detalhes abertos o cartão cresce: sobe para não cobrir o "Aceitar"
            try { wm().updateViewLayout(c, cp); } catch (Exception ignorado) { }
        };
        // arrastar o cartão muda o lugar dele, e o lugar fica guardado para os próximos
        final float[] ini2 = new float[4]; final boolean[] mexeu = {false};
        c.setOnTouchListener((v, ev) -> {
            switch (ev.getActionMasked()) {
                case android.view.MotionEvent.ACTION_DOWN: ini2[0] = ev.getRawX(); ini2[1] = ev.getRawY(); ini2[2] = cp.x; ini2[3] = cp.y; mexeu[0] = false; h.removeCallbacks(someCartao); return true;
                case android.view.MotionEvent.ACTION_MOVE:
                    float dx = ev.getRawX() - ini2[0], dy = ev.getRawY() - ini2[1];
                    if (Math.abs(dx) + Math.abs(dy) > 12 * d) mexeu[0] = true;
                    if (mexeu[0]) { cp.x = (int) (ini2[2] + dx); cp.y = (int) Math.max(0, ini2[3] + dy); try { wm().updateViewLayout(c, cp); } catch (Exception ignorado) { } }
                    return true;
                case android.view.MotionEvent.ACTION_UP: case android.view.MotionEvent.ACTION_CANCEL:
                    if (mexeu[0]) { cp.x = Math.max(0, Math.min(cp.x, medidas().widthPixels - largura)); guardaZona.run(); try { wm().updateViewLayout(c, cp); } catch (Exception ignorado) { } prefs().edit().putInt("cartaoX", cp.x).putInt("cartaoY", cp.y).apply(); Toast.makeText(this, "Pronto: o cartão vai aparecer sempre aqui", Toast.LENGTH_SHORT).show(); }
                    else if (ev.getActionMasked() == android.view.MotionEvent.ACTION_UP) alterna.run();   // só tocou, não arrastou
                    renovaPrazoDoCartao();
                    return true;
            }
            return false;
        });
        cartao = c;
        try { wm().addView(c, cp); } catch (Exception e) { cartao = null; return; }
        renovaPrazoDoCartao();
    }
    /** O cartão sai sozinho em poucos segundos (6 s; 15 s com os detalhes abertos); cada toque nele renova o prazo. */
    private void renovaPrazoDoCartao() { h.removeCallbacks(someCartao); h.postDelayed(someCartao, CartaoOferta.prazoMs(cartaoAberto)); }
    private long cartaoT = 0; private boolean cartaoAberto = false;
    /** A cor do número: verde só para ótima, amarelo para mediana, vermelho claro para ruim; tudo branco no cartão pintado. */
    private int corDaMedida(String c, boolean pintado) { return pintado ? Color.WHITE : "mediana".equals(c) ? Color.parseColor("#ffd166") : "otima".equals(c) ? Color.parseColor("#6dffa0") : Color.parseColor("#ff8a80"); }
    /** "▲ R$ 2,38/km": o sinal e o valor grandes, a unidade pequena e clara ao lado. O tamanho encolhe (até 16 sp) para caber na coluna, mesmo com a letra grande do sistema: nunca corta. */
    private TextView numeroGrande(String valor, String medida, int cor, float esc, boolean fino, boolean pintado, String simbolo, int larguraPx) {
        String frente = simbolo + " " + valor;
        float sp = (fino ? 24 : 30) * esc;
        android.util.DisplayMetrics dm = getResources().getDisplayMetrics();
        android.graphics.Paint p = new android.graphics.Paint(); p.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        while (sp > CartaoOferta.LETRA_MINIMA_SP) {
            p.setTextSize(android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP, sp, dm));
            if (p.measureText(frente) + 0.55f * p.measureText(medida) <= larguraPx) break;
            sp -= 1f;
        }
        android.text.SpannableString s = new android.text.SpannableString(frente + medida);
        s.setSpan(new android.text.style.RelativeSizeSpan(0.55f), frente.length(), s.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        s.setSpan(new android.text.style.ForegroundColorSpan(Color.parseColor("#ffffff")), frente.length(), s.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        TextView t = texto("", Math.max(CartaoOferta.LETRA_MINIMA_SP, sp), cor, true); t.setText(s); return t;
    }
    /** O botão Aceitei do cartão: cheio em ciano antes de tocar; depois "Aceita ✓", só com contorno (toque de novo desmarca). */
    private void pintaAceitei(TextView b, boolean aceita, boolean pintado, float d) {
        int ciano = Color.parseColor("#3dd5f3");
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setCornerRadius(99 * d);
        if (aceita) { g.setStroke((int) (2 * d), pintado ? Color.WHITE : ciano); b.setTextColor(pintado ? Color.WHITE : ciano); b.setText("Aceita ✓"); }
        else { g.setColor(ciano); b.setTextColor(Color.parseColor("#031820")); b.setText("Aceitei"); }
        b.setBackground(g);
        b.setContentDescription(aceita ? "Corrida aceita. Toque para desmarcar" : "Marcar esta corrida como aceita");
    }
    /** Esta corrida (pelo horário em que tocou) já está marcada como aceita? */
    private boolean aceitaGuardada(long t) {
        try {
            org.json.JSONArray a = new org.json.JSONArray(prefs().getString("ofertas", "[]"));
            for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optLong("t") == t) return a.getJSONObject(i).optBoolean("ac");
        } catch (Exception ignorado) { }
        return false;
    }
    /** Os detalhes do cartão: R$ por minuto e três botões (Salvar foto, Leitura errada, Abrir na aba), os mesmos da aba. */
    private void preencheDetalhes(final android.widget.LinearLayout det, final Oferta o, final float esc, final boolean pintado, final float d, final int toque, final boolean[] ac) {
        det.removeAllViews();
        // o que saiu da frente do cartão: app, nota do passageiro, o que sobra depois do custo do carro, de onde vem o km e o R$ por minuto
        double sobra = Double.NaN;
        if (aparencia()[1].contains(",lucro,")) { double ck = 0; try { ck = Double.parseDouble(prefs().getString("ck", "0")); } catch (Exception ignorado) { } sobra = CartaoOferta.sobra(o.valor, o.km, ck); }
        String app = cartaoApp.isEmpty() ? "" : nomeDoApp(cartaoApp.toLowerCase(java.util.Locale.ROOT));
        String miudo = CartaoOferta.miudo(app, 0, 0, 0, o.nota, sobra);
        if (!miudo.isEmpty()) det.addView(texto(miudo, CartaoOferta.letra(16, esc), Color.WHITE, false));
        String comp = CartaoOferta.composicao(o.buscaKm, o.viagemKm);
        if (!comp.isEmpty()) det.addView(texto(comp, CartaoOferta.letra(16, esc), Color.WHITE, false));
        if (!o.embarque.isEmpty()) det.addView(linhaDoEndereco("Embarque", Color.parseColor("#6dffa0"), o.buscaMin, o.buscaKm, o.embarque, esc, false));
        if (!o.destino.isEmpty()) det.addView(linhaDoEndereco("Destino", Color.parseColor("#3dd5f3"), o.viagemMin, o.viagemKm, o.destino, esc, false));
        if (o.min > 0 && o.porMin >= 0) det.addView(texto(reais(o.porMin) + " por minuto", CartaoOferta.letra(16, esc), corDaMedida(o.cMin, pintado), true));
        final int ciano = Color.parseColor("#3dd5f3"), escuro = Color.parseColor("#031820"), vermelho = pintado ? Color.WHITE : Color.parseColor("#ff8a80");
        android.widget.LinearLayout fila = new android.widget.LinearLayout(this);
        if (fotoDaOferta(o.t).exists()) {
            TextView sv = texto("Salvar foto", CartaoOferta.letra(16, esc), escuro, true); sv.setGravity(Gravity.CENTER); sv.setMinHeight(toque);
            android.graphics.drawable.GradientDrawable gs = new android.graphics.drawable.GradientDrawable(); gs.setColor(ciano); gs.setCornerRadius(99 * d); sv.setBackground(gs);
            sv.setContentDescription("Salvar a foto desta corrida na galeria");
            sv.setOnClickListener(v -> { salvaFoto(o.t); renovaPrazoDoCartao(); });
            android.widget.LinearLayout.LayoutParams ps = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); ps.rightMargin = (int) (6 * d);
            fila.addView(sv, ps);
        }
        final boolean errada = CorridaGuarda.errada(this, o.t);
        TextView le = texto(errada ? "Leitura errada ✓" : "Leitura errada", CartaoOferta.letra(16, esc), vermelho, true); le.setGravity(Gravity.CENTER); le.setMinHeight(toque);
        android.graphics.drawable.GradientDrawable gl = new android.graphics.drawable.GradientDrawable(); gl.setCornerRadius(99 * d); gl.setStroke((int) (errada ? 2 * d : d), vermelho);
        if (errada) gl.setColor(Color.argb(60, 255, 138, 128));
        le.setBackground(gl);
        le.setContentDescription(errada ? "Desmarcar: a leitura desta corrida estava errada" : "Marcar: o app leu esta corrida errado");
        le.setOnClickListener(v -> {
            CorridaGuarda.marcaErrada(this, o.t, !errada);
            Toast.makeText(this, errada ? "Marca tirada" : "Marcada. Fica só neste celular", Toast.LENGTH_SHORT).show();
            preencheDetalhes(det, o, esc, pintado, d, toque, ac); renovaPrazoDoCartao();
        });
        android.widget.LinearLayout.LayoutParams pl = new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f); pl.rightMargin = (int) (6 * d);
        fila.addView(le, pl);
        TextView na = texto("Abrir na aba", CartaoOferta.letra(16, esc), pintado ? Color.WHITE : ciano, true); na.setGravity(Gravity.CENTER); na.setMinHeight(toque);
        android.graphics.drawable.GradientDrawable gn = new android.graphics.drawable.GradientDrawable(); gn.setCornerRadius(99 * d); gn.setStroke((int) d, pintado ? Color.WHITE : ciano); na.setBackground(gn);
        na.setContentDescription("Abrir esta corrida na aba lateral, com mais detalhes");
        na.setOnClickListener(v -> {   // a aba já tem tudo (ruas, Marcar como feita, Não aceitei): o cartão sai da frente e não volta para esta corrida
            fechouNoX = ultimaOferta == null ? "" : ultimaOferta; escondeCartao();
            abertaT = o.t; abaItem = ""; abaPainel = aceitaGuardada(o.t) ? "aceitas" : "outras"; histLimite = 30;
            reabrePainel();
        });
        fila.addView(na, new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        det.addView(fila, lpTopo(6));
    }
    private final Runnable someCartao = this::someSeSaiu;
    private Oferta ofertaNaTela; private String fechouNoX = "";
    /** Acabou o prazo sem toque: o cartão sai, mesmo com a corrida ainda na tela (não fica em cima do Aceitar). Esta corrida não faz ele voltar. */
    private void someSeSaiu() { if (cartaoT == ultimaOfertaT && ultimaOferta != null) fechouNoX = ultimaOferta; escondeCartao(); }
    /**
     * Embarque ou destino, para ler num relance: "● Embarque" (verde) ou "▼ Destino" (ciano), a medida grande ("Buscar 6 min · 3,0 km"
     * ou "Viagem 22 min · 8,2 km") e o endereço curto. O sinal (● ▼) e a palavra vão junto da cor.
     * comRua: na aba, um botão pequeno "Ver rua" abre o Street View só quando tocado (nada carrega antes). No cartão não há.
     */
    private View linhaDoEndereco(String rotulo, int cor, double min, double km, String endereco, float esc, boolean comRua) {
        float d = getResources().getDisplayMetrics().density;
        android.widget.LinearLayout l = new android.widget.LinearLayout(this); l.setOrientation(android.widget.LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable f = new android.graphics.drawable.GradientDrawable(); f.setColor(Color.parseColor("#121315")); f.setCornerRadius(12 * d); f.setStroke((int) (1.5f * d), cor); l.setBackground(f);
        l.setPadding((int) (10 * d), (int) (6 * d), (int) (10 * d), (int) (6 * d));
        android.widget.LinearLayout topo = new android.widget.LinearLayout(this); topo.setGravity(Gravity.CENTER_VERTICAL);
        TextView t1 = new TextView(this); t1.setText(CartaoOferta.rotuloComIcone(rotulo)); t1.setTextColor(cor); t1.setTextSize(Math.max(16f, 16 * esc)); t1.setTypeface(null, android.graphics.Typeface.BOLD);
        topo.addView(t1, new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        final TextView t4 = new TextView(this);
        if (comRua) {
            t4.setText("Ver rua"); t4.setTextColor(Color.parseColor("#3dd5f3")); t4.setTextSize(14); t4.setTypeface(null, android.graphics.Typeface.BOLD);
            t4.setGravity(Gravity.CENTER); t4.setMinHeight((int) (36 * d)); t4.setPadding((int) (12 * d), 0, (int) (12 * d), 0);
            android.graphics.drawable.GradientDrawable g4 = new android.graphics.drawable.GradientDrawable(); g4.setStroke((int) (1.5f * d), Color.parseColor("#3dd5f3")); g4.setCornerRadius(99 * d); t4.setBackground(g4);
            t4.setContentDescription("Ver a rua do " + rotulo.toLowerCase(java.util.Locale.ROOT) + " no Street View");
            topo.addView(t4);
        }
        l.addView(topo);
        TextView t5 = new TextView(this); t5.setText(CartaoOferta.medida(rotulo, min, km)); t5.setTextColor(Color.WHITE); t5.setTextSize(Math.max(18f, 20 * esc)); t5.setTypeface(null, android.graphics.Typeface.BOLD); t5.setMaxLines(1); t5.setEllipsize(android.text.TextUtils.TruncateAt.END);
        l.addView(t5);
        TextView t2 = new TextView(this); t2.setText(CartaoOferta.enderecoCurto(Oferta.paraWaze(endereco))); t2.setTextColor(Color.parseColor("#c3c6cc")); t2.setTextSize(Math.max(16f, 16 * esc)); t2.setMaxLines(1); t2.setEllipsize(android.text.TextUtils.TruncateAt.END);
        l.addView(t2);
        if (comRua) {
            String pt = Oferta.perto(endereco);
            if (!pt.isEmpty()) { TextView t3 = new TextView(this); t3.setText("Perto de " + pt); t3.setTextColor(Color.parseColor("#ffd166")); t3.setTextSize(14); t3.setMaxLines(1); t3.setEllipsize(android.text.TextUtils.TruncateAt.END); l.addView(t3); }
            // só ao tocar: abre o quadro aqui mesmo (Street View, Mapa, Waze e Google Maps); tocar de novo fecha
            t4.setOnClickListener(v -> {
                View ja = l.findViewWithTag("mapa");
                if (ja != null) { l.removeView(ja); t4.setText("Ver rua"); return; }
                t4.setText("Fechar rua");
                l.addView(miniMapa(endereco));
            });
        }
        android.widget.LinearLayout.LayoutParams p = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); p.topMargin = (int) (6 * d);
        l.setLayoutParams(p);
        return l;
    }
    /** Pontos já achados (endereço → lat,lng), para não procurar de novo cada vez que o painel é refeito. */
    private final android.util.LruCache<String, double[]> pontos = new android.util.LruCache<>(60);
    /**
     * O quadro do endereço, aqui mesmo na aba: abre no Street View (a foto da rua, para ver onde parar);
     * o botão Mapa troca para o mapa do Waze com o trânsito. Embaixo, Waze e Google Maps.
     * O ponto vem do localizador de endereços do próprio Android (sem chave, sem custo). Sem achar o ponto, só os botões.
     */
    private View miniMapa(String endereco) {
        float d = getResources().getDisplayMetrics().density;
        final int azul = Color.parseColor("#3dd5f3"), escuro = Color.parseColor("#031820"), cinza = Color.parseColor("#c3c6cc");
        android.widget.LinearLayout c = new android.widget.LinearLayout(this); c.setOrientation(android.widget.LinearLayout.VERTICAL); c.setTag("mapa");
        c.setClickable(true);   // tocar dentro do quadro não fecha o endereço
        final String alvo = Oferta.paraWaze(endereco);
        final android.webkit.WebView w = new android.webkit.WebView(this);
        w.getSettings().setJavaScriptEnabled(true); w.getSettings().setDomStorageEnabled(true);
        w.setBackgroundColor(Color.parseColor("#1c1d21"));
        w.setWebViewClient(new android.webkit.WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView v, android.webkit.WebResourceRequest r) {
                return r.isForMainFrame() || !r.getUrl().toString().startsWith("http");   // nada navega para fora da foto da rua: nem página de mapa, nem link de app (waze://, intent://)
            }
        });
        android.widget.LinearLayout.LayoutParams pw = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (int) (260 * d)); pw.topMargin = (int) (6 * d);
        c.addView(w, pw);
        final TextView dicaSv = texto("A foto ficou cinza? Essa rua não tem Street View.", 12, cinza, false); dicaSv.setPadding(0, (int) (4 * d), 0, 0);
        c.addView(dicaSv);
        final TextView semPonto = texto("Não achei o ponto exato desta rua para mostrar aqui.", 13, cinza, false);
        semPonto.setPadding(0, (int) (8 * d), 0, 0); semPonto.setVisibility(View.GONE);
        c.addView(semPonto);
        final double[] ponto = {0, 0};
        final Runnable pinta = () -> {
            dicaSv.setVisibility(View.VISIBLE);
            String url = String.format(java.util.Locale.ROOT, "https://maps.google.com/maps?layer=c&cbll=%.6f,%.6f&cbp=11,0,0,0,0&output=svembed", ponto[0], ponto[1]);
            String pagina = "<html><body style='margin:0;background:#1c1d21'><iframe src='" + url + "' style='border:0;width:100%;height:100%'></iframe></body></html>";
            try { w.loadDataWithBaseURL("https://meugastos.com.br/", pagina, "text/html", "utf-8", null); } catch (Exception ignorado) { }
        };
        // ao fechar o quadro, a página da rua é descartada (não fica pesando na memória)
        c.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            @Override public void onViewAttachedToWindow(View v) { }
            @Override public void onViewDetachedFromWindow(View v) { try { w.stopLoading(); w.destroy(); } catch (Throwable t) { Registro.erro(BolhaService.this, "streetview.destroy", t); } }
        });
        final Runnable mostra = () -> {
            if (ponto[0] == 0 && ponto[1] == 0) { w.setVisibility(View.GONE); dicaSv.setVisibility(View.GONE); semPonto.setVisibility(View.VISIBLE); return; }
            pinta.run();
        };
        double[] ja = pontos.get(alvo);
        if (ja != null) { ponto[0] = ja[0]; ponto[1] = ja[1]; mostra.run(); return c; }
        w.loadDataWithBaseURL(null, "<html><body style='margin:0;background:#1c1d21;color:#c3c6cc;font:14px sans-serif;display:flex;align-items:center;justify-content:center;height:100%'>Achando a rua…</body></html>", "text/html", "utf-8", null);
        dicaSv.setVisibility(View.GONE);
        new Thread(() -> {
            double la = 0, lo = 0;
            try {
                if (android.location.Geocoder.isPresent() && !alvo.isEmpty()) {
                    java.util.List<android.location.Address> r = new android.location.Geocoder(this, new java.util.Locale("pt", "BR")).getFromLocationName(alvo, 1);
                    if (r != null && !r.isEmpty()) { la = r.get(0).getLatitude(); lo = r.get(0).getLongitude(); }
                }
            } catch (Exception ignorado) { }
            ponto[0] = la; ponto[1] = lo;
            if (la != 0 || lo != 0) pontos.put(alvo, new double[]{la, lo});
            h.post(mostra);
        }).start();
        return c;
    }
    /** Abre o endereço no Google Maps (no ponto achado, ou pela rua). */
    private void abreNoMaps(String endereco, double la, double lo) {
        String q = la != 0 || lo != 0 ? String.format(java.util.Locale.ROOT, "%.6f,%.6f", la, lo) : Oferta.paraWaze(endereco);
        Intent m = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(q))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(m); } catch (Exception e) { Toast.makeText(this, "Não deu para abrir o mapa", Toast.LENGTH_SHORT).show(); }
    }
    private void abreNoWaze(String endereco) {
        String alvo = Oferta.paraWaze(endereco);
        Intent w = new Intent(Intent.ACTION_VIEW, Uri.parse("https://waze.com/ul?q=" + Uri.encode(alvo) + "&navigate=yes")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        w.setPackage("com.waze");
        try { startActivity(w); return; } catch (Exception semWaze) { }
        Intent m = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(alvo))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(m); } catch (Exception ignorado) { }
    }
    private void escondeCartao() { h.removeCallbacks(someCartao); if (cartao != null) { try { wm().removeView(cartao); } catch (Exception ignorado) { } cartao = null; } }

    /* ---------- mensagens prontas no chat do passageiro ---------- */
    /** As mensagens prontas do app: a lista (mps, em JSON) ou, em versão antiga do app, só a primeira (mp). Até 4. */
    private java.util.List<String> mensagensProntas() {
        java.util.List<String> l = new java.util.ArrayList<>();
        try { org.json.JSONArray a = new org.json.JSONArray(prefs().getString("mps", "[]")); for (int i = 0; i < a.length() && l.size() < 4; i++) { String m = a.optString(i, "").trim(); if (m.length() >= 2 && !l.contains(m)) l.add(m); } } catch (Exception ignorado) { }
        String mp = prefs().getString("mp", "").trim();
        if (l.isEmpty() && !mp.isEmpty()) l.add(mp);
        return l;
    }
    private View chips; private String chipsApp = "", chipsFechadoEm = "";
    /** O LeitorService viu o chat do Uber ou do 99 abrir (ou fechar). Com a jornada rodando, a bolinha mostra as mensagens prontas. */
    static void chatDoApp(String app, boolean aberto) {
        BolhaService b = eu; if (b == null) return;
        b.h.post(() -> { if (aberto) b.mostraChips(app); else { b.chipsFechadoEm = ""; b.escondeChips(); } });
    }
    /** O quadro das mensagens prontas no alto da tela do chat. Tocar numa: escreve no campo do chat (não envia). ✕ esconde até o chat fechar. */
    private void mostraChips(String app) {
        if (ini <= 0 || pausaIni > 0 || app == null || app.equals(chipsFechadoEm)) return;
        java.util.List<String> msgs = mensagensProntas();
        if (msgs.isEmpty()) return;
        if (chips != null && app.equals(chipsApp)) return;
        escondeChips(); chipsApp = app;
        float d = getResources().getDisplayMetrics().density;
        int azul = Color.parseColor("#3dd5f3");
        android.widget.LinearLayout c = caixa(Color.argb(245, 18, 19, 21), 16 * d); c.setOrientation(android.widget.LinearLayout.VERTICAL);
        ((android.graphics.drawable.GradientDrawable) c.getBackground()).setStroke((int) (1.5f * d), Color.parseColor("#26272b"));
        c.setPadding((int) (12 * d), (int) (6 * d), (int) (6 * d), (int) (10 * d));
        android.widget.LinearLayout topo = new android.widget.LinearLayout(this); topo.setGravity(Gravity.CENTER_VERTICAL);
        topo.addView(texto("MENSAGEM PRONTA · toque para escrever no chat", 11, Color.parseColor("#c3c6cc"), true), new android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView x = texto("✕", 18, Color.WHITE, false); x.setGravity(Gravity.CENTER); x.setContentDescription("Esconder as mensagens prontas");
        x.setOnClickListener(v -> { chipsFechadoEm = app; escondeChips(); });
        topo.addView(x, new android.widget.LinearLayout.LayoutParams((int) (44 * d), (int) (40 * d)));
        c.addView(topo);
        for (String m : msgs) {
            TextView b = texto(m, 14, Color.parseColor("#031820"), true); b.setMaxLines(2); b.setEllipsize(android.text.TextUtils.TruncateAt.END);
            b.setPadding((int) (12 * d), (int) (10 * d), (int) (12 * d), (int) (10 * d)); b.setMinHeight((int) (48 * d)); b.setGravity(Gravity.CENTER_VERTICAL);
            android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor(azul); g.setCornerRadius(12 * d); b.setBackground(g);
            b.setContentDescription("Escrever no chat: " + m);
            b.setOnClickListener(v -> escreveMensagem(m));
            android.widget.LinearLayout.LayoutParams pb = new android.widget.LinearLayout.LayoutParams(android.widget.LinearLayout.LayoutParams.MATCH_PARENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT); pb.topMargin = (int) (6 * d); pb.rightMargin = (int) (6 * d);
            c.addView(b, pb);
        }
        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        int largura = Math.min(medidas().widthPixels - (int) (24 * d), (int) (420 * d));
        // sem foco: o teclado e o campo continuam do app de corrida
        WindowManager.LayoutParams cp = new WindowManager.LayoutParams(largura, WindowManager.LayoutParams.WRAP_CONTENT, tipo,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL, PixelFormat.TRANSLUCENT);
        cp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL; cp.y = (int) (84 * d);   // abaixo do topo do chat (nome do passageiro)
        chips = c;
        try { wm().addView(c, cp); } catch (Exception e) { chips = null; chipsApp = ""; }
    }
    private void escondeChips() { if (chips != null) { try { wm().removeView(chips); } catch (Exception ignorado) { } chips = null; } chipsApp = ""; }
    /** Escreve a mensagem no campo do chat (a pessoa confere e envia). Sem o campo: copia e avisa. */
    private void escreveMensagem(String m) {
        if (LeitorService.escreveNoChat(m)) { Toast.makeText(this, "Escrito no chat. Confira e toque em enviar", Toast.LENGTH_LONG).show(); return; }
        try {
            android.content.ClipboardManager cb = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            cb.setPrimaryClip(ClipData.newPlainText("Mensagem pronta", m));
            Toast.makeText(this, "Copiado: cole no chat", Toast.LENGTH_LONG).show();
        } catch (Exception e) { Toast.makeText(this, "Não deu para escrever nem copiar a mensagem", Toast.LENGTH_SHORT).show(); }
    }
    /* ---------- ganhos lidos sozinhos durante a jornada ---------- */
    private android.content.SharedPreferences prefs() { return getSharedPreferences("bolha", MODE_PRIVATE); }
    private void carregaSalvos() {
        salvos.clear();
        android.content.SharedPreferences p = prefs();
        if (ini <= 0 || p.getLong("ini", 0) != ini) { android.content.SharedPreferences.Editor e = p.edit().putLong("ini", ini); for (String a : APPS_LIDOS) { e.remove(a); e.remove("base_" + a); e.remove("ult_" + a); e.remove("acum_" + a); } e.apply(); oferecidos.clear(); return; }   // jornada nova: zera os ganhos (o histórico de ofertas fica)
        for (String a : APPS_LIDOS) { float v = p.getFloat(a, 0); if (v > 0) salvos.put(a, (double) v); }
    }
    /** "&ini=…&ganhos=Uber:223.48;99:27.04": o que foi salvo nesta jornada, para o app pôr na jornada certa. */
    private String textoDosGanhos() {
        if (ini <= 0) return "";
        if (salvos.isEmpty()) return prefs().getBoolean("zerou", false) ? "&ganhos=&gliq=1" : "";
        StringBuilder b = new StringBuilder();
        for (java.util.Map.Entry<String, Double> e : salvos.entrySet()) { if (b.length() > 0) b.append(";"); b.append(e.getKey()).append(":").append(String.format(java.util.Locale.ROOT, "%.2f", e.getValue())); }
        return "&ganhos=" + Uri.encode(b.toString()) + "&gliq=1";   // gliq: os valores já são só desta jornada
    }
    private void olhaGanhos() {
        if (ini <= 0 || pausaIni > 0 || olhando || leitor == null || menu != null || aviso != null || LeitorService.ativo) return;
        Image img = null;
        try { acompanhaGiro(); img = leitor.acquireLatestImage(); } catch (Exception ignorado) { }
        if (img == null) return;
        Bitmap topo;
        try {
            Image.Plane p = img.getPlanes()[0];
            int passo = p.getPixelStride(), linha = p.getRowStride(), w = img.getWidth(), hh = img.getHeight();
            Bitmap larga = Bitmap.createBitmap(linha / passo, hh, Bitmap.Config.ARGB_8888);
            larga.copyPixelsFromBuffer(p.getBuffer());
            topo = Bitmap.createBitmap(larga, 0, 0, w, Math.max(1, (int) (hh * 0.4)));   // o total do dia fica no topo da tela do Uber e do 99
            larga.recycle();
        } catch (Exception e) { return; } finally { img.close(); }
        final String appCor = corDoApp(topo);
        olhando = true;
        if (leitorTexto == null) leitorTexto = com.google.mlkit.vision.text.TextRecognition.getClient(com.google.mlkit.vision.text.latin.TextRecognizerOptions.DEFAULT_OPTIONS);
        final Bitmap alvo = topo;
        leitorTexto.process(com.google.mlkit.vision.common.InputImage.fromBitmap(alvo, 0))
            .addOnSuccessListener(t -> { olhando = false; achaGanho(t, appCor); alvo.recycle(); })
            .addOnFailureListener(e -> { olhando = false; alvo.recycle(); });
    }
    /** O 99 é amarelo; o resto fica com o Uber (a pessoa troca tocando no nome). */
    private String corDoApp(Bitmap b) {
        int amarelo = 0, total = 0;
        for (int y = 0; y < b.getHeight(); y += 12) for (int x = 0; x < b.getWidth(); x += 12) {
            int c = b.getPixel(x, y), r = (c >> 16) & 255, g = (c >> 8) & 255, bl = c & 255; total++;
            if (r > 200 && g > 170 && bl < 110) amarelo++;
        }
        return total > 0 && amarelo * 100 / total >= 8 ? "99" : "Uber";
    }
    private void achaGanho(com.google.mlkit.vision.text.Text t, String appCor) { achaGanhoTexto(t.getText(), appCor); }
    private void achaGanhoTexto(String texto, String appCor) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(?<![+\\d])R\\$\\s?(\\d{1,3}(?:\\.\\d{3})*,\\d{2})").matcher(texto);
        if (!m.find()) return;
        double v; try { v = Double.parseDouble(m.group(1).replace(".", "").replace(",", ".")); } catch (Exception e) { return; }
        String app = texto.toLowerCase(java.util.Locale.ROOT).contains("indrive") ? "inDrive" : appCor;
        if (v < 0 || v > 20000 || app == null) return;
        // ganhos da semana ou do mês (o 99 e o Uber deixam trocar o período) não são o ganho do dia: fica de fora
        String baixo = texto.toLowerCase(java.util.Locale.ROOT);
        if (baixo.contains("semana") || baixo.contains("semanal") || baixo.contains("mês") || baixo.contains("mensal") || baixo.contains("período") || baixo.contains("periodo")) return;
        // o valor só vale depois de lido duas vezes igual (a foto às vezes lê um número errado)
        Double pend = oferecidos.get(app);
        if (pend == null || Math.abs(pend - v) > 0.01) { oferecidos.put(app, v); return; }
        // Conta só o que entrou DESTA jornada: o primeiro valor lido é o que já estava antes (outra jornada, mais cedo).
        android.content.SharedPreferences p = prefs();
        String kb = "base_" + app, ku = "ult_" + app, ka = "acum_" + app;
        if (!p.contains(kb)) {
            p.edit().putLong("ini", ini).putFloat(kb, (float) v).putFloat(ku, (float) v).putLong("ultEm_" + app, System.currentTimeMillis()).apply();
            GanhosHojeGuarda.guarda(this, app, v);   // o total de hoje lido: o convite de iniciar jornada leva isto ao site (sem jornada rodando)
            if (v > 0) Toast.makeText(this, nomeDoApp(app.toLowerCase(java.util.Locale.ROOT)) + ": os " + reais(v) + " de antes não entram. A jornada conta daqui para a frente", Toast.LENGTH_LONG).show();
            return;
        }
        double base = p.getFloat(kb, 0), ult = p.getFloat(ku, 0), acum = p.getFloat(ka, 0);
        if (v <= 1.0 && ult > 1.0) { acum += ult - base; base = 0; ult = v; GanhosHojeGuarda.guarda(this, app, v); }   // o app de corrida zerou o dia (passou da meia-noite)
        else if (v <= ult + 0.5) { if (v >= ult - 0.5) GanhosHojeGuarda.guarda(this, app, v); return; }   // nada novo (ou leitura menor por engano: não guarda)
        else {
            // pulo grande demais para o tempo que passou: leitura de outra tela (semana, promoção) ou erro da foto.
            // O limite cresce com o tempo desde a última leitura boa (R$ 100 por hora, mínimo R$ 200), para não travar se a bolinha ficou horas sem ver os ganhos.
            long desde = p.getLong("ultEm_" + app, System.currentTimeMillis());
            double limite = Math.max(200, 100 * (System.currentTimeMillis() - desde) / 3600000.0 + 100);
            if (v - ult > limite) return;
            ult = v; GanhosHojeGuarda.guarda(this, app, v);
        }
        double daJornada = Math.max(0, acum + ult - base);
        p.edit().putLong("ini", ini).putFloat(kb, (float) base).putFloat(ku, (float) ult).putFloat(ka, (float) acum).putFloat(app, (float) daJornada).putLong("ultEm_" + app, System.currentTimeMillis()).apply();
        salvos.put(app, daJornada); p.edit().remove("zerou").apply();
        if (bolha != null) { bolha.setText("✓"); h.postDelayed(this::mostraRelogio, 1500); }
        double total = 0; for (double x : salvos.values()) total += x;
        Toast.makeText(this, nomeDoApp(app.toLowerCase(java.util.Locale.ROOT)) + ": " + reais(daJornada) + " nesta jornada · total " + reais(total), Toast.LENGTH_SHORT).show();
    }
    /** O aviso pequeno ao lado da bolinha: "Uber R$ 223,48 · Salvar". Tocar no nome troca o app; some sozinho em 25 segundos. */
    private void mostraAviso(String app, double v) {
        escondeAviso();
        final String[] atual = {app};
        TextView t = new TextView(this);
        int pd = (int) (12 * getResources().getDisplayMetrics().density);
        t.setPadding(pd, pd, pd, pd); t.setTextSize(15); t.setTextColor(Color.WHITE);
        android.graphics.drawable.GradientDrawable fundo = new android.graphics.drawable.GradientDrawable();
        fundo.setColor(Color.parseColor("#141518")); fundo.setCornerRadius(16 * getResources().getDisplayMetrics().density); fundo.setStroke(3, Color.parseColor("#6dffa0"));
        t.setBackground(fundo);
        Runnable escreve = () -> t.setText(atual[0] + "  R$ " + String.format(new java.util.Locale("pt", "BR"), "%,.2f", v) + "   ✓ Salvar");
        escreve.run();
        t.setOnTouchListener((vv, e) -> {
            if (e.getAction() != MotionEvent.ACTION_UP) return true;
            if (e.getX() < vv.getWidth() * 0.3f) {   // tocou no nome do app: troca
                int i = java.util.Arrays.asList(APPS_LIDOS).indexOf(atual[0]); atual[0] = APPS_LIDOS[(i + 1) % APPS_LIDOS.length]; escreve.run(); return true;
            }
            salvos.put(atual[0], v); prefs().edit().putLong("ini", ini).putFloat(atual[0], (float) v).apply();
            t.setText("✓ Salvo: " + atual[0] + " R$ " + String.format(new java.util.Locale("pt", "BR"), "%,.2f", v));
            h.postDelayed(this::escondeAviso, 1800);
            return true;
        });
        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams ap = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, tipo, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        ap.gravity = Gravity.TOP | Gravity.START;
        boolean aDireita = lp.x > medidas().widthPixels / 2;
        ap.x = aDireita ? Math.max(0, lp.x - (int) (250 * getResources().getDisplayMetrics().density)) : lp.x + (bolha != null ? bolha.getWidth() : 0) + 8;
        ap.y = lp.y + 4;
        aviso = t;
        wm().addView(t, ap);
        h.postDelayed(this::escondeAviso, 25000);
    }
    private void escondeAviso() { if (aviso != null) { try { wm().removeView(aviso); } catch (Exception ignorado) { } aviso = null; } }

    private void tiraPrint() {
        if (leitor == null) {
            if (LeitorService.ativo) Toast.makeText(this, "A leitura é automática: quando a oferta aparecer, o cartão mostra a conta", Toast.LENGTH_LONG).show();
            return;
        }
        fechaMenu();
        acompanhaGiro();
        if (bolha != null) bolha.setVisibility(View.INVISIBLE);
        // limpa o que ficou guardado, espera a tela redesenhar sem o botão e pega a imagem
        Image velha = leitor.acquireLatestImage(); if (velha != null) velha.close();
        h.postDelayed(() -> pega(0), 350);
    }

    private void pega(int tentativa) {
        Image img = null;
        try { img = leitor.acquireLatestImage(); } catch (Exception ignorado) { }
        if (img == null) {
            if (tentativa < 5) { h.postDelayed(() -> pega(tentativa + 1), 200); return; }
            if (bolha != null) bolha.setVisibility(View.VISIBLE);
            Toast.makeText(this, "Não consegui tirar o print. Tente de novo.", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            Image.Plane p = img.getPlanes()[0];
            ByteBuffer buf = p.getBuffer();
            int passo = p.getPixelStride(), linha = p.getRowStride(), w = img.getWidth(), hh = img.getHeight();
            Bitmap larga = Bitmap.createBitmap(linha / passo, hh, Bitmap.Config.ARGB_8888);
            larga.copyPixelsFromBuffer(buf);
            Bitmap bmp = Bitmap.createBitmap(larga, 0, 0, w, hh);
            File pasta = new File(getCacheDir(), "prints");
            pasta.mkdirs();
            File[] antigos = pasta.listFiles();
            if (antigos != null) for (File f : antigos) f.delete();
            File f = new File(pasta, "print-" + System.currentTimeMillis() + ".png");
            try (FileOutputStream o = new FileOutputStream(f)) { bmp.compress(Bitmap.CompressFormat.PNG, 100, o); }
            if (guardar) { guardar = false; naGaleria(bmp); }
            else entrega(FileProvider.getUriForFile(this, getPackageName() + ".arquivos", f));
        } catch (Exception e) {
            Toast.makeText(this, "Não consegui guardar o print. Tente de novo.", Toast.LENGTH_SHORT).show();
        } finally {
            img.close();
            h.postDelayed(() -> { if (bolha != null) bolha.setVisibility(View.VISIBLE); }, 600);
        }
    }

    /** Guarda o print em Imagens/Meus Gastos, para postar ou mandar depois. */
    private void naGaleria(Bitmap bmp) {
        try {
            String nome = "corrida-" + new java.text.SimpleDateFormat("yyyy-MM-dd-HHmmss", java.util.Locale.ROOT).format(new java.util.Date()) + ".png";
            android.content.ContentValues v = new android.content.ContentValues();
            v.put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, nome);
            v.put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/png");
            if (Build.VERSION.SDK_INT >= 29) v.put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Meus Gastos");
            Uri u = getContentResolver().insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (u == null) throw new Exception("sem lugar");
            try (java.io.OutputStream o = getContentResolver().openOutputStream(u)) { bmp.compress(Bitmap.CompressFormat.PNG, 100, o); }
            Toast.makeText(this, "Foto guardada em Imagens › Meus Gastos", Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(this, "Não consegui guardar a foto.", Toast.LENGTH_SHORT).show();
        }
    }

    /** Abre o Meus Gastos com o print, como se a pessoa tivesse compartilhado. "#bolha" avisa o app que é print de ganhos. */
    private void entrega(Uri u) {
        Intent i = new Intent(this, LauncherActivity.class)
                .setAction(Intent.ACTION_SEND)
                .setType("image/png")
                .putExtra(Intent.EXTRA_STREAM, u)
                .putExtra(Intent.EXTRA_TEXT, marca)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("print", u));
        startActivity(i);
    }

    @Override
    public void onDestroy() {
        if (eu == this) eu = null;
        h.removeCallbacksAndMessages(null);
        ligado = false;
        passo("onDestroy.1", () -> { fechaMenu(); escondeAviso(); escondeCartao(); escondeChips(); desligaGps(); });
        passo("onDestroy.2", () -> { if (leitorTexto != null) leitorTexto.close(); });
        passo("onDestroy.3", () -> { escondeLixeira(); h.removeCallbacks(recolhe); });
        passo("onDestroy.4", () -> { if (bolha != null) { try { wm().removeView(bolha); } catch (Exception ignorado) { } bolha = null; } });
        passo("onDestroy.5", () -> { if (tela != null) tela.release(); });
        passo("onDestroy.6", () -> { if (leitor != null) leitor.close(); });
        passo("onDestroy.7", () -> { if (projecao != null) projecao.stop(); });
        super.onDestroy();
    }
}
