// Gera um PDF bem pequeno, de uma página, com algumas linhas de texto.
// Serve para o seed ter arquivos de verdade nos documentos de exemplo
// (CRLV, apólice, laudos...) sem precisar guardar PDFs no repositório.
export function pdfSimples(linhas: string[]): Buffer {
  const texto = linhas
    .map(
      (linha, i) =>
        `BT /F1 ${i === 0 ? 16 : 12} Tf 60 ${780 - i * 26} Td (${escapar(linha)}) Tj ET`,
    )
    .join('\n');

  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(texto, 'latin1')} >>\nstream\n${texto}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];

  // o PDF guarda no final onde cada objeto começa (a tabela xref)
  let pdf = '%PDF-1.4\n';
  const inicios: number[] = [];
  objetos.forEach((objeto, i) => {
    inicios.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
  });

  const inicioDaTabela = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const inicio of inicios) {
    pdf += `${String(inicio).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioDaTabela}\n%%EOF\n`;

  // latin1 para os acentos baterem com a fonte (WinAnsiEncoding)
  return Buffer.from(pdf, 'latin1');
}

// parênteses e barra invertida têm significado dentro do texto do PDF
function escapar(texto: string): string {
  return texto.replace(/[\\()]/g, (caractere) => `\\${caractere}`);
}
