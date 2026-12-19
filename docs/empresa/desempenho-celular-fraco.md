# Desempenho no celular fraco (medição de 19/12/2026, v375)

Pedido: o celular do dono é lento, com Uber e 99 abertos ao mesmo tempo, e o Meus Gastos demora e trava ao abrir, pausar ou encerrar a jornada.
Só medi e propus. Nenhum arquivo do app foi editado.

## Resumo em 6 linhas

1. O maior problema é um laço que nunca para: o app redesenha, 60 vezes por segundo, o resumo do formulário de Lançar, mesmo escondido. Com a jornada rodando, isso usa de 47% a 86% do processador do celular lento, parado, sem ninguém tocar. Isso esquenta, gasta bateria e deixa cada toque lento.
2. Corrigindo só isso (testado sem editar o app), o uso parado cai de 57% para 4%.
3. Pausar, Continuar e Encerrar custam de 0,5 a 0,7 s com 3 anos de dados porque o app inteiro é refeito a cada toque e uma conta (`fatiasDoTurno`) é refeita para os 400 turnos toda vez.
4. A primeira abertura, sem nada guardado, leva 8,5 s (rede 3G) porque baixa 866 KB de uma vez. Com tudo guardado, leva 1 a 3 s, e quase tudo é o app.js (1,36 MB) sendo lido e executado.
5. Nada é minificado e quase tudo é carregado de uma vez (40 módulos), mesmo o que só se usa em telas raras.
6. No Android, o que mais gasta bateria é ler a tela (foto + reconhecimento de texto) a cada 1,3 a 5 s e o leitor de acessibilidade (só revisão de código).

## Como medi

- Chrome sem tela (`/usr/bin/google-chrome`) com Playwright, 390x844, `#motorista`, celular emulado.
- CPU 6 vezes mais lenta (`Emulation.setCPUThrottlingRate = 6`).
- Rede 3G: um servidor de teste meu (`server.mjs`, porta 5181) imita a GitHub Pages (gzip, `max-age=600`) e limita a velocidade para todos os pedidos juntos, inclusive os do service worker, que o CDP da página não limita. Perfil principal: 1,6 Mbps e 150 ms por pedido. Perfil pior (3G lento): 400 kbps e 400 ms.
- Dados: "poucos" = a demonstração (38 lançamentos, 6 turnos). "3 anos" = 1.944 lançamentos e 400 turnos (o app só guarda 400 turnos: `MAX_TURNOS` em `js/motorista.js:56`, uns 16 meses de trabalho). As preferências ficam com 115 KB.
- Frio = primeira visita, nada guardado. Quente = service worker e cache já cheios.
- "Primeira tela" = o botão Iniciar jornada (ou o círculo da jornada) aparece.
- Toques: clique real do mouse; o tempo é o do navegador (Event Timing: do toque até o desenho), arredondado em 8 ms.
- Os scripts estão em `docs/empresa/medicao-desempenho/` (`prep.mjs` gera os dados, `server.mjs` é o servidor, `medir.mjs` mede). Para repetir depois de uma correção: `node medir.mjs big 5181 6 toques` (ou `carga`, `idle`).

### O que NÃO consegui medir (e por quê)

- A biblioteca do Supabase (jsdelivr) e as fontes do Google: este ambiente bloqueia esses endereços. Nos testes elas responderam vazio. Os pesos delas abaixo são estimativa, não medida.
- Celular de verdade: é Chrome de computador com freio. Serve para comparar antes e depois, não para prometer segundos exatos no aparelho do dono. Um celular fraco pode ser mais lento que 6x.
- Busca dos dados reais no Supabase (3 anos pela rede). O teste usa a demonstração, que lê do aparelho.
- Turnos com trajeto (GPS) e ofertas guardadas: não simulei; deixam tudo maior.
- As linhas de `js/app.js` mudam porque outro agente está editando o arquivo. Os números de linha são de 19/12 e valem como pista; procure pelo nome da função.

## Números (antes)

Primeira tela, CPU 6x, rede 3G (1,6 Mbps):

