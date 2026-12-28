/* ---------- Treino em casa e na academia (contas puras; testes em tests/v395-treino.test.mjs) ----------
   Monta a semana pelo tempo, pelos dias, pelo que a pessoa tem e pelo que dói. A carga começa leve e sobe quando ela completa as repetições. */
import { MAIS, AP, trocasDe } from "./trocas.js";
import { precisaDeProfissional, limpaPerfil } from "./saude.js";

/* id, nome, grupo, onde (c casa, a academia), o que precisa, tipo de contagem (r repetições, s segundos, m minutos), dói em, carga inicial como parte do peso [homem, mulher], desenho, passos */
const E = (id, nome, g, onde, eq, conta, dor, carga, des, como) => ({ id, nome, g, onde, eq, conta, dor: dor ? dor.split(" ") : [], carga, des, como });
export const EXERCICIOS = [
  /* pernas, empurrando o chão */
  E("agacha-cadeira", "Sentar e levantar da cadeira", "agacha", "c", "", "r", "", null, "agacha", ["Sente na ponta de uma cadeira firme, pés na largura do quadril.", "Levante sem usar as mãos e sente devagar, em 3 segundos.", "O joelho aponta para a ponta do pé."]),
  E("agachamento", "Agachamento livre", "agacha", "c", "", "r", "joelho", null, "agacha", ["Pés na largura do ombro.", "Leve o quadril para trás e desça até onde der sem arredondar as costas.", "Suba empurrando o chão com o pé inteiro."]),
  E("agacha-halter", "Agachamento segurando um halter", "agacha", "ca", "halter", "r", "joelho", [0.16, 0.12], "agacha", ["Segure o halter em pé, colado no peito.", "Desça com o peito aberto.", "Suba sem travar o joelho."]),
  E("leg-press", "Leg press", "agacha", "a", "", "r", "", [0.8, 0.6], "leg", ["Costas e quadril colados no banco.", "Desça até o joelho dobrar uns 90 graus.", "Empurre sem travar o joelho no fim."]),
  E("agacha-barra", "Agachamento com barra", "agacha", "a", "", "r", "joelho coluna", [0.4, 0.3], "agacha", ["Barra apoiada nas costas, não no pescoço. Use as travas do suporte.", "Desça com o peito aberto e as costas retas.", "Suba empurrando o chão."]),
  E("afundo", "Passada parada", "perna1", "ca", "", "r", "joelho", null, "afundo", ["Um pé à frente e um atrás, tronco reto.", "Desça o joelho de trás em direção ao chão.", "Faça um lado e depois o outro."]),
  E("degrau", "Subir no degrau", "perna1", "c", "", "r", "", null, "afundo", ["Pise com o pé inteiro num degrau firme e baixo.", "Suba sem dar impulso com a perna de baixo.", "Desça devagar. Troque o lado."]),
  E("extensora", "Cadeira extensora", "perna1", "a", "", "r", "joelho", [0.3, 0.2], "leg", ["Joelho alinhado com o eixo do aparelho.", "Estique sem dar tranco.", "Volte em 3 segundos."]),
  /* pernas, atrás */
  E("ponte", "Elevação de quadril no chão", "posterior", "c", "", "r", "", null, "ponte", ["Deite de costas, joelhos dobrados, pés no chão.", "Suba o quadril apertando o glúteo e segure 1 segundo.", "Desça sem largar o peso."]),
  E("ponte1", "Elevação de quadril com uma perna", "posterior", "c", "", "r", "coluna", null, "ponte", ["Igual à elevação de quadril, com uma perna esticada.", "O quadril sobe reto, sem girar.", "Faça um lado e depois o outro."]),
  E("stiff-halter", "Stiff com halteres", "posterior", "ca", "halter", "r", "coluna", [0.1, 0.08], "dobra", ["Joelhos um pouco dobrados, halteres perto da perna.", "Leve o quadril para trás com as costas retas.", "Suba apertando o glúteo."]),
  E("flexora", "Mesa flexora", "posterior", "a", "", "r", "", [0.25, 0.18], "ponte", ["Joelho fora do banco, quadril encostado.", "Puxe o calcanhar em direção ao glúteo.", "Volte em 3 segundos."]),
  E("hip-thrust", "Elevação de quadril com barra", "posterior", "a", "", "r", "coluna", [0.5, 0.45], "ponte", ["Costas apoiadas no banco, barra com proteção sobre o quadril.", "Suba até o tronco ficar reto.", "Queixo para baixo, sem arquear as costas."]),
  /* empurrar */
  E("flexao-parede", "Flexão na parede", "empurra", "c", "", "r", "", null, "flexaoP", ["Mãos na parede, na altura do peito, um passo atrás.", "Leve o peito até a parede com o corpo reto.", "Empurre de volta."]),
  E("flexao-joelho", "Flexão com os joelhos no chão", "empurra", "c", "", "r", "punho", null, "flexao", ["Mãos um pouco mais abertas que o ombro, joelhos no chão.", "Desça o peito com o corpo reto do joelho ao ombro.", "Empurre o chão."]),
  E("flexao", "Flexão de braço", "empurra", "c", "", "r", "punho ombro", null, "flexao", ["Corpo reto da cabeça ao pé.", "Desça até o peito quase tocar o chão.", "Cotovelo a 45 graus do corpo."]),
  E("supino-halter", "Supino com halteres", "empurra", "ca", "halter banco", "r", "ombro", [0.12, 0.07], "supino", ["Deitado, pés no chão e ombros para trás.", "Desça os halteres na linha do peito.", "Suba sem bater um no outro."]),
  E("supino-maquina", "Supino na máquina", "empurra", "a", "", "r", "", [0.35, 0.2], "supino", ["Ajuste o banco: a pega fica na linha do peito.", "Empurre sem tirar as costas do banco.", "Volte devagar."]),
  E("supino-barra", "Supino com barra", "empurra", "a", "", "r", "ombro", [0.35, 0.2], "supino", ["Peça para alguém acompanhar ou use as travas.", "Desça a barra até o meio do peito.", "Suba com os pés firmes no chão."]),
  E("desenvolve", "Desenvolvimento com halteres", "ombro", "ca", "halter", "r", "ombro", [0.08, 0.05], "ombro", ["Halteres na altura da orelha.", "Suba sem arquear as costas.", "Desça até a orelha de novo."]),
  E("lateral", "Elevação lateral", "ombro", "ca", "halter", "r", "ombro", [0.05, 0.03], "lateral", ["Braços ao lado do corpo, cotovelo um pouco dobrado.", "Suba até a altura do ombro.", "Desça devagar, sem balançar."]),
  E("lateral-elastico", "Elevação lateral com elástico", "ombro", "c", "elastico", "r", "ombro", null, "lateral", ["Pise no elástico e segure as pontas.", "Suba os braços até a altura do ombro.", "Desça segurando a tensão."]),
  E("pike", "Flexão com o quadril alto", "ombro", "c", "", "r", "ombro punho", null, "flexao", ["Mãos e pés no chão, quadril para cima.", "Leve a cabeça em direção ao chão.", "Empurre de volta."]),
  /* puxar */
  E("remada-mochila", "Remada com mochila", "puxa", "c", "", "r", "coluna", null, "rema", ["Encha uma mochila com livros ou garrafas.", "Incline o tronco com as costas retas.", "Puxe a mochila até a barriga e desça devagar."]),
  E("super", "Costas no chão, braços em Y", "puxa", "c", "", "r", "coluna", null, "super", ["Deite de barriga para baixo, braços à frente.", "Suba o peito e os braços um pouco, olhando para o chão.", "Segure 2 segundos."]),
  E("remada-elastico", "Remada com elástico", "puxa", "c", "elastico", "r", "", null, "rema", ["Sente com o elástico preso nos pés.", "Puxe até a barriga fechando as costas.", "Volte devagar."]),
  E("remada-halter", "Remada com halter", "puxa", "ca", "halter", "r", "", [0.14, 0.09], "rema", ["Uma mão apoiada no banco ou na cadeira.", "Puxe o halter até a cintura.", "Troque o lado."]),
  E("puxada", "Puxada na frente", "puxa", "a", "", "r", "ombro", [0.4, 0.28], "puxada", ["Coxas presas, peito aberto.", "Puxe a barra até perto do queixo, na frente.", "Volte sem deixar o peso bater."]),
  E("remada-baixa", "Remada sentada no cabo", "puxa", "a", "", "r", "", [0.38, 0.26], "rema", ["Costas retas, joelhos um pouco dobrados.", "Puxe até a barriga.", "Volte esticando o braço, sem curvar as costas."]),
  E("barra-fixa", "Barra fixa", "puxa", "ca", "barra", "r", "ombro", null, "puxada", ["Segure um pouco mais aberto que o ombro.", "Suba até o queixo passar da barra. Use elástico ou apoio se precisar.", "Desça até quase esticar o braço."]),
  /* braços e panturrilha */
  E("rosca", "Rosca direta", "braco", "ca", "halter", "r", "punho", [0.08, 0.05], "rosca", ["Cotovelo colado no corpo.", "Suba sem balançar.", "Desça em 3 segundos."]),
  E("triceps-corda", "Tríceps na polia", "braco", "a", "", "r", "", [0.18, 0.1], "rosca", ["Cotovelo colado no corpo.", "Empurre para baixo até esticar.", "Volte sem subir o cotovelo."]),
  E("triceps-banco", "Tríceps apoiado na cadeira", "braco", "c", "", "r", "ombro punho", null, "flexaoP", ["Mãos na ponta de uma cadeira firme, encostada na parede.", "Desça o quadril dobrando o cotovelo.", "Suba empurrando a cadeira."]),
  E("rosca-mochila", "Rosca com mochila", "braco", "c", "", "r", "punho", null, "rosca", ["Segure a alça da mochila com as duas mãos.", "Dobre o cotovelo sem balançar o corpo.", "Desça devagar."]),
  E("panturrilha", "Subir na ponta dos pés", "panturrilha", "ca", "", "r", "", null, "ponta", ["Apoie a mão na parede.", "Suba na ponta dos pés e segure 1 segundo.", "Desça devagar."]),
  /* barriga e fôlego */
  E("prancha", "Prancha", "abdomen", "ca", "", "s", "ombro", null, "prancha", ["Antebraços no chão, corpo reto.", "Barriga firme, sem deixar o quadril cair.", "Respire normal."]),
  E("inseto", "Braço e perna opostos, de costas", "abdomen", "ca", "", "r", "", null, "inseto", ["Deite de costas, braços para cima e joelhos dobrados no ar.", "Estique o braço direito e a perna esquerda, com as costas coladas no chão.", "Volte e troque."]),
  E("prancha-joelho", "Prancha com os joelhos no chão", "abdomen", "c", "", "s", "", null, "prancha", ["Antebraços e joelhos no chão.", "Corpo reto do joelho ao ombro.", "Respire normal."]),
  E("marcha", "Marcha no lugar, joelho alto", "folego", "c", "", "m", "", null, "marcha", ["Suba os joelhos até a altura do quadril.", "Mexa os braços junto.", "Você deve conseguir falar, mas não cantar."]),
  E("esteira", "Esteira ou bicicleta", "folego", "a", "", "m", "", null, "marcha", ["Ritmo em que dá para falar, mas não cantar.", "Aumente aos poucos.", "Diminua no último minuto."]),
];
/** Todos: os do montador e os que entram por troca. */
export const TODOS = [...EXERCICIOS, ...MAIS];
const POR = new Map(TODOS.map((e) => [e.id, e]));
export const exercicio = (id) => POR.get(id) || null;
export const NOME_GRUPO = { agacha: "Pernas", perna1: "Pernas", posterior: "Glúteo e atrás da coxa", empurra: "Peito", ombro: "Ombro", puxa: "Costas", braco: "Braços", panturrilha: "Panturrilha", abdomen: "Barriga", folego: "Fôlego" };
/** Os que servem para esta pessoa neste grupo, do mais indicado para o menos. */
export function opcoesDe(g, p, todos = false) {   // `todos` = também os que só entram por troca
  const serve = (lista) => lista.filter((e) => e.g === g && e.onde.includes(p.local === "academia" ? "a" : "c") && !(p.local === "academia" && (p.semAp || []).includes(AP[e.id])) && !e.dor.some((d) => p.dores.includes(d)) && (p.local === "academia" || e.eq.split(" ").filter(Boolean).every((x) => p.equipos.includes(x)))), so = serve(EXERCICIOS), l = todos ? serve(TODOS) : so.length ? so : serve(MAIS);
  const leve = p.nivel === "novo" || precisaDeProfissional(p), dificil = new Set(["agacha-barra", "supino-barra", "flexao", "pike", "ponte1", "barra-fixa", "hip-thrust", "prancha"]), pede = new Set(["bulgaro", "stiff-barra", "remada-barra", "flexao-descida", "flexao-fechada", "supino-smith"]), facil = new Set(["agacha-cadeira", "flexao-parede", "flexao-joelho", "prancha-joelho", "degrau"]);
  const nota = (e) => (dificil.has(e.id) ? (leve ? 3 : -1) : facil.has(e.id) ? (leve ? -1 : 3) : leve && pede.has(e.id) ? 3 : 0) - (p.local === "academia" ? (e.onde === "a" ? 1 : 0) : e.eq ? 2 : 0);
  return l.filter((e) => !(leve && e.id === "pike")).map((e, i) => [nota(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}
const CORPO = [["agacha", "empurra", "puxa", "posterior", "abdomen", "ombro", "panturrilha"], ["posterior", "puxa", "empurra", "perna1", "abdomen", "braco", "panturrilha"], ["agacha", "puxa", "ombro", "posterior", "empurra", "braco", "abdomen"]];
/* Em cima: um treino puxa mais o peito e o outro mais as costas. Na semana os dois ficam iguais, e a barriga vai nos dias de perna. */
const CIMA = [["empurra", "puxa", "ombro", "empurra", "braco", "puxa", "abdomen"], ["puxa", "empurra", "puxa", "ombro", "braco", "empurra", "abdomen"]], BAIXO = [["agacha", "posterior", "perna1", "panturrilha", "abdomen", "posterior", "agacha"], ["posterior", "agacha", "perna1", "posterior", "abdomen", "panturrilha", "agacha"]];
/* Dia de glúteos: "gluteo" pede os exercícios que miram nele, e não os de trás da coxa. */
const GLUTEO = ["gluteo", "perna1", "gluteo", "agacha", "gluteo", "abdomen", "panturrilha"], MIRA = new Set(["hip-thrust", "quadril-maquina", "ponte", "ponte1", "ponte-halter", "ponte-mochila", "coice-polia", "coice-chao", "stiff-halter", "stiff-barra"]);
export const DIAS_BONS = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
/** Séries e repetições pelo objetivo e pelo nível. `descanso` em segundos. */
export function volume(p) {
  const leve = p.nivel === "novo" || Boolean(precisaDeProfissional(p)) || p.idade >= 60;
  const mais = p.nivel === "atleta" && !leve && p.tempo > 20 ? 1 : 0;   // atleta: uma série a mais em cada, com um exercício a menos para caber no tempo
  return { series: (leve ? 2 : p.tempo === 20 ? 2 : p.tempo === 60 && p.dias <= 4 ? 4 : 3) + mais, mais, min: p.objetivo === "ganhar" && !leve ? 8 : 10, max: p.objetivo === "ganhar" && !leve ? 12 : 15, descanso: p.objetivo === "ganhar" ? 90 : 60 };
}
/** Uma hora com 2 séries: 9 exercícios em vez de 7, senão quem começa pedia 60 minutos e recebia 35. Quem treina 5 dias ou mais, ou precisa de cuidado, fica com 7. */
const numaHora = (p, v) => (v.series === 2 && !precisaDeProfissional(p) && p.idade < 60 && p.dias <= 4 ? 9 : 7);
/** O que entra além dos 7: primeiro a parte que ainda não apareceu no dia, nunca uma segunda barriga. */
const completa = (nome, gs) => (nome.startsWith("Peito") ? ["ombro", "braco"] : nome === "Corpo todo" ? [...["perna1", "braco", "ombro", "agacha", "panturrilha"].filter((g) => !gs.includes(g)), "puxa", "empurra"] : ["perna1", "posterior"]);
/** O tempo que a pessoa pediu vale: sai o último exercício até caber, sempre com 3 ou mais. O de fôlego, que fecha o treino, fica, e a perna também. */
function cabeNoTempo(ex, descanso, tempo) {
  const l = [...ex]; while (l.length > 3 && minutosDo({ ex: l }, descanso) > tempo) { const g = (x) => exercicio(x.id).g, perna = (x) => ["agacha", "posterior", "perna1"].includes(g(x)), so = l.filter(perna).length < 2; l.splice(l.lastIndexOf(l.filter((x) => g(x) !== "folego" && !(so && perna(x))).pop()), 1); }
  return l;
}
/** Bíceps num treino, tríceps no outro: sem isto o app escolhia sempre o mesmo lado do braço. */
const LADO = [(e) => !e.id.startsWith("rosca"), (e) => e.id.startsWith("rosca")];
/** O exercício deste grupo. `velhos` = os do plano que acabou: vem outro enquanto houver, também dos que entram por troca. */
function escolhe(g, p, usados, velhos, lado = 0) {
  if (g === "gluteo") { const l = opcoesDe("posterior", p, true).filter((e) => MIRA.has(e.id) && !usados.has(e.id)); return l.find((e) => !velhos.has(e.id)) || l[0] || escolhe("posterior", p, usados, velhos, lado); }
  const livre = (l) => l.filter((e) => !usados.has(e.id)), do2 = (l) => (g !== "braco" ? l : l.some(LADO[lado]) ? l.filter(LADO[lado]) : l), l = do2(livre(opcoesDe(g, p)));
  return l.find((e) => !velhos.has(e.id)) || (velhos.size && do2(livre(opcoesDe(g, p, true))).find((e) => !velhos.has(e.id) && e.conta === (l[0]?.conta || e.conta))) || l[0];
}
/** O plano da semana: { dias: [{ dia, nome, ex: [{ id, series, min, max }] }], descanso }. Sem sorteio: a mesma resposta dá sempre o mesmo plano, e a pessoa troca o que quiser. */
export function montaTreino(p, antes = null) {   // `antes` = o plano que acabou: o próximo troca os exercícios que puder
  const velhos = new Set((antes?.dias || []).flatMap((d) => d.ex.map((x) => x.id)));
  const v = volume(p), n = precisaDeProfissional(p) ? Math.min(3, p.dias) : p.dias, q = (p.tempo === 20 ? 4 : p.tempo === 40 ? (v.series === 2 ? 6 : 5) : p.dias >= 6 && v.series > 2 ? 6 : numaHora(p, v)) - v.mais, folego = p.objetivo !== "ganhar";
  const deGluteo = p.foco === "gluteo" && n >= 3, letras = "ABCDEF", tipos = deGluteo ? Array.from({ length: n }, (_, i) => (i % 2 ? ["Peito, costas e braços", CIMA[(i >> 1) % 2]] : i === 2 ? ["Pernas e glúteos", BAIXO[0]] : ["Glúteos", GLUTEO])) : n <= 3 ? Array.from({ length: n }, (_, i) => ["Corpo todo", CORPO[i % 3]]) : Array.from({ length: n }, (_, i) => (p.foco === "pernas" ? i % 2 === 0 : i % 2 === 1) ? ["Pernas e glúteos", BAIXO[(i >> 1) % 2]] : ["Peito, costas e braços", CIMA[(i >> 1) % 2]]);
  const dias = tipos.map(([nome, grupos], i) => {
    let gs = [...grupos];
    if (n < 3 && p.foco === "gluteo") gs = ["gluteo", "agacha", "gluteo", ...gs.filter((g) => !["agacha", "posterior"].includes(g))];
    if (n <= 3 && p.foco === "pernas") gs = ["posterior", "agacha", ...gs.filter((g, j) => !(["agacha", "posterior"].includes(g) && j < 4)), "perna1"];
    if (n <= 3 && p.foco === "cima") { const perna = i % 2 ? "posterior" : "agacha"; gs = ["empurra", "puxa", perna, "ombro", ...gs.filter((g) => !["empurra", "puxa", "ombro", perna].includes(g))]; }   // foco em cima não tira a perna: uma por treino, sempre
    const usados = new Set(), ex = [];
    for (const g of [...gs, ...(q > 7 ? completa(nome, gs) : ["abdomen"]), "panturrilha", "posterior", "puxa", "empurra"]) { if (ex.length >= q - (folego ? 1 : 0)) break; const e = escolhe(g, p, usados, velhos, n <= 3 ? (i === 1 ? 0 : 1) : (i >> 1) % 2); if (e) { usados.add(e.id); ex.push(e); } }
    if (folego) { const f = opcoesDe("folego", p)[0]; if (f) ex.push(f); }
    return { dia: DIAS_BONS[n][i], nome: `Treino ${letras[i]}`, foco: nome, ex: cabeNoTempo(ex.map((e) => ({ id: e.id, ...(e.conta === "s" ? { series: v.series, min: 20, max: 40 } : e.conta === "m" ? { series: 1, min: p.tempo === 20 ? 3 : 8, max: p.tempo === 60 ? 15 : p.tempo === 20 ? 5 : 10 } : { series: v.series, min: v.min, max: v.max }) })), v.descanso, p.tempo) };
  });
  return { dias, descanso: v.descanso };
}
/** Quantos dias é bom treinar. Do Colégio Americano de Medicina do Esporte: 2 a 3 para quem começa, 3 a 4 para quem já treina, 4 a 5 para quem treina há anos. */
export const diasIndicados = (p) => (p.nivel === "novo" || precisaDeProfissional(p) || p.idade >= 60 ? 3 : p.nivel === "atleta" ? 5 : 4);
/** Por que os dias ficam nessa ordem, em uma frase. */
export const porDosDias = (n) => ({ 1: "Um dia já ajuda. Com dois, o corpo responde melhor.", 2: "Os dois dias ficam longe um do outro, para o músculo descansar.", 3: "Um dia sim, um dia não: o músculo descansa e volta com força." }[n] || (n === 4 ? "Dois dias, uma folga, mais dois. Cada dia treina uma parte." : "Cada dia treina uma parte. Enquanto isso, a outra descansa."));
/** O que combina com um dia a mais, olhando a véspera e o dia seguinte: { tipo, dia } (`dia` = o vizinho que pesou na escolha). */
export function combinaCom(plano, dia, foco = "geral") {
  const perto = plano.dias.filter((d) => [(dia + 6) % 7, (dia + 1) % 7].includes(d.dia)), perna = perto.find((d) => ["Pernas e glúteos", "Glúteos"].includes(d.foco)), cima = perto.find((d) => d.foco === "Peito, costas e braços"), baixo = foco === "gluteo" ? "gluteo" : "baixo";
  if (perna && !cima) return { tipo: "cima", dia: perna.dia }; if (cima && !perna) return { tipo: baixo, dia: cima.dia };
  return perto.length ? { tipo: foco === "cima" ? "cima" : foco === "geral" ? "todo" : baixo, dia: null, seguido: true } : { tipo: "todo", dia: null };
}
/** O que dá para treinar num dia, quando a pessoa quer mudar só aquele. */
export const TIPOS_DE_DIA = [["cima", "Peito, costas e braços"], ["baixo", "Pernas e glúteos"], ["gluteo", "Glúteos"], ["todo", "Corpo todo"]];
/** Monta só um dia. `antes` = os exercícios que saem: o app escolhe outros enquanto houver. */
export function montaDia(p, tipo, antes = []) {
  const velhos = new Set(antes.map((x) => x.id)), v = volume(p), q = (p.tempo === 20 ? 4 : p.tempo === 40 ? (v.series === 2 ? 6 : 5) : numaHora(p, v)) - v.mais, gs = { cima: CIMA, baixo: BAIXO, gluteo: [GLUTEO], todo: CORPO }[tipo]?.[0] || CORPO[0], usados = new Set(), ex = [];
  for (const g of [...gs, ...(q > 7 ? completa(TIPOS_DE_DIA.find((x) => x[0] === tipo)?.[1] || "Corpo todo", gs) : ["abdomen"]), "panturrilha", "posterior", "puxa", "empurra"]) { if (ex.length >= q) break; const e = escolhe(g, p, usados, velhos, antes.some((x) => x.id.startsWith("triceps")) ? 1 : 0); if (e) { usados.add(e.id); ex.push(e); } }
  return { foco: (TIPOS_DE_DIA.find((x) => x[0] === tipo) || TIPOS_DE_DIA[2])[1], ex: cabeNoTempo(ex.map((e) => ({ id: e.id, ...(e.conta === "s" ? { series: v.series, min: 20, max: 40 } : e.conta === "m" ? { series: 1, min: 8, max: 10 } : { series: v.series, min: v.min, max: v.max }) })), v.descanso, p.tempo) };
}
/** Treinar junto: põe esta parte do corpo neste dia da semana mexendo o mínimo. Troca de lugar com o dia que já é disso, ou muda para cá, ou monta. `jeito` = "igual" | "trocou" | "mudou" | "montou" | "pos". */
export function encaixaDia(plano, p, dia, tipo) {
  const nome = (TIPOS_DE_DIA.find((x) => x[0] === tipo) || TIPOS_DE_DIA[3])[1], perna = (f) => (tipo === "gluteo" || tipo === "baixo" ? ["Pernas e glúteos", "Glúteos"].includes(f) : f === nome), l = plano.dias, i = l.findIndex((d) => d.dia === dia);
  let j = l.findIndex((d) => d.foco === nome); if (j < 0) j = l.findIndex((d) => perna(d.foco));
  const com = (dias, jeito) => ({ plano: { ...plano, dias }, jeito, de: jeito === "trocou" || jeito === "mudou" ? l[j].dia : null });
  if (i >= 0 && l[i].foco === nome) return com(l, "igual");
  if (j >= 0 && j !== i) return com(l.map((d, k) => (k === j ? { ...d, dia } : k === i ? { ...d, dia: l[j].dia } : d)), i >= 0 ? "trocou" : "mudou");
  if (i >= 0) return com(l.map((d, k) => (k === i ? { ...d, ...montaDia(p, tipo, d.ex) } : d)), "montou");
  return com([...l, { dia, nome: `Treino ${"ABCDEFG".split("").find((x) => !l.some((d) => d.nome === `Treino ${x}`)) || "G"}`, ...montaDia(p, tipo, l.flatMap((d) => d.ex)) }], "pos");
}
/** Treino que veio de outra pessoa: fica o que serve no lugar, nos aparelhos e nas dores de quem recebeu; o resto é trocado. As séries são as do nível de quem recebeu. */
export function adaptaTreino(ids, p) {
  const v = volume(p), usados = new Set(), ex = []; let trocados = 0;
  for (const id of ids) { const e = exercicio(id); if (!e || usados.has(id)) continue; const l = opcoesDe(e.g, p).filter((x) => !usados.has(x.id)), y = l.find((x) => x.id === id) || l.find((x) => !ids.includes(x.id)); if (y?.id !== id) trocados++; if (y) { usados.add(y.id); ex.push({ id: y.id, ...(y.conta === "s" ? { series: v.series, min: 20, max: 40 } : y.conta === "m" ? { series: 1, min: 8, max: 10 } : { series: v.series, min: v.min, max: v.max }) }); } }
  return { ex, trocados };
}
/** Treinos montados para outras pessoas: cada uma com o seu perfil, o seu plano e o que já fez. */
export function limpaOutros(l) {
  return (Array.isArray(l) ? l : []).filter((x) => x && x.id && String(x.nome || "").trim()).slice(0, 20).map((x) => ({ id: String(x.id).slice(0, 60), nome: String(x.nome).trim().slice(0, 30), perfil: limpaPerfil(x.perfil), medidas: Array.isArray(x.medidas) ? x.medidas.slice(-60) : [], ...limpaTreinos(x) }));
}
const DIA_TXT = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
/** O treino em texto, para mandar por mensagem. `alvo(x)` escreve as séries. */
export const textoDoTreino = (plano, nome, alvo) => [`Treino${nome ? ` de ${nome}` : ""}`, ...plano.dias.map((d) => `${DIA_TXT[d.dia]}: ${d.foco}\n${d.ex.map((x, i) => `${i + 1}. ${exercicio(x.id).nome}: ${alvo(x)}`).join("\n")}`), "Feito no Meus Gastos: meugastos.com.br"].join("\n\n");
/** Quanto tempo leva, em minutos: 40 s por série, mais o descanso e 5 minutos de aquecimento. */
export const minutosDo = (dia, descanso) => 5 + Math.round(dia.ex.reduce((t, x) => t + (exercicio(x.id)?.conta === "m" ? x.max * 60 : x.series * (40 + descanso)), 0) / 60);
/** Quanto a carga anda de cada vez. Halter: de 1 em 1 kg até 10 e de 2 em 2 depois, como na maioria das academias. */
const passoDaCarga = (e, c = 0) => (e.eq.includes("halter") ? (c >= 10 ? 2 : 1) : e.g === "agacha" ? 5 : 2.5);
const sobe = (e, c) => { const p = passoDaCarga(e, c); return p === 2 ? Math.floor(c / 2) * 2 + 2 : c + p; };
/** Mais leve de verdade: sempre ao menos um passo abaixo, e nunca menos que o primeiro. */
const desce = (e, c, parte) => { const p = passoDaCarga(e, c * parte); return Math.min(c, Math.max(p, Math.min(arred(c * parte, p), c - p))); };
/** Sem carga, até onde vale contar mais. Daí em diante, só um exercício mais difícil. */
const TETO = { r: 30, s: 90, m: 45 };
const arred = (v, passo) => Math.max(passo, Math.round(v / passo) * passo);
/** Primeira carga: leve de propósito, para aprender o movimento. Halter: o peso de cada um. */
export function cargaInicial(id, p) {
  const e = exercicio(id); if (!e?.carga || !p.peso) return 0;
  const base = Math.min(p.peso, p.altura ? 27 * (p.altura / 100) ** 2 : 90), nivel = p.nivel === "atleta" ? 1.7 : p.nivel === "forte" ? 1.5 : p.nivel === "medio" ? 1.15 : 0.75, idade = p.idade < 18 ? 0.6 : p.idade >= 60 ? 0.65 : p.idade >= 45 ? 0.85 : 1;
  return arred(base * e.carga[p.sexo === "m" ? 0 : 1] * nivel * idade * (precisaDeProfissional(p) ? 0.7 : 1), passoDaCarga(e, base * e.carga[p.sexo === "m" ? 0 : 1] * nivel * idade * (precisaDeProfissional(p) ? 0.7 : 1)));
}
/** A última vez que fez este exercício: [[carga, repetições], ...] ou null. */
export function ultimaVez(feitos, id) { for (let i = feitos.length - 1; i >= 0; i--) { const x = feitos[i].ex.find((y) => y.id === id); if (x?.s?.length) return x.s; } return null; }
const semCarga = (e, fez) => { const t = TETO[e?.conta] || 30; return fez >= t ? { carga: 0, alvo: fez, nota: "Já ficou fácil para você. Troque por um mais difícil." } : { carga: 0, alvo: Math.min(t, fez + (e?.conta === "s" ? 5 : 2)), nota: "Você completou tudo da última vez. Faça um pouco mais." }; };
/** O que tentar hoje: completou todas no máximo, sobe um passo; não chegou ao mínimo na maioria, baixa; senão repete. */
export function proxima(feitos, x, p, hoje = "") {
  const e = exercicio(x.id), s = ultimaVez(feitos, x.id);
  if (!s) return { carga: cargaInicial(x.id, p), alvo: x.min, nota: e?.carga ? "Comece leve: pare quando ainda der para fazer mais 3." : "" };
  const c = Math.max(...s.map((y) => y[0])), parado = hoje && feitos.length ? diasEntre(feitos[feitos.length - 1].data, hoje) : 0;
  if (parado >= 21) return { carga: c > 0 ? desce(e, c, 0.8) : 0, alvo: x.min, nota: "Você ficou um tempo parado. Volte mais leve." };
  const fez = s.filter((y) => y[1] >= x.max).length, fraco = s.filter((y) => y[1] < x.min).length;
  if (fez === s.length && s.length >= x.series) return c > 0 ? { carga: sobe(e, c), alvo: x.min, nota: "Você completou tudo da última vez. Hora de subir." } : semCarga(e, Math.max(x.max, Math.min(...s.map((y) => y[1]))));
  if (c > 0 && fraco > s.length / 2) { const m = desce(e, c, 0.9); return { carga: m, alvo: x.min, nota: m < c ? "Baixe um pouco e capriche no movimento." : "Já é a carga mais leve. Capriche no movimento, ou troque por um mais fácil." }; }
  return { carga: c, alvo: Math.min(x.max, Math.max(x.min, Math.min(...s.map((y) => y[1])) + 1)), nota: "Mesma carga, uma repetição a mais." };
}
const passaDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const diasEntre = (a, b) => Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5) || 0;
/** Até quando seguir este treino: 3 meses para quem começa (o corpo ainda aprende os movimentos), 2 meses para os outros. */
export function validade(plano, p, hoje) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(plano?.ate || "")) return { fim: plano.ate, venceu: hoje > plano.ate, meu: true, depois: plano.depois && plano.depois !== p.local ? plano.depois : "" };   // a data que a pessoa escolheu: o último dia ainda conta
  if (!plano?.desde) return null; const meses = p.nivel === "novo" ? 3 : 2, fim = passaDias(plano.desde, meses * 30);
  return { meses, fim, venceu: hoje >= fim };
}
/** As escolhas de prazo: [chave, nome, último dia]. `meta` = o dia em que o peso desejado deve chegar, se houver. */
export function prazos(plano, p, hoje, meta = "") {
  const sem = new Date(hoje + "T12:00:00").getDay(), app = validade({ ...plano, ate: "", desde: plano.desde || hoje }, p, hoje), fim = app.venceu ? passaDias(hoje, app.meses * 30) : app.fim;
  return [["semana", "Só esta semana", passaDias(hoje, (7 - sem) % 7)], ["mes", "Um mês", passaDias(hoje, 30)], ["app", `${app.meses} meses, o indicado`, fim], ...(meta > hoje ? [["meta", "Até o peso que eu quero", meta]] : [])];
}
/** O dia certo de treinar: { hoje, falta, dia }. `falta` = quantos dias até o próximo marcado (0 = é hoje). */
export function diaDeTreinar(plano, hoje) { const w = new Date(hoje + "T12:00:00").getDay(); for (let n = 0; n < 7; n++) if (plano.dias.some((d) => d.dia === (w + n) % 7)) return { falta: n, dia: (w + n) % 7 }; return { falta: 0, dia: w }; }
/** A segunda-feira da semana. */
export const inicioDaSemana = (iso) => passaDias(iso, -((new Date(iso + "T12:00:00").getDay() + 6) % 7));
export const naSemana = (lista, iso) => { const i = inicioDaSemana(iso), f = passaDias(i, 7); return lista.filter((x) => x.data >= i && x.data < f); };
/** Qual treino vem agora: o seguinte ao último feito. Pular um dia não faz perder o treino. */
export function treinoDaVez(plano, feitos) { if (!plano?.dias?.length) return -1; const u = [...feitos].reverse().find((f) => Number.isInteger(f.i) && f.i < plano.dias.length); return u ? (u.i + 1) % plano.dias.length : 0; }

