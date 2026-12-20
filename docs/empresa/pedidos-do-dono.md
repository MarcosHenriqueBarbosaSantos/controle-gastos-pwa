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

- 19/12 10:28: dono aprovou VOLTAR a importar planilha/extrato (colunas marcadas uma vez, prévia, aviso de duplicado); IMPORTA_EXTRATO está false em js/config.js. Exemplo real de planilha dele: GERENCIAMENTO_DE_GASTOS_MENSAL_RICK.xlsx (em uploads). Entra depois da v374, antes do abastecimento.
- 19/12 10:24: dono quer Cor do app Automático (claro de dia, azul-noite à noite), menu Mais mais simples (rodada seguinte) e o app "se explicar sozinho" para quem vem de planilha.
- 19/12 10:29: dono aprovou também: "Posso gastar?" (digita valor, app diz se cabe no mês), aviso de assinaturas esquecidas (já existe assinaturasTela: conferir o que falta) e resumo de domingo (entrou, saiu, quanto guardar; js/semana.js pode já cobrir parte). Filosofia dele: o app traz soluções conforme o que a pessoa está fazendo.
- 19/12 10:33: dono: "Ver todas as contas atrasadas" deve abrir direto uma lista já aberta com TODAS as contas pendentes (fixas e não fixas, de qualquer mês), só rolar, sem tocar para expandir. Fazer na rodada de UX do Início/Mais, depois da v374 (só um agente mexe em app.js por vez).
- 19/12 10:36: dono quer o Início das Finanças como banco: cartão de saldo, depois uma linha do tempo única por data com contas a pagar (atrasadas primeiro, marcadas; "dia X: cartão, carro da mãe...") e o que já foi gasto por dia (extrato), menos texto escrito. Contas atrasadas viram lista direta (já aberta, todos os meses). Rodada v375 de UX do Início/Mais. Ele vai mandar print do Início atual.
- 19/12 10:38: dono sobre a tela Contas: hoje tem muito texto, letra parece pequena e o escuro com azul claro atrapalha (prefere branco, estilo banco); botões "guardar/fazer/amanhã/já paguei" devem ser mais sugestivos e funcionais; ao abrir Contas deve ver TODAS as contas organizadas (próximas, previsão, dia, valor, grandes e claras) e, para motorista, "faça R$ X por dia para ter R$ Y no dia Z" por conta. Entra na rodada v375 (Início + Contas + Mais).
- 19/12 10:39: dono: sem motorista, a conta mostra "Guarde R$ X até o dia Y (seu próximo pagamento)"; com motorista, "Faça R$ X por dia". Regra geral dele para TODAS as telas: pouca coisa escrita, resumido, número e botão grandes, resposta conclusiva e rápida; ninguém lê o app, quer resolver. A rodada v375 inclui o redator cortando texto em todas as abas.
- 19/12 10:43: dono sobre Planejar (a aba que ele mais gostou): (a) simulador de antecipar parcela/conta com juros: nova parcela, última parcela, quanto economiza (usar 13º/férias); (b) sugestão de divisão do que entra em 4 partes de 25% (guardar/reserva, casa, transporte e variáveis, contas fixas), editável, e mostrar "sobrou isso de verdade". Entra depois da v375, protocolo de revisão; advogado do diabo: 25% fixo não cabe para toda renda (motorista, renda variável): sugestão editável, nunca regra.
- 19/12 10:44: dono: a regra "guardar 25% de tudo que entra" deve aparecer no app inteiro como ensinamento financeiro (reserva mínima 25%, depois aumenta; hábito de terminar o mês com 25% guardado; os outros 75% pode gastar). Advogado do diabo: 25% é meta ambiciosa (referências comuns falam 10 a 20%): padrão 25% da regra dele, editável, com caminho para quem não alcança (começa no que dá e sobe); não afirmar que menos "não dá"; sem recomendar investimento específico.
- 19/12 10:47: dono, regras da reserva: os 25% de reserva ficam SEMPRE (o app sempre sugere); guardar a mais num mês NÃO dispensa os 25% do mês seguinte; a reserva é a ÚLTIMA instância (sugerir gastar do uso antes de tocar nela; se tirar da reserva, avisar em uma frase que não é bom); só sugerir subir para 30/40% depois de cerca de um ano guardando 25%.
- 19/12 10:51: dono: na aba Motorista, tirar "contas do mês" e "contas do dia a dia" (ficam só em Finanças). Motorista mostra só coisas de motorista: carro, gastos e custos do carro, quanto está fazendo (ganho, por hora, por km, meta do dia). Entra na v376.
- 19/12 10:53: dono: separar de vez. MOTORISTA (o cartãozinho/pop-up no topo troca de modo) = tudo do motorista: carro, contas do carro, jornada, quanto ganha, o que melhorar. FINANÇAS = pessoas comuns (motorista também usa). Tudo de jornada que aparece fora da aba Motorista deve ir para dentro dela.
- 20/12 09:02: dono quer uma aba/lugar "Organizar contas" na tela Contas: todas as contas atrasadas juntas, para tocar e se organizar (pagar, dar baixa, adiar, dividir, tirar). Hoje existem peças soltas (atrasadasTela, equilibrioTela/"ordem", arrumarTela "Quer recomeçar sem peso?"). Prints reais de 19/12 10:33 (antes da v374) em /mnt/user-data/uploads (IMG_0186 a 0191): achados: Parcela Carro mãe repetida em "Todo dia", metas "Guardar hoje para..." misturadas às contas, três números diferentes de mês no Início.
- 20/12 09:54-09:58: ideia SEGURADA (função grande, decidir depois dos 5 testadores): aba "Eventos de hoje" feita por agente diário que monta a agenda de SP a partir de fontes originais (casas de show, prefeitura, bilheterias; NUNCA copiar o RadarSP) e grava no Supabase; lista por hora de TÉRMINO em faixas (até 18h, 22h, meia-noite, madrugada), 8 principais, local + botão "Ir para lá" (rota), linha de resumo; rodapé clima/rodízio/aeroportos. Referência: imagens do @radarsp.oficial (11/12 e 18/12). Riscos: dado errado/cancelado, termos das fontes (jurídico). Dono perguntou do custo: agente diário custa pouco, medir.
- 20/12 09:50: dono decidiu SITE no tema Claro marinho (branco e azul) + refazer todas as imagens do site (fotos das telas, og.jpg, video-capa com logo M). Agente foi parado por ele; aguardando "retomar".
- 20/12: SQL salas.sql (Comunidade) NÃO aplicado: Supabase MCP pede confirmação do dono; arquivo enviado ao dono para rodar no SQL Editor. Preferência dele: SQL é para eu resolver.
- 20/12 10:13: dono deu aval para eu enxugar/remover do site o que for desconexo ou desnecessário (texto e imagens). Removidas tela-comprovante e tela-detalhe (sem uso; tela-lista fica, o manifest usa). Falta: cortar texto do site (regra 6) e refazer o vídeo do site (visual antigo).
