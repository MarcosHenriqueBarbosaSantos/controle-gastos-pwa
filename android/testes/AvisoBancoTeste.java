package br.com.meugastos.app;

/**
 * Casos do leitor de avisos de banco (AvisoBanco.le). AvisoBanco é Java puro: não precisa de classes de mentira.
 *   javac -d /tmp/t android/app/src/main/java/br/com/meugastos/app/AvisoBanco.java android/testes/AvisoBancoTeste.java
 *   java -cp /tmp/t br.com.meugastos.app.AvisoBancoTeste
 * Os mesmos casos devem passar em js/aviso-banco.js. Os textos são exemplos no formato que cada banco usa (não são avisos reais de ninguém).
 * Formato do esperado: tipo|valor|loja|final|parcelas   ("-" = vazio), ou "null".
 */
public class AvisoBancoTeste {
    static int falhas = 0, total = 0;
    static void caso(String nome, String pacote, String titulo, String texto, String esperado) {
        total++;
        AvisoBanco a = AvisoBanco.le(pacote, titulo, texto, 1000L);
        String obtido = a == null ? "null" : a.tipo + "|" + String.format(java.util.Locale.ROOT, "%.2f", a.valor) + "|" + (a.loja.isEmpty() ? "-" : a.loja) + "|" + (a.fim.isEmpty() ? "-" : a.fim) + "|" + (a.parcelas == 0 ? "-" : String.valueOf(a.parcelas));
        if (!obtido.equals(esperado)) { falhas++; System.out.println("FALHOU " + nome + "\n  esperado: " + esperado + "\n  obtido:   " + obtido); }
        else System.out.println("ok " + nome + " -> " + obtido);
    }
    static final String NU = "com.nu.production", ITAU = "com.itau", BRAD = "com.bradesco", SANT = "com.santander.app", BB = "br.com.bb.android",
        CAIXA = "br.gov.caixa.tem", INTER = "br.com.intermedium", C6 = "com.c6bank.app", PICPAY = "com.picpay", MP = "com.mercadopago.wallet",
        PAG = "br.com.uol.ps.myaccount", NEON = "br.com.neon", NEXT = "br.com.bradesco.next";