/** O treino de agora pelo dia marcado: { i, falta }. O que já foi feito nesta semana sai da conta; feito o de hoje, vem o próximo dia. */
export function treinoMarcado(plano, feitos, hoje) {
  if (!plano?.dias?.length) return { i: -1, falta: 0 };
  const w = new Date(hoje + "T12:00:00").getDay(), sem = naSemana(feitos, hoje), ja = new Set(sem.map((f) => f.i)), fezHoje = feitos.some((f) => f.data === hoje), ateDom = (7 - w) % 7;
  for (let n = fezHoje ? 1 : 0; n < 8; n++) { const i = plano.dias.findIndex((d, k) => d.dia === (w + n) % 7 && !(n <= ateDom && ja.has(k))); if (i >= 0) return { i, falta: n }; }
  return { i: 0, falta: 7 };
}
/** Minutos de treino de verdade: da primeira à última série, sem as paradas longas (esqueceu aberto, terminou outro dia). */
export function minutosFeitos(a, agora) { const fim = a.ult || agora; return Math.min(240, Math.max(1, Math.round((fim - a.ini - (a.pausa || 0)) / 60000))); }
/** Guardou uma série agora: anota a hora e desconta a parada de mais de 30 minutos. */
export function andou(a, agora) { const vao = agora - (a.ult || a.ini); return { ...a, ult: agora, pausa: (a.pausa || 0) + (vao > 30 * 60000 ? vao : 0) }; }
const comoItem = (e, v, series = 0) => (e.conta === "m" ? { id: e.id, series: 1, min: 8, max: 10 } : e.conta === "s" ? { id: e.id, series: series || v.series, min: 20, max: 40 } : { id: e.id, series: series || v.series, min: v.min, max: v.max });
/** O exercício novo no lugar do antigo: mantém as séries que a pessoa escolheu quando os dois se contam do mesmo jeito. */
export function noLugar(novoId, antigo, p) { const e = exercicio(novoId), a = antigo && exercicio(antigo.id); return comoItem(e, volume(p), a && a.conta === e.conta ? antigo.series : 0); }
/** Troca no plano só os exercícios que a condição pega (dor nova, aparelho que falta). O resto fica igual. */
export function trocaSo(plano, p, pega) {
  let n = 0; const dias = plano.dias.map((d) => {
    const ex = []; for (const x of d.ex) {
      if (!pega(exercicio(x.id))) { ex.push(x); continue; }
      const tem = new Set([...d.ex, ...ex].map((y) => y.id)), y = trocasDe(x.id, p, exercicio, tem).serve[0] || opcoesDe(exercicio(x.id).g, p, true).find((k) => !tem.has(k.id)); n++; if (y) ex.push(noLugar(y.id, x, p));
    }
    return ex.length ? { ...d, ex } : d;
  });
  return { plano: { ...plano, dias }, n };
}
/** Mudou só o tempo: tira do fim ou põe mais, sem mexer no que a pessoa já escolheu. */
export function mudaTempo(plano, p) {
  return { ...plano, dias: plano.dias.map((d) => {
    const m = montaDia(p, TIPOS_DE_DIA.find((x) => x[1] === d.foco)?.[0] || "todo", d.ex), ex = [...d.ex]; for (const x of m.ex) if (ex.length < m.ex.length && !ex.some((y) => y.id === x.id)) ex.push(x);
    return { ...d, ex: cabeNoTempo(ex, plano.descanso, p.tempo) };
  }) };
}
/** Mudou o objetivo, o nível ou a saúde: ficam os mesmos dias e exercícios, e mudam as séries, as repetições e o descanso. O que a pessoa mexeu à mão fica como ela pôs. */
export function mudaObjetivo(plano, de, p) {
  const a = volume(de), v = volume(p); if (!plano || (a.series === v.series && a.min === v.min && a.max === v.max && a.descanso === v.descanso)) return plano;
  const novo = (x) => { const c = exercicio(x.id).conta; return c === "m" ? x : { ...x, series: x.series === a.series ? v.series : x.series, ...(c !== "s" && x.min === a.min && x.max === a.max ? { min: v.min, max: v.max } : {}) }; };
  return { ...plano, descanso: v.descanso, dias: plano.dias.map((d) => ({ ...d, ex: cabeNoTempo(d.ex.map(novo), v.descanso, p.tempo) })) };
}
/** Como a carga andou neste exercício: { de, para, semanas } ou null quando ainda não dá para dizer. */
export function evolucao(feitos, id) {
  const l = feitos.filter((f) => f.ex.some((x) => x.id === id && x.s.some((s) => s[0] > 0))).map((f) => ({ data: f.data, kg: Math.max(...f.ex.find((x) => x.id === id).s.map((s) => s[0])) }));
  if (l.length < 2) return null; const a = l[0], b = l[l.length - 1], dias = diasEntre(a.data, b.data); return dias < 7 ? null : { de: a.kg, para: b.kg, semanas: Math.round(dias / 7) };
}

