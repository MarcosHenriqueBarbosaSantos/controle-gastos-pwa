# A empresa Meus Gastos

Pedido da pessoa dona (04/12/2026): trabalhar como uma empresa, cada cargo olhando uma parte do app.
Cada cargo é um agente do Claude, definido em `.claude/agents/<cargo>.md`, com as habilidades de `.claude/skills/` (fontes em `.claude/skills/NOTICE.md`).
No Claude Code, os cargos aparecem sozinhos como agentes ao abrir esta pasta.

## Quem é quem
| Área | Cargo | Olha |
|---|---|---|
| Direção | diretor (o Claude da conversa) | junta tudo, decide com a pessoa dona, publica |
| Produto | `produto` | o que entra, o que sai, repetição e excesso de informação |
| Produto | `pesquisa` | concorrentes (Rydex, GigU, StopClub) e referências visuais: como funciona e por quê |
| Design | `design` | identidade, telas, textos curtos, acessibilidade visual |
| Engenharia | `web` | app web e site |
| Engenharia | `android` | botão flutuante, aba lateral, leitura das ofertas |
| Qualidade | `qa` | testes, telas no celular, acessibilidade, números que batem |
| Dados | `dados` | leitura das ofertas e uso do app (Supabase, só leitura) |
| Finanças | `financas` | contas do app, meta do motorista, IR/MEI, números do negócio |
| Marketing | `marketing` | site de venda, divulgação |
| Suporte | `suporte` | ajuda, mensagens de erro, perguntas frequentes |
| Jurídico | `juridico` | LGPD, Play Store, marcas e termos de mapas |
| Usuários | `usuario-motorista`, `usuario-casa`, `usuario-novato`, `usuario-casal` | testam como gente de verdade, de perfis diferentes |
| Conferência | `auditor-do-qa` | confere o QA: o que ele não testou, se o "passou" é confiável |
| Conferência | `advogado-do-diabo` | visão contrária de propósito: por que vai dar errado, alternativa oposta |
| Conferência | `acessibilidade-e-carro` | sol, uma mão, letra grande, relance, trânsito |
| Conferência | `seguranca-e-privacidade` | RLS, dados, permissões, consentimento |
| Conferência | `desempenho-e-bateria` | velocidade, bateria, offline |
| Texto | `redator` | texto simples e igual em todas as telas |
| Reunião | `coordenador-da-reuniao` | junta todos os relatórios e entrega UMA lista de decisões |

## Como é uma rodada
1. A pessoa dona pede (pela conversa).
2. O diretor chama os cargos que importam para o pedido, juntos.
3. Cada cargo entrega um relatório curto em `docs/empresa/rodadas/<data>-<cargo>.md`.
4. O diretor junta, leva as decisões para a pessoa dona e só então a engenharia faz.
5. QA confere; o diretor publica e atualiza o PAINEL.md.

## Divisões (startup) — 12/2026
| Divisão | Cargos | Como se contradizem |
|---|---|---|
| Front-end | `frontend-arquitetura`, `frontend-ux-fluxos`, `frontend-visual`, `frontend-estudo-financas`, `frontend-estudo-motorista`, `frontend-critico` | arquitetura quer dividir, UX quer cortar, visual quer marca, os dois estudos trazem o que o mercado faz, o crítico contesta todos |
| Back-end | `backend-banco`, `backend-sync-offline`, `backend-integridade-dinheiro`, `backend-leitura-ofertas`, `backend-custos`, `backend-critico` | banco quer modelar certo, sync quer não perder dado, dinheiro quer conta exata, custos quer barato, o crítico contesta |
| Engenharia (executam) | `web`, `android` | só executam depois de plano conferido |
| Qualidade | `qa`, `auditor-do-qa`, `usuario-*`, `acessibilidade-e-carro`, `desempenho-e-bateria` | quem testa e quem confere quem testa |
| Pessoas (RH) | `rh` | também controla o custo de produção (assinaturas, tokens, Supabase) em `docs/empresa/custos.md`; avalia cada agente (nota, evidência); recomenda manter, reescrever, fundir ou aposentar (arquivo vai para `.claude/agents/_arquivo/`, apagar de vez só com OK da pessoa dona) |
| Administração | `administracao` | PAINEL.md, decisões pendentes, prazos, caminho até o lançamento |
| Almoxarifado | (aposentado em 18/12/2026, arquivo em `.claude/agents/_arquivo/`; a pessoa dona disse que ainda não é necessário) | — |
| TI | `ti-infra` | publicação, backup, plano de volta |
| Jurídico e finanças | `juridico`, `financas`, `seguranca-e-privacidade` | lei, dinheiro do negócio, dados |
| Mercado | `marketing`, `suporte`, `produto`, `pesquisa` | venda, ajuda, o que entra |
| Direção | `coordenador-da-reuniao` + diretor (Claude da conversa) | reunião final, uma lista de decisões |

