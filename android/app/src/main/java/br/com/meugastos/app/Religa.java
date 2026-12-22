package br.com.meugastos.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Depois de atualizar o app por cima (instalar outra versão): ANTES, se havia jornada rodando, este receptor subia o serviço da
 * bolinha sozinho, em segundo plano. Era o único caminho ligado a "instalar por cima com a jornada aberta", e o motorista viu o
 * app abrir e fechar nessa situação. Agora NÃO sobe nada aqui: o Android restringe serviço em primeiro plano iniciado de fundo
 * (e o tipo localização/uso especial pode ser recusado), e qualquer falha nesse caminho derruba o app.
 *
 * A bolinha volta pelo caminho seguro: ao abrir o app, com a jornada rodando, o site pede "garante a aba" (BolhaActivity, com o app
 * na frente, onde o Android deixa), respeitando abaOffIni (jornada em que a pessoa desligou a aba) e a trava de 2 minutos.
 */
public class Religa extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        try { android.util.Log.i("MeusGastos", "Religa: app atualizado; a aba volta quando o app for aberto (sem iniciar serviço de fundo)"); } catch (Throwable ignorado) { }
    }
}