/** O treino em andamento vira treino feito quando o plano muda no meio: o que a pessoa marcou nunca some. Sem série marcada: null. */
export function parteFeita(plano, a, dataDe) {
  const d = a && plano?.dias[a.i]; if (!d) return null; const ex = (a.ex || d.ex).filter((x) => a.s[x.id]?.length).map((x) => ({ id: x.id, s: a.s[x.id] }));
  return ex.length ? { id: String(a.ini), data: dataDe(a.ult || a.ini), i: a.i, nome: d.nome, foco: d.foco, min: minutosFeitos(a, a.ult || a.ini), ex } : null;
}
/** Deixa o que está guardado sempre usável. */
export function limpaTreinos(o) {
  const n = (v, max) => { const x = Number(v); return Number.isFinite(x) && x >= 0 && x <= max ? Math.round(x * 100) / 100 : 0; };
  const series = (l) => (Array.isArray(l) ? l : []).filter(Array.isArray).slice(0, 12).map((s) => [n(s[0], 999), n(s[1], 999)]);
  const lista = (l) => (Array.isArray(l) ? l : []).filter((x) => POR.has(x?.id)).slice(0, 14).map((x) => ({ id: x.id, series: Math.max(1, Math.min(8, Math.round(x.series) || 2)), min: Math.max(1, n(x.min, 200) || 8), max: Math.max(1, n(x.max, 200) || 12) }));
  const dias = (Array.isArray(o?.plano?.dias) ? o.plano.dias : []).slice(0, 7).map((d) => ({ dia: Number.isInteger(d.dia) && d.dia >= 0 && d.dia <= 6 ? d.dia : 1, nome: String(d.nome || "Treino").slice(0, 30), foco: String(d.foco || "").slice(0, 40), ex: lista(d.ex) })).filter((d) => d.ex.length);
  const feitos = (Array.isArray(o?.feitos) ? o.feitos : []).filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f?.data || "") && Array.isArray(f.ex)).slice(-300).map((f) => ({ id: String(f.id || f.data), data: f.data, i: Number.isInteger(f.i) ? f.i : -1, nome: String(f.nome || "Treino").slice(0, 30), min: Math.round(n(f.min, 600)), ...(f.foco ? { foco: String(f.foco).slice(0, 40) } : {}), ...(f.tudo ? { tudo: true } : {}), ex: f.ex.filter((x) => POR.has(x?.id)).map((x) => ({ id: x.id, s: series(x.s) })) }));
  const a = o?.andando, andando = a && Number.isInteger(a.i) && dias[a.i] && Number(a.ini) > 0 ? { i: a.i, ini: Number(a.ini), ...(a.curto ? { curto: true } : {}), ...(lista(a.ex).length ? { ex: lista(a.ex) } : {}), ...(Number(a.ult) > 0 ? { ult: Number(a.ult), pausa: Math.max(0, Number(a.pausa) || 0) } : {}), s: Object.fromEntries(Object.entries(a.s || {}).filter(([k]) => POR.has(k)).map(([k, l]) => [k, series(l)])) } : null;
  return { plano: dias.length ? { dias, descanso: [30, 60, 90, 120, 180].includes(o.plano.descanso) ? o.plano.descanso : 60, desde: /^\d{4}-\d{2}-\d{2}$/.test(o.plano.desde || "") ? o.plano.desde : "", ...(/^\d{4}-\d{2}-\d{2}$/.test(o.plano.ate || "") ? { ate: o.plano.ate, depois: ["casa", "academia"].includes(o.plano.depois) ? o.plano.depois : "" } : {}) } : null, feitos, andando };
}

