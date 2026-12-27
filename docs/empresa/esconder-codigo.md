# Tirar o código da vista de todos

**Situação:** o repositório é público porque é ele que publica o site. A licença proíbe copiar, mas o código fica visível.

**Limite:** todo site envia ao navegador o código que roda. Dá para dificultar a cópia, não para impedir.

## Caminho recomendado (sem mensalidade)
1. Criar um segundo repositório público só com o pacote pronto (`node scripts/empacota.mjs`): sem comentários, testes, docs, banco e projeto Android.
2. Ligar o GitHub Pages nele e passar o domínio para lá.
3. Conferir o site, a entrada na conta, a atualização do app e o app Android.
4. Só então tornar este repositório privado.

Alternativa: plano pago do GitHub, que publica site a partir de repositório privado.

## O que quebra se este repositório ficar privado antes da hora
- O site sai do ar (no plano gratuito, o Pages exige repositório público).
- A função `avisos` busca um arquivo daqui: publicar antes a função com todos os arquivos dentro.
- O link do app Android (`LINK_APK` em `js/atualiza.js`) aponta para uma versão publicada aqui: passar os APKs e o link para o repositório novo.

## Situação do pacote (v404)
Testado em navegador: Finanças, Comida, Treino e Motorista abrem sem erro. Falta testar a troca de versão no celular.

Cada passo acima precisa do "sim" do dono.
