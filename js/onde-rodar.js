/**
 * "Onde rodar": os lugares de movimento, quanto custa ir até lá e como cada um costuma ser PARA A PESSOA. Ela decide; o app não manda ir.
 * Contas puras, testadas em tests/onde-rodar.test.mjs. A posição do aparelho só entra na conta: não é guardada nem enviada.
 */
import { distM } from "./mapa.js";

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const PERTO_M = 2500;        // uma oferta conta para o lugar se tocou até esta distância
export const MINIMO = 5;            // com menos ofertas que isto no horário, o app diz que ainda não sabe
const VOLTAS = 1.35;                // rua não é linha reta: o caminho costuma ter cerca de um terço a mais
export const LONGE_KM = 150;

/** A ida, por estimativa: km pela rua, minutos e custo do carro. Sem posição: null. custoKm 0 = a pessoa não preencheu o carro. */
export function ida(de, lugar, custoKm = 0) {
  if (!Number.isFinite(de?.lat) || !Number.isFinite(de?.lng)) return null;
  const km = (distM(de, lugar) / 1000) * VOLTAS, kmh = km > 40 ? 60 : km > 15 ? 35 : 20;   // longe pega estrada; perto é rua com sinal
  return { km: km < 10 ? Math.round(km * 10) / 10 : Math.round(km), min: Math.max(1, Math.round((km / kmh) * 60 / 5) * 5 || 1), custo: custoKm > 0 ? r2(km * custoKm) : null };
}

/** Perto desta hora do dia (uma hora antes ou depois, dando a volta na meia-noite)? */
const naHora = (t, h) => { const d = Math.abs(new Date(Number(t)).getHours() - h); return Math.min(d, 24 - d) <= 1; };

/**
 * Como o lugar costuma ser para a pessoa neste horário. nota(oferta) → "otima" | "mediana" | "ruim".
 * @returns {{sabe:boolean, n:number, boas:number, tom:"bom"|"medio"|"fraco"|"", frase:string}}
 */
export function comoCostumaSer(lugar, ofertas = [], h = 0, nota = () => null) {
  const l = ofertas.filter((o) => Number.isFinite(o.lat) && Number.isFinite(o.lng) && distM(o, lugar) <= (lugar.r || PERTO_M) && naHora(o.t, h));
  const n = l.length, boas = l.filter((o) => nota(o) === "otima").length;
  if (n < MINIMO) return { sabe: false, n, boas, tom: "", frase: n ? `Só ${n} ${n === 1 ? "oferta sua" : "ofertas suas"} lá neste horário: ainda não dá para saber.` : "Você ainda não recebeu ofertas lá neste horário." };
  const p = boas / n, tom = p >= 0.5 ? "bom" : p >= 0.25 ? "medio" : "fraco";
  return { sabe: true, n, boas, tom, frase: `Neste horário, ${boas} de ${n} ofertas suas lá foram boas.` };
}

/** "Valeu a pena?": guarda o voto {t, s: 1|0} do lugar (os 20 últimos de cada). Não muda o que recebeu. */
export function votou(votos, id, s, t) { return { ...(votos || {}), [id]: [...((votos || {})[id] || []), { t, s: s ? 1 : 0 }].slice(-20) }; }
/** "Para você, valeu 2 de 3 vezes." ou "" sem votos. */
export function fraseDosVotos(votos, id) {
  const l = (votos || {})[id] || [], sim = l.filter((v) => v.s === 1).length;
  return !l.length ? "" : l.length === 1 ? (sim ? "Na sua última ida, valeu." : "Na sua última ida, não valeu.") : `Para você, valeu ${sim} de ${l.length} vezes.`;
}

/** Os lugares na ordem de mostrar: com posição, do mais perto para o mais longe; sem posição, a ordem que veio. */
export function emOrdem(lugares, de) { return de ? [...lugares].sort((a, b) => distM(de, a) - distM(de, b)) : [...lugares]; }
/** A pessoa está fora da região dos lugares que o app conhece? */
export function foraDaRegiao(lugares, de) { return Boolean(de) && lugares.every((l) => distM(de, l) / 1000 > LONGE_KM); }
export const linkWaze = (l) => `https://waze.com/ul?ll=${l.lat},${l.lng}&navigate=yes`;