/* ---------- o desenho do movimento: duas posições do mesmo boneco, de lado ----------
   Cada posição: cabeça, pescoço, quadril, joelho, pé, cotovelo, mão (x,y em 100 por 70). `obj` = banco, parede ou barra. */
const P = (t) => t.split(" ").map((x) => x.split(",").map(Number));
export const POSES = {
  agacha: [P("50,10 50,19 50,38 51,51 50,64 57,27 64,24"), P("55,24 52,32 38,46 54,50 50,64 60,36 68,34")],
  leg: [P("22,26 26,33 34,52 52,36 46,22 32,44 38,50"), P("22,26 26,33 34,52 54,36 70,20 32,44 38,50"), "M18 20L36 60M66 10L78 26"],
  afundo: [P("46,10 46,19 46,38 56,51 57,64 46,29 47,38"), P("46,19 46,28 46,47 60,49 58,64 46,38 47,47")],
  ponte: [P("16,58 24,60 46,61 58,44 64,62 34,63 42,64"), P("16,58 24,60 46,45 60,43 64,62 34,63 42,64")],
  dobra: [P("50,10 50,19 50,38 51,51 50,64 51,29 53,39"), P("70,25 63,29 42,34 49,50 50,64 63,40 60,50")],
  flexao: [P("22,30 29,34 54,46 66,53 80,61 27,48 27,62"), P("22,46 29,50 54,55 66,58 80,61 20,56 27,62")],
  flexaoP: [P("44,12 43,21 38,41 35,52 32,64 54,24 66,24"), P("54,14 52,23 42,42 37,53 32,64 58,33 66,24"), "M68 6V64"],
  supino: [P("22,42 30,45 52,46 62,46 62,63 30,32 30,20"), P("22,42 30,45 52,46 62,46 62,63 38,38 32,36"), "M18 50H56M24 50V63M50 50V63"],
  ombro: [P("50,14 50,23 50,42 51,53 50,65 58,30 57,18"), P("50,14 50,23 50,42 51,53 50,65 55,13 53,3")],
  lateral: [P("50,14 50,23 50,42 50,53 50,65 54,32 56,42"), P("50,14 50,23 50,42 50,53 50,65 64,24 77,23")],
  rema: [P("68,22 61,27 40,36 47,50 46,64 62,40 61,52"), P("68,22 61,27 40,36 47,50 46,64 48,22 50,36")],
  super: [P("30,58 38,60 60,61 72,61 84,61 26,62 15,62"), P("29,48 37,53 60,61 72,60 84,56 25,46 14,41")],
  puxada: [P("50,24 50,32 50,50 62,51 62,65 55,18 54,5"), P("50,18 50,27 50,50 62,51 62,65 61,30 55,18"), "M30 4H76"],
  rosca: [P("50,12 50,21 50,40 51,52 50,64 51,31 56,41"), P("50,12 50,21 50,40 51,52 50,64 51,31 58,21")],
  ponta: [P("50,14 50,23 50,42 50,53 50,65 58,30 67,27"), P("50,9 50,18 50,37 50,48 50,60 58,26 67,24"), "M69 6V66"],
  prancha: [P("20,40 27,44 54,50 67,55 80,61 27,60 16,61"), P("20,39 27,43 54,48 67,54 80,61 27,60 16,61")],
  inseto: [P("18,58 26,61 48,61 50,44 63,44 26,48 26,36"), P("18,58 26,61 48,61 62,56 77,54 18,50 8,46")],
  marcha: [P("50,10 50,19 50,38 51,51 50,64 57,27 62,20"), P("50,9 50,18 50,37 62,36 61,50 43,27 40,36")],
};
