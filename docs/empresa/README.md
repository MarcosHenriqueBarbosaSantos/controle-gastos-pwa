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
| Usuários | `usuario-motorista`, `usuario-casa` | testam como gente de verdade |

## Como é uma rodada
1. A pessoa dona pede (pela conversa).
2. O diretor chama os cargos que importam para o pedido, juntos.
3. Cada cargo entrega um relatório curto em `docs/empresa/rodadas/<data>-<cargo>.md`.
4. O diretor junta, leva as decisões para a pessoa dona e só então a engenharia faz.
5. QA confere; o diretor publica e atualiza o PAINEL.md.

## Rodadas
- 04/12/2026: rodada 1 (redesenho e enxugar o app). Relatórios em `docs/empresa/rodadas/2026-12-04-*.md`.