/**
 * O que ajuda em cada ponto. `parar`: regra conferida em 12/2026 (Uber, aeroportos e imprensa; fontes no PAINEL.md), sempre com "confira no app".
 * `perto`: lugares com movimento na região, para quando o ponto está fraco (posição aproximada, só para a distância; o Waze busca pelo nome).
 */
export const DICAS = {
  guarulhos: { sala: "Guarulhos", parar: "Só vá ao bolsão se o app da corrida mostrar “na fila”. Com “fila cheia”, não espere em volta: pode dar multa.",
    perto: [{ nome: "Centro de Guarulhos", lat: -23.4628, lng: -46.5333 }, { nome: "Parque Shopping Maia", lat: -23.4470, lng: -46.5330 }, { nome: "Internacional Shopping Guarulhos", lat: -23.4870, lng: -46.5490 }] },
  congonhas: { sala: "Congonhas", parar: "O bolsão fica perto da entrada do aeroporto e só entra quem está na fila do app da corrida.",
    perto: [{ nome: "Shopping Ibirapuera", lat: -23.6103, lng: -46.6668 }, { nome: "Avenida Berrini", lat: -23.6090, lng: -46.6950 }] },
  tiete: { sala: "Terminal Tietê", parar: "O embarque por app é no Edifício Garagem, piso G2. Lá não é lugar de esperar: entre só com a corrida aceita.",
    perto: [{ nome: "Shopping Center Norte", lat: -23.5155, lng: -46.6180 }, { nome: "Metrô Santana", lat: -23.5025, lng: -46.6250 }] },
  barrafunda: { sala: "Terminal Barra Funda", parar: "", perto: [{ nome: "Bourbon Shopping São Paulo", lat: -23.5260, lng: -46.6810 }, { nome: "Shopping West Plaza", lat: -23.5270, lng: -46.6750 }] },
  pinheiros: { sala: "Terminal Pinheiros", parar: "", perto: [{ nome: "Largo da Batata", lat: -23.5670, lng: -46.6935 }, { nome: "Shopping Eldorado", lat: -23.5727, lng: -46.6960 }] },
  cajamar: { sala: "Cajamar (polo 24h)", parar: "", perto: [] },
};
export const linkWazeNome = (nome) => `https://waze.com/ul?q=${encodeURIComponent(`${nome}, SP`)}&navigate=yes`;
/** Onde esperar sem atrapalhar: postos 24 horas em volta do lugar (luz, gente e vaga). O app não garante rua segura; o mapa mostra o que está aberto. */
export const linkEsperar = (l) => `https://www.google.com/maps/search/${encodeURIComponent("posto de gasolina 24 horas")}/@${l.lat},${l.lng},15z`;
/** O ponto que corresponde a uma sala da Comunidade, ou "". */
export const pontoDaSala = (nome) => Object.keys(DICAS).find((k) => DICAS[k].sala === nome) || "";

/** O bairro, a até 12 km do ponto, onde a pessoa mais recebeu oferta boa neste horário (3 ou mais): {nome, boas} ou null. o.bairro = bairro do embarque. */
export function bairroBomPorPerto(lugar, ofertas = [], h = 0, nota = () => null) {
  const c = {};
  ofertas.forEach((o) => { if (!o.bairro || !Number.isFinite(o.lat) || !Number.isFinite(o.lng) || !naHora(o.t, h) || nota(o) !== "otima") return; const d = distM(o, lugar); if (d > PERTO_M && d <= 12000) c[o.bairro] = (c[o.bairro] || 0) + 1; });
  const [nome, boas] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] || [];
  return boas >= 3 ? { nome, boas } : null;
}

