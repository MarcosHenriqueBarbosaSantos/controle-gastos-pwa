# Revisão v380: persona motorista (celular 390x844 e tablet 1180x820, #motorista, data 14/11/2026)

Nada bloqueia o dia inteiro. Iniciar, lançar Uber e 99, abastecer, pedágio, pausar, continuar, encerrar, Recibo, Resumo do ano e Finanças/Motorista funcionam sem erro. Números batem entre Jornada e Ganhos (R$ 277,80, R$ 1,88/km, semana R$ 1.328,30).

## Atrapalha
1. Lucro do dia com três valores: Jornada R$ 168,20 (R$ 42,01/h); Ganhos Hoje R$ 165,51 (R$ 41,35/h); "custo do carro −R$ 112,29" contra R$ 109,60 lançado (dif. R$ 2,69). Contas separadas em js/app.js ~8195-8213. Proposta: uma regra só em js/motorista.js.
2. "Valendo a pena... acima do que você precisa (R$ 13,24/h)" não bate com o Leitor (boa acima de R$ 50/h, ruim abaixo de R$ 35/h). app.js ~8195.
3. "Por hora (livre de combustível)" fica −R$ 49,98 após abastecer R$ 100. Trocar por "depois do combustível" (POR_HORA_LIVRE, motorista.js ~1331).
4. Custo por km R$ 0,76 x mínimo por km R$ 1,76: nenhuma frase explica a diferença.
5. Iniciar jornada: duas telas (categoria/km e "já ganhou algo hoje?"), ~5 toques. Juntar ou lembrar a última escolha.
6. Jornada rodando no celular: Abastecer, Pedágio e Mapa abaixo da dobra. Subir para perto do círculo.
7. "Lançar o dia": 12 campos e parágrafo de 40 palavras sobre km. Uma frase; km com passageiro em "mais opções".
8. Encerrar (vermelho) colado no círculo de pausar; faixa "Faz 3h15 que você não lança" cobre "Lançar quanto fez até agora".
9. Alvos pequenos: seletor Finanças/Motorista 34 px, "Já paguei" 38, "Combustível do turno" 36, caixinhas "Ida e volta"/"Lançar como ganho" 22. Subir para 44 px ou mais.

## Detalhe
- "Meta de hoje" aparece duas vezes no Início.
- Texto "10:00 às agora".
- Carro: "Anotar o km" quase some (azul sobre azul-marinho).
- Aviso "Novo: dá para trocar a cor" em quase toda tela.
- Menu do tablet mostra Mercado e não Contas (celular é diferente).
- Dois sinais de menos ("−R$" e "-R$").
- Resumo do ano lista cada abastecimento e pedágio (longo na tela).
- Peças do carro: 10 linhas "Anotar a última troca".
- Recibo: data em formato americano no navegador de teste (confirmar num celular em português).

## Resumo do ano (IR)
2026 aparece −R$ 340,30 porque soma a parcela do carro (R$ 1.300). Se parcela não é dedutível, o aviso "leve ao contador" precisa dizer isso. Decisão do dono/contador.

## Decisões do dono
- Parcela do carro entra como gasto no Resumo do ano?
- Mínimo por hora certo: o calculado (R$ 13,24) ou o do Leitor (R$ 35 e R$ 50)?
- Menu do tablet com Mercado ou igual ao do celular?

## Não testado
Conta nova do zero (login fora do ar na rede de teste), mapa, voz, iPhone, fonte grande.
