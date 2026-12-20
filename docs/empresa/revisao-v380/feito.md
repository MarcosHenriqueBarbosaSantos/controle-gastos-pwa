# Rodada v381: o que foi feito (Engenharia web)

Nada foi publicado nem enviado ao git. Supabase, preço e Hotmart não foram tocados. Versão 381 (config.js, sw.js, index.html, novidades.js).
Testes: 1393 de 1393. `npm run validar`: ok. Telas (filtradas) e contraste (3 temas, celular e tablet): ok.

## P1
1. Lançar sumia na aba Contas (celular): CORRIGIDO. Conferido por captura.
2. Números diferentes para a mesma coisa (sobra / livre para gastar): CORRIGIDO. Um nome só, "Livre para gastar", vindo de uma conta só (`livreParaGastar` em calc.js). Em "Falta pagar" as abas agora dizem "A pagar nesta lista". Só o texto do primeiro uso (R$ 2.520 x 1.420) foi reescrito, a conta não mudou.
3. Cartão do mês: Início e cartão com valores diferentes: CORRIGIDO. Conferido por captura.

## P2
4. Letra "Maior" estourava Início e Contas: CORRIGIDO (captura).
5. Lucro do dia com três valores no motorista: NÃO CORRIGIDO. Não consegui reproduzir; o painel e a Jornada já usam a mesma conta. Precisa de um dia com jornada encerrada mais lançamentos para achar o caminho que difere (Dia fechado / custo do carro km x lançado).
6 a 7. Por hora, mínimo por km, custo do km: CORRIGIDO (ritmoAoVivo usa o mínimo do Leitor).
8. Iniciar jornada: pergunta única, botões sob o círculo, Encerrar no fim: CORRIGIDO.
9. Km: só "Km total" à vista, resto em "Mais opções do km": CORRIGIDO.
10. Alvos de toque de 44 px (troca de modo, perfil): CORRIGIDO.
11. Dividir: botão REMOVIDO (função grande). Ficou "Adiar" com Amanhã, 3 dias, 7 dias ou data: CORRIGIDO.
12. Textos de Reserva e Caixinhas: CORRIGIDO.
13. Só salário cadastrado: o Início pede "Cadastre suas contas": CORRIGIDO.
14. Frase "Até dd/mm, quando entra dinheiro...": CORRIGIDO.
15. Mercado: "Está certo, lançar" lança direto: CORRIGIDO no código e nos testes; NÃO conferido de ponta a ponta na tela.
16. Aviso de compra no cartão (vai para a fatura, não tira do livre): CORRIGIDO.
17. Menu de baixo no Planejar e frase do mês: CORRIGIDO. O visual dos links "Análise do mês / Meus planos" não mudou.
18. "Contas" virou "Contas fixas" (Mais, lista, aba); motorista com dica: CORRIGIDO.
19. Resumo do ano: parcela do carro em linha separada (PDF, WhatsApp, CSV, tela): CORRIGIDO.
20. Contas vazias, sem "Tudo pago" duplicado, primeiro botão neutro: CORRIGIDO.
21. Tablet: menu sem item duplicado e Extrato sem corte: CORRIGIDO (captura 820x1180).
22. Aviso da cor do app (uma vez, fora da demo): CORRIGIDO.

## Site
24. Textos encurtados (27 blocos) e seção de vídeo antiga removida do HTML: CORRIGIDO. Arquivos de vídeo continuam no disco (não apaguei).

## P3
23. NÃO FEITO (sem fôlego): Meta de hoje duplicada, "10:00 às agora", "Anotar o km" azul sobre marinho, sinais de menos, mês cortado na barra, nome longo no Recibo, menu Mais sob a barra, Pagas 05/12 x Extrato, "Claro marinho" em duas linhas, "Moradia é 80%", Peças do carro, Resumo do ano com cada abastecimento, texto demais em Casal/Comunidade/Escanear/tour.

## Observação
O contraste acusa "entra / R$ 3.580" em Contas e no Início do tablet: falso alarme antigo (texto fora da barra), não veio desta rodada.
