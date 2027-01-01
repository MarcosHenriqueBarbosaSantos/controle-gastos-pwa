// Servidor de avisos do Meus Gastos (Supabase Edge Function).
//   GET                         → { chavePublica }: chave que o app usa para ligar as notificações no aparelho
//   GET ?autoteste=1            → confere, no próprio servidor, as regras e a criptografia com respostas conhecidas
//   POST + x-avisos-segredo     → rotina diária (chamada pelo agendamento do banco): avisa quem tem conta para vencer
//                                 ou chegou perto, passou ou passou muito do limite de gastos do mês, e manda os recados
//                                 da meta do dinheiro guardado (lembrete de guardar e parabéns por ter guardado)
//   POST + x-avisos-segredo     → { rotina: "noite" } (agendamento das 20h): no domingo manda o resumo da semana; nos outros dias,
//                                 a notificação de lembrete para quem pediu e não anotou nada no dia
//   POST + x-grupo-segredo      → { origem: "msg"|"foto", id } (gatilho do banco, supabase/grupo-avisos.sql): avisa os amigos do grupo que pediram
//   POST + login do usuário     → { teste: true }: manda um aviso de teste só para quem pediu
//                                 { teste: "semana" } ou { teste: "noite" }: manda agora o resumo da semana ou o lembrete, para ver como fica
// Conta de casal: quem divide as contas com outra pessoa é avisado sobre as contas, o limite e as metas dos dois juntos.
// As dependências chegam por parâmetro para o mesmo código rodar nos testes (Node) e no Supabase (Deno).
import { pendenciasParaAviso, calcMes, usoDoTeto, mKey, faturasDoMes, proximosVencimentos, projetaDiaADia, ocorrencias, diasEntre,
  lembreteDaMeta, parabensDaMeta, andamentoDaMeta, sugestaoDaMeta, diaDaSemana, resumoDaSemana, lembreteDoDia, comumDoCasal, proximaFatura, usoDoLimite, rotaDoMes, round2 } from "./regras.js";
import { enviaPush, gerarChaves, cifra, b64u, deB64u, cabecalhoVapid } from "./webpush.js";
import { montaAviso, avisoDeTeste, avisoDoLimite, avisoDaMeta, avisoDaSemana, avisoDaNoite, avisoDoCartao, avisoSemDinheiro, avisoDaReserva, lembreteDaJornada, avisoDaJornada, lembreteDeCozinhar, avisoDeCozinhar, avisoDoGrupo, lembreteDoTreino, avisoDoTreino, eventosParaAvisar, avisoDoEvento } from "./mensagem.js";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const APP_PADRAO = "https://meugastos.com.br/";

/**
 * Autoteste: roda no servidor de verdade e compara com respostas conhecidas. Não usa o banco nem envia nada.
 * Serve para confirmar, depois de publicar, que o servidor está com o código certo.
 */
