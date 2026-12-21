# Android: "fica falando que está executando no Chrome e não abre" (auditoria, 21/12/2026)

Cargo: Engenharia Android. Só leitura do código e do APK publicado. Não deu para testar num aparelho nem acessar meugastos.com.br daqui.

## 1. O que eu olhei
- `android/app/src/main/AndroidManifest.xml`, `strings.xml`, `build.gradle`, `App.java`, `BolhaActivity.java`, `BolhaService.java`, `Religa.java`, `Agenda.java`.
- `.well-known/assetlinks.json` (arquivo local e o que está na `main` do GitHub: idênticos, JSON válido).
- O APK que está de fato na release `android-teste` (MeusGastos.apk, build 67, de 19/12): li o certificado de assinatura e o manifesto já montado.
- `index.html` (redirecionamento para `site/`, vigia de 6 s) e `js/app.js` (tratamento de `?app=android`).
- O que diz a documentação do Chromium sobre TWA (verificação e o aviso "Running in Chrome").

## 2. O que achei (do mais importante para o menos)
1. **O que o dono vê pode ser o aviso normal do Chrome, não uma falha.** Todo app de site em tela cheia (TWA) mostra "Executando no Chrome" quando abre. Pela documentação do Chromium, o aviso aparece no começo e some só depois que a pessoa toca em "Entendi" (vem como notificação ou como faixa fixa embaixo). Esse aviso só aparece quando o Chrome aceitou abrir como app. Se a verificação tivesse falhado, o que aparece é a barra de endereço em cima (modo aba), não esse aviso. Ou seja: o app pode estar abrindo certo e o aviso o faz parecer "só o Chrome". Não dá para confirmar sem ver a tela do aparelho.
2. **A cadeia de verificação está certa.** O certificado que assinou o MeusGastos.apk publicado (lido do bloco de assinatura v2/v3) tem SHA-256 `47:50:19:DA:...:03:94`, igual ao do `assetlinks.json`. Pacote `br.com.meugastos.app` igual nos dois. O arquivo `.well-known/assetlinks.json` está na `main` e `.nojekyll` existe. O `asset_statements` do `strings.xml` está no formato certo (é o mesmo que o Bubblewrap gera; o `\"` é o escape correto do XML) e o Chrome nem lê essa parte: quem vale é o arquivo do site. Não há erro aqui.
3. **Manifesto montado está são.** LauncherActivity com MAIN/LAUNCHER, `DEFAULT_URL=https://meugastos.com.br/?app=android`, `singleTask`, DelegationService exportado com o filtro certo, `<queries>` mesclado pela biblioteca (o Chrome fica visível no Android 11+). Nada de `BolhaService`, `Agenda` ou `Religa` roda na primeira abertura: o serviço só sobe por `BolhaActivity` (pedido do site, com jornada) e o `Religa`/`Agenda` só rodam depois de atualizar o app ou reiniciar o celular. O tipo do serviço em primeiro plano (mediaProjection|location|specialUse) e as permissões FOREGROUND_SERVICE_* estão declarados; o código escolhe o tipo certo por degrau. `compileSdk` e `targetSdk` 35, `minSdk` 24: sem problema para abrir.
4. **Site com `?app=android` não fica preso.** Com `?` no endereço, o redirecionamento para `site/` (index.html linha 16) não dispara, e o app grava `cg-conhece`. Jornada, aba e bolinha só mexem no celular com jornada ativa (`ehAppAndroid()`), então um app novo, sem dados, não chama nada nativo ao abrir. O vigia de 6 s mostraria uma tela própria ("O Meus Gastos não abriu direito"); o dono não relatou isso. Ponto de atenção pequeno (não é a causa): se o Chrome reabrir o app em `https://meugastos.com.br/` sem `?app=android` e com dados do site apagados, a pessoa cai em `site/` (a página de venda) em vez do app.
5. **Causas que só o aparelho resolve** (não dá para ver por leitura): Chrome desatualizado, desativado ou ausente (tablet sem Google); outro navegador como padrão; o Chrome guardou um resultado ruim de verificação de quando o `assetlinks.json` ainda não existia no site; o aviso do Chrome travando a tela por cima.

## 3. O que proponho
- **Nenhuma mudança em `android/`.** Não achei erro comprovado; mexer sem prova arrisca estragar o que está certo.
- Se, no teste abaixo, a barra de endereço aparecer: conferir o `assetlinks.json` no ar (ver item 2 do teste) e limpar os dados do Chrome; se o aparelho não tiver Chrome atual, é limite do aparelho.
- Se o dono confirmar que o app abre mas o aviso atrapalha: não há como esconder o aviso pelo app (é do Chrome). Some ao tocar em "Entendi" (não confirmei se a Play Store muda isso).

## 4. O que precisa da decisão do dono
Nada de decisão; só o teste abaixo. Marcos: se o resultado do teste 1 for "abre em tela cheia", não é erro do app.

### Teste de 2 minutos (para o dono)
1. Abrir o Meus Gastos pelo ícone. Tem **barra de endereço em cima** (com o endereço do site)? Ou **tela cheia** com um aviso "Executando no Chrome"? Mandar um print. Se for tela cheia: tocar em **Entendi** no aviso.
2. No Chrome do celular, abrir `https://meugastos.com.br/.well-known/assetlinks.json`. Deve mostrar um texto com `br.com.meugastos.app`. Se der "não encontrado", o problema é o site, não o app.
3. Configurações do Android, Apps, Meus Gastos, "Abrir por padrão" (ou "Links compatíveis"): deve listar `meugastos.com.br` como verificado. Se vier vazio, o Android também não conseguiu ler o arquivo.
4. Configurações, Apps, Chrome: está ativado e atualizado? É o navegador padrão? Se não, atualizar na Play Store, abrir o Chrome uma vez, e tentar de novo.
5. Se ainda barra de endereço: Chrome, Armazenamento, Limpar cache (não os dados do app), fechar tudo e abrir o Meus Gastos de novo.
6. Informar: modelo do celular, versão do Android e versão do Chrome.

## Observação para o time (a decidir depois, não é urgente)
Para a venda: o aviso "Executando no Chrome" aparece em app de site em tela cheia (inclusive no APK de teste). Não confirmei se a versão da Play Store mostra o mesmo aviso.
