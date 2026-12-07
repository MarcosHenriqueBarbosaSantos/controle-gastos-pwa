/* ---------- Foto da tela de cada oferta (app Android) ----------
   A bolinha guarda a foto da tela de cada oferta só no celular (android: getFilesDir()/ofertas/<t>.jpg, as 60 mais novas).
   O app roda no Chrome (Trusted Web Activity) e não lê esses arquivos; a foto nunca vem para cá nem vai para a internet.
   O que chega é só o aviso "fo":1 junto da oferta (&of=...). Aqui anotamos, neste aparelho, quais ofertas têm foto
   (fora de S.prefs, que vai para a nuvem e para os outros aparelhos, onde a foto não existe), e o Histórico de ofertas
   mostra "Ver a foto da oferta", que abre a foto no próprio Android (meusgastos://foto?t=...). */

export const CHAVE_FOTOS = "cg-fotos-ofertas";
export const MAX_FOTOS = 60;   // o mesmo número de fotos que o Android guarda

/** Junta os horários (t) já anotados com os das ofertas que chegaram com foto. Fica com os MAX_FOTOS mais novos, em ordem. */
export function horariosComFoto(anotados = [], chegadas = [], max = MAX_FOTOS) {
  const ts = new Set((Array.isArray(anotados) ? anotados : []).map(Number).filter((t) => Number.isSafeInteger(t) && t > 0));
  for (const o of Array.isArray(chegadas) ? chegadas : []) {
    const t = Number(o?.t);
    if (o && Number(o.fo) === 1 && Number.isSafeInteger(t) && t > 0) ts.add(t);
  }
  return [...ts].sort((x, y) => x - y).slice(-max);
}

/** O endereço que abre a foto no app Android. Só número no t. */
export function enderecoDaFoto(t) {
  const n = Number(t);
  return Number.isSafeInteger(n) && n > 0 ? `intent://foto?t=${n}#Intent;scheme=meusgastos;package=br.com.meugastos.app;end` : "";
}

/** O link "Ver a foto da oferta" para uma linha do histórico (ou vazio, se não há foto neste aparelho). */
export function htmlDaFoto(t, anotados = []) {
  const n = Number(t);
  if (!(Array.isArray(anotados) && anotados.includes(n))) return "";
  const url = enderecoDaFoto(n);
  return url ? `<div class="ho-mapas"><a href="${url}">Ver a foto da oferta</a></div>` : "";
}

const le = (armazem) => { try { const v = JSON.parse(armazem?.getItem(CHAVE_FOTOS) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

/** Ao chegar do Android: anota as ofertas que têm foto (chame com a lista que veio em &of=). */
export function guardaFotosDasOfertas(lista, armazem = globalThis.localStorage) {
  const antes = le(armazem), depois = horariosComFoto(antes, lista);
  if (depois.length === antes.length && depois.every((t, i) => t === antes[i])) return;
  try { armazem?.setItem(CHAVE_FOTOS, JSON.stringify(depois)); } catch { /* sem espaço: segue sem o botão */ }
}

/** Para o Histórico de ofertas: o link da foto da oferta t, se ela tem foto neste aparelho. */
export function linkDaFoto(t, armazem = globalThis.localStorage) {
  return htmlDaFoto(t, le(armazem));
}
