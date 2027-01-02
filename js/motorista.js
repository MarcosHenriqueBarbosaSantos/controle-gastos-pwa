/* Modo motorista de aplicativo: contas puras (sem tela), para ficarem fáceis de testar.
 * Um turno é { id, ini, fim, apps:{uber,99,indrive,outros}, viagensApp, viagens, km, kmPass, kmEst, comb, rid, cid }:
 * ini e fim em milissegundos; rid e cid são os lançamentos que o turno criou (entrada e combustível).
 * km é tudo o que o carro andou, com ou sem passageiro: é sobre ele que o custo do carro incide.
 * kmPass é a parte com passageiro, quando a pessoa informa. kmEst marca o km total que o app estimou. */
import { custoDoVeiculo, combustivelPorKm } from "./extras.js";
import { diaDoTurno, diasDoTurno, fatiaTurnos, fatiasDoTurno, diaDeTrabalho, diaDoApp, diaDoGanhoDoApp, partesDoApp, corteDoApp } from "./dia.js";

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const pad = (n) => String(n).padStart(2, "0");
export const APPS = [["uber", "Uber"], ["99", "99"], ["indrive", "inDrive"], ["ubermoto", "Uber Moto"], ["99moto", "99Moto"], ["ifood", "iFood"], ["99food", "99Food"], ["rappi", "Rappi"], ["particular", "Particular"], ["outros", "Outros"]];
/** Quem roda de carro não precisa ver os apps de entrega, e quem roda de moto não precisa ver os de carro. */
export const APPS_POR_VEICULO = { carro: ["uber", "99", "indrive", "particular", "outros"], moto: ["ubermoto", "99moto", "ifood", "99food", "rappi", "particular", "outros"] };
export const CATEGORIAS_POR_VEICULO = { carro: ["UberX", "Comfort", "Black", "99Pop", "99Comfort", "inDrive", "Particular"], moto: ["Uber Moto", "99Moto", "iFood", "99Food", "Rappi", "Particular"] };
/** As categorias que competem nos desafios e no ranking. */
export const CATEGORIAS_DESAFIO = { carro: ["UberX", "Comfort", "Black"], moto: CATEGORIAS_POR_VEICULO.moto };
/** Quem pode entrar: sem lista nas regras, todas as categorias. */
export const categoriaPodeEntrar = (regras, categoria) => !regras?.categorias?.length || regras.categorias.includes(categoria);
/** Os apps que o criador do desafio liga ou desliga (carro). Cada app vale pelas categorias dele. */
export const APPS_DO_DESAFIO = [["uber", "Uber"], ["99", "99"], ["indrive", "inDrive"], ["particular", "Particular"]];
export const CATEGORIAS_DO_GRUPO = { carro: ["UberX", "Comfort", "Black", "99Pop", "99Comfort", "inDrive", "Particular"], moto: CATEGORIAS_DESAFIO.moto };
export const categoriasDosApps = (apps) => APPS_DO_DESAFIO.filter(([k]) => (apps || []).includes(k)).flatMap(([k]) => CATEGORIAS_POR_APP[k]);
/** Quais apps do desafio estão inteiros dentro da lista de categorias. */
export const appsDasCategorias = (cats) => APPS_DO_DESAFIO.filter(([k]) => CATEGORIAS_POR_APP[k].every((c) => (cats || []).includes(c))).map(([k]) => k);
const CATEGORIAS_POR_APP = { uber: ["UberX", "Comfort", "Black"], 99: ["99Pop", "99Comfort"], indrive: ["inDrive"], particular: ["Particular"], ubermoto: ["Uber Moto"], "99moto": ["99Moto"], ifood: ["iFood"], "99food": ["99Food"], rappi: ["Rappi"] };
/** As categorias em que a pessoa pode rodar, pelos apps que ela escolheu. */
export function categoriasDoPerfil(perfil) { return perfil?.veiculo ? appsDoPerfil(perfil).flatMap(([k]) => CATEGORIAS_POR_APP[k] || []) : []; }
/** A categoria de um turno. Turno antigo, de antes de a categoria existir, usa a do perfil. */
export const categoriaDoTurno = (t, perfil) => t.categoria || perfil?.categoria || "";
/** Os apps que aparecem nos formulários. `usados` mantém visíveis os que já têm valor, para a edição de um turno antigo não perder nada. */
export function appsDoPerfil(perfil, usados = []) {
  const base = perfil?.veiculo ? (perfil.apps?.length ? perfil.apps : APPS_POR_VEICULO[perfil.veiculo] || []) : APPS.map(([k]) => k);
  return APPS.filter(([k]) => base.includes(k) || usados.includes(k));
}
/**
 * O km do painel que o app conhece agora. Parte da leitura mais recente (a que a pessoa anotou, ou o começo/fim de uma jornada)
 * e soma o km das jornadas encerradas depois dela (v370): assim o aviso de troca de óleo anda sozinho, sem digitar o painel.
 * `estimado` diz se há km somado; `base` é a leitura de verdade e `em` é o dia dela (para "anotado há N dias").
 * Digitar o painel de novo vira a nova leitura e corrige a estimativa (vale a mais recente, mesmo que seja menor).
 */
export function painelAtual(painel, turnos = []) {
  const vistos = [[Number(painel?.odo) || 0, Number(painel?.em) || 0], ...turnos.flatMap((t) => [[Number(t.odoIni) || 0, Number(t.ini) || 0], [Number(t.odoFim) || 0, Number(t.fim) || 0]])].filter(([o]) => o > 0);
  if (!vistos.length) return null;
  const [base, em] = vistos.reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] > a[0]) ? b : a));
  const kmDepois = em > 0 ? r2((turnos || []).filter((t) => Number(t.fim) > em && !t.deAntes).reduce((s, t) => s + (Number(t.km) > 0 ? Number(t.km) : 0), 0)) : 0;
  return { odo: Math.round(base + kmDepois), em, base, kmDepois, estimado: kmDepois > 0 };
}
/** Troca de óleo: quanto falta pelo km do painel. "perto" a partir de 1.000 km antes; "passou" quando já passou. */
export function avisoOleo(odo, painel) {
  const ultima = Number(painel?.oleoKm) || 0, cada = Number(painel?.oleoCada) || 10000;
  if (!(ultima > 0) || !(Number(odo) > 0)) return null;
  const prox = ultima + cada, falta = prox - Number(odo);
  return { prox, falta, cada, nivel: falta <= 0 ? "passou" : falta <= Math.min(1000, cada / 5) ? "perto" : "ok" };
}
export const TIPOS_GASTO = [["comb", "Combustível"], ["pedagio", "Pedágio"], ["estac", "Estacionamento"], ["outros", "Outros"]];
export const MAX_TURNOS = 400;
export const somaValores = (o) => r2(Object.values(o || {}).reduce((t, v) => t + (Number(v) > 0 ? Number(v) : 0), 0));

/** A data (AAAA-MM-DD) de um instante, no fuso do aparelho. */
export const isoLocal = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

