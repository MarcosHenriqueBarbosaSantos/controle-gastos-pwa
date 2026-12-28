// Camada de dados. O app conversa só com esta interface e não sabe
// se os dados estão no Supabase ou guardados no próprio aparelho (demo).
//
// Interface comum:
//   loadAll()                      → { lancamentos, fixos, pagos, faturas, cartoes }
//   addLancamentos(rows)           → linhas inseridas (ignora import_key repetido)
//   updateLancamento(id, patch) / deleteLancamento(id)
//   guardaComprovante(lancId, arquivo) → caminho · linkComprovante(caminho) → endereço · apagaComprovante(caminho)
//   loadPrefs() / savePrefs(dados)   → categorias e ajustes do usuário
//   addFixo(row) / updateFixo(id, patch) / deleteFixo(id)
//   setPago(fixoId, mes, pago)
//   addFatura(row) / updateFatura(id, patch) / deleteFatura(id)
//   addCartao(row) / updateCartao(id, patch) / deleteCartao(id)
//   salvaPush(row) / removePush(endpoint) / token()   → só na conta de verdade (avisos no celular)
//   comFila(conta, { chave })      → a mesma conta, funcionando sem internet (fila de lançamentos e cópia dos dados)
//   meuAcesso()                    → { cobranca, ativo, ate, status, origem }: se o app está sendo cobrado e se esta conta tem acesso
//   excluirConta()                 → só na conta de verdade: apaga a conta e tudo o que está nela (supabase/conta.sql)
//   jornadaLer() / jornadaEnviar(ev) → jornada compartilhada entre celular e tablet (supabase/jornada-nuvem.sql, js/jornada-nuvem.js); só na conta de verdade
//   sugestoesEnviar(row) / sugestoesMinhas()  → pedidos de melhoria e correção (supabase/sugestoes.sql); na demonstração: erro "demo"
//   casalMeu() / casalConvidar(email) / casalResponder(aceita) / casalSair() / casalSalvar(dados)
//                                  → conta de casal (supabase/casal.sql); na demonstração, casalMeu() devolve { situacao: "demo" }
//   desafiosMeus() / desafioCriar(d) / desafioVer(codigo) / desafioEntrar(d) / desafioSair(id) / desafioRemover(id, mid) / placarEnviar(dias, linhas)
//   chatMsgs(id, depois) / chatEnviar(id, texto) / chatApagar(msgId) → conversa do desafio (supabase/desafio-chat.sql)
//                                  → desafios entre motoristas (supabase/desafios.sql); na demonstração, os amigos são de exemplo

const num = (r) => ({ ...r, valor: Number(r.valor) });