export async function autoteste() {
  const falhas = [], confere = (nome, obtido, esperado) => { if (JSON.stringify(obtido) !== JSON.stringify(esperado)) falhas.push({ nome, obtido, esperado }); };
  const fx = (id, descricao, dia, valor, forma = "Boleto", extra = {}) => ({ id, tipo: "Despesa", descricao, categoria: "Moradia", dia, valor, forma, desde: "2026-08-01", ate: null, ...extra });
  const st = { pagos: [{ fixo_id: "p", mes: "2026-10-01" }], cartoes: [{ id: "k", nome: "Roxo", fechamento: 3, vencimento: 5 }],
    lancamentos: [{ id: "l", data: "2026-09-10", descricao: "Geladeira", tipo: "Despesa", categoria: "Outros", forma: "Cartão de crédito", cartao_id: "k", parcelas: 3, valor: 900 }],
    fixos: [fx("a", "Aluguel", 1, 1000), fx("i", "Internet", 6, 100), fx("f", "Faculdade", 20, 349), fx("p", "Pago", 2, 50), fx("s", "Streaming", 15, 40, "Cartão de crédito", { cartao_id: "k", desde: "2026-09-01" }),
      fx("u", "Uber", 1, 30, "Pix", { repete: "semanal", dia_semana: 0, desde: "2026-10-01" })],
    faturas: [{ id: "v", cartao: "Velha", vencimento: "2026-08-10", valor: 80, status: "Aberta" }, { id: "n", cartao: "Loja", vencimento: "2026-10-03", valor: 120, status: "Aberta" }] };
  const p = pendenciasParaAviso(st, "2026-10-03");
  confere("pendências", p.itens.map((x) => [x.titulo, x.dias, x.valor]), [["Aluguel", -2, 1000], ["Fatura Loja", 0, 120], ["Uber", 1, 30], ["Fatura Roxo", 2, 340], ["Internet", 3, 100]]);
  confere("totais", [p.atrasadas, p.hoje, p.total], [1, 1, 1590]);
  const a = montaAviso(p, "https://app/");
  confere("título", a.titulo, "1 conta atrasada e 4 para vencer");
  confere("valor em reais", a.assunto.replace(/\s/g, " "), "Meus Gastos: 1 conta atrasada e 4 para vencer (R$ 1.590,00)");
  confere("data de Brasília", new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date("2026-10-04T02:30:00Z")), "2026-10-03");
  // Criptografia: exemplo oficial da RFC 8291 (apêndice A).
  const asPub = deB64u("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
  const jwk = { kty: "EC", crv: "P-256", d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", x: b64u(asPub.slice(1, 33)), y: b64u(asPub.slice(33)) };
  const efemera = { privateKey: await crypto.subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]),
    publicKey: await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, true, []) };
  const cif = await cifra("When I grow up, I want to be a watermelon", "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", "BTBZMqHH6r4Tts7J_aSIgg",
    { efemera, salt: deB64u("DGv6ra1nlYgDCS1FRnbzlw") });
  confere("criptografia", b64u(cif), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  const k = await gerarChaves();
  confere("chave gerada", deB64u(k.publica).length, 65);
  // Limite do mês: custo de outubro = fixos fora do cartão (1.000 + 100 + 349 + 50 + 4 domingos × 30 do Uber) + faturas (120 + 340) = 2.079.
  const u = usoDoTeto(calcMes(st, "2026-10", "2026-10-03"), 2000);
  confere("limite do mês", [u.gasto, u.pct, u.nivel, u.resta], [2079, 104, 100, -79]);
  confere("aviso do limite", avisoDoLimite(u, "2026-10-03").titulo, "Você passou do limite de outubro");
  // Meta do dinheiro guardado: 900 guardados em três meses, salário no dia 5. No dia do salário, lembra de separar os 300 do ritmo.
  const res = (data, valor) => ({ id: data, data, descricao: "", tipo: "Reserva", categoria: "Reserva", forma: "", valor });
  const sm = { pagos: [], cartoes: [], faturas: [], lancamentos: [res("2026-07-28", 300), res("2026-08-28", 300), res("2026-09-28", 300), res("2026-10-04", 600)],
    fixos: [{ id: "r", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3900, forma: "", desde: "2026-01-01", ate: null }] };
  const par = parabensDaMeta(sm, { Reserva: { valor: 3000 } }, "2026-10-05");
  confere("parabéns da meta", [par.valor, par.guardado, par.pct, par.marco], [600, 1500, 50, 50]);
  confere("texto dos parabéns", avisoDaMeta({ tipo: "parabens", ...par }, "2026-10-05").titulo, "Você chegou a 50% da meta Reserva");
  const lem = lembreteDaMeta({ ...sm, lancamentos: sm.lancamentos.slice(0, 3) }, { Reserva: { valor: 3000 } }, "2026-10-05");
  confere("lembrete da meta", [lem.quando, lem.valor, lem.completo, lem.meta.previsao], ["entrou", 300, true, "2027-04"]);
  // Resumo da semana (segunda 28/09 a domingo 04/10) e lembrete do fim do dia.
  const g = (data, valor, categoria, descricao = "Gasto") => ({ id: data + valor, data, descricao, tipo: "Despesa", categoria, forma: "Pix", valor });
  const ss = { pagos: [], cartoes: [], faturas: [], fixos: [fx("i", "Internet", 6, 100)],
    lancamentos: [g("2026-09-22", 80, "Mercado"), g("2026-09-28", 50, "Mercado"), g("2026-10-01", 120.5, "Mercado", "Compra do mês"), g("2026-10-03", 30, "Transporte")] };
  const rs = resumoDaSemana(ss, "2026-10-04");
  confere("resumo da semana", [rs.de, rs.total, rs.n, rs.dif, rs.cats.map((x) => [x.cat, x.valor]), rs.anotados, rs.proximas.itens.map((x) => x.titulo), rs.proximas.total],
    ["2026-09-28", 200.5, 3, 120.5, [["Mercado", 170.5], ["Transporte", 30]], 3, ["Internet"], 100]);
  confere("texto do resumo", avisoDaSemana(rs, "https://app/").titulo.replace(/\s/g, " "), "Sua semana: R$ 200,50 em 3 gastos");
  confere("lembrete do dia", [lembreteDoDia(ss, "2026-10-04"), lembreteDoDia(ss, "2026-10-03"), lembreteDoDia(ss, "2026-10-12")], [{ seq: 1, parado: 1 }, null, null]);
  return { ok: falhas.length === 0, conferidos: 15, falhas, assinatura: assinatura() };
}

/**
 * Impressão digital do código que está rodando: um número calculado a partir do texto das funções principais.
 * Depois de publicar, o número do servidor tem de ser igual ao calculado aqui no projeto (ver tests/avisos.test.mjs).
 */
export function assinatura() {
  const texto = [criaHandler, autoteste, montaAviso, avisoDeTeste, avisoDoLimite, avisoDaMeta, pendenciasParaAviso, calcMes, usoDoTeto, faturasDoMes, proximosVencimentos, projetaDiaADia, ocorrencias,
    lembreteDaMeta, parabensDaMeta, andamentoDaMeta, sugestaoDaMeta, resumoDaSemana, lembreteDoDia, avisoDaSemana, avisoDaNoite, avisoDoCartao, avisoSemDinheiro, avisoDaReserva, proximaFatura, usoDoLimite, rotaDoMes,
    enviaPush, gerarChaves, cifra, cabecalhoVapid].map(String).join("\n");
  let h = 5381; for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return `${texto.length}-${(h >>> 0).toString(36)}`;
}