| Situação | Poucos dados | 3 anos de dados |
|---|---|---|
| Frio (primeira visita) | 6,0 s | 8,5 s |
| Quente (1ª reabertura) | 1,8 s | 2,8 s |
| Quente (2ª reabertura) | 1,1 s | 3,0 s |
| Frio com 3G lento (400 kbps) | não medi | 21 s (primeiro desenho em 7,2 s) |
| Referência: CPU normal, frio / quente | não medi | 5,4 s / 0,95 s |

O frio de 5,4 s com CPU normal mostra que a primeira visita é dominada pela rede; o quente de 0,95 s mostra que, com CPU 6x, o quente é dominado pelo processador.

Tarefas longas (mais de 50 ms) até a primeira tela:

| | Poucos dados | 3 anos |
|---|---|---|
| Quente: maior tarefa | 0,7 a 0,8 s | 1,9 a 2,2 s |
| Frio: maior tarefa | 0,8 s | 3,1 s |
| Tempo bloqueado (TBT) quente | 0,7 a 1,0 s | 2,0 a 2,2 s |

Peso baixado na primeira visita (gzip, igual à GitHub Pages): 866 KB até a primeira tela e 877 KB no total, em 50 pedidos. São 753 KB de JavaScript, 96 KB de CSS e 28 KB de ícones e outros. Sem compactar são 2,86 MB (2,34 MB só de JS). O service worker baixa os 50 arquivos de uma vez e eles disputam a banda com a própria página. Quente: 0 byte (tudo vem do cache do service worker).
Estimativa não medida: biblioteca do Supabase de uns 50 KB compactados e fontes do Google de uns 100 a 200 KB.

Quanto do JavaScript realmente roda na abertura (cobertura por função, 3 anos, frio):

| Arquivo | Tamanho | Usado |
|---|---|---|
| js/app.js | 1,36 MB | 26% |
| js/calc.js | 151 KB | 66% |
| js/motorista.js | 118 KB | 60% |
| js/novidades.js | 108 KB | 100% (são só dados de uma tela rara) |
| js/extras.js | 72 KB | 45% |
| js/leitor.js | 51 KB | 20% |
| js/store.js | 44 KB | 14% |
| js/voz.js | 36 KB | 27% |

Onde o tempo da abertura quente vai (perfil, 3 anos, CPU 6x, uns 3,9 s no total): app.js 1,18 s, leitura e compilação 1,06 s, dia.js 0,82 s (só `fatiasDoTurno` 0,39 s), calc.js 0,56 s, coleta de lixo 0,22 s, motorista.js 0,16 s. A página fica com cerca de 1.030 elementos.

Toques (CPU 6x, 3 anos de dados; entre parênteses, poucos dados):

| Toque | Até desenhar | Observação |
|---|---|---|
| Iniciar jornada | 72 ms (168) | só abre a janela do km |
| Janela do km do painel | 184 ms (224) | |
| "Você já ganhou algo hoje?" > Não ganhei nada (começa de verdade) | 632 ms (256) | refaz o app inteiro |
| Pausar | 648 ms (384) | refaz o app inteiro |
| Continuar | 520 ms (96) | refaz o app inteiro |
| Encerrar, 1º toque | 56 ms (64) | só "arma" o botão |
| Encerrar, 2º toque | 712 ms (288) | refaz o app e abre a janela de perguntas |

Iniciar de verdade são 3 toques e 3 telas (Iniciar, km, "Você já ganhou algo hoje?"). Encerrar são 2 toques mais a janela de perguntas.

Jornada rodando, sem ninguém tocar (10 s, CPU 6x): 5,7 s de processador a cada 10 s com 3 anos de dados (57%). Em outras três medições com poucos dados deu 47%, 64% e 86%. Dentro disso, o relógio de 1 segundo é a menor parte (1% a 4%).

## Os 10 maiores custos, em ordem

Os ganhos são estimativas minhas a partir das medições. Onde escrevo "testado", simulei a correção só no teste, sem mexer no app.

