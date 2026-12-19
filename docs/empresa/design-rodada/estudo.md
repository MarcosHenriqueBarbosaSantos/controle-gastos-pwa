# Estudo de cor e logo (rodada só de design)

Data: 19/12/2026. Só estudo: nenhum código do app foi mexido.

## O que não consegui ver (honestidade primeiro)
- Não abri as lojas de aplicativos nem os apps. O que digo de Nubank, Inter, C6, Itaú, PicPay, Mobills, Organizze, Rydex, GigU e Uber Driver vem de conhecimento geral, não de tela vista agora. Confirme olhando os apps no seu celular antes de decidir.
- Da pesquisa na web, só consegui ler um texto (Progress, "How to Choose the Right Colors for Fintech"). Um segundo (Monitor do Mercado, cores dos bancos) não abriu. Os outros resultados eram só títulos.
- Teste de sol: não medi sol de verdade. Medi só contraste por conta (números abaixo). Teste no carro, no tablet, ao meio-dia.

## 1) O que os melhores fazem
Fonte lida (Progress): azul é a cor tradicional de finanças, ligada a segurança e confiança; verde lembra dinheiro e crescimento; vermelho lembra perda; laranja pode parecer "barato"; cor muito viva em tudo e gradiente demais atrapalham. Ousadia funciona em pontos isolados.

Padrões que vejo em apps de finanças (conhecimento geral):
- **Uma cor de marca forte, usada pouco.** Ela aparece no botão principal, no logo e num detalhe. O resto é neutro (branco, cinza, preto).
- **Bom e ruim têm cor fixa** (verde e vermelho) e não se misturam com a cor da marca.
- **Fundo claro é o mais comum** em bancos e apps de gastos, porque passa "papel, extrato, clareza". Escuro costuma ser opção ou vem junto com o sistema do celular. Quem usa escuro como padrão (alguns bancos digitais) faz isso como marca, não como regra.
- **Número grande e firme** no saldo, fonte sem enfeite, muito espaço.
- **Logo simples:** símbolo de uma forma só, que funciona pequeno e em uma cor. Ícone do app quadrado com fundo chapado.
- **Tela de abertura (splash):** cor da marca ou fundo neutro, logo no meio, sem animação longa. Entra rápido no Início.
- **Apps de motorista (Uber Driver e outros)**: preto e branco, poucos tons, botão grande, letra grande. Pensado para olhar de relance.

O que isso quer dizer para o Marcos: o app hoje é preto com ciano. Ciano em fundo preto lembra mais "tecnologia" e "jogo" do que "banco". Para passar crédito, falta uma cor de confiança (azul-marinho ou parecida) e fundo claro como padrão.

## Tema claro ou escuro, e o sol
- A observação do dono está certa: claro é o mais comum em finanças.
- Sob sol forte, tela escura com letra clara perde para o reflexo (o vidro vira espelho). Tela clara com letra escura costuma ler melhor de dia. À noite, escuro cansa menos. Isto é regra prática, não medi.
- Brilho do tablet no carro: texto principal precisa de contraste alto. Nas paletas abaixo o texto principal passa de 14:1 e o resto passa de 4,5:1 (mínimo do WCAG).
- Sugestão: padrão "segue o celular", e botão claro/escuro em Ajustes (já existe). Considerar "claro de dia, escuro à noite" no modo motorista.

## 2) Quatro paletas (original, sem marca de terceiros)
Contrastes calculados por script (texto sobre cartão, destaque, bom e ruim sobre cartão).

### Paleta 1: Cobalto (azul firme)
| | Claro | Escuro |
|---|---|---|
| Fundo | #F4F7FB | #0B1220 |
| Cartão | #FFFFFF | #141D2E |
| Borda | #D5DEEA | #26324A |
| Destaque | #1D4ED8 | #7BA4FF |
| Texto | #0F1B2D | #EAF0FA |
| Bom | #15803D | #4ADE80 |
| Ruim | #B42318 | #FF8A80 |
Texto em cima do destaque: branco no claro (6,7:1), #0B1220 no escuro (7,7:1).
Cara: banco moderno, azul de confiança. Risco: azul é comum, chama menos atenção.

### Paleta 2: Petróleo (azul-esverdeado)
| | Claro | Escuro |
|---|---|---|
| Fundo | #F3F7F8 | #081418 |
| Cartão | #FFFFFF | #10222A |
| Borda | #D3E0E4 | #1F3640 |
| Destaque | #0B6E8A | #4CC3E0 |
| Texto | #10242B | #E8F4F7 |
| Bom | #15803D | #4ADE80 |
| Ruim | #B42318 | #FF8A80 |
Texto em cima do destaque: branco (5,8:1) no claro, #06181D (8,8:1) no escuro.
Cara: calma, parente do ciano de hoje (troca suave). Risco: pouca mudança, pode parecer "o mesmo app".

