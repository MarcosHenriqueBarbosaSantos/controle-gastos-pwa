/* Área de gestão: só quem cuida do app vê tudo; quem indica vê só o próprio link. Quem decide é o banco (supabase/gestao.sql); aqui só estão as telas.
   Plano, ideias e arquivos vêm do banco, nunca do código, porque o código é público. */
export const LINK_ANDROID = "https://github.com/MarcosHenriqueBarbosaSantos/controle-gastos-pwa/releases/download/android-teste/MeusGastos.apk";
export const linkDeIndicar = (codigo) => `https://meugastos.com.br/site/?p=${encodeURIComponent(codigo)}`;
const ETAPAS = [["planejado", "Planejado", "info"], ["fazendo", "Fazendo", "warn"], ["feito", "Feito", "good"]];
const TIPOS = [["meta", "Meta"], ["plano", "Plano"], ["ideia", "Ideia"], ["ajuste", "Ajuste"], ["arquivo", "Arquivo"]];
const MEDIDAS = [["contas", "Contas criadas"], ["testando", "Pessoas testando"], ["assinantes", "Assinantes"], ["aparelhos", "Aparelhos na semana"]];
const SITUACAO = [["nova", "Recebido"], ["analisando", "Em análise"], ["feita", "Feito"], ["nao_vai", "Não vai entrar"]];

/** O caminho de quem chega pelo link, em ordem, com a porcentagem de quem passou de um passo para o outro. */
export function funil(n = {}) {
  const v = (k) => Math.max(0, Number(n[k]) || 0), pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : null);
  return [{ nome: "Abriram o link", n: v("visitas"), pct: null }, { nome: "Criaram a conta", n: v("contas"), pct: pct(v("contas"), v("visitas")) },
    { nome: "Tocaram em assinar", n: v("toques"), pct: null }, { nome: "Assinaram", n: v("assinaram"), pct: pct(v("assinaram"), v("contas")) }];
}
/** Uma frase só, com o próximo passo. Com pouca gente, não tira conclusão. */
export function conselhoDoFunil(n = {}) {
  const v = Number(n.visitas) || 0, c = Number(n.contas) || 0, a = Number(n.assinaram) || 0;
  if (!v && !c) return "Ninguém abriu o link ainda. Mande para 2 amigos que iam gostar.";
  if (v < 20 && c < 5) return "Ainda é pouca gente para tirar conclusão. Continue mandando.";
  if (v >= 20 && c / v < 0.1) return "Muita gente abre e não cria a conta. Conte, junto do link, o que o app resolveu para você.";
  if (c >= 5 && a / c < 0.1) return "Criam a conta e não assinam. Pergunte o que faltou antes de o teste acabar.";
  return "Está indo bem. Continue do mesmo jeito.";
}
/** Meta contra o número real do app. */
export function andamento(nota, resumo = {}) {
  const alvo = Number(nota?.alvo) || 0, real = Number(resumo?.[nota?.medida]) || 0;
  return alvo ? { real, alvo, falta: Math.max(0, alvo - real), pct: Math.min(100, Math.round((real / alvo) * 100)) } : null;
}
export function erroDaGestao(e) {
  const m = `${e?.message || ""} ${e?.code || ""}`;
  if (/sem_permissao/.test(m)) return "Esta conta não tem acesso a esta área.";
  if (/PGRST20\d|42883|schema cache|does not exist/i.test(m)) return "Falta preparar o banco: rode o arquivo gestao.sql no Supabase.";
  if (/fetch|network|internet|prazo/i.test(m)) return "Sem internet agora. Tente de novo.";
  if (/check|violates|invalid/i.test(m)) return "Confira os campos: o código tem de 4 a 24 letras ou números, e o link começa com https.";
  return "Não deu certo agora. Tente de novo.";
}

