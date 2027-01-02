// A aba lateral (o botão flutuante) do app Android: as regras puras, sem tela. O app só liga isto aos botões.
//
// O que existia antes (a causa do "a aba não aparece"): a aba só era pedida em dois momentos, ao tocar em Iniciar NAQUELE aparelho e
// uma vez, 1,5 s depois de abrir o app. Uma jornada que chega da nuvem (outro aparelho), que volta do segundo plano ou que sai da pausa
// só mandava "atualizar o relógio" a uma aba que já existia: sem aba, o app do Android não fazia nada.
//
// Agora: toda vez que há jornada (rodando ou pausada) o app pede "garante a aba" (idempotente, nunca duplica) e o app do Android responde
// só quando há problema (falta permissão) ou quando o motorista aperta o botão. A resposta volta no endereço (&ab=), como as ofertas (&of=).
// O app do Android é um site dentro de um app (TWA): não há ponte direta com o JavaScript, só os endereços intent:// que o app web manda.

/** O que o app web sabe da aba. "pedida" = o app pediu para ligar, mas o Android ainda não respondeu (o normal quando tudo dá certo). */
export const ESTADOS = ["ligada", "desligada", "sem_permissao", "pedida"];
export const CHAVE = "cg-aba";            // { e: estado, em: hora, ini: começo da jornada a que o estado se refere }
export const CHAVE_PEDIDO = "cg-aba-pedido";   // { chave, em }: o último pedido automático (para não repetir à toa)
export const JANELA_MS = 30000;           // o mesmo pedido automático não se repete em menos que isto (voltar do segundo plano, sincronizar...)
export const JANELA_TOQUE_MS = 5000;      // o pedido do primeiro toque na tela (o Android só deixa abrir o app por um toque)

const FIM = "#Intent;scheme=meusgastos;package=br.com.meugastos.app;end";

/** Há jornada (rodando ou pausada)? */
export const jornadaViva = (a) => Boolean(a && Number(a.ini) > 0);

/**
 * É ESTE celular que está rodando a jornada? Com a conta em dois celulares, só quem começou a jornada (ou ligou a aba à mão) chama a tela
 * do Android. O outro só mostra a jornada: antes ele também chamava, o Android passava na frente e o app parecia fechar sozinho.
 * @param {{ativo:object|null, marca:number, eu:string, nuvem:{ini?:number, disp?:string}|null}} p marca = começo da jornada que este celular assumiu
 */
export function rodaAqui({ ativo, marca = 0, eu = "", nuvem = null }) {
  if (!jornadaViva(ativo)) return false;
  if (Number(marca) === Math.round(ativo.ini)) return true;
  return Boolean(nuvem?.disp && eu && nuvem.disp === eu);
}

/** O estado que veio no endereço (&ab=), ou null se não for um dos conhecidos que o Android responde. */
export function estadoDaChegada(v) { return ["ligada", "desligada", "sem_permissao"].includes(v) ? v : null; }

/** O endereço que o app web manda ao app do Android. acao: "garante" (automático), "liga", "desliga" ou "estado". `extra` vai junto (faixas do cartão, etc.). */
export function urlAba(acao, a, extra = {}) {
  const q = new URLSearchParams({ acao, ini: String(Math.round(Number(a?.ini) || 0)), pausado: String(Math.round(Number(a?.pausado) || 0)), pausaIni: String(Math.round(Number(a?.pausaIni) || 0)), ...extra });
  return `intent://aba?${q}${FIM}`;
}

/**
 * Hora de pedir a aba sozinho? Não pede sem jornada; não pede se o motorista desligou a aba nesta jornada;
 * e não repete o mesmo pedido (mesma jornada, mesma pausa) em menos de 30 s (5 s se foi um toque).
 * @param {{ativo:object|null, off:number, agora:number, ultimo:{chave:string, em:number}|null, motivo?:string}} p
 * @returns {{pede:boolean, porque:string, chave:string}}
 */
export function decideAuto({ ativo, off = 0, agora, ultimo = null, motivo = "" }) {
  if (!jornadaViva(ativo)) return { pede: false, porque: "sem-jornada", chave: "" };
  const chave = `${Math.round(ativo.ini)}|${Number(ativo.pausaIni) > 0 ? 1 : 0}`;
  if (Number(off) === Math.round(ativo.ini)) return { pede: false, porque: "desligada-de-proposito", chave };
  const janela = motivo === "toque" ? JANELA_TOQUE_MS : JANELA_MS;
  if (ultimo && ultimo.chave === chave && agora >= ultimo.em && agora - ultimo.em < janela) return { pede: false, porque: "recente", chave };
  return { pede: true, porque: "ok", chave };
}

/** O estado guardado só vale para a jornada a que se refere. */
export function estadoValido(guardado, ativo) {
  if (!guardado || !ESTADOS.includes(guardado.e) || !jornadaViva(ativo)) return null;
  return Math.round(Number(guardado.ini)) === Math.round(ativo.ini) ? guardado.e : null;
}

/**
 * O quadro da tela Jornada. `estado`: um de ESTADOS ou null (nada sabido). `android`: está no app do Android?
 * Devolve o que desenhar: texto, tom ("ok" | "aviso" | "neutro"), e quais botões aparecem.
 */
export function quadro({ android, ativo, estado, leitura = null, aqui = true }) {
  if (!android || !jornadaViva(ativo)) return { visivel: false };
  if (!aqui) return { visivel: true, tom: "neutro", estado: null, texto: "A jornada roda no outro celular. Vai dirigir com este?", ligar: "Usar a aba neste celular", desligar: false };
  const pausada = Number(ativo.pausaIni) > 0;
  if (estado === "sem_permissao") return { visivel: true, tom: "aviso", estado, texto: "Falta permitir exibir sobre outros apps. Sem isso a aba lateral não aparece.", ligar: "Abrir a configuração", desligar: false };
  if (leitura === false) return { visivel: true, tom: "aviso", estado: estado || "pedida", leitura: true, texto: "A leitura está desligada. Sem ela, o app não lê as corridas nem soma os seus ganhos.", ligar: "Ver o que falta ligar", desligar: false };
  if (estado === "ligada") {
    const t = pausada ? "A aba lateral está ligada e volta a aparecer quando você continuar a jornada." : "A aba lateral está ligada.";
    return { visivel: true, tom: "ok", estado, texto: t, ligar: "Ligar de novo a aba lateral", desligar: true };
  }
  if (estado === "desligada") return { visivel: true, tom: "neutro", estado, texto: "A aba lateral está desligada.", ligar: "Ligar a aba lateral", desligar: false };
  return { visivel: true, tom: "neutro", estado: "pedida", texto: "O app liga a aba lateral sozinho. Se ela não aparecer, toque em Ligar a aba lateral.", ligar: "Ligar a aba lateral", desligar: true };
}