/** As cidades onde costuma haver movimento, por grupo. A posição é a do centro (ou da orla); r = até onde uma oferta conta para a cidade. */
const cid = (g, id, nome, lat, lng, sub = "") => ({ id, nome, lat, lng, g, sub, cidade: true, r: 8000 });
export const CIDADES = [
  cid("grande", "alphaville", "Barueri e Alphaville", -23.4990, -46.8480, "Escritórios e condomínios"), cid("grande", "osasco", "Osasco", -23.5329, -46.7917), cid("grande", "jandira", "Jandira", -23.5278, -46.9028),
  cid("grande", "santoandre", "Santo André", -23.6639, -46.5383), cid("grande", "saobernardo", "São Bernardo", -23.6914, -46.5646), cid("grande", "mogi", "Mogi das Cruzes", -23.5229, -46.1880),
  cid("interior", "jundiai", "Jundiaí", -23.1857, -46.8978), cid("interior", "vinhedo", "Vinhedo e parques", -23.0970, -47.0090, "Hopi Hari e Wet'n Wild"), cid("interior", "campinas", "Campinas", -22.9056, -47.0608), cid("interior", "viracopos", "Aeroporto de Viracopos", -23.0074, -47.1345),
  cid("interior", "atibaia", "Atibaia", -23.1171, -46.5563, "Sítios, chácaras e eventos"), cid("interior", "saoroque", "São Roque", -23.5290, -47.1353, "Vinícolas, sítios e chácaras"), cid("interior", "ibiuna", "Ibiúna", -23.6564, -47.2225, "Sítios e chácaras"), cid("interior", "itu", "Itu", -23.2642, -47.2992, "Sítios, chácaras e eventos"),
  cid("interior", "sorocaba", "Sorocaba", -23.5015, -47.4526), cid("interior", "sjc", "São José dos Campos", -23.1896, -45.8841),
  cid("praia", "santos", "Santos", -23.9670, -46.3330), cid("praia", "saovicente", "São Vicente", -23.9631, -46.3919), cid("praia", "guaruja", "Guarujá", -23.9930, -46.2560), cid("praia", "praiagrande", "Praia Grande", -24.0058, -46.4028),
  cid("praia", "itanhaem", "Itanhaém", -24.1830, -46.7890), cid("praia", "bertioga", "Bertioga", -23.8540, -46.1390), cid("praia", "caragua", "Caraguatatuba", -23.6203, -45.4131), cid("praia", "ubatuba", "Ubatuba", -23.4339, -45.0711),
];
export const GRUPOS = [["perto", "Capital"], ["grande", "Grande SP"], ["interior", "Interior"], ["praia", "Praia"]];

/** O recado da época para o grupo, ou "". iso = "AAAA-MM-DD". Diz o que costuma acontecer, nunca que vai ter corrida. */
export function recadoDaEpoca(grupo, iso) {
  const [, m, d] = String(iso).split("-").map(Number), sem = new Date(`${iso}T12:00:00`).getDay(), ferias = (m === 12 && d >= 20) || m === 1, fds = sem === 0 || sem >= 5;
  if (grupo === "praia") return ferias ? "Fim de ano e janeiro: a praia costuma encher." : fds ? "Fim de semana: a praia costuma ter mais gente." : "";
  if (grupo === "interior") return ferias || fds ? `${ferias ? "Férias" : "Fim de semana"}: sítios, chácaras e festas costumam ter mais gente.` : "";
  return "";
}

/**
 * A conta de ir longe: quanto custa ir e voltar sem corrida e a partir de quanto uma corrida para lá compensa, já com a volta vazia.
 * minimo = o mínimo por km da pessoa. Sem custo ou sem posição: null.
 */
export function contaDeIr(i, custoKm = 0, minimo = 0) {
  if (!i || !(custoKm > 0)) return null;
  return { vazio: r2(i.km * 2 * custoKm), corrida: minimo > 0 ? Math.ceil(i.km * minimo + i.km * custoKm) : null };
}