### 1. Laço sem fim no resumo do formulário de Lançar (o pior, e o mais fácil)
- Onde: `js/app.js` por volta das linhas 1195 a 1231: `ligaChipsDoForm` (o `MutationObserver` em `#formLanc` com `childList` e `subtree`), `chipsDoForm` e `resumoDoLancar`, que faz `bt.innerHTML = ...` (linha ~1216).
- O que acontece: `resumoDoLancar` reescreve o resumo; o observador vê a reescrita e chama `sync`, que agenda outro `requestAnimationFrame`, que chama `chipsDoForm`, que chama `resumoDoLancar` de novo. Medi 59 mudanças por segundo, o tempo todo, mesmo com o formulário escondido e na tela da Jornada.
- Correção segura: em `resumoDoLancar`, guardar o último texto montado (por exemplo em `bt.dataset.k`) e só escrever `innerHTML` se mudou. Opcional: `sync` não agendar nada quando o formulário está escondido.
- Ganho testado: uso parado de 5.730 ms para 357 ms a cada 10 s (de 57% para 4%); estilo recalculado de 250 a 450 ms por segundo para 11 ms por segundo. É a maior economia de bateria e calor que existe no app.
- Atenção: isso não deixa o toque em Pausar mais rápido por si só (648 ms antes, 608 ms depois no teste). Resolve o aquecimento, a bateria e a fila de trabalho do celular.

### 2. A conta `fatiasDoTurno` refeita para todos os turnos a cada toque
- Onde: `js/dia.js:106` (`fatiasDoTurno`), chamada por `fatiaTurnos` e por `js/motorista.js` (linha ~149) a cada `render()`.
- Perfil de um toque: 124 ms no Pausar e 301 ms no Encerrar só nessa função, mais coleta de lixo de 140 ms por causa dos objetos novos. Com 400 turnos, 30% a 50% do tempo do toque.
- Correção segura: guardar o resultado por turno encerrado (`WeakMap` ou chave `id + fim`). Turno encerrado não muda, só se for editado (editar gera objeto novo, então o `WeakMap` se invalida sozinho). Teste novo em `tests/` comparando com a versão atual.
- Ganho estimado: Pausar, Continuar e Encerrar de uns 600 ms para uns 300 a 400 ms com 3 anos; a abertura quente perde uns 0,3 a 0,4 s.

### 3. `render()` do app inteiro a cada Pausar, Continuar, Iniciar e Encerrar
- Onde: `js/app.js` `render()` (~863), chamado por `alternaPausa` (~8210), `iniciarJornada` e `encerraJornada` (~8315). Cada chamada refaz `calcMes`, o Início, a barra e a Jornada, mesmo com a Jornada em tela cheia.
- Correção segura: nesses quatro toques, primeiro mudar só o círculo, o botão e o texto de `#motRoot` (o que a pessoa vê) e deixar o resto para depois (`requestIdleCallback` ou `setTimeout(…, 0)` depois do desenho). Início e Extrato são refeitos quando a pessoa voltar para eles.
- Ganho estimado: o toque responde em menos de 150 ms em vez de 500 a 700 ms; o resto do trabalho acontece depois, sem a pessoa esperar.

### 4. Encerrar e Iniciar com telas demais
- Onde: `iniciarJornada` e `passoGanhoDeAntes_` (~7790, a janela "Você já ganhou algo hoje?"), janela do km (`icOk`, ~7750), `armDelete($("motParar"))` (~8218) e `resumoDoEncerrar` (~8445).
- Hoje: Iniciar = 3 toques e 3 telas; Encerrar = 2 toques mais janela de perguntas, tudo isso depois de um `render()` de 700 ms.
- Correção segura (precisa de aprovação do dono, mexe em tela): (a) na janela "Você já ganhou algo hoje?", quando não há ganho a perguntar, pular a janela; (b) Encerrar: abrir a janela de perguntas antes de refazer o app, e nela só um campo "Quanto fez hoje?" com os apps embaixo; (c) o 1º toque de Encerrar não precisa de `render()` nenhum (já não tem: 56 ms).
- Ganho estimado: Iniciar de 3 toques para 1 ou 2; Encerrar abre a janela em menos de 200 ms.

