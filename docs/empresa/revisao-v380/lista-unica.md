# Lista única v380 (QA + motorista + casa + visão do coordenador). Todas pesam igual; repetidos juntados.

## P1: bloqueia o teste (corrigir primeiro)
1. Contas (celular): botão + (Lançar) não abre e trava a rolagem; Lançar aparece de surpresa ao tocar em Início ou depois de pagar conta. css/style.css:3298 (!important esconde a caixa) e js/app.js:4632. [QA]
2. "Quanto sobra" com vários números: Início Livre R$ 638,80, "O mês dia a dia" R$ 332,44, balão "i" R$ 230, Contas R$ 480; no primeiro uso R$ 2.520,10 e R$ 1.420,10 na mesma tela. Uma conta só em calc.js, um nome só ("Livre para gastar"), os outros removidos ou explicados. Também "Falta pagar" R$ 1.849,90 x R$ 2.097,70. [casa 1,6 + QA 3 + motorista 2]
3. Cartão: "vem em dezembro R$ 334,70" x cartão R$ 454,60 (parcela do tênis R$ 119,90). calc.js:436, app.js:5987. [casa 2 + QA 4]

## P2: atrapalha (nesta rodada)
4. Letra "Maior": número do Início quebra ("R$ 638,8 / 0"); Contas fica 28 px mais larga que a tela. style.css:1359. [QA]
5. Lucro do dia com três valores (Jornada R$ 168,20 / Ganhos R$ 165,51 / custo do carro R$ 112,29 x R$ 109,60). Uma regra só em motorista.js. app.js ~8195-8213. [motorista]
6. Mínimo por hora R$ 13,24 x Leitor R$ 35/R$ 50: usar o mesmo mínimo do Leitor. [motorista]
7. "livre de combustível" -> "depois do combustível" (motorista.js:1331); explicar em uma frase custo/km R$ 0,76 x mínimo R$ 1,76. [motorista]
8. Iniciar jornada: juntar as duas telas (ou lembrar a última escolha); com a jornada rodando, Abastecer/Pedágio/Mapa perto do círculo; Encerrar longe do círculo; faixa "Faz Xh..." não cobre botão. [motorista]
9. "Lançar o dia": 12 campos e parágrafo de 40 palavras -> uma frase, km com passageiro em "mais opções". [motorista]
10. Alvos de toque >= 44 px: seletor Finanças/Motorista (34), "Já paguei" (38), "Combustível do turno" (36), caixinhas (22). [motorista]
11. "Dividir" (Atrasadas) hoje abre a mesma tela de "Organizar tudo": ou divide de verdade (parcelar o valor em datas) ou sai; "Adiar" pergunta a data (hoje+1, +3, +7, escolher) e existe também em A pagar. [casa + coordenador]
12. Duas metas de guardar sem explicação (Início "R$ 250 de R$ 975" = Reserva 25%; Planejar "Falta guardar R$ 127,78" = caixinhas): nomes distintos "Reserva" e "Caixinhas" e uma frase dizendo para que serve a reserva. [casa 5]
13. Só com salário cadastrado: não mostrar "100% livre, nota 80, fechar bem"; mostrar "Cadastre suas contas para ver quanto sobra". [casa 7]
14. Contas A pagar: "Guarde R$ X até o dia 03. Seu próximo pagamento é dia 05" ambígua e com dia já passado; reescrever e bater com "Falta pagar". [casa 8 + QA 9]
15. Mercado Finalizar: o botão "Está certo, lançar R$ 30" tem que lançar de fato (um passo só); "Lista inteira ≈ R$ 482,93" com 3 itens não pode aparecer. [casa 9]
16. Gasto no cartão não mexe no Livre: dizer em uma frase visível ("vai para a fatura de dezembro") logo após lançar. [casa 10]
17. Planejar: aba de baixo acesa deve ser Planejar; "Análise do mês"/"Meus planos" sem parecer link quebrado; "Alimentação 121%" x "vai fechar bem": mensagem coerente. [casa 11]
18. Aba Contas do modo Motorista diz "Atrasadas 0" enquanto Mais > Contas mostra aluguel atrasado: no Motorista rotular "do carro"; duas telas chamadas "Contas": renomear a do Mais ("Cadastro de contas") ou apontar para a mesma. [QA 3,5]
19. Aviso "Novo: dá para trocar a cor": aparece uma vez só, não cobre botões, some sozinho em 6 s. app.js:726. [QA 7 + motorista]
20. Primeiro uso: Contas vazia diz "Tudo pago" duas vezes e mostra Reserva R$ 300 que ninguém criou (app.js:3488, 2655); "Para que você vai usar?" sem botão de confirmar. [QA 8 + casa]
21. Tablet: Extrato corta Editar/Excluir/Valor sem dica de rolagem; menu do tablet igual ao do celular (com Contas). [QA 6 + motorista]
22. Resumo do ano (IR): parcela do carro (R$ 1.300) mostrada em linha separada "não é gasto dedutível, confirme com o contador" e fora do total líquido (sem dar conselho fiscal). [motorista]

## P3: detalhe (fazer se der, sem arriscar P1/P2)
23. "Meta de hoje" duplicada no Início motorista; "10:00 às agora"; "Anotar o km" azul sobre azul-marinho; sinais de menos "−R$"/"-R$"; faixa em branco e ícone solto em Contas; mês "Dezembro" cortado; nome longo cortado no Recibo; menu "Mais" passando por baixo da barra em Atrasadas; Pagas "dia 05/dia 12" x Extrato 03/11 e 11/11; "Claro marinho" quebra em duas linhas; "Moradia é 80%" assusta; Peças do carro com 10 "Anotar a última troca"; Resumo do ano lista cada abastecimento; texto demais em Conta de casal, Comunidade, Escanear, tour (fala de Android, "(MeusGastos.apk)", "backup", "CSV").

## Site (mesma rodada)
24. Cortar texto do site (regra 6): uma frase por bloco; tirar o que for desconexo. Vídeo antigo do site: tirar da página se não der para refazer.

## Decisões já tomadas (dono deu aval geral para corrigir; coordenador decide)
- Mínimo por hora: o do Leitor. Menu do tablet = celular. Parcela do carro fora do líquido do IR, com aviso. Aba Contas do Motorista = só o carro, rotulada.

## Pendentes que NÃO entram agora
inDrive (precisa de print real); backup restaurar jornadas; Menu Mais em 5 blocos; Mapa ao lado da Jornada; recibo/documentos em imagem; importar planilha; eventos (adiado).
