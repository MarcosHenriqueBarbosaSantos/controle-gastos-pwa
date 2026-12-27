# Meus Gastos: guia para quem continuar o app e o site

Leia este arquivo primeiro. O andamento do negócio (o que falta, Hotmart, métricas) está em [PAINEL.md](PAINEL.md): atualize a seção "Onde paramos" no fim de cada rodada. Ele resume o projeto, como trabalhar com a pessoa dona e como publicar. A lista de habilidades (skills e plugins) por etapa está em [docs/HABILIDADES.md](docs/HABILIDADES.md). A memória do trabalho anterior está em [docs/memoria/](docs/memoria/). Desde 04/12/2026 o trabalho é feito como uma empresa, com um agente por cargo: veja [docs/empresa/README.md](docs/empresa/README.md); os cargos ficam em `.claude/agents/` e as habilidades em `.claude/skills/`.

## O que é
App de controle de gastos (PWA, JavaScript puro, sem framework) com um **modo motorista de aplicativo** (Uber, 99, inDrive). Site de venda em `site/`. Domínio: meugastos.com.br. Hospedagem: GitHub Pages (a `main` é o site no ar). Banco e avisos: Supabase (projeto `ebaivarzdqekmhnyrwxo`). Venda: Hotmart (R$ 89 por ano, até 3x sem juros).

## Onde está cada coisa
- `js/app.js` (telas e eventos, ~9,7 mil linhas; sendo dividido aos poucos), `js/chat.js` (Conversa do desafio), `js/recibo.js` (Recibo de corrida particular), `js/anual.js` (Resumo do ano do motorista para IR e contador), `js/prints.js` (Lançar por prints dos apps), `js/calc.js` (contas puras do mês), `js/motorista.js` (contas puras do motorista), `js/voz.js` (falar para lançar), `js/uso.js` (medição de uso sem dado pessoal), `js/novidades.js` (texto da tela Novidades), `js/config.js` (`APP_VERSAO`).
- `css/style.css` e `css/tech.css`, `index.html`, `sw.js` (cache offline, `VERSAO`), `manifest.webmanifest`.
- `supabase/` (SQL e a função `avisos`; `regras.js` da função é gerado de `calc.js` com `node supabase/functions/avisos/gera-regras.mjs`).
- `tests/` (um arquivo por assunto), `scripts/validar.mjs`, `docs/PUBLICAR.md`.

