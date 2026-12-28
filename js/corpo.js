/* ---------- O corpo desenhado: a pessoa toca na parte que quer treinar mais ----------
   Só desenho, sem conta. Os botões embaixo do desenho dizem a mesma coisa em palavras, para quem usa leitor de tela. */
const FORMA = { f: { o: 21, c: 12.5, q: 21, b: 7.5 }, m: { o: 28, c: 17.5, q: 18.5, b: 10 }, "": { o: 24, c: 15, q: 19.5, b: 8.5 } };
const ACESO = { geral: ["cima", "gluteo", "pernas"], gluteo: ["gluteo"], pernas: ["gluteo", "pernas"], cima: ["cima"] };
function figura(sexo, foco, costas) {
  const { o, c, q, b } = FORMA[sexo] || FORMA[""], X = 60, z = (k, d) => `<g class="cp-z${(ACESO[foco] || ACESO.geral).includes(k) ? " on" : ""}" data-pzona="${k}">${d}</g>`, par = (f) => f(-1) + f(1);
  const tronco = `<path d="M${X - 6} 34Q${X - o + 4} 37 ${X - o} 46Q${X - o + 2} 60 ${X - o + 6} 68Q${X - c - 1} 82 ${X - c} 94H${X + c}Q${X + c + 1} 82 ${X + o - 6} 68Q${X + o - 2} 60 ${X + o} 46Q${X + o - 4} 37 ${X + 6} 34Z"/>`;
  const braco = par((s) => `<path class="cp-b" stroke-width="${b}" d="M${X + s * (o + 2)} 47Q${X + s * (o + 7)} 66 ${X + s * (o + 8)} 78T${X + s * (o + 10)} 110"/>`);
  const quadril = costas ? par((s) => `<path d="M${X + s * 0.8} 97H${X + s * c}Q${X + s * (q + 1)} 106 ${X + s * q} 120Q${X + s * (q - 4)} 130 ${X + s * 9} 129Q${X + s * 0.8} 127 ${X + s * 0.8} 118Z"/>`) : `<path d="M${X - c} 97H${X + c}Q${X + q} 106 ${X + q} 118L${X} 130L${X - q} 118Q${X - q} 106 ${X - c} 97Z"/>`;
  const perna = par((s) => `<path d="M${X + s * 1.6} 133Q${X + s * 9} ${costas ? 134 : 128} ${X + s * (q - 0.5)} ${costas ? 126 : 122}Q${X + s * (q + 0.5)} 146 ${X + s * (q - 4)} 166Q${X + s * (q - 1)} 180 ${X + s * (q - 5.5)} 206H${X + s * (q - 12)}Q${X + s * (q - 15)} 184 ${X + s * (q - 13.5)} 168Q${X + s * 2} 150 ${X + s * 1.6} 133Z"/>`);
  const cabelo = sexo === "f" ? (costas ? `<path class="cp-h" d="M49 18A11 11.5 0 0 1 71 18Q70 26 64 28L62 44Q60 47 58 44L56 28Q50 26 49 18Z"/>` : `<path class="cp-h" d="M48.500 19A11.500 12 0 0 1 71.500 19Q66 14 61 11Q55 16 48.500 19Z"/>`) : sexo === "m" ? (costas ? `<path class="cp-h" d="M49 19A11 11.500 0 0 1 71 19Q60 25 49 19Z"/>` : `<path class="cp-h" d="M49 16A11 11 0 0 1 71 16Q60 11 49 16Z"/>`) : "";
  return `<svg viewBox="16 2 88 210" aria-hidden="true"><g class="cp-n"><circle cx="60" cy="18" r="11"/><path d="M55 27H65V36H55Z"/></g>${cabelo}${z("cima", tronco + braco)}${z(costas ? "gluteo" : "pernas", quadril)}${z("pernas", perna)}</svg>`;
}
/** Frente e costas, lado a lado. `foco` = a parte acesa. */
export const corpo = (sexo, foco) => `<div class="cp" id="cp"><span>${figura(sexo, foco, false)}<small>Frente</small></span><span>${figura(sexo, foco, true)}<small>Costas</small></span></div>`;
