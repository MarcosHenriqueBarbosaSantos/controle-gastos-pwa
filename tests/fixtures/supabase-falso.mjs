// Um Supabase de mentira para os testes de tela com dois aparelhos (celular e tablet na mesma conta).
// O "banco" mora no processo do teste (Node); cada aparelho (contexto do navegador) fala com ele por `window.__srv`.
// Imita só o que o app usa: tabelas simples, as funções jornada_ler e jornada_enviar (mesmas regras de supabase/jornada-nuvem.sql)
// e a queda de conexão de um aparelho de cada vez.
export const SCRIPT_CLIENTE = `
(() => {
  const chama = async (op) => JSON.parse(await window.__srv(JSON.stringify(op)));
  const sessao = { access_token: "falso", user: { id: "u-teste-1", email: "motorista@teste.com" } };
  const tabela = (nome) => {
    const q = { nome, op: "select", filtros: [], unico: "", depois: false };
    const api = {
      select() { if (q.op !== "select") q.depois = true; return api; },
      order() { return api; }, limit() { return api; },
      eq(c, v) { q.filtros.push([c, v]); return api; },
      insert(rows) { q.op = "insert"; q.rows = rows; return api; },
      upsert(rows, o) { q.op = "upsert"; q.rows = rows; q.opcoes = o || {}; return api; },
      update(p) { q.op = "update"; q.patch = p; return api; },
      delete() { q.op = "delete"; return api; },
      maybeSingle() { q.unico = "talvez"; return api; },
      single() { q.unico = "um"; return api; },
      then(ok, nao) { return chama({ tipo: "tabela", q }).then(ok, nao); },
    };
    return api;
  };
  const rpc = (nome, args) => ({ then(ok, nao) { return chama({ tipo: "rpc", nome, args }).then(ok, nao); } });
  window.supabase = { createClient() {
    return {
      from: tabela, rpc,
      storage: { from() { const e = async () => ({ data: null, error: { message: "sem armazenamento no teste" } }); return { upload: e, createSignedUrl: e, remove: e, list: e }; } },
      auth: {
        getSession: async () => ({ data: { session: sessao } }),
        onAuthStateChange(cb) { setTimeout(() => cb("INITIAL_SESSION", sessao), 0); return { data: { subscription: { unsubscribe() {} } } }; },
        signOut: async () => ({ error: null }), updateUser: async () => ({ error: null }),
      },
    };
  } };
})();
`;

const REDE = { data: null, error: { message: "TypeError: Failed to fetch" } };
const SEM_FUNCAO = (n) => ({ data: null, error: { code: "PGRST202", message: `Could not find the function public.${n} in the schema cache` } });

/** @param {{prefs?: object, sqlAplicado?: boolean}} op */
export function criaServidorFalso({ prefs = {}, sqlAplicado = true } = {}) {
  const s = {
    sqlAplicado, offline: new Set(), lancamentos: [], fixos: [], pagos: [], faturas: [], cartoes: [],
    preferencias: { dados: prefs, updated_at: new Date().toISOString() },
    eventos: [], ids: new Set(), fins: new Set(), chamadas: { ler: new Map(), enviar: new Map() },
    seq: 0,
    /** Quantos eventos de cada tipo o banco tem. */
    contagem(tipo) { return s.eventos.filter((e) => e.tipo === tipo).length; },
    /** A função que cada aparelho chama (o `window.__srv`). */
    para(aparelho) {
      return async (txt) => {
        const op = JSON.parse(txt);
        if (s.offline.has(aparelho)) return JSON.stringify(REDE);
        return JSON.stringify(op.tipo === "rpc" ? s.rpc(op.nome, op.args || {}, aparelho) : s.tabela(op.q));
      };
    },
    tabela(q) {
      const lista = s[q.nome] ?? (s[q.nome] = []);
      const casa = (r) => q.filtros.every(([c, v]) => String(r[c]) === String(v));
      if (q.nome === "preferencias") {
        if (q.op === "upsert") { s.preferencias = { dados: q.rows.dados, updated_at: q.rows.updated_at }; return { data: null, error: null }; }
        return { data: q.unico ? { dados: s.preferencias.dados } : [{ dados: s.preferencias.dados }], error: null };
      }
      if (q.op === "select") { const r = lista.filter(casa).map((x) => ({ ...x })); return { data: q.unico ? r[0] || null : r, error: null }; }
      if (q.op === "insert" || q.op === "upsert") {
        const novos = [].concat(q.rows).map((r) => ({ id: r.id || `id-${++s.seq}`, created_at: new Date().toISOString(), ...r }));
        const saida = [];
        for (const n of novos) {
          const igual = n.import_key ? lista.find((x) => x.import_key === n.import_key) : lista.find((x) => x.id === n.id);
          if (igual) { if (q.op === "insert") return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } }; if (!q.opcoes?.ignoreDuplicates) Object.assign(igual, n); continue; }
          lista.push(n); saida.push({ ...n });
        }
        return { data: q.unico ? saida[0] || null : saida, error: null };
      }
      if (q.op === "update") { lista.filter(casa).forEach((x) => Object.assign(x, q.patch)); return { data: null, error: null }; }
      if (q.op === "delete") { s[q.nome] = lista.filter((x) => !casa(x)); return { data: null, error: null }; }
      return { data: null, error: null };
    },
    rpc(nome, args, aparelho) {
      const agora = Date.now();
      if (nome === "meu_acesso") return { data: { cobranca: false, ativo: true, ate: null, status: null, origem: null }, error: null };
      if (nome === "jornada_ler") {
        if (!s.sqlAplicado) return SEM_FUNCAO("jornada_ler without parameters");
        s.chamadas.ler.set(aparelho, (s.chamadas.ler.get(aparelho) || 0) + 1);
        const doDia = s.lancamentos.filter((l) => l.data >= "0");
        return { data: { agora, eventos: [...s.eventos].filter((e) => (e.criado || agora) > agora - 3 * 86400000 || !s.eventos.some((f) => f.jornada === e.jornada && (f.tipo === "encerrar" || f.tipo === "descartar"))).sort((a, b) => a.em - b.em).map((e) => JSON.parse(JSON.stringify(e))), lanc: `${doDia.length}:${doDia.at(-1)?.created_at || ""}` }, error: null };
      }
      if (nome === "jornada_enviar") {
        if (!s.sqlAplicado) return SEM_FUNCAO("jornada_enviar(json)");
        s.chamadas.enviar.set(aparelho, (s.chamadas.enviar.get(aparelho) || 0) + 1);
        const e = args.ev || {};
        const tipos = ["iniciar", "pausar", "retomar", "campos", "encerrar", "descartar", "reabrir"];
        if (!e.id || !e.jornada || !tipos.includes(e.tipo) || !(e.em > agora - 7 * 86400000) || e.em > agora + 600000) return { data: { status: "invalido", agora }, error: null };
        if (s.ids.has(e.id)) return { data: { status: "repetido", agora }, error: null };
        const fim = e.tipo === "encerrar" || e.tipo === "descartar";
        if (fim && s.fins.has(`${e.jornada}:${e.ciclo || 0}`)) return { data: { status: "ja_encerrada", agora }, error: null };
        s.ids.add(e.id); if (fim) s.fins.add(`${e.jornada}:${e.ciclo || 0}`);
        s.eventos.push({ id: e.id, jornada: e.jornada, tipo: e.tipo, em: e.em, ciclo: e.ciclo || 0, dados: e.dados || {} });
        return { data: { status: "novo", agora }, error: null };
      }
      return SEM_FUNCAO(nome);
    },
  };
  return s;
}
