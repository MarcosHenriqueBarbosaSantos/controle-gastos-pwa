/* Desafio do dia: uma coisa pequena por dia, igual para todos os que têm as mesmas áreas. Puro: sem tela e sem rede. */
export const DESAFIOS = [
  { id: "anotar", t: "Anote tudo o que gastar hoje" }, { id: "agua", t: "Beba 8 copos de água" }, { id: "casa", t: "Faça uma refeição em casa" },
  { id: "andar", t: "Caminhe 15 minutos" }, { id: "contas", t: "Confira as contas da semana" }, { id: "semdelivery", t: "Passe o dia sem delivery" },
  { id: "guardar", t: "Guarde R$ 5" }, { id: "fruta", t: "Coma duas frutas" }, { id: "alongar", t: "Alongue o corpo por 5 minutos" },
  { id: "lista", t: "Faça a lista antes de ir ao mercado" }, { id: "motivo", t: "Espere um dia antes de comprar algo caro" }, { id: "amigo", t: "Chame um amigo para treinar ou caminhar" },
];
const diaN = (iso) => Math.floor(Date.parse(`${iso}T12:00:00Z`) / 864e5), iso = (n) => new Date(n * 864e5 + 432e5).toISOString().slice(0, 10);
const limpa = (e) => ({ dias: [...new Set(Array.isArray(e?.dias) ? e.dias.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)) : [])].sort().slice(-400), pula: e?.pula && /^\d{4}-\d\d-\d\d$/.test(e.pula.d) ? { d: e.pula.d, n: Math.max(0, Math.min(99, Number(e.pula.n) || 0)) } : null });
/** O desafio de hoje, se já foi feito e quantos dias seguidos. Hoje ainda em aberto não quebra a sequência. */
export function desafioDoDia(estado, hoje) {
  const e = limpa(estado), n = diaN(hoje), feito = e.dias.includes(hoje), pulou = e.pula?.d === hoje ? e.pula.n : 0;
  let seguidos = 0; for (let d = feito ? n : n - 1; e.dias.includes(iso(d)); d--) seguidos++;
  return { ...DESAFIOS[(n + pulou * 5) % DESAFIOS.length], feito, seguidos };
}
export const marcaDesafio = (estado, hoje) => { const e = limpa(estado); return { ...e, dias: [...new Set([...e.dias, hoje])].sort().slice(-400) }; };
/** "Outro": troca só o de hoje. */
export const trocaDesafio = (estado, hoje) => { const e = limpa(estado); return { ...e, pula: { d: hoje, n: (e.pula?.d === hoje ? e.pula.n : 0) + 1 } }; };
