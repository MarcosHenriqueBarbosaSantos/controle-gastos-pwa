import test from "node:test";
import assert from "node:assert/strict";
import { leituraDaOferta } from "../js/oferta.js";

const le = (txt) => leituraDaOferta(txt.trim().split("\n"), ["uber", "99"]);
const casos = [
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