/** 50 vira "50 min"; 220 vira "3 h 40". */
export const tempoDeIda = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`);

/**
 * Os eventos que a equipe pesquisa e publica em dados/eventos.json (a pessoa não cola nada). Só passa o que está completo e correto;
 * aparece de 4 dias antes até acabar. agora = "AAAA-MM-DDTHH:MM" no horário do aparelho.
 */
export function eventosProntos(dados, agora) {
  const antes = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 4); return d.toISOString().slice(0, 10); };
  const bom = (e) => e && [e.id, e.nome, e.quando].every((x) => typeof x === "string" && x && x.length <= 120) && GRUPOS.some(([k]) => k === e.g) && Number.isFinite(e.lat) && Number.isFinite(e.lng)
    && /^\d{4}-\d\d-\d\d$/.test(e.de) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.ate) && /^https:\/\//.test(e.fonte || "") && (!e.pico || /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e.pico));
  return (Array.isArray(dados?.eventos) ? dados.eventos : []).filter((e) => bom(e) && agora <= e.ate && agora.slice(0, 10) >= antes(e.de))
    .sort((a, b) => a.de.localeCompare(b.de)).slice(0, 40).map((e) => ({ ...e, dica: String(e.dica || "").slice(0, 200), evento: true, pronto: true }));
}

/** O que costuma acontecer em cada hora na capital: [ponto, motivo]. É costume, não garantia; a tela diz "uma ideia". dia: 0 = domingo. */
export function costumeDaHora(dia, h) {
  const noite = h >= 21 || h < 4, vespera = h < 4 ? (dia + 6) % 7 : dia;   // 2h de sábado ainda é a noite de sexta
  if (noite) return vespera >= 4 ? ["pinheiros", "Noite de bares: a volta para casa costuma puxar corrida."] : ["tiete", "Ônibus chegando à noite, com menos transporte para seguir."];
  if (h < 7) return ["tiete", "Muitos ônibus de viagem chegam de madrugada e cedo."];
  if (h < 10) return ["congonhas", "Começo da manhã costuma ter muito voo."];
  if (h >= 17) return dia >= 1 && dia <= 5 ? ["pinheiros", "Saída do trabalho na região da Faria Lima."] : ["congonhas", "Fim de semana à tarde e à noite: gente voltando de viagem."];
  return ["barrafunda", "Durante o dia, o terminal junta ônibus, trem e metrô."];
}

/**
 * "Para onde eu vou agora?": uma ideia só, com o motivo. Ordem: evento no auge (de 1 h antes a 2 h depois do `pico`), lugar que costuma ser bom PARA A PESSOA
 * neste horário, costume da hora na capital. Com a posição, evento só até 40 km e lugar só até 30 km. Longe de tudo: null.
 * @returns {{id:string, nome:string, g:string, porque:string}|null}
 */
export function ideiaParaAgora({ de = null, data, ofertas = [], nota = () => null, eventos = [], pontos = [] }) {
  const km = (l) => (de ? (distM(de, l) / 1000) * VOLTAS : 0), h = data.getHours(), g = (l) => l.g || (l.id === "cajamar" ? "grande" : "perto");
  const ev = eventos.filter((e) => { const m = (data - new Date(e.pico || NaN)) / 60000; return m >= -60 && m <= 120 && km(e) <= 40; }).sort((a, b) => km(a) - km(b))[0];
  if (ev) return { id: ev.id, nome: ev.nome, g: ev.g, l: ev, porque: `${ev.quando}. O público está saindo ou vai sair em breve.` };
  const meus = [...pontos, ...CIDADES].map((l) => ({ l, c: comoCostumaSer(l, ofertas, h, nota) })).filter((x) => x.c.tom === "bom" && km(x.l) <= 30).sort((a, b) => b.c.boas / b.c.n - a.c.boas / a.c.n || km(a.l) - km(b.l))[0];
  if (meus) return { id: meus.l.id, nome: meus.l.nome, g: g(meus.l), l: meus.l, porque: meus.c.frase };
  const [id, porque] = costumeDaHora(data.getDay(), h), p = pontos.find((x) => x.id === id);
  return p && km(p) <= 30 ? { id, nome: p.nome, g: g(p), l: p, porque } : null;
}
