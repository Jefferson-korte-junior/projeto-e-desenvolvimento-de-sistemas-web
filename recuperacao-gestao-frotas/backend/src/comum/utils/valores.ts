// Arredonda para não aparecer 19.990000000000002 nas contas.
// Dinheiro usa 2 casas, preço por litro usa 3.
export function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  return Math.round(valor * fator) / fator;
}

// Porcentagem com 1 casa. Se o total for zero não dá para calcular
// (0 de 0 não é 0%), então devolve null e a tela mostra "-".
export function porcentagem(parte: number, total: number): number | null {
  if (total === 0) return null;
  return arredondar((parte / total) * 100, 1);
}
