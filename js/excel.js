// Relatório de gastos em planilha do Excel (usa a biblioteca SheetJS, global XLSX).
// A leitura de planilha (parseWorkbook) continua aqui e testada, mas o app não oferece mais essa opção na tela:
// para trazer dados de fora, o caminho é o extrato do cartão (extrato.js). Abas do relatório:
//   Lançamentos | Gastos Fixos | Entradas Fixas | Cartões (+ Resumo e Meus Cartões, na exportação)
// "Cartões" é a lista de faturas; "Meus Cartões" é o cadastro (nome, dia de fechamento e de vencimento).
// Também lê a planilha "antiga" livre, com colunas DIA | RECEITA/DESPESA | VALOR.

import { FORMAS, RETIRADA, MES3, DIAS_SEMANA, pad, mKey, parseMoney, round2, faturasDoMes } from "./calc.js";

export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Converte número serial do Excel, "dd/mm/aaaa" ou "aaaa-mm-dd" em "aaaa-mm-dd". */
export function cellToISO(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) { let y = Number(m[3]); if (y < 100) y += 2000; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

const GUESS = [
  // Nomes que parecem uma categoria mas são outra: precisam vir antes das regras gerais.
  ["mercado livre", "Despesa", "Outros"], ["mercadolivre", "Despesa", "Outros"], ["mercado pago", "Despesa", "Outros"], ["mercadopago", "Despesa", "Outros"],
  ["uber eats", "Despesa", "Alimentação"], ["ubereats", "Despesa", "Alimentação"],
  ["salar", "Receita", "Salário"], ["adiant", "Receita", "Adiantamento"], ["condom", "Despesa", "Moradia"],
  ["aluguel", "Despesa", "Moradia"], ["internet", "Despesa", "Contas da casa"], [" luz ", "Despesa", "Contas da casa"],
  [" agua ", "Despesa", "Contas da casa"], ["faculd", "Despesa", "Educação"], ["curso", "Despesa", "Educação"],
  ["parcela", "Despesa", "Parcelas e financiamentos"], ["carro", "Despesa", "Transporte"], ["gasolina", "Despesa", "Transporte"],
  [" uber ", "Despesa", "Transporte"], ["beleza", "Despesa", "Beleza"],
  ["mercado", "Despesa", "Mercado"], ["farmac", "Despesa", "Saúde"], ["cinema", "Despesa", "Lazer"],
  // Nomes de loja que aparecem em comprovantes lidos pela câmera.
  ["atacad", "Despesa", "Mercado"], ["hortifruti", "Despesa", "Mercado"], ["acougue", "Despesa", "Mercado"],
  ["padaria", "Despesa", "Alimentação"], ["restaurante", "Despesa", "Alimentação"], ["lanch", "Despesa", "Alimentação"], ["pizza", "Despesa", "Alimentação"],
  ["drogaria", "Despesa", "Saúde"], ["combust", "Despesa", "Transporte"], ["auto posto", "Despesa", "Transporte"],
  ["energia", "Despesa", "Contas da casa"], ["saneamento", "Despesa", "Contas da casa"], ["imobili", "Despesa", "Moradia"],
  // Contas e tributos lidos de boleto ou guia.
  [" iptu ", "Despesa", "Moradia"], [" ipva ", "Despesa", "Transporte"], ["licenciamento", "Despesa", "Transporte"], [" gas ", "Despesa", "Contas da casa"],
  ["mensalidade escolar", "Despesa", "Educação"], ["plano de saude", "Despesa", "Saúde"],
  // Nomes comuns em extrato de cartão.
  ["carrefour", "Despesa", "Mercado"], ["assai", "Despesa", "Mercado"], ["pao de acucar", "Despesa", "Mercado"], ["sacolao", "Despesa", "Mercado"], ["emporio", "Despesa", "Mercado"],
  ["ifood", "Despesa", "Alimentação"], ["rappi", "Despesa", "Alimentação"], ["burger", "Despesa", "Alimentação"], ["mc donald", "Despesa", "Alimentação"], ["mcdonald", "Despesa", "Alimentação"],
  ["pizzaria", "Despesa", "Alimentação"], ["churrasc", "Despesa", "Alimentação"], ["cafeteria", "Despesa", "Alimentação"], ["sorvet", "Despesa", "Alimentação"], [" bar ", "Despesa", "Alimentação"], ["restaurant", "Despesa", "Alimentação"],
  ["99app", "Despesa", "Transporte"], ["99 pop", "Despesa", "Transporte"], [" 99", "Despesa", "Transporte"], [" posto ", "Despesa", "Transporte"], [" shell", "Despesa", "Transporte"], ["ipiranga", "Despesa", "Transporte"],
  ["autoposto", "Despesa", "Transporte"], ["rodoanel", "Despesa", "Transporte"], ["autoban", "Despesa", "Transporte"], ["ecovias", "Despesa", "Transporte"], ["arteris", "Despesa", "Transporte"], ["conectcar", "Despesa", "Transporte"], ["veloe", "Despesa", "Transporte"],
  ["mercearia", "Despesa", "Mercado"], ["armazem", "Despesa", "Mercado"], ["bebidas", "Despesa", "Alimentação"],
  ["estacionamento", "Despesa", "Transporte"], ["pedagio", "Despesa", "Transporte"], ["sem parar", "Despesa", "Transporte"], [" metro ", "Despesa", "Transporte"], ["passagem", "Despesa", "Transporte"],
  ["drogasil", "Despesa", "Saúde"], ["droga raia", "Despesa", "Saúde"], ["drogaria", "Despesa", "Saúde"], ["pague menos", "Despesa", "Saúde"], ["clinica", "Despesa", "Saúde"], ["laboratorio", "Despesa", "Saúde"],
  ["odonto", "Despesa", "Saúde"], ["hospital", "Despesa", "Saúde"], ["academia", "Despesa", "Saúde"], ["smart fit", "Despesa", "Saúde"],
  ["netflix", "Despesa", "Lazer"], ["spotify", "Despesa", "Lazer"], ["disney", "Despesa", "Lazer"], [" hbo", "Despesa", "Lazer"], ["prime video", "Despesa", "Lazer"], ["youtube", "Despesa", "Lazer"],
  ["ingresso", "Despesa", "Lazer"], ["steam", "Despesa", "Lazer"], ["playstation", "Despesa", "Lazer"], ["livraria", "Despesa", "Lazer"],
  ["renner", "Despesa", "Roupas"], ["riachuelo", "Despesa", "Roupas"], ["c&a", "Despesa", "Roupas"], ["calcados", "Despesa", "Roupas"], [" zara ", "Despesa", "Roupas"],
  ["barbearia", "Despesa", "Beleza"], ["salao", "Despesa", "Beleza"], ["boticario", "Despesa", "Beleza"], ["cabeleireir", "Despesa", "Beleza"],
  ["escola", "Despesa", "Educação"], ["colegio", "Despesa", "Educação"], ["udemy", "Despesa", "Educação"], ["alura", "Despesa", "Educação"], ["universidade", "Despesa", "Educação"],
  [" vivo ", "Despesa", "Contas da casa"], [" claro ", "Despesa", "Contas da casa"], [" tim ", "Despesa", "Contas da casa"], ["telefon", "Despesa", "Contas da casa"],
  ["renegocia", "Despesa", "Parcelas e financiamentos"], ["parcelamento", "Despesa", "Parcelas e financiamentos"], ["financiamento", "Despesa", "Parcelas e financiamentos"], ["emprestimo", "Despesa", "Parcelas e financiamentos"],
  ["anuidade", "Despesa", "Parcelas e financiamentos"], ["juros", "Despesa", "Parcelas e financiamentos"], [" iof ", "Despesa", "Parcelas e financiamentos"], ["encargo", "Despesa", "Parcelas e financiamentos"],
  ["supermercad", "Despesa", "Mercado"], ["restaurantes", "Despesa", "Alimentação"], ["vestuario", "Despesa", "Roupas"], ["saude", "Despesa", "Saúde"], ["educacao", "Despesa", "Educação"], ["lazer", "Despesa", "Lazer"], ["transporte", "Despesa", "Transporte"]];
// Mais nomes do dia a dia: carro (oficina, pneu, vidro, lava-rápido, tag de pedágio), contas da casa, saúde, comida e assinaturas.
GUESS.push(
  ["auto vidros", "Despesa", "Transporte"], ["autovidros", "Despesa", "Transporte"], ["oficina", "Despesa", "Transporte"], ["mecanic", "Despesa", "Transporte"], ["pneu", "Despesa", "Transporte"],
  ["borracharia", "Despesa", "Transporte"], ["funilaria", "Despesa", "Transporte"], ["lava rapido", "Despesa", "Transporte"], ["lava jato", "Despesa", "Transporte"], ["estapar", "Despesa", "Transporte"],
  ["conectcar", "Despesa", "Transporte"], ["veloe", "Despesa", "Transporte"], ["petrobras", "Despesa", "Transporte"], ["br mania", "Despesa", "Transporte"], ["etanol", "Despesa", "Transporte"],
  [" alcool ", "Despesa", "Transporte"], ["diesel", "Despesa", "Transporte"], [" gnv ", "Despesa", "Transporte"], ["cabify", "Despesa", "Transporte"], ["indrive", "Despesa", "Transporte"], ["in drive", "Despesa", "Transporte"],
  ["99pay", "Despesa", "Transporte"], ["99 tecnologia", "Despesa", "Transporte"], ["rosa de saron comercio de combustiveis", "Despesa", "Transporte"],
  ["lavanderia", "Despesa", "Contas da casa"], ["lavenderia", "Despesa", "Contas da casa"], ["sabesp", "Despesa", "Contas da casa"], ["comgas", "Despesa", "Contas da casa"], [" enel ", "Despesa", "Contas da casa"],
  ["cpfl", "Despesa", "Contas da casa"], ["cemig", "Despesa", "Contas da casa"], ["copel", "Despesa", "Contas da casa"], [" net ", "Despesa", "Contas da casa"],
  ["material de construcao", "Despesa", "Moradia"], ["constru", "Despesa", "Moradia"],
  ["psicolog", "Despesa", "Saúde"], ["terapia", "Despesa", "Saúde"], ["dentist", "Despesa", "Saúde"], ["unimed", "Despesa", "Saúde"], [" amil ", "Despesa", "Saúde"], ["hapvida", "Despesa", "Saúde"], ["consulta", "Despesa", "Saúde"],
  ["padoca", "Despesa", "Alimentação"], ["confeitaria", "Despesa", "Alimentação"], ["acai", "Despesa", "Alimentação"], ["pastelaria", "Despesa", "Alimentação"], ["marmit", "Despesa", "Alimentação"], ["paes e doces", "Despesa", "Alimentação"],
  ["atacarejo", "Despesa", "Mercado"], ["hipermercado", "Despesa", "Mercado"], ["wms supermercados", "Despesa", "Mercado"], ["companhia brasileira de distribuicao", "Despesa", "Mercado"],
  ["google", "Despesa", "Lazer"], ["apple", "Despesa", "Lazer"], ["editora e distribuidora educacional", "Despesa", "Educação"],
);
// O que a pessoa fala ou digita no dia a dia, sem nome de loja: comida, remédio, ônibus, roupa. Ficam por último: o nome da loja vale mais.
const DIA_A_DIA = {
  "Alimentação": ["almoc", " janta", "cafe da manha", " cafe ", " cafes ", "cafezinho", "coxinha", "salgad", "pastel", "pasteis", "refrigerante", " refri ", " suco", " cerveja", " pao ", " paes ", "sanduiche", "hamburg", "esfiha", "esfirra", "pipoca", " doce ", " doces ", "chocolate", " bala ", " balas ", "chiclete", " bolo ", "biscoito", "bolacha", " coca ", "guarana", "energetico", "acaraje", "espetinho", "cachorro quente", "marmita", "quentinha", " isotonico", "gatorade"],
  "Mercado": ["mercadinho", " feira ", " carne ", " carnes ", " leite ", " ovos ", " frutas ", " verduras ", "compra do mes", "compras do mes"],
  "Transporte": ["abastec", "onibus", " trem ", " taxi ", "bilhete unico", "troca de oleo", "oleo do motor", "calibr", "alinhamento", "balanceamento", "lavagem do carro", "lavagem da moto", " guincho ", "bateria do carro", " multa ", "corrida de app"],
  "Saúde": ["remedio", "medicament", " medico ", " medica ", " exame ", " exames ", " vacina "],
  "Beleza": ["barbeiro", " cabelo ", "manicure", " unha ", " unhas ", "corte de cabelo"],
  "Roupas": [" roupa", " tenis ", "sapato", "camiseta", " camisa ", " calca ", " calcas ", "chinelo", " blusa"],
  "Contas da casa": ["recarga", "conta de celular", "conta do celular", "plano do celular", "botijao"],
};
for (const [cat, palavras] of Object.entries(DIA_A_DIA)) for (const p of palavras) GUESS.push([p, "Despesa", cat]);
GUESS.push(["uber", "Receita", "Renda extra"], [" 99 ", "Receita", "Renda extra"], ["indrive", "Receita", "Renda extra"], ["ifood", "Receita", "Renda extra"], ["corrida", "Receita", "Renda extra"], ["freela", "Receita", "Renda extra"], [" bico ", "Receita", "Renda extra"]);
/** Água de beber é comida e bebida; a conta de água é da casa. O nome já diz ("garrafinha", "mineral", "de coco", mais de uma); só "água" se decide pelo valor: nenhuma conta de água custa R$ 3. */
const AGUA_DE_BEBER = / (?:aguinhas?|aguas|agua (?:mineral|de coco|com gas|sem gas|gelada|tonica|para beber|pra beber)|(?:garraf[a-z]*|copo|copinho|galao)(?: de)? agua) /, CONTA_DE_AGUA = / (?:conta|fatura|boleto|taxa|casa|sabesp|saneamento|copasa|cedae|caesb|embasa|sanepar|corsan|compesa|sanitaria|esgoto|luz|filtro|oxigenada|micelar|caixa) /;
export const AGUA_ATE = 15;
const aguaDeBeber = (d, valor) => !CONTA_DE_AGUA.test(d) && (AGUA_DE_BEBER.test(d) || (d.includes(" agua ") && valor > 0 && valor <= AGUA_ATE));
/** @param {number} [valor] ajuda a separar a água de beber da conta de água */
export function guessCat(desc, tipo, valor = 0) {
  // Espaço nas pontas e no lugar de pontuação: assim uma regra como " iof " só vale para a palavra inteira.
  const d = " " + norm(desc).replace(/[^a-z0-9&]+/g, " ").trim() + " ";
  if (tipo === "Despesa" && aguaDeBeber(d, valor)) return "Alimentação";
  for (const [k, t, c] of GUESS) if (d.includes(k) && t === tipo) return c;
  return "Outros";
}
const tipoDe = (v) => { const t = norm(v); return t === "entrada" || t === "receita" ? "Receita" : t === "reserva" || t === "guardado" ? "Reserva" : "Despesa"; };
const tipoParaPlanilha = (t) => (t === "Receita" ? "Entrada" : t === "Despesa" ? "Gasto" : "Guardado");

/** Chave estável de um lançamento — reimportar a mesma planilha não duplica. */
export function importKey(x) {
  let h = 5381;
  for (const c of [x.data, norm(x.descricao), x.tipo, round2(x.valor)].join("|") + (x.forma === RETIRADA ? "|ret" : "")) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return "imp-" + (h >>> 0).toString(36);
}

function findHeader(rows, keys) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const r = (rows[i] || []).map(norm);
    if (keys.every((k) => r.some((c) => c.startsWith(k)))) return i;
  }
  return -1;
}
const col = (hdr, key) => hdr.findIndex((c) => norm(c).startsWith(key));
/** Lê as colunas "Repete" e "Dia da semana" de um fixo, se existirem. */
function leRepete(H, r) {
  const iR = col(H, "repete"), iS = H.findIndex((c) => norm(c) === "dia da semana");
  if (iR < 0 || !norm(r[iR]).startsWith("seman")) return {};
  const wd = DIAS_SEMANA.findIndex((d) => norm(d).startsWith(norm(r[iS]).slice(0, 3)) && norm(r[iS]).length >= 3);
  return wd < 0 ? {} : { repete: "semanal", dia_semana: wd };
}

