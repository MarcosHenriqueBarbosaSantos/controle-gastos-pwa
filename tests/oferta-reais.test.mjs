import test from "node:test";
import assert from "node:assert/strict";
import { leituraDaOferta } from "../js/oferta.js";

const le = (txt) => leituraDaOferta(txt.trim().split("\n"), ["uber", "99"]);
const casos = [
  ["inDrive com uma corrida em cima da outra: vale a da frente, inteira", `inDrive · Nova solicitação
R$ 29,87
2 min (0,6 km)
Rua das Violetas, 158, Centro, Campinas
inDrive · Nova solicitação
R$ 57,96
4 min (1,7 km)
Rua das Violetas, 158, Vila Mariana, São Paulo
28 min (17,1 km)
Av. Brasil, 1200, Vila Mariana, São Paulo
Aceitar por R$ 57,96
R$ 59,96 R$ 61,96`, { valor: 57.96, km: 18.8, min: 32, dest: /Brasil/ }],
  ["Uber com uma corrida em cima da outra: a de trás mostra só o total e a busca", `UberX
R$ 40,00
33 min • 12.4 km • Est. de R$3,23/km
4 min (1.2 km)
Rua Teste, 239
UberX
R$ 18,50
21 min • 8.0 km • Est. de R$2,31/km
5 min (1.5 km)
Rua das Violetas, 158, Centro, Campinas
16 minutos (6.5 km)
Av. Brasil, 1200, Centro, Campinas
Tenho interesse`, { valor: 18.5, km: 8, min: 21, dest: /Brasil/ }],
  ["UberX sem total, km com ponto", `R$0,00
UberX
R$ 75,36
Est. de R$1,13/km
★ 4,93
11 min (6.1 km)
R. Interna de Empresa, Gramadão,
Jundiaí
48 minutos (60.8 km)
Rua das Violetas, 158, Parque do
Horto, Hortolândia
Viagem longa (mais de 30 min)
Tenho interesse`, { valor: 75.36, km: 66.9, min: 59, dest: /Violetas.*Hortolândia/ }],
  ["total com horas e viagem com horas", `UberX Exclusivo
R$ 92,42
1 h e 10 min • 50.0 km • Est. de R$1,85/km
★ 4,97 (1963) Verificado
3 min (0.6 km)
Rua Doutor Fláquer, Vila Mariana, São
Paulo
1 h e 7 min (49.4 km)
R. Pref. José Benedito Hernandez, 691,
Portal das Alamedas, Franco da Rocha
Viagem longa (mais de 45 min)
Aceitar`, { valor: 92.42, km: 50, min: 70, dest: /Franco da Rocha/ }],
  ["preço sem centavos e +R$ incluído", `UberX Reservar
R$ 51
Est. de R$1,62/km
★ 4,91 (851) Verificado
+R$ 2,25 incluído
10 min (4.2 km)
Rua Manoel Guarini, Santa Terezinha, São
Bernardo do Campo
34 minutos (27.2 km)
GOL, Vila Congonhas, São Paulo
Reserva
Tenho interesse`, { valor: 51, km: 31.4, min: 44, dest: /^GOL, Vila Congonhas, São Paulo$/ }],
  ["Priority com +R$ para retirada", `R$0,00
Priority
R$ 62,81
Est. de R$2,07/km
★ 4,97 (918) Verificado
+R$ 14,75 incluído
+R$ 6,37 incluída para retirada
6 min (3.6 km)
Torre Johnson & Johnson, Ponto 4
- Teatro Santander, Itaim Bibi
26 minutos (26.7 km)
Avenida Henriqueta Mendes
Guerra 1330, Centro, Barueri
Tenho interesse`, { valor: 62.81, km: 30.3, min: 32, dest: /Henriqueta Mendes, Guerra 1330/ }],
  ["pares com ponto separador e nota no meio", `Priority Exclusivo
R$ 16,32
Est. de R$14,84/km
+R$ 9,00 incluído
+R$ 1,70 incluída para retirada
3 min • 0.6 km
Rua José Carlos Heffner, Grajau,
São Paulo
★ 4,83 (35)
4 minutos • 0.5 km
Av. Dona Belmira Marin, 2064,
Parque Brasil, São Paulo
Aceitar`, { valor: 16.32, km: 1.1, min: 7, dest: /Belmira Marin.*Parque Brasil/ }],
  ["99: R$ por embarque distante não é o preço", `Dinheiro Prioritário
R$114,40 ⚡2,7x
R$4,29/km
R$1,59 por embarque distan...
★ 4,95 · 319 corridas
CPF e Cartão verif.
7 min (2,9 km)
Living Magic 2, Avenida Manoel
Pedro Pimentel, 103 - 10
28 min (23,8 km)
Rua Fragata Constituição, 76,
Parque Taipas`, { valor: 114.4, km: 26.7, min: 35, dest: /Fragata.*Taipas/ }],
  ["2 h e 11 min", `UberX
R$ 153,05
★ 5,00 (4) Verificado
+R$ 4,00 incluído
19 min (11.4 km)
R. Lourdes Bernardes Felisbino,
Vila Real, Hortolândia
2 h e 11 min (125.3 km)
Terminal Santo Amaro, Santo
Amaro, São Paulo
Tenho interesse`, { valor: 153.05, km: 136.7, min: 150, dest: /Terminal Santo Amaro/ }],
  ["uma parada no meio", `Viagem encontrada
Comfort
R$ 151,95
Est. de R$3,04/km
+R$ 21,25 incluído
4 min • 0.1 km
Rua Barão de Tefé, Barra Funda, São Paulo
★ 4,91 (263) Verificado
1 parada
1 h e 14 min • 49.9 km
R. Delfim, 239, Guaturinho, Cajamar
Viagem longa (mais de 45 min)
Iniciar navegação`, { valor: 151.95, km: 50, min: 78, dest: /^R\. Delfim, 239, Guaturinho, Cajamar$/ }],
  ["Envios com total e horas", `Caso você não tenha visto
Envios Carro
R$ 66,60
1 h e 3 min • 36.8 km
★ 4,91 (733) Verificado
Confirmação do usuário
8 min (2.7 km)
Rua Juca Floriano, Casa Verde, São Paulo
55 minutos (34.1 km)
R. Bahia, 113, Vila Cesar (Fazendinha),
Santana de Parnaíba
Viagem longa (mais de 45 min)
Tenho interesse`, { valor: 66.6, km: 36.8, min: 63, dest: /Bahia.*Santana de Parnaíba/ }],
];
for (const [nome, txt, esp] of casos) test(`oferta real: ${nome}`, () => {
  const o = le(txt);
  assert.ok(o, "não leu"); assert.equal(o.valor, esp.valor); assert.equal(o.km, esp.km); assert.equal(o.min, esp.min);
  assert.match(o.destino, esp.dest);
});

