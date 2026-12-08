package br.com.meugastos.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;

import java.io.File;
import java.io.FileInputStream;
import java.io.OutputStream;

/**
 * O que a aba lateral e a tela da foto guardam de cada corrida, só neste celular:
 * "Salvar foto" (a foto vai para a galeria só quando a pessoa toca) e o marcador "Leitura errada".
 * Nada aqui usa a internet.
 */
final class CorridaGuarda {
    private CorridaGuarda() { }
    static final int SALVA = 0, JA_ESTAVA = 1, SEM_FOTO = 2, SEM_PERMISSAO = 3, FALHOU = 4;

    private static File foto(Context c, long t) { return new File(new File(c.getFilesDir(), "ofertas"), t + ".jpg"); }

    /**
     * Copia a foto da corrida para Imagens/Meus Gastos pelo MediaStore. Android 10 ou mais: sem pedir permissão nenhuma.
     * Android 9 ou menos: precisa da permissão de armazenamento já dada (não pedimos aqui). Tocar de novo não repete a foto.
     */
    static int salvaFoto(Context c, long t) {
        File f = foto(c, t);
        if (t <= 0 || !f.exists()) return SEM_FOTO;
        if (Build.VERSION.SDK_INT < 29 && c.checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) != android.content.pm.PackageManager.PERMISSION_GRANTED) return SEM_PERMISSAO;
        String nome = Corrida.nomeNaGaleria(t);
        Uri destino = null;
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                try (Cursor q = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, new String[]{MediaStore.Images.Media._ID},
                        MediaStore.Images.Media.DISPLAY_NAME + "=?", new String[]{nome}, null)) {
                    if (q != null && q.moveToFirst()) return JA_ESTAVA;
                }
            }
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, nome);
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            if (Build.VERSION.SDK_INT >= 29) { v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Meus Gastos"); v.put(MediaStore.Images.Media.IS_PENDING, 1); }
            destino = c.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (destino == null) return FALHOU;
            try (FileInputStream in = new FileInputStream(f); OutputStream out = c.getContentResolver().openOutputStream(destino)) {
                if (out == null) throw new java.io.IOException("sem saída");
                byte[] b = new byte[16384]; int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
            }
            if (Build.VERSION.SDK_INT >= 29) { ContentValues pronto = new ContentValues(); pronto.put(MediaStore.Images.Media.IS_PENDING, 0); c.getContentResolver().update(destino, pronto, null, null); }
            return SALVA;
        } catch (Exception | Error e) {
            if (destino != null) { try { c.getContentResolver().delete(destino, null, null); } catch (Exception ignorado) { } }   // não deixa foto pela metade na galeria
            return FALHOU;
        }
    }

    /** A frase do aviso que aparece depois de tocar em Salvar foto. */
    static String aviso(int r) {
        switch (r) {
            case SALVA: return "Foto salva em Imagens › Meus Gastos";
            case JA_ESTAVA: return "Esta foto já está na galeria";
            case SEM_FOTO: return "A foto desta corrida não está mais no celular";
            case SEM_PERMISSAO: return "Neste Android, libere Armazenamento nas permissões do app para salvar";
            default: return "Não deu para salvar a foto";
        }
    }

    private static android.content.SharedPreferences prefs(Context c) { return c.getSharedPreferences("bolha", Context.MODE_PRIVATE); }
    /** "Leitura errada": a marca fica numa lista só dela (chave "erradas"), fora das ofertas que vão para o app e fora da Coleta. */
    static String erradas(Context c) { return prefs(c).getString("erradas", ""); }
    static boolean errada(Context c, long t) { return Corrida.tem(erradas(c), t); }
    static void marcaErrada(Context c, long t, boolean on) { prefs(c).edit().putString("erradas", Corrida.marca(erradas(c), t, on, Corrida.MAX_MARCAS)).apply(); }
}
