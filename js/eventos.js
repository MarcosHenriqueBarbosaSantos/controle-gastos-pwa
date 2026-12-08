/**
 * Eventos de demanda (shows, jogos, feiras) colados ou encaminhados pelo motorista, por exemplo de um canal de WhatsApp.
 * O app lê nome, local, data e horários e guarda só para a pessoa. Também os pontos de demanda da cidade (terminais e aeroportos).
 * Contas puras, testadas em tests/eventos.test.mjs.
 */

/** Pontos de demanda de São Paulo (posição aproximada, só para "perto de"). */
export const PONTOS_DE_DEMANDA = [
  { id: "tiete", nome: "Terminal Tietê", lat: -23.5163, lng: -46.6252 },
  { id: "barrafunda", nome: "Terminal Barra Funda", lat: -23.5255, lng: -46.6670 },
  { id: "pinheiros", nome: "Terminal Pinheiros", lat: -23.5672, lng: -46.7019 },
  { id: "congonhas", nome: "Aeroporto de Congonhas", lat: -23.6267, lng: -46.6554 },
  { id: "guarulhos", nome: "Aeroporto de Guarulhos", lat: -23.4356, lng: -46.4731 },
  { id: "cajamar", nome: "Cajamar (polo 24h)", lat: -23.3556, lng: -46.8769 },
];

