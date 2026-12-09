package br.com.meugastos.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A pessoa deslizou o convite "Iniciar a jornada?" para fora: conta uma recusa (AvisoIniciar.recusou). Só dentro do app (exported=false). */
public class AvisoIniciarRecusa extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        try { AvisoIniciar.recusou(c); } catch (Throwable t) { Registro.erro(c, "AvisoIniciarRecusa", t); }
    }
}
