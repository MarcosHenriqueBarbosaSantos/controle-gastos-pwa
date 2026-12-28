// Um servidor de mentira com várias pessoas, para testar o grupo inteiro: criar conta (com ou sem confirmar o e-mail), entrar, convite, conversa e fotos de 24 horas.
// Mora no processo do teste. Cada aparelho fala com ele por `window.__grp`. Imita as regras e os códigos de erro de supabase/salas.sql e supabase/momentos.sql.
export const CLIENTE_GRUPO = `
(() => {
  const K = "sb-teste-auth-token", le = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
  let ouvintes = [];
  const guarda = (s) => { if (s) localStorage.setItem(K, JSON.stringify(s)); else localStorage.removeItem(K); };
  const avisa = (ev, s) => ouvintes.forEach((f) => f(ev, s));
  const chama = async (op) => JSON.parse(await window.__grp(JSON.stringify({ ...op, uid: le()?.user.id || "" })));
  const tabela = (nome) => { const q = { nome, op: "select", unico: false }, api = { then: (a, b) => chama({ tipo: "tabela", q }).then(a, b) };
    ["order", "limit", "eq", "select"].forEach((k) => (api[k] = () => api)); ["maybeSingle", "single"].forEach((k) => (api[k] = () => ((q.unico = true), api)));
    ["insert", "upsert", "update", "delete"].forEach((k) => (api[k] = (r) => ((q.op = k), (q.rows = r), api))); return api; };
  const veioDoEmail = new URLSearchParams(location.hash.slice(1)).get("access_token");
  window.supabase = { createClient: () => ({
    from: tabela, rpc: (nome, args) => ({ then: (a, b) => chama({ tipo: "rpc", nome, args }).then(a, b) }),
    storage: { from() { const e = async () => ({ data: null, error: { message: "sem armazenamento" } }); return { upload: e, createSignedUrl: e, remove: e, list: e }; } },
    auth: {
      getSession: async () => ({ data: { session: le() } }),
      onAuthStateChange(cb) { ouvintes.push(cb); setTimeout(async () => { if (veioDoEmail) { const r = await chama({ tipo: "auth", nome: "link", email: veioDoEmail }); history.replaceState(null, "", location.pathname); if (r.session) guarda(r.session); } cb("INITIAL_SESSION", le()); }, 0); return { data: { subscription: { unsubscribe() {} } } }; },
      async signUp(o) { const r = await chama({ tipo: "auth", nome: "criar", ...o }); if (r.error) return { data: {}, error: r.error }; if (r.session) { guarda(r.session); avisa("SIGNED_IN", r.session); } return { data: { user: r.user, session: r.session || null }, error: null }; },
      async signInWithPassword(o) { const r = await chama({ tipo: "auth", nome: "entrar", ...o }); if (r.error) return { data: {}, error: r.error }; guarda(r.session); avisa("SIGNED_IN", r.session); return { data: r, error: null }; },
      async signOut() { guarda(null); avisa("SIGNED_OUT", null); return { error: null }; }, updateUser: async () => ({ error: null }), resend: async () => ({ error: null }),
    } }) };
})();
`;
const REDE = { data: null, error: { message: "TypeError: Failed to fetch" } };