test("oferta real: 6 h sem minutos", () => {
  const o = le(`UberX Exclusivo
R$ 740,84
Est. de R$1,86/km
2 min • 0.9 km
Rua Khattar Name, Cotia, Cotia
★ 5,00 (65) Verificado
6 h • 397.9 km
Av. Anita Garibaldi, 750, Cabral, Curitiba
Viagem longa (mais de 45 min)
Aceitar`);
  assert.equal(o.valor, 740.84); assert.equal(o.km, 398.8); assert.equal(o.min, 362); assert.match(o.destino, /Curitiba/);
});
test("oferta real: 99 com tarifa base dinâmica incluída", () => {
  const o = le(`32 min · 6,9 km
Pgto. no app Prioritário
R$33,70 ⚡2,4x
R$4,88/km
R$1,27 Tarifa base dinâmica incl.
★ 4,64 · 22 corridas · CPF verif.
5 min (1,3 km)
Rua Cel. João Dente, 94, Mooca
27 min (5,6 km)
Avenida Bom Jardim, 83, Pari`);
  assert.equal(o.valor, 33.7); assert.equal(o.km, 6.9); assert.equal(o.min, 32); assert.match(o.destino, /Bom Jardim/);
});
test("oferta real: 99 Negocia com o endereço na mesma linha", () => {
  const o = le(`Negocia
R$52,88 x2,0 R$4,67/km
4,78 · 27 corridas
(7 min 1,8 km) Sesc Pompeia, Rua Clélia,
93 - Água Branca
(20 min 9,6 km) Shopping Center Norte,
Avenida Otto Baumgart, 245 - Vila
Guilherme
Aceitar por R$52,88
R$55,52 R$57,11 R$58,17`);
  assert.equal(o.valor, 52.88); assert.equal(o.km, 11.4); assert.equal(o.min, 27); assert.match(o.destino, /^Shopping Center Norte.*Guilherme/);
});

