# Troca do nome do app: o que muda e em que ordem

Só começa quando o dono disser o nome escolhido. **Não escrever o nome novo aqui antes de o domínio estar comprado** (este repositório é público).

## Antes (dono)
1. Conferir o `.com.br` em registro.br e a marca na busca do INPI (classes 9 e 42).
2. Comprar o domínio. Só então dizer o nome.

## No código (assistente, numa versão só)
- App: `index.html`, `js/`, `manifest.webmanifest`, `404.html`, ícones e imagens de postar.
- Site: `site/index.html`, `site/termos.html`, `site/privacidade.html` ("antes chamado Meus Gastos").
- Mensagens: `supabase/functions/avisos/` e `supabase/emails/`.
- Android: `strings.xml` e o nome do arquivo na publicação. O código do pacote (`br.com.meugastos.app`) e a chave ficam iguais, para quem já instalou poder atualizar.
- Não mudar: os nomes internos do que fica salvo no aparelho (`cg-...`) e o que vem do servidor. Mudar isso apagaria dados.

## Nos painéis (dono entra, assistente orienta)
- Domínio: apontar o novo para o GitHub Pages. O antigo continua pago e leva ao novo.
- Supabase: endereço do site, endereços de volta do login, textos dos e-mails, novo Deploy da função `avisos`.
- Hotmart: nome do produto, descrição, imagens, página de pagamento e e-mail de acesso. Preço, garantia e link de pagamento só mudam se o dono pedir.
- Instagram e Play Store.

## Conferir antes de divulgar
Entrar com conta antiga, recuperar senha, receber aviso, abrir o endereço antigo, atualizar o APK por cima e fazer uma compra de teste com reembolso.
