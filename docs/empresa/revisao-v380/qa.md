# Revisão geral QA da v380 (só leitura)

Data do teste: 20/12/2026, app com data fixa em 14/11/2026. Nada foi editado em js/, css/, site/ ou tests/.

## O que eu olhei
- `npm test`: 1364 de 1364 passaram. `npm run validar`: ok, versão 380.
- App aberto no celular (390x844) e no tablet (820x1180), em #demo e #motorista, com cliques de verdade.
- Cenários: primeiro uso (vazio), muitos dados (600 lançamentos, nome enorme, valor de 12 milhões), 3 temas + Automático, letra Grande e Maior, offline (com o serviço de cache), Recibo, Resumo do ano, Comunidade, todos os itens do Mais.
- Console: nenhum erro de JavaScript em nenhum caminho (só pedidos bloqueados por eu estar sem rede).
- `npm run telas` (152 testes): ficou rodando mais de 30 minutos neste ambiente e não deu resultado a tempo. Não conto como "passou".
- Axe não carrega sem rede: não rodei.

## Achados (do mais importante ao menos)

### 1. BLOQUEIA TESTE: o botão Lançar (+) não faz nada na tela Contas
- Passo: Início > Contas (barra de baixo) > toque no + (Lançar). Nada aparece. Depois, ao tocar em Início, a tela de Lançar aparece de repente por cima. Enquanto isso a rolagem da tela fica travada.
- Só no celular. Acontece também depois de pagar uma conta (o caminho mais comum: pagar e já lançar um gasto). No modo motorista também.
- Causa: ao tocar em Lançar a tela continua sendo "contas" e uma regra do CSS esconde a caixa de lançar com `!important`.
- Onde: `css/style.css:3298` (regra `.wrap[data-view="contas"] ... .panel.quick{display:none!important}`) e `js/app.js:4632` (`if (n === "mais") return abrirLancar(...)` não sai da tela Contas). Dica: abrir o Lançar a partir de Contas precisa voltar `S.view` para "inicio", ou a regra do CSS precisa ceder quando `body.lancando`.
- Os testes não pegam isso (nenhum toca em Lançar estando na Contas).

### 2. ATRAPALHA: Letra "Maior" quebra o Início e a Contas
- Ajustes > Aparência > Letra Maior (zoom 1,25).
- Início: o número grande quebra em duas linhas ("R$ 638,8" e "0" embaixo).
- Contas: a página fica 28 px mais larga que a tela; "R$ 628,90", "Já paguei" e "R$ 99,90" ficam cortados na direita, a aba "Novembro" corta e a barra de baixo fica meio escondida. O mesmo estouro aparece no Lançar aberto a partir da Contas.
- Letra Grande está ok (só "A pagar" quebra em duas linhas).
- Onde: `css/style.css:1359` (`html[data-letra="maior"] body{zoom:1.25}`) mais as linhas da tela Contas (`css/style.css` por volta de 3294 a 3330) e o número do cartão azul do Início.

### 3. ATRAPALHA: modo motorista, números de contas que não batem
- Barra de baixo > Contas (título "Contas do carro"): A pagar 1, Atrasadas 0 (só a Parcela do carro, R$ 650).
- Mais > Contas: Aluguel R$ 1.100 "Atrasado", Falta pagar R$ 1.849,90. Extrato e Calendário: Falta pagar R$ 2.097,70. Planejar: "R$ 694,50 em contas que já venceram".
- Quem lê "Atrasadas 0" e depois vê aluguel atrasado acha que o app errou. Decisão da pessoa dona: a aba Contas do motorista mostra só o carro de propósito? Se sim, o nome da aba precisa dizer "Contas do carro" também na barra de baixo.
- Onde: `js/app.js` por volta de 2655 (corpo da tela Contas, ramo `mot`).

### 4. ATRAPALHA: dois números diferentes para a fatura de dezembro, na mesma tela
- Início (demo geral): linha do topo "No cartão, vem em dezembro: R$ 334,70" e, mais abaixo, o cartão "Fatura aberta · dezembro R$ 454,60" (a tela Cartões também mostra 454,60).
- A diferença (R$ 119,90) é a parcela do tênis de outubro: a frase de cima só conta compras do mês. Está certo na conta, mas contraria a regra "número em duas telas tem que bater". Sugestão: trocar a frase para "Compras deste mês no cartão: R$ 334,70" ou mostrar o mesmo valor nos dois.
- Onde: `js/calc.js:436-446` (`noCartaoDoMes`) e `js/app.js:5987` (cartão do Início).

### 5. ATRAPALHA: duas telas chamadas "Contas"
- Barra de baixo > Contas: A pagar | Atrasadas | Pagas ("Contas do mês").
- Mais > Contas: Do mês | Previstas | Do dia a dia ("Contas fixas", com Meses e Encerrar).
- Os números batem (Falta pagar R$ 628,90 no demo), mas são telas diferentes com o mesmo nome. Sugestão: chamar a segunda de "Contas fixas" no Mais.
- Onde: item `mais=f` em `js/app.js` (lista do Mais, "Contas" com "7 contas").

