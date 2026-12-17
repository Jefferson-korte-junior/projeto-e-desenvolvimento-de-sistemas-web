// Tipos de arquivo aceitos. O tipo é descoberto pelos primeiros bytes do
// arquivo (a "assinatura"), e não pela extensão do nome, porque o nome
// qualquer um troca. Um .exe renomeado para .pdf é recusado.
export interface TipoDeArquivo {
  mimetype: string;
  extensao: string;
  assinatura: number[];
}

// O PDF começa com "%PDF", o PNG com 0x89 "PNG" e o JPG com FF D8 FF
export const TIPOS_ACEITOS: TipoDeArquivo[] = [
  {
    mimetype: 'application/pdf',
    extensao: '.pdf',
    assinatura: [0x25, 0x50, 0x44, 0x46],
  },
  {
    mimetype: 'image/png',
    extensao: '.png',
    assinatura: [0x89, 0x50, 0x4e, 0x47],
  },
  { mimetype: 'image/jpeg', extensao: '.jpg', assinatura: [0xff, 0xd8, 0xff] },
];

export const TAMANHO_MAXIMO = 5 * 1024 * 1024; // 5 MB

export function identificarArquivo(
  conteudo: Buffer,
): TipoDeArquivo | undefined {
  return TIPOS_ACEITOS.find((tipo) =>
    tipo.assinatura.every((byte, i) => conteudo[i] === byte),
  );
}

// O navegador manda o nome em UTF-8, mas o multer lê como latin1.
// Sem isso "laudo-técnico.pdf" viraria "laudo-tÃ©cnico.pdf".
// Se a conversão gerar o caractere inválido (\uFFFD) é porque o nome já
// veio certo, então fica o original.
// Também tira barras para o nome nunca virar um caminho.
export function limparNome(nome: string): string {
  const convertido = Buffer.from(nome, 'latin1').toString('utf8');
  const nomeCerto = convertido.includes('\uFFFD') ? nome : convertido;
  const semBarras = nomeCerto.replace(/[/\\]/g, '_').trim();
  return (semBarras || 'arquivo').slice(0, 200);
}
