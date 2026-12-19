# Menu Mais e Ajustes: o que existe hoje e como deixar mais simples

Data: 19/12/2026 (v374). Só anotação. Nada foi mudado de lugar nesta rodada, a não ser o atalho "Cor do app", que agora é a primeira caixa do Mais. A reorganização fica para a próxima rodada, com o "sim" do dono.

Origem do pedido: o dono disse que nem ele sabe o que tem no menu Mais e que não achava onde mudar a tela (a cor). Fonte: lista feita lendo o código (`renderMais`, `GRUPOS_MAIS`, `GRUPOS_FERR`, `HUBS`, `ASSUNTOS` e `ajustes()` em `js/app.js`). A coluna "Todo dia?" é palpite meu, não é medição: o app tem a contagem "Os que você mais abre" por aparelho, vale olhar os números de uso antes de decidir.

## 1. O que aparece hoje no menu Mais, de cima para baixo

| Item | Para que serve (uma frase) | Todo dia? |
|---|---|---|
| Quem está logado + botão de ajustes (ícone) | Mostra a conta e abre Ajustes | Não |
| Cor do app (novo, v374) | Troca a cor: Automático, Claro marinho, Azul-noite, Preto e azul | Raro, mas tem de ser fácil de achar |
| Os que você mais abre | Atalhos para as 4 telas que a pessoa mais usa (só aparece depois de algum uso) | Sim |
| Extrato | Lista de tudo que foi lançado | Sim |
| Contas | Contas fixas e entradas fixas do mês | Sim |
| Cartões e faturas | Cartões, fatura e limite | Às vezes |
| Planejar (só no modo motorista) | Metas e caixinhas | Às vezes |
| Calendário de vencimentos | Dia em que cada conta vence | Às vezes |
| Conta de casal | Dividir as contas com outra pessoa | Raro |
| Grupo "Seu dia a dia": Modo motorista, Lista de mercado, Comunidade | Jornada do motorista; compras; salas de conversa dos motoristas | Motorista: sim. Mercado: às vezes |
| Grupo "Meu mês": Como foi o seu mês, Conferir meus lançamentos, Escanear e importar, Colar mensagem do banco | Entender o mês; arrumar lançamentos repetidos ou em "Outros"; ler nota, QR, extrato; transformar SMS em lançamento | Às vezes |
| Grupo "Ferramentas" (fechado): Calculadoras, Compartilhar o mês, Exportar e backup | Contas de juros e férias; imagem do mês; Excel, PDF e cópia de segurança | Raro |
| Gastos por assunto (fechado): Minha casa, Meu carro, Mercado e comida, Saúde e beleza, Lazer e roupas, Estudos, Parcelas e dívidas | Ver os gastos agrupados por assunto | Raro |
| Grupo "Ajustes e ajuda" (fechado): Instalar o app, Ajustes e categorias, Ajuda (mostra a versão), Sair | Instalar, configurar, tirar dúvida, sair | Raro |

Dentro de "Como foi o seu mês" abrem: Revisão do mês, Para onde foi o dinheiro, Resumo do ano, Assinaturas. Dentro de "Conferir": Arrumar lançamentos e Para revisar. Dentro de "Exportar e backup": Exportar relatório e Cópia de segurança. Dentro de "Ajuda": Como usar, Novidades, Sugerir melhoria.

Existem ainda ferramentas que só se acham pela busca (lupa): Meus planos, Recibo de corrida, Lançar por prints, Resumo do ano (IR e MEI), Custo do carro ou moto, Quanto vale minha hora, Custo da casa, Pôr o mês em ordem, Cofrinho da semana, Dicas para guardar dinheiro, Gráficos do mês, Ganho contra gasto, Meu desempenho, Conquistas. A pessoa não sabe que elas existem.

## 2. O que existe hoje em Ajustes

| Seção | Para que serve | Todo dia? |
|---|---|---|
| Categorias | Criar, renomear e trocar o desenho das categorias de gasto, entrada e reserva | Raro |
| Seu trabalho | Dizer se é motorista; quem diz "não" deixa de ver o modo motorista e a Comunidade | Uma vez |
| Aparência | Cor do app (agora com Automático e horas), tamanho da letra, contraste alto | Uma vez |
| Saldo | Saldo inicial e a partir de que mês contar | Uma vez |
| Assinatura | Até quando vale o acesso e como renovar | Raro |
| Avisos e lembretes | E-mail, notificação, resumo da semana, aviso de fatura, falta de dinheiro | Uma vez |
| Atalhos (só no tablet) | Ferramentas, Planejar, Ajuda, Sugerir | Às vezes |

## 3. O que está confuso (minha leitura)

1. O mesmo assunto mora em vários lugares: "Resumo do ano" aparece em Como foi o seu mês e também como Resumo do ano (IR e MEI); "Gastos por assunto" repete o que Extrato e Gráficos já mostram.
2. Os nomes não dizem o que a pessoa ganha: "Conferir meus lançamentos", "Pôr o mês em ordem", "Revisão do mês" e "Para revisar" soam parecidos.
3. O que é de uso diário (Extrato, Contas) está misturado com o que é raro (Exportar, Calculadoras).
4. Duas portas para Ajustes (o ícone no topo e a linha no fim) e uma terceira na barra do tablet.
5. Muita coisa só se acha pela lupa, e a pessoa não sabe que ela existe.

## 4. Proposta de agrupamento mais simples (para decidir na próxima rodada)

Cinco blocos, com o nome dizendo o que a pessoa quer fazer:

1. **Ver o meu dinheiro** (todo dia): Extrato, Contas, Cartões e faturas, Calendário de vencimentos.
2. **Meu mês** (toda semana): Como foi o seu mês (junta Revisão, Para onde foi, Gráficos, Ganho contra gasto, Resumo do ano, Assinaturas), Pôr o mês em ordem, Planejar e Meus planos.
3. **Lançar mais rápido**: Escanear e importar, Colar mensagem do banco, Lançar por prints, Lista de mercado. Conferir/Arrumar lançamentos entra aqui como "Arrumar o que já lancei".
4. **Motorista** (só quem é motorista): Modo motorista, Recibo de corrida, Custo do carro, Resumo do ano para IR e MEI, Comunidade.
5. **Configurar e levar comigo** (fechado): Cor do app, Tamanho da letra, Categorias, Avisos, Exportar e backup, Instalar o app, Ajuda, Sair.

Regras para a próxima rodada: o atalho "Cor do app" continua no topo do Mais até a pessoa dizer que já achou (medir com a contagem de toques); cada linha ganha uma frase curta embaixo, igual à de hoje; nenhum item some, só muda de bloco; o número de linhas visíveis ao abrir o Mais cai de cerca de 25 para cerca de 12 (blocos 3 a 5 ficam fechados). A busca (lupa) continua achando tudo pelo nome antigo.

## 5. O que precisa da decisão do dono

- Aprovar ou ajustar os cinco blocos e os nomes.
- Dizer se o Mais deve mudar para todos ou só para quem é novo no app (mudar de lugar o que a pessoa já decorou tem custo).
- Ver os números de uso antes: quais linhas realmente são abertas todo dia.
