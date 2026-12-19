# Tudo que a pessoa dona pediu, e onde está (18/12/2026)

Legenda: FEITO = publicado e testado por robô. Falta o teste dele no aparelho onde está marcado "aparelho". PENDENTE = não feito. DECISÃO = depende dele.

## Feito
- Barra de baixo igual nos dois modos; telas enxutas e mais visuais (v357).
- Aba lateral e cartão da oferta: mais fácil de tocar, compacta, fundo sólido, embarque/destino com cores, Street View só sob pedido, "aceitei" automático (v358 a v361). Aparelho.
- Aba liga sozinha com jornada de outro aparelho + botão "Ligar a aba lateral" (v371). Aparelho.
- Jornada sincera e conexa: início/fim, "já rodou hoje", sem dobrar ganho, encerrar às HH:MM (v362, v363, v370).
- Ganho da jornada aparece em Finanças (faixa), saque da Uber não conta em dobro, corte do dia por app, conta paga por gasto, km do painel (v370).
- Ganho no dia certo do app, pergunta ao encerrar, jornada de ontem aberta (v372).
- Mapa: legenda, quadrados visíveis, cartão por corrida (v364). Aparelho.
- Conta esquecida: "Você ainda paga isso?" (v362). Fechamento do mês e cartão numa frase só (v365).
- Mercado com preço e comparação entre mercados (v366, v367).
- Botões com 44 px (v368).
- Jornada celular + tablet (v369, código pronto). Falta rodar o SQL (OK dele) e testar nos dois aparelhos.
- Privacidade, termos e limpeza de textos antigos e prazos (v356 e banco).
- Equipe de agentes em divisões, RH com custo de produção (18/12).

## Em andamento
- Entrada do app no celular que às vezes não abre: vigia de abertura e boot à prova de rede (v373).
- Rodada de conferência da v372 (QA, auditor, novato, acessibilidade, UX/visual, advogado/RH) e reunião final.

## Pendente (pedido dele, ainda não feito)
1. inDrive com valor "muito maior": falta print de uma oferta errada.
2. Pergunta de abastecimento no fim da jornada, recomendação de tanque cheio, média km/l por tanque, gasto na categoria combustível.
3. Redesenho: cor (decisão), logo mais forte, tema claro como padrão?, tela de abertura, aparência de empresa grande.
4. Tirar de verdade o que é desnecessário em cada tela (não só esconder).
5. Mapa do fim da jornada.
6. Custo de produção até hoje (precisa dos valores dele: Claude, Supabase, domínio etc.).
7. Teste de 3 meses repetido a cada mudança grande; Comunidade/Desafios com 2 aparelhos.
8. Resumo do ano do motorista: decisões sobre parcelado e entrada manual "Uber da semana".

## Guardadas (só quando o app estiver redondo)
Som do veredito; área de atuação (Lapa, Osasco, Vila Leopoldina) com aviso; avisos por localização (posto, mercado, pedágio, "Encerrar a jornada?" em casa), sempre só perguntando; corrida lançada uma a uma; R$/h por região; conta de casal "passar gasto"; "Já recebeu?"; assinaturas esquecidas; resumo de domingo; Open Finance (caro).

## Só ele pode fazer
Escolher a cor; OK do SQL da jornada; Deploy da função avisos no Supabase; compra de teste na Hotmart; advogado; convidar testadores; testar no carro (APK v371+).

## Regras para o app ficar completo (propostas)
1. Nenhuma função nova sai sem teste de robô, cenário de uso real e rodada de conferência (quem faz, quem confere, quem confere o conferente).
2. Todo número de dinheiro bate em todas as telas; refazer a simulação de 3 meses a cada mudança grande.
3. Toda ação com dinheiro tem Desfazer.
4. Todo caminho do carro: no máximo 2 toques, botão de 44 px, legível ao sol e com letra grande.
5. O app sempre abre, mesmo sem rede ou com cache velho (vigia de abertura).
6. Dado e localização só com consentimento claro; o app pergunta, nunca lança sozinho.
7. Cada rodada termina com uma lista só (coordenador), no máximo 3 perguntas para ele.
8. Nada novo enquanto houver problema grave aberto.
9. (19/12, palavra dele) O congelamento de função nova vale para pedidos soltos DELE, para evitar escopo sem fim. Ideia ou função necessária achada pelos agentes ou pelo diretor PODE entrar, desde que passe pelo `advogado-do-diabo` e pelas três camadas de conferência, e que o diretor conte a ele em uma frase.
