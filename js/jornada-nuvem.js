// Jornada compartilhada entre celular e tablet (v369). Lógica pura, sem tela: o app só liga isto aos botões.
//
// A ideia: a jornada que está rodando vive na conta (tabela jornada_eventos, supabase/jornada-nuvem.sql). Cada coisa que a pessoa
// faz vira um EVENTO com horário exato (na hora do servidor), e o estado (cronômetro, pausas, ganho anotado) é a soma dos eventos.
//  - Dois aparelhos com relógios diferentes mostram o mesmo cronômetro: o horário gravado é o do servidor, e cada aparelho
//    guarda o desvio do próprio relógio para trocar de um para o outro (paraServidor / paraLocal).
//  - Os eventos são ordenados por (horário, código) e somados do zero toda vez. A ordem em que chegam não importa, e o mesmo
//    evento recebido duas vezes conta uma vez só: o código dele é único.
//  - Duas pausas seguidas, dois "continuar" seguidos ou dois encerramentos viram um só (o segundo não tem efeito).
//  - O banco aceita um único encerramento por jornada (e por reabertura). Quem perde a corrida recebe "ja_encerrada".
//  - Sem internet o evento fica numa fila no aparelho e é enviado quando a conexão volta.
// O app antigo guarda a jornada em S.prefs.motorista.ativo: aqui há as duas pontes (paraAtivoLocal e eventosDaMudanca).
import { semRede } from "./store.js";

export const TIPOS = ["iniciar", "pausar", "retomar", "campos", "encerrar", "descartar", "reabrir"];
/** Os campos da jornada que mudam enquanto ela roda (ganho anotado, km, painel, categoria). */
export const CAMPOS_ATIVO = ["parcial", "parcialApps", "parcialEm", "parcialBolha", "kmAgora", "kmAgoraEm", "odoIni", "categoria"];
/** Os campos que guardam um horário (precisam trocar de relógio entre o aparelho e o servidor). */
const CAMPOS_HORA = ["parcialEm", "kmAgoraEm"];
export const MAX_EVENTOS = 600;

const pos = (v) => (Number(v) > 0 && Number.isFinite(Number(v)) ? Number(v) : null);
const r2 = (v) => Math.round(Number(v) * 100) / 100;

/** Confere e limpa o valor de um campo da jornada. Devolve o valor limpo (ou null para "sem valor"). */
export function limpaCampo(k, v) {
  switch (k) {
    case "parcial": return Math.max(0, Math.min(1e7, Number(v) > 0 ? r2(v) : 0));
    case "parcialApps": {
      const o = {};
      if (v && typeof v === "object") for (const [a, x] of Object.entries(v).slice(0, 12)) if (/^[\w-]{1,24}$/.test(a) && Number(x) > 0 && Number(x) < 1e7) o[a] = r2(x);
      return o;
    }
    case "parcialEm": case "kmAgoraEm": return pos(v);
    case "parcialBolha": return v === true;
    case "kmAgora": return pos(v) && Number(v) <= 3000 ? Number(v) : null;
    case "odoIni": return pos(v);
    case "categoria": return String(v || "").slice(0, 40);
    default: return null;
  }
}
const padrao = (k) => limpaCampo(k, k === "parcialApps" ? {} : null);

/** Um evento válido e limpo, ou null. Formato: { id, jornada, tipo, em, ciclo, dados }. */
export function limpaEvento(e) {
  if (!e || typeof e !== "object") return null;
  const id = String(e.id || ""), jornada = String(e.jornada || ""), em = Number(e.em), ciclo = Number(e.ciclo ?? 0);
  if (id.length < 8 || id.length > 64 || jornada.length < 8 || jornada.length > 64 || !TIPOS.includes(e.tipo) || !(em > 0) || !Number.isFinite(em)) return null;
  if (!Number.isInteger(ciclo) || ciclo < 0 || ciclo > 50) return null;
  return { id, jornada, tipo: e.tipo, em: Math.round(em), ciclo, dados: e.dados && typeof e.dados === "object" ? e.dados : {} };
}

const ordem = (a, b) => a.em - b.em || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Soma das pausas, contando só o que cabe entre o começo e o fim. `fim` null = pausa aberta vai até `ate`. */
function somaPausas(pausas, ini, ate) {
  let t = 0;
  for (const p of pausas) { const a = Math.max(p.ini, ini), b = Math.min(p.fim ?? ate, ate); if (b > a) t += b - a; }
  return Math.round(t);
}

