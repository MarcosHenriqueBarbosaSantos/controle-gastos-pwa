# Rodada v382: o que foi feito (Engenharia web)

Nada foi publicado nem enviado ao git. Supabase, preço e Hotmart não foram tocados. Versão 382 (config.js, sw.js, novidades.js, index.html).
Testes: 1398 de 1398. `npm run validar`: ok. Contraste (3 temas, 3 tamanhos de letra, #demo e #motorista): só o falso alarme antigo ("entra" / "R$ 3.580" em Contas).

## Achado grave, corrigido
A Lista de mercado NÃO abria desde a v381 (erro "outro is not defined"): um comentário no meio da linha engoliu a declaração de `noMes` e `outro` (js/app.js, tela do mercado). Corrigido e coberto por `tests/comentario-engole-codigo.test.mjs`, que pega esse tipo de comentário.

## 1. Item 5: lucro do dia com três valores (CORRIGIDO)
Roteiro (#motorista, 14/11/2026, relógio avançado 70 min): iniciar jornada; Lançar quanto fez (Uber 85,50 / 99 42,30 / 148 km); Abastecer 100; Pedágio 9,60; encerrar e lançar.
Havia diferença real: a Jornada rodando usava ganho menos gastos lançados (R$ 109,60) e a aba Ganhos usava km x custo por km (R$ 112,29).
Agora uma conta só, `lucroComCusto` em js/motorista.js (teste em tests/lucro-v382.test.mjs). Prova na tela: Jornada rodando (Mais números), Ganhos > Dia e a linha da jornada em Ganhos > Semana mostram custo do carro R$ 112,29 e lucro R$ 15,51. A tela do carro e a frase falada usam a mesma conta. O rótulo muda para "Custo do carro" quando o carro está preenchido.

## 2. Conferido na tela
- Mercado, "Está certo, lançar": com forma de pagamento mais usada que não é cartão, lança direto em um passo, fecha e o Livre cai de R$ 638,80 para R$ 608,80. Quando a forma mais usada é cartão (caso da demonstração), abre o Lançar de propósito (cartão não mexe no Livre).
- Adiar (Contas > conta > Adiar): Amanhã, 3 dias, 7 dias e Outra data; a conta sai da lista e volta no dia. Observação: "Falta pagar em novembro" continua contando a conta adiada (ela ainda vence no mês), então a soma da lista fica menor que esse total. Não mexi; precisa de decisão se quiser outro jeito.

## 3. P3 (item 23)
Corrigido: Meta de hoje duplicada no Início do motorista (saiu a linha repetida); "10:00 às agora" virou "desde 10:00"; "Anotar o km" em branco sobre o marinho (tema Claro marinho); sinal de menos sempre "−" (função brl); meses vizinhos abreviados (Out / Novembro / Dez), nenhum cortado; calendário solto em Contas virou "Calendário"; nome longo no Recibo quebra linha; menu Mais de Atrasadas rola para ficar acima da barra; Pagas diz "vencia dia 05"; "Claro marinho" em uma linha; "Moradia é 80%" virou "O maior gasto é Moradia: 80%" e o botão "Ver os detalhes"; Peças do carro: uma frase e os nomes em botões; Resumo do ano agrupa gastos por nome (detalhe no PDF e na planilha), com teste; textos mais curtos em Conta de casal, Comunidade, Escanear e tour; sem "Android", "(MeusGastos.apk)", "backup" e "CSV" nessas telas e no menu Mais.
Não corrigido: "faixa em branco" em Contas (sobrou um espaço entre o título e o Calendário, sem prejuízo); "Android", "CSV" e "backup" ainda aparecem na Ajuda (FAQ) e no seletor de formato do relatório, onde são o nome real do arquivo.

## 4. Site
13 respostas e textos longos encurtados (FAQ, instalação, demonstração). Nenhuma função nova citada.

## Telas (com filtro) e limites
Passaram: escanear, mercado (menos os que precisam do axe), recibo, resumo do ano, contas em atraso, v379 celular e tablet, Planejar, Início.
Atualizei expectativas antigas em scripts/telas.mjs (v381: Livre para gastar, cartão R$ 454,60, Dividir removido).
Ainda falha: "Contas: três abas (Do mês, Previstas...)", teste antigo da v379; e 4 testes de Mercado que usam o axe, que não carrega aqui sem rede. Rodar no Windows com internet antes de publicar.