export function criaGestao({ $, esc, openDlg, toast, armDelete, store, versao, novidades, ddmm }) {
  let aba = "agora", quem = null, dados = {}, filtro = "";
  const chama = (fn, args) => store().gestao(fn, args);
  const op = (l, v) => l.map(([k, n]) => `<option value="${k}"${k === v ? " selected" : ""}>${n}</option>`).join("");
  const dia = (d) => (d ? ddmm(String(d).slice(0, 10)) : "");
  const num = (r, v) => `<p><small>${r}</small><b>${esc(v ?? 0)}</b></p>`;
  const htmlFunil = (n) => `<ol class="ge-funil">${funil(n).map((x) => `<li><span>${x.nome}</span><b>${x.n}</b>${x.pct === null ? "" : `<small>${x.pct}%</small>`}</li>`).join("")}</ol>`;
  const abas = () => [["agora", "Agora"], ["plano", "Plano e ideias"], ["numeros", "Números"], ["pedidos", "Pedidos"], ["links", "Indicações"], ...(quem?.papel === "dono" ? [["equipe", "Equipe"]] : [])];
  async function manda(texto) { try { if (navigator.share) await navigator.share({ text: texto }); else { await navigator.clipboard.writeText(texto); toast("Copiado."); } } catch { /* a pessoa desistiu */ } }

  /** Pinta o quadro. Cada aba busca só o que mostra. */
  async function mostra(k = aba) {
    aba = k;
    openDlg(`<h3>Gestão</h3><div class="rcx ge-abas"><div class="rc-chips" role="group" aria-label="Mostrar">${abas().map(([i, n]) => `<button type="button" class="rc-chip" data-ge="${i}" aria-pressed="${i === aba}">${n}</button>`).join("")}</div></div>
      <div id="geCorpo" class="ge-corpo"><p class="hint" role="status">Buscando…</p></div><div class="actions"><button class="btn" type="button" data-close>Fechar</button></div>`);
    $("dlgBody").querySelectorAll("[data-ge]").forEach((b) => (b.onclick = () => mostra(b.dataset.ge)));
    const alvo = $("geCorpo");
    try { const html = await TELAS[k].busca(); if ($("geCorpo") !== alvo) return; alvo.innerHTML = html; TELAS[k].liga?.(alvo); }
    catch (e) { if ($("geCorpo") === alvo) { alvo.innerHTML = `<p class="hint" role="alert">${erroDaGestao(e)}</p><button class="btn" type="button" id="geDeNovo">Tentar de novo</button>`; $("geDeNovo").onclick = () => mostra(k); } }
  }
  const cartaoNota = (n) => {
    const et = ETAPAS.find((x) => x[0] === n.etapa) || ETAPAS[0], a = n.tipo === "meta" ? andamento(n, dados.resumo) : null;
    return `<li><span class="sug-topo"><span class="tag">${TIPOS.find((x) => x[0] === n.tipo)?.[1] || ""}</span><span class="pill ${et[2]}">${et[1]}</span><small>${n.ate ? `até ${dia(n.ate)}` : dia(n.dia)}</small></span><b>${esc(n.titulo)}</b>
      ${a ? `<div class="ge-meta"><b>${a.real} de ${a.alvo}</b><progress max="100" value="${a.pct}" aria-label="${a.pct}% da meta"></progress></div>` : ""}
      ${n.texto ? `<p class="ge-texto">${esc(n.texto)}</p>` : ""}${n.resultado ? `<p class="sug-resp"><b>Como se saiu:</b> ${esc(n.resultado)}</p>` : ""}
      <span class="ge-botoes">${n.link ? `<a class="btn" href="${esc(n.link)}" target="_blank" rel="noopener">Abrir</a>` : ""}<button class="btn" type="button" data-nota="${esc(n.id)}">Mudar</button></span></li>`;
  };
  const buscaNotas = async () => { [dados.notas, dados.resumo] = await Promise.all([chama("gestao_notas_lista"), chama("gestao_resumo")]); dados.notas ||= []; };
  const ligaNotas = (h) => h.querySelectorAll("[data-nota]").forEach((b) => (b.onclick = () => editaNota(dados.notas.find((n) => n.id === b.dataset.nota))));

  const TELAS = {
    agora: {
      async busca() {
        await buscaNotas(); const r = dados.resumo, ult = novidades[0], aberta = dados.notas.filter((n) => n.etapa === "fazendo"), ideia = dados.notas.filter((n) => n.tipo === "ideia").sort((a, b) => String(b.dia).localeCompare(String(a.dia)))[0];
        return `<div class="ge-versao"><small>Versão no ar neste aparelho</small><b>${esc(versao)}</b><span class="ge-botoes"><a class="btn primary" href="${LINK_ANDROID}" target="_blank" rel="noopener">Baixar no Android</a><button class="btn" type="button" id="geMandaApp">Mandar o link</button></span></div>
          <div class="ge-nums">${num("Assinantes", r.assinantes)}${num("Testando", r.testando)}${num("Pedidos novos", r.pedidos)}</div>
          <h4 class="ferr-h">Último ajuste</h4><ul class="casal-pontos">${(ult?.itens || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
          ${ideia ? `<h4 class="ferr-h">Última ideia</h4><ul class="sug-lista">${cartaoNota(ideia)}</ul>` : ""}
          <h4 class="ferr-h">Em andamento</h4>${aberta.length ? `<ul class="sug-lista">${aberta.map(cartaoNota).join("")}</ul>` : `<p class="hint">Nada em andamento. Escolha um item do plano para começar.</p>`}`;
      },
      liga(h) { ligaNotas(h); $("geMandaApp").onclick = () => manda(`Meus Gastos no Android: ${LINK_ANDROID}\nNo iPhone ou computador: https://meugastos.com.br/`); },
    },
    plano: {
      async busca() {
        await buscaNotas(); const l = dados.notas.filter((n) => !filtro || n.tipo === filtro), ordem = { fazendo: 0, planejado: 1, feito: 2 };
        return `<button class="btn primary" type="button" id="geNova">Anotar</button><label class="ge-filtro">Mostrar<select class="in" id="geFiltro"><option value="">Tudo</option>${op(TIPOS, filtro)}</select></label>
          ${l.length ? `<ul class="sug-lista">${[...l].sort((a, b) => ordem[a.etapa] - ordem[b.etapa]).map(cartaoNota).join("")}</ul>` : `<p class="hint">Nada aqui ainda. Anote a primeira meta, ideia ou arquivo.</p>`}`;
      },
      liga(h) { ligaNotas(h); $("geNova").onclick = () => editaNota(null); $("geFiltro").onchange = (e) => { filtro = e.target.value; mostra("plano"); }; },
    },
    numeros: {
      async busca() {
        const r = (dados.resumo = await chama("gestao_resumo"));
        return `<div class="ge-nums">${num("Assinantes", r.assinantes)}${num("Testando agora", r.testando)}${num("Teste acaba até amanhã", r.acabando)}${num("Contas criadas", r.contas)}${num("Novas em 7 dias", r.novas)}${num("Aparelhos em 7 dias", r.aparelhos)}${num("Cancelaram", r.cancelaram)}${num("Reembolsos", r.reembolsos)}</div>
          <h4 class="ferr-h">Erros da semana</h4>${r.erros?.length ? `<ul class="sug-lista">${r.erros.map((e) => `<li><span class="sug-topo"><span class="pill bad">${e.vezes} ${e.vezes === 1 ? "vez" : "vezes"}</span><small>versão ${esc(e.versao || "?")}</small></span><p>${esc(e.mensagem)}</p></li>`).join("")}</ul>` : `<p class="hint">Nenhum erro nos últimos 7 dias.</p>`}`;
      },
    },
    pedidos: {
      async busca() {
        dados.pedidos = (await chama("gestao_pedidos")) || [];
        return dados.pedidos.length ? `<ul class="sug-lista">${dados.pedidos.map((p) => `<li><span class="sug-topo"><span class="pill ${p.status === "nova" ? "warn" : p.status === "feita" ? "good" : "info"}">${SITUACAO.find((x) => x[0] === p.status)?.[1] || ""}</span>${p.parceiro ? `<span class="tag">Veio por ${esc(p.parceiro)}</span>` : ""}<small>${dia(p.dia)}</small></span><p>${esc(p.texto)}</p>${p.resposta ? `<p class="sug-resp"><b>Resposta:</b> ${esc(p.resposta)}</p>` : ""}<span class="ge-botoes"><button class="btn" type="button" data-ped="${esc(p.id)}">Responder</button></span></li>`).join("")}</ul>` : `<p class="hint">Nenhum pedido ainda.</p>`;
      },
      liga(h) { h.querySelectorAll("[data-ped]").forEach((b) => (b.onclick = () => responde(dados.pedidos.find((p) => p.id === b.dataset.ped)))); },
    },
    links: {
      async busca() {
        dados.links = (await chama("gestao_parceiros")) || [];
        return `<button class="btn primary" type="button" id="geNovoLink">Incluir quem indica</button>${dados.links.length ? `<ul class="sug-lista">${dados.links.map((p) => `<li><span class="sug-topo"><b>${esc(p.nome)}</b><span class="tag">${p.tipo === "influenciador" ? "Influenciador" : "Afiliado"}</span>${p.ativo ? "" : `<span class="pill warn">Desligado</span>`}</span>${htmlFunil(p.numeros)}<span class="ge-botoes"><button class="btn" type="button" data-manda="${esc(p.codigo)}">Mandar o link</button><button class="btn" type="button" data-lk="${esc(p.codigo)}">Mudar</button></span></li>`).join("")}</ul>` : `<p class="hint">Inclua a pessoa com o código que a Hotmart deu a ela.</p>`}`;
      },
      liga(h) {
        $("geNovoLink").onclick = () => editaLink(null);
        h.querySelectorAll("[data-lk]").forEach((b) => (b.onclick = () => editaLink(dados.links.find((p) => p.codigo === b.dataset.lk))));
        h.querySelectorAll("[data-manda]").forEach((b) => (b.onclick = () => manda(linkDeIndicar(b.dataset.manda))));
      },
    },
    equipe: {
      async busca() {
        const l = (await chama("gestao_equipe")) || [];
        return `<ul class="sug-lista">${l.map((g) => `<li><span class="sug-topo"><b>${esc(g.email)}</b><span class="tag">${g.papel === "dono" ? "Dono" : "Gestor"}</span></span>${g.papel === "dono" ? "" : `<span class="ge-botoes"><button class="btn danger" type="button" data-sai="${esc(g.email)}">Tirar da equipe</button></span>`}</li>`).join("")}</ul>
          <form id="geEq" class="dlg-form"><label class="f wide">E-mail da conta de quem vai gerenciar<input class="in" type="email" id="geEqE" required autocomplete="off"></label><p class="hint wide">A pessoa verá números, pedidos e plano. Só você muda a equipe.</p><p class="auth-msg err wide" id="geMsg" role="alert"></p><div class="actions wide"><button class="btn primary" type="submit">Incluir na equipe</button></div></form>`;
      },
      liga(h) {
        const muda = async (e, entra) => { try { await chama("gestao_equipe_mudar", { e, entra }); toast(entra ? "Incluído na equipe." : "Saiu da equipe."); mostra("equipe"); } catch (er) { $("geMsg").textContent = erroDaGestao(er); } };
        $("geEq").onsubmit = (ev) => { ev.preventDefault(); muda($("geEqE").value.trim(), true); };
        h.querySelectorAll("[data-sai]").forEach((b) => armDelete(b, () => muda(b.dataset.sai, false)));
      },
    },
  };
  /** Formulário curto, com volta para a aba de onde veio. */
  function form(titulo, campos, salva, apaga) {
    openDlg(`<h3>${titulo}</h3><form id="geF" class="dlg-form" autocomplete="off">${campos}<p class="auth-msg err wide" id="geMsg" role="alert"></p><div class="actions wide"><button class="btn primary" type="submit" id="geOk">Salvar</button><button class="btn" type="button" id="geVolta">Voltar</button>${apaga ? `<button class="btn danger" type="button" id="geApaga">Apagar</button>` : ""}</div></form>`);
    $("geVolta").onclick = () => mostra();
    const tenta = async (f, ok) => { $("geOk").disabled = true; try { await f(); toast(ok); mostra(); } catch (e) { if ($("geMsg")) { $("geMsg").textContent = erroDaGestao(e); $("geOk").disabled = false; } } };
    $("geF").onsubmit = (e) => { e.preventDefault(); tenta(salva, "Salvo."); };
    if (apaga) armDelete($("geApaga"), () => tenta(apaga, "Apagado."));
  }
  function editaNota(n) {
    const x = n || { tipo: filtro || "ideia", etapa: "planejado" };
    form(n ? "Mudar anotação" : "Anotar", `<label class="f">O que é<select class="in" id="gnT">${op(TIPOS, x.tipo)}</select></label><label class="f">Etapa<select class="in" id="gnE">${op(ETAPAS, x.etapa)}</select></label>
      <label class="f wide">Título<input class="in" id="gnTi" required minlength="2" maxlength="120" value="${esc(x.titulo || "")}"></label>
      <div class="f wide ge-dupla" id="gnMeta"><label class="f">O que contar<select class="in" id="gnM">${op(MEDIDAS, x.medida || "assinantes")}</select></label><label class="f">Meta<input class="in" id="gnA" type="number" inputmode="numeric" min="1" max="1000000" value="${esc(x.alvo || "")}"></label></div>
      <label class="f wide">Como vai ser<textarea class="in" id="gnTx" rows="5" maxlength="8000">${esc(x.texto || "")}</textarea></label>
      <label class="f wide">Como se saiu<textarea class="in" id="gnR" rows="3" maxlength="4000" placeholder="Preencha depois de testar">${esc(x.resultado || "")}</textarea></label>
      <label class="f">Até quando<input class="in" id="gnD" type="date" value="${esc(x.ate || "")}"></label><label class="f">Link (se tiver)<input class="in" id="gnL" type="url" maxlength="500" value="${esc(x.link || "")}"></label>`,
    () => { const meta = $("gnT").value === "meta"; return chama("gestao_nota_salvar", { i: n?.id || null, n: { tipo: $("gnT").value, etapa: $("gnE").value, titulo: $("gnTi").value.trim(), texto: $("gnTx").value.trim(), resultado: $("gnR").value.trim(), ate: $("gnD").value, link: $("gnL").value.trim(), medida: meta ? $("gnM").value : "", alvo: meta ? $("gnA").value : "" } }); },
    n && (() => chama("gestao_nota_apagar", { i: n.id })));
    const troca = () => { const m = $("gnT").value === "meta"; $("gnMeta").hidden = !m; $("gnA").required = m; }; $("gnT").onchange = troca; troca();
  }
  function responde(p) {
    form("Responder pedido", `<p class="hint wide">${esc(p.texto)}</p><label class="f wide">Situação<select class="in" id="grS">${op(SITUACAO, p.status)}</select></label><label class="f wide">Sua resposta<textarea class="in" id="grR" rows="4" maxlength="2000">${esc(p.resposta || "")}</textarea></label>
      ${p.parceiro ? `<label class="f wide ge-marca"><input type="checkbox" id="grP"${p.para_parceiro ? " checked" : ""}> Mostrar este comentário para ${esc(p.parceiro)}, sem o nome da pessoa</label>` : ""}`,
    () => chama("gestao_responder", { i: p.id, st: $("grS").value, r: $("grR").value, mostra: Boolean($("grP")?.checked) }));
  }
  function editaLink(p) {
    const x = p || { tipo: "afiliado", ativo: true };
    form(p ? "Mudar indicação" : "Quem indica", `<label class="f wide">Nome<input class="in" id="glN" required minlength="2" maxlength="60" value="${esc(x.nome || "")}"></label><label class="f wide">Código da Hotmart<input class="in" id="glC" required pattern="[A-Za-z0-9]{4,24}" maxlength="24" value="${esc(x.codigo || "")}"${p ? " readonly" : ""}></label>
      <label class="f wide">E-mail da conta no app<input class="in" id="glE" type="email" value="${esc(x.email || "")}"></label><p class="hint wide">Com o e-mail, a pessoa vê os números do link dela em Mais, Minhas indicações.</p>
      <label class="f wide">Tipo<select class="in" id="glT">${op([["afiliado", "Afiliado"], ["influenciador", "Influenciador"]], x.tipo)}</select></label><label class="f wide ge-marca"><input type="checkbox" id="glA"${x.ativo ? " checked" : ""}> Link ligado</label>`,
    () => chama("gestao_parceiro_salvar", { cod: $("glC").value.trim(), n: $("glN").value.trim(), e: $("glE").value.trim(), t: $("glT").value, ligado: $("glA").checked }));
  }
  /** O painel de quem indica: só o próprio link. */
  async function indicacoes() {
    openDlg(`<h3>Minhas indicações</h3><div id="geCorpo" class="ge-corpo"><p class="hint" role="status">Buscando…</p></div><div class="actions"><button class="btn" type="button" data-close>Fechar</button></div>`);
    const alvo = $("geCorpo");
    try {
      const d = await chama("parceiro_painel"); if ($("geCorpo") !== alvo) return; const n = d.numeros || {}, link = linkDeIndicar(d.codigo);
      alvo.innerHTML = `<div class="ge-versao"><small>Assinaram pelo seu link</small><b>${n.assinaram || 0}</b><button class="btn primary" type="button" id="geManda">Mandar o meu link</button></div>
        ${htmlFunil(n)}<p class="ge-dica">${conselhoDoFunil(n)}</p><div class="ge-nums">${num("Abriram em 7 dias", d.semana)}${num("Testando agora", n.testando)}${num("Reembolsos", n.reembolsos)}</div>
        <h4 class="ferr-h">O que falaram</h4>${d.comentarios?.length ? `<ul class="sug-lista">${d.comentarios.map((c) => `<li><span class="sug-topo"><span class="tag">${c.tipo === "correcao" ? "Correção" : c.tipo === "melhoria" ? "Melhoria" : "Outro"}</span><small>${dia(c.dia)}</small></span><p>${esc(c.texto)}</p>${c.resposta ? `<p class="sug-resp"><b>Resposta:</b> ${esc(c.resposta)}</p>` : ""}</li>`).join("")}</ul>` : `<p class="hint">Nenhum comentário liberado ainda.</p>`}
        <p class="hint">O valor da comissão e a data do pagamento ficam na Hotmart.</p>`;
      $("geManda").onclick = () => manda(link);
    } catch (e) { if ($("geCorpo") === alvo) alvo.innerHTML = `<p class="hint" role="alert">${erroDaGestao(e)}</p>`; }
  }
  return {
    /** Pergunta ao banco o que esta conta pode ver. Sem o banco pronto, ninguém vê nada. */
    async confere() { try { quem = await chama("painel_meu"); } catch { quem = null; } return quem; },
    quem: () => quem, limpa() { quem = null; dados = {}; aba = "agora"; filtro = ""; },
    abre: () => mostra("agora"), indicacoes,
  };
}