function dobraJornada(id, lista) {
  const e0 = lista.find((e) => e.tipo === "iniciar");
  const ini = pos(e0?.dados?.ini);
  if (!e0 || !ini) return null;
  const b = e0.dados.base && typeof e0.dados.base === "object" ? e0.dados.base : {}, campos = {};
  for (const k of CAMPOS_ATIVO) campos[k] = k in b ? limpaCampo(k, b[k]) : padrao(k);
  const j = { id, ini, aberta: true, motivo: null, fim: null, ciclo: 0, pausas: [], campos, antes: Array.isArray(b.antes) ? b.antes.filter((x) => typeof x === "string").slice(0, 3000) : [], disp: String(e0.dados.disp || "").slice(0, 24), rotulo: String(e0.dados.rotulo || "").slice(0, 12), ultimoEm: e0.em, ultimoDisp: String(e0.dados.disp || "").slice(0, 24) };
  const pausaAntes = Number(e0.dados.pausado) > 0 ? Math.min(Number(e0.dados.pausado), 7 * 86400000) : 0;   // jornada que já estava pausada antes de ir para a nuvem
  if (pausaAntes) j.pausas.push({ ini, fim: ini + pausaAntes });
  const aberta = () => { const p = j.pausas.at(-1); return p && p.fim === null ? p : null; };
  for (const e of lista) {
    if (e.tipo === "iniciar") continue;
    const em = Math.max(e.em, j.ini);
    j.ultimoEm = Math.max(j.ultimoEm, em); j.ultimoDisp = String(e.dados?.disp || j.ultimoDisp);
    if (e.tipo === "pausar") { if (j.aberta && !aberta()) j.pausas.push({ ini: em, fim: null }); }
    else if (e.tipo === "retomar") { const p = aberta(); if (j.aberta && p) p.fim = Math.max(em, p.ini); }
    else if (e.tipo === "campos") { if (j.aberta && e.dados?.campos) for (const k of CAMPOS_ATIVO) if (k in e.dados.campos) j.campos[k] = limpaCampo(k, e.dados.campos[k]); }
    else if (e.tipo === "encerrar") {
      if (j.aberta) { j.aberta = false; j.motivo = "encerrar"; const f = pos(e.dados?.fim) ?? em; j.fim = Math.round(Math.max(j.ini, Math.min(f, em + 60000))); }
    } else if (e.tipo === "descartar") { if (j.aberta) { j.aberta = false; j.motivo = "descartar"; j.fim = em; } }
    else if (e.tipo === "reabrir") { if (!j.aberta && j.motivo) { j.aberta = true; j.motivo = null; j.fim = null; j.ciclo += 1; } }
  }
  const p = aberta(), fechadas = j.pausas.filter((x) => x.fim !== null);
  j.pausaIni = j.aberta && p ? p.ini : null;
  j.pausado = j.aberta ? somaPausas(fechadas, j.ini, Infinity) : somaPausas(j.pausas, j.ini, j.fim);   // encerrada: tudo o que cabe até o fim (a pausa aberta conta até lá)
  return j;
}

/**
 * O estado da jornada a partir de todos os eventos.
 * @returns {{ativa: object|null, conflitos: string[], jornadas: Object<string, {aberta:boolean, motivo:string|null, ciclo:number, fim:number|null, pausado:number}>}}
 *  `ativa` está no horário do SERVIDOR (use paraAtivoLocal). `conflitos` são jornadas abertas que perderam para a mais antiga (uma jornada ativa por conta).
 */
export function estadoDaJornada(eventos) {
  const vistos = new Set(), porJ = new Map();
  for (const bruto of eventos || []) {
    const e = limpaEvento(bruto); if (!e || vistos.has(e.id)) continue;
    vistos.add(e.id);
    if (!porJ.has(e.jornada)) porJ.set(e.jornada, []);
    porJ.get(e.jornada).push(e);
  }
  const lista = [], jornadas = {};
  for (const [id, evs] of porJ) {
    const j = dobraJornada(id, evs.sort(ordem)); if (!j) continue;
    lista.push(j);
    jornadas[id] = { aberta: j.aberta, motivo: j.motivo, ciclo: j.ciclo, fim: j.fim, pausado: j.pausado, ini: j.ini };
  }
  const abertas = lista.filter((j) => j.aberta).sort((a, b) => a.ini - b.ini || (a.id < b.id ? -1 : 1));
  const w = abertas[0] || null;
  const ativa = w ? { id: w.id, ini: w.ini, ciclo: w.ciclo, pausado: w.pausado, pausaIni: w.pausaIni, ...w.campos, antes: w.antes, disp: w.disp, rotulo: w.rotulo, ultimoDisp: w.ultimoDisp, ultimoEm: w.ultimoEm } : null;
  return { ativa, conflitos: abertas.slice(1).map((j) => j.id), jornadas };
}

