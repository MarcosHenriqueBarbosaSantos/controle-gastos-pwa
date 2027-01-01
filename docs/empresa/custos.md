# Custo de produção do Meus Gastos (feito pelo RH, 18/12/2026)

Período: o banco (Supabase) foi criado em 29/09/2026; o app começou em 04/11/2026. Hoje (18/12) são 44 dias de app e 80 dias de banco.

| Item | Valor | Fonte | Estado |
|---|---|---|---|
| Supabase (plano) | US$ 0 / mês (plano gratuito) | lido no próprio projeto em 18/12 | confirmado |
| Hospedagem do site e do app (GitHub Pages) | R$ 0 | GitHub gratuito | confirmado pelo uso |
| Build do APK (GitHub Actions) | R$ 0 no uso atual | repositório público/minutos gratuitos | a confirmar se o repositório é público |
| Domínio meugastos.com.br | cerca de R$ 40 por ano no Registro.br (R$ 25,90 a 65 em outras registradoras) | páginas públicas de preço | falta o valor que a pessoa dona pagou |
| Claude (quem ajuda a construir) | Pro US$ 20/mês, Max 5x US$ 100/mês, Max 20x US$ 200/mês (preços públicos, sem imposto) | claude.com/pricing | falta saber qual plano a pessoa dona tem; ver em Configurações > Cobrança |
| Hotmart | sem mensalidade; só tarifa por venda | a confirmar no contrato | ainda sem venda |
| Cloudflare | não contratado | PAINEL | R$ 0 |

## Conta até hoje (estimativa)
- Claude: de 1,5 mês (app) a 2,7 meses (banco). Em dólar sem imposto: Pro cerca de US$ 30 a 54; Max 5x cerca de US$ 150 a 270; Max 20x cerca de US$ 300 a 540. A faixa real depende de quando a assinatura começou e do plano.
- Todo o resto: aproximadamente R$ 0 a R$ 40 (domínio).
- Ou seja, o custo do negócio hoje é quase todo a assinatura do Claude.

## Quando o custo muda
- Supabase passa do gratuito (Pro, a partir de US$ 25/mês) se o banco ou o tráfego passarem do limite do plano; ver `backend-custos` para o ponto de dor.
- Open Finance via Pluggy foi estimado em cerca de R$ 2.500/mês: fora de cogitação por enquanto.
- Venda: a Hotmart cobra uma tarifa por venda e o dinheiro entra bruto menos a tarifa e a comissão de afiliado.

## O que falta para fechar
1. Qual plano do Claude a pessoa dona paga e desde quando (um print da cobrança basta).
2. Quanto pagou pelo domínio e onde.
3. Se o repositório do GitHub é público ou privado.

## Como gastar menos tokens (regra do dono, 01/01/2027)
- O agente `economia` confere o gasto uma vez por semana. A medição é um script (`scripts/gasto-agentes.py`), que não gasta tokens.
- Um agente só entra quando o trabalho é separado e grande. Nunca dois no mesmo assunto.
- Agente recebe a pergunta fechada, os arquivos certos e um limite de buscas; devolve relatório curto.
- Modelo menor para procurar e conferir; o maior só para decidir e escrever o código.
- Saída de comando curta: só falhas e números.
- A tabela de preços do Procon só é refeita quando sai pesquisa nova.
- Bateria completa uma vez por versão; antes disso, só o teste da tela mexida.
- Agentes parados não gastam. No máximo 2 trabalhando ao mesmo tempo.
- Assunto novo, conversa nova: a conversa comprida relê tudo a cada passo e é o maior gasto.
- Vários pedidos juntos em uma mensagem só custam menos que um por vez.
