// v379: as contas dos prints reais do dono (19/12/2026), para conferir Contas e Início com a mesma estrutura.
// Parcela Carro mãe é de todo dia (R$ 200), vencida ontem e hoje; Conta caixa e Conta de luz estão atrasadas;
// Faculdade, Fatura Nubank (sem valor) e Internet e tv vencem amanhã (dia 20); e há duas metas de guardar por dia.
export const HOJE_V379 = "2026-12-19";
export function cenarioV379() {
  const f = (id, descricao, dia, valor, extra = {}) => ({ id, tipo: "Despesa", descricao, categoria: "Contas da casa", dia, valor, forma: "Boleto", desde: "2026-11-01", ate: null, ...extra });
  const nubank = { id: "c-nubank", nome: "Nubank Rick", fechamento: 13, vencimento: 20, ativo: true, created_at: "2026-10-01T12:00:00Z" };
  return {
    lancamentos: [
      { id: "l1", data: "2026-11-10", descricao: "Compras do mês", tipo: "Despesa", categoria: "Mercado", forma: "Pix", valor: 2578.29, import_key: null, cartao_id: null, parcelas: 1 },
      { id: "l2", data: "2026-12-05", descricao: "Compras do mês", tipo: "Despesa", categoria: "Mercado", forma: "Pix", valor: 3200, import_key: null, cartao_id: null, parcelas: 1 },
      { id: "l3", data: "2026-12-12", descricao: "Aluguel do carro", tipo: "Despesa", categoria: "Transporte", forma: "Pix", valor: 1900, import_key: null, cartao_id: null, parcelas: 1 },
      { id: "l4", data: "2026-12-02", descricao: "Entrada", tipo: "Receita", categoria: "Renda extra", forma: "", valor: 1000, import_key: null, cartao_id: null, parcelas: 1 },
    ],
    fixos: [
      f("x-caixa", "Conta caixa", 25, 1130),
      f("x-luz", "Conta de luz", 10, 150, { desde: "2026-12-01" }),
      f("x-carro", "Parcela Carro mãe", 1, 200, { repete: "diario", categoria: "Transporte", desde: "2026-12-18" }),
      f("x-fac", "Faculdade Ciência de dados", 20, 200, { desde: "2026-12-01", categoria: "Educação" }),
      f("x-net", "Internet e tv", 20, 180, { desde: "2026-12-01" }),
      { id: "x-ent", tipo: "Receita", descricao: "Entrada fixa", categoria: "Renda extra", dia: 20, valor: 750, forma: "", desde: "2026-12-01", ate: null },
    ],
    pagos: [], faturas: [], cartoes: [nubank],
    prefs: { metas: {
      "Carro novo": { valor: 30000, ate: "2027-12", plano: { freq: "dia", valor: 73.94 } },
      "Feitura Julia": { valor: 6000, ate: "2027-12", plano: { freq: "dia", valor: 30.24 } },
    } },
  };
}
