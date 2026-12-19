# Leitura do inDrive e confusão 99 x Uber

Data: 19/12/2026. Só análise: `js/oferta.js` e `Oferta.java` NÃO foram editados. A correção foi testada numa cópia em /tmp.

## Resumo
1. **Não existe print de inDrive nos arquivos enviados.** Passei OCR em todas as imagens (jpg, jpeg, png) e em quadros de 16 vídeos (1 a cada 2 s). Nenhuma tela tem a palavra "inDrive" nem o cartão de oferta dele. O que há de oferta é Uber ("Tenho interesse", "Est. de R$/km") e 99 Negocia ("Aceitar por R$"). Por isso a causa do "valor muito maior" no inDrive é **hipótese**, testada com textos inventados, e precisa de 1 print real para fechar.
2. **A confusão 99 x Uber está provada** com os vídeos de 03/12 (tablet com Uber, mapa e 99 lado a lado).

## Achado 1: 99 marcado em oferta da Uber (provado)
Nos vídeos de 03/12 o tablet mostra o cartão da Uber (esquerda) e o da 99 Negocia (direita) ao mesmo tempo. Na foto, o texto tem os dois cartões. A leitura faz duas coisas separadas:
- valor, km e destino vêm do cartão da Uber (o par com "Est. de" manda);
- o nome do app vem da tela inteira: `appDaOferta` vê "negocia" em qualquer lugar e responde 99.

Resultado: valor e km da Uber com a etiqueta 99. Se a mesma tela entra também pelo texto (janela Uber), a mesma corrida é gravada duas vezes: uma Uber e uma 99. É o "99 que duplicava uma da Uber". Se o 99 vem primeiro no texto, ainda lê a Uber (o total "Est. de" ganha) e perde a corrida da 99.

Texto usado (montado à mão a partir do quadro, sem dado pessoal):
```
UberX | R$ 32,09 | 38 min • 11.5 km • Est. de R$2,79/km | ★ 4,87 (232) | Verificado | +R$ 7,00 incluído
8 min (2 km) | Avenida Exemplo, São Paulo | 30 minutos (9.5 km) | Rua Teste, 239, São Paulo | Tenho interesse
Negocia · Pgto. no app | R$11,13 1,5x | R$1,97/km | ★ 5,00 · 87 corridas | Perfil Premium
9min (2,5km) | Rua A | 12min (3,2km) | Rua B, 175, Vila Yara | Aceitar por R$11,13 | R$11,69 R$12,24 R$12,80
```
Hoje: `{valor:32.09, km:11.5, app:"99"}`. Certo seria `app:"Uber"`. Cada cartão sozinho sai certo.

## Achado 2: por que o inDrive pode sair "muito maior" (hipóteses, sem print)
O inDrive não tem R$/km na tela, então nada confere o valor. O `valor` é "o R$ mais perto antes da primeira linha de tempo e km". Textos testados (inDrive + "R$ 20", 5 min (2 km), 15 min (6 km)):
| Caso | Hoje | Causa |
|---|---|---|
| "Saldo R$ 85" acima e preço "R$ 20,5" (uma casa) | valor 85 | a regra só aceita `,dd` (2 casas): "R$ 20,5" é pulado e pega o saldo |
| "Preço recomendado R$ 24" depois do preço | valor 24 | pega o R$ mais perto da busca, é o sugerido |
| "Preço justo R$ 16 - R$ 24" | valor 16 | faixa lida como preço |
| só chips de contraproposta "R$ 22", "R$ 24" (o preço sumiu na foto) | valor 24 | chip lido como preço (NÃO corrigido, ver abaixo) |
| lista com vários cartões, preço do 2º antes do par do 1º | null ou preço trocado | o formato de lista não é entendido (14 leituras em 03/12, já em `docs/empresa/rodadas/2026-12-04-dados.md`) |
Sem R$/km, a trava é R$ 15 por km, larga demais: R$ 120 em 8 km passa. Soma de contraproposta e R$/km lido como total NÃO aparecem: o código ignora `R$ 2,5/km` e pega só os botões depois dos pares.

## Correção sugerida (diff, testado na cópia)
Passa nos 51 testes de oferta que existem e nos 7 novos (6 dos 7 falham hoje). Depois de aplicar em `js/oferta.js`, espelhar em `Oferta.java` (mesmos nomes: `LINHA_SEM_PRECO`, `POR_KM_MAX_INDRIVE`, app do bloco).

