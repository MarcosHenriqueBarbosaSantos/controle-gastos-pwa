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
        Uri u = getIntent().getData();
        String o = u == null ? "bolha" : (u.getHost() == null ? "bolha" : u.getHost());
        if ("desligar".equals(o)) {
            stopService(new Intent(this, BolhaService.class));
            Toast.makeText(this, "Botão flutuante desligado", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        segue();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (foiAosAjustes) { foiAosAjustes = false; segue(); }
    }

    private void segue() {
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Ative \"Meus Gastos\" para aparecer sobre outros apps e volte", Toast.LENGTH_LONG).show();
            foiAosAjustes = true;
            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
            return;
        }
        MediaProjectionManager m = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
        startActivityForResult(m.createScreenCaptureIntent(), PEDE_TELA);
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        super.onActivityResult(pedido, resultado, dados);
        if (pedido != PEDE_TELA) return;
        if (resultado == RESULT_OK && dados != null) {
            Intent s = new Intent(this, BolhaService.class).putExtra("codigo", resultado).putExtra("dados", dados);
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s);
            Toast.makeText(this, "Pronto! Abra o Uber ou o 99 na tela de ganhos e toque no botão azul", Toast.LENGTH_LONG).show();
            Intent casa = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(casa);
        } else {
            Toast.makeText(this, "Sem a permissão de print, o botão não liga", Toast.LENGTH_LONG).show();
        }
        finish();
    }
}
