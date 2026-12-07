package br.com.meugastos.app;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * A foto da tela de uma oferta, aberta pelo histórico de corridas da bolinha (BolhaService) ou pelo Histórico de ofertas do app (meusgastos://foto?t=...).
 * O app roda no Chrome (Trusted Web Activity) e não enxerga os arquivos do celular; por isso a foto abre aqui.
 * A foto nunca sai do celular: é lida de getFilesDir()/ofertas/<t>.jpg, onde o BolhaService guardou (as 60 mais novas).
 */
public class FotoActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        float d = getResources().getDisplayMetrics().density;
        long t = getIntent().getLongExtra("t", 0L);   // só número: nunca vira outro caminho de arquivo
        int claro = Color.parseColor("#f2f3f5"), cinza = Color.parseColor("#a1a4ab"), menta = Color.parseColor("#2ee59d");

        LinearLayout tela = new LinearLayout(this);
        tela.setOrientation(LinearLayout.VERTICAL);
        tela.setBackgroundColor(Color.BLACK);
        int m = (int) (16 * d);
        tela.setPadding(m, m, m, m);

        // topo: título e Fechar
        LinearLayout topo = new LinearLayout(this);
        topo.setGravity(Gravity.CENTER_VERTICAL);
        TextView titulo = new TextView(this);
        titulo.setText(t > 0 ? "Oferta das " + new java.text.SimpleDateFormat("HH:mm 'de' dd/MM", java.util.Locale.ROOT).format(new java.util.Date(t)) : "Foto da oferta");
        titulo.setTextColor(claro);
        titulo.setTextSize(18);
        titulo.setTypeface(null, android.graphics.Typeface.BOLD);
        topo.addView(titulo, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView fechar = new TextView(this);
        fechar.setText("Fechar");
        fechar.setTextColor(Color.parseColor("#03140c"));
        fechar.setTextSize(15);
        fechar.setTypeface(null, android.graphics.Typeface.BOLD);
        fechar.setGravity(Gravity.CENTER);
        fechar.setPadding((int) (18 * d), 0, (int) (18 * d), 0);
        GradientDrawable fundoFechar = new GradientDrawable();
        fundoFechar.setColor(menta);
        fundoFechar.setCornerRadius(99 * d);
        fechar.setBackground(fundoFechar);
        fechar.setOnClickListener(v -> finish());
        topo.addView(fechar, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, (int) (44 * d)));
        tela.addView(topo);
        String resumo = getIntent().getStringExtra("resumo");   // app, valor e R$/km, quando vem do histórico da bolinha
        if (resumo != null && !resumo.isEmpty()) {
            TextView r = new TextView(this);
            r.setText(resumo);
            r.setTextColor(cinza);
            r.setTextSize(14);
            r.setPadding(0, (int) (6 * d), 0, 0);
            tela.addView(r);
        }

        java.io.File f = new java.io.File(new java.io.File(getFilesDir(), "ofertas"), t + ".jpg");
        Bitmap foto = null;
        if (t > 0 && f.exists()) { try { foto = BitmapFactory.decodeFile(f.getAbsolutePath()); } catch (Exception ignorado) { } }

        LinearLayout.LayoutParams pm = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f);
        pm.topMargin = (int) (12 * d);
        if (foto != null) {
            ScrollView rola = new ScrollView(this);
            ImageView iv = new ImageView(this);
            iv.setImageBitmap(foto);
            iv.setAdjustViewBounds(true);
            iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
            iv.setContentDescription("Print da tela da oferta");
            rola.addView(iv, new ScrollView.LayoutParams(ScrollView.LayoutParams.MATCH_PARENT, ScrollView.LayoutParams.WRAP_CONTENT));
            tela.addView(rola, pm);
        } else {
            TextView sem = new TextView(this);
            sem.setText("A foto desta oferta não está mais no celular.\n\nO app guarda só as fotos das 60 ofertas mais novas.");
            sem.setTextColor(claro);
            sem.setTextSize(16);
            tela.addView(sem, pm);
        }

        TextView aviso = new TextView(this);
        aviso.setText("A foto fica só neste celular. Ela não vai para a internet.");
        aviso.setTextColor(cinza);
        aviso.setTextSize(13);
        aviso.setPadding(0, (int) (10 * d), 0, 0);
        tela.addView(aviso);

        setContentView(tela);
    }
}