export function createSupabaseStore(client) {
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const prefsKey = async () => "cg-prefs-" + ((await client.auth.getSession()).data.session?.user.id || "anon");
  return {
    kind: "supabase",
    async loadAll() {
      const [l, f, p, c, k] = await Promise.all([
        client.from("lancamentos").select("*").order("data"),
        client.from("fixos").select("*").order("dia"),
        client.from("fixos_pagos").select("fixo_id, mes, pago_por").then((r) => (r.error ? client.from("fixos_pagos").select("fixo_id, mes") : r)),
        client.from("faturas").select("*").order("vencimento"),
        client.from("cartoes").select("*").order("created_at"),
      ]);
      // Se a tabela de cartões ainda não existe no banco, o app abre mesmo assim, sem cartões cadastrados.
      if (k.error) console.warn("Cartões indisponíveis:", k.error.message);
      return { lancamentos: ok(l).map(num), fixos: ok(f).map(num), pagos: ok(p), faturas: ok(c).map(num), cartoes: k.error ? [] : k.data, semCartoes: Boolean(k.error) };
    },
    async addLancamentos(rows) {
      const withKey = rows.filter((r) => r.import_key), plain = rows.filter((r) => !r.import_key);
      const out = [];
      if (plain.length) out.push(...ok(await client.from("lancamentos").insert(plain).select()));
      if (withKey.length) out.push(...ok(await client.from("lancamentos")
        .upsert(withKey, { onConflict: "user_id,import_key", ignoreDuplicates: true }).select()));
      return out.map(num);
    },
    async updateLancamento(id, patch) { ok(await client.from("lancamentos").update(patch).eq("id", id)); },
    async deleteLancamento(id) { ok(await client.from("lancamentos").delete().eq("id", id)); },
    // Comprovantes (supabase/comprovante.sql): a foto do recibo vai para um balde privado,
    // em uma pasta por pessoa. O lançamento guarda só o caminho do arquivo.
    async guardaComprovante(lancId, arquivo) {
      const uid = (await client.auth.getSession()).data.session?.user.id;
      if (!uid) throw new Error("sem-login");
      const caminho = `${uid}/${lancId}.jpg`;
      ok(await client.storage.from("comprovantes").upload(caminho, arquivo, { contentType: "image/jpeg", upsert: true }));
      return caminho;
    },
    /** Endereço para mostrar a foto. Vale uma hora: o balde é privado, não há endereço fixo. */
    async linkComprovante(caminho) {
      return ok(await client.storage.from("comprovantes").createSignedUrl(caminho, 3600)).signedUrl;
    },
    async apagaComprovante(caminho) { ok(await client.storage.from("comprovantes").remove([caminho])); },
    // Preferências: uma linha por usuário. Uma cópia fica neste aparelho, para o caso de
    // a tabela ainda não existir no banco ou de faltar conexão.
    // Cada gravação leva a hora em que foi feita (_em). Ao abrir, vale a mais nova entre a do servidor e a deste aparelho:
    // uma mudança que não chegou ao servidor (sinal caiu) não é mais desfeita pela cópia velha de lá — e é reenviada.
    async loadPrefs() {
      const chave = await prefsKey();
      let local = null, srv = null, leuServidor = false;
      try { local = JSON.parse(localStorage.getItem(chave)); } catch { /* sem cópia */ }
      try { const r = ok(await comPrazo(client.from("preferencias").select("dados").maybeSingle(), 8000)); srv = r?.dados || null; leuServidor = true; }
      catch { /* sem conexão: fica a cópia */ }
      if (local && (!srv || (Number(local._em) || 0) >= (Number(srv._em) || 1))) {
        if (leuServidor) client.from("preferencias").upsert({ dados: local, updated_at: new Date().toISOString() }, { onConflict: "user_id" }).then(() => {}, () => {});
        return local;
      }
      if (srv) { try { localStorage.setItem(chave, JSON.stringify(srv)); } catch { /* nada */ } }
      return srv;
    },
    async savePrefs(dados) {
      const comHora = { ...dados, _em: Date.now() };
      try { localStorage.setItem(await prefsKey(), JSON.stringify(comHora)); } catch { /* nada */ }
      const { error } = await client.from("preferencias").upsert({ dados: comHora, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (error && !/schema cache|does not exist|relation/i.test(String(error.message))) throw error;   // o app avisa; a cópia do aparelho já está guardada
      if (error) console.warn("Preferências salvas só neste aparelho:", error.message);
    },
    async addFixo(row) { return num(ok(await client.from("fixos").insert(row).select().single())); },
    async updateFixo(id, patch) { ok(await client.from("fixos").update(patch).eq("id", id)); },
    async deleteFixo(id) { ok(await client.from("fixos").delete().eq("id", id)); },
    async setPago(fixo_id, mes, pago) {
      if (pago) ok(await client.from("fixos_pagos").upsert({ fixo_id, mes }, { onConflict: "fixo_id,mes" }));
      else ok(await client.from("fixos_pagos").delete().eq("fixo_id", fixo_id).eq("mes", mes));
    },
    /** Conta de casal: quem pagou a conta fixa naquele mês (supabase/pago-por.sql). */
    async setPagoPor(fixo_id, mes, quem) { ok(await client.from("fixos_pagos").update({ pago_por: quem || null }).eq("fixo_id", fixo_id).eq("mes", mes)); },
    async addFatura(row) { return num(ok(await client.from("faturas").insert(row).select().single())); },
    async updateFatura(id, patch) { ok(await client.from("faturas").update(patch).eq("id", id)); },
    async deleteFatura(id) { ok(await client.from("faturas").delete().eq("id", id)); },
    async addCartao(row) { return ok(await client.from("cartoes").insert(row).select().single()); },
    async updateCartao(id, patch) { ok(await client.from("cartoes").update(patch).eq("id", id)); },
    async deleteCartao(id) { ok(await client.from("cartoes").delete().eq("id", id)); },
    // Notificações: guarda (ou apaga) a inscrição deste aparelho para o servidor de avisos.
    async salvaPush(row) { ok(await client.from("avisos_push").upsert(row, { onConflict: "user_id,endpoint" })); },
    async removePush(endpoint) { ok(await client.from("avisos_push").delete().eq("endpoint", endpoint)); },
    async token() { return (await client.auth.getSession()).data.session?.access_token || ""; },
    // Acesso de quem comprou: a resposta vem do banco (supabase/acesso.sql).
    async meuAcesso() { return ok(await client.rpc("meu_acesso")); },
    /** Área de gestão e painel de quem indica (supabase/gestao.sql). O banco decide quem pode. */
    async gestao(fn, args) { if (!/^(gestao|parceiro|painel)_[a-z_]+$/.test(fn)) throw new Error("sem_permissao"); return ok(await client.rpc(fn, args)); },
    // Conta de casal (supabase/casal.sql): duas pessoas, cada uma com o seu login, nas mesmas contas.
    // A última resposta fica guardada neste aparelho, para o app abrir sem internet sabendo com quem as contas são divididas.
    async casalMeu() {
      const chave = (await prefsKey()).replace("cg-prefs-", "cg-casal-");
      const { data, error } = await client.rpc("casal_meu");
      if (!error) { const c = data || { situacao: "nenhum" }; try { localStorage.setItem(chave, JSON.stringify(c)); } catch { /* nada */ } return c; }
      if (/PGRST202|42883/.test(String(error.code)) || /schema cache|does not exist/i.test(String(error.message))) return { situacao: "indisponivel" };   // o banco ainda não tem essa parte
      if (semRede(error)) { try { const c = JSON.parse(localStorage.getItem(chave)); if (c?.situacao) return c; } catch { /* sem cópia */ } }
      throw error;
    },
    // Jornada compartilhada entre os aparelhos (supabase/jornada-nuvem.sql): a lista de eventos e a hora do servidor; e gravar um evento.
    async jornadaLer() { return ok(await client.rpc("jornada_ler")); },
    async jornadaEnviar(ev) { return ok(await client.rpc("jornada_enviar", { ev })); },
    // Pedidos de melhoria e correção (supabase/sugestoes.sql). Cada pessoa vê só os próprios.
    async sugestoesEnviar(row) { ok(await client.from("sugestoes").insert(row)); },
    async sugestoesMinhas() { return ok(await client.from("sugestoes").select("id, tipo, texto, status, resposta, criado").order("criado", { ascending: false }).limit(30)); },
    async casalConvidar(email) { return ok(await client.rpc("casal_convidar", { e: email })); },
    async casalResponder(aceita) { return ok(await client.rpc("casal_responder", { aceita })); },
    async casalSair() { return ok(await client.rpc("casal_sair")); },
    async casalSalvar(dados) { ok(await client.rpc("casal_salvar", { d: dados })); },
    // Desafios entre motoristas (supabase/desafios.sql): só os totais do dia saem da conta da pessoa.
    async desafiosMeus() { return ok(await client.rpc("desafios_meus")) || []; },
    async desafioCriar({ nome, apelido, carro, categoria, dias = 7, regras = {} }) { return ok(await client.rpc("desafio_criar", { n: nome, a: apelido, c: carro, k: categoria, dias, r: regras })); },
    async desafioVer(codigo) { return ok(await client.rpc("desafio_ver", { cod: codigo })); },
    async desafioEntrar({ codigo, apelido, carro, categoria }) { return ok(await client.rpc("desafio_entrar", { cod: codigo, a: apelido, c: carro, k: categoria, aceito: true })); },
    async desafioSair(id) { ok(await client.rpc("desafio_sair", { d: id })); },
    async desafioRemover(id, mid) { ok(await client.rpc("desafio_remover", { d: id, m: mid })); },
    // Conversa do desafio (supabase/desafio-chat.sql): só quem está no desafio lê e escreve.
    async chatMsgs(id, depois = 0) { return ok(await client.rpc("desafio_msgs", { d: id, depois })) || []; },
    async chatEnviar(id, texto) { return ok(await client.rpc("desafio_msg_enviar", { d: id, t: texto })); },
    async chatApagar(msgId) { ok(await client.rpc("desafio_msg_apagar", { m: msgId })); },   // só o criador do desafio (supabase/desafios-grande.sql)
    // Comunidade: salas de conversa com texto e áudio curto (supabase/salas.sql).
    async salasLista() { return ok(await client.rpc("salas_lista")) || []; },
    async salaEntrar(id, apelido) { return ok(await client.rpc("sala_entrar", { s: id, a: apelido })); },
    async salaCriar(nome, apelido) { return ok(await client.rpc("sala_criar", { n: nome, a: apelido })); },
    async salaEntrarCodigo(codigo, apelido) { return ok(await client.rpc("sala_entrar_codigo", { cod: codigo, a: apelido })); },
    async salaSair(id) { ok(await client.rpc("sala_sair", { s: id })); },
    async salaMsgs(id, depois = 0) { return ok(await client.rpc("sala_msgs", { s: id, depois })) || []; },
    async salaMsgEnviar(id, texto) { return ok(await client.rpc("sala_msg_enviar", { s: id, t: texto })); },
    async salaAudioEnviar(id, audio, dur) { return ok(await client.rpc("sala_audio_enviar", { s: id, a: audio, dur })); },
    async salaAudio(msgId) { return ok(await client.rpc("sala_audio", { m: msgId })); },
    async salaMsgApagar(msgId) { ok(await client.rpc("sala_msg_apagar", { m: msgId })); },
    // Momentos do grupo: fotos de 24 horas (supabase/momentos.sql).
    async momentosLista(id) { return ok(await client.rpc("momentos_lista", { s: id })) || []; },
    async momentoFoto(m) { return ok(await client.rpc("momento_foto", { m })); },
    async momentoPostar(id, foto, legenda) { return ok(await client.rpc("momento_postar", { s: id, f: foto, l: legenda })); },
    async momentoReagir(m, r) { ok(await client.rpc("momento_reagir", { m, r })); },
    async momentoApagar(m) { ok(await client.rpc("momento_apagar", { m })); },
    async momentoDenunciar(m, motivo) { ok(await client.rpc("momento_denunciar", { m, motivo })); },
    async momentoBloquear(m) { ok(await client.rpc("momento_bloquear", { m })); },
    async bloqueiosLista() { return ok(await client.rpc("bloqueios_lista")) || []; },
    async bloqueioTirar(b) { ok(await client.rpc("bloqueio_tirar", { b })); },
    async rankingGeral(criterio, categoria = "", periodo = "semana") { return ok(await client.rpc("ranking_geral", { crit: criterio, cat: categoria, periodo })); },
    async rankingEntrar({ apelido, carro, categoria }) { ok(await client.rpc("ranking_entrar", { a: apelido, c: carro, k: categoria })); },
    async rankingSair() { ok(await client.rpc("ranking_sair")); },
    async placarEnviar(dias, linhas) { return ok(await client.rpc("placar_enviar", { dias, linhas })); },
    // Apaga a conta de quem está logado e, com ela, todos os registros. O banco só aceita logo depois de um login (supabase/conta.sql).
    async excluirConta() {
      const chave = await prefsKey();
      // Os comprovantes saem antes: o Supabase não exclui uma conta que ainda é dona de arquivos, e as fotos são da pessoa.
      const uid = (await client.auth.getSession()).data.session?.user.id;
      for (let volta = 0; uid && volta < 100; volta++) {
        const { data: arqs, error } = await client.storage.from("comprovantes").list(uid, { limit: 100 });
        if (error || !arqs?.length) break;   // sem balde (comprovante.sql não foi rodado) ou pasta vazia
        ok(await client.storage.from("comprovantes").remove(arqs.map((f) => `${uid}/${f.name}`)));
      }
      ok(await client.rpc("excluir_minha_conta"));
      try { localStorage.removeItem(chave); localStorage.removeItem("cg-email"); } catch { /* nada */ }
    },
  };
}

/* ===================== sem internet: fila de lançamentos e cópia dos dados ===================== */

/** O erro é de falta de conexão (e não uma recusa do banco)? */
/** Espera a resposta por até `ms`; depois disso, conta como sem conexão (sinal fraco: a requisição fica pendurada). */
export function comPrazo(p, ms) {
  if (!(ms > 0)) return p;
  let t; const prazo = new Promise((_, nao) => { t = setTimeout(() => nao(new Error("NetworkError: sem resposta do servidor")), ms); });
  return Promise.race([p, prazo]).finally(() => clearTimeout(t));
}
export const semRede = (e) => (typeof navigator !== "undefined" && navigator.onLine === false) || /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet|err_network/i.test(String(e?.message || e));

/**
 * Envolve a conta de verdade para o app funcionar sem internet:
 *  - guarda neste aparelho uma cópia dos dados da última vez que carregou, para o app abrir sem conexão;
 *  - lançamento feito sem conexão entra em uma fila neste aparelho e aparece como "aguardando internet";
 *  - enviaFila() manda a fila quando a conexão volta. Cada lançamento já nasce com o id final,
 *    então mandar duas vezes o mesmo (resposta que se perdeu no caminho) não duplica nada.
 * Alterar ou excluir o que já está no servidor continua precisando de conexão.
 * @param {object} base  a conta de verdade (createSupabaseStore)
 * @param {{chave:string, guarda?:Storage, uuid?:()=>string, agora?:()=>string}} op  `chave` separa os dados de cada pessoa neste aparelho
 */
export function comFila(base, { chave, guarda = localStorage, uuid = () => crypto.randomUUID(), agora = () => new Date().toISOString(), espera = 6000, aoAbrir = 5000, aoAbrirSemCopia = 20000 }) {
  const K_FILA = chave + "-fila", K_COPIA = chave + "-copia";
  const le = (k, padrao) => { try { return JSON.parse(guarda.getItem(k)) ?? padrao; } catch { return padrao; } };
  const escreve = (k, v) => { try { guarda.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  let fila = le(K_FILA, []);
  if (!Array.isArray(fila)) fila = [];
  const pend = (r) => ({ ...r, pendente: true });
  const limpo = ({ pendente, ...r }) => r;
  const comFilaDentro = (d) => { const ja = new Set(d.lancamentos.map((x) => x.id)); return { ...d, lancamentos: [...d.lancamentos, ...fila.filter((x) => !ja.has(x.id)).map(pend)] }; };
  const store = {
    ...base,
    chave,   // separa os dados de cada pessoa neste aparelho (a jornada compartilhada guarda a cópia dela aqui)
    semRede: false,
    /** Quantos lançamentos estão esperando a conexão. */
    naFila: () => fila.length,
    /** Guarda a cópia dos dados para abrir sem internet. Os lançamentos da fila não entram: eles já estão guardados à parte. */
    guardaCopia(d) { if (d?.lancamentos) escreve(K_COPIA, { ...d, lancamentos: d.lancamentos.filter((x) => !x.pendente) }); },
    /** Apaga a cópia deste aparelho (ao sair da conta). A fila fica: ela é enviada na próxima vez que a pessoa entrar. */
    esqueceCopia() { try { guarda.removeItem(K_COPIA); } catch { /* nada */ } },
    /**
     * Abre com os dados do servidor, mas nunca fica esperando por ele: com cópia neste aparelho, passados `aoAbrir` ms
     * (sinal fraco, requisição pendurada) abre com a cópia. Se a resposta chegar depois, só atualiza a cópia para a próxima abertura.
     * Sem cópia (primeira vez neste aparelho) espera mais, `aoAbrirSemCopia` ms, e então avisa em vez de ficar carregando para sempre.
     */
    async loadAll() {
      const guardada = le(K_COPIA, null), temCopia = Boolean(guardada?.lancamentos);
      const pedido = base.loadAll();
      pedido.then((d) => { if (d?.lancamentos) store.guardaCopia(d); }, () => {});
      try { const d = await comPrazo(pedido, temCopia ? aoAbrir : aoAbrirSemCopia); store.semRede = false; store.guardaCopia(d); return comFilaDentro(d); }
      catch (e) {
        const copia = semRede(e) ? guardada : null;
        if (!copia?.lancamentos) throw e;
        store.semRede = true;
        return { ...comFilaDentro(copia), daCopia: true };
      }
    },
    /** Os ajustes: do servidor, ou a cópia deste aparelho se o servidor não responder a tempo (nunca abre com ajustes em branco por causa do sinal). */
    async loadPrefs() {
      try { return await comPrazo(base.loadPrefs(), aoAbrir + 500); }
      catch { try { return JSON.parse(guarda.getItem("cg-prefs-" + chave.replace(/^cg-/, ""))) ?? null; } catch { return null; } }
    },
    /** Acesso de quem comprou: sem resposta a tempo, o erro de rede deixa o app abrir normalmente (como já era sem internet). */
    async meuAcesso() { return comPrazo(base.meuAcesso(), aoAbrir + 500); },
    /** Conta de casal: do servidor, ou a última resposta guardada neste aparelho. */
    async casalMeu() {
      try { return await comPrazo(base.casalMeu(), aoAbrir); }
      catch (e) { try { const c = JSON.parse(guarda.getItem("cg-casal-" + chave.replace(/^cg-/, ""))); if (c?.situacao) return c; } catch { /* sem cópia */ } throw e; }
    },
    async addLancamentos(rows) {
      // Compra importada do extrato precisa da conexão (para não repetir o que já entrou) e não tem prazo.
      // O lançamento comum já sai daqui com o id definitivo: se a resposta demorar mais que `espera`, ele vai para a fila,
      // e se o envio que demorou acabar chegando, o reenvio da fila dá "já existe" e conta como entregue. Nunca duplica.
      const importado = rows.some((r) => r.import_key);
      const prontos = importado ? rows.map(limpo) : rows.map((r) => ({ ...limpo(r), id: r.id || uuid() }));
      try { const out = await (importado ? base.addLancamentos(prontos) : comPrazo(base.addLancamentos(prontos), espera)); store.semRede = false; return out; }
      catch (e) {
        if (!semRede(e) || importado) throw e;
        const novos = prontos.map((r) => ({ ...r, created_at: r.created_at || agora() }));
        if (!escreve(K_FILA, [...fila, ...novos])) throw e;   // aparelho sem espaço: melhor avisar do que fingir que guardou
        fila.push(...novos); store.semRede = true;
        return novos.map(pend);
      }
    },
    async updateLancamento(id, patch) {
      const i = fila.findIndex((x) => x.id === id);
      if (i < 0) return base.updateLancamento(id, patch);
      fila[i] = { ...fila[i], ...limpo(patch) }; escreve(K_FILA, fila);
    },
    async deleteLancamento(id) {
      const i = fila.findIndex((x) => x.id === id);
      if (i < 0) return base.deleteLancamento(id);
      fila.splice(i, 1); escreve(K_FILA, fila);
    },
    /**
     * Manda para o servidor o que está na fila, um por vez, na ordem em que foi lançado.
     * @returns {Promise<{enviados:object[], faltam:number, erro:string}>} `erro` vem preenchido quando o servidor recusou (não é falta de conexão)
     */
    async enviaFila() {
      const enviados = []; let erro = "";
      for (const { id } of [...fila]) {
        // Lê a versão de agora: a pessoa pode ter apagado ou mudado o lançamento enquanto a fila andava.
        const r = fila.find((x) => x.id === id); if (!r) continue;
        let foi = false;
        try {
          const [novo] = await base.addLancamentos([r]);
          enviados.push(novo || r); foi = true;
        } catch (e) {
          // "Já existe": a tentativa anterior chegou ao servidor e só a resposta se perdeu. Está entregue.
          if (String(e?.code) === "23505" || /duplicate key/i.test(String(e?.message))) { enviados.push(r); foi = true; }
          else { if (!semRede(e)) erro = String(e?.message || e); break; }
        }
        // Mexeram nele durante o envio: o que vale é o que a pessoa fez por último.
        const depois = fila.find((x) => x.id === id);
        fila = fila.filter((x) => x.id !== id); escreve(K_FILA, fila);
        if (!foi) continue;
        try {
          if (!depois) { await base.deleteLancamento(id); enviados.pop(); }
          else if (depois !== r) { const { id: _i, created_at: _c, ...mudou } = limpo(depois); await base.updateLancamento(id, mudou); enviados[enviados.length - 1] = { ...enviados[enviados.length - 1], ...mudou }; }
        } catch { /* sem conexão de novo: o servidor fica com a versão enviada, que é a que a pessoa vê depois de recarregar */ }
      }
      if (enviados.length) store.semRede = false;
      return { enviados, faltam: fila.length, erro };
    },
  };
  if (!base.loadPrefs) delete store.loadPrefs;   // quem não tem ajustes/casal na conta (testes, demonstração) não ganha o atalho
  if (!base.casalMeu) delete store.casalMeu;
  if (!base.meuAcesso) delete store.meuAcesso;
  return store;
}

/** Guarda tudo no localStorage deste aparelho. Usado no modo demonstração. */
export function createLocalStore(key, seedFn) {
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
  let db;
  try { db = JSON.parse(localStorage.getItem(key)); } catch { db = null; }
  if (!db) db = seedFn ? seedFn(uuid) : { lancamentos: [], fixos: [], pagos: [], faturas: [], cartoes: [] };
  db.cartoes ||= [];
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(db)); } catch { /* armazenamento indisponível: segue em memória */ } };
  persist();
  return {
    kind: "local",
    async meuAcesso() { return { cobranca: false, ativo: true, ate: null, status: null, origem: null }; },   // a demonstração é sempre livre
    async sugestoesEnviar() { throw Object.assign(new Error("demo"), { demo: true }); },
    async sugestoesMinhas() { return []; },
    async casalMeu() { return { situacao: "demo" }; },   // na demonstração não há outra pessoa para convidar
    // Desafios na demonstração: amigos de exemplo, para ver como fica sem precisar de outra pessoa.
    async desafiosMeus() { return structuredClone(db.desafios || []); },
    async desafioCriar({ nome, apelido, carro, categoria, dias = 7, regras = { gastos: true, carro: false, vence: "km" } }) {
      const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
      const amigo = (a, c, k, dias) => ({ apelido: a, carro: c, categoria: regras.categorias?.length && !regras.categorias.includes(k) ? regras.categorias[0] : k, eu: false, dias: dias.map(([n, ganho, horas, km, viagens, gastos = Math.round(ganho * 0.22)]) => ({ dia: iso(n), ganho, gastos, custoCarro: Math.round(km * 0.55), km, ms: horas * 3600000, viagens, lucro: ganho * 0.6 })) });
      const d = { id: "demo-" + Date.now(), nome, codigo: "DEMO2026", dono: true, regras, inicio: iso(dias === 1 ? 0 : -3), fim: iso(dias === 1 ? 0 : dias - 4), membros: [
        { apelido, carro, categoria, eu: true, dias: [] },
        amigo("Falcão", "Onix", "UberX", [[-3, 412, 12, 238, 19], [-2, 388, 11, 221, 17], [-1, 436, 13, 251, 21]]),
        amigo("Rota 7", "HB20", "UberX", [[-3, 298, 7, 124, 13], [-2, 322, 7.5, 131, 14], [-1, 287, 6.5, 118, 12]]),
        amigo("Noturno", "Kwid", "99Pop", [[-3, 241, 7, 142, 11, 0], [-1, 276, 8, 151, 13, 0]]),
      ] };
      db.desafios = [d, ...(db.desafios || [])]; persist();
      return { id: d.id, codigo: d.codigo };
    },
    async desafioVer(codigo) {
      if (!codigo) throw new Error("codigo_invalido");
      return { nome: "Desafio dos amigos", codigo: codigo.toUpperCase(), regras: { gastos: true, carro: true, vence: "geral" }, pessoas: 3 };
    },
    async desafioEntrar(d) { return this.desafioCriar({ ...d, nome: "Desafio dos amigos", regras: { gastos: true, carro: true, vence: "geral" } }); },
    async desafioSair(id) { db.desafios = (db.desafios || []).filter((d) => d.id !== id); persist(); },
    async desafioRemover(id, mid) { const d = (db.desafios || []).find((x) => x.id === id); if (d) d.membros = d.membros.filter((m) => m.apelido !== mid); persist(); },
    // Conversa na demonstração: os amigos de exemplo já disseram algumas coisas; o que a pessoa manda fica só neste aparelho.
    async chatMsgs(id, depois = 0) {
      db.chats = db.chats || {};
      if (!db.chats[id]) { const t = Date.now(); db.chats[id] = [["Falcão", "Bom dia, galera! Hoje eu passo vocês 😎", 95], ["Rota 7", "Centro tá tocando bastante agora de manhã.", 62], ["Noturno", "Aeroporto parado, não vale a pena ir pra lá.", 20]].map(([apelido, texto, min], i) => ({ id: i + 1, apelido, texto, criado: new Date(t - min * 60000).toISOString(), eu: false, pode_apagar: false })); persist(); }
      return structuredClone(db.chats[id].filter((m) => m.id > depois));
    },
    async chatEnviar(id, texto) {
      db.chats = db.chats || {}; const l = db.chats[id] || (db.chats[id] = []), d = (db.desafios || []).find((x) => x.id === id);
      const m = { id: (l.at(-1)?.id || 0) + 1, apelido: d?.membros.find((x) => x.eu)?.apelido || "Você", texto: String(texto).trim().slice(0, 280), criado: new Date().toISOString(), eu: true, pode_apagar: true };
      l.push(m); persist(); return structuredClone(m);
    },
    async chatApagar(msgId) { for (const l of Object.values(db.chats || {})) { const i = l.findIndex((m) => m.id === msgId); if (i >= 0) l.splice(i, 1); } persist(); },
    // Comunidade na demonstração: salas de exemplo com algumas mensagens; o que a pessoa manda fica só neste aparelho (áudios, só nesta abertura).
    ...(() => {
      const NOMES = [["Papo geral", "cidade"], ["Uber SP", "cidade"], ["99 SP", "cidade"], ["inDrive SP", "cidade"], ["Moto SP", "cidade"], ["Bike elétrica SP", "cidade"], ["Terminal Tietê", "local"], ["Terminal Barra Funda", "local"], ["Terminal Pinheiros", "local"], ["Congonhas", "local"], ["Guarulhos", "local"], ["Cajamar (polo 24h)", "local"]];
      const audios = new Map();
      const semente = () => {
        if (db.salas) return db.salas;
        const t = Date.now();
        db.salas = NOMES.map(([nome, tipo], i) => ({ id: `s${i + 1}`, nome, tipo, ordem: i + 1, codigo: "", dono: false, entrei: false, pessoas: 3 + i, msgs: [] }));
        const fala = (nome, apelido, texto, min) => { const s = db.salas.find((x) => x.nome === nome); s.msgs.push({ id: total(), apelido, tipo: "texto", texto, duracao: null, criado: new Date(t - min * 60000).toISOString(), eu: false, pode_apagar: false }); };
        fala("Terminal Tietê", "Falcão", "Dinâmico no Tietê agora, chegou ônibus de BH.", 12); fala("Terminal Tietê", "Rota 7", "Espaço Uber no G2, a fila tá andando.", 7);
        fala("Congonhas", "Noturno", "Fila virtual com 40 carros, vale esperar só no pico da manhã.", 30); fala("Uber SP", "Paulista", "Bom dia, galera! Centro tá tocando bastante.", 55);
        persist(); return db.salas;
      };
      const acha = (id) => semente().find((s) => s.id === id);
      const eu = () => db.salaApelido || "Você";
      const total = () => (db.salaSeq = (db.salaSeq || 100) + 1);
      return {
        async salasLista() { return structuredClone(semente().map(({ msgs, ...s }) => ({ ...s, ultima: msgs.at(-1)?.criado || null }))); },
        async salaEntrar(id, apelido) { const s = acha(id); if (!s) throw new Error("sala_nao_existe"); s.entrei = true; db.salaApelido = apelido; persist(); return { id: s.id, nome: s.nome, tipo: s.tipo }; },
        async salaCriar(nome, apelido) {
          const l = semente(); if (l.filter((s) => s.tipo === "privada").length >= 5) throw new Error("salas_demais");
          const s = { id: `p${Date.now()}`, nome, tipo: "privada", ordem: 100, codigo: Math.random().toString(36).slice(2, 8).toUpperCase(), dono: true, entrei: true, pessoas: 1, msgs: [] };
          if (nome.startsWith("💪")) { s.pessoas = 3; [["Bia", "🏋️ Treinei: Corpo todo · 42 min · Agachamento livre 3x12; Leg press 3x12; Costas no chão, braços em Y 2x12 · 2º treino da semana", 50], ["Léo", "🥗 Comi bem hoje · 1º dia da semana", 40], ["Bia", "🍽️ Receita: Cuscuz com ovo", 30], ["Léo", "Bora fechar a semana!", 20]].forEach(([ap, texto, min]) => s.msgs.push({ id: total(), apelido: ap, tipo: "texto", texto, duracao: null, criado: new Date(Date.now() - min * 60000).toISOString(), eu: false, pode_apagar: true })); }   // na demonstração o grupo já nasce com gente de exemplo
          l.push(s); db.salaApelido = apelido; persist(); return { id: s.id, nome: s.nome, tipo: s.tipo, codigo: s.codigo };
        },
        async salaEntrarCodigo(codigo, apelido) {
          const c = String(codigo || "").toUpperCase(), s = semente().find((x) => x.tipo === "privada" && x.codigo === c);
          if (s) { s.entrei = true; db.salaApelido = apelido; persist(); return { id: s.id, nome: s.nome, tipo: s.tipo, codigo: s.codigo }; }
          if (c === "DEMO01") { const n = { id: `p${Date.now()}`, nome: "Galera da demonstração", tipo: "privada", ordem: 100, codigo: "DEMO01", dono: false, entrei: true, pessoas: 3, msgs: [{ id: total(), apelido: "Falcão", tipo: "texto", texto: "Bem-vindo à sala! Aqui só entra quem tem o código.", duracao: null, criado: new Date().toISOString(), eu: false, pode_apagar: false }] }; semente().push(n); db.salaApelido = apelido; persist(); return { id: n.id, nome: n.nome, tipo: n.tipo, codigo: n.codigo }; }
          throw new Error("codigo_invalido");
        },
        async salaSair(id) { const l = semente(), i = l.findIndex((s) => s.id === id); if (i < 0) return; if (l[i].tipo === "privada") l.splice(i, 1); else l[i].entrei = false; persist(); },
        async salaMsgs(id, depois = 0) { const s = acha(id); if (!s) throw new Error("sala_nao_existe"); return structuredClone(s.msgs.filter((m) => m.id > depois)); },
        async salaMsgEnviar(id, texto) {
          const s = acha(id); if (!s) throw new Error("sala_nao_existe");
          const m = { id: total(), apelido: eu(), tipo: "texto", texto: String(texto).trim().slice(0, 280), duracao: null, criado: new Date().toISOString(), eu: true, pode_apagar: true };
          s.msgs.push(m); persist(); return structuredClone(m);
        },
        async salaAudioEnviar(id, audio, dur) {
          const s = acha(id); if (!s) throw new Error("sala_nao_existe");
          const m = { id: total(), apelido: eu(), tipo: "audio", texto: "", duracao: dur, criado: new Date().toISOString(), eu: true, pode_apagar: true };
          audios.set(`${id}:${m.id}`, audio); s.msgs.push(m); persist(); return structuredClone(m);
        },
        async salaAudio(msgId) { for (const [k, v] of audios) if (k.endsWith(`:${msgId}`)) return v; throw new Error("audio_sumiu"); },
        // Momentos na demonstração: só na memória, com dois exemplos desenhados na hora.
        ...(() => {
          const l = [], bl = [], quem = { Bia: 1, "Léo": 2 };
          const desenho = (e) => { const c = document.createElement("canvas"), v = getComputedStyle(document.documentElement); c.width = 720; c.height = 900; const g = c.getContext("2d"); g.fillStyle = "white"; g.fillRect(0, 0, 720, 900); g.fillStyle = v.getPropertyValue("--series-soft") || "white"; g.fillRect(0, 0, 720, 900); g.fillStyle = "black"; g.font = "340px sans-serif"; g.textAlign = "center"; g.fillText(e, 360, 560); return c.toDataURL("image/jpeg", 0.8); };
          const da = (id) => { if (!l.some((m) => m.sala === id)) [["Bia", "🏋️", "Perna feita", 95], ["Bia", "🥗", "Almoço da semana", 40], ["Léo", "🍳", "Cuscuz com ovo", 20]].forEach(([ap, e, legenda, min]) => l.push({ sala: id, id: total(), quem: quem[ap], apelido: ap, legenda, e, criado: new Date(Date.now() - min * 60000).toISOString(), eu: false, pode_apagar: Boolean(acha(id)?.dono), forca: 1, palmas: 0, minha: null })); return l.filter((m) => m.sala === id && !m.fora && !bl.some((b) => b.apelido === m.apelido)); };
          const um = (id) => { const m = l.find((x) => x.id === id && !x.fora); if (!m) throw new Error("momento_sumiu"); return m; };
          return {
            async momentosLista(id) { return structuredClone(da(id)); }, async momentoFoto(id) { const m = um(id); return (m.foto ||= desenho(m.e)); },
            async momentoPostar(id, foto, legenda) { da(id); if (l.filter((m) => m.eu).length >= 6) throw new Error("momentos_demais"); const m = { sala: id, id: total(), quem: 9, apelido: eu(), legenda, foto, criado: new Date().toISOString(), eu: true, pode_apagar: true, forca: 0, palmas: 0, minha: null }; l.push(m); return { id: m.id, criado: m.criado }; },
            async momentoReagir(id, r) { const m = um(id); if (m.minha) m[m.minha]--; if (r) m[r]++; m.minha = r || null; }, async momentoApagar(id) { const i = l.findIndex((m) => m.id === id); if (i >= 0) l.splice(i, 1); }, async momentoDenunciar(id) { um(id).fora = true; },
            async momentoBloquear(id) { const m = um(id); if (!bl.some((b) => b.apelido === m.apelido)) bl.push({ id: total(), apelido: m.apelido }); }, async bloqueiosLista() { return structuredClone(bl); }, async bloqueioTirar(b) { const i = bl.findIndex((x) => x.id === b); if (i >= 0) bl.splice(i, 1); },
          };
        })(),
        async salaMsgApagar(msgId) { for (const s of semente()) { const i = s.msgs.findIndex((m) => m.id === msgId); if (i >= 0) { s.msgs.splice(i, 1); break; } } persist(); },
      };
    })(),
    // Ranking na demonstração: nomes de exemplo.
    async rankingGeral(criterio, categoria = "", periodo = "semana") {
      const escala = { dia: 0.16, semana: 1, mes: 4.1 }[periodo] ?? 1;
      const gente = [["Falcão", "Onix", "UberX", 36.4, 2.05, 2310], ["Rota 7", "HB20", "UberX", 41.2, 2.34, 1980], ["Noturno", "Corolla", "Black", 58.7, 3.12, 3120], ["Paulista", "Civic", "Black", 54.1, 2.98, 2840], ["Madruga", "Cronos", "Comfort", 46.3, 2.51, 2460], ["Centro", "Argo", "Comfort", 43.9, 2.38, 2205], ["Sul", "Kwid", "99Pop", 33.8, 1.92, 1740]];
      const col = { hora: 3, km: 4, total: 5 }[criterio] ?? 3, lista = gente.filter((g) => !categoria || g[2] === categoria).map((g) => ({ apelido: g[0], carro: g[1], categoria: g[2], valor: criterio === "total" ? Math.round(g[col] * escala) : g[col], eu: false }));
      if (db.ranking && (!categoria || db.ranking.categoria === categoria)) lista.push({ apelido: db.ranking.apelido, carro: db.ranking.carro, categoria: db.ranking.categoria, valor: { hora: 39.5, km: 2.21, total: Math.round(2110 * escala) }[criterio] ?? 39.5, eu: true });
      lista.sort((a, b) => b.valor - a.valor);
      return { participo: Boolean(db.ranking), total: lista.length, lista: lista.map((x, i) => ({ ...x, pos: i + 1 })) };
    },
    async rankingEntrar(d) { db.ranking = d; persist(); },
    async rankingSair() { delete db.ranking; persist(); },
    async placarEnviar(dias, linhas) {
      for (const d of db.desafios || []) {
        const eu = d.membros.find((m) => m.eu);
        eu.dias = [...eu.dias.filter((x) => !dias.includes(x.dia)), ...linhas.filter((l) => l.dia >= d.inicio && l.dia <= d.fim)];
      }
      persist(); return true;
    },
    async loadAll() { const { prefs, comprovantes, ...dados } = db; return structuredClone(dados); },
    async addLancamentos(rows) {
      const keys = new Set(db.lancamentos.map((r) => r.import_key).filter(Boolean));
      const out = rows.filter((r) => !r.import_key || !keys.has(r.import_key))
        .map((r) => ({ ...r, id: uuid(), created_at: new Date().toISOString() }));
      db.lancamentos.push(...out); persist(); return structuredClone(out);
    },
    async updateLancamento(id, patch) { Object.assign(db.lancamentos.find((r) => r.id === id) || {}, patch); persist(); },
    async deleteLancamento(id) {
      db.lancamentos = db.lancamentos.filter((r) => r.id !== id);
      if (db.comprovantes) delete db.comprovantes[id];
      persist();
    },
    // Comprovantes na demonstração: ficam só neste aparelho, dentro do próprio armazenamento do navegador.
    // Cabe pouco, então o app guarda apenas os últimos — é uma demonstração, não a conta de verdade.
    async guardaComprovante(lancId, arquivo) {
      const dataUrl = await new Promise((pronto, nao) => {
        const fr = new FileReader(); fr.onload = () => pronto(fr.result); fr.onerror = () => nao(fr.error); fr.readAsDataURL(arquivo);
      });
      db.comprovantes ||= {};
      db.comprovantes[lancId] = dataUrl;
      const ids = Object.keys(db.comprovantes);
      if (ids.length > 5) {   // o mais antigo sai, e o lançamento dele deixa de mostrar o clipe
        delete db.comprovantes[ids[0]];
        const velho = db.lancamentos.find((r) => r.id === ids[0]); if (velho) delete velho.comprovante;
      }
      persist();
      return "demo:" + lancId;
    },
    async linkComprovante(caminho) { return db.comprovantes?.[String(caminho).replace(/^demo:/, "")] || ""; },
    async apagaComprovante(caminho) {
      if (db.comprovantes) { delete db.comprovantes[String(caminho).replace(/^demo:/, "")]; persist(); }
    },
    async loadPrefs() { return db.prefs ? structuredClone(db.prefs) : null; },
    async savePrefs(dados) { db.prefs = structuredClone(dados); persist(); },
    async addFixo(row) { const r = { ...row, id: uuid() }; db.fixos.push(r); persist(); return { ...r }; },
    async updateFixo(id, patch) { Object.assign(db.fixos.find((r) => r.id === id) || {}, patch); persist(); },
    async deleteFixo(id) { db.fixos = db.fixos.filter((r) => r.id !== id); db.pagos = db.pagos.filter((p) => p.fixo_id !== id); persist(); },
    async setPago(fixo_id, mes, pago) {
      db.pagos = db.pagos.filter((p) => !(p.fixo_id === fixo_id && p.mes === mes));
      if (pago) db.pagos.push({ fixo_id, mes });
      persist();
    },
    async setPagoPor(fixo_id, mes, quem) { const p = db.pagos.find((x) => x.fixo_id === fixo_id && x.mes === mes); if (p) p.pago_por = quem || null; persist(); },
    async addFatura(row) { const r = { ...row, id: uuid() }; db.faturas.push(r); persist(); return { ...r }; },
    async updateFatura(id, patch) { Object.assign(db.faturas.find((r) => r.id === id) || {}, patch); persist(); },
    async deleteFatura(id) { db.faturas = db.faturas.filter((r) => r.id !== id); persist(); },
    async addCartao(row) { const r = { ativo: true, ...row, id: uuid(), created_at: new Date().toISOString() }; db.cartoes.push(r); persist(); return { ...r }; },
    async updateCartao(id, patch) { Object.assign(db.cartoes.find((r) => r.id === id) || {}, patch); persist(); },
    // Como no banco: as compras ficam sem cartão e os registros de fatura daquele cartão somem.
    async deleteCartao(id) {
      db.cartoes = db.cartoes.filter((r) => r.id !== id); db.faturas = db.faturas.filter((r) => r.cartao_id !== id);
      [...db.lancamentos, ...db.fixos].forEach((r) => { if (r.cartao_id === id) r.cartao_id = null; });
      persist();
    },
    reset() { try { localStorage.removeItem(key); } catch { /* nada */ } },
  };
}

/** Dados de exemplo para a demonstração, relativos ao mês atual. */
export function demoSeed(hojeISO) {
  return (uuid) => {
    const [y, m, d] = hojeISO.split("-").map(Number);
    const mes = (k) => { const dt = new Date(y, m - 1 + k, 1); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`; };
    const cur = mes(0), prev = mes(-1), prev2 = mes(-2);
    // Cartão de exemplo: fecha no dia 1 e vence no dia 8. As faturas são montadas pelas compras.
    const roxo = { id: uuid(), nome: "Cartão roxo", fechamento: 1, vencimento: 8, ativo: true, created_at: `${prev2}-01T12:00:00Z` };
    const L = [], add = (mm, dia, descricao, tipo, categoria, forma, valor, parcelas = 1) =>
      L.push({ id: uuid(), data: `${mm}-${String(dia).padStart(2, "0")}`, descricao, tipo, categoria, forma, valor, import_key: null,
        cartao_id: forma === "Cartão de crédito" ? roxo.id : null, parcelas });
    // dois meses atrás (completo), para o histórico, o desempenho e o resumo do ano terem o que mostrar
    add(prev2, 5, "Mercado do mês", "Despesa", "Mercado", "Débito", 655.1);
    add(prev2, 9, "Uber", "Despesa", "Transporte", "Pix", 52.4);
    add(prev2, 14, "Jantar fora", "Despesa", "Alimentação", "Cartão de crédito", 118);
    add(prev2, 21, "Farmácia", "Despesa", "Saúde", "Pix", 39.9);
    add(prev2, 25, "Cinema", "Despesa", "Lazer", "Cartão de crédito", 64);
    add(prev2, 28, "Reserva do mês", "Reserva", "Reserva de emergência", "", 300);
    add(prev2, 28, "Viagem de fim de ano", "Reserva", "Viagem", "", 200);
    // mês anterior (completo)
    add(prev, 20, "Freela de planilha", "Receita", "Renda extra", "", 450);
    add(prev, 3, "Mercado do mês", "Despesa", "Mercado", "Débito", 612.4);
    add(prev, 8, "Uber", "Despesa", "Transporte", "Pix", 38.9);
    add(prev, 12, "Almoço fora", "Despesa", "Alimentação", "Cartão de crédito", 54);
    add(prev, 17, "Cinema", "Despesa", "Lazer", "Cartão de crédito", 72);
    add(prev, 19, "Tênis", "Despesa", "Roupas", "Cartão de crédito", 359.7, 3);   // parcelado em 3 vezes
    add(prev, 22, "Farmácia", "Despesa", "Saúde", "Pix", 47.3);
    add(prev, 26, "Feira", "Despesa", "Mercado", "Dinheiro", 86);
    add(prev, 28, "Reserva do mês", "Reserva", "Reserva de emergência", "", 300);
    add(prev, 28, "Tesouro Direto", "Reserva", "Investimentos", "", 200);
    add(prev, 28, "Viagem de fim de ano", "Reserva", "Viagem", "", 250);
    // mês atual (só até hoje)
    const cand = [[1, "Padaria", "Despesa", "Alimentação", "Pix", 18.5],
      [2, "Mercado do mês", "Despesa", "Mercado", "Débito", 578.2], [3, "Farmácia", "Despesa", "Saúde", "Pix", 42.9], [6, "Reserva do mês", "Reserva", "Reserva de emergência", "", 150], [6, "Viagem de fim de ano", "Reserva", "Viagem", "", 100], [7, "Gasolina", "Despesa", "Transporte", "Cartão de crédito", 150],
      [9, "Delivery", "Despesa", "Alimentação", "Cartão de crédito", 62.9], [13, "Presente de aniversário", "Despesa", "Outros", "Pix", 95],
      [16, "Show", "Despesa", "Lazer", "Cartão de crédito", 140], [19, "Uber", "Despesa", "Transporte", "Pix", 27.6],
      [21, "Mercado", "Despesa", "Mercado", "Débito", 134.8], [24, "Cabeleireiro", "Despesa", "Beleza", "Pix", 60]];
    cand.filter((c) => c[0] <= d).forEach((c) => add(cur, ...c));
    // Duas assinaturas de exemplo (4 meses seguidos, a do streaming com reajuste) para a tela Assinaturas ter o que mostrar.
    [[mes(-3), 39.9], [prev2, 39.9], [prev, 44.9], [cur, 44.9]].forEach(([mm, streaming]) => {
      if (mm !== cur || d >= 11) add(mm, 11, "Streaming de séries", "Despesa", "Lazer", "Cartão de crédito", streaming);
      if (mm !== cur || d >= 6) add(mm, 6, "Música online", "Despesa", "Lazer", "Cartão de crédito", 21.9);
    });
    const F = [["Aluguel", "Moradia", 10, 1100, "Boleto"], ["Internet", "Contas da casa", 15, 99.9, "Débito"],
      ["Faculdade", "Educação", 20, 349, "Boleto"], ["Celular", "Contas da casa", 12, 55, "Cartão de crédito"]]
      .map(([descricao, categoria, dia, valor, forma]) => ({ id: uuid(), tipo: "Despesa", descricao, categoria, dia, valor, forma, desde: `${prev2}-01`, ate: null,
        cartao_id: forma === "Cartão de crédito" ? roxo.id : null }));
    // Exemplo de gasto semanal: terapia toda quinta-feira, desde o mês anterior.
    F.push({ id: uuid(), tipo: "Despesa", repete: "semanal", dia_semana: 4, descricao: "Terapia", categoria: "Saúde", dia: 1, valor: 90, forma: "Pix", desde: `${prev2}-01`, ate: null });
    const salario = { id: uuid(), tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3900, forma: "", desde: `${prev2}-01`, ate: null };
    const P = [];
    // A terapia das quintas que já passaram aparece paga (só a de hoje ou das últimas horas fica por pagar).
    F.filter((f) => f.repete === "semanal").forEach((f) => { for (let t = new Date(y, m - 3, 1); t < new Date(y, m - 1, d); t.setDate(t.getDate() + 1)) if (t.getDay() === Number(f.dia_semana)) P.push({ fixo_id: f.id, mes: `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}` }); });
    F.filter((f) => f.repete !== "semanal" && !f.cartao_id).forEach((f) => { P.push({ fixo_id: f.id, mes: `${prev2}-01` }); P.push({ fixo_id: f.id, mes: `${prev}-01` }); if (f.dia <= d) P.push({ fixo_id: f.id, mes: `${cur}-01` }); });
    // A fatura que vence neste mês (compras do mês passado) já aparece paga depois do dia 8.
    // As faturas dos meses que já passaram aparecem pagas: no exemplo nada fica "atrasado há 74 dias".
    const pagaEm = (mm, valor) => ({ id: uuid(), cartao_id: roxo.id, cartao: roxo.nome, vencimento: `${mm}-08`, valor, status: "Paga", valor_fixo: false });
    const C = [pagaEm(mes(-3), 0), pagaEm(prev2, 0), pagaEm(prev, 0), ...(d >= 8 ? [pagaEm(cur, 300.9)] : [])];
    return { lancamentos: L, fixos: [...F, salario], pagos: P, faturas: C, cartoes: [roxo],
      prefs: { limites: { Mercado: 700, Lazer: 150, Transporte: 100, "Alimentação": 60 }, metas: { Viagem: { valor: 2500, ate: mes(8) } } } };   // a caixinha Viagem já vem com meta e prazo, para a demonstração mostrar "guarde R$ X por mês"   // três estados de limite para a demonstração: cabe, falta pouco e passou
  };
}
