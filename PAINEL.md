# Painel do Meus Gastos

Um lugar só para saber **onde paramos, o que falta e quem faz o quê**. Atualizado em 14/11/2026, com a **v253** no ar.

Como usar: abra este arquivo no começo de cada dia. Quando terminar um item, troque `[ ]` por `[x]`. Quando o Claude terminar uma rodada, ele atualiza a parte "Onde paramos".

---

## 1. Onde paramos

- **02/01/2027 (v427):** resto dos achados dos agentes: total por mercado (`naRede`), sugestões depois dos itens, Gastar o mínimo, grupo em abas, Mais em setores (Meu mês, Contas e cartões, Guardar e planejar, Salário e cálculos), um Apagar o treino só.
- **02/01/2027 (v426):** dois celulares na mesma conta (a aba lateral só abre no aparelho que dirige); Finanças com "Deve sobrar", um aviso por vez (`js/sinais.js`) e "Para onde foi"; por hora só depois de 15 min; encerrar mostra a sobra; Lista apagada não deixa Desfazer antigo; treino com menos da metade das séries vira "Treino parcial". Achados de 7 agentes.
- **02/01/2027 (v425):** varredura de todas as funções (comum, motorista, letra maior): botões de 42 para 44 px, cartão do veículo que passava da tela, nomes cortados, botões de entender com nome próprio. Função `avisos` publicada no commit 05c4fc8.
- **02/01/2027 (v424):** avisos por área em Ajustes (`js/avisos-tela.js`); hora do treino e evento do dia prontos no servidor (`rotinaDeTreinoEEventos`). Só aparecem no app depois do Deploy da função `avisos`; sem mudança no banco.
- **01/01/2027 (v423):** aviso por voz perto de evento (`AvisoEvento.java`, chave `ve`, liga e desliga em Onde rodar; a posição não sai do aparelho); desafio do dia (`js/desafio-dia.js`, tela das áreas); saiu o Calendário repetido em Contas no celular.
- **01/01/2027 (v422):** acabamento visual de 7 pontos (só `css/tech.css`, bloco no fim); agente `economia` e medidor `scripts/gasto-agentes.py`.
- **01/01/2027 (v421):** lista colada em qualquer campo (`campoDeLista`, `poeLista`); valor e mercado sem anotar preço (`js/precos.js`, pesquisa do Procon-SP de dez/2025: só dentro do app, com fonte; é vedado usar em publicidade); "O que fazer agora" no Início das Finanças (`js/passos.js`); data certa quando o dia vira com o app aberto (`viradaDoDia`); cartão da corrida volta para a altura escolhida (Android).
- **29/12/2026 (v420):** Lista de mercado: "Qual o melhor mercado?" aceita a lista colada (`leListaColada`) e responde só com preço de verdade; "Apagar a lista toda" saiu de Mais opções.
- **29/12/2026 (v419):** sem internet e com o login vencido, o app esperava o login e passava dos 6 s do vigia; agora abre direto com a cópia. O banco da Gestão (`supabase/gestao.sql`) já foi aplicado.
- **29/12/2026 (v418):** desenho próprio de cada área (`css/cena-*.svg`, usados como máscara: seguem a cor do tema), luz nos cartões grandes, vidro só nas duas barras fixas e mais respiro. Tudo no fim de `css/tech.css`.
- **28/12/2026 (v417):** área de Gestão no Mais (só para quem gerencia) e Minhas indicações (só para quem indica). Só aparecem depois de rodar `supabase/gestao.sql`. A função `hotmart` nova guarda por qual link a venda veio: falta o Deploy.
- **28/12/2026 (v415):** tela "Onde rodar" ligada à Comunidade. Dicas de parada conferidas em: uber.com/global/pt-br/r/airports/gru/driver-information, gazetasp.com.br (regras de GRU), panrotas.com.br e mercadoeeventos.com.br (bolsão de Congonhas), baressp.com.br (Espaço Uber no Tietê, notícia sem data). Reconferir de tempos em tempos.
- **28/12/2026 (v413, botões no lugar de links):** "Entender e mudar" e os textos sublinhados viraram botões em todo o app; Contas fixas sem a aba Previstas (repetia a tela Contas) e com o cadastro recolhido; Cartões com os botões arrumados.
- **28/12/2026 (v412, Finanças):** Início com um número só; o livre do mês, a nota, o cartão, a reserva e o fechamento do mês passado ficam em "Mais de (mês)". Contas virou uma lista só do mês (Venceu, Próximos 7 dias, Depois, Pagas), e o total é a soma da lista. Contas de outro mês: uma linha que leva ao mês delas. Extrato com um quadro por dia.
- **28/12/2026 (v411):** Meu grupo: aviso no celular quando um amigo posta e apelidos iguais separados. Ligado no banco em 02/01/2027 (`supabase/grupo-avisos.sql` e função `avisos` no commit 2223ad6).
- **28/12/2026 (v410):** jornada encerrada há mais de 3 dias em outro aparelho voltava aberta (o banco não devolve mais o fim dela). O fim recusado agora fecha no aparelho; turno repetido vira um. O banco falso dos testes ganhou a regra dos 3 dias.
- **28/12/2026 (v409):** treino de 1 hora de quem começa com até 9 exercícios, objetivo novo acerta séries e descanso do treino (`mudaObjetivo`), receita do livro abre pelo grupo (`cardapio.peloNome`), Comparar mercados fora de Mais opções.
- **28/12/2026 (v408):** treino por foco (corpo desenhado, glúteos), dias indicados com o motivo, prazo do treino e troca de lugar, dia a mais, comida puxada do treino, marmita num dia só (`js/marmita.js`), leitura do rótulo (`js/rotulo.js`), valor indicado, lista de mercado sem conta na linha, treino juntos e ranking semanal no grupo. Preços do mercado: 21 de pesquisa pública e 92 estimados, sem ligação com os sites dos mercados.
- **28/12/2026 (v407):** seis áreas usadas como pessoa comum e corrigidas (Finanças, Comida, Treino, Meu grupo, Motorista e entrada do app). Números de hoje iguais em todas as telas (`cabeHoje`), salário atrasado, parcelas, restrições de comida, convite que não se perde e busca com erro de digitação. Teste novo do grupo com duas pessoas: `node scripts/telas-grupo.mjs`. Vídeos parados até a troca do nome (decisão da pessoa dona); a pauta está em `docs/videos/PAUTA.md`. Falta no grupo (pede banco): aviso no celular quando um amigo posta e separar duas pessoas com o mesmo apelido.
- **27/12/2026 (v406, marca nova):** marca com o coração de quatro partes, chave Finanças | Motorista removida (as áreas ficam no alto e na barra), Receber gente (`js/receber.js`), carro alugado (o aluguel é conta da semana, fora do custo por km, e entra nas contas com Desfazer), treino de 10 minutos para dia sem vontade, busca de receitas que respeita o "sem". Revisão de uso por 5 agentes aplicada. Foto que a pessoa encaixa (`js/encaixe.js`) e painel da aba lateral refeito em quatro telas curtas (começo, corridas, detalhes, opções) por três agentes (visual, motorista, funcionamento), com teste que o desenha sem celular (`PainelTest.java`); falta ver num aparelho real. **Falta:** domínio, INPI, `supabase/momentos.sql` e novo Deploy de `avisos`.
- **27/12/2026 (v406, também nesta versão):** Estoque de casa (`js/estoque.js`), ligado à compra, à receita e à lista; conferir atrasadas uma por uma; Férias e 13º no Mais; leitura de ofertas mais firme no site e no Android, com a prova dura em `tests/oferta-dura.test.mjs` (o Android só muda com APK novo).
- **27/12/2026 (v406, pronta, esperando o "sim"; falta rodar `supabase/momentos.sql`):** Momentos do grupo (`js/momentos.js`): foto que só o grupo vê e que some em 24 horas, com legenda, reações, denúncia e bloqueio. Sem o SQL, a fila de fotos não aparece e o resto do app segue igual. Regras testadas em `tests/sql/momentos-teste.sql`. As denúncias chegam na tabela `sugestoes` (tela `momentos`). Também: aviso antes de sair de qualquer edição sem salvar, um só "Já paguei" em destaque, "Nota" ao lado do número, Desafios sem botões repetidos, "Minha meta de peso". **Comida:** mês inteiro (4 semanas; o valor é por semana e a compra pode ser por semana ou do mês todo), misturas preferidas (várias), trocar prato com busca, trocar a semana inteira num toque e 36 receitas novas (191 no total). Cada receita diz a porção média do adulto e da criança (metade), e a dieta pode ser só para quem treina ou para a casa toda. Onde pagar (`js/onde-pagar.js`): cada conta guarda o site da empresa (lista conferida ou link próprio); perto do vencimento o atalho aparece na lista e, na volta, o app pergunta se está paga e o valor. Testes em `tests/v406-mes.test.mjs`.
- **27/12/2026 (v405, no ar):** clareza no app inteiro, feita por 7 responsáveis de área e juntada no ramo `claude/clareza-v405`. Quadro único "Entender e mudar" (`js/porque.js`: `ensina` guarda o tema, `sinal` põe o botão), com por quê, até quando e mudar; ids por área (`ini-`, `plan-`, `con-`, `jor-`, `car-`, `com-`, `tre-`, `lan-`). Pendente de decisão do dono: na Reserva do carro, férias e 13º com lucro acima de R$ 3.500 aparecem com um valor na tela e são salvos com o mínimo. Depois, 5 verificadores (novato, onde desiste, celular, textos, números) e correção do que acharam: mesma sobra em todas as telas, rascunho em limites e metas (`data-rascunho`), treino sem dizer o peso, "Corrigir um ganho" e "Nova conta" à vista, caixinha vazia aparece, "Pronto" anota a comida digitada, botões do treino que sumiam. **Meu grupo** (`js/grupo.js`, pedido do dono): usa as salas privadas do banco (nome com 💪), sem SQL novo; convite em `#grupo=CÓDIGO`; placar lido das próprias mensagens; nada vai sozinho.
- **27/12/2026 (v404, publicada):** primeiro uso mais curto (sem a pergunta inicial e sem os 3 cartões; textos menores em Comece por aqui) e teste de levar a cópia de um celular para outro (`scripts/telas.mjs`, "v404"). Na mesma versão: site de venda com as quatro áreas, vídeo de 30 segundos, fotos novas, termos com o aviso de saúde e o pacote que esconde o código (`scripts/empacota.mjs`, plano em `docs/empresa/esconder-codigo.md`). Receitas: preparo detalhado das 155 (`js/preparo.js`, quantidades calculadas pelas pessoas), 21 receitas novas, dificuldade e busca em Todas as receitas. Até aqui a Hotmart só mandou avisos de teste: nenhuma venda real.
- **27/12/2026 (v403, publicada):** Mais com todas as funções à vista por assunto e filtro (`gruposDoMais` em `js/app.js`), botão "Ver todas as funções" no Início e cópia de segurança com treino e dieta (`js/copia-saude.js`).
- **26/12/2026 (v402, publicada):** áreas com todas as funções à vista, perguntas do treino em 5 passos com o erro ao lado do campo, mudar só um dia, treino para outra pessoa (`outros` em `cg-saude`) e compra separada do que já tem.
- **26/12/2026 (v401, publicada):** comida falada no Lançar, semana da dieta em barras, comidas que a pessoa ensina e postar treino antigo (`js/comida.js`, `js/vida.js`).
- **26/12/2026 (v400, publicada):** postar conquistas, treino, semana, dia de dieta e prato (`js/postal.js`, imagem feita no aparelho, sem dinheiro, peso ou calorias); anotar comida por texto ou voz e dizer se está dentro da dieta (`js/comida.js`); receita para N pessoas com o prato de quem está na dieta separado; preferência de carne ou frango; 15 pratos especiais, só no dia escolhido (padrão domingo).
- **26/12/2026 (v399, publicada):** tela inicial com 4 áreas (`js/areas.js`; Finanças e Motorista continuam com a barra de baixo), melhor mercado para a compra e preços por voz (`js/mercado.js`), 2 a 6 refeições, porção no prato, meta explicada e gasto extra do dia. Também: pedir o prato pelo nome em O que dá para fazer? (`PRATO` em `js/cozinha.js`), 4 receitas de pão, panqueca e bolo simples, fermento biológico separado do fermento em pó. Função `avisos` publicada (versão 25); agendamento de hora em hora criado em 26/12 (`supabase/jornada-avisos.sql`), primeira chamada sem erro.
- **26/12/2026 (v398 no ar):** tela **Meu dia** (`js/comida.js` contas, `js/vida.js` aba Hoje): anel de calorias, proteína, pratos do dia com um toque, "Comi outra coisa", água em copos e treino; guardado só no aparelho (`cg-saude`). Quem precisa de profissional não vê calorias. Cartão com o anel no Início. Lançar sem movimento para os lados. Tablet: Contas é uma tela, o Início usa as partes do celular (`.ini-dupla`), cadastro de conta fixa refeito. **O que dá para fazer?** (`js/cozinha.js`): pedido falado ou escrito (pessoas, refeição, o que tem) vira receita; Meu dia mais curto; metas revistas (limites para quem precisa de profissional, para quem já é magro e para meta própria). **Meu plano** (`js/plano.js`): peso desejado, ritmo, revisão semanal com ajuste aceito pela pessoa, semana de comida em um toque, variar exercícios. Suplementos (whey, creatina) perguntados ao montar o treino; receitas `whey-*` só para quem usa.
- **26/12/2026 (v397 no ar):** Android assinado com chave nova, guardada pelo dono e nos segredos do GitHub (`LOJA_KEYSTORE_B64`, `LOJA_SENHA`). Quem tem o APK antigo precisa desinstalar e instalar de novo.
- **26/12/2026 (v396 no ar):** Treino em 3 toques, com acompanhamento na academia (exercício X de Y, série da vez, descanso, pular, trocar), dias da semana, perna sempre no treino e troca de treino em 2 ou 3 meses. Receitas em 3 perguntas e um dia por vez; lista de mercado com itens em desenho. Início das Finanças mais curto. Meta própria de calorias e proteína, atleta, dia completo. Aviso de cozinhar pronto na função `avisos`: **só funciona depois do Deploy do dono**. Testes de tela antigos atualizados.
- **26/12/2026 (v395 no ar):** nada se perde no Lançar (`js/rascunho.js`), voz melhor (`js/voz.js`), tamanhos `--f1` a `--f7`, Mais com 9 botões. Receitas (`js/receitas.js`, `js/cardapio.js`): cancelar semana, tirar prato, mudar de dia, dias sem carne, vegano, fit, marmita, lanche, ceia, sobremesa, despensa (`S.prefs.despensa`) e lembrete em arquivo `.ics`. Treino, corpo e vitórias (`js/vida.js`, `saude.js`, `treino.js`, `vitorias.js`), guardados só no aparelho (`cg-saude`). O aviso com Desfazer agora aparece dentro do quadro aberto. **Decisões do dono:** guardar treino e medidas na nuvem; aviso de cozinhar por notificação (exige Deploy da função `avisos`). Valores de energia e proteína são aproximados: falta conferir na TACO.
- **25/12/2026 (v393 e v394 no ar):** varredura geral, com três revisões (textos, contas da compra, código da v390 à v392). Corrigido: prato avulso apagava a compra da semana; item já anotado ("Batata", "Arroz") perdia a medida ou duplicava; com tudo no carrinho, mais gente na mesa não punha o que faltava; a régua dizia que não dava quando dava (agora régua e montagem usam a mesma busca, `maisBarata` em `js/receitas.js`); preparo com panela de pressão, frango e ovo mais claro; Desfazer da compra só mexe no que ela criou; teclado grande não aceitava número depois de "+10"; X fecha de vez na tela larga; teclado e atalhos grandes também no tablet; desenho errado em 10 nomes comuns; imagens de compartilhar no marinho do app; gravação do vídeo protegida; motor do mapa numa cópia offline própria (`MOTOR` em `sw.js`). **Não testado daqui:** `npm run telas` inteiro (não termina neste ambiente), mapa com ruas de verdade (o vídeo e o replay foram testados com ruas simuladas) e celular de verdade. `erros_app` sem nenhum erro nos últimos 5 dias (conferido em 25/12, 18:39). **A melhorar:** 23 dos 44 preços de referência são estimativa nossa (letra "e" em `INGREDIENTES`); trocar por preço pesquisado.
- **25/12/2026 (v392):** Receitas com a tela "O que você vai comprar" antes de aprovar (preço da embalagem, quanto usa e quanto sobra). Mapa da jornada com MapLibre GL (em `vendor/`) e ruas do OpenFreeMap (grátis, sem chave), câmera seguindo o trajeto; se não abrir, volta o mapa antigo.
- **Notebook do dono (25/12):** vai continuar também pelo Claude Code no Windows. Uma conversa por vez mexe no projeto: antes de começar, `git pull`; ao terminar, publicar.
- **25/12/2026 (v391):** Mercado ganhou a aba **Receitas** (`js/receitas.js` contas e 66 receitas nossas, `js/cardapio.js` tela): cinco perguntas, régua do valor que responde na hora, semana de café/almoço/jantar dentro do valor, trocar prato, pôr na lista, e "Com o que eu tenho". Referência: app Bunpy (vídeos do dono). Preços de referência de São Paulo (set a nov/2026), trocados pelo que a pessoa já pagou; revisar a cada 3 meses. **Desenho colorido** (emoji do celular) em gastos, categorias, contas e itens de mercado (`js/desenhos.js`). Não temos preço ao vivo por mercado nem foto de prato; texto e foto de sites de receita não podem ser copiados.
- **25/12/2026 (v390):** teclado grande no Lançar e quatro atalhos em quadrados no Início do motorista. Supabase conferido: comprovante, conversa do desafio, salas e avisos já estão no banco; nada para rodar. **Aberto:** (1) APK não abre direito no Android do dono (falta ele dizer o que aparece ao tocar no ícone, modelo e versão do Android); (2) testadores (uns 5, uma semana); (3) compra de teste na Hotmart (dono); (4) advogado olhar termos e privacidade. **Próxima função, só depois dos testadores (aval do dono em 25/12):** áudio curto na comunidade, segurando para falar, com o grupo ouvindo depois; voz ao vivo no estilo Discord fica para depois, talvez como extra pago (custo por minuto conectado, microfone com tela apagada no Android e moderação pesam). Direção do dono: deixar o app o mais integrado possível, unindo o que é repetido.
- **20/12/2026 (v380, pronta, não publicada):** o SITE passou para o tema Claro marinho, igual ao app (decisão do dono); fotos das telas, `og.jpg` e `video-capa.jpg` refeitas com o app atual e o logo M. Ainda no visual antigo: o vídeo `site/video/meus-gastos.mp4/.webm`, `docs/screenshot-*.png`, `docs/telas-celular.png`, e as imagens de divulgação para influenciadores (pasta não está neste ambiente).
- **13/12/2026 (v356 no ar):** app organizado em dois lados (Finanças e Motorista) com a mesma conta; Contas em 3 abas; Jornada em uma tela com 3 abas (Hoje, Ganhos, Carro); corte do dia por app (Uber 04h, 99 e inDrive meia-noite); Desfazer em tudo que apaga ou muda; Desafios e Comunidade revistos; visual novo (v354). Privacidade (v356): Ajudar a leitura vem desligada e pede consentimento, filtro tira nomes, backup do Android desligado, política e termos novos. Banco: texto das leituras antigas apagado e limpeza automática diária (leituras e uso 180 dias, erros 60 dias, pg_cron `limpeza-prazos-privacidade`). Falta: enxugar Mapa, Análise, Planejar, Extrato, Carro e Conquistas (v357); barra de baixo igual nos dois modos (perguntar); testes em celular real, iPhone, tema claro, fonte grande; Hotmart (compra real e comissão); revisão de advogado antes da Play Store. Pendente do dono: publicar de novo a função `avisos` no Supabase.
- **04/12/2026 (v324 no ar):** o trabalho passou a ser feito como uma empresa, um agente por cargo (docs/empresa/README.md; cargos em `.claude/agents/`, 33 habilidades instaladas por projeto em `.claude/skills/`). Rodada 1 em andamento: pesquisa da Rydex, enxugar o app, crítica e sistema escuro de design, dados da leitura, jurídico, QA e teste com a persona motorista (relatórios em docs/empresa/rodadas/).
  - Decisão pendente da pessoa dona: cor de destaque do redesenho (recomendada verde-menta #2ee59d sobre preto; barra de baixo atual fica).
  - Android de 03/12 (v306 a v323): leitura por Acessibilidade e por foto da tela (sem transmitir), cartão único arrastável, aba lateral como a Rydex (em andamento, Print/Embarque/Destino, Street View, lucro, histórico 10/25/50/100), ganhos do 99 pela foto, aba volta sozinha com jornada rodando e some na pausa. Duas versões do APK: completa (precisa desligar o Play Protect) e simples (sem Acessibilidade).
  - Coleta "Ajudar a leitura" grava em `leituras_oferta` (Supabase), ligada no APK de teste.
- **No ar:** v253 em meugastos.com.br. Site de venda em meugastos.com.br/site/.
- **Últimas mudanças (14/11):**
  - O app abre no Início.
  - Jornada: o círculo pausa e continua, e encerrar não pede formulário. Os ganhos são lançados depois.
  - Conversa do desafio, com ditar pelo microfone e ouvir as mensagens novas em voz alta.
  - Início mais curto e com lançar em um toque.
  - Contas com "Lembrar amanhã" e "Não pagar este mês".
  - Escanear explicado com exemplos.
  - No Mais, as ferramentas ficam juntas em Ferramentas.
  - v249 e v250: Início sem vão e um aviso por vez; "Faltam os ganhos de ontem" no motorista; Ferramentas no Mais; primeiros passos sem travar; lançar só com valor e categoria na frente; corrigido um erro ao tocar em "Ontem".
  - v251: Início do motorista com Iniciar jornada em primeiro, conta da meta recolhida, sem atrasadas repetidas, uma dica do carro por vez e Compartilhar minha semana.
  - v252: testes de tela automáticos (`npm run telas`, 17 verificações) que abrem o app e fazem os caminhos de todo dia; os números do Início, do Planejar e da Jornada batem.
  - v253: caixas de aviso legíveis na Jornada no tema claro; testes de tela agora são 21 (Contas fixas, Cartões, Ganhos e tema claro incluídos).
  - v254 (pronta, falta publicar): menu de baixo com Mercado (Mais no topo); Extrato em partes (Meus, Casal, Contas fixas); categoria e km do painel só uma vez; aviso de troca de óleo; Desafio mais colorido; a Conversa do desafio saiu do app.js para js/chat.js.
  - v267 (18/11, publicada): visual de vidro no tema claro (fundo com manchas em body::before, --surface translúcido, bnav fosco) no app e no site; fotos do site refeitas. Bom-dia usa S.prefs.apelido ou o nome do e-mail (antes pegava o nome do recibo, que era o da esposa do dono); tocar no bom-dia muda o nome.
  - v266 (17/11, publicada): Extrato com os exemplos do dono: três números no topo (ext-nums em fraseDoExtrato), aba ativa em azul cheio, valor em letra comum, seta redonda nas linhas.
  - v265 (17/11, publicada): anel da meta do dia na aba Começar (anelDaMeta) com "Faltam R$ X"; atalhos da Jornada com cor suave.
  - v264 (17/11, publicada): visual novo do Início inspirado nas referências do dono (sem copiar marcas): saudação (saudacaoDoDia), anel do livre no mês no cartão azul (anelDoLivre, no lugar da barra), atalhos com cor suave por ação, seta redonda nos cartões. Próximo: levar o anel para a Jornada (meta do dia).
  - v263 (17/11, publicada): horas opcionais no Lançar por prints; ganho e lucro por hora (resumoTurnos, ritmoHistorico) contam só os turnos com horas.
  - v262 (16/11, publicada): Lançar no celular em ordem de uso (valor grande, categoria, forma e data, cartão quando for o caso, Lançar; o resto depois do botão). Também: Falar e Câmera numa faixa baixa; frase do efeito do gasto em palavras ("Faltam R$ X no mês. Com este gasto, faltam R$ Y.") em vez de "Livre agora -R$".
  - v261 (16/11, publicada): foco em uso. Letra do texto Atkinson Hyperlegible Next (app e site), texto base 15px, cinzas mais escuros no claro (--ink-2 #2e3d51, --muted #4a5768); sem o vão azul na aba Começar; fotos do site refeitas. Também: Iniciar sempre no alto, categoria e km perguntados na primeira vez ao tocar em Iniciar (perguntaAntesDeIniciar); menu Mais enxuto (hub Como foi o seu mês com 4 itens; Meus planos, Custo do carro, Custo da casa, Hora, Dicas e Cofrinho fora do menu, mas na busca); um nome só: Lançar outro dia. Uso real (eventos_uso, 60 dias, 12 aparelhos): Início, Extrato, Jornada e Lançar; ferramentas quase sem uso. Próximo item de uso: Lançar mais curto (valor, categoria, Lançar; o resto recolhido).
  - v260 (16/11, publicada): pedido do dono. Jornada parada em duas abas (Começar enxuta com Iniciar no alto e quadradinhos; Resumo e meta com o resto); Mais opções em caixas grandes (2 por linha no celular, 3 no tablet); botão de folga legível; quadradinhos com nome mais escuro.
  - v259 (15/11, publicada): Lançar por prints (js/prints.js): vários prints de uma vez, tablet com apps lado a lado dividido em partes, dia/app/valor/km/pedidos lidos, lembra o app de cada lado, não repete o que já foi lançado; também pelo Compartilhar. Testado com os prints reais do dono (Uber R$ 61,18; R$ 129,03 com 61,7 km e 4 pedidos; R$ 57,10). Plano do app Android com bolinha em docs/plano-android-bolinha.md. Etapa 1 feita no ramo `android` (pasta android/, o GitHub monta o APK e publica em Releases como bolinha-teste-N): falta o dono instalar no tablet e ver se o print sai normal ou preto na Uber, 99 e inDrive.
  - v258 (15/11, publicada): pedido do dono pelo celular. Jornada com quadradinhos (Abastecer, Pedágio, Lançar outro dia, Mais); aviso "N dias desta semana sem ganho"; Lançar o dia mostra os dias que faltam e segue para o próximo depois de salvar (`diasSemGanho` em js/motorista.js); Mais opções em quadradinhos. Aviso de jornada esquecida (`jornadaEsquecida`: pausada 6h+ ou aberta 16h+) com Encerrar e lançar; horas prontas no Lançar o dia.
  - v257 (15/11, publicada): Resumo do ano do motorista (IR, MEI, contador) em js/anual.js, com PDF, planilha e WhatsApp; fotos do site refeitas no claro (script `node scripts/fotos-site.mjs`); site sem a promessa de importar extrato do cartão (está desligado no app desde a v159).
  - SQL de 15/11 aplicados pelo Claude: pago-por, desafio-chat, erros e otimizacao.
  - v256: tema claro de banco como padrão no app e no site (escuro em Ajustes); Jornada e Desafio claros; atalhos em quadradinhos; Extrato agrupado por dia com setinha; Recibo para cliente (corrida particular, no modelo do recibo que você já mandava) com envio pelo WhatsApp, em js/recibo.js.
  - v269 (30/11, no ar; falta rodar supabase/salas.sql): Comunidade (js/salas.js, supabase/salas.sql). Salas da cidade, de ponto de demanda e privadas por código, com texto e áudio curto (segurar para falar, até 20 s, áudios somem em 3 dias). Entrada na Jornada e em Mais. Testes: tests/salas.test.mjs, tests/sql/salas-teste.sql e uma verificação nova em `npm run telas`.
- **Próxima rodada do Claude:** refazer as fotos de telas do site no visual claro; Mercado como tela própria, com ideias de outros apps de lista; foto do painel no fim do dia; continuar dividindo o app.js.

## 2. O que só você pode fazer (em ordem)

- [ ] **Testar a compra na Hotmart.** Compre pelo link `pay.hotmart.com/X108304792E` com outro e-mail. Confira se o acesso é liberado no app e peça o reembolso. É o risco número 1 antes de divulgar.
- [ ] **Testar o link de afiliado.** Com um afiliado de teste, confira se a venda aparece com a comissão combinada (só na primeira venda do plano anual).
- [ ] **Desativar o produto antigo** (link G107911431C) pelo suporte da Hotmart.
- [x] **Ligar o "Quem pagou?" das contas fixas (casal).** `supabase/pago-por.sql` aplicado pelo Claude em 15/11/2026.
- [x] **Ligar a Conversa do desafio.** `supabase/desafio-chat.sql` aplicado pelo Claude em 15/11/2026.
- [x] **Deixar o banco mais rápido.** `supabase/otimizacao.sql` aplicado em 15/11/2026 (e `erros.sql`, aviso de erros do app). Falta só, no painel: Authentication → ligar "Leaked password protection".
- [ ] **Proteção de senha vazada.** No Supabase: Authentication, Policies, ligar "Leaked password protection".
- [ ] **Testar no seu celular:** feche e abra o app, use a jornada, lance um gasto e marque uma conta paga. Anote o que estranhar.
- [ ] **Chamar o primeiro grupo:** de 5 a 10 motoristas, com o link da página e um desafio já criado.

## 3. Vendas e divulgação

- **Preço:** R$ 89 por ano, até 3x sem juros, com 7 dias grátis no app, sem cartão.
- **Afiliados:** 40% na primeira venda e 0% na renovação. Só divulgue o link de parceiro depois do teste de afiliado (item 2).
- **Canal principal:** orgânico, pelo grupo de motoristas, pelos desafios entre amigos e pela imagem do resultado do dia para compartilhar.
- **Mensagem principal:** "Saiba quanto você ganha por hora de verdade, depois do carro."
- **Pendências de material:**
  - [ ] Refazer as imagens do kit de divulgação em azul.
  - [x] Vídeo de 30 segundos com as quatro áreas: `site/video/meus-gastos-30s.mp4` (sem som).
  - [ ] Apresentação para influenciadores (não está neste computador: foi feita em outra sessão; peça para refazer se precisar).

## 4. Métricas para olhar toda semana

O app já mede o uso sem dado pessoal. As consultas prontas estão em `supabase/uso-consultas.sql`: abra o Supabase, SQL Editor, cole uma consulta e clique em Run.

| O que medir | Por que importa | Meta para começar |
|---|---|---|
| Aparelhos que abriram o app por dia | Se o app está sendo usado | Crescer toda semana |
| Ativação: lançou ou iniciou jornada no 1º dia | Se a pessoa entendeu o app | 6 em cada 10 |
| Retorno no dia 1, no dia 3 e no dia 7 | Se virou hábito (é o que faz renovar) | 4 em cada 10 no dia 7 |
| Teste grátis que virou compra | Se a oferta convence | 2 em cada 10 |
| Telas mais abertas | O que manter na frente e o que esconder | Olhar todo domingo |

## 5. O que vale aprender (para depender menos)

1. **Painel do Supabase:** rodar um arquivo SQL e ver uma tabela. É só copiar, colar e clicar em Run.
2. **Painel da Hotmart:** vendas, reembolso, afiliados e cupom.
3. **Pedir mudanças ao Claude:** diga a tela, o que estranhou e o que esperava. Uma captura de tela vale mais que um parágrafo.
4. **Ler as métricas da seção 4** uma vez por semana.
5. **Gravar a tela do celular** para vídeos curtos de divulgação.

## 6. Como trazer ideias de motoristas parceiros

1. Anote a ideia nas palavras da pessoa, numa linha, na seção 7.
2. Cole a lista para o Claude no começo de uma rodada.
3. O Claude agrupa as ideias por tela, faz o que for simples e pergunta antes do que for função grande.

## 7. Ideias recebidas (anote aqui)

- 

## 8. Onde está cada coisa

| O quê | Onde |
|---|---|
| Este painel | `PAINEL.md` |
| Guia para o Claude continuar | `CLAUDE.md` |
| Skills instaladas e para que servem | `docs/HABILIDADES.md` |
| Como publicar uma versão | `docs/PUBLICAR.md` |
| Arquivos do banco (Supabase) | pasta `supabase/` |
| Consultas de métricas | `supabase/uso-consultas.sql` |
| Site de venda | pasta `site/` |
| Antes e depois do redesenho | pasta `docs/redesenho/` |
| Vídeos | pasta `videos/` |
| Material para influenciadores | ainda não está neste computador |
| Logo, personagem e vídeo antigo | pasta acima: `PROJETO APP MEUS GASTOS/` |
