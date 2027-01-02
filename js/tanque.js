/* ---------- Tanque: quanto o carro fez por litro, de um tanque cheio ao outro (v406) ----------
   A conta certa: encheu, zerou o hodômetro parcial, rodou e encheu de novo. Os litros que entraram são os que os km gastaram.
   Quem põe só um pouco também é contado: esses litros se somam aos do próximo tanque cheio. */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const TIPOS_TANQUE = [["gas", "Gasolina"], ["alc", "Álcool"]];
export const MAX_TANQUES = 200;
/** Fora disso é número trocado (km no lugar de litro, vírgula perdida). Moto faz bem mais que carro. */
export const LIMITES_KML = { carro: [3, 30], moto: [10, 80] };

export function limpaTanques(l) {
  return (Array.isArray(l) ? l : []).filter((x) => x && Number(x.em) > 0 && Number(x.litros) > 0).map((x) => ({ id: String(x.id || x.em), em: Number(x.em), tipo: x.tipo === "alc" ? "alc" : "gas", litros: r2(x.litros), valor: r2(x.valor), cheio: x.cheio === true, km: Number(x.km) > 0 ? r2(x.km) : null, lid: x.lid || null, ...(x.fora ? { fora: true } : {}) }))
    .sort((a, b) => a.em - b.em).slice(-MAX_TANQUES);
}
/**
 * Os tanques fechados, do mais antigo ao mais novo, cada um com os litros de todos os abastecimentos desde o último cheio.
 * `misto`: entrou álcool e gasolina no meio; vale para o dia, mas não vira o número de um combustível só.
 */
export function tanquesFechados(lista) {
  const r = []; let litros = 0, valor = 0, tipos = new Set();
  for (const x of limpaTanques(lista)) {
    litros += x.litros; valor += x.valor; tipos.add(x.tipo);
    if (!x.cheio) continue;
    if (x.km > 0) r.push({ id: x.id, em: x.em, tipo: x.tipo, km: x.km, litros: r2(litros), valor: r2(valor), kml: Math.round((x.km / litros) * 10) / 10, porKm: valor > 0 ? r2(valor / x.km) : null, misto: tipos.size > 1 });
    litros = 0; valor = 0; tipos = new Set();
  }
  return r;
}
/** O costume do carro num combustível: todos os km pelos litros dos últimos 5 tanques (tanque grande pesa mais que o pequeno). */
export function costume(fechados, tipo, foraId = null) {
  const l = fechados.filter((x) => !x.misto && x.tipo === tipo && x.id !== foraId).slice(-5);
  const km = l.reduce((t, x) => t + x.km, 0), lt = l.reduce((t, x) => t + x.litros, 0);
  return lt > 0 ? { kml: Math.round((km / lt) * 10) / 10, n: l.length } : null;
}
/** Este tanque contra o costume (ou o número anotado no carro). Diferença de até 5% é normal. Em dinheiro: quanto custou ou poupou a diferença. */
export function comparaTanque(t, base) {
  if (!t || !(base > 0) || t.misto) return null;
  const pct = Math.round(((t.kml - base) / base) * 100), litro = t.valor > 0 ? t.valor / t.litros : 0;
  return { base, pct, tom: pct <= -6 ? "mais" : pct >= 6 ? "menos" : "igual", dinheiro: r2(Math.abs(t.km / base - t.litros) * litro) };
}
/** null quando está certo; senão, a pergunta para a pessoa conferir. */
export function estranho(kml, veiculo = "carro") {
  const [a, b] = LIMITES_KML[veiculo] || LIMITES_KML.carro;
  return kml < a || kml > b ? `Deu ${String(kml).replace(".", ",")} km por litro. Confira os km e os litros.` : null;
}
/** Os km das jornadas começadas depois do último tanque cheio (só ajuda: o que rodou fora da jornada não está aqui). */
export function kmDesdeOCheio(lista, turnos = []) {
  const u = limpaTanques(lista).filter((x) => x.cheio).at(-1); if (!u) return 0;
  return r2(turnos.filter((t) => t.fim && t.ini >= u.em).reduce((s, t) => s + (Number(t.km) || 0), 0));
}