/* ---------- relógio: cada aparelho tem o seu desvio em relação ao servidor ---------- */
/** Horário do aparelho -> horário do servidor. `desvio` = (relógio do aparelho) − (relógio do servidor). */
export const paraServidor = (ms, desvio = 0) => Math.round(Number(ms) - (Number(desvio) || 0));
export const paraLocal = (ms, desvio = 0) => Math.round(Number(ms) + (Number(desvio) || 0));
/** O desvio medido numa chamada: o servidor respondeu `agoraServidor` entre `t0` e `t1` (horas do aparelho); assume o meio do caminho. */
export const medeDesvio = (t0, t1, agoraServidor) => Math.round((Number(t0) + Number(t1)) / 2 - Number(agoraServidor));
/**
 * Guarda o desvio novo só quando ele vale a pena: o primeiro, ou um que difere do atual além do erro possível da medição
 * (meio tempo de ida e volta). Assim o cronômetro não balança a cada consulta.
 * @returns {{valor:number, rtt:number, em:number}}
 */
export function escolheDesvio(atual, t0, t1, agoraServidor) {
  const rtt = t1 - t0;
  if (!(agoraServidor > 0) || !(rtt >= 0) || rtt > 8000) return atual;
  const novo = medeDesvio(t0, t1, agoraServidor);
  if (!atual || !Number.isFinite(atual.valor)) return { valor: novo, rtt, em: t1 };
  if (Math.abs(novo - atual.valor) > 1000 + rtt / 2) return { valor: novo, rtt, em: t1 };
  return atual;
}

/* ---------- ponte com o app: a jornada no formato de S.prefs.motorista.ativo ---------- */
/** A jornada do estado, nos horários do aparelho, no formato que o resto do app usa. */
export function paraAtivoLocal(a, desvio = 0) {
  if (!a) return null;
  const h = (v) => (v > 0 ? paraLocal(v, desvio) : null);
  return { id: a.id, ini: paraLocal(a.ini, desvio), parcial: a.parcial, antes: [...a.antes], pausado: a.pausado, pausaIni: h(a.pausaIni), categoria: a.categoria, odoIni: a.odoIni, parcialEm: h(a.parcialEm), parcialApps: { ...a.parcialApps }, parcialBolha: a.parcialBolha, kmAgora: a.kmAgora, kmAgoraEm: h(a.kmAgoraEm) };
}
const CHAVES_IGUAIS = ["id", "ini", "pausado", "pausaIni", "parcial", "categoria", "odoIni", "parcialEm", "parcialBolha", "kmAgora", "kmAgoraEm"];
/** As duas jornadas locais são iguais para o que importa? */
export function mesmaJornada(a, b) {
  if (!a || !b) return !a && !b;
  const n = (x, k) => (k === "parcialBolha" ? x[k] === true : k === "parcial" ? Number(x[k]) || 0 : k === "categoria" ? String(x[k] || "") : x[k] ?? null);
  if (CHAVES_IGUAIS.some((k) => n(a, k) !== n(b, k))) return false;
  const ap = (x) => JSON.stringify(Object.entries(x?.parcialApps || {}).sort(([p], [q]) => (p < q ? -1 : 1)));
  return ap(a) === ap(b);
}

/**
 * Do que mudou na jornada local (antes -> depois) aos eventos que precisam ir para a nuvem. Não grava nada.
 * Pode dar um `id` à jornada nova (`depois.id`). Cada evento sai no horário do servidor.
 * @param {object|null} antes  a jornada local antes (S.prefs.motorista.ativo)
 * @param {object|null} depois a jornada local depois
 * @param {{desvio?:number, agora:number, uuid:()=>string, estado:object, turnos?:object[], disp?:string, rotulo?:string, jaTemFim?:(jornada:string, ciclo:number)=>boolean}} ctx
 */