Como falar com um cargo: peça ao diretor "chama o <cargo> e me diga o que está fazendo". Vários estudos podem rodar ao mesmo tempo, mas só um agente edita `js/app.js` por vez.

## Equipes por área (27/12/2026)
Pedido da pessoa dona: funcionar como uma empresa grande, de muitos usuários. Cada equipe é dona de uma parte do app do começo ao fim e responde por uma pergunta só.
| Equipe | Cargos | A pergunta que ela responde |
|---|---|---|
| Finanças | `financas`, `frontend-estudo-financas`, `usuario-casa`, `usuario-casal` | A pessoa sabe quanto pode gastar hoje e por quê? |
| Motorista | `android`, `backend-leitura-ofertas`, `frontend-estudo-motorista`, `usuario-motorista`, `acessibilidade-e-carro` | Dá para usar no carro, de relance? |
| Comida e mercado | `comida-e-mercado`, `nutricao`, `usuario-cozinha` | A pessoa decide o que comer e comprar em poucos toques? |
| Treino e corpo | `treino-e-corpo`, `nutricao`, `usuario-treino` | Na academia, ela sabe o que fazer agora? |
| Crescimento | `primeiro-uso`, `retencao`, `usuario-novato`, `marketing`, `suporte` | Quem abriu hoje volta amanhã? |
| Vídeos | `video-diretor`, `video-roteiro`, `video-direitos`, `video-visual`, `video-som`, `video-montagem`, `video-revisor` | Quem nunca viu o app entende e quer testar? |
| Experiência (atende todas) | `design`, `frontend-ux-fluxos`, `frontend-visual`, `redator` | Tudo parece um app só, simples e claro? |
| Plataforma (atende todas) | `web`, `frontend-arquitetura`, `backend-banco`, `backend-sync-offline`, `backend-integridade-dinheiro`, `backend-custos`, `ti-infra`, `desempenho-e-bateria`, `dados` | Aguenta muita gente sem perder dado nem ficar lento? |
| Confiança | `qa`, `auditor-do-qa`, `seguranca-e-privacidade`, `juridico`, `advogado-do-diabo`, `frontend-critico`, `backend-critico` | O que pode dar errado e ninguém olhou? |
| Gestão | `produto`, `pesquisa`, `administracao`, `rh`, `coordenador-da-reuniao` | Estamos fazendo o que importa primeiro? |

**Ciclo de cada rodada:** verificar no app aberto, escolher até 15 itens, corrigir (uma cópia do projeto por equipe; o diretor junta), conferir com quem não fez, pedir o "sim".
**Quantos por vez:** de 5 a 7 agentes. Mais do que isso esgota o limite de uso da conta e para todos (aconteceu em 27/12).

## Quem confere quem (regra de 12/2026)
Todo trabalho passa por três camadas, com olhares diferentes:
1. **Quem faz** (web, android, design, financas...).
2. **Quem confere o resultado** (qa, usuarios, acessibilidade, seguranca, desempenho, redator).
3. **Quem confere o conferente e discorda de propósito** (auditor-do-qa, advogado-do-diabo): procuram o que os outros não olharam.
No fim, o `coordenador-da-reuniao` põe tudo lado a lado, resolve o que dá e leva à pessoa dona só o que é decisão dela (no máximo 3 perguntas). O diretor (Claude da conversa) só diz "pronto" depois dessas camadas e do teste da própria pessoa dona no aparelho.
Limite de custo: a rodada completa é para mudanças grandes; mudança pequena usa só qa e um testador.

Detalhe do passo a passo, pares de conferência e a conversa entre quem fez e quem conferiu: [protocolo-revisao.md](protocolo-revisao.md).

## Rodadas
- 04/12/2026: rodada 1 (redesenho e enxugar o app). Relatórios em `docs/empresa/rodadas/2026-12-04-*.md`.
