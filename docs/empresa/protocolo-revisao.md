# Protocolo de revisão cruzada (19/12/2026)

Pedido da pessoa dona: quem faz o trabalho é conferido por outro agente; o conferente é conferido por um terceiro; se houver discordância, quem fez e quem conferiu conversam e chegam ao melhor resultado.

## Passos
1. **Fazer.** O cargo executa e entrega relatório + o que mudou (arquivos, testes, prints).
2. **Conferir (1ª camada).** Outro cargo, de outra área, confere de forma independente: refaz a conta por fora, abre a tela, tenta quebrar. Lista o que está certo, o que está errado e o que não deu para confirmar. Pares sugeridos:
   - web/android → qa + backend-integridade-dinheiro (contas) + acessibilidade-e-carro (carro)
   - design/frontend-* → usuario-novato + redator + frontend-critico
   - backend-* → seguranca-e-privacidade + backend-critico
   - financas/juridico → advogado-do-diabo
3. **Conferir o conferente (2ª camada).** `auditor-do-qa` ou `advogado-do-diabo` olham se a 1ª camada olhou o que importa (o que ela deixou de fora, asserção fraca, dado de mentira).
4. **Conversa (só se houver discordância).** O diretor passa a crítica ao autor (SendMessage), o autor responde com prova (teste, print, código) ou concorda e corrige; o conferente replica. No máximo 2 trocas. Cada lado diz, em uma frase, o que mudaria de ideia.
5. **Decisão.** Se ainda divergirem, o `coordenador-da-reuniao` decide com base nas regras da pessoa dona (CLAUDE.md) e registra o motivo; a decisão de produto vai à pessoa dona em até 3 perguntas.
6. **Só então** o diretor diz "pronto" e publica. O teste da pessoa dona no aparelho continua sendo o último filtro.

## Limites (honestidade)
- Cada camada gasta o limite de uso. Mudança pequena: faz + qa. Mudança grande ou que mexe em dinheiro, dado, banco ou Android: as três camadas.
- Agentes parados no meio (limite de uso ou interrupção) são retomados com SendMessage; se não der, relança-se com o escopo inteiro.
- Só um agente edita `js/app.js` por vez; conferentes nunca editam código de produção.