import { notaDoPassageiro } from "../js/oferta.js";
test("nota do passageiro", () => {
  assert.equal(notaDoPassageiro(["UberX", "★ 4,92", "R$ 22,08"]), "4,92");
  assert.equal(notaDoPassageiro(["4.95 (120)"]), "4,95");
  assert.equal(notaDoPassageiro(["4,88 · Verificado"]), "4,88");
  assert.equal(notaDoPassageiro(["R$ 4,90 por km", "6 min (2,1 km)"]), "");
});

test("oferta lida pela acessibilidade numa linha só, com vírgulas", () => {
  const o = leituraDaOferta(["UberX, R$ 32,09, 38 min · 11.5 km · Est. de R$2,79/km, 4,87 (232), +R$ 7,00 incluído, 8 min (2.0 km), Avenida Coriféu de Azevedo Marques, 30 minutos (9.5 km), Rua Harmonia, 239, Pinheiros, Tenho interesse"]);
  assert.equal(o.valor, 32.09);
  assert.equal(o.km, 11.5);
  assert.equal(o.min, 38);
});

test("99 Solicitações (Negocia na lista): par quebrado em duas linhas", () => {
  const o = leituraDaOferta(["Negocia", "R$30,10 ×1,6", "(7 min", "2,2 km)", "Jaguaré", "(33 min", "9,5 km)", "Rua Domingos Rosolia, 248", "Aceitar por R$30,10", "R$31,61", "R$33,11"]);
  assert.equal(o.valor, 30.1);
  assert.equal(o.km, 11.7);
  assert.equal(o.min, 40);
});

test("viagem em andamento não é oferta (ganhos R$ 35,05 e 6 min 1,8 km)", () => {
  assert.equal(leituraDaOferta(["R$ 35,05", "Página inicial", "Pesquisar locais", "60", "LIMITE", "Rua Belchior de Azevedo", "250 m", "Rua Guaipá", "Agenda de viagens", "6 min", "1,8 km", "Destino de Letícia", "Contato", "Registro de viagens"]), null);
  assert.equal(leituraDaOferta(["240 m", "UBER · Ótima R$ 35,05 - 4,2 km 10 min", "R$ 8,35", "Ikm", "R$ 210,30", "/hora", "R$ 3,51", "/min", "11 min 4.1 km"]), null);
});
test("foto lê 17.6 km como 176 km no total: a linha com Est. de sai", () => {
  const o = leituraDaOferta(["UberX Exclusivo", "R$ 51,01l", "★ 4,88 (324)", "lhe 2 min 176 km •Est. de", "R$2,90/km", "6 min (2.2 km)", "+R$ 10,00 incluído", "Av. Emb. Macedo Soares,", "56 minutos (15.4 km)", "Avenida Júlio Buono, 1876,", "Aceitar"]);
  assert.equal(o.valor, 51.01); assert.equal(o.km, 17.6); assert.equal(o.min, 62);
});

