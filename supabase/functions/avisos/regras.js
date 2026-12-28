// GERADO a partir de js/calc.js por gera-regras.mjs. Não edite: mude o calc.js e gere de novo.
export const RETIRADA = "Retirada";
export const JA_TINHA = "Já tinha";
export const SAQUE = "Saque";
export const ehSaque = (x) => x?.tipo === "Receita" && x.forma === SAQUE;
const sinalRes = (x) => (x.forma === RETIRADA ? -1 : 1);
export const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const mKey = (iso) => iso.slice(0, 7);
export function addM(m, k) {
  let [y, mo] = m.split("-").map(Number);
  mo += k;
  while (mo > 12) { mo -= 12; y++; }
  while (mo < 1) { mo += 12; y--; }
  return `${y}-${pad(mo)}`;
}
export const dim = (m) => { const [y, mo] = m.split("-").map(Number); return new Date(y, mo, 0).getDate(); };
export const round2 = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Number((n * 100).toPrecision(15))) / 100 : Math.round(n * 100) / 100; };
export function fixosDoMes(fixos, m, tipo = "Despesa") {
  return fixos.filter((f) => (f.tipo || "Despesa") === tipo && mKey(f.desde) <= m && (!f.ate || m <= mKey(f.ate)));
}
export const diaDaSemana = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).getDay();
export function ocorrencias(fixos, m, tipo = "Despesa") {
  const n = dim(m), todas = [];
  fixosDoMes(fixos, m, tipo).forEach((f) => {
    const out = f.vezes || f.datas ? { push: (o) => todas.push({ ...o, ...(f.vezes && o.chave in f.vezes ? { valor: Number(f.vezes[o.chave]) } : {}), ...(f.datas?.[o.chave]?.slice(0, 7) === m ? { data: f.datas[o.chave] } : {}) }) } : todas;
    if (f.repete === "diario") {
      for (let d = 1; d <= n; d++) { const data = `${m}-${pad(d)}`; if (data >= f.desde && (!f.fim || data <= f.fim)) out.push({ ...f, data, chave: data }); }
    } else if (f.repete === "semanal") {
      for (let d = 1; d <= n; d++) {
        const data = `${m}-${pad(d)}`;
        if (diaDaSemana(data) === Number(f.dia_semana) && data >= f.desde) out.push({ ...f, data, chave: data });
      }
    } else out.push({ ...f, data: `${m}-${pad(Math.min(n, Math.max(1, f.dia || 1)))}`, chave: `${m}-01` });
  });
  return todas.sort((a, b) => a.data.localeCompare(b.data));
}
const foraDoMes = (st) => new Set(st.foraDoMes || []);
const contasDoMes = (st, m) => { const fora = foraDoMes(st); return ocorrencias(st.fixos, m).filter((o) => !fora.has(o.id + "|" + o.chave)); };
export const CARTAO = "Cartão de crédito";
export const CAT_FATURA = "Faturas de cartão";
const noCartao = (x) => x.forma === CARTAO;
export const diaNoMes = (m, d) => `${m}-${pad(Math.min(dim(m), Math.max(1, Number(d) || 1)))}`;
export const mesesEntre = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
export function mesDaFatura(cartao, data) {
  const m = mKey(data), d = Number(data.slice(8, 10));
  const fecha = d < Math.min(Number(cartao.fechamento), dim(m)) ? m : addM(m, 1);
  return Number(cartao.vencimento) > Number(cartao.fechamento) ? fecha : addM(fecha, 1);
}
export function periodoDaFatura(cartao, m) {
  const fim = Number(cartao.vencimento) > Number(cartao.fechamento) ? m : addM(m, -1), ini = addM(fim, -1);
  const d = (mm) => Math.min(Number(cartao.fechamento), dim(mm));
  return { de: `${ini}-${pad(d(ini))}`, ate: toISO(new Date(Number(fim.slice(0, 4)), Number(fim.slice(5)) - 1, d(fim) - 1)), fecha: `${fim}-${pad(d(fim))}` };
}
export function valorDasParcelas(valor, n) {
  n = Math.max(1, Math.floor(Number(n) || 1));
  const base = Math.floor((Number(valor) * 100) / n + 1e-6) / 100, out = Array(n).fill(base);
  out[0] = round2(Number(valor) - base * (n - 1));
  return out;
}
export const chaveFaturaFora = (f, m) => `fatura|${f.cartao_id || f.id}|${m}`;
export const chaveResto = (cartao_id, m) => `resto|${cartao_id}|${m}`;
function itensDaFatura(st, c, m, memo) {
  const chave = c.id + "|" + m; if (memo.has(chave)) return memo.get(chave);
  const fora = foraDoMes(st), l = [];
  for (const x of st.lancamentos) {
    if (x.tipo !== "Despesa" || x.forma !== CARTAO || x.cartao_id !== c.id) continue;
    const n = Math.max(1, Number(x.parcelas) || 1), k = mesesEntre(mesDaFatura(c, x.data), m);
    if (k < 0 || k >= n) continue;
    l.push({ origem: "compra", id: x.id, data: x.data, descricao: x.descricao || x.categoria, categoria: x.categoria, valor: valorDasParcelas(x.valor, n)[k], parcela: k + 1, de: n });
  }
  for (const mm of [addM(m, -2), addM(m, -1), m]) for (const o of ocorrencias(st.fixos, mm)) {
    if (fora.has(o.id + "|" + o.chave)) continue;
    if (o.forma !== CARTAO || o.cartao_id !== c.id || mesDaFatura(c, o.data) !== m) continue;
    l.push({ origem: "fixo", id: o.id, chave: o.chave, data: o.data, descricao: o.descricao, categoria: o.categoria, valor: Number(o.valor), parcela: 1, de: 1 });
  }
  const ant = addM(m, -1), pg = st.faturaPaga?.[c.id + "|" + ant];
  if (pg && !fora.has(chaveResto(c.id, m)) && !fora.has(`fatura|${c.id}|${ant}`) && st.faturas.some((f) => f.cartao_id === c.id && mKey(f.vencimento) === ant && f.status === "Paga")) {
    const resto = round2(itensDaFatura(st, c, ant, memo).reduce((t, i) => t + i.valor, 0) - Number(pg.c));
    if (Math.abs(resto) >= 0.01) l.push({ origem: "resto", id: null, chave: chaveResto(c.id, m), data: diaNoMes(ant, c.vencimento), descricao: resto > 0 ? "Resto da fatura anterior" : "Desconto da fatura anterior", categoria: CAT_FATURA, valor: resto, parcela: 1, de: 1 });
  }
  l.sort((a, b) => a.data.localeCompare(b.data)); memo.set(chave, l); return l;
}
export function faturasDoMes(st, m, comFora = false, memo = new Map()) {
  const fora = foraDoMes(st), tira = (f) => { const o = fora.has(chaveFaturaFora(f, m)); return comFora ? { ...f, fora: o } : o ? null : f; };
  const out = st.faturas.filter((f) => !f.cartao_id && mKey(f.vencimento) === m).map((f) => ({ ...f, valor: Number(f.valor), auto: false })).map(tira).filter(Boolean);
  const cartoes = st.cartoes || [];
  if (cartoes.length) {
    for (const c of cartoes) {
      const l = itensDaFatura(st, c, m, memo);
      const calculado = round2(l.reduce((t, i) => t + i.valor, 0));
      const reg = st.faturas.find((f) => f.cartao_id === c.id && mKey(f.vencimento) === m), fixo = Boolean(reg?.valor_fixo);
      const pago = reg?.status === "Paga" ? st.faturaPaga?.[c.id + "|" + m] : null;
      if (!l.length && !fixo && !pago) continue;
      const nova = { id: reg?.id ?? null, auto: true, cartao_id: c.id, cartao: c.nome, vencimento: diaNoMes(m, c.vencimento),
        valor: pago ? Number(pago.v) : fixo ? Number(reg.valor) : Math.max(0, calculado), calculado, congelada: Boolean(pago), valor_fixo: fixo, status: reg?.status || "Aberta", itens: l };
      const t = tira(nova); if (t) out.push(t);
    }
  }
  return out.sort((a, b) => a.vencimento.localeCompare(b.vencimento) || String(a.cartao).localeCompare(String(b.cartao)));
}
export function faturasAte(st, ate, comFora = false) {
  const ms = st.faturas.map((f) => mKey(f.vencimento));
  st.lancamentos.forEach((x) => { if (x.forma === CARTAO && x.cartao_id) ms.push(mKey(x.data)); });
  st.fixos.forEach((f) => { if (f.forma === CARTAO && f.cartao_id) ms.push(mKey(f.desde)); });
  const out = [], memo = new Map();
  if (!ms.length) return out;
  for (let m = ms.sort()[0], g = 0; m <= ate && g < 600; m = addM(m, 1), g++) out.push(...faturasDoMes(st, m, comFora, memo));
  return out;
}
export function proximaFatura(st, cartao, hoje) {
  const m = mesDaFatura(cartao, hoje), f = faturasDoMes(st, m).find((x) => x.cartao_id === cartao.id);
  const fecha = periodoDaFatura(cartao, m).fecha;
  return { mes: m, fecha, dias: diasEntre(hoje, fecha), vencimento: diaNoMes(m, cartao.vencimento), valor: f ? f.valor : 0, paga: f?.status === "Paga" };
}
export function usoDoLimite(st, cartao, limite, hoje) {
  const lim = round2(Number(limite) || 0);
  if (!(lim > 0)) return null;
  const aberta = mesDaFatura(cartao, hoje);
  let usado = faturasAte(st, aberta).filter((f) => f.cartao_id === cartao.id && f.status !== "Paga" && f.vencimento >= hoje).reduce((t, f) => t + f.valor, 0);
  for (const x of st.lancamentos) {
    if (x.tipo !== "Despesa" || x.forma !== CARTAO || x.cartao_id !== cartao.id) continue;
    const n = Math.max(1, Number(x.parcelas) || 1), vals = valorDasParcelas(x.valor, n);
    for (let k = Math.max(0, mesesEntre(mesDaFatura(cartao, x.data), aberta) + 1); k < n; k++) usado += vals[k];
  }
  usado = round2(usado);
  return { limite: lim, usado, livre: round2(lim - usado), pct: Math.round((usado / lim) * 100) };
}
export function calcMes(st, m, hoje) {
  const sum = (a) => round2(a.reduce((s, x) => s + Number(x.valor), 0));
  const doMes = st.lancamentos.filter((x) => mKey(x.data) === m);
  const it = doMes.filter((x) => !ehSaque(x)), saques = doMes.filter(ehSaque);
  const recLanc = sum(it.filter((x) => x.tipo === "Receita"));
  const frTodas = ocorrencias(st.fixos, m, "Receita"), foraSet = foraDoMes(st);
  const fr = frTodas.filter((o) => !foraSet.has(o.id + "|" + o.chave));
  const foraFr = frTodas.filter((o) => foraSet.has(o.id + "|" + o.chave));
  const frT = sum(fr);
  const rec = round2(recLanc + frT);
  const desp = it.filter((x) => x.tipo === "Despesa");
  const vari = sum(desp.filter((x) => !noCartao(x)));
  const comprasCartao = sum(desp.filter(noCartao));
  const resIn = sum(it.filter((x) => x.tipo === "Reserva" && x.forma !== RETIRADA && x.forma !== JA_TINHA));
  const resOut = sum(it.filter((x) => x.tipo === "Reserva" && x.forma === RETIRADA));
  const res = round2(resIn - resOut);
  const fx = contasDoMes(st, m);
  const foraFx = ocorrencias(st.fixos, m).filter((o) => foraDoMes(st).has(o.id + "|" + o.chave));
  const fxT = sum(fx);
  const fxCartao = sum(fx.filter(noCartao));
  const fxCusto = round2(fxT - fxCartao);
  const pagosSet = new Set(st.pagos.map((p) => p.fixo_id + "|" + p.mes));
  const fxPend = sum(fx.filter((o) => !noCartao(o) && !pagosSet.has(o.id + "|" + o.chave)));
  const fat = faturasDoMes(st, m);
  const fatT = sum(fat);
  const fatAberta = sum(fat.filter((c) => c.status !== "Paga"));
  const custo = round2(vari + fxCusto + fatT);
  const saldo = round2(rec - custo - res);
  const cur = mKey(hoje), n = dim(m);
  const fase = m < cur ? "passado" : m > cur ? "futuro" : "atual";
  const dias = fase === "atual" ? Number(hoje.slice(8, 10)) : fase === "passado" ? n : 0;
  const entraPrevisto = fase === "atual" ? Number(st.corridasPrevistas) || 0 : 0;
  const proj = fase === "atual" && dias > 0
    ? round2(projetaDiaADia(st, m, desp.filter((x) => !noCartao(x)), dias, n) + fxCusto + fatT) : custo;
  const frAReceber = fase === "futuro" ? frT : fase === "atual" ? sum(fr.filter((o) => Number(o.data.slice(8, 10)) > dias)) : 0;
  return { it, saques, rec, entraPrevisto, recLanc, fr, foraFr, frT, frAReceber, vari, comprasCartao, res, resIn, resOut, fx, foraFx, fxT, fxCartao, fxCusto, fxPend, pagosSet,
    fat, fatT, fatAberta, custo, saldo, fase, dias, n, proj };
}
export function sequenciaDeDias(st, hoje, semGasto = []) {
  const dias = new Set([...st.lancamentos.map((x) => x.data), ...semGasto]), feitoHoje = dias.has(hoje);
  const d = new Date(hoje + "T12:00:00"); if (!feitoHoje) d.setDate(d.getDate() - 1);
  let n = 0; while (n < 3650 && dias.has(toISO(d))) { n++; d.setDate(d.getDate() - 1); }
  return { dias: n, feitoHoje };
}
export function usoDoTeto(c, teto) {
  const t = round2(Number(teto) || 0);
  if (!(t > 0)) return null;
  const nivel = c.custo > t * 1.2 ? 120 : c.custo > t ? 100 : c.custo >= t * 0.8 ? 80 : 0, projecao = c.fase === "atual" ? c.proj : c.custo;
  return { teto: t, gasto: c.custo, pct: Math.round((c.custo / t) * 100), resta: round2(t - c.custo), nivel, projecao, vaiPassar: c.custo <= t && projecao > t };
}
export function projetaDiaADia(st, m, gastos, dias, n) {
  const total = gastos.reduce((t, x) => t + Number(x.valor), 0);
  const porMes = {};
  st.lancamentos.filter((x) => x.tipo === "Despesa" && !noCartao(x) && mKey(x.data) < m)
    .forEach((x) => { const k = mKey(x.data); porMes[k] = (porMes[k] || 0) + Number(x.valor); });
  const ult = Object.keys(porMes).sort().slice(-3);
  if (ult.length) {
    const hist = ult.reduce((t, k) => t + porMes[k], 0) / ult.length, w = dias / n;
    return Math.max(total, w * (total / dias) * n + (1 - w) * hist);
  }
  if (dias < 5 || gastos.length < 5) return total;
  const vals = gastos.map((x) => Number(x.valor)).sort((a, b) => a - b);
  const mediana = vals.length ? vals[Math.floor((vals.length - 1) / 2)] : 0;
  const rotina = vals.filter((v) => v <= 5 * mediana).reduce((t, v) => t + v, 0);
  return total + (rotina / dias) * (n - dias);
}
function guardadoPorMes(st, destino) {
  const out = {};
  st.lancamentos.filter((x) => x.tipo === "Reserva" && x.categoria === destino && x.forma !== JA_TINHA)
    .forEach((x) => { const k = mKey(x.data); out[k] = round2((out[k] || 0) + sinalRes(x) * Number(x.valor)); });
  return out;
}
export function andamentoDaMeta(st, destino, meta, hoje) {
  const alvo = round2(Number(meta?.valor) || 0);
  if (!(alvo > 0)) return null;
  const cur = mKey(hoje), mapa = guardadoPorMes(st, destino), meses = Object.keys(mapa).sort();
  const jaTinha = round2(st.lancamentos.filter((x) => x.tipo === "Reserva" && x.categoria === destino && x.forma === JA_TINHA && mKey(x.data) <= cur).reduce((t, x) => t + Number(x.valor), 0));
  const guardado = round2(jaTinha + meses.filter((k) => k <= cur).reduce((t, k) => t + mapa[k], 0));
  const falta = round2(Math.max(0, alvo - guardado)), concluida = falta === 0;
  const pct = Math.max(0, Math.min(100, Math.floor((guardado / alvo) * 100)));
  const marco = [100, 75, 50, 25].find((x) => pct >= x) || 0, noMes = mapa[cur] || 0;
  const janela = [1, 2, 3].map((k) => addM(cur, -k)).filter((m) => meses.length && m >= meses[0]);
  const ritmo = round2(Math.max(0, janela.length ? janela.reduce((t, m) => t + (mapa[m] || 0), 0) / janela.length : noMes));
  const porDia = meta?.plano?.freq === "dia" ? round2(Math.max(0, Number(meta.plano.valor) || 0)) : 0;
  const plano = porDia > 0 ? round2(porDia * dim(cur)) : round2(Math.max(0, Number(meta?.plano?.valor) || 0)), diaDoPlano = Math.min(31, Math.max(1, Math.round(Number(meta?.plano?.dia)) || 1));
  const pulou = plano > 0 && (meta?.pulos || []).includes(porDia > 0 ? hoje : cur), passo = plano > 0 ? plano : ritmo;
  let previsao = null;
  if (!concluida && passo > 0) {
    const depois = round2(falta - (pulou ? 0 : Math.max(0, passo - Math.max(0, noMes))));
    const n = depois <= 0 ? 0 : Math.ceil(depois / passo);
    previsao = n <= 600 ? addM(cur, n) : null;
  }
  const ate = /^\d{4}-\d{2}$/.test(meta?.ate || "") ? meta.ate : "";
  let porMes = null, prazoPassou = false, noPrazo = null;
  if (ate && !concluida) {
    if (ate < cur) prazoPassou = true;
    else {
      const faltavaNoComeco = Math.max(0, alvo - (guardado - noMes));
      porMes = Math.ceil((faltavaNoComeco / (mesesEntre(cur, ate) + 1)) * 100) / 100;
      noPrazo = previsao !== null && previsao <= ate;
    }
  }
  const ref = concluida ? null : plano > 0 ? plano : porMes ?? (ritmo > 0 ? ritmo : null);
  const esteMes = ref === null ? null : round2(Math.min(falta, Math.max(0, ref - Math.max(0, noMes))));
  let porDiaNec = null;
  if (ate && !concluida && !prazoPassou) { const diasAte = diasEntre(hoje, `${ate}-${String(dim(ate)).padStart(2, "0")}`) + 1; if (diasAte > 0) porDiaNec = Math.ceil((falta / diasAte) * 100) / 100; }
  return { destino, alvo, guardado, falta, pct, marco, concluida, noMes, ritmo, mesesDeBase: janela.length, plano, porDia, porDiaNec, diaDoPlano, pulou, previsao, ate, porMes, prazoPassou, noPrazo, ref, esteMes };
}
export function metasEmAndamento(st, metas, hoje) {
  return Object.entries(metas || {}).map(([destino, m]) => andamentoDaMeta(st, destino, m, hoje)).filter(Boolean)
    .sort((a, b) => Number(a.concluida) - Number(b.concluida) || (a.ate || "9999-99").localeCompare(b.ate || "9999-99") || b.pct - a.pct || a.destino.localeCompare(b.destino));
}
export function sugestaoDaMeta(a, c) {
  if (!a || c.fase !== "atual") return null;
  if (a.concluida) return { tipo: "feita" };
  if (a.ref !== null && a.esteMes <= 0) return { tipo: "feito", guardado: a.noMes };
  if (a.pulou) return { tipo: "pulou" };
  const sobra = Math.floor(round2(c.rec - c.proj - c.res));
  if (sobra < 10) return { tipo: "apertado" };
  if (a.ref === null) return { tipo: "livre", sobra };
  const completo = sobra >= a.esteMes;
  return { tipo: "guardar", valor: completo ? a.esteMes : sobra, sobra, completo };
}
export function lembreteDaMeta(st, metas, hoje) {
  const c = calcMes(st, mKey(hoje), hoje), dia = Number(hoje.slice(8, 10));
  const d = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1, dia - 1)), ontem = d.toISOString().slice(0, 10);
  const entrou = c.fr.some((o) => o.data === hoje) || st.lancamentos.some((x) => x.tipo === "Receita" && x.data === ontem);
  const quando = entrou ? "entrou" : dia === c.n - 2 ? "sobra" : null;
  if (!quando) return null;
  for (const a of metasEmAndamento(st, metas, hoje)) {
    const s = sugestaoDaMeta(a, c);
    if (s?.tipo === "guardar") return { quando, meta: a, valor: s.valor, sobra: s.sobra, completo: s.completo };
  }
  return null;
}
export function parabensDaMeta(st, metas, hoje) {
  const d = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1, Number(hoje.slice(8, 10)) - 1)), ontem = d.toISOString().slice(0, 10);
  const marcoDe = (v, alvo) => [100, 75, 50, 25].find((x) => Math.floor((v / alvo) * 100) >= x) || 0;
  const out = [];
  for (const [destino, meta] of Object.entries(metas || {})) {
    const alvo = round2(Number(meta?.valor) || 0);
    if (!(alvo > 0)) continue;
    const l = st.lancamentos.filter((x) => x.tipo === "Reserva" && x.categoria === destino && x.data <= ontem);
    const valor = round2(l.filter((x) => x.data === ontem && x.forma !== RETIRADA && x.forma !== JA_TINHA).reduce((t, x) => t + Number(x.valor), 0));
    if (!(valor > 0)) continue;
    const guardado = round2(l.reduce((t, x) => t + sinalRes(x) * Number(x.valor), 0));
    const antes = round2(guardado - l.filter((x) => x.data === ontem).reduce((t, x) => t + sinalRes(x) * Number(x.valor), 0));
    if (guardado <= antes) continue;
    const depois = marcoDe(guardado, alvo), falta = round2(Math.max(0, alvo - guardado));
    out.push({ destino, valor, guardado, alvo, falta, pct: Math.max(0, Math.min(100, Math.floor((guardado / alvo) * 100))), marco: depois > marcoDe(antes, alvo) ? depois : 0, concluida: falta === 0 });
  }
  return out.sort((a, b) => b.marco - a.marco || b.valor - a.valor || a.destino.localeCompare(b.destino))[0] || null;
}
export function diasEntre(a, b) {
  const t = (iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return Math.round((t(b) - t(a)) / 86400000);
}
export function proximosVencimentos(st, hoje, janela = 30) {
  const out = [], cur = mKey(hoje);
  faturasAte(st, addM(cur, Math.max(1, Math.ceil(janela / 28)))).filter((f) => f.status !== "Paga").forEach((f) => {
    const dias = diasEntre(hoje, f.vencimento);
    if (dias <= janela) out.push({ tipo: "fatura", id: f.id, auto: f.auto, cartao_id: f.cartao_id || null, cartao: f.cartao, titulo: `Fatura ${f.cartao}`,
      valor: Number(f.valor), data: f.vencimento, dias, mes: mKey(f.vencimento) });
  });
  const pagos = new Set(st.pagos.map((p) => p.fixo_id + "|" + p.mes));
  [cur, addM(cur, 1)].forEach((m) => {
    contasDoMes(st, m).forEach((o) => {
      if (noCartao(o) || pagos.has(o.id + "|" + o.chave)) return;
      const dias = diasEntre(hoje, o.data);
      if (o.repete === "diario" && (dias > 0 || dias < -3)) return;
      if (dias <= janela) out.push({ tipo: "fixo", id: o.id, titulo: o.descricao, valor: Number(o.valor), data: o.data, dias, mes: m, chave: o.chave, semanal: o.repete === "semanal", diario: o.repete === "diario" });
    });
  });
  return out.sort((a, b) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
}
function ritmoDoRestante(c, hj) {
  const restam = c.n - hj;
  return restam > 0 ? round2(Math.max(0, c.proj - c.fxCusto - c.fatT - c.vari) / restam) : 0;
}
export function rotaDoMes(st, hoje, { comMedia = true } = {}) {
  const m = mKey(hoje), c = calcMes(st, m, hoje);
  if (c.fase !== "atual") return null;
  const n = c.n, hj = Number(hoje.slice(8, 10)), iso = (d) => `${m}-${pad(d)}`;
  const entradas = [
    ...c.fr.map((o) => ({ data: o.data, titulo: o.descricao || "Entrada", valor: Number(o.valor) })),
    ...c.it.filter((x) => x.tipo === "Receita").map((x) => ({ data: String(x.data).slice(0, 10), titulo: x.descricao || x.categoria || "Entrada", valor: Number(x.valor) })),
  ];
  const recebidas = round2(entradas.filter((e) => e.data <= hoje).reduce((t, e) => t + e.valor, 0));
  const fixosPagos = round2(c.fxCusto - c.fxPend), fatPagas = round2(c.fatT - c.fatAberta);
  const saldoHoje = round2(recebidas - c.vari - fixosPagos - fatPagas - c.res);
  const saidas = [
    ...c.fx.filter((o) => !noCartao(o) && !c.pagosSet.has(o.id + "|" + o.chave)).map((o) => ({ data: o.data, titulo: o.descricao || "Conta", valor: Number(o.valor) })),
    ...c.fat.filter((f) => f.status !== "Paga").map((f) => ({ data: String(f.vencimento).slice(0, 10), titulo: `Fatura ${f.cartao}`, valor: Number(f.valor) })),
  ].filter((x) => x.valor > 0);
  const mediaDia = comMedia ? ritmoDoRestante(c, hj) : 0;
  let saldo = saldoHoje, minimo = saldoHoje, zerou = false;
  const pontos = [];
  for (let d = hj; d <= n; d++) {
    const dia = iso(d);
    const ent = d === hj ? [] : entradas.filter((e) => e.data === dia), sai = saidas.filter((x) => (d === hj ? x.data <= dia : x.data === dia));
    saldo = round2(saldo + ent.reduce((t, e) => t + e.valor, 0) - sai.reduce((t, x) => t + x.valor, 0) - (d > hj ? mediaDia : 0));
    const faltaAntes = Math.max(0, round2(-minimo));
    minimo = Math.min(minimo, saldo);
    const zera = saldo < 0 && !zerou;
    if (zera) zerou = true;
    if (ent.length || sai.length || zera) pontos.push({ data: dia, dias: d - hj, entradas: ent.map(({ titulo, valor }) => ({ titulo, valor })), saidas: sai.map(({ titulo, valor }) => ({ titulo, valor })), saldo, precisa: Math.max(0, round2(-minimo)), faltaAntes, zera });
  }
  return { saldoHoje, mediaDia, pontos, prazo: pontos.find((p) => p.precisa > 0) || null, proximo: pontos.find((p) => p.saidas.length) || null, pior: pontos.reduce((a, p) => (!a || p.precisa > a.precisa ? p : a), null) };
}
export function pendenciasParaAviso(st, hoje, { antes = 3, atrasoMax = 30 } = {}) {
  const itens = proximosVencimentos(st, hoje, antes).filter((x) => x.dias >= -atrasoMax && !x.diario);
  return { itens, atrasadas: itens.filter((x) => x.dias < 0).length, hoje: itens.filter((x) => x.dias === 0).length,
    total: round2(itens.reduce((t, x) => t + x.valor, 0)) };
}
const maisDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return toISO(d); };
export function resumoDaSemana(st, hoje, semGasto = []) {
  const de = maisDias(hoje, -6), soma = (l) => round2(l.reduce((t, x) => t + Number(x.valor), 0));
  const gastos = (a, b) => st.lancamentos.filter((x) => x.tipo === "Despesa" && x.data >= a && x.data <= b);
  const l = gastos(de, hoje), total = soma(l), antes = soma(gastos(maisDias(hoje, -13), maisDias(hoje, -7)));
  const porCat = new Map(); l.forEach((x) => porCat.set(x.categoria || "Outros", (porCat.get(x.categoria || "Outros") || 0) + Number(x.valor)));
  const cats = [...porCat].map(([cat, valor]) => ({ cat, valor: round2(valor) })).sort((a, b) => b.valor - a.valor || a.cat.localeCompare(b.cat));
  const m = [...l].sort((a, b) => Number(b.valor) - Number(a.valor) || b.data.localeCompare(a.data))[0];
  const comAlgo = new Set([...st.lancamentos.map((x) => x.data), ...semGasto]);
  const dias = Array.from({ length: 7 }, (_, i) => { const iso = maisDias(de, i); return { iso, total: soma(l.filter((x) => x.data === iso)) }; });
  const itens = proximosVencimentos(st, hoje, 7).filter((x) => x.dias >= -30);
  const c = calcMes(st, mKey(hoje), hoje);
  return { de, ate: hoje, total, n: l.length, antes, dif: antes > 0 ? round2(total - antes) : null, cats: cats.slice(0, 3), outras: soma(cats.slice(3)),
    maior: m ? { descricao: m.descricao || m.categoria, categoria: m.categoria, valor: Number(m.valor), data: m.data } : null,
    dias, anotados: dias.filter((d) => comAlgo.has(d.iso)).length,
    proximas: { itens, total: soma(itens), atrasadas: itens.filter((x) => x.dias < 0).length },
    mes: { custo: c.custo, rec: c.rec, previsto: round2(c.rec - c.proj - c.res) } };
}
export function lembreteDoDia(st, hoje, { semGasto = [], anotouHoje = false, desde = "" } = {}) {
  if (anotouHoje || semGasto.includes(hoje) || st.lancamentos.some((x) => x.data === hoje)) return null;
  const ultima = [...st.lancamentos.map((x) => x.data), ...semGasto, desde].filter((d) => d && d <= hoje).sort().pop();
  if (!ultima) return null;
  const parado = diasEntre(ultima, hoje);
  if (parado > 7) return null;
  return { seq: sequenciaDeDias(st, hoje, semGasto).dias, parado };
}
export const COMUM_DO_CASAL = ["categorias", "limites", "limiteCartao", "teto", "metas", "levarSaldo", "saldoDesde", "saldoInicial", "semGasto", "naoRepetidos", "naoAssinaturas", "revisados", "iconesCat", "fotos", "listaMercado", "precosMercado", "foraDoMes", "valorDaVez", "dataDaVez", "faturaPaga"];
export function comumDoCasal(prefs) {
  const out = {};
  for (const k of COMUM_DO_CASAL) if (prefs && prefs[k] !== undefined && prefs[k] !== null) out[k] = prefs[k];
  return out;
}