const LOCAIS = ["Allianz Parque", "Allianz", "Itaquerão", "Neo Química", "Neo Química Arena", "Arena Corinthians", "Morumbis", "Morumbi", "Pacaembu", "Anhembi", "Distrito Anhembi", "Expo Center Norte", "São Paulo Expo", "Transamerica Expo", "Ibirapuera", "Interlagos", "Vibra São Paulo", "Espaço Unimed", "Tokio Marine Hall", "Teatro Renault", "Audio", "Suhai Music Hall", "Canindé", "Jockey Club", "Memorial da América Latina", "Sambódromo"];
const PALAVRAS = /\b(show|jogo|partida|evento|festival|feira|abertura dos port[õo]es|port[õo]es|t[ée]rmino|termina|encerramento|in[íi]cio|apresenta[çc][ãa]o|turn[êe]|balada|festa|missa|culto|formatura)\b/i;
const HORA = /\b([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?\s*(?:h(?:rs?)?)?\b/gi;
const FIM = /(t[ée]rmino|termina|fim|sa[íi]da|encerra(?:mento)?|at[ée])\D{0,25}?([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?/i;
const INI = /(in[íi]cio|come[çc]a|abertura|port[õo]es|a partir d[ae]s?)\D{0,25}?([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?/i;
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const semEmoji = (t) => String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
const hh = (h, m) => `${String(Number(h)).padStart(2, "0")}:${String(Number(m || 0)).padStart(2, "0")}`;
const somaDia = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/** Parece uma lista de eventos? (horário + palavra de evento, local conhecido ou 📍) */
export function pareceEventos(texto) {
  const t = String(texto || "");
  if (!/\d\s*(h|:)/i.test(t)) return false;
  return PALAVRAS.test(t) || t.includes("📍") || LOCAIS.some((l) => t.toLowerCase().includes(l.toLowerCase()));
}

/** A data de um trecho: "05/12", "hoje", "amanhã" ou o dia da semana (o próximo); sem nada, hoje. */
function dataDe(texto, hoje) {
  const t = texto.toLowerCase(), m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (m) {
    const ano = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number(hoje.slice(0, 4));
    let iso = `${ano}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
    if (!m[3] && iso < somaDia(hoje, -60)) iso = `${ano + 1}${iso.slice(4)}`;   // "05/01" em dezembro é do ano que vem
    return iso;
  }
  if (/(?<![a-z])amanh[ãa](?![a-z])/.test(t)) return somaDia(hoje, 1);
  const d = DIAS.findIndex((x) => t.includes(x));
  if (d >= 0 && !/\bhoje\b/.test(t)) { const hj = new Date(`${hoje}T12:00:00`).getDay(); return somaDia(hoje, (d - hj + 7) % 7); }
  return hoje;
}

/** Um evento de um trecho de texto (um bloco do canal, ou uma linha com tudo). null se não tem horário. */
const temData = (t) => /\b\d{1,2}\/\d{1,2}\b|\bhoje\b|(?<![a-z])amanh[ãa](?![a-z])|domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado/i.test(t);
function eventoDe(bloco, hoje, dataPadrao = null) {
  const brutas = bloco.split("\n").map((l) => l.trim()).filter(Boolean), linhas = brutas.map(semEmoji).filter(Boolean), tudo = linhas.join(" \n ");
  const horas = [...tudo.matchAll(HORA)].filter((m) => !/^\d{1,2}\/\d/.test(tudo.slice(m.index, m.index + 5)));
  if (!horas.length) return null;
  const fimM = tudo.match(FIM), iniM = tudo.match(INI);
  const ini = iniM ? hh(iniM[2], iniM[3]) : hh(horas[0][1], horas[0][2]);
  let fim = fimM ? hh(fimM[2], fimM[3]) : horas.length >= 2 ? hh(horas.at(-1)[1], horas.at(-1)[2]) : null;
  if (fim === ini) fim = null;
  const local = (brutas.find((l) => /📍/.test(l)) && semEmoji(brutas.find((l) => /📍/.test(l)))) || LOCAIS.find((l) => tudo.toLowerCase().includes(l.toLowerCase())) || (linhas.find((l) => /\b(av\.?|avenida|rua|r\.|estrada|rod\.|pra[çc]a)\s/i.test(l)) || "");
  const limpa = (l) => l.replace(HORA, "").replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, "").replace(/,?\s*(sa[íi]da|t[ée]rmino|fim)\s+previst[oa]\s*$/i, "").replace(/(?<![\p{L}])(hoje|amanh[ãa]|in[íi]cio|t[ée]rmino|previst[oa]|abertura dos port[õo]es|port[õo]es|às|as|das|até|ate|e)(?![\p{L}])/giu, " ").replace(/[\s,|•·–—-]+$/g, "").replace(/^[\s|•·–—-]+/g, "").replace(/\s{2,}/g, " ").trim();
  const nome = linhas.map(limpa).find((l) => l.length >= 3 && !/^(local|endere[çc]o|data|hor[áa]rio)/i.test(l) && !DIAS.some((d) => l.toLowerCase() === d)) || "Evento";
  const data = dataPadrao && !temData(tudo) ? dataPadrao : dataDe(tudo, hoje), fimDia = fim && fim < ini ? somaDia(data, 1) : data;
  return { nome: nome.slice(0, 80), local: String(local).replace(/^local:?\s*/i, "").slice(0, 120), data, ini, fim, fimDia };
}

/**
 * Os eventos de um texto colado ou encaminhado. Blocos separados por linha em branco; um bloco só com várias
 * linhas, cada uma com horário, vira um evento por linha.
 * @returns {{nome:string, local:string, data:string, ini:string, fim:string|null, fimDia:string}[]}
 */
export function eventosDoTexto(texto, hoje) {
  const blocos = String(texto || "").replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const partes = blocos.length === 1 && blocos[0].split("\n").filter((l) => /\d\s*(h|:)\s*\d?/i.test(l)).length >= 2 && blocos[0].split("\n").every((l) => !/📍/.test(l))
    ? blocos[0].split("\n").filter((l) => /\d\s*(h|:)/i.test(l))
    : blocos;
  if (partes !== blocos) {   // "Eventos de amanhã:" no topo vale para as linhas
    const dataDoBloco = dataDe(blocos[0].split("\n").filter((l) => !/\d\s*(h|:)/i.test(l)).join(" "), hoje);
    return partes.map((b) => eventoDe(b, hoje, dataDoBloco)).filter(Boolean).slice(0, 30);
  }
  const out = []; let cabecalho = null;
  for (const b of blocos) {   // um bloco só com a data ("AGENDA SP - SEXTA 05/12") vale para os blocos seguintes
    if (!/\d\s*(h|:)\s*\d?/i.test(b.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, "")) && temData(b)) { cabecalho = dataDe(b, hoje); continue; }
    const e = eventoDe(b, hoje, cabecalho); if (e) out.push(e);
  }
  return out.slice(0, 30);
}

/**
 * Onde ficam os locais de evento conhecidos de São Paulo (posição aproximada, só para pôr no mapa e dizer "a tantos km").
 * Sem chamar serviço de endereço: o evento só vai para o mapa quando o local (ou o nome) cita um destes.
 */
export const LUGARES_DE_EVENTO = [
  [["allianz parque", "allianz"], -23.5275, -46.6783],
  [["neo química arena", "neo química", "neo quimica", "itaquerão", "itaquerao", "arena corinthians"], -23.5453, -46.4742],
  [["morumbis", "morumbi"], -23.6000, -46.7203],
  [["pacaembu"], -23.5477, -46.6650],
  [["distrito anhembi", "anhembi", "sambódromo", "sambodromo"], -23.5153, -46.6366],
  [["expo center norte"], -23.5140, -46.6155],
  [["são paulo expo", "sao paulo expo"], -23.6447, -46.6261],
  [["transamerica expo"], -23.6370, -46.7189],
  [["ibirapuera"], -23.5874, -46.6576],
  [["interlagos"], -23.7036, -46.6997],
  [["espaço unimed", "espaco unimed"], -23.5263, -46.6697],
  [["audio"], -23.5258, -46.6730],
  [["canindé", "caninde"], -23.5185, -46.6221],
  [["jockey club"], -23.5841, -46.7069],
  [["memorial da américa latina", "memorial da america latina"], -23.5266, -46.6649],
  [["teatro renault"], -23.5555, -46.6440],
  ...PONTOS_DE_DEMANDA.map((p) => [[p.nome.toLowerCase()], p.lat, p.lng]),
];
/** A posição de um evento pelo local (ou pelo nome): {lat, lng} ou null. "Audio" só vale como palavra inteira. */
export function ondeFica(evento) {
  const t = `${evento?.local || ""} ${evento?.nome || ""}`.toLowerCase();
  const tem = (n) => new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(t);
  for (const [nomes, lat, lng] of LUGARES_DE_EVENTO) if (nomes.some(tem)) return { lat, lng };
  return null;
}
const distKm = (a, b) => {
  const rad = Math.PI / 180, dLa = (b.lat - a.lat) * rad, dLo = (b.lng - a.lng) * rad;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
};
/**
 * Os eventos de hoje que ainda valem e têm local conhecido, para o mapa: com a posição e, com `de` ({lat, lng}),
 * a distância em km (uma casa), do mais perto para o mais longe; sem `de`, por horário.
 * @returns {{nome:string, local:string, ini:string, fim:string|null, fimDia:string, data:string, lat:number, lng:number, km:number|null}[]}
 */
export function eventosNoMapa(eventos = [], hoje, agoraHHMM = "00:00", de = null) {
  return eventosQueValem(eventos, hoje, agoraHHMM).filter((e) => e.data <= hoje)
    .map((e) => { const p = ondeFica(e); return p ? { ...e, ...p, km: de ? Math.round(distKm(de, p) * 10) / 10 : null } : null; })
    .filter(Boolean)
    .sort((a, b) => (a.km !== null && b.km !== null ? a.km - b.km : 0));
}

/** Os eventos que ainda valem (terminam hoje ou depois), em ordem de horário. */
export function eventosQueValem(eventos = [], hoje, agoraHHMM = "00:00") {
  return eventos.filter((e) => (e.fimDia || e.data) > hoje || ((e.fimDia || e.data) === hoje && (e.fim || e.ini || "23:59") >= agoraHHMM) || e.data > hoje)
    .sort((a, b) => (a.data + (a.ini || "")).localeCompare(b.data + (b.ini || "")));
}