// ---- Regras de 04/12/2026 (relatório do cargo Dados, docs/empresa/rodadas/2026-12-04-dados.md) ----
// Os mesmos casos rodam no Android (Oferta.java) na conferência de paridade.
const casosDados = [
  // A) a linha "Est. de" é o total do Uber e manda
  ["1. Uber: total e só a busca (a viagem ainda não apareceu)", ["R$ 22,06", "33 min • 12.4 km • Est. de R$1,78/km", "Verificado", "5 min (1.5 km)"], [22.06, 12.4, 33]],
  ["2. Uber: o par da navegação antes da oferta não conta", ["R$ 0,00", "0 m", "4 min", "1,8 km", "R$ 35,05", "33 min • 10.5 km • Est. de R$3,34/km", "Verificado", "+R$ 13,75 incluído", "5 min (1.9 km)", "[endereço]", "28 minutos (8.6 km)"], [35.05, 10.5, 33]],
  // B) erros da foto
  ["3. foto lê 1min como lmin", ["2 UberX Exclusivo", "R$ 14,04", "16 min 5.9 km• Est. de", "R$2,38/km", "lmin (0.1 km)", "[endereço]", "15 minutos (5.8 km)", "Aceitar"], [14.04, 5.9, 16]],
  ["4. foto perde o ponto: 79 km é 7.9", ["2 UberX Exclusivo", "R$ 28,03", "R$3,55/km", "24 min 79 km Est. de", "<l min (0 km)", "+R$ 11,25 incluído", "Verificado", "24 minutos (79 km)", "Aceitar"], [28.03, 7.9, 24]],
  // D) multiplicador e contraoferta do 99
  ["5. 99 Negocia: Ox1,9 é o multiplicador e a linha de preços é contraoferta", ["< Solicitações", "Aceitar por R$10,03", "R$10,53 R$11,03 R$11,53", "Negocia", "R$33,32 Ox1,9", "4,99 249 corridas", "(7 min 1,9 km) [endereço]", "(27 min 9,3 km) [endereço]", "Aceitar por R$33,32"], [33.32, 11.2, 34]],
  // C) o R$/km da tela é de outro preço (R$13,02) e não bate com os ganhos do dia lidos como preço: não mostra
  ["6. 99: ganhos do dia não viram preço", ["R$95,51", "Negocia", "R$13,02 RS1,34/km", "Solicitações (1) No Mais >", "(7 min 3,4 km) [endereço]"], null],
  // E) palavras de oferta
  ["7. viagem em andamento com pedidos pausados", ["R$ 73,12", "140 m", "1 min", "0,1 km", "Destino de [nome]", "Solicitações de viagem pausadas"], null],
  ["8. 99 Entrega sem palavra de oferta (verif., Preço x, /krm)", ["Entrega Carro", "R$8,60", "R$1,73/krm", "O Preço x1,1)", "5,00CPF verif.", "9min (2,9km)", "[endereço]", "5min (2km)"], [8.6, 4.9, 14]],
];
for (const [nome, linhas, esp] of casosDados) test(`dados 04/12: ${nome}`, () => {
  const o = leituraDaOferta(linhas, ["uber", "99"]);
  if (esp === null) return assert.equal(o, null);
  assert.ok(o, "não leu"); assert.deepEqual([o.valor, o.km, o.min], esp);
  // busca + viagem = o total mostrado (o número tem que bater entre as telas)
  assert.equal(Math.round((o.buscaKm + o.viagemKm) * 10) / 10, o.km); assert.equal(o.buscaMin + o.viagemMin, o.min);
});

test("km que não bate com o R$/km do próprio app: vale valor ÷ R$/km (com total, os minutos do total)", () => {
  // Uber: a foto leu o total, a busca e a viagem errados (16.5 km); o app mostra R$2,79/km, então são 32,09 ÷ 2,79 = 11,5 km
  const u = leituraDaOferta(["UberX", "R$ 32,09", "38 min • 16.5 km • Est. de R$2,79/km", "★ 4,87 (232)", "8 min (7.0 km)", "Avenida Coriféu de Azevedo Marques", "30 minutos (9.5 km)", "Rua Harmonia, 239, Pinheiros", "Aceitar"], ["uber", "99"]);
  assert.deepEqual([u.valor, u.km, u.min], [32.09, 11.5, 38]);
  assert.equal(u.buscaKm + u.viagemKm, 11.5);
  // 99 sem total: "18,2 km" lido no lugar de 10,2; o app mostra R$1,97/km, então são 23,64 ÷ 1,97 = 12 km; os minutos ficam os lidos
  const n = leituraDaOferta(["99Pop", "R$23,64", "R$1,97/km", "4,90 · 120 corridas", "(6 min 1,8 km) Rua A, 10", "(24 min 18,2 km) Rua B, 20", "Aceitar"], ["uber", "99"]);
  assert.deepEqual([n.valor, n.km, n.min], [23.64, 12, 30]);
  assert.deepEqual([n.buscaKm, n.viagemKm], [1.8, 10.2]);
  // diferença pequena (até 15%) é arredondamento do app: fica o km lido
  const p = leituraDaOferta(["99Pop", "R$23,64", "R$1,97/km", "(6 min 1,8 km) Rua A", "(24 min 11,0 km) Rua B", "Aceitar"], ["uber", "99"]);
  assert.equal(p.km, 12.8);
});

test("Solicitações de viagem pausadas: a tela da viagem em andamento não vira oferta", () => {
  assert.equal(leituraDaOferta(["Solicitações de viagem pausadas", "R$ 73,12", "1 min", "0,1 km", "Destino de [nome]"]), null);
  assert.equal(leituraDaOferta(["R$ 41,30", "Solicitacoes de viagem pausadas", "6 min (1,8 km)", "Rua Guaipá"]), null);
  // uma oferta de verdade com "Solicitações" no alto (lista do 99) continua sendo lida
  assert.ok(leituraDaOferta(["< Solicitações", "R$30,10 ×1,6", "(7 min 2,2 km) Jaguaré", "(33 min 9,5 km) Rua Domingos Rosolia, 248", "Aceitar por R$30,10"]));
});