/**
 * Lê um workbook do SheetJS.
 * @returns {{lancamentos:any[], fixos:any[], faturas:any[], cartoes:any[], formato:"modelo"|"antigo"|""}}
 * Lançamentos e fixos trazem `cartao` (o nome do cartão, quando a planilha informa) e, nos lançamentos, `parcelas`.
 */
export function parseWorkbook(XLSX, wb) {
  const out = { lancamentos: [], fixos: [], faturas: [], cartoes: [], formato: "" };
  const sheet = (name) => {
    const k = wb.SheetNames.find((n) => norm(n) === norm(name));
    return k ? XLSX.utils.sheet_to_json(wb.Sheets[k], { header: 1, raw: true, defval: null }) : null;
  };

  const L = sheet("Lançamentos");
  if (L) {
    out.formato = "modelo";
    const h = findHeader(L, ["data", "descri", "tipo"]);
    if (h >= 0) {
      const H = L[h], ci = { d: col(H, "data"), ds: col(H, "descri"), t: col(H, "tipo"), c: col(H, "categ"), f: col(H, "forma"), v: col(H, "valor"), k: col(H, "cartao"), p: col(H, "parcel") };
      L.slice(h + 1).forEach((r) => {
        const data = cellToISO(r[ci.d]), v = parseMoney(r[ci.v]);
        if (!data || !(v > 0)) return;
        const tipo = tipoDe(r[ci.t]), descricao = String(r[ci.ds] ?? "").trim();
        let categoria = String(r[ci.c] ?? "").trim();
        if (!categoria) categoria = tipo === "Reserva" ? "Reserva de emergência" : guessCat(descricao, tipo);
        // Em "Guardado", a coluna de forma diz o movimento: vazio = guardou, "Retirada" = retirou.
        const forma = tipo === "Despesa" ? (FORMAS.find((f) => norm(f) === norm(r[ci.f])) || "")
          : tipo === "Reserva" && norm(r[ci.f]).startsWith("retir") ? RETIRADA : "";
        const cartao = ci.k >= 0 ? String(r[ci.k] ?? "").trim() : "";
        const parcelas = ci.p >= 0 ? Math.min(48, Math.max(1, Math.round(Number(r[ci.p])) || 1)) : 1;
        out.lancamentos.push({ data, descricao, tipo, categoria, forma, valor: round2(v), cartao, parcelas });
      });
    }
  }

  const K = sheet("Meus Cartões");
  if (K) {
    const h = findHeader(K, ["cartao", "fecha", "vence"]);
    if (h >= 0) {
      const H = K[h], ci = { n: col(H, "cartao"), f: col(H, "fecha"), v: col(H, "vence"), a: col(H, "ativo") };
      const dia = (x) => Math.round(Number(x));
      K.slice(h + 1).forEach((r) => {
        const nome = String(r[ci.n] ?? "").trim(), fechamento = dia(r[ci.f]), vencimento = dia(r[ci.v]);
        if (!nome || !(fechamento >= 1 && fechamento <= 31) || !(vencimento >= 1 && vencimento <= 31)) return;
        out.cartoes.push({ nome, fechamento, vencimento, ativo: ci.a < 0 || norm(r[ci.a]) !== "nao" });
      });
    }
  }

  const F = sheet("Gastos Fixos");
  if (F) {
    const h = findHeader(F, ["descri", "valor"]);
    if (h >= 0) {
      const H = F[h], ci = { ds: col(H, "descri"), c: col(H, "categ"), d: col(H, "dia"), v: col(H, "valor"), a: col(H, "ativo"), f: col(H, "forma"), k: col(H, "cartao") };
      const mcols = MES3.map((m) => H.findIndex((c) => norm(c) === norm(m)));
      F.slice(h + 1).forEach((r) => {
        const descricao = String(r[ci.ds] ?? "").trim(), v = parseMoney(r[ci.v]);
        if (!descricao || !(v > 0) || norm(descricao).startsWith("total")) return;
        out.fixos.push({
          tipo: "Despesa", descricao, categoria: String(r[ci.c] ?? "").trim() || guessCat(descricao, "Despesa"),
          dia: Math.min(31, Math.max(1, Number(r[ci.d]) || 1)), valor: round2(v),
          ativo: ci.a < 0 || norm(r[ci.a]) !== "nao",
          forma: FORMAS.find((f) => norm(f) === norm(r[ci.f])) || "",
          mesesPagos: mcols.map((ix, i) => (ix >= 0 && norm(r[ix]) === "pago" ? i + 1 : null)).filter(Boolean),
          cartao: ci.k >= 0 ? String(r[ci.k] ?? "").trim() : "",
          ...leRepete(H, r),
        });
      });
    }
  }

  const E = sheet("Entradas Fixas");
  if (E) {
    const h = findHeader(E, ["descri", "valor"]);
    if (h >= 0) {
      const H = E[h], ci = { ds: col(H, "descri"), c: col(H, "categ"), d: col(H, "dia"), v: col(H, "valor"), a: col(H, "ativ") };
      E.slice(h + 1).forEach((r) => {
        const descricao = String(r[ci.ds] ?? "").trim(), v = parseMoney(r[ci.v]);
        if (!descricao || !(v > 0) || norm(descricao).startsWith("total")) return;
        out.fixos.push({ tipo: "Receita", descricao, categoria: String(r[ci.c] ?? "").trim() || guessCat(descricao, "Receita"),
          dia: Math.min(31, Math.max(1, Number(r[ci.d]) || 1)), valor: round2(v), ativo: ci.a < 0 || norm(r[ci.a]) !== "nao", forma: "", mesesPagos: [], ...leRepete(H, r) });
      });
    }
  }

  const C = sheet("Cartões");
  if (C) {
    const h = findHeader(C, ["cartao", "venc"]);
    if (h >= 0) {
      const H = C[h], ci = { n: col(H, "cartao"), d: col(H, "venc"), v: col(H, "valor"), s: col(H, "status"), o: col(H, "origem") };
      C.slice(h + 1).forEach((r) => {
        const vencimento = cellToISO(r[ci.d]), v = parseMoney(r[ci.v]), cartao = String(r[ci.n] ?? "").trim();
        if (!cartao || !vencimento || !(v > 0)) return;
        if (ci.o >= 0 && norm(r[ci.o]).startsWith("calcul")) return;   // o app refaz as faturas calculadas a partir das compras
        out.faturas.push({ cartao, vencimento, valor: round2(v), status: norm(r[ci.s]) === "paga" ? "Paga" : "Aberta" });
      });
    }
  }

  if (!L) { // planilha antiga, formato livre
    for (const name of wb.SheetNames) {
      const R = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null });
      const h = findHeader(R, ["dia"]);
      if (h < 0) continue;
      const H = R[h], dI = col(H, "dia"), tI = H.findIndex((c) => /receita|despesa|descri/.test(norm(c))), vI = col(H, "valor");
      if (tI < 0 || vI < 0) continue;
      out.formato = "antigo";
      let cur = null;
      R.slice(h + 1).forEach((r) => {
        const d = cellToISO(r[dI]); if (d) cur = d;
        const descricao = String(r[tI] ?? "").trim(), v = parseMoney(r[vI]);
        if (!descricao || !isFinite(v) || v === 0 || !cur) return;
        const tipo = v > 0 ? "Receita" : "Despesa";
        out.lancamentos.push({ data: cur, descricao, tipo, categoria: guessCat(descricao, tipo), forma: "", valor: Math.abs(round2(v)) });
      });
      break;
    }
  }
  return out;
}

