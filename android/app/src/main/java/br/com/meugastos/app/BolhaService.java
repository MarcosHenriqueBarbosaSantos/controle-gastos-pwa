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
    private boolean guardar = false;   // true: o print vai para a galeria (Imagens/Meus Gastos), não para o app
    private String marca = "#bolha";   // #oferta: o app responde se a corrida vale; #bolha: lê os ganhos
    private long ini = 0, pausado = 0, pausaIni = 0;
    private View menu;
    private final Runnable relogio = new Runnable() { @Override public void run() { mostraRelogio(); h.postDelayed(this, 20000); } };

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        avisoFixo();
        ligado = true;
        if (i != null && i.hasExtra("ini")) { ini = i.getLongExtra("ini", 0); pausado = i.getLongExtra("pausado", 0); pausaIni = i.getLongExtra("pausaIni", 0); }
        if (projecao == null && i != null && i.hasExtra("dados")) {
            MediaProjectionManager m = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            Intent dados = i.getParcelableExtra("dados");
            projecao = m.getMediaProjection(i.getIntExtra("codigo", 0), dados);
            if (projecao == null) { stopSelf(); return START_NOT_STICKY; }
            projecao.registerCallback(new MediaProjection.Callback() { @Override public void onStop() { stopSelf(); } }, h);
            preparaTela();
        }
        if (bolha == null) mostraBolha();
        h.removeCallbacks(relogio); h.post(relogio);
        return START_NOT_STICKY;
    }

    private void avisoFixo() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CANAL, "Botão flutuante", NotificationManager.IMPORTANCE_LOW));
        PendingIntent desliga = PendingIntent.getActivity(this, 1, new Intent(this, BolhaActivity.class).setData(Uri.parse("meusgastos://desligar")), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CANAL) : new Notification.Builder(this);
        Notification n = b.setSmallIcon(android.R.drawable.ic_menu_camera)
                .setContentTitle("Botão do Meus Gastos ligado")
                .setContentText("Toque no botão azul na tela de ganhos para lançar")
                .setOngoing(true)
                .addAction(new Notification.Action.Builder(null, "Desligar", desliga).build())
                .build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        else startForeground(1, n);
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

    private void mostraBolha() {
        bolha = new TextView(this);
        bolha.setText("R$");
        bolha.setTextColor(Color.WHITE);
        bolha.setTextSize(18);
        bolha.setGravity(Gravity.CENTER);
        bolha.setBackgroundResource(R.drawable.bolha);
        bolha.setContentDescription("Lançar ganhos desta tela no Meus Gastos");
        int lado = (int) (58 * getResources().getDisplayMetrics().density);
        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        lp = new WindowManager.LayoutParams(lado, lado, tipo, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = 24; lp.y = (int) (medidas().heightPixels * 0.35);
        bolha.setOnTouchListener(new View.OnTouchListener() {
            float x0, y0; int px, py; long t0; boolean moveu;
            final Runnable segurou = () -> { moveu = true; Toast.makeText(BolhaService.this, "Botão desligado", Toast.LENGTH_SHORT).show(); stopSelf(); };
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        x0 = e.getRawX(); y0 = e.getRawY(); px = lp.x; py = lp.y; moveu = false; t0 = System.currentTimeMillis();
                        h.postDelayed(segurou, 1200); return true;
                    case MotionEvent.ACTION_MOVE:
                        if (Math.abs(e.getRawX() - x0) > 12 || Math.abs(e.getRawY() - y0) > 12) {
                            if (!moveu) h.removeCallbacks(segurou);
                            moveu = true;
                            lp.x = px + (int) (e.getRawX() - x0); lp.y = py + (int) (e.getRawY() - y0);
                            if (bolha != null) wm().updateViewLayout(bolha, lp);
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                        h.removeCallbacks(segurou);
                        if (!moveu) { if (menu != null) fechaMenu(); else abreMenu(); }
                        return true;
                }
                return false;
            }
        });
        wm().addView(bolha, lp);
    }

    /** O texto da bolinha: o tempo da jornada (sem as pausas), "||" pausada, ou R$ sem jornada. */
    private void mostraRelogio() {
        if (bolha == null) return;
        if (ini <= 0) { bolha.setText("R$"); bolha.setTextSize(18); return; }
        long agora = System.currentTimeMillis(), ms = agora - ini - pausado - (pausaIni > 0 ? agora - pausaIni : 0);
        long min = Math.max(0, ms / 60000);
        bolha.setTextSize(14);
        bolha.setText(pausaIni > 0 ? "||" : (min / 60) + "h" + String.format(java.util.Locale.ROOT, "%02d", min % 60));
    }

    private TextView opcao(String t, Runnable r) {
        TextView v = new TextView(this);
        int p = (int) (14 * getResources().getDisplayMetrics().density);
        v.setText(t); v.setTextSize(16); v.setTextColor(Color.parseColor("#0b2545")); v.setPadding(p, p, p * 2, p);
        v.setOnClickListener(x -> { fechaMenu(); r.run(); });
        return v;
    }

    private void abreMenu() {
        android.widget.LinearLayout l = new android.widget.LinearLayout(this);
        l.setOrientation(android.widget.LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable fundo = new android.graphics.drawable.GradientDrawable();
        fundo.setColor(Color.WHITE); fundo.setCornerRadius(18 * getResources().getDisplayMetrics().density); fundo.setStroke(2, Color.parseColor("#1f5fbf"));
        l.setBackground(fundo);
        l.addView(opcao("Essa corrida vale?", () -> { marca = "#oferta"; tiraPrint(); }));
        l.addView(opcao("Ler ganhos desta tela", () -> { marca = "#bolha"; tiraPrint(); }));
        l.addView(opcao("Guardar foto da tela", () -> { guardar = true; tiraPrint(); }));
        if (ini > 0) {
            l.addView(opcao(pausaIni > 0 ? "Continuar jornada" : "Pausar jornada", () -> abreSite("pausar")));
            l.addView(opcao("Encerrar jornada", () -> abreSite("encerrar")));
        }
        l.addView(opcao("Abrir o Meus Gastos", () -> abreSite("jornada")));
        l.addView(opcao("Desligar este botão", this::stopSelf));
        int tipo = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams mp = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, tipo,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH, PixelFormat.TRANSLUCENT);
        mp.gravity = Gravity.TOP | Gravity.START;
        int lado = bolha.getWidth();
        boolean aDireita = lp.x > medidas().widthPixels / 2;
        mp.x = aDireita ? Math.max(0, lp.x - (int) (230 * getResources().getDisplayMetrics().density)) : lp.x + lado + 8;
        mp.y = lp.y;
        l.setOnTouchListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_OUTSIDE) { fechaMenu(); return true; } return false; });
        menu = l;
        wm().addView(l, mp);
    }

    private void fechaMenu() { if (menu != null) { try { wm().removeView(menu); } catch (Exception ignorado) { } menu = null; } }

    /** Abre o Meus Gastos num atalho: pausar, encerrar ou a jornada. */
    private void abreSite(String atalho) {
        Intent i = new Intent(this, LauncherActivity.class).setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse("https://meugastos.com.br/?atalho=" + atalho)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(i);
    }

    private void tiraPrint() {
        if (leitor == null) return;
        fechaMenu();
        acompanhaGiro();
        bolha.setVisibility(View.INVISIBLE);
        // limpa o que ficou guardado, espera a tela redesenhar sem o botão e pega a imagem
        Image velha = leitor.acquireLatestImage(); if (velha != null) velha.close();
        h.postDelayed(() -> pega(0), 350);
    }

    private void pega(int tentativa) {
        Image img = null;
        try { img = leitor.acquireLatestImage(); } catch (Exception ignorado) { }
        if (img == null) {
            if (tentativa < 5) { h.postDelayed(() -> pega(tentativa + 1), 200); return; }
            bolha.setVisibility(View.VISIBLE);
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
        h.removeCallbacksAndMessages(null);
        ligado = false;
        fechaMenu();
        if (bolha != null) { try { wm().removeView(bolha); } catch (Exception ignorado) { } bolha = null; }
        if (tela != null) tela.release();
        if (leitor != null) leitor.close();
        if (projecao != null) projecao.stop();
        super.onDestroy();
    }
}