test("sem R$/km na tela, números absurdos não viram cartão", () => {
  assert.equal(leituraDaOferta(["inDrive", "R$ 73", "1 min (0,1 km)", "Aceitar"]), null);       // R$ 730 por km
  assert.equal(leituraDaOferta(["inDrive", "R$ 5", "40 min (30 km)", "Aceitar"]), null);        // R$ 0,17 por km
  assert.ok(leituraDaOferta(["inDrive", "R$ 20", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"]));
});

test("foto do inDrive com R$ 1,/km: R$ 1 não é o preço", () => {
  assert.equal(leituraDaOferta(["RS18 R$ 1,/km", "RSlO R$ 0,9/km", "5,2 km", "12 min.", "o [endereço] 14,2 km", "12,7 km", "4,6 km", "11 min.", "5,3 km", "4 min."]), null);
});

import { appDaOferta } from "../js/oferta.js";
test("nome do app: a janela conhecida manda; sem janela, o texto (99 antes de Uber)", () => {
  const tela99 = ["Negocia", "R$52,88 x2,0 R$4,67/km", "4,78 · 27 corridas", "(7 min 1,8 km) Rua A", "(20 min 9,6 km) Rua B", "Aceitar por R$52,88", "Uber"];
  assert.equal(leituraDaOferta(tela99, [], "99").app, "99");
  assert.equal(leituraDaOferta(tela99).app, "99");                        // sem janela: as marcas do 99 vencem o "Uber" solto
  assert.equal(leituraDaOferta(["UberX", "R$ 20,02", "31 min · 8,7 km · Est. de R$2,30/km", "5 min (2,0 km)", "Rua A", "26 minutos (6,7 km)", "Rua B", "Aceitar", "inDrive"], [], "Uber").app, "Uber");
  assert.equal(appDaOferta("inDrive R$ 20"), "inDrive");
  assert.equal(appDaOferta("R$ 22,99 · 4 min"), "");                       // "22,99" não é o 99
});

// ---- Regras de 13/12/2026 (leituras_oferta: 99 pela foto com minutos de 2 ou 3 min para 20 km; minutos 914 a 929; preço R$ 1705) ----
test("13/12 A: km do app e minutos de um trecho só (20,2 km em 3 min) não viram cartão", () => {
  // a foto perdeu o segundo trecho: a conta de R$/hora sairia R$ 613 e o cartão diria "ótima"
  assert.equal(leituraDaOferta(["99Pop", "R$30,67", "R$1,52/km", "4,90 · 120 corridas", "(3 min 1,2 km) Rua A, 10", "Aceitar"], ["uber", "99"]), null);
  // o mesmo, sem R$/km na tela, com 270 km/h: também não
  assert.equal(leituraDaOferta(["99Pop", "R$30,00", "(1 min 3,0 km) Rua A", "(1 min 6,0 km) Rua B", "Aceitar"], ["uber", "99"]), null);
  // uma corrida de estrada rápida mas possível continua sendo lida (125 km em 2 h 11 min)
  assert.ok(leituraDaOferta(["UberX", "R$ 153,05", "19 min (11.4 km)", "Rua A", "2 h e 11 min (125.3 km)", "Rua B", "Tenho interesse"]));
});
test("13/12 B: a hora do relógio lida como tempo (15 h 25 min, 4,4 km) não é busca nem viagem", () => {
  const o = leituraDaOferta(["99Pop", "R$38,34", "4,90 · 120 corridas", "15 h 25 min 4,4 km", "(5 min 1,2 km) Rua A, 10", "(12 min 3,2 km) Rua B, 20", "Aceitar"], ["uber", "99"]);
  assert.ok(o, "não leu");
  assert.deepEqual([o.valor, o.km, o.min], [38.34, 4.4, 17]);
  assert.ok(o.min < 100);
});
test("13/12 C: preço sem vírgula com 4 algarismos (R$ 1705) não é preço", () => {
  assert.equal(leituraDaOferta(["UberX", "R$ 1705", "Est. de R$2,40/km", "6 min (1.2 km)", "Rua A", "13 minutos (5.9 km)", "Rua B", "Aceitar"]), null);
  // inDrive sem centavos até R$ 999 continua valendo
  assert.equal(leituraDaOferta(["inDrive", "R$ 20", "5 min (2 km)", "Rua A", "15 min (6 km)", "Rua B", "Aceitar"]).valor, 20);
});