## Regras da pessoa dona (valem sempre)
1. **Publicar só depois de um "sim" explícito** ("Sim, publicar"). Fim de cada rodada: relatório em linguagem simples e a pergunta "Posso publicar a vNNN?".
2. **Perguntar antes** de preço, Hotmart, função grande nova, mudança no banco e apagar coisas.
3. **Nunca digitar senha ou credencial.** A pessoa entra nos painéis; você só opera depois.
4. **Cores do app e do site mudam sempre juntas.** Desde a v374 (19/12/2026, escolha da pessoa dona) são três temas: Claro marinho (padrão, fundo claro e cartão de saldo marinho), Azul-noite (fundo #0a1424) e Preto e azul (teste, destaque azul-céu). "Automático" = claro das 06:00 às 18:00 e azul-noite no resto. **O SITE (`site/`) usa sempre o Claro marinho, escolha do dono em 20/12/2026 (v380); o Azul-noite é só opção dentro do app.** O `:root` de `site/index.html` repete os valores do tema Claro marinho de `css/style.css`; se mudar um, mude o outro (o teste `tests/cor-v374.test.mjs` confere). Todas as cores vêm de variáveis no começo de `css/style.css` (e no `:root` do site); sem hex solto. O preto com ciano saiu. Verde e vermelho ficam só para "boa" e "ruim". Nunca use a cor de outra marca. O logo M (grosso, pontas arredondadas, branco e azul `#7ab8ff` sobre preto `#05070a`) foi aprovado em 19/12/2026 e entrou na v375: app, site, icons/ e ícone do Android mudam sempre juntos.
5. **Ideias novas devem ser da tela mexida na rodada**, não soltas.
6. **Texto simples e pouco texto (regra do dono, 19/12): cada tela tem número grande, botão claro e, no máximo, uma frase; ninguém lê o app, quer resolver. Texto simples, para quem não é técnico.** Número que aparece em duas telas tem que bater. Se uma frase pode ser lida de dois jeitos, reescreva.
7. "Ajustar antes" sem detalhe = mais melhorias da mesma tela; se repetir, diga que não vê mais nada certo e peça uma frase.
8. **Hotmart:** a compra real e a comissão de afiliado nunca foram provadas. Não divulgue o link de parceiro (40% na primeira venda) antes disso.

## Como trabalhar
- `npm test` roda os testes (devem passar todos). `npm run validar` é a trava antes de publicar.
- `npm run telas` abre o app num navegador (Edge ou Chromium do Playwright, tamanho de celular, data fixa em 14/11/2026) e faz os caminhos de todo dia: lançar, trocar a data, pagar e desfazer, não pagar este mês, escanear, Mais, jornada inteira, conversa do desafio, números iguais entre Início/Planejar/Jornada e acessibilidade sem problema grave. Rode antes de publicar mudança de tela; precisa de `npm i`. Arquivo: `scripts/telas.mjs`.
- Sem Node/Edge (ex.: ambiente de nuvem): `python3 scripts/fotos-site.py` (fotos das telas, usa Playwright em Python e `/usr/bin/google-chrome`) e `python3 scripts/capas-site.py` (`og.jpg` e `video-capa.jpg`, com o logo M). Rode as fotos antes das capas. O vídeo em uso é `site/video/meus-gastos-30s.mp4` (v404); `site/video/meus-gastos.*` é do visual antigo e não aparece no site.
- `node scripts/fotos-site.mjs` refaz as fotos das telas do site (`site/img/tela-*.png`) a partir da demonstração. Rode quando o visual do app mudar, para o site mostrar o app que a pessoa recebe.
- Teste na tela: `npx serve -l 5180 .` e Playwright com `channel: "msedge"`, viewport 390x844. Demonstrações: `#demo` (geral) e `#motorista`. Congele a data com `page.clock.install({ time: new Date("2026-11-04T10:00:00") })`. Use `evaluate` para clicar em botões escondidos ou sobrepostos. Ids do menu de baixo: `inicio`, `l` (Extrato), `mais` (Lançar), `mot` (Jornada) ou `m` (Planejar), `menu` (Mais).
- Acessibilidade das telas: com o servidor local no ar, `node scripts/axe-telas.mjs "#motorista"` (ou `"#demo"`) roda o axe-core em Início, Extrato, Jornada, Mais e Lançar e lista os problemas. Na v243 não restava nenhum grave ou sério, só avisos menores.
- Contas novas vão em `calc.js` ou `motorista.js` (puras) com teste em `tests/`. A tela só monta o texto.
- Para scripts que editam arquivos com texto cheio de barras invertidas, escreva o script com a ferramenta de escrever arquivo, não com heredoc no terminal: o terminal pode trocar `\\n` por uma quebra de linha de verdade.
- Os arquivos da função `avisos` têm CRLF no Windows; normalize antes de comparar com o servidor.

## Como publicar (versão NNN)
1. Aumente `APP_VERSAO` em `js/config.js` e `VERSAO` em `sw.js` (`meus-gastos-vNNN`), e some uma linha em `js/novidades.js`. Módulo novo em `js/` entra na lista de `sw.js`.
2. `npm test` e `npm run validar`.
3. `git add` dos arquivos, commit com mensagem `vNNN: o que mudou` e `git push origin HEAD:main`. A trava `.githooks/pre-push` valida (ative com `git config core.hooksPath .githooks`). Se o git não tiver identidade: `git -c user.name=Claude -c user.email=noreply@anthropic.com commit ...`.
4. Confirme no ar: `curl -s https://meugastos.com.br/sw.js | grep VERSAO` mostra a versão nova (pode levar alguns minutos).
5. Banco ou função `avisos`: ver [docs/memoria/supabase-publicar-sql-e-funcao.md](docs/memoria/supabase-publicar-sql-e-funcao.md). A pessoa clica em Run e Deploy; o sistema de segurança bloqueia isso para o assistente.

## Estado ao passar o bastão (v356 no ar; o resto abaixo é histórico, o atual está em PAINEL.md)
- No ar até a v235: ganho por app com soma, km rodado contra o mínimo por km, barra de baixo visível com a jornada rodando, botão Pausar claro, topo do Início motorista por janelas de dias.
- Publicado na v236: topo do Início em 4 passos (o que você tem, o que vence, quanto por dia, o que sobra) para o motorista e para quem tem salário; Jornada com duas abas durante a jornada (Em andamento e Resumo e meta); abastecer não aumenta mais a meta (`ajusteDoVeiculo` em `js/motorista.js`); bloco "Como a sua meta é montada".
- Pendências: compra real na Hotmart e comissão de afiliado; refazer as imagens do kit de divulgação em azul; apresentação para influenciadores (Slides, 14 slides) e imagens das telas em `divulgacao-influenciadores/telas/`; revisão de coerência de textos em todas as abas; iPhone, tema claro, fonte grande e voz ainda sem teste; Cloudflare na frente do domínio; dividir `app.js`.
- v245 (14/11): app abre no Início; Jornada pausa pelo círculo e encerra sem formulário (ganhos depois, em Ganhos); Conversa do desafio. **Pendente:** rodar `supabase/desafio-chat.sql` no Supabase para a conversa funcionar fora da demonstração.
- A fonte da verdade do plano até o dia 15 é `divulgacao-influenciadores/plano-ate-dia-15.md`.
