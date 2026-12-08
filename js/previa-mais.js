// Prévia dos três pontinhos do topo: o que aparece no balãozinho, em poucas palavras. Só a lista; o desenho fica no app.js.

/** Até 8 atalhos: ícone + nome curto. "tudo" abre a tela Mais completa. Quem usa o modo motorista vê Planejar (que saiu da barra de baixo); os outros veem Análise. */
export function itensDaPrevia({ motorista = false, jaInstalado = true } = {}) {
  const itens = [
    { id: "f", nome: "Contas", ico: "fixo" },
    { id: "c", nome: "Cartões", ico: "cartao" },
    { id: "cal", nome: "Calendário", ico: "agenda" },
    { id: "casal", nome: "Casal", ico: "casal" },
    motorista ? { id: "m", nome: "Planejar", ico: "alvo" } : { id: "analise", nome: "Análise", ico: "rumo" },
    { id: "btnAjustes", nome: "Ajustes", ico: "ajustes" },
    { id: "btnAjuda", nome: "Ajuda", ico: "ajuda" },
  ];
  if (!jaInstalado) itens.splice(6, 0, { id: "btnInstall", nome: "Instalar", ico: "instalar" });
  return [...itens.slice(0, 7), { id: "tudo", nome: "Ver tudo", ico: "pontos" }];
}