export function criaHandler({ createClient, env, fetchFn = fetch, agora = () => new Date() }) {
  const admin = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const urlApp = () => env("AVISOS_URL_APP") || APP_PADRAO;
  // "Hoje" no horário de Brasília, que é o dos vencimentos.
  const diaDe = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
  const hoje = () => diaDe(agora());

  /** Chaves das notificações: criadas na primeira vez e guardadas numa tabela que só o servidor lê. */
  async function chaves(db) {
    const ler = async () => (await db.from("avisos_chaves").select("publica, privada").eq("id", 1).maybeSingle()).data;
    let k = await ler();
    if (!k) { const novas = await gerarChaves(); await db.from("avisos_chaves").upsert({ id: 1, ...novas }, { onConflict: "id", ignoreDuplicates: true }); k = await ler(); }
    if (!k) throw new Error("Não foi possível criar as chaves de notificação (a tabela avisos_chaves existe?).");
    return k;
  }

  /** Todas as linhas de uma tabela de um usuário (o banco devolve no máximo 1.000 por vez). */
  async function linhas(db, tabela, uid, colunas = "*") {
    const out = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await db.from(tabela).select(colunas).eq("user_id", uid).range(de, de + 999);
      if (error) { if (tabela === "cartoes") return []; throw new Error(`${tabela}: ${error.message}`); }
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }
  /** Com quem a pessoa divide as contas (supabase/casal.sql) e o que é dos dois. Sem conta de casal, ou com o banco sem essa parte: null. */
  async function casalDe(db, uid) {
    for (const papel of ["dono", "parceiro"]) {
      const { data, error } = await db.from("casais").select("dono, parceiro, dados").eq("status", "ativo").eq(papel, uid).maybeSingle();
      if (error) return null;
      if (data?.parceiro) return { outro: data.dono === uid ? data.parceiro : data.dono, dados: data.dados || {} };
    }
    return null;
  }
  /** Os dados da pessoa; em conta de casal, os dos dois juntos, como ela vê no app. */
  async function estado(db, uid, casal = null) {
    const de = async (id) => Promise.all([linhas(db, "lancamentos", id), linhas(db, "fixos", id), linhas(db, "fixos_pagos", id, "fixo_id, mes"), linhas(db, "faturas", id), linhas(db, "cartoes", id)]);
    const partes = await Promise.all((casal ? [uid, casal.outro] : [uid]).map(de)), junta = (i) => partes.flatMap((p) => p[i]);
    const num = (r) => ({ ...r, valor: Number(r.valor) });
    return { lancamentos: junta(0).map(num), fixos: junta(1).map(num), pagos: junta(2), faturas: junta(3).map(num), cartoes: junta(4) };
  }
  /** As preferências da pessoa; em conta de casal, o limite, as metas e o resto que é dos dois vêm da conta de casal. */
  async function prefsDe(db, uid, casal = null) {
    const { data: pref } = await db.from("preferencias").select("dados").eq("user_id", uid).maybeSingle();
    return casal ? { ...(pref?.dados || {}), ...comumDoCasal(casal.dados) } : pref?.dados || {};
  }

  /**
   * Envia o e-mail pelo serviço que estiver configurado nos segredos da função:
   * RESEND_API_KEY (Resend) ou BREVO_API_KEY (Brevo), mais AVISOS_REMETENTE (o endereço que envia).
   */
  async function mandaEmail(para, aviso) {
    const resend = env("RESEND_API_KEY"), brevo = env("BREVO_API_KEY"), remetente = env("AVISOS_REMETENTE");
    if ((!resend && !brevo) || !remetente) return "não configurado";
    const r = resend
      ? await fetchFn("https://api.resend.com/emails", { method: "POST",
          headers: { Authorization: `Bearer ${resend}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: `Meus Gastos <${remetente}>`, to: [para], subject: aviso.assunto, html: aviso.html, text: aviso.texto }) })
      : await fetchFn("https://api.brevo.com/v3/smtp/email", { method: "POST",
          headers: { "api-key": brevo, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ sender: { name: "Meus Gastos", email: remetente }, to: [{ email: para }], subject: aviso.assunto, htmlContent: aviso.html, textContent: aviso.texto }) });
    if (r.ok) return "enviado";
    return `erro ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`;
  }

  /** Notifica todos os aparelhos do usuário. Inscrições que não existem mais são apagadas. */
  async function mandaPush(db, uid, aviso, k) {
    const { data: subs } = await db.from("avisos_push").select("id, endpoint, p256dh, auth").eq("user_id", uid);
    let ok = 0;
    for (const s of subs || []) {
      try {
        const st = await enviaPush(s, { titulo: aviso.titulo, corpo: aviso.corpo, url: aviso.url, tag: aviso.tag }, k, `mailto:${env("AVISOS_REMETENTE") || "avisos@meusgastos.app"}`, fetchFn);
        if (st >= 200 && st < 300) ok++;
        else if (st === 404 || st === 410) await db.from("avisos_push").delete().eq("id", s.id);
        else console.warn("push", st, s.endpoint.slice(0, 60));
      } catch (e) { console.warn("push falhou:", e?.message); }
    }
    return { aparelhos: (subs || []).length, entregues: ok };
  }

  /**
   * Limite do mês: devolve o uso quando a pessoa chegou a um nível (80%, passou, passou muito) que ainda não foi avisado neste mês.
   * O nível já avisado fica anotado em avisos_enviados (campo canais), então cada nível gera um aviso só.
   */
  async function limiteParaAvisar(db, uid, st, dados, dia) {
    if (!(Number(dados?.teto) > 0) || dados?.avisos?.limite === false) return null;
    const u = usoDoTeto(calcMes(st, mKey(dia), dia), dados.teto);
    if (!u || !u.nivel) return null;
    const { data } = await db.from("avisos_enviados").select("dia, canais").eq("user_id", uid);
    const jaAvisado = Math.max(0, ...(data || []).filter((r) => String(r.dia).slice(0, 7) === mKey(dia)).map((r) => Number((String(r.canais || "").match(/limite: (\d+)/) || [])[1]) || 0));
    return u.nivel > jaAvisado ? u : null;
  }

  /**
   * Recado da meta do dinheiro guardado. São poucos de propósito:
   * - parabéns no dia seguinte a guardar: no máximo um por semana, a não ser que a pessoa tenha cruzado um marco (25, 50, 75 ou 100%);
   * - lembrete quando o dinheiro entra e quando deve sobrar no fim do mês: cada um uma vez por mês, e nunca em mês apertado.
   * O que já foi enviado fica anotado em avisos_enviados (campo canais, "meta: ...").
   */
  async function metaParaAvisar(db, uid, st, dados, dia) {
    if (dados?.avisos?.meta === false || !dados?.metas || !Object.keys(dados.metas).length) return null;
    const { data } = await db.from("avisos_enviados").select("dia, canais").eq("user_id", uid);
    const ja = (data || []).map((r) => ({ dia: String(r.dia).slice(0, 10), tag: (String(r.canais || "").match(/meta: (\w+)/) || [])[1] })).filter((x) => x.tag);
    const par = parabensDaMeta(st, dados.metas, dia);
    if (par && (par.marco || !ja.some((x) => x.tag === "parabens" && diasEntre(x.dia, dia) < 7))) return { tipo: "parabens", ...par };
    const lem = lembreteDaMeta(st, dados.metas, dia);
    if (lem && !ja.some((x) => x.tag === lem.quando && x.dia.slice(0, 7) === mKey(dia))) return { tipo: "lembrete", ...lem };
    return null;
  }

  /**
   * Fatura do cartão perto de fechar: quando faltam até N dias (a pessoa escolhe em Ajustes, avisos.cartaoDias; sem escolha, 5), a fatura aberta tem valor e não está paga, avisa uma vez por fatura.
   * A fatura avisada fica anotada em avisos_enviados (campo canais, "cartao: <início do id do cartão>@<dia em que fecha>").
   * Desligado em Ajustes (avisos.cartao === false). Devolve um item por cartão, o que fecha primeiro na frente, ou null.
   */
  async function cartaoParaAvisar(db, uid, st, dados, dia) {
    if (dados?.avisos?.cartao === false || !(st.cartoes || []).length) return null;
    const escolha = Number(dados?.avisos?.cartaoDias ?? 5), ate = Number.isFinite(escolha) ? Math.max(0, Math.min(10, Math.round(escolha))) : 5;
    const perto = st.cartoes.filter((k) => k.ativo !== false).map((k) => ({ k, p: proximaFatura(st, k, dia) })).filter((x) => x.p.dias >= 0 && x.p.dias <= ate && x.p.valor > 0 && !x.p.paga);
    if (!perto.length) return null;
    const { data } = await db.from("avisos_enviados").select("canais").eq("user_id", uid);
    const feitos = new Set((data || []).flatMap((r) => [...String(r.canais || "").matchAll(/cartao: ([\w-]+@\d{4}-\d{2}-\d{2})/g)].map((m) => m[1])));
    const chaveDe = (x) => `${String(x.k.id).replace(/[^\w]/g, "").slice(0, 8)}@${x.p.fecha}`;
    const novos = perto.filter((x) => !feitos.has(chaveDe(x))).sort((a, b) => a.p.dias - b.p.dias);
    if (!novos.length) return null;
    return novos.map((x) => ({ chave: chaveDe(x), nome: x.k.nome, valor: x.p.valor, dias: x.p.dias, u: usoDoLimite(st, x.k, Number(dados?.limiteCartao?.[x.k.id]) || 0, dia) }));
  }

  /**
   * Falta dinheiro para uma conta nos próximos 5 dias: a rota do mês (entradas e contas dia a dia) fica negativa numa data que tem conta a pagar.
   * Quem usa o modo motorista não conta o que ainda vai ganhar: o aviso diz quanto o Uber precisa trazer por dia.
   * Um aviso por data de prazo (anotada em avisos_enviados como "sem: <dia>"). Desligado em Ajustes (avisos.semDinheiro === false).
   */
  async function semDinheiroParaAvisar(db, uid, st, dados, dia) {
    if (dados?.avisos?.semDinheiro === false) return null;
    const motorista = Boolean(dados?.motorista?.usa), rota = rotaDoMes(st, dia, { comMedia: !motorista }), p = rota?.prazo;
    if (!p || !p.saidas.length || p.dias > 5) return null;
    const { data } = await db.from("avisos_enviados").select("canais").eq("user_id", uid);
    if ((data || []).some((r) => String(r.canais || "").includes(`sem: ${p.data}`))) return null;
    const quando = p.dias <= 0 ? "hoje" : p.dias === 1 ? "amanhã" : `dia ${p.data.slice(8, 10)}`;
    const nomes = [...new Set(p.saidas.map((x) => x.titulo))], contas = nomes.length <= 1 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
    const depois = rota.pontos.find((x) => x.dias > p.dias && x.entradas.length);
    return { chave: p.data, quando, falta: p.precisa, contas, motorista, porDia: Math.round((p.precisa / (p.dias + 1)) * 100) / 100, entra: !motorista && depois ? `Depois entra ${depois.entradas.map((x) => x.titulo).join(" e ")} no dia ${depois.data.slice(8, 10)}.` : "" };
  }

  /**
   * Lembrete da Reserva do carro (modo motorista): quem escolheu guardar todo dia rodado recebe, de manhã, um lembrete enquanto não marcou o dia
   * (Guardei ou Hoje não) e não lançou nada na Reserva do carro naquele dia. Quem escolheu mensal recebe no dia 5, se o mês ainda não está guardado.
   * Desligado em Jornada, Salário de autônomo, com "Não me lembrar". O valor por dia vem do app (prefs.reservaCarro.porDia).
   */
  function reservaParaAvisar(st, dados, dia) {
    const rc = dados?.reservaCarro;
    if (!dados?.reservasMot?.carro || !(Number(rc?.porDia) > 0) || !["diario", "mensal"].includes(rc.aviso)) return null;
    const guardou = (x) => x.tipo === "Reserva" && x.categoria === "Reserva do carro" && x.forma !== "Retirada";
    if (rc.aviso === "diario") {
      if (dados?.reservaDias?.[dia] || st.lancamentos.some((x) => guardou(x) && String(x.data).slice(0, 10) === dia)) return null;
      return { modo: "diario", valor: Number(rc.porDia) };
    }
    if (Number(dia.slice(8, 10)) !== 5) return null;
    const mes = dia.slice(0, 7), feito = round2(st.lancamentos.filter((x) => guardou(x) && String(x.data).slice(0, 7) === mes).reduce((t, x) => t + (Number(x.valor) || 0), 0));
    return feito >= Number(rc.porMes) ? null : { modo: "mensal", valor: round2(Number(rc.porMes) - feito) };
  }

  async function avisaUsuario(db, user, k, { teste = false } = {}) {
    const dia = hoje(), casal = await casalDe(db, user.id), st = await estado(db, user.id, casal), p = pendenciasParaAviso(st, dia);
    const dados = await prefsDe(db, user.id, casal);
    const lim = await limiteParaAvisar(db, user.id, st, dados, dia), rec = await metaParaAvisar(db, user.id, st, dados, dia), car = await cartaoParaAvisar(db, user.id, st, dados, dia), sem = await semDinheiroParaAvisar(db, user.id, st, dados, dia), res = reservaParaAvisar(st, dados, dia);
    if (!p.itens.length && !lim && !rec && !car && !sem && !res && !teste) return null;
    const aviso = p.itens.length || lim || rec || car || sem || res ? montaAviso(p, urlApp(), lim && avisoDoLimite(lim, dia), rec && avisoDaMeta(rec, dia), car && avisoDoCartao(car), sem && avisoSemDinheiro(sem), res && avisoDaReserva(res)) : avisoDeTeste(urlApp());
    const querEmail = dados.avisos?.email !== false;
    const email = user.email && querEmail ? await mandaEmail(user.email, aviso) : "desligado";
    const push = await mandaPush(db, user.id, aviso, k);
    return { pendencias: p.itens.length, limite: lim ? lim.nivel : 0, meta: rec ? (rec.tipo === "parabens" ? "parabens" : rec.quando) : "", ...(car ? { cartao: car.map((x) => x.chave) } : {}), ...(sem ? { sem: sem.chave } : {}), ...(res ? { reserva: res.modo } : {}), email, push };
  }

  /**
   * Anota o que foi enviado no dia. A linha é uma por pessoa por dia: a rotina da manhã e a da noite escrevem na mesma,
   * cada uma com a sua marca ("email: ..." de manhã, "noite: ..." à noite), e é por essa marca que nenhuma repete o envio.
   */
  async function anota(db, uid, dia, trecho, naFrente = false) {
    const { data: ja } = await db.from("avisos_enviados").select("canais").eq("user_id", uid).eq("dia", dia).maybeSingle();
    if (!ja) return db.from("avisos_enviados").insert({ user_id: uid, dia, canais: trecho.slice(0, 300) });
    const canais = (naFrente ? `${trecho}; ${ja.canais || ""}` : `${ja.canais || ""}; ${trecho}`).slice(0, 400);
    return db.from("avisos_enviados").update({ canais }).eq("user_id", uid).eq("dia", dia);
  }
  const todos = async (db, cada) => {
    for (let page = 1; page <= 500; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw new Error(error.message);
      for (const user of data.users) await cada(user);
      if (data.users.length < 200) break;
    }
  };

  /**
   * O que a pessoa recebe à noite. No domingo, o resumo da semana (e-mail e notificação), para quem anotou algo nas últimas duas semanas.
   * Nos outros dias, ou para quem desligou o resumo: a notificação de lembrete, só para quem pediu e não anotou nada hoje.
   * `so` força um dos dois, para o botão "ver como fica" do app.
   */
  async function noiteDoUsuario(db, user, k, dia, so = "") {
    const casal = await casalDe(db, user.id), dados = await prefsDe(db, user.id, casal), semGasto = Array.isArray(dados.semGasto) ? dados.semGasto : [];
    const querSemana = so === "semana" || (!so && diaDaSemana(dia) === 0 && dados.avisos?.semana !== false);
    const querNoite = so === "noite" || (!so && dados.avisos?.noite === true);
    if (!querSemana && !querNoite) return null;
    const st = await estado(db, user.id, casal);
    if (querSemana && (so || [...st.lancamentos.map((x) => x.data), ...semGasto].some((d) => d <= dia && diasEntre(d, dia) < 14))) {
      const u = Number(dados.teto) > 0 ? usoDoTeto(calcMes(st, mKey(dia), dia), dados.teto) : null;
      const aviso = avisoDaSemana(resumoDaSemana(st, dia, semGasto), urlApp(), u);
      const email = user.email && dados.avisos?.email !== false ? await mandaEmail(user.email, aviso) : "desligado";
      return { tipo: "semana", email, push: await mandaPush(db, user.id, aviso, k) };
    }
    if (!querNoite) return null;
    const anotouHoje = st.lancamentos.some((x) => x.created_at && diaDe(new Date(x.created_at)) === dia);
    const l = lembreteDoDia(st, dia, { semGasto, anotouHoje, desde: user.created_at ? diaDe(new Date(user.created_at)) : "" }) || (so ? { seq: 0, parado: 0 } : null);
    if (!l) return null;
    const push = await mandaPush(db, user.id, avisoDaNoite(l, urlApp()), k);
    return push.aparelhos || so ? { tipo: "lembrete", email: "", push } : null;
  }

  async function rotinaDaNoite(db) {
    const k = await chaves(db), dia = hoje(), res = { dia, rotina: "noite", usuarios: 0, resumos: 0, lembretes: 0, emails: 0, notificacoes: 0, erros: [] };
    await todos(db, async (user) => {
      res.usuarios++;
      try {
        const { data: ja } = await db.from("avisos_enviados").select("canais").eq("user_id", user.id).eq("dia", dia).maybeSingle();
        if (/noite: /.test(ja?.canais || "")) return;   // uma vez por noite, mesmo que a rotina rode duas vezes
        const r = await noiteDoUsuario(db, user, k, dia);
        if (!r) return;
        if (r.tipo === "semana") res.resumos++; else res.lembretes++;
        if (r.email === "enviado") res.emails++; res.notificacoes += r.push.entregues;
        if (/^erro/.test(r.email)) res.erros.push(`e-mail: ${r.email}`);
        await anota(db, user.id, dia, `noite: ${r.tipo}${r.email === "enviado" ? ", e-mail enviado" : ""}, aparelhos ${r.push.entregues}/${r.push.aparelhos}`);
      } catch (e) { res.erros.push(String(e?.message || e).slice(0, 200)); }
    });
    res.erros = res.erros.slice(0, 20);
    return res;
  }

  /**
   * Rotina da jornada (de hora em hora): quem está com a jornada aberta no modo motorista recebe uma notificação
   * com 3 horas sem lançar ou com a jornada esquecida. Não manda entre 23h e 7h de Brasília, nem para quem desligou (avisos.jornada === false).
   * Cada aviso sai uma vez: a chave dele fica anotada em avisos_enviados ("jornada: ...").
   */
  async function rotinaDaJornada(db) {
    const k = await chaves(db), dia = hoje(), t = agora(), res = { dia, rotina: "jornada", abertas: 0, avisados: 0, notificacoes: 0, erros: [] };
    const hora = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }).format(t));
    if (hora >= 23 || hora < 7) return { ...res, pulou: "noite" };
    const { data, error } = await db.from("preferencias").select("user_id, dados").not("dados->motorista->ativo", "is", null);
    if (error) throw new Error(`preferencias: ${error.message}`);
    for (const p of data || []) {
      try {
        const dados = p.dados || {};
        if (dados.avisos?.jornada === false) continue;
        const l = lembreteDaJornada(dados.motorista?.ativo, t.getTime());
        res.abertas++;
        if (!l) continue;
        const { data: ja } = await db.from("avisos_enviados").select("canais").eq("user_id", p.user_id).eq("dia", dia).maybeSingle();
        if (String(ja?.canais || "").includes(`jornada: ${l.chave}`)) continue;
        const push = await mandaPush(db, p.user_id, avisoDaJornada(l, urlApp()), k);
        if (!push.aparelhos) continue;
        res.avisados++; res.notificacoes += push.entregues;
        await anota(db, p.user_id, dia, `jornada: ${l.chave}, aparelhos ${push.entregues}/${push.aparelhos}`);
      } catch (e) { res.erros.push(String(e?.message || e).slice(0, 200)); }
    }
    res.erros = res.erros.slice(0, 20);
    return res;
  }

  /** Aviso de cozinhar: passa junto com a rotina da jornada (mesmo agendamento, de hora em hora). Só para quem ligou no app (cardapio.avisar). */
  async function rotinaDeCozinhar(db) {
    const k = await chaves(db), dia = hoje(), res = { ligados: 0, avisados: 0, notificacoes: 0, erros: [] };
    const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(agora()).split(":").map(Number);
    const { data, error } = await db.from("preferencias").select("user_id, dados").eq("dados->cardapio->>avisar", "true");
    if (error) throw new Error(`preferencias: ${error.message}`);
    for (const p of data || []) {
      try {
        res.ligados++;
        const l = lembreteDeCozinhar(p.dados?.cardapio, dia, h * 60 + m);
        if (!l) continue;
        const { data: ja } = await db.from("avisos_enviados").select("canais").eq("user_id", p.user_id).eq("dia", dia).maybeSingle();
        if (String(ja?.canais || "").includes(`cozinha: ${l.chave}`)) continue;
        const push = await mandaPush(db, p.user_id, avisoDeCozinhar(l, urlApp()), k);
        if (!push.aparelhos) continue;
        res.avisados++; res.notificacoes += push.entregues;
        await anota(db, p.user_id, dia, `cozinha: ${l.chave}`);
      } catch (e) { res.erros.push(String(e?.message || e).slice(0, 200)); }
    }
    res.erros = res.erros.slice(0, 20);
    return res;
  }

  /** Um aviso de hora em hora para quem ligou: manda uma vez por `marca` e anota. */
  async function mandaUmaVez(db, p, dia, marca, aviso, k, res) {
    const { data: ja } = await db.from("avisos_enviados").select("canais").eq("user_id", p.user_id).eq("dia", dia).maybeSingle();
    if (String(ja?.canais || "").includes(marca)) return;
    const push = await mandaPush(db, p.user_id, aviso, k); if (!push.aparelhos) return;
    res.avisados++; res.notificacoes += push.entregues; await anota(db, p.user_id, dia, marca);
  }
  /** Hora do treino (dados.avisos.treino) e eventos do dia para motorista (dados.avisos.eventos). Passam junto com a rotina da jornada, das 7h às 22h. */
  async function rotinaDeTreinoEEventos(db) {
    const dia = hoje(), t = agora(), res = { ligados: 0, avisados: 0, notificacoes: 0, erros: [] };
    const hora = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }).format(t));
    if (hora >= 22 || hora < 7) return { ...res, pulou: "noite" };
    const quem = async (campo) => { const { data, error } = await db.from("preferencias").select("user_id, dados").eq(campo, "true"); if (error) throw new Error(`preferencias: ${error.message}`); return data || []; };
    const k = await chaves(db), cada = async (l, faz) => { for (const p of l) { res.ligados++; try { await faz(p); } catch (e) { res.erros.push(String(e?.message || e).slice(0, 200)); } } };
    await cada(await quem("dados->avisos->treino->>on"), async (p) => { if (lembreteDoTreino(p.dados.avisos.treino, diaDaSemana(dia), hora)) await mandaUmaVez(db, p, dia, "treino: hora", avisoDoTreino(urlApp()), k, res); });
    const mots = await quem("dados->avisos->>eventos"); if (!mots.length) return res;
    const r = await fetchFn("https://meugastos.com.br/dados/eventos.json", { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`eventos: ${r.status}`);
    const ev = JSON.parse(await r.text());
    await cada(mots, async (p) => { const l = eventosParaAvisar(ev, t.getTime(), p.dados.ondeRegiao); if (l.length) await mandaUmaVez(db, p, dia, `evento: ${l[0].pico}`, avisoDoEvento(l, urlApp()), k, res); });
    return res;
  }

  /** Um amigo postou no grupo. Quem avisar, e de quanto em quanto tempo, é o banco que decide (grupo_para_avisar). Não manda entre 22h e 7h de Brasília. */
  async function rotinaDoGrupo(db, pedido) {
    const id = Number(pedido?.id), origem = pedido?.origem, res = { rotina: "grupo", avisados: 0, notificacoes: 0, erros: [] };
    if (!Number.isSafeInteger(id) || id < 1 || !["msg", "foto"].includes(origem)) return { ...res, erros: ["pedido inválido"] };
    const hora = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }).format(agora()));
    if (hora >= 22 || hora < 7) return { ...res, pulou: "noite" };
    const { data, error } = await db.rpc("grupo_para_avisar", { origem, i: id });
    if (error) throw new Error(`grupo_para_avisar: ${error.message}`);
    if (!data?.length) return res;
    const k = await chaves(db);
    await Promise.all(data.map(async (x) => { try { const p = await mandaPush(db, x.user_id, avisoDoGrupo(x, urlApp()), k); if (p.entregues) res.avisados++; res.notificacoes += p.entregues; } catch (e) { res.erros.push(String(e?.message || e).slice(0, 200)); } }));
    return res;
  }
  /** O banco já tem a parte do grupo? O app só mostra o botão de avisar quando tem. */
  const temGrupo = async (db) => { try { return !(await db.from("sala_avisos").select("sala_id").limit(1)).error; } catch { return false; } };

  async function rotinaDiaria(db) {
    const k = await chaves(db), dia = hoje(), res = { dia, usuarios: 0, avisados: 0, emails: 0, notificacoes: 0, erros: [] };
    await todos(db, async (user) => {
      res.usuarios++;
      try {
        // Um aviso por pessoa por manhã, mesmo que a rotina rode duas vezes.
        const { data: ja } = await db.from("avisos_enviados").select("canais").eq("user_id", user.id).eq("dia", dia).maybeSingle();
        if (/(^|; )email: /.test(ja?.canais || "")) return;
        const r = await avisaUsuario(db, user, k);
        if (!r) return;
        res.avisados++; if (r.email === "enviado") res.emails++; res.notificacoes += r.push.entregues;
        if (/^erro/.test(r.email)) res.erros.push(`e-mail: ${r.email}`);
        await anota(db, user.id, dia, `${r.limite ? `limite: ${r.limite}; ` : ""}${r.meta ? `meta: ${r.meta}; ` : ""}${(r.cartao || []).map((c) => `cartao: ${c}; `).join("")}${r.sem ? `sem: ${r.sem}; ` : ""}${r.reserva ? `reserva: ${r.reserva}; ` : ""}email: ${r.email}; push: ${r.push.entregues}/${r.push.aparelhos}`, true);
      } catch (e) { res.erros.push(String(e?.message || e).slice(0, 200)); }
    });
    res.erros = res.erros.slice(0, 20);
    return res;
  }

  /** As duas rotinas de hora em hora. Uma falhar não impede a outra. */
  const deHoraEmHora = async (db) => {
    const cozinha = await rotinaDeCozinhar(db).catch((e) => ({ erros: [String(e?.message || e).slice(0, 200)] }));
    const outros = await rotinaDeTreinoEEventos(db).catch((e) => ({ erros: [String(e?.message || e).slice(0, 200)] }));
    return { ...(await rotinaDaJornada(db)), cozinha, outros };
  };
  const ultimoTeste = new Map();
  return async function handler(req) {
    try {
      if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
      if (req.method === "GET" && new URL(req.url).searchParams.has("autoteste")) return json(await autoteste());
      const db = admin();
      if (req.method === "GET") return json({ chavePublica: (await chaves(db)).publica, cozinha: true, treino: true, eventos: true, grupo: await temGrupo(db) });
      if (req.method !== "POST") return json({ erro: "Método não aceito." }, 405);
      const doGrupo = req.headers.get("x-grupo-segredo");
      if (doGrupo) {
        const { data: confere } = await db.rpc("avisos_confere_segredo", { s: doGrupo });
        if (confere !== true) return json({ erro: "Segredo inválido." }, 401);
        return json(await rotinaDoGrupo(db, await req.json().catch(() => ({}))));
      }
      const segredo = req.headers.get("x-avisos-segredo");
      if (segredo) {
        const { data: confere } = await db.rpc("avisos_confere_segredo", { s: segredo });
        if (confere !== true) return json({ erro: "Segredo inválido." }, 401);
        const pedido = await req.json().catch(() => ({}));
        return json(pedido?.rotina === "noite" ? await rotinaDaNoite(db) : pedido?.rotina === "jornada" ? await deHoraEmHora(db) : await rotinaDiaria(db));
      }
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: quem } = token ? await db.auth.getUser(token) : { data: null };
      if (!quem?.user) return json({ erro: "Entre no app para pedir um aviso de teste." }, 401);
      const corpo = await req.json().catch(() => ({}));
      if (corpo.teste !== true && corpo.teste !== "semana" && corpo.teste !== "noite") return json({ erro: "Pedido não reconhecido." }, 400);
      // Um teste por minuto por pessoa, para ninguém gastar a cota de e-mails apertando o botão sem parar.
      const ultimo = ultimoTeste.get(quem.user.id) || 0, t = agora().getTime();
      if (t - ultimo < 60000) return json({ erro: "Espere um minuto para pedir outro teste." }, 429);
      ultimoTeste.set(quem.user.id, t);
      if (corpo.teste !== true) return json(await noiteDoUsuario(db, quem.user, await chaves(db), hoje(), corpo.teste));
      return json(await avisaUsuario(db, quem.user, await chaves(db), { teste: true }));
    } catch (e) {
      console.error(e);
      return json({ erro: String(e?.message || e) }, 500);
    }
  };
}
