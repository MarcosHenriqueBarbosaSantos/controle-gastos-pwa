// Regras de cálculo do app. Funções puras, sem acesso a tela ou banco,
// para poderem ser testadas isoladamente (ver tests/calc.test.mjs).

// Categorias iniciais. Cada pessoa pode mudar as suas em Ajustes.
export const CATS_PADRAO = {
  Despesa: ["Mercado", "Alimentação", "Transporte", "Moradia", "Contas da casa",
    "Parcelas e financiamentos", "Educação", "Saúde", "Beleza", "Lazer", "Roupas", "Outros"],
  Receita: ["Salário", "Adiantamento", "Renda extra", "Outros"],
  Reserva: ["Reserva de emergência", "Investimentos", "Outros"],   // onde o dinheiro guardado fica
};
// Dinheiro guardado usa o tipo "Reserva": a categoria diz onde ele fica e a forma diz o movimento.
// forma "" = guardou (sai do saldo); forma RETIRADA = retirou (volta para o saldo).
export const RETIRADA = "Retirada";
// forma JA_TINHA = dinheiro que a pessoa já tinha guardado antes de usar o app: soma na caixinha, mas não sai do saldo do mês.
export const JA_TINHA = "Já tinha";
// forma SAQUE = entrada que é só o saque ou o repasse de um ganho que já foi contado (Uber, 99, entrega). Fica no Extrato, mas não soma no mês.
export const SAQUE = "Saque";
export const ehSaque = (x) => x?.tipo === "Receita" && x.forma === SAQUE;
const sinalRes = (x) => (x.forma === RETIRADA ? -1 : 1);
export const FORMAS = ["Pix", "Débito", "Dinheiro", "Boleto", "Cartão de crédito"];
export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
  "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const MES3 = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** "2026-03-15" → "2026-03" */
export const mKey = (iso) => iso.slice(0, 7);
/** Soma k meses a uma chave "AAAA-MM". */
export function addM(m, k) {
  let [y, mo] = m.split("-").map(Number);
  mo += k;
  while (mo > 12) { mo -= 12; y++; }
  while (mo < 1) { mo += 12; y--; }
  return `${y}-${pad(mo)}`;
}
/** Dias no mês "AAAA-MM". */
export const dim = (m) => { const [y, mo] = m.split("-").map(Number); return new Date(y, mo, 0).getDate(); };

/** Aceita "1.234,56", "1234,56", "1234.56", "1.200", "1,234.56" e números. */
export function parseMoney(s) {
  if (typeof s === "number") return s;
  s = String(s ?? "").replace(/[R$\s]/g, "");
  if (!s || !/^[+-]?[\d.,]+$/.test(s)) return NaN;   // letras, "1e3", "0x10" e "Infinity" não são valor
  if (s.includes(",") && s.includes(".") && s.lastIndexOf(".") > s.lastIndexOf(",")) s = s.replace(/,/g, "");   // "1,234.56" (formato americano, comum ao copiar de apps): o último separador é o decimal
  else if ((s.match(/,/g) || []).length > 1) s = s.replace(/,/g, "");   // "1,234,567"
  else if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return Number(s);
}
/** Arredonda para centavos. Mesma regra de js/mercado.js (centavos): 1,005 vira 1,01, sem o erro de 1,005 * 100 = 100,49999. */
export const round2 = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Number((n * 100).toPrecision(15))) / 100 : Math.round(n * 100) / 100; };
/** Maior valor aceito em um lançamento, conta fixa, fatura ou meta: pega o zero digitado a mais. */
export const VALOR_MAX = 9999999.99;

/**
 * Fixos que contam no mês m ("AAAA-MM"). desde/ate são datas "AAAA-MM-01".
 * tipo "Despesa" = gastos fixos; tipo "Receita" = entradas fixas (ex.: salário todo dia 30).
 */
export function fixosDoMes(fixos, m, tipo = "Despesa") {
  return fixos.filter((f) => (f.tipo || "Despesa") === tipo && mKey(f.desde) <= m && (!f.ate || m <= mKey(f.ate)));
}

export const DIAS_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const DIAS3 = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
/** Dia da semana (0 = domingo) de uma data "AAAA-MM-DD". */
export const diaDaSemana = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).getDay();

/**
 * Ocorrências dos fixos no mês m: cada vez que um fixo acontece.
 * - Mensal: uma vez, no dia do vencimento. A chave de "pago" é o dia 1 do mês.
 * - Todo dia (repete = "diario"): uma vez em cada dia do mês, a partir da data de início e, se houver `fim`, até esse dia (o último, inclusive).
 *   A chave de "pago" é a própria data.
 * - Semanal (repete = "semanal"): uma vez em cada dia da semana escolhido, a partir da data de início.
 *   A chave de "pago" é a própria data.
 * Cada ocorrência traz os campos do fixo mais `data` e `chave`.
 */