    public static void main(String[] x) {
        // ---- compras ----
        caso("nubank credito", NU, "Compra aprovada", "Compra de R$ 45,90 aprovada em MERCADO X.", "compra_credito|45.90|MERCADO X|-|-");
        caso("nubank parcelado", NU, "Compra aprovada", "Compra de R$ 300,00 em 3x aprovada em LOJA DO JOAO.", "compra_credito|300.00|LOJA DO JOAO|-|3");
        caso("nubank debito", NU, "Compra no débito aprovada", "Compra de R$ 18,50 aprovada em PADARIA SOL.", "compra_debito|18.50|PADARIA SOL|-|-");
        caso("itau com final", ITAU, "Compra aprovada", "Compra aprovada no cartão final 1234 de R$ 89,90 em POSTO SHELL.", "compra_credito|89.90|POSTO SHELL|1234|-");
        caso("itau debito", ITAU, "Itaú", "Compra no débito aprovada: R$ 32,00 em FARMACIA CENTRAL. Cartão final 5678", "compra_debito|32.00|FARMACIA CENTRAL|5678|-");
        caso("bradesco credito", BRAD, "Bradesco Cartões", "Compra aprovada no cartão de crédito final 4321. Valor: R$ 1.250,00 em MAGAZINE LUIZA.", "compra_credito|1250.00|MAGAZINE LUIZA|4321|-");
        caso("bradesco parcelas", BRAD, "Compra aprovada", "Cartão final 4321 R$ 600,00 em 6x em CASAS BAHIA", "compra_credito|600.00|CASAS BAHIA|4321|6");
        caso("santander", SANT, "Santander", "Compra aprovada de R$ 74,30 no cartão final 9988 em RESTAURANTE BOM PRATO.", "compra_credito|74.30|RESTAURANTE BOM PRATO|9988|-");
        caso("bb debito", BB, "BB", "Compra no débito de R$ 12,00 realizada em LANCHONETE 24H. Cartão final 1111.", "compra_debito|12.00|LANCHONETE 24H|1111|-");
        caso("caixa", CAIXA, "CAIXA Tem", "Compra aprovada R$ 56,70 em SUPERMERCADO DIA", "compra_credito|56.70|SUPERMERCADO DIA|-|-");
        caso("inter", INTER, "Compra no crédito", "Você fez uma compra de R$ 129,99 em AMAZON BR. Cartão final 7777", "compra_credito|129.99|AMAZON BR|7777|-");
        caso("c6", C6, "C6 Bank", "Compra aprovada no cartão final 3030: R$ 25,00 em UBER *TRIP", "compra_credito|25.00|UBER *TRIP|3030|-");
        caso("picpay pagamento", PICPAY, "Pagamento aprovado", "Você pagou R$ 15,00 em CAFE DA ESQUINA", "compra_credito|15.00|CAFE DA ESQUINA|-|-");
        caso("mercado pago", MP, "Compra aprovada", "Compra no débito de R$ 40,00 em OFICINA ZE. Cartão final 2020", "compra_debito|40.00|OFICINA ZE|2020|-");
        caso("pagbank loja depois do valor", PAG, "PagBank", "Compra aprovada R$ 22,40 MERCADO BOM PRECO", "compra_credito|22.40|MERCADO BOM PRECO|-|-");
        caso("neon", NEON, "Neon", "Compra aprovada no crédito de R$ 10,00 em PADARIA PAO QUENTE, cartão final 4545", "compra_credito|10.00|PADARIA PAO QUENTE|4545|-");
        caso("next", NEXT, "Next", "Compra aprovada de R$ 99,00 em 2x em LOJA RENNER. Cartão final 6060.", "compra_credito|99.00|LOJA RENNER|6060|2");
        // ---- Pix e transferências ----
        caso("pix enviado nubank", NU, "Transferência enviada", "Você enviou R$ 50,00 para Joao Silva.", "pix_enviado|50.00|Joao Silva|-|-");
        caso("pix recebido nubank", NU, "Pix recebido", "Você recebeu uma transferência de R$ 200,00 de Maria Souza.", "pix_recebido|200.00|Maria Souza|-|-");
        caso("pix itau recebido", ITAU, "Pix recebido", "Você recebeu um Pix de R$ 85,00 de CARLOS PEREIRA.", "pix_recebido|85.00|CARLOS PEREIRA|-|-");
        caso("pix bradesco enviado", BRAD, "Pix enviado", "Pix enviado de R$ 120,00 para ANA LIMA realizado com sucesso.", "pix_enviado|120.00|ANA LIMA|-|-");
        caso("pix inter recebido", INTER, "Pix recebido", "Pix recebido: R$ 1.500,00 de EMPRESA XYZ LTDA", "pix_recebido|1500.00|EMPRESA XYZ LTDA|-|-");
        caso("pix picpay enviado", PICPAY, "Pix enviado", "Você pagou R$ 30,00 com Pix para PEDRO ALVES", "pix_enviado|30.00|PEDRO ALVES|-|-");
        // ---- outras entradas ----
        caso("ted recebida", BB, "Transferência recebida", "Você recebeu uma TED de R$ 2.800,00 de EMPRESA ABC.", "recebido|2800.00|EMPRESA ABC|-|-");
        caso("salario", ITAU, "Crédito em conta", "Salário de R$ 3.500,00 creditado na sua conta.", "recebido|3500.00|-|-|-");
        caso("deposito", CAIXA, "CAIXA", "Depósito recebido de R$ 150,00 na sua conta.", "recebido|150.00|-|-|-");
        // ---- NÃO são movimentação ----
        caso("fatura fechou", NU, "Fatura fechada", "A fatura do seu cartão fechou em R$ 1.234,56. Vence dia 10.", "null");
        caso("codigo", ITAU, "Itaú", "Seu código de verificação é 123456. Não compartilhe.", "null");
        caso("saldo", BRAD, "Saldo disponível", "Seu saldo em conta é R$ 2.000,00.", "null");
        caso("propaganda", NU, "Ganhe até R$ 500", "Oferta pré-aprovada de empréstimo de R$ 5.000,00 para você.", "null");
        caso("compra recusada", NU, "Compra recusada", "Compra de R$ 45,90 em MERCADO X foi recusada.", "null");
        caso("limite", C6, "C6 Bank", "Seu limite aumentou para R$ 3.000,00.", "null");
        caso("cobranca", PICPAY, "Cobrança", "João solicitou uma cobrança de R$ 20,00.", "null");
        caso("pix agendado", ITAU, "Pix agendado", "Pix agendado de R$ 100,00 para 10/12.", "null");
        caso("cashback", MP, "Cashback", "Você ganhou R$ 5,00 de cashback.", "null");
        caso("fatura paga", NU, "Pagamento da fatura", "Pagamento da fatura de R$ 800,00 recebido.", "null");
        caso("sem valor", SANT, "Compra aprovada", "Compra aprovada no seu cartão.", "null");
        // ---- só os bancos da lista ----
        caso("app que nao e banco", "com.whatsapp", "Compra aprovada", "Compra de R$ 10,00 aprovada em LOJA", "null");
        caso("sem pacote", null, "Compra aprovada", "Compra de R$ 10,00 aprovada em LOJA", "null");
        // ---- formatos de valor ----
        caso("valor com milhar", NU, "Compra aprovada", "Compra de R$ 12.345,67 aprovada em CONCESSIONARIA", "compra_credito|12345.67|CONCESSIONARIA|-|-");
        caso("sem centavos", NU, "Compra aprovada", "Compra de R$ 50 aprovada em LOJA A", "compra_credito|50.00|LOJA A|-|-");
        caso("titulo vazio", NU, null, "Compra de R$ 9,90 aprovada em BANCA JORNAL.", "compra_credito|9.90|BANCA JORNAL|-|-");
        System.out.println(falhas == 0 ? "TODOS OS " + total + " CASOS PASSARAM" : falhas + " de " + total + " caso(s) falharam");
        if (falhas > 0) System.exit(1);
    }
}