### 5. Primeira visita: 866 KB de uma vez e 50 pedidos
- Onde: `sw.js` lista `ARQUIVOS` (50 arquivos, 2,86 MB sem compactar) e o evento `install` baixa todos com `cache: "reload"`, ao mesmo tempo que a página pede os mesmos arquivos.
- Efeito: frio de 8,5 s com 3 anos (21 s no 3G lento). Com CPU normal ainda leva 5,4 s: é rede.
- Correção segura: instalar primeiro só o que abre o Início e a Jornada (index, 2 CSS, app.js e os módulos que ele precisa) e baixar o resto em segundo plano depois do primeiro desenho (`requestIdleCallback` dentro do service worker já ativo, ou `fetch` em lote pequeno). Manter a regra "tudo da mesma versão" (item da v373) pondo os módulos tardios em um segundo cache da mesma versão.
- Ganho estimado: frio de 8,5 s para uns 5 a 6 s (3G rápido). Maior ganho no 3G lento.

### 6. app.js de 1,36 MB executado inteiro (só 26% das funções rodam na abertura)
- Onde: `js/app.js` (imports nas linhas 2 a 47: 40 módulos, 2,34 MB de JS sem compactar). Uma tarefa única de 1,9 a 2,2 s (3 anos, quente) e de 0,7 a 0,8 s (poucos dados).
- Correção segura: dividir `app.js` aos poucos (já está no plano) e trocar `import` por `import()` sob demanda, uma tela por vez, começando pelas que pesam e são raras: `leitor.js` (51 KB, 20% usado), `voz.js` (36 KB), `prints.js`, `recibo.js`, `anual.js`, `mapa.js`, `video-turno.js`, `extratopdf.js`, `qr.js`, `excel.js`, `mercado.js`, `salas.js`, `chat.js`, `oferta.js`. Cada uma só carrega quando a pessoa abre aquela função.
- Ganho estimado: 30% a 40% menos para ler e executar na abertura (uns 0,6 a 0,9 s a menos no celular lento) e uns 250 a 300 KB compactados a menos na primeira visita.

### 7. Nada é minificado
- Onde: `js/*.js` e `css/*.css` vão como estão escritos, com comentários longos. CSS: 363 KB + 85 KB; JS: 2,34 MB.
- Correção segura: no `npm run validar` ou no passo de publicar, gerar uma pasta de saída com `esbuild --minify` (JS e CSS) e publicar essa; o código-fonte continua igual. Testar com `npm test` e `npm run telas` na saída.
- Ganho estimado: 20% a 30% menos bytes compactados (uns 150 a 200 KB) e 20% a 30% menos tempo de leitura do JS.

### 8. Cada toque grava as preferências inteiras (115 KB com 400 turnos)
- Onde: `js/app.js` `gravaMot` (~6593) chama `salvaPrefs` (~181), que chama `store.savePrefs` (`js/store.js:86`): guarda o JSON inteiro no aparelho e envia tudo ao Supabase. Na demonstração, `structuredClone` e `persist` (`js/store.js:314`), uns 25 ms por toque.
- Correção segura: guardar a jornada que está rodando numa chave pequena à parte (menos de 1 KB) e enviar a lista de turnos só quando muda de verdade (ao encerrar), com espera de 2 a 3 s para juntar toques seguidos.
- Ganho estimado: de 115 KB para menos de 1 KB por toque na rede; menos rádio ligado (bateria) e menos espera na rede 3G. Mexe em como a jornada é salva: precisa de teste de ida e volta (jornada compartilhada, `js/jornada-nuvem.js`).

### 9. Fontes e Supabase vêm de fora (CDN) na primeira visita
- Onde: `index.html` linhas ~110 a 130: Google Fonts com 5 famílias e uns 14 pesos; `supabase.min.js` do jsdelivr com reserva no unpkg. `js/app.js` (~383) espera a biblioteca por até 11 s (`Promise.race` com 11000), e o `index.html` espera 5 s + 4 s pelas duas fontes da biblioteca.
- Risco (leitura de código, não medi por o ambiente bloquear): em 3G ruim e primeira visita, quem usa conta pode esperar de 5 a 11 s por uma biblioteca de fora antes de ver os dados. Já a fonte não bloqueia a tela, mas disputa banda e abre 3 conexões extras (cada uma custa 300 a 600 ms de DNS e TLS no 3G).
- Correção segura: pôr o `supabase.min.js` (versão fixa) e duas fontes em `woff2` só em latim dentro do próprio site e do `sw.js`; cortar as famílias para as que a tela de fato usa (o app usa Atkinson, Bricolage, IBM Plex e JetBrains; confirmar com o design quais sobram).
- Ganho estimado: sem espera de CDN no pior caso (até 9 a 11 s), e uns 3 pedidos a menos na primeira visita.

