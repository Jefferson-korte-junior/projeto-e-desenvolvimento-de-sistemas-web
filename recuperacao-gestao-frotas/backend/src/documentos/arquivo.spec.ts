import { identificarArquivo, limparNome } from './arquivo';

describe('arquivos anexados (RF13)', () => {
  describe('identificarArquivo', () => {
    it('reconhece PDF, PNG e JPG pelos primeiros bytes', () => {
      expect(identificarArquivo(Buffer.from('%PDF-1.4 ...'))?.extensao).toBe(
        '.pdf',
      );
      expect(
        identificarArquivo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]))
          ?.extensao,
      ).toBe('.png');
      expect(
        identificarArquivo(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.extensao,
      ).toBe('.jpg');
    });

    it('recusa um executável mesmo com o nome .pdf', () => {
      // "MZ" é o começo de todo .exe do Windows
      expect(identificarArquivo(Buffer.from('MZ\x90\x00'))).toBeUndefined();
    });

    it('recusa arquivo vazio', () => {
      expect(identificarArquivo(Buffer.alloc(0))).toBeUndefined();
    });
  });

  describe('limparNome', () => {
    it('conserta o nome com acento que o multer lê como latin1', () => {
      const comoChega = Buffer.from('laudo-técnico.pdf', 'utf8').toString(
        'latin1',
      );
      expect(limparNome(comoChega)).toBe('laudo-técnico.pdf');
    });

    it('não estraga um nome que já veio certo', () => {
      expect(limparNome('laudo-técnico.pdf')).toBe('laudo-técnico.pdf');
    });

    it('tira as barras para o nome não virar caminho', () => {
      expect(limparNome('../../etc/passwd')).toBe('.._.._etc_passwd');
      expect(limparNome('C:\\Windows\\win.ini')).toBe('C:_Windows_win.ini');
    });

    it('usa "arquivo" quando o nome vem vazio', () => {
      expect(limparNome('   ')).toBe('arquivo');
    });
  });
});
