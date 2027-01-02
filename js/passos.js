/* "O que fazer agora": no máximo 3 passos, do mais urgente ao menos. Puro: sem DOM, não grava nada.
   Todas as contas vêm de calc.js. */
import { calcMes, contasEmAtraso, faturasSemValor, semEntradaNoMes, quandoOsDinheiroAcaba, apertoAteAEntrada, fechamentoDoMes,
  podeGastarHoje, gastoAVistaDoDia, rotaDoMes, agendaDaRota, metasEmAndamento, reservaDoMes, mKey, round2, MESES } from "./calc.js";

const BRL = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dd = (iso) => iso.slice(8, 10);
const dias = (n) => (n === 1 ? "1 dia" : `${n} dias`);
const soma = (l) => round2(l.reduce((t, x) => t + Number(x.valor), 0));

/**
 * @param st    o S.data do app (lancamentos, fixos, pagos, faturas, cartoes, foraDoMes, faturaPaga, corridasPrevistas)
 * @param hoje  "AAAA-MM-DD"
 * @param o     { brl, desde (prefs.saldoDesde), metas (prefs.metas), reservaPct, metasNaConta (metasNaContaDoMes(c)),
 *                sobraAnterior (inicial + saldoAnterior, só se prefs.levarSaldo), motorista: {diasSemana} | null }
 * @returns {{id:string, frase:string, valor:number|null, prazo:string|null, botao:{rotulo:string, acao:string, dados?:object}}[]}
 */