```diff
@@ -31,6 +31,10 @@
 export const TOLERANCIA_POR_KM = 0.15;
 /** Sem R$/km na tela, uma conta fora disto é leitura errada e o cartão não aparece. */
 export const POR_KM_MIN = 0.3, POR_KM_MAX = 15;
+/** O inDrive não mostra R$/km para conferir; o preço lido errado (saldo, ganhos, chip de contraproposta) sai muito acima do real. Corrida de verdade fica abaixo disto. */
+export const POR_KM_MAX_INDRIVE = 8;
+/** Linhas com estas palavras trazem R$ que não é o preço da corrida (saldo, ganhos do dia, preço sugerido, faixa). */
+export const LINHA_SEM_PRECO = /saldo|ganh|hoje|recomend|sugerid|justo|m[ií]nimo|m[aá]ximo|\bentre\b/i;
 /** Velocidade média (km/h) que nenhuma corrida da cidade tem: acima disto, os minutos ou os km foram lidos errado e o cartão não aparece. */
 export const KMH_MAX = 150;
 /** Mesmo limite quando o km veio de valor ÷ R$/km do app e os minutos são de um trecho só (a foto perdeu o outro): aqui o limite é menor. */
@@ -139,10 +143,11 @@
   const ate = pares[0].linha, fim = pares[Math.min(1, pares.length - 1)].linha;
   const ordem = [...Array(ate + 1).keys()].reverse().concat([...Array(Math.max(0, fim - ate)).keys()].map((k) => ate + 1 + k));
   const inicioDaLinha = []; ls.reduce((pos, l, i) => { inicioDaLinha[i] = pos; return pos + l.length + 1; }, 0);
-  let valor = 0, precoIni = 0, precoFim = 0;
+  let valor = 0, precoIni = 0, precoFim = 0, linhaPreco = 0;
   for (const i of ordem) {
     if (valor) break;
-    for (const m of ls[i].matchAll(/(\+?)\s?R\$\s?(\d{1,4}(?:\.\d{3})*(?:,\d{2})?)(?!\d|,\d)/gi)) {
+    if (LINHA_SEM_PRECO.test(ls[i]) || /R\$\s?\d[\d.,]*\s*[-–a]\s*R\$/i.test(ls[i])) continue;   // saldo, ganhos, preço sugerido, faixa "R$ 16 - R$ 24"
+    for (const m of ls[i].matchAll(/(\+?)\s?R\$\s?(\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?)(?!\d|,\d)/gi)) {
       const depois = ls[i].slice(m.index, m.index + m[0].length + 14), seguinte = ls[i].slice(m.index + m[0].length);
       const v = num(m[2].includes(",") ? m[2] : `${m[2]},00`);   // o inDrive mostra sem centavos ("R$ 20")
       if (!m[2].includes(",") && v >= 1000) continue;                                  // "R$ 1705" é "R$ 17,05" sem a vírgula: nenhum preço sem centavos passa de R$ 999
@@ -150,7 +155,7 @@
       if (/^\s*\//.test(seguinte) || /\/\s*(?:km|h\b|hora)|\spor\s|km aprox|inclu[ií]d/i.test(depois)) continue;   // por km, por hora, "R$1,59 por embarque", "incluído"
       if (/^\s*[a-zà-ú]{2,}/i.test(seguinte) && !/^\s*[O0o⊙]\s*x/i.test(seguinte)) continue;   // "R$1,27 Tarifa base..." (99); mas "R$33,32 Ox1,9" é o preço com o multiplicador
       if (/^(?:\s*R\$\s?\d[\d.,]*\w?){2,}\s*$/.test(ls[i])) continue;                 // "R$10,53 R$11,03 R$11,53": botões de contraoferta do 99
-      valor = v; precoIni = inicioDaLinha[i] + m.index; precoFim = precoIni + m[0].length; break;
+      valor = v; linhaPreco = i; precoIni = inicioDaLinha[i] + m.index; precoFim = precoIni + m[0].length; break;
     }
   }
   if (!(valor > 0) || valor > 5000) return null;
@@ -177,7 +182,11 @@
   if (!(km > 0)) return null;
   // minutos e km que não cabem numa corrida (ex.: 20,2 km em 3 min, quando a foto perdeu o segundo trecho): melhor não mostrar do que mostrar R$/hora falso
   if (min > 0 && km / min * 60 > (kmCorrigido ? KMH_MAX_KM_CORRIGIDO : KMH_MAX)) return null;
-  if (!pk.v && (valor / km > POR_KM_MAX || valor / km < POR_KM_MIN)) return null;   // sem R$/km na tela e conta absurda: leitura errada
+  // o app vem do cartão lido (do preço até o botão), não da tela toda: no tablet com Uber e 99 lado a lado o texto tem os dois
+  let fimBloco = (viagem || pares[0]).linha + 3;
+  for (let i = (viagem || pares[0]).linha + 1; i < ls.length; i++) if (/^(?:tenho interesse|aceitar|selecionar)/i.test(ls[i])) { fimBloco = i; break; }
+  const app = appDaOferta(ls.slice(Math.max(0, linhaPreco - 2), fimBloco + 1).join("\n"), appDaJanela) || appDaOferta(tudo, appDaJanela);
+  if (!pk.v && (valor / km > (app === "inDrive" ? POR_KM_MAX_INDRIVE : POR_KM_MAX) || valor / km < POR_KM_MIN)) return null;   // sem R$/km na tela e conta absurda: leitura errada
   // a busca fica como foi lida (se couber no total) e a viagem é o resto: busca + viagem = km e minutos mostrados
   const buscaKm = busca && busca.km <= km ? busca.km : 0, buscaMin = busca && busca.min <= min ? busca.min : 0;
 
@@ -191,7 +200,7 @@
       if (l.length >= 3) dest.push(l);
     }
   }
-  return { valor, buscaMin, buscaKm, viagemMin: min - buscaMin, viagemKm: r1(km - buscaKm), km, min, destino: dest.join(", ").replace(/\s*,\s*,/g, ","), app: appDaOferta(tudo, appDaJanela), nota: notaDoPassageiro(ls) };
+  return { valor, buscaMin, buscaKm, viagemMin: min - buscaMin, viagemKm: r1(km - buscaKm), km, min, destino: dest.join(", ").replace(/\s*,\s*,/g, ","), app, nota: notaDoPassageiro(ls) };
 }
 
 /** Link do Google Maps para o destino (lá dá para abrir o Street View). */
```
Regra em português: (a) o app é o do cartão lido, do preço até o botão; a janela do Android continua mandando; (b) linha com saldo, ganhos, hoje, recomendado, sugerido, justo, mínimo, máximo ou faixa "R$ x - R$ y" não é preço; (c) preço com 1 casa decimal vale; (d) inDrive acima de R$ 8 por km não mostra o cartão (melhor nada do que valor errado).

