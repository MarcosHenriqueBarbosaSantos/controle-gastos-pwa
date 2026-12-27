/* ---------- Cópia de segurança do que fica só no aparelho: treino, dieta, medidas e vitórias ----------
   Contas puras (testes em tests/v403.test.mjs). O arquivo é da pessoa: nada daqui vai para a nuvem.
   Ao trazer de volta, só entra o que falta: nada do aparelho é apagado nem trocado. */
import { limpaPerfil, limpaMedida, perfilCompleto } from "./saude.js";
import { limpaTreinos, limpaOutros } from "./treino.js";
import { limpaVitorias } from "./vitorias.js";
import { limpaDia } from "./comida.js";

const semMarca = (v) => String(v ?? "").replace(/[<>"'&`]/g, "");
/** Nenhum código do arquivo vira HTML: tira os sinais de todo texto que vem de fora. */
const semSinais = (v, n = 0) => (n > 12 ? null : typeof v === "string" ? semMarca(v) : Array.isArray(v) ? v.map((x) => semSinais(x, n + 1)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [semMarca(k), semSinais(x, n + 1)])) : v);
export function limpaSaude(o) {
  const x = o && typeof o === "object" && !Array.isArray(o) ? o : {};
  return { perfil: limpaPerfil(x.perfil), medidas: (Array.isArray(x.medidas) ? x.medidas : []).filter(Boolean).map(limpaMedida).filter((m) => m.data && m.peso).slice(-120), ...limpaTreinos(x), vit: limpaVitorias(x.vit), ...limpaDia(x), outros: limpaOutros(x.outros) };
}
/** O que vai para o arquivo, ou null quando não há nada. O treino pela metade não vai. */
export function saudeParaCopia(o) {
  const { andando, ...r } = limpaSaude(o), tem = perfilCompleto(r.perfil) || r.plano || [r.medidas, r.feitos, r.comeu, r.mexeu, r.tomou, r.outros, r.vit.metas, r.vit.semanas, Object.keys(r.agua)].some((l) => l.length) || r.vit.sua;
  return tem ? r : null;
}
/** Junta o arquivo com o que já está no aparelho. @returns {{ dados, n }} n = quantos itens voltam */
export function juntaSaude(doArquivo, doAparelho) {
  const a = limpaSaude(semSinais(doArquivo)), d = limpaSaude(doAparelho); let n = 0;
  const junta = (k, chave, ordem) => { const tem = new Set(d[k].map((x) => x[chave])), novos = a[k].filter((x) => !tem.has(x[chave])); n += novos.length; const l = [...d[k], ...novos]; return ordem ? l.sort((x, y) => x.data.localeCompare(y.data)) : l; };
  const r = { ...d, medidas: junta("medidas", "data", 1), feitos: junta("feitos", "id", 1), comeu: junta("comeu", "id", 1), mexeu: junta("mexeu", "id", 1), outros: junta("outros", "id") };
  if (!perfilCompleto(d.perfil) && perfilCompleto(a.perfil)) { r.perfil = a.perfil; n++; }
  if (!d.plano && a.plano) { r.plano = a.plano; n++; }
  const agua = Object.entries(a.agua).filter(([dia]) => !d.agua[dia]); n += agua.length; r.agua = { ...d.agua, ...Object.fromEntries(agua) };
  const uniao = (x, y) => { const novos = y.filter((v) => !x.includes(v)); n += novos.length; return [...x, ...novos].sort(); };
  r.tomou = uniao(d.tomou, a.tomou);
  r.vit = { ...d.vit, semanas: uniao(d.vit.semanas, a.vit.semanas) };
  if (!d.vit.metas.length && a.vit.metas.length) { r.vit.metas = a.vit.metas; n++; }
  if (!d.vit.sua && a.vit.sua) { r.vit.sua = a.vit.sua; n++; }
  return { dados: r, n };
}
