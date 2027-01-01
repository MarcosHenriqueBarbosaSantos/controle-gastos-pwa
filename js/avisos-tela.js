/* Ajustes → Avisos: tudo o que o app sabe avisar, separado pelas áreas. Só o desenho (texto); js/app.js liga os botões.
   Um aviso só aparece quando o servidor já sabe mandar (`sabe` = o que ele respondeu). */
const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"], NOMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const TREINO_PADRAO = { h: 18, d: [1, 2, 3, 4, 5] };
/** O aviso de treino guardado: { on, h, d }. Só a hora e os dias da semana; nada do corpo nem do treino. */
export function treinoValido(t) {
  const h = Number(t?.h), d = Array.isArray(t?.d) ? [...new Set(t.d.map(Number))].filter((x) => Number.isInteger(x) && x >= 0 && x <= 6).sort() : TREINO_PADRAO.d;
  return { on: t?.on === true && d.length > 0, h: Number.isInteger(h) && h >= 7 && h <= 21 ? h : TREINO_PADRAO.h, d: d.length ? d : TREINO_PADRAO.d };
}
export const trocaDia = (t, dia) => { const v = treinoValido(t), d = v.d.includes(dia) ? v.d.filter((x) => x !== dia) : [...v.d, dia].sort(); return { ...v, d: d.length ? d : v.d }; };   // o último dia não sai: para parar, é só desligar
const caixa = (id, on, t) => `<label class="check"><input type="checkbox" id="${id}"${on ? " checked" : ""}> ${t}</label>`;

export function htmlAvisos({ a = {}, sabe = {}, mot = false, cozinha = null }) {
  const t = treinoValido(a.treino), dias = a.cartao === false ? "off" : String(a.cartaoDias ?? 5);
  const comida = sabe.cozinha && cozinha !== null ? `<h5>Comida</h5><button class="btn" type="button" id="ajCozinha">Hora de cozinhar: ${cozinha ? "ligado" : "desligado"}</button>` : "";
  const treino = `${sabe.treino ? `${caixa("ajTreino", t.on, "Hora do treino")}<div class="av-treino" id="ajTreinoMais"${t.on ? "" : " hidden"}><label class="f">A que horas<select class="in" id="ajTreinoH">${Array.from({ length: 15 }, (_, i) => i + 7).map((h) => `<option value="${h}"${h === t.h ? " selected" : ""}>${h}h</option>`).join("")}</select></label>
      <div class="av-dias" role="group" aria-label="Em quais dias">${DIAS.map((l, i) => `<button type="button" data-av-d="${i}" aria-pressed="${t.d.includes(i)}" aria-label="${NOMES[i]}">${l}</button>`).join("")}</div></div>` : ""}${sabe.grupo ? caixa("ajGrupo", a.grupo === true, "Quando alguém postar no meu grupo") : ""}`;
  return `<div class="aj-sec av-areas"><h4>O que avisar</h4>
      <h5>Finanças</h5>
      ${caixa("ajLimite", a.limite !== false, "Limite de gastos do mês")}
      ${caixa("ajMeta", a.meta !== false, "Metas: lembrete e parabéns")}
      ${caixa("ajSemDin", a.semDinheiro !== false, "Falta de dinheiro para uma conta")}
      ${caixa("ajSemana", a.semana !== false, "Resumo da semana, no domingo à noite")}
      ${caixa("ajNoite", a.noite === true, "Às 20h, se eu não anotar nada no dia")}
      <label class="f">Fatura do cartão perto de fechar<select class="in" id="ajCartao">${[["off", "Não avisar"], ["1", "1 dia antes"], ["3", "3 dias antes"], ["5", "5 dias antes"], ["7", "7 dias antes"], ["10", "10 dias antes"]].map(([v, n]) => `<option value="${v}"${v === dias ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      ${comida}${treino ? `<h5>Treino</h5>${treino}` : ""}
      ${mot ? `<h5>Motorista</h5>${caixa("ajJornada", a.jornada !== false, "3 horas sem lançar, ou jornada esquecida")}${sabe.eventos ? caixa("ajEventos", a.eventos === true, "Evento do dia, antes de o público sair") : ""}` : ""}
    </div>`;
}