export function criaServidorDoGrupo({ confirmarEmail = false } = {}) {
  const s = { gente: new Map(), prefs: new Map(), salas: [], fotos: [], bloqueios: [], semRede: new Set(), falha: {}, chamadas: [], seq: 0 };
  const sessao = (g) => ({ access_token: "falso", user: { id: g.id, email: g.email, user_metadata: g.dados } });
  const nega = (m) => { throw new Error(m); };
  const sala = (id, eu) => { const x = s.salas.find((y) => y.id === id); if (!x?.membros.has(eu)) nega("fora_da_sala"); return x; };
  const msg = (m, eu, dono) => ({ id: m.id, apelido: m.apelido, tipo: "texto", texto: m.texto, duracao: null, criado: m.criado, eu: m.uid === eu, pode_apagar: m.uid === eu || dono, ...(s.semQuem ? {} : { quem: `q-${m.uid}` }) });
  const barrado = (a, b) => s.bloqueios.some((k) => (k.de === a && k.para === b) || (k.de === b && k.para === a));
  const foto = (id, eu) => { const f = s.fotos.find((x) => x.id === id && !x.den.has(eu) && !barrado(eu, x.uid)); if (!f || !s.salas.find((x) => x.id === f.sala)?.membros.has(eu)) nega("momento_sumiu"); return f; };
  const agora = () => new Date().toISOString();
  const R = {
    meu_acesso: () => ({ cobranca: false, ativo: true, ate: null, status: null, origem: null }), casal_meu: () => ({ situacao: "nenhum" }),
    salas_lista: (_, eu) => s.salas.filter((x) => x.membros.has(eu)).map((x) => ({ id: x.id, nome: x.nome, tipo: "privada", ordem: 100, codigo: x.codigo, dono: x.dono === eu, pessoas: x.membros.size, entrei: true, ultima: x.msgs.at(-1)?.criado || null })),
    sala_criar: ({ n, a }, eu) => { if (!a) nega("sem_apelido"); if (s.salas.filter((x) => x.dono === eu).length >= 5) nega("salas_demais"); const x = { id: `g${++s.seq}`, nome: n, codigo: `ABC${String(++s.seq).padStart(3, "0")}`, dono: eu, membros: new Map([[eu, a]]), msgs: [] }; s.salas.push(x); return { id: x.id, nome: x.nome, tipo: "privada", codigo: x.codigo }; },
    sala_entrar_codigo: ({ cod, a }, eu) => { const x = s.salas.find((y) => y.codigo === cod); if (!x) nega("codigo_invalido"); if (x.membros.size >= 30 && !x.membros.has(eu)) nega("sala_cheia"); x.membros.set(eu, a); return { id: x.id, nome: x.nome, tipo: "privada", codigo: x.codigo }; },
    sala_sair: ({ s: id }, eu) => { s.salas.find((x) => x.id === id)?.membros.delete(eu); return null; },
    sala_msgs: ({ s: id, depois }, eu) => { const x = sala(id, eu); return x.msgs.filter((m) => m.id > (depois || 0) && !s.bloqueios.some((k) => k.de === eu && k.para === m.uid)).slice(-50).map((m) => msg(m, eu, x.dono === eu)); },
    sala_msg_enviar: ({ s: id, t }, eu) => { const x = sala(id, eu); if (!t.trim()) nega("vazia"); if ([...t].length > 280) nega("longa"); if (x.msgs.some((m) => m.uid === eu && Date.now() - m.em < 2000)) nega("devagar"); const m = { id: ++s.seq, uid: eu, apelido: x.membros.get(eu), texto: t.trim(), criado: agora(), em: Date.now() }; x.msgs.push(m); return msg(m, eu, true); },
    sala_msg_apagar: ({ m }, eu) => { s.salas.forEach((x) => (x.msgs = x.msgs.filter((y) => y.id !== m || (y.uid !== eu && x.dono !== eu)))); return null; },
    momentos_lista: ({ s: id }, eu) => { const x = sala(id, eu), n = [...x.membros.keys()].sort(); return s.fotos.filter((f) => f.sala === id && !f.den.has(eu) && !barrado(eu, f.uid)).map((f) => ({ id: f.id, quem: n.indexOf(f.uid) + 1, apelido: x.membros.get(f.uid), legenda: f.legenda, criado: f.criado, eu: f.uid === eu, pode_apagar: f.uid === eu || x.dono === eu, forca: [...f.rea.values()].filter((v) => v === "forca").length, palmas: [...f.rea.values()].filter((v) => v === "palmas").length, minha: f.rea.get(eu) || null })); },
    momento_foto: ({ m }, eu) => foto(m, eu).foto,
    momento_postar: ({ s: id, f, l }, eu) => { sala(id, eu); if (!/^data:image\/jpeg;base64,\/9j\//.test(f || "") || f.length < 500) nega("foto_invalida"); if (f.length > 300000) nega("foto_grande"); if (s.fotos.filter((x) => x.uid === eu).length >= 6) nega("momentos_demais"); const x = { id: ++s.seq, sala: id, uid: eu, foto: f, legenda: l || "", criado: agora(), rea: new Map(), den: new Set() }; s.fotos.push(x); return { id: x.id, criado: x.criado }; },
    momento_reagir: ({ m, r }, eu) => { const f = foto(m, eu); if (r) f.rea.set(eu, r); else f.rea.delete(eu); return null; },
    momento_apagar: ({ m }, eu) => { s.fotos = s.fotos.filter((f) => f.id !== m || f.uid !== eu); return null; },
    momento_denunciar: ({ m }, eu) => { const f = foto(m, eu); if (f.uid === eu) nega("momento_seu"); f.den.add(eu); return null; },
    momento_bloquear: ({ m }, eu) => { const f = foto(m, eu); s.bloqueios.push({ id: ++s.seq, de: eu, para: f.uid, apelido: "x" }); return null; },
    bloqueios_lista: (_, eu) => s.bloqueios.filter((k) => k.de === eu).map(({ id, apelido }) => ({ id, apelido })), bloqueio_tirar: ({ b }, eu) => { s.bloqueios = s.bloqueios.filter((k) => k.id !== b || k.de !== eu); return null; },
  };
  const entra = (op) => {
    let g = s.gente.get(op.email);
    if (op.nome === "criar") { if (g) return { user: { identities: [] } }; g = { id: `u-${++s.seq}`, email: op.email, senha: op.password, dados: op.options?.data || {}, ok: !confirmarEmail }; s.gente.set(g.email, g); return { user: { id: g.id, identities: [{}] }, session: g.ok ? sessao(g) : null }; }
    if (op.nome === "link") { g.ok = true; return { session: sessao(g) }; }
    if (!g || g.senha !== op.password) return { error: { message: "Invalid login credentials" } };
    return g.ok ? { session: sessao(g) } : { error: { message: "Email not confirmed" } };
  };
  /** A função que cada aparelho chama (o `window.__grp`). `s.falha[nome] = "codigo"` faz a próxima chamada dar esse erro. */
  s.para = (aparelho) => async (txt) => {
    const op = JSON.parse(txt); if (s.semRede.has(aparelho)) return JSON.stringify(op.tipo === "auth" ? { error: REDE.error } : REDE);
    if (op.tipo === "auth") return JSON.stringify(entra(op));
    if (op.tipo === "tabela") { const { q } = op; if (q.nome === "preferencias") { if (q.op === "upsert") s.prefs.set(op.uid, q.rows.dados); const d = s.prefs.get(op.uid); return JSON.stringify({ data: d ? { dados: d } : null, error: null }); } return JSON.stringify({ data: q.unico ? null : [], error: null }); }
    s.chamadas.push([aparelho, op.nome]);
    try { if (s.falha[op.nome]) { const m = s.falha[op.nome]; delete s.falha[op.nome]; nega(m); } if (!op.uid) nega("sem_login"); if (!R[op.nome]) return JSON.stringify({ data: null, error: { code: "PGRST202", message: `Could not find the function public.${op.nome} in the schema cache` } }); return JSON.stringify({ data: R[op.nome](op.args || {}, op.uid) ?? null, error: null }); }
    catch (e) { return JSON.stringify({ data: null, error: { code: "P0001", message: e.message } }); }
  };
  return s;
}