export function passosDeAgora(st, hoje, o = {}) {
  const brl = o.brl || BRL, mot = o.motorista || null, m = mKey(hoje), mes = MESES[Number(m.slice(5)) - 1].toLowerCase();
  const out = [];
  const passo = (id, frase, valor, prazo, rotulo, acao, dados) => out.push({ id, frase, valor, prazo, botao: { rotulo, acao, ...(dados ? { dados } : {}) } });

  const vazio = !st.lancamentos.length && !st.fixos.length && !(st.faturas || []).length && !(st.cartoes || []).length;
  if (vazio) {
    if (!mot) passo("pedir-renda", "Anote quanto você recebe, para o app saber se o mês fecha.", null, null, "Anotar", "renda");
    passo("pedir-contas", "Cadastre as contas que se repetem todo mês.", null, null, "Cadastrar contas", "contas");
    return out;
  }

  const c = calcMes(st, m, hoje);
  const atr = contasEmAtraso(st, hoje, o.desde || null).itens;
  if (atr.length === 1) {
    const a = atr[0];
    passo("atrasada", `Pague ${a.titulo} hoje ou marque como paga: ${brl(a.valor)}, venceu há ${dias(-a.dias)}.`, a.valor, hoje, "Já paguei", "paguei", { item: a });
  } else if (atr.length) {
    const t = soma(atr), velha = Math.max(...atr.map((a) => -a.dias));
    passo("atrasada", `Resolva ${atr.length} contas atrasadas: ${brl(t)}, a mais antiga venceu há ${dias(velha)}.`, t, hoje, "Ver atrasadas", "atrasadas");
  }

  const pendentes = [
    ...c.fx.filter((x) => !(x.cartao_id || x.forma === "Cartão de crédito") && !c.pagosSet.has(x.id + "|" + x.chave))
      .map((x) => ({ tipo: "fixo", id: x.id, chave: x.chave, titulo: x.descricao || "Conta", valor: Number(x.valor), data: x.data })),
    ...c.fat.filter((f) => f.status !== "Paga").map((f) => ({ tipo: "fatura", id: f.id, auto: f.auto, cartao_id: f.cartao_id || null, cartao: f.cartao, titulo: `Fatura ${f.cartao}`, valor: Number(f.valor), data: String(f.vencimento).slice(0, 10), mes: m })),
  ].filter((x) => x.valor > 0 && x.data >= hoje).sort((a, b) => a.data.localeCompare(b.data));

  const deHoje = pendentes.filter((x) => x.data === hoje);
  if (deHoje.length === 1) passo("hoje", `Pague ${deHoje[0].titulo} hoje: ${brl(deHoje[0].valor)}.`, deHoje[0].valor, hoje, "Já paguei", "paguei", { item: deHoje[0] });
  else if (deHoje.length) passo("hoje", `Pague hoje ${deHoje.length} contas: ${brl(soma(deHoje))}.`, soma(deHoje), hoje, "Ver contas", "vencimentos");

  const semValor = faturasSemValor(st, hoje, 7)[0];
  if (semValor) passo("pedir-fatura", `Informe o valor da ${/^fatura/i.test(semValor.titulo) ? semValor.titulo : `fatura ${semValor.titulo}`}, que vence ${semValor.dias <= 0 ? "hoje" : `em ${dias(semValor.dias)}`}.`, null, semValor.data || null, "Informar valor", "fatura", { item: semValor });

  const semRenda = !mot && (semEntradaNoMes(c) || !(c.rec > 0));
  if (semRenda) passo("pedir-renda", "Anote quanto você recebe, para o app saber se o mês fecha.", null, null, "Anotar", "renda");

  let apertado = false;
  if (mot) {
    const ag = agendaDaRota(rotaDoMes(st, hoje, { comMedia: false }), mot.diasSemana);
    const alvo = ag?.itens.find((i) => i.porDia > 0 && i.porDia === ag.ritmo);
    if (alvo) {
      apertado = true;
      passo("motorista", `Separe ${brl(alvo.porDia)} por dia rodado até o dia ${dd(alvo.dataFim)}, para as contas que vencem até lá.`, alvo.porDia, alvo.dataFim, "Ver as datas", "rota");
    }
    if (!st.fixos.length) passo("pedir-contas", "Cadastre as contas que se repetem todo mês, para saber quanto precisa entrar.", null, null, "Cadastrar contas", "contas");
  } else if (!semRenda) {
    const ac = quandoOsDinheiroAcaba(st, hoje), ap = apertoAteAEntrada(ac), fech = fechamentoDoMes(st, m, hoje);
    const falta = round2(-(c.saldo - (Number(o.metasNaConta) || 0)));
    if (falta > 0) {
      apertado = true;
      passo("vermelho", `Escolha o que adiar ou combinar outra data: faltam ${brl(falta)} para fechar ${mes}.`, falta, `${m}-${String(c.n).padStart(2, "0")}`, "Ver as contas", "vencimentos");
    } else if (ap) {
      apertado = true;
      const iso = ac.proximaEntrada.data, tem = Number(o.sobraAnterior) || 0;
      if (tem >= ap.falta) passo("conferir-saldo", `Confira se você ainda tem o que sobrou antes: sem isso, faltam ${brl(ap.falta)} até o dia ${ap.dia}.`, ap.falta, iso, "Ver o mês", "rota");
      else passo("aperto", `Adie o que puder: no seu ritmo de gastos, faltam ${brl(ap.falta)} até o dia ${ap.dia}.`, ap.falta, iso, "Ver o mês", "rota");
    } else if (!fech.sobra) {
      apertado = true;
      const f = round2(-fech.valor);
      passo("ritmo", `Reduza o dia a dia: no ritmo de agora, faltam ${brl(f)} no fim de ${mes}.`, f, `${m}-${String(c.n).padStart(2, "0")}`, "Ver o mês", "rota");
    }
  }

  if (o.sinal) out.push(o.sinal);   // um sinal de descontrole (js/sinais.js), depois do que é urgente e antes do que só se aproxima

  const prox = pendentes.find((x) => x.data > hoje && (Date.parse(x.data) - Date.parse(hoje)) / 864e5 <= 7);
  if (prox && !o.sinal) passo("proxima", `Separe ${brl(prox.valor)} para ${prox.titulo} até o dia ${dd(prox.data)}.`, prox.valor, prox.data, "Ver contas", "vencimentos");

  if (!mot && !semRenda) {
    // Conta atrasada de outro mês não está no saldo deste mês: sem "por dia" nem "guarde" enquanto existir.
    const antiga = atr.some((a) => a.mes < m);
    const pg = podeGastarHoje(c, gastoAVistaDoDia(st, hoje), o.metasNaConta);
    // Mesmo número do alto do Início ("Hoje dá para gastar" = resta do dia).
    if (!antiga && pg?.fatia > 0 && !out.some((p) => p.id === "aperto" || p.id === "conferir-saldo")) {
      const v = round2(Math.abs(pg.resta));
      passo("por-dia", pg.resta < 0 ? `Segure os gastos: hoje já passou ${brl(v)} da parte do dia.` : `Gaste até ${brl(v)} hoje, para o dinheiro chegar ao dia ${c.n}.`, v, hoje, "Anotar gasto", "lancar");
    }
    if (!atr.length && !deHoje.length && !apertado) {
      const ac = quandoOsDinheiroAcaba(st, hoje), fech = fechamentoDoMes(st, m, hoje);
      const meta = metasEmAndamento(st, o.metas || {}, hoje).find((a) => !a.concluida && !a.pulou && a.esteMes > 0);
      const quer = meta ? meta.esteMes : reservaDoMes(st, m, hoje, o.reservaPct).falta;
      // Só o que já está na mão e continua sobrando depois das contas, no pior dia até o fim do mês.
      const livre = Math.min(ac?.minimo?.saldo ?? 0, fech.valor), v = Math.floor(Math.min(quer, livre) / 10) * 10;
      if (v >= 10) {
        const guarda = { id: "guardar", frase: `Guarde ${brl(v)} agora: sobra depois das contas.`, valor: v, prazo: hoje, botao: { rotulo: "Guardar", acao: "guardar", dados: { destino: meta?.destino || "Reserva de emergência", valor: v } } };
        const i = out.findIndex((p) => p.id === "por-dia");   // guardar passa na frente do "por dia"
        out.splice(i < 0 ? out.length : i, 0, guarda);
      }
    }
  }
  return out.slice(0, 3);
}