export function ocorrencias(fixos, m, tipo = "Despesa") {
  const n = dim(m), todas = [];
  fixosDoMes(fixos, m, tipo).forEach((f) => {
    const out = f.vezes || f.datas ? { push: (o) => todas.push({ ...o, ...(f.vezes && o.chave in f.vezes ? { valor: Number(f.vezes[o.chave]) } : {}), ...(f.datas?.[o.chave]?.slice(0, 7) === m ? { data: f.datas[o.chave] } : {}) }) } : todas;   // o valor (ou o dia) que veio diferente só naquele mês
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

/** Prende em cada conta fixa os valores que valem só para uma vez: `valorDaVez` = { "id|chave": valor }. Fica fora da gravação da conta. */
export function prendeVezes(fixos, valorDaVez, dataDaVez) {   // `dataDaVez` = { "id|chave": "AAAA-MM-DD" }: a entrada que atrasou e chega em outro dia do mesmo mês
  for (const [campo, mapa] of [["vezes", valorDaVez], ["datas", dataDaVez]]) {
    const por = new Map(); for (const [k, v] of Object.entries(mapa || {})) { const i = k.lastIndexOf("|"), id = k.slice(0, i); if (!por.has(id)) por.set(id, {}); por.get(id)[k.slice(i + 1)] = v; }
    for (const f of fixos || []) { const v = por.get(String(f.id)); if (v || f[campo]) Object.defineProperty(f, campo, { value: v, configurable: true, writable: true, enumerable: false }); }
  }
}
/**
 * A entrada fixa do mês (o salário) que já devia ter chegado e ninguém confirmou: o app pergunta em vez de contar como certa.
 * Só do dia marcado até 5 dias depois. `vistas` = respostas já dadas ("id|chave|data"): se a data muda, pergunta de novo no dia novo.
 */
export function entradaParaConfirmar(st, hoje, vistas = []) {
  const fora = new Set(st.foraDoMes || []);
  return ocorrencias(st.fixos || [], mKey(hoje), "Receita").find((o) => o.repete !== "semanal" && o.repete !== "diario" && Number(o.valor) > 0 && o.data <= hoje && diasEntre(hoje, o.data) >= -5
    && mKey(o.desde) <= mKey(hoje) && !fora.has(`${o.id}|${o.chave}`) && !vistas.includes(`${o.id}|${o.chave}|${o.data}`)) || null;
}
/** Em que mês a conta pode ser encerrada sem apagar o que já foi pago (ou recebido) no mês `m`. */
export function encerraDesde(st, id, m, hoje) {
  const f = (st.fixos || []).find((x) => x.id === id); if (!f) return m;
  const feita = f.tipo === "Receita" ? (o) => o.data <= hoje && !(st.foraDoMes || []).includes(`${id}|${o.chave}`) : (o) => (st.pagos || []).some((p) => p.fixo_id === id && p.mes === o.chave);
  return ocorrencias([f], m, f.tipo || "Despesa").some(feita) ? addM(m, 1) : m;
}

/** Contas a pagar de um mês, sem as que a pessoa deixou de fora ("id|chave" em st.foraDoMes). */
const foraDoMes = (st) => new Set(st.foraDoMes || []);
const contasDoMes = (st, m) => { const fora = foraDoMes(st); return ocorrencias(st.fixos, m).filter((o) => !fora.has(o.id + "|" + o.chave)); };

/**
 * Todos os meses de uma conta ou entrada fixa, do começo até o mês que vem, para marcar ou desmarcar qualquer um
 * (inclusive meses passados). Conta que repete toda semana ou todo dia: só os últimos 2 meses, para a lista não crescer.
 * Cada linha: { chave, data, mes, valor, estado } com estado "paga", "a pagar", "atrasada", "na fatura" ou "fora"
 * (conta) e "recebida", "prevista" ou "fora" (entrada). `fora` = a pessoa tirou aquele mês.
 */
export function mesesDaFixa(st, id, hoje) {
  const f = (st.fixos || []).find((x) => x.id === id); if (!f) return [];
  const ent = f.tipo === "Receita", fora = foraDoMes(st), pagos = new Set((st.pagos || []).map((p) => p.fixo_id + "|" + p.mes));
  const fimM = addM(mKey(hoje), 1), ini = mKey(f.desde), sem = f.repete === "semanal" || f.repete === "diario";
  let de = ini; if (mesesEntre(de, fimM) > (sem ? 2 : 36)) de = addM(fimM, -(sem ? 2 : 36));
  const out = [];
  for (let m = de; m <= fimM; m = addM(m, 1)) {
    ocorrencias([f], m, ent ? "Receita" : "Despesa").forEach((o) => {
      const k = o.id + "|" + o.chave;
      let estado;
      if (fora.has(k)) estado = "fora";
      else if (ent) estado = o.data <= hoje ? "recebida" : "prevista";
      else if (noCartao(o)) estado = "na fatura";
      else estado = pagos.has(k) ? "paga" : o.data < hoje ? "atrasada" : "a pagar";
      out.push({ id: o.id, chave: o.chave, data: o.data, mes: m, valor: Number(o.valor), estado });
    });
  }
  return out.sort((a, b) => b.data.localeCompare(a.data));
}

export const CARTAO = "Cartão de crédito";
export const CAT_FATURA = "Faturas de cartão";
const noCartao = (x) => x.forma === CARTAO;

/* ===================== Cartões e faturas ===================== */
export const diaNoMes = (m, d) => `${m}-${pad(Math.min(dim(m), Math.max(1, Number(d) || 1)))}`;
/** Quantos meses de a até b ("AAAA-MM"). */
export const mesesEntre = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

/**
 * Mês ("AAAA-MM") em que vence a fatura de uma compra feita em `data`.
 * A fatura fecha no dia `fechamento`: compras antes desse dia entram na fatura que fecha no mês;
 * compras do dia do fechamento em diante vão para a seguinte. O vencimento é o próximo dia
 * `vencimento` depois do fechamento (no mesmo mês, ou no mês seguinte se o dia for menor).
 */
export function mesDaFatura(cartao, data) {
  const m = mKey(data), d = Number(data.slice(8, 10));
  const fecha = d < Math.min(Number(cartao.fechamento), dim(m)) ? m : addM(m, 1);
  return Number(cartao.vencimento) > Number(cartao.fechamento) ? fecha : addM(fecha, 1);
}

/** Período de compras de uma fatura que vence no mês m: do fechamento anterior até a véspera do fechamento. */
export function periodoDaFatura(cartao, m) {
  const fim = Number(cartao.vencimento) > Number(cartao.fechamento) ? m : addM(m, -1), ini = addM(fim, -1);
  const d = (mm) => Math.min(Number(cartao.fechamento), dim(mm));
  return { de: `${ini}-${pad(d(ini))}`, ate: toISO(new Date(Number(fim.slice(0, 4)), Number(fim.slice(5)) - 1, d(fim) - 1)), fecha: `${fim}-${pad(d(fim))}` };
}

/** Valor de cada parcela. Os centavos que sobram da divisão ficam na primeira. */
export function valorDasParcelas(valor, n) {
  n = Math.max(1, Math.floor(Number(n) || 1));
  const base = Math.floor((Number(valor) * 100) / n + 1e-6) / 100, out = Array(n).fill(base);
  out[0] = round2(Number(valor) - base * (n - 1));
  return out;
}

/**
 * Uma compra parcelada hoje: `cobradas` = parcelas de faturas que já fecharam; `ficam` = essas mais a da fatura aberta;
 * `resta` = o valor das que ainda vêm depois da fatura aberta (o que dá para antecipar) e `nResta` quantas são. À vista = null.
 */
export function parcelasDaCompra(cartao, x, hoje) {
  const n = Math.max(1, Number(x.parcelas) || 1); if (!cartao || n < 2) return null;
  const v = valorDasParcelas(x.valor, n), soma = (a) => round2(a.reduce((t, y) => t + y, 0)), aberta = mesDaFatura(cartao, hoje);
  const cobradas = Math.min(n, Math.max(0, mesesEntre(mesDaFatura(cartao, x.data), aberta))), ficam = Math.min(n, cobradas + 1);
  return { n, cobradas, ficam, aberta, valorCobrado: soma(v.slice(0, cobradas)), valorFicam: soma(v.slice(0, ficam)), resta: soma(v.slice(ficam)), nResta: n - ficam, some: soma(v.slice(cobradas)), nSome: n - cobradas };
}

/** A chave que guarda "esta fatura não é mais devida" em foraDoMes: uma por cartão (ou por fatura lançada à mão) e mês. */
export const chaveFaturaFora = (f, m) => `fatura|${f.cartao_id || f.id}|${m}`;
export const chaveResto = (cartao_id, m) => `resto|${cartao_id}|${m}`;
/** O que compõe a fatura de um cartão no mês m: as parcelas das compras, os gastos fixos e o que ficou da fatura anterior. */
function itensDaFatura(st, c, m, memo) {
  const chave = c.id + "|" + m; if (memo.has(chave)) return memo.get(chave);
  const fora = foraDoMes(st), l = [];
  for (const x of st.lancamentos) {
    if (x.tipo !== "Despesa" || x.forma !== CARTAO || x.cartao_id !== c.id) continue;
    const n = Math.max(1, Number(x.parcelas) || 1), k = mesesEntre(mesDaFatura(c, x.data), m);
    if (k < 0 || k >= n) continue;
    l.push({ origem: "compra", id: x.id, data: x.data, descricao: x.descricao || x.categoria, categoria: x.categoria, valor: valorDasParcelas(x.valor, n)[k], parcela: k + 1, de: n });
  }
  // Um gasto fixo no cartão conta como uma compra em cada data em que acontece.
  for (const mm of [addM(m, -2), addM(m, -1), m]) for (const o of ocorrencias(st.fixos, mm)) {
    if (fora.has(o.id + "|" + o.chave)) continue;   // a conta fixa que a pessoa tirou daquele mês não entra na fatura
    if (o.forma !== CARTAO || o.cartao_id !== c.id || mesDaFatura(c, o.data) !== m) continue;
    l.push({ origem: "fixo", id: o.id, chave: o.chave, data: o.data, descricao: o.descricao, categoria: o.categoria, valor: Number(o.valor), parcela: 1, de: 1 });
  }
  // v406: a fatura paga não muda mais. O que mudou depois (ou o que ficou sem pagar) entra na seguinte.
  const ant = addM(m, -1), pg = st.faturaPaga?.[c.id + "|" + ant];
  if (pg && !fora.has(chaveResto(c.id, m)) && !fora.has(`fatura|${c.id}|${ant}`) && st.faturas.some((f) => f.cartao_id === c.id && mKey(f.vencimento) === ant && f.status === "Paga")) {
    const resto = round2(itensDaFatura(st, c, ant, memo).reduce((t, i) => t + i.valor, 0) - Number(pg.c));
    if (Math.abs(resto) >= 0.01) l.push({ origem: "resto", id: null, chave: chaveResto(c.id, m), data: diaNoMes(ant, c.vencimento), descricao: resto > 0 ? "Resto da fatura anterior" : "Desconto da fatura anterior", categoria: CAT_FATURA, valor: resto, parcela: 1, de: 1 });
  }
  l.sort((a, b) => a.data.localeCompare(b.data)); memo.set(chave, l); return l;
}
/**
 * Faturas que vencem no mês m.
 * - Lançadas à mão (sem cartão cadastrado): valem pelo valor digitado.
 * - Calculadas: uma por cartão cadastrado, somando as parcelas das compras e os gastos fixos
 *   daquele cartão que caem nessa fatura. Se existe um registro em st.faturas para o cartão e o mês,
 *   ele guarda a situação (Paga/Aberta) e, quando valor_fixo é verdadeiro, o valor corrigido à mão.
 * Cada fatura calculada traz `itens` (o que compõe o valor) e `calculado` (a soma dos itens).
 */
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

/** Todas as faturas (à mão e calculadas) do primeiro mês com movimento de cartão até o mês `ate`. */
export function faturasAte(st, ate, comFora = false) {
  const ms = st.faturas.map((f) => mKey(f.vencimento));
  st.lancamentos.forEach((x) => { if (x.forma === CARTAO && x.cartao_id) ms.push(mKey(x.data)); });
  st.fixos.forEach((f) => { if (f.forma === CARTAO && f.cartao_id) ms.push(mKey(f.desde)); });
  const out = [], memo = new Map();
  if (!ms.length) return out;
  for (let m = ms.sort()[0], g = 0; m <= ate && g < 600; m = addM(m, 1), g++) out.push(...faturasDoMes(st, m, comFora, memo));
  return out;
}

/**
 * O que já está comprometido nos cartões nos próximos meses (a partir do mês `de`): por mês, o total e cada item,
 * com a parcela (3/10) e o que acaba naquele mês. Fatura já paga não entra.
 * @returns {{m:string, total:number, itens:{descricao:string, cartao:string, valor:number, parcela:number, de:number, origem:string, ultima:boolean}[]}[]}
 */
export function parcelasPorMes(st, de, meses = 6) {
  const out = [];
  for (let i = 0, m = de; i < meses; i++, m = addM(m, 1)) {
    const fats = faturasDoMes(st, m).filter((f) => f.auto && f.status !== "Paga");
    const itens = fats.flatMap((f) => f.itens.map((x) => ({ descricao: x.descricao, cartao: f.cartao, valor: x.valor, parcela: x.parcela, de: x.de, origem: x.origem, ultima: x.de > 1 && x.parcela === x.de })))
      .sort((a, b) => b.valor - a.valor);
    if (itens.length) out.push({ m, total: round2(fats.reduce((t, f) => t + f.valor, 0)), itens });
  }
  return out;
}

/** A fatura do cartão que está aberta hoje: o dia em que fecha, quantos dias faltam, o vencimento e quanto ela soma até agora. */
export function proximaFatura(st, cartao, hoje) {
  const m = mesDaFatura(cartao, hoje), f = faturasDoMes(st, m).find((x) => x.cartao_id === cartao.id);
  const fecha = periodoDaFatura(cartao, m).fecha;
  return { mes: m, fecha, dias: diasEntre(hoje, fecha), vencimento: diaNoMes(m, cartao.vencimento), valor: f ? f.valor : 0, paga: f?.status === "Paga" };
}

/**
 * Quanto do limite do cartão está ocupado, como no banco: as faturas ainda por pagar (a aberta e as fechadas que não venceram)
 * e as parcelas de compras que caem nas faturas seguintes. Fatura vencida e não marcada como paga fica de fora:
 * ela já aparece como conta atrasada, e quase sempre a pessoa só esqueceu de marcar. Sem limite, devolve null.
 */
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

/**
 * O cartão à vista no Início: para cada cartão ativo, a fatura aberta (os mesmos números da tela Cartões), o dia em que fecha e vence,
 * a fatura já fechada que ainda não venceu (a que se paga agora), o limite usado e o que já está lançado para os próximos meses.
 * O primeiro da lista é o principal: o de maior fatura aberta (empate fica na ordem de cadastro).
 * @param {object} st       dados (lancamentos, fixos, faturas, cartoes)
 * @param {object} limites  { idDoCartao: limite } (as preferências da pessoa)
 * @param {string} hoje     "AAAA-MM-DD"
 * @param {number} meses    quantos meses depois da fatura aberta entram em "Próximos meses"
 * @returns {{id:string, nome:string, valor:number, mes:string, fecha:string, dias:number, vencimento:string, paga:boolean, perto:boolean,
 *   fechada:{valor:number, vencimento:string}|null, limite:{limite:number, usado:number, livre:number, pct:number}|null, proximos:{m:string, valor:number}[]}[]}
 */
export function cartoesAVista(st, limites, hoje, meses = 2) {
  const ks = (st.cartoes || []).filter((c) => c.ativo !== false);
  const lista = ks.map((c, ordem) => {
    const p = proximaFatura(st, c, hoje), daqui = (m) => faturasDoMes(st, m).find((f) => f.cartao_id === c.id) || null;
    const ant = daqui(addM(p.mes, -1)), fechada = ant && ant.status !== "Paga" && ant.vencimento >= hoje && ant.valor > 0 ? { valor: round2(ant.valor), vencimento: ant.vencimento } : null;
    const proximos = [];
    for (let i = 1; i <= meses; i++) { const m = addM(p.mes, i), f = daqui(m); if (f && f.status !== "Paga" && f.valor > 0) proximos.push({ m, valor: round2(f.valor) }); }
    return { id: c.id, nome: c.nome, valor: round2(p.valor), mes: p.mes, fecha: p.fecha, dias: p.dias, vencimento: p.vencimento, paga: p.paga,
      perto: p.dias <= 5 && p.valor > 0 && !p.paga, fechada, limite: usoDoLimite(st, c, limites?.[c.id], hoje), proximos, ordem };
  });
  return lista.sort((a, b) => b.valor - a.valor || a.ordem - b.ordem).map(({ ordem, ...x }) => x);
}

/**
 * Compras e fixos no cartão, feitos no mês m, que não estão ligados a nenhum cartão cadastrado.
 * Esses valores não entram em fatura calculada: só contam se a pessoa lançar a fatura à mão.
 */
export function semCartaoNoMes(st, m) {
  const ids = new Set((st.cartoes || []).map((c) => c.id)), solto = (x) => x.forma === CARTAO && !ids.has(x.cartao_id);
  const a = st.lancamentos.filter((x) => x.tipo === "Despesa" && mKey(x.data) === m && solto(x));
  const b = ocorrencias(st.fixos, m).filter(solto);
  return round2([...a, ...b].reduce((t, x) => t + Number(x.valor), 0));
}

/**
 * Mudar um fixo "a partir do mês m" sem mexer no passado: o fixo antigo é encerrado no mês anterior
 * e nasce um novo, com os dados alterados, começando em m. Devolve o que gravar em cada um.
 */
export function novaVersaoDeFixo(f, patch, m) {
  const campos = ["tipo", "descricao", "categoria", "dia", "valor", "forma", "ate", "repete", "dia_semana", "cartao_id"];
  const novo = {};
  campos.forEach((k) => { if (f[k] !== undefined) novo[k] = f[k]; });
  return { encerra: { ate: addM(m, -1) + "-01" }, novo: { ...novo, tipo: f.tipo || "Despesa", ...patch, desde: m + "-01" } };
}

/**
 * Números de um mês.
 *
 * Regra do cartão: o que é comprado no cartão (lançamento ou fixo com forma "Cartão de crédito")
 * NÃO entra no custo do mês da compra. A cobrança entra no mês em que a fatura vence.
 *
 * @param {{lancamentos:any[], fixos:any[], pagos:any[], faturas:any[], cartoes?:any[]}} st
 * @param {string} m   mês "AAAA-MM"
 * @param {string} hoje data de hoje "AAAA-MM-DD"
 */
export function calcMes(st, m, hoje) {
  const sum = (a) => round2(a.reduce((s, x) => s + Number(x.valor), 0));
  const doMes = st.lancamentos.filter((x) => mKey(x.data) === m);
  const it = doMes.filter((x) => !ehSaque(x)), saques = doMes.filter(ehSaque);   // saque já foi contado nos ganhos: aparece no Extrato, mas fica fora de todas as somas
  const recLanc = sum(it.filter((x) => x.tipo === "Receita"));   // entradas lançadas à mão
  const frTodas = ocorrencias(st.fixos, m, "Receita"), foraSet = foraDoMes(st);
  const fr = frTodas.filter((o) => !foraSet.has(o.id + "|" + o.chave));             // entradas fixas: entram sozinhas, por mês ou por semana (menos as que a pessoa marcou "não recebi")
  const foraFr = frTodas.filter((o) => foraSet.has(o.id + "|" + o.chave));          // as entradas que ficaram de fora deste mês
  const frT = sum(fr);
  const rec = round2(recLanc + frT);
  const desp = it.filter((x) => x.tipo === "Despesa");
  const vari = sum(desp.filter((x) => !noCartao(x)));          // dia a dia pago fora do cartão
  const comprasCartao = sum(desp.filter(noCartao));            // vai para uma fatura futura
  // Guardado do mês = o que foi guardado menos o que foi retirado (pode ficar negativo).
  const resIn = sum(it.filter((x) => x.tipo === "Reserva" && x.forma !== RETIRADA && x.forma !== JA_TINHA));
  const resOut = sum(it.filter((x) => x.tipo === "Reserva" && x.forma === RETIRADA));
  const res = round2(resIn - resOut);
  const fx = contasDoMes(st, m);                                // cada vez que um gasto fixo acontece no mês
  const foraFx = ocorrencias(st.fixos, m).filter((o) => foraDoMes(st).has(o.id + "|" + o.chave));   // o que a pessoa deixou de fora deste mês
  const fxT = sum(fx);                                          // todos os fixos do mês
  const fxCartao = sum(fx.filter(noCartao));                    // fixos cobrados na fatura
  const fxCusto = round2(fxT - fxCartao);                       // fixos pagos fora do cartão
  const pagosSet = new Set(st.pagos.map((p) => p.fixo_id + "|" + p.mes));   // "id|chave" de cada ocorrência paga
  // A pagar: só os fixos fora do cartão. Os que vão no cartão são pagos junto com a fatura.
  const fxPend = sum(fx.filter((o) => !noCartao(o) && !pagosSet.has(o.id + "|" + o.chave)));
  const fat = faturasDoMes(st, m);                               // faturas que vencem neste mês (à mão e calculadas)
  const fatT = sum(fat);
  const fatAberta = sum(fat.filter((c) => c.status !== "Paga"));
  const custo = round2(vari + fxCusto + fatT);
  const saldo = round2(rec - custo - res);
  const cur = mKey(hoje), n = dim(m);
  const fase = m < cur ? "passado" : m > cur ? "futuro" : "atual";
  const dias = fase === "atual" ? Number(hoje.slice(8, 10)) : fase === "passado" ? n : 0;
  const entraPrevisto = fase === "atual" ? Number(st.corridasPrevistas) || 0 : 0;   // motorista: o que as corridas do resto do mês devem trazer
  const proj = fase === "atual" && dias > 0
    ? round2(projetaDiaADia(st, m, desp.filter((x) => !noCartao(x)), dias, n) + fxCusto + fatT) : custo;
  // Entradas fixas que ainda não chegaram: no mês atual, as de dia posterior a hoje; em mês futuro, todas.
  const frAReceber = fase === "futuro" ? frT : fase === "atual" ? sum(fr.filter((o) => Number(o.data.slice(8, 10)) > dias)) : 0;
  return { it, saques, rec, entraPrevisto, recLanc, fr, foraFr, frT, frAReceber, vari, comprasCartao, res, resIn, resOut, fx, foraFx, fxT, fxCartao, fxCusto, fxPend, pagosSet,
    fat, fatT, fatAberta, custo, saldo, fase, dias, n, proj };
}

/**
 * "Falta pagar" do mês (recebe o resultado de calcMes): as contas fixas pagas fora do cartão que ainda não foram marcadas
 * como pagas, mais as faturas do mês ainda em aberto. Conta deixada fora do mês e conta fixa no cartão (já está na fatura) não entram.
 * É o mesmo número, com o mesmo nome, no Início, no Extrato, em Contas do mês, no calendário e na Jornada.
 */
export function faltaPagarNoMes(c) {
  const fat = (c?.fat || []).filter((f) => f.status !== "Paga" && Number(f.valor) > 0).reduce((t, f) => t + Number(f.valor), 0);
  return round2((Number(c?.fxPend) || 0) + fat);
}

/* ===================== Entender o mês ===================== */
/**
 * Para onde vai o dinheiro do mês: as partes do que sai, o que foi guardado e o que sobra (ou falta).
 * As partes somadas com a sobra dão o que entra; a sobra é o saldo do mês.
 * Quando a pessoa retirou mais do que guardou, a diferença conta como dinheiro que entrou.
 * @returns {{partes:{k:string,nome:string,valor:number,pct:number}[], entra:number, saidas:number, sobra:number, sobraPct:number, limitePct:number|null}}
 *   pct é a largura de cada parte em uma régua de 0 a 100; limitePct marca onde acaba o que entra, quando as saídas passam disso.
 */
export function raioX(c) {
  const partes = [{ k: "fixos", nome: "Contas fixas", valor: c.fxCusto }, { k: "dia", nome: "Dia a dia", valor: c.vari },
    { k: "faturas", nome: "Faturas", valor: c.fatT }, { k: "guardado", nome: "Guardado", valor: Math.max(0, c.res) }].filter((p) => p.valor > 0);
  const saidas = round2(partes.reduce((t, p) => t + p.valor, 0)), entra = round2(c.rec + Math.max(0, -c.res));
  const sobra = round2(entra - saidas), base = Math.max(entra, saidas, 0.01);
  return { partes: partes.map((p) => ({ ...p, pct: (p.valor / base) * 100 })), entra, saidas, sobra,
    sobraPct: sobra > 0 ? (sobra / base) * 100 : 0, limitePct: sobra < 0 && entra > 0 ? (entra / base) * 100 : null };
}

/**
 * A cor do resumo no alto da tela: diz, num relance, como o mês está.
 * - "estourado" (vermelho): as saídas já passaram das entradas, ou o custo passou do limite do mês.
 * - "atencao" (laranja): ainda sobra, mas no ritmo atual o mês fecha no vermelho, ou passa do limite, ou já usou 80% dele.
 * - "ok" (verde): está sobrando e nada indica que vai faltar.
 * - "neutro": mês sem entradas e sem custo (ainda não há o que avaliar).
 * Só o mês em andamento olha para a previsão; meses fechados e futuros usam o número que já têm.
 * @returns {{nivel:"ok"|"atencao"|"estourado"|"neutro", motivo:string, projSobra:number|null}}
 */
export function estadoDoMes(c, teto = 0) {
  const sobra = raioX(c).sobra, atual = c.fase === "atual", projSobra = atual ? round2(c.rec + (c.entraPrevisto || 0) - c.proj - c.res) : null, u = usoDoTeto(c, teto);
  const real = (v) => `R$ ${Math.round(Math.abs(v)).toLocaleString("pt-BR")}`;
  if (!(c.rec > 0) && !(c.custo > 0) && !(c.res > 0)) return { nivel: "neutro", motivo: "", projSobra };
  if (sobra < 0) return { nivel: "estourado", motivo: `As saídas passaram das entradas em ${real(sobra)}.`, projSobra };
  if (u && u.nivel >= 100) return { nivel: "estourado", motivo: `Passou ${real(u.gasto - u.teto)} do limite do mês.`, projSobra };
  if (atual && projSobra < 0) return { nivel: "atencao", motivo: `Se o dia a dia continuar nesse ritmo, o mês fecha ${real(projSobra)} no vermelho (gastos maiores que as entradas).`, projSobra };
  if (u && atual && u.vaiPassar) return { nivel: "atencao", motivo: `Se o dia a dia continuar nesse ritmo, o mês passa do limite de ${real(u.teto)}.`, projSobra };
  if (u && u.nivel >= 80) return { nivel: "atencao", motivo: `Já usou ${u.pct}% do limite do mês.`, projSobra };
  return { nivel: "ok", motivo: atual ? "Se o dia a dia continuar nesse ritmo, o mês fecha com sobra." : c.fase === "passado" ? "O mês fechou com sobra." : "", projSobra };
}

/**
 * Quanto dá para gastar por dia, de hoje até o fim do mês, sem o mês fechar no vermelho.
 * Parte do saldo do mês, que já desconta o que foi gasto, todas as contas fixas e as faturas. Só existe no mês atual.
 */
export function livrePorDia(c) {
  if (c.fase !== "atual") return null;
  const restam = c.n - c.dias + 1;   // contando hoje
  return { restam, valor: c.saldo > 0 ? round2(c.saldo / restam) : 0 };
}

/** O que saiu do bolso em um dia (sem as compras no cartão, que só pesam na fatura). É o que entra na conta do "ainda cabem hoje". */
export function gastoAVistaDoDia(st, dia) {
  return round2(st.lancamentos.filter((x) => x.tipo === "Despesa" && x.data === dia && !noCartao(x)).reduce((t, x) => t + Number(x.valor), 0));
}

/**
 * Mês atual com contas ou gastos, mas sem nenhuma entrada (nem salário, nem entrada fixa): a pessoa ainda não disse quanto recebe.
 * Nesse caso "sobra" e "no vermelho" não querem dizer nada, e o Início pede a entrada em vez de assustar.
 */
export function semEntradaNoMes(c) {
  return c.fase === "atual" && !(c.rec > 0) && (c.it.length + c.fx.length + c.fat.length) > 0;
}

/** v381: o mês só tem o que entra (o salário) e nenhuma conta, gasto, fatura nem guardado: "100% livre" e a nota 80 não dizem nada ainda. */
export function soTemEntrada(c) {
  return c.fase === "atual" && c.rec > 0 && c.fx.length === 0 && c.fat.length === 0 && !(c.vari > 0) && !(c.comprasCartao > 0) && !(c.res !== 0);
}

/**
 * "Dia a dia" do mês: o que foi pago FORA do cartão (Pix, débito, dinheiro). É a mesma conta no Extrato, no Planejar e no Início.
 * A compra no cartão não entra aqui: ela vai para a fatura do mês em que vencer. `nota` é o texto curto igual nas telas.
 * @param {ReturnType<typeof calcMes>} c
 * @param {(v:number)=>string} fmt formata dinheiro (a tela passa o brl dela)
 */
export function diaADiaDoMes(c, fmt = (v) => String(v)) {
  const noCartao = round2(c.comprasCartao || 0);
  return { valor: round2(c.vari), noCartao, nota: noCartao > 0 ? `Fora do cartão. No cartão (${fmt(noCartao)}): vai para a fatura.` : "Fora do cartão." };
}

/**
 * O que foi comprado no cartão neste mês e em que mês a fatura cobra. Não muda nenhuma conta do mês (compra no cartão continua fora do custo do mês da compra):
 * só deixa isso visível, com a mesma frase no Início e no Extrato. Conta a primeira parcela de cada compra (a que cai na próxima fatura).
 * @returns {{itens:{mes:string, valor:number}[], total:number, frase:string}}
 */
export function noCartaoDoMes(st, m, fmt = (v) => String(v)) {
  const c = calcMes(st, m, m + "-01"), mapa = new Map((st.cartoes || []).map((k) => [k.id, k])), por = {};
  const soma = (data, cartaoId, v) => { const k = mapa.has(cartaoId) ? mesDaFatura(mapa.get(cartaoId), data) : addM(m, 1); por[k] = round2((por[k] || 0) + v); };
  for (const x of c.it.filter((y) => y.tipo === "Despesa" && noCartao(y))) soma(x.data, x.cartao_id, valorDasParcelas(x.valor, x.parcelas)[0]);
  for (const o of c.fx.filter(noCartao)) soma(o.data, o.cartao_id, Number(o.valor));
  // v381: o valor de cada mês é o da FATURA daquele mês (compras do mês, parcelas antigas e gastos fixos no cartão), o mesmo do cartão do Início e da tela Cartões.
  const daFatura = (k) => round2(faturasDoMes(st, k).filter((f) => f.status !== "Paga").reduce((t, f) => t + Number(f.valor), 0));
  const itens = Object.keys(por).sort().map((k) => ({ mes: k, valor: Math.max(por[k], daFatura(k)) })).filter((x) => x.valor > 0), total = round2(itens.reduce((t, x) => t + x.valor, 0));
  return { itens, total, frase: itens.length ? `No cartão, vem em ${itens.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}: ${fmt(x.valor)}`).join("; ")}` : "" };
}

/**
 * A tela Contas, em três abas, cada uma com total, pago e falta (as três usam a mesma regra do Extrato e do Início):
 *  - mes: as contas fixas do mês (menos as de todo dia) e, à parte, as entradas fixas (total, recebido e o que ainda entra);
 *  - previstas: o que ainda vai vencer ou venceu e falta pagar (contas fora do cartão, de todo dia inclusive, e faturas abertas), com o que já foi pago adiantado;
 *  - dia: os gastos que variam (lançados fora do cartão, que é o "dia a dia" do Extrato) mais as contas de todo dia.
 * O que vai na fatura do cartão entra no total, mas não em pago nem em falta: é pago junto com a fatura.
 * @param {ReturnType<typeof calcMes>} c
 */
export function contasPorAba(c, hoje) {
  const soma = (a) => round2(a.reduce((t, x) => t + Number(x.valor), 0)), paga = (o) => c.pagosSet.has(o.id + "|" + o.chave), diaria = (o) => o.repete === "diario";
  const fixas = c.fx.filter((o) => !diaria(o)), aVista = fixas.filter((o) => !noCartao(o));
  const mes = { itens: fixas, total: soma(fixas), pago: soma(aVista.filter(paga)), falta: soma(aVista.filter((o) => !paga(o))), naFatura: soma(fixas.filter(noCartao)),
    entradas: { itens: c.fr, total: round2(c.frT), recebido: soma(c.fr.filter((o) => o.data <= hoje)), falta: soma(c.fr.filter((o) => o.data > hoje)) } };
  const aindaVence = c.fx.filter((o) => !noCartao(o) && (!paga(o) || o.data >= hoje)), faturas = c.fat.filter((f) => Number(f.valor) > 0 && (f.status !== "Paga" || String(f.vencimento).slice(0, 10) >= hoje));
  const pagasP = soma(aindaVence.filter(paga)) + soma(faturas.filter((f) => f.status === "Paga")), totalP = soma(aindaVence) + soma(faturas);
  const previstas = { itens: aindaVence, faturas, total: round2(totalP), pago: round2(pagasP), falta: round2(totalP - pagasP) };
  const todoDia = c.fx.filter(diaria), lancados = c.it.filter((x) => x.tipo === "Despesa" && !noCartao(x));
  const diaPagas = soma(todoDia.filter((o) => !noCartao(o) && paga(o))), diaCartao = soma(todoDia.filter(noCartao)), lancTotal = soma(lancados);
  const dia = { lancados, todoDia, lancadosTotal: lancTotal, todoDiaTotal: soma(todoDia), total: round2(lancTotal + soma(todoDia)), pago: round2(lancTotal + diaPagas), falta: round2(soma(todoDia) - diaCartao - diaPagas), naFatura: diaCartao };
  return { mes, previstas, dia };
}

/**
 * Quanto ainda dá para gastar HOJE. O saldo do mês já desconta o que foi gasto hoje, então a conta volta
 * esse gasto: a fatia do dia = (saldo + gasto de hoje) ÷ dias que restam (contando hoje); o que sobra dela é o que ainda cabe.
 * Só existe no mês atual; sem sobra no mês, a fatia é zero e `resta` fica negativo (quanto já passou).
 */
export function podeGastarHoje(c, gastoHoje = 0, metas = 0) {   // `metas`: o que falta guardar das caixinhas, quando a pessoa pediu para contar (o mesmo do Livre do mês)
  if (c.fase !== "atual") return null;
  const restam = c.n - c.dias + 1, livre = round2(c.saldo - Math.max(0, Number(metas) || 0) + gastoHoje), fatia = livre > 0 ? round2(livre / restam) : 0;
  return { fatia, gasto: round2(gastoHoje), resta: round2(fatia - gastoHoje), restam };
}

/**
 * Lista curta do que pede ação agora, na ordem de urgência (no máximo 3):
 * contas atrasadas, contas que vencem hoje, faturas de cartão sem valor para os próximos 7 dias e o dia ainda sem anotação.
 * Cada item: { tipo, titulo, sub, valor?, alvo } — `alvo` diz onde a pessoa resolve (venc, fatura, lancar).
 */
export function oQueFazerAgora(st, hoje, semGasto = []) {
  const itens = [], reais = proximosVencimentos(st, hoje, 7), soma = (a) => round2(a.reduce((t, x) => t + x.valor, 0));
  const atras = reais.filter((x) => x.dias < 0), hojeV = reais.filter((x) => x.dias === 0);
  if (atras.length) itens.push({ tipo: "atrasada", titulo: atras.length === 1 ? `${atras[0].titulo} está atrasada` : `${atras.length} contas atrasadas`, sub: "Pague ou marque como paga", valor: soma(atras), alvo: "venc" });
  if (hojeV.length) itens.push({ tipo: "hoje", titulo: hojeV.length === 1 ? `${hojeV[0].titulo} vence hoje` : `${hojeV.length} contas vencem hoje`, sub: "Marque como paga quando pagar", valor: soma(hojeV), alvo: "venc" });
  const sem = faturasSemValor(st, hoje, 7);
  if (sem.length) itens.push({ tipo: "fatura", titulo: sem.length === 1 ? `Falta o valor da fatura ${sem[0].titulo}` : `Faltam os valores de ${sem.length} faturas`, sub: sem[0].dias <= 0 ? "Vence hoje" : `Vence em ${sem[0].dias} ${sem[0].dias === 1 ? "dia" : "dias"}`, alvo: "venc" });
  const fez = st.lancamentos.some((x) => x.data === hoje) || semGasto.includes(hoje);
  if (!fez) itens.push({ tipo: "dia", titulo: "Nada anotado hoje", sub: "Anote o que gastou ou marque que não gastou nada", alvo: "lancar" });
  return itens.slice(0, 3);
}

/**
 * Dias seguidos com anotação, terminando hoje (ou ontem, se hoje ainda não tem nada).
 * Conta o dia que tem algum lançamento ou que a pessoa marcou como "não gastei nada".
 */
export function sequenciaDeDias(st, hoje, semGasto = []) {
  const dias = new Set([...st.lancamentos.map((x) => x.data), ...semGasto]), feitoHoje = dias.has(hoje);
  const d = new Date(hoje + "T12:00:00"); if (!feitoHoje) d.setDate(d.getDate() - 1);
  let n = 0; while (n < 3650 && dias.has(toISO(d))) { n++; d.setDate(d.getDate() - 1); }
  return { dias: n, feitoHoje };
}

/** O que foi gasto em um dia: total e quantidade de lançamentos (com o que foi no cartão). */
export function gastoDoDia(st, dia) {
  const l = st.lancamentos.filter((x) => x.tipo === "Despesa" && x.data === dia);
  return { total: round2(l.reduce((t, x) => t + Number(x.valor), 0)), n: l.length };
}

/**
 * Compara o gasto do dia a dia deste mês, até hoje, com o do mês anterior até o mesmo dia.
 * Devolve null quando o mês anterior não tem gastos até esse dia (não há com o que comparar) ou fora do mês atual.
 */
export function comparaComMesAnterior(st, c, m) {
  if (c.fase !== "atual") return null;
  const ant = addM(m, -1), ate = `${ant}-${pad(Math.min(c.dias, dim(ant)))}`;
  const l = st.lancamentos.filter((x) => x.tipo === "Despesa" && !noCartao(x) && mKey(x.data) === ant && x.data <= ate);
  if (!l.length) return null;
  const antes = round2(l.reduce((t, x) => t + Number(x.valor), 0));
  return { antes, agora: c.vari, dif: round2(c.vari - antes), mes: ant };
}

/**
 * Limite do mês: o máximo que a pessoa estimou gastar. Compara com o custo do mês (dia a dia, contas fixas e faturas).
 * nivel: 0 (tranquilo), 80 (chegou a 80% do limite), 100 (passou do limite) ou 120 (passou em mais de 20%).
 * vaiPassar: ainda não passou, mas no ritmo atual o mês fecha acima do limite.
 * Devolve null quando não há limite definido.
 */
/**
 * Primeiros passos: o que a pessoa já cadastrou e o que ainda falta para o app conseguir mostrar o mês dela.
 * @param {object} st    dados (lancamentos, fixos, faturas, cartoes)
 * @param {{semRenda?:boolean, semCartao?:boolean}} guia  o que a pessoa disse que não tem (renda fixa, cartão)
 * @returns {{itens:{k:string, feito:boolean, n:number}[], feitos:number, total:number, completo:boolean}}
 */
export function primeirosPassos(st, guia = {}) {
  const entradas = st.fixos.filter((f) => f.tipo === "Receita"), contas = st.fixos.filter((f) => (f.tipo || "Despesa") === "Despesa");
  const gastos = st.lancamentos.filter((x) => x.tipo === "Despesa"), cartoes = st.cartoes || [];
  const itens = [
    { k: "renda", feito: entradas.length > 0 || st.lancamentos.some((x) => x.tipo === "Receita") || Boolean(guia?.semRenda), n: entradas.length },
    { k: "contas", feito: contas.length > 0, n: contas.length },
    { k: "cartao", feito: cartoes.length > 0 || (st.faturas || []).length > 0 || Boolean(guia?.semCartao), n: cartoes.length },
    { k: "gasto", feito: gastos.length > 0, n: gastos.length },
  ];
  const feitos = itens.filter((i) => i.feito).length;
  return { itens, feitos, total: itens.length, completo: feitos === itens.length };
}

export function usoDoTeto(c, teto) {
  const t = round2(Number(teto) || 0);
  if (!(t > 0)) return null;
  const nivel = c.custo > t * 1.2 ? 120 : c.custo > t ? 100 : c.custo >= t * 0.8 ? 80 : 0, projecao = c.fase === "atual" ? c.proj : c.custo;
  return { teto: t, gasto: c.custo, pct: Math.round((c.custo / t) * 100), resta: round2(t - c.custo), nivel, projecao, vaiPassar: c.custo <= t && projecao > t };
}

/**
 * Limites de gasto por categoria: quanto já foi usado de cada limite no mês.
 * @param {object} limites  { "Mercado": 800, ... }
 * @returns {{cat:string, gasto:number, limite:number, pct:number, passou:number}[]}
 */
export function usoDosLimites(c, limites = {}, extras = {}) {
  const gasto = new Map(catMap(c));
  return Object.entries(limites || {}).filter(([, v]) => Number(v) > 0).map(([cat, v]) => {
    // extras: o que sobrou do limite no mês passado (limite com rolagem). Sem ele, a conta é a de sempre.
    const g = gasto.get(cat) || 0, extra = round2(Number(extras?.[cat]) || 0), limite = round2(Number(v) + extra);
    return { cat, gasto: g, limite, ...(extra > 0 ? { extra } : {}), pct: Math.round((g / limite) * 100), passou: g > limite ? round2(g - limite) : 0 };
  }).sort((a, b) => b.pct - a.pct);
}

/**
 * Previsão dos gastos do dia a dia até o fim do mês.
 * - Com histórico (até 3 meses anteriores com gastos): mistura o ritmo atual com a média desses meses.
 *   No começo do mês pesa mais o histórico; no fim, pesa mais o ritmo atual.
 * - Sem histórico: mantém a média diária, mas não repete compras pontuais grandes
 *   (acima de 5 vezes o gasto típico), como a compra do mês no mercado. Nos primeiros dias,
 *   ou com poucos lançamentos, não projeta nada além do que já foi gasto.
 * Nunca fica abaixo do que já foi gasto.
 */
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
  // Com poucos dados (menos de 5 dias ou de 5 gastos) não dá para falar em ritmo: não extrapola.
  if (dias < 5 || gastos.length < 5) return total;
  const vals = gastos.map((x) => Number(x.valor)).sort((a, b) => a - b);
  const mediana = vals.length ? vals[Math.floor((vals.length - 1) / 2)] : 0;
  const rotina = vals.filter((v) => v <= 5 * mediana).reduce((t, v) => t + v, 0);
  return total + (rotina / dias) * (n - dias);
}

/**
 * Tudo o que compõe o custo do mês, item por item, cada um com a sua categoria.
 * - Gastos do dia a dia e fixos pagos fora do cartão.
 * - Fatura calculada: o app sabe o que tem dentro, então cada compra entra na sua categoria; se o valor foi
 *   corrigido para mais, a diferença fica em "Faturas de cartão".
 * - Fatura lançada à mão (ou corrigida para menos que a soma): entra inteira em "Faturas de cartão".
 * origem: "gasto" | "fixo" | "cartao" (compra dentro de uma fatura) | "fatura".
 */
export function itensDoCusto(c) {
  // `ref` diz de onde o item veio, para a tela abrir a edição certa ao tocar: um lançamento, um fixo ou uma fatura.
  const out = [], refFatura = (f) => ({ k: "fatura", id: f.id || null, cartao_id: f.cartao_id || null, cartao: f.cartao, venc: f.vencimento });
  c.it.filter((x) => x.tipo === "Despesa" && !noCartao(x)).forEach((x) =>
    out.push({ origem: "gasto", data: x.data, descricao: x.descricao || x.categoria, categoria: x.categoria, valor: Number(x.valor), forma: x.forma || "", ref: { k: "lanc", id: x.id } }));
  c.fx.filter((f) => !noCartao(f)).forEach((f) =>
    out.push({ origem: "fixo", data: f.data, descricao: f.descricao, categoria: f.categoria, valor: Number(f.valor), forma: f.forma || "", prazo: Boolean(f.ate), ref: { k: "fixo", id: f.id } }));
  c.fat.forEach((f) => {
    const dif = f.auto ? round2(f.valor - f.calculado) : 0;
    if (!f.auto || dif < 0) return out.push({ origem: "fatura", data: f.vencimento, descricao: `Fatura ${f.cartao}`, categoria: CAT_FATURA, valor: Number(f.valor), cartao: f.cartao, ref: refFatura(f) });
    f.itens.forEach((i) => out.push({ origem: "cartao", data: i.data, descricao: i.descricao, categoria: i.categoria, valor: i.valor, cartao: f.cartao, parcela: i.parcela, de: i.de,
      fixo: i.origem === "fixo", ref: { k: i.origem === "fixo" ? "fixo" : "lanc", id: i.id } }));
    if (dif > 0) out.push({ origem: "fatura", data: f.vencimento, descricao: `Fatura ${f.cartao}: diferença do valor corrigido`, categoria: CAT_FATURA, valor: dif, cartao: f.cartao, ref: refFatura(f) });
  });
  return out;
}

/** Para onde foi o custo do mês, por categoria, do maior para o menor. */
export function catMap(c) {
  const m = {};
  itensDoCusto(c).forEach((i) => { m[i.categoria] = (m[i.categoria] || 0) + i.valor; });
  return Object.entries(m).map(([k, v]) => [k, round2(v)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
}

/** Compras feitas no cartão neste mês, por categoria (ainda não cobradas). */
export function comprasCartaoPorCategoria(c) {
  const m = {};
  c.it.filter((x) => x.tipo === "Despesa" && noCartao(x)).forEach((x) => { m[x.categoria] = (m[x.categoria] || 0) + Number(x.valor); });
  c.fx.filter(noCartao).forEach((f) => { m[f.categoria] = (m[f.categoria] || 0) + Number(f.valor); });
  return Object.entries(m).map(([k, v]) => [k, round2(v)]).sort((a, b) => b[1] - a[1]);
}

/** Custo acumulado dia a dia: gastos no dia do lançamento, fixos e faturas no dia do vencimento. */
export function custoAcumulado(c) {
  const n = c.n, byDay = Array(n + 1).fill(0), det = Array.from({ length: n + 1 }, () => []);
  const dia = (d) => Math.min(n, Math.max(1, d || 1));
  c.it.filter((x) => x.tipo === "Despesa" && !noCartao(x)).forEach((x) => {
    const d = Number(x.data.slice(8, 10));
    byDay[d] += Number(x.valor); det[d].push([x.descricao || x.categoria, Number(x.valor)]);
  });
  c.fx.filter((f) => !noCartao(f)).forEach((f) => {
    const d = Number(f.data.slice(8, 10));
    byDay[d] += Number(f.valor); det[d].push([`${f.descricao} (fixo)`, Number(f.valor)]);
  });
  c.fat.forEach((f) => {
    const d = dia(Number(f.vencimento.slice(8, 10)));
    byDay[d] += Number(f.valor); det[d].push([`Fatura ${f.cartao}`, Number(f.valor)]);
  });
  const cum = [0];
  for (let d = 1; d <= n; d++) cum[d] = round2(cum[d - 1] + byDay[d]);
  return { cum, det };
}

/** Categorias de quem ainda não personalizou: as padrão mais as que a pessoa já usou. */
export function categoriasIniciais(st) {
  const out = { Despesa: [...CATS_PADRAO.Despesa], Receita: [...CATS_PADRAO.Receita], Reserva: [...CATS_PADRAO.Reserva] };
  const add = (tipo, c) => { if (c && out[tipo] && !out[tipo].includes(c)) out[tipo].push(c); };
  st.lancamentos.forEach((x) => add(x.tipo, x.categoria));
  st.fixos.forEach((f) => add(f.tipo === "Receita" ? "Receita" : "Despesa", f.categoria));
  return out;
}

/** Primeiro mês ("AAAA-MM") com algum lançamento ou gasto fixo; null se não há nada. */
export function primeiroMes(st) {
  const ms = [...st.lancamentos.map((x) => mKey(x.data)), ...st.fixos.map((f) => mKey(f.desde))];
  return ms.length ? ms.sort()[0] : null;
}

/**
 * Soma dos saldos dos meses anteriores a m, a partir de `desde` (ou do primeiro mês com dados).
 * É o valor que "sobrou" ou "faltou" e passa para o mês m.
 */
export function saldoAnterior(st, m, hoje, desde = null, viradas = []) {
  const first = primeiroMes(st);
  if (!first) return 0;
  let cur = desde && desde > first ? desde : first, total = 0, guard = 0;
  // Mês "virado": o saldo dele (sobra ou falta) não é levado para os meses seguintes.
  while (cur < m && guard++ < 600) { if (!viradas.includes(cur)) total += calcMes(st, cur, hoje).saldo; cur = addM(cur, 1); }
  return round2(total);
}

/**
 * Saldo acumulado até o fim do mês m: o que a pessoa já tinha quando começou (`inicial`),
 * mais o saldo dos meses anteriores, mais o saldo do próprio mês (que não conta se o mês foi virado).
 * O saldo inicial só vale do mês de início em diante.
 */
export function saldoAcumulado(st, m, hoje, { desde = null, inicial = 0, viradas = [] } = {}) {
  const first = primeiroMes(st), inicio = desde && (!first || desde > first) ? desde : first;
  const base = !inicio || m >= inicio ? Number(inicial) || 0 : 0;
  const proprio = viradas.includes(m) ? 0 : calcMes(st, m, hoje).saldo;
  return round2(base + saldoAnterior(st, m, hoje, desde, viradas) + proprio);
}

/**
 * Contas que já venceram e não foram marcadas como pagas, do primeiro mês (ou de `desde`) até hoje:
 * gastos fixos fora do cartão e faturas em aberto. Mês virado não esconde atraso: a conta continua devida.
 * @returns {{itens:{tipo:"fatura"|"fixo", id:string, titulo:string, valor:number, data:string, dias:number, mes:string, chave?:string, auto?:boolean, cartao_id?:string|null, cartao?:string}[],
 *   total:number, porMes:{mes:string, n:number, total:number}[]}}  dias é negativo (quantos dias de atraso); porMes do mais antigo para o mais novo
 */
export function contasEmAtraso(st, hoje, desde = null) {
  const first = primeiroMes(st), cur = mKey(hoje);
  if (!first) return { itens: [], total: 0, porMes: [] };
  const ini = desde && desde > first ? desde : first, itens = [];
  const pagos = new Set(st.pagos.map((p) => p.fixo_id + "|" + p.mes));
  for (let m = ini, g = 0; m <= cur && g < 600; m = addM(m, 1), g++) {
    contasDoMes(st, m).forEach((o) => {
      if (noCartao(o) || pagos.has(o.id + "|" + o.chave) || o.data >= hoje) return;
      if (o.repete === "diario" && diasEntre(hoje, o.data) < -3) return;   // dia antigo sem marcar de um gasto de todo dia não vira atraso
      itens.push({ tipo: "fixo", id: o.id, titulo: o.descricao, valor: Number(o.valor), data: o.data, dias: diasEntre(hoje, o.data), mes: m, chave: o.chave });
    });
  }
  faturasAte(st, cur).filter((f) => f.status !== "Paga" && f.vencimento < hoje && mKey(f.vencimento) >= ini && Number(f.valor) > 0).forEach((f) => {
    itens.push({ tipo: "fatura", id: f.id, auto: f.auto, cartao_id: f.cartao_id || null, cartao: f.cartao, titulo: `Fatura ${f.cartao}`, valor: Number(f.valor), data: f.vencimento, dias: diasEntre(hoje, f.vencimento), mes: mKey(f.vencimento) });
  });
  itens.sort((a, b) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
  const por = new Map();
  itens.forEach((i) => { const x = por.get(i.mes) || { mes: i.mes, n: 0, total: 0 }; x.n++; x.total = round2(x.total + i.valor); por.set(i.mes, x); });
  return { itens, total: round2(itens.reduce((t, i) => t + i.valor, 0)), porMes: [...por.values()].sort((a, b) => a.mes.localeCompare(b.mes)) };
}

/**
 * A lista de atraso explicada e agrupada, para o Início e a tela de atrasadas mostrarem exatamente a mesma coisa.
 * `at` é o resultado de contasEmAtraso; `soMes` (opcional): "AAAA-MM" deixa só as contas daquele mês de origem; "<AAAA-MM" deixa só as de meses antes dele.
 * @returns {{n:number,total:number,itens:object[],grupos:{mes:string,n:number,total:number,itens:object[]}[],mesesAnteriores:number,atrasoDoMes:number,
 *   repetidas:{titulo:string,n:number}[],resumo:string}} grupos do mais antigo para o mais novo; cada item ganha `atraso` (dias, positivo).
 */
export function atrasoExplicado(at, hoje, soMes = "") {
  const cur = mKey(hoje), itens = (at?.itens || []).filter((x) => !soMes || (soMes[0] === "<" ? x.mes < soMes.slice(1) : x.mes === soMes)).map((x) => ({ ...x, atraso: Math.max(1, -Number(x.dias || 0)) }));
  itens.sort((a, b) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
  const por = new Map();
  itens.forEach((x) => { const g = por.get(x.mes) || { mes: x.mes, n: 0, total: 0, itens: [] }; g.n++; g.total = round2(g.total + x.valor); g.itens.push(x); por.set(x.mes, g); });
  const grupos = [...por.values()].sort((a, b) => a.mes.localeCompare(b.mes));
  const mesesAnteriores = itens.filter((x) => x.mes < cur).length, atrasoDoMes = itens.length - mesesAnteriores;
  const cont = new Map(); itens.forEach((x) => { if (x.tipo === "fixo") cont.set(x.titulo, (cont.get(x.titulo) || 0) + 1); });
  const repetidas = [...cont.entries()].filter(([, n]) => n >= 3).map(([titulo, n]) => ({ titulo, n })).sort((a, b) => b.n - a.n);
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  let resumo = "";
  if (itens.length) resumo = mesesAnteriores && atrasoDoMes ? `${plural(mesesAnteriores, "conta", "contas")} de meses anteriores e ${plural(atrasoDoMes, "conta", "contas")} deste mês, sem pagamento marcado.`
    : mesesAnteriores ? `${plural(mesesAnteriores, "conta", "contas")} de meses anteriores sem pagamento marcado.` : `${plural(atrasoDoMes, "conta", "contas")} deste mês ${atrasoDoMes === 1 ? "venceu" : "venceram"} sem pagamento marcado.`;
  return { n: itens.length, total: round2(itens.reduce((t, x) => t + x.valor, 0)), itens, grupos, mesesAnteriores, atrasoDoMes, repetidas, resumo };
}

/**
 * v379: junta os dias de uma conta de "todo dia" (como a Parcela Carro mãe) em uma linha só ("3 dias, R$ 600"), em vez de uma linha por dia.
 * Qualquer outra conta (mensal, semanal, fatura) fica uma linha por conta. O número de contas e o total não mudam: só o jeito de mostrar.
 * Cada linha: o primeiro item (o dia mais antigo) mais `n` (quantos dias), `itens` (todos), `valor` (a soma) e `todoDia`.
 * @param {object[]} itens  contas (de contasEmAtraso ou atrasoExplicado)  @param {{id:string,repete?:string}[]} fixos
 */
export function agrupaTodoDia(itens, fixos = []) {
  const diaria = new Set((fixos || []).filter((f) => f.repete === "diario").map((f) => f.id)), out = [], por = new Map();
  (itens || []).forEach((x) => {
    if (x.tipo === "fixo" && diaria.has(x.id)) {
      const g = por.get(x.id);
      if (g) { g.itens.push(x); g.n++; g.valor = round2(g.valor + Number(x.valor)); g.atraso = Math.max(g.atraso || 0, x.atraso || 0); return; }
      const nova = { ...x, todoDia: true, n: 1, itens: [x], valor: round2(Number(x.valor)) }; por.set(x.id, nova); out.push(nova); return;
    }
    out.push({ ...x, todoDia: false, n: 1, itens: [x], valor: round2(Number(x.valor)) });
  });
  return out;
}

/**
 * Conta fixa esquecida: uma conta fixa (mensal, sem prazo) com 2 ou mais meses seguidos sem pagamento, ainda em andamento (o último mês sem pagar é o atual ou o anterior).
 * A pessoa responde "Você ainda paga isso?". `respostas` guarda o "Sim, ainda pago": { idDaConta: "AAAA-MM-DD" }; a pergunta só volta depois de `DIAS_SEM_PERGUNTAR` dias.
 * `at` é o resultado de contasEmAtraso (a mesma lista do Início, do Extrato e da tela de atrasadas), então o que sai daqui some igual de todos os lugares.
 * `encerrarEm` = o mês do atraso mais antigo depois do último pagamento: é o mês para "Encerrar a partir deste mês" (o último mês pago continua valendo).
 * @returns {{id:string,titulo:string,valor:number,meses:string[],n:number,total:number,ultimoPago:string|null,encerrarEm:string,itens:object[]}[]} a mais atrasada primeiro
 */
export const DIAS_SEM_PERGUNTAR = 30;
export function fixasEsquecidas(at, st, hoje, respostas = {}) {
  const cur = mKey(hoje), pagos = st.pagos || [], por = new Map();
  (at?.itens || []).filter((x) => x.tipo === "fixo").forEach((x) => { const l = por.get(x.id) || []; l.push(x); por.set(x.id, l); });
  const out = [];
  por.forEach((itens, id) => {
    const f = (st.fixos || []).find((z) => z.id === id);
    if (!f || f.tipo === "Receita" || f.ate || (f.repete && f.repete !== "mensal")) return;
    const sim = respostas?.[id];
    if (sim && diasEntre(sim, hoje) < DIAS_SEM_PERGUNTAR) return;
    const ultimoPago = pagos.filter((p) => p.fixo_id === id).map((p) => mKey(p.mes)).sort().pop() || null;
    const meses = [...new Set(itens.map((x) => x.mes))].filter((m) => !ultimoPago || m > ultimoPago).sort();
    if (!meses.length || meses[meses.length - 1] < addM(cur, -1)) return;
    let n = 1; for (let i = meses.length - 1; i > 0 && meses[i - 1] === addM(meses[i], -1); i--) n++;
    if (n < 2) return;
    const seus = itens.filter((x) => x.mes >= meses[0]);
    out.push({ id, titulo: f.descricao, valor: Number(f.valor), meses, n, total: round2(seus.reduce((t, x) => t + x.valor, 0)), ultimoPago, encerrarEm: meses[0], itens: seus });
  });
  return out.sort((a, b) => b.n - a.n || a.titulo.localeCompare(b.titulo));
}

/**
 * Ganho contado em dobro: uma Entrada nova que parece o saque ou o repasse de um ganho de jornada que já foi lançado.
 * O ganho da jornada vira lançamento de Entrada com descrição "Ganhos: Uber + 99". Os ganhos dos últimos 31 dias
 * menos o que já foi marcado como saque nesse período são o que ainda "não foi sacado" (v370: antes eram só 7 dias, e um saque feito
 * uma semana depois, ou maior que o ganho, entrava de novo). A entrada é parecida quando:
 *  - tem uma palavra de app, de saque ou de transferência (Uber, 99, inDrive, saque, repasse, transferência...) ou o nome de um app dos ganhos; e
 *  - ainda há ganho não sacado.
 * `tipo: "total"`: o valor cabe no que ainda não foi sacado (tudo é saque). `tipo: "parte"`: o valor passa disso; o que cabe é saque
 * (`saque`) e o que passa (`resto`) é dinheiro novo. Use `dividirSaque` para montar as linhas.
 * Quem importar entradas de fora (aviso do banco, extrato) usa a mesma função e `comoSaque` para marcar.
 * @param {{lancamentos:any[]}} st  @param {{tipo:string,valor:number,descricao?:string,categoria?:string,forma?:string}} entrada
 * @param {{naoPerguntar?:string[]}} [op]  descrições (já sem acento e minúsculas) que a pessoa já disse que "não é saque"
 * @returns {{tipo:"total"|"parte", naoSacado:number, ganhos:number, sacado:number, saque:number, resto:number}|null}  null = não parece
 */
export const PALAVRAS_DE_SAQUE = /\b(uber|99|99pop|99food|indrive|in drive|ifood|rappi|loggi|lalamove|saque|sacar|sacado|repasse|entrega|entregas|transferencia|transferencias|transf|ted)\b/;
export const JANELA_SAQUE = 31;
export function entradaParecidaComGanho(st, entrada, hoje, { naoPerguntar = [] } = {}) {
  if (!entrada || entrada.tipo !== "Receita" || entrada.forma === SAQUE || !(Number(entrada.valor) > 0)) return null;
  const de = addDiasISO(hoje, -(JANELA_SAQUE - 1)), lan = st.lancamentos || [];
  const ganhosL = lan.filter((x) => x.tipo === "Receita" && x.forma !== SAQUE && /^(ganhos|corridas)\s*:/i.test(String(x.descricao || "").trim()) && String(x.data).slice(0, 10) >= de && String(x.data).slice(0, 10) <= hoje);
  const ganhos = round2(ganhosL.reduce((t, x) => t + Number(x.valor), 0));
  const sacado = round2(lan.filter((x) => ehSaque(x) && String(x.data).slice(0, 10) >= de && String(x.data).slice(0, 10) <= hoje).reduce((t, x) => t + Number(x.valor), 0));
  const naoSacado = round2(Math.max(0, ganhos - sacado));
  if (!(naoSacado > 0)) return null;
  const texto = semAcento(`${entrada.descricao || ""} ${entrada.categoria || ""}`);
  if (naoPerguntar.includes(semAcento(entrada.descricao || ""))) return null;
  const apps = new Set(ganhosL.flatMap((x) => String(x.descricao).split(":").slice(1).join(":").split("+").map((n) => semAcento(n)).filter((n) => n.length >= 2)));
  const diz = PALAVRAS_DE_SAQUE.test(texto) || [...apps].some((n) => texto.includes(n));
  if (!diz) return null;
  const valor = round2(Number(entrada.valor));
  return valor <= naoSacado + 0.004 ? { tipo: "total", naoSacado, ganhos, sacado, saque: valor, resto: 0 }
    : { tipo: "parte", naoSacado, ganhos, sacado, saque: naoSacado, resto: round2(valor - naoSacado) };
}
/** As linhas que a entrada vira depois da resposta "É saque?": só o saque, ou o saque do que já foi ganho mais uma entrada nova do que passou. */
export function dividirSaque(entrada, par, resposta = "saque") {
  if (resposta === "saque" && par?.tipo === "parte") return [comoSaque({ ...entrada, valor: par.saque }), { ...entrada, valor: par.resto, import_key: null }];   // "dividir"
  if (resposta === "tudo") return [comoSaque(entrada)];
  if (resposta === "saque") return [comoSaque(entrada)];
  return [entrada];
}
/** A entrada marcada como saque: o mesmo lançamento, que continua no Extrato mas não soma no mês. */
export const comoSaque = (entrada) => ({ ...entrada, forma: SAQUE });
const addDiasISO = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/**
 * Recomeço: o quanto deixar sobrar por mês, por semana e por dia para repor `devido` em 1, 3 ou 6 meses.
 * `sobraMedia` é o que costuma sobrar por mês (média dos últimos meses fechados). Cada opção diz se cabe nesse ritmo.
 * A sugerida é a mais curta que cabe; se nenhuma cabe, a mais longa (parcela menor), avisando que pede entrada extra ou corte.
 * @returns {{meses:number, porMes:number, porSemana:number, porDia:number, cabe:boolean, sugerida:boolean}[]}
 */
export function opcoesDeRecomeco(devido, sobraMedia = 0, prazos = [1, 3, 6]) {
  if (!(devido > 0)) return [];
  const cap = Math.max(0, Number(sobraMedia) || 0);
  const ops = prazos.map((meses) => { const porMes = round2(devido / meses); return { meses, porMes, porSemana: round2(porMes / 4.345), porDia: round2(porMes / 30), cabe: porMes <= cap + 0.004, sugerida: false }; });
  const i = ops.findIndex((o) => o.cabe);
  ops[i >= 0 ? i : ops.length - 1].sugerida = true;
  return ops;
}

/**
 * Pôr o mês em ordem: o tamanho das contas, o que ficou para trás, quanto falta para sobrar e quantos dias a reserva cobre.
 * No mês em andamento a conta usa a previsão de fechamento (no ritmo atual do dia a dia) e diz se só cortar gasto resolve.
 * @returns {{mes:string, fase:string, virado:boolean, entradas:number, contasDoMes:number, aPagar:number, diaADia:number, guardadoNoMes:number, saldoDoMes:number,
 *   acumulado:number, previsto:number|null, faltaNoMes:number, faltaAcumulado:number, diasRestantes:number, mediaDia:number, corteMaximo:number,
 *   porDiaParaFechar:number, soCortarResolve:boolean, faltaEntrar:number, atraso:{total:number,n:number}, reserva:number, gastoPorDia:number, diasDeReserva:number,
 *   sobraMedia:number, devido:number, recomeco:ReturnType<typeof opcoesDeRecomeco>}}
 */
export function planoDoMes(st, m, hoje, { desde = null, inicial = 0, viradas = [], levar = true } = {}) {
  const c = calcMes(st, m, hoje), at = contasEmAtraso(st, hoje, desde), virado = viradas.includes(m);
  const acumulado = levar ? saldoAcumulado(st, m, hoje, { desde, inicial, viradas }) : (virado ? 0 : c.saldo);
  const atual = c.fase === "atual", previsto = atual ? round2(c.rec - c.proj - c.res) : null;
  const falta = Math.max(0, -(atual ? previsto : c.saldo)), diasRestantes = atual ? c.n - c.dias : 0;
  const mediaDia = c.dias > 0 ? round2(c.vari / c.dias) : 0, corteMaximo = round2(mediaDia * diasRestantes);
  const soCortarResolve = falta > 0 && diasRestantes > 0 && falta <= corteMaximo + 0.004;
  // Reserva: quanto há guardado e quantos dias de gasto ela cobre (gasto médio por dia dos até 3 últimos meses fechados; sem histórico, o do mês).
  const fechados = [1, 2, 3].map((k) => addM(m, -k)).map((x) => calcMes(st, x, hoje)).filter((x) => x.custo > 0);
  const gastoPorDia = round2(fechados.length ? fechados.reduce((t, x) => t + x.custo / x.n, 0) / fechados.length : (atual ? c.proj : c.custo) / c.n);
  // Reserva é só o que está na caixinha de reserva. Dinheiro da viagem não paga imprevisto. Sem uma caixinha com esse nome, vale tudo o que está guardado.
  const caixas = guardadoPorDestino(st, m), dela = caixas.filter(([k]) => /reserva|emerg|imprevist/i.test(k));
  const reserva = Math.max(0, round2((dela.length ? dela : caixas).reduce((t, x) => t + x[1], 0)));
  // O que repor: o buraco do acumulado; se o mês foi virado, o que faltou nele (a pessoa ainda pode querer repor).
  const sobraMedia = fechados.length ? round2(fechados.reduce((t, x) => t + x.saldo, 0) / fechados.length) : 0;
  const devido = virado ? round2(Math.max(0, -c.saldo)) : round2(Math.max(0, -acumulado));
  return { mes: m, fase: c.fase, virado, entradas: c.rec, contasDoMes: round2(c.fxCusto + c.fatT), aPagar: faltaPagarNoMes(c), diaADia: c.vari, guardadoNoMes: c.res,
    saldoDoMes: c.saldo, acumulado, previsto, faltaNoMes: round2(falta), faltaAcumulado: round2(Math.max(0, -acumulado)), diasRestantes, mediaDia, corteMaximo,
    porDiaParaFechar: soCortarResolve ? round2(falta / diasRestantes) : 0, soCortarResolve, faltaEntrar: round2(Math.max(0, falta - (diasRestantes > 0 ? corteMaximo : 0))),
    atraso: { total: at.total, n: at.itens.length }, reserva: round2(reserva), gastoPorDia, diasDeReserva: gastoPorDia > 0 ? Math.floor(reserva / gastoPorDia) : 0,
    sobraMedia, devido, recomeco: opcoesDeRecomeco(devido, sobraMedia) };
}

/** Total guardado até o fim do mês m, somando todos os destinos (guardado menos retirado). */
export function reservaAcumulada(st, m) {
  return round2(guardadoPorDestino(st, m).reduce((s, x) => s + x[1], 0));
}

/** Quanto há guardado em cada destino até o fim do mês m: [["Investimentos", 500], ...], do maior para o menor. */
export function guardadoPorDestino(st, m) {
  const tot = {};
  st.lancamentos.filter((x) => x.tipo === "Reserva" && mKey(x.data) <= m)
    .forEach((x) => { tot[x.categoria] = (tot[x.categoria] || 0) + sinalRes(x) * Number(x.valor); });
  return Object.entries(tot).map(([k, v]) => [k, round2(v)]).filter((x) => x[1] !== 0).sort((a, b) => b[1] - a[1]);
}

/* ===================== Metas do dinheiro guardado ===================== */
/** Quanto entrou (menos o que saiu) em um destino, mês a mês: { "2026-09": 300, ... }. */
function guardadoPorMes(st, destino) {
  const out = {};
  st.lancamentos.filter((x) => x.tipo === "Reserva" && x.categoria === destino && x.forma !== JA_TINHA)
    .forEach((x) => { const k = mKey(x.data); out[k] = round2((out[k] || 0) + sinalRes(x) * Number(x.valor)); });
  return out;
}

/**
 * Andamento de uma meta: quanto a pessoa quer juntar em um destino ("Reserva de emergência") e, se quiser, até quando.
 * A conta é só valor e tempo: o que já tem, o que falta e em quantos meses. NÃO estima rendimento de investimento.
 * - ritmo: média do que foi guardado por mês nos últimos meses fechados (até 3), contando do primeiro mês em que a pessoa
 *   guardou ali. Sem mês fechado, vale o que foi guardado neste mês (mesesDeBase = 0).
 * - previsao: mês em que a meta fica pronta se o ritmo continuar; null quando não há ritmo.
 * - porMes: com data, quanto guardar por mês (deste mês até o da data) para chegar a tempo. Não muda ao longo do mês.
 * - plano: o combinado da pessoa ("guardar R$ 300 todo mês, no dia 5"). É opcional e não é uma conta: ela pode pular o mês.
 *   Quando existe, a previsão usa o valor do plano no lugar do ritmo.
 * - ref / esteMes: a parte de um mês (o plano; sem plano, o porMes; sem data, o ritmo) e quanto dela ainda falta guardar neste mês.
 * @param {{valor:number, ate?:string, plano?:{valor:number, dia?:number}, pulos?:string[]}} meta  ate é "AAAA-MM" ou vazio
 */
export function andamentoDaMeta(st, destino, meta, hoje) {
  const alvo = round2(Number(meta?.valor) || 0);
  if (!(alvo > 0)) return null;
  const cur = mKey(hoje), mapa = guardadoPorMes(st, destino), meses = Object.keys(mapa).sort();
  // O que a pessoa já tinha antes do app conta no total da meta, mas não no ritmo nem no que foi guardado neste mês.
  const jaTinha = round2(st.lancamentos.filter((x) => x.tipo === "Reserva" && x.categoria === destino && x.forma === JA_TINHA && mKey(x.data) <= cur).reduce((t, x) => t + Number(x.valor), 0));
  const guardado = round2(jaTinha + meses.filter((k) => k <= cur).reduce((t, k) => t + mapa[k], 0));
  const falta = round2(Math.max(0, alvo - guardado)), concluida = falta === 0;
  const pct = Math.max(0, Math.min(100, Math.floor((guardado / alvo) * 100)));
  const marco = [100, 75, 50, 25].find((x) => pct >= x) || 0, noMes = mapa[cur] || 0;
  const janela = [1, 2, 3].map((k) => addM(cur, -k)).filter((m) => meses.length && m >= meses[0]);
  const ritmo = round2(Math.max(0, janela.length ? janela.reduce((t, m) => t + (mapa[m] || 0), 0) / janela.length : noMes));
  // Combinado por mês (valor do mês) ou por dia (valor de cada dia; o mês equivale a esse valor vezes os dias dele).
  const porDia = meta?.plano?.freq === "dia" ? round2(Math.max(0, Number(meta.plano.valor) || 0)) : 0;
  const plano = porDia > 0 ? round2(porDia * dim(cur)) : round2(Math.max(0, Number(meta?.plano?.valor) || 0)), diaDoPlano = Math.min(31, Math.max(1, Math.round(Number(meta?.plano?.dia)) || 1));
  const pulou = plano > 0 && (meta?.pulos || []).includes(porDia > 0 ? hoje : cur), passo = plano > 0 ? plano : ritmo;
  let previsao = null;
  if (!concluida && passo > 0) {
    const depois = round2(falta - (pulou ? 0 : Math.max(0, passo - Math.max(0, noMes))));   // o que ainda falta se este mês repetir o passo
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
  // Quanto guardar por dia, a partir de hoje, para chegar na data (hoje até o último dia do mês escolhido).
  let porDiaNec = null;
  if (ate && !concluida && !prazoPassou) { const diasAte = diasEntre(hoje, `${ate}-${String(dim(ate)).padStart(2, "0")}`) + 1; if (diasAte > 0) porDiaNec = Math.ceil((falta / diasAte) * 100) / 100; }
  return { destino, alvo, guardado, falta, pct, marco, concluida, noMes, ritmo, mesesDeBase: janela.length, plano, porDia, porDiaNec, diaDoPlano, pulou, previsao, ate, porMes, prazoPassou, noPrazo, ref, esteMes };
}

/** Quanto ainda falta guardar neste mês para todas as metas (o combinado, ou o valor por mês até a data, menos o que já foi guardado). */
export function metasAGuardarNoMes(st, metas, hoje) {
  return round2(metasEmAndamento(st, metas, hoje).filter((a) => !a.concluida && !a.pulou && a.esteMes > 0).reduce((t, a) => t + a.esteMes, 0));
}

/**
 * Situação da meta em uma palavra, para dizer à pessoa se precisa mudar alguma coisa:
 * "completa" | "prazoPassou" | "atrasada" (no passo atual não chega na data) | "noPrazo" | "semRitmo" (tem data, ainda não guardou) | "semData".
 * passo = o combinado por mês ou, sem ele, a média dos últimos meses. aMais = quanto a mais por mês para chegar na data.
 */
export function situacaoDaMeta(a) {
  if (!a) return null;
  const passo = a.plano > 0 ? a.plano : a.ritmo;
  if (a.concluida) return { estado: "completa", passo };
  if (a.prazoPassou) return { estado: "prazoPassou", passo };
  if (!a.ate) return { estado: "semData", passo };
  if (!(passo > 0)) return { estado: "semRitmo", passo, porMes: a.porMes };
  if (a.noPrazo) return { estado: "noPrazo", passo, porMes: a.porMes };
  return { estado: "atrasada", passo, porMes: a.porMes, aMais: round2(Math.max(0, a.porMes - passo)) };
}

/** Todas as metas com valor, com o andamento de cada uma: primeiro as que ainda faltam (as com data mais próxima na frente). */
export function metasEmAndamento(st, metas, hoje) {
  return Object.entries(metas || {}).map(([destino, m]) => andamentoDaMeta(st, destino, m, hoje)).filter(Boolean)
    .sort((a, b) => Number(a.concluida) - Number(b.concluida) || (a.ate || "9999-99").localeCompare(b.ate || "9999-99") || b.pct - a.pct || a.destino.localeCompare(b.destino));
}

/**
 * O que dá para fazer pela meta neste mês, olhando para o que deve sobrar.
 * A sobra usada é a prevista para o fim do mês (entradas − custo previsto − o que já foi guardado): a conta mais cautelosa.
 * tipo: "feita"    a meta está completa
 *       "feito"    a parte deste mês já foi guardada
 *       "pulou"    a pessoa escolheu pular o combinado deste mês
 *       "apertado" não deve sobrar dinheiro neste mês (o app não cobra: só informa)
 *       "guardar"  valor sugerido; completo = cobre a parte do mês
 *       "livre"    deve sobrar, mas ainda não há ritmo nem data para sugerir um valor
 * @param {ReturnType<typeof andamentoDaMeta>} a
 * @param {ReturnType<typeof calcMes>} c  números do mês atual
 */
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

/**
 * Lembrete da meta para o aviso diário. São poucos de propósito, só em dois momentos:
 * - "entrou": hoje cai uma entrada fixa (ou ontem foi lançada uma entrada) e a parte deste mês ainda não foi guardada;
 * - "sobra":  faltam 2 dias para o mês acabar e deve sobrar dinheiro.
 * Mês apertado não gera lembrete, e meta sem ritmo nem data também não (não há valor para sugerir).
 * Quem chama cuida de mandar cada tipo só uma vez por mês.
 */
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

/**
 * Combinados do mês: metas com plano ("guardar R$ 300 todo mês") cuja parte deste mês ainda não foi guardada nem pulada.
 * Não são contas: não entram no custo nem no total a pagar, e nunca ficam "atrasados".
 * @returns {{destino:string, valor:number, data:string, chegou:boolean}[]}  chegou: o dia combinado já é hoje ou já passou
 */
export function combinadosDoMes(st, metas, hoje) {
  const cur = mKey(hoje);
  return metasEmAndamento(st, metas, hoje).filter((a) => a.plano > 0 && !a.concluida && !a.pulou && a.esteMes > 0)
    .map((a) => {
      if (a.porDia > 0) {   // combinado por dia: o que falta guardar hoje (menos o que já foi guardado hoje)
        const hojeJa = round2(st.lancamentos.filter((x) => x.tipo === "Reserva" && x.categoria === a.destino && x.data === hoje && x.forma !== RETIRADA && x.forma !== JA_TINHA).reduce((t, x) => t + Number(x.valor), 0));
        return { destino: a.destino, valor: round2(Math.min(a.falta, Math.max(0, a.porDia - hojeJa))), data: hoje, chegou: true, diario: true };
      }
      const data = diaNoMes(cur, a.diaDoPlano); return { destino: a.destino, valor: a.esteMes, data, chegou: data <= hoje };
    }).filter((x) => x.valor > 0)
    .sort((x, y) => x.data.localeCompare(y.data) || x.destino.localeCompare(y.destino));
}

/**
 * Parabéns do aviso diário: ontem a pessoa guardou dinheiro em um destino que tem meta.
 * Diz quanto entrou, como a meta ficou e se ela cruzou um marco (25, 50, 75 ou 100%) com esse dinheiro.
 * Com mais de uma meta, vale a que cruzou um marco; senão, a que recebeu mais.
 * @returns {null | {destino:string, valor:number, guardado:number, alvo:number, falta:number, pct:number, marco:number, concluida:boolean}}
 */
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
    if (guardado <= antes) continue;   // no mesmo dia retirou tanto quanto guardou: não há o que comemorar
    const depois = marcoDe(guardado, alvo), falta = round2(Math.max(0, alvo - guardado));
    out.push({ destino, valor, guardado, alvo, falta, pct: Math.max(0, Math.min(100, Math.floor((guardado / alvo) * 100))), marco: depois > marcoDe(antes, alvo) ? depois : 0, concluida: falta === 0 });
  }
  return out.sort((a, b) => b.marco - a.marco || b.valor - a.valor || a.destino.localeCompare(b.destino))[0] || null;
}

/** Diferença em dias entre duas datas "AAAA-MM-DD" (b − a). */
export function diasEntre(a, b) {
  const t = (iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return Math.round((t(b) - t(a)) / 86400000);
}

/**
 * Os gastos de todo dia (repete = "diario") que pedem uma marca hoje: o de hoje (qualquer situação) e os dos 3 dias anteriores ainda sem marca.
 * Situação: "mandei" (marcado como pago), "nao" (deixado fora do mês) ou "falta" (sem marca).
 * @returns {{id:string, chave:string, titulo:string, valor:number, data:string, dias:number, estado:"mandei"|"nao"|"falta"}[]}  dias = quantos dias atrás (0 = hoje)
 */
export function diariosDeHoje(st, hoje) {
  const m = mKey(hoje), pagos = new Set(st.pagos.map((p) => p.fixo_id + "|" + p.mes)), fora = new Set(st.foraDoMes || []), out = [];
  [addM(m, -1), m].forEach((mm) => ocorrencias(st.fixos, mm).filter((o) => o.repete === "diario" && !noCartao(o)).forEach((o) => {
    const dias = diasEntre(o.data, hoje), k = o.id + "|" + o.chave;
    if (dias < 0 || dias > 3) return;
    const estado = pagos.has(k) ? "mandei" : fora.has(k) ? "nao" : "falta";
    if (dias === 0 || estado === "falta") out.push({ id: o.id, chave: o.chave, titulo: o.descricao, valor: Number(o.valor), data: o.data, dias, estado });
  }));
  return out.sort((a, b) => a.titulo.localeCompare(b.titulo) || b.data.localeCompare(a.data));
}

/**
 * O último dia de um gasto de todo dia que acaba quando soma `total`: começa em `desde` e dura quantos dias de `valor` forem precisos.
 * @returns {string} "AAAA-MM-DD"
 */
export function fimPorTotal(desde, valor, total) {
  const n = Math.max(1, Math.ceil(round2(Number(total)) / Math.max(0.01, Number(valor))));
  const d = new Date(`${desde}T12:00:00`); d.setDate(d.getDate() + n - 1);
  return toISO(d);
}
/** O total que um gasto de todo dia soma de `desde` até `fim`, os dois incluídos (para mostrar o "até somar" de uma conta já criada). */
export const totalAteFim = (desde, valor, fim) => round2(Number(valor) * (diasEntre(desde, fim) + 1));

/**
 * Contas a vencer: faturas em aberto e gastos fixos ainda não pagos, do mês atual e do próximo,
 * que vencem em até `janela` dias (as atrasadas também entram). Ordenadas pela data.
 * @returns {{tipo:"fatura"|"fixo", id:string, titulo:string, valor:number, data:string, dias:number, mes:string, chave?:string}[]}
 */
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
      if (noCartao(o) || pagos.has(o.id + "|" + o.chave)) return;   // fixo no cartão é pago junto com a fatura
      const dias = diasEntre(hoje, o.data);
      if (o.repete === "diario" && (dias > 0 || dias < -3)) return;   // o gasto de todo dia só pede atenção hoje e nos 3 dias anteriores
      if (dias <= janela) out.push({ tipo: "fixo", id: o.id, titulo: o.descricao, valor: Number(o.valor), data: o.data, dias, mes: m, chave: o.chave, semanal: o.repete === "semanal", diario: o.repete === "diario" });
    });
  });
  return out.sort((a, b) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
}

/**
 * Quais contas ainda a pagar neste mês não fecham com o dinheiro que a pessoa tem.
 * O dinheiro disponível é o que sobra do mês somado ao que ainda falta pagar (tudo o mais já saiu). As contas são pagas
 * na ordem da data; a primeira que não cabe, e as seguintes que também não, ficam em `naoFecham`.
 * `extra` é um gasto que a pessoa está prestes a lançar: mostra o efeito dele antes de acontecer.
 * Só olha o mês em andamento e as contas dele (faturas e contas fixas ainda não pagas).
 * @returns {{caixa:number, extra:number, itens:{tipo:string,titulo:string,valor:number,data:string,dias:number,falta:number}[], naoFecham:object[], totalQueFalta:number}}
 */
export function contasQueNaoFecham(st, hoje, extra = 0) {
  const m = mKey(hoje), c = calcMes(st, m, hoje), vazio = { caixa: 0, extra: 0, itens: [], naoFecham: [], totalQueFalta: 0 };
  if (c.fase !== "atual") return vazio;
  const caixa = round2(raioX(c).sobra + c.fxPend + c.fatAberta - Math.max(0, extra));
  let uso = 0;
  const itens = proximosVencimentos(st, hoje, 31).filter((x) => x.mes === m && x.valor > 0).map((x) => {
    uso = round2(uso + x.valor);
    return { tipo: x.tipo, titulo: x.titulo, valor: x.valor, data: x.data, dias: x.dias, falta: Math.max(0, round2(Math.min(x.valor, uso - caixa))) };
  });
  const naoFecham = itens.filter((x) => x.falta > 0);
  return { caixa, extra: Math.max(0, extra), itens, naoFecham, totalQueFalta: round2(naoFecham.reduce((t, x) => t + x.falta, 0)) };
}

/**
 * Em que dia o dinheiro deste mês acaba, no ritmo de agora.
 * Parte do dinheiro que a pessoa tem hoje (entradas recebidas menos o que já saiu e foi pago) e anda dia a dia até o fim do mês:
 * as contas ainda não pagas saem no dia do vencimento (as atrasadas, hoje), as entradas fixas e lançadas entram no dia delas,
 * e o dia a dia gasta a média do que a pessoa gastou até aqui (só depois do 5º dia do mês, antes disso a média não é confiável).
 * Só olha este mês e não leva em conta saldo de meses anteriores.
 * @returns {{saldoHoje:number, mediaDia:number, diaZero:string|null, diasAteZero:number|null, proximaEntrada:{data:string,valor:number}|null, minimo:{data:string,saldo:number}|null}|null}
 */
export function quandoOsDinheiroAcaba(st, hoje) {
  const m = mKey(hoje), c = calcMes(st, m, hoje);
  if (c.fase !== "atual") return null;
  const n = c.n, hj = Number(hoje.slice(8, 10)), iso = (d) => `${m}-${String(d).padStart(2, "0")}`;
  const entradas = [...c.fr.map((o) => ({ data: o.data, valor: Number(o.valor) })), ...c.it.filter((x) => x.tipo === "Receita").map((x) => ({ data: String(x.data).slice(0, 10), valor: Number(x.valor) }))];
  const recebidas = round2(entradas.filter((e) => e.data <= hoje).reduce((t, e) => t + e.valor, 0));
  const fixosPagos = round2(c.fxCusto - c.fxPend), fatPagas = round2(c.fatT - c.fatAberta);
  const saldoHoje = round2(recebidas - c.vari - fixosPagos - fatPagas - c.res);
  const saidas = [
    ...c.fx.filter((o) => !noCartao(o) && !c.pagosSet.has(o.id + "|" + o.chave)).map((o) => ({ data: o.data, valor: Number(o.valor) })),
    ...c.fat.filter((f) => f.status !== "Paga").map((f) => ({ data: String(f.vencimento).slice(0, 10), valor: Number(f.valor) })),
  ];
  const mediaDia = ritmoDoRestante(c, hj);
  const proxima = entradas.filter((e) => e.data > hoje).sort((a, b) => a.data.localeCompare(b.data))[0] || null;
  let saldo = saldoHoje, diaZero = null, minimo = null;
  for (let d = hj; d <= n; d++) {
    const dia = iso(d);
    saldo = round2(saldo + entradas.filter((e) => (d === hj ? false : e.data === dia)).reduce((t, e) => t + e.valor, 0)
      - saidas.filter((x) => (d === hj ? x.data <= dia : x.data === dia)).reduce((t, x) => t + x.valor, 0) - (d > hj ? mediaDia : 0));
    if (!minimo || saldo < minimo.saldo) minimo = { data: dia, saldo };
    if (saldo < 0 && !diaZero) diaZero = dia;
  }
  return { saldoHoje, mediaDia, diaZero, diasAteZero: diaZero ? diasEntre(hoje, diaZero) : null, proximaEntrada: proxima ? { data: proxima.data, valor: round2(proxima.valor) } : null, minimo };
}

/**
 * O que ainda se gasta por dia no resto do mês, tirado da MESMA previsão do mês (c.proj) que o resto do app usa:
 * assim o caminho dia a dia termina exatamente onde a previsão termina, e "o dinheiro acaba dia X" nunca contradiz "devem sobrar R$ Y".
 */
function ritmoDoRestante(c, hj) {
  const restam = c.n - hj;
  return restam > 0 ? round2(Math.max(0, c.proj - c.fxCusto - c.fatT - c.vari) / restam) : 0;
}

/**
 * A única resposta sobre como o mês termina. Toda tela (Início, Entenda esse número, Contas, calendário, Pôr o mês em ordem) usa esta frase.
 *  - mês atual: parte da previsão de fechamento (entradas - previsão de gastos - guardado) e do caminho dia a dia, que terminam no mesmo número.
 *  - mês passado ou futuro: o saldo que o mês tem.
 * @returns {{fase:string, valor:number, sobra:boolean, diaZero:string|null, aperto:{dia:string,falta:number}|null, frase:string}}
 */
export function fechamentoDoMes(st, m, hoje) {
  const c = calcMes(st, m, hoje), nome = MESES[Number(m.slice(5)) - 1][0].toUpperCase() + MESES[Number(m.slice(5)) - 1].slice(1), real = (v) => `R$ ${Math.round(Math.abs(v)).toLocaleString("pt-BR")}`;
  const valor = c.fase === "atual" ? round2(c.rec + (c.entraPrevisto || 0) - c.proj - c.res) : c.saldo, sobra = valor >= 0;
  if (c.fase === "passado") return { fase: c.fase, valor, sobra, diaZero: null, aperto: null, frase: sobra ? `${nome} fechou com sobra de ${real(valor)}.` : `${nome} fechou ${real(-valor)} no vermelho.` };
  if (c.fase === "futuro") return { fase: c.fase, valor, sobra, diaZero: null, aperto: null, frase: sobra ? `${nome} deve fechar com sobra de ${real(valor)}.` : `${nome} deve fechar ${real(-valor)} no vermelho.` };
  const ac = c.rec > 0 || c.rec + c.entraPrevisto > 0 ? quandoOsDinheiroAcaba(st, hoje) : null, aperto = apertoAteAEntrada(ac), diaZero = ac?.diaZero || null;
  let frase;
  if (aperto && sobra) frase = `Segure ${real(aperto.falta)} até o dia ${aperto.dia}. Depois, devem sobrar ${real(valor)} no fim de ${nome.toLowerCase()}.`;
  else if (!sobra && diaZero) frase = `No ritmo de agora, o dinheiro acaba dia ${diaZero.slice(8, 10)} e ${nome.toLowerCase()} fecha ${real(-valor)} no vermelho.`;
  else if (!sobra) frase = `No ritmo de agora, ${nome.toLowerCase()} fecha ${real(-valor)} no vermelho.`;
  else if (diaZero) frase = `No ritmo de agora, o dinheiro acaba dia ${diaZero.slice(8, 10)}.`;
  else frase = `No ritmo de agora, devem sobrar ${real(valor)} no fim de ${nome.toLowerCase()}.`;
  return { fase: c.fase, valor, sobra, diaZero, aperto, frase };
}

/**
 * Os dois "ritmos" do mês, lado a lado, para as telas não parecerem se contradizer:
 *  - `mediaDia`: o ritmo de agora (o que se gastou por dia até aqui). Nesse ritmo o dinheiro acaba em `diaZero` (ou dura até o fim, se for null).
 *  - `cabePorDia`: o ritmo que fecha o mês (a sobra dividida pelos dias que faltam, contando hoje). Gastando isso, o dinheiro chega ao último dia.
 * As duas partem do mesmo dinheiro (o saldo de hoje menos o que ainda vence), então `cabePorDia` só é menor que `mediaDia` quando o dinheiro acaba antes.
 * Só no mês de hoje; antes do 5º dia não há ritmo confiável (mediaDia 0).
 */
export function ritmoDoMes(st, hoje, gastoAVista = 0) {
  const c = calcMes(st, mKey(hoje), hoje), pg = podeGastarHoje(c, gastoAVista), ac = quandoOsDinheiroAcaba(st, hoje);
  if (!pg || !ac) return null;
  return { cabePorDia: pg.fatia, diasQueFaltam: pg.restam, ultimoDia: c.n, mediaDia: ac.mediaDia, diaZero: ac.diaZero, acabaAntes: Boolean(ac.diaZero) };
}

/**
 * Aperto passageiro: o dinheiro acaba antes da próxima entrada e o pior momento do mês fica antes dela.
 * Recebe o resultado de quandoOsDinheiroAcaba. Devolve null se não falta dinheiro ou se a falta continua depois da entrada.
 * @returns {{dia:string, falta:number}|null}
 */
export function apertoAteAEntrada(ac) {
  if (!ac?.diaZero || !ac.minimo || !ac.proximaEntrada) return null;
  if (ac.proximaEntrada.data <= ac.diaZero || ac.minimo.data >= ac.proximaEntrada.data) return null;
  return { dia: ac.proximaEntrada.data.slice(8, 10), falta: round2(-ac.minimo.saldo) };
}

/**
 * A rota do mês: o que entra e o que sai em cada data, e quanto falta ter de dinheiro de fora para cada prazo.
 * Parte do dinheiro de hoje e anda dia a dia até o fim do mês: entradas fixas e lançadas no dia delas, contas ainda sem pagar no dia do vencimento
 * (as atrasadas, hoje). Com `comMedia` o dia a dia também gasta a média de agora (só depois do 5º dia); sem ela, só contas e entradas
 * (é o caso de quem ganha todo dia, como o motorista: o que ele ainda vai ganhar não entra, vira "quanto precisa trazer").
 * `precisa` de um ponto = o maior buraco do caixa até aquela data (0 quando as entradas já cobrem).
 * @returns {{saldoHoje:number, mediaDia:number, pontos:{data:string, dias:number, entradas:{titulo:string,valor:number}[], saidas:{titulo:string,valor:number}[], saldo:number, precisa:number, zera:boolean}[], prazo:object|null, proximo:object|null, pior:object|null}|null}
 *   `prazo` é o primeiro ponto em que falta dinheiro (precisa > 0); `proximo` é a próxima data com conta a pagar; `pior` é o ponto de maior `precisa`.
 */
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
    const faltaAntes = Math.max(0, round2(-minimo));   // o que falta até a véspera: quem espera o salário precisa deste valor
    minimo = Math.min(minimo, saldo);
    const zera = saldo < 0 && !zerou;
    if (zera) zerou = true;
    if (ent.length || sai.length || zera) pontos.push({ data: dia, dias: d - hj, entradas: ent.map(({ titulo, valor }) => ({ titulo, valor })), saidas: sai.map(({ titulo, valor }) => ({ titulo, valor })), saldo, precisa: Math.max(0, round2(-minimo)), faltaAntes, zera });
  }
  return { saldoHoje, mediaDia, pontos, prazo: pontos.find((p) => p.precisa > 0) || null, proximo: pontos.find((p) => p.saidas.length) || null, pior: pontos.reduce((a, p) => (!a || p.precisa > a.precisa ? p : a), null) };
}

/**
 * A agenda de contas da rota, em janelas (até 3, 7 e 15 dias e o resto do mês), para quem ganha todo dia.
 * `atraso`: o que já venceu ou vence hoje e não tem dinheiro (é atraso acumulado, não uma meta de um dia).
 * Cada item da agenda: as contas que vencem na janela, o que falta a MAIS do que a janela anterior pedia (`precisa`),
 * o que falta no total até a última data da janela, sem o atraso (`acumulado`) e quanto isso dá por dia rodado até ela (`porDia`),
 * contando os dias da semana em que a pessoa roda. `ritmo` é o maior `porDia`: o que fecha todas as datas em dia.
 * @returns {{atraso:{precisa:number, contas:{titulo:string,valor:number}[]}, itens:{ate:number|null, dataFim:string, contas:{titulo:string,valor:number}[], total:number, precisa:number, porDia:number, diasRod:number}[]}|null}
 */
export function agendaDaRota(rota, diasSemana = 6, janelas = [3, 7, 15]) {
  if (!rota) return null;
  const pts = rota.pontos, pelo = (w) => { const l = pts.filter((p) => p.dias <= w); return l.length ? l[l.length - 1].precisa : 0; };
  const base = pelo(0), semana = Math.min(7, Math.max(1, Number(diasSemana) || 6));
  const atraso = { precisa: base, contas: pts.filter((p) => p.dias <= 0).flatMap((p) => p.saidas) };
  const itens = []; let ant = 0, antPrecisa = base;
  for (const w of [...janelas, Infinity]) {
    const novos = pts.filter((p) => p.dias > ant && p.dias <= w), contas = novos.flatMap((p) => p.saidas);
    if (contas.length) {
      const fim = novos[novos.length - 1], precisa = pelo(fim.dias), mais = round2(Math.max(0, precisa - antPrecisa)), acumulado = round2(Math.max(0, precisa - base));
      // O dinheiro tem que estar lá até a última data da janela: os dias de trabalho contam desde hoje (inclusive) até ela.
      const diasRod = Math.max(1, Math.round(((fim.dias + 1) * semana) / 7));
      itens.push({ ate: w === Infinity ? null : w, dataFim: fim.data, contas, total: round2(contas.reduce((t, x) => t + x.valor, 0)), precisa: mais, acumulado, porDia: acumulado > 0 ? round2(acumulado / diasRod) : 0, diasRod });
      antPrecisa = precisa;
    }
    if (w !== Infinity) ant = w;
  }
  // O ritmo que fecha todas as datas em dia é o da data mais apertada.
  return { atraso, itens, ritmo: itens.reduce((m, x) => Math.max(m, x.porDia), 0) };
}

/**
 * Cartões cadastrados cuja fatura vai vencer em breve mas ainda não tem nenhuma compra nem valor informado.
 * Sem isso o cartão sumia dos vencimentos até a primeira compra ser lançada. A pessoa vê a data e informa o valor da fatura.
 * Só olha o dia de hoje em diante (fatura sem valor não "atrasa"). Não entra no servidor de avisos.
 * @returns {{tipo:"fatura", id:null, auto:true, semValor:true, cartao_id:string, cartao:string, titulo:string, valor:0, data:string, dias:number, mes:string}[]}
 */
export function faturasSemValor(st, hoje, janela = 30) {
  const out = [], cur = mKey(hoje);
  (st.cartoes || []).filter((c) => c.ativo !== false).forEach((c) => {
    [cur, addM(cur, 1)].forEach((m) => {
      const data = diaNoMes(m, c.vencimento), dias = diasEntre(hoje, data);
      if (dias < 0 || dias > janela) return;
      if (faturasDoMes(st, m).some((f) => f.cartao_id === c.id) || st.faturas.some((f) => f.cartao_id === c.id && mKey(f.vencimento) === m)) return;
      out.push({ tipo: "fatura", id: null, auto: true, semValor: true, cartao_id: c.id, cartao: c.nome, titulo: `Fatura ${c.nome}`, valor: 0, data, dias, mes: m });
    });
  });
  return out.sort((a, b) => a.data.localeCompare(b.data));
}

/**
 * O que entra no aviso diário (e-mail e notificação): contas atrasadas ou que vencem em até `antes` dias.
 * Contas atrasadas há mais de `atrasoMax` dias deixam de ser lembradas, para o aviso não virar ruído.
 */
export function pendenciasParaAviso(st, hoje, { antes = 3, atrasoMax = 30 } = {}) {
  const itens = proximosVencimentos(st, hoje, antes).filter((x) => x.dias >= -atrasoMax && !x.diario);   // o gasto de todo dia não entra no aviso por e-mail
  return { itens, atrasadas: itens.filter((x) => x.dias < 0).length, hoje: itens.filter((x) => x.dias === 0).length,
    total: round2(itens.reduce((t, x) => t + x.valor, 0)) };
}

/**
 * O que pede atenção hoje, para aparecer no topo do app.
 * - contas: as atrasadas e as que vencem em até `urgencia` dias (da mais atrasada para a mais distante).
 * - saldo: alerta se o mês atual já está no vermelho, ou se a previsão é fechar no vermelho.
 * @returns {{contas: ReturnType<typeof proximosVencimentos>, atrasadas:number, totalContas:number,
 *            saldo: null | {nivel:"bad"|"warn", tipo:"vermelho"|"previsao", valor:number}}}
 */
export function avisosDeHoje(st, hoje, urgencia = 3) {
  const contas = proximosVencimentos(st, hoje, urgencia);
  const c = calcMes(st, mKey(hoje), hoje);
  const previsto = round2(c.rec - c.proj - c.res);
  let saldo = null;
  if (c.it.length || c.fx.length || c.fr.length || c.fat.length) {
    if (c.saldo < 0) saldo = { nivel: "bad", tipo: "vermelho", valor: -c.saldo };
    else if (previsto < 0) saldo = { nivel: "warn", tipo: "previsao", valor: -previsto };
  }
  return { contas, atrasadas: contas.filter((x) => x.dias < 0).length, totalContas: round2(contas.reduce((t, x) => t + x.valor, 0)), saldo };
}

/* ===================== Atalhos do dia a dia: busca, mais usados, categoria aprendida, meses lado a lado ===================== */
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const semParcela = (d) => String(d ?? "").replace(/\s*\(\d+\/\d+\)$/, "");   // "Tênis (2/3)" → "Tênis"

/**
 * Busca em todos os lançamentos, de qualquer mês. Cada palavra digitada precisa aparecer na descrição, na categoria ou na forma de pagamento;
 * um número ("32,50", "32") procura pelo valor. Acentos e maiúsculas não importam. Mais recentes primeiro.
 * @returns {{itens:object[], total:number, soma:number}} `total` conta todos os achados; `itens` traz até `limite`; `soma` é o total dos gastos achados.
 */
export function buscaLancamentos(lancs, q, limite = 200) {
  const termos = semAcento(q).split(/\s+/).filter(Boolean);
  if (!termos.length) return { itens: [], total: 0, soma: 0 };
  const achados = lancs.filter((x) => {
    const texto = semAcento([x.descricao, x.categoria, x.forma, x.tipo === "Receita" ? "entrada" : x.tipo === "Reserva" ? "guardado" : "gasto"].join(" "));
    const valor = Number(x.valor).toFixed(2).replace(".", ","), inteiro = valor.split(",")[0];
    // Número: "32" acha 32,50 (mas não 320,00); "32,5" e "32,50" acham 32,50.
    const numero = (t) => { const n = t.replace(".", ","); return n.includes(",") ? valor.startsWith(n) : inteiro === n; };
    return termos.every((t) => texto.includes(t) || (/^\d+([.,]\d{1,2})?$/.test(t) && numero(t)));
  }).sort((a, b) => b.data.localeCompare(a.data) || String(b.created_at || "").localeCompare(String(a.created_at || "")));
  const soma = round2(achados.reduce((t, x) => t + (x.tipo === "Despesa" ? Number(x.valor) : 0), 0));
  return { itens: achados.slice(0, limite), total: achados.length, soma };
}

/**
 * Os gastos que a pessoa mais repete, para lançar com um toque: mesma descrição pelo menos 2 vezes nos últimos 120 dias.
 * O valor sugerido é o que mais apareceu (no empate, o mais recente). Compras parceladas e importadas do extrato ficam de fora.
 * @returns {{descricao:string, categoria:string, forma:string, valor:number, vezes:number}[]}
 */
export function maisUsados(lancs, hoje, n = 4) {
  const desde = toISO(new Date(new Date(hoje + "T12:00:00").getTime() - 120 * 86400000)), grupos = new Map();
  lancs.filter((x) => x.tipo === "Despesa" && x.descricao && x.data >= desde && x.data <= hoje && !x.import_key && !(Number(x.parcelas) > 1))
    .sort((a, b) => a.data.localeCompare(b.data))
    .forEach((x) => { const k = semAcento(x.descricao); const g = grupos.get(k) || { itens: [] }; g.itens.push(x); grupos.set(k, g); });
  return [...grupos.values()].filter((g) => g.itens.length >= 2).map((g) => {
    const ult = g.itens.at(-1), conta = new Map();
    g.itens.forEach((x, i) => { const v = round2(Number(x.valor)), c = conta.get(v) || { n: 0, i: 0 }; conta.set(v, { n: c.n + 1, i }); });
    const valor = [...conta.entries()].sort((a, b) => b[1].n - a[1].n || b[1].i - a[1].i)[0][0];
    return { descricao: ult.descricao, categoria: ult.categoria, forma: ult.forma || "Pix", valor, vezes: g.itens.length, ultima: ult.data };
  }).sort((a, b) => b.vezes - a.vezes || b.ultima.localeCompare(a.ultima)).slice(0, n).map(({ ultima, ...r }) => r);
}

/** O que todo mundo gasta na rua e esquece de anotar. */
const MIUDEZAS = [["Água", "Alimentação"], ["Café", "Alimentação"], ["Lanche", "Alimentação"]];
/**
 * Atalhos embaixo do valor, em Lançar: os gastos que a pessoa repete toda semana (até três) e, no fim, água, café e lanche.
 * O preço da água (ou do café) vem do último que ela lançou nos últimos 120 dias; sem histórico, valor 0 = o app pergunta.
 */
export function atalhosDoLancar(lancs, hoje, n = 6) {
  const atras = (d) => toISO(new Date(new Date(hoje + "T12:00:00").getTime() - d * 86400000)), desde = atras(120), recente = atras(45);
  const vezes = (d) => lancs.filter((x) => x.tipo === "Despesa" && x.data >= recente && x.data <= hoje && semAcento(x.descricao || "") === semAcento(d)).length;
  const costume = maisUsados(lancs, hoje, 12).filter((x) => vezes(x.descricao) >= 3).slice(0, 3);   // 3 vezes em 45 dias: assinatura e conta do mês ficam de fora
  const tem = new Set(costume.map((x) => semAcento(x.descricao)));
  const miudos = MIUDEZAS.filter(([d]) => !tem.has(semAcento(d))).map(([descricao, categoria]) => {
    const u = lancs.filter((x) => x.tipo === "Despesa" && semAcento(x.descricao || "") === semAcento(descricao) && x.data >= desde && x.data <= hoje).sort((a, b) => a.data.localeCompare(b.data)).at(-1);
    return { descricao, categoria: u?.categoria || categoria, forma: u?.forma || "", valor: u ? round2(Number(u.valor)) : 0, vezes: 0 };
  });
  return [...costume, ...miudos].slice(0, n);
}

/**
 * A categoria que a pessoa costuma dar a essa descrição. Vale a escolha mais recente: se ela corrigiu, o app aprende.
 * Primeiro procura a descrição igual; depois, uma que comece com as mesmas duas palavras ("Uber viagem" ~ "Uber centro" não; "Mercado Zaffari" ~ "Mercado Zaffari Centro" sim).
 * @returns {string} "" quando não há histórico.
 */
export function categoriaAprendida(lancs, descricao, tipo = "Despesa") {
  return ultimoParecido(lancs, descricao, tipo)?.categoria || "";
}

/** Lançamentos do tipo com descrição e categoria, do mais recente para o mais antigo. */
const recentesDoTipo = (lancs, tipo) => lancs.filter((x) => x.tipo === tipo && x.descricao && x.categoria)
  .sort((a, b) => b.data.localeCompare(a.data) || String(b.created_at || "").localeCompare(String(a.created_at || "")));

/**
 * O lançamento mais recente com essa descrição (mesmas regras de categoriaAprendida): é dele que o app copia
 * a categoria e, no gasto, a forma de pagamento e o cartão. Assim a pessoa repete o que fez da última vez.
 * @returns {object|null}
 */
export function ultimoParecido(lancs, descricao, tipo = "Despesa") {
  const alvo = semAcento(semParcela(descricao));
  if (alvo.length < 3) return null;
  const doTipo = recentesDoTipo(lancs, tipo);
  const igual = doTipo.find((x) => semAcento(semParcela(x.descricao)) === alvo);
  if (igual) return igual;
  const duas = alvo.split(/\s+/).slice(0, 2).join(" ");
  if (duas.includes(" ") && duas.length >= 6) return doTipo.find((x) => (semAcento(semParcela(x.descricao)) + " ").startsWith(duas + " ")) || null;
  return null;
}

/**
 * Descrições já usadas que combinam com o que a pessoa está digitando, para completar com um toque.
 * Combina quando alguma palavra da descrição começa com o texto: "merc" acha "Mercado do mês" e "Pão de Açúcar Mercado", mas não "Supermercado".
 * Vêm primeiro as que começam com o texto, depois as mais usadas no último ano, depois as mais recentes.
 * Cada sugestão traz o que foi feito da última vez: categoria, forma de pagamento e cartão.
 * @returns {{descricao:string, categoria:string, forma:string, cartao_id:string|null, vezes:number}[]}
 */
export function descricoesParecidas(lancs, texto, tipo = "Despesa", hoje = toISO(new Date()), n = 3) {
  const alvo = semAcento(texto);
  if (alvo.length < 2) return [];
  const desde = toISO(new Date(new Date(hoje + "T12:00:00").getTime() - 365 * 86400000)), grupos = new Map();
  for (const x of recentesDoTipo(lancs, tipo)) {
    const d = semParcela(x.descricao).trim(), k = semAcento(d);
    if (!k || k === alvo) continue;
    const comeca = k.startsWith(alvo);
    if (!comeca && !k.split(/\s+/).some((p) => p.startsWith(alvo))) continue;
    const g = grupos.get(k);
    if (g) { if (x.data >= desde) g.vezes++; continue; }
    // O primeiro encontrado é o mais recente: é ele que dá a categoria, a forma e o cartão.
    grupos.set(k, { descricao: d, categoria: x.categoria, forma: x.forma || "", cartao_id: x.cartao_id || null, vezes: x.data >= desde ? 1 : 0, comeca, ultima: x.data });
  }
  return [...grupos.values()].sort((a, b) => b.comeca - a.comeca || b.vezes - a.vezes || b.ultima.localeCompare(a.ultima))
    .slice(0, n).map(({ comeca, ultima, ...r }) => r);
}

/**
 * Os últimos `n` meses até `m`, lado a lado: o que entrou, o custo e o que sobrou em cada um. Só entram meses a partir do primeiro com dados.
 * @returns {{m:string, rec:number, custo:number, sobra:number, fase:string}[]} do mais antigo para o mais recente
 */
export function ultimosMeses(st, m, hoje, n = 6) {
  const primeiro = primeiroMes(st), out = [];
  if (!primeiro) return out;
  for (let k = n - 1; k >= 0; k--) {
    const mm = addM(m, -k);
    if (mm < primeiro) continue;
    const c = calcMes(st, mm, hoje);
    out.push({ m: mm, rec: c.rec, custo: c.custo, sobra: c.saldo, fase: c.fase });
  }
  return out;
}

/**
 * Gasto do dia a dia por categoria, comparado com o mês anterior. No mês atual, compara até o mesmo dia; em mês passado, o mês inteiro.
 * Só entra categoria com diferença que vale a pena mostrar: pelo menos R$ 10 e 10% do que era.
 * @returns {{mes:string, ate:number|null, por:Record<string,{antes:number, agora:number, dif:number}>}|null}
 */
export function comparaCategorias(st, c, m) {
  if (c.fase === "futuro") return null;
  const ant = addM(m, -1), dia = c.fase === "atual" ? Math.min(c.dias, dim(ant)) : null, ate = dia ? `${ant}-${pad(dia)}` : `${ant}-31`;
  const soma = (l) => { const o = {}; l.forEach((x) => { o[x.categoria] = (o[x.categoria] || 0) + Number(x.valor); }); return o; };
  const antes = soma(st.lancamentos.filter((x) => x.tipo === "Despesa" && !noCartao(x) && mKey(x.data) === ant && x.data <= ate));
  if (!Object.keys(antes).length) return null;
  const agora = soma(c.it.filter((x) => x.tipo === "Despesa" && !noCartao(x))), por = {};
  for (const k of new Set([...Object.keys(antes), ...Object.keys(agora)])) {
    const a = round2(antes[k] || 0), b = round2(agora[k] || 0), dif = round2(b - a);
    if (a > 0 && Math.abs(dif) >= 10 && Math.abs(dif) >= a * 0.1) por[k] = { antes: a, agora: b, dif };
  }
  return { mes: ant, ate: dia, por };
}

/**
 * Calendário do mês: o que vence e o que entra em cada dia.
 * Contas = gastos fixos pagos fora do cartão e faturas que vencem no mês. Entradas = entradas fixas (salário e parecidas).
 * `situacao` de cada conta: "paga", "atrasada" (já passou e não foi marcada), "hoje" ou "a vencer".
 * @returns {{m:string, vazios:number, dias:{dia:number, iso:string, contas:object[], entradas:object[], aPagar:number, situacao:string}[], aPagar:number, pago:number, entra:number}}
 *   `vazios` é quantas casas ficam em branco antes do dia 1 (o mês começa em domingo = 0). A `situacao` do dia é a mais urgente das contas dele.
 */
export function calendarioDoMes(st, m, hoje) {
  const c = calcMes(st, m, hoje), n = dim(m), porDia = Array.from({ length: n }, (_, i) => ({ dia: i + 1, iso: `${m}-${pad(i + 1)}`, contas: [], entradas: [], aPagar: 0, situacao: "" }));
  const sit = (data, paga) => (paga ? "paga" : data < hoje ? "atrasada" : data === hoje ? "hoje" : "a vencer");
  const noDia = (data) => porDia[Math.min(n, Math.max(1, Number(data.slice(8, 10)))) - 1];
  c.fx.filter((o) => !noCartao(o)).forEach((o) => noDia(o.data).contas.push({ tipo: "fixo", id: o.id, chave: o.chave, data: o.data, titulo: o.descricao, valor: Number(o.valor), situacao: sit(o.data, c.pagosSet.has(o.id + "|" + o.chave)) }));
  c.fat.forEach((f) => noDia(f.vencimento).contas.push({ tipo: "fatura", id: f.id || null, auto: Boolean(f.auto), cartao_id: f.cartao_id || null, cartao: f.cartao, data: f.vencimento, titulo: `Fatura ${f.cartao}`, valor: Number(f.valor), situacao: sit(f.vencimento, f.status === "Paga") }));
  c.fr.forEach((o) => noDia(o.data).entradas.push({ id: o.id, chave: o.chave, titulo: o.descricao, valor: Number(o.valor) }));
  const ordem = ["atrasada", "hoje", "a vencer", "paga"];
  let aPagar = 0, pago = 0, entra = 0;
  porDia.forEach((d) => {
    d.contas.sort((a, b) => ordem.indexOf(a.situacao) - ordem.indexOf(b.situacao) || a.titulo.localeCompare(b.titulo));
    d.aPagar = round2(d.contas.filter((x) => x.situacao !== "paga").reduce((t, x) => t + x.valor, 0));
    d.situacao = d.contas.length ? d.contas[0].situacao : "";
    aPagar += d.aPagar; pago += d.contas.filter((x) => x.situacao === "paga").reduce((t, x) => t + x.valor, 0); entra += d.entradas.reduce((t, x) => t + x.valor, 0);
  });
  return { m, vazios: diaDaSemana(`${m}-01`), dias: porDia, aPagar: round2(aPagar), pago: round2(pago), entra: round2(entra) };
}

/**
 * A agenda embaixo do calendário: as contas ainda sem pagar, por semana.
 * No mês atual parte de hoje (as atrasadas vêm primeiro); em outro mês, mostra o mês inteiro.
 * @returns {{titulo:string, total:number, itens:object[]}[]}
 */
export function agendaDoMes(cal, hoje) {
  const atual = cal.m === hoje.slice(0, 7), grupos = new Map();
  const fimDaSemana = (iso) => Number(iso.slice(8, 10)) + (6 - diaDaSemana(iso));   // a semana vai de domingo a sábado
  const fimEsta = atual ? fimDaSemana(hoje) : 0;
  for (const d of cal.dias) for (const x of d.contas) {
    if (x.situacao === "paga") continue;
    let t;
    if (!atual) t = cal.m < hoje.slice(0, 7) ? "Ficaram sem pagar" : "Contas do mês";
    else if (x.situacao === "atrasada") t = "Atrasadas";
    else if (d.dia <= fimEsta) t = "Esta semana";
    else if (d.dia <= fimEsta + 7) t = "Semana que vem";
    else t = "Mais para o fim do mês";
    if (!grupos.has(t)) grupos.set(t, []);
    grupos.get(t).push({ ...x, dia: d.dia });
  }
  return [...grupos.entries()].map(([titulo, itens]) => ({ titulo, itens, total: round2(itens.reduce((t, x) => t + x.valor, 0)) }));
}

/* ===================== Resumo da semana e lembrete do fim do dia ===================== */
const maisDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return toISO(d); };

/**
 * Resumo dos 7 dias que terminam em `hoje` (o servidor manda no domingo à noite: de segunda a domingo).
 * Gastos = lançamentos de gasto pela data da compra, com o que foi no cartão (compra parcelada entra inteira, no dia da compra).
 * @returns {{de:string, ate:string, total:number, n:number, antes:number, dif:number|null, cats:{cat:string, valor:number}[], outras:number,
 *   maior:{descricao:string, categoria:string, valor:number, data:string}|null, dias:{iso:string, total:number}[], anotados:number,
 *   proximas:{itens:object[], total:number, atrasadas:number}, mes:{custo:number, rec:number, previsto:number}}}
 *   `dif` compara com os 7 dias anteriores (null quando eles não têm gasto); `anotados` conta os dias com algum lançamento ou marcados sem gasto;
 *   `proximas` são as contas atrasadas (até 30 dias) e as que vencem nos 7 dias seguintes; `previsto` é quanto deve sobrar no mês, no ritmo atual.
 */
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

/**
 * Lembrete do fim do dia: vale quando a pessoa não anotou nada hoje (nem marcou "não gastei nada").
 * Para não virar insistência, ele para sozinho depois de 7 dias sem nenhuma anotação e volta quando a pessoa anota de novo.
 * @param {{semGasto?:string[], anotouHoje?:boolean, desde?:string}} o  `anotouHoje`: lançou algo hoje, mesmo com outra data; `desde`: dia em que a conta foi criada
 * @returns {{seq:number, parado:number}|null}  `seq`: dias seguidos anotando até ontem; `parado`: dias desde a última anotação
 */
export function lembreteDoDia(st, hoje, { semGasto = [], anotouHoje = false, desde = "" } = {}) {
  if (anotouHoje || semGasto.includes(hoje) || st.lancamentos.some((x) => x.data === hoje)) return null;
  const ultima = [...st.lancamentos.map((x) => x.data), ...semGasto, desde].filter((d) => d && d <= hoje).sort().pop();
  if (!ultima) return null;
  const parado = diasEntre(ultima, hoje);
  if (parado > 7) return null;
  return { seq: sequenciaDeDias(st, hoje, semGasto).dias, parado };
}

/* ===================== Conta de casal ===================== */
/** O que passa a ser um só para os dois quando as contas são divididas. O resto (avisos, tema, quadros do início) continua de cada um. */
export const COMUM_DO_CASAL = ["categorias", "limites", "limiteCartao", "teto", "metas", "levarSaldo", "saldoDesde", "saldoInicial", "semGasto", "naoRepetidos", "naoAssinaturas", "revisados", "iconesCat", "fotos", "listaMercado", "precosMercado", "foraDoMes", "valorDaVez", "dataDaVez", "faturaPaga"];   // naoRepetidos: pares que alguém dos dois disse que não são repetidos; naoAssinaturas: cobranças que alguém disse que não são assinatura

/** Só as chaves que são dos dois. */
export function comumDoCasal(prefs) {
  const out = {};
  for (const k of COMUM_DO_CASAL) if (prefs && prefs[k] !== undefined && prefs[k] !== null) out[k] = prefs[k];
  return out;
}

/**
 * Ao aceitar o convite: junta o que é de quem aceitou com o que já era de quem convidou.
 * Valem o limite, os limites por categoria e o saldo inicial de quem convidou; categorias, metas e dias sem gasto se somam
 * (na meta com o mesmo nome, fica a de quem convidou).
 */
export function juntaPrefsDoCasal(deQuemConvidou = {}, deQuemAceitou = {}) {
  const a = comumDoCasal(deQuemConvidou), b = comumDoCasal(deQuemAceitou), out = { ...b, ...a };
  if (a.categorias && b.categorias) {
    out.categorias = {};
    for (const t of new Set([...Object.keys(a.categorias), ...Object.keys(b.categorias)])) out.categorias[t] = [...new Set([...(a.categorias[t] || []), ...(b.categorias[t] || [])])];
  }
  if (a.metas || b.metas) out.metas = { ...(b.metas || {}), ...(a.metas || {}) };
  if (a.fotos || b.fotos) out.fotos = { ...(b.fotos || {}), ...(a.fotos || {}) };
  if (a.naoRepetidos || b.naoRepetidos) out.naoRepetidos = [...new Set([...(a.naoRepetidos || []), ...(b.naoRepetidos || [])])];
  if (a.naoAssinaturas || b.naoAssinaturas) out.naoAssinaturas = [...new Set([...(a.naoAssinaturas || []), ...(b.naoAssinaturas || [])])];
  if (a.revisados || b.revisados) out.revisados = [...new Set([...(b.revisados || []), ...(a.revisados || [])])].slice(-300);
  if (a.foraDoMes || b.foraDoMes) out.foraDoMes = [...new Set([...(a.foraDoMes || []), ...(b.foraDoMes || [])])];
  for (const k of ["valorDaVez", "dataDaVez", "faturaPaga"]) if (a[k] || b[k]) out[k] = { ...(b[k] || {}), ...(a[k] || {}) };
  if (a.semGasto || b.semGasto) out.semGasto = [...new Set([...(a.semGasto || []), ...(b.semGasto || [])])].sort().slice(-90);
  return out;
}

/** Um nome curto a partir do e-mail, para mostrar quem lançou: "bia.souza92@exemplo.com" → "Bia". */
export function apelidoDoEmail(email) {
  const p = String(email || "").split("@")[0].split(/[._\-+0-9]+/).find(Boolean) || "";
  return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : "";
}

/**
 * Quanto cada um lançou de gastos no mês (pela pessoa que anotou, não por quem pagou).
 * @returns {{eu:{total:number, n:number}, outro:{total:number, n:number}}}
 */
export function divisaoDoMes(lancs, m, eu) {
  const r = { eu: { total: 0, n: 0 }, outro: { total: 0, n: 0 } };
  for (const x of lancs) {
    if (x.tipo !== "Despesa" || mKey(x.data) !== m) continue;
    const k = !x.user_id || x.user_id === eu ? "eu" : "outro";
    r[k].total = round2(r[k].total + Number(x.valor)); r[k].n++;
  }
  return r;
}

/* ===================== Contas com data para acabar: acerto, acordo, parcelamento ===================== */
/**
 * Quantas vezes um fixo acontece do começo dele até o mês `ate` ("AAAA-MM"), contando os dois.
 * Mensal: uma por mês. Semanal: uma por semana, a partir da data de início.
 */
export function vezesNoPrazo(f, ate) {
  let n = 0;
  for (let m = mKey(f.desde), g = 0; m <= ate && g < 240; m = addM(m, 1), g++) n += ocorrencias([{ ...f, ate: ate + "-01" }], m, f.tipo || "Despesa").length;
  return n;
}

/**
 * O que ainda falta de um fixo com data para acabar, do mês de `hoje` em diante.
 * Conta fixa paga fora do cartão: falta o que não foi marcado como pago (inclusive o que já venceu neste mês).
 * Entrada fixa e fixo no cartão: falta o que ainda vai acontecer, de hoje em diante.
 * @returns {{vezes:number, total:number, ate:string, ultima:string}|null}  null para fixo sem prazo ou com o prazo já encerrado
 */
export function restanteDoPrazo(st, f, hoje) {
  if (!f.ate || mKey(f.ate) < mKey(hoje)) return null;
  const ate = mKey(f.ate), tipo = f.tipo || "Despesa", marcavel = tipo === "Despesa" && !noCartao(f);
  const pagos = new Set(st.pagos.filter((p) => p.fixo_id === f.id).map((p) => p.mes));
  let vezes = 0, ultima = "";
  for (let m = mKey(hoje), g = 0; m <= ate && g < 240; m = addM(m, 1), g++) {
    for (const o of ocorrencias([f], m, tipo)) {
      ultima = o.data;
      if (marcavel ? !pagos.has(o.chave) : o.data >= hoje) vezes++;
    }
  }
  return { vezes, total: round2(vezes * Number(f.valor)), ate, ultima };
}

/**
 * Os fixos com data para acabar que ainda estão correndo, do que acaba primeiro para o que acaba por último.
 * @returns {{itens:{f:object, vezes:number, total:number, ate:string, ultima:string}[], total:number}}
 */
export function prazosEmAndamento(st, hoje, tipo = "Despesa") {
  const itens = st.fixos.filter((f) => (f.tipo || "Despesa") === tipo).map((f) => { const r = restanteDoPrazo(st, f, hoje); return r && mKey(f.desde) <= r.ate ? { f, ...r } : null; })
    .filter(Boolean).sort((a, b) => a.ate.localeCompare(b.ate) || a.f.descricao.localeCompare(b.f.descricao));
  return { itens, total: round2(itens.reduce((t, x) => t + x.total, 0)) };
}

/* ---------- lançamentos repetidos (principalmente na conta de casal, quando as duas pessoas lançam a mesma conta) ---------- */
const palavras = (s) => semAcento(semParcela(s)).split(/[^a-z0-9]+/).filter((p) => p.length >= 4);
/** Descrições que falam da mesma coisa: iguais, uma começando com a outra, ou com uma palavra (de 4 letras ou mais) em comum. */
export function descricaoParecida(a, b) {
  const x = semAcento(semParcela(a)), y = semAcento(semParcela(b));
  if (!x || !y) return false;
  if (x === y || x.startsWith(y) || y.startsWith(x)) return true;
  const px = new Set(palavras(a));
  return palavras(b).some((p) => px.has(p));
}
const autor = (x) => x.user_id || "";
/**
 * Dois lançamentos que parecem ser o mesmo: mesmo tipo e valor, e
 * - da mesma pessoa, no mesmo dia; da outra pessoa da conta de casal, com até 2 dias de diferença;
 * - e descrição parecida, ou a mesma categoria, ou um valor de R$ 100 para cima (valor redondo igual quase nunca é coincidência).
 * Assim o café de todo dia não vira aviso, mas a conta que cada um lançou, sim.
 */
/** Lançados com mais de 10 minutos entre um e outro (o que ainda não foi gravado é de agora): não é o toque repetido. */
const longeUmDoOutro = (a, b) => { if (!a.created_at && !b.created_at) return false; const t = (x) => (x.created_at ? Date.parse(x.created_at) : Date.now()); return Math.abs(t(a) - t(b)) > 600000; };
const MIUDEZA_REPETE = /^\s*([áa]gua|caf[ée]|cafezinho|lanche)\s*$/i;
export function mesmoLancamento(a, b) {
  if (a.tipo !== b.tipo || round2(Number(a.valor)) !== round2(Number(b.valor))) return false;
  const dif = Math.abs(diasEntre(a.data, b.data)), outro = autor(a) && autor(b) && autor(a) !== autor(b);
  if (dif > (outro ? 2 : 0)) return false;
  if (!outro && Number(a.valor) <= 20 && longeUmDoOutro(a, b) && MIUDEZA_REPETE.test(a.descricao || "") && MIUDEZA_REPETE.test(b.descricao || "")) return false;   // a segunda água do dia é normal
  return descricaoParecida(a.descricao, b.descricao) || a.categoria === b.categoria || Number(a.valor) >= 100;
}
/**
 * Dois fixos que parecem ser o mesmo: mesmo tipo e valor, valendo ao mesmo tempo, e no mesmo dia do mês
 * (até 2 dias de diferença) ou no mesmo dia da semana, ou com a descrição parecida.
 */
export function mesmoFixo(a, b) {
  if ((a.tipo || "Despesa") !== (b.tipo || "Despesa") || round2(Number(a.valor)) !== round2(Number(b.valor))) return false;
  const ini = (f) => mKey(f.desde), fim = (f) => (f.ate ? mKey(f.ate) : "9999-12");
  if (ini(a) > fim(b) || ini(b) > fim(a)) return false;   // um acabou antes de o outro começar
  if (a.repete === "diario" || b.repete === "diario") return a.repete === b.repete || descricaoParecida(a.descricao, b.descricao);
  const semA = a.repete === "semanal", semB = b.repete === "semanal";
  const mesmoDia = semA && semB ? Number(a.dia_semana) === Number(b.dia_semana) : !semA && !semB && Math.abs((Number(a.dia) || 1) - (Number(b.dia) || 1)) <= 2;
  return mesmoDia || descricaoParecida(a.descricao, b.descricao);
}
/** O lançamento que já existe e parece ser o mesmo que `novo` (o mais próximo na data), ou null. */
/**
 * Valor muito acima do costume, provável erro de digitação (3890 em vez de 38,90).
 * Compara com o maior gasto da mesma categoria nos últimos 6 meses (ou de todas, se a categoria é nova).
 * Só avisa a partir de R$ 1.000 e quando o valor passa de 5 vezes esse maior gasto.
 * @returns {null | {maior: number, sugestao: number|null}} sugestao = o valor dividido por 100, quando parece faltar a vírgula
 */
/**
 * A forma de pagamento que a pessoa mais usou nos gastos dos últimos 90 dias (fora o cartão de crédito sem cartão cadastrado).
 * Serve para o formulário de lançar já abrir com ela marcada. Sem histórico suficiente (menos de 3 gastos), devolve null.
 */
export function formaMaisUsada(lancs, hojeISO, formas = FORMAS) {
  const d = new Date(hojeISO + "T12:00:00"); d.setDate(d.getDate() - 90);
  const desde = toISO(d), conta = new Map();
  for (const x of lancs || []) if (x.tipo === "Despesa" && x.data >= desde && formas.includes(x.forma)) conta.set(x.forma, (conta.get(x.forma) || 0) + 1);
  const total = [...conta.values()].reduce((a, b) => a + b, 0);
  if (total < 3) return null;
  return [...conta.entries()].sort((a, b) => b[1] - a[1] || formas.indexOf(a[0]) - formas.indexOf(b[0]))[0][0];
}
/**
 * A forma de pagamento que a pessoa mais usa numa categoria (ex.: Mercado no cartão, Transporte no Pix), nos últimos 180 dias.
 * Só sugere com pelo menos 3 gastos na categoria e quando uma forma responde por 60% ou mais deles; senão devolve null.
 */
export function formaDaCategoria(lancs, cat, hojeISO, formas = FORMAS) {
  const d = new Date(hojeISO + "T12:00:00"); d.setDate(d.getDate() - 180);
  const desde = toISO(d), conta = new Map();
  for (const x of lancs || []) if (x.tipo === "Despesa" && x.categoria === cat && x.data >= desde && formas.includes(x.forma)) conta.set(x.forma, (conta.get(x.forma) || 0) + 1);
  const total = [...conta.values()].reduce((a, b) => a + b, 0);
  if (total < 3) return null;
  const [forma, n] = [...conta.entries()].sort((a, b) => b[1] - a[1] || formas.indexOf(a[0]) - formas.indexOf(b[0]))[0];
  return n / total >= 0.6 ? forma : null;
}
/** Soma dos gastos lançados num mês até certo dia (inclusive): serve para comparar o mês atual com o anterior no mesmo ponto. */
export function gastoAteODia(lancs, mes, dia) {
  let t = 0;
  for (const x of lancs || []) if (x.tipo === "Despesa" && mKey(x.data) === mes && Number(x.data.slice(8, 10)) <= dia) t += Number(x.valor) || 0;
  return round2(t);
}
/**
 * O último lançamento de uma categoria (o mais recente, até hoje), para oferecer "última vez: R$ X" no formulário.
 * @returns {null | {valor: number, data: string, descricao: string, dias: number}}
 */
export function ultimoDaCategoria(lancs, cat, tipo, hojeISO) {
  let u = null;
  for (const x of lancs || []) if (x.tipo === tipo && x.categoria === cat && x.data <= hojeISO && Number(x.valor) > 0 && (!u || x.data > u.data)) u = x;
  return u ? { valor: Number(u.valor), data: u.data, descricao: u.descricao || "", dias: diasEntre(u.data, hojeISO) } : null;
}
export function valorForaDoComum(lancs, novo, hojeISO, texto = "") {
  if (!novo || novo.tipo !== "Despesa" || !(novo.valor >= 1000)) return null;
  const desde = addM(mKey(hojeISO), -6) + "-01";
  const antes = (lancs || []).filter((x) => x.tipo === "Despesa" && x.data >= desde && Number(x.valor) > 0);
  const daCat = antes.filter((x) => x.categoria === novo.categoria);
  const base = daCat.length >= 3 ? daCat : antes;
  if (base.length < 3) return novo.valor >= 10000 ? { maior: 0, sugestao: null } : null;
  const maior = Math.max(...base.map((x) => Number(x.valor)));
  if (novo.valor <= Math.max(1000, maior * 5)) return null;
  const semVirgula = !/[,.]/.test(String(texto).trim());
  const cem = round2(novo.valor / 100);
  return { maior: round2(maior), sugestao: semVirgula && cem >= 1 && cem <= maior * 2 ? cem : null };
}
export function lancamentoRepetido(lancs, novo) {
  return lancs.filter((x) => x.id !== novo.id && mesmoLancamento(x, novo))
    .sort((a, b) => Math.abs(diasEntre(a.data, novo.data)) - Math.abs(diasEntre(b.data, novo.data)))[0] || null;
}
/** O fixo que já existe e parece ser o mesmo que `novo`, ou null. */
export function fixoRepetido(fixos, novo) { return fixos.find((f) => f.id !== novo.id && mesmoFixo(f, novo)) || null; }
/** Chave de um par, a mesma nas duas ordens: é ela que guarda o "não é repetido". */
export const chaveDoPar = (tipo, a, b) => `${tipo}:${[a.id, b.id].sort().join("|")}`;
/**
 * Pares que parecem repetidos, para o aviso do início: fixos que valem no mês `m` e lançamentos do mês.
 * Cada lançamento entra em um par só. Compras importadas do extrato ficam de fora (a importação já evita repetir).
 * @param {string[]} ignorar  chaves que a pessoa marcou como "não é repetido"
 * @returns {{tipo:"fixo"|"lancamento", a:object, b:object, chave:string}[]}
 */
export function repetidosDoMes(st, m, ignorar = []) {
  const fora = new Set(ignorar), out = [], usados = new Set();
  const junta = (tipo, lista, igual) => {
    for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
      const a = lista[i], b = lista[j], k = chaveDoPar(tipo, a, b);
      if (usados.has(a.id) || usados.has(b.id) || fora.has(k) || !igual(a, b)) continue;
      out.push({ tipo, a, b, chave: k }); usados.add(a.id); usados.add(b.id);
    }
  };
  const ativos = (st.fixos || []).filter((f) => mKey(f.desde) <= m && (!f.ate || m <= mKey(f.ate)));
  junta("fixo", ativos, mesmoFixo);
  junta("lancamento", (st.lancamentos || []).filter((x) => mKey(x.data) === m && !x.import_key && !x.pendente).sort((a, b) => a.data.localeCompare(b.data)), mesmoLancamento);
  return out;
}

/**
 * Em que mês cai a vez número `n` de um fixo (contando do começo dele): é o "vai até" de quem pensa em
 * quantidade de parcelas ("36 vezes") e não em mês. Devolve "AAAA-MM", ou "" se não chega lá em `limite` meses.
 */
export function mesDaVez(f, n, limite = 240) {
  if (!(n >= 1)) return "";
  let tot = 0;
  for (let m = mKey(f.desde), g = 0; g < limite; m = addM(m, 1), g++) {
    tot += ocorrencias([{ ...f, ate: null }], m, f.tipo || "Despesa").length;
    if (tot >= n) return m;
  }
  return "";
}

/**
 * "O que sobra": o jeito que a maioria das pessoas pensa o mês.
 * Do que entra, primeiro sai o que já tem dono (contas fixas, faturas que vencem no mês, o que foi guardado);
 * o resto é a sobra para viver o mês, e cada gasto do dia a dia desconta dela.
 * `ideal` é quanto da sobra caberia ter usado até hoje, dividindo por igual pelos dias do mês.
 * A conta fecha com o resumo do início: resta = raioX(c).sobra.
 */
export function sobraDoMes(c, metas = 0) {
  // metas: o que ainda falta guardar neste mês para as metas das caixinhas. É opcional: só entra quando a pessoa pede.
  const retirado = Math.max(0, -c.res), guardado = Math.max(0, c.res), aGuardar = c.fase === "atual" ? round2(Math.max(0, Number(metas) || 0)) : 0;
  const entra = round2(c.rec + retirado), fixos = round2(c.fxCusto), faturas = round2(c.fatT);
  const comDono = round2(fixos + faturas + guardado + aGuardar), livre = round2(entra - comDono), usado = round2(c.vari), resta = round2(livre - usado);
  const atual = c.fase === "atual", passados = atual ? c.dias : c.fase === "passado" ? c.n : 0, restam = atual ? c.n - c.dias + 1 : 0;
  const ideal = livre > 0 ? round2((livre * passados) / c.n) : 0;
  const porDia = atual && resta > 0 ? round2(resta / restam) : 0;
  return { entra, retirado, fixos, faturas, guardado, aGuardar, comDono, livre, usado, resta, ideal, passados, restam, porDia, porSemana: round2(porDia * 7),
    pct: livre > 0 ? Math.round((usado / livre) * 100) : null, ritmo: !atual || livre <= 0 ? null : usado <= ideal ? "dentro" : "acima" };
}

/**
 * A sobra dia a dia, para o gráfico no estilo de app de investimento:
 * `pontos`: quanto restava da sobra no fim de cada dia que já passou (a sobra menos o dia a dia acumulado);
 * `ideal`: a reta de gastar por igual até o fim do mês; `fim`: onde a previsão diz que o mês termina.
 */
/**
 * A semana que acabou (domingo a sábado) ficou dentro do combinado? Só no domingo e na segunda, e só no mês atual.
 * O combinado é a parte da sobra do mês que cabe em cada dia (sobra livre ÷ dias do mês); só contam os dias da semana que caem neste mês.
 * @returns {{de:string, ate:string, dias:number, gasto:number, combinado:number, sobrou:number, ok:boolean}|null}
 */
export function semanaNoCombinado(st, c, hoje) {
  if (c.fase !== "atual") return null;
  const dw = diaDaSemana(hoje); if (dw > 1) return null;
  const s = sobraDoMes(c); if (!(s.livre > 0)) return null;
  const d = new Date(hoje + "T12:00:00"); d.setDate(d.getDate() - dw - 1);
  const dias = [];
  for (let i = 0; i < 7; i++) { const iso = toISO(d); if (iso.slice(0, 7) === hoje.slice(0, 7)) dias.unshift(iso); d.setDate(d.getDate() - 1); }
  if (dias.length < 4) return null;   // semana que quase toda caiu no mês passado: a conta não diz nada
  const gasto = round2(dias.reduce((t, x) => t + gastoAVistaDoDia(st, x), 0)), combinado = round2((s.livre / c.n) * dias.length);
  return { de: dias[0], ate: dias[dias.length - 1], dias: dias.length, gasto, combinado, sobrou: round2(combinado - gasto), ok: gasto <= combinado };
}

/**
 * v381: "Livre para gastar", o número que o app chama assim em todas as telas (Início, Planejar, explicações).
 * É o que sobra das entradas depois das contas fixas, das faturas, do que foi guardado e do dia a dia já gasto.
 * `metas` é o que falta guardar das caixinhas, só quando a pessoa pediu para contar (metasNaContaDoMes no app).
 */
export const livreParaGastar = (c, metas = 0) => sobraDoMes(c, metas).resta;

export function sobraDiaADia(c) {
  const s = sobraDoMes(c), n = c.n, ate = c.fase === "atual" ? c.dias : c.fase === "passado" ? n : 0;
  const porDia = new Array(n + 1).fill(0);
  c.it.filter((x) => x.tipo === "Despesa" && !noCartao(x)).forEach((x) => { const d = Number(x.data.slice(8, 10)); if (d >= 1 && d <= n) porDia[d] += Number(x.valor); });
  const pontos = [{ d: 0, resta: s.livre }];
  let acum = 0;
  for (let d = 1; d <= ate; d++) { acum += porDia[d]; pontos.push({ d, resta: round2(s.livre - acum) }); }
  const projDia = c.fase === "atual" ? round2(c.proj - c.fxCusto - c.fatT) : round2(acum);
  return { n, livre: s.livre, pontos, ideal: [{ d: 0, resta: s.livre }, { d: n, resta: 0 }], fim: c.fase === "atual" ? { d: n, resta: round2(s.livre - projDia) } : null };
}

/* ===================== Assinaturas e cobranças que se repetem ===================== */
/** A "chave" de uma descrição: sem acento, sem número e sem pontuação, para "Netflix", "NETFLIX 2" e "netflix." caírem no mesmo grupo. */
export const chaveDaAssinatura = (d) => semAcento(semParcela(d)).replace(/[^a-z]+/g, " ").trim();
/** Diferença entre dois dias do mês numa roda de 30 dias (dia 30 e dia 2 ficam a 2 dias um do outro). */
const difDia = (a, b) => { const d = Math.abs(a - b) % 30; return Math.min(d, 30 - d); };
const mediana = (v) => { const s = [...v].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Quantos preços diferentes aparecem (valores a menos de 2% um do outro contam como o mesmo): assinatura tem 1 ou 2; conta de consumo tem vários. */
const degrausDePreco = (v) => [...v].sort((a, b) => a - b).reduce((n, x, i, s) => (i === 0 || x > s[i - 1] * 1.02 ? n + 1 : n), 0);

/**
 * Cobranças que se repetem sozinhas, achadas nos lançamentos de gasto: o streaming, a academia, o app que renova.
 * Um grupo só conta como assinatura quando, para a mesma descrição:
 * - há uma cobrança em cada um dos últimos 3 meses seguidos ou mais, e nunca duas no mesmo mês (o café de todo dia fica de fora);
 * - a última cobrança é de até 40 dias atrás (quem cancelou sai da lista);
 * - o valor tem no máximo 2 preços diferentes (3, se são mais de 6 meses) e o período todo varia no máximo 60%: aceita reajuste, não conta que muda todo mês;
 * - o dia do mês das 3 últimas não anda mais que 6 dias.
 * Parcelas de compra parcelada não contam. `ocultas` são chaves que a pessoa disse que não são assinatura.
 * @returns {{itens: object[], ocultas: object[], totalMes: number, totalAno: number}} itens do maior para o menor valor mensal.
 */
export function assinaturasDetectadas(st, hojeISO, { ocultas = [] } = {}) {
  const grupos = new Map();
  for (const x of st.lancamentos || []) {
    if (x.tipo !== "Despesa" || !x.descricao || !(Number(x.valor) > 0) || Number(x.parcelas) > 1 || /\(\d+\/\d+\)\s*$/.test(x.descricao)) continue;
    const k = chaveDaAssinatura(x.descricao);
    if (k.length < 3) continue;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(x);
  }
  const fixos = (st.fixos || []).filter((f) => (f.tipo || "Despesa") === "Despesa" && (!f.ate || f.ate >= hojeISO));
  const achadas = [];
  for (const [chave, lista] of grupos) {
    const porMes = new Map();
    for (const x of lista) { const m = mKey(x.data); if (!porMes.has(m)) porMes.set(m, []); porMes.get(m).push(x); }
    if ([...porMes.values()].some((l) => l.length > 1)) continue;   // mais de uma por mês: é hábito, não assinatura
    const meses = [...porMes.keys()].sort();
    let ini = meses.length - 1;
    while (ini > 0 && meses[ini - 1] === addM(meses[ini], -1)) ini--;
    const seq = meses.slice(ini).map((m) => porMes.get(m)[0]);
    if (seq.length < 3) continue;
    const ultima = seq[seq.length - 1], ult3 = seq.slice(-3), valores = seq.map((x) => Number(x.valor));
    if (diasEntre(ultima.data, hojeISO) > 40 || diasEntre(ultima.data, hojeISO) < 0) continue;
    if (degrausDePreco(valores) > (seq.length > 6 ? 3 : 2) || Math.max(...valores) - Math.min(...valores) > mediana(valores) * 0.6) continue;
    const dias = ult3.map((x) => Number(x.data.slice(8, 10)));
    if (Math.max(...dias.map((d) => difDia(d, dias[0]))) > 6) continue;
    const dia = Math.round(mediana(dias)), valor = round2(Number(ultima.valor));
    // Quando subiu: o valor de antes do último reajuste (mais de 2% de diferença), se houve.
    let subiu = null;
    for (let i = seq.length - 2; i >= 0; i--) {
      const antes = Number(seq[i].valor);
      if (Math.abs(valor - antes) > antes * 0.02) { if (valor > antes) subiu = { de: round2(antes), para: valor, em: seq[i + 1].data }; break; }
    }
    // Próxima cobrança: o dia habitual no mês de hoje, ou no seguinte se esse dia já passou.
    const dataNoMes = (m) => `${m}-${pad(Math.min(dia, dim(m)))}`;
    const m0 = mKey(hojeISO), proximo = dataNoMes(m0) >= hojeISO ? dataNoMes(m0) : dataNoMes(addM(m0, 1));
    achadas.push({
      chave, nome: ultima.descricao.trim(), categoria: ultima.categoria, forma: ultima.forma, cartao_id: ultima.cartao_id || null,
      valor, mensal: valor, anual: round2(valor * 12), meses: seq.length, desde: seq[0].data, ultima: ultima.data, dia, proximo, subiu,
      jaFixa: fixos.some((f) => descricaoParecida(f.descricao, ultima.descricao)),
    });
  }
  achadas.sort((a, b) => b.mensal - a.mensal || a.nome.localeCompare(b.nome, "pt-BR"));
  const itens = achadas.filter((a) => !ocultas.includes(a.chave));
  return {
    itens, ocultas: achadas.filter((a) => ocultas.includes(a.chave)),
    totalMes: round2(itens.reduce((t, a) => t + a.mensal, 0)), totalAno: round2(itens.reduce((t, a) => t + a.anual, 0)),
  };
}

/* ===================== Limite por categoria: a pílula de "disponível" ===================== */
/** Como está o limite de uma categoria (um item de usoDosLimites): "ok", "perto" (80% ou mais) ou "estourou". `sobra` é o que ainda cabe. */
export function estadoDoLimite(u) {
  return { nivel: u.passou > 0 ? "estourou" : u.pct >= 80 ? "perto" : "ok", sobra: round2(Math.max(0, u.limite - u.gasto)) };
}

/* ===================== Para revisar ===================== */
/**
 * Gastos e entradas dos últimos `dias` dias que ficaram na categoria "Outros" (o que a importação e a leitura por foto
 * deixam quando não acham a categoria), menos os que a pessoa já marcou como certos. Do mais recente para o mais antigo.
 */
export function paraRevisar(st, hojeISO, { revisados = [], dias = 60 } = {}) {
  const d = new Date(`${hojeISO}T12:00:00`); d.setDate(d.getDate() - dias);
  const desde = toISO(d), feitos = new Set(revisados);
  const itens = (st.lancamentos || [])
    .filter((x) => (x.tipo === "Despesa" || x.tipo === "Receita") && semAcento(x.categoria) === "outros" && x.data >= desde && x.data <= hojeISO && !feitos.has(x.id))
    .sort((a, b) => b.data.localeCompare(a.data) || Number(b.valor) - Number(a.valor));
  return { itens, total: itens.length, soma: round2(itens.reduce((t, x) => t + Number(x.valor), 0)) };
}

/* ===================== O desenho de cada categoria ===================== */
/** Os desenhos que a pessoa pode escolher para uma categoria de gasto (os nomes são os do mapa de ícones do app). */
export const ICONES_CATEGORIA = ["carrinho", "talher", "casa", "carro", "raio", "cartao", "capelo", "saude", "tesoura", "tv", "musica", "camiseta",
  "aviao", "livro", "presente", "sacola", "ferramenta", "bola", "cofre", "pontos"];
// O desenho padrão vem do nome da categoria. Vale a primeira regra que bater, então as mais específicas vêm antes.
const REGRAS_ICONE = [
  ["carrinho", /mercad|feira|supermerc|hortifruti/], ["talher", /aliment|restaur|lanch|comid|delivery|ifood|padaria|cafe/],
  ["raio", /\bluz\b|energia|agua|internet|telefon|celular|contas da casa|\bgas\b/], ["casa", /morad|alugue|condom|casa|iptu|reform/],
  ["carro", /transport|uber|gasolin|combust|onibus|metro|veicul|carro|moto|estacion|pedagio/], ["cartao", /parcel|financ|cartao|emprest|divid/],
  ["capelo", /educ|faculd|escola|curso|mensalid/], ["saude", /saud|farmac|medic|dent|terap|academ/], ["tesoura", /belez|cabel|estet|salao|barbe|unha/],
  ["musica", /music|spotify|show|festa/], ["tv", /lazer|stream|netflix|cinema|serie|jogo|assinat|diver/], ["camiseta", /roupa|vestu|calcad|tenis/],
  ["aviao", /viag|hotel|passag|ferias|turism/], ["livro", /livro|leitura/], ["presente", /presente|doac|aniversar/],
  ["ferramenta", /conserto|oficina|manuten|ferrament/], ["sacola", /compras|shopping|loja/], ["bola", /esport|futebol|quadra/], ["cofre", /poupan|reserva|invest/],
];
/**
 * O desenho de uma categoria: o que a pessoa escolheu (para a categoria ou, numa subcategoria, para a de cima),
 * ou o que o nome sugere. "Mercado › Feira" herda o carrinho do Mercado. Sem pista, três pontos.
 * @param {Object<string,string>} escolhidos  { "Mercado": "sacola", ... }
 */
export function iconeDaCategoria(nome, escolhidos = {}) {
  const inteiro = String(nome ?? "").trim(), pai = inteiro.includes("›") ? inteiro.split("›")[0].trim() : inteiro;
  for (const k of [inteiro, pai]) if (ICONES_CATEGORIA.includes(escolhidos?.[k])) return escolhidos[k];
  const n = semAcento(inteiro);
  return REGRAS_ICONE.find(([, re]) => re.test(n))?.[0] || "pontos";
}

/* ===================== Apagar um cartão ===================== */
/** O que depende de um cartão: as compras e as contas fixas lançadas nele e os registros de fatura (paga, valor corrigido). Serve para dizer o que some ao apagar. */
export function dependentesDoCartao(st, cartaoId) {
  const compras = (st.lancamentos || []).filter((x) => x.cartao_id === cartaoId);
  const fixos = (st.fixos || []).filter((x) => x.cartao_id === cartaoId);
  const faturas = (st.faturas || []).filter((x) => x.cartao_id === cartaoId);
  return { compras, fixos, faturas, total: round2(compras.filter((x) => x.tipo === "Despesa").reduce((t, x) => t + Number(x.valor), 0)) };
}

/**
 * Saúde do dinheiro, de 0 a 100: uma nota só no lugar de vários avisos.
 * Quatro partes: a sobra prevista do mês (40), as contas em dia (25), o ritmo dos gastos contra os dias do mês (15) e a reserva guardada (20).
 * A dica sai da parte mais fraca, para a pessoa saber o que fazer primeiro.
 */
export function notaDoDinheiro({ entra = 0, projSobra = 0, atrasadas = 0, usadoPct = null, tempoPct = null, guardado = 0, custoMes = 0 } = {}) {
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  entra = Number(entra) || 0; projSobra = Number(projSobra) || 0; guardado = Math.max(0, Number(guardado) || 0); custoMes = Math.max(0, Number(custoMes) || 0);
  const r = entra > 0 ? projSobra / entra : null;
  const sobra = r === null ? 0 : r >= 0.2 ? 40 : lim(20 + 100 * r, 0, 40);
  const contas = atrasadas <= 0 ? 25 : atrasadas === 1 ? 10 : 0;
  const d = usadoPct === null || tempoPct === null ? 0 : Number(usadoPct) - Number(tempoPct);
  const ritmo = d <= 0 ? 15 : d >= 30 ? 0 : 15 * (1 - d / 30);
  const meses = custoMes > 0 ? guardado / custoMes : guardado > 0 ? 3 : 0;
  const reserva = meses >= 3 ? 20 : meses >= 1 ? 10 + 5 * (meses - 1) : 10 * meses;
  const partes = [
    { k: "sobra", rot: "Sobra prevista do mês", pts: Math.round(sobra), max: 40 },
    { k: "contas", rot: "Contas em dia", pts: Math.round(contas), max: 25 },
    { k: "ritmo", rot: "Ritmo dos gastos", pts: Math.round(ritmo), max: 15 },
    { k: "reserva", rot: "Dinheiro guardado", pts: Math.round(reserva), max: 20 },
  ];
  const nota = Math.round(sobra + contas + ritmo + reserva);
  const nivel = nota >= 75 ? "boa" : nota >= 50 ? "atencao" : "ruim";
  const fraca = partes.filter((p) => p.pts < p.max).sort((a, b) => a.pts / a.max - b.pts / b.max)[0];
  const DICAS = {
    sobra: r === null ? "Lance o que você recebe no mês: sem isso o app não sabe se vai sobrar." : projSobra < 0 ? "O mês está fechando no vermelho. Veja Para onde foi e corte primeiro a categoria que mais cresceu." : "O mês está fechando com pouca folga. Segure um gasto que dá para adiar.",
    contas: "Pague primeiro a conta atrasada: atraso gera juros e é o que mais derruba a nota.",
    ritmo: "Você está gastando mais rápido do que o mês passa. Segure os gastos desta semana.",
    reserva: "Guarde um pouco todo mês. Com 3 meses de contas guardados, essa parte fica completa.",
  };
  return { nota, nivel, rotulo: { boa: "Boa", atencao: "Pede atenção", ruim: "Precisa de cuidado" }[nivel], partes, dica: fraca ? DICAS[fraca.k] : "Tudo no lugar. Continue assim." };
}


/* ===================== v370: conexões entre telas ===================== */

/**
 * Pagar conta lançando gasto: o gasto que tem o nome da conta fixa do mês (e valor próximo) provavelmente é o pagamento dela.
 * Devolve a ocorrência da conta fixa (ainda não paga, fora do cartão, não deixada de fora) para perguntar "Isso paga a conta Aluguel?", ou null.
 * Vale o mesmo mês da data do gasto. Nome parecido e valor até 30% de diferença (no mínimo R$ 1), ou o mesmo valor (até R$ 0,50) na mesma categoria.
 * "Sim" marca a conta como paga e NÃO cria o gasto (senão contaria duas vezes); "Não" lança o gasto normal.
 * @returns {{id:string, chave:string, nome:string, valor:number, data:string, diferenca:number}|null}
 */
export function contaFixaParaGasto(st, gasto) {
  if (!gasto || gasto.tipo !== "Despesa" || noCartao(gasto) || !(Number(gasto.valor) > 0) || !gasto.data) return null;
  const m = mKey(gasto.data), pagos = new Set((st.pagos || []).map((p) => p.fixo_id + "|" + p.mes)), v = Number(gasto.valor);
  const texto = gasto.descricao || "", achados = contasDoMes(st, m).filter((o) => !noCartao(o) && !o.repete && !pagos.has(o.id + "|" + o.chave) && Number(o.valor) > 0)
    .map((o) => {
      const dif = Math.abs(v - Number(o.valor)), nome = texto && descricaoParecida(texto, o.descricao);
      const perto = dif <= Math.max(1, Number(o.valor) * 0.3), igual = dif <= 0.5 && gasto.categoria && o.categoria === gasto.categoria;
      return nome && perto || igual ? { o, dif, pontos: (nome ? 10 : 0) - dif / 1000 } : null;
    }).filter(Boolean).sort((a, b) => b.pontos - a.pontos);
  const x = achados[0]; if (!x) return null;
  return { id: x.o.id, chave: x.o.chave, nome: x.o.descricao, valor: Number(x.o.valor), data: x.o.data, diferenca: round2(v - Number(x.o.valor)) };
}

/**
 * As contas que faltam pagar no mês `m` (qualquer mês, não só o atual): fixas fora do cartão ainda sem pagar e faturas em aberto que vencem nele.
 * A soma é exatamente `faltaPagarNoMes(calcMes(...))` desse mesmo mês, então a tela Contas bate com o Início e o Extrato do mês escolhido.
 */
export function vencimentosDoMes(st, m, hoje) {
  const pagos = new Set((st.pagos || []).map((p) => p.fixo_id + "|" + p.mes)), c = calcMes(st, m, hoje), out = [];
  c.fx.filter((o) => !noCartao(o) && !pagos.has(o.id + "|" + o.chave)).forEach((o) => out.push({ tipo: "fixo", id: o.id, titulo: o.descricao, valor: Number(o.valor), data: o.data, dias: diasEntre(hoje, o.data), mes: m, chave: o.chave, semanal: o.repete === "semanal", diario: o.repete === "diario" }));
  c.fat.filter((f) => f.status !== "Paga" && Number(f.valor) > 0).forEach((f) => out.push({ tipo: "fatura", id: f.id, auto: f.auto, cartao_id: f.cartao_id || null, cartao: f.cartao, titulo: `Fatura ${f.cartao}`, valor: Number(f.valor), data: f.vencimento, dias: diasEntre(hoje, f.vencimento), mes: m }));
  return out.sort((a, b) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
}

/**
 * A frase do caixa do dia, uma só para Finanças e Motorista ("Faltam R$ 200 até entrar Salário, dia 05", "As contas de outubro estão cobertas").
 * Parte da rota do mês (rotaDoMes). `fmt` = { brl, esc, mes } (mes = nome do mês, ex.: "outubro").
 * @returns {{falta:boolean, frase:string, sub:string}|null}
 */
export function fraseDoCaixa(rota, { brl, esc = (x) => x, mes = "" }) {
  if (!rota) return null;
  const quando = (p) => (p.dias <= 0 ? "hoje" : p.dias === 1 ? "amanhã" : `dia ${p.data.slice(8, 10)}`);
  const junta = (l) => { const n = [...new Set(l.map((x) => esc(x.titulo)))]; return n.length <= 1 ? n.join("") : n.length === 2 ? n.join(" e ") : `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}`; };
  const p = rota.prazo, minimo = Math.min(rota.saldoHoje, ...rota.pontos.map((x) => x.saldo));
  if (!p) {
    const prox = rota.proximo ? `Próxima conta: ${junta(rota.proximo.saidas)}, ${quando(rota.proximo)}.` : "";
    // v381: sem número aqui. "Livre para gastar" tem uma conta só (livreParaGastar) e mora no Início; esta frase só diz que as contas estão cobertas.
    return { falta: false, frase: `As contas de ${mes} estão cobertas.`, sub: prox };
  }
  const cobertas = rota.pontos.filter((x) => x.dias < p.dias && x.saidas.length), ult = cobertas[cobertas.length - 1];
  const contasCob = ult ? junta(cobertas.flatMap((x) => x.saidas)) : "", contas = p.saidas.length ? junta(p.saidas) : "";
  const depois = `Depois disso faltam ${brl(p.precisa)}${contas ? ` para ${contas}, ${quando(p)}` : ""}.`;
  const entra = rota.pontos.find((x) => x.dias > p.dias && x.entradas.length);
  if (contas) return { falta: true, frase: ult ? `Seu dinheiro paga as contas até ${quando(ult)}.` : `${quando(p)[0].toUpperCase()}${quando(p).slice(1)} faltam ${brl(p.precisa)} para ${contas}.`,
    sub: [ult ? `${contasCob}.` : "", ult ? `${depois} Arrume um jeito de pagar essa parte.` : "Arrume um jeito de pagar.", entra ? `Depois entra ${junta(entra.entradas)}, ${quando(entra)}.` : ""].filter(Boolean).join("\n") };
  return { falta: true, frase: entra ? `Faltam ${brl(Math.max(p.precisa, entra.faltaAntes || 0))} até entrar ${junta(entra.entradas)}, ${quando(entra)}.` : `No ritmo de agora, o dinheiro acaba ${quando(p)}.`, sub: "" };
}
/** A frase do caixa de hoje, pronta para qualquer modo: a mesma conta e o mesmo texto no Finanças e no Motorista. */
export const mensagemDoCaixa = (st, hoje, fmt) => fraseDoCaixa(rotaDoMes(st, hoje), fmt);

/* ===================== v376: lista única de contas, "guarde até", reserva de 25% e contas do carro ===================== */
/**
 * Todas as contas de um mês numa lista só, na ordem que a pessoa precisa: as atrasadas (de qualquer mês) primeiro, depois as que vencem
 * (por data) e, no fim, as já pagas. Cada item ganha `estado`: "atrasada", "vence" ou "paga". Gasto de todo dia só entra no dia de hoje.
 * @returns {{itens:object[], atrasadas:{n:number,total:number}, aPagar:{n:number,total:number}, pagas:{n:number,total:number}}}
 */
export function listaDeContas(st, hoje, { desde = null, mes = mKey(hoje) } = {}) {
  const cur = mKey(hoje), soma = (a) => round2(a.reduce((t, x) => t + (Number(x.valor) || 0), 0));
  const atras = (mes === cur ? contasEmAtraso(st, hoje, desde).itens : []).map((x) => ({ ...x, estado: "atrasada" }));
  const chaveDe = (x) => `${x.tipo}|${x.id || x.cartao_id}|${x.data}`, jaTem = new Set(atras.map(chaveDe));
  const pend = vencimentosDoMes(st, mes, hoje).filter((x) => !(x.diario && x.dias !== 0) && !jaTem.has(chaveDe(x)) && (mes !== cur || x.dias >= 0 || mes < cur))
    .map((x) => ({ ...x, estado: x.dias < 0 ? "atrasada" : "vence" }));
  const c = calcMes(st, mes, hoje), pagas = [
    ...c.fx.filter((o) => !noCartao(o) && c.pagosSet.has(o.id + "|" + o.chave) && !(o.repete === "diario")).map((o) => ({ tipo: "fixo", id: o.id, titulo: o.descricao, valor: Number(o.valor), data: o.data, dias: diasEntre(hoje, o.data), mes, chave: o.chave, estado: "paga" })),
    ...c.fat.filter((f) => f.status === "Paga" && Number(f.valor) > 0).map((f) => ({ tipo: "fatura", id: f.id, cartao_id: f.cartao_id || null, cartao: f.cartao, titulo: `Fatura ${f.cartao}`, valor: Number(f.valor), data: f.vencimento, dias: diasEntre(hoje, f.vencimento), mes, estado: "paga" })),
  ].sort((a, b) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
  const abertas = [...atras, ...pend].sort((a, b) => (a.estado === b.estado ? 0 : a.estado === "atrasada" ? -1 : 1) || a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
  const at = abertas.filter((x) => x.estado === "atrasada"), vc = abertas.filter((x) => x.estado === "vence");
  return { itens: [...abertas, ...pagas], atrasadas: { n: at.length, total: soma(at) }, aPagar: { n: vc.length, total: soma(vc) }, pagas: { n: pagas.length, total: soma(pagas) } };
}

/**
 * "Guarde R$ X até o dia Y. Seu próximo pagamento é dia Z.": X = o que ainda falta pagar (atrasadas e contas que vencem) antes da próxima entrada;
 * Y = o dia da última dessas contas; Z = o dia da próxima entrada. Sem próxima entrada ou sem conta antes dela, devolve null (o app não inventa).
 * @returns {{valor:number, ate:string, entrada:string, valorEntrada:number}|null}
 */
export function guardarAteProximaEntrada(st, hoje) {
  const cur = mKey(hoje), prox = addM(cur, 1);
  const entradasDe = (m) => { const c = calcMes(st, m, hoje); return [...c.fr.map((o) => ({ data: o.data, valor: Number(o.valor) })), ...c.it.filter((x) => x.tipo === "Receita").map((x) => ({ data: String(x.data).slice(0, 10), valor: Number(x.valor) }))]; };
  const e = [...entradasDe(cur), ...entradasDe(prox)].filter((x) => x.data > hoje && x.valor > 0).sort((a, b) => a.data.localeCompare(b.data))[0];
  if (!e) return null;
  const contas = [...listaDeContas(st, hoje).itens.filter((x) => x.estado !== "paga"), ...listaDeContas(st, hoje, { mes: prox }).itens.filter((x) => x.estado === "vence")]
    .filter((x) => x.data < e.data && Number(x.valor) > 0);
  const valor = round2(contas.reduce((t, x) => t + Number(x.valor), 0));
  if (!(valor > 0)) return null;
  const ate = contas.reduce((m, x) => (x.data > m ? x.data : m), hoje);
  return { valor, ate, entrada: e.data, valorEntrada: round2(e.valor) };
}

/* ---------- Reserva: separar uma parte (padrão 25%) de tudo que entra. É sugestão editável, nunca regra. ---------- */
export const RESERVA_PADRAO = 25;
export const MESES_PARA_SUBIR = 12;
export const pctReserva = (p) => { const n = Number(p); return Number.isFinite(n) && n >= 1 && n <= 90 ? Math.round(n) : RESERVA_PADRAO; };
/** "Separe R$ X": a parte de uma entrada que vai para a reserva. */
export const reservaDaEntrada = (valor, pct = RESERVA_PADRAO) => round2(Math.max(0, Number(valor) || 0) * pctReserva(pct) / 100);
/**
 * A reserva do mês: meta = pct% do que entrou no mês; guardado = o que foi guardado menos o que foi retirado (nunca negativo).
 * Cada mês tem a sua meta: guardar a mais num mês NÃO diminui a do mês seguinte.
 */
export function reservaDoMes(st, m, hoje, pct = RESERVA_PADRAO) {
  const c = calcMes(st, m, hoje), meta = reservaDaEntrada(c.rec, pct), guardado = Math.max(0, c.res);
  return { pct: pctReserva(pct), entradas: c.rec, meta, guardado, falta: Math.max(0, round2(meta - guardado)), feito: meta > 0 && guardado >= meta, retirou: c.resOut > 0 };
}
/** Quantos meses fechados, um atrás do outro (até o mês passado), a pessoa guardou pelo menos pct% do que entrou. */
export function mesesGuardando(st, hoje, pct = RESERVA_PADRAO) {
  const first = primeiroMes(st); if (!first) return 0;
  let n = 0;
  for (let m = addM(mKey(hoje), -1), g = 0; m >= first && g < 120; m = addM(m, -1), g++) {
    const r = reservaDoMes(st, m, hoje, pct);
    if (r.meta > 0 && r.guardado >= r.meta) n++; else break;
  }
  return n;
}
/** Só depois de cerca de 12 meses guardando 25% (ou 30%) o app sugere subir para 30% (ou 40%). Antes disso, null. */
export function sugestaoDeSubirReserva(st, hoje, pct = RESERVA_PADRAO) {
  const p = pctReserva(pct); if (p < 25 || p >= 40) return null;
  return mesesGuardando(st, hoje, p) >= MESES_PARA_SUBIR ? (p < 30 ? 30 : 40) : null;
}

/* ---------- Contas do carro (aparecem na aba Motorista e também em Finanças) ---------- */
export const CATS_DO_CARRO = ["Combustível", "Manutenção", "Carro", "Veículo", "Estacionamento", "Pedágio", "Seguro do carro", "IPVA"];
const PALAVRAS_DO_CARRO = /parcela d[oa] (?:carro|moto)|aluguel d[oa] (?:carro|moto)|locadora|financiamento do carro|sem parar|conectcar|veloe|ped[aá]gio|combust[ií]vel|gasolina|etanol|diesel|[oó]leo|manuten[cç][aã]o|seguro do carro|seguro (da|do) (moto|carro)|ipva|licenciamento|reserva do carro|lavagem do carro|estacionamento/i;
/**
 * A conta é do carro? A marca "É do carro" que a pessoa escolheu vale sempre (`marcas` = { idDaConta: true|false });
 * sem marca, vale a categoria (Combustível, Manutenção, Pedágio...) ou o nome (parcela do carro, Sem Parar, IPVA...).
 */
export function contaEhDoCarro(x, marcas = {}) {
  const id = x?.id; if (id && typeof marcas?.[id] === "boolean") return marcas[id];
  if (CATS_DO_CARRO.includes(x?.categoria)) return true;
  return PALAVRAS_DO_CARRO.test(String(x?.titulo || x?.descricao || ""));
}

/* ---------- v383: Lista de mercado fácil (contas puras; a tela só monta o texto) ---------- */
/** Nome sem acento, em minúsculas e sem "s" no fim, para saber se dois nomes são o mesmo produto (ovo = Ovos). */
export function chaveDeProduto(nome) {
  const t = String(nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
}
/** Quantos itens faltam e quantos já estão no carrinho (o rodapé da lista). Item apagado não conta. */
export function contagemDaLista(itens) {
  let faltam = 0, noCarrinho = 0;
  for (const x of itens || []) { if (!x || x.apagado) continue; if (x.pego) noCarrinho++; else faltam++; }
  return { faltam, noCarrinho, total: faltam + noCarrinho };
}
/** Sugestões de um toque: primeiro o que a pessoa mais compra ou comprou por último, depois os itens comuns; nunca o que já está na lista e nunca repetido. */
export function sugestoesDoMercado({ recentes = [], comuns = [], naLista = [], max = 12 } = {}) {
  const tem = new Set((naLista || []).map((x) => chaveDeProduto(typeof x === "string" ? x : x?.nome)).filter(Boolean)), saida = [];
  for (const n of [...recentes, ...comuns]) {
    const nome = String(n || "").trim().slice(0, 40), k = chaveDeProduto(nome);
    if (!k || tem.has(k)) continue;
    tem.add(k); saida.push(nome);
    if (saida.length >= max) break;
  }
  return saida;
}