### 6. ATRAPALHA (tablet): Extrato com a tabela cortada
- Tablet, menu Extrato: a coluna Editar/Excluir fica fora da tela e a tabela rola de lado sem nenhuma dica. Com descrição longa (ou muitos dados), a coluna Valor também sai da tela.
- Onde: `table.lanc` e `.tbl` (`css/style.css`), tela Extrato em `js/app.js`.

### 7. ATRAPALHA: aviso "Novo: dá para trocar a cor do app" cobre a tela
- Aparece 2,5 s depois de abrir, dura 12 s, e fica por cima de botões (cobre "Cartão e Parcelas" no Lançar, "Já paguei", "Lançar quanto fez até agora"). É exatamente o que o testador vê nos primeiros segundos.
- Onde: `js/app.js:726`. Sugestão: tirar esse aviso na v380 ou segurar até a pessoa ter lançado o primeiro gasto.

### 8. ATRAPALHA (primeiro uso): Contas vazia diz "Tudo pago" duas vezes
- Quem ainda não cadastrou nada vê em Contas: "Tudo pago em novembro." e "Tudo pago.", e já aparece "Guardar: Reserva de emergência R$ 300,00" que a pessoa nunca criou. Falta uma instrução ("Cadastre sua primeira conta").
- Onde: `js/app.js:3488` (frase "Tudo pago em") e `js/app.js:2655` (`cta-vazio`).
- O Início vazio está bom (lista "Comece por aqui, 0 de 4 feitos").

### 9. DETALHE: texto demais (regra 6) e palavras técnicas
- Conta de casal (Mais): 3 passos + exemplo + texto, mais de 100 palavras. Comunidade: parágrafo inicial de 155 palavras no total da tela. Escanear e importar: 4 descrições de 25 a 28 palavras. Lista de mercado: vazia com 3 frases. Primeiro passo do tour: parágrafo de 6 linhas. Tela de entrada (login): parágrafo de 8 linhas. Recibo e Resumo do ano: uma frase longa cada.
- Técnicas: "(MeusGastos.apk)" no Ajustes (`js/app.js:11180`), "Exportar e backup", "CSV" em Escanear e importar.
- Frase que pode ser lida de dois jeitos: "Guarde R$ 718,90 até o dia 03. Seu próximo pagamento é dia 05." (`js/app.js:2620`). "Próximo pagamento" é o salário ou a conta? Sugestão: "Seu salário cai dia 05."
- "Modo motorista" no Mais do app geral abre "Você roda de quê? Carro / Moto" numa tela quase vazia.

### 10. DETALHE: visual
- Contas (celular): faixa em branco e um ícone de calendário sozinho entre o título e as abas (`css/style.css` perto de 3298).
- Barra de meses fixa em Contas e Planejar corta "Dezembro" ("Deze"), e em Contas o título "Voltar / Contas do mês" fica meio atrás da barra ao rolar.
- Nome de cliente muito longo no Recibo corta sem reticências no cartão de cima.
- "Lançar o dia" quebra em duas linhas na Jornada (390 px) e o texto fica colado na barra.
- "1036% a mais que outubro" em vermelho no Meu carro (demo) e "Transporte 12361429%" com valor gigante: só aparece com dado absurdo, mas é feio.

## O que passou bem
- Primeiro uso: escolha de perfil, tour de 3 passos e "Quanto você recebe" funcionam; Início vazio tem instrução.
- Lançar por digitação (a partir do Início), trocar a data, pagar conta e Desfazer: números atualizam (Falta pagar 628,90 > 529,00 > 628,90 em Início, Contas e Extrato).
- Jornada: iniciar, pausar, continuar, encerrar (toque duplo) sem erro, no celular e no tablet. Meta R$ 199,73 igual no Início e na Jornada.
- Recibo (180,00 + 14,60 = 194,60) e Resumo do ano (ganhos 1.401,50) batem.
- Todos os itens do Mais abrem, nenhum em branco, nenhum erro no console.
- 3 temas e Automático (claro de dia): sem texto ilegível medido nas telas principais. Offline: o app abre e navega.
- Comunidade: a lista de salas abre na demonstração. Não consegui testar o servidor real (sem rede).

## O que precisa da decisão da pessoa dona
1. O achado 1 deve ser corrigido antes de qualquer teste (é a primeira coisa que um testador faz: pagar e lançar).
2. A aba Contas do motorista mostra só o carro de propósito? (achado 3)
3. Frase do cartão: "No cartão, vem em dezembro" (só compras do mês) ou fatura inteira? (achado 4)
4. Renomear o "Contas" do Mais para "Contas fixas"? (achado 5)
5. Manter ou tirar o aviso da cor na v380? (achado 7)

Não testado: iPhone, Android real, voz, câmera/QR, servidor da Comunidade com internet, Hotmart, axe, `npm run telas` completo.