/** Monta a planilha para download, no mesmo formato do modelo. */
export function buildWorkbook(XLSX, st, ano, calcMes, hoje) {
  const br = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  const cartoes = st.cartoes || [], nomeK = (id) => cartoes.find((k) => k.id === id)?.nome || "";
  const L = [["Data", "Descrição", "Tipo", "Categoria", "Forma de pagamento", "Valor (R$)", "Cartão", "Parcelas"]];
  [...st.lancamentos].sort((a, b) => a.data.localeCompare(b.data))
    .forEach((x) => L.push([br(x.data), x.descricao, tipoParaPlanilha(x.tipo), x.categoria, x.forma, x.valor, nomeK(x.cartao_id), nomeK(x.cartao_id) ? Number(x.parcelas) || 1 : ""]));
  const pagos = new Set(st.pagos.map((p) => p.fixo_id + "|" + mKey(p.mes)));
  const F = [["Descrição", "Categoria", "Dia do vencimento", "Valor (R$)", "Ativo?", "Forma de pagamento", ...MES3, "Repete", "Dia da semana", "Cartão"]];
  const ativo = (f) => (f.ate && mKey(f.ate) < mKey(hoje) ? "Não" : "Sim");
  const rep = (f) => (f.repete === "diario" ? ["Todo dia", ""] : f.repete === "semanal" ? ["Semanal", DIAS_SEMANA[Number(f.dia_semana)]] : ["Mensal", ""]);
  const E = [["Descrição", "Categoria", "Dia do recebimento", "Valor (R$)", "Ativa?", "Repete", "Dia da semana"]];
  st.fixos.filter((f) => f.tipo === "Receita").forEach((f) => E.push([f.descricao, f.categoria, f.repete === "semanal" ? "" : f.dia, f.valor, ativo(f), ...rep(f)]));
  // A grade de meses "Pago" vale para os mensais; os semanais são pagos por semana, dentro do app.
  st.fixos.filter((f) => f.tipo !== "Receita").forEach((f) => F.push([f.descricao, f.categoria, f.repete === "semanal" ? "" : f.dia, f.valor, ativo(f), f.forma,
    ...MES3.map((_, i) => (f.repete !== "semanal" && pagos.has(`${f.id}|${ano}-${pad(i + 1)}`) ? "Pago" : "")), ...rep(f), nomeK(f.cartao_id)]));
  // Faturas: as lançadas à mão (todas) e as calculadas do ano. As calculadas vão só para consulta: na importação o app as refaz.
  const C = [["Cartão", "Vencimento", "Valor da fatura (R$)", "Status", "Origem"]];
  st.faturas.filter((c) => !c.cartao_id).forEach((c) => C.push([c.cartao, br(c.vencimento), c.valor, c.status, "Lançada à mão"]));
  MES3.forEach((_, i) => faturasDoMes(st, `${ano}-${pad(i + 1)}`).filter((c) => c.auto)
    .forEach((c) => C.push([c.cartao, br(c.vencimento), c.valor, c.status, c.valor_fixo ? "Calculada pelo app (valor corrigido)" : "Calculada pelo app"])));
  const K = [["Cartão", "Fecha no dia", "Vence no dia", "Ativo?"]];
  cartoes.forEach((k) => K.push([k.nome, k.fechamento, k.vencimento, k.ativo === false ? "Não" : "Sim"]));
  const R = [["Mês", "Entradas", "Gastos do dia a dia (fora do cartão)", "Contas fixas (fora do cartão)", "Faturas de cartão", "Gasto do mês", "Guardado no mês", "Saldo"]];
  MES3.forEach((nome, i) => {
    const c = calcMes(st, `${ano}-${pad(i + 1)}`, hoje);
    R.push([`${nome}/${ano}`, c.rec, c.vari, c.fxCusto, c.fatT, c.custo, c.res, c.saldo]);
  });
  const wb = XLSX.utils.book_new();
  const add = (rows, name, w) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = w.map((x) => ({ wch: x })); XLSX.utils.book_append_sheet(wb, ws, name); };
  add(R, "Resumo", [12, 14, 30, 26, 18, 14, 18, 14]);
  add(L, "Lançamentos", [12, 30, 10, 24, 20, 12, 18, 9]);
  add(F, "Gastos Fixos", [26, 24, 10, 16, 8, 18, ...MES3.map(() => 6), 10, 16, 18]);
  add(E, "Entradas Fixas", [26, 24, 12, 16, 8, 10, 16]);
  add(C, "Cartões", [20, 12, 18, 10, 30]);
  add(K, "Meus Cartões", [20, 12, 12, 8]);
  return wb;
}