### Paleta 3: Marinho e dourado
| | Claro | Escuro |
|---|---|---|
| Fundo | #F7F6F2 | #0A1424 |
| Cartão | #FFFFFF | #111F36 |
| Borda | #DEDCD2 | #243552 |
| Destaque | #0F2A4A (marinho) | #E3B341 (dourado) |
| Texto | #14202E | #F3F1EA |
| Bom | #15803D | #4ADE80 |
| Ruim | #B42318 | #FF8A80 |
Texto em cima do destaque: branco (14,5:1) no claro, #1A1405 (9,4:1) no escuro.
No claro, o dourado entra só como cor de apoio: logo, selo e botão principal #E3B341 com texto #1A1405 (confira o contraste ao montar). Cara: sério, "patrimônio", mas com brilho. Combina com o tema claro azul-marinho que o app já tem (#0b2545).

### Paleta 4: Grafite e âmbar (visibilidade)
| | Claro | Escuro |
|---|---|---|
| Fundo | #F6F5F1 | #121212 |
| Cartão | #FFFFFF | #1C1C1E |
| Borda | #DCDAD2 | #2E2E31 |
| Destaque | #F2B100 | #FFC629 |
| Texto | #1B1B1B | #F4F4F2 |
| Bom | #15803D | #4ADE80 |
| Ruim | #B42318 | #FF8A80 |
Texto em cima do destaque: #1B1B1B (9,1:1) no claro, #1B1400 (11,7:1) no escuro.
Atenção: âmbar sobre cartão branco dá só 1,9:1. Serve como preenchimento de botão com letra escura, nunca como letra ou linha fina. Cara: chama muito a atenção e é ótimo de longe no carro. Risco: amarelo + preto lembra táxi e aviso; passa menos "banco".

Regra comum às quatro: verde e vermelho só para bom e ruim. Nas paletas 1 e 2 o destaque é azul, então nunca se confunde com o bom (verde).

## 3) Três ideias de logo
1. **Seta de subida dentro de um escudo simples** (uma forma só). Razão: escudo = segurança; seta = saldo que sobra. Funciona pequena e em uma cor. Cuidado: escudo é clichê de antivírus se ficar detalhado.
2. **Letra "M" feita de duas barras de gráfico** (uma mais alta). Razão: lembra Meus Gastos e números ao mesmo tempo, é só da marca, e fica bom em ícone quadrado. É a mais ligada ao nome.
3. **Moeda aberta em formato de rodovia/estrada** (círculo com uma curva que sai). Razão: junta dinheiro e motorista, que é o diferencial do app. Cuidado: pode ficar complicada em 48 px; precisa de teste pequeno.
Para todas: um símbolo, uma cor de marca mais fundo chapado, sem gradiente, sem brilho, legível em 48 px. Não usar roxo, laranja nem verde-limão de outras marcas.

## 4) Recomendação única e riscos
**Paleta 3 (Marinho e dourado), com tema claro como padrão e escuro como opção, e logo da ideia 2 (M de barras).**
Por quê: marinho passa confiança (azul de finanças), dourado dá a atenção que o dono pediu sem copiar ninguém, claro lê melhor no sol e é o que os apps de finanças fazem, e o app já tem um claro marinho pronto para evoluir. Bom e ruim ficam verde e vermelho, sem briga com a marca.

Riscos:
- **Contradiz a escolha do dono de 08/12 (v333, padrão escuro com ciano).** Precisa de um "sim" claro dele. Vale mostrar uma tela de teste lado a lado antes.
- **Não é só trocar variáveis.** Há cores soltas no CSS (ex.: o ciano `#3dd5f3` do modo motorista, um roxo `#5b4bd1` no claro, o degradê do topo). App, site, ícones, `manifest.webmanifest` e `theme-color` têm de mudar juntos (regra 4 do CLAUDE.md), além das fotos do site.
- **Dourado fraco em fundo claro.** Só como preenchimento com texto escuro; nunca letra dourada sobre branco.
- **Dourado perto do laranja** de bancos grandes: manter o tom amarelado (#E3B341), não alaranjado.
- **Sol no carro não foi testado.** Teste num tablet em campo antes de publicar; se o escuro falhar de dia, ofereça "claro automático de dia" no modo motorista.
- Fotos e ícones antigos em circulação (kit de divulgação) ficam desatualizados.
- Custo: rodada média; vale rodar `npm run telas` e `node scripts/axe-telas.mjs` depois.
