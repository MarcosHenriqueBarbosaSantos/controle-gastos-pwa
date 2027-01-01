package br.com.meugastos.app;
import android.content.*;
import org.json.JSONObject; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34)
public class AvisoEventoTest {
    static final String J = "{\"eventos\":[{\"id\":\"a\",\"nome\":\"Jogo: Arena\",\"lat\":-23.51306,\"lng\":-46.89944,\"pico\":\"2027-01-05T23:00\"},{\"id\":\"b\",\"nome\":\"Sem hora\",\"lat\":-23.51306,\"lng\":-46.89944}]}";
    static long em(int h, int m) { java.util.Calendar c = java.util.Calendar.getInstance(); c.clear(); c.set(2027, 0, 5, h, m); return c.getTimeInMillis(); }
    Context c; SharedPreferences p;
    @Before public void prepara() { c = RuntimeEnvironment.getApplication(); p = c.getSharedPreferences("avisoEvento", 0); p.edit().clear().putString("json", J).putLong("busca", em(23, 0)).commit(); c.getSharedPreferences("bolha", 0).edit().clear().commit(); }
    @Test public void soPertoENaHora() {
        assertNotNull(AvisoEvento.perto(J, -23.52, -46.90, em(22, 30))); assertNull("longe", AvisoEvento.perto(J, -23.60, -46.90, em(22, 30)));
        assertNull("cedo", AvisoEvento.perto(J, -23.52, -46.90, em(21, 0))); assertNull("tarde", AvisoEvento.perto(J, -23.52, -46.90, em(25, 30)));
        assertNull(AvisoEvento.perto("quebrado", -23.52, -46.90, em(22, 30))); assertNull(AvisoEvento.perto(J, 0, 0, em(22, 30)));
    }
    @Test public void frases() throws Exception {
        JSONObject e = AvisoEvento.perto(J, -23.52, -46.90, em(22, 30));
        assertEquals("Você está perto de Jogo, Arena. O público deve sair perto de 23 horas.", AvisoEvento.fraseDaZona(e, em(22, 30)));
        assertEquals("Você está perto de Jogo, Arena. O público deve estar saindo agora.", AvisoEvento.fraseDaZona(e, em(23, 20)));
        assertEquals("22 e 30", AvisoEvento.hora(em(22, 30))); assertEquals("meia-noite", AvisoEvento.hora(em(24, 0))); assertEquals("1 hora", AvisoEvento.hora(em(25, 0)));
    }
    @Test public void falaUmaVezEObedeceODesligar() {
        AvisoEvento.posicao(c, -23.52, -46.90, em(22, 10)); String k = p.getString("falei", ""); assertTrue(k.startsWith("a|"));
        assertFalse("logo depois", AvisoEvento.oferta(c, -23.52, -46.90, 1, em(22, 15))); assertTrue(AvisoEvento.oferta(c, -23.52, -46.90, 1, em(22, 30)));
        assertFalse("embarque longe", AvisoEvento.oferta(c, -23.52, -46.90, 3, em(23, 0))); assertFalse("sem km", AvisoEvento.oferta(c, -23.52, -46.90, 0, em(23, 0)));
        c.getSharedPreferences("bolha", 0).edit().putString("ve", "0").commit(); assertFalse("desligado", AvisoEvento.oferta(c, -23.52, -46.90, 1, em(23, 30)));
        p.edit().remove("falei").commit(); AvisoEvento.posicao(c, -23.52, -46.90, em(23, 30)); assertEquals("", p.getString("falei", ""));
    }
}
