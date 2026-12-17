import { formatarData } from '../comum/utils/datas';

// Todo relatório sai no mesmo formato: seções com colunas e linhas.
// Assim o front mostra qualquer relatório com a mesma tabela, e o CSV
// também é montado por uma função só.

export type TipoColuna =
  'texto' | 'inteiro' | 'decimal' | 'dinheiro' | 'porcentagem' | 'data';

export interface Coluna {
  campo: string;
  titulo: string;
  tipo: TipoColuna;
}

export type Linha = Record<string, string | number | null>;

export interface Secao {
  titulo: string;
  colunas: Coluna[];
  linhas: Linha[];
  totais: Linha | null;
}

export interface Relatorio {
  titulo: string;
  periodo: { de: string; ate: string };
  geradoEm: string;
  secoes: Secao[];
}

// CSV no jeito que o Excel em português abre direto: separador ";",
// vírgula nos decimais e o BOM no começo para os acentos saírem certos
export function paraCsv(relatorio: Relatorio): string {
  const { de, ate } = relatorio.periodo;
  const linhas: string[] = [
    celula(relatorio.titulo, 'texto'),
    `Período;${formatarData(de)} a ${formatarData(ate)}`,
    '',
  ];

  for (const secao of relatorio.secoes) {
    if (relatorio.secoes.length > 1) {
      linhas.push(celula(secao.titulo, 'texto'));
    }
    linhas.push(secao.colunas.map((c) => celula(c.titulo, 'texto')).join(';'));

    for (const linha of secao.linhas) {
      linhas.push(
        secao.colunas.map((c) => celula(linha[c.campo], c.tipo)).join(';'),
      );
    }

    const totais = secao.totais;
    if (totais) {
      linhas.push(
        secao.colunas
          .map((c, i) => (i === 0 ? 'Total' : celula(totais[c.campo], c.tipo)))
          .join(';'),
      );
    }
    linhas.push('');
  }

  return '\uFEFF' + linhas.join('\r\n');
}

function celula(valor: string | number | null | undefined, tipo: TipoColuna) {
  if (valor === null || valor === undefined) return '';

  let texto: string;
  if (tipo === 'data') {
    texto = formatarData(String(valor));
  } else if (tipo === 'dinheiro') {
    texto = Number(valor).toFixed(2).replace('.', ',');
  } else if (tipo === 'decimal' || tipo === 'porcentagem') {
    texto = Number(valor).toFixed(1).replace('.', ',');
  } else {
    texto = String(valor);
  }

  // Texto que começa com = + - @ o Excel tenta rodar como fórmula. Tab e
  // quebra de linha no começo também entram, porque algumas planilhas pulam
  // esses caracteres antes de ler. Um apóstrofo na frente faz mostrar como
  // texto mesmo. Só nas colunas de texto: número negativo também começa
  // com "-" e não pode virar texto.
  if (tipo === 'texto' && /^[=+\-@\t\r\n]/.test(texto)) {
    texto = `'${texto}`;
  }

  // ; " ou quebra de linha dentro do valor: vai entre aspas
  if (/[;"\r\n]/.test(texto)) {
    texto = `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}