export const ganhoDoTurno = (t) => r2(Object.values(t?.apps || {}).reduce((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0));
/** Tempo trabalhado: do início ao fim, sem as pausas (t.pausado, em milissegundos). */
export const duracaoMs = (t, agora = Date.now()) => Math.max(0, (t.fim ?? agora) - t.ini - (Number(t.pausado) > 0 ? Number(t.pausado) : 0));
/** Tempo de uma jornada em andamento: desconta o que já ficou pausado e a pausa que está rolando agora. */
export const msAndamento = (a, agora = Date.now()) => Math.max(0, agora - a.ini - (Number(a.pausado) > 0 ? Number(a.pausado) : 0) - (a.pausaIni ? Math.max(0, agora - a.pausaIni) : 0));

/** 8130000 -> "02:15:30" */
export function relogio(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
/** 8130000 -> "2h15" (e 1800000 -> "30min") */
export function horasCurtas(ms) {
  const min = Math.round(Math.max(0, ms) / 60000), h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h${pad(m)}` : `${m}min`;
}

/**
 * Quanto custa rodar 1 km só com o que sai do bolso a cada quilômetro: combustível, manutenção e pneus,
 * estacionamento e pedágio. IPVA, seguro e parcela ficam de fora porque o app já conta como contas fixas.
 * Vem do "Meu carro ou moto". Sem os km por mês preenchidos, não dá para dividir: devolve null.
 */
export function custoVariavelPorKm(veic) {
  const km = Number(veic?.kmMes), r = custoDoVeiculo(veic);
  if (!r || !(km > 0)) return null;
  const v = r.partes.filter((p) => ["comb", "manut", "outros"].includes(p.k)).reduce((t, p) => t + p.valor, 0);
  return v > 0 ? Math.round((v / km) * 10000) / 10000 : null;
}

/** Custo total de cada km (com seguro, IPVA, parcela e desvalorização), sem arredondar para o lucro não ficar torto.
 * No alugado só entra o que gasta rodando: o aluguel é cobrado com ou sem corrida, então vira conta da semana e não derruba a nota de cada corrida. */
export function custoTotalPorKm(veic) {
  const km = Number(veic?.kmMes), r = custoDoVeiculo(veic);
  if (veic?.posse === "alugado") return custoLancavelPorKm(veic) || combustivelPorKm(veic).porKm || null;
  return r && km > 0 ? r.total / km : null;
}

/** Quanto de diferença (R$) entre o combustível estimado e o lançado já vale um aviso. */
export const COMB_MIN_AVISO = 50;
/** Gasto de combustível nos lançamentos: o que a pessoa digitou ou o que as jornadas criaram (categoria ou descrição de combustível). */
export const ehCombustivel = (x) => x.tipo === "Despesa" && /combust|gasolin|[aá]lcool|etanol|abastec/i.test(`${x.categoria || ""} ${x.descricao || ""}`);
/**
 * Combustível do mês pelos km rodados: o que deve ter custado (km das jornadas x custo de combustível por km do "Meu carro")
 * contra o que já foi lançado como combustível no mês. Se faltar lançar, `falta` diz quanto.
 * Sem o carro preenchido (km por mês e consumo) ou sem km nas jornadas, devolve null.
 * @returns {{km:number, porKm:number, estimado:number, lancado:number, falta:number, kmMes:number, passouDoKm:boolean}|null}
 */
export function combustivelDoMes(turnos, veic, lancamentos, hoje) {
  const kmMes = Number(veic?.kmMes), r = custoDoVeiculo(veic), comb = r?.partes.find((p) => p.k === "comb");
  if (!(kmMes > 0) || !comb) return null;
  const mes = hoje.slice(0, 7), porKm = comb.valor / kmMes;
  const km = resumoTurnos(turnos, `${mes}-01`, hoje, veic).km;
  if (!(km > 0)) return null;
  const estimado = r2(km * porKm);
  const lancado = r2((lancamentos || []).filter((x) => String(x.data).slice(0, 7) === mes && ehCombustivel(x)).reduce((t, x) => t + (Number(x.valor) || 0), 0));
  return { km, porKm: Math.round(porKm * 10000) / 10000, estimado, lancado, falta: Math.max(0, r2(estimado - lancado)), kmMes, passouDoKm: km > kmMes };
}

/**
 * v382: a conta do lucro, uma só para a jornada rodando, o dia fechado e a aba Ganhos.
 * Com o carro preenchido e km rodado, o custo é km x custo total por km; senão, o que foi gasto e lançado (combustível, pedágio).
 * @returns {{custo:number, lucro:number, comCarro:boolean}}
 */
export function lucroComCusto({ ganho = 0, km = 0, gastos = 0, veic } = {}) {
  const porKm = custoTotalPorKm(veic), comCarro = Boolean(porKm && Number(km) > 0);
  const custo = comCarro ? r2(Number(km) * porKm) : r2(Number(gastos) || 0);
  return { custo, lucro: r2((Number(ganho) || 0) - custo), comCarro };
}

/**
 * Soma dos turnos terminados entre duas datas (inclusive, pelo dia em que o turno começou).
 * O lucro desconta o custo do carro por km (tudo: combustível, manutenção, desvalorização...).
 * Sem o carro preenchido, desconta só o combustível que a pessoa informou.
 */
export function resumoTurnos(turnos, de, ate, veic) {
  const lista = fatiaTurnos(turnos).filter((t) => t.fim && diaDoTurno(t) >= de && diaDoTurno(t) <= ate);
  const sum = (f) => r2(lista.reduce((s, t) => s + f(t), 0));
  const ganho = sum(ganhoDoTurno), km = sum((t) => Number(t.km) || 0), viagens = lista.reduce((s, t) => s + (Number(t.viagens) || 0), 0);
  const comb = sum((t) => Number(t.comb) || 0), ms = lista.reduce((s, t) => s + duracaoMs(t), 0);
  const porKm = custoTotalPorKm(veic);
  const { custo, lucro } = lucroComCusto({ ganho, km, gastos: comb, veic }), horas = ms / 3600000;
  // Os km sem passageiro só valem nos turnos em que a pessoa informou os dois números.
  const comPass = lista.filter((t) => Number(t.kmPass) > 0 && Number(t.km) > 0), kmBase = r2(comPass.reduce((s, t) => s + Number(t.km), 0)), kmPass = r2(comPass.reduce((s, t) => s + Number(t.kmPass), 0));
  const kmVazio = r2(Math.max(0, kmBase - kmPass)), ganhoBase = r2(comPass.reduce((s, t) => s + ganhoDoTurno(t), 0));
  return { n: lista.length, ganho, km, viagens, comb, ms, custo, lucro, comCarro: Boolean(porKm && km > 0),
    kmBase, kmPass, kmVazio, pctVazio: kmBase > 0 ? Math.round((kmVazio / kmBase) * 100) : null, custoVazio: porKm ? r2(kmVazio * porKm) : null,
    ganhoPorKmPass: kmPass > 0 ? r2(ganhoBase / kmPass) : null, kmEstimado: lista.some((t) => t.kmEst),
    // por hora: só os dias que têm horas (um dia lançado sem horas não pode fazer a hora parecer valer mais)
    ...(() => { const ch = lista.filter((t) => duracaoMs(t._de || t) > 0), g = ch.reduce((s, t) => s + ganhoDoTurno(t), 0), k = ch.reduce((s, t) => s + (Number(t.km) || 0), 0);
      const c = porKm && k > 0 ? k * porKm : ch.reduce((s, t) => s + (Number(t.comb) || 0), 0);
      return { ganhoPorHora: horas > 0 ? r2(g / horas) : null, lucroPorHora: horas > 0 ? r2((g - c) / horas) : null, semHoras: lista.length - ch.length }; })(),
    ganhoPorKm: km > 0 ? r2(ganho / km) : null, lucroPorKm: km > 0 ? r2(lucro / km) : null,
    ganhoPorViagem: viagens > 0 ? r2(ganho / viagens) : null };
}

/** Esta fatia é de um dia em que a pessoa rodou de verdade? Fatia só com dinheiro (o 99 lançado depois da meia-noite) não faz do dia um dia rodado. */
export const rodouNoDia = (f) => duracaoMs(f) > 0 || duracaoMs(f._de || f) <= 0;

/** O resultado de UM turno inteiro (todas as fatias dele, se cruzar o corte das 04:00 ou tiver ganho em dias diferentes). */
export function resumoDoTurno(t, veic) {
  const dias = fatiasDoTurno(t).map((f) => diaDoTurno(f)).sort();
  return resumoTurnos([t], dias[0], dias[dias.length - 1], veic);
}

/**
 * "Sua semana", no domingo e na segunda: a semana de segunda a domingo que está terminando (domingo) ou que acabou (segunda),
 * com a semana anterior para comparar. Sem jornada na semana, devolve null.
 */
export function semanaDoMotorista(turnos, hoje, veic) {
  const dw = data(hoje).getDay(); if (dw > 1) return null;
  const ref = dw === 0 ? hoje : andaPeriodo("dia", hoje, -1), { de, ate } = periodoDe("semana", ref);
  const r = resumoTurnos(turnos, de, ate, veic); if (!r.n) return null;
  const a = periodoDe("semana", andaPeriodo("semana", ref, -1)), antes = resumoTurnos(turnos, a.de, a.ate, veic);
  return { de, ate, ref, r, antes: antes.n ? antes : null, dif: antes.n ? r2(r.lucro - antes.lucro) : null, acabou: dw === 1 };
}

/** Sem histórico da pessoa, considera 40% dos km sem passageiro: o estudo de Henao e Marshall, em Denver, mediu 40,8% como piso. */
export const VAZIO_PADRAO = 40;
/** A parte dos km que a pessoa roda sem passageiro, nos últimos 30 dias. Com menos de 3 turnos informados, devolve null. */
export function vazioDoMotorista(turnos, hoje) {
  const [a, m, d] = hoje.split("-").map(Number), de = isoLocal(new Date(a, m - 1, d - 29).getTime());
  const lista = fatiaTurnos(turnos).filter((t) => t.fim && !t.kmEst && Number(t.kmPass) > 0 && Number(t.km) > 0 && diaDoTurno(t) >= de && diaDoTurno(t) <= hoje);
  if (lista.length < 3) return null;
  const total = lista.reduce((s, t) => s + Number(t.km), 0), pass = lista.reduce((s, t) => s + Number(t.kmPass), 0);
  return Math.round((Math.max(0, total - pass) / total) * 100);
}
/** Só sabe os km com passageiro: estima o total pelo histórico da pessoa, para o custo do carro não ficar menor do que é. */
export const kmTotalEstimado = (kmPass, pctVazio = VAZIO_PADRAO) => r2(kmPass / (1 - Math.min(90, Math.max(0, pctVazio)) / 100));
/** Quanto a corrida precisa pagar por km para o dia inteiro, contando os km sem passageiro, render `valorKm`. */
export const porKmComVazio = (valorKm, pctVazio) => r2(valorKm / (1 - Math.min(90, Math.max(0, pctVazio)) / 100));

const data = (iso) => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
const fimDoMes = (a, m) => isoLocal(new Date(a, m + 1, 0).getTime());
/** O começo e o fim do dia, da semana (segunda a domingo), do mês ou do ano em que `iso` está. */
export function periodoDe(per, iso) {
  const d = data(iso), a = d.getFullYear(), m = d.getMonth();
  if (per === "semana") { const seg = new Date(a, m, d.getDate() - ((d.getDay() + 6) % 7)); return { de: isoLocal(seg.getTime()), ate: isoLocal(new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + 6).getTime()) }; }
  if (per === "mes") return { de: isoLocal(new Date(a, m, 1).getTime()), ate: fimDoMes(a, m) };
  if (per === "ano") return { de: `${a}-01-01`, ate: `${a}-12-31` };
  return { de: iso, ate: iso };
}
/** A mesma data no período anterior (n = -1) ou no seguinte (n = 1). Mês e ano caem no dia 1, para não pular meses curtos. */
export function andaPeriodo(per, iso, n) {
  const d = data(iso), a = d.getFullYear(), m = d.getMonth();
  if (per === "semana") return isoLocal(new Date(a, m, d.getDate() + 7 * n).getTime());
  if (per === "mes") return isoLocal(new Date(a, m + n, 1).getTime());
  if (per === "ano") return `${a + n}-01-01`;
  return isoLocal(new Date(a, m, d.getDate() + n).getTime());
}
const NOMES_DIA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], NOMES_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/**
 * As barras do gráfico de ganhos: os 7 dias da semana (no dia e na semana), as semanas do mês ou os meses do ano.
 * Cada barra diz para onde o toque leva (`per` e `iso`) e se é a que está aberta.
 */
export function barrasDoPeriodo(turnos, per, iso, veic) {
  const barra = (de, ate, rot, sub, destino, alvo, atual) => { const r = resumoTurnos(turnos, de, ate, veic); return { de, ate, rot, sub, per: destino, iso: alvo, atual, ganho: r.ganho, lucro: r.lucro, n: r.n }; };
  const { de } = periodoDe(per === "dia" ? "semana" : per, iso);
  if (per === "dia" || per === "semana") return Array.from({ length: 7 }, (_, i) => { const d = data(de), x = isoLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime()); return barra(x, x, NOMES_DIA[data(x).getDay()], x.slice(8, 10), "dia", x, per === "dia" && x === iso); });
  if (per === "ano") return Array.from({ length: 12 }, (_, i) => { const m = `${de.slice(0, 4)}-${pad(i + 1)}-01`, p = periodoDe("mes", m); return barra(p.de, p.ate, NOMES_MES[i], "", "mes", m, false); });
  const fim = periodoDe("mes", iso).ate, lista = []; let ini = de;
  while (ini <= fim) { const p = periodoDe("semana", ini), ate = p.ate < fim ? p.ate : fim; lista.push(barra(ini, ate, ini === ate ? ini.slice(8, 10) : `${ini.slice(8, 10)}–${ate.slice(8, 10)}`, "", "semana", ini, false)); ini = andaPeriodo("dia", ate, 1); }
  return lista;
}

/** Km que a pessoa costuma rodar por dia de trabalho: a média dos últimos turnos; sem histórico, vem do "Meu carro ou moto". */
export function kmPorDia(turnos, veic, diasSemana = 6) {
  const por = new Map();
  fatiaTurnos(turnos).filter((t) => t.fim && Number(t.km) > 0).slice(-30).forEach((t) => { const d = diaDoTurno(t); por.set(d, (por.get(d) || 0) + Number(t.km)); });
  if (por.size >= 2) return r2([...por.values()].reduce((s, v) => s + v, 0) / por.size);
  const km = Number(veic?.kmMes);
  return km > 0 ? r2(km / (Math.max(1, Math.min(7, diasSemana)) * 4.33)) : 0;
}

/**
 * A meta do dia em três medidas lado a lado: por dia, por hora e por km. Uma só é guardada (o dia); as outras duas são contas dele.
 * horasDia: horas que a pessoa roda por dia. kmDia: km por dia de trabalho (kmPorDia). Sem horas ou sem km, aquela medida vem null.
 * `de` diz qual medida a pessoa digitou ("dia", "hora" ou "km"); o resultado devolve as três já batendo entre si.
 */
export function metaEmTresMedidas({ valor, de = "dia", horasDia = 0, kmDia = 0 }) {
  const v = Number(valor) > 0 ? Number(valor) : 0, h = Number(horasDia) > 0 ? Number(horasDia) : 0, k = Number(kmDia) > 0 ? Number(kmDia) : 0;
  const dia = de === "hora" ? (h ? r2(v * h) : 0) : de === "km" ? (k ? r2(v * k) : 0) : r2(v);
  return { dia, hora: dia > 0 && h ? r2(dia / h) : null, km: dia > 0 && k ? r2(dia / k) : null };
}

/**
 * Quanto rodar por dia para fechar o mês sem ficar no vermelho (ou sobrando `extra`).
 * saldoSemHoje: o saldo do mês sem contar o que o motorista já ganhou hoje, para a meta de hoje não ficar mudando durante o dia.
 * restam: dias do mês que faltam, contando hoje. diasSemana: quantos dias por semana ele roda.
 * O valor é bruto: o líquido que falta por dia mais o que o carro gasta por quilômetro.
 */
export function metaDoDia({ saldoSemHoje, extra = 0, restam, diasSemana = 6, kmDia = 0, custoKm = 0 }) {
  const falta = r2(Math.max(0, (Number(extra) || 0) - saldoSemHoje));
  const dias = Math.max(1, Math.ceil((Math.max(1, restam) * Math.max(1, Math.min(7, diasSemana))) / 7));
  const liquidoDia = r2(falta / dias), custoDia = r2((kmDia || 0) * (custoKm || 0));
  return { falta, dias, liquidoDia, custoDia, brutoDia: falta > 0 ? r2(liquidoDia + custoDia) : 0, coberto: falta <= 0 };
}

/**
 * O turno acontecendo agora: quanto está rendendo por hora e se está valendo a pena.
 * minimo = o líquido por hora que a pessoa precisa para bater a meta do dia rodando `horasDia` horas.
 * Só dá o veredito depois de 15 minutos, porque a primeira corrida sozinha engana.
 */
export function ritmoAoVivo({ ganho, gastos, ms, liquidoDia = 0, horasDia = 8, minimoHora = 0 }) {
  const h = ms / 3600000, liquido = r2(ganho - gastos), ok = h >= 0.05;
  // v381: o mínimo por hora é o MESMO do Leitor de ofertas (faixa "ruim abaixo de", R$ 35 se a pessoa não mudou), em toda tela. Sem `minimoHora`, a conta antiga (meta do dia ÷ horas).
  const minimo = Number(minimoHora) > 0 ? r2(minimoHora) : liquidoDia > 0 && horasDia > 0 ? r2(liquidoDia / horasDia) : 0;
  const liquidoPorHora = ok ? r2(liquido / h) : null;
  // Sem ganho informado não há o que julgar: dizer "abaixo" só porque a pessoa ainda não contou quanto fez desanima à toa.
  const veredito = ganho > 0 && liquidoPorHora !== null && minimo > 0 && h >= 0.25 ? (liquidoPorHora >= minimo ? "bom" : "abaixo") : null;
  return { liquido, porHora: ok ? r2(ganho / h) : null, liquidoPorHora, minimo, veredito };
}

/**
 * O print da tela de ganhos de um app (lido pela câmera): de qual app é e quanto mostra.
 * O valor é o que vem logo depois de "ganhos", "total", "hoje" ou "saldo"; sem isso, o maior valor em reais da tela.
 * `apps` são as chaves que a pessoa usa (["uber", "99"]): o app só é reconhecido se estiver entre elas.
 */
export function ganhosDoPrint(texto, apps = []) {
  const t = String(texto || ""), baixo = t.toLowerCase();
  const nomes = [["ubermoto", /uber\s*moto\b/], ["99moto", /99\s*moto\b/], ["99food", /99\s*food\b/], ["indrive", /in\s*drive/], ["ifood", /ifood/], ["uber", /\buber\b/], ["99", /\b99\b(?!\s*(moto|food)\b)/]];
  const app = nomes.find(([k, re]) => apps.includes(k) && re.test(baixo))?.[0] || null;
  const valores = [...t.matchAll(/R\$\s*([\d.]{1,9},\d{2})/g)].map((x) => ({ i: x.index, v: Number(x[1].replace(/\./g, "").replace(",", ".")) })).filter((x) => x.v > 0 && x.v < 100000);
  if (!valores.length) return null;
  const chave = /(ganhos?|total|hoje|saldo)/gi; let perto = null;
  for (const k of baixo.matchAll(chave)) { const depois = valores.find((x) => x.i > k.index && x.i - k.index < 60); if (depois) { perto = depois; break; } }
  return { app, valor: r2((perto || valores.reduce((a, b) => (b.v > a.v ? b : a))).v) };
}

/** Horas digitadas de um jeito simples ("8", "8:30", "8h30" ou "8,5") em milissegundos. Devolve null se não der para entender. */
export function lerHoras(txt) {
  const s = String(txt ?? "").trim().toLowerCase().replace(/\s/g, "");
  const m = s.match(/^(\d{1,2})(?:[:h](\d{1,2})?)?$/), d = s.match(/^(\d{1,2})[.,](\d{1,2})$/);
  const h = m ? Number(m[1]) + (Number(m[2]) || 0) / 60 : d ? Number(`${d[1]}.${d[2]}`) : NaN;
  if (m && Number(m[2]) >= 60) return null;
  return h > 0 && h <= 24 ? Math.round(h * 3600000) : null;
}

/** O resultado de um dia lançado: quanto rendeu por hora, por km e por viagem, antes de salvar. */
export function contaDoDia({ ganho = 0, gasto = 0, km = 0, viagens = 0, ms = 0 }) {
  const horas = ms / 3600000, sobra = r2(ganho - gasto);
  return { sobra, porHora: horas > 0 ? r2(ganho / horas) : null, porKm: km > 0 ? r2(ganho / km) : null, porViagem: viagens > 0 ? r2(ganho / viagens) : null, sobraPorHora: horas > 0 ? r2(sobra / horas) : null };
}

/** O resultado separado por categoria, da que rende mais por hora para a que rende menos. */
export function resultadoPorCategoria(turnos, de, ate, veic, perfil) {
  const nomes = [...new Set((turnos || []).map((t) => categoriaDoTurno(t, perfil)).filter(Boolean))];
  return nomes.map((categoria) => ({ categoria, ...resumoTurnos(turnos.filter((t) => categoriaDoTurno(t, perfil) === categoria), de, ate, veic) }))
    .filter((r) => r.n).sort((a, b) => (b.ganhoPorHora ?? 0) - (a.ganhoPorHora ?? 0));
}
const MIN_JORNADA_MS = 15 * 60000, MAX_GANHO_HORA = 200, MAX_KM_HORA = 110;
/**
 * O que vale nos desafios e no ranking: só jornada iniciada no app e não mexida depois.
 * Dia digitado à mão, jornada de menos de 15 minutos ou números fora do possível (mais de R$ 200 por hora ou de 110 km/h de média) ficam de fora.
 */
export function turnoValeNoDesafio(t) {
  if (!t?.fim || t.manual) return false;
  const ms = duracaoMs(t), horas = ms / 3600000;
  return ms >= MIN_JORNADA_MS && ganhoDoTurno(t) / horas <= MAX_GANHO_HORA && (Number(t.km) || 0) / horas <= MAX_KM_HORA;
}
/** As linhas do placar: uma por dia e categoria, com os totais que saem da conta da pessoa quando ela participa de um desafio ou do ranking. */
export function placarDosDias(turnos, dias, veic, perfil) {
  const porKm = custoTotalPorKm(veic) || 0;
  return dias.flatMap((dia) => {
    const doDia = fatiaTurnos(turnos).filter((t) => turnoValeNoDesafio(t._de || t) && diaDoTurno(t) === dia);
    return [...new Set(doDia.map((t) => categoriaDoTurno(t, perfil)))].map((categoria) => {
      const r = resumoTurnos(doDia.filter((t) => categoriaDoTurno(t, perfil) === categoria), dia, dia, veic);
      return { dia, categoria, ganho: r.ganho, gastos: r.comb, custoCarro: r2(r.km * porKm), km: r.km, ms: r.ms, viagens: r.viagens, lucro: r.lucro };
    });
  });
}

/** O que a pessoa fez no período de teste, para ela ver o que perde se parar. Devolve null se ainda não rodou. */
export function resumoDoTeste(turnos, de, ate, veic) {
  const r = resumoTurnos(turnos, de, ate, veic);
  return r.n ? { jornadas: r.n, ganho: r.ganho, horas: Math.round(r.ms / 3600000), porHora: r.ms >= 1800000 ? r.ganhoPorHora : null, porKm: r.ganhoPorKm, lucro: r.lucro, comCarro: r.comCarro } : null;
}

/* ---------- Desafios entre amigos ---------- */
export const CRITERIOS_DESAFIO = [["hora", "Por hora"], ["km", "Por km"], ["sobra", "O que sobrou"], ["total", "Faturamento"], ["dia", "Melhor dia"]];
/** Como se decide quem vence. Geral soma os pontos de por hora, por km e o que sobrou: rodar mais horas, sozinho, não ganha. */
export const VENCE_DESAFIO = [["km", "Lucro por km"], ["geral", "Pontuação geral"], ["hora", "Por hora"], ["sobra", "O que sobrou"], ["total", "Faturamento"]];
/** "Uber, 99 e Particular": o app inteiro vira o nome dele; categoria solta (só UberX, por exemplo) aparece com o nome da categoria. */
function quemPodeEntrar(cats) {
  const inteiros = appsDasCategorias(cats), usadas = new Set(inteiros.flatMap((k) => CATEGORIAS_POR_APP[k]));
  return [...inteiros.map((k) => APPS_DO_DESAFIO.find(([x]) => x === k)[1]), ...cats.filter((c) => !usadas.has(c))].join(", ");
}
/** As regras em palavras, iguais para quem cria, para quem é convidado e dentro do desafio. */
export function regrasEmTexto(regras = {}) {
  const vence = VENCE_DESAFIO.find(([k]) => k === regras.vence)?.[1] || "Lucro por km";
  return [
    `Quem vence: ${vence}${regras.vence === "geral" ? " (soma os pontos de por hora, por km e o que sobrou)" : ""}.`,
    regras.categorias?.length ? `Contam só corridas de: ${quemPodeEntrar(regras.categorias).replace(/, ([^,]*)$/, " e $1")}.` : "Contam as corridas de todos os apps e categorias.",
    regras.gastos ? "Entra na conta: combustível, pedágio e os outros gastos lançados." : "Não entra na conta: combustível, pedágio e outros gastos.",
    regras.carro ? "Entra na conta: custo do carro por km (manutenção, seguro e desgaste)." : "Não entra na conta: custo do carro.",
    "Faturamento é sempre o valor bruto. Por hora, por km, o que sobrou e melhor dia seguem as regras acima.",
    "Só contam as jornadas iniciadas e encerradas no app. Dia lançado à mão ou jornada editada depois não entram.",
    "Cada pessoa informa os próprios ganhos, e números fora do possível ficam de fora.",
    "Depois de criado, o desafio não muda de regras.",
  ];
}
/**
 * Soma o período de cada participante, descontando só o que as regras do desafio mandam: a regra vale igual para todos.
 * Só conta o por hora de quem rodou pelo menos 1 hora, para uma corrida só não vencer o desafio.
 * diasSemGasto: dias com ganho e nenhum gasto lançado, para o grupo ver quem pode estar de fora da regra.
 */
export function totaisDoDesafio(membros, regras = {}) {
  return (membros || []).map((m) => {
    // Quem rodou em duas categorias no mesmo dia tem duas linhas: o dia conta uma vez só.
    const porDia = new Map();
    (m.dias || []).filter((d) => !d.categoria || categoriaPodeEntrar(regras, d.categoria)).forEach((d, i) => {   // só conta o que foi rodado nas categorias do desafio
      const k = d.dia ?? i, a = porDia.get(k);
      porDia.set(k, a ? { ...a, ...Object.fromEntries(["ganho", "gastos", "custoCarro", "km", "ms", "viagens"].map((c) => [c, (Number(a[c]) || 0) + (Number(d[c]) || 0)])) } : d);
    });
    const dias = [...porDia.values()].map((d) => {
      const ganho = Number(d.ganho) || 0, gastos = Number(d.gastos) || 0, custoCarro = Number(d.custoCarro) || 0;
      return { ganho, gastos, custoCarro, km: Number(d.km) || 0, ms: Number(d.ms) || 0, viagens: Number(d.viagens) || 0, sobra: ganho - (regras.gastos ? gastos : 0) - (regras.carro ? custoCarro : 0) };
    });
    const soma = (k) => dias.reduce((t, d) => t + d[k], 0), ganho = r2(soma("ganho")), sobra = r2(soma("sobra")), km = r2(soma("km")), ms = soma("ms");
    return { ...m, ganho, sobra, km, ms, viagens: soma("viagens"), diasRodados: dias.length, melhorDia: r2(Math.max(0, ...dias.map((d) => d.sobra))),
      diasSemGasto: regras.gastos ? dias.filter((d) => d.ganho > 0 && d.gastos === 0).length : 0, semCustoCarro: Boolean(regras.carro && dias.some((d) => d.km > 0 && d.custoCarro === 0)),
      porHora: ms >= 3600000 ? r2(sobra / (ms / 3600000)) : null, porKm: km > 0 ? r2(sobra / km) : null };
  });
}
const VALOR_DO_CRITERIO = { hora: (m) => m.porHora, km: (m) => m.porKm, sobra: (m) => (m.diasRodados ? m.sobra : null), total: (m) => (m.ganho > 0 ? m.ganho : null), dia: (m) => (m.melhorDia > 0 ? m.melhorDia : null) };
/** Pontos de cada um: em cada critério, o primeiro de N pessoas leva N pontos, o segundo N-1, e quem não tem o número não pontua. */
function pontosGerais(totais) {
  const pontos = new Map(totais.map((m) => [m, 0]));
  for (const c of ["hora", "km", "sobra"]) {
    const lista = totais.filter((m) => VALOR_DO_CRITERIO[c](m) !== null).sort((a, b) => VALOR_DO_CRITERIO[c](b) - VALOR_DO_CRITERIO[c](a));
    lista.forEach((m, i) => { const empate = i > 0 && VALOR_DO_CRITERIO[c](lista[i - 1]) === VALOR_DO_CRITERIO[c](m); const antes = empate ? lista.findIndex((x) => VALOR_DO_CRITERIO[c](x) === VALOR_DO_CRITERIO[c](m)) : i; pontos.set(m, pontos.get(m) + totais.length - antes); });
  }
  return pontos;
}
/** A classificação por um critério: quem ainda não tem o número fica no fim, sem posição. Empate divide a posição. */
export function rankingDoDesafio(totais, criterio) {
  const pontos = criterio === "geral" ? pontosGerais(totais) : null;
  const val = pontos ? (m) => pontos.get(m) || null : VALOR_DO_CRITERIO[criterio] || VALOR_DO_CRITERIO.hora;
  const lista = totais.map((m) => ({ ...m, valor: val(m) })).sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1));
  let pos = 0;
  return lista.map((m, i) => { if (m.valor === null) return { ...m, pos: null }; if (i === 0 || lista[i - 1].valor !== m.valor) pos = i + 1; return { ...m, pos }; });
}
/**
 * Quanto falta para a pessoa passar quem está logo à frente dela no ranking (o próximo acima, de valor maior).
 * @returns {null | {apelido: string, falta: number, pos: number}} null se ela lidera, ainda não pontuou ou ninguém está à frente.
 */
export function faltaParaPassar(rank) {
  const eu = (rank || []).find((x) => x.eu);
  if (!eu || !eu.pos || eu.pos === 1 || eu.valor === null) return null;
  const acima = (rank || []).filter((x) => x.valor !== null && x.valor > eu.valor).sort((a, b) => a.valor - b.valor)[0];
  return acima ? { apelido: acima.apelido, falta: Math.round((acima.valor - eu.valor) * 100) / 100, pos: eu.pos } : null;
}
/** Onde a pessoa ganhou e onde perdeu do líder: mostra que rodar mais não basta. */
export function motivoDoPlacar(totais, criterio) {
  const rank = rankingDoDesafio(totais, criterio), eu = rank.find((m) => m.eu), lider = rank[0];
  if (!eu?.pos || !lider || lider.eu) return "";
  const nomes = { hora: "por hora", km: "por km", sobra: "no que sobrou" }, compara = (c) => { const a = VALOR_DO_CRITERIO[c](eu), b = VALOR_DO_CRITERIO[c](lider); return a === null || b === null || a === b ? null : a > b; };
  const ganhou = Object.keys(nomes).filter((c) => compara(c) === true).map((c) => nomes[c]), perdeu = Object.keys(nomes).filter((c) => compara(c) === false).map((c) => nomes[c]);
  if (ganhou.length && perdeu.length) return `Você ganhou de ${lider.apelido} ${ganhou.join(" e ")}, mas perdeu ${perdeu.join(" e ")}.`;
  return perdeu.length ? `${lider.apelido} está à sua frente ${perdeu.join(" e ")}.` : "";
}
/** A graça do desafio: quem faturou mais nem sempre foi quem ganhou mais. */
export function destaqueDoDesafio(totais) {
  const fat = rankingDoDesafio(totais, "total")[0], hora = rankingDoDesafio(totais, "hora")[0];
  if (totais.filter((m) => m.ganho > 0).length < 2 || !fat?.pos || !hora?.pos) return "";
  return fat.apelido === hora.apelido ? `${fat.apelido} lidera no faturamento e por hora.` : `${fat.apelido} faturou mais, mas ${hora.apelido} ganhou mais por hora.`;
}

const RENDA_MINIMA_RESERVA = 3500;
/**
 * Salário de autônomo: quanto guardar por mês e por dia rodado para o que nenhuma empresa paga.
 * O veículo vem do "Meu carro ou moto"; a desvalorização é o que ele perde de valor, a base para trocar de carro.
 * Férias e 13º valem um mês de renda, divididos em 12. A base é o lucro médio, e nunca menos de R$ 3.500:
 * mesmo parado, a pessoa continua pagando o carro e as contas.
 */
export function reservasDoMotorista(veic, { diasSemana = 6, lucroMes = 0, veiculo = "carro" } = {}) {
  const r = custoDoVeiculo(veic), parte = (...ks) => ks.reduce((t, k) => t + (r?.partes.find((p) => p.k === k)?.valor || 0), 0);
  const diasMes = Math.max(1, Math.round((Math.min(7, Math.max(1, Number(diasSemana) || 6)) * 52) / 12)), nome = veiculo === "moto" ? "moto" : "carro", umDozeAvos = Math.max(RENDA_MINIMA_RESERVA, Number(lucroMes) || 0) / 12;
  const itens = [["manut", `Manutenção ${veiculo === "moto" ? "da moto" : "do carro"}`, "Óleo, pneus e revisão", parte("manut")],
    ["docs", "IPVA e licenciamento", "A conta que chega de uma vez no começo do ano", parte("ipva", "lic")],
    ["seguro", "Seguro", "Para renovar sem aperto", parte("seguro")],
    ["troca", `Trocar de ${nome}`, `O que ${veiculo === "moto" ? "a moto perde" : "o carro perde"} de valor todo mês`, parte("desval")],
    ["ferias", "Férias", "Um mês parado sem perder renda", umDozeAvos],
    ["decimo", "13º salário", "O seu próprio 13º, em dezembro", umDozeAvos]]
    .filter(([, , , v]) => v > 0).map(([k, nomeItem, sub, v]) => ({ k, nome: nomeItem, sub, porMes: r2(v), porDia: r2(v / diasMes) }));
  const porMes = r2(itens.reduce((t, x) => t + x.porMes, 0));
  return { itens, porMes, porDia: r2(porMes / diasMes), diasMes, temVeiculo: Boolean(r) };
}

/** A caixinha única da reserva do carro, e as partes que entram nela. O combustível fica de fora: sai do bolso a cada abastecimento. */
export const NOME_RESERVA_CARRO = "Reserva do carro";
/** Uma semana de carro alugado: o ganho, menos combustível e gastos do km, contra o aluguel inteiro da semana (rodando ou não, ele é cobrado). */
function semanaAlugada(turnos, de, ate, veic, mais = {}) {
  const r = resumoTurnos(turnos, de, ate, veic), aluguel = r2(Number(veic.aluguelSem) || 0), ganho = r2(r.ganho + (Number(mais.ganho) || 0)), km = r.km + (Number(mais.km) || 0);
  const porKm = custoLancavelPorKm(veic) || combustivelPorKm(veic).porKm || 0, semKm = r2(fatiaTurnos(turnos).filter((t) => t.fim && diaDoTurno(t) >= de && diaDoTurno(t) <= ate && !(Number(t.km) > 0)).reduce((s, t) => s + (Number(t.comb) || 0), 0)), rodar = porKm && km > 0 ? r2(km * porKm + semKm) : r.comb, lim = Number(veic.limiteSem) || 0, passou = lim > 0 ? r2(Math.max(0, km - lim) * (Number(veic.kmExtra) || 0)) : 0;
  const paraOCarro = r2(ganho - rodar - passou), sobra = r2(paraOCarro - aluguel), horas = r.ms / 36e5;
  return { de, ate, n: r.n, ganho, km: r2(km), rodar, passou, aluguel, sobra, falta: r2(Math.max(0, -sobra)), pago: sobra >= 0, pct: Math.min(100, Math.max(0, Math.round((paraOCarro / aluguel) * 100))), porHora: horas > 0 ? r2(sobra / horas) : null, kmLivre: lim > 0 ? r2(Math.max(0, lim - km)) : null };
}
/**
 * O carro alugado se paga? `agora` = a semana de hoje; `antes` = a média das últimas quatro semanas fechadas em que a pessoa rodou.
 * @returns {null|{agora:object, antes:null|{semanas:number, ganho:number, rodar:number, passou:number, aluguel:number, sobra:number, porHora:number|null, nivel:"sim"|"pouco"|"nao"}}}
 */
export function contaDoAlugado(veic, turnos, hoje, mais = {}) {
  if (veic?.posse !== "alugado" || !(Number(veic.aluguelSem) > 0)) return null;
  const sem = (iso, m) => { const { de, ate } = periodoDe("semana", iso); return semanaAlugada(turnos, de, ate, veic, m); };
  const primeiro = fatiaTurnos(turnos).filter((t) => t.fim).map(diaDoTurno).sort()[0];
  const fechadas = [7, 14, 21, 28].map((d) => sem(andaPeriodo("dia", hoje, -d))).filter((s) => primeiro && primeiro <= andaPeriodo("dia", s.de, 1)), n = fechadas.length, media = (k) => r2(fechadas.reduce((t, s) => t + s[k], 0) / n);
  if (!n) return { agora: sem(hoje, mais), antes: null };
  const ganho = media("ganho"), sobra = media("sobra"), ch = fechadas.filter((s) => s.porHora !== null), horas = ch.reduce((t, s) => t + (s.porHora ? s.sobra / s.porHora : 0), 0);
  return { agora: sem(hoje, mais), antes: { semanas: n, ganho, rodar: media("rodar"), passou: media("passou"), aluguel: media("aluguel"), sobra, porHora: horas > 0 ? r2(ch.reduce((t, s) => t + s.sobra, 0) / horas) : null, nivel: sobra <= 0 ? "nao" : sobra < ganho * 0.15 ? "pouco" : "sim" } };
}
/** Próprio ou alugado, lado a lado, por mês. Só compara quando os dois lados têm os números que os diferenciam. */
export function proprioOuAlugado(veic) {
  const v = veic || {}, tem = (k) => Number(v[k]) > 0; if (!tem("aluguelSem") || !["parcela", "ipvaAno", "seguroAno"].some(tem)) return null;
  const alugado = custoDoVeiculo({ ...v, posse: "alugado" })?.total || 0, proprio = custoDoVeiculo({ ...v, posse: "" })?.total || 0;
  return { alugado, proprio, melhor: alugado < proprio ? "alugado" : "proprio", dif: r2(Math.abs(alugado - proprio)) };
}
export const PARTES_DO_CARRO = ["manut", "docs", "seguro", "troca", "ferias", "decimo"];
/** Quais partes ligam sozinhas: as do carro. Férias e 13º a pessoa liga se quiser. */
export const PARTES_PADRAO = { manut: true, docs: true, seguro: true, troca: true, ferias: false, decimo: false };
/** As caixinhas separadas de antes (uma por parte), que "Juntar numa caixinha só" traz para a Reserva do carro. */
export const NOMES_ANTIGOS = ["Manutenção do carro", "Manutenção da moto", "IPVA e licenciamento", "Seguro", "Trocar de carro", "Trocar de moto", "Férias", "13º salário"];
/**
 * A reserva do carro neste mês, numa caixinha só ("Reserva do carro"): quanto devia estar separado (o custo por dia rodado das partes ligadas
 * vezes os dias rodados) contra o que a pessoa guardou nela (lançamentos de "Reserva" dessa categoria, menos as retiradas).
 * `partes` diz quais partes entram (padrão: as do carro). estado: "sem" = nada ligado nem guardado; "abaixo" = guardou menos que devia; "ok" = em dia.
 * Sem o carro preenchido, devolve null.
 * @returns {{itens:object[], todas:object[], porMes:number, porDia:number, diasRodados:number, devia:number, guardou:number, falta:number, estado:"sem"|"abaixo"|"ok", ligado:boolean}|null}
 */
export function reservaDoCarro(veic, { turnos = [], lancamentos = [], hoje, diasSemana = 6, veiculo = "carro", ativas = {}, partes = null, lucroMes = 0 } = {}) {
  const d = reservasDoMotorista(veic, { diasSemana, veiculo, lucroMes }), todas = d.itens.filter((x) => PARTES_DO_CARRO.includes(x.k));
  const flags = { ...PARTES_PADRAO, ...(partes || {}) }, itens = todas.filter((x) => flags[x.k]);
  if (!d.temVeiculo || !todas.length || (veic?.posse === "alugado" && !itens.length)) return null;
  const mes = hoje.slice(0, 7), nomes = new Set([NOME_RESERVA_CARRO, ...(ativas.carro ? [] : todas.map((x) => x.nome))]);
  const porMes = r2(itens.reduce((t, x) => t + x.porMes, 0)), porDia = r2(porMes / d.diasMes);
  const diasRodados = new Set(fatiaTurnos(turnos).filter((t) => t.fim && rodouNoDia(t) && diaDoTurno(t).slice(0, 7) === mes && diaDoTurno(t) <= hoje).map((t) => diaDoTurno(t))).size;
  const devia = r2(porDia * diasRodados);
  const guardou = r2((lancamentos || []).filter((x) => x.tipo === "Reserva" && nomes.has(x.categoria) && String(x.data).slice(0, 7) === mes && x.forma !== "Já tinha")
    .reduce((t, x) => t + (x.forma === "Retirada" ? -1 : 1) * (Number(x.valor) || 0), 0));
  const ligado = Boolean(ativas.carro) || todas.some((x) => ativas[x.k]), falta = Math.max(0, r2(devia - guardou));
  return { itens, todas, porMes, porDia, diasRodados, devia, guardou, falta, ligado, estado: !ligado && guardou <= 0 ? "sem" : falta >= 20 ? "abaixo" : "ok" };
}

/**
 * A meta do dia contra os km: no seu ritmo (R$ por km e km por dia dos últimos 30 dias), dá para fazer a meta?
 * Se não dá, diz quantos km por dia faltam ou quanto cada km precisaria render. Meta coberta ou sem histórico: null.
 * @returns {{brutoDia:number, kmAtual:number, ganhoPorKm:number, fazPorDia:number, kmPreciso:number, faltaKm:number, ganhoKmPreciso:number}|null}
 */
export function metaVsKm({ meta, turnos = [], hoje, veic, diasSemana = 6 } = {}) {
  if (!meta || meta.coberto || !(meta.brutoDia > 0)) return null;
  const de = isoLocal(Date.parse(`${hoje}T12:00:00`) - 29 * 864e5), r30 = resumoTurnos(turnos, de, hoje, veic), kmAtual = kmPorDia(turnos, veic, diasSemana);
  if (!(r30.ganhoPorKm > 0) || !(kmAtual > 0)) return null;
  const fazPorDia = r2(kmAtual * r30.ganhoPorKm);
  if (fazPorDia >= meta.brutoDia) return null;
  return { brutoDia: meta.brutoDia, kmAtual, ganhoPorKm: r30.ganhoPorKm, fazPorDia, kmPreciso: r2(meta.brutoDia / r30.ganhoPorKm), faltaKm: r2(meta.brutoDia / r30.ganhoPorKm - kmAtual), ganhoKmPreciso: r2(meta.brutoDia / kmAtual) };
}

/**
 * "Essa corrida vale?": o valor, os km e os minutos da oferta contra o mínimo por km da pessoa (custo do carro + R$ 1,00) e o mínimo por hora.
 * É uma conta que a pessoa faz em 10 segundos antes de aceitar; o app não lê nem mexe no app da Uber ou da 99.
 * Veredito: "boa" (passa da faixa boa por km e do mínimo por hora), "vale" (passa dos dois mínimos), "limite" (até 10% abaixo de um deles) ou "nao".
 * @returns {{veredito:"boa"|"vale"|"limite"|"nao", porKm:number, porHora:number|null, minKm:number, minHora:number, faltaKm:number, valorMinimo:number}|null}
 */
export function corridaVale({ valor, km, min = 0 }, { minimo = 0, boa = 0 } = {}, minimoHora = 0) {
  valor = Number(valor); km = Number(km); min = Number(min) || 0; minimoHora = Number(minimoHora) || 0;
  if (!(valor > 0) || !(km > 0)) return null;
  const porKm = r2(valor / km), porHora = min > 0 ? r2(valor / (min / 60)) : null;
  const passaKm = porKm >= minimo, passaHora = minimoHora <= 0 || porHora === null || porHora >= minimoHora;
  const quase = (porKm >= minimo * 0.9) && (minimoHora <= 0 || porHora === null || porHora >= minimoHora * 0.9);
  const veredito = passaKm && passaHora ? (porKm >= boa && boa > 0 ? "boa" : "vale") : quase ? "limite" : "nao";
  return { veredito, porKm, porHora, minKm: r2(minimo), minHora: r2(minimoHora), valorMinimo: r2(Math.max(minimo * km, minimoHora > 0 && min > 0 ? minimoHora * (min / 60) : 0)), faltaKm: r2(Math.max(0, minimo - porKm)) };
}

/** Quantas ofertas o app guarda no histórico (as mais recentes). */
export const MAX_OFERTAS = 300;
/** A faixa do dia de um instante: madrugada (0h às 6h), manhã, tarde (12h às 18h) ou noite. */
export const faixaDoDia = (ms) => { const h = new Date(ms).getHours(); return h < 6 ? "Madrugada" : h < 12 ? "Manhã" : h < 18 ? "Tarde" : "Noite"; };
/**
 * O que o histórico de ofertas (as que a pessoa conferiu em "Essa corrida vale?" e marcou como aceita ou recusada) mostra:
 * quantas aceitou e recusou, quantas aceitas ficaram abaixo do mínimo por km (e quanto deixou de ganhar), quantas recusadas passavam do mínimo,
 * e em que faixa do dia as ofertas pagaram mais por km (só com 3 ofertas ou mais na faixa e pelo menos duas faixas).
 * @returns {{total:number, aceitas:number, recusadas:number, abaixoAceitas:number, perdaAbaixo:number, boasRecusadas:number, mediaAceitas:number|null, mediaRecusadas:number|null, faixas:{faixa:string,n:number,media:number}[], melhorFaixa:{faixa:string,media:number}|null}|null}
 */
export function resumoDasOfertas(ofertas = [], minimoKm = 0) {
  const l = (ofertas || []).filter((o) => Number(o.valor) > 0 && Number(o.km) > 0 && (o.acao === "aceitei" || o.acao === "recusei"));
  if (!l.length) return null;
  const porKm = (o) => Number(o.valor) / Number(o.km), media = (a) => (a.length ? r2(a.reduce((s, o) => s + porKm(o), 0) / a.length) : null);
  const aceitas = l.filter((o) => o.acao === "aceitei"), recusadas = l.filter((o) => o.acao === "recusei");
  const abaixo = aceitas.filter((o) => porKm(o) < minimoKm);
  const grupos = new Map();
  l.forEach((o) => { const f = faixaDoDia(o.t), g = grupos.get(f) || []; g.push(o); grupos.set(f, g); });
  const faixas = ["Madrugada", "Manhã", "Tarde", "Noite"].filter((f) => grupos.has(f)).map((f) => ({ faixa: f, n: grupos.get(f).length, media: media(grupos.get(f)) }));
  const com = faixas.filter((x) => x.n >= 3), melhor = com.length >= 2 ? com.reduce((a, b) => (b.media > a.media ? b : a)) : null;
  return { total: l.length, aceitas: aceitas.length, recusadas: recusadas.length, abaixoAceitas: abaixo.length, perdaAbaixo: r2(abaixo.reduce((s, o) => s + (minimoKm * Number(o.km) - Number(o.valor)), 0)),
    boasRecusadas: recusadas.filter((o) => porKm(o) >= minimoKm).length, mediaAceitas: media(aceitas), mediaRecusadas: media(recusadas), faixas, melhorFaixa: melhor ? { faixa: melhor.faixa, media: melhor.media } : null };
}

/** A frase do dia do motorista: uma resposta só, no alto da tela. `brl` formata o dinheiro. */
export function fraseDoDia({ meta, ganhoHoje = 0, brl, semContas = false }) {
  if (semContas) return { titulo: "Falta cadastrar suas contas.", sub: "Com elas, o app calcula quanto fazer por dia." };
  if (meta.coberto) return { titulo: "Suas contas do mês estão cobertas.", sub: "O que você rodar agora é sobra." };
  if (ganhoHoje >= meta.brutoDia) return { titulo: "Meta de hoje batida.", sub: `Você fez ${brl(ganhoHoje)}. O que passar disso adianta os próximos dias.` };
  if (ganhoHoje > 0) return { titulo: `Faltam ${brl(r2(meta.brutoDia - ganhoHoje))} para a meta de hoje.`, sub: `A meta do dia é ${brl(meta.brutoDia)}.` };
  return { titulo: `Hoje, faça ${brl(meta.brutoDia)} para o mês fechar.`, sub: "Estimativa com as suas contas e o custo do veículo." };
}

/** A conta que pede atenção agora: as atrasadas primeiro, depois a próxima a vencer. Sem nada a pagar, devolve null. */
/** O texto do cartão único "Comunidade" (salas e desafios), quando ainda não há posição em nenhum desafio. Um texto só, em todas as telas. */
export const TEXTO_COMUNIDADE = "Converse com motoristas e dispute desafios com amigos";

export function linhaDasContas({ proximas = [], atraso = { itens: [], total: 0 }, brl, valorDoAtraso = true }) {
  const n = atraso.itens.length;
  // No Início do motorista o valor do atraso fica de fora: lá só aparecem "Falta pagar no mês" e "Falta ganhar" (dois números, cada um com a sua frase).
  if (n) return { tom: "bad", titulo: n === 1 ? "1 conta atrasada" : `${n} contas atrasadas`, valor: valorDoAtraso ? brl(atraso.total) : "", quando: "Resolver" };
  const x = proximas.filter((c) => c.dias >= 0 && c.valor > 0).sort((a, b) => a.dias - b.dias)[0];
  if (!x) return null;
  return { tom: x.dias <= 3 ? "warn" : "ok", titulo: x.titulo, valor: brl(x.valor), quando: x.dias === 0 ? "vence hoje" : x.dias === 1 ? "vence amanhã" : `vence em ${x.dias} dias` };
}

/**
 * "Vale a pena essa corrida?": antes de aceitar, o motorista digita o valor, os km (contando o caminho até o passageiro) e os minutos.
 * Desconta o que o carro gasta por km rodado e compara o que sobra por hora com o mínimo da meta do dia.
 * Sem meta, compara o valor por km com o custo por km. É uma ajuda para decidir: quem aceita ou recusa é sempre o motorista.
 */
export function valeAPena({ valor, km, min, custoKm = 0, minimoHora = 0 }) {
  valor = Number(valor); km = Number(km); min = Number(min);
  if (!(valor > 0) || !(km > 0)) return null;
  const gasto = r2(km * (custoKm || 0)), liquido = r2(valor - gasto), porKm = r2(valor / km), liquidoPorKm = r2(liquido / km);
  const liquidoPorHora = min > 0 ? r2(liquido / (min / 60)) : null;
  let nivel;
  if (liquido <= 0) nivel = "ruim";
  else if (minimoHora > 0 && liquidoPorHora !== null) nivel = liquidoPorHora >= minimoHora * 1.15 ? "boa" : liquidoPorHora >= minimoHora * 0.85 ? "media" : "ruim";
  else if (custoKm > 0) nivel = porKm >= custoKm * 2 ? "boa" : porKm >= custoKm * 1.3 ? "media" : "ruim";
  else nivel = "sem-base";
  return { gasto, liquido, porKm, liquidoPorKm, liquidoPorHora, nivel };
}

/**
 * Regra para decorar, porque na hora da corrida o outro app está na tela e não dá para abrir este para calcular:
 * "aceite se pagar pelo menos R$ X por km; abaixo de R$ Y, recuse". Usa os mesmos cortes do "Vale a pena essa corrida?"
 * (boa a 115% do que precisa, ruim abaixo de 85%). `kmPorHora` é a média real do motorista (km rodados / horas); sem ela,
 * a regra olha só o custo do carro por km. Devolve null se não há base nenhuma.
 */
/** Sem saber o custo do carro, ganhar menos que isto por km não compensa. */
export const PISO_POR_KM = 1;
/** Com o custo do carro por km conhecido, a corrida só vale se sobrar pelo menos isto a mais em cada km. */
export const EXTRA_POR_KM = 1;
/** Corrida de bom valor para quem roda de aplicativo: de R$ 2,00 por km para cima o motorista pode aceitar sem pensar. */
export const BOA_POR_KM = 2;
export function regraDeAceite({ custoKm = 0, minimoHora = 0, kmPorHora = 0 }) {
  custoKm = Number(custoKm) || 0; minimoHora = Number(minimoHora) || 0; kmPorHora = Number(kmPorHora) || 0;
  // O mínimo é só isto: o custo do carro por km mais R$ 1,00 (sem custo do carro, o piso de R$ 1,00 por km).
  const minimo = custoKm > 0 ? r2(custoKm + EXTRA_POR_KM) : PISO_POR_KM;
  // "Corrida boa": o que a meta do dia pede por km (se der para calcular) ou R$ 2,00, o que for maior.
  const daMeta = minimoHora > 0 && kmPorHora >= 5 ? r2((custoKm + minimoHora / kmPorHora)) : 0;
  let boa = Math.max(BOA_POR_KM, daMeta); if (boa <= minimo) boa = minimo + 0.2;   // a faixa boa fica sempre acima do mínimo
  return { minimo, boa: r2(boa), custoKm: r2(custoKm), base: custoKm > 0 ? (daMeta ? "meta" : "carro") : "minimo" };
}

/**
 * Quanto vale 1 hora de trabalho da pessoa, líquida. Vale o que ela informou (renda por mês e horas por semana);
 * sem isso, o lucro por hora dos turnos do modo motorista (só com pelo menos 2 h trabalhadas, para não chutar).
 */
export function valorDaHora(hora, r30) {
  const renda = Number(hora?.renda) || 0, hs = Number(hora?.horasSemana) || 0;
  if (renda > 0 && hs > 0 && hs <= 100) return { valor: r2(renda / ((hs * 52) / 12)), origem: "informado" };
  if (r30 && r30.ms >= 7200000 && r30.lucroPorHora > 0) return { valor: r30.lucroPorHora, origem: "turnos" };
  return null;
}

/** Quanto tempo de trabalho um valor custa: "42 min", "2h30" ou "41 h". Sem valor da hora, devolve null. */
export function horasDeTrabalho(valor, vh) {
  const v = Number(valor) || 0, h = Number(vh) || 0;
  if (!(v > 0) || !(h > 0)) return null;
  const min = Math.round((v / h) * 60);
  if (min < 1) return "menos de 1 min";
  if (min < 60) return `${min} min`;
  const horas = min / 60;
  return horas >= 10 ? `${Math.round(horas)} h` : `${Math.floor(min / 60)}h${pad(min % 60)}`;
}

/**
 * Quanto tempo falta para a meta no ritmo da pessoa (ganho por hora dos últimos 30 dias, de ritmoHistorico): "umas 4 horas".
 * Sem ritmo ainda (menos de dois dias rodados), ou quando não cabe num dia (mais de 14 h), vazio: melhor calar do que assustar.
 */
export function tempoDaMeta(falta, porHora) {
  const f = Number(falta) || 0, r = Number(porHora) || 0;
  if (!(f > 0) || !(r > 0)) return "";
  const h = f / r;
  if (h > 14) return "";
  return h < 0.75 ? "menos de 1 hora" : h < 1.5 ? "cerca de 1 hora" : `umas ${Math.round(h)} horas`;
}

/** Quanto cada aplicativo rendeu no período, do maior para o menor, com a parte de cada um no total. */
/** Os últimos `n` dias até `ate` ("AAAA-MM-DD"), do mais antigo ao mais novo: ganho e lucro de cada dia (zero no dia sem turno). */
export function ganhosPorDia(turnos, ate, veic, n = 7) {
  const [a, m, d] = ate.split("-").map(Number), dias = [];
  for (let i = n - 1; i >= 0; i--) { const dt = new Date(a, m - 1, d - i); dias.push(isoLocal(dt.getTime())); }
  return dias.map((iso) => { const r = resumoTurnos(turnos, iso, iso, veic); return { iso, ganho: r.ganho, lucro: r.lucro, n: r.n }; });
}

export function ganhoPorApp(turnos, de, ate) {
  const por = {}, viagens = {};
  fatiaTurnos(turnos).filter((t) => t.fim && diaDoTurno(t) >= de && diaDoTurno(t) <= ate).forEach((t) => {
    for (const [k, v] of Object.entries(t.apps || {})) if (Number(v) > 0) por[k] = r2((por[k] || 0) + Number(v));
    for (const [k, v] of Object.entries(t.viagensApp || {})) if (Number(v) > 0) viagens[k] = (viagens[k] || 0) + Number(v);
  });
  const total = r2(Object.values(por).reduce((a, b) => a + b, 0));
  return Object.entries(por).map(([app, ganho]) => ({ app, ganho, pct: total > 0 ? Math.round((ganho / total) * 100) : 0, viagens: viagens[app] || 0, porViagem: viagens[app] ? r2(ganho / viagens[app]) : null })).sort((a, b) => b.ganho - a.ganho);
}

/** O dia da semana em que a hora rendeu mais (precisa de pelo menos 2 dias diferentes para comparar). Devolve { dia: 0..6, ganhoPorHora } ou null. */
export function melhorDiaDaSemana(turnos, de, ate) {
  const por = new Map();
  fatiaTurnos(turnos).filter((t) => t.fim && diaDoTurno(t) >= de && diaDoTurno(t) <= ate).forEach((t) => {
    const d = data(diaDoTurno(t)).getDay(), a = por.get(d) || { ganho: 0, ms: 0, datas: new Set() };
    a.ganho += ganhoDoTurno(t); a.ms += duracaoMs(t); a.datas.add(diaDoTurno(t)); por.set(d, a);
  });
  const cand = [...por.entries()].filter(([, a]) => a.ms >= 3600000).map(([dia, a]) => ({ dia, ganhoPorHora: r2(a.ganho / (a.ms / 3600000)) })).sort((x, y) => y.ganhoPorHora - x.ganhoPorHora);
  return cand.length >= 2 ? cand[0] : null;
}

/**
 * O ritmo real de quem roda: a média dos dias trabalhados nos últimos `janela` dias (turnos encerrados, agrupados por dia).
 * É com isso que a meta é conferida: um número só serve se a pessoa consegue chegar nele.
 */
export function ritmoHistorico(turnos, ate, janela = 30) {
  const ini = isoLocal(new Date(`${ate}T12:00:00`).getTime() - (janela - 1) * 864e5);
  const por = new Map();
  fatiaTurnos(turnos).filter((t) => t.fim && diaDoTurno(t) >= ini && diaDoTurno(t) <= ate).forEach((t) => {
    const d = diaDoTurno(t), a = por.get(d) || { ganho: 0, ms: 0, gh: 0 }; a.ganho += ganhoDoTurno(t); a.ms += duracaoMs(t); if (duracaoMs(t) > 0) a.gh += ganhoDoTurno(t); por.set(d, a);
  });
  const dias = [...por.values()].filter((a) => a.ganho > 0);
  if (dias.length < 2) return null;
  const ganho = dias.reduce((s, a) => s + a.ganho, 0), ms = dias.reduce((s, a) => s + a.ms, 0), gh = dias.reduce((s, a) => s + a.gh, 0);
  return { dias: dias.length, ganhoMedioDia: r2(ganho / dias.length), melhorDia: r2(Math.max(...dias.map((a) => a.ganho))), ganhoPorHora: ms > 0 ? r2(gh / (ms / 3600000)) : null };
}

/**
 * Quanto as corridas do resto do mês devem trazer: a média dos dias rodados vezes os dias de trabalho que faltam.
 * Com jornada hoje, a conta começa amanhã. Sem pelo menos dois dias rodados no último mês, não há base: fica em zero.
 */
export function corridasPrevistas(turnos, hoje, diasSemana = 6) {
  const ritmo = ritmoHistorico(turnos, hoje); if (!ritmo) return { valor: 0, dias: 0, porDia: 0 };
  const [a, m, d] = hoje.split("-").map(Number), fim = new Date(a, m, 0).getDate(), rodouHoje = fatiaTurnos(turnos).some((t) => t.fim && diaDoTurno(t) === hoje);
  const dias = Math.ceil(((fim - d + (rodouHoje ? 0 : 1)) * Math.max(1, Math.min(7, Number(diasSemana) || 6))) / 7);
  return { valor: r2(dias * ritmo.ganhoMedioDia), dias, porDia: ritmo.ganhoMedioDia };
}

/**
 * A meta do dia cabe no seu ritmo? Compara o bruto por dia que a meta pede com a média e o melhor dia da pessoa.
 *  ok: até 10% acima da média · puxado: acima da média, mas dentro do melhor dia · fora: acima do melhor dia · sem-historico: poucos turnos.
 * Também diz quanto sobraria até o fim do mês no ritmo atual (líquido = bruto médio menos o que o carro gasta por dia).
 */
export function alcanceDaMeta({ meta, hist, custoDia = 0 }) {
  if (!meta || meta.coberto || !(meta.brutoDia > 0)) return { nivel: "coberta" };
  if (!hist) return { nivel: "sem-historico" };
  const nivel = meta.brutoDia <= hist.ganhoMedioDia * 1.1 ? "ok" : meta.brutoDia <= hist.melhorDia ? "puxado" : "fora";
  const liquidoMedioDia = r2(hist.ganhoMedioDia - (custoDia || 0)), projeta = r2(Math.max(0, liquidoMedioDia) * meta.dias);
  return { nivel, liquidoMedioDia, projeta, faltaAinda: r2(Math.max(0, meta.falta - projeta)) };
}

/**
 * Quantos km por mês a pessoa realmente roda, pelos turnos dos últimos 30 dias. Só com pelo menos 14 dias de uso (antes disso, o número engana).
 * Serve para atualizar o "Meu carro ou moto" quando ela passa a rodar mais ou menos do que informou. Arredonda de 10 em 10 km.
 */
export function kmRealPorMes(turnos, ate) {
  const t = fatiaTurnos(turnos).filter((x) => x.fim && Number(x.km) > 0 && diaDoTurno(x) <= ate);
  if (!t.length) return null;
  const dia = (iso) => new Date(`${iso}T12:00:00`).getTime(), primeiro = diaDeTrabalho(Math.min(...t.map((x) => x.ini)));
  const dias = Math.min(30, Math.round((dia(ate) - dia(primeiro)) / 864e5) + 1);
  if (dias < 14) return null;
  const ini = isoLocal(dia(ate) - 29 * 864e5), total = t.filter((x) => diaDoTurno(x) >= ini).reduce((s2, x) => s2 + Number(x.km), 0);
  return Math.round(((total / dias) * 30) / 10) * 10;
}

/** O ganho por km da jornada em andamento contra o mínimo por km da pessoa.
 *  folga: quanto o ganho está acima do que o mínimo pediria para esses km. Com folga F, uma corrida pode pagar até F a menos
 *  que o mínimo dela e a média da jornada continua no mínimo. falta: o que falta para a média chegar no mínimo. */
export function ganhoPorKmAgora({ ganho, km, minimoKm }) {
  const g = Number(ganho), k = Number(km), min = Number(minimoKm);
  if (!(g > 0) || !(k > 0)) return null;
  const porKm = r2(g / k);
  if (!(min > 0)) return { porKm, minimo: 0, veredito: null, folga: 0, falta: 0 };
  const dif = r2(g - min * k);
  return { porKm, minimo: r2(min), veredito: dif >= 0 ? "acima" : "abaixo", folga: dif >= 0 ? dif : 0, falta: dif < 0 ? -dif : 0 };
}
/** O ganho de cada app informado na jornada, limpo: só apps conhecidos e valores positivos. */
export function limpaGanhosPorApp(o) {
  const ok = new Set(APPS.map(([k]) => k)), r = {};
  for (const [k, v] of Object.entries(o || {})) if (ok.has(k) && Number(v) > 0 && Number(v) < 1e7) r[k] = r2(v);
  return r;
}

/** O que sai do bolso a cada km e vira lançamento: combustível, estacionamento e pedágio (a manutenção e os pneus não entram: o app não os vê como gasto lançado). */
export function custoLancavelPorKm(veic) {
  const km = Number(veic?.kmMes), r = custoDoVeiculo(veic);
  if (!r || !(km > 0)) return null;
  const v = r.partes.filter((p) => ["comb", "outros"].includes(p.k)).reduce((t, p) => t + p.valor, 0);
  return v > 0 ? Math.round((v / km) * 10000) / 10000 : null;
}
/** Gasto lançado que já está no custo por km do carro: combustível, pedágio e estacionamento. */
export const ehGastoDoVeiculo = (x) => x.tipo === "Despesa" && /combust|gasolin|[aá]lcool|etanol|abastec|ped[aá]gio|estacion/i.test(`${x.categoria || ""} ${x.descricao || ""}`);
/**
 * Abastecer não pode aumentar a meta: o combustível já está no custo por km (que a meta soma por dia rodado).
 * Em vez do que saiu do caixa, o carro conta pelo que foi rodado: ajuste = o que foi lançado no mês (até hoje) menos os km rodados antes de hoje vezes o custo por km.
 * Positivo: o que já foi pago adianta os próximos km (a meta diminui). Negativo: rodou mais do que abasteceu (a meta sobe).
 * Dia de jornada sem km informado usa `kmDiaEstimado`. Sem o "Meu carro ou moto" preenchido, não ajusta (custoKm 0).
 */
export function ajusteDoVeiculo({ lancamentos, turnos, veic, hoje, kmDiaEstimado = 0 }) {
  const custoKm = custoLancavelPorKm(veic);
  if (!custoKm) return { ajuste: 0, lancado: 0, km: 0, rodado: 0, custoKm: 0 };
  const mes = String(hoje).slice(0, 7);
  const lancado = r2((lancamentos || []).filter((x) => ehGastoDoVeiculo(x) && String(x.data).slice(0, 7) === mes && String(x.data).slice(0, 10) <= hoje).reduce((t, x) => t + (Number(x.valor) || 0), 0));
  const por = new Map();
  fatiaTurnos(turnos).filter((t) => t.fim && diaDoTurno(t).slice(0, 7) === mes && diaDoTurno(t) < hoje).forEach((t) => { const d = diaDoTurno(t); por.set(d, (por.get(d) || 0) + (Number(t.km) > 0 ? Number(t.km) : 0)); });
  const km = r2([...por.values()].reduce((s, v) => s + (v > 0 ? v : kmDiaEstimado), 0)), rodado = r2(km * custoKm);
  return { ajuste: r2(lancado - rodado), lancado, km, rodado, custoKm };
}

/**
 * Os dias dos últimos `n` dias (sem contar hoje) em que não há ganho lançado: nenhuma jornada encerrada com ganho naquele dia.
 * Do mais antigo para o mais novo. É a lista de "dias que faltaram" para lançar de uma vez, sem procurar no calendário.
 * O motorista que folga num dia vê esse dia também: a tela deixa claro que só lança quem rodou.
 */
export function diasSemGanho(turnos, hoje, n = 7) {
  const com = new Set(fatiaTurnos(turnos).filter((t) => t.fim && ganhoDoTurno(t._de || t) > 0 && rodouNoDia(t)).map((t) => diaDoTurno(t)));
  const [a, m, d] = hoje.split("-").map(Number), dias = [];
  for (let i = n; i >= 1; i--) { const iso = isoLocal(new Date(a, m - 1, d - i, 12).getTime()); if (!com.has(iso)) dias.push(iso); }
  return dias;
}

/** A partir de quantas horas parada uma jornada pausada parece esquecida, e de quantas horas aberta uma rodando. */
export const HORAS_PAUSA_ESQUECIDA = 6;
export const HORAS_ABERTA_ESQUECIDA = 16;
/**
 * A jornada ficou aberta por engano? Pausada há muito tempo ou aberta há mais horas do que alguém roda num dia.
 * Devolve { tipo: "pausada" | "aberta", horas } ou null. Na pausada as horas são as da pausa; na aberta, desde o começo.
 */
/** Um turno só por jornada. Repetido: fica o mais curto (o outro nasceu de uma jornada velha que voltava aberta). */
export function semTurnoRepetido(turnos) {
  const por = new Map(); let rep = false;
  for (const t of turnos) { const v = t?.id ? por.get(t.id) : null; if (!v) { por.set(t?.id || por.size, t); continue; } rep = true; if (Number(t.fim) > 0 && !(Number(v.fim) <= Number(t.fim))) por.set(t.id, t); }
  return rep ? [...por.values()] : turnos;
}
/** O turno que a conta já tem desta jornada, quando o fim de agora daria mais de 24 horas: a jornada já estava encerrada, e vale o de lá. */
export const turnoQueJaValia = (turnos, turno) => (turno.fim - turno.ini > 24 * 3600000 && turnos.find((t) => t.id === turno.id && Number(t.fim) > 0 && t.fim <= turno.fim)) || null;
export function jornadaEsquecida(a, agora = Date.now()) {
  if (!a?.ini) return null;
  const h = 3600000, parada = a.pausaIni ? agora - a.pausaIni : 0;
  if (parada >= HORAS_PAUSA_ESQUECIDA * h) return { tipo: "pausada", horas: Math.floor(parada / h) };
  if (!a.pausaIni && agora - a.ini >= HORAS_ABERTA_ESQUECIDA * h) return { tipo: "aberta", horas: Math.floor((agora - a.ini) / h) };
  return null;
}

/* ---------- Jornada esquecida: perguntar antes de encerrar (nunca encerra sozinho) ---------- */
/** Jornada rodando há mais que isto: ao abrir o app, o app pergunta. E depois de uma pergunta, só volta a perguntar passadas 2 horas. */
export const HORAS_PERGUNTA_LONGA = 14;
export const SILENCIO_PERGUNTA_MS = 2 * 3600000;
/** "HH:MM" de um instante, na hora do aparelho. */
export const horaDoFim = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
/**
 * O fim de jornada que o app Android informou (ms do último uso do Uber/99) vale? Tem que ser número, depois do início e não no futuro.
 * Devolve o fim em ms ou null (aí a conta usa o agora).
 */
export function fimInformado(fimj, ini, agora = Date.now()) {
  if (fimj === null || fimj === undefined || (typeof fimj === "string" && !/^\d+$/.test(fimj.trim()))) return null;
  const n = Number(fimj);
  return Number.isFinite(n) && n > Number(ini) && n <= agora ? Math.round(n) : null;
}
/** O fim a usar ao encerrar: o pedido, se valer; senão o agora. */
export const fimDaJornada = (fimPedido, ini, agora = Date.now()) => fimInformado(fimPedido, ini, agora) ?? agora;
/** Tempo de pausa até o fim: o que já foi somado mais a pausa aberta (só até o fim; se o fim veio antes de a pausa começar, ela não conta). */
export const pausadoAteOFim = (a, fim) => Math.min(Math.max(0, fim - Number(a?.ini || 0)), Math.round((Number(a?.pausado) > 0 ? Number(a.pausado) : 0) + (a?.pausaIni ? Math.max(0, fim - a.pausaIni) : 0)));
/**
 * Deve perguntar? origem "android" (tocou na notificação: sempre pergunta, se houver jornada) ou "longa" (abriu o app com jornada de mais de 14 horas:
 * só se ainda não perguntou nesta abertura e se a última pergunta foi há mais de 2 horas).
 * Devolve null (não pergunta) ou { origem, fim, agora, hora, texto, botaoEncerra, botaoSegue }.
 */
export function perguntaDoFim({ ativo, agora = Date.now(), origem = "longa", fimj = null, ultimaPergunta = 0, jaPerguntouNestaAbertura = false } = {}) {
  if (!ativo?.ini) return null;
  if (origem === "ontem") {   // v372: a jornada começou num dia de trabalho que já passou (corte das 04:00) e ninguém mexeu nela há um tempo
    if (jaPerguntouNestaAbertura || diaDeTrabalho(ativo.ini) === diaDeTrabalho(agora)) return null;
    if (Number(ultimaPergunta) > 0 && agora - Number(ultimaPergunta) < SILENCIO_PERGUNTA_MS && agora >= Number(ultimaPergunta)) return null;
    const ult = ultimaAtividade(ativo, agora), parada = agora - (ult || Number(ativo.ini));
    if (parada < (ult ? MIN_PARADA_PARA_PERGUNTAR : 6 * 3600000)) return null;   // anotou há pouco (ou saiu há pouco): a pessoa ainda deve estar rodando
    const dia = (ms) => new Date(ms).toDateString(), quando = (ms) => (dia(ms) === dia(agora) ? "hoje " : dia(ms) === dia(agora - 86400000) ? "ontem " : `em ${String(new Date(ms).getDate()).padStart(2, "0")}/${String(new Date(ms).getMonth() + 1).padStart(2, "0")} `);
    const titulo = "Sua jornada de ontem ainda está aberta";
    if (ult) { const hora = horaDoFim(ult); return { origem, fim: ult, agora: false, hora, titulo, texto: `Ela começou ${quando(ativo.ini)}às ${horaDoFim(ativo.ini)}. A última vez que você anotou ganho ou km foi ${quando(ult)}às ${hora}. Encerrar nesse horário? Se ainda está rodando, toque em Continuar.`, botaoEncerra: `Encerrar às ${hora}`, botaoSegue: "Continuar" }; }
    return { origem, fim: agora, agora: true, hora: horaDoFim(agora), titulo, texto: `Ela começou ${quando(ativo.ini)}às ${horaDoFim(ativo.ini)} e você não anotou nada nela. Encerrar agora? Se ainda está rodando, toque em Continuar.`, botaoEncerra: "Encerrar agora", botaoSegue: "Continuar" };
  }
  if (origem === "longa") {
    const rodando = msAndamento(ativo, agora);
    if (jaPerguntouNestaAbertura || rodando < HORAS_PERGUNTA_LONGA * 3600000) return null;
    if (Number(ultimaPergunta) > 0 && agora - Number(ultimaPergunta) < SILENCIO_PERGUNTA_MS && agora >= Number(ultimaPergunta)) return null;
    const h = Math.floor(rodando / 3600000), ult = ultimaAtividade(ativo, agora);
    if (ult && agora - ult >= 3 * 3600000) {   // anotou ganho ou km há horas: é a hora provável do fim (a pessoa confere e pode continuar)
      const hora = horaDoFim(ult);
      return { origem, fim: ult, agora: false, hora, titulo: "Esqueceu a jornada aberta?", texto: `Ela está aberta há ${h} horas. A última vez que você anotou ganho ou km foi às ${hora}. Encerrar nesse horário? Se ainda estava rodando, toque em Continuar.`, botaoEncerra: `Encerrar às ${hora}`, botaoSegue: "Continuar" };
    }
    return { origem, fim: agora, agora: true, hora: horaDoFim(agora), titulo: "Esqueceu a jornada aberta?", texto: `Ela está aberta há ${h} horas. Encerrar agora?`, botaoEncerra: "Encerrar agora", botaoSegue: "Continuar" };
  }
  const fim = fimInformado(fimj, ativo.ini, agora);
  if (fim === null) return { origem, fim: agora, agora: true, hora: horaDoFim(agora), titulo: "Parou de rodar?", texto: "Você parou de usar o Uber e o 99. Encerrar a jornada agora?", botaoEncerra: "Encerrar agora", botaoSegue: "Continuar jornada" };
  const dia = (ms) => new Date(ms).toDateString(), d = new Date(fim), hora = horaDoFim(fim);
  const quando = dia(fim) === dia(agora) ? "" : dia(fim) === dia(agora - 86400000) ? "ontem " : `em ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} `;
  return { origem, fim, agora: false, hora, titulo: "Parou de rodar?", texto: `Você parou de usar o Uber e o 99 ${quando}às ${hora}. Encerrar a jornada nesse horário?`, botaoEncerra: `Encerrar às ${hora}`, botaoSegue: "Continuar jornada" };
}


/* ---------- Rodízio de São Paulo pela placa ---------- */
/** Dia da semana (0 = domingo) → finais de placa que não circulam. Segunda 1 e 2, terça 3 e 4, quarta 5 e 6, quinta 7 e 8, sexta 9 e 0. */
export const RODIZIO_SP = { 1: [1, 2], 2: [3, 4], 3: [5, 6], 4: [7, 8], 5: [9, 0] };
export const HORARIO_RODIZIO = "das 7h às 10h e das 17h às 20h";
const finalValido = (f) => (/^[0-9]$/.test(String(f ?? "").trim()) ? Number(String(f).trim()) : null);
const diaDaSemanaISO = (iso) => new Date(`${iso}T12:00:00`).getDay();
/** O carro está no rodízio nesse dia? (Não considera feriado nem a suspensão de fim de ano.) */
export function rodizioNoDia(final, iso) {
  const f = finalValido(final); if (f === null || !/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return false;
  return (RODIZIO_SP[diaDaSemanaISO(iso)] || []).includes(f);
}
/** Dentro de um dos dois horários do rodízio, agora? */
export function rodizioAgora(final, agora = new Date()) {
  if (!rodizioNoDia(final, isoLocal(agora.getTime()))) return false;
  const h = agora.getHours() + agora.getMinutes() / 60; return (h >= 7 && h < 10) || (h >= 17 && h < 20);
}
/** A frase do dia: hoje é rodízio, amanhã é rodízio (rode mais hoje) ou nada. */
export function avisoDeRodizio(final, hojeISO) {
  if (finalValido(final) === null) return null;
  if (rodizioNoDia(final, hojeISO)) return { quando: "hoje", texto: `Hoje é rodízio do seu carro: não rode ${HORARIO_RODIZIO}.` };
  const amanha = isoLocal(new Date(`${hojeISO}T12:00:00`).getTime() + 864e5);
  if (rodizioNoDia(final, amanha)) return { quando: "amanha", texto: `Amanhã é rodízio do seu carro (${HORARIO_RODIZIO}). Se não for rodar, aproveite para rodar mais hoje.` };
  return null;
}

/**
 * As faixas de corrida que o próprio motorista escolhe: "ruim abaixo de" (o mínimo por km), "boa a partir de" e,
 * se quiser, um mínimo por hora. O que ele não preencher fica com a sugestão do app (`auto`, de regraDeAceite).
 * O aviso compara o mínimo escolhido com o custo do carro por km: abaixo do custo, cada km rodado dá prejuízo.
 * @returns {{minimo:number, boa:number, custoKm:number, base:string, minimoHora:number, pessoal:boolean, sugestao:{minimo:number, boa:number}, aviso:null|{nivel:"prejuizo"|"apertado", texto:string}}}
 */
export function faixasDaCorrida(auto, pessoal = {}) {
  const n = (v) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? r2(x) : 0; };
  const ruim = n(pessoal?.km?.ruim ?? pessoal?.ruim), boaP = n(pessoal?.km?.otima ?? pessoal?.boa), hora = n(typeof pessoal?.hora === "object" ? pessoal.hora.ruim : pessoal?.hora), custoKm = Number(auto?.custoKm) || 0;   // aceita o formato novo (km/hora/min) e o antigo
  // Os números de km saem de faixasDasMedidas: a mesma conta do Leitor de corridas, do cartão da oferta e da bolinha.
  const km = faixasDasMedidas(auto, pessoal).km, minimo = km.ruim, boa = km.otima;
  let aviso = null;
  if (custoKm > 0 && ruim > 0 && ruim < custoKm) aviso = { nivel: "prejuizo", texto: `Seu mínimo (${brlP(ruim)} por km) está abaixo do que o carro custa (${brlP(custoKm)} por km). Nessas corridas você paga para rodar.` };
  else if (custoKm > 0 && ruim > 0 && ruim < r2(custoKm + 0.3)) aviso = { nivel: "apertado", texto: `Seu mínimo sobra só ${brlP(r2(ruim - custoKm))} por km depois do custo do carro (${brlP(custoKm)}). Vale subir um pouco.` };
  return { ...auto, minimo, boa: r2(boa), minimoHora: hora, pessoal: !!(ruim || boaP || hora), sugestao: { minimo: auto.minimo, boa: auto.boa }, aviso };
}
const brlP = (v) => `R$ ${Number(v).toFixed(2).replace(".", ",")}`;
/** As medidas da corrida, na ordem em que aparecem no Leitor de corridas. */
export const MEDIDAS_DA_CORRIDA = [["km", "por km"], ["hora", "por hora"], ["min", "por minuto"]];
/**
 * As faixas em palavras simples, para mostrar (sem editar) em qualquer tela: "Boa: a partir de R$ 2,00 por km" e "Ruim: até R$ 1,76 por km".
 * Recebe o resultado de faixasDasMedidas. `curto` é a linha de uma tela que só mostra o valor e leva ao Leitor de corridas.
 */
export function faixasEmTexto(fx) {
  const out = {};
  for (const [k, por] of MEDIDAS_DA_CORRIDA) out[k] = { boa: `a partir de ${brlP(fx[k].otima)} ${por}`, ruim: `até ${brlP(fx[k].ruim)} ${por}` };
  return { ...out, curto: `Boa a partir de ${brlP(fx.km.otima)} por km, ruim até ${brlP(fx.km.ruim)}` };
}

/**
 * As peças que o motorista acompanha pelo km do painel, com o intervalo de troca mais comum em carro de passeio.
 * São referências: cada motorista ajusta o intervalo do próprio carro (manual do fabricante).
 */
export const PECAS_DO_CARRO = [
  { id: "oleo", nome: "Óleo do motor", cada: 10000 },
  { id: "filtroAr", nome: "Filtro de ar", cada: 15000 },
  { id: "pastilhas", nome: "Pastilhas de freio", cada: 30000 },
  { id: "alinhamento", nome: "Alinhamento e rodízio", cada: 10000 },
  { id: "pneus", nome: "Pneus", cada: 50000 },
  { id: "velas", nome: "Velas e bobinas", cada: 40000 },
  { id: "amortecedores", nome: "Amortecedores", cada: 60000 },
  { id: "correia", nome: "Correia dentada", cada: 60000 },
  { id: "filtroComb", nome: "Filtro de combustível", cada: 10000 },
  { id: "filtroCabine", nome: "Filtro do ar-condicionado", cada: 15000 },
];
/** Os combustíveis da ficha do carro, na ordem em que aparecem para escolher. */
export const COMBUSTIVEIS = [["flex", "Flex"], ["gasolina", "Gasolina"], ["etanol", "Etanol"], ["gnv", "GNV"], ["hibrido", "Híbrido"], ["eletrico", "Elétrico"]];
/** Carro elétrico não tem motor a combustão: sem óleo do motor, filtro de ar do motor, velas, correia dentada nem filtro de combustível. */
const SO_COMBUSTAO = ["oleo", "filtroAr", "velas", "correia", "filtroComb"];
/** As peças que fazem sentido para o combustível do carro (sem combustível escolhido, todas). */
export const pecasDoVeiculo = (combustivel = "") => (combustivel === "eletrico" ? PECAS_DO_CARRO.filter((p) => !SO_COMBUSTAO.includes(p.id)) : PECAS_DO_CARRO);
/**
 * A ficha do carro limpa: marca, modelo, ano (de 1950 ao ano que vem) e combustível (um dos COMBUSTIVEIS).
 * O que vier errado fica vazio. `anoAtual` serve para o teste não depender do relógio.
 */
export function fichaDoCarro(f = {}, anoAtual = new Date().getFullYear()) {
  const txt = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 30), ano = Math.round(Number(f?.ano)) || 0;
  return { marca: txt(f?.marca), modelo: txt(f?.modelo), ano: ano >= 1950 && ano <= anoAtual + 1 ? ano : null, combustivel: COMBUSTIVEIS.some(([k]) => k === f?.combustivel) ? f.combustivel : "" };
}
/** A ficha numa linha: "Fiat Argo 2021 · Flex". Sem nada preenchido, "". */
export function fichaEmTexto(f = {}) {
  const x = fichaDoCarro(f, 9999), nome = [x.marca, x.modelo, x.ano].filter(Boolean).join(" "), comb = (COMBUSTIVEIS.find(([k]) => k === x.combustivel) || [])[1] || "";
  return [nome, comb].filter(Boolean).join(" · ");
}
/**
 * A saúde do carro pelo km do painel: para cada peça anotada, quanto já rodou desde a troca, quanto falta e a parte
 * da vida útil que ainda sobra (de 100% logo após a troca a 0% no km da próxima). "perto" com 10% ou menos (ou 1.000 km),
 * "passou" quando já passou. O óleo usa o que já estava anotado na troca de óleo (oleoKm / oleoCada).
 * Geral = a média do que sobra nas peças anotadas (null sem nenhuma).
 * rodou = os km andados desde a troca; usado = rodou / intervalo (de 0 logo após a troca a 1 no km da próxima, para a barra).
 * `combustivel` tira as peças que o carro não tem (elétrico: sem óleo, velas, correia...).
 * @returns {{itens:{id:string,nome:string,cada:number,km:number|null,rodou:number|null,usado:number|null,falta:number|null,resta:number|null,nivel:"ok"|"perto"|"passou"|"sem"}[], geral:number|null, atencao:number, emDia:number, perto:number, passou:number}}
 */
export function saudeDoCarro(odo, painel = {}, combustivel = "") {
  odo = Number(odo) || 0;
  const anot = painel?.pecas || {};
  const itens = pecasDoVeiculo(combustivel).map((p) => {
    const a = p.id === "oleo" ? { km: painel?.oleoKm, cada: painel?.oleoCada } : anot[p.id] || {};
    const km = Number(a.km) || 0, cada = Number(a.cada) || p.cada;
    if (!(km > 0) || !(odo > 0)) return { id: p.id, nome: p.nome, cada, km: km || null, rodou: null, usado: null, falta: null, resta: null, nivel: "sem" };
    const falta = km + cada - odo, resta = Math.max(0, Math.min(1, falta / cada)), rodou = Math.max(0, odo - km);
    return { id: p.id, nome: p.nome, cada, km, rodou, usado: r2(Math.min(1, rodou / cada)), falta, resta: r2(resta), nivel: falta <= 0 ? "passou" : falta <= Math.max(1000, cada * 0.1) ? "perto" : "ok" };
  });
  const com = itens.filter((x) => x.resta !== null), conta = (n) => itens.filter((x) => x.nivel === n).length;
  return { itens, geral: com.length ? Math.round((com.reduce((t, x) => t + x.resta, 0) / com.length) * 100) : null, atencao: conta("perto") + conta("passou"), emDia: conta("ok"), perto: conta("perto"), passou: conta("passou") };
}

/* ======================= metas do dia, da semana, do mês e do ano =======================
   A meta do dia é a de sempre (a recomendada pelas contas ou a que o motorista escolheu). As da semana, do mês e do ano
   são do motorista; enquanto ele não escolhe, o app calcula todas do mesmo jeito:
   o que já fez no período até ontem + a meta do dia × os dias de trabalho que faltam (contando hoje).
   Assim, quem cumpre a meta do dia cumpre a da semana, a do mês e a do ano, e o "por dia" que falta é a própria meta do dia.
   "Feito" é o que caiu nos apps (jornadas encerradas) mais o que foi lançado na jornada aberta (`parcial`), que conta hoje. */
export const PERIODOS_DA_META = [["dia", "Diária"], ["semana", "Semanal"], ["mes", "Mensal"]];
/** Dias de trabalho num trecho de `dias` corridos para quem roda `diasSemana` por semana (pelo menos 1). Mesma conta da meta do dia. */
export const diasDeTrabalho = (dias, diasSemana = 6) => Math.max(1, Math.ceil((Math.max(1, dias) * Math.max(1, Math.min(7, diasSemana))) / 7));
const diasEntreIso = (a, b) => Math.round((data(b) - data(a)) / 864e5) + 1;   // contando as duas pontas
/**
 * @param {{turnos:object[], hoje:string, metaDia?:number, metaDiaPropria?:boolean, parcial?:number, diasSemana?:number, proprias?:{semana?:number, mes?:number, ano?:number}}} o
 * @returns {{dia:object, semana:object, mes:object, ano:object}} cada um com
 *   { per, de, ate, feito, antes, meta, propria, pct, barra, falta, bateu, diasFaltam, porDia }.
 *   antes = o feito até ontem; meta = 0 quando não há meta (contas cobertas sem meta escolhida).
 */
export function metasDoMotorista({ turnos = [], hoje, metaDia = 0, metaDiaPropria = false, parcial = 0, diasSemana = 6, proprias = {} } = {}) {
  const ds = Math.max(1, Math.min(7, Math.round(Number(diasSemana)) || 6)), md = r2(Math.max(0, Number(metaDia) || 0)), pr = (k) => (Number(proprias?.[k]) > 0 ? r2(Number(proprias[k])) : 0);
  const ontem = andaPeriodo("dia", hoje, -1), feitoNoDia = r2(resumoTurnos(turnos, hoje, hoje).ganho + Math.max(0, Number(parcial) || 0));
  const um = (per) => {
    const { de, ate } = periodoDe(per, hoje), antes = per === "dia" || de > ontem ? 0 : resumoTurnos(turnos, de, ontem).ganho, feito = r2(antes + feitoNoDia);
    const diasFaltam = per === "dia" ? 1 : diasDeTrabalho(diasEntreIso(hoje, ate), ds), propria = per === "dia" ? Boolean(metaDiaPropria) && md > 0 : pr(per) > 0;
    const meta = per === "dia" ? md : pr(per) || (md > 0 ? r2(antes + md * diasFaltam) : 0);
    const falta = r2(Math.max(0, meta - feito)), pct = meta > 0 ? Math.round((feito / meta) * 100) : null;
    return { per, de, ate, feito, antes, meta, propria, pct, barra: pct === null ? 0 : Math.min(100, pct), falta, bateu: meta > 0 && feito >= meta, diasFaltam, porDia: meta > 0 && falta > 0 ? r2(falta / diasFaltam) : 0 };
  };
  return { dia: um("dia"), semana: um("semana"), mes: um("mes"), ano: um("ano") };
}
/** Anota o dia em que a meta do dia foi batida (uma vez por dia, só com meta de verdade). Devolve a mesma lista se nada mudou. */
export function anotaMetaBatida(batidas = [], iso, feito, meta) {
  const l = Array.isArray(batidas) ? batidas : [];
  if (!(Number(meta) > 0) || !(Number(feito) >= Number(meta)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso)) || l.includes(iso)) return l;
  return [...l, iso].sort().slice(-1000);
}

/* ======================= nível e medalhas do motorista =======================
   Os pontos vêm do trabalho que o app já conhece: dias rodados, metas do dia batidas e km rodados.
   Nada é cobrança: o nível só sobe. Nomes próprios do app (marchas do carro). */
export const PONTOS_DO_NIVEL = { dia: 10, meta: 20, kmPorPonto: 50 };
export const NIVEIS_MOTORISTA = [
  { n: 1, nome: "Primeira marcha", de: 0 },
  { n: 2, nome: "Segunda marcha", de: 100 },
  { n: 3, nome: "Terceira marcha", de: 400 },
  { n: 4, nome: "Quarta marcha", de: 1200 },
  { n: 5, nome: "Quinta marcha", de: 3000 },
  { n: 6, nome: "Estrada aberta", de: 6000 },
  { n: 7, nome: "Lenda da estrada", de: 10000 },
];
/** Os números do trabalho: dias rodados (com ganho ou km), km somados, metas batidas e a maior sequência de dias seguidos rodando. */
export function trabalhoDoMotorista(turnos = [], batidas = []) {
  const dias = [...new Set(fatiaTurnos(turnos).filter((t) => t.fim && rodouNoDia(t) && (ganhoDoTurno(t._de || t) > 0 || Number(t.km) > 0)).map((t) => diaDoTurno(t)))].sort();
  let seq = 0, atual = 0, ant = null;
  for (const d of dias) { atual = ant && diasEntreIso(ant, d) === 2 ? atual + 1 : 1; seq = Math.max(seq, atual); ant = d; }
  const km = Math.round((turnos || []).filter((t) => t.fim).reduce((s, t) => s + (Number(t.km) > 0 ? Number(t.km) : 0), 0));
  return { dias: dias.length, km, metas: new Set(Array.isArray(batidas) ? batidas : []).size, seq };
}
/** O nível pelos pontos: em que nível está, quanto falta para o próximo e a barra (0 a 100). No último nível, falta = 0. */
export function nivelDoMotorista(turnos = [], batidas = []) {
  const t = trabalhoDoMotorista(turnos, batidas), P = PONTOS_DO_NIVEL;
  const partes = { dias: t.dias * P.dia, metas: t.metas * P.meta, km: Math.floor(t.km / P.kmPorPonto) }, pontos = partes.dias + partes.metas + partes.km;
  const i = NIVEIS_MOTORISTA.reduce((k, x, j) => (pontos >= x.de ? j : k), 0), atual = NIVEIS_MOTORISTA[i], prox = NIVEIS_MOTORISTA[i + 1] || null;
  return { ...atual, pontos, partes, trabalho: t, proximo: prox, falta: prox ? prox.de - pontos : 0, barra: prox ? Math.round(((pontos - atual.de) / (prox.de - atual.de)) * 100) : 100 };
}
/**
 * As medalhas do motorista, no mesmo formato das conquistas do dinheiro (extras.js): { id, icone, titulo, texto, n, de, feita, unidade? }.
 * `saude` é o resultado de saudeDoCarro: "Carro em dia" pede 3 peças acompanhadas e nenhuma perto ou passada da troca.
 */
export function medalhasDoMotorista(turnos = [], batidas = [], saude = null) {
  const t = trabalhoDoMotorista(turnos, batidas), anotadas = saude ? saude.itens.filter((x) => x.nivel !== "sem").length : 0;
  const K = (id, icone, titulo, texto, n, de, unidade) => ({ id, icone, titulo, texto, n: Math.min(Math.max(0, n), de), de, feita: n >= de, ...(unidade ? { unidade } : {}) });
  return [
    K("mot-jornada1", "carro", "Primeira jornada", "Você rodou e o app contou o seu primeiro dia.", t.dias, 1),
    K("mot-dias30", "carro", "30 dias rodados", "Trinta dias de trabalho anotados no app.", t.dias, 30),
    K("mot-dias100", "carro", "100 dias rodados", "Cem dias de trabalho anotados. Isso é constância.", t.dias, 100),
    K("mot-seq3", "fogo", "3 dias seguidos rodando", "Três dias seguidos de jornada.", t.seq, 3),
    K("mot-seq6", "fogo", "6 dias seguidos rodando", "Uma semana de trabalho inteira, sem falhar um dia.", t.seq, 6),
    K("mot-meta1", "alvo", "Primeira meta do dia batida", "Você fez a meta do dia pela primeira vez.", t.metas, 1),
    K("mot-meta10", "alvo", "10 metas do dia batidas", "Dez dias com a meta do dia cumprida.", t.metas, 10),
    K("mot-meta50", "alvo", "50 metas do dia batidas", "Cinquenta dias com a meta cumprida.", t.metas, 50),
    K("mot-km1k", "rumo", "1.000 km rodados", "Mil quilômetros de jornada anotados.", t.km, 1000, "km"),
    K("mot-km10k", "rumo", "10.000 km rodados", "Dez mil quilômetros de jornada anotados.", t.km, 10000, "km"),
    K("mot-km50k", "rumo", "50.000 km rodados", "Cinquenta mil quilômetros de jornada anotados.", t.km, 50000, "km"),
    K("mot-carro", "ok", "Carro em dia", "Três peças ou mais acompanhadas e nenhuma perto ou passada da troca.", anotadas >= 3 && saude.atencao === 0 ? 1 : 0, 1),
  ];
}

/**
 * Os ganhos que a bolinha leu na tela dos apps ("Uber:223.48;99:27.04" = o total de HOJE que cada app mostra)
 * viram o ganho desta jornada por app: tira o que já foi lançado hoje em jornadas anteriores daquele app.
 * Nunca negativo; app fora da lista vai para "outros". As chaves são as de APPS (uber, 99, indrive…).
 * @returns {{apps:Object<string,number>, total:number}|null}
 */
export function ganhosDaBolha(texto, jaHoje = {}, apps = APPS) {
  const out = {};
  String(texto || "").split(";").forEach((par) => {
    const [a, v] = par.split(":"), valor = Number(v);
    if (!a || !(valor > 0) || valor > 20000) return;
    const q = a.trim().toLowerCase(), nome = (apps.find(([k, n]) => k === q || n.toLowerCase() === q) || ["outros"])[0];   // a chave do app (uber, 99…)
    const daJornada = r2(valor - (Number(jaHoje[nome]) || 0));
    if (daJornada > 0) out[nome] = r2((out[nome] || 0) + daJornada);
  });
  const total = r2(Object.values(out).reduce((t, v) => t + v, 0));
  return total > 0 ? { apps: out, total } : null;
}

/** As três medidas da oferta, cada uma com "ruim abaixo de" e "ótima a partir de". Sem escolha do motorista, estas sugestões (por km vem do custo do carro). */
export const FAIXAS_PADRAO = { hora: { ruim: 35, otima: 50 }, min: { ruim: 0.7, otima: 1 } };
/**
 * As faixas do motorista nas três medidas. Aceita o formato antigo ({ruim, boa, hora} = só por km e um mínimo por hora).
 * km sem escolha: ruim abaixo do mínimo (custo do carro + R$ 1) e ótima a partir da "corrida boa" (auto).
 */
export function faixasDasMedidas(auto = {}, pessoal = {}) {
  const n = (v) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? r2(x) : 0; };
  const p = pessoal || {};
  const par = (v, padrao) => { const ruim = n(v?.ruim) || padrao.ruim; let otima = n(v?.otima) || padrao.otima; if (otima <= ruim) otima = r2(ruim * 1.15); return { ruim, otima }; };
  return {
    km: par({ ruim: p.km?.ruim || p.ruim, otima: p.km?.otima || p.boa }, { ruim: auto.minimo || 1, otima: auto.boa || 2 }),
    hora: par({ ruim: p.hora?.ruim || (typeof p.hora === "number" ? p.hora : 0), otima: p.hora?.otima }, FAIXAS_PADRAO.hora),
    min: par(p.min, FAIXAS_PADRAO.min),
  };
}
/**
 * A nota da oferta: cada medida (por km, por hora, por minuto) fica "ruim" (até o valor ruim, inclusive), "mediana" ou "otima" (a partir do ótimo).
 * A geral: todas ótimas = ótima; todas ruins = ruim; qualquer mistura = mediana (ex.: R$ 1,50/km ruim, mas R$ 60/hora ótima = mediana).
 * Sem minutos, só o por km conta.
 */
export function avaliaOferta({ valor, km, min = 0 }, faixas) {
  valor = Number(valor); km = Number(km); min = Number(min) || 0;
  if (!(valor > 0) || !(km > 0)) return null;
  const cor = (v, f) => (v === null ? null : v <= f.ruim ? "ruim" : v >= f.otima ? "otima" : "mediana");   // "40 por hora ou menos é ruim"
  const porKm = r2(valor / km), porHora = min > 0 ? r2(valor / (min / 60)) : null, porMin = min > 0 ? r2(valor / min) : null;
  const cores = { km: cor(porKm, faixas.km), hora: cor(porHora, faixas.hora), min: cor(porMin, faixas.min) };
  const l = Object.values(cores).filter(Boolean);
  const geral = l.every((c) => c === "otima") ? "otima" : l.every((c) => c === "ruim") ? "ruim" : "mediana";
  return { porKm, porHora, porMin, cores, geral };
}

/**
 * O km do painel lido de uma foto: o número de 4 a 6 dígitos (com ou sem ponto de milhar) mais perto do último km anotado,
 * desde que não seja menor que ele (com folga de 50) nem 20.000 km maior. Sem último km: o maior número plausível.
 * Hodômetro parcial (TRIP), hora e temperatura costumam ter menos dígitos ou ficar fora da faixa.
 */
export function kmDoPainelNoTexto(linhas = [], ultimo = 0) {
  ultimo = Number(ultimo) || 0;
  const nums = [];
  for (const l of linhas) for (const m of String(l).matchAll(/(?<![\d,])(\d{1,3}[.\s]\d{3}|\d{4,6})(?![\d,])/g)) { const v = Number(m[1].replace(/[.\s]/g, "")); if (v >= 1000 && v <= 999999) nums.push(v); }
  if (!nums.length) return null;
  if (!(ultimo > 0)) return Math.max(...nums);
  const ok = nums.filter((v) => v >= ultimo - 50 && v <= ultimo + 20000);
  return ok.length ? ok.reduce((a, b) => (Math.abs(b - ultimo) < Math.abs(a - ultimo) ? b : a)) : null;
}
/** Há quantos dias o km do painel não é anotado (null sem nenhum). Lembrar a cada 3 dias mantém a saúde do carro certa. */
export const diasSemKmDoPainel = (pn, agora = Date.now()) => (pn?.em ? Math.floor((agora - Number(pn.em)) / 864e5) : null);

/* ---------- Painel do topo da Jornada (Hoje, Semana, Mês) e custo das contas por dia de trabalho ---------- */
export const PERIODOS_DO_PAINEL = [["dia", "Hoje"], ["semana", "Semana"], ["mes", "Mês"]];
/**
 * O número grande do topo: faturamento do período, o custo do carro e o lucro (faturamento − custo do carro).
 * Usa a mesma conta (resumoTurnos) do cartão "Nesta semana" e da tela Ganhos, para os números baterem.
 * @returns {{per:string, de:string, ate:string, faturamento:number, custo:number, lucro:number, n:number, km:number, viagens:number, porHora:number|null, porKm:number|null, comCarro:boolean}}
 */
export function painelDoPeriodo(turnos, per, hoje, veic) {
  const p = ["dia", "semana", "mes"].includes(per) ? per : "dia", { de, ate } = periodoDe(p, hoje), r = resumoTurnos(turnos, de, ate, veic);
  return { per: p, de, ate, faturamento: r.ganho, custo: r.custo, lucro: r.lucro, n: r.n, km: r.km, viagens: r.viagens, porHora: r.ms >= 900000 ? r.ganhoPorHora : null, porKm: r.ganhoPorKm, comCarro: r.comCarro };
}
/**
 * A linha fina embaixo do faturamento: o faturamento somado ao longo do período, até hoje.
 * Hoje: cada jornada sobe do começo ao fim dela (o ganho espalhado pelo tempo rodado), entre as primeiras e as últimas horas do dia.
 * Semana e mês: um ponto por dia, de 0 (antes do primeiro dia) até hoje; os dias que ainda vêm ficam sem linha.
 * x vai de 0 a 1 (parte do período); o último v é o faturamento de painelDoPeriodo. null sem faturamento.
 * @returns {{pts:{x:number, v:number}[], total:number}|null}
 */
export function curvaDoFaturamento(turnos, per, hoje) {
  const p = ["dia", "semana", "mes"].includes(per) ? per : "dia", { de, ate } = periodoDe(p, hoje);
  const lista = fatiaTurnos(turnos).filter((t) => t.fim && diaDoTurno(t) >= de && diaDoTurno(t) <= ate);
  const total = r2(lista.reduce((s, t) => s + ganhoDoTurno(t), 0));
  if (!(total > 0)) return null;
  if (p === "dia") {
    const ord = [...lista].sort((a, b) => a.ini - b.ini), ini = ord[0].ini, fim = Math.max(...ord.map((t) => t.fim)), dur = Math.max(1, fim - ini);
    const pts = [{ x: 0, v: 0 }]; let soma = 0;
    ord.forEach((t) => { const x0 = (t.ini - ini) / dur; if (x0 > pts.at(-1).x) pts.push({ x: x0, v: r2(soma) }); soma += ganhoDoTurno(t); pts.push({ x: (t.fim - ini) / dur, v: r2(soma) }); });
    pts[pts.length - 1].v = total;
    return { pts, total };
  }
  const n = Math.round((data(ate) - data(de)) / 864e5) + 1, dias = new Map();
  lista.forEach((t) => { const d = diaDoTurno(t); dias.set(d, (dias.get(d) || 0) + ganhoDoTurno(t)); });
  const pts = [{ x: 0, v: 0 }]; let soma = 0;
  for (let i = 0; i < n; i++) {
    const d0 = data(de), iso = isoLocal(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i).getTime());
    if (iso > hoje) break;
    soma += dias.get(iso) || 0; pts.push({ x: (i + 1) / n, v: r2(soma) });
  }
  pts[pts.length - 1].v = total;
  return { pts, total };
}
/**
 * Quanto as contas do mês custam por dia de trabalho: o total das contas dividido pelos dias que a pessoa roda no mês
 * (os dias do mês na proporção dos dias por semana, como na meta).
 */
export function custoPorDiaDeTrabalho({ contasMes = 0, diasNoMes = 30, diasSemana = 6 } = {}) {
  const dias = diasDeTrabalho(diasNoMes, diasSemana), total = Number(contasMes) > 0 ? r2(Number(contasMes)) : 0;
  return { total, dias, porDia: total > 0 ? r2(total / dias) : 0 };
}

/**
 * O combustível que o carro usa hoje, para a aba da bolinha: preço do litro e km por litro.
 * Com álcool e gasolina preenchidos, fica o mais barato por km (o mesmo critério do custo do carro).
 * @returns {{nome:string, litro:number, kml:number}|null}
 */
export function combustivelUsado(veic = {}) {
  const op = [["Álcool", Number(veic.precoLitro), Number(veic.consumo)], ["Gasolina", Number(veic.precoGas), Number(veic.consumoGas)]]
    .filter(([, l, k]) => l > 0 && k > 0).sort((a, b) => a[1] / a[2] - b[1] / b[2]);
  const usa = op.find(([n]) => n === { alc: "Álcool", gas: "Gasolina" }[veic.usa]); if (usa) op.unshift(usa);   // o que a pessoa põe vale mais que o mais barato
  return op.length ? { nome: op[0][0], litro: op[0][1], kml: op[0][2] } : null;
}

/* ---------- Ganho de antes de começar a jornada, e encerrar sozinho ---------- */
const soGanho = (o) => { const r = {}; for (const [k, v] of Object.entries(o || {})) if (Number(v) > 0) r[k] = r2(v); return r; };
/**
 * O que o app já contou no dia, por app: o ganho dos turnos encerrados e, nos turnos encerrados ainda sem ganho lançado,
 * o que a bolinha leu ou a pessoa anotou (`parcialApps`), que logo entra no extrato. Assim o mesmo dinheiro não é contado duas vezes.
 * `antesDe` e `semId` deixam de fora o próprio turno e os que vieram depois dele.
 */
export function contadoNoDia(turnos, ref, { antesDe = Infinity, semId = null } = {}) {
  // `ref` é o instante de agora (ms): cada app conta pelo próprio corte do dia (Uber 04h, 99 e inDrive meia-noite).
  // Com uma data (AAAA-MM-DD), todos os apps são comparados com essa data.
  const por = {}, doApp = (k) => (typeof ref === "number" ? diaDoApp(k, ref) : ref);
  (turnos || []).filter((t) => t.fim && t.id !== semId && Number(t.ini) < antesDe).forEach((t) => {
    const fonte = somaValores(t.apps) > 0 ? t.apps : t.semGanho ? t.parcialApps : null;
    for (const [k, v] of Object.entries(soGanho(fonte))) {
      const partes = fonte === t.apps ? partesDoApp(t, k) : [{ dia: diaDoGanhoDoApp(t, k), valor: v }];   // v372: o dinheiro de um app pode estar repartido em dois dias
      for (const p of partes) if (p.dia === doApp(k)) por[k] = r2((por[k] || 0) + p.valor);
    }
  });
  return por;
}
/** Os apps que zeraram no meio da jornada (o 99 e o inDrive à meia-noite, o Uber às 04:00): o número que eles mostram agora já não tem o que veio antes. */
export const appsQueViraramODia = (apps, ini, agora) => (Number(ini) > 0 ? (apps || []).filter((k) => diaDoApp(k, Number(ini)) !== diaDoApp(k, agora)) : []);
/**
 * O passo "Você já ganhou algo hoje?" ao iniciar. Cada campo é o total de hoje que o app (Uber, 99…) mostra:
 * começa pelo que o app já contou hoje e, se a bolinha leu mais, pelo que ela leu. `lido` = { uber: 223.48 }.
 * origem: "contado" (já há ganho de hoje), "bolinha" (só a leitura) ou "vazio".
 */
export function passoGanhoDeAntes({ turnos = [], hoje, agora = null, lido = {} } = {}) {
  const contado = contadoNoDia(turnos, agora ?? hoje), l = soGanho(lido), campos = {};
  for (const k of new Set([...Object.keys(contado), ...Object.keys(l)])) campos[k] = Math.max(contado[k] || 0, l[k] || 0);
  const totalContado = somaValores(contado);
  return { contado, totalContado, campos, origem: totalContado > 0 ? "contado" : somaValores(l) > 0 ? "bolinha" : "vazio" };
}
/**
 * O que entra como dinheiro de antes: a diferença entre o que a pessoa digitou (total de hoje por app) e o que o app já contou.
 * Só soma: se digitou menos do que já está contado, o app não mexe (`abaixo` lista esses apps; corrigir é em Ganhos).
 * @returns {{apps:Object<string,number>, total:number, abaixo:string[]}}
 */
export function ganhoDeAntes(digitado, contado = {}) {
  const apps = {}, abaixo = [];
  for (const [k, v] of Object.entries(digitado || {})) {
    const d = Number(v), c = Number(contado[k]) || 0;
    if (!(d > 0) || d > 20000) continue;
    if (d - c > 0.004) apps[k] = r2(d - c); else if (c - d > 0.004) abaixo.push(k);
  }
  return { apps, total: somaValores(apps), abaixo };
}
/**
 * O turno do dinheiro de antes: zero horas (por isso fica fora do valor por hora da jornada), no mesmo dia e um instante antes do início
 * (por isso a soma da bolinha da jornada o conta como "já lançado hoje" e não de novo).
 */
export function turnoDeAntes({ id, apps, ini }) {
  const t = Number(ini), quando = isoLocal(t - 1000) === isoLocal(t) && diaDeTrabalho(t - 1000) === diaDeTrabalho(t) ? t - 1000 : t;
  return { id, manual: true, deAntes: true, categoria: "", ini: quando, fim: quando, pausado: 0, apps: soGanho(apps), viagensApp: {}, gastos: {}, viagens: 0, km: 0, comb: 0, rid: null, cids: [] };
}
/**
 * Encerrar sozinho (o Android abriu o app com auto=1 ao tocar em "Encerrar às HH:MM"): só com jornada rodando e fim válido
 * (mesma regra de fimInformado). Sem isso devolve null e vale a pergunta de sempre.
 */
export function encerramentoAuto({ ativo, fimj = null, auto = false, agora = Date.now() } = {}) {
  if (!(auto === true || auto === "1" || auto === 1) || !ativo?.ini) return null;
  const fim = fimInformado(fimj, ativo.ini, agora); if (fim === null) return null;
  const dia = (ms) => new Date(ms).toDateString(), hora = horaDoFim(fim);
  const quando = dia(fim) === dia(agora) ? "" : dia(fim) === dia(agora - 86400000) ? "ontem " : `em ${String(new Date(fim).getDate()).padStart(2, "0")}/${String(new Date(fim).getMonth() + 1).padStart(2, "0")} `;
  return { fim, hora, texto: `Jornada encerrada ${quando}às ${hora}` };
}
/** Desfazer o encerramento: tira o turno que acabou de ser criado e devolve a jornada como estava (pausa e ganhos inclusive). Null se já há outra jornada ou o turno sumiu. */
export function reabrirJornada(mot, turnoId, ativoAntes) {
  if (!mot || mot.ativo || !ativoAntes?.ini || !(mot.turnos || []).some((t) => t.id === turnoId)) return null;
  return { ...mot, ativo: ativoAntes, turnos: mot.turnos.filter((t) => t.id !== turnoId) };
}

/* ---------- Jornada conexa: onde cada lançamento entra e quando a jornada não parece real ---------- */
/** Mais horas que isto numa jornada só: quase certo que esqueceu de encerrar. */
export const HORAS_JORNADA_ABSURDA = 20;
const hmDe = (ms) => `${pad(new Date(ms).getHours())}:${pad(new Date(ms).getMinutes())}`;
const ddmmDe = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;
/** "hoje", "ontem" ou "14/11" para um dia de trabalho, visto de `hojeISO`. */
export function rotuloDoDia(iso, hojeISO) {
  if (iso === hojeISO) return "hoje";
  const [a, m, d] = String(hojeISO).split("-").map(Number);
  return iso === isoLocal(new Date(a, m - 1, d - 1, 12).getTime()) ? "ontem" : ddmmDe(iso);
}
/** Uma jornada em palavras: "jornada de hoje, 06:10 às 12:00" (aberta: "desde 06:10"; lançada à mão, sem horário: "dia 14/11, lançado à mão"). */
export function fraseDaJornada(t, agora = Date.now()) {
  if (!t?.ini) return "";
  const hoje = diaDeTrabalho(agora), dia = diaDeTrabalho(t.ini), quando = rotuloDoDia(dia, hoje);
  if (t.manual) return `dia ${quando === "hoje" || quando === "ontem" ? quando : ddmmDe(dia)}, lançado à mão (sem horário)`;
  return `jornada de ${quando}, ${t.fim ? `${hmDe(t.ini)} às ${hmDe(t.fim)}` : `desde ${hmDe(t.ini)}`}${t.pausaIni && !t.fim ? " (pausada)" : ""}`;
}
/**
 * Onde um ganho, km ou corrida que chega agora entra? Com jornada rodando: nela. Sem ela: na última jornada já encerrada
 * do dia de trabalho de hoje (04:00 às 03:59); sem nenhuma: só no dia de hoje, sem jornada.
 * Devolve { tipo: "andamento" | "encerrada" | "dia", turnoId, frase } (a frase já diz onde entrou).
 */
export function ondeEntra({ turnos = [], ativo = null, agora = Date.now() } = {}) {
  if (ativo?.ini) return { tipo: "andamento", turnoId: null, frase: `Entrou na ${fraseDaJornada(ativo, agora)}.` };
  const hoje = diaDeTrabalho(agora);
  const lista = (turnos || []).filter((t) => t?.fim > t?.ini && !t.manual && !t.deAntes && t.fim <= agora && (diaDeTrabalho(t.ini) === hoje || diaDeTrabalho(t.fim) === hoje)).sort((a, b) => b.fim - a.fim);
  if (lista[0]) return { tipo: "encerrada", turnoId: lista[0].id, frase: `Entrou na ${fraseDaJornada(lista[0], agora)}, que você já encerrou.` };
  return { tipo: "dia", turnoId: null, frase: "Entrou no dia de hoje, sem jornada. Para contar as horas, inicie uma jornada." };
}
/**
 * "Lançar o dia" (ou qualquer lançamento com dia escolhido): em que dia entra e o que o dia já tem.
 * O que a pessoa lançar soma com o que já está lá (um dia de trabalho é um só, mesmo com duas jornadas).
 */
export function ondeEntraNoDia(turnos, dia, hojeISO) {
  const fatias = fatiaTurnos(turnos || []).filter((t) => t.fim && diaDoTurno(t) === dia && !t.deAntes);
  const reais = fatias.filter((t) => !(t._de || t).manual), n = reais.length, ganho = r2(fatias.reduce((s, t) => s + ganhoDoTurno(t), 0));
  const rot = rotuloDoDia(dia, hojeISO), quando = rot === "hoje" || rot === "ontem" ? rot : `em ${rot}`, Quando = quando.charAt(0).toUpperCase() + quando.slice(1);
  if (!fatias.length) return { n: 0, ganho: 0, frase: `Entra ${quando}, um dia sem jornada: fica como dia lançado à mão.` };
  const quais = reais.slice(0, 3).map((t) => `${hmDe((t._de || t).ini)} às ${hmDe((t._de || t).fim)}`).join(", ");
  const dinheiro = ganho > 0 ? ` e ${ganho.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : "";
  return { n, ganho, frase: `${Quando} já tem ${n ? `${n} ${n === 1 ? "jornada" : "jornadas"} (${quais})` : "um lançamento à mão"}${dinheiro}. O que você lançar soma com isso.` };
}
/**
 * A jornada encerrada parece errada? Devolve null ou { tipo, texto, acao } (acao: "corrigir" o horário ou "descartar").
 * Mais de 20 horas, menos de 1 minuto, ou muito curta e sem nenhuma corrida. Jornada lançada à mão não tem horário de verdade e não entra aqui.
 */
export function avisoDaJornada(t) {
  if (!t?.fim || t.manual || t.deAntes) return null;
  const ms = duracaoMs(t), sem = !(ganhoDoTurno(t) > 0) && !(Number(t.km) > 0) && !(Number(t.viagens) > 0) && !(somaValores(t.parcialApps) > 0);
  if (ms > HORAS_JORNADA_ABSURDA * 3600000) return { tipo: "longa", texto: `Mais de ${HORAS_JORNADA_ABSURDA} horas (${horasCurtas(ms)}): esqueceu de encerrar? Corrija a hora do fim.`, acao: "corrigir" };
  if (ms < 60000) return { tipo: "teste", texto: "Menos de 1 minuto: foi teste? Descarte ou corrija o horário.", acao: "descartar" };
  if (ms < 10 * 60000 && sem) return { tipo: "curta", texto: "Muito curta e sem corridas: foi teste?", acao: "descartar" };
  return null;
}
/** A última vez que a pessoa mexeu na jornada aberta (anotou ganho ou km): serve de hora provável do fim de quem esqueceu de encerrar. Null se nunca. */
export function ultimaAtividade(a, agora = Date.now()) {
  const c = [a?.parcialEm, a?.kmAgoraEm, a?.gastoEm].map(Number).filter((n) => n > Number(a?.ini) && n <= agora);
  return c.length ? Math.max(...c) : null;
}
/** A pausa guardada não pode passar do tempo que sobrou depois de mudar começo e fim de uma jornada. */
export const pausaAposEdicao = (pausado, ini, fim) => Math.max(0, Math.min(Number(pausado) > 0 ? Number(pausado) : 0, Math.max(0, fim - ini)));
/** As jornadas de verdade (com horário) que se cruzam com [ini, fim). Lançadas à mão e "de antes" não têm horário real e ficam de fora. */
export function sobreposicao(turnos, ini, fim, semId = null) {
  return (turnos || []).filter((t) => t?.id !== semId && t?.fim > t?.ini && !t.manual && !t.deAntes && t.ini < fim && t.fim > ini);
}
/** O dinheiro do dia que já entrou no caixa (e o combustível lançado, se o carro não calcula o custo): pelas fatias, igual ao resto das telas. */
export function caixaDoDia(turnos, dia, { tiraComb = true } = {}) {
  return r2(fatiaTurnos(turnos || []).filter((t) => t.fim && diaDoTurno(t) === dia).reduce((s, t) => s + ganhoDoTurno(t) - (tiraComb ? Number(t.comb) || 0 : 0), 0));
}

/* ---------- v363: o que o teste do motorista achou ---------- */
/** O "feito hoje" do motorista: o que já está nos turnos do dia mais o que foi lançado na jornada que roda. Um número só para o Início, a Jornada e Ganhos. */
export const feitoNoDia = (ganhoDoDia, parcial = 0) => r2((Number(ganhoDoDia) > 0 ? Number(ganhoDoDia) : 0) + (Number(parcial) > 0 ? Number(parcial) : 0));
/**
 * O campo do ganho é o TOTAL DO DIA que o app de corrida mostra (não a corrida). Como o dia pode ter outras jornadas já salvas,
 * o que é desta jornada é só a diferença: total digitado menos o que já está contado hoje, por app.
 * `digitado` e `contado` são { uber: 270 }. Devolve o ganho desta jornada, o total do dia digitado, o que já estava salvo e os apps
 * em que a pessoa digitou menos do que já está salvo (`abaixo`: o total do dia não desce).
 */
export function ganhoDaJornadaPeloTotal(digitado, contado = {}) {
  const g = ganhoDeAntes(digitado, contado);
  return { apps: g.apps, total: g.total, totalDoDia: somaValores(digitado), jaSalvo: somaValores(contado), abaixo: g.abaixo };
}
/** O contrário, para preencher o campo: o que é desta jornada (por app) mais o que já estava salvo hoje vira o total do dia daquele app. */
export function totalDoDiaPorApp(daJornada = {}, contado = {}) {
  const por = {};
  for (const [k, v] of Object.entries(soGanho(daJornada))) por[k] = r2(v + (Number(contado[k]) > 0 ? Number(contado[k]) : 0));
  return por;
}
/**
 * "Parte desta jornada é do dia 14 e parte do 15": o ganho de cada app cai no dia pelo corte DAQUELE app (Uber vira o dia às 04:00,
 * 99 e inDrive à meia-noite), então uma jornada que passa da meia-noite pode ter dinheiro em dois dias. "" se cabe num dia só.
 */
export function fraseDoCorte(t) {
  if (!t?.fim || !(Number(t.ini) > 0)) return "";
  const dias = diasDoTurno(t); if (dias.length < 2) return "";
  const dd = (iso) => Number(String(iso).slice(8, 10));
  return `Parte desta jornada é do dia ${dd(dias[0])} e parte do ${dd(dias[dias.length - 1])}: o Uber vira o dia às 04:00 e o 99 e o inDrive à meia-noite.`;
}
/** Jornada que ficou aberta: a hora provável do fim é a do último ganho ou km anotado. null se não anotou nada ou se foi há menos de 30 minutos. */
export const MIN_PARADA_PARA_PERGUNTAR = 30 * 60000;
export function fimProvavel(a, agora = Date.now()) {
  if (!a?.ini) return null;
  const ult = ultimaAtividade(a, agora);
  if (!ult || agora - ult < MIN_PARADA_PARA_PERGUNTAR) return null;
  const dia = (ms) => new Date(ms).toDateString(), hora = horaDoFim(ult), d = new Date(ult);
  const quando = dia(ult) === dia(agora) ? "" : dia(ult) === dia(agora - 86400000) ? "ontem " : `em ${pad(d.getDate())}/${pad(d.getMonth() + 1)} `;
  return { fim: ult, hora, botao: `Encerrar às ${hora}`, texto: `A última vez que você anotou ganho ou km foi ${quando}às ${hora}.` };
}
/** O turno que nasce ao encerrar a jornada, sem ganho lançado ainda. O km que a pessoa anotou durante a jornada vai junto (antes sumia). */
export function turnoDaJornada(a, { id, fim, pausado = 0, comb = 0, gids = [] } = {}) {
  const t = { id, categoria: a.categoria || "", ini: a.ini, fim, pausado, apps: {}, viagensApp: {}, gastos: {}, viagens: 0, km: 0, comb, rid: null, cids: [], semGanho: true };
  if (gids.length) t.gids = gids;
  if (a.parcial > 0) t.parcial = a.parcial;
  if (Object.keys(a.parcialApps || {}).length) t.parcialApps = a.parcialApps;
  if (a.parcialBolha && t.parcialApps) t.bolha = true;
  if (Number(a.kmAgora) > 0) t.km = r2(a.kmAgora);
  return t;
}
/** "Salvar o dia" só pede as horas quando o dia ainda não tem nenhuma hora rodada: quem só quer somar dinheiro a um dia com jornada não precisa dizer de novo. */
export const diaPedeHoras = (turnos, dia) => !fatiaTurnos(turnos || []).some((t) => t.fim && diaDoTurno(t) === dia && !t.deAntes && duracaoMs(t) > 0);
/** Os dois sentidos de "por hora", com o nome que aparece na tela. Bruto = ganho dividido pelas horas. Livre de combustível = depois dos gastos da jornada. */
export const POR_HORA_BRUTO = "Por hora (bruto)";
export const POR_HORA_LIVRE = "Por hora (depois do combustível)";

/* ---------- v370: o ganho da jornada e o lançamento dele andam juntos ---------- */
/** Os lançamentos (entradas) de ganho que o turno pede: um por dia do ganho, pelo corte de cada app (Uber 04h, 99 e inDrive meia-noite). Os mesmos dias da Jornada e do Resumo do ano. */
export function ganhosParaLancar(t) {
  const por = new Map();
  for (const k of Object.keys(soGanho(t?.apps))) for (const p of partesDoApp(t, k)) { const g = por.get(p.dia) || {}; g[k] = r2((g[k] || 0) + p.valor); por.set(p.dia, g); }   // v372: um app pode ter dinheiro em dois dias
  return [...por.keys()].sort().map((dia) => { const apps = por.get(dia); return { dia, apps, valor: somaValores(apps), descricao: "Ganhos: " + APPS.filter(([k]) => apps[k]).map(([, n]) => n).join(" + ") }; });
}
/** Os ids dos lançamentos de ganho do turno (`rid` é o primeiro; `rids` guarda todos quando o ganho cai em dois dias). */
export const ridsDoTurno = (t) => [...new Set([...(Array.isArray(t?.rids) ? t.rids : []), t?.rid].filter(Boolean))];
/**
 * A entrada de ganho do Extrato mudou de valor (ou saiu: `novoValor` 0): o que o turno ganhou muda junto. `dia` é a data da entrada.
 * Com mais de um app, o valor novo se reparte na mesma proporção. Sem nada sobrando, a jornada volta a "sem ganho lançado"
 * (turno de zero horas feito só para o ganho some). Devolve o turno novo, ou null para tirar o turno da lista.
 */
export function turnoComGanhoEditado(t, dia, novoValor) {
  if (!t) return t;
  const grupos = ganhosParaLancar(t), g = grupos.find((x) => x.dia === dia) || (grupos.length === 1 ? grupos[0] : null);
  if (!g) return t;
  const apps = { ...t.apps }, partes = { ...(t.partes || {}) };
  const novo = r2(novoValor), ks = Object.keys(g.apps); let dado = 0;
  ks.forEach((k, i) => {
    const v = novo > 0 ? (i === ks.length - 1 ? r2(novo - dado) : r2((g.apps[k] * novo) / g.valor)) : 0; dado = r2(dado + v);
    const antes = partesDoApp(t, k), padrao = diaDoGanhoDoApp({ ...t, partes: undefined }, k);
    const depois = antes.map((p) => (p.dia === g.dia ? { dia: p.dia, valor: v } : p)).filter((p) => p.valor > 0);
    delete apps[k]; delete partes[k];
    if (!depois.length) return;
    apps[k] = r2(depois.reduce((s2, p) => s2 + p.valor, 0));
    if (!(depois.length === 1 && depois[0].dia === padrao)) partes[k] = Object.fromEntries(depois.map((p) => [p.dia, p.valor]));
  });
  const resto = { ...t, apps }; delete resto.partes;
  if (Object.keys(partes).length) resto.partes = partes;
  if (somaValores(apps) > 0) return resto;
  if (t.deAntes || (t.manual && !(duracaoMs(t) > 0) && !(Number(t.km) > 0))) return null;
  const { parcialApps, parcial, bolha, rids, partes: _p, ...sem } = t;
  return { ...sem, apps: {}, viagensApp: {}, rid: null, semGanho: true };
}
/**
 * O que a jornada já ganhou e ainda NÃO foi lançado como entrada (não entra no "Livre": só dinheiro lançado entra).
 * Jornada rodando com valor anotado: `andamento`. Jornada encerrada sem ganho lançado (com ou sem valor lido/anotado): `encerrada`.
 * Jornada rodando sem nada anotado: `andamento` com valor 0 ("Quanto você fez hoje?"). Nada pendente: null.
 */
export function ganhoNaoLancado({ turnos = [], ativo = null, agora = Date.now() } = {}) {
  const hojeD = diaDeTrabalho(agora);
  const valorDe = (o) => { const a = somaValores(o?.parcialApps); return a > 0 ? a : Number(o?.parcial) > 0 ? r2(o.parcial) : 0; };
  const pend = (turnos || []).filter((t) => t.fim && t.semGanho && !(somaValores(t.apps) > 0)).slice(-5).reverse()[0] || null;
  if (ativo?.ini && valorDe(ativo) > 0) return { tipo: "andamento", valor: valorDe(ativo), dia: hojeD, rotulo: "hoje", turnoId: null };
  if (pend) { const dia = diaDeTrabalho(pend.ini); return { tipo: "encerrada", valor: valorDe(pend), dia, rotulo: rotuloDoDia(dia, hojeD), turnoId: pend.id, ms: duracaoMs(pend) }; }
  if (ativo?.ini) return { tipo: "andamento", valor: 0, dia: hojeD, rotulo: "hoje", turnoId: null };
  return null;
}

/* ---------- v372: cada valor ganho no dia certo do app onde foi feito ---------- */
/*
 * Regra: o dia de um ganho é o do APP, não o do relógio. Uber vira o dia às 04:00; 99, inDrive e os outros à meia-noite.
 * Uma jornada que atravessa o corte do app tem dinheiro em dois dias. Ao encerrar, o app pergunta quanto foi de cada app
 * e, se a jornada atravessou o corte, divide pelo que a pessoa informou ou, sem informação, pelas horas de cada lado.
 *
 * PONTO DE EXTENSÃO (futuro, NÃO implementado): ler o "total do dia" que o próprio app de corrida mostra (pela bolinha, por print ou
 * pelo recibo semanal) daria o corte exato por dia, sem perguntar nada. Quando existir, ele deve entrar em `dividePeloCorte` como
 * `informado` (um valor por dia) no lugar da divisão pelas horas. Hoje nada aqui lê, adivinha ou inventa o total do dia dos apps.
 */

/**
 * Os trechos de uma jornada [ini, fim] que cabem cada um num dia do app: [{ dia, de, ate, ms }].
 * `ms` é o tempo trabalhado do trecho (a pausa não tem hora marcada: sai na mesma proporção em todos os trechos).
 * Jornada sem duração (fim <= ini) vira um trecho só, no dia do fim.
 */
export function trechosDoApp(app, ini, fim, pausado = 0) {
  ini = Number(ini); fim = Number(fim);
  if (!(ini > 0)) return [];
  if (!(fim > ini)) return [{ dia: diaDoApp(app, fim > 0 ? fim : ini), de: ini, ate: fim > 0 ? fim : ini, ms: 0 }];
  const corte = corteDoApp(app), total = fim - ini, util = Math.max(0, total - Math.min(total, Number(pausado) > 0 ? Number(pausado) : 0)), brutos = [];
  let cur = ini;
  while (cur < fim) {
    const dia = diaDoApp(app, cur), [a, m, d] = dia.split("-").map(Number);
    const prox = Math.min(fim, new Date(a, m - 1, d + 1, corte, 0, 0, 0).getTime());
    brutos.push({ dia, de: cur, ate: prox > cur ? prox : fim }); cur = prox > cur ? prox : fim;
  }
  let dado = 0;
  return brutos.map((x, i) => { const ms = i === brutos.length - 1 ? util - dado : Math.round(((x.ate - x.de) * util) / total); dado += ms; return { ...x, ms }; });
}

/** "depois das 04:00" (Uber) ou "depois da meia-noite" (os outros): o texto do corte do dia de um app. */
export const textoDoCorte = (app) => (corteDoApp(app) > 0 ? `depois das ${pad(corteDoApp(app))}:00` : "depois da meia-noite");

/**
 * Divide o que um app pagou numa jornada pelos dias do app. Devolve { cruza, metodo, partes: [{ dia, valor }], trechos }.
 *  - Jornada que cabe num dia só do app: uma parte, `cruza` falso.
 *  - Atravessou o corte e a pessoa informou `depois` (o quanto foi depois do corte, entre 0 e o total): metodo "informado".
 *  - Atravessou e não sabe (`depois` nulo): divide pelas horas de cada lado, metodo "horas". Os centavos fecham: a soma é sempre o total.
 * Partes de valor zero não entram.
 */
export function dividePeloCorte({ app, total, ini, fim, pausado = 0, depois = null }) {
  const tot = r2(Number(total) > 0 ? Number(total) : 0), trechos = trechosDoApp(app, ini, fim, pausado);
  if (!trechos.length || !(tot > 0)) return { cruza: false, metodo: "vazio", partes: [], trechos };
  if (trechos.length === 1) return { cruza: false, metodo: "um-dia", partes: [{ dia: trechos[0].dia, valor: tot }], trechos };
  const dep = depois === null || depois === undefined || depois === "" ? null : Number(depois);
  if (dep !== null && Number.isFinite(dep) && dep >= 0 && dep <= tot + 0.004 && trechos.length === 2) {
    const d = r2(Math.min(dep, tot)), a = r2(tot - d);
    return { cruza: true, metodo: "informado", partes: [{ dia: trechos[0].dia, valor: a }, { dia: trechos[1].dia, valor: d }].filter((p) => p.valor > 0), trechos };
  }
  const totalMs = trechos.reduce((s, x) => s + x.ms, 0), partes = []; let dado = 0;
  trechos.forEach((x, i) => {
    const v = i === trechos.length - 1 ? r2(tot - dado) : totalMs > 0 ? r2((tot * x.ms) / totalMs) : 0;
    dado = r2(dado + v); if (v > 0) partes.push({ dia: x.dia, valor: v });
  });
  return { cruza: true, metodo: "horas", partes, trechos };
}

/** Os apps que a pergunta do fim da jornada mostra: os que já têm ganho anotado, o app da categoria e, sem nada disso, os de corrida do perfil. */
export function appsDaPergunta(turno, perfil = null) {
  const nota = Object.keys(soGanho(turno?.parcialApps)), tem = Object.keys(soGanho(turno?.apps)), cat = String(turno?.categoria || "");
  const daCat = Object.entries(CATEGORIAS_POR_APP).filter(([, cs]) => cs.includes(cat)).map(([k]) => k);
  const usados = [...new Set([...tem, ...nota, ...daCat])];
  if (usados.length) return APPS.map(([k]) => k).filter((k) => usados.includes(k));
  return appsDoPerfil(perfil).map(([k]) => k).filter((k) => !["particular", "outros"].includes(k)).slice(0, 3);
}

/**
 * As perguntas do fim da jornada: uma por app, "Você fez R$ __ na Uber?". `valor` vem preenchido com o ganho anotado (ou o já lançado).
 * Se a jornada atravessou o corte do app, `cruza` vem verdadeiro com `pergunta` ("Quanto disso foi depois das 04:00?") e a divisão
 * pelas horas (`porHoras`), para quem não sabe. Devolve [{ app, valor, cruza, pergunta, porHoras }].
 */
export function perguntasDoFim(turno, perfil = null) {
  return appsDaPergunta(turno, perfil).map((app) => {
    const valor = r2(Number(turno?.apps?.[app]) > 0 ? turno.apps[app] : Number(turno?.parcialApps?.[app]) > 0 ? turno.parcialApps[app] : 0);
    const d = dividePeloCorte({ app, total: valor || 1, ini: turno.ini, fim: turno.fim, pausado: turno.pausado });
    return { app, valor, cruza: d.cruza, pergunta: `Quanto disso foi ${textoDoCorte(app)}?`, trechos: d.trechos };
  });
}

/**
 * O turno com os ganhos respondidos. `respostas`: { uber: { valor: 150, depois: 40 | null } }. Cada app vai para o dia certo do app;
 * só quando a jornada atravessou o corte do app é que `partes` é guardado (o resto usa o dia do corte no fim da jornada, que já é o certo).
 * Valor 0 ou vazio: o app fica de fora. Apps que a pessoa não respondeu continuam como estavam. Não mexe em turno de dia escolhido à mão (`diaGanho`).
 */
export function turnoComGanhosRespondidos(t, respostas = {}) {
  const apps = { ...t.apps }, partes = { ...(t.partes || {}) };
  for (const [k, r] of Object.entries(respostas || {})) {
    const v = r2(Number(r?.valor) > 0 ? r.valor : 0);
    delete apps[k]; delete partes[k];
    if (!(v > 0)) continue;
    apps[k] = v;
    if (/^\d{4}-\d{2}-\d{2}$/.test(t.diaGanho || "")) continue;
    const d = dividePeloCorte({ app: k, total: v, ini: t.ini, fim: t.fim, pausado: t.pausado, depois: r?.depois ?? null });
    if (d.cruza) partes[k] = Object.fromEntries(d.partes.map((p) => [p.dia, p.valor]));
  }
  const novo = { ...t, apps }; delete novo.partes;
  if (Object.keys(partes).length) novo.partes = partes;
  return novo;
}

/** Mudou o total de um app (formulário de editar o turno): o que estava repartido em dias continua repartido na mesma proporção. */
export function reescalaPartes(t, apps) {
  const partes = {};
  for (const [k, p] of Object.entries(t?.partes || {})) {
    const novo = r2(Number(apps?.[k]) > 0 ? apps[k] : 0), antes = partesDoApp(t, k);
    if (!(novo > 0) || !antes.length) continue;
    const velho = antes.reduce((s, x) => s + x.valor, 0); let dado = 0;
    const l = antes.map((x, i) => { const v = i === antes.length - 1 ? r2(novo - dado) : r2((x.valor * novo) / velho); dado = r2(dado + v); return [x.dia, v]; }).filter(([, v]) => v > 0);
    if (l.length) partes[k] = Object.fromEntries(l);
  }
  const { partes: _p, ...resto } = t || {};
  return Object.keys(partes).length ? { ...resto, partes } : resto;
}

/**
 * A frase de um ganho que cai num dia diferente do relógio: "R$ 85 · Uber de ontem (feito hoje depois das 01:00)".
 * `hojeISO` é o dia do calendário de hoje. Devolve [{ app, dia, valor, detalhe, texto }]; vazio se tudo cai no dia do relógio
 * (o 99 e o inDrive quase sempre caem no dia do relógio; o Uber, entre 00:00 e 04:00, cai no dia anterior).
 * Turno com dia escolhido à mão (`diaGanho`) não tem frase.
 */
export function frasesDoDiaDoApp(t, hojeISO, brl = (n) => "R$ " + String(r2(n)).replace(".", ",")) {
  if (!t?.fim || !(Number(t.ini) > 0) || /^\d{4}-\d{2}-\d{2}$/.test(t.diaGanho || "") || t.deAntes) return [];
  const hm = (ms) => `${pad(new Date(ms).getHours())}:${pad(new Date(ms).getMinutes())}`, da = (ms) => (new Date(ms).getHours() === 1 ? "da" : "das"), ate_ = (ms) => (new Date(ms).getHours() === 1 ? "a" : "as"), rot = (iso) => { const r = rotuloDoDia(iso, hojeISO); return r === "hoje" || r === "ontem" ? r : `dia ${r}`; };
  const nome = (k) => (APPS.find(([x]) => x === k) || [k, k])[1], fora = [];
  for (const k of Object.keys(soGanho(t.apps))) {
    const trechos = trechosDoApp(k, t.ini, t.fim, t.pausado);
    for (const p of partesDoApp(t, k)) {
      const x = trechos.find((y) => y.dia === p.dia); if (!x) continue;
      const comeca = isoLocal(x.de), termina = isoLocal(Math.max(x.de, x.ate - 1));
      let detalhe = "";
      if (comeca !== p.dia) detalhe = `feito ${rot(comeca)} depois ${da(x.de)} ${hm(x.de)}`;
      else if (termina !== p.dia) detalhe = `feito até ${ate_(x.ate)} ${hm(x.ate)} de ${rot(termina)}`;
      if (!detalhe) continue;
      const dia = rotuloDoDia(p.dia, hojeISO);
      fora.push({ app: k, dia: p.dia, valor: p.valor, detalhe, texto: `${brl(p.valor)} · ${nome(k)} de ${dia} (${detalhe})` });
    }
  }
  return fora;
}
/** "na Uber", "na 99", "no inDrive": o app com a preposição, para a pergunta "Você fez R$ __ na Uber?". */
export function naApp(app) {
  const nome = (APPS.find(([k]) => k === app) || [app, app])[1];
  return `${["indrive", "ifood", "particular"].includes(app) ? "no" : "na"} ${nome}`;
}

/* ---------- Horários de trabalho (v389): mais de um horário, cada um com os seus dias e o seu despertador ---------- */
const DIAS_NOME = ["", "seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
/** As faixas de uma agenda guardada. Aceita o formato antigo ({dias, hora, alarme}) e o novo ({faixas: [...]}). No máximo 4; sem dia repetido entre faixas. */
export function faixasDaAgenda(ag) {
  const bruto = Array.isArray(ag?.faixas) ? ag.faixas : ag && ag.hora ? [{ dias: ag.dias, hora: ag.hora, alarme: ag.alarme }] : [];
  const vistos = new Set(), saida = [];
  for (const f of bruto) {
    if (!/^\d{2}:\d{2}$/.test(f?.hora || "")) continue;
    const dias = [...new Set((f.dias || []).map(Number).filter((d) => d >= 1 && d <= 7))].sort((a, b) => a - b).filter((d) => !vistos.has(d));
    if (!dias.length) continue;
    dias.forEach((d) => vistos.add(d));
    saida.push({ dias, hora: f.hora, alarme: Boolean(f.alarme) });
    if (saida.length === 4) break;
  }
  return saida.sort((a, b) => a.dias[0] - b.dias[0]);
}
/** "1,2,3,4|07:00|1;5,6,7|09:00|0": o que vai para o Android (dias|hora|despertador, faixas separadas por ;). Vazio = desligar. */
export function faixasParaAndroid(faixas) { return (faixas || []).map((f) => `${f.dias.join(",")}|${f.hora}|${f.alarme ? 1 : 0}`).join(";"); }
function diasTxt(d) {
  if (d.length === 7) return "todo dia";
  const seguidos = d.length >= 3 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  if (seguidos) return `${DIAS_NOME[d[0]]} a ${DIAS_NOME[d[d.length - 1]]}`;
  const n = d.map((x) => DIAS_NOME[x]); return n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}` : n[0];
}
/** "seg a qui às 07:00 · sex a dom às 09:00" para o cartão resumo. */
export function agendaEmTexto(faixas) { return (faixas || []).map((f) => `${diasTxt(f.dias)} às ${f.hora}`).join(" · "); }

/** Pausa ou continua a jornada, mexendo em `ativo`. Com `quer` ("pausar" ou "continuar"), vale o pedido: repetir não faz o contrário. Sem ele, alterna. Devolve true se ficou pausada. */
export function pausaPedida(ativo, quer, em, agora) {
  const t = em > agora - 12 * 3600000 && em <= agora && em >= Math.max(Number(ativo.ini) || 0, Number(ativo.pausaIni) || 0) ? em : agora;
  const pausar = quer === "pausar" ? true : quer === "continuar" ? false : !ativo.pausaIni;
  if (pausar && !ativo.pausaIni) ativo.pausaIni = t;
  else if (!pausar && ativo.pausaIni) { ativo.pausado = (Number(ativo.pausado) || 0) + t - ativo.pausaIni; ativo.pausaIni = null; }
  return pausar;
}
/** As marcas feitas na aba lateral em corridas que o app já tinha: aceita, cancelada (deixa de contar como aceita) ou desmarcada. Devolve true se algo mudou. */
export function marcasDaAba(ofertas, vindas) {
  const por = new Map(vindas.map((o) => [Number(o.t), o])); let mudou = false;
  for (const o of ofertas) {
    const v = por.get(Number(o.t)); if (!v) continue;
    const aceita = v.ac === true && v.canc !== true;
    if (aceita && !o.ac) { o.ac = true; mudou = true; } else if (o.ac && (v.ac === false || v.canc === true)) { delete o.ac; mudou = true; }
  }
  return mudou;
}