export function eventosDaMudanca(antes, depois, ctx) {
  const { desvio = 0, agora, uuid, estado, turnos = [], disp = "", rotulo = "", jaTemFim = () => false } = ctx;
  const a = antes?.ini ? antes : null, d = depois?.ini ? depois : null, out = [];
  const srv = (ms) => paraServidor(ms, desvio);
  const ev = (tipo, jornada, em, dados = {}, ciclo = 0) => out.push({ id: uuid(), jornada, tipo, em: srv(em), ciclo, dados: { ...dados, disp } });
  const campos = (x) => { const o = {}; for (const k of CAMPOS_ATIVO) o[k] = x?.[k] ?? (k === "parcialApps" ? {} : k === "parcialBolha" ? false : k === "parcial" ? 0 : k === "categoria" ? "" : null); return o; };
  const horaDosCampos = (o) => { const r = { ...o }; for (const k of CAMPOS_HORA) if (r[k] > 0) r[k] = srv(r[k]); return r; };
  if (!a && !d) return out;
  if (a && d && a.id && a.id === d.id) {
    const info = estado?.jornadas?.[a.id];
    if (info && !info.aberta) return out;   // já terminou na nuvem: o que mudar aqui não vale
    const pa = a.pausaIni > 0 ? a.pausaIni : null, pd = d.pausaIni > 0 ? d.pausaIni : null;
    if (!pa && pd) ev("pausar", a.id, pd);
    else if (pa && !pd) ev("retomar", a.id, Math.min(agora, pa + Math.max(0, (Number(d.pausado) || 0) - (Number(a.pausado) || 0)) || agora));
    else if (pa && pd && pa !== pd) { ev("retomar", a.id, Math.min(agora, pd)); ev("pausar", a.id, pd); }
    const ca = campos(a), cd = campos(d), patch = {};
    for (const k of CAMPOS_ATIVO) if (JSON.stringify(ca[k] ?? null) !== JSON.stringify(cd[k] ?? null)) patch[k] = cd[k];
    if (Object.keys(patch).length) ev("campos", a.id, agora, { campos: horaDosCampos(patch) });
    return out;
  }
  if (a?.id) {   // a jornada de antes terminou: foi encerrada (virou turno) ou descartada
    const info = estado?.jornadas?.[a.id], ciclo = info?.ciclo ?? 0;
    if (info?.aberta !== false && !jaTemFim(a.id, ciclo)) {
      const t = turnos.find((x) => x.id === a.id);
      if (t && Number(t.fim) > 0) ev("encerrar", a.id, agora, { fim: srv(t.fim) }, ciclo);
      else ev("descartar", a.id, agora, {}, ciclo);
    }
  }
  if (d) {
    if (!d.id) d.id = uuid();
    const info = estado?.jornadas?.[d.id];
    if (info && !info.aberta) ev("reabrir", d.id, agora);   // Desfazer de um encerramento ou de um descarte
    else if (!info) {
      const c = campos(d);
      ev("iniciar", d.id, d.ini, { ini: srv(d.ini), base: { ...horaDosCampos(c), antes: Array.isArray(d.antes) ? d.antes : [] }, rotulo, pausado: Math.max(0, Math.round(Number(d.pausado) || 0)) });
      if (d.pausaIni > 0) ev("pausar", d.id, d.pausaIni);
    }
  }
  return out;
}

/* ---------- erros do banco ---------- */
/** O banco ainda não tem as tabelas/funções (supabase/jornada-nuvem.sql não foi rodado)? Aí o app segue só com a jornada local. */
export const semTabela = (e) => /PGRST202|PGRST205|42883|42P01|schema cache|does not exist|could not find the function|could not find the table/i.test(`${e?.code || ""} ${e?.message || e || ""}`);

/* ---------- o controlador: eventos guardados, fila sem internet, sincronização ---------- */
/**
 * @param {object} op
 * @param {{ler:()=>Promise<{agora:number, eventos:object[], lanc?:string}>, enviar:(ev:object)=>Promise<{status:string, agora?:number}>}} op.api
 * @param {Storage} op.guarda  onde guardar neste aparelho (localStorage)
 * @param {string} op.chave    separa os dados de cada pessoa neste aparelho
 */
