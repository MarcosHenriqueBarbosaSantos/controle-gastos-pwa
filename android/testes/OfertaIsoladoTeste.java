package br.com.meugastos.app;

/**
 * Casos do selo "Destino isolado" (Oferta.destinoIsolado). Roda fora do Android, com classes de mentira para
 * android.content, android.net e org.json (só para Oferta.java compilar):
 *   javac -d /tmp/t -cp <pasta das classes de mentira> android/app/src/main/java/br/com/meugastos/app/Oferta.java android/testes/OfertaIsoladoTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.OfertaIsoladoTeste
 * Os mesmos casos devem passar em destinoIsolado (js/oferta.js).
 */
public class OfertaIsoladoTeste {
    static int falhas = 0;
    static void caso(String nome, String destino, double km, double media, String esperado) {
        String[] r = Oferta.destinoIsolado(destino, km, media);
        String obtido = r == null ? "null" : r[0] + ": " + r[1];
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    public static void main(String[] a) {
        // palavras do endereço
        // estrada, rodovia e km NN: só com a viagem longe (20 km ou mais e o dobro da média)
        caso("estrada longe", "Estrada do Rio Abaixo, Jardim Represa, Mairiporã", 30, 10, "Destino isolado: Estrada · 30 km de viagem; a média é 10 km");
        caso("estr. abreviado longe", "Estr. Municipal, 300, Cotia", 24, 12, "Destino isolado: Estrada · 24 km de viagem; a média é 12 km");
        caso("rodovia com km longe", "Rodovia Anhanguera, Km 32, Cajamar", 40, 12, "Destino isolado: Km de rodovia · 40 km de viagem; a média é 12 km");
        caso("rod. abreviado longe", "Rod. dos Bandeirantes, Jundiaí", 50, 12, "Destino isolado: Rodovia · 50 km de viagem; a média é 12 km");
        caso("Estrada do M'Boi Mirim curta", "Estrada do M'Boi Mirim, 2000, Jardim Ângela, São Paulo", 8, 10, "null");
        caso("estrada sem media", "Estrada de Itapecerica, 5000, São Paulo", 30, 0, "null");
        caso("km 18 de Osasco curto", "Rua A, 10, Km 18, Osasco", 6, 10, "null");
        caso("rodovia curta", "Rodovia Raposo Tavares, 1000, São Paulo", 12, 10, "null");
        caso("sitio com acento", "Sítio Boa Vista, Ibiúna", 12, 0, "Destino isolado: Sítio");
        caso("chacaras", "Rua 5, Chácaras Reunidas, Itapevi", 12, 0, "Destino isolado: Chácara");
        caso("fazenda", "Fazenda Santa Rita, Zona Rural, Atibaia", 12, 0, "Destino isolado: Zona rural");
        caso("vicinal", "Vicinal José Ometto, Hortolândia", 12, 0, "Destino isolado: Estrada vicinal");
        caso("sem saida", "Rua Sem Saída, 10, Vila Nova, Embu", 5, 0, "Destino isolado: Rua sem saída");
        caso("maiusculas", "FAZENDA ÁGUA LIMPA, CABREÚVA", 12, 0, "Destino isolado: Fazenda");
        // o que NÃO é isolado
        caso("rodoviaria nao e rodovia", "Rodoviária Tietê, Av. Cruzeiro do Sul, São Paulo", 15, 0, "null");
        caso("rua comum", "Rua das Violetas, 158, Parque do Horto, Hortolândia", 12, 10, "null");
        caso("km grudado de distancia nao conta", "Av. Paulista, 1000, Bela Vista, São Paulo (3.2 km)", 3, 0, "null");
        caso("vazio", "", 50, 10, "Destino longe: 50 km de viagem; a média é 10 km");
        caso("null", null, 0, 0, "null");
        // distância contra a média das ofertas
        caso("longe sem palavra", "Rua A, 10, Centro, Jundiaí", 45, 12.4, "Destino longe: 45 km de viagem; a média é 12,4 km");
        caso("palavra forte e longe", "Sítio Boa Vista, Ibiúna", 60, 12, "Destino isolado: Sítio · 60 km de viagem; a média é 12 km");
        caso("dobro mas curta (menos de 20 km)", "Rua A, 10", 18, 6, "null");
        caso("longa mas abaixo do dobro", "Rua A, 10", 25, 15, "null");
        caso("sem media ainda", "Rua A, 10", 80, 0, "null");
        caso("exatamente 20 km e o dobro", "Rua A, 10", 20, 10, "Destino longe: 20 km de viagem; a média é 10 km");
        System.out.println(falhas == 0 ? "TODOS OS CASOS PASSARAM" : falhas + " caso(s) falharam");
        if (falhas > 0) System.exit(1);
    }
}
