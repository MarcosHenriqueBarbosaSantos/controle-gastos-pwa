# Feito na v383: Lista de mercado fácil (engenharia web, 21/12/2026)

Pedido do dono: a lista de mercado tem que ser muito fácil para adicionar e para usar dentro do mercado (celular, uma mão, sol, letra grande).

## O que mudou (tela Mercado, `mercado()` em js/app.js)
- Uma tela só. Saíram as abas "Montar a lista" e "No mercado".
- Linha alta (mínimo 64 px; as de verdade ficam com cerca de 74 px), nome em letra grande (19 px).
- À esquerda de cada produto, botão de 56 px com o carrinho: vazio (contorno) = falta pegar; cheio (azul, variável `--series`) = já está no carrinho. A linha inteira também alterna (e o deslizar para a direita continua). Ícone novo `carrinhoCheio` no conjunto `ico()`.
- Quem falta fica em cima; "No carrinho" fica embaixo, com nome riscado e fundo apagado.
- Adicionar: campo de 60 px com o botão grande "Adicionar" (voz e câmera ao lado); itens de um toque logo abaixo (o que a pessoa mais compra ou comprou por último, depois os comuns: arroz, feijão, leite, ovos, pão...). Lista vazia: uma frase e as sugestões à mostra.
- Quantidade com − e + de 46 x 48 px na própria linha.
- Preço, medida, nome, categoria e "Tirar da lista" ficam nos detalhes: toque na linha de baixo do nome ("Pôr o preço" ou o valor). O preço digitado põe o item no carrinho e fecha os detalhes.
- Rodapé fixo e curto: "Faltam N · No carrinho" e o total em número grande, com "Finalizar compra" de 58 px. Desfazer na mesma barra. Aviso de item sem preço, estimado e limite só aparecem quando existem.
- "Mais opções" guarda: lista inteira, compra média, limite, outra categoria, Conta de casal, Comparar mercados, Conferir com a nota, Mandar a lista, Limpar.
- Nada vai ao carrinho sozinho ao adicionar (antes, no modo "No mercado", item com preço conhecido entrava no carrinho). Só entra com o preço digitado ou o toque no carrinho.

## Sem perder dado
Mesma lista, mesmo gravaLista/muda/comDesfaz, mesmos preços por mercado, finalizar, lançar e Desfazer. Nenhuma mudança em banco, Supabase, preço ou Hotmart. Itens antigos aparecem igual.

## Conta nova
`js/calc.js`: `chaveDeProduto`, `contagemDaLista` (faltam e no carrinho) e `sugestoesDoMercado` (recentes primeiro, depois comuns, sem repetir e sem o que já está na lista). Teste: `tests/v383-mercado.test.mjs`.

## CSS
Bloco "v383: Lista de mercado fácil" no fim de css/style.css, só variáveis de cor (o teste confere). Letra Maior/Grande e telas estreitas: a quantidade desce para baixo do nome; o rodapé quebra em duas linhas.

## Conferência
- `node --check js/app.js` ok; `tests/comentario-engole-codigo.test.mjs` ok; `npm test` 1402 de 1402; `npm run validar` ok (v383: config.js, sw.js, novidades.js, index.html; tests/v380-site.test.mjs agora confere 383).
- Capturas (Chrome, sem rede) em /tmp/cap383: 390x844 vazio, poucos itens, carrinho, detalhes, 40 itens, fim da lista, teclado (390x400), letra Maior, tablet 820x1180 e os temas Azul-noite e Preto e azul. Sem rolagem lateral em nenhuma; menor linha 73,75 px; menor botão de carrinho 56 px.
- scripts/telas.mjs, só com filtro (SO=): 16 testes de Mercado migrados para a tela nova (o campo de preço de cima ficou escondido, o preço está nos detalhes). Passam. Também passaram Menu de baixo, Início comum e Motorista barra.
- scripts/telas.mjs ganhou `CHROME=/usr/bin/google-chrome` para ambientes sem Edge.

## Limites
- axe-core não roda aqui (node_modules/axe-core/axe.min.js tem 1 byte). Os testes de acessibilidade do Mercado pulam quando não há axe; rodar no computador do dono antes de publicar.
- Contraste conferido a olho nos 3 temas (texto de preço em --ink-2, riscado em --muted); falta medir com axe.
- Não testado em iPhone nem com o sol real. Sem commit e sem push.

## Decisão do dono
Nenhuma obrigatória. Se quiser, o "Comparar mercados" pode sair de "Mais opções" para um botão visível (hoje fica escondido para a tela ficar curta).
