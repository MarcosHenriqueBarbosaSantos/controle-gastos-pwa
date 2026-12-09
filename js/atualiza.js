// Versão nova do app: contas puras (sem tela, sem rede). A tela só pergunta e mostra.
// A versão mais nova publicada é lida do sw.js que está no ar (a linha "meus-gastos-vNNN"), porque é ele que muda a cada publicação.

/** Onde baixar o app de Android: a versão de teste que o GitHub monta a cada mudança em android/ (veja .github/workflows/android.yml). */
export const LINK_APK = "https://github.com/MarcosHenriqueBarbosaSantos/controle-gastos-pwa/releases/download/android-teste/MeusGastos.apk";

/** Número da versão escrito num sw.js (texto) ou null se não achar. */
export function versaoDoSw(texto) {
  const m = String(texto || "").match(/const VERSAO = "meus-gastos-v(\d+)"/);
  return m ? Number(m[1]) : null;
}

/** A publicada é maior que a aberta? Qualquer coisa estranha vale como "não" (nunca avisar por engano). */
export function temVersaoNova(atual, publicada) {
  const a = Number(atual), p = Number(publicada);
  return Number.isInteger(a) && Number.isInteger(p) && a > 0 && p > a;
}

/**
 * O que mostrar. O pontinho (discreto) pode aparecer sempre; o texto "Tem versão nova" e o botão de atualizar
 * só com a jornada parada, para nunca atrapalhar quem está dirigindo.
 */
export function avisoDeVersao({ nova, jornadaRodando }) {
  return { pontinho: Boolean(nova), texto: Boolean(nova) && !jornadaRodando };
}

/** Já passou tempo bastante desde a última conferência? (padrão: 6 horas) */
export function devoConferir(ultimaEm, agora, intervaloMs = 6 * 3600 * 1000) {
  return !(Number(ultimaEm) > 0) || agora - ultimaEm >= intervaloMs || agora < ultimaEm;
}

/**
 * O app pode recarregar sozinho? Só se a pessoa ainda não mexeu em nada desde que abriu, nada estiver em uso
 * e a última recarga sozinha tiver sido há mais de 30 minutos (várias versões seguidas não podem virar um abre-e-fecha).
 * Passou disso: só o aviso "Tem uma versão nova" com o botão Atualizar.
 */
export function podeRecarregarSozinho({ ultimaEm, agora, interagiu, ocupado, intervaloMs = 30 * 60 * 1000 }) {
  if (interagiu || ocupado) return false;
  const u = Number(ultimaEm);
  return !(u > 0) || agora < u || agora - u >= intervaloMs;
}
