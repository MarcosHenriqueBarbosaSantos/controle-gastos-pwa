package br.com.meugastos.app;

import android.app.Application;

/** O app: só liga o registro das quedas (Registro.instala) assim que o processo nasce, antes de qualquer tela ou serviço. */
public class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        try { Registro.instala(this); } catch (Throwable ignorado) { }
    }
}