/** A tela. `lanca(x)` grava a despesa e devolve o id (null se não gravou); `tira(id)` apaga. */
export function criaTanque({ $, esc, brl, nm, virg, prefs, salva, openDlg, toast, toastDesfazer, dados, lanca, tira, apaga, existe, desenha }) {
  const mot = () => prefs().motorista || (prefs().motorista = {});
  /** Tudo o que está guardado; `lista` deixa de fora o abastecimento que a pessoa apagou no Extrato (se ela desfizer, ele volta). */
  const guardados = () => limpaTanques(mot().tanques), lista = () => guardados().filter((x) => !x.fora || existe(x.lid));
  const grava = (l) => { mot().tanques = limpaTanques(l); salva(); };
  const veiculo = () => dados().perfil?.veiculo || "carro", nome = () => (veiculo() === "moto" ? "A moto" : "O carro");
  const doCarro = (tipo) => Number((prefs().veiculo || {})[tipo === "alc" ? "consumo" : "consumoGas"]) || 0;
  const base = (t) => costume(tanquesFechados(lista()), t.tipo, t.id)?.kml || doCarro(t.tipo);

  /** A jornada aberta também conta, se começou depois do último tanque cheio. */
  const kmAberta = () => { const a = dados().ativo, u = lista().filter((x) => x.cheio).at(-1); return a && u && a.ini >= u.em ? Number(a.kmAgora) || 0 : 0; };
  function abastece() {
    const ult = lista().at(-1), kmJ = r2(kmDesdeOCheio(lista(), dados().turnos) + kmAberta());
    let tipo = ult?.tipo || (doCarro("alc") && !doCarro("gas") ? "alc" : "gas"), cheio = true, confirmou = false;
    openDlg(`<h3>Abastecer</h3>
      <form id="tqForm" class="dlg-form" autocomplete="off">
        <div class="rc-chips wide" role="group" aria-label="Combustível">${TIPOS_TANQUE.map(([k, n]) => `<button type="button" class="rc-chip" data-tqt="${k}" aria-pressed="${k === tipo}">${n}</button>`).join("")}</div>
        <label class="f">Quanto pagou (R$)<input class="in money" id="tqValor" inputmode="decimal" placeholder="0,00"></label>
        <label class="f">Litros<input class="in" id="tqLitros" inputmode="decimal" maxlength="6" placeholder="ex.: 22,5"></label>
        <p class="hint wide" id="tqLitro" aria-live="polite"></p>
        <div class="rc-chips wide" role="group" aria-label="Encheu o tanque?"><button type="button" class="rc-chip" data-tqc="1" aria-pressed="true">Enchi o tanque</button><button type="button" class="rc-chip" data-tqc="0" aria-pressed="false">Pus só um pouco</button></div>
        <div class="wide" id="tqKmBox"><label class="f">Km desde o último tanque cheio<input class="in" id="tqKm" inputmode="decimal" maxlength="6" placeholder="ex.: 240"></label>
          ${kmJ > 0 ? `<button type="button" class="link link-toque" id="tqUsa">Usar os ${esc(virg(kmJ))} km das jornadas</button>` : ""}
          <p class="hint">Zere o hodômetro parcial toda vez que encher.</p></div>
        <p class="auth-msg err wide" id="tqMsg" role="alert"></p>
        <div class="actions wide"><button class="btn primary" type="submit">Salvar</button><button class="btn" type="button" data-close>Fechar</button></div></form>`);
    const box = $("dlgBody"), marca = (sel, b) => box.querySelectorAll(sel).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    box.querySelectorAll("[data-tqt]").forEach((b) => (b.onclick = () => { tipo = b.dataset.tqt; marca("[data-tqt]", b); }));
    box.querySelectorAll("[data-tqc]").forEach((b) => (b.onclick = () => { cheio = b.dataset.tqc === "1"; marca("[data-tqc]", b); $("tqKmBox").hidden = !cheio; }));
    if ($("tqUsa")) $("tqUsa").onclick = () => { $("tqKm").value = virg(kmJ); confirmou = false; };
    const litroAgora = () => { const v = nm($("tqValor").value), l = nm($("tqLitros").value); $("tqLitro").textContent = v > 0 && l > 0 ? `${brl(r2(v / l))} por litro` : ""; };
    ["tqValor", "tqLitros"].forEach((id) => $(id).addEventListener("input", litroAgora));
    ["tqValor", "tqKm", "tqLitros"].forEach((id) => $(id).addEventListener("input", () => { confirmou = false; $("tqMsg").textContent = ""; }));
    $("tqForm").onsubmit = async (e) => {
      e.preventDefault();
      const erro = (t, id) => { $("tqMsg").textContent = t; $(id)?.focus(); };
      const valor = r2(nm($("tqValor").value)), litros = r2(nm($("tqLitros").value)), km = cheio ? r2(nm($("tqKm").value)) : 0;
      if (!(valor > 0)) return erro("Digite quanto pagou.", "tqValor");
      const porL = litros > 0 ? valor / litros : 0, est = valor > 2000 ? `Foram mesmo ${brl(valor)}?` : porL && (porL < 2 || porL > 15) ? `Deu ${brl(r2(porL))} por litro. Confira o valor e os litros.` : "";
      if (est && !confirmou) { confirmou = true; return erro(`${est} Se estiver certo, toque em Salvar de novo.`, "tqValor"); }
      if (litros > 200 || litros < 0 || km > 3000 || km < 0) return erro("Confira os litros e os km.", litros > 200 ? "tqLitros" : "tqKm");
      if (km > 0 && !(litros > 0)) return erro("Digite os litros. Eles estão na bomba e na nota.", "tqLitros");
      const novo = { id: crypto.randomUUID(), em: Date.now(), tipo, litros, valor, cheio, km: km || null };
      const fechado = litros > 0 && km > 0 ? tanquesFechados([...lista(), novo]).at(-1) : null, av = fechado && estranho(fechado.kml, veiculo());
      if (av && !confirmou) { confirmou = true; return erro(`${av} Se estiver certo, toque em Salvar de novo.`, "tqKm"); }
      const bt = $("tqForm").querySelector("[type=submit]"); bt.disabled = true;
      const lid = await lanca({ valor, nome: TIPOS_TANQUE.find(([k]) => k === tipo)[1] });
      if (!lid) { bt.disabled = false; return; }
      if (litros > 0) grava([...guardados(), { ...novo, lid }]);
      desenha();
      const desfaz = async () => { if (!(await tira(lid))) return; grava(guardados().filter((x) => x.id !== novo.id)); $("dlg").close(); desenha(); };
      if (fechado) return resultado(novo.id, valor);   // o resultado diz o que foi lançado e tem o "Errei": um aviso por cima cobriria o número
      $("dlg").close(); toastDesfazer(`Lançado: ${brl(valor)} de combustível.`, desfaz);
    };
    setTimeout(() => $("tqValor")?.focus(), 200);
  }

  /** O resultado: um número grande, a comparação em uma frase e o que fazer. */
  function resultado(id, lancado = 0) {
    const fs = tanquesFechados(lista()), t = id ? fs.find((x) => x.id === id) : fs.at(-1);
    if (!t) return abastece();
    const c = comparaTanque(t, base(t)), lid = lista().find((x) => x.id === t.id)?.lid, tipoNome = TIPOS_TANQUE.find(([k]) => k === t.tipo)[1].toLowerCase(), campo = t.tipo === "alc" ? "consumo" : "consumoGas", litro = t.valor > 0 ? r2(t.valor / t.litros) : 0;
    const media = costume(fs, t.tipo), usa = !t.misto && media && Math.abs(media.kml - doCarro(t.tipo)) >= 0.1 ? media.kml : 0;
    const frase = t.misto ? "Você misturou álcool e gasolina, então não dá para comparar." : !c ? "No próximo tanque cheio eu digo se gastou mais ou menos." : c.tom === "igual" ? `Dentro do normal (${virg(c.base)} km por litro).` : `Gastou ${c.tom === "mais" ? "mais" : "menos"} que o normal (${virg(c.base)} km por litro)${c.dinheiro >= 1 ? `: ${c.tom === "mais" ? "custou" : "poupou"} ${brl(c.dinheiro)}` : ""}.`;
    const velhos = fs.filter((x) => x.id !== t.id).slice(-6).reverse();
    openDlg(`<h3>${nome()} fez</h3><p class="tq-n"><b>${virg(t.kml)}</b> km por litro</p>
      <p class="tq-f">${esc(frase)}</p>${lancado ? `<p class="hint">${brl(lancado)} de combustível já está no Extrato.</p>` : ""}
      <div class="tq-l"><p><small>Rodou</small><b>${virg(t.km)} km</b></p><p><small>Usou</small><b>${virg(t.litros)} L</b></p>${t.porKm ? `<p><small>Cada km</small><b>${brl(t.porKm)}</b></p>` : ""}</div>
      ${c?.tom === "mais" ? `<p class="tq-dica"><b>O que olhar:</b> calibre os pneus, tire peso do porta-malas e veja se rodou muito parado com o ar ligado. Se repetir, troque de posto ou veja o filtro de ar.</p>` : ""}
      ${usa ? `<button class="btn primary wide" type="button" id="tqUsaKml">Usar ${virg(usa)} km por litro nas contas</button><p class="hint">O lucro e a nota das corridas passam a usar o seu consumo de verdade${media.n > 1 ? `, a média de ${media.n} tanques` : ""}.</p>` : ""}
      ${velhos.length ? `<h4>Tanques de antes</h4><ul class="tq-hist">${velhos.map((x) => `<li><span>${new Date(x.em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}${x.misto ? " · misturado" : x.tipo === "alc" ? " · álcool" : " · gasolina"}</span><b>${virg(x.kml)} km/L</b></li>`).join("")}</ul>` : ""}
      <div class="actions"><button class="btn" type="button" id="tqNovo">Abastecer de novo</button><button class="btn" type="button" data-close>Fechar</button></div>${lid ? `<button class="link link-toque" type="button" id="tqApaga">Errei: apagar este abastecimento</button>` : ""}`);
    $("tqNovo").onclick = abastece; if ($("tqApaga")) $("tqApaga").onclick = () => { $("dlg").close(); apaga(lid); };
    if ($("tqUsaKml")) $("tqUsaKml").onclick = () => {
      const antes = prefs().veiculo; prefs().veiculo = { ...(antes || {}), usa: t.tipo, [campo]: usa, ...(litro > 0 ? { [t.tipo === "alc" ? "precoLitro" : "precoGas"]: litro } : {}) }; salva(); $("dlg").close(); desenha();
      toastDesfazer(`As contas agora usam ${virg(usa)} km por litro de ${tipoNome}${litro > 0 ? ` a ${brl(litro)}` : ""}.`, () => { prefs().veiculo = antes; salva(); desenha(); });
    };
  }
  /** Apagou a despesa (aqui ou no Extrato): o abastecimento dela para de contar. */
  const semLancamento = (id) => { const l = guardados(); if (l.some((x) => x.lid === id && !x.fora)) grava(l.map((x) => (x.lid === id ? { ...x, fora: true } : x))); };
  /** Desfez o apagar: a despesa voltou com outro número, e o abastecimento volta junto. */
  const religa = (de, para) => { const l = guardados(); if (l.some((x) => x.lid === de)) grava(l.map(({ fora, ...x }) => (x.lid === de ? { ...x, lid: para } : fora ? { ...x, fora } : x))); };
  /** Corrigiu o valor no Extrato: o preço do litro acompanha. */
  const mudouValor = (id, valor) => { const l = guardados(); if (l.some((x) => x.lid === id && x.valor !== valor)) grava(l.map((x) => (x.lid === id ? { ...x, valor } : x))); };
  return { media: () => { const u = tanquesFechados(lista()).at(-1); return u ? costume(tanquesFechados(lista()), u.tipo)?.kml || 0 : 0; }, abastece, resultado, religa, mudouValor, abrir: () => (tanquesFechados(lista()).length ? resultado() : abastece()), ultimo: () => tanquesFechados(lista()).at(-1) || null, semLancamento };
}