export function criaNuvem({ api, guarda, chave, agora = () => Date.now(), uuid = () => crypto.randomUUID(), disp = "", rotulo = "" }) {
  const K = { ev: chave + "-jn-ev", fila: chave + "-jn-fila", desvio: chave + "-jn-desvio" };
  const le = (k, p) => { try { return JSON.parse(guarda.getItem(k)) ?? p; } catch { return p; } };
  const grava = (k, v) => { try { guarda.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const eventos = new Map();
  for (const e of le(K.ev, [])) { const l = limpaEvento(e); if (l) eventos.set(l.id, l); }
  let fila = le(K.fila, []).filter((id) => eventos.has(id));
  let desvio = le(K.desvio, null);
  const tentativas = new Map(), conflitos = [];
  let finsRecusados = [];   // encerramentos que o banco não gravou: se depois de ler a jornada ainda parecer aberta, ela fecha aqui
  const st = { indisponivel: false, semConexao: false, leu: false, sinal: "", lancMudou: false, erro: "" };
  const salva = () => { grava(K.ev, [...eventos.values()]); grava(K.fila, fila); };
  const estado = () => estadoDaJornada([...eventos.values()]);
  const valorDesvio = () => (desvio && Number.isFinite(desvio.valor) ? desvio.valor : 0);

  function poda() {
    const est = estado(), corte = agora() - valorDesvio() - 3 * 86400000, ult = new Map();
    for (const e of eventos.values()) ult.set(e.jornada, Math.max(ult.get(e.jornada) || 0, e.em));
    for (const [id, e] of [...eventos]) { const j = est.jornadas[e.jornada]; if (j && !j.aberta && (ult.get(e.jornada) || 0) < corte && !fila.includes(id)) eventos.delete(id); }
  }
  function tratar(e) {
    if (semTabela(e)) { st.indisponivel = true; return "tabela"; }
    if (semRede(e)) { st.semConexao = true; return "rede"; }
    st.erro = String(e?.message || e || "erro"); return "erro";
  }
  const ehFim = (e) => e?.tipo === "encerrar" || e?.tipo === "descartar";
  const solta = (id) => { const e = eventos.get(id); if (ehFim(e)) finsRecusados.push(e); eventos.delete(id); fila = fila.filter((x) => x !== id); tentativas.delete(id); };

  async function enviaFila() {
    for (const id of [...fila]) {
      const ev = eventos.get(id);
      if (!ev) { fila = fila.filter((x) => x !== id); continue; }
      let r;
      try { r = await api.enviar(ev); }
      catch (e) {
        const t = tratar(e);
        if (t !== "erro") { salva(); return; }   // sem conexão ou sem tabela: para e tenta depois
        const n = (tentativas.get(id) || 0) + 1; tentativas.set(id, n);
        if (n >= 5) solta(id);   // o banco recusa sempre: não trava a fila
        continue;
      }
      st.semConexao = false;
      const s = r?.status;
      if (s === "novo" || s === "repetido") { fila = fila.filter((x) => x !== id); tentativas.delete(id); }
      else if (s === "ja_encerrada") { conflitos.push({ jornada: ev.jornada, tipo: ev.tipo }); solta(id); }
      else if (s === "invalido") solta(id);
      else { const n = (tentativas.get(id) || 0) + 1; tentativas.set(id, n); if (n >= 5) solta(id); }
      salva();
    }
  }
  async function ler() {
    const t0 = agora(); let r;
    try { r = await api.ler(); } catch (e) { tratar(e); return; }
    const t1 = agora();
    if (!r || !Array.isArray(r.eventos)) { st.erro = "resposta inesperada"; return; }
    st.semConexao = false; st.erro = ""; st.leu = true;
    const novoDesvio = escolheDesvio(desvio, t0, t1, Number(r.agora));
    if (novoDesvio !== desvio) { desvio = novoDesvio; grava(K.desvio, desvio); }
    for (const x of r.eventos) { const l = limpaEvento(x); if (l) eventos.set(l.id, l); }
    // O banco só devolve os últimos 3 dias. Jornada encerrada antes disso em outro aparelho: o encerramento nunca chegava aqui, o deste
    // aparelho era recusado ("ja_encerrada") e a jornada voltava sozinha para sempre. Quem pediu o fim manda: fecha neste aparelho.
    for (const e of finsRecusados.splice(0)) if (estado().jornadas[e.jornada]?.aberta) eventos.set(e.id, e);
    const sinal = String(r.lanc ?? "");
    if (st.sinal !== "" && sinal !== st.sinal) st.lancMudou = true;
    st.sinal = sinal;
    poda(); salva();
  }

  let cadeia = Promise.resolve(), esperando = null;
  const serial = (fn) => { const p = cadeia.then(fn, fn); cadeia = p.catch(() => {}); return p; };
  const resultado = () => { const c = conflitos.splice(0), lm = st.lancMudou; st.lancMudou = false; return { estado: estado(), conflitos: c, lancMudou: lm, semConexao: st.semConexao, indisponivel: st.indisponivel, leu: st.leu, pendentes: fila.length }; };
  /** Manda a fila e lê o que há de novo. Chamadas juntas viram uma só espera. */
  function sincroniza() {
    if (st.indisponivel) return Promise.resolve(resultado());
    if (esperando) return esperando;
    esperando = serial(async () => { esperando = null; await enviaFila(); if (!st.indisponivel) await ler(); return resultado(); });
    return esperando;
  }
  function junta(partes) {
    const ev = partes.map((p) => limpaEvento(p)).filter(Boolean);
    for (const e of ev) { eventos.set(e.id, e); fila.push(e.id); }
    salva();
    return ev;
  }
  const temFim = (jornada, ciclo) => [...eventos.values()].some((e) => e.jornada === jornada && (e.tipo === "encerrar" || e.tipo === "descartar") && e.ciclo === ciclo);
  const completa = (e) => ({ ...e, id: e.id || uuid() });

  return {
    st,
    estado,
    desvio: valorDesvio,
    pendentes: () => fila.length,
    sincroniza,
    ativoLocal: (a) => paraAtivoLocal(a, valorDesvio()),
    /** O app mudou a jornada local: guarda os eventos e manda. Devolve os eventos gerados. */
    mudou(antes, depois, { turnos = [] } = {}) {
      if (st.indisponivel) return [];
      const evs = eventosDaMudanca(antes, depois, { desvio: valorDesvio(), agora: agora(), uuid, estado: estado(), turnos, disp, rotulo, jaTemFim: temFim });
      if (!evs.length) return [];
      const ok = junta(evs);
      sincroniza().catch(() => {});
      return ok;
    },
    /**
     * Antes de lançar o ganho no extrato ao encerrar: reserva o encerramento no banco.
     * "ok" pode seguir · "fila" sem internet (segue, e se perder a corrida o app avisa depois) · "ja_encerrada" outro aparelho já encerrou: não lance de novo.
     */
    async reservaEncerrar(jornada, { fim = agora() } = {}) {
      if (st.indisponivel) return "ok";
      const info = estado().jornadas[jornada];
      if (!info) return "ok";
      if (!info.aberta) return "ja_encerrada";
      if (temFim(jornada, info.ciclo)) return "ok";
      const [e] = junta([completa({ jornada, tipo: "encerrar", em: paraServidor(agora(), valorDesvio()), ciclo: info.ciclo, dados: { fim: paraServidor(fim, valorDesvio()), disp } })]);
      if (!e) return "ok";
      await serial(() => enviaFila());
      if (st.indisponivel) return "ok";
      if (!eventos.has(e.id)) {   // outro aparelho já tinha encerrado: o aviso é este retorno (não repete depois) e o estado já fica o do servidor
        const i = conflitos.findIndex((c) => c.jornada === jornada && c.tipo === "encerrar"); if (i >= 0) conflitos.splice(i, 1);
        await serial(() => ler());
        return "ja_encerrada";
      }
      return fila.includes(e.id) ? "fila" : "ok";
    },
    /** Jornada que já rodava no aparelho antes de existir a nuvem (ou que a nuvem não conhece): entra com o que ela já tem. */
    adota(local) {
      if (st.indisponivel || !local?.ini) return null;
      const depois = { ...local }; delete depois.id;
      const evs = eventosDaMudanca(null, depois, { desvio: valorDesvio(), agora: agora(), uuid, estado: { jornadas: {} }, disp, rotulo });
      if (local.id) for (const e of evs) e.jornada = local.id;
      junta(evs);
      sincroniza().catch(() => {});
      return evs[0]?.jornada || null;
    },
    /** A conta já tem esta jornada encerrada, mas o aviso do fim não chega mais do banco: fecha só neste aparelho, sem mandar nada. */
    fechaAqui(jornada, fim) {
      const j = estado().jornadas[jornada]; if (!j?.aberta) return false;
      const e = limpaEvento({ id: uuid(), jornada, tipo: "encerrar", em: paraServidor(agora(), valorDesvio()), ciclo: j.ciclo, dados: { fim: paraServidor(fim, valorDesvio()), disp } }); if (!e) return false;
      eventos.set(e.id, e); fila = fila.filter((x) => eventos.get(x)?.jornada !== jornada); salva(); return true;
    },
    /** Se este aparelho está sem conexão e quantas mudanças esperam. */
    sinal: () => ({ semConexao: st.semConexao, pendentes: fila.length, indisponivel: st.indisponivel }),
    // Só para os testes.
    _eventos: () => [...eventos.values()],
    _fila: () => [...fila],
  };
}