Atenção: o corte de R$ 8/km no inDrive é chute. Confirmar com 1 print real antes de publicar.

## Testes sugeridos (novo arquivo `tests/oferta-indrive.test.mjs`)
```js
import test from "node:test";
import assert from "node:assert/strict";
import { leituraDaOferta } from "../js/oferta.js";

// textos montados à mão, sem dado pessoal (formato do print de 03/12 com Uber e 99 lado a lado no tablet)
const uber = ["UberX", "R$ 32,09", "38 min • 11.5 km • Est. de R$2,79/km", "★ 4,87 (232)", "Verificado", "+R$ 7,00 incluído", "8 min (2 km)", "Avenida Exemplo, São Paulo", "30 minutos (9.5 km)", "Rua Teste, 239, São Paulo", "Tenho interesse"];
const n99 = ["Negocia · Pgto. no app", "R$11,13 1,5x", "R$1,97/km", "★ 5,00 · 87 corridas", "Perfil Premium", "9min (2,5km)", "Rua A", "12min (3,2km)", "Rua B, 175, Vila Yara", "Aceitar por R$11,13", "R$11,69 R$12,24 R$12,80"];

test("tablet com Uber e 99 lado a lado: o app é o do cartão lido (Uber), não 99", () => {
  assert.equal(leituraDaOferta([...uber, ...n99]).app, "Uber");
  assert.equal(leituraDaOferta([...uber, ...n99]).valor, 32.09);
  assert.equal(leituraDaOferta(uber).app, "Uber");
  assert.equal(leituraDaOferta(n99).app, "99");
});
test("tablet com 99 antes do Uber: hoje lê o cartão do Uber e marca 99; com a regra marca Uber", () => {
  assert.equal(leituraDaOferta([...n99, ...uber]).app, "Uber");
});
test("a janela do app continua mandando", () => {
  assert.equal(leituraDaOferta([...uber, ...n99], [], "99").app, "99");
});
test("inDrive: preço com uma casa (R$ 20,5) vale, saldo acima não vira preço", () => {
  const r = leituraDaOferta(["inDrive", "Saldo R$ 85", "R$ 20,5", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive");
  assert.equal(r.valor, 20.5);
});
test("inDrive: faixa de preço sugerido não é o preço", () => {
  const r = leituraDaOferta(["inDrive", "R$ 20", "Preço justo R$ 16 - R$ 24", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive");
  assert.equal(r.valor, 20);
});
test("inDrive: preço sugerido sozinho na linha não é o preço", () => {
  const r = leituraDaOferta(["inDrive", "R$ 20", "Preço recomendado R$ 24", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive");
  assert.equal(r.valor, 20);
});
test("inDrive: mais de R$ 8 por km (sem R$/km na tela para conferir) não aparece; no 99 e Uber o limite segue 15", () => {
  assert.equal(leituraDaOferta(["inDrive", "R$ 85", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive"), null);   // 10,6 por km
  assert.ok(leituraDaOferta(["inDrive", "R$ 60", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"], [], "inDrive"));         // 7,5 por km
});
```
Os textos do inDrive acima são inventados com o formato já usado em `tests/oferta.test.mjs`. Trocar por texto real quando houver print.

## Não resolvido
- Chips de contraproposta sem o preço (foto cortada): não dá para saber qual é o preço sem ver a tela real.
- Dois cartões na mesma foto: a leitura devolve um só (o da Uber, se tem "Est. de"). Sugestão futura: ler cada cartão separado ou recusar quando houver duas marcas de botão.
- Lista do inDrive (vários cartões): precisa de print.
- Pedir ao dono: 1 print do inDrive que errou (ou deixar o app gravar o texto bruto dessa leitura).