### 10. Cada versão nova baixa tudo de novo (880 KB) durante o turno
- Onde: `sw.js` `install` com `cache: "reload"` e a regra "a versão nova espera" (v373). O dono publica várias versões por semana; cada celular baixa os 50 arquivos a cada uma, com o app aberto no meio do trabalho.
- Correção segura: nomes com versão só nos arquivos que mudaram (ou comparar `ETag`/hash e baixar só o diferente), junto com o item 5. Fazer a instalação esperar o app ficar parado ou carregando.
- Ganho estimado: de 880 KB para uns 100 a 300 KB por versão; menos dados móveis e menos processador durante o turno.

## Leitura rápida do que não é item mas pesa um pouco

- `setInterval` do relógio de 1 segundo (`js/app.js` ~8227) refaz o quadro `#motVivo` inteiro (`innerHTML`) toda hora e chama `gastosDaJornada`, que percorre todos os lançamentos (1.944 aqui). Mede 1% a 4% de CPU; ainda assim, trocar por atualizar só o texto do cronômetro e refazer o quadro a cada 15 a 30 s ou quando algo muda.
- `atualizaDoCasal` a cada 60 s (~5061), `confereVersao` a cada 30 min, `lembreteDaJornada` a cada 5 min: leves, sem problema.
- 1.030 elementos na tela da Jornada e animações em loop: `jnRespira` (círculo "respira", `css/tech.css:790`) e `motPulso` (`css/style.css:1739`). Medi pouco custo com a correção 1, mas no celular fraco convém parar as duas quando a tela está escura ou com economia de bateria (`prefers-reduced-motion` já desliga o pulso).

## Android (só leitura de código, sem medir)

Estes são os pontos que mais gastam bateria no aparelho, em ordem:

1. `BolhaService.java:82` e `:1077` (`vigiaOferta`): a cada 1,3 s ligado na tomada, 2,2 s na bateria e 5 s com menos de 20%, pega uma foto da tela inteira, copia para um bitmap de 32 bits, reduz e, se a tela mudou, roda o reconhecimento de texto (ML Kit). Com Uber e 99 abertos, a tela muda quase sempre. Sugestão: intervalo mínimo de 3 s, ler só a região da oferta, e parar de ler quando o app em primeiro plano não é Uber, 99 ou inDrive.
2. `res/xml/leitor.xml`: o leitor de acessibilidade escuta `typeWindowContentChanged` com `flagIncludeNotImportantViews` e `notificationTimeout=50`. O Uber e o 99 mudam a tela o tempo todo (mapa, contador). `LeitorService.java:256` lê a cada 250 ms nessas mudanças. Sugestão: `notificationTimeout` de 250 a 500 ms e só os pacotes dos apps de corrida (`android:packageNames`).
3. `BolhaService.java:240`: GPS a cada 15 s ou 25 m, no fio principal. Aceitável, mas o fio principal também faz o resto; mover o tratamento para um fio de fundo.
4. `BolhaService.java:1696` (`olhaGanhos`): outra foto da tela a cada 60 s; e `:99` o relógio a cada 20 s. Leves perto dos dois primeiros.

## Ordem sugerida (menor risco e maior ganho primeiro)

1. Item 1 (uma linha, risco baixo, o maior alívio).
2. Item 2 (memorizar `fatiasDoTurno`, com teste).
3. Item 3 (primeiro desenhar, depois refazer o resto), junto com o aviso de uma frase ao dono.
4. Itens 7, 6 e 9 (minificar, carregar sob demanda, tirar CDN): juntos tiram a espera da primeira visita.
5. Itens 5 e 10 (service worker): mexem na atualização, testar bem antes de publicar.
6. Item 4 (telas de Iniciar e Encerrar): decidir junto com o dono, porque muda o que ele vê.
7. Item 8 (salvar menos): precisa teste de jornada compartilhada.

Depois de cada correção, rodar de novo `node medir.mjs big 5181 6 toques` e `idle`, e acrescentar aqui a coluna "depois".
